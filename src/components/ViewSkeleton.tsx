import React from 'react';

export type ViewSkeletonVariant =
  | 'marketplace'
  | 'tracking'
  | 'delivery'
  | 'reviews'
  | 'wishlist'
  | 'network'
  | 'leads'
  | 'dashboard'
  | 'wallet'
  | 'ranks'
  | 'compliance'
  | 'default';

const VIEW_SKELETON_VARIANTS: ReadonlySet<string> = new Set<ViewSkeletonVariant>([
  'marketplace',
  'tracking',
  'delivery',
  'reviews',
  'wishlist',
  'network',
  'leads',
  'dashboard',
  'wallet',
  'ranks',
  'compliance',
]);

export function toViewSkeletonVariant(tab: string): ViewSkeletonVariant {
  return VIEW_SKELETON_VARIANTS.has(tab) ? (tab as ViewSkeletonVariant) : 'default';
}

interface ViewSkeletonProps {
  /** Page identifier so the placeholder mirrors each route's exact layout geometry. */
  variant?: ViewSkeletonVariant;
}

const cardShell =
  'rounded-2xl border transition-colors border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900';

/**
 * Page-specific shimmering placeholders rendered while lazy views resolve.
 * Uses the global `.skeleton` utility (respects light/dark themes and reduced motion).
 */
