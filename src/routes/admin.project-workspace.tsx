import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Briefcase,
  CheckCircle2,
  Clock,
  FolderKanban,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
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
  ProjectCard,
  ProjectDetailDialog,
  ProjectFormDialog,
  type ProjectAuthorRole,
  type ProjectStatus,
  type ProjectWorkspace,
  type ProjectWorkspacePayload,
  useProjectWorkspaces,
} from "@/features/project-workspace";

export const Route = createFileRoute("/admin/project-workspace")({
  component: AdminProjectWorkspacePage,
});

type StatusFilter = "all" | ProjectStatus;

function AdminProjectWorkspacePage() {
  const { user } = useAuth();
  const {
    projects,
    adminStats,
    isLoading,
    createProject,
    updateProject,
    deleteProject,
    assignMembers,
    removeMember,
    addUpdate,
    reviewUpdate,
    awardPoints,
  } = useProjectWorkspaces();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectWorkspace | null>(null);
  const [viewingProjectId, setViewingProjectId] = useState<string | null>(null);
  const [deletingProject, setDeletingProject] = useState<ProjectWorkspace | null>(null);

  // Always resolve the freshest snapshot from query state so inline mutations update live
  const viewingProject = useMemo(
    () => (viewingProjectId ? projects.find((p) => p.id === viewingProjectId) ?? null : null),
    [projects, viewingProjectId],
  );

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (!query) return true;
      return (
        p.title.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query) ||
        p.members.some((m) => m.name.toLowerCase().includes(query))
      );
    });
  }, [projects, statusFilter, search]);

  const role: ProjectAuthorRole =
    String(user?.role || "").toLowerCase() === "director" ? "director" : "admin";

  const handleOpenCreate = () => {
    setEditingProject(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (project: ProjectWorkspace) => {
    setEditingProject(project);
    setFormOpen(true);
  };

  const handleFormSubmit = async (payload: ProjectWorkspacePayload) => {
    if (editingProject) {
      await updateProject.mutateAsync({ id: editingProject.id, payload });
      toast.success("Project updated.");
    } else {
      await createProject.mutateAsync({
        ...payload,
        createdBy: {
          id: user?.id,
          name: user?.name || "Admin",
          role: user?.role,
        },
      });
      toast.success("Project created.");
    }
    setEditingProject(null);
  };

  const handleConfirmDelete = async () => {
    if (!deletingProject) return;
    try {
      await deleteProject.mutateAsync(deletingProject.id);
      if (viewingProjectId === deletingProject.id) setViewingProjectId(null);
      toast.success("Project deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete project.");
    } finally {
      setDeletingProject(null);
    }
  };

  const hasFilters = search.trim().length > 0 || statusFilter !== "all";

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Briefcase}
        title="Projects"
        subtitle="Create project workspaces, assign employees, review work updates, and award points."
        actions={
          <Button onClick={handleOpenCreate} className="gap-1.5 rounded-[3px]">
            <Plus className="h-4 w-4" />
            New Project
          </Button>
        }
      />

      {/* Summary stats */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Projects summary">
        <StatCard
          label="Total Projects"
          value={adminStats.total}
          icon={FolderKanban}
          accent="primary"
        />
        <StatCard
          label="Active"
          value={adminStats.active}
          icon={CheckCircle2}
          accent="success"
        />
        <StatCard
          label="Pending Reviews"
          value={adminStats.pendingReviews}
          icon={Clock}
          accent="warning"
        />
        <StatCard
          label="Total Points Awarded"
          value={adminStats.totalPointsAwarded.toLocaleString()}
          icon={Sparkles}
          accent="info"
        />
      </section>

      {/* Filter tabs + search */}
      <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as StatusFilter)}
        >
          <TabsList className="glass flex-wrap rounded-[3px] p-1">
            <TabsTrigger value="all" className="rounded-[2px] text-xs">
              All ({projects.length})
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
            <TabsTrigger value="on_hold" className="rounded-[2px] text-xs">
              On Hold
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full lg:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects or members..."
            className="rounded-[3px] pl-9 pr-9"
            aria-label="Search projects"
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

      {/* Project grid */}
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
          icon={Briefcase}
          title={hasFilters ? "No matching projects" : "No project workspaces yet"}
          description={
            hasFilters
              ? "Try a different keyword or status filter."
              : "Create a project workspace to assign employees, track work updates, and award project points."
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
            ) : (
              <Button onClick={handleOpenCreate} className="gap-1.5 rounded-[3px]">
                <Plus className="h-4 w-4" />
                New Project
              </Button>
            )
          }
        />
      ) : (
        <section
          className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
          aria-label="Project workspaces"
        >
          {filteredProjects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              mode="admin"
              onView={(p) => setViewingProjectId(p.id)}
              onEdit={handleOpenEdit}
              onDelete={setDeletingProject}
            />
          ))}
        </section>
      )}

      {/* Create / Edit modal */}
      <ProjectFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingProject(null);
        }}
        initialProject={editingProject}
        isSubmitting={createProject.isPending || updateProject.isPending}
        onSubmit={handleFormSubmit}
      />

      {/* Detail / Manage modal */}
      <ProjectDetailDialog
        project={viewingProject}
        open={Boolean(viewingProject)}
        onOpenChange={(open) => {
          if (!open) setViewingProjectId(null);
        }}
        mode="admin"
        currentUser={{
          id: user?.id || user?._id || "admin",
          empId: user?.empId,
          email: user?.email,
          name: user?.name || "Admin",
          role,
        }}
        onAddUpdate={async (projectId, payload) => {
          await addUpdate.mutateAsync({ projectId, payload });
        }}
        onReviewUpdate={async (projectId, updateId, review) => {
          await reviewUpdate.mutateAsync({ projectId, updateId, review });
        }}
        onAwardPoints={async (projectId, employeeId, pointsDelta, note) => {
          await awardPoints.mutateAsync({ projectId, employeeId, pointsDelta, note });
        }}
        onAssignMembers={async (projectId, members) => {
          await assignMembers.mutateAsync({ projectId, members });
        }}
        onRemoveMember={async (projectId, employeeId) => {
          await removeMember.mutateAsync({ projectId, employeeId });
        }}
      />

      {/* Delete confirmation */}
      <AlertDialog
        open={Boolean(deletingProject)}
        onOpenChange={(open) => {
          if (!open) setDeletingProject(null);
        }}
      >
        <AlertDialogContent className="glass rounded-[4px] border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete project workspace?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove{" "}
              <span className="font-medium text-foreground">
                {deletingProject?.title ?? "this project"}
              </span>
              , its member assignments, and all submitted updates. This cannot be undone.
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
