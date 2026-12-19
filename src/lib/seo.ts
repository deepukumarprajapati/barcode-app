export function siteUrl(): string {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

/** Safely serialises a JSON-LD object for inline <script type="application/ld+json">. */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const BOT_UA = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegrambot|twitterbot|linkedinbot|headless/i;

export function isCrawlerUserAgent(ua: string | null | undefined): boolean {
  return Boolean(ua && BOT_UA.test(ua));
}
