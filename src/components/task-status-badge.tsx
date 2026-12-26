import React from "react";
import { cn } from "@/lib/utils";
import { CheckCircle2, Clock, PlayCircle, AlertCircle, XCircle, Sparkles } from "lucide-react";

export type TaskStatusType =
  | "OPEN"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "IN_REVIEW"
  | "COMPLETED"
  | "REJECTED"
  | "OVERDUE"
  | "CANCELLED"
  | "open"
  | "assigned"
  | "in_progress"
  | "in_review"
  | "completed"
  | "rejected"
  | "overdue"
  | "cancelled"
  | "available"
  | "pending";

interface TaskStatusBadgeProps {
  status: TaskStatusType | string;
  reviewState?: string;
  className?: string;
  showIcon?: boolean;
}

export function normalizeTaskStatus(status?: unknown): {
  key: "OPEN" | "ASSIGNED" | "IN_PROGRESS" | "IN_REVIEW" | "COMPLETED" | "REJECTED" | "OVERDUE";
  label: string;
} {
  const rawStr = typeof status === "string" ? status : status && typeof status === "object" && "name" in status && typeof (status as { name?: unknown }).name === "string" ? String((status as { name: unknown }).name) : status ? String(status) : "";
  const s = rawStr.toLowerCase().trim().replace(/[\s_-]+/g, "_");

  switch (s) {
    case "open":
    case "available":
      return { key: "OPEN", label: "Open" };
    case "assigned":
      return { key: "ASSIGNED", label: "Assigned" };
    case "in_progress":
      return { key: "IN_PROGRESS", label: "In Progress" };
    case "in_review":
    case "pending_review":
    case "review":
      return { key: "IN_REVIEW", label: "In Review" };
    case "completed":
    case "approved":
      return { key: "COMPLETED", label: "Completed" };
    case "rejected":
      return { key: "REJECTED", label: "Rejected" };
    case "overdue":
    case "cancelled":
      return { key: "OVERDUE", label: "Overdue" };
    default:
      return { key: "ASSIGNED", label: rawStr ? rawStr.replace(/_/g, " ") : "Assigned" };
  }
}

const statusConfig: Record<
  "OPEN" | "ASSIGNED" | "IN_PROGRESS" | "IN_REVIEW" | "COMPLETED" | "REJECTED" | "OVERDUE",
  { style: string; dot: string; icon: React.ComponentType<{ className?: string }> }
> = {
  OPEN: {
    style: "bg-primary/15 text-primary border-primary/20",
    dot: "bg-primary",
    icon: Sparkles,
  },
  ASSIGNED: {
    style: "bg-info/10 text-info border-info/25",
    dot: "bg-info",
    icon: Clock,
  },
  IN_PROGRESS: {
    style: "bg-chart-5/10 text-chart-5 border-chart-5/25",
    dot: "bg-chart-5",
    icon: PlayCircle,
  },
  IN_REVIEW: {
    style: "bg-warning/10 text-warning border-warning/25",
    dot: "bg-warning",
    icon: Clock,
  },
  COMPLETED: {
    style: "bg-success/10 text-success border-success/25",
    dot: "bg-success",
    icon: CheckCircle2,
  },
  REJECTED: {
    style: "bg-destructive/10 text-destructive border-destructive/25",
    dot: "bg-destructive",
    icon: XCircle,
  },
  OVERDUE: {
    style: "bg-destructive/10 text-destructive border-destructive/25",
    dot: "bg-destructive",
    icon: AlertCircle,
  },
};

export function TaskStatusBadge({ status, reviewState, className, showIcon = true }: TaskStatusBadgeProps) {
  const rev = typeof reviewState === "string" ? reviewState.toLowerCase().trim() : "";
  const effectiveStatus =
    rev === "in_review"
      ? "IN_REVIEW"
      : rev === "rejected"
        ? "REJECTED"
        : rev === "approved"
          ? "COMPLETED"
          : status;

  const { key, label } = normalizeTaskStatus(effectiveStatus);
  const cfg = statusConfig[key] || statusConfig.ASSIGNED;
  const IconComponent = cfg.icon || Clock;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide transition-colors",
        cfg.style,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", cfg.dot)} />
      {showIcon && <IconComponent className="h-3 w-3 shrink-0" />}
      <span>{label}</span>
    </span>
  );
}

export function TaskPriorityBadge({ priority, className }: { priority?: unknown; className?: string }) {
  const p = typeof priority === "string" ? priority.toLowerCase().trim() : "";
  let style = "bg-muted text-muted-foreground border-border";

  if (p === "high" || p === "urgent") {
    style = "bg-destructive/10 text-destructive border-destructive/25";
  } else if (p === "medium") {
    style = "bg-warning/10 text-warning border-warning/25";
  } else if (p === "low") {
    style = "bg-success/10 text-success border-success/25";
  }

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize",
        style,
        className,
      )}
    >
      {p || "medium"}
    </span>
  );
}
