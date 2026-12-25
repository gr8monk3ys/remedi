"use client";

import { Component, useState, type ReactNode } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { clerkLocalization } from "@/lib/clerk-localization";
import { ThemeProvider } from "@/components/theme-provider";
import { CompareProvider, useCompare } from "@/lib/context/CompareContext";
import { OnboardingProvider } from "@/lib/context/OnboardingContext";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { Toaster } from "@/components/ui/toaster";
import { createLogger } from "@/lib/logger";

const logger = createLogger("providers");

const ComparisonBar = dynamic(
  () =>
    import("@/components/compare/ComparisonBar").then((mod) => ({
      default: mod.ComparisonBar,
    })),
  { ssr: false },
);

interface ProvidersProps {
  /** Forwarded to next-themes' inline pre-paint script so CSP allows it. */
  nonce?: string;
  children: ReactNode;
}

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Error boundary that catches Clerk loading failures
 * and renders a fallback (children without auth) so the app still works
 */
class ClerkErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error): void {
    logger.warn("Clerk failed to load, app will render without auth", {
      error: error.message,
    });
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

/**
 * Inner providers that wrap the app content regardless of auth state
 */
function AppProviders({ children, nonce }: ProvidersProps): ReactNode {
  // useState ensures a single QueryClient per app lifetime (standard Next.js pattern)
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5 * 60 * 1000, // 5 minutes
            gcTime: 10 * 60 * 1000, // 10 minutes
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        nonce={nonce}
      >
        <OnboardingProvider>
          <CompareProvider>
            {children}
            <ComparisonBar />
            <CompareAwareToaster />
          </CompareProvider>
        </OnboardingProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

/**
 * Combined providers for the application
 * Includes Clerk authentication, ThemeProvider, CompareProvider, and OnboardingProvider
 *
 * ClerkProvider is wrapped in an error boundary so if Clerk JS fails to load
 * (e.g. CSP blocks it, network issue), the rest of the app still renders.
 */
export function Providers({ children, nonce }: ProvidersProps) {
  return (
    <ClerkErrorBoundary
      fallback={<AppProviders nonce={nonce}>{children}</AppProviders>}
    >
      <ClerkProvider localization={clerkLocalization}>
        <AppProviders nonce={nonce}>{children}</AppProviders>
      </ClerkProvider>
    </ClerkErrorBoundary>
  );
}

/** Toasts move up while the comparison bar is open, so they never cover it. */
function CompareAwareToaster() {
  const { items } = useCompare();
  return <Toaster raised={items.length > 0} />;
}
