import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertCircle,
  Coins,
  Gift,
  Image as ImageIcon,
  Link2,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import {
  MAX_REWARD_IMAGE_BYTES,
  formatFileSize,
  isValidHttpUrl,
  isValidImageSrc,
  validateRewardImageFile,
} from "../services/rewards.service";
import { POINTS_PER_COIN, coinsToPoints, type RewardItem, type RewardPayload } from "../types";

export interface RewardFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialReward?: RewardItem | null;
  isSubmitting?: boolean;
  onSubmit: (payload: RewardPayload) => Promise<void> | void;
}

interface FormErrors {
  title?: string;
  coinCost?: string;
  imageUrl?: string;
  link?: string;
  form?: string;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read the selected image."));
    };
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.readAsDataURL(file);
  });
}

export function RewardFormDialog({
  open,
  onOpenChange,
  initialReward,
  isSubmitting = false,
  onSubmit,
}: RewardFormDialogProps) {
  const isEditing = Boolean(initialReward);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState("");
  const [coinCost, setCoinCost] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});

  useEffect(() => {
    if (!open) return;
    if (initialReward) {
      setTitle(initialReward.title);
      setCoinCost(String(initialReward.coinCost));
      setDescription(initialReward.description ?? "");
      setImageUrl(initialReward.imageUrl ?? "");
      setUploadedFileName(
        initialReward.imageUrl?.startsWith("data:image/") ? "Uploaded image" : null,
      );
      setLink(initialReward.link ?? "");
    } else {
      setTitle("");
      setCoinCost("");
      setDescription("");
      setImageUrl("");
      setUploadedFileName(null);
      setLink("");
    }
    setErrors({});
  }, [open, initialReward]);

  const handleImageFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const validationError = validateRewardImageFile(file);
    if (validationError) {
      setErrors((prev) => ({ ...prev, imageUrl: validationError }));
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setImageUrl(dataUrl);
      setUploadedFileName(file.name);
      setErrors((prev) => ({ ...prev, imageUrl: undefined }));
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        imageUrl: err instanceof Error ? err.message : "Failed to load image.",
      }));
    }
  };

  const handleClearImage = () => {
    setImageUrl("");
    setUploadedFileName(null);
    setErrors((prev) => ({ ...prev, imageUrl: undefined }));
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (!title.trim()) next.title = "Title is required.";

    const parsedCost = Number(coinCost);
    if (!coinCost.trim() || !Number.isInteger(parsedCost) || parsedCost <= 0) {
      next.coinCost = "Enter a positive whole number of Coins.";
    }

    if (imageUrl.trim() && !isValidImageSrc(imageUrl)) {
      next.imageUrl = "Provide a valid http:// or https:// image URL or upload an image file.";
    }

    if (link.trim() && !isValidHttpUrl(link)) {
      next.link = "Link must start with http:// or https://.";
    }

    return next;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    try {
      await onSubmit({
        title: title.trim(),
        coinCost: Number(coinCost),
        description: description.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
        link: link.trim() || undefined,
      });
      onOpenChange(false);
    } catch (err) {
      setErrors({
        form: err instanceof Error ? err.message : "Could not save reward.",
      });
    }
  };

  const parsedCoinPreview =
    coinCost.trim() && Number.isInteger(Number(coinCost)) && Number(coinCost) > 0
      ? Number(coinCost)
      : 0;
  const showPreview = isValidImageSrc(imageUrl);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-strong max-h-[90vh] overflow-y-auto rounded-[4px] border-border sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            <Gift className="h-5 w-5 text-[var(--primary-ink)]" />
            {isEditing ? "Edit Reward" : "Add Reward"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the reward details, image, link, or Coin cost."
              : "Create a redeemable reward priced in Coins (5 pts = 1 Coin)."}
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
            <Label htmlFor="reward-title">
              Title <span className="text-destructive">*</span>
            </Label>
            <Input
              id="reward-title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
              }}
              placeholder="e.g., Coffee Gift Card"
              className="rounded-[3px]"
              autoFocus
            />
            {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
          </div>

          {/* Coin Cost */}
          <div className="space-y-1.5">
            <Label htmlFor="reward-coins" className="flex items-center gap-1.5">
              <Coins className="h-3.5 w-3.5 text-[var(--primary-ink)]" />
              Coin Cost <span className="text-destructive">*</span>
            </Label>
            <Input
              id="reward-coins"
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              value={coinCost}
              onChange={(e) => {
                setCoinCost(e.target.value);
                if (errors.coinCost) setErrors((prev) => ({ ...prev, coinCost: undefined }));
              }}
              placeholder="e.g., 10"
              className="rounded-[3px] tabular-nums"
            />
            <p className="text-[11px] text-muted-foreground tabular-nums">
              = {coinsToPoints(parsedCoinPreview)} pts ({POINTS_PER_COIN} pts = 1 Coin)
            </p>
            {errors.coinCost && (
              <p className="text-xs text-destructive">{errors.coinCost}</p>
            )}
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label htmlFor="reward-description">Description</Label>
            <Textarea
              id="reward-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description or redemption notes (optional)"
              rows={3}
              className="rounded-[3px]"
            />
          </div>

          {/* Image URL or Upload */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="reward-image-url" className="flex items-center gap-1.5">
                <ImageIcon className="h-3.5 w-3.5 text-muted-foreground" />
                Image (URL or Upload)
              </Label>
              <span className="text-[11px] text-muted-foreground">
                Max {formatFileSize(MAX_REWARD_IMAGE_BYTES)}
              </span>
            </div>

            <div className="flex gap-2">
              <Input
                id="reward-image-url"
                value={uploadedFileName ? "" : imageUrl}
                onChange={(e) => {
                  setUploadedFileName(null);
                  setImageUrl(e.target.value);
                  if (errors.imageUrl) setErrors((prev) => ({ ...prev, imageUrl: undefined }));
                }}
                placeholder={
                  uploadedFileName
                    ? `Uploaded: ${uploadedFileName}`
                    : "https://example.com/reward.jpg"
                }
                disabled={Boolean(uploadedFileName)}
                className="rounded-[3px]"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleImageFileChange}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                className="shrink-0 gap-1.5 rounded-[3px]"
              >
                <Upload className="h-4 w-4" />
                Upload
              </Button>
            </div>

            {errors.imageUrl && <p className="text-xs text-destructive">{errors.imageUrl}</p>}

            {showPreview && (
              <div className="relative overflow-hidden rounded-[3px] border border-border/70 bg-secondary/40">
                <img
                  src={imageUrl}
                  alt="Reward preview"
                  className="h-36 w-full object-cover"
                />
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={handleClearImage}
                  className="absolute right-2 top-2 h-7 gap-1 rounded-[2px] px-2 text-xs"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove
                </Button>
              </div>
            )}
          </div>

          {/* External Link */}
          <div className="space-y-1.5">
            <Label htmlFor="reward-link" className="flex items-center gap-1.5">
              <Link2 className="h-3.5 w-3.5 text-muted-foreground" />
              External Link
            </Label>
            <Input
              id="reward-link"
              type="url"
              value={link}
              onChange={(e) => {
                setLink(e.target.value);
                if (errors.link) setErrors((prev) => ({ ...prev, link: undefined }));
              }}
              placeholder="https://example.com/redeem (optional)"
              className="rounded-[3px]"
            />
            {errors.link && <p className="text-xs text-destructive">{errors.link}</p>}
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
              {isEditing ? "Save Changes" : "Add Reward"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
