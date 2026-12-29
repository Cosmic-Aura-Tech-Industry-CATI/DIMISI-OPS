import {
  CalendarDays,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Pencil,
  Trash2,
  User,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

export interface EventDetailDialogProps {
  event: EventItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode?: "admin" | "employee";
  onEdit?: (event: EventItem) => void;
  onDelete?: (event: EventItem) => void;
}

export function EventDetailDialog({
  event,
  open,
  onOpenChange,
  mode = "employee",
  onEdit,
  onDelete,
}: EventDetailDialogProps) {
  if (!event) return null;

  const status = getEventTemporalStatus(event);
  const badgeMeta = statusBadgeMap[status];
  const hasMeet = isValidMeetUrl(event.meetLink);
  const hasDoc = Boolean(event.document && (event.document.dataUrl || event.document.url));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 pr-6">
            <Badge
              variant="outline"
              className={cn(
                "rounded-[2px] text-[10px] uppercase tracking-wider",
                badgeMeta.className,
              )}
            >
              {badgeMeta.label}
            </Badge>
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <User className="h-3.5 w-3.5" aria-hidden />
              {event.createdBy.name}
              {event.createdBy.role ? ` (${event.createdBy.role})` : ""}
            </span>
          </div>
          <DialogTitle className="font-display text-xl leading-snug">{event.title}</DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 text-[var(--primary-ink)]" aria-hidden />
              {formatEventDate(event.date)}
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Clock className="h-3.5 w-3.5 text-[var(--primary-ink)]" aria-hidden />
              {formatEventTime(event.time)}
            </span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Full description */}
          <div className="rounded-[3px] border border-[var(--glass-border)] bg-secondary/35 p-4">
            <p className="mb-1.5 text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
              Description
            </p>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
              {event.description}
            </p>
          </div>

          {/* Attached document */}
          {hasDoc && event.document && (
            <div className="rounded-[3px] border border-[var(--glass-border)] bg-secondary/35 p-3.5">
              <p className="mb-2 text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
                Attached Document
              </p>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-[3px] border border-primary/25 bg-primary/10 text-[var(--primary-ink)]">
                    <FileText className="h-4 w-4" aria-hidden />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {event.document.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatFileSize(event.document.size)}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => triggerEventDocumentDownload(event.document!)}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden />
                  Download
                </Button>
              </div>
            </div>
          )}

          {/* Meeting link info */}
          {hasMeet && event.meetLink && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[3px] border border-primary/25 bg-primary/10 p-3.5">
              <div className="min-w-0">
                <p className="text-[10px] font-medium uppercase tracking-widest text-[var(--primary-ink)]">
                  Online Meeting
                </p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{event.meetLink}</p>
              </div>
              <Button asChild size="sm" className="gap-1.5">
                <a href={event.meetLink} target="_blank" rel="noopener noreferrer">
                  <Video className="h-3.5 w-3.5" aria-hidden />
                  Join Meeting
                  <ExternalLink className="h-3 w-3 opacity-75" aria-hidden />
                </a>
              </Button>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 pt-1">
          {mode === "admin" && onDelete && (
            <Button
              type="button"
              variant="ghost"
              className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive sm:mr-auto"
              onClick={() => {
                onOpenChange(false);
                onDelete(event);
              }}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              Delete
            </Button>
          )}
          {mode === "admin" && onEdit && (
            <Button
              type="button"
              variant="outline"
              className="gap-1.5"
              onClick={() => {
                onOpenChange(false);
                onEdit(event);
              }}
            >
              <Pencil className="h-4 w-4" aria-hidden />
              Edit
            </Button>
          )}
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
