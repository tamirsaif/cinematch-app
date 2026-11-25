import { Container } from "@/components/ui/Container";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading film">
      <div className="h-[26rem] animate-pulse bg-surface md:h-[34rem]" />
      <Container className="mt-10 space-y-4">
        <div className="h-6 w-2/3 animate-pulse rounded bg-surface" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-surface" />
      </Container>
    </div>
  );
}
