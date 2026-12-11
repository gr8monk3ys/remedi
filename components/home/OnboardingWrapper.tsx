"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { useFirstVisit } from "@/hooks/use-first-visit";

// Statically imported, these pulled the five-step wizard and framer-motion
// into the homepage's initial bundle for every visitor, while only a visitor
// who asks for the tour ever renders them.
// SearchSection.tsx already uses this pattern.
const WelcomeModal = dynamic(
  () =>
    import("@/components/onboarding/WelcomeModal").then((m) => ({
      default: m.WelcomeModal,
    })),
  { ssr: false },
);
const TutorialOverlay = dynamic(
  () =>
    import("@/components/onboarding/TutorialOverlay").then((m) => ({
      default: m.TutorialOverlay,
    })),
  { ssr: false },
);

/**
 * The guided tour, opened only on request.
 *
 * It used to open by itself on a first visit: a five-step modal that covered
 * the whole screen on a phone, on top of the cookie bar, the install prompt
 * and a floating bug-report button. Someone who has just been prescribed
 * something came for the search box, so the tour now waits behind a button.
 */
export function OnboardingWrapper() {
  const [showWelcome, setShowWelcome] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);

  const { dismissFirstVisit, completeTutorial } = useFirstVisit();

  const handleCloseWelcome = (): void => {
    setShowWelcome(false);
    dismissFirstVisit();
  };

  const handleStartTutorial = (): void => {
    setShowWelcome(false);
    dismissFirstVisit();
    setShowTutorial(true);
  };

  const handleEndTutorial = (): void => {
    setShowTutorial(false);
    completeTutorial();
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setShowWelcome(true)}
      >
        Take the guided tour
      </Button>
      {showWelcome && (
        <WelcomeModal
          forceOpen
          onClose={handleCloseWelcome}
          onStartTour={handleStartTutorial}
        />
      )}
      {showTutorial && (
        <TutorialOverlay
          onComplete={handleEndTutorial}
          onSkip={handleEndTutorial}
        />
      )}
    </>
  );
}
