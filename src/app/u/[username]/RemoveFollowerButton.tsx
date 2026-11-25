"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { removeFollowerAction } from "@/app/social-actions";

export function RemoveFollowerButton({ followerId }: { followerId: string }) {
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  if (done) return <span className="text-xs text-subtle">Removed</span>;
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          if (!confirm("Remove this follower? They won't be notified.")) return;
          const res = await removeFollowerAction(followerId);
          if (res.ok) setDone(true);
        })
      }
    >
      Remove
    </Button>
  );
}
