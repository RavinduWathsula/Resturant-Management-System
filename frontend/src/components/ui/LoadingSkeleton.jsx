export function LoadingSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-3 p-4 animate-pulse">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="h-10 w-full rounded-lg bg-slate-100" />
      ))}
    </div>
  );
}
