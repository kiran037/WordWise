import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium tracking-[-0.01em] transition-all duration-150 active:scale-[0.975] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(20,18,16,0.14)] hover:brightness-[1.06] hover:shadow-[0_6px_18px_-8px_rgba(27,77,255,0.55)]",
        ink:
          "bg-foreground text-background shadow-[0_1px_2px_rgba(20,18,16,0.18)] hover:opacity-90",
        ember:
          "bg-ember text-ember-foreground shadow-[0_1px_2px_rgba(20,18,16,0.14)] hover:brightness-105",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-primary/14",
        outline:
          "border border-input bg-card text-foreground shadow-[0_1px_1px_rgba(20,18,16,0.03)] hover:border-foreground/25 hover:bg-surface/70",
        ghost: "text-foreground hover:bg-muted/80",
        destructive:
          "bg-destructive text-white shadow-[0_1px_2px_rgba(20,18,16,0.14)] hover:brightness-105"
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-12 rounded-full px-7 text-[15px] font-semibold"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default"
    }
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { buttonVariants };
