/**
 * The FAQ said "We do not store any sensitive health information beyond your
 * search history and favorites", while the app stores a health profile with
 * conditions and allergies, a medication cabinet and a journal. It answered
 * the security question with "industry-standard encryption", which nothing
 * in the code shows beyond HTTPS.
 */

import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FAQPage from "@/app/faq/page";

describe("/faq data answer", () => {
  const answer = async (): Promise<string> => {
    render(<FAQPage />);
    await userEvent.click(
      screen.getByRole("button", { name: "Is my health information secure?" }),
    );
    return document.body.textContent ?? "";
  };

  it("names the health data it stores and how to delete it", async () => {
    const text = await answer();
    expect(text).not.toMatch(/do not store any sensitive health information/i);
    expect(text).not.toMatch(/industry-standard encryption/i);
    expect(text).toMatch(/health profile, medication cabinet and journal/i);
    expect(text).toMatch(/delete your account and its data at any time/i);
  });
});
