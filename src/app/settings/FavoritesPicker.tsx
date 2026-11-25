"use client";

import Image from "next/image";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { posterUrl, profileUrl } from "@/lib/images";
import type { ActionResult } from "@/lib/action-result";
import { pickerSearchAction, type PickerItem } from "./actions";

/**
 * Choose up to four films or people, in order. Search runs through a server action
 * (TMDB's token stays on the server); "Save" sends the ordered ids.
 */
export function FavoritesPicker({
  kind,
  title,
  initial,
  onSave,
}: {
  kind: "movie" | "person";
  title: string;
  initial: PickerItem[];
  onSave: (ids: number[]) => Promise<ActionResult>;
}) {
  const [items, setItems] = useState(initial);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PickerItem[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
  const [, startSearch] = useTransition();
  const full = items.length >= 4;

  useEffect(() => {
    if (query.trim().length < 2) return;
    // Debounce typing so we don't search on every keystroke.
    const t = setTimeout(() => {
      startSearch(async () => {
        const res = await pickerSearchAction(kind, query);
        setResults(res.ok ? res.data : []);
      });
    }, 300);
    return () => clearTimeout(t);
  }, [query, kind]);

  const img = (i: PickerItem) =>
    kind === "movie" ? posterUrl(i.image, "w185") : profileUrl(i.image);
  const move = (from: number, to: number) => {
    const next = [...items];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    setItems(next);
  };

  return (
    <div className="rounded-card border border-line p-5">
      <p className="mb-4 text-sm font-medium">{title}</p>
      <ol className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => {
          const item = items[i];
          return (
            <li
              key={i}
              className="relative flex min-h-24 flex-col rounded-md border border-dashed border-line p-2 text-xs"
            >
              {item ? (
                <>
                  <div className="flex items-center gap-2">
                    {img(item) && (
                      <span className="relative h-12 w-8 shrink-0 overflow-hidden rounded-sm bg-surface-2">
                        <Image src={img(item)!} alt="" fill sizes="32px" className="object-cover" />
                      </span>
                    )}
                    <span className="line-clamp-2">{item.label}</span>
                  </div>
                  <div className="mt-auto flex gap-1 pt-2 text-subtle">
                    <button
                      type="button"
                      aria-label={`Move ${item.label} earlier`}
                      disabled={i === 0}
                      onClick={() => move(i, i - 1)}
                      className="px-1 hover:text-ink disabled:opacity-30"
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${item.label} later`}
                      disabled={i === items.length - 1}
                      onClick={() => move(i, i + 1)}
                      className="px-1 hover:text-ink disabled:opacity-30"
                    >
                      →
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${item.label}`}
                      onClick={() => setItems(items.filter((_, j) => j !== i))}
                      className="ml-auto px-1 hover:text-danger"
                    >
                      ✕
                    </button>
                  </div>
                </>
              ) : (
                <span className="m-auto text-subtle">Empty</span>
              )}
            </li>
          );
        })}
      </ol>
      <input
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          if (e.target.value.trim().length < 2) setResults([]);
        }}
        disabled={full}
        placeholder={
          full ? "Remove one to add another" : kind === "movie" ? "Search films…" : "Search people…"
        }
        aria-label={`Search to add to ${title}`}
        className="field"
      />
      {results.length > 0 && !full && (
        <ul className="mt-2 max-h-64 overflow-y-auto rounded-md border border-line bg-surface">
          {results.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                disabled={items.some((i) => i.id === r.id)}
                onClick={() => {
                  setItems([...items, r].slice(0, 4));
                  setQuery("");
                  setResults([]);
                }}
                className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-surface-2 disabled:opacity-40"
              >
                {r.label}
                {r.sub && <span className="text-xs text-subtle">{r.sub}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex items-center gap-3">
        <Button
          size="sm"
          disabled={saving}
          onClick={() =>
            startSave(async () => {
              const res = await onSave(items.map((i) => i.id));
              setMessage(res.ok ? "Saved." : res.error);
            })
          }
        >
          {saving ? "Saving…" : "Save"}
        </Button>
        {message && (
          <span role="status" className="text-sm text-muted">
            {message}
          </span>
        )}
      </div>
    </div>
  );
}
