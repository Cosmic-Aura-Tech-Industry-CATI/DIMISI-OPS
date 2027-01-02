/**
 * TanStack Query hook wrapping the real `/api/v1/meetings` API service.
 */

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/api/client/query-keys";
import {
  eventsService,
  getEventTemporalStatus,
  getEventTimestamp,
  type EventQueryFilters,
} from "../services/events.service";
import type { EventItem, EventPayload } from "../types";

export interface UseEventsOptions {
  mode?: "admin" | "employee";
  filters?: EventQueryFilters;
}

export function useEvents(options: UseEventsOptions = {}) {
  const { filters } = options;
  const queryClient = useQueryClient();

  const query = useQuery<EventItem[], Error>({
    queryKey: queryKeys.meetings.list(filters as Record<string, unknown> | undefined),
    queryFn: () => eventsService.getEvents(filters),
    staleTime: 60_000,
    retry: 1,
  });

  const events = useMemo(() => query.data ?? [], [query.data]);

  const { upcomingEvents, pastEvents, todayCount } = useMemo(() => {
    const now = new Date();
    const upcoming: EventItem[] = [];
    const past: EventItem[] = [];
    let today = 0;

    for (const evt of events) {
      const status = getEventTemporalStatus(evt, now);
      if (status === "past") {
        past.push(evt);
      } else {
        upcoming.push(evt);
        if (status === "today") today++;
      }
    }

    upcoming.sort((a, b) => getEventTimestamp(a) - getEventTimestamp(b));
    past.sort((a, b) => getEventTimestamp(b) - getEventTimestamp(a));

    return { upcomingEvents: upcoming, pastEvents: past, todayCount: today };
  }, [events]);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.meetings.all });

  const createMutation = useMutation<EventItem, Error, EventPayload>({
    mutationFn: (payload) => eventsService.createEvent(payload),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation<EventItem, Error, { id: string; payload: EventPayload }>({
    mutationFn: ({ id, payload }) => eventsService.updateEvent(id, payload),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation<void, Error, string>({
    mutationFn: (id) => eventsService.deleteEvent(id),
    onSuccess: invalidate,
  });

  return {
    events,
    upcomingEvents,
    pastEvents,
    todayCount,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    createEvent: createMutation,
    updateEvent: updateMutation,
    deleteEvent: deleteMutation,
  };
}
