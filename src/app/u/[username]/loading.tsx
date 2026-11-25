export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="grid grid-cols-3 gap-4 sm:grid-cols-6">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="skeleton aspect-[2/3] rounded-card" />
      ))}
    </div>
  );
}
