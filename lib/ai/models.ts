/**
 * The one place this app names an OpenAI model. `gpt-4-turbo-preview` was shut
 * down on 2026-03-26 while four files still asked for it.
 *
 * It is a reasoning model: calls set `reasoning_effort` and
 * `max_completion_tokens` (which also pays for the thinking), and never
 * `temperature` or `max_tokens`, which it can reject.
 *
 * Retirement dates: https://developers.openai.com/api/docs/deprecations
 */
export const OPENAI_MODEL = "gpt-6-luna";
