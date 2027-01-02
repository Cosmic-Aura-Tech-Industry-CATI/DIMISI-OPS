/**
 * API service for the Events module.
 * Backed by the real internal Dimisi Ops Meetings API (`dimisi-ops-backend/modules/meeting`),
 * protected by `protect` (`tokenType: "user"`):
 *   - GET    /api/v1/meetings      (all workspace users)
 *   - GET    /api/v1/meetings/:id  (all workspace users)
 *   - POST   /api/v1/meetings      (director / admin)
 *   - PATCH  /api/v1/meetings/:id  (director / admin)
 *   - DELETE /api/v1/meetings/:id  (director / admin)
 */

import { apiClient, http } from "@/api/client/client";
import { API_ENDPOINTS } from "@/api/client/endpoints";
import type {
  EventCreator,
  EventDocument,
  EventItem,
  EventPayload,
  EventTemporalStatus,
} from "../types";

export const MAX_EVENT_DOCUMENT_BYTES = 2 * 1024 * 1024;
export const ALLOWED_EVENT_DOCUMENT_EXTENSIONS = [".pdf", ".doc", ".docx", ".txt"] as const;

export interface EventQueryFilters {
  page?: number;
  limit?: number;
  search?: string;
  candidateType?: string;
  from?: string;
  to?: string;
}

function toLocalIsoDatePart(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) return getTodayDateString();
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return getTodayDateString();
  return getTodayDateString(parsed);
}

function toLocalTimePart(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) return "00:00";
  const trimmed = value.trim();
  if (/^\d{2}:\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return "00:00";
  const hh = String(parsed.getHours()).padStart(2, "0");
  const mm = String(parsed.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function mapCreatedBy(raw: unknown): EventCreator {
  if (raw && typeof raw === "object") {
    const rec = raw as Record<string, unknown>;
    const name = typeof rec.name === "string" && rec.name.trim() ? rec.name.trim() : "Admin";
    return {
      id: rec._id || rec.id ? String(rec._id ?? rec.id) : undefined,
      name,
      role: typeof rec.role === "string" ? rec.role : undefined,
    };
  }
  return { name: "Admin" };
}

/**
 * Maps a raw MongoDB Meeting document from `/api/v1/meetings` into `EventItem`.
 */
export function mapMeetingToEventItem(raw: unknown): EventItem | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = String(r._id ?? r.id ?? "").trim();
  const title = typeof r.title === "string" ? r.title.trim() : "";
  if (!id || !title) return null;

  const dateTimeSource = r.dateTime ?? r.date ?? r.startDate;
  const url =
    typeof r.url === "string" && r.url.trim()
      ? r.url.trim()
      : typeof r.registrationUrl === "string" && r.registrationUrl.trim()
        ? r.registrationUrl.trim()
        : undefined;

  return {
    id,
    title,
    description: typeof r.description === "string" ? r.description : "",
    date: toLocalIsoDatePart(dateTimeSource),
    time: toLocalTimePart(dateTimeSource),
    meetLink: url,
    createdBy: mapCreatedBy(r.createdBy),
    createdAt:
      typeof r.createdAt === "string" ? r.createdAt : new Date().toISOString(),
    updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : undefined,
    registrationUrl: url,
    isActive: typeof r.isActive === "boolean" ? r.isActive : undefined,
    candidateType:
      typeof r.candidateType === "string"
        ? (r.candidateType as EventItem["candidateType"])
        : undefined,
    selectedEmployees: Array.isArray(r.selectedEmployees)
      ? r.selectedEmployees.map((emp) => String(emp))
      : undefined,
  };
}

function extractMeetingsArray(responseData: unknown): EventItem[] {
  const data = responseData as Record<string, unknown> | unknown[] | null | undefined;
  const rawList = Array.isArray(data)
    ? data
    : Array.isArray((data as Record<string, unknown> | null)?.meetings)
      ? ((data as Record<string, unknown>).meetings as unknown[])
      : Array.isArray(
            ((data as Record<string, unknown> | null)?.data as Record<string, unknown> | null)
              ?.meetings,
          )
        ? (
            ((data as Record<string, unknown>).data as Record<string, unknown>)
              .meetings as unknown[]
          )
        : [];
  return rawList
    .map(mapMeetingToEventItem)
    .filter((item): item is EventItem => item !== null);
}

/**
 * Combines local `YYYY-MM-DD` and `HH:mm` into a valid ISO timestamp string.
 */
function buildMeetingDateTimeIso(date: string, time: string): string {
  const safeTime = /^\d{2}:\d{2}$/.test(time) ? time : "10:00";
  const local = new Date(`${date}T${safeTime}:00`);
  if (!Number.isNaN(local.getTime())) {
    return local.toISOString();
  }
  return new Date(`${date}T10:00:00.000Z`).toISOString();
}

export function mapEventPayloadToMeeting(
  payload: EventPayload,
  isCreate: boolean,
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    title: payload.title.trim(),
    description: payload.description.trim(),
    dateTime: buildMeetingDateTimeIso(payload.date, payload.time),
  };

  const trimmedUrl = payload.meetLink?.trim();
  if (trimmedUrl) {
    body.url = trimmedUrl;
  } else if (!isCreate) {
    body.url = "";
  }

  const candidateType = payload.candidateType ?? "all_employees";
  if (isCreate) {
    body.candidateType = candidateType;
    body.allEmployees = candidateType !== "selected_employees";
  } else if (payload.candidateType) {
    body.candidateType = payload.candidateType;
    body.allEmployees = payload.candidateType !== "selected_employees";
  }

  if (payload.candidateType === "selected_employees" && payload.selectedEmployees) {
    body.selectedEmployees = payload.selectedEmployees;
  }

  return body;
}

