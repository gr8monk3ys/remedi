/**
 * A remedy that acts on what the searched medication acts on must reach the
 * screen as a warning, never as "alongside your medication".
 *
 * Seen live: Lisinopril led with Hibiscus, "Complementary — Alongside your
 * medication, never instead of it", though both lower blood pressure.
 */

import { test, expect } from "@playwright/test";

test.describe("search warns about same-effect remedies", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("remedi_onboarding_welcome_completed", "true");
      localStorage.setItem("remedi_welcome_dismissed", "true");
      localStorage.setItem("remedi_onboarding_tour_completed", "true");
      localStorage.setItem("remedi_tour_dismissed", "true");
    });
  });

  test("Lisinopril results carry the same-effect warning", async ({ page }) => {
    await page.goto("/");

    const searchInput = page.getByRole("searchbox");
    await searchInput.waitFor({ timeout: 15000 });
    await searchInput.fill("Lisinopril");
    await searchInput.press("Enter");

    const hibiscus = page
      .locator("[data-search-result-card]")
      .filter({ hasText: "Hibiscus" });
    await expect(hibiscus).toBeVisible({ timeout: 20000 });
    await expect(
      hibiscus.getByText("Same effect as your medication"),
    ).toBeVisible();
    // Scoped to the results: the home page's example bottle, hidden while a
    // search runs, prints its own Complementary sticker with this limit.
    await expect(
      page
        .locator("[data-search-result-card]")
        .getByText("Alongside your medication, never instead of it"),
    ).toHaveCount(0);
  });

  test("Ibuprofen results warn about White Willow Bark", async ({ page }) => {
    await page.goto("/");

    const searchInput = page.getByRole("searchbox");
    await searchInput.waitFor({ timeout: 15000 });
    await searchInput.fill("Ibuprofen");
    await searchInput.press("Enter");

    const willow = page
      .locator("[data-search-result-card]")
      .filter({ hasText: "White Willow Bark" });
    await expect(willow).toBeVisible({ timeout: 20000 });
    await expect(
      willow.getByText("Same effect as your medication"),
    ).toBeVisible();
    await expect(willow.getByText("Similar use")).toHaveCount(0);
  });
});
