import * as React from "react";
import { cn } from "@/lib/utils/cn";

export function Card({ className, interactive, ...props }: React.HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return (
    <div
      className={cn(
        "animate-rise rounded-[24px] border border-line bg-surface shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-200 hover:border-line-strong",
        interactive && "lift blob hover:border-ink",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, title, description, action }: { className?: string; title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-x-4 gap-y-3 px-5 pt-5 sm:px-6 sm:pt-6", className)}>
      {/* The title keeps at least 12rem; a wide action (like a select) drops below it on phones. */}
      <div className="min-w-0 flex-[1_1_12rem]">
        <h2 className="text-lg font-bold leading-snug tracking-[-0.01em] text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 py-5 sm:px-6", className)} {...props} />;
}
