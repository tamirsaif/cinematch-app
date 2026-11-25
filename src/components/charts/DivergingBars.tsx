export type DivergingRow = { label: string; value: number; detail?: string };

/**
 * Horizontal bars diverging from a centre line: positive values grow right in amber
 * ("you rate these above your average"), negative values grow left in the cool pole.
 * Polarity is encoded twice (direction and colour) so it never depends on colour alone.
 * Each row carries a native tooltip and the data is repeated in a visually hidden table.
 */
export function DivergingBars({
  rows,
  caption,
  max,
}: {
  rows: DivergingRow[];
  caption: string;
  max?: number;
}) {
  const limit = max ?? Math.max(0.01, ...rows.map((r) => Math.abs(r.value)));
  return (
    <figure>
      <div className="space-y-2.5" aria-hidden>
        {rows.map((r) => {
          const pct = Math.min(100, (Math.abs(r.value) / limit) * 100);
          const positive = r.value >= 0;
          return (
            <div
              key={r.label}
              title={r.detail ?? r.label}
              className="group grid grid-cols-[7.5rem_1fr] items-center gap-3 sm:grid-cols-[9rem_1fr]"
            >
              <span className="truncate text-right text-sm text-muted group-hover:text-ink">
                {r.label}
              </span>
              <div className="relative grid h-3 grid-cols-2">
                <span className="absolute inset-y-[-4px] left-1/2 w-px bg-line-strong" />
                <span className="flex justify-end pr-px">
                  {!positive && (
                    <span
                      className="h-full rounded-l-[4px] bg-cool transition-opacity group-hover:opacity-80"
                      style={{ width: `${pct}%` }}
                    />
                  )}
                </span>
                <span className="flex pl-px">
                  {positive && (
                    <span
                      className="h-full rounded-r-[4px] bg-accent transition-opacity group-hover:opacity-80"
                      style={{ width: `${pct}%` }}
                    />
                  )}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <div
        className="mt-3 grid grid-cols-[7.5rem_1fr] gap-3 text-[0.6875rem] text-subtle sm:grid-cols-[9rem_1fr]"
        aria-hidden
      >
        <span />
        <span className="flex justify-between">
          <span>← below your average</span>
          <span>above →</span>
        </span>
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
      <table className="sr-only">
        <caption>{caption}</caption>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row">{r.label}</th>
              <td>{r.detail ?? r.value.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
