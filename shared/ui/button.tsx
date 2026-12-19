import { Slot } from "@radix-ui/react-slot";
import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/shared/ui/cn";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10069F] disabled:pointer-events-none disabled:opacity-50 max-md:min-h-11",
  {
    variants: {
      variant: {
        default: "bg-[#10069F] text-white hover:bg-[#0c047c]",
        outline: "border border-[#DBDAF1] bg-white text-[#2B2A3E] hover:bg-[#EFF2F4]",
        ghost: "text-[#2B2A3E] hover:bg-[#EFF2F4]",
        secondary: "bg-[#EFF2F4] text-[#2B2A3E] hover:bg-[#E9EBFA]",
      },
      size: {
        default: "h-9 px-3",
        sm: "h-8 px-2.5 text-xs max-md:h-11 max-md:px-3 max-md:text-sm",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
