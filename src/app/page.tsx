import { Container } from "@/components/ui/Container";
import { LinkButton } from "@/components/ui/Button";

export default function HomePage() {
  return (
    <Container className="py-24">
      <p className="eyebrow mb-6 animate-fade-up">Films, by taste</p>
      <h1 className="max-w-4xl animate-fade-up font-display text-display-xl [animation-delay:80ms]">
        Find the films you&rsquo;ll love, and the people who{" "}
        <em className="text-accent">see it too</em>.
      </h1>
      <p className="mt-8 max-w-xl animate-fade-up text-lg text-muted [animation-delay:160ms]">
        Log what you watch, and CineMatch builds a portrait of your taste, recommends what to watch
        next, and tells you who shares your eye.
      </p>
      <div className="mt-10 flex animate-fade-up gap-3 [animation-delay:240ms]">
        <LinkButton href="/discover" size="lg">
          Start discovering
        </LinkButton>
      </div>
    </Container>
  );
}
