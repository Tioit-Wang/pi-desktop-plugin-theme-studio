import { cn } from "@/lib/utils";

export function TinyBadge({
  children,
  tone = "muted",
  title,
  className,
}: {
  children: React.ReactNode;
  tone?: "muted" | "accent" | "warning" | "danger" | "success";
  title?: string;
  className?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex h-4 shrink-0 items-center gap-0.5 rounded-full px-1.5 text-[10px] leading-none",
        tone === "muted" && "bg-tile text-faint",
        tone === "accent" && "bg-accent/15 text-ink-2",
        tone === "warning" && "bg-warning/15 text-warning",
        tone === "danger" && "bg-danger/15 text-danger",
        tone === "success" && "bg-success/15 text-success",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function EmptyHint({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-1 rounded-sm border border-dashed border-line-strong px-4 py-5 text-center text-ui-sm leading-relaxed text-faint",
        className,
      )}
    >
      {children}
    </div>
  );
}
