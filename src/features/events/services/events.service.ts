/**
 * Frontend persistence service for the Events module.
 * Backed by localStorage (`dimisi-events`) with same-tab custom event dispatch
 * and cross-tab `storage` listener compatibility. No backend API calls.
 */

import type { EventDocument, EventItem, EventPayload, EventTemporalStatus } from "../types";

export const EVENTS_STORAGE_KEY = "dimisi-events";
export const EVENTS_UPDATED_EVENT = "dimisi-events-updated";

/** Safe browser storage limit per attached document (2 MB). */
export const MAX_EVENT_DOCUMENT_BYTES = 2 * 1024 * 1024;
export const ALLOWED_EVENT_DOCUMENT_EXTENSIONS = [".pdf", ".doc", ".docx", ".txt"] as const;

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function generateEventId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `evt_${crypto.randomUUID()}`;
  }
  return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function notifyEventsUpdated(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(EVENTS_UPDATED_EVENT));
}

function readRawEvents(): EventItem[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(EVENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is EventItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as EventItem).id === "string" &&
        typeof (item as EventItem).title === "string" &&
        typeof (item as EventItem).date === "string" &&
        typeof (item as EventItem).time === "string",
    );
  } catch {
    return [];
  }
}

function writeRawEvents(events: EventItem[]): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(events));
  } catch {
    throw new Error(
      "Unable to save event in browser storage. Try removing or using a smaller document attachment.",
    );
  }
  notifyEventsUpdated();
}

export function getEventTimestamp(event: Pick<EventItem, "date" | "time">): number {
  const safeTime = /^\d{2}:\d{2}$/.test(event.time) ? event.time : "00:00";
  const parsed = new Date(`${event.date}T${safeTime}:00`);
  return Number.isNaN(parsed.getTime()) ? 0 : parsed.getTime();
}

export function getTodayDateString(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getEventTemporalStatus(
  event: Pick<EventItem, "date" | "time">,
  now: Date = new Date(),
): EventTemporalStatus {
  const today = getTodayDateString(now);
  if (event.date > today) return "upcoming";
  if (event.date < today) return "past";
  return getEventTimestamp(event) >= now.getTime() ? "today" : "past";
}

export function isValidMeetUrl(value?: string): boolean {
  if (!value) return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

export function formatEventDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [year, month, day] = dateStr.split("-").map(Number);
  const dt = new Date(year, month - 1, day);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString(undefined, {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatEventTime(timeStr: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(timeStr);
  if (!match) return timeStr;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return timeStr;
  const suffix = hours >= 12 ? "PM" : "AM";
  const h12 = hours % 12 || 12;
  return `${h12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateEventDocumentFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_EVENT_DOCUMENT_EXTENSIONS.some((ext) => lower.endsWith(ext));
  if (!hasAllowedExt) {
    return "Only PDF, DOC, DOCX, or TXT files are supported.";
  }
  if (file.size > MAX_EVENT_DOCUMENT_BYTES) {
    return `File exceeds the ${formatFileSize(MAX_EVENT_DOCUMENT_BYTES)} browser storage limit.`;
  }
  return null;
}

export function triggerEventDocumentDownload(doc: EventDocument): void {
  const href = doc.dataUrl || doc.url;
  if (!href || typeof document === "undefined") return;
  const link = document.createElement("a");
  link.href = href;
  link.download = doc.name || "event-document";
  link.rel = "noopener noreferrer";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Returns all saved events sorted chronologically (nearest first).
 */
export function getEvents(): EventItem[] {
  const items = readRawEvents();
  return [...items].sort((a, b) => getEventTimestamp(a) - getEventTimestamp(b));
}

export function getEventById(id: string): EventItem | undefined {
  return readRawEvents().find((item) => item.id === id);
}

export function createEvent(payload: EventPayload): EventItem {
  const nowIso = new Date().toISOString();
  const next: EventItem = {
    id: generateEventId(),
    title: payload.title.trim(),
    description: payload.description.trim(),
    date: payload.date,
    time: payload.time,
    ...(payload.meetLink?.trim() ? { meetLink: payload.meetLink.trim() } : {}),
    ...(payload.document ? { document: payload.document } : {}),
    createdBy: payload.createdBy ?? { name: "Admin" },
    createdAt: nowIso,
  };
  const existing = readRawEvents();
  writeRawEvents([...existing, next]);
  return next;
}

export function updateEvent(id: string, payload: EventPayload): EventItem {
  const existing = readRawEvents();
  const idx = existing.findIndex((item) => item.id === id);
  if (idx === -1) {
    throw new Error("Event not found. It may have been deleted.");
  }
  const current = existing[idx];
  const nextMeetLink = payload.meetLink?.trim() || undefined;
  const nextDocument =
    payload.document === null ? undefined : (payload.document ?? current.document);

  const updated: EventItem = {
    ...current,
    title: payload.title.trim(),
    description: payload.description.trim(),
    date: payload.date,
    time: payload.time,
    meetLink: nextMeetLink,
    document: nextDocument,
    updatedAt: new Date().toISOString(),
  };

  if (!updated.meetLink) delete updated.meetLink;
  if (!updated.document) delete updated.document;

  const list = [...existing];
  list[idx] = updated;
  writeRawEvents(list);
  return updated;
}

export function deleteEvent(id: string): void {
  const existing = readRawEvents();
  const filtered = existing.filter((item) => item.id !== id);
  if (filtered.length === existing.length) {
    throw new Error("Event not found. It may have already been deleted.");
  }
  writeRawEvents(filtered);
}

export const eventsService = {
  getEvents,
  getEventById,
  createEvent,
  updateEvent,
  deleteEvent,
};
