import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertCircle, CalendarCheck2, CalendarDays, History, Plus, RefreshCw, Search, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/lib/auth";
import {
  EventCard,
  EventDetailDialog,
  EventFormDialog,
  type EventFilterTab,
  type EventItem,
  type EventPayload,
  useEvents,
} from "@/features/events";

export const Route = createFileRoute("/admin/events")({
  component: AdminEventsPage,
});

function AdminEventsPage() {
  const { user } = useAuth();
  const {
    events,
    upcomingEvents,
    pastEvents,
    todayCount,
    isLoading,
    isError,
    error,
    refetch,
    createEvent,
    updateEvent,
    deleteEvent,
  } = useEvents({ mode: "admin" });

  const [tab, setTab] = useState<EventFilterTab>("all");
  const [search, setSearch] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [viewingEvent, setViewingEvent] = useState<EventItem | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<EventItem | null>(null);

  const filteredEvents = useMemo(() => {
    const base =
      tab === "upcoming" ? upcomingEvents : tab === "past" ? pastEvents : [...upcomingEvents, ...pastEvents];
    const query = search.trim().toLowerCase();
    if (!query) return base;
    return base.filter(
      (evt) =>
        evt.title.toLowerCase().includes(query) ||
        evt.description.toLowerCase().includes(query) ||
        evt.createdBy.name.toLowerCase().includes(query),
    );
  }, [tab, upcomingEvents, pastEvents, search]);

  const handleOpenCreate = () => {
    setEditingEvent(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (event: EventItem) => {
    setViewingEvent(null);
    setEditingEvent(event);
    setFormOpen(true);
  };

  const handleOpenDelete = (event: EventItem) => {
    setViewingEvent(null);
    setDeletingEvent(event);
  };

  const handleFormSubmit = async (payload: EventPayload) => {
    if (editingEvent) {
      await updateEvent.mutateAsync({ id: editingEvent.id, payload });
      toast.success("Event updated.");
    } else {
      await createEvent.mutateAsync({
        ...payload,
        createdBy: {
          id: user?.id,
          name: user?.name || "Admin",
          role: user?.role,
        },
      });
      toast.success("Event created.");
    }
    setEditingEvent(null);
    setFormOpen(false);
  };

  const handleConfirmDelete = async () => {
    if (!deletingEvent) return;
    try {
      await deleteEvent.mutateAsync(deletingEvent.id);
      toast.success("Event deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete event.");
    } finally {
      setDeletingEvent(null);
    }
  };

  const hasFilters = search.trim().length > 0 || tab !== "all";

  return (
    <div className="space-y-6">
      <PageHeader
        icon={CalendarDays}
        title="Events"
        subtitle="Schedule, share meeting links, and attach documents for company events."
        actions={
          <Button onClick={handleOpenCreate} className="gap-1.5 rounded-[3px]">
            <Plus className="h-4 w-4" />
            Create Event
          </Button>
        }
      />

      {/* Summary stats */}
      <section className="grid gap-4 sm:grid-cols-3" aria-label="Events summary">
        <StatCard
          label="Total Events"
          value={events.length}
          icon={CalendarDays}
          accent="primary"
        />
        <StatCard
          label="Upcoming"
          value={upcomingEvents.length}
          icon={CalendarCheck2}
          accent="success"
          hint={todayCount > 0 ? `${todayCount} scheduled today` : undefined}
        />
        <StatCard
          label="Past"
          value={pastEvents.length}
          icon={History}
          accent="info"
        />
      </section>

      {/* Filter tabs + search */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onValueChange={(v) => setTab(v as EventFilterTab)}>
          <TabsList className="glass rounded-[3px] p-1">
            <TabsTrigger value="all" className="rounded-[2px] text-xs">
              All ({events.length})
            </TabsTrigger>
            <TabsTrigger value="upcoming" className="rounded-[2px] text-xs">
              Upcoming ({upcomingEvents.length})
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
          title={hasFilters ? "No matching events" : "No events yet"}
          description={
            hasFilters
              ? "Try adjusting your search query or switching filter tabs."
              : "Create your first event to share schedules, meeting links, and documents with the team."
          }
          action={
            hasFilters ? (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setTab("all");
                }}
                className="rounded-[3px]"
              >
                Clear filters
              </Button>
            ) : (
              <Button onClick={handleOpenCreate} className="gap-1.5 rounded-[3px]">
                <Plus className="h-4 w-4" />
                Create Event
              </Button>
            )
          }
        />
      ) : (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Events list">
          {filteredEvents.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              mode="admin"
              onView={setViewingEvent}
              onEdit={handleOpenEdit}
              onDelete={handleOpenDelete}
            />
          ))}
        </section>
      )}

      {/* Create / Edit dialog */}
      <EventFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingEvent(null);
        }}
        initialEvent={editingEvent}
        isSubmitting={createEvent.isPending || updateEvent.isPending}
        onSubmit={handleFormSubmit}
      />

      {/* Detail view dialog */}
      <EventDetailDialog
        event={viewingEvent}
        open={Boolean(viewingEvent)}
        onOpenChange={(open) => {
          if (!open) setViewingEvent(null);
        }}
        mode="admin"
        onEdit={handleOpenEdit}
        onDelete={handleOpenDelete}
      />

      {/* Delete confirmation dialog */}
      <AlertDialog
        open={Boolean(deletingEvent)}
        onOpenChange={(open) => {
          if (!open) setDeletingEvent(null);
        }}
      >
        <AlertDialogContent className="glass rounded-[4px] border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete event?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove{" "}
              <span className="font-medium text-foreground">
                {deletingEvent?.title ?? "this event"}
              </span>{" "}
              and any attached document. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-[3px]">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="rounded-[3px] bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
