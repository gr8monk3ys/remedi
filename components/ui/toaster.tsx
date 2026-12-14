"use client";

import { Toaster as SonnerToaster } from "sonner";
import { useTheme } from "next-themes";

/** Clears the comparison bar (about 64px tall) with room to spare. */
const ABOVE_COMPARISON_BAR = { bottom: 88 };

export function Toaster({ raised = false }: { raised?: boolean }) {
  const { resolvedTheme } = useTheme();

  return (
    <SonnerToaster
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      position="bottom-right"
      offset={raised ? ABOVE_COMPARISON_BAR : undefined}
      richColors
      closeButton
    />
  );
}
