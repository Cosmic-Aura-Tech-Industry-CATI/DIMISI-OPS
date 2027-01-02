/**
 * Type definitions for the Events module.
 * Integrated with verified backend endpoints in `modules/adminPanel/event`.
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

export type MeetingCandidateType =
  | "all_employees"
  | "all_directors"
  | "all_admins"
  | "all_members"
  | "selected_employees";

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

  /** Optional backend Event schema metadata */
  slug?: string;
  startDate?: string;
  endDate?: string;
  location?: string;
  venueDetails?: string;
  mode?: string;
  status?: string;
  type?: string;
  category?: string;
  coverImage?: string;
  registrationUrl?: string;
  highlights?: string[];
  attendeesCount?: number;
  isFeatured?: boolean;
  isActive?: boolean;
  candidateType?: MeetingCandidateType;
  selectedEmployees?: string[];
}

export interface EventPayload {
  title: string;
  description: string;
  date: string;
  time: string;
  meetLink?: string;
  document?: EventDocument | null;
  createdBy?: EventCreator;

  /** Optional backend Event v2 fields */
  startDate?: string;
  endDate?: string;
  location?: string;
  venueDetails?: string;
  mode?: string;
  status?: string;
  type?: string;
  category?: string;
  coverImage?: string;
  coverImagePublicId?: string;
  registrationUrl?: string;
  highlights?: string[];
  isFeatured?: boolean;
  isActive?: boolean;
  candidateType?: MeetingCandidateType;
  selectedEmployees?: string[];
}

export type EventTemporalStatus = "upcoming" | "today" | "past";
export type EventFilterTab = "all" | "upcoming" | "past";
