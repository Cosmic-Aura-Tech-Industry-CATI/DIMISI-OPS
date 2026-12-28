/**
 * React Query hook wrapping the Project Workspace localStorage service.
 * Keeps views synchronized across the current tab (`dimisi-project-workspaces-updated`)
 * and other browser tabs (`storage`).
 */

import { useEffect, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  PROJECT_WORKSPACES_STORAGE_KEY,
  PROJECT_WORKSPACES_UPDATED_EVENT,
  memberMatchesIdentifier,
  projectWorkspaceService,
} from "../services/project-workspace.service";
import type {
  AddProjectUpdatePayload,
  ProjectMember,
  ProjectUpdate,
  ProjectWorkspace,
  ProjectWorkspacePayload,
  ReviewProjectUpdatePayload,
} from "../types";

export const projectWorkspaceQueryKeys = {
  all: ["project-workspaces"] as const,
};

export interface UseProjectWorkspacesOptions {
  /** Current employee identifiers (id, empId, email) for filtering employee view. */
  employeeIdentifiers?: Array<string | undefined | null>;
}

export function useProjectWorkspaces(options: UseProjectWorkspacesOptions = {}) {
  const { employeeIdentifiers = [] } = options;
  const queryClient = useQueryClient();

  const query = useQuery<ProjectWorkspace[]>({
    queryKey: projectWorkspaceQueryKeys.all,
    queryFn: () => projectWorkspaceService.getProjects(),
    staleTime: Infinity,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: projectWorkspaceQueryKeys.all });
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === PROJECT_WORKSPACES_STORAGE_KEY || e.key === null) {
        refresh();
      }
    };

    window.addEventListener(PROJECT_WORKSPACES_UPDATED_EVENT, refresh);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(PROJECT_WORKSPACES_UPDATED_EVENT, refresh);
      window.removeEventListener("storage", onStorage);
    };
  }, [queryClient]);

  const projects = useMemo(() => query.data ?? [], [query.data]);

  const normalizedKey = employeeIdentifiers
    .map((v) => (v ?? "").trim().toLowerCase())
    .filter(Boolean)
    .join("|");

  const employeeProjects = useMemo(() => {
    if (!normalizedKey) return [];
    const ids = normalizedKey.split("|");
    return projects.filter((p) =>
      p.members.some((m) => memberMatchesIdentifier(m, ids)),
    );
  }, [projects, normalizedKey]);

  const adminStats = useMemo(() => {
    let active = 0;
    let pendingReviews = 0;
    let totalPointsAwarded = 0;

    for (const p of projects) {
      if (p.status === "active") active++;
      pendingReviews += p.updates.filter((u) => u.status === "pending_review").length;
      totalPointsAwarded += p.members.reduce(
        (sum, m) => sum + (Number.isFinite(m.awardedPoints) ? m.awardedPoints : 0),
        0,
      );
    }

    return {
      total: projects.length,
      active,
      pendingReviews,
      totalPointsAwarded,
    };
  }, [projects]);

  const employeeStats = useMemo(() => {
    if (!normalizedKey) {
      return { assigned: 0, updatesSubmitted: 0, myPoints: 0 };
    }
    const ids = normalizedKey.split("|");
    let updatesSubmitted = 0;
    let myPoints = 0;

    for (const p of employeeProjects) {
      const me = p.members.find((m) => memberMatchesIdentifier(m, ids));
      if (me) myPoints += Number.isFinite(me.awardedPoints) ? me.awardedPoints : 0;
      updatesSubmitted += p.updates.filter((u) =>
        ids.includes((u.authorId ?? "").trim().toLowerCase()),
      ).length;
    }

    return {
      assigned: employeeProjects.length,
      updatesSubmitted,
      myPoints,
    };
  }, [employeeProjects, normalizedKey]);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: projectWorkspaceQueryKeys.all });

  const createProject = useMutation<ProjectWorkspace, Error, ProjectWorkspacePayload>({
    mutationFn: (payload) => Promise.resolve(projectWorkspaceService.createProject(payload)),
    onSuccess: invalidate,
  });

  const updateProject = useMutation<
    ProjectWorkspace,
    Error,
    { id: string; payload: ProjectWorkspacePayload }
  >({
    mutationFn: ({ id, payload }) =>
      Promise.resolve(projectWorkspaceService.updateProject(id, payload)),
    onSuccess: invalidate,
  });

  const deleteProject = useMutation<void, Error, string>({
    mutationFn: (id) => {
      projectWorkspaceService.deleteProject(id);
      return Promise.resolve();
    },
    onSuccess: invalidate,
  });

  const assignMembers = useMutation<
    ProjectWorkspace,
    Error,
    { projectId: string; members: ProjectMember[] }
  >({
    mutationFn: ({ projectId, members }) =>
      Promise.resolve(projectWorkspaceService.assignMembers(projectId, members)),
    onSuccess: invalidate,
  });

  const removeMember = useMutation<
    ProjectWorkspace,
    Error,
    { projectId: string; employeeId: string }
  >({
    mutationFn: ({ projectId, employeeId }) =>
      Promise.resolve(projectWorkspaceService.removeMember(projectId, employeeId)),
    onSuccess: invalidate,
  });

  const addUpdate = useMutation<
    ProjectUpdate,
    Error,
    { projectId: string; payload: AddProjectUpdatePayload }
  >({
    mutationFn: ({ projectId, payload }) =>
      Promise.resolve(projectWorkspaceService.addProjectUpdate(projectId, payload)),
    onSuccess: invalidate,
  });

  const reviewUpdate = useMutation<
    ProjectWorkspace,
    Error,
    { projectId: string; updateId: string; review: ReviewProjectUpdatePayload }
  >({
    mutationFn: ({ projectId, updateId, review }) =>
      Promise.resolve(
        projectWorkspaceService.reviewProjectUpdate(projectId, updateId, review),
      ),
    onSuccess: invalidate,
  });

  const awardPoints = useMutation<
    ProjectWorkspace,
    Error,
    { projectId: string; employeeId: string; pointsDelta: number; note?: string }
  >({
    mutationFn: ({ projectId, employeeId, pointsDelta, note }) =>
      Promise.resolve(
        projectWorkspaceService.awardMemberPoints(projectId, employeeId, pointsDelta, note),
      ),
    onSuccess: invalidate,
  });

  return {
    projects,
    employeeProjects,
    adminStats,
    employeeStats,
    isLoading: query.isLoading,
    createProject,
    updateProject,
    deleteProject,
    assignMembers,
    removeMember,
    addUpdate,
    reviewUpdate,
    awardPoints,
  };
}
