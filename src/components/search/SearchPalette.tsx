"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { posterUrl } from "@/lib/images";
import { cn } from "@/lib/cn";
import type { SearchResponse } from "@/app/api/search/route";

/**
 * Instant search ("command palette"). Opens from the header button, ⌘K / Ctrl+K or "/".
 *
 * - Results appear as you type: requests are debounced (180ms), cached per query, and a
 *   newer keystroke cancels the request in flight, so results never arrive out of order.
 * - Keyboard: ↑/↓ move through results, Enter opens, Esc closes. The input keeps focus
 *   and the list follows the WAI-ARIA combobox/listbox pattern (aria-activedescendant).
 * - Empty field: recent searches (this browser only) and quick links.
 */

type Item =
  | { kind: "film"; href: string; film: SearchResponse["films"][number] }
  | { kind: "person"; href: string; person: SearchResponse["people"][number] }
  | { kind: "link"; href: string; label: string; hint?: string };

const RECENT_KEY = "cinematch:recent-searches";
const cache = new Map<string, SearchResponse>();
/** Queries whose request failed: cached as empty for this session of the palette only. */
const failed = new Set<string>();

function readRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]").slice(0, 5);
  } catch {
    return [];
  }
}
function saveRecent(q: string) {
  try {
    const next = [q, ...readRecent().filter((r) => r.toLowerCase() !== q.toLowerCase())].slice(
      0,
      5,
    );
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: recent searches are a convenience only */
  }
}

