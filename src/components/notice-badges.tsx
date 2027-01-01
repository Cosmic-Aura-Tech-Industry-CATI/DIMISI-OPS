import { Megaphone } from "lucide-react";
import {
  noticePriorityMeta,
  noticeStatus,
  noticeTypeMeta,
  type Notice,
  type NoticeStatus,
} from "@/lib/notice-store";
import { cn } from "@/lib/utils";

const statusStyles: Record<NoticeStatus, string> = {
  published: "bg-success/15 text-success",
  pinned: "bg-primary/15 text-primary",
  draft: "bg-muted text-muted-foreground",
  expired: "bg-destructive/15 text-destructive",
};

export function NoticeTypeBadge({ notice }: { notice: Notice }) {
  const meta = noticeTypeMeta[notice.type] || { label: notice.type || "Notice", icon: Megaphone };
  const Icon = meta.icon;
  return (
    <span className="inline-flex items-center gap-1 rounded-[2px] bg-primary/12 px-2 py-0.5 text-[11px] font-medium text-[var(--primary-ink)]">
      <Icon className="h-3 w-3 shrink-0" aria-hidden />
      {meta.label}
    </span>
  );
}

export function NoticePriorityBadge({ notice }: { notice: Notice }) {
  const meta = noticePriorityMeta[notice.priority] || { label: notice.priority || "Medium", className: "bg-info/15 text-info" };
  return (
    <span className={cn("inline-flex items-center rounded-sm px-2 py-0.5 text-[11px] font-medium", meta.className)}>
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
      {meta.label}
    </span>
  );
}

export function NoticeStatusBadge({ notice }: { notice: Notice }) {
  const s = noticeStatus(notice);
  return (
    <span className={cn("inline-flex items-center rounded-sm px-2 py-0.5 text-[11px] font-medium capitalize", statusStyles[s] || "bg-muted text-muted-foreground")}>
      {s}
    </span>
  );
}

/** Type + priority pair, used across admin and employee boards. */
export function NoticeBadges({ notice }: { notice: Notice }) {
  return (
    <>
      <NoticeTypeBadge notice={notice} />
      <NoticePriorityBadge notice={notice} />
    </>
  );
}
