/**
 * Email Configuration
 *
 * Configuration settings for email functionality.
 */

import { getBaseUrl } from "@/lib/url";

/**
 * Email rate limiting configuration
 * Prevents sending too many emails to the same address
 */
export const EMAIL_RATE_LIMITS = {
  /** Maximum emails per hour to a single address */
  perHour: 10,
  /** Maximum emails per day to a single address */
  perDay: 50,
  /** Time window for rate limiting in milliseconds */
  windowMs: 60 * 60 * 1000, // 1 hour
} as const;

/**
 * Brand configuration for email templates
 */
export const EMAIL_BRAND = {
  name: "Remedi",
  tagline: "Natural Remedies, Evidence and Interactions",
  logoUrl: "https://remedi.com/logo.png",
  primaryColor: "#0b4a33", // Counter green, the site's header
  secondaryColor: "#a84e08",
  textColor: "#10231b",
  backgroundColor: "#e4f2ea",
  footerColor: "#4a5d54",
} as const;

/**
 * Email URLs (relative to base URL)
 */
export const EMAIL_URLS = {
  home: "/",
  login: "/sign-in",
  unsubscribe: "/settings/email-preferences",
  manageSubscription: "/settings/subscription",
  privacyPolicy: "/privacy",
  termsOfService: "/terms",
  contact: "/contact",
  support: "/support",
  contribute: "/contribute",
} as const;

/**
 * Get full URL from relative path
 */
export function getEmailUrl(path: string): string {
  return `${getBaseUrl()}${path}`;
}

/**
 * Get unsubscribe URL with token
 */
export function getUnsubscribeUrl(userId: string, emailType?: string): string {
  const baseUrl = getEmailUrl(EMAIL_URLS.unsubscribe);
  const params = new URLSearchParams({ userId });
  if (emailType) {
    params.append("type", emailType);
  }
  return `${baseUrl}?${params.toString()}`;
}

/**
 * Email subjects for each email type
 */
export const EMAIL_SUBJECTS = {
  welcome: "Welcome to Remedi - Your Natural Health Journey Starts Here",
  subscription_confirmed: "Your Remedi Subscription is Active",
  subscription_cancelled: "Your Remedi Subscription Has Been Cancelled",
  subscription_expiring: "Your Remedi Subscription Expires Soon",
  weekly_digest: "Your Weekly Remedi Digest",
  password_reset: "Reset Your Remedi Password",
  contribution_approved: "Your Remedy Contribution Has Been Approved!",
  contribution_rejected: "Update on Your Remedy Contribution",
} as const;

/** Replies to the founder's note on a first paid subscription go here. */
export const FOUNDER_REPLY_TO = "lorenzosca7@gmail.com";
