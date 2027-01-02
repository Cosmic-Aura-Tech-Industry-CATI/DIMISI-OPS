import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Calendar as CalendarIcon,
  CalendarDays,
  Loader2,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { getTodayDateString, isValidMeetUrl } from "../services/events.service";
import type { EventItem, EventPayload } from "../types";

export interface EventFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialEvent?: EventItem | null;
  isSubmitting?: boolean;
  onSubmit: (payload: EventPayload) => Promise<void> | void;
}

interface FormErrors {
  title?: string;
  description?: string;
  date?: string;
  time?: string;
  meetLink?: string;
  form?: string;
}

function parseLocalDate(isoDate: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const parsed = new Date(year, month, day);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

function toLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDisplayDate(isoDate: string): string {
  const parsed = parseLocalDate(isoDate);
  if (!parsed) return "";
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function EventFormDialog({
  open,
  onOpenChange,
  initialEvent,
  isSubmitting = false,
  onSubmit,
}: EventFormDialogProps) {
  const isEditing = Boolean(initialEvent);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [time, setTime] = useState("10:00");
  const [meetLink, setMeetLink] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});

  useEffect(() => {
    if (!open) return;
    if (initialEvent) {
      setTitle(initialEvent.title);
      setDescription(initialEvent.description);
      setDate(initialEvent.date);
      setTime(initialEvent.time);
      setMeetLink(initialEvent.meetLink ?? "");
    } else {
      setTitle("");
      setDescription("");
      setDate(getTodayDateString());
      setTime("10:00");
      setMeetLink("");
    }
    setDatePickerOpen(false);
    setErrors({});
  }, [open, initialEvent]);

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (!title.trim()) next.title = "Event title is required.";
    else if (title.trim().length > 150) next.title = "Title must be 150 characters or fewer.";

    if (!description.trim()) next.description = "Description is required.";
    else if (description.trim().length > 2000)
      next.description = "Description must be 2000 characters or fewer.";

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) next.date = "Please select a valid date.";
    if (!time || !/^\d{2}:\d{2}$/.test(time)) next.time = "Please select a valid time.";

    const trimmedMeet = meetLink.trim();
    if (trimmedMeet && !isValidMeetUrl(trimmedMeet)) {
      next.meetLink = "Meeting link must be a valid http:// or https:// URL.";
    }
    return next;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        date,
        time,
        meetLink: meetLink.trim() || undefined,
      });
      onOpenChange(false);
    } catch (err) {
      const apiMsg =
        err instanceof Error
          ? err.message
          : typeof err === "object" &&
              err !== null &&
              "message" in err &&
              typeof (err as { message?: unknown }).message === "string"
            ? (err as { message: string }).message
            : null;
      setErrors({
        form: apiMsg || "Could not save event. Please try again.",
      });
    }
  };

  const busy = isSubmitting;

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="grid h-8 w-8 place-items-center rounded-[3px] border border-primary/30 bg-primary/10 text-[var(--primary-ink)]">
                <CalendarDays className="h-4 w-4" aria-hidden />
              </div>
              <DialogTitle className="font-display text-xl">
                {isEditing ? "Edit Event" : "Create Event"}
              </DialogTitle>
            </div>
            <DialogDescription>
              {isEditing
                ? "Update the event schedule or meeting link."
                : "Schedule a company event with an optional meeting link."}
            </DialogDescription>
          </DialogHeader>

          {errors.form && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[3px] border border-destructive/35 bg-destructive/10 p-3 text-xs text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>{errors.form}</span>
            </div>
          )}

          {/* Title */}
          <div className="space-y-1.5">
            <Label
              htmlFor="event-title"
              className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              Title <span className="text-destructive">*</span>
            </Label>
            <Input
              id="event-title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors((p) => ({ ...p, title: undefined }));
              }}
              placeholder="e.g., Q1 All-Hands Sync"
              maxLength={150}
              disabled={busy}
              aria-invalid={Boolean(errors.title)}
            />
            {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label
                htmlFor="event-date"
                className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
              >
                Date <span className="text-destructive">*</span>
              </Label>
              <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    id="event-date"
                    type="button"
                    variant="outline"
                    disabled={busy}
                    aria-invalid={Boolean(errors.date)}
                    className={cn(
                      "w-full justify-start gap-2 rounded-[3px] border-input bg-transparent px-3 text-left text-sm font-normal hover:bg-muted/40",
                      !date && "text-muted-foreground",
                      errors.date && "border-destructive",
                    )}
                  >
                    <CalendarIcon
                      className="h-4 w-4 shrink-0 text-[var(--primary-ink)]"
                      aria-hidden
                    />
                    <span className="truncate">
                      {date ? formatDisplayDate(date) : "Pick a date"}
                    </span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  sideOffset={6}
                  className="z-[60] w-auto rounded-[4px] border border-[var(--glass-border)] bg-[var(--glass-bg-strong)] p-2 backdrop-blur-2xl"
                >
                  <Calendar
                    mode="single"
                    selected={parseLocalDate(date)}
                    defaultMonth={parseLocalDate(date)}
                    disabled={
                      isEditing
                        ? undefined
                        : (day) => {
                            const today = new Date();
                            today.setHours(0, 0, 0, 0);
                            return day < today;
                          }
                    }
                    onSelect={(selected) => {
                      if (!selected) return;
                      setDate(toLocalIsoDate(selected));
                      if (errors.date) setErrors((p) => ({ ...p, date: undefined }));
                      setDatePickerOpen(false);
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              {errors.date && <p className="text-xs text-destructive">{errors.date}</p>}
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="event-time"
                className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
              >
                Time <span className="text-destructive">*</span>
              </Label>
              <Input
                id="event-time"
                type="time"
                value={time}
                onChange={(e) => {
                  setTime(e.target.value);
                  if (errors.time) setErrors((p) => ({ ...p, time: undefined }));
                }}
                disabled={busy}
                aria-invalid={Boolean(errors.time)}
              />
              {errors.time && <p className="text-xs text-destructive">{errors.time}</p>}
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label
              htmlFor="event-description"
              className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              Description <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="event-description"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description) setErrors((p) => ({ ...p, description: undefined }));
              }}
              placeholder="Share agenda, participants, or preparation notes…"
              rows={4}
              maxLength={2000}
              disabled={busy}
              aria-invalid={Boolean(errors.description)}
            />
            {errors.description && (
              <p className="text-xs text-destructive">{errors.description}</p>
            )}
          </div>

          {/* Meeting Link */}
          <div className="space-y-1.5">
            <Label
              htmlFor="event-meet-link"
              className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              Meeting Link{" "}
              <span className="font-normal normal-case text-muted-foreground/75">(optional)</span>
            </Label>
            <div className="relative">
              <Video
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="event-meet-link"
                type="url"
                value={meetLink}
                onChange={(e) => {
                  setMeetLink(e.target.value);
                  if (errors.meetLink) setErrors((p) => ({ ...p, meetLink: undefined }));
                }}
                placeholder="https://meet.google.com/..."
                className="pl-9"
                disabled={busy}
                aria-invalid={Boolean(errors.meetLink)}
              />
            </div>
            {errors.meetLink && <p className="text-xs text-destructive">{errors.meetLink}</p>}
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {isEditing ? "Saving…" : "Creating…"}
                </>
              ) : isEditing ? (
                "Save Changes"
              ) : (
                "Create Event"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
