import Link from "next/link";
import { getViewerState } from "@/server/auth/session";
import { pendingRequestCount } from "@/server/services/follows";
import { signOut } from "@/app/(auth)/actions";
import { LinkButton } from "./ui/Button";
import { AccountDropdown } from "./AccountDropdown";

/** Right side of the header: sign-in links, or the viewer's avatar menu. */
export async function AccountMenu() {
  const { user, viewer } = await getViewerState();
  if (!user) {
    return (
      <>
        <Link
          href="/login"
          className="hidden px-2 text-[0.8125rem] text-muted transition-colors hover:text-ink sm:inline"
        >
          Sign in
        </Link>
        <LinkButton href="/signup" size="sm" className="rounded-full px-4">
          <span className="sm:hidden">Sign in</span>
          <span className="hidden sm:inline">Join free</span>
        </LinkButton>
      </>
    );
  }
  if (!viewer) {
    return (
      <LinkButton href="/onboarding" size="sm" className="rounded-full">
        Finish setup
      </LinkButton>
    );
  }
  const requests = viewer.isPrivate ? await pendingRequestCount(viewer.id).catch(() => 0) : 0;
  return <AccountDropdown viewer={viewer} requests={requests} signOutAction={signOut} />;
}
