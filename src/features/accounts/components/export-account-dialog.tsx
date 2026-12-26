import { MetricValue, localizedNumber } from "@/components/metric-value";
import { useState } from "react";
import {
  AlertCircle,
  Download,
  FileDown,
  Loader2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  createAsyncDownloadJob,
  exportSyncPdf,
  isValidIsoDate,
  triggerBlobDownload,
} from "../services/accounts.api";
import { useAccountEstimateQuery } from "../hooks/accounts.hooks";
import { isApiError } from "@/api/client/errors";
import { Checkbox } from "@/components/ui/checkbox";
import { formatDate } from "../utils/accounts.utils";
import { DownloadProgressModal } from "./download-progress-modal";
import type { TimeframeFilter } from "../types/accounts.types";

interface ExportAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ExportAccountDialog({
  open,
  onOpenChange,
}: ExportAccountDialogProps) {
  const [timeframe, setTimeframe] = useState<TimeframeFilter>("monthly");
  const custom = timeframe === "custom";
  const [isLogo, setIsLogo] = useState(true);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const isMissingDates = custom && (!fromDate || !toDate);
  const isMalformedDate =
    custom && !isMissingDates && (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate));
  const isInvalidRange =
    custom && !isMissingDates && !isMalformedDate && fromDate > toDate;
  const dateError = isMissingDates
    ? "Select both From Date and To Date."
    : isMalformedDate
      ? "Enter valid dates in YYYY-MM-DD format."
      : isInvalidRange
        ? "From Date cannot be later than To Date."
        : "";
  const hasDateValidationError = isMalformedDate || isInvalidRange;

  const params = { timeframe, ...(custom ? { fromDate, toDate } : {}) };
  const estimateQuery = useAccountEstimateQuery(params, {
    enabled: open && !dateError,
    retry: false,
  });
  const estimate = estimateQuery.data;
  const isEstimating = estimateQuery.isFetching;
  const estimateError = estimateQuery.error?.message;
  const hasZeroCustomMatches = custom && !dateError && !isEstimating && estimate?.rows === 0;

  const [isExportingSync, setIsExportingSync] = useState(false);
  const [asyncJobId, setAsyncJobId] = useState<string | null>(null);
  const [asyncModalOpen, setAsyncModalOpen] = useState(false);

  const startAsyncExport = async () => {
    const job = await createAsyncDownloadJob({ ...params, isLogo });
    if (!job.jobId) throw new Error("The server did not return a download job.");
    setAsyncJobId(job.jobId);
    setAsyncModalOpen(true);
    onOpenChange(false);
  };

  const handleExport = async () => {
    if (dateError || isExportingSync || isEstimating || hasZeroCustomMatches) return;
    setIsExportingSync(true);
    try {
      if (estimate?.recommended === "async") {
        await startAsyncExport();
        return;
      }
      try {
        const blob = await exportSyncPdf({ ...params, isLogo });
        const stamp = custom
          ? `${fromDate}_to_${toDate}`
          : new Date().toISOString().slice(0, 10);
        triggerBlobDownload(blob, `Account_Data_${stamp}.pdf`);
        toast.success("Account PDF downloaded successfully");
        onOpenChange(false);
      } catch (syncErr: unknown) {
        // The sync /accounts/export handler in older backend builds can fail with custom dates
        // (and /api/account/download may not be deployed), whereas POST /api/downloads passes
        // (timeframe, fromDate, toDate) directly to the PDF generator.
        if (custom && (!isApiError(syncErr) || syncErr.status === 0 || syncErr.status >= 400)) {
          await startAsyncExport();
          return;
        }
        throw syncErr;
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error || isApiError(err) ? err.message : "Failed to download PDF export.";
      toast.error(msg);
    } finally {
      setIsExportingSync(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
                <FileDown className="h-4 w-4" />
              </div>
              <DialogTitle className="font-display text-xl">Export Ledger to PDF</DialogTitle>
            </div>
            <DialogDescription>
              Export account transactions and running balances into a branded PDF document.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Range Configuration */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Timeframe Filter
                </Label>
              </div>

              <Select
                disabled={isExportingSync}
                value={timeframe}
                onValueChange={(val: TimeframeFilter) => setTimeframe(val)}
              >
                <SelectTrigger aria-label="Timeframe filter" className="w-full">
                  <SelectValue placeholder="Select timeframe" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="weekly">Weekly (Last 7 Days)</SelectItem>
                  <SelectItem value="monthly">Monthly (Last 30 Days)</SelectItem>
                  <SelectItem value="quarterly">Quarterly (Last 90 Days)</SelectItem>
                  <SelectItem value="yearly">Yearly (Last 365 Days)</SelectItem>
                  <SelectItem value="custom">Custom Date Range</SelectItem>
                </SelectContent>
              </Select>
              {custom && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="from-date" className="text-[11px] text-muted-foreground">
                      From Date
                    </Label>
                    <Input
                      id="from-date"
                      type="date"
                      required
                      disabled={isExportingSync}
                      max={toDate || undefined}
                      aria-invalid={hasDateValidationError}
                      aria-describedby={dateError ? "account-date-error" : undefined}
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="to-date" className="text-[11px] text-muted-foreground">
                      To Date
                    </Label>
                    <Input
                      id="to-date"
                      type="date"
                      required
                      disabled={isExportingSync}
                      min={fromDate || undefined}
                      aria-invalid={hasDateValidationError}
                      aria-describedby={dateError ? "account-date-error" : undefined}
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>

            {dateError ? (
              <p
                id="account-date-error"
                role={hasDateValidationError ? "alert" : undefined}
                className={
                  hasDateValidationError
                    ? "text-xs text-destructive"
                    : "text-xs text-muted-foreground"
                }
              >
                {dateError}
              </p>
            ) : (
              custom && (
                <p className="text-xs text-muted-foreground">
                  Includes transactions from{" "}
                  <span className="font-medium text-foreground">{formatDate(fromDate)}</span>{" "}
                  through{" "}
                  <span className="font-medium text-foreground">{formatDate(toDate)}</span>{" "}
                  (both dates included).
                </p>
              )
            )}
            <div className="flex items-center gap-2">
              <Checkbox id="account-export-logo" checked={isLogo} disabled={isExportingSync}
                onCheckedChange={(checked) => setIsLogo(checked === true)} />
              <Label htmlFor="account-export-logo">Include logo</Label>
            </div>

            {/* Estimation Results Panel */}
            <div className="rounded-2xl border border-border/60 bg-secondary/30 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span>Export Engine Analysis</span>
                </div>
                {isEstimating ? (
                  <Badge variant="outline" className="gap-1 border-primary/40 bg-primary/10 text-primary text-[10px]">
                    <Loader2 className="h-2.5 w-2.5 animate-spin" /> Calculating...
                  </Badge>
                ) : estimate ? (
                  <Badge
                    variant="outline"
                    className={`gap-1 text-[10px] uppercase font-semibold ${
                      estimate.recommended === "sync"
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-500"
                        : "border-amber-500/40 bg-amber-500/10 text-amber-500"
                    }`}
                  >
                    {estimate.recommended === "sync" ? "Instant Stream" : "Large export"}
                  </Badge>
                ) : null}
              </div>

              {isEstimating ? (
                <div className="py-4 text-center">
                  <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
                  <p className="mt-2 text-xs text-muted-foreground">Estimating records and compilation time...</p>
                </div>
              ) : estimateError ? (
                <div className="flex items-center gap-2 rounded-lg bg-destructive/10 p-2.5 text-xs text-destructive">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{estimateError}</span>
                </div>
              ) : estimate ? (
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-background/60 p-2.5 border border-border/40">
                    <p className="text-[10px] text-muted-foreground">Matched Records</p>
                    <p className="mt-0.5 font-mono text-base font-bold text-foreground">
                      <MetricValue value={(estimate.rows ?? 0)} formatNumber={localizedNumber} />
                    </p>
                  </div>

                  <div className="rounded-xl bg-background/60 p-2.5 border border-border/40">
                    <p className="text-[10px] text-muted-foreground">Sync Threshold</p>
                    <p className="mt-0.5 font-mono text-base font-bold text-muted-foreground">
                      <MetricValue value={(estimate.threshold ?? 0)} formatNumber={localizedNumber} />
                    </p>
                  </div>

                  <div className="rounded-xl bg-background/60 p-2.5 border border-border/40">
                    <p className="text-[10px] text-muted-foreground">Est. Time</p>
                    <p className="mt-0.5 font-mono text-base font-bold text-foreground">
                      ~{estimate.estimatedSeconds || 1}s
                    </p>
                  </div>
                </div>
              ) : null}

              {estimate && (
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {hasZeroCustomMatches
                    ? "No transactions found for the selected date range."
                    : estimate.recommended === "sync"
                      ? "The server can stream this PDF directly to your browser."
                      : custom
                        ? "High-volume custom range detected. PDF will compile asynchronously in the background."
                        : `High-volume dataset detected (${(estimate.rows ?? 0).toLocaleString()} rows). PDF will compile asynchronously in background to ensure zero server memory bottlenecks.`}
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isExportingSync}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={
                Boolean(dateError) || isEstimating || isExportingSync || hasZeroCustomMatches
              }
              onClick={handleExport}
              className="shadow-glow gap-1.5"
            >
              {isExportingSync ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Preparing Export...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Export PDF
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Async Download Polling Progress Modal */}
      <DownloadProgressModal
        open={asyncModalOpen}
        jobId={asyncJobId}
        onOpenChange={setAsyncModalOpen}
      />
    </>
  );
}
