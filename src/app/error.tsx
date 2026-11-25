"use client";

import { useEffect } from "react";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";

/**
 * Shown when a page throws. The most likely cause in a demo is a paused Supabase
 * project or TMDB being unreachable, so the copy says "try again" rather than blaming
 * the user. Error details stay in the server logs.
 */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <Container className="py-28 text-center">
      <p className="eyebrow mb-4">Intermission</p>
      <h1 className="font-display text-display-lg">Something went wrong backstage.</h1>
      <p className="mx-auto mt-4 max-w-md text-muted">
        We couldn&rsquo;t load this page. It&rsquo;s usually temporary, so please try again in a
        moment.
      </p>
      <Button onClick={reset} className="mt-10">
        Try again
      </Button>
      {error.digest && <p className="mt-6 text-xs text-subtle">Reference: {error.digest}</p>}
    </Container>
  );
}
