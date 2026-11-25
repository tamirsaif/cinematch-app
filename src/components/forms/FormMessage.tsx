import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/cn";

/** Shows the top-level success or error message of an action result. */
export function FormMessage({
  state,
  className,
}: {
  state: ActionResult<unknown>;
  className?: string;
}) {
  const text = state.ok ? state.message : state.error;
  if (!text) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={cn(
        "rounded-md border px-3 py-2 text-sm",
        state.ok
          ? "border-success/30 bg-success/10 text-success"
          : "border-danger/30 bg-danger/10 text-danger",
        className,
      )}
    >
      {text}
    </p>
  );
}
