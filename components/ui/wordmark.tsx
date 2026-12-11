import { cn } from "@/lib/utils";

interface RxGlyphProps {
  className?: string;
}

/**
 * The prescription sign, drawn rather than typed: the brand faces have no
 * U+211E, and a system fallback would change shape from one device to the
 * next. An R whose leg runs long, crossed near its foot.
 */
export function RxGlyph({ className }: RxGlyphProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="square"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path d="M5 17V3h5.25a3.5 3.5 0 0 1 0 7H5" />
      <path d="M9 10l7 7" />
      <path d="M11.5 17l5-5" />
    </svg>
  );
}

interface WordmarkProps {
  className?: string;
}

/**
 * The Remedi lockup: a two-cell dispensing label. An ink cell holding the
 * prescription sign, then the name in the label's own ink. The accessible
 * name is the word alone, so a link around it reads "Remedi".
 */
export function Wordmark({ className }: WordmarkProps) {
  return (
    <span
      className={cn(
        "inline-flex h-7 items-stretch overflow-hidden rounded-sm border-[1.5px] border-foreground text-foreground",
        className,
      )}
    >
      <span className="flex w-7 items-center justify-center bg-foreground text-background">
        <RxGlyph className="h-4 w-4" />
      </span>
      <span className="flex items-center px-2 text-[15px] font-bold leading-none tracking-[-0.01em]">
        Remedi
      </span>
    </span>
  );
}
