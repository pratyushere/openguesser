import { cn } from "@/lib/utils"

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-muted", className)}
      {...props}
    />
  )
}

export { Skeleton }

/**
 * Game screen skeleton loader
 */
export function GameSkeleton() {
  return (
    <div className="h-screen flex flex-col md:flex-row">
      {/* Panorama viewer skeleton */}
      <div className="flex-1 relative bg-muted">
        <Skeleton className="absolute inset-0" />
        
        {/* Top bar skeleton */}
        <div className="absolute top-4 left-4 right-4 flex justify-between items-center">
          <Skeleton className="h-10 w-32" />
          <Skeleton className="h-10 w-24" />
        </div>
        
        {/* Round indicator skeleton */}
        <div className="absolute top-20 left-4">
          <Skeleton className="h-8 w-24" />
        </div>
      </div>

      {/* Map skeleton */}
      <div className="w-full md:w-96 h-64 md:h-full bg-card border-t md:border-l border-border p-4">
        <Skeleton className="w-full h-full rounded-lg" />
        <div className="mt-4 flex justify-center">
          <Skeleton className="h-12 w-32" />
        </div>
      </div>
    </div>
  );
}

/**
 * Map card skeleton for map browser
 */
export function MapCardSkeleton() {
  return (
    <div className="bg-card border border-border rounded-lg p-4">
      <Skeleton className="w-full h-48 rounded-lg mb-4" />
      <Skeleton className="h-6 w-3/4 mb-2" />
      <Skeleton className="h-4 w-1/2 mb-4" />
      <div className="flex justify-between items-center">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-16" />
      </div>
    </div>
  );
}

/**
 * Room card skeleton for lobby browser
 */
export function RoomCardSkeleton() {
  return (
    <div className="bg-card border border-border rounded-lg p-4">
      <div className="flex justify-between items-start mb-3">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-5 w-16" />
      </div>
      <Skeleton className="h-4 w-3/4 mb-2" />
      <Skeleton className="h-4 w-1/3 mb-4" />
      <div className="flex justify-between items-center">
        <div className="flex gap-2">
          <Skeleton className="h-6 w-6 rounded-full" />
          <Skeleton className="h-6 w-6 rounded-full" />
        </div>
        <Skeleton className="h-9 w-20" />
      </div>
    </div>
  );
}

/**
 * Leaderboard skeleton
 */
export function LeaderboardSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 p-3 bg-card border border-border rounded-lg">
          <Skeleton className="h-6 w-8" />
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="flex-1">
            <Skeleton className="h-5 w-32 mb-1" />
            <Skeleton className="h-4 w-24" />
          </div>
          <Skeleton className="h-6 w-20" />
        </div>
      ))}
    </div>
  );
}

/**
 * Profile stats skeleton
 */
export function ProfileStatsSkeleton() {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="bg-card border border-border rounded-lg p-4">
          <Skeleton className="h-4 w-20 mb-2" />
          <Skeleton className="h-8 w-16" />
        </div>
      ))}
    </div>
  );
}
