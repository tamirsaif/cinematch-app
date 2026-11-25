import { Container } from "@/components/ui/Container";
import { LinkButton } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <Container className="py-28 text-center">
      <p className="eyebrow mb-4">404</p>
      <h1 className="font-display text-display-lg">This reel is missing.</h1>
      <p className="mx-auto mt-4 max-w-md text-muted">
        The film or person you&rsquo;re looking for isn&rsquo;t here, or the link has changed.
      </p>
      <LinkButton href="/discover" className="mt-10">
        Back to discover
      </LinkButton>
    </Container>
  );
}