export function isAuthBlockedError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const rec = err as {
    status?: unknown;
    statusCode?: unknown;
    response?: { status?: unknown };
  };
  const status = Number(rec.status ?? rec.statusCode ?? rec.response?.status);
  return status === 401 || status === 403;
}

export async function getEvents(filters?: EventQueryFilters): Promise<EventItem[]> {
  const res = await apiClient.get<unknown>(API_ENDPOINTS.meetings.list, {
    params: {
      page: filters?.page ?? 1,
      limit: filters?.limit ?? 100,
      ...(filters?.search ? { search: filters.search } : {}),
      ...(filters?.candidateType ? { candidateType: filters.candidateType } : {}),
      ...(filters?.from ? { from: filters.from } : {}),
      ...(filters?.to ? { to: filters.to } : {}),
    },
  });
  return extractMeetingsArray(res.data);
}

export async function getEventById(id: string): Promise<EventItem | null> {
  const res = await http.get<{ meeting?: unknown; data?: { meeting?: unknown } }>(
    API_ENDPOINTS.meetings.byId(id),
  );
  const raw = res?.meeting ?? res?.data?.meeting ?? res;
  return mapMeetingToEventItem(raw);
}

export async function createEvent(payload: EventPayload): Promise<EventItem> {
  const body = mapEventPayloadToMeeting(payload, true);
  const res = await http.post<{ meeting?: unknown; data?: { meeting?: unknown } }>(
    API_ENDPOINTS.meetings.create,
    body,
  );
  const raw = res?.meeting ?? res?.data?.meeting ?? res;
  const mapped = mapMeetingToEventItem(raw);
  if (!mapped) throw new Error("Unexpected response from meeting creation endpoint.");
  return mapped;
}

export async function updateEvent(id: string, payload: EventPayload): Promise<EventItem> {
  const body = mapEventPayloadToMeeting(payload, false);
  const res = await http.patch<{ meeting?: unknown; data?: { meeting?: unknown } }>(
    API_ENDPOINTS.meetings.update(id),
    body,
  );
  const raw = res?.meeting ?? res?.data?.meeting ?? res;
  const mapped = mapMeetingToEventItem(raw);
  if (!mapped) throw new Error("Unexpected response from meeting update endpoint.");
  return mapped;
}

export async function deleteEvent(id: string): Promise<void> {
  await http.delete(API_ENDPOINTS.meetings.delete(id));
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
    return url.protocol === "https:" || url.protocol === "http:";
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
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateEventDocumentFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  const allowed = ALLOWED_EVENT_DOCUMENT_EXTENSIONS.some((ext) => lower.endsWith(ext));
  if (!allowed) {
    return `Only ${ALLOWED_EVENT_DOCUMENT_EXTENSIONS.join(", ")} files are supported.`;
  }
  if (file.size > MAX_EVENT_DOCUMENT_BYTES) {
    return `File is too large (${formatFileSize(file.size)}). Maximum allowed size is ${formatFileSize(MAX_EVENT_DOCUMENT_BYTES)}.`;
  }
  return null;
}

export function triggerEventDocumentDownload(doc: EventDocument): void {
  const href = doc.dataUrl || doc.url;
  if (!href) return;
  const link = document.createElement("a");
  link.href = href;
  link.download = doc.name || "event-document";
  link.rel = "noopener noreferrer";
  if (!doc.dataUrl) link.target = "_blank";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export const eventsService = {
  getEvents,
  getEventById,
  createEvent,
  updateEvent,
  deleteEvent,
};
