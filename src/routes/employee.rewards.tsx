import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, Coins, ExternalLink, Gift, Search, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/lib/auth";
import { useLeaderboardQuery } from "@/features/leaderboard";
import { useEmployeeProgressAnalyticsQuery } from "@/features/employee-dashboard";
import {
  ClaimConfirmDialog,
  POINTS_PER_COIN,
  RewardCard,
  formatClaimDateTime,
  formatCoins,
  isValidHttpUrl,
  type RewardItem,
  useRewards,
} from "@/features/rewards";

export const Route = createFileRoute("/employee/rewards")({
  component: EmployeeRewardsPage,
});

function EmployeeRewardsPage() {
  const auth = useAuth();
  const currentUserId = auth.user?.id || auth.user?._id || "";
  const employeeKey = auth.user?.empId || currentUserId;
  const employeeName = auth.user?.name || "Employee";

  // Read canonical base points from Leaderboard / Employee Points SSoT
  const { data: leaderboard = [] } = useLeaderboardQuery(100);
  const { data: analytics } = useEmployeeProgressAnalyticsQuery();

  const leaderboardUser = useMemo(() => {
    const idx = leaderboard.findIndex((item) => {
      const l = item as Record<string, unknown>;
      const lId = String(l.id || l._id || "");
      const lCode = String(l.empId || l.code || "");
      const lEmail = String(l.email || "").toLowerCase();
      const lName = String(l.name || "").toLowerCase();
      return (
        (currentUserId && (lId === currentUserId || lCode === currentUserId)) ||
        (auth.user?.empId && (lCode === auth.user.empId || lId === auth.user.empId)) ||
        (auth.user?.email && lEmail === auth.user.email.toLowerCase()) ||
        (auth.user?.name && lName === auth.user.name.toLowerCase())
      );
    });
    return idx >= 0 ? leaderboard[idx] : null;
  }, [leaderboard, currentUserId, auth.user?.empId, auth.user?.email, auth.user?.name]);

  const basePoints = useMemo(() => {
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
    return typeof fromAuth === "number"
      ? fromAuth
      : (analytics?.monthlyPerformance?.totalPoints ?? 0);
  }, [leaderboardUser?.points, auth.user, analytics?.monthlyPerformance?.totalPoints]);

  const {
    rewards,
    myClaims,
    claimedRewardIds,
    spentPoints,
    spentCoins,
    remainingPoints,
    availableCoins,
    leftoverPoints,
    isLoading,
    claimReward,
  } = useRewards({ employeeId: employeeKey, basePoints });

  const [tab, setTab] = useState<"available" | "claims">("available");
  const [search, setSearch] = useState("");
  const [confirmingReward, setConfirmingReward] = useState<RewardItem | null>(null);

  const rewardLinkById = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of rewards) {
      if (r.link && isValidHttpUrl(r.link)) {
        map.set(r.id, r.link);
      }
    }
    return map;
  }, [rewards]);

  const activeRewards = useMemo(
    () => rewards.filter((r) => r.isActive !== false),
    [rewards],
  );

  const filteredRewards = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return activeRewards;
    return activeRewards.filter(
      (r) =>
        r.title.toLowerCase().includes(query) ||
        (r.description ?? "").toLowerCase().includes(query),
    );
  }, [activeRewards, search]);

  const filteredClaims = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return myClaims;
    return myClaims.filter((c) => c.rewardTitle.toLowerCase().includes(query));
  }, [myClaims, search]);

  const handleConfirmClaim = async (reward: RewardItem) => {
    try {
      await claimReward.mutateAsync({
        reward,
        employeeId: employeeKey,
        employeeName,
        availableCoins,
      });
      toast.success(`Claimed "${reward.title}"!`);
      setConfirmingReward(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not claim reward.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Gift}
        title="Rewards"
        subtitle={`Convert your earned points into Coins (${POINTS_PER_COIN} pts = 1 Coin) and redeem perks.`}
      />

      {/* Summary stats */}
      <section className="grid gap-4 sm:grid-cols-3" aria-label="My rewards summary">
        <StatCard
          label="Available Coins"
          value={availableCoins.toLocaleString()}
          icon={Coins}
          accent="primary"
          hint={`${remainingPoints.toLocaleString()} pts • ${POINTS_PER_COIN} pts = 1 Coin`}
        />
        <StatCard
          label="Rewards Claimed"
          value={myClaims.length}
          icon={CheckCircle2}
          accent="success"
        />
        <StatCard
          label="Coins Spent"
          value={spentCoins.toLocaleString()}
          icon={Gift}
          accent="warning"
          hint={`${spentPoints.toLocaleString()} pts equivalent`}
        />
      </section>

      {/* Conversion banner */}
      <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-primary/25 px-4 py-3 text-xs">
        <div className="flex items-center gap-2 font-medium text-foreground">
          <span className="grid h-6 w-6 place-items-center rounded-[2px] border border-primary/35 bg-primary/15 text-[var(--primary-ink)]">
            <Coins className="h-3.5 w-3.5" aria-hidden />
          </span>
          <span>{POINTS_PER_COIN} Points = 1 Coin</span>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 text-foreground">
            <span>{remainingPoints.toLocaleString()} pts</span>
            <ArrowRight className="h-3 w-3 text-[var(--primary-ink)]" aria-hidden />
            <span className="font-semibold text-[var(--primary-ink)]">
              {formatCoins(availableCoins)}
            </span>
          </span>
          <span>
            {leftoverPoints} pt{leftoverPoints === 1 ? "" : "s"} toward next coin
          </span>
        </div>
      </div>

      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as "available" | "claims")}
        className="space-y-4"
      >
        {/* Tabs + search */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="glass rounded-[3px] p-1">
            <TabsTrigger value="available" className="rounded-[2px] text-xs">
              Available Rewards ({activeRewards.length})
            </TabsTrigger>
            <TabsTrigger value="claims" className="rounded-[2px] text-xs">
              My Claims ({myClaims.length})
            </TabsTrigger>
          </TabsList>

          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === "available" ? "Search rewards..." : "Search my claims..."
              }
              className="rounded-[3px] pl-9 pr-9"
              aria-label={tab === "available" ? "Search rewards" : "Search my claims"}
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
        </div>

        {/* Available Rewards tab */}
        <TabsContent value="available" className="mt-0">
          {isLoading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="glass h-72 animate-pulse rounded-[4px] border border-border/50"
                />
              ))}
            </div>
          ) : filteredRewards.length === 0 ? (
            <EmptyState
              icon={Gift}
              title={search.trim() ? "No matching rewards" : "No rewards available"}
              description={
                search.trim()
                  ? "Try a different keyword or clear the search filter."
                  : "When administrators add rewards to the catalog, they will appear here."
              }
              action={
                search.trim() ? (
                  <Button
                    variant="outline"
                    onClick={() => setSearch("")}
                    className="rounded-[3px]"
                  >
                    Clear search
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <section
              className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
              aria-label="Available rewards"
            >
              {filteredRewards.map((reward) => (
                <RewardCard
                  key={reward.id}
                  reward={reward}
                  mode="employee"
                  availableCoins={availableCoins}
                  isClaimed={claimedRewardIds.has(reward.id)}
                  onClaim={setConfirmingReward}
                />
              ))}
            </section>
          )}
        </TabsContent>

        {/* My Claims tab */}
        <TabsContent value="claims" className="mt-0">
          {filteredClaims.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title={search.trim() ? "No matching claims" : "No rewards claimed yet"}
              description={
                search.trim()
                  ? "Try a different keyword to find your claimed rewards."
                  : "Claim a reward from the Available Rewards tab to see it listed here."
              }
              action={
                search.trim() ? (
                  <Button
                    variant="outline"
                    onClick={() => setSearch("")}
                    className="rounded-[3px]"
                  >
                    Clear search
                  </Button>
                ) : activeRewards.length > 0 ? (
                  <Button
                    variant="outline"
                    onClick={() => setTab("available")}
                    className="rounded-[3px]"
                  >
                    Browse rewards
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="glass overflow-hidden rounded-[4px] border border-border/60">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border/60 hover:bg-transparent">
                      <TableHead>Reward</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Coins Spent</TableHead>
                      <TableHead className="text-right">Claimed On</TableHead>
                      <TableHead className="text-right">Link</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredClaims.map((claim) => {
                      const rewardLink = rewardLinkById.get(claim.rewardId);
                      return (
                        <TableRow key={claim.id} className="border-border/50">
                          <TableCell className="font-medium text-foreground">
                            {claim.rewardTitle}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className="rounded-[2px] border-success/35 bg-success/15 text-[11px] font-medium text-success"
                            >
                              Claimed
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="font-semibold tabular-nums text-[var(--primary-ink)]">
                              {formatCoins(claim.coinsSpent)}
                            </div>
                            <div className="text-[11px] tabular-nums text-muted-foreground">
                              {claim.pointsEquivalent.toLocaleString()} pts
                            </div>
                          </TableCell>
                          <TableCell className="text-right text-xs text-muted-foreground">
                            {formatClaimDateTime(claim.claimedAt)}
                          </TableCell>
                          <TableCell className="text-right">
                            {rewardLink ? (
                              <Button
                                asChild
                                variant="outline"
                                size="sm"
                                className="h-7 gap-1 rounded-[3px] px-2 text-xs"
                              >
                                <a
                                  href={rewardLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                  Open
                                </a>
                              </Button>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Claim confirmation dialog */}
      <ClaimConfirmDialog
        reward={confirmingReward}
        availableCoins={availableCoins}
        open={Boolean(confirmingReward)}
        onOpenChange={(open) => {
          if (!open) setConfirmingReward(null);
        }}
        isSubmitting={claimReward.isPending}
        onConfirm={handleConfirmClaim}
      />
    </div>
  );
}
