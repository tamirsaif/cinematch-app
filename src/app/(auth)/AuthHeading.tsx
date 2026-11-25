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
      <p className="eyebrow mb-3">{eyebrow}</p>
      <h1 className="font-display text-display-md">{title}</h1>
      {children && <p className="mt-3 text-sm text-muted">{children}</p>}
    </div>
  );
}
