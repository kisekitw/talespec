import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/shared/ui/cn";

const badgeVariants = cva("inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs font-medium", {
  variants: {
    tone: {
      neutral: "border-slate-200 bg-slate-50 text-slate-700",
      brand: "border-blue-200 bg-blue-50 text-[#175CD3]",
      success: "border-emerald-200 bg-emerald-50 text-emerald-700",
      warning: "border-amber-200 bg-amber-50 text-amber-800",
      danger: "border-red-200 bg-red-50 text-red-700",
    },
  },
  defaultVariants: { tone: "neutral" },
});

export function Badge({
  className,
  tone,
  ...props
}: ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
