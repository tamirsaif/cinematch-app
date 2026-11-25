import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { EmptyState } from "@/components/ui/EmptyState";
import { UserRow } from "@/components/UserRow";
import { requireViewer } from "@/server/auth/session";
import { pendingRequests } from "@/server/services/follows";
import { timeAgo } from "@/lib/format";
import { RequestButtons } from "./RequestButtons";

export const metadata: Metadata = { title: "Follow requests" };

export default async function RequestsPage() {
  const viewer = await requireViewer("/requests");
  const requests = await pendingRequests(viewer.id);
  return (
    <Container className="max-w-2xl py-14">
      <p className="eyebrow mb-3">Requests</p>
      <h1 className="font-display text-display-lg">Who wants to follow you</h1>
      <div className="mt-10">
        {requests.length === 0 ? (
          <EmptyState title="No pending requests">
            {viewer.isPrivate
              ? "When someone asks to follow you, they'll appear here."
              : "Your account is public, so people can follow you without asking."}
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line">
            {requests.map((r) => (
              <UserRow
                key={r.user.id}
                user={r.user}
                meta={<span> · {timeAgo(r.requestedAt)}</span>}
                action={<RequestButtons requesterId={r.user.id} />}
              />
            ))}
          </ul>
        )}
      </div>
    </Container>
  );
}
