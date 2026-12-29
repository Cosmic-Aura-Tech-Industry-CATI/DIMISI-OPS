import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Coins, Gift, History, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { EmptyState } from "@/components/empty-state";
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
  POINTS_PER_COIN,
  RewardCard,
  RewardFormDialog,
  formatClaimDateTime,
  formatCoins,
  type RewardItem,
  type RewardPayload,
  useRewards,
} from "@/features/rewards";

export const Route = createFileRoute("/admin/rewards")({
  component: AdminRewardsPage,
});

function AdminRewardsPage() {
  const { user } = useAuth();
  const {
    rewards,
    claims,
    totalRedeemedCoins,
    totalRedeemedPoints,
    isLoading,
    createReward,
    updateReward,
    deleteReward,
  } = useRewards();

  const [tab, setTab] = useState<"catalog" | "claims">("catalog");
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingReward, setEditingReward] = useState<RewardItem | null>(null);
  const [deletingReward, setDeletingReward] = useState<RewardItem | null>(null);

  const filteredRewards = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return rewards;
    return rewards.filter(
      (r) =>
        r.title.toLowerCase().includes(query) ||
        (r.description ?? "").toLowerCase().includes(query),
    );
  }, [rewards, search]);

  const filteredClaims = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return claims;
    return claims.filter(
      (c) =>
        c.rewardTitle.toLowerCase().includes(query) ||
        c.employeeName.toLowerCase().includes(query) ||
        c.employeeId.toLowerCase().includes(query),
    );
  }, [claims, search]);

  const handleOpenCreate = () => {
    setEditingReward(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (reward: RewardItem) => {
    setEditingReward(reward);
    setFormOpen(true);
  };

  const handleFormSubmit = async (payload: RewardPayload) => {
    if (editingReward) {
      await updateReward.mutateAsync({ id: editingReward.id, payload });
      toast.success("Reward updated.");
    } else {
      await createReward.mutateAsync({
        ...payload,
        createdBy: {
          id: user?.id,
          name: user?.name || "Admin",
          role: user?.role,
        },
      });
      toast.success("Reward added.");
    }
    setEditingReward(null);
  };

  const handleConfirmDelete = async () => {
    if (!deletingReward) return;
    try {
      await deleteReward.mutateAsync(deletingReward.id);
      toast.success("Reward deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete reward.");
    } finally {
      setDeletingReward(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Gift}
        title="Rewards"
        subtitle={`Manage redeemable rewards priced in Coins (${POINTS_PER_COIN} pts = 1 Coin) and review redemptions.`}
        actions={
          <Button onClick={handleOpenCreate} className="gap-1.5 rounded-[3px]">
            <Plus className="h-4 w-4" />
            Add Reward
          </Button>
        }
      />

      {/* Summary stats */}
      <section className="grid gap-4 sm:grid-cols-3" aria-label="Rewards summary">
        <StatCard
          label="Total Rewards"
          value={rewards.length}
          icon={Gift}
          accent="primary"
        />
        <StatCard
          label="Total Claims"
          value={claims.length}
          icon={History}
          accent="info"
        />
        <StatCard
          label="Coins Redeemed"
          value={totalRedeemedCoins.toLocaleString()}
          icon={Coins}
          accent="warning"
          hint={`= ${totalRedeemedPoints.toLocaleString()} pts`}
        />
      </section>

      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as "catalog" | "claims")}
        className="space-y-4"
      >
        {/* Tabs + search */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="glass rounded-[3px] p-1">
            <TabsTrigger value="catalog" className="rounded-[2px] text-xs">
              Catalog ({rewards.length})
            </TabsTrigger>
            <TabsTrigger value="claims" className="rounded-[2px] text-xs">
              Claims History ({claims.length})
            </TabsTrigger>
          </TabsList>

          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === "catalog" ? "Search rewards..." : "Search claims..."
              }
              className="rounded-[3px] pl-9 pr-9"
              aria-label={tab === "catalog" ? "Search rewards" : "Search claims"}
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

        {/* Catalog tab */}
        <TabsContent value="catalog" className="mt-0">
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
              title={search.trim() ? "No matching rewards" : "No rewards yet"}
              description={
                search.trim()
                  ? "Try a different keyword or clear the search filter."
                  : "Add your first reward so employees can redeem their Coins."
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
                ) : (
                  <Button onClick={handleOpenCreate} className="gap-1.5 rounded-[3px]">
                    <Plus className="h-4 w-4" />
                    Add Reward
                  </Button>
                )
              }
            />
          ) : (
            <section
              className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
              aria-label="Rewards catalog"
            >
              {filteredRewards.map((reward) => (
                <RewardCard
                  key={reward.id}
                  reward={reward}
                  mode="admin"
                  onEdit={handleOpenEdit}
                  onDelete={setDeletingReward}
                />
              ))}
            </section>
          )}
        </TabsContent>

        {/* Claims History tab */}
        <TabsContent value="claims" className="mt-0">
          {filteredClaims.length === 0 ? (
            <EmptyState
              icon={History}
              title={search.trim() ? "No matching claims" : "No claims yet"}
              description={
                search.trim()
                  ? "Try a different search term to find employee redemptions."
                  : "When employees claim rewards, their redemption history will appear here."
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
            <div className="glass overflow-hidden rounded-[4px] border border-border/60">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border/60 hover:bg-transparent">
                      <TableHead>Employee</TableHead>
                      <TableHead>Reward</TableHead>
                      <TableHead className="text-right">Coins Spent</TableHead>
                      <TableHead className="text-right">Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredClaims.map((claim) => (
                      <TableRow key={claim.id} className="border-border/50">
                        <TableCell>
                          <div className="font-medium text-foreground">
                            {claim.employeeName}
                          </div>
                          {claim.employeeId && (
                            <div className="text-[11px] font-mono text-muted-foreground">
                              {claim.employeeId}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="font-medium text-foreground">
                          {claim.rewardTitle}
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
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Add / Edit dialog */}
      <RewardFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingReward(null);
        }}
        initialReward={editingReward}
        isSubmitting={createReward.isPending || updateReward.isPending}
        onSubmit={handleFormSubmit}
      />

      {/* Delete confirmation dialog */}
      <AlertDialog
        open={Boolean(deletingReward)}
        onOpenChange={(open) => {
          if (!open) setDeletingReward(null);
        }}
      >
        <AlertDialogContent className="glass rounded-[4px] border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete reward?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove{" "}
              <span className="font-medium text-foreground">
                {deletingReward?.title ?? "this reward"}
              </span>{" "}
              from the catalog. Existing claim records will be preserved.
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
