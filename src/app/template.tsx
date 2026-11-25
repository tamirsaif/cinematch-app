import type { ReactNode } from "react";

/**
 * A template (unlike a layout) re-mounts on every navigation, so each page fades in
 * briefly instead of snapping into place. Short enough not to feel slow.
 */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="animate-page-in">{children}</div>;
}
