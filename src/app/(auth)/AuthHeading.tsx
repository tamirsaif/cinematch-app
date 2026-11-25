export function AuthHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-8">
      <p className="eyebrow mb-4 text-accent">{eyebrow}</p>
      <h1 className="font-display text-[clamp(2rem,4vw,2.75rem)] leading-[1.05] tracking-[-0.02em] text-balance">
        {title}
      </h1>
      {children && <p className="mt-3 text-sm text-muted">{children}</p>}
    </div>
  );
}
