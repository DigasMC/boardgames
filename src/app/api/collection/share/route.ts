import { NextResponse } from "next/server";
import { ensureCollection } from "@/lib/collection/ensure";
import { createClient } from "@/lib/supabase/server";
import type {
  CollectionMember,
  CollectionShareInvite,
  FriendProfile,
} from "@/types/database";

type MemberRow = {
  collection_id: string;
  user_id: string;
  role: "owner" | "member";
  joined_at: string;
  profile: FriendProfile | FriendProfile[] | null;
};

type InviteRow = CollectionShareInvite & {
  inviter: FriendProfile | FriendProfile[] | null;
  invitee: FriendProfile | FriendProfile[] | null;
};

function asProfile(
  value: FriendProfile | FriendProfile[] | null
): FriendProfile | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

export async function GET() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const user = { id: userId };

  let collectionId: string;
  try {
    collectionId = await ensureCollection(supabase, user.id);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load collection" },
      { status: 500 }
    );
  }

  const [membersRes, invitesRes] = await Promise.all([
    supabase
      .from("collection_members")
      .select(
        `
        collection_id, user_id, role, joined_at,
        profile:profiles!collection_members_user_id_fkey(id, username, display_name, avatar_url)
      `
      )
      .eq("collection_id", collectionId)
      .order("joined_at", { ascending: true }),
    supabase
      .from("collection_share_invites")
      .select(
        `
        id, collection_id, inviter_id, invitee_id, status, created_at, updated_at,
        inviter:profiles!collection_share_invites_inviter_id_fkey(id, username, display_name, avatar_url),
        invitee:profiles!collection_share_invites_invitee_id_fkey(id, username, display_name, avatar_url)
      `
      )
      .or(`inviter_id.eq.${user.id},invitee_id.eq.${user.id}`)
      .eq("status", "pending")
      .order("created_at", { ascending: false }),
  ]);

  if (membersRes.error) {
    return NextResponse.json({ error: membersRes.error.message }, { status: 500 });
  }
  if (invitesRes.error) {
    return NextResponse.json({ error: invitesRes.error.message }, { status: 500 });
  }

  const members: Array<CollectionMember & { profile: FriendProfile | null }> = (
    (membersRes.data ?? []) as MemberRow[]
  ).map((row) => ({
    collection_id: row.collection_id,
    user_id: row.user_id,
    role: row.role,
    joined_at: row.joined_at,
    profile: asProfile(row.profile),
  }));

  const incoming: Array<
    CollectionShareInvite & { from: FriendProfile; collection_id: string }
  > = [];
  const outgoing: Array<
    CollectionShareInvite & { to: FriendProfile; collection_id: string }
  > = [];

  for (const row of (invitesRes.data ?? []) as InviteRow[]) {
    const inviter = asProfile(row.inviter);
    const invitee = asProfile(row.invitee);
    const base: CollectionShareInvite = {
      id: row.id,
      collection_id: row.collection_id,
      inviter_id: row.inviter_id,
      invitee_id: row.invitee_id,
      status: row.status,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
    if (row.invitee_id === user.id && inviter) {
      incoming.push({ ...base, from: inviter });
    } else if (row.inviter_id === user.id && invitee) {
      outgoing.push({ ...base, to: invitee });
    }
  }

  const sharedUserIds = new Set(members.map((m) => m.user_id));
  for (const inv of outgoing) sharedUserIds.add(inv.invitee_id);

  return NextResponse.json({
    collectionId,
    viewerId: user.id,
    members,
    incoming,
    outgoing,
    sharedUserIds: Array.from(sharedUserIds),
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { userId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const inviteeId = typeof body.userId === "string" ? body.userId.trim() : "";
  if (!inviteeId) {
    return NextResponse.json({ error: "userId is required" }, { status: 400 });
  }
  if (inviteeId === user.id) {
    return NextResponse.json(
      { error: "Cannot share with yourself" },
      { status: 400 }
    );
  }

  const { data: areFriends, error: friendError } = await supabase.rpc(
    "are_friends",
    { a: user.id, b: inviteeId }
  );
  if (friendError) {
    return NextResponse.json({ error: friendError.message }, { status: 500 });
  }
  if (!areFriends) {
    return NextResponse.json(
      { error: "You can only share with friends" },
      { status: 400 }
    );
  }

  let collectionId: string;
  try {
    collectionId = await ensureCollection(supabase, user.id);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load collection" },
      { status: 500 }
    );
  }

  const { data: alreadyMember } = await supabase
    .from("collection_members")
    .select("user_id")
    .eq("collection_id", collectionId)
    .eq("user_id", inviteeId)
    .maybeSingle();

  if (alreadyMember) {
    return NextResponse.json(
      { error: "Already sharing this collection" },
      { status: 400 }
    );
  }

  const { data: pending } = await supabase
    .from("collection_share_invites")
    .select("id")
    .eq("collection_id", collectionId)
    .eq("invitee_id", inviteeId)
    .eq("status", "pending")
    .maybeSingle();

  if (pending) {
    return NextResponse.json(
      { error: "Share invite already pending" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("collection_share_invites")
    .insert({
      collection_id: collectionId,
      inviter_id: user.id,
      invitee_id: inviteeId,
      status: "pending",
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ invite: data });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { inviteId?: unknown; action?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const inviteId =
    typeof body.inviteId === "string" ? body.inviteId.trim() : "";
  const action = typeof body.action === "string" ? body.action.trim() : "";

  if (!inviteId || !["accept", "decline"].includes(action)) {
    return NextResponse.json(
      { error: "inviteId and action (accept|decline) required" },
      { status: 400 }
    );
  }

  const { data: invite } = await supabase
    .from("collection_share_invites")
    .select("*")
    .eq("id", inviteId)
    .eq("invitee_id", user.id)
    .eq("status", "pending")
    .maybeSingle();

  if (!invite) {
    return NextResponse.json({ error: "Invite not found" }, { status: 404 });
  }

  if (action === "decline") {
    const { data, error } = await supabase
      .from("collection_share_invites")
      .update({
        status: "declined",
        updated_at: new Date().toISOString(),
      })
      .eq("id", inviteId)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ invite: data });
  }

  const { data: mergeResult, error: mergeError } = await supabase.rpc(
    "accept_collection_share",
    { p_invite_id: inviteId }
  );

  if (mergeError) {
    return NextResponse.json({ error: mergeError.message }, { status: 400 });
  }

  return NextResponse.json({
    invite: { ...invite, status: "accepted" },
    merge: mergeResult,
  });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const memberId = params.get("userId")?.trim() ?? "";
  if (memberId) {
    const { data, error } = await supabase.rpc("remove_collection_member", {
      p_user_id: memberId,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true, result: data });
  }

  const inviteId = params.get("id");
  if (!inviteId) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("collection_share_invites")
    .update({
      status: "cancelled",
      updated_at: new Date().toISOString(),
    })
    .eq("id", inviteId)
    .eq("inviter_id", user.id)
    .eq("status", "pending")
    .select("id");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data || data.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
