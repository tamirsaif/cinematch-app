"use client";

import { useOptimistic, useState, useTransition } from "react";
import { RatingInput } from "@/components/RatingInput";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { ActionResult } from "@/lib/action-result";
import {
  deleteReviewAction,
  saveReviewAction,
  setRatingAction,
  setWatchedAction,
  setWatchlistAction,
} from "./actions";

export type ActionState = {
  watched: boolean;
  rating: number | null;
  inWatchlist: boolean;
  review: string | null;
};

/**
 * The viewer's controls on a movie page: watched, rating, watchlist and review.
 * Updates are optimistic (the UI changes immediately) and roll back if the server
 * refuses, with the error shown underneath.
 */
export function MovieActions({ movieId, initial }: { movieId: number; initial: ActionState }) {
  const [state, setOptimistic] = useOptimistic(
    initial,
    (s: ActionState, patch: Partial<ActionState>) => ({
      ...s,
      ...patch,
    }),
  );
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  function run(patch: Partial<ActionState>, action: () => Promise<ActionResult<unknown>>) {
    setError(null);
    startTransition(async () => {
      setOptimistic(patch);
      const res = await action();
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <div className="rounded-card border border-line bg-surface/80 p-5">
      <div className="grid grid-cols-2 gap-2">
        <ToggleButton
          active={state.watched}
          onClick={() =>
            run(
              state.watched
                ? { watched: false, rating: null, review: null }
                : { watched: true, inWatchlist: false },
              () => setWatchedAction(movieId, !state.watched),
            )
          }
          label={state.watched ? "Watched" : "Mark watched"}
          icon={<EyeIcon />}
        />
        <ToggleButton
          active={state.inWatchlist}
          disabled={state.watched}
          onClick={() =>
            run({ inWatchlist: !state.inWatchlist }, () =>
              setWatchlistAction(movieId, !state.inWatchlist),
            )
          }
          label={state.inWatchlist ? "On watchlist" : "Watchlist"}
          icon={<ClockIcon />}
        />
      </div>

      <div className="mt-5 border-t border-line pt-5">
        <p className="eyebrow mb-3">{state.rating ? "Your rating" : "Rate it"}</p>
        <RatingInput
          value={state.rating}
          onChange={(rating) =>
            run(
              {
                rating,
                watched: state.watched || rating !== null,
                inWatchlist: rating ? false : state.inWatchlist,
              },
              () => setRatingAction(movieId, rating),
            )
          }
        />
      </div>

      <div className="mt-5 border-t border-line pt-5">
        {editing ? (
          <ReviewEditor
            initial={state.review ?? ""}
            onCancel={() => setEditing(false)}
            onSave={(body) => {
              setEditing(false);
              run({ review: body, watched: true, inWatchlist: false }, () =>
                saveReviewAction(movieId, body),
              );
            }}
          />
        ) : state.review ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
              Edit your review
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (confirm("Delete your review? Your rating stays.")) {
                  run({ review: null }, () => deleteReviewAction(movieId));
                }
              }}
            >
              Delete review
            </Button>
          </div>
        ) : (
          <Button variant="secondary" size="sm" className="w-full" onClick={() => setEditing(true)}>
            Write a review
          </Button>
        )}
      </div>

      <p
        role="status"
        aria-live="polite"
        className={cn("mt-3 text-sm", error ? "text-danger" : "sr-only")}
      >
        {error ?? (pending ? "Saving…" : "")}
      </p>
    </div>
  );
}

function ReviewEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: string;
  onSave: (body: string) => void;
  onCancel: () => void;
}) {
  const [body, setBody] = useState(initial);
  const trimmed = body.trim();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (trimmed) onSave(trimmed);
      }}
      className="space-y-3"
    >
      <label htmlFor="review-body" className="eyebrow block">
        Your review
      </label>
      <textarea
        id="review-body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={5000}
        autoFocus
        rows={6}
        placeholder="What stayed with you?"
        className="field resize-y font-display text-base leading-relaxed"
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-subtle">{body.length.toLocaleString()} / 5,000</span>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={!trimmed}>
            Save review
          </Button>
        </div>
      </div>
    </form>
  );
}

function ToggleButton({
  active,
  label,
  icon,
  onClick,
  disabled,
}: {
  active: boolean;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex h-11 items-center justify-center gap-2 rounded-md border text-sm font-medium transition-colors",
        active
          ? "border-accent/50 bg-accent-soft text-accent-strong"
          : "border-line-strong text-muted hover:border-muted hover:text-ink",
        "disabled:cursor-not-allowed disabled:opacity-40",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function EyeIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
function ClockIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}
