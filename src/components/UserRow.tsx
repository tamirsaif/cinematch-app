import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "./ui/Avatar";

export type UserRowData = {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isPrivate: boolean;
};

/** One person in a list (search results, followers). Only minimal-card fields. */
export function UserRow({
  user,
  action,
  meta,
}: {
  user: UserRowData;
  action?: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <li className="flex items-center gap-4 py-3">
      <Link href={`/u/${user.username}`} className="group flex min-w-0 flex-1 items-center gap-4">
        <Avatar name={user.displayName} seed={user.username} src={user.avatarUrl} size="md" />
        <span className="min-w-0">
          <span className="block truncate font-medium group-hover:text-accent-strong">
            {user.displayName}
          </span>
          <span className="block truncate text-sm text-subtle">
            @{user.username}
            {user.isPrivate && <LockGlyph />}
            {meta}
          </span>
        </span>
      </Link>
      {action}
    </li>
  );
}

export function LockGlyph() {
  return (
    <svg
      className="ml-1.5 inline-block align-[-1px]"
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-label="Private account"
      role="img"
    >
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}
