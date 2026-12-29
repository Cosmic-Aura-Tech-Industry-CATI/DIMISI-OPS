import {
  CalendarDays,
  Eye,
  MessageSquare,
  Pencil,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { cn } from "@/lib/utils";
import {
  PROJECT_PRIORITY_META,
  PROJECT_STATUS_META,
  formatProjectDate,
} from "../services/project-workspace.service";
import type { ProjectWorkspace } from "../types";

export interface ProjectCardProps {
  project: ProjectWorkspace;
  mode?: "admin" | "employee";
  myPoints?: number;
  onView: (project: ProjectWorkspace) => void;
  onEdit?: (project: ProjectWorkspace) => void;
  onDelete?: (project: ProjectWorkspace) => void;
}

export function ProjectCard({
  project,
  mode = "employee",
  myPoints,
  onView,
  onEdit,
  onDelete,
}: ProjectCardProps) {
  const statusMeta = PROJECT_STATUS_META[project.status];
  const priorityMeta = PROJECT_PRIORITY_META[project.priority];
  const pendingCount = project.updates.filter((u) => u.status === "pending_review").length;
  const visibleMembers = project.members.slice(0, 4);
  const extraCount = Math.max(0, project.members.length - visibleMembers.length);

  return (
    <article
      className={cn(
        "glass hover-lift flex h-full flex-col rounded-[4px] p-5",
        project.status === "on_hold" && "opacity-90",
      )}
    >
      {/* Badges row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge
            variant="outline"
            className={cn("rounded-[2px] text-[11px] font-medium", statusMeta.className)}
          >
            {statusMeta.label}
          </Badge>
          <Badge
            variant="outline"
            className={cn("rounded-[2px] text-[11px] font-medium", priorityMeta.className)}
          >
            {priorityMeta.label}
          </Badge>
        </div>

        {mode === "admin" && pendingCount > 0 && (
          <Badge
            variant="outline"
            className="rounded-[2px] border-warning/40 bg-warning/15 text-[10px] font-semibold text-warning"
          >
            {pendingCount} to review
          </Badge>
        )}

        {mode === "employee" && typeof myPoints === "number" && (
          <Badge
            variant="outline"
            className="gap-1 rounded-[2px] border-[#E8BC94]/35 bg-primary/10 text-[11px] font-semibold tabular-nums text-[var(--primary-ink)]"
          >
            <Sparkles className="h-3 w-3" />
            {myPoints} pts
          </Badge>
        )}
      </div>

      {/* Title & description */}
      <div className="mt-3 min-w-0">
        <button
          type="button"
          onClick={() => onView(project)}
          className="w-full text-left focus-visible:outline-none"
        >
          <h3
            className="line-clamp-2 font-display text-base font-semibold leading-snug text-foreground transition-colors hover:text-[var(--primary-ink)]"
            title={project.title}
          >
            {project.title}
          </h3>
        </button>
        <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">
          {project.description}
        </p>
      </div>

      {/* Meta: deadline & updates */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5 text-[var(--primary-ink)]" />
          {formatProjectDate(project.deadline)}
        </span>
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <MessageSquare className="h-3.5 w-3.5 text-[var(--primary-ink)]" />
          {project.updates.length} update{project.updates.length === 1 ? "" : "s"}
        </span>
      </div>

      {/* Assigned avatars */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/50 pt-3">
        <div className="flex items-center gap-2 min-w-0">
          {project.members.length > 0 ? (
            <div className="flex -space-x-2">
              {visibleMembers.map((member) => (
                <UserAvatar
                  key={member.employeeId}
                  name={member.name}
                  image={member.avatar ?? null}
                  className="h-7 w-7 border-2 border-background"
                  fallbackClassName="text-[10px]"
                />
              ))}
              {extraCount > 0 && (
                <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-background bg-muted text-[10px] font-semibold text-muted-foreground">
                  +{extraCount}
                </span>
              )}
            </div>
          ) : (
            <Users className="h-4 w-4 text-muted-foreground" />
          )}
          <span className="truncate text-xs text-muted-foreground tabular-nums">
            {project.members.length} member{project.members.length === 1 ? "" : "s"}
          </span>
        </div>
      </div>

      {/* Footer actions */}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
        <Button
          type="button"
          variant={mode === "admin" ? "outline" : "default"}
          size="sm"
          onClick={() => onView(project)}
          className="h-8 gap-1.5 rounded-[3px] px-3 text-xs"
        >
          <Eye className="h-3.5 w-3.5" />
          {mode === "admin" ? "View / Manage" : "Open Project"}
        </Button>

        {mode === "admin" && (
          <div className="flex items-center gap-1.5">
            {onEdit && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onEdit(project)}
                className="h-8 gap-1 rounded-[3px] px-2.5 text-xs"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Button>
            )}
            {onDelete && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onDelete(project)}
                className="h-8 rounded-[3px] border-destructive/35 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                aria-label={`Delete ${project.title}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
