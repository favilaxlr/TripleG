import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "accent" | "ghost" | "outline";

const variants: Record<Variant, string> = {
  primary:
    "bg-primary text-white hover:bg-primary/90 border border-transparent",
  accent: "bg-accent text-white hover:opacity-90 border border-transparent",
  ghost: "bg-transparent text-slate hover:text-primary border border-transparent",
  outline:
    "bg-transparent text-primary border border-border hover:border-primary",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

export function Button({
  className,
  variant = "primary",
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium transition disabled:opacity-50",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
