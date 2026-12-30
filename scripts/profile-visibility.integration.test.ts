import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const appUrl = process.env.APP_URL ?? "http://127.0.0.1:3000";

const enabled = Boolean(url && anonKey && serviceKey);

type TestUser = {
  id: string;
  email: string;
  password: string;
  username: string;
  client: SupabaseClient;
};

function requireEnv() {
  if (!url || !anonKey || !serviceKey) {
    throw new Error("Supabase env is required for integration tests");
  }
}

async function createUser(
  admin: SupabaseClient,
  label: string,
  isPublic: boolean
): Promise<TestUser> {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const email = `${label}.${stamp}@example.test`;
  const password = "visibility-test-pass";
  const username = `${label}${stamp}`.slice(0, 20).toLowerCase();

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: label },
  });
  if (error || !data.user) {
    throw error ?? new Error("Failed to create user");
  }

  const { error: profileError } = await admin
    .from("profiles")
    .update({ username, is_public: isPublic, display_name: label })
    .eq("id", data.user.id);
  if (profileError) throw profileError;

  const { data: collection } = await admin
    .from("collections")
    .select("id")
    .eq("user_id", data.user.id)
    .maybeSingle();

  let collectionId = collection?.id as string | undefined;
  if (!collectionId) {
    const inserted = await admin
      .from("collections")
      .insert({ user_id: data.user.id, name: "My Collection" })
      .select("id")
      .single();
    if (inserted.error) throw inserted.error;
    collectionId = inserted.data.id as string;
  }

  await admin.from("collection_members").upsert(
    {
      collection_id: collectionId,
      user_id: data.user.id,
      role: "owner",
    },
    { onConflict: "user_id" }
  );

  const { data: game, error: gameError } = await admin
    .from("games")
    .insert({
      bgg_id: 900000 + Math.floor(Math.random() * 99999),
      name: `${label} game`,
    })
    .select("id")
    .single();
  if (gameError) throw gameError;

  const { error: itemError } = await admin.from("collection_items").insert({
    collection_id: collectionId,
    game_id: game.id,
  });
  if (itemError) throw itemError;

  const client = createClient(url!, anonKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const signedIn = await client.auth.signInWithPassword({ email, password });
  if (signedIn.error) throw signedIn.error;

  return {
    id: data.user.id,
    email,
    password,
    username,
    client,
  };
}

async function befriend(admin: SupabaseClient, a: TestUser, b: TestUser) {
  const { error } = await admin.from("friendships").insert({
    requester_id: a.id,
    addressee_id: b.id,
    status: "accepted",
  });
  if (error) throw error;
}

async function apiProfile(username: string, accessToken?: string) {
  const headers: Record<string, string> = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const res = await fetch(
    `${appUrl}/api/users/${encodeURIComponent(username)}`,
    { headers }
  );
  const body = await res.json();
  return { res, body };
}

