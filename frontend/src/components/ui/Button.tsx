import { Slot } from "radix-ui";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Spinner } from "./Spinner";

type Variant = "primary" | "secondary" | "ghost" | "tape" | "danger" | "link";
type Size = "sm" | "md" | "lg";

/*
 * Filled buttons print their ink on a ::before plate with a speckled edge, so the label
 * on top stays crisp. Hover overprints: teal turns navy, pink deepens.
 */
const plate =
  "isolate before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] before:[filter:url(#speckle)] before:transition-colors";

const variants: Record<Variant, string> = {
  primary: cn(
    plate,
    "text-primary-ink before:bg-primary hover:before:bg-primary-hover",
  ),
  secondary:
    "isolate text-ink shadow-[inset_0_0_0_1.75px_var(--ink)] hover:bg-pink-tint",
  ghost: "text-ink-2 hover:bg-teal-tint hover:text-ink",
  tape: cn(plate, "text-tape-ink before:bg-tape hover:before:bg-tape-deep"),
  danger: cn(plate, "text-on-deep before:bg-pin hover:before:bg-over"),
  link: "!px-0.5 text-ink underline decoration-pink decoration-2 underline-offset-[0.3em] hover:decoration-teal",
};

const sizes: Record<Size, string> = {
  sm: "min-h-9 px-3.5 py-1.5 text-[0.875rem] gap-1.5",
  md: "min-h-11 px-[1.125rem] py-2 text-[0.9375rem] gap-2",
  lg: "min-h-12 px-6 py-2.5 text-base gap-2.5",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
  /** Render the child element (e.g. a router Link) with button styling. */
  asChild?: boolean;
}

/**
 * Riso buttons. Primary is a teal plate, secondary a black outline, tape a pink plate
 * (the one search action), danger the deep pink, link a pink underline.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      loading = false,
      icon,
      asChild,
      className,
      children,
      disabled,
      ...props
    },
    ref,
  ) {
    const Component = asChild ? Slot.Root : "button";
    const quiet =
      disabled &&
      !loading &&
      (variant === "primary" || variant === "tape" || variant === "danger");
    return (
      <Component
        ref={ref}
        className={cn(
          "relative inline-flex select-none items-center justify-center rounded-[3px] text-center font-semibold leading-tight no-underline",
          "transition-[background-color,box-shadow,color,transform] duration-200 ease-tailor",
          "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60",
          sizes[size],
          variants[variant],
          // A filled button that can't be used goes quiet instead of murky.
          quiet && "text-ink-3 before:!bg-surface-3",
          className,
        )}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {asChild ? (
          children
        ) : (
          <>
            {loading ? <Spinner className="size-4" /> : icon}
            <span className={cn(loading && "opacity-80")}>{children}</span>
          </>
        )}
      </Component>
    );
  },
);
