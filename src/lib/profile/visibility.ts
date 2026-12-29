export type ProfileViewer = {
  viewerId: string | null;
  ownerId: string;
  isPublic: boolean;
  areFriends: boolean;
};

/** Owner always; public profiles anyone; private profiles accepted friends. */
export function canViewProfile({
  viewerId,
  ownerId,
  isPublic,
  areFriends,
}: ProfileViewer): boolean {
  if (viewerId && viewerId === ownerId) return true;
  if (isPublic) return true;
  if (viewerId && areFriends) return true;
  return false;
}

/** Signed-in non-friends may see that a private profile exists. */
export function canSeePrivateProfilePlaceholder({
  viewerId,
  ownerId,
  isPublic,
  areFriends,
}: ProfileViewer): boolean {
  if (canViewProfile({ viewerId, ownerId, isPublic, areFriends })) return false;
  return Boolean(viewerId);
}
