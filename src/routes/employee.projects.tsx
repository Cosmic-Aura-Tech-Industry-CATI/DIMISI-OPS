import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Briefcase, FolderKanban, MessageSquare, Search, Sparkles, X } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth";
import {
  ProjectCard,
  ProjectDetailDialog,
  memberMatchesIdentifier,
  type ProjectAuthorRole,
  type ProjectStatus,
  useProjectWorkspaces,
} from "@/features/project-workspace";

export const Route = createFileRoute("/employee/projects")({
  component: EmployeeProjectsPage,
});

type StatusFilter = "all" | Exclude<ProjectStatus, "on_hold">;

function EmployeeProjectsPage() {
  const { user } = useAuth();
  const employeeIdentifiers = useMemo(
    () => [user?.id, user?._id, user?.empId, user?.email],
    [user?.id, user?._id, user?.empId, user?.email],
  );

  const { employeeProjects, employeeStats, isLoading, addUpdate } =
    useProjectWorkspaces({ employeeIdentifiers });

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [viewingProjectId, setViewingProjectId] = useState<string | null>(null);

  const viewingProject = useMemo(
    () =>
      viewingProjectId
        ? employeeProjects.find((p) => p.id === viewingProjectId) ?? null
        : null,
    [employeeProjects, viewingProjectId],
  );

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    return employeeProjects.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (!query) return true;
      return (
        p.title.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query)
      );
    });
  }, [employeeProjects, statusFilter, search]);

  const role: ProjectAuthorRole =
    String(user?.role || "").toLowerCase() === "intern" ? "intern" : "employee";

  const hasFilters = search.trim().length > 0 || statusFilter !== "all";

  return (
    <div className="space-y-6">
      <PageHeader
        icon={FolderKanban}
        title="My Projects"
        subtitle="View your assigned projects, submit work updates, and track awarded points."
      />

      {/* Summary stats */}
      <section className="grid gap-4 sm:grid-cols-3" aria-label="My projects summary">
        <StatCard
          label="Assigned Projects"
          value={employeeStats.assigned}
          icon={Briefcase}
          accent="primary"
        />
        <StatCard
          label="Updates Submitted"
          value={employeeStats.updatesSubmitted}
          icon={MessageSquare}
          accent="info"
        />
        <StatCard
          label="My Project Points"
          value={employeeStats.myPoints.toLocaleString()}
          icon={Sparkles}
          accent="success"
        />
      </section>

      {/* Filter tabs + search */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as StatusFilter)}
        >
          <TabsList className="glass rounded-[3px] p-1">
            <TabsTrigger value="all" className="rounded-[2px] text-xs">
              All ({employeeProjects.length})
            </TabsTrigger>
            <TabsTrigger value="active" className="rounded-[2px] text-xs">
              Active
            </TabsTrigger>
            <TabsTrigger value="in_review" className="rounded-[2px] text-xs">
              In Review
            </TabsTrigger>
            <TabsTrigger value="completed" className="rounded-[2px] text-xs">
              Completed
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search my projects..."
            className="rounded-[3px] pl-9 pr-9"
            aria-label="Search my projects"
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

      {/* Project list */}
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="glass h-56 animate-pulse rounded-[4px] border border-border/50"
            />
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={hasFilters ? "No matching projects" : "No projects assigned"}
          description={
            hasFilters
              ? "Try a different search keyword or status filter."
              : "When an administrator assigns you to a project workspace, it will appear here."
          }
          action={
            hasFilters ? (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                }}
                className="rounded-[3px]"
              >
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <section
          className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
          aria-label="My assigned projects"
        >
          {filteredProjects.map((project) => {
            const me = project.members.find((m) =>
              memberMatchesIdentifier(m, employeeIdentifiers),
            );
            return (
              <ProjectCard
                key={project.id}
                project={project}
                mode="employee"
                myPoints={me?.awardedPoints ?? 0}
                onView={(p) => setViewingProjectId(p.id)}
              />
            );
          })}
        </section>
      )}

      {/* Detail modal */}
      <ProjectDetailDialog
        project={viewingProject}
        open={Boolean(viewingProject)}
        onOpenChange={(open) => {
          if (!open) setViewingProjectId(null);
        }}
        mode="employee"
        currentUser={{
          id: user?.id || user?._id || "",
          empId: user?.empId,
          email: user?.email,
          name: user?.name || "Employee",
          role,
        }}
        onAddUpdate={async (projectId, payload) => {
          await addUpdate.mutateAsync({ projectId, payload });
        }}
      />
    </div>
  );
}
