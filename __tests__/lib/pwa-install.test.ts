/**
 * The install prompt waits for a second visit.
 *
 * It used to open on the first page load, stacked with a tour, the cookie bar
 * and a floating bug-report button. A visit is a browser session, so a reload
 * inside the first session must not count as the second visit.
 */

import { describe, it, expect } from "vitest";
import {
  INSTALL_SNOOZE_MS,
  VISIT_COUNTED_KEY,
  VISIT_COUNT_KEY,
  countVisit,
  shouldOfferInstall,
} from "@/lib/pwa-install";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string): string | null => data.get(key) ?? null,
    setItem: (key: string, value: string): void => {
      data.set(key, value);
    },
  };
}

const throwingStorage = {
  getItem: (): string | null => {
    throw new Error("SecurityError");
  },
  setItem: (): void => {
    throw new Error("QuotaExceededError");
  },
};

const NOW = 1_800_000_000_000;

describe("countVisit", () => {
  it("counts the first session as visit 1", () => {
    expect(countVisit(memoryStorage(), memoryStorage())).toBe(1);
  });

  it("counts a reload in the same session once", () => {
    const local = memoryStorage();
    const session = memoryStorage();
    expect(countVisit(local, session)).toBe(1);
    expect(countVisit(local, session)).toBe(1);
    expect(local.getItem(VISIT_COUNT_KEY)).toBe("1");
  });

  it("counts a new session as the next visit", () => {
    const local = memoryStorage();
    countVisit(local, memoryStorage());
    expect(countVisit(local, memoryStorage())).toBe(2);
    expect(countVisit(local, memoryStorage())).toBe(3);
  });

  it("marks the session as counted", () => {
    const session = memoryStorage();
    countVisit(memoryStorage(), session);
    expect(session.getItem(VISIT_COUNTED_KEY)).toBe("true");
  });

  it("treats a corrupt stored count as no previous visits", () => {
    const local = memoryStorage({ [VISIT_COUNT_KEY]: "banana" });
    expect(countVisit(local, memoryStorage())).toBe(1);
  });

  it("survives storage that throws, as a first visit", () => {
    expect(countVisit(throwingStorage, throwingStorage)).toBe(1);
  });
});

function offer(visitCount: number, dismissedAt: string | null): boolean {
  return shouldOfferInstall({ visitCount, dismissedAt, now: NOW });
}

describe("shouldOfferInstall", () => {
  it("never offers on the first visit", () => {
    expect(offer(1, null)).toBe(false);
  });

  it("offers from the second visit on", () => {
    expect(offer(2, null)).toBe(true);
    expect(offer(9, null)).toBe(true);
  });

  it("stays away after Not now, until the snooze runs out", () => {
    expect(offer(5, String(NOW - INSTALL_SNOOZE_MS + 1000))).toBe(false);
    expect(offer(5, String(NOW - INSTALL_SNOOZE_MS - 1000))).toBe(true);
  });

  it("ignores a dismissal value it cannot read", () => {
    expect(offer(2, "soon")).toBe(true);
  });
});
