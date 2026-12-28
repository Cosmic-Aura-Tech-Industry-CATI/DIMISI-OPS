import { useState } from "react";
import { CheckCircle2, Coins, ExternalLink, Gift, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatCoins, isValidHttpUrl, isValidImageSrc } from "../services/rewards.service";
import { coinsToPoints, type RewardItem } from "../types";

export interface RewardCardProps {
  reward: RewardItem;
  mode?: "admin" | "employee";
  availableCoins?: number;
  isClaimed?: boolean;
  onEdit?: (reward: RewardItem) => void;
  onDelete?: (reward: RewardItem) => void;
  onClaim?: (reward: RewardItem) => void;
}

export function RewardCard({
  reward,
  mode = "employee",
  availableCoins = 0,
  isClaimed = false,
  onEdit,
  onDelete,
  onClaim,
}: RewardCardProps) {
  const [imageError, setImageError] = useState(false);

  const hasImage = !imageError && isValidImageSrc(reward.imageUrl);
  const hasLink = isValidHttpUrl(reward.link);
  const canAfford = availableCoins >= reward.coinCost;
  const ptsEquivalent = coinsToPoints(reward.coinCost);

  return (
    <article
      className={cn(
        "glass hover-lift flex h-full flex-col overflow-hidden rounded-[4px]",
        isClaimed && mode === "employee" && "border-success/35",
      )}
    >
      {/* Image / copper fallback header */}
      <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-border/60 bg-secondary/40">
        {hasImage ? (
          <img
            src={reward.imageUrl}
            alt={reward.title}
            onError={() => setImageError(true)}
            className="h-full w-full object-cover transition-transform duration-300 motion-reduce:transition-none"
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1C100B] via-[#2b1810] to-[#050505]"
            aria-hidden
          >
            <div className="grid h-14 w-14 place-items-center rounded-[4px] border border-primary/35 bg-primary/15 text-[var(--primary-ink)]">
              <Gift className="h-7 w-7" />
            </div>
          </div>
        )}

        {/* Coin Cost badge */}
        <Badge
          variant="outline"
          className="absolute right-2.5 top-2.5 gap-1.5 rounded-[2px] border-[#E8BC94]/40 bg-black/75 px-2.5 py-1 text-xs font-semibold tabular-nums text-[#E8BC94] backdrop-blur-md"
        >
          <Coins className="h-3.5 w-3.5" />
          <span>{formatCoins(reward.coinCost)}</span>
          <span className="font-normal text-[#E8BC94]/75">({ptsEquivalent} pts)</span>
        </Badge>

        {isClaimed && mode === "employee" && (
          <Badge
            variant="outline"
            className="absolute left-2.5 top-2.5 gap-1 rounded-[2px] border-success/45 bg-black/75 px-2 py-1 text-[11px] font-medium text-success backdrop-blur-md"
          >
            <CheckCircle2 className="h-3 w-3" />
            Claimed
          </Badge>
        )}
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-5">
        <div className="min-w-0">
          <h3
            className="line-clamp-2 font-display text-base font-semibold leading-snug text-foreground"
            title={reward.title}
          >
            {reward.title}
          </h3>
          {reward.description && (
            <p className="mt-1.5 line-clamp-3 text-sm text-muted-foreground">
              {reward.description}
            </p>
          )}
        </div>

        {/* Footer actions */}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-5">
          <div className="flex items-center gap-2">
            {hasLink && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 rounded-[3px] px-2.5 text-xs"
              >
                <a href={reward.link} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" />
                  View Link
                </a>
              </Button>
            )}
          </div>

          {mode === "admin" ? (
            <div className="flex items-center gap-1.5">
              {onEdit && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onEdit(reward)}
                  className="h-8 gap-1.5 rounded-[3px] px-2.5 text-xs"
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
                  onClick={() => onDelete(reward)}
                  className="h-8 gap-1.5 rounded-[3px] border-destructive/35 px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              )}
            </div>
          ) : isClaimed ? (
            <Badge
              variant="outline"
              className="gap-1 rounded-[2px] border-success/35 bg-success/15 px-2.5 py-1 text-xs font-medium text-success"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Claimed
            </Badge>
          ) : (
            <Button
              type="button"
              size="sm"
              disabled={!canAfford}
              onClick={() => onClaim?.(reward)}
              className="h-8 gap-1.5 rounded-[3px] px-3 text-xs"
            >
              <Coins className="h-3.5 w-3.5" />
              {canAfford ? "Claim Reward" : "Insufficient Coins"}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
