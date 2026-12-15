import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Resolve the caller's active collection (shared membership first).
 * Creates a personal collection + owner membership when none exists.
 */
export async function ensureCollection(
  db: SupabaseClient,
  userId: string
): Promise<string> {
  const { data: membership } = await db
    .from("collection_members")
    .select("collection_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (membership?.collection_id) {
    return membership.collection_id as string;
  }

  // Legacy fallback: owned collection without membership row yet
  const { data: existing } = await db
    .from("collections")
    .select("id")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (existing?.id) {
    const collectionId = existing.id as string;
    await db.from("collection_members").upsert(
      {
        collection_id: collectionId,
        user_id: userId,
        role: "owner",
      },
      { onConflict: "user_id" }
    );
    return collectionId;
  }

  const { data: created, error } = await db
    .from("collections")
    .insert({ user_id: userId, name: "My Collection" })
    .select("id")
    .single();

  if (error) throw error;

  const collectionId = created.id as string;
  const { error: memberError } = await db.from("collection_members").insert({
    collection_id: collectionId,
    user_id: userId,
    role: "owner",
  });

  if (memberError) {
    // Race: another request may have created membership for this user
    const { data: raced } = await db
      .from("collection_members")
      .select("collection_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (raced?.collection_id) return raced.collection_id as string;
    throw memberError;
  }

  return collectionId;
}
