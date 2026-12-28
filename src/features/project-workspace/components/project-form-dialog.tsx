import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertCircle, FolderKanban, Loader2, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar, getAvatarUrl } from "@/components/user-avatar";
import { useEmployeesQuery } from "@/features/employees";
import type { AuthUser } from "@/auth/types/auth";
import type {
  ProjectMember,
  ProjectPriority,
  ProjectStatus,
  ProjectWorkspace,
  ProjectWorkspacePayload,
} from "../types";

export function authUserToProjectMember(
  emp: AuthUser,
  existing?: ProjectMember,
): ProjectMember {
  const rec = emp as unknown as Record<string, unknown>;
  const id = String(emp.id || rec._id || emp.empId || emp.email || "");
  const rawDept = rec.department;
  const deptName =
    typeof rawDept === "string"
      ? rawDept
      : rawDept && typeof rawDept === "object" && "name" in rawDept
        ? String((rawDept as { name?: unknown }).name ?? "")
        : "";

  return {
    employeeId: id,
    empId: emp.empId ? String(emp.empId) : undefined,
    name: emp.name || emp.email || "Employee",
    email: emp.email ? String(emp.email) : undefined,
    department: deptName || undefined,
    avatar: getAvatarUrl(emp) || undefined,
    assignedAt: existing?.assignedAt ?? new Date().toISOString(),
    awardedPoints: existing?.awardedPoints ?? 0,
  };
}

export interface ProjectFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialProject?: ProjectWorkspace | null;
  isSubmitting?: boolean;
  onSubmit: (payload: ProjectWorkspacePayload) => Promise<void> | void;
}

interface FormErrors {
  title?: string;
  description?: string;
  form?: string;
}

