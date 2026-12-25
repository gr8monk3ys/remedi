import type { ComponentProps } from "react";
import type { ClerkProvider } from "@clerk/nextjs";

type ClerkLocalization = NonNullable<
  ComponentProps<typeof ClerkProvider>["localization"]
>;

/**
 * Remedi signs in through a Clerk instance shared with another app, whose
 * application name Clerk would otherwise fill into these strings. Naming
 * Remedi here keeps that name off Remedi's own screens.
 */
export const clerkLocalization = {
  signIn: {
    start: {
      title: "Sign in to Remedi",
      titleCombined: "Continue to Remedi",
    },
    emailCode: { subtitle: "to continue to Remedi" },
    emailLink: { subtitle: "to continue to Remedi" },
  },
} satisfies ClerkLocalization;
