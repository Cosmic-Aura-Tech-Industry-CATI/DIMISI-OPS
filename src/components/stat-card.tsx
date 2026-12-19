import { MetricValue } from "@/components/metric-value";
import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  delta?: number;
  hint?: string;
  accent?: "primary" | "success" | "warning" | "info";
}

const accentMap = {
  primary: "border border-primary/25 bg-primary/10 text-[var(--primary-ink)]",
  success: "border border-success/25 bg-success/10 text-success",
  warning: "border border-warning/25 bg-warning/10 text-warning",
  info: "border border-info/25 bg-info/10 text-info",
};

export function StatCard({ label, value, icon: Icon, delta, hint, accent = "primary" }: StatCardProps) {
  const positive = (delta ?? 0) > 0;
  const flat = delta === 0;
  const tone = accentMap[accent];
  return (
    <article
      className="stat-spotlight glass hover-lift group relative overflow-hidden rounded-[4px] p-5 animate-in fade-in slide-in-from-bottom-2 duration-500 motion-reduce:animate-none"
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse" || !window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
        const card = event.currentTarget;
        const bounds = card.getBoundingClientRect();
        card.style.setProperty("--spot-x", `${event.clientX - bounds.left}px`);
        card.style.setProperty("--spot-y", `${event.clientY - bounds.top}px`);
      }}
      aria-label={`${label}: ${value}`}
    >
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p data-stat-label className="line-clamp-2 text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground [overflow-wrap:normal]" title={label}>{label}</p>
          <p className="mt-2 truncate font-sans text-3xl font-semibold tracking-tight tabular-nums"><MetricValue value={value} /></p>
          {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
        <div
          className={cn(
            "grid h-10 w-10 shrink-0 place-items-center rounded-[3px]",
            tone,
          )}
          aria-hidden
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
      {delta !== undefined && (
        <div className="relative mt-4 flex items-center gap-1.5 text-xs">
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-[2px] border border-transparent px-2 py-0.5 font-medium",
              flat && "border-border/50 bg-muted text-muted-foreground",
              !flat && positive && "border-success/25 bg-success/10 text-success",
              !flat && !positive && "border-destructive/25 bg-destructive/15 text-destructive",
            )}
          >
            {flat ? (
              <Minus className="h-3 w-3" />
            ) : positive ? (
              <ArrowUpRight className="h-3 w-3" />
            ) : (
              <ArrowDownRight className="h-3 w-3" />
            )}
            <MetricValue value={Math.abs(delta)} />%
          </span>
          <span className="text-muted-foreground">vs last week</span>
        </div>
      )}
    </article>
  );
}
