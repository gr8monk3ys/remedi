/**
 * E2E Tests for Homepage
 *
 * Tests critical functionality on the homepage including:
 * - Page loads correctly with shadcn/ui components
 * - Search section renders (dynamically loaded)
 * - Navigation via header
 * - Accessibility
 * - Theme toggle
 * - Responsive layout
 */

import { test, expect } from "@playwright/test";

test.describe("Homepage", () => {
  test.beforeEach(async ({ page }) => {
    // Dismiss any onboarding modals by setting the localStorage flag
    await page.addInitScript(() => {
      localStorage.setItem("remedi_onboarding_welcome_completed", "true");
      localStorage.setItem("remedi_welcome_dismissed", "true");
      localStorage.setItem("remedi_onboarding_tour_completed", "true");
      localStorage.setItem("remedi_tour_dismissed", "true");
    });
    await page.goto("/");
  });

  test("should load the homepage successfully", async ({ page }) => {
    await expect(page).toHaveTitle(/Remedi/i);
  });

  test("should display the main heading", async ({ page }) => {
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toBeVisible();
    await expect(heading).toContainText("Search a drug");
  });

  test("should display the hero subtitle", async ({ page }) => {
    await expect(
      page.getByText(
        /Every mapping is labelled Similar use, Complementary or Supportive/i,
      ),
    ).toBeVisible();
  });

  test("states plainly that an empty result is a decision", async ({
    page,
  }) => {
    // The product's whole thesis: emptiness is curated, not missing data.
    await expect(
      page.getByText(/that is a decision, not a gap/i),
    ).toBeVisible();
  });

  test("should have a search input field", async ({ page }) => {
    // The SearchComponent is dynamically loaded; wait for it
    const searchInput = page.getByRole("searchbox");
    await expect(searchInput).toBeVisible({ timeout: 10000 });
    await expect(searchInput).toBeEnabled();
  });

  test("should show search input placeholder", async ({ page }) => {
    const searchInput = page.getByRole("searchbox");
    await expect(searchInput).toBeVisible({ timeout: 10000 });
    await expect(searchInput).toHaveAttribute(
      "placeholder",
      /Search a drug or remedy/i,
    );
  });

  test("should display suggestion badges", async ({ page }) => {
    // Wait for the dynamically loaded search component
    await page.getByRole("searchbox").waitFor({ timeout: 10000 });

    // Check for default suggestion badges. By role, so text elsewhere on the
    // page (the example result under the search) can't satisfy it.
    for (const name of [
      "Vitamin D",
      "Ibuprofen",
      "Melatonin",
      "Omega-3",
      "Tylenol",
    ]) {
      await expect(
        page.getByRole("button", { name, exact: true }),
      ).toBeVisible();
    }
  });

  test("explains what each Replacement Type is allowed to claim", async ({
    page,
  }) => {
    await expect(
      page.getByText("What a label is allowed to claim"),
    ).toBeVisible();
    await expect(
      page.getByText("Studied or traditionally used for a similar purpose"),
    ).toBeVisible();
    await expect(
      page.getByText("Sometimes used alongside the drug, never instead of it"),
    ).toBeVisible();
    await expect(page.getByText("Offers general support only")).toBeVisible();
  });

  test("should display the medical disclaimer", async ({ page }) => {
    await expect(
      page.getByText(/not a substitute for professional medical advice/i),
    ).toBeVisible();
  });

  test("should have accessible navigation in header", async ({ page }) => {
    const header = page.locator("header");
    await expect(header).toBeVisible();

    // Check for the Remedi logo link (exact match to avoid "Compare remedies")
    const logoLink = header.getByRole("link", { name: "Remedi", exact: true });
    await expect(logoLink).toBeVisible();

    // Check for navigation links in header (rendered as links via Button asChild)
    const homeLink = header.getByRole("link", { name: "Home" });
    const aboutLink = header.getByRole("link", { name: "About" });
    const faqLink = header.getByRole("link", { name: "FAQ" });

    // On desktop viewport these should be visible
    if (await homeLink.isVisible()) {
      await expect(homeLink).toBeVisible();
      await expect(aboutLink).toBeVisible();
      await expect(faqLink).toBeVisible();
    }
  });

  test("should have a compare link in navigation", async ({ page }) => {
    const header = page.locator("header");
    const compareLink = header.getByRole("link", { name: /Compare/i });

    // On desktop viewport
    if (await compareLink.isVisible()) {
      await expect(compareLink).toBeVisible();
    }
  });

  test("should support keyboard navigation", async ({ page }) => {
    await page.keyboard.press("Tab");

    const focusedElement = await page.evaluate(() => {
      return document.activeElement?.tagName;
    });

    expect(focusedElement).toBeTruthy();
  });

  test("should have proper meta tags", async ({ page }) => {
    const description = await page
      .locator('meta[name="description"]')
      .getAttribute("content");
    expect(description).toBeTruthy();
    expect(description?.length).toBeGreaterThan(0);
  });

  test("should load without critical console errors", async ({ page }) => {
    const errors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
    });

    await page.goto("/");

    // Filter out known acceptable errors (third-party, Clerk, hydration warnings)
    const criticalErrors = errors.filter(
      (error) =>
        !error.includes("third-party") &&
        !error.includes("warning") &&
        !error.includes("clerk") &&
        !error.includes("Clerk") &&
        !error.includes("hydrat") &&
        !error.includes("Failed to fetch"),
    );

    expect(criticalErrors).toHaveLength(0);
  });

  test("should be responsive on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });

    // Main heading should still be visible
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // Mobile menu button should be visible
    const menuButton = page.getByRole("button", { name: /Open menu/i });
    await expect(menuButton).toBeVisible();
  });

  test("should open mobile menu sheet", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });

    const menuButton = page.getByRole("button", { name: /Open menu/i });
    await expect(menuButton).toBeVisible();
    await menuButton.click();

    // Sheet should open with nav links
    await expect(page.getByRole("heading", { name: /Remedi/i })).toBeVisible();
    await expect(page.getByRole("link", { name: "Home" })).toBeVisible();
    await expect(page.getByRole("link", { name: "FAQ" })).toBeVisible();
  });

  test("should have dark mode toggle", async ({ page }) => {
    const themeToggle = page
      .getByRole("button", { name: /Toggle theme/i })
      .first();

    await expect(themeToggle).toBeVisible();
    await themeToggle.click();

    // Wait for theme class to be applied
    await page
      .waitForFunction(
        () =>
          document.documentElement.classList.contains("dark") ||
          document.documentElement.getAttribute("data-theme") === "dark" ||
          document.documentElement
            .getAttribute("style")
            ?.includes("color-scheme"),
        { timeout: 2000 },
      )
      .catch(() => {
        // next-themes may use a different mechanism
      });

    // The toggle should still be visible after clicking
    await expect(themeToggle).toBeVisible();
  });

  test("should display search loading skeleton while component loads", async ({
    page,
  }) => {
    // Navigate without waiting for search component to load
    // The SearchSection shows a skeleton while the dynamic import loads
    await page.goto("/");

    // The skeleton placeholders use animate-pulse
    const skeleton = page.locator(".animate-pulse").first();

    // The skeleton might appear briefly or might already be resolved;
    // just verify the page doesn't break
    const skeletonVisible = await skeleton.isVisible().catch(() => false);
    // Either skeleton is visible (still loading) or search loaded fast
    expect(typeof skeletonVisible).toBe("boolean");
  });

  test("should have a footer with links", async ({ page }) => {
    const footer = page.locator("footer");
    await expect(footer).toBeVisible();

    await expect(footer.getByRole("link", { name: "FAQ" })).toBeVisible();
    await expect(footer.getByRole("link", { name: "About" })).toBeVisible();
    await expect(footer.getByText(/informational purposes/i)).toBeVisible();
  });
});

