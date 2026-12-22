"use client";

import { useEffect } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { getSessionId } from "@/lib/session";
import { apiClient } from "@/lib/api/client";

export function LandingClient({ trackView = true }: { trackView?: boolean }) {
  useEffect(() => {
    if (!trackView) return;
    const sessionId = getSessionId();
    // Telemetry: a failure here must never surface to the visitor, but it
    // must not become an unhandled rejection either.
    void apiClient
      .post("/api/user-events", {
        eventType: "landing_view",
        sessionId,
        page: "/landing",
      })
      .catch(() => {});
  }, [trackView]);

  const handleCtaClick = (ctaId: string) => async () => {
    const sessionId = getSessionId();
    await apiClient
      .post("/api/user-events", {
        eventType: "landing_cta_clicked",
        sessionId,
        page: "/landing",
        eventData: { ctaId },
      })
      .catch(() => {});
  };

  return (
    <div className="flex flex-wrap gap-3">
      <Link
        href="/pricing"
        onClick={handleCtaClick("primary_pricing")}
        className={buttonVariants({ size: "lg" })}
      >
        See Pricing
      </Link>
      <Link
        href="/"
        onClick={handleCtaClick("secondary_search")}
        className={buttonVariants({ variant: "outline", size: "lg" })}
      >
        Try a Search
      </Link>
    </div>
  );
}