describe("profile visibility integration", { skip: !enabled }, () => {
  let admin: SupabaseClient;
  let anon: SupabaseClient;
  let privateOwner: TestUser;
  let publicOwner: TestUser;
  let friend: TestUser;
  let stranger: TestUser;
  let appUp = false;

  before(async () => {
    requireEnv();
    admin = createClient(url!, serviceKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    anon = createClient(url!, anonKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    privateOwner = await createUser(admin, "privown", false);
    publicOwner = await createUser(admin, "pubown", true);
    friend = await createUser(admin, "friend", false);
    stranger = await createUser(admin, "stranger", false);
    await befriend(admin, privateOwner, friend);
    await befriend(admin, publicOwner, friend);

    try {
      const ping = await fetch(`${appUrl}/api/users/${privateOwner.username}`);
      appUp = ping.status !== 0;
    } catch {
      appUp = false;
    }
  });

  after(async () => {
    if (!admin) return;
    for (const user of [privateOwner, publicOwner, friend, stranger]) {
      if (user?.id) await admin.auth.admin.deleteUser(user.id);
    }
  });

  it("lets the owner read a private collection through RLS", async () => {
    const { data: collectionId } = await privateOwner.client.rpc(
      "visible_profile_collection_id",
      { target: privateOwner.id }
    );
    assert.ok(collectionId);
    const { data: items, error } = await privateOwner.client
      .from("collection_items")
      .select("id")
      .eq("collection_id", collectionId);
    assert.equal(error, null);
    assert.ok((items ?? []).length > 0);
  });

  it("lets an accepted friend read a private collection and stats", async () => {
    const { data: allowed } = await friend.client.rpc("can_view_profile", {
      target: privateOwner.id,
    });
    assert.equal(allowed, true);

    const { data: collectionId } = await friend.client.rpc(
      "visible_profile_collection_id",
      { target: privateOwner.id }
    );
    assert.ok(collectionId);
    const { data: items } = await friend.client
      .from("collection_items")
      .select("id")
      .eq("collection_id", collectionId);
    assert.ok((items ?? []).length > 0);

    const { data: stats } = await friend.client.rpc("profile_play_stats", {
      target: privateOwner.id,
    });
    assert.ok(stats);
  });

  it("hides a private collection from a signed-in non-friend", async () => {
    const { data: allowed } = await stranger.client.rpc("can_view_profile", {
      target: privateOwner.id,
    });
    assert.equal(allowed, false);

    const { data: collectionId } = await stranger.client.rpc(
      "visible_profile_collection_id",
      { target: privateOwner.id }
    );
    assert.equal(collectionId, null);

    const { data: stats } = await stranger.client.rpc("profile_play_stats", {
      target: privateOwner.id,
    });
    assert.equal(stats, null);
  });

  it("lets anyone read a public collection, including signed-out", async () => {
    const { data: collectionId } = await anon.rpc(
      "visible_profile_collection_id",
      { target: publicOwner.id }
    );
    assert.ok(collectionId);
    const { data: items, error } = await anon
      .from("collection_items")
      .select("id")
      .eq("collection_id", collectionId);
    assert.equal(error, null);
    assert.ok((items ?? []).length > 0);

    const { data: stats } = await anon.rpc("profile_play_stats", {
      target: publicOwner.id,
    });
    assert.ok(stats);

    const { data: strangerItems } = await stranger.client
      .from("collection_items")
      .select("id")
      .eq("collection_id", collectionId);
    assert.ok((strangerItems ?? []).length > 0);
  });

  it("hides a private profile from signed-out visitors", async () => {
    const { data: profile } = await anon
      .from("profiles")
      .select("id, username")
      .eq("id", privateOwner.id)
      .maybeSingle();
    assert.equal(profile, null);

    const { data: allowed } = await anon.rpc("can_view_profile", {
      target: privateOwner.id,
    });
    assert.equal(allowed, false);
  });

  it("lets friends find a private profile in search and hides it from fuzzy non-friend search", async () => {
    const { data: friendHits } = await friend.client.rpc("search_users", {
      q: privateOwner.username.slice(0, 6),
    });
    assert.ok(
      (friendHits ?? []).some(
        (row: { id: string }) => row.id === privateOwner.id
      )
    );

    const { data: strangerFuzzy } = await stranger.client.rpc("search_users", {
      q: privateOwner.username.slice(0, 6),
    });
    assert.equal(
      (strangerFuzzy ?? []).some(
        (row: { id: string }) => row.id === privateOwner.id
      ),
      false
    );

    const { data: strangerExact } = await stranger.client.rpc("search_users", {
      q: privateOwner.username,
    });
    assert.ok(
      (strangerExact ?? []).some(
        (row: { id: string }) => row.id === privateOwner.id
      )
    );

    const { data: publicHits } = await stranger.client.rpc("search_users", {
      q: publicOwner.username.slice(0, 6),
    });
    assert.ok(
      (publicHits ?? []).some((row: { id: string }) => row.id === publicOwner.id)
    );
  });

  it("enforces the same rules on the profile API when the app is running", async (t) => {
    if (!appUp) {
      t.skip("Next.js app is not running");
      return;
    }

    const ownerSession = await privateOwner.client.auth.getSession();
    const friendSession = await friend.client.auth.getSession();
    const strangerSession = await stranger.client.auth.getSession();
    const ownerToken = ownerSession.data.session?.access_token;
    const friendToken = friendSession.data.session?.access_token;
    const strangerToken = strangerSession.data.session?.access_token;

    const ownerPrivate = await apiProfile(privateOwner.username, ownerToken);
    assert.equal(ownerPrivate.res.status, 200);
    assert.equal(ownerPrivate.body.private, false);
    assert.ok((ownerPrivate.body.collection ?? []).length > 0);

    const friendPrivate = await apiProfile(privateOwner.username, friendToken);
    assert.equal(friendPrivate.res.status, 200);
    assert.equal(friendPrivate.body.private, false);
    assert.ok((friendPrivate.body.collection ?? []).length > 0);

    const strangerPrivate = await apiProfile(
      privateOwner.username,
      strangerToken
    );
    assert.equal(strangerPrivate.res.status, 200);
    assert.equal(strangerPrivate.body.private, true);
    assert.deepEqual(strangerPrivate.body.collection, []);

    const anonPrivate = await apiProfile(privateOwner.username);
    assert.equal(anonPrivate.res.status, 404);

    const anonPublic = await apiProfile(publicOwner.username);
    assert.equal(anonPublic.res.status, 200);
    assert.equal(anonPublic.body.private, false);
    assert.ok((anonPublic.body.collection ?? []).length > 0);

    const strangerPublic = await apiProfile(publicOwner.username, strangerToken);
    assert.equal(strangerPublic.res.status, 200);
    assert.equal(strangerPublic.body.private, false);
    assert.ok((strangerPublic.body.collection ?? []).length > 0);
  });
});
