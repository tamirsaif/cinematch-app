import { UserRow } from "@/components/UserRow";
import { EmptyState } from "@/components/ui/EmptyState";
import { getFollowList } from "@/server/services/profile-view";
import { tabContext } from "./tab-access";
import { RemoveFollowerButton } from "./RemoveFollowerButton";

export async function FollowListPage({
  username,
  which,
}: {
  username: string;
  which: "followers" | "following";
}) {
  const ctx = await tabContext(username, "canViewFollowLists");
  if (!ctx) return null;
  const people = await getFollowList(username, ctx.viewer?.id ?? null, which);
  const isOwner = ctx.access.relationship === "owner";
  return (
    <section className="max-w-2xl">
      <h2 className="mb-6 font-display text-display-sm capitalize">{which}</h2>
      {people.length === 0 ? (
        <EmptyState
          title={which === "followers" ? "No followers yet" : "Not following anyone yet"}
        />
      ) : (
        <ul className="divide-y divide-line">
          {people.map((u) => (
            <UserRow
              key={u.id}
              user={u}
              action={
                isOwner && which === "followers" ? (
                  <RemoveFollowerButton followerId={u.id} />
                ) : undefined
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
}
