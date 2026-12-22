"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { playSfx } from "@/lib/sound";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-condensed text-sm font-bold uppercase tracking-[0.08em] transition-[background-color,color,border-color,box-shadow,transform] duration-150 disabled:pointer-events-none disabled:opacity-45 cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2",
  {
    variants: {
      variant: {
        primary:
          "bg-crimson text-crimson-ink border border-crimson hover:bg-crimson-hover hover:shadow-[0_0_20px_rgba(230,36,41,0.45)] active:scale-[0.98] motion-reduce:active:scale-100",
        brass:
          "bg-brand text-brand-ink border border-brand hover:bg-brand-hover hover:shadow-[0_0_18px_rgba(242,176,53,0.35)] active:scale-[0.98] motion-reduce:active:scale-100",
        teal:
          "bg-cyan text-cyan-ink border border-cyan hover:opacity-90 active:scale-[0.98] motion-reduce:active:scale-100",
        outline:
          "bg-surface-card/80 text-fg border border-line-strong hover:border-crimson hover:text-crimson-text active:scale-[0.98] motion-reduce:active:scale-100",
        ghost: "text-fg-secondary hover:bg-surface-elevated hover:text-fg",
        danger: "bg-danger text-on-solid border border-danger hover:opacity-90",
      },
      size: {
        sm: "h-9 rounded-[3px] px-4 text-xs active:scale-100",
        md: "h-10 rounded-[3px] px-5 text-sm",
        lg: "h-11 rounded-[3px] px-7 text-sm tracking-[0.1em]",
        icon: "h-9 w-9 rounded-[3px]",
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
  (
    { className, variant, size, asChild = false, silent = false, onClick, onMouseEnter, ...props },
    ref,
  ) => {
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
