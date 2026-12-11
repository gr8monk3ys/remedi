/**
 * PWA Service Worker Registration Component
 *
 * Registers the service worker for Progressive Web App functionality.
 * Handles installation prompts and update notifications.
 *
 * @see https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API
 */

"use client";

import { useEffect, useState } from "react";
import { createLogger } from "@/lib/logger";
import {
  INSTALL_DISMISSED_KEY,
  countVisit,
  shouldOfferInstall,
} from "@/lib/pwa-install";

const logger = createLogger("pwa");

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PWARegister() {
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showUpdatePrompt, setShowUpdatePrompt] = useState(false);

  useEffect(() => {
    // Only register service worker in production
    if (
      process.env.NODE_ENV !== "production" ||
      typeof window === "undefined"
    ) {
      return;
    }

    // Check if service workers are supported
    if ("serviceWorker" in navigator) {
      // Register service worker
      navigator.serviceWorker
        .register("/sw.js")
        .then((registration) => {
          logger.info("Service worker registered", {
            scope: registration.scope,
          });

          // Check for updates every hour
          setInterval(
            () => {
              registration.update();
            },
            60 * 60 * 1000,
          );

          // Handle service worker updates
          registration.addEventListener("updatefound", () => {
            const newWorker = registration.installing;

            if (newWorker) {
              newWorker.addEventListener("statechange", () => {
                if (
                  newWorker.state === "installed" &&
                  navigator.serviceWorker.controller
                ) {
                  // New service worker available
                  setShowUpdatePrompt(true);
                }
              });
            }
          });
        })
        .catch((error) => {
          logger.error("Service worker registration failed", error);
        });

      // Handle controller change (new service worker activated).
      //
      // sw.js calls skipWaiting() and clients.claim(), so on a visitor's very
      // first load the freshly installed worker claims the page a few seconds
      // in and this event fires. Reloading then threw away a page that had
      // already painted: every first visit (and every Lighthouse run) loaded
      // the home page twice, and LCP was measured on the second load — 4.7 s
      // against a 1.9 s first paint. Only an *update* replacing a worker that
      // was already controlling the page has anything to refresh.
      const hadController = Boolean(navigator.serviceWorker.controller);
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!hadController) {
          logger.info("Service worker took control of first load");
          return;
        }
        logger.info("New service worker activated");
        window.location.reload();
      });
    }

    // Counted once per browser session; the prompt waits for the second.
    const visitCount = countVisit(window.localStorage, window.sessionStorage);

    // Handle install prompt
    const handleBeforeInstallPrompt = (e: Event) => {
      // Prevent the mini-infobar from appearing, on a first visit too: the
      // browser's own banner is the same interruption this rule removes.
      e.preventDefault();
      let dismissedAt: string | null = null;
      try {
        dismissedAt = window.localStorage.getItem(INSTALL_DISMISSED_KEY);
      } catch {
        // Storage unavailable: treat as never dismissed.
      }
      if (!shouldOfferInstall({ visitCount, dismissedAt, now: Date.now() })) {
        return;
      }
      // Save the event for later use
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      // Show install button
      setShowInstallPrompt(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    // Handle app installed
    window.addEventListener("appinstalled", () => {
      logger.info("App installed");
      setShowInstallPrompt(false);
      setDeferredPrompt(null);
    });

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    // Show the install prompt
    deferredPrompt.prompt();

    // Wait for the user's response
    const { outcome } = await deferredPrompt.userChoice;
    logger.info("User response to install prompt", { outcome });

    // Clear the deferred prompt
    setDeferredPrompt(null);
    setShowInstallPrompt(false);
  };

  const handleDismissInstall = () => {
    setShowInstallPrompt(false);
    // Keeps the prompt away for INSTALL_SNOOZE_MS (lib/pwa-install.ts).
    try {
      localStorage.setItem(INSTALL_DISMISSED_KEY, Date.now().toString());
    } catch {
      // Storage unavailable: the prompt may return on a later visit.
    }
  };

  const handleUpdate = () => {
    // Tell service worker to skip waiting and activate immediately
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: "SKIP_WAITING" });
    }
    setShowUpdatePrompt(false);
  };

  return (
    <>
      {/* Install Prompt */}
      {showInstallPrompt && (
        <div className="fixed bottom-4 left-4 right-4 z-50 rounded-lg border border-border-strong bg-card p-4 shadow-lg md:left-auto md:right-4 md:w-96">
          <div className="flex items-start">
            <div className="flex-1">
              {/*
                h2, not h3: these prompts are rendered from the root layout, so
                they land at the end of every page's outline and the only
                heading guaranteed before them is the page's h1. An h3 skipped
                a level wherever a page has no h2 before it — that is what
                failed Lighthouse's heading-order audit on /compare.
              */}
              <h2 className="font-semibold text-foreground mb-1">
                Install Remedi App
              </h2>
              <p className="text-sm text-muted-foreground mb-3">
                Install Remedi on your device for a better experience and
                offline access.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={handleInstallClick}
                  className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Install
                </button>
                <button
                  onClick={handleDismissInstall}
                  className="rounded-md bg-muted px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
                >
                  Not Now
                </button>
              </div>
            </div>
            <button
              onClick={handleDismissInstall}
              className="ml-2 text-muted-foreground hover:text-foreground"
              aria-label="Close"
            >
              <svg
                aria-hidden="true"
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Update Prompt */}
      {showUpdatePrompt && (
        <div className="fixed top-4 left-4 right-4 md:left-auto md:right-4 md:w-96 z-50 rounded-lg border border-border bg-card p-4 shadow-lg">
          <div className="flex items-start">
            <div className="flex-1">
              {/* Same reasoning as the install prompt above. */}
              <h2 className="mb-1 text-sm font-semibold text-foreground">
                Update Available
              </h2>
              <p className="mb-3 text-sm text-muted-foreground">
                A new version of Remedi is available. Refresh to update.
              </p>
              <button
                onClick={handleUpdate}
                className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Refresh Now
              </button>
            </div>
            <button
              onClick={() => setShowUpdatePrompt(false)}
              className="ml-2 text-muted-foreground hover:text-foreground"
              aria-label="Close"
            >
              <svg
                aria-hidden="true"
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
