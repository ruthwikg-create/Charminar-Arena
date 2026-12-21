"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { playSfx } from "@/lib/sound";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-display text-xs uppercase tracking-[0.14em] transition-all duration-200 disabled:pointer-events-none disabled:opacity-45 cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-brass",
  {
    variants: {
      variant: {
        primary:
          "chamfer-sm bg-lac text-ivory hover:bg-lac-bright border border-lac-bright/60 shadow-[0_0_24px_rgba(215,38,61,0.32)]",
        brass:
          "chamfer-sm bg-brass text-night hover:bg-[#d8b05c] border border-brass",
        teal:
          "chamfer-sm bg-teal text-night hover:bg-teal-bright border border-teal-bright/60",
        outline:
          "chamfer-sm bg-night/70 text-ivory border border-brass/50 hover:border-brass hover:bg-night-panel",
        ghost: "text-ivory/85 hover:text-brass hover:bg-white/5",
        danger:
          "chamfer-sm bg-[#7c1623] text-ivory border border-lac hover:bg-lac",
      },
      size: {
        sm: "h-9 px-4 text-[11px]",
        md: "h-11 px-6 text-xs",
        lg: "h-13 px-8 text-xs tracking-[0.16em]",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  silent?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, silent = false, onClick, onMouseEnter, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        onMouseEnter={(e) => {
          if (!silent) void playSfx("hover");
          onMouseEnter?.(e);
        }}
        onClick={(e) => {
          if (!silent) void playSfx("click");
          onClick?.(e);
        }}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { buttonVariants };
