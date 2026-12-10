export default function SkeletonRows({ count = 8 }) {
  return (
    <div className="space-y-2" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="h-14 animate-pulse rounded-xl border border-stone-200 bg-stone-200/60"
          style={{ animationDelay: `${index * 60}ms` }}
        />
      ))}
    </div>
  )
}
