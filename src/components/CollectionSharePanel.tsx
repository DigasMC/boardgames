"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Share2, X } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type {
  CollectionMember,
  CollectionShareInvite,
  FriendProfile,
} from "@/types/database";

type SharePayload = {
  collectionId: string;
  viewerId: string;
  members: Array<CollectionMember & { profile: FriendProfile | null }>;
  incoming: Array<CollectionShareInvite & { from: FriendProfile }>;
  outgoing: Array<CollectionShareInvite & { to: FriendProfile }>;
  sharedUserIds: string[];
};

type FriendRow = FriendProfile & { friendship_id: string };

function labelFor(user: {
  display_name: string | null;
  username: string | null;
}) {
  return user.display_name?.trim() || user.username || "Player";
}

function Avatar({
  name,
  avatarUrl,
  size = "md",
}: {
  name: string;
  avatarUrl: string | null;
  size?: "sm" | "md";
}) {
  const dim = size === "sm" ? "size-6 text-[9px]" : "size-8 text-[10px]";
  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt=""
        referrerPolicy="no-referrer"
        className={`${dim} shrink-0 rounded-full object-cover`}
      />
    );
  }
  return (
    <div
      className={`flex ${dim} shrink-0 items-center justify-center rounded-full bg-primary-container font-semibold text-on-primary-container`}
    >
      {(name || "?").slice(0, 2).toUpperCase()}
    </div>
  );
}

