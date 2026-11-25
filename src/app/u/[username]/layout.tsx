import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/ui/Avatar";
import { Container } from "@/components/ui/Container";
import { LinkButton } from "@/components/ui/Button";
import { FollowButton } from "@/components/FollowButton";
import { LockGlyph } from "@/components/UserRow";
import { getViewer } from "@/server/auth/session";
import { loadProfile, profileHeaderDto } from "@/server/services/profile-view";
import { ProfileTabs } from "./ProfileTabs";
import { CompatibilityBadge } from "./CompatibilityBadge";
import { Suspense } from "react";

export async function generateMetadata({
  params,
}: LayoutProps<"/u/[username]">): Promise<Metadata> {
  const { username } = await params;
  // Metadata only uses minimal-card fields, so it never leaks private data.
  const loaded = await loadProfile(username, null);
  if (!loaded) return { title: "Not found" };
  return { title: `${loaded.profile.displayName} (@${loaded.profile.username})` };
}

export default async function ProfileLayout({ params, children }: LayoutProps<"/u/[username]">) {
  const { username } = await params;
  const viewer = await getViewer();
  const loaded = await loadProfile(username, viewer?.id ?? null);
  if (!loaded) notFound();
  const p = profileHeaderDto(loaded);
  const isOwner = p.access.relationship === "owner";

  return (
    <div>
      <div className="border-b border-line bg-[radial-gradient(ellipse_at_top,var(--color-surface-2),transparent_70%)]">
        <Container className="pt-14 pb-0">
          <div className="flex flex-col gap-8 md:flex-row md:items-end">
            <Avatar
              name={p.displayName}
              seed={p.username}
              src={p.avatarUrl}
              size="xl"
              className="ring-2 ring-line-strong"
            />
            <div className="min-w-0 flex-1">
              <p className="eyebrow mb-2">
                @{p.username}
                {p.isPrivate && <LockGlyph />}
              </p>
              <h1 className="font-display text-display-lg text-balance">{p.displayName}</h1>
              {p.bio && <p className="mt-3 max-w-2xl whitespace-pre-line text-muted">{p.bio}</p>}
              <p className="mt-4 flex gap-5 text-sm text-muted">
                <FollowCount
                  username={p.username}
                  kind="followers"
                  n={p.counts.followers}
                  linked={p.access.canViewFollowLists}
                />
                <FollowCount
                  username={p.username}
                  kind="following"
                  n={p.counts.following}
                  linked={p.access.canViewFollowLists}
                />
              </p>
            </div>
            <div className="flex flex-col items-start gap-4 md:items-end">
              {isOwner ? (
                <LinkButton href="/settings" variant="secondary">
                  Edit profile
                </LinkButton>
              ) : viewer ? (
                <FollowButton
                  targetId={p.id}
                  initial={p.access.followAction}
                  isPrivate={p.isPrivate}
                />
              ) : (
                <LinkButton href={`/login?next=/u/${p.username}`}>Sign in to follow</LinkButton>
              )}
              {p.access.canComputeCompatibility && viewer && (
                <Suspense
                  fallback={<div className="h-16 w-56 animate-pulse rounded-card bg-surface" />}
                >
                  <CompatibilityBadge username={p.username} />
                </Suspense>
              )}
            </div>
          </div>
          {p.access.canViewFull && (
            <ProfileTabs username={p.username} showWatchlist={p.access.canViewWatchlist} />
          )}
        </Container>
      </div>

      <Container className="py-12">
        {p.access.canViewFull ? (
          children
        ) : (
          <PrivateNotice relationship={p.access.relationship} name={p.displayName} />
        )}
      </Container>
    </div>
  );
}

function FollowCount({
  username,
  kind,
  n,
  linked,
}: {
  username: string;
  kind: "followers" | "following";
  n: number;
  linked: boolean;
}) {
  const text = (
    <>
      <span className="font-medium text-ink tabular-nums">{n.toLocaleString()}</span>{" "}
      {kind === "followers" ? (n === 1 ? "follower" : "followers") : "following"}
    </>
  );
  return linked ? (
    <Link href={`/u/${username}/${kind}`} className="hover:text-ink">
      {text}
    </Link>
  ) : (
    <span>{text}</span>
  );
}

/** The minimal card's body: what a viewer without access sees instead of the profile. */
function PrivateNotice({ relationship, name }: { relationship: string; name: string }) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <span className="mx-auto mb-6 flex size-14 items-center justify-center rounded-full border border-line-strong text-muted">
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden
        >
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      </span>
      <h2 className="font-display text-display-sm">This account is private</h2>
      <p className="mt-3 text-sm text-muted">
        {relationship === "pending"
          ? `Your request is waiting for ${name} to accept it.`
          : relationship === "anonymous"
            ? "Sign in and send a follow request to see their films, reviews and taste."
            : `Follow ${name} to see their films, reviews and taste once they accept.`}
      </p>
    </div>
  );
}
