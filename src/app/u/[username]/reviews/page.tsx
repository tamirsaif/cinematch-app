import { ReviewCard } from "@/components/ReviewCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { LinkButton } from "@/components/ui/Button";
import { getUserReviews } from "@/server/services/profile-view";
import { tabContext } from "../tab-access";

export default async function ReviewsTab({
  params,
  searchParams,
}: PageProps<"/u/[username]/reviews">) {
  const { username } = await params;
  const sp = await searchParams;
  const ctx = await tabContext(username, "canViewActivity");
  if (!ctx) return null;
  const { reviews, nextCursor } = await getUserReviews(
    username,
    ctx.viewer?.id ?? null,
    typeof sp.after === "string" ? sp.after : undefined,
  );
  return (
    <section className="max-w-3xl">
      {reviews.length === 0 ? (
        <EmptyState title="No reviews yet" />
      ) : (
        reviews.map((r) => <ReviewCard key={r.id} review={r} />)
      )}
      {nextCursor && (
        <div className="mt-8">
          <LinkButton variant="secondary" href={`/u/${username}/reviews?after=${nextCursor}`}>
            Older reviews
          </LinkButton>
        </div>
      )}
    </section>
  );
}