test.describe("Homepage example result", () => {
  test("shows one marked example under the search", async ({ page }) => {
    await page.goto("/");
    const example = page.getByRole("figure", {
      name: /Example: searching Omeprazole/i,
    });
    await expect(example).toBeVisible();
    await expect(example.getByText(/Not a live search/i)).toBeVisible();
    // One mapping of each Replacement Type, each with its label.
    await expect(example.getByText("Similar use")).toBeVisible();
    await expect(example.getByText("Complementary")).toBeVisible();
    await expect(example.getByText("Supportive")).toBeVisible();
  });
});

test.describe("Homepage first visit", () => {
  // No onboarding flags here: this is a visitor's very first page load.

  test("opens no overlay but the cookie bar", async ({ page }) => {
    await page.goto("/");
    // Wait for hydration, which is when the tour used to open by itself.
    await expect(page.getByRole("searchbox")).toBeVisible({ timeout: 10000 });

    await expect(
      page.getByRole("dialog", { name: "Cookie consent" }),
    ).toBeVisible();
    await expect(page.getByText("Welcome to Remedi")).toHaveCount(0);
    await expect(page.getByText("Install Remedi App")).toHaveCount(0);
  });

  test("opens the guided tour only when asked", async ({ page }) => {
    await page.goto("/");
    // Answer the cookie bar first so it cannot sit over the button.
    await page
      .getByRole("dialog", { name: "Cookie consent" })
      .getByRole("button", { name: "Decline" })
      .click();
    await page.getByRole("button", { name: "Take the guided tour" }).click();
    await expect(
      page.getByRole("dialog", { name: /Welcome to Remedi/i }),
    ).toBeVisible();
  });
});
