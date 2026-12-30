import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { normalizeGameText } from "@/lib/htmlEntities";
import {
  canSeePrivateProfilePlaceholder,
  canViewProfile,
} from "@/lib/profile/visibility";
import { createClient } from "@/lib/supabase/server";
import type { Game, PlayStats } from "@/types/database";
import type { SupabaseClient, User } from "@supabase/supabase-js";

type Params = { params: Promise<{ username: string }> };

function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match?.[1]?.trim() || null;
}

async function createRequestClient(request: Request): Promise<{
  supabase: SupabaseClient;
  user: User | null;
}> {
  const token = bearerToken(request);
  if (token && !token.startsWith("tab_")) {
    const supabase = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: `Bearer ${token}` } },
      }
    );
    const {
      data: { user },
    } = await supabase.auth.getUser(token);
    return { supabase, user };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

async function areAcceptedFriends(
  supabase: SupabaseClient,
  viewerId: string,
  ownerId: string
): Promise<boolean> {
  const { data, error } = await supabase.rpc("are_friends", {
    a: viewerId,
    b: ownerId,
  });
  if (error) return false;
  return Boolean(data);
}

export async function GET(request: Request, { params }: Params) {
  const { supabase, user } = await createRequestClient(request);

  const { username: raw } = await params;
  const username = raw.trim().toLowerCase();
  if (!username) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url, is_public")
    .ilike("username", username)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!profile?.username) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const isSelf = Boolean(user && profile.id === user.id);
  const isPublic = Boolean(profile.is_public);
  const areFriends =
    user && !isSelf
      ? await areAcceptedFriends(supabase, user.id, profile.id)
      : false;

  const viewer = {
    viewerId: user?.id ?? null,
    ownerId: profile.id,
    isPublic,
    areFriends,
  };

  if (!canViewProfile(viewer)) {
    if (canSeePrivateProfilePlaceholder(viewer)) {
      return NextResponse.json({
        profile: {
          id: profile.id,
          username: profile.username,
          display_name: profile.display_name,
          avatar_url: profile.avatar_url,
          is_public: false,
        },
        private: true,
        collection: [],
        stats: null,
      });
    }
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { data: collectionIdRaw, error: collectionError } = await supabase.rpc(
    "visible_profile_collection_id",
    { target: profile.id }
  );

  if (collectionError) {
    return NextResponse.json({ error: collectionError.message }, { status: 500 });
  }

  const collectionId = (collectionIdRaw as string | null) ?? undefined;
  let collection: Array<
    Game & {
      collection_item_id: string;
      notes: string | null;
      is_wishlist: boolean;
    }
  > = [];

  if (collectionId) {
    const { data: items } = await supabase
      .from("collection_items")
      .select("id, notes, is_wishlist, game:games(*)")
      .eq("collection_id", collectionId)
      .order("added_at", { ascending: false });

    collection = (items ?? [])
      .map((item) => {
        const game = Array.isArray(item.game) ? item.game[0] : item.game;
        if (!game) return null;
        const normalized = normalizeGameText(game as Game);
        return {
          ...normalized,
          collection_item_id: item.id as string,
          notes: (item.notes as string | null) ?? null,
          is_wishlist: Boolean(item.is_wishlist),
        };
      })
      .filter(Boolean) as typeof collection;
  }

  const { data: statsRaw, error: statsError } = await supabase.rpc(
    "profile_play_stats",
    { target: profile.id }
  );

  if (statsError) {
    return NextResponse.json({ error: statsError.message }, { status: 500 });
  }

  const stats = (statsRaw ?? null) as PlayStats | null;

  return NextResponse.json({
    profile: {
      id: profile.id,
      username: profile.username,
      display_name: profile.display_name,
      avatar_url: profile.avatar_url,
      is_public: isPublic,
    },
    private: false,
    isSelf,
    collection,
    stats,
  });
}
