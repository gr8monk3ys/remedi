import { MetadataRoute } from "next";
import { PRODUCTION_URL } from "@/lib/url";

const DISALLOW = [
  "/api/",
  "/admin/",
  "/dashboard/",
  "/billing",
  "/user-profile",
];

// Search and answer-engine crawlers (ChatGPT search, Claude, Perplexity,
// Gemini, Copilot, Apple, DuckDuckGo, Amazon, Mistral), welcomed by name. A
// named group replaces `*` for that bot, so each repeats DISALLOW.
const AI_AGENTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "Claude-SearchBot",
  "Claude-User",
  "ClaudeBot",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "Bingbot",
  "DuckAssistBot",
  "Amzn-SearchBot",
  "MistralAI-User",
];

/**
 * Generates robots.txt file for search engine crawlers
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: DISALLOW },
      ...AI_AGENTS.map((userAgent) => ({
        userAgent,
        allow: "/",
        disallow: DISALLOW,
      })),
    ],
    sitemap: `${PRODUCTION_URL}/sitemap.xml`,
  };
}
