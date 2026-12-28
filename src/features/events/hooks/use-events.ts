/**
 * React Query hook wrapping the Events localStorage service.
 * Keeps views synchronized across the current tab (`dimisi-events-updated`)
 * and other browser tabs (`storage`).
 */

import { useEffect, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  EVENTS_STORAGE_KEY,
  EVENTS_UPDATED_EVENT,
  eventsService,
  getEventTemporalStatus,
  getEventTimestamp,
} from "../services/events.service";
import type { EventItem, EventPayload } from "../types";

export const eventQueryKeys = {
  all: ["events"] as const,
};

export function useEvents() {
  const queryClient = useQueryClient();

  const query = useQuery<EventItem[]>({
    queryKey: eventQueryKeys.all,
    queryFn: () => eventsService.getEvents(),
    staleTime: Infinity,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: eventQueryKeys.all });
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === EVENTS_STORAGE_KEY || e.key === null) {
        refresh();
      }
    };

    window.addEventListener(EVENTS_UPDATED_EVENT, refresh);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENTS_UPDATED_EVENT, refresh);
      window.removeEventListener("storage", onStorage);
    };
  }, [queryClient]);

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

    // Soonest upcoming first; most recent past first
    upcoming.sort((a, b) => getEventTimestamp(a) - getEventTimestamp(b));
    past.sort((a, b) => getEventTimestamp(b) - getEventTimestamp(a));

    return { upcomingEvents: upcoming, pastEvents: past, todayCount: today };
  }, [events]);

  const createMutation = useMutation<EventItem, Error, EventPayload>({
    mutationFn: (payload) => Promise.resolve(eventsService.createEvent(payload)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: eventQueryKeys.all });
    },
  });

  const updateMutation = useMutation<EventItem, Error, { id: string; payload: EventPayload }>({
    mutationFn: ({ id, payload }) => Promise.resolve(eventsService.updateEvent(id, payload)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: eventQueryKeys.all });
    },
  });

  const deleteMutation = useMutation<void, Error, string>({
    mutationFn: (id) => {
      eventsService.deleteEvent(id);
      return Promise.resolve();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: eventQueryKeys.all });
    },
  });

  return {
    events,
    upcomingEvents,
    pastEvents,
    todayCount,
    isLoading: query.isLoading,
    createEvent: createMutation,
    updateEvent: updateMutation,
    deleteEvent: deleteMutation,
  };
}
