/**
 * When the "Install Remedi" prompt may appear.
 *
 * It used to open on a visitor's very first page load, as one of four
 * overlays stacked over the search: a tour, the cookie bar, this prompt and a
 * floating bug-report button. Nobody installs an app they met ten seconds ago,
 * so the prompt now waits for a second visit, and stays away for a month after
 * "Not now".
 *
 * A visit is a browser session: reloads and page changes inside one tab
 * session count once. Storage is passed in so the rule is testable without a
 * browser, and every access tolerates storage that throws (Safari private
 * mode, disabled storage).
 */

/** localStorage: how many sessions have opened the site. */
export const VISIT_COUNT_KEY = "remedi_visit_count";
/** sessionStorage: set once this session has been counted. */
export const VISIT_COUNTED_KEY = "remedi_visit_counted";
/** localStorage: when "Not now" was pressed, as epoch milliseconds. */
export const INSTALL_DISMISSED_KEY = "pwa-install-dismissed";

/** How long "Not now" keeps the prompt away. */
export const INSTALL_SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function read(storage: StorageLike, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function write(storage: StorageLike, key: string, value: string): void {
  try {
    storage.setItem(key, value);
  } catch {
    // Storage unavailable or full: the visit simply is not remembered.
  }
}

/**
 * Count this session as a visit (once per session) and return the total,
 * this visit included.
 */
export function countVisit(local: StorageLike, session: StorageLike): number {
  const stored = Number.parseInt(read(local, VISIT_COUNT_KEY) ?? "0", 10);
  const previous = Number.isFinite(stored) && stored > 0 ? stored : 0;

  if (read(session, VISIT_COUNTED_KEY) === "true") {
    return Math.max(previous, 1);
  }

  const total = previous + 1;
  write(local, VISIT_COUNT_KEY, String(total));
  write(session, VISIT_COUNTED_KEY, "true");
  return total;
}

interface InstallPromptInput {
  /** Visits so far, this one included (see {@link countVisit}). */
  visitCount: number;
  /** The stored {@link INSTALL_DISMISSED_KEY} value, if any. */
  dismissedAt: string | null;
  /** Current time in epoch milliseconds. */
  now: number;
}

/** Whether the install prompt may show on this page load. */
export function shouldOfferInstall({
  visitCount,
  dismissedAt,
  now,
}: InstallPromptInput): boolean {
  if (visitCount < 2) return false;

  if (dismissedAt !== null) {
    const dismissed = Number(dismissedAt);
    if (Number.isFinite(dismissed) && now - dismissed < INSTALL_SNOOZE_MS) {
      return false;
    }
  }

  return true;
}
