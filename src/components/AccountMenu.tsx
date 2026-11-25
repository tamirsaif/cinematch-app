import Link from "next/link";
import { getViewerState } from "@/server/auth/session";
import { signOut } from "@/app/(auth)/actions";
import { Avatar } from "./ui/Avatar";
import { LinkButton } from "./ui/Button";

/** Right side of the header: sign-in links, or the viewer's avatar menu. */
export async function AccountMenu() {
  const { user, viewer } = await getViewerState();
  if (!user) {
    return (
      <>
        <Link href="/login" className="text-sm text-muted hover:text-ink">
          Sign in
        </Link>
        <LinkButton href="/signup" size="sm">
          Join
        </LinkButton>
      </>
    );
  }
  if (!viewer)
    return (
      <LinkButton href="/onboarding" size="sm">
        Finish setup
      </LinkButton>
    );

  return (
    <details className="group relative">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full [&::-webkit-details-marker]:hidden">
        <Avatar name={viewer.displayName} seed={viewer.username} src={viewer.avatarUrl} size="sm" />
        <span className="sr-only">Account menu</span>
      </summary>
      <div className="absolute right-0 mt-2 w-52 animate-fade-in overflow-hidden rounded-md border border-line bg-surface py-1 text-sm shadow-2xl">
        <p className="truncate px-4 pt-2 pb-3 text-xs text-subtle">@{viewer.username}</p>
        <MenuLink href={`/u/${viewer.username}`}>Profile</MenuLink>
        <MenuLink href="/home">Home</MenuLink>
        <MenuLink href="/requests">Follow requests</MenuLink>
        <MenuLink href="/settings">Settings</MenuLink>
        <form action={signOut} className="mt-1 border-t border-line pt-1">
          <button
            type="submit"
            className="w-full px-4 py-2 text-left text-muted hover:bg-surface-2 hover:text-ink"
          >
            Sign out
          </button>
        </form>
      </div>
    </details>
  );
}

function MenuLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="block px-4 py-2 text-muted hover:bg-surface-2 hover:text-ink">
      {children}
    </Link>
  );
}
