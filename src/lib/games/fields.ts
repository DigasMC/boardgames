/** Columns needed by collection cards, filters, session lists, and stats. */
export const GAME_SUMMARY_COLUMNS = [
  "id",
  "bgg_id",
  "name",
  "image_url",
  "thumbnail_url",
  "min_players",
  "max_players",
  "min_playtime",
  "max_playtime",
  "playing_time",
  "weight",
  "bgg_rating",
  "year_published",
  "categories",
  "mechanics",
  "fetched_at",
  "created_at",
  "updated_at",
].join(", ");

export const COLLECTION_SUMMARY_SELECT = `id, notes, is_wishlist, game:games(${GAME_SUMMARY_COLUMNS})`;

export const SESSION_SUMMARY_SELECT = `
  *,
  host:profiles!sessions_host_id_fkey(id, username, display_name, avatar_url),
  session_games(id, game:games(${GAME_SUMMARY_COLUMNS})),
  session_players(*, profile:profiles!session_players_user_id_fkey(id, username, display_name, avatar_url)),
  session_teams(*),
  session_scores(*)
`;

export function wantsSummary(url: URL): boolean {
  const value = url.searchParams.get("summary");
  return value === "1" || value === "true";
}
