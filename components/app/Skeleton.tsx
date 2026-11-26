type Props = {
  className?: string;
  rounded?: string;
};

export function Skeleton({ className = "", rounded = "rounded-md" }: Props) {
  return (
    <div
      aria-hidden
      className={`${rounded} animate-pulse bg-paper-2 ${className}`}
    />
  );
}

export function InvoiceRowSkeleton() {
  return (
    <div className="flex items-center gap-4 border-b border-line px-4 py-3.5 last:border-b-0">
      <Skeleton className="h-10 w-10" rounded="rounded-full" />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-3 w-24" />
      </div>
      <div className="flex flex-col items-end gap-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-16" />
      </div>
    </div>
  );
}

export function StatCardSkeleton() {
  return (
    <div className="rounded-xl border border-line bg-paper p-4">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="mt-3 h-6 w-28" />
    </div>
  );
}
