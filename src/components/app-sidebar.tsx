import { Link, useRouterState } from "@tanstack/react-router";
import { BRAND_MARK_SRC } from "@/lib/brand";
import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  Building2,
  Landmark,
  ListTodo,
  FolderKanban,
  GraduationCap,
  ClipboardCheck,
  Trophy,
  Activity,
  BarChart3,
  Settings,
  CheckCircle2,
  Clock,
  Sparkles,
  LineChart,
  History,
  UserCircle,
  Bell,
  LogOut,
  XCircle,
  Megaphone,
  ScrollText,
  Download,
  CalendarDays,
  Gift,
  Briefcase,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuth, type Role } from "@/lib/auth";
import { usePwaInstall } from "@/hooks/use-pwa-install";
import { UserAvatar } from "@/components/user-avatar";
import { cn } from "@/lib/utils";

const adminNav = {
  main: [
    { title: "Dashboard", url: "/admin", icon: LayoutDashboard },
    { title: "Employees", url: "/admin/employees", icon: Users },
    { title: "Admins", url: "/admin/admins", icon: ShieldCheck },
    { title: "Departments", url: "/admin/departments", icon: Building2 },
    { title: "Accounts", url: "/admin/accounts", icon: Landmark },
  ],
  work: [
    { title: "Tasks", url: "/admin/tasks", icon: ListTodo },
    { title: "Project Management", url: "/admin/projects", icon: FolderKanban },
    { title: "Task Reviews", url: "/admin/task-reviews", icon: ClipboardCheck },
    { title: "Dimisi-Learnings", url: "/admin/learnings", icon: GraduationCap },
    { title: "Leaderboard", url: "/admin/leaderboard", icon: Trophy },
    { title: "Events", url: "/admin/events", icon: CalendarDays },
    { title: "Rewards", url: "/admin/rewards", icon: Gift },
    { title: "Project Workspace", url: "/admin/project-workspace", icon: Briefcase },
  ],
  insights: [
    { title: "Notice Board", url: "/admin/notices", icon: Megaphone },
    { title: "Notifications", url: "/admin/notifications", icon: Bell },
    { title: "Audit Logs", url: "/admin/audit-logs", icon: ScrollText },
    { title: "Activity", url: "/admin/activity", icon: Activity },
    { title: "Reports", url: "/admin/reports", icon: BarChart3 },
    { title: "Settings", url: "/admin/settings", icon: Settings },
  ],
};

const employeeNav = {
  main: [
    { title: "Dashboard", url: "/employee", icon: LayoutDashboard },
    { title: "Tasks", url: "/employee/tasks", icon: ListTodo },
    { title: "Pending Review", url: "/employee/pending-review", icon: ClipboardCheck },
    { title: "Completed Tasks", url: "/employee/completed", icon: CheckCircle2 },
    { title: "Rejected Tasks", url: "/employee/rejected", icon: XCircle },
    { title: "Dimisi-Learnings", url: "/employee/learnings", icon: GraduationCap },
  ],
  insights: [
    { title: "Statistics", url: "/employee/statistics", icon: LineChart },
    { title: "Leaderboard", url: "/employee/leaderboard", icon: Trophy },
    { title: "Notice Board", url: "/employee/notices", icon: Megaphone },
    { title: "Activity", url: "/employee/history", icon: History },
    { title: "Notifications", url: "/employee/notifications", icon: Bell },
    { title: "Events", url: "/employee/events", icon: CalendarDays },
    { title: "Rewards", url: "/employee/rewards", icon: Gift },
    { title: "Projects", url: "/employee/projects", icon: FolderKanban },
  ],
  account: [
    { title: "Profile", url: "/employee/profile", icon: UserCircle },
    { title: "Settings", url: "/employee/settings", icon: Settings },
  ],
};

