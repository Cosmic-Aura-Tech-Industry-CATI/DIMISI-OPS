/**
 * Type definitions for the Events module.
 * Currently backed by localStorage (`dimisi-events`); structured so the service
 * can later swap to backend API endpoints without changing UI components.
 */

export interface EventDocument {
  name: string;
  size: number;
  type: string;
  dataUrl?: string;
  url?: string;
}

export interface EventCreator {
  id?: string;
  name: string;
  role?: string;
}

export interface EventItem {
  id: string;
  title: string;
  description: string;
  /** Date string in YYYY-MM-DD format */
  date: string;
  /** Time string in HH:mm (24-hour) format */
  time: string;
  meetLink?: string;
  document?: EventDocument;
  createdBy: EventCreator;
  createdAt: string;
  updatedAt?: string;
}

export interface EventPayload {
  title: string;
  description: string;
  date: string;
  time: string;
  meetLink?: string;
  document?: EventDocument | null;
  createdBy?: EventCreator;
}

export type EventTemporalStatus = "upcoming" | "today" | "past";
export type EventFilterTab = "all" | "upcoming" | "past";
