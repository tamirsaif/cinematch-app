import { Suspense } from "react";
import { Container } from "./ui/Container";
import { Wordmark } from "./Wordmark";
import { HeaderShell } from "./HeaderShell";
import { NavLinks } from "./NavLinks";
import { SearchPalette } from "./search/SearchPalette";
import { AccountMenu } from "./AccountMenu";
import { getSessionUser } from "@/server/auth/session";

/**
 * Wordmark, primary nav, instant search and the account menu. On phones the nav links
 * fold into the account menu and search becomes an icon, so nothing ever wraps.
 */
export function SiteHeader() {
  return (
    <HeaderShell>
      <Container className="flex h-16 items-center gap-3 sm:gap-6">
        <Wordmark />
        <Suspense fallback={<span className="hidden md:block" />}>
          <SignedInNav />
        </Suspense>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <SearchPalette />
          <Suspense fallback={<span className="skeleton size-8 rounded-full" />}>
            <AccountMenu />
          </Suspense>
        </div>
      </Container>
    </HeaderShell>
  );
}

async function SignedInNav() {
  const user = await getSessionUser();
  return <NavLinks signedIn={!!user} />;
}