export function AppSidebar({ role }: { role: Role }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user, logout } = useAuth();
  const { isMobile, setOpen, setOpenMobile } = useSidebar();
  const { canPromptNative, promptInstall } = usePwaInstall();

  // On mobile the sidebar is a drawer: close it as soon as a nav item is picked.
  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  const isActive = (url: string) =>
    url === `/${role}` ? pathname === url : pathname.startsWith(url);

  const isDirector = String(user?.role || "").toLowerCase() === "director";

  const adminMainItems = isDirector
    ? adminNav.main
    : adminNav.main.filter((item) => item.url !== "/admin/accounts");

  const adminInsightsItems = isDirector
    ? adminNav.insights
    : adminNav.insights.filter((item) => item.url !== "/admin/audit-logs");

  const groups =
    role === "admin"
      ? [
          { label: "Main", items: adminMainItems },
          { label: "Work", items: adminNav.work },
          { label: "Insights", items: adminInsightsItems },
        ]
      : [
          { label: "Main", items: employeeNav.main },
          { label: "Insights", items: employeeNav.insights },
          { label: "Account", items: employeeNav.account },
        ];

  return (
    <Sidebar
      collapsible="icon"
      className="border-r border-sidebar-border/60"
      onMouseEnter={() => {
        if (!isMobile) setOpen(true);
      }}
      onMouseLeave={() => {
        if (!isMobile) setOpen(false);
      }}
    >
      <SidebarHeader className="border-b border-sidebar-border/60">
        <Link
          to={role === "admin" ? "/admin" : "/employee"}
          onClick={closeOnMobile}
          className="group/logo flex items-center gap-2 px-2 py-1.5 rounded-[3px] transition-colors"
          aria-label="Dimisi home"
        >
          <div className="grid h-9 w-9 place-items-center rounded-[3px] bg-secondary/70 border border-border transition-all duration-300 group-hover/logo:border-primary/50">
            <img src={BRAND_MARK_SRC} alt="Dimisi" className="h-6 w-6 object-contain" />
          </div>
          <div className="flex flex-col group-data-[collapsible=icon]:hidden">
            <span className="font-display text-lg font-bold leading-none tracking-tight">
              Dimisi
            </span>
            <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
              {role}
            </span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        {groups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const active = isActive(item.url);
                  return (
                    <SidebarMenuItem key={item.url}>
                      <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
                        <Link
                          to={item.url}
                          activeOptions={{ exact: item.url === `/${role}` }}
                          onClick={closeOnMobile}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "group/nav relative flex items-center gap-2 rounded-[3px] border border-transparent transition-all duration-200",
                            active
                              ? "border-primary/25 bg-sidebar-accent text-foreground hover:bg-sidebar-accent hover:text-foreground"
                              : "hover:bg-sidebar-accent/55 hover:border-border/50",
                          )}
                        >
                          <span
                            aria-hidden
                            className={cn(
                              "absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 bg-primary transition-opacity group-data-[collapsible=icon]:hidden",
                              active ? "opacity-100" : "opacity-0 group-hover/nav:opacity-40",
                            )}
                          />
                          <item.icon
                            className={cn(
                              "h-4 w-4 transition-colors",
                              active
                                ? "text-[var(--primary-ink)]"
                                : "text-muted-foreground group-hover/nav:text-foreground",
                            )}
                          />

                          <span className="truncate transition-transform duration-150 group-hover/nav:translate-x-0.5 motion-reduce:transition-none">
                            {item.title}
                          </span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border/60">
        {canPromptNative && (
          <div className="px-1 pt-1 pb-1 group-data-[collapsible=icon]:hidden">
            <button
              type="button"
              onClick={promptInstall}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1.5 text-xs font-medium text-primary transition-all hover:bg-primary/20 hover:border-primary/50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Install App</span>
            </button>
          </div>
        )}
        <div className="flex items-center gap-2 px-1 py-1">
          <UserAvatar
            user={user}
            name={user?.name}
            className="h-8 w-8 text-xs shrink-0"
            fallbackClassName="text-xs bg-gradient-to-br from-primary/40 to-accent font-semibold"
          />
          <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
            <div className="truncate text-xs font-medium">{user?.name}</div>
            <div className="truncate font-mono text-[10px] tracking-wider text-muted-foreground">
              {user?.code}
            </div>
          </div>
          <button
            onClick={() => {
              closeOnMobile();
              logout();
            }}
            className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground group-data-[collapsible=icon]:hidden"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
