import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/shared/ui/cn";

const badgeVariants = cva("inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs font-medium", {
  variants: {
    tone: {
      neutral: "border-[#DBDAF1] bg-[#EFF2F4] text-[#2B2A3E]",
      brand: "border-[#DBDAF1] bg-[#E9EBFA] text-[#10069F]",
      success: "border-[#DBDAF1] bg-[#F6F8F9] text-[#2B2A3E]",
      warning: "border-[#DBDAF1] bg-[#F6F5FC] text-[#2B2A3E]",
      danger: "border-[#DBDAF1] bg-[#F6F5FC] text-[#2B2A3E]",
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