export function ProjectFormDialog({
  open,
  onOpenChange,
  initialProject,
  isSubmitting = false,
  onSubmit,
}: ProjectFormDialogProps) {
  const isEditing = Boolean(initialProject);
  const { data: employeesData, isLoading: employeesLoading } = useEmployeesQuery(
    { limit: 100 },
    { enabled: open },
  );

  const employees = useMemo(
    () => (employeesData?.employees ?? []).filter((e) => e.isActive !== false),
    [employeesData?.employees],
  );

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("active");
  const [priority, setPriority] = useState<ProjectPriority>("medium");
  const [deadline, setDeadline] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [memberSearch, setMemberSearch] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});

  useEffect(() => {
    if (!open) return;
    if (initialProject) {
      setTitle(initialProject.title);
      setDescription(initialProject.description);
      setStatus(initialProject.status);
      setPriority(initialProject.priority);
      setDeadline(initialProject.deadline ?? "");
      setSelectedIds(new Set(initialProject.members.map((m) => m.employeeId)));
    } else {
      setTitle("");
      setDescription("");
      setStatus("active");
      setPriority("medium");
      setDeadline("");
      setSelectedIds(new Set());
    }
    setMemberSearch("");
    setErrors({});
  }, [open, initialProject]);

  const filteredEmployees = useMemo(() => {
    const query = memberSearch.trim().toLowerCase();
    if (!query) return employees;
    return employees.filter((emp) => {
      const rec = emp as unknown as Record<string, unknown>;
      const dept =
        typeof rec.department === "string"
          ? rec.department
          : rec.department && typeof rec.department === "object" && "name" in rec.department
            ? String((rec.department as { name?: unknown }).name ?? "")
            : "";
      return (
        (emp.name ?? "").toLowerCase().includes(query) ||
        (emp.empId ?? "").toLowerCase().includes(query) ||
        (emp.email ?? "").toLowerCase().includes(query) ||
        dept.toLowerCase().includes(query)
      );
    });
  }, [employees, memberSearch]);

  const toggleEmployee = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: FormErrors = {};
    if (!title.trim()) nextErrors.title = "Project title is required.";
    if (!description.trim()) nextErrors.description = "Project description is required.";
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const existingMap = new Map(
      (initialProject?.members ?? []).map((m) => [m.employeeId, m]),
    );

    const members: ProjectMember[] = [];
    for (const id of selectedIds) {
      const emp = employees.find((item) => {
        const rec = item as unknown as Record<string, unknown>;
        return String(item.id || rec._id || item.empId || item.email || "") === id;
      });
      if (emp) {
        members.push(authUserToProjectMember(emp, existingMap.get(id)));
      } else if (existingMap.has(id)) {
        members.push(existingMap.get(id)!);
      }
    }

    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        deadline: deadline.trim() || undefined,
        members,
      });
      onOpenChange(false);
    } catch (err) {
      setErrors({
        form: err instanceof Error ? err.message : "Could not save project.",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-strong max-h-[90vh] overflow-y-auto rounded-[4px] border-border sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            <FolderKanban className="h-5 w-5 text-[var(--primary-ink)]" />
            {isEditing ? "Edit Project" : "New Project"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update project details, schedule, and assigned team members."
              : "Create a project workspace and assign employees via the checklist below."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {errors.form && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[3px] border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errors.form}</span>
            </div>
          )}

          {/* Title */}
          <div className="space-y-1.5">
            <Label htmlFor="prj-title">
              Title <span className="text-destructive">*</span>
            </Label>
            <Input
              id="prj-title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
              }}
              placeholder="e.g., Q1 Brand Website Redesign"
              className="rounded-[3px]"
              autoFocus
            />
            {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label htmlFor="prj-description">
              Description <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="prj-description"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description) {
                  setErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
              placeholder="Describe the project scope, goals, and deliverables..."
              rows={3}
              className="rounded-[3px]"
            />
            {errors.description && (
              <p className="text-xs text-destructive">{errors.description}</p>
            )}
          </div>

          {/* Status, Priority, Deadline */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="prj-status">Status</Label>
              <Select
                value={status}
                onValueChange={(v) => setStatus(v as ProjectStatus)}
              >
                <SelectTrigger id="prj-status" className="rounded-[3px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-[3px]">
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="in_review">In Review</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="on_hold">On Hold</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prj-priority">Priority</Label>
              <Select
                value={priority}
                onValueChange={(v) => setPriority(v as ProjectPriority)}
              >
                <SelectTrigger id="prj-priority" className="rounded-[3px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-[3px]">
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prj-deadline">Deadline</Label>
              <Input
                id="prj-deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="rounded-[3px]"
              />
            </div>
          </div>

          {/* Assign Employees Checklist */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-muted-foreground" />
                Assign Employees
              </Label>
              <span className="text-[11px] font-medium tabular-nums text-[var(--primary-ink)]">
                {selectedIds.size} selected
              </span>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Search employees by name, ID, or department..."
                className="h-9 rounded-[3px] pl-8 text-xs"
              />
            </div>

            <div className="max-h-52 overflow-y-auto rounded-[3px] border border-border/70 bg-secondary/25 p-1.5">
              {employeesLoading ? (
                <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading employee directory...
                </div>
              ) : filteredEmployees.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  {employees.length === 0
                    ? "No employees loaded from directory yet."
                    : "No employees match your search."}
                </p>
              ) : (
                <ul className="space-y-1">
                  {filteredEmployees.map((emp) => {
                    const rec = emp as unknown as Record<string, unknown>;
                    const empKey = String(
                      emp.id || rec._id || emp.empId || emp.email || "",
                    );
                    const checked = selectedIds.has(empKey);
                    const dept =
                      typeof rec.department === "string"
                        ? rec.department
                        : rec.department &&
                            typeof rec.department === "object" &&
                            "name" in rec.department
                          ? String((rec.department as { name?: unknown }).name ?? "")
                          : "";

                    return (
                      <li key={empKey}>
                        <label className="flex cursor-pointer items-center gap-2.5 rounded-[2px] px-2.5 py-2 transition-colors hover:bg-muted/60">
                          <Checkbox
                            checked={checked}
                            onCheckedChange={() => toggleEmployee(empKey)}
                          />
                          <UserAvatar
                            user={emp}
                            name={emp.name}
                            className="h-7 w-7"
                            fallbackClassName="text-[10px]"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-foreground">
                              {emp.name}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {[emp.empId, dept].filter(Boolean).join(" · ") ||
                                emp.email ||
                                "Employee"}
                            </p>
                          </div>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-[3px]"
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" className="gap-1.5 rounded-[3px]" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEditing ? "Save Changes" : "Create Project"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
