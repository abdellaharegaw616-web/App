export type ServerVerifyResult = 'verified' | 'not_joined' | 'pending' | 'network_error';

/**
 * Public (non-secret) configuration for real server-side Telegram membership checks.
 * Leave `botUsername` or `apiBaseUrl` empty to stay in AppState redirect mode until
 * the Cloudflare Worker in `telegram-verifier/` is deployed.
 *
 * SECURITY: NEVER put a Telegram BOT_TOKEN or WEBHOOK_SECRET in this file.
 */
export const TELEGRAM_VERIFIER_CONFIG = {
  botUsername: 'UmmahTechEthiopiaBot',
  apiBaseUrl: 'https://ummahtech-channel-verifier.ummahtech-ethiopia.workers.dev',
  channelUsername: 'UmmahTechEthiopia',
} as const;

export const PENDING_VERIFY_CODE_KEY = '@durus/tg_verify_code_v1';

export function isServerVerificationEnabled(): boolean {
  const bot = TELEGRAM_VERIFIER_CONFIG.botUsername.trim().replace(/^@/, '');
  const api = TELEGRAM_VERIFIER_CONFIG.apiBaseUrl.trim();
  return bot.length > 0 && /^https?:\/\//i.test(api);
}

export function getBotUsername(): string {
  return TELEGRAM_VERIFIER_CONFIG.botUsername.trim().replace(/^@/, '');
}

export function buildBotStartUrl(code: string): string {
  return `https://t.me/${getBotUsername()}?start=${encodeURIComponent(code)}`;
}

export function buildCheckUrl(code: string): string {
  const base = TELEGRAM_VERIFIER_CONFIG.apiBaseUrl.trim().replace(/\/+$/, '');
  return `${base}/check?code=${encodeURIComponent(code)}`;
}

/**
 * Generates a 32-character lowercase hex verification nonce.
 */
export function generateVerifyCode(): string {
  const bytes = new Uint8Array(16);
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    cryptoObj.getRandomValues(bytes);
  } else {
    let seed = Date.now();
    for (let i = 0; i < bytes.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      bytes[i] = (seed ^ Math.floor(Math.random() * 256)) & 0xff;
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyMembershipWithServer(
  code: string,
  timeoutMs = 10000
): Promise<ServerVerifyResult> {
  if (!isServerVerificationEnabled() || !code) return 'pending';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(buildCheckUrl(code), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return 'network_error';
    const data = (await res.json()) as { verified?: boolean; status?: string };
    if (data?.verified === true) return 'verified';
    if (data?.status === 'not_joined') return 'not_joined';
    return 'pending';
  } catch {
    return 'network_error';
  } finally {
    clearTimeout(timer);
  }
}
