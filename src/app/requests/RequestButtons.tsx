"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { respondAction } from "@/app/social-actions";

export function RequestButtons({ requesterId }: { requesterId: string }) {
  const [result, setResult] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (result) return <span className="text-sm text-subtle">{result}</span>;
  const respond = (accept: boolean) =>
    start(async () => {
      const res = await respondAction(requesterId, accept);
      setResult(res.ok ? (accept ? "Accepted" : "Declined") : res.error);
    });
  return (
    <div className="flex gap-2">
      <Button size="sm" disabled={pending} onClick={() => respond(true)}>
        Accept
      </Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => respond(false)}>
        Decline
      </Button>
    </div>
  );
}
