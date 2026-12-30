"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bot, ChevronRight, LogOut, Pencil, Trash2, Users, X } from "lucide-react";
import { AgentsMcpPanel } from "@/components/AgentsMcpPanel";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { InstallAppBanner } from "@/components/InstallAppBanner";
import { ProfilePageSkeleton } from "@/components/skeletons";
import { SyncStatus } from "@/components/SyncStatus";
import { clearOfflineData } from "@/lib/offline/db";
import { subscribeSnapshots } from "@/lib/offline/snapshot";
import { createClient } from "@/lib/supabase/client";

function initialsFrom(displayName: string, email: string) {
  const source = displayName.trim() || email.trim();
  if (!source) return "?";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

/** Hydrates from IndexedDB; OfflineProvider syncs /api/me in the background. */
export function ProfileForm() {
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [canChangePassword, setCanChangePassword] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftUsername, setDraftUsername] = useState("");
  const [draftIsPublic, setDraftIsPublic] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [bggUsername, setBggUsername] = useState("");
  const [bggImportLoading, setBggImportLoading] = useState(false);
  const [bggError, setBggError] = useState<string | null>(null);
  const [bggMessage, setBggMessage] = useState<string | null>(null);

  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordLoading, setPasswordLoading] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [settingsPanel, setSettingsPanel] = useState<
    "bgg" | "agents" | "delete" | null
  >(null);
  const editingRef = useRef(editing);
  editingRef.current = editing;

  const hydrateFromLocal = useCallback(async () => {
    const { loadMeOfflineAware } = await import("@/lib/offline/mutations");
    const me = await loadMeOfflineAware();
    if (me) {
      setEmail(me.email ?? "");
      const name = me.profile?.displayName ?? "";
      const uname = me.profile?.username ?? "";
      const pub = Boolean(me.profile?.isPublic);
      setDisplayName(name);
      setAvatarUrl(me.profile?.avatarUrl ?? null);
      setUsername(uname);
      setIsPublic(pub);
      setBggUsername(me.profile?.bggUsername ?? "");
      if (!editingRef.current) {
        setDraftName(name);
        setDraftUsername(uname);
        setDraftIsPublic(pub);
      }
    }

    const supabase = createClient();
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (user) {
      if (!me?.email && user.email) setEmail(user.email);
      setCanChangePassword(
        user.identities?.some((identity) => identity.provider === "email") ??
          false
      );
      if (!me?.profile) {
        const metadataName =
          typeof user.user_metadata?.display_name === "string"
            ? user.user_metadata.display_name
            : typeof user.user_metadata?.full_name === "string"
              ? user.user_metadata.full_name
              : typeof user.user_metadata?.name === "string"
                ? user.user_metadata.name
                : "";
        if (metadataName) {
          setDisplayName((prev) => prev || metadataName);
          if (!editingRef.current) {
            setDraftName((prev) => prev || metadataName);
          }
        }
        const metadataAvatar =
          typeof user.user_metadata?.avatar_url === "string"
            ? user.user_metadata.avatar_url
            : typeof user.user_metadata?.picture === "string"
              ? user.user_metadata.picture
              : null;
        if (metadataAvatar) {
          setAvatarUrl((prev) => prev || metadataAvatar);
        }
      }
    }

    setHydrated(true);
  }, []);

  useEffect(() => {
    void hydrateFromLocal();
    return subscribeSnapshots(() => {
      void hydrateFromLocal();
    });
  }, [hydrateFromLocal]);

  const initials = initialsFrom(displayName, email);

  function startEditing() {
    setDraftName(displayName);
    setDraftUsername(username);
    setDraftIsPublic(isPublic);
    setProfileError(null);
    setEditing(true);
  }

  function cancelEditing() {
    setDraftName(displayName);
    setDraftUsername(username);
    setDraftIsPublic(isPublic);
    setProfileError(null);
    setEditing(false);
  }

  async function onSaveProfile(e: FormEvent) {
    e.preventDefault();
    const nextUsername = draftUsername.trim().toLowerCase();
    if (!USERNAME_RE.test(nextUsername)) {
      setProfileError(
        "Username must be 3–20 characters: lowercase letters, numbers, underscores"
      );
      return;
    }

    setProfileLoading(true);
    setProfileError(null);

    try {
      const { updateProfileOfflineAware } = await import(
        "@/lib/offline/mutations"
      );
      const { me } = await updateProfileOfflineAware({
        displayName: draftName,
        username: nextUsername,
        isPublic: draftIsPublic,
      });
      const saved = me?.profile?.displayName ?? draftName;
      setDisplayName(saved);
      setDraftName(saved);
      setUsername(me?.profile?.username ?? nextUsername);
      setDraftUsername(me?.profile?.username ?? nextUsername);
      setIsPublic(Boolean(me?.profile?.isPublic ?? draftIsPublic));
      setDraftIsPublic(Boolean(me?.profile?.isPublic ?? draftIsPublic));
      setEditing(false);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "Failed to update");
    } finally {
      setProfileLoading(false);
    }
  }

  function openPasswordModal() {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordError(null);
    setPasswordMessage(null);
    setPasswordOpen(true);
  }

  function closePasswordModal() {
    if (passwordLoading) return;
    setPasswordOpen(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordError(null);
    setPasswordMessage(null);
  }

  async function onChangePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordMessage(null);

    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setPasswordLoading(true);
    const supabase = createClient();

    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email,
      password: currentPassword,
    });
    if (verifyError) {
      setPasswordLoading(false);
      setPasswordError("Current password is incorrect.");
      return;
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });
    setPasswordLoading(false);
    if (updateError) {
      setPasswordError(updateError.message);
      return;
    }

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordMessage("Password updated.");
  }

  async function onDeleteAccount() {
    setDeleteError(null);
    setDeleteLoading(true);
    try {
      const res = await fetch("/api/account", { method: "DELETE" });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(body.error || "Failed to delete account.");
      }

      try {
        await clearOfflineData();
      } catch {
        // Best-effort local cleanup
      }

      const supabase = createClient();
      await supabase.auth.signOut();
      setDeleteOpen(false);
      router.push("/");
      router.refresh();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete account."
      );
      setDeleteLoading(false);
    }
  }

  async function onSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  async function onImportBggCollection(e: FormEvent) {
    e.preventDefault();
    const bggUser = bggUsername.trim();
    if (!bggUser) {
      setBggError("Enter your BoardGameGeek username.");
      setBggMessage(null);
      return;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setBggError("BGG import needs an internet connection.");
      setBggMessage(null);
      return;
    }

    setBggImportLoading(true);
    setBggError(null);
    setBggMessage(null);

    try {
      const res = await fetch("/api/bgg/import-collection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: bggUser }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to import collection");
      }

      setBggUsername(data.username ?? bggUser);
      if (data.total === 0) {
        setBggMessage(
          data.message ||
            "No owned games found. Check the username and that the collection is public."
        );
      } else if (data.added === 0) {
        setBggMessage(
          `All ${data.total} owned game${data.total === 1 ? "" : "s"} already in your collection.`
        );
      } else {
        setBggMessage(
          `Imported ${data.added} game${data.added === 1 ? "" : "s"}` +
            (data.alreadyHad
              ? ` (${data.alreadyHad} already in your collection)`
              : "") +
            "."
        );
      }
      const { updateProfileOfflineAware } = await import(
        "@/lib/offline/mutations"
      );
      await updateProfileOfflineAware({ bggUsername: data.username ?? bggUser });
      const { flushOutbox } = await import("@/lib/offline/sync");
      void flushOutbox();
    } catch (err) {
      setBggError(
        err instanceof Error ? err.message : "Failed to import collection"
      );
    } finally {
      setBggImportLoading(false);
    }
  }

  if (!hydrated) {
    return <ProfilePageSkeleton />;
  }

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-headline)] text-3xl font-bold text-primary md:text-4xl">
            Profile
          </h1>
          <p className="mt-2 text-on-surface-variant">
            Your account details and privacy.
          </p>
        </div>
        <Link
          href="/friends"
          className="inline-flex items-center gap-2 rounded-lg bg-surface-container-high px-3 py-2 text-sm font-bold text-primary transition-colors hover:bg-surface-container-highest"
        >
          <Users className="size-4" />
          Friends
        </Link>
      </div>

      <div className="card-shadow flex flex-col gap-6 rounded-xl border border-secondary/10 bg-surface p-6 md:p-8">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="size-16 shrink-0 rounded-xl border-2 border-surface object-cover"
              />
            ) : (
              <div
                className="flex size-16 shrink-0 items-center justify-center rounded-xl border-2 border-surface bg-primary-container font-semibold text-on-primary-container"
                aria-hidden
              >
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate font-semibold text-on-surface">
                {displayName.trim() || "No display name"}
              </p>
              {username ? (
                <p className="truncate text-sm text-primary">@{username}</p>
              ) : null}
            </div>
          </div>
          {!editing ? (
            <button
              type="button"
              onClick={startEditing}
              aria-label="Edit profile"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-md text-primary transition-colors hover:bg-surface-container-high md:h-auto md:w-auto md:gap-2 md:px-3 md:py-2 md:text-sm md:font-bold"
            >
              <Pencil className="size-4" />
              <span className="hidden md:inline">Edit</span>
            </button>
          ) : null}
        </div>

        <p className="break-words text-sm text-on-surface-variant">{email}</p>

        {editing ? (
          <form onSubmit={onSaveProfile} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-semibold text-on-surface-variant">
                Display name
              </span>
              <input
                required
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                autoFocus
                className="rounded-md bg-surface-container px-3 py-2 text-on-surface outline-none ring-primary focus:ring-1"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-semibold text-on-surface-variant">
                Username
              </span>
              <input
                required
                type="text"
                value={draftUsername}
                onChange={(e) =>
                  setDraftUsername(e.target.value.toLowerCase())
                }
                placeholder="your_username"
                className="rounded-md bg-surface-container px-3 py-2 text-on-surface outline-none ring-primary focus:ring-1"
              />
              <span className="text-xs text-on-surface-variant">
                3–20 characters: a–z, 0–9, underscore
              </span>
            </label>
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={draftIsPublic}
                onChange={(e) => setDraftIsPublic(e.target.checked)}
                className="size-4"
              />
              <span className="font-semibold text-on-surface-variant">
                Public profile (collection & play stats visible to anyone)
              </span>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-semibold text-on-surface-variant">Email</span>
              <p className="rounded-md bg-surface-container-low px-3 py-2 text-on-surface-variant">
                {email}
              </p>
            </label>
            {profileError && (
              <p className="rounded-md bg-error-container px-3 py-2 text-sm text-on-error-container">
                {profileError}
              </p>
            )}
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={cancelEditing}
                disabled={profileLoading}
                className="rounded-md px-4 py-2 text-sm font-bold text-on-surface-variant transition-colors hover:bg-surface-container-high disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={profileLoading}
                className="rounded-md bg-primary px-4 py-2 text-sm font-bold text-on-primary disabled:opacity-60"
              >
                {profileLoading ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        ) : (
          <dl className="flex flex-col gap-4 text-sm">
            <div className="flex flex-col gap-1">
              <dt className="font-semibold text-on-surface-variant">
                Display name
              </dt>
              <dd className="text-on-surface">{displayName.trim() || "—"}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="font-semibold text-on-surface-variant">Username</dt>
              <dd className="text-on-surface">
                {username ? (
                  <Link
                    href={`/u/${username}`}
                    className="font-medium text-primary hover:underline"
                  >
                    @{username}
                  </Link>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="font-semibold text-on-surface-variant">
                Profile visibility
              </dt>
              <dd className="text-on-surface">
                {isPublic ? "Public" : "Private"}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="font-semibold text-on-surface-variant">Email</dt>
              <dd className="break-words text-on-surface">{email || "—"}</dd>
            </div>
          </dl>
        )}
      </div>

      <div className="card-shadow overflow-hidden rounded-xl border border-secondary/10 bg-surface">
        <button
          type="button"
          onClick={() => setSettingsPanel("bgg")}
          className="flex w-full items-center justify-between gap-3 px-6 py-4 text-left transition-colors hover:bg-surface-container-low md:px-8"
        >
          <span>
            <span className="block font-[family-name:var(--font-headline)] text-lg font-bold text-primary">
              BoardGameGeek
            </span>
            <span className="mt-0.5 block text-sm text-on-surface-variant">
              Import owned games from your public collection.
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-on-surface-variant" />
        </button>
        <button
          type="button"
          onClick={() => setSettingsPanel("agents")}
          className="flex w-full items-center justify-between gap-3 border-t border-outline-variant/20 px-6 py-4 text-left transition-colors hover:bg-surface-container-low md:px-8"
        >
          <span>
            <span className="block font-[family-name:var(--font-headline)] text-lg font-bold text-primary">
              AI Agents
            </span>
            <span className="mt-0.5 flex items-center gap-1.5 text-sm text-on-surface-variant">
              <Bot className="size-3.5" aria-hidden />
              Connect Claude.ai, Cursor, or another MCP host.
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-on-surface-variant" />
        </button>
        <button
          type="button"
          onClick={() => {
            setDeleteError(null);
            setSettingsPanel("delete");
          }}
          className="flex w-full items-center justify-between gap-3 border-t border-outline-variant/20 px-6 py-4 text-left transition-colors hover:bg-surface-container-low md:px-8"
        >
          <span>
            <span className="flex items-center gap-1.5 font-[family-name:var(--font-headline)] text-lg font-bold text-primary">
              <Trash2 className="size-4" aria-hidden />
              Account deletion
            </span>
            <span className="mt-0.5 block text-sm text-on-surface-variant">
              Permanently delete your Tablist account and data.
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-on-surface-variant" />
        </button>
      </div>

      <div className="space-y-3 md:hidden">
        <SyncStatus />
        <InstallAppBanner />
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-outline-variant/30 bg-surface px-4 py-3 text-sm font-semibold tracking-wide text-on-surface-variant transition-colors hover:bg-surface-container-high"
        >
          <LogOut className="size-5" />
          Sign out
        </button>
      </div>

      {canChangePassword ? (
        <div className="card-shadow rounded-xl border border-secondary/10 bg-surface p-6 md:p-8">
          <h2 className="font-[family-name:var(--font-headline)] text-xl font-bold text-primary">
            Security
          </h2>
          <p className="mt-2 text-sm text-on-surface-variant">
            Update the password you use to sign in.
          </p>
          <button
            type="button"
            onClick={openPasswordModal}
            className="mt-4 rounded-lg bg-primary px-4 py-3 font-bold text-on-primary shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:opacity-90 hover:shadow-md active:translate-y-0 active:opacity-100"
          >
            Change password
          </button>
        </div>
      ) : null}

      {settingsPanel ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-primary/40"
            onClick={() => {
              if (!bggImportLoading && !deleteLoading) setSettingsPanel(null);
            }}
            aria-hidden
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-settings-title"
            className="relative z-[70] flex max-h-[min(90vh,44rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-secondary/10 bg-surface shadow-lg"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-outline-variant/20 px-6 py-4">
              <h3
                id="profile-settings-title"
                className="font-[family-name:var(--font-headline)] text-lg font-semibold text-primary"
              >
                {settingsPanel === "bgg"
                  ? "BoardGameGeek"
                  : settingsPanel === "agents"
                    ? "AI Agents"
                    : "Account deletion"}
              </h3>
              <button
                type="button"
                onClick={() => setSettingsPanel(null)}
                disabled={bggImportLoading || deleteLoading}
                aria-label="Close"
                className="rounded-lg p-1 text-on-surface-variant transition-colors hover:bg-surface-container-high disabled:opacity-60"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="overflow-y-auto px-6 py-5">
              {settingsPanel === "bgg" ? (
                <>
                  <p className="text-sm text-on-surface-variant">
                    Import owned games from your public BoardGameGeek
                    collection. Existing titles are kept; nothing is removed.
                    Requires an internet connection.
                  </p>
                  <form
                    onSubmit={onImportBggCollection}
                    className="mt-4 flex flex-col gap-4"
                  >
                    <label className="flex flex-col gap-1 text-sm">
                      <span className="font-semibold text-on-surface-variant">
                        BGG username
                      </span>
                      <input
                        type="text"
                        value={bggUsername}
                        onChange={(e) => setBggUsername(e.target.value)}
                        placeholder="Your BoardGameGeek username"
                        autoComplete="username"
                        disabled={bggImportLoading}
                        className="rounded-md bg-surface-container px-3 py-2 text-on-surface outline-none ring-primary focus:ring-1 disabled:opacity-60"
                      />
                    </label>
                    {bggError && (
                      <p className="rounded-md bg-error-container px-3 py-2 text-sm text-on-error-container">
                        {bggError}
                      </p>
                    )}
                    {bggMessage && (
                      <p className="rounded-md bg-primary-container/40 px-3 py-2 text-sm text-on-surface">
                        {bggMessage}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={bggImportLoading}
                      className="rounded-lg bg-primary px-4 py-3 font-bold text-on-primary shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:opacity-90 hover:shadow-md active:translate-y-0 active:opacity-100 disabled:opacity-60"
                    >
                      {bggImportLoading ? "Importing…" : "Import collection"}
                    </button>
                  </form>
                </>
              ) : null}
              {settingsPanel === "agents" ? <AgentsMcpPanel embedded /> : null}
              {settingsPanel === "delete" ? (
                <>
                  <p className="text-sm text-on-surface-variant">
                    Permanently delete your Tablist account, collection,
                    friendships, and sessions you hosted. This cannot be undone.
                    Guest names you left on other people&apos;s sessions may
                    remain as plain text.
                  </p>
                  {deleteError ? (
                    <p className="mt-3 rounded-md bg-error-container px-3 py-2 text-sm text-on-error-container">
                      {deleteError}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteOpen(true);
                    }}
                    className="mt-4 rounded-lg bg-accent px-4 py-3 font-bold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:opacity-90 hover:shadow-md active:translate-y-0 active:opacity-100"
                  >
                    Delete account
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={deleteOpen}
        title="Delete your account?"
        description={
          <p>
            This permanently removes your account and data from Tablist. Hosted
            game nights and your collection will be deleted. You will be signed
            out immediately.
          </p>
        }
        confirmLabel="Delete forever"
        busyLabel="Deleting…"
        busy={deleteLoading}
        onCancel={() => {
          if (!deleteLoading) setDeleteOpen(false);
        }}
        onConfirm={onDeleteAccount}
      />

      {canChangePassword && passwordOpen ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-primary/40"
            onClick={closePasswordModal}
            aria-hidden
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="change-password-title"
            className="relative z-[70] flex w-full max-w-sm flex-col rounded-2xl border border-secondary/10 bg-surface shadow-lg"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-outline-variant/20 px-6 py-4">
              <h3
                id="change-password-title"
                className="font-[family-name:var(--font-headline)] text-lg font-semibold text-primary"
              >
                Change password
              </h3>
              <button
                type="button"
                onClick={closePasswordModal}
                disabled={passwordLoading}
                aria-label="Close"
                className="rounded-lg p-1 text-on-surface-variant transition-colors hover:bg-surface-container-high disabled:opacity-60"
              >
                <X className="size-5" />
              </button>
            </div>
            <form
              onSubmit={onChangePassword}
              className="flex flex-col gap-4 p-6"
            >
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-semibold text-on-surface-variant">
                  Current password
                </span>
                <input
                  required
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  className="rounded-md bg-surface-container px-3 py-2 outline-none ring-primary focus:ring-1"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-semibold text-on-surface-variant">
                  New password
                </span>
                <input
                  required
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  className="rounded-md bg-surface-container px-3 py-2 outline-none ring-primary focus:ring-1"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-semibold text-on-surface-variant">
                  Confirm new password
                </span>
                <input
                  required
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  className="rounded-md bg-surface-container px-3 py-2 outline-none ring-primary focus:ring-1"
                />
              </label>
              {passwordError && (
                <p className="rounded-md bg-error-container px-3 py-2 text-sm text-on-error-container">
                  {passwordError}
                </p>
              )}
              {passwordMessage && (
                <p className="rounded-md bg-primary-container/40 px-3 py-2 text-sm text-on-surface">
                  {passwordMessage}
                </p>
              )}
              <button
                type="submit"
                disabled={passwordLoading}
                className="rounded-lg bg-primary px-4 py-3 font-bold text-on-primary disabled:opacity-60"
              >
                {passwordLoading ? "Updating…" : "Update password"}
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
