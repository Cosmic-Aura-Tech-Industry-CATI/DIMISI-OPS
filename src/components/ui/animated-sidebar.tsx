"use client";

import { Link, type LinkProps } from "@tanstack/react-router";
import React, { createContext, useContext, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AnimatedSidebarLinkItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

interface AnimatedSidebarContextProps {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  animate: boolean;
}

const AnimatedSidebarContext = createContext<AnimatedSidebarContextProps | undefined>(
  undefined,
);

export const useAnimatedSidebar = () => {
  const context = useContext(AnimatedSidebarContext);
  if (!context) {
    throw new Error(
      "useAnimatedSidebar must be used within an AnimatedSidebarProvider",
    );
  }
  return context;
};

export const AnimatedSidebarProvider = ({
  children,
  open: openProp,
  setOpen: setOpenProp,
  animate = true,
}: {
  children: React.ReactNode;
  open?: boolean;
  setOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  animate?: boolean;
}) => {
  const [openState, setOpenState] = useState(false);

  const open = openProp !== undefined ? openProp : openState;
  const setOpen = setOpenProp !== undefined ? setOpenProp : setOpenState;

  return (
    <AnimatedSidebarContext.Provider value={{ open, setOpen, animate }}>
      {children}
    </AnimatedSidebarContext.Provider>
  );
};

export const AnimatedSidebar = ({
  children,
  open,
  setOpen,
  animate,
}: {
  children: React.ReactNode;
  open?: boolean;
  setOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  animate?: boolean;
}) => {
  return (
    <AnimatedSidebarProvider open={open} setOpen={setOpen} animate={animate}>
      {children}
    </AnimatedSidebarProvider>
  );
};

export const AnimatedSidebarBody = (
  props: React.ComponentProps<typeof motion.div>,
) => {
  return (
    <>
      <DesktopAnimatedSidebar {...props} />
      <MobileAnimatedSidebar {...(props as React.ComponentProps<"div">)} />
    </>
  );
};

export const DesktopAnimatedSidebar = ({
  className,
  children,
  ...props
}: React.ComponentProps<typeof motion.div>) => {
  const { open, setOpen, animate } = useAnimatedSidebar();
  const prefersReducedMotion = useReducedMotion();
  const shouldAnimate = animate && !prefersReducedMotion;

  return (
    <motion.div
      className={cn(
        "hidden h-full w-[260px] flex-shrink-0 flex-col border-r border-sidebar-border/70 bg-[var(--glass-bg)] px-3 py-4 backdrop-blur-xl md:flex",
        className,
      )}
      animate={{
        width: animate ? (open ? "260px" : "60px") : "260px",
      }}
      transition={{
        duration: shouldAnimate ? 0.24 : 0,
        ease: [0.16, 1, 0.3, 1],
      }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      {...props}
    >
      {children}
    </motion.div>
  );
};

export const MobileAnimatedSidebar = ({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) => {
  const { open, setOpen } = useAnimatedSidebar();
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      className={cn(
        "flex h-12 w-full flex-row items-center justify-between border-b border-sidebar-border/70 bg-[var(--glass-bg)] px-4 backdrop-blur-xl md:hidden",
      )}
      {...props}
    >
      <div className="z-20 flex w-full justify-end">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-label="Open navigation menu"
          aria-expanded={open}
          className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] border border-[var(--glass-border)] text-foreground transition-colors hover:border-[var(--glass-border-hover)]"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { x: "-100%", opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { x: "-100%", opacity: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.28,
              ease: "easeInOut",
            }}
            className={cn(
              "fixed inset-0 z-[100] flex h-full w-full flex-col justify-between bg-[var(--glass-bg-strong)] p-6 backdrop-blur-2xl",
              className,
            )}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-5 top-5 z-50 inline-flex h-8 w-8 items-center justify-center rounded-[3px] border border-[var(--glass-border)] text-foreground transition-colors hover:border-[var(--glass-border-hover)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const AnimatedSidebarLink = ({
  link,
  className,
  onClick,
  ...props
}: {
  link: AnimatedSidebarLinkItem;
  className?: string;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
} & Omit<LinkProps, "to" | "children">) => {
  const { open, animate, setOpen } = useAnimatedSidebar();
  const prefersReducedMotion = useReducedMotion();

  return (
    <Link
      to={link.href as LinkProps["to"]}
      onClick={(e) => {
        setOpen(false);
        onClick?.(e);
      }}
      className={cn(
        "group/sidebar flex items-center justify-start gap-2.5 rounded-[3px] px-2 py-2 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-[var(--primary-ink)]",
        className,
      )}
      {...props}
    >
      <span className="shrink-0">{link.icon}</span>
      <motion.span
        animate={{
          display: animate ? (open ? "inline-block" : "none") : "inline-block",
          opacity: animate ? (open ? 1 : 0) : 1,
        }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
        className="!m-0 inline-block whitespace-pre !p-0 text-sm transition duration-150 group-hover/sidebar:translate-x-0.5"
      >
        {link.label}
      </motion.span>
    </Link>
  );
};