export function SearchPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // Results live in the module-level cache; this counter re-renders when one arrives.
  const [, setVersion] = useState(0);
  const [activeRaw, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const listId = useId();

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActive(0);
    for (const key of failed) cache.delete(key);
    failed.clear();
  }, []);

  // Global shortcuts: ⌘K / Ctrl+K anywhere, "/" when not typing in a field.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const typing =
        e.target instanceof HTMLElement &&
        e.target.closest("input, textarea, select, [contenteditable]");
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setRecent(readRecent());
        setOpen((o) => !o);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 10);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Fetch results as the query changes. Everything else (loading, data) is derived
  // from the cache during render, so there's no state to keep in sync.
  useEffect(() => {
    const q = query.trim();
    const key = q.toLowerCase();
    if (q.length < 2 || cache.has(key)) return;
    const controller = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(String(res.status));
        cache.set(key, (await res.json()) as SearchResponse);
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        cache.set(key, { films: [], people: [] });
        failed.add(key);
      }
      setVersion((v) => v + 1);
    }, 180);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [query]);

  const q = query.trim();
  const data = q.length >= 2 ? (cache.get(q.toLowerCase()) ?? null) : null;
  const loading = q.length >= 2 && !data;
  const items: Item[] = useMemo(() => {
    if (q.length < 2) {
      return [
        ...recent.map((r) => ({
          kind: "link" as const,
          href: `/search?q=${encodeURIComponent(r)}`,
          label: r,
          hint: "Recent",
        })),
        { kind: "link", href: "/discover", label: "Trending this week", hint: "Discover" },
        {
          kind: "link",
          href: "/discover?sort=rated",
          label: "Highest rated films",
          hint: "Discover",
        },
        {
          kind: "link",
          href: "/search?type=people",
          label: "Find people on CineMatch",
          hint: "People",
        },
      ];
    }
    const out: Item[] = [];
    for (const film of data?.films ?? [])
      out.push({ kind: "film", href: `/movies/${film.tmdbId}`, film });
    for (const person of data?.people ?? [])
      out.push({ kind: "person", href: `/u/${person.username}`, person });
    if (data)
      out.push({
        kind: "link",
        href: `/search?q=${encodeURIComponent(q)}`,
        label: `See all results for “${q}”`,
      });
    return out;
  }, [q, data, recent]);

  // Clamp: when results shrink, the highlight stays on a real row.
  const active = Math.min(activeRaw, Math.max(0, items.length - 1));

  // Keep the highlighted row visible while moving with the keyboard.
  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function go(item: Item | undefined) {
    if (!item) return;
    if (q.length >= 2) saveRecent(q);
    close();
    router.push(item.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(items.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (items[active]) go(items[active]);
      else if (q.length >= 2)
        go({ kind: "link", href: `/search?q=${encodeURIComponent(q)}`, label: q });
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  }

  const films = items.filter((i) => i.kind === "film");
  const people = items.filter((i) => i.kind === "person");
  const links = items.filter((i) => i.kind === "link");
  const indexOf = (item: Item) => items.indexOf(item);
  const optionId = (i: number) => `${listId}-opt-${i}`;
  const empty = q.length >= 2 && data && data.films.length === 0 && data.people.length === 0;

  return (
    <>
      <SearchTrigger
        onOpen={() => {
          setRecent(readRecent());
          setOpen(true);
        }}
      />
      {open && (
        <div className="fixed inset-0 z-[60]" role="presentation">
          <div
            className="absolute inset-0 animate-fade-in bg-black/70 backdrop-blur-[2px]"
            onClick={close}
            aria-hidden
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Search CineMatch"
            className="relative mx-auto mt-[8vh] flex max-h-[80vh] w-[min(40rem,calc(100%-1.5rem))] animate-palette-in flex-col overflow-hidden rounded-xl border border-line-strong bg-surface shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] sm:mt-[12vh]"
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <SearchIcon className="shrink-0 text-subtle" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onKeyDown}
                placeholder="Search films and people…"
                role="combobox"
                aria-expanded={items.length > 0}
                aria-controls={listId}
                aria-activedescendant={items[active] ? optionId(active) : undefined}
                aria-autocomplete="list"
                autoComplete="off"
                spellCheck={false}
                className="h-14 w-full bg-transparent text-base text-ink placeholder:text-subtle focus:outline-none"
              />
              {loading ? (
                <span
                  className="size-4 shrink-0 animate-spin rounded-full border-2 border-line-strong border-t-accent"
                  aria-label="Searching"
                />
              ) : (
                <kbd className="hidden shrink-0 rounded border border-line px-1.5 py-0.5 text-[0.6875rem] text-subtle sm:inline">
                  Esc
                </kbd>
              )}
            </div>

            <div
              ref={listRef}
              id={listId}
              role="listbox"
              aria-label="Results"
              className="overflow-y-auto overscroll-contain p-2"
            >
              {empty && (
                <p className="px-3 py-10 text-center text-sm text-muted">
                  Nothing found for “{q}”. Try another spelling or the original title.
                </p>
              )}
              {films.length > 0 && <GroupLabel>Films</GroupLabel>}
              {films.map((item) => {
                const i = indexOf(item);
                const f = (item as Extract<Item, { kind: "film" }>).film;
                return (
                  <Row
                    key={item.href}
                    id={optionId(i)}
                    index={i}
                    active={i === active}
                    onHover={setActive}
                    onPick={() => go(item)}
                  >
                    <span className="relative h-14 w-[2.375rem] shrink-0 overflow-hidden rounded-[3px] bg-surface-3">
                      {f.posterPath && (
                        <Image
                          src={posterUrl(f.posterPath, "w185")!}
                          alt=""
                          fill
                          sizes="38px"
                          className="object-cover"
                        />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-[1.0625rem] leading-snug">
                        {f.title}
                      </span>
                      <span className="block text-xs text-subtle">
                        {[f.year, f.voteAverage > 0 ? `★ ${f.voteAverage.toFixed(1)}` : null]
                          .filter(Boolean)
                          .join("  ·  ")}
                      </span>
                    </span>
                  </Row>
                );
              })}
              {people.length > 0 && <GroupLabel>People</GroupLabel>}
              {people.map((item) => {
                const i = indexOf(item);
                const p = (item as Extract<Item, { kind: "person" }>).person;
                return (
                  <Row
                    key={item.href}
                    id={optionId(i)}
                    index={i}
                    active={i === active}
                    onHover={setActive}
                    onPick={() => go(item)}
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-3 font-display text-sm">
                      {p.avatarUrl ? (
                        <Image
                          src={p.avatarUrl}
                          alt=""
                          width={36}
                          height={36}
                          className="size-full object-cover"
                        />
                      ) : (
                        p.displayName.slice(0, 1).toUpperCase()
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{p.displayName}</span>
                      <span className="block truncate text-xs text-subtle">
                        @{p.username}
                        {p.isPrivate && " · Private"}
                      </span>
                    </span>
                  </Row>
                );
              })}
              {links.length > 0 && q.length < 2 && (
                <GroupLabel>{recent.length ? "Recent and suggested" : "Suggested"}</GroupLabel>
              )}
              {links.map((item) => {
                const i = indexOf(item);
                const l = item as Extract<Item, { kind: "link" }>;
                return (
                  <Row
                    key={l.href + l.label}
                    id={optionId(i)}
                    index={i}
                    active={i === active}
                    onHover={setActive}
                    onPick={() => go(item)}
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center text-subtle">
                      {l.hint === "Recent" ? <ClockIcon /> : <ArrowIcon />}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm">{l.label}</span>
                    {l.hint && <span className="text-xs text-subtle">{l.hint}</span>}
                  </Row>
                );
              })}
            </div>

            <div className="hidden items-center gap-4 border-t border-line px-4 py-2.5 text-[0.6875rem] text-subtle sm:flex">
              <span>
                <Kbd>↑</Kbd> <Kbd>↓</Kbd> to move
              </span>
              <span>
                <Kbd>↵</Kbd> to open
              </span>
              <span className="ml-auto">
                <Link href="/discover" onClick={close} className="hover:text-ink">
                  Browse all films →
                </Link>
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Row({
  id,
  index,
  active,
  onHover,
  onPick,
  children,
}: {
  id: string;
  index: number;
  active: boolean;
  onHover: (i: number) => void;
  onPick: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      id={id}
      role="option"
      aria-selected={active}
      data-index={index}
      onMouseMove={() => !active && onHover(index)}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPick}
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 transition-colors duration-100",
        active ? "bg-surface-3 text-ink" : "text-ink/90",
      )}
    >
      {children}
    </div>
  );
}

function GroupLabel({ children }: { children: React.ReactNode }) {
  return <p className="eyebrow px-3 pt-3 pb-1.5 text-[0.625rem]">{children}</p>;
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border border-line px-1 py-px font-sans">{children}</kbd>;
}

/** The header button that opens the palette: a field-like pill on desktop, an icon on phones. */
function SearchTrigger({ onOpen }: { onOpen: () => void }) {
  // Platform for the shortcut hint; "⌘K" during server render, corrected on the client.
  const mac = useSyncExternalStore(
    () => () => {},
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => true,
  );
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label="Search films and people"
      aria-keyshortcuts="Meta+K Control+K /"
      className="group flex h-9 items-center gap-2.5 rounded-full text-sm text-muted transition-colors hover:text-ink sm:w-44 sm:border sm:border-line sm:bg-surface/60 sm:px-3.5 sm:hover:border-line-strong lg:w-56"
    >
      <SearchIcon className="shrink-0" />
      <span className="hidden flex-1 truncate text-left whitespace-nowrap sm:inline">Search</span>
      <kbd className="hidden rounded border border-line px-1.5 py-px text-[0.6875rem] text-subtle sm:inline">
        {mac ? "⌘K" : "Ctrl K"}
      </kbd>
    </button>
  );
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}
function ClockIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}
function ArrowIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}
