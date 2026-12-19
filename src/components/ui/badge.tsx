import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-[2px] border px-2 py-0.5 text-xs font-medium tracking-wide transition-colors focus:outline-none focus:ring-1 focus:ring-ring focus:ring-offset-1",
  {
    variants: {
      variant: {
        default: "border-primary/40 bg-primary/90 text-primary-foreground shadow-sm hover:bg-primary",
        secondary:
          "border-[var(--glass-border)] bg-secondary/80 text-secondary-foreground backdrop-blur-sm hover:bg-secondary",
        destructive:
          "border-destructive/40 bg-destructive/90 text-destructive-foreground shadow-sm hover:bg-destructive",
        outline: "border-[var(--glass-border)] bg-[var(--glass-bg)] text-foreground backdrop-blur-sm",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
