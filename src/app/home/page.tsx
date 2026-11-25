import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { LinkButton } from "@/components/ui/Button";
import { requireViewer } from "@/server/auth/session";

export const metadata: Metadata = { title: "Home" };

export default async function HomeFeedPage() {
  const viewer = await requireViewer("/home");
  return (
    <Container className="py-16">
      <p className="eyebrow mb-3">Welcome back</p>
      <h1 className="font-display text-display-lg">Good to see you, {viewer.displayName}.</h1>
      <LinkButton href="/discover" className="mt-8">
        Find something to watch
      </LinkButton>
    </Container>
  );
}
