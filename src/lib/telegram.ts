import "server-only";

export function telegramEnabled() {
  return !!(process.env.TELEGRAM_BOT_TOKEN?.trim() && process.env.TELEGRAM_CHAT_ID?.trim());
}

export async function sendTelegram(text: string) {
  if (!telegramEnabled()) throw new Error("Telegram is not set up. Add TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID to .env.");
  const res = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text: text.slice(0, 4000), disable_web_page_preview: true }),
  });
  const b: any = await res.json().catch(() => ({}));
  if (!res.ok || !b.ok) throw new Error(`Telegram error: ${b.description || res.status}`);
  return true;
}