export const ViewSkeleton: React.FC<ViewSkeletonProps> = ({ variant = 'default' }) => {
  if (variant === 'marketplace') {
    return (
      <div className="space-y-5" role="status" aria-live="polite" aria-label="Loading marketplace">
        {/* Full-bleed marketplace hero strip */}
        <div className="border-b border-slate-200 bg-white/70 dark:border-slate-800 dark:bg-slate-950/80 px-4 sm:px-6 lg:px-8 xl:px-10 py-8 sm:py-10">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div className="space-y-3 max-w-xl w-full">
              <div className="skeleton h-3.5 w-44" />
              <div className="skeleton h-8 w-3/4" />
              <div className="skeleton h-4 w-full" />
            </div>
            <div className="flex gap-2.5 shrink-0">
              <div className="skeleton h-10 w-32 rounded-xl" />
              <div className="skeleton h-10 w-28 rounded-xl" />
            </div>
          </div>
        </div>

        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 space-y-5">
          {/* Search + Category chips + Quick filters */}
          <div className={`${cardShell} p-4 space-y-3.5`}>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="skeleton h-10 flex-1 rounded-xl" />
              <div className="skeleton h-10 w-36 rounded-xl" />
            </div>
            <div className="flex gap-2 overflow-hidden">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="skeleton h-8 w-24 shrink-0 rounded-lg" />
              ))}
            </div>
            <div className="flex gap-2 overflow-hidden pt-1">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="skeleton h-7 w-24 shrink-0 rounded-lg" />
              ))}
            </div>
          </div>

          {/* Dense 2-to-5 col marketplace product card grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className={`${cardShell} overflow-hidden flex flex-col`}>
                <div className="skeleton w-full aspect-[4/3] rounded-none" />
                <div className="p-3 space-y-2.5 flex-1">
                  <div className="flex justify-between gap-2">
                    <div className="skeleton h-3 w-16" />
                    <div className="skeleton h-3 w-10" />
                  </div>
                  <div className="skeleton h-4 w-5/6" />
                  <div className="skeleton h-3 w-2/3" />
                  <div className="flex items-center justify-between pt-2">
                    <div className="skeleton h-5 w-20" />
                    <div className="skeleton h-8 w-20 rounded-lg" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'tracking') {
    return (
      <div className="space-y-6 pb-12" role="status" aria-live="polite" aria-label="Loading order tracking">
        {/* Search Portal Header */}
        <div className={`${cardShell} p-6 sm:p-8 space-y-4`}>
          <div className="skeleton h-5 w-36 rounded-lg" />
          <div className="skeleton h-8 w-2/3 max-w-md" />
          <div className="skeleton h-4 w-full max-w-xl" />
          <div className="flex flex-col sm:flex-row gap-2 max-w-xl pt-1">
            <div className="skeleton h-10 flex-1 rounded-xl" />
            <div className="skeleton h-10 w-24 rounded-xl" />
          </div>
        </div>

        {/* Split 4-col queue / 8-col timeline */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-3">
            <div className="skeleton h-4 w-32" />
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className={`${cardShell} p-4 space-y-2.5`}>
                <div className="flex justify-between">
                  <div className="skeleton h-4 w-28" />
                  <div className="skeleton h-5 w-20 rounded-lg" />
                </div>
                <div className="skeleton h-3 w-3/4" />
                <div className="flex justify-between pt-1">
                  <div className="skeleton h-3 w-20" />
                  <div className="skeleton h-4 w-16" />
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-8 space-y-4">
            <div className={`${cardShell} p-6 space-y-5`}>
              <div className="flex flex-wrap justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="space-y-2">
                  <div className="skeleton h-5 w-40" />
                  <div className="skeleton h-3 w-56" />
                </div>
                <div className="skeleton h-9 w-36 rounded-xl" />
              </div>
              {/* 5-step milestone timeline */}
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="skeleton w-7 h-7 rounded-full shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <div className="skeleton h-4 w-44" />
                      <div className="skeleton h-3 w-3/4" />
                    </div>
                  </div>
                ))}
              </div>
              {/* Line items footer */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-between">
                <div className="skeleton h-4 w-32" />
                <div className="skeleton h-5 w-24" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'delivery') {
    return (
      <div className="space-y-6 pb-12" role="status" aria-live="polite" aria-label="Loading delivery hub">
        {/* Hero Banner */}
        <div className={`${cardShell} p-6 sm:p-8 space-y-3`}>
          <div className="skeleton h-5 w-40 rounded-lg" />
          <div className="skeleton h-8 w-80 max-w-full" />
          <div className="skeleton h-4 w-full max-w-2xl" />
        </div>

        {/* 3 Delivery Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className={`${cardShell} p-5 space-y-3`}>
              <div className="skeleton w-10 h-10 rounded-xl" />
              <div className="skeleton h-5 w-40" />
              <div className="skeleton h-3 w-full" />
              <div className="skeleton h-3 w-5/6" />
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="skeleton h-4 w-44" />
              </div>
            </div>
          ))}
        </div>

        {/* Fee estimator & Sub-city table */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className={`lg:col-span-5 ${cardShell} p-6 space-y-4`}>
            <div className="skeleton h-5 w-44" />
            <div className="skeleton h-10 w-full rounded-xl" />
            <div className="skeleton h-10 w-full rounded-xl" />
            <div className="skeleton h-16 w-full rounded-xl" />
          </div>
          <div className={`lg:col-span-7 ${cardShell} p-6 space-y-3`}>
            <div className="skeleton h-5 w-48 mb-2" />
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
                <div className="skeleton h-4 w-32" />
                <div className="skeleton h-4 w-24" />
                <div className="skeleton h-4 w-20" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'reviews') {
    return (
      <div className="space-y-6 pb-12" role="status" aria-live="polite" aria-label="Loading customer reviews">
        {/* Banner + Rating Summary Box */}
        <div className={`${cardShell} p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6`}>
          <div className="space-y-3 max-w-xl w-full">
            <div className="skeleton h-5 w-36 rounded-lg" />
            <div className="skeleton h-8 w-4/5" />
            <div className="skeleton h-4 w-full" />
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <div className={`${cardShell} p-4 w-28 space-y-2`}>
              <div className="skeleton h-8 w-14 mx-auto" />
              <div className="skeleton h-3 w-20 mx-auto" />
            </div>
            <div className="skeleton h-10 w-32 rounded-xl" />
          </div>
        </div>

        {/* Rating filter strip */}
        <div className="flex gap-2 overflow-hidden">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="skeleton h-9 w-24 rounded-xl shrink-0" />
          ))}
        </div>

        {/* 2-col Reviews Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={`${cardShell} p-5 space-y-3`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="skeleton w-10 h-10 rounded-full" />
                  <div className="space-y-1.5">
                    <div className="skeleton h-4 w-32" />
                    <div className="skeleton h-3 w-24" />
                  </div>
                </div>
                <div className="skeleton h-4 w-20" />
              </div>
              <div className="skeleton h-3 w-full" />
              <div className="skeleton h-3 w-5/6" />
              <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="skeleton h-3 w-28" />
                <div className="skeleton h-7 w-20 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'wishlist') {
    return (
      <div className="space-y-6 pb-12" role="status" aria-live="polite" aria-label="Loading wishlist">
        {/* Header Banner */}
        <div className={`${cardShell} p-6 sm:p-8 space-y-3`}>
          <div className="skeleton h-5 w-40 rounded-lg" />
          <div className="skeleton h-8 w-64" />
          <div className="skeleton h-4 w-full max-w-xl" />
        </div>

        {/* 2-to-5 col saved cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className={`${cardShell} overflow-hidden flex flex-col`}>
              <div className="skeleton w-full aspect-[4/3] rounded-none" />
              <div className="p-3 space-y-2">
                <div className="flex justify-between">
                  <div className="skeleton h-3 w-16" />
                  <div className="skeleton h-3 w-8" />
                </div>
                <div className="skeleton h-4 w-4/5" />
                <div className="skeleton h-4 w-20" />
                <div className="skeleton h-8 w-full rounded-lg mt-2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'network') {
    return (
      <div className="space-y-6" role="status" aria-live="polite" aria-label="Loading affiliate network">
        {/* Perspective header + CTA */}
        <div className={`${cardShell} p-6 space-y-4`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="skeleton h-4 w-40" />
              <div className="skeleton h-7 w-72" />
              <div className="skeleton h-3 w-96 max-w-full" />
            </div>
            <div className="skeleton h-10 w-44 rounded-xl shrink-0" />
          </div>
          <div className="flex gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="skeleton h-6 w-28" />
            <div className="skeleton h-6 w-28" />
          </div>
        </div>

        {/* 4-col Tier KPI summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={`${cardShell} p-5 space-y-2.5`}>
              <div className="skeleton h-3 w-24" />
              <div className="skeleton h-7 w-20" />
              <div className="skeleton h-3 w-32" />
            </div>
          ))}
        </div>

        {/* Tree / Table toolbar + Member Nodes */}
        <div className={`${cardShell} p-6 space-y-5`}>
          <div className="flex flex-wrap justify-between gap-3">
            <div className="skeleton h-9 w-64 rounded-xl" />
            <div className="flex gap-2">
              <div className="skeleton h-9 w-24 rounded-xl" />
              <div className="skeleton h-9 w-24 rounded-xl" />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className={`${cardShell} p-4 space-y-3`}>
                <div className="flex items-center gap-2.5">
                  <div className="skeleton w-10 h-10 rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="skeleton h-4 w-24" />
                    <div className="skeleton h-3 w-16" />
                  </div>
                </div>
                <div className="skeleton h-3 w-full" />
                <div className="skeleton h-7 w-full rounded-lg" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'leads') {
    return (
      <div className="space-y-6" role="status" aria-live="polite" aria-label="Loading lead pipeline">
        {/* Header Banner + Capture Button */}
        <div className={`${cardShell} p-6 flex flex-col md:flex-row md:items-center justify-between gap-4`}>
          <div className="space-y-2">
            <div className="skeleton h-4 w-56" />
            <div className="skeleton h-7 w-72" />
            <div className="skeleton h-3 w-96 max-w-full" />
          </div>
          <div className="skeleton h-10 w-48 rounded-xl shrink-0" />
        </div>

        {/* 5-col Pipeline Stage Strip */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className={`${cardShell} p-4 space-y-2`}>
              <div className="skeleton h-3 w-20" />
              <div className="skeleton h-6 w-12" />
            </div>
          ))}
        </div>

        {/* Search + Stage Pills */}
        <div className={`${cardShell} p-4 flex flex-col sm:flex-row gap-3 justify-between`}>
          <div className="skeleton h-9 w-full sm:w-72 rounded-xl" />
          <div className="flex gap-2 overflow-hidden">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton h-8 w-20 rounded-lg shrink-0" />
            ))}
          </div>
        </div>

        {/* 2-col Lead Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={`${cardShell} p-5 space-y-3`}>
              <div className="flex justify-between items-start">
                <div className="space-y-1.5">
                  <div className="skeleton h-5 w-36" />
                  <div className="skeleton h-3 w-48" />
                </div>
                <div className="skeleton h-6 w-16 rounded-lg" />
              </div>
              <div className="skeleton h-3 w-full" />
              <div className="skeleton h-3 w-3/4" />
              <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="skeleton h-8 w-28 rounded-lg" />
                <div className="skeleton h-8 w-28 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'dashboard') {
    return (
      <div className="space-y-6" role="status" aria-live="polite" aria-label="Loading analytics dashboard">
        {/* Sub-navigation bar */}
        <div className={`${cardShell} p-1.5 flex gap-2 overflow-hidden`}>
          <div className="skeleton h-9 w-44 rounded-lg" />
          <div className="skeleton h-9 w-44 rounded-lg" />
          <div className="skeleton h-9 w-44 rounded-lg" />
        </div>

        {/* Referral link workspace hero */}
        <div className={`${cardShell} p-6 flex flex-col lg:flex-row justify-between gap-6`}>
          <div className="space-y-2.5 flex-1">
            <div className="skeleton h-4 w-40" />
            <div className="skeleton h-7 w-72" />
            <div className="skeleton h-4 w-full max-w-lg" />
          </div>
          <div className={`${cardShell} p-4 w-full lg:w-96 space-y-2.5`}>
            <div className="skeleton h-3 w-28" />
            <div className="skeleton h-9 w-full rounded-lg" />
            <div className="skeleton h-3 w-36" />
          </div>
        </div>

        {/* 4-col KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={`${cardShell} p-5 space-y-3`}>
              <div className="flex justify-between">
                <div className="skeleton h-3.5 w-24" />
                <div className="skeleton w-9 h-9 rounded-xl" />
              </div>
              <div className="skeleton h-7 w-32" />
              <div className="skeleton h-3 w-40" />
            </div>
          ))}
        </div>

        {/* 2 Chart Panels */}
        <div className={`${cardShell} p-6 space-y-4`}>
          <div className="flex justify-between items-center">
            <div className="skeleton h-5 w-48" />
            <div className="skeleton h-8 w-36 rounded-lg" />
          </div>
          <div className="skeleton h-56 w-full rounded-xl" />
        </div>
        <div className={`${cardShell} p-6 space-y-4`}>
          <div className="skeleton h-5 w-48" />
          <div className="skeleton h-48 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (variant === 'wallet') {
    return (
      <div className="space-y-6" role="status" aria-live="polite" aria-label="Loading wallet and payouts">
        {/* Wallet Header + Action Buttons */}
        <div className={`${cardShell} p-6 flex flex-col md:flex-row md:items-center justify-between gap-4`}>
          <div className="space-y-2">
            <div className="skeleton h-4 w-36" />
            <div className="skeleton h-7 w-64" />
            <div className="skeleton h-3 w-80 max-w-full" />
          </div>
          <div className="flex flex-wrap gap-2.5">
            <div className="skeleton h-10 w-28 rounded-xl" />
            <div className="skeleton h-10 w-32 rounded-xl" />
            <div className="skeleton h-10 w-32 rounded-xl" />
          </div>
        </div>

        {/* 3 Balance / Escrow / Lifetime Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className={`${cardShell} p-5 space-y-3`}>
              <div className="skeleton h-4 w-32" />
              <div className="skeleton h-8 w-40" />
              <div className="skeleton h-3 w-44" />
            </div>
          ))}
        </div>

        {/* Tax Progress Bar + Chart + Ledger Table */}
        <div className={`${cardShell} p-6 space-y-4`}>
          <div className="skeleton h-5 w-52" />
          <div className="skeleton h-5 w-full rounded-full" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="skeleton h-20 w-full rounded-xl" />
            <div className="skeleton h-20 w-full rounded-xl" />
          </div>
        </div>

        <div className={`${cardShell} p-6 space-y-3`}>
          <div className="flex justify-between">
            <div className="skeleton h-5 w-44" />
            <div className="skeleton h-9 w-48 rounded-xl" />
          </div>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex justify-between py-2.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
              <div className="skeleton h-4 w-32" />
              <div className="skeleton h-4 w-40" />
              <div className="skeleton h-4 w-20" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'ranks') {
    return (
      <div className="space-y-6" role="status" aria-live="polite" aria-label="Loading rank progression">
        {/* Header + Active Rank Card */}
        <div className={`${cardShell} p-6 flex flex-col md:flex-row md:items-center justify-between gap-4`}>
          <div className="space-y-2">
            <div className="skeleton h-4 w-40" />
            <div className="skeleton h-7 w-72" />
            <div className="skeleton h-3 w-80 max-w-full" />
          </div>
          <div className={`${cardShell} p-4 w-36 space-y-1.5`}>
            <div className="skeleton h-3 w-20 mx-auto" />
            <div className="skeleton h-6 w-24 mx-auto" />
          </div>
        </div>

        {/* 5 Rank Cards Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className={`${cardShell} p-5 space-y-3`}>
              <div className="flex justify-between items-center">
                <div className="skeleton h-5 w-20" />
                <div className="skeleton w-7 h-7 rounded-lg" />
              </div>
              <div className="skeleton h-3 w-full" />
              <div className="skeleton h-3 w-3/4" />
              <div className="skeleton h-2 w-full rounded-full" />
            </div>
          ))}
        </div>

        {/* 7-Tier Matrix Table */}
        <div className={`${cardShell} p-6 space-y-3`}>
          <div className="skeleton h-5 w-52 mb-2" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="grid grid-cols-8 gap-2 py-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
              {Array.from({ length: 8 }).map((__, j) => (
                <div key={j} className="skeleton h-4 w-full" />
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'compliance') {
    return (
      <div className="space-y-6" role="status" aria-live="polite" aria-label="Loading compliance center">
        {/* Header Banner */}
        <div className={`${cardShell} p-6 space-y-3`}>
          <div className="skeleton h-4 w-48" />
          <div className="skeleton h-7 w-80 max-w-full" />
          <div className="skeleton h-4 w-full max-w-2xl" />
          <div className="flex gap-2 pt-2">
            <div className="skeleton h-9 w-36 rounded-xl" />
            <div className="skeleton h-9 w-36 rounded-xl" />
          </div>
        </div>

        {/* 2-col Legal Frameworks */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={`${cardShell} p-5 space-y-2.5`}>
              <div className="skeleton h-5 w-56" />
              <div className="skeleton h-3 w-full" />
              <div className="skeleton h-3 w-5/6" />
            </div>
          ))}
        </div>

        {/* 4-stat Tax Breakdown + 3-col Security Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={`${cardShell} p-4 space-y-2`}>
              <div className="skeleton h-3 w-20" />
              <div className="skeleton h-6 w-24" />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className={`${cardShell} p-5 space-y-2.5`}>
              <div className="skeleton w-9 h-9 rounded-xl" />
              <div className="skeleton h-4 w-36" />
              <div className="skeleton h-3 w-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6" role="status" aria-live="polite" aria-label="Loading">
      <div className={`${cardShell} p-5 sm:p-7 space-y-4`}>
        <div className="skeleton h-4 w-32" />
        <div className="skeleton h-7 w-3/5" />
        <div className="skeleton h-4 w-4/5" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className={`${cardShell} p-4 space-y-3`}>
            <div className="skeleton h-4 w-3/4" />
            <div className="skeleton h-3 w-full" />
            <div className="skeleton h-3 w-5/6" />
          </div>
        ))}
      </div>
    </div>
  );
};

export default ViewSkeleton;