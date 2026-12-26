"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { readCookieConsent, writeCookieConsent } from "@/lib/cookie-consent";

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (readCookieConsent() === null) {
      setVisible(true);
    }
  }, []);

  function handleAccept(): void {
    writeCookieConsent("accepted");
    setVisible(false);
  }

  function handleDecline(): void {
    writeCookieConsent("declined");
    setVisible(false);
  }

  if (!visible) {
    return null;
  }

  // One compact bar flush with the bottom edge, not a floating card: it is
  // the only overlay a first visit gets, and it must not cover the search.
  // z-40, below the z-50 every popup uses: on a phone the banner covered the
  // upgrade popup's buttons when both were z-50.
  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border-strong bg-card"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 md:px-8">
        <p className="text-xs leading-relaxed text-muted-foreground">
          We use essential cookies to run the site, plus cookie-based analytics
          only if you accept. Declining keeps analytics cookies off.
        </p>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" size="sm" onClick={handleDecline}>
            Decline
          </Button>
          <Button size="sm" onClick={handleAccept}>
            Accept
          </Button>
        </div>
      </div>
    </div>
  );
}
