import { cn } from "@/lib/cn";

export type Column = { label: string; value: number; detail?: string; highlight?: boolean };

/**
 * Simple single-series column chart: one baseline, columns capped at 24px wide with
 * rounded tops, values labelled only at the extreme (the tallest column) and on hover.
 */
export function Columns({
  data,
  caption,
  height = 120,
  labelEvery = 1,
}: {
  data: Column[];
  caption: string;
  height?: number;
  labelEvery?: number;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const peak = data.findIndex((d) => d.value === max);
  return (
    <figure>
      <div className="flex items-end gap-[2px] border-b border-line" style={{ height }} aria-hidden>
        {data.map((d, i) => (
          <div
            key={d.label}
            title={d.detail ?? `${d.label}: ${d.value}`}
            className="group relative flex h-full flex-1 flex-col items-center justify-end"
          >
            <span
              className={cn(
                "mb-1 text-[0.6875rem] text-muted tabular-nums",
                i === peak && d.value > 0 ? "opacity-100" : "opacity-0 group-hover:opacity-100",
              )}
            >
              {d.value}
            </span>
            <span
              className={cn(
                "w-full max-w-6 rounded-t-[4px] transition-opacity group-hover:opacity-80",
                d.highlight === false ? "bg-line-strong" : "bg-accent",
              )}
              style={{
                height: `${d.value === 0 ? 0 : Math.max(3, (d.value / max) * (height - 22))}px`,
              }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-[2px]" aria-hidden>
        {data.map((d, i) => (
          <span key={d.label} className="flex-1 text-center text-[0.6875rem] text-subtle">
            {i % labelEvery === 0 ? d.label : ""}
          </span>
        ))}
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
      <table className="sr-only">
        <caption>{caption}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th scope="row">{d.label}</th>
              <td>{d.detail ?? d.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
