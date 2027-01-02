import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertCircle, CalendarDays, RefreshCw, Search, X } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  EventCard,
  EventDetailDialog,
  type EventFilterTab,
  type EventItem,
  useEvents,
} from "@/features/events";

export const Route = createFileRoute("/employee/events")({
  component: EmployeeEventsPage,
});

function EmployeeEventsPage() {
  const { events, upcomingEvents, pastEvents, isLoading, isError, error, refetch } = useEvents({
    mode: "employee",
  });

  const [tab, setTab] = useState<EventFilterTab>("upcoming");
  const [search, setSearch] = useState("");
  const [viewingEvent, setViewingEvent] = useState<EventItem | null>(null);

  const filteredEvents = useMemo(() => {
    const base =
      tab === "upcoming"
        ? upcomingEvents
        : tab === "past"
          ? pastEvents
          : [...upcomingEvents, ...pastEvents];
    const query = search.trim().toLowerCase();
    if (!query) return base;
    return base.filter(
      (evt) =>
        evt.title.toLowerCase().includes(query) ||
        evt.description.toLowerCase().includes(query) ||
        evt.createdBy.name.toLowerCase().includes(query),
    );
  }, [tab, upcomingEvents, pastEvents, search]);

  const hasFilters = search.trim().length > 0 || tab !== "upcoming";

  return (
    <div className="space-y-6">
      <PageHeader
        icon={CalendarDays}
        title="Events"
        subtitle="Stay up to date with upcoming sessions, meeting links, and shared documents."
      />

      {/* Filter tabs + search */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onValueChange={(v) => setTab(v as EventFilterTab)}>
          <TabsList className="glass rounded-[3px] p-1">
            <TabsTrigger value="upcoming" className="rounded-[2px] text-xs">
              Upcoming ({upcomingEvents.length})
            </TabsTrigger>
            <TabsTrigger value="all" className="rounded-[2px] text-xs">
              All ({events.length})
            </TabsTrigger>
            <TabsTrigger value="past" className="rounded-[2px] text-xs">
              Past ({pastEvents.length})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events..."
            className="rounded-[3px] pl-9 pr-9"
            aria-label="Search events"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[2px] p-0.5 text-muted-foreground transition-colors hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </section>

      {/* Error state */}
      {isError && (
        <div
          role="alert"
          className="glass flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-destructive/35 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error?.message || "Failed to load events from the server."}</span>
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            className="gap-1.5 rounded-[3px]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      {/* Event list */}
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="glass h-52 animate-pulse rounded-[4px] border border-border/50"
            />
          ))}
        </div>
      ) : filteredEvents.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={
            search.trim()
              ? "No matching events"
              : tab === "upcoming"
                ? "No upcoming events"
                : tab === "past"
                  ? "No past events"
                  : "No events scheduled"
          }
          description={
            search.trim()
              ? "Try a different keyword or switch tabs to browse other events."
              : tab === "upcoming" && pastEvents.length > 0
                ? "There are no upcoming events right now. Check the Past tab to review previous events."
                : "When an administrator schedules an event, it will appear here."
          }
          action={
            hasFilters && (events.length > 0 || search.trim()) ? (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setTab(events.length > 0 && upcomingEvents.length === 0 ? "all" : "upcoming");
                }}
                className="rounded-[3px]"
              >
                {search.trim() ? "Clear search" : "View all events"}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Events list">
          {filteredEvents.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              mode="employee"
              onView={setViewingEvent}
            />
          ))}
        </section>
      )}

      {/* Read-only detail view dialog */}
      <EventDetailDialog
        event={viewingEvent}
        open={Boolean(viewingEvent)}
        onOpenChange={(open) => {
          if (!open) setViewingEvent(null);
        }}
        mode="employee"
      />
    </div>
  );
}
