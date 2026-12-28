import { Gift, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { RewardItem } from "../types";

export interface ClaimConfirmDialogProps {
  reward: RewardItem | null;
  availablePoints: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSubmitting?: boolean;
  onConfirm: (reward: RewardItem) => Promise<void> | void;
}

export function ClaimConfirmDialog({
  reward,
  availablePoints,
  open,
  onOpenChange,
  isSubmitting = false,
  onConfirm,
}: ClaimConfirmDialogProps) {
  if (!reward) return null;

  const remaining = availablePoints - reward.pointsCost;
  const canAfford = remaining >= 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-strong rounded-[4px] border-border sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            <Gift className="h-5 w-5 text-[var(--primary-ink)]" />
            Claim Reward
          </DialogTitle>
          <DialogDescription>
            Confirm that you want to redeem{" "}
            <span className="font-medium text-foreground">{reward.title}</span> using your
            available points.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5 rounded-[3px] border border-border/70 bg-secondary/40 p-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Current Available Points</span>
            <span className="font-semibold tabular-nums text-foreground">
              {availablePoints.toLocaleString()} pts
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Reward Cost</span>
            <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-[var(--primary-ink)]">
              <Sparkles className="h-3.5 w-3.5" />-{reward.pointsCost.toLocaleString()} pts
            </span>
          </div>
          <div className="border-t border-border/60 pt-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-foreground">Remaining Balance</span>
              <span
                className={
                  canAfford
                    ? "font-bold tabular-nums text-success"
                    : "font-bold tabular-nums text-destructive"
                }
              >
                {remaining.toLocaleString()} pts
              </span>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="rounded-[3px]"
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!canAfford || isSubmitting}
            onClick={() => onConfirm(reward)}
            className="gap-1.5 rounded-[3px]"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Gift className="h-4 w-4" />
            )}
            Confirm Claim
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
