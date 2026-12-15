"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Share2, Users, X } from "lucide-react";
import type {
  CollectionMember,
  CollectionShareInvite,
  FriendProfile,
} from "@/types/database";

type SharePayload = {
  collectionId: string;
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
}: {
  name: string;
  avatarUrl: string | null;
}) {
  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt=""
        referrerPolicy="no-referrer"
        className="size-8 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-container text-[10px] font-semibold text-on-primary-container">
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
  const [pickerOpen, setPickerOpen] = useState(false);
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
    void (async () => {
      try {
        await load();
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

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
      setPickerOpen(false);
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

  const offline =
    typeof navigator !== "undefined" && navigator.onLine === false;

  if (!data && !error) {
    return (
      <div className="mb-6 rounded-xl border border-secondary/10 bg-surface-container-low px-4 py-3 text-sm text-on-surface-variant">
        {offline
          ? "Sharing needs a connection. Invites stay online-only."
          : "Loading sharing…"}
      </div>
    );
  }

  if (!data) {
    if (offline) {
      return (
        <div className="mb-6 rounded-xl border border-secondary/10 bg-surface-container-low px-4 py-3 text-sm text-on-surface-variant">
          Sharing needs a connection. Invites stay online-only.
        </div>
      );
    }
    return error ? (
      <p className="mb-6 rounded-md bg-error-container px-3 py-2 text-sm text-on-error-container">
        {error}
      </p>
    ) : null;
  }

  const sharedIds = new Set(data.sharedUserIds);
  const inviteable = friends.filter((f) => !sharedIds.has(f.id));
  const isShared = data.members.length > 1;

  return (
    <section className="mb-6 rounded-xl border border-secondary/10 bg-surface p-4 md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-primary">
            <Users className="size-4 shrink-0" aria-hidden />
            <h3 className="text-sm font-semibold tracking-wide">
              {isShared ? "Shared library" : "Share this collection"}
            </h3>
          </div>
          <p className="mt-1 text-sm text-on-surface-variant">
            {isShared
              ? "Everyone here sees the same games. Additions apply for all members."
              : "Invite a friend. When they accept, your libraries merge into one."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPickerOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-on-primary"
        >
          <Share2 className="size-3.5" aria-hidden />
          Invite friend
        </button>
      </div>

      {error && (
        <p className="mt-3 rounded-md bg-error-container px-3 py-2 text-sm text-on-error-container">
          {error}
        </p>
      )}

      {pickerOpen && (
        <div className="mt-4 rounded-lg border border-outline-variant/20 bg-surface-container-low p-3">
          {inviteable.length === 0 ? (
            <p className="text-sm text-on-surface-variant">
              No friends left to invite.{" "}
              <Link href="/friends" className="font-semibold text-primary underline">
                Add friends
              </Link>{" "}
              first.
            </p>
          ) : (
            <ul className="divide-y divide-outline-variant/20">
              {inviteable.map((friend) => {
                const name = labelFor(friend);
                return (
                  <li
                    key={friend.id}
                    className="flex items-center justify-between gap-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Avatar name={name} avatarUrl={friend.avatar_url} />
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
                    <Avatar name={name} avatarUrl={inv.from.avatar_url} />
                    <span className="text-sm text-on-surface">
                      <span className="font-medium">{name}</span> wants to merge
                      libraries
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
                      Waiting on <span className="font-medium">{name}</span>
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
          Members ({data.members.length})
        </p>
        <ul className="mt-2 flex flex-wrap gap-3">
          {data.members.map((member) => {
            const profile = member.profile;
            const name = profile
              ? labelFor(profile)
              : member.role === "owner"
                ? "Owner"
                : "Member";
            return (
              <li key={member.user_id} className="flex items-center gap-2">
                <Avatar name={name} avatarUrl={profile?.avatar_url ?? null} />
                <div className="min-w-0">
                  {profile?.username ? (
                    <Link
                      href={`/u/${profile.username}`}
                      className="block truncate text-sm font-medium text-on-surface hover:underline"
                    >
                      {name}
                    </Link>
                  ) : (
                    <span className="block truncate text-sm font-medium text-on-surface">
                      {name}
                    </span>
                  )}
                  <span className="text-[11px] text-on-surface-variant">
                    {member.role}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
