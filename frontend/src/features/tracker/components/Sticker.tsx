import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * A state printed on a pink sticker, slapped on slightly crooked: "Ready to send". The
 * pink is a speckled plate behind the words, so the black label stays crisp.
 */
export function InkSticker({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative isolate inline-block -rotate-3 whitespace-nowrap px-2.5 pb-[0.1875rem] pt-0.5 text-[0.8125rem] font-bold leading-snug text-on-pink",
        "before:absolute before:inset-0 before:-z-10 before:rounded-full before:bg-pink before:[filter:url(#speckle)]",
        className,
      )}
    >
      {children}
    </span>
  );
}
