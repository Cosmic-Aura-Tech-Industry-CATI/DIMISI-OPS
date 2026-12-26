import { MetricValue, localizedNumber } from "@/components/metric-value";
import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Sparkles, Trophy, Zap, Star } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/lib/auth";
import { useLeaderboardQuery, getEmployeePeriodicMetric } from "@/features/leaderboard";
import { useTasksQuery, useCompletedTasks, getCategoryLabel } from "@/features/tasks";
import { useEmployeeProgressAnalyticsQuery } from "@/features/employee-dashboard";

export const Route = createFileRoute("/employee/points")({
  head: () => ({
    meta: [
      { title: "Points — Poll" },
      { name: "description", content: "See how your points stack up and what unlocks next." },
      { property: "og:title", content: "Points — Poll" },
      { property: "og:description", content: "See how your points stack up and what unlocks next." },
    ],
  }),
  component: PointsPage,
});

const tiers = [
  { name: "Bronze", min: 0, color: "from-[var(--brown)] to-[var(--espresso)] text-[var(--ivory)]" },
  { name: "Silver", min: 800, color: "from-[var(--ivory)] to-[var(--grey)] text-[var(--espresso)]" },
  { name: "Gold", min: 1500, color: "from-[var(--beige)] to-[var(--taupe)] text-[var(--espresso)]" },
  { name: "Platinum", min: 2500, color: "from-[var(--beige)] to-[var(--ivory)] text-[var(--espresso)]" },
];

function PointsPage() {
  const auth = useAuth();
  const currentUserId = auth.user?.id || auth.user?._id || "";
  const { data: leaderboard = [] } = useLeaderboardQuery(100);
  const { data: tasks = [] } = useTasksQuery();
  const { data: completedTasks = [] } = useCompletedTasks();
  const { data: analytics } = useEmployeeProgressAnalyticsQuery();

  const recent = useMemo(() => {
    if (completedTasks.length > 0) return completedTasks;
    return tasks.filter((t) => {
      const isMine =
        (currentUserId && t.assigneeId === currentUserId) ||
        (auth.user?.name && t.assignee === auth.user.name) ||
        (auth.user?.email && t.assignee === auth.user.email);
      return isMine && (t.status === "completed" || (t.status as string) === "Completed");
    });
  }, [completedTasks, tasks, currentUserId, auth.user?.name, auth.user?.email]);

  const completedTasksPoints = useMemo(() => {
    return recent.reduce((sum, t) => {
      const rec = t as unknown as Record<string, unknown>;
      const pt = typeof t.points === "number" ? t.points : typeof rec.rewardPoints === "number" ? (rec.rewardPoints as number) : 0;
      return sum + pt;
    }, 0);
  }, [recent]);

  const userRankIndex = leaderboard.findIndex((item) => {
    const l = item as Record<string, unknown>;
    const lId = String(l.id || l._id || "");
    const lCode = String(l.empId || l.code || "");
    const lEmail = String(l.email || "").toLowerCase();
    const lName = String(l.name || "").toLowerCase();
    return (
      (currentUserId && (lId === currentUserId || lCode === currentUserId)) ||
      (auth.user?.email && lEmail === auth.user.email.toLowerCase()) ||
      (auth.user?.name && lName === auth.user.name.toLowerCase())
    );
  });
  const rank = userRankIndex >= 0 ? `${userRankIndex + 1}` : "—";
  const leaderboardUser = userRankIndex >= 0 ? leaderboard[userRankIndex] : null;

  const points = useMemo(() => {
    if (typeof leaderboardUser?.points === "number") {
      return leaderboardUser.points;
    }
    const userRec = auth.user as unknown as Record<string, unknown> | null;
    const fromAuth =
      typeof userRec?.points === "number"
        ? (userRec.points as number)
        : typeof userRec?.rewardPoints === "number"
          ? (userRec.rewardPoints as number)
          : undefined;
    return typeof fromAuth === "number" ? fromAuth : (analytics?.monthlyPerformance?.totalPoints || 0);
  }, [leaderboardUser?.points, auth.user, analytics?.monthlyPerformance?.totalPoints]);

  const completedCount = useMemo(() => {
    if (typeof leaderboardUser?.completedTasks === "number") {
      return leaderboardUser.completedTasks;
    }
    return recent.length;
  }, [leaderboardUser?.completedTasks, recent.length]);

  const periodicMetric = getEmployeePeriodicMetric(currentUserId || auth.user?.empId);
  const rawMonthlyPoints = analytics?.monthlyPerformance?.totalPoints ?? 0;
  const monthlyPoints = periodicMetric?.monthlyPoints ?? Math.min(points, rawMonthlyPoints);

  const nextTier = tiers.find((t) => t.min > points) ?? tiers[tiers.length - 1];
  const currentTier = [...tiers].reverse().find((t) => points >= t.min) || tiers[0];
  const progress = Math.min(100, Math.round(((points - currentTier.min) / Math.max(1, nextTier.min - currentTier.min)) * 100));

  return (
    <>
      <PageHeader title="Points" subtitle="Every task you close moves you up." />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total points" value={points.toLocaleString()} icon={Sparkles} accent="primary" />
        <StatCard label="Current rank" value={`#${rank}`} icon={Trophy} accent="warning" />
        <StatCard label="Completed tasks" value={`${completedCount}`} icon={Zap} hint="Verified closes" accent="info" />
        <StatCard label="This month" value={`+${monthlyPoints}`} icon={Star} accent="success" />
      </div>

      <div className="glass rounded-2xl p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-muted-foreground">Current tier</p>
            <h3 className="font-display text-2xl font-semibold">{currentTier.name}</h3>
          </div>
          <div className={`grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br shadow-glow ${currentTier.color}`}>
            <Trophy className="h-6 w-6" />
          </div>
        </div>
        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="text-muted-foreground"><MetricValue value={points} formatNumber={localizedNumber} /> points</span>
            <span className="font-medium">
              {nextTier.name === currentTier.name ? "Max tier reached" : `${(nextTier.min - points).toLocaleString()} to ${nextTier.name}`}
            </span>
          </div>
          <Progress value={progress} className="h-3" />
        </div>
        <div className="mt-6 grid grid-cols-4 gap-3">
          {tiers.map((t) => (
            <div
              key={t.name}
              className={`rounded-xl border p-3 text-center text-xs ${
                t.name === currentTier.name ? "border-primary bg-primary/10" : "border-border/60"
              }`}
            >
              <div className={`mx-auto mb-2 h-6 w-6 rounded-full bg-gradient-to-br ${t.color}`} />
              <div className="font-medium">{t.name}</div>
              <div className="text-muted-foreground"><MetricValue value={t.min} formatNumber={localizedNumber} />+</div>
            </div>
          ))}
        </div>
      </div>

      <div className="glass rounded-2xl p-5">
        <h3 className="font-display text-lg font-semibold">Points history</h3>
        {recent.length === 0 ? (
          <p className="mt-4 text-xs text-muted-foreground">No completed tasks yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border/40">
            {recent.map((t) => (
              <li key={t.id} className="flex items-center justify-between py-3">
                <div>
                  <div className="font-medium">{t.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {t.dueDate ? new Date(t.dueDate).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "Completed"} · {getCategoryLabel(t.category)}
                  </div>
                </div>
                <div className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-1 text-sm font-medium text-success">
                  +<MetricValue value={t.points} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
