"use client";

import { useState, useTransition } from "react";
import { Button } from "./ui/Button";
import { followAction, unfollowAction } from "@/app/social-actions";
import type { FollowAction } from "@/server/access/policy";

const LABELS: Record<Exclude<FollowAction, "none">, string> = {
  follow: "Follow",
  request: "Request to follow",
  requested: "Requested",
  following: "Following",
};

/**
 * Follow / request / cancel / unfollow. The server decides the resulting state (a
 * private account turns "follow" into a pending request), and we show what it returns.
 */
export function FollowButton({
  targetId,
  initial,
  isPrivate,
}: {
  targetId: string;
  initial: FollowAction;
  isPrivate: boolean;
}) {
  const [state, setState] = useState(initial);
  const [hover, setHover] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (state === "none") return null;

  function click() {
    setError(null);
    start(async () => {
      if (state === "follow" || state === "request") {
        const res = await followAction(targetId);
        if (res.ok) setState(res.data === "ACCEPTED" ? "following" : "requested");
        else setError(res.error);
      } else {
        if (
          state === "following" &&
          isPrivate &&
          !confirm("Unfollow? You'll need to request again to see their profile.")
        )
          return;
        const res = await unfollowAction(targetId);
        if (res.ok) setState(isPrivate ? "request" : "follow");
        else setError(res.error);
      }
    });
  }

  const active = state === "following" || state === "requested";
  const label =
    active && hover ? (state === "following" ? "Unfollow" : "Cancel request") : LABELS[state];
  return (
    <div>
      <Button
        variant={active ? "secondary" : "primary"}
        onClick={click}
        disabled={pending}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onFocus={() => setHover(true)}
        onBlur={() => setHover(false)}
        className="min-w-36"
      >
        {label}
      </Button>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
