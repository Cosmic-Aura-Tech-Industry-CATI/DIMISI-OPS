import {
  CalendarDays,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Pencil,
  Trash2,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  formatEventDate,
  formatEventTime,
  formatFileSize,
  getEventTemporalStatus,
  isValidMeetUrl,
  triggerEventDocumentDownload,
} from "../services/events.service";
import type { EventItem, EventTemporalStatus } from "../types";

const statusBadgeMap: Record<EventTemporalStatus, { label: string; className: string }> = {
  upcoming: {
    label: "Upcoming",
    className: "border-primary/35 bg-primary/15 text-[var(--primary-ink)]",
  },
  today: {
    label: "Today",
    className: "border-success/35 bg-success/15 text-success",
  },
  past: {
    label: "Past",
    className: "border-border bg-muted/70 text-muted-foreground",
  },
};

export interface EventCardProps {
  event: EventItem;
  mode?: "admin" | "employee";
  onView: (event: EventItem) => void;
  onEdit?: (event: EventItem) => void;
  onDelete?: (event: EventItem) => void;
}

export function EventCard({
  event,
  mode = "employee",
  onView,
  onEdit,
  onDelete,
}: EventCardProps) {
  const status = getEventTemporalStatus(event);
  const badgeMeta = statusBadgeMap[status];
  const hasMeet = isValidMeetUrl(event.meetLink);
  const hasDoc = Boolean(event.document && (event.document.dataUrl || event.document.url));

  return (
    <article
      className={cn(
        "glass hover-lift flex h-full flex-col rounded-[4px] p-5",
        status === "past" && "opacity-85",
      )}
    >
      {/* Top row: Title & Temporal Status Badge */}
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onView(event)}
          className="min-w-0 flex-1 text-left focus-visible:outline-none"
        >
          <h3
            className="line-clamp-2 font-display text-base font-semibold leading-snug text-foreground transition-colors hover:text-[var(--primary-ink)]"
            title={event.title}
          >
            {event.title}
          </h3>
        </button>
        <Badge
          variant="outline"
          className={cn("shrink-0 rounded-[2px] text-[10px] uppercase tracking-wider", badgeMeta.className)}
        >
          {badgeMeta.label}
        </Badge>
      </div>

      {/* Date & Time metadata */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5 text-[var(--primary-ink)]" aria-hidden />
          <span>{formatEventDate(event.date)}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Clock className="h-3.5 w-3.5 text-[var(--primary-ink)]" aria-hidden />
          <span>{formatEventTime(event.time)}</span>
        </span>
      </div>

      {/* Truncated description */}
      <p className="mt-3 line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">
        {event.description}
      </p>

      {/* Attachment chip */}
      {hasDoc && event.document && (
        <button
          type="button"
          onClick={() => triggerEventDocumentDownload(event.document!)}
          className="mt-3 flex w-full items-center justify-between gap-2 rounded-[3px] border border-[var(--glass-border)] bg-secondary/45 px-2.5 py-2 text-left text-xs transition-colors hover:border-[var(--glass-border-hover)] hover:bg-accent/60"
          title={`Download ${event.document.name}`}
        >
          <span className="flex min-w-0 items-center gap-2">
            <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--primary-ink)]" aria-hidden />
            <span className="truncate font-medium text-foreground">{event.document.name}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-muted-foreground">
            <span>{formatFileSize(event.document.size)}</span>
            <Download className="h-3 w-3" aria-hidden />
          </span>
        </button>
      )}

      {/* Footer actions */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onView(event)}
            className="h-8 gap-1.5 text-xs"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden />
            View
          </Button>
          {hasMeet && event.meetLink && (
            <Button asChild size="sm" className="h-8 gap-1.5 text-xs">
              <a href={event.meetLink} target="_blank" rel="noopener noreferrer">
                <Video className="h-3.5 w-3.5" aria-hidden />
                Join Meet
                <ExternalLink className="h-3 w-3 opacity-75" aria-hidden />
              </a>
            </Button>
          )}
        </div>

        {mode === "admin" && (
          <div className="flex items-center gap-1">
            {onEdit && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-[3px] text-muted-foreground hover:text-foreground"
                aria-label={`Edit ${event.title}`}
                onClick={() => onEdit(event)}
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            )}
            {onDelete && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-[3px] text-destructive hover:bg-destructive/10 hover:text-destructive"
                aria-label={`Delete ${event.title}`}
                onClick={() => onDelete(event)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