export function CollectionSharePanel({
  onAccepted,
  onMembersChange,
}: {
  onAccepted?: () => void | Promise<void>;
  onMembersChange?: (memberCount: number) => void;
}) {
  const [data, setData] = useState<SharePayload | null>(null);
  const [friends, setFriends] = useState<FriendRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<{
    userId: string;
    name: string;
    leaving: boolean;
  } | null>(null);
  const onMembersChangeRef = useRef(onMembersChange);
  onMembersChangeRef.current = onMembersChange;

  const load = useCallback(async () => {
    const [shareRes, friendsRes] = await Promise.all([
      fetch("/api/collection/share"),
      fetch("/api/friends"),
    ]);
    const shareJson = await shareRes.json();
    const friendsJson = await friendsRes.json();
    if (!shareRes.ok) {
      throw new Error(shareJson.error || "Failed to load sharing");
    }
    const payload = shareJson as SharePayload;
    setData(payload);
    onMembersChangeRef.current?.(payload.members.length);
    if (friendsRes.ok) {
      setFriends((friendsJson.friends ?? []) as FriendRow[]);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const run = () => {
      void load().catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load");
        }
      });
    };
    // Keep sharing off the first collection paint, then load invite state.
    const handle = window.setTimeout(run, 600);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [load]);

  useEffect(() => {
    if (!open || data) return;
    void load().catch((err) => {
      setError(err instanceof Error ? err.message : "Failed to load");
    });
  }, [open, data, load]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !removeTarget) setOpen(false);
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, removeTarget]);

  async function invite(userId: string) {
    setBusyId(userId);
    setError(null);
    try {
      const res = await fetch("/api/collection/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Invite failed");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invite failed");
    } finally {
      setBusyId(null);
    }
  }

  async function respond(inviteId: string, action: "accept" | "decline") {
    setBusyId(inviteId);
    setError(null);
    try {
      const res = await fetch("/api/collection/share", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteId, action }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      if (action === "accept") {
        const { pullSnapshots } = await import("@/lib/offline/sync");
        await pullSnapshots();
        await onAccepted?.();
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusyId(null);
    }
  }

  async function cancelInvite(inviteId: string) {
    setBusyId(inviteId);
    setError(null);
    try {
      const res = await fetch(
        `/api/collection/share?id=${encodeURIComponent(inviteId)}`,
        { method: "DELETE" }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Failed");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusyId(null);
    }
  }

  async function removeMember() {
    if (!removeTarget) return;
    setBusyId(removeTarget.userId);
    setError(null);
    try {
      const res = await fetch(
        `/api/collection/share?userId=${encodeURIComponent(removeTarget.userId)}`,
        { method: "DELETE" }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Failed to remove");
      const { pullSnapshots } = await import("@/lib/offline/sync");
      await pullSnapshots();
      await onAccepted?.();
      setRemoveTarget(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove");
    } finally {
      setBusyId(null);
    }
  }

  const offline =
    typeof navigator !== "undefined" && navigator.onLine === false;

  if (!data && !error) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-full border border-secondary/10 bg-surface-container-high px-2.5 py-1 text-xs font-bold text-on-surface-variant"
      >
        <Share2 className="size-3.5" aria-hidden />
        {offline ? "Offline" : "Share"}
      </button>
    );
  }

  if (!data) {
    if (offline) {
      return (
        <p className="text-xs text-on-surface-variant">
          Sharing needs a connection.
        </p>
      );
    }
    return error ? (
      <p className="rounded-md bg-error-container px-3 py-2 text-sm text-on-error-container">
        {error}
      </p>
    ) : null;
  }

  const sharedIds = new Set(data.sharedUserIds);
  const inviteable = friends.filter((f) => !sharedIds.has(f.id));
  const isShared = data.members.length > 1;
  const viewer = data.members.find((m) => m.user_id === data.viewerId);
  const viewerIsOwner = viewer?.role === "owner";
  const pendingCount = data.incoming.length + data.outgoing.length;
  const badgeLabel = isShared
    ? `Shared with ${data.members.length} people`
    : "Share collection";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={badgeLabel}
        className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-secondary/10 bg-surface-container-high px-2 py-1 text-xs font-bold text-primary transition-colors hover:bg-surface-container-highest"
      >
        {isShared ? (
          <span className="flex items-center">
            {data.members.slice(0, 4).map((member, index) => {
              const profile = member.profile;
              const name = profile
                ? labelFor(profile)
                : member.role === "owner"
                  ? "Owner"
                  : "Member";
              return (
                <span
                  key={member.user_id}
                  className={index === 0 ? "" : "-ml-1.5"}
                  style={{ zIndex: data.members.length - index }}
                >
                  <Avatar
                    name={name}
                    avatarUrl={profile?.avatar_url ?? null}
                    size="sm"
                  />
                </span>
              );
            })}
          </span>
        ) : (
          <Share2 className="size-3.5 shrink-0" aria-hidden />
        )}
        <span>{isShared ? "Shared" : "Share"}</span>
        {pendingCount > 0 ? (
          <span className="rounded-full bg-primary-container px-1.5 py-0.5 text-[10px] text-on-primary-container">
            {pendingCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-primary/40"
            onClick={() => !removeTarget && setOpen(false)}
            aria-hidden
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="collection-share-title"
            className="relative z-[70] flex max-h-[min(90vh,40rem)] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-secondary/10 bg-surface shadow-lg"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-outline-variant/20 px-6 py-4">
              <h3
                id="collection-share-title"
                className="font-[family-name:var(--font-headline)] text-lg font-semibold text-primary"
              >
                {isShared ? "Shared collection" : "Share collection"}
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="rounded-lg p-1 text-on-surface-variant transition-colors hover:bg-surface-container-high"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="overflow-y-auto px-6 py-5">
              <p className="text-sm text-on-surface-variant">
                {isShared
                  ? "Everyone here sees the same games. Additions apply for all members."
                  : "Invite a friend. When they accept, your libraries merge into one."}
              </p>

              {error && (
                <p className="mt-3 rounded-md bg-error-container px-3 py-2 text-sm text-on-error-container">
                  {error}
                </p>
              )}

              {data.incoming.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                    Incoming invites
                  </p>
                  <ul className="mt-2 space-y-2">
                    {data.incoming.map((inv) => {
                      const name = labelFor(inv.from);
                      return (
                        <li
                          key={inv.id}
                          className="flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <Avatar
                              name={name}
                              avatarUrl={inv.from.avatar_url}
                            />
                            <span className="text-sm text-on-surface">
                              <span className="font-medium">{name}</span> wants
                              to merge libraries
                            </span>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={busyId === inv.id}
                              onClick={() => respond(inv.id, "accept")}
                              className="rounded-md bg-primary px-2.5 py-1 text-xs font-bold text-on-primary disabled:opacity-60"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              disabled={busyId === inv.id}
                              onClick={() => respond(inv.id, "decline")}
                              className="rounded-md px-2.5 py-1 text-xs font-bold text-on-surface-variant hover:bg-surface-container-high disabled:opacity-60"
                            >
                              Decline
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                  Members ({data.members.length})
                </p>
                <ul className="mt-2 space-y-2">
                  {data.members.map((member) => {
                    const profile = member.profile;
                    const name = profile
                      ? labelFor(profile)
                      : member.role === "owner"
                        ? "Owner"
                        : "Member";
                    const isSelf = member.user_id === data.viewerId;
                    const canRemove =
                      isShared &&
                      (isSelf || (viewerIsOwner && member.role !== "owner"));
                    return (
                      <li
                        key={member.user_id}
                        className="flex items-center justify-between gap-3"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <Avatar
                            name={name}
                            avatarUrl={profile?.avatar_url ?? null}
                          />
                          <div className="min-w-0">
                            {profile?.username ? (
                              <Link
                                href={`/u/${profile.username}`}
                                className="block truncate text-sm font-medium text-on-surface hover:underline"
                              >
                                {name}
                                {isSelf ? " (you)" : ""}
                              </Link>
                            ) : (
                              <span className="block truncate text-sm font-medium text-on-surface">
                                {name}
                                {isSelf ? " (you)" : ""}
                              </span>
                            )}
                            <span className="text-[11px] text-on-surface-variant">
                              {member.role}
                            </span>
                          </div>
                        </div>
                        {canRemove ? (
                          <button
                            type="button"
                            disabled={busyId === member.user_id}
                            onClick={() =>
                              setRemoveTarget({
                                userId: member.user_id,
                                name,
                                leaving: isSelf,
                              })
                            }
                            className="rounded-md px-2 py-1 text-xs font-bold text-on-surface-variant hover:bg-error-container/40 hover:text-error disabled:opacity-60"
                          >
                            {isSelf ? "Leave" : "Remove"}
                          </button>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </div>

              {data.outgoing.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                    Pending invites
                  </p>
                  <ul className="mt-2 space-y-2">
                    {data.outgoing.map((inv) => {
                      const name = labelFor(inv.to);
                      return (
                        <li
                          key={inv.id}
                          className="flex items-center justify-between gap-2"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <Avatar name={name} avatarUrl={inv.to.avatar_url} />
                            <span className="truncate text-sm text-on-surface">
                              Waiting on{" "}
                              <span className="font-medium">{name}</span>
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={busyId === inv.id}
                            onClick={() => cancelInvite(inv.id)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-bold text-on-surface-variant hover:bg-error-container/40 hover:text-error disabled:opacity-60"
                          >
                            <X className="size-3.5" />
                            Cancel
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                  Add people
                </p>
                {inviteable.length === 0 ? (
                  <p className="mt-2 text-sm text-on-surface-variant">
                    No friends left to invite.{" "}
                    <Link
                      href="/friends"
                      className="font-semibold text-primary underline"
                    >
                      Add friends
                    </Link>{" "}
                    first.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-outline-variant/20">
                    {inviteable.map((friend) => {
                      const name = labelFor(friend);
                      return (
                        <li
                          key={friend.id}
                          className="flex items-center justify-between gap-3 py-2"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <Avatar
                              name={name}
                              avatarUrl={friend.avatar_url}
                            />
                            <span className="truncate text-sm font-medium text-on-surface">
                              {name}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={busyId === friend.id}
                            onClick={() => invite(friend.id)}
                            className="rounded-md bg-primary px-2.5 py-1 text-xs font-bold text-on-primary disabled:opacity-60"
                          >
                            Share
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title={
          removeTarget?.leaving
            ? "Leave this shared collection?"
            : `Remove ${removeTarget?.name ?? "this person"}?`
        }
        description={
          <p>
            {removeTarget?.leaving
              ? "You will keep a personal copy of the current games. The shared library stays with the other members."
              : "They will keep a personal copy of the current games and lose access to this shared library."}
          </p>
        }
        confirmLabel={removeTarget?.leaving ? "Leave" : "Remove"}
        busyLabel={removeTarget?.leaving ? "Leaving…" : "Removing…"}
        busy={Boolean(removeTarget && busyId === removeTarget.userId)}
        onCancel={() => {
          if (!busyId) setRemoveTarget(null);
        }}
        onConfirm={() => void removeMember()}
      />
    </>
  );
}
