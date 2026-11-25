import { Container } from "@/components/ui/Container";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading film">
      <div className="skeleton h-[26rem] md:h-[34rem]" />
      <Container className="mt-10 space-y-4">
        <div className="skeleton h-6 w-2/3 rounded" />
        <div className="skeleton h-4 w-1/2 rounded" />
      </Container>
    </div>
  );
}
