const DEFAULT_CHANNEL_USERNAME = '@UmmahTechEthiopia';
const CODE_PATTERN = /^[a-f0-9]{16,64}$/;
const VERIFIED_TTL_SECONDS = 60 * 60 * 24; // 24 hours
const PENDING_TTL_SECONDS = 60 * 60; // 1 hour

export function isValidCode(code) {
  return typeof code === 'string' && CODE_PATTERN.test(code);
}

export function normalizeChannel(raw) {
  const value = String(raw || DEFAULT_CHANNEL_USERNAME).trim();
  if (!value) return DEFAULT_CHANNEL_USERNAME;
  if (/^-?\d+$/.test(value)) return value;
  return value.startsWith('@') ? value : `@${value}`;
}

export function channelToUrl(channel) {
  const normalized = normalizeChannel(channel);
  if (/^-?\d+$/.test(normalized)) {
    return 'https://t.me/UmmahTechEthiopia';
  }
  return `https://t.me/${normalized.slice(1)}`;
}

export function isMemberStatus(member) {
  if (!member || typeof member !== 'object') return false;
  const status = member.status;
  if (status === 'creator' || status === 'administrator' || status === 'member') {
    return true;
  }
  return status === 'restricted' && member.is_member === true;
}

export async function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const enc = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    globalThis.crypto.subtle.digest('SHA-256', enc.encode(a)),
    globalThis.crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  if (typeof globalThis.crypto.subtle.timingSafeEqual === 'function') {
    return globalThis.crypto.subtle.timingSafeEqual(hashA, hashB);
  }
  const ab = new Uint8Array(hashA);
  const bb = new Uint8Array(hashB);
  let diff = 0;
  for (let i = 0; i < ab.length; i++) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

async function telegramApi(env, method, payload, fetchImpl = fetch) {
  const url = `https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`;
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok && Boolean(data?.ok), status: res.status, data };
}

export async function verifyChannelMember(env, userId, fetchImpl = fetch) {
  const channel = normalizeChannel(env.CHANNEL_USERNAME);
  const res = await telegramApi(
    env,
    'getChatMember',
    { chat_id: channel, user_id: userId },
    fetchImpl
  );
  if (!res.ok) {
    return { ok: false, isMember: false, error: res.data?.description || 'telegram_api_error' };
  }
  return { ok: true, isMember: isMemberStatus(res.data.result) };
}

function verifiedMessage(channel) {
  return [
    '✅ *جزاكم الله خيراً! / አልሐምዱሊላህ — ተረጋግጧል!*',
    '',
    `You are confirmed as a member of ${channel}.`,
    'አሁን ወደ **ሸይኽ አቡ ዘር ሐሰን** መተግበሪያ ይመለሱ — በራሱ ይከፈታል።',
    'الآن عد إلى التطبيق وسيتم الفتح تلقائياً بإذن الله.',
  ].join('\n');
}

function joinRequiredMessage(channel) {
  return [
    'السلام عليكم ورحمة الله وبركاته',
    '',
    `እባክዎ መጀመሪያ ኦፊሴላዊውን ቻናል (${channel}) ይቀላቀሉና «አረጋግጥ / Verify» የሚለውን ይጫኑ።`,
    `Please join ${channel} first, then tap "Verify Membership".`,
    `يرجى الانضمام إلى ${channel} أولاً ثم الضغط على «تحقق من الاشتراك».`,
  ].join('\n');
}

function joinKeyboard(channel, code) {
  return {
    inline_keyboard: [
      [{ text: `📢 Join ${channel}`, url: channelToUrl(channel) }],
      [{ text: '✅ ተቀላቅያለሁ — አረጋግጥ / Verify', callback_data: `verify:${code}` }],
    ],
  };
}

function extractStartCode(text) {
  if (typeof text !== 'string') return null;
  const match = text.trim().match(/^\/start(?:@\w+)?\s+(\S+)$/i);
  if (!match) return null;
  const code = match[1].toLowerCase();
  return isValidCode(code) ? code : null;
}

export async function handleTelegramUpdate(update, env, fetchImpl = fetch) {
  const channel = normalizeChannel(env.CHANNEL_USERNAME);

  // 1) Handle /start <code> messages
  if (update?.message && update.message.chat?.id && update.message.from?.id) {
    const chatId = update.message.chat.id;
    const userId = update.message.from.id;
    const text = String(update.message.text || '').trim();
    const code = extractStartCode(text);

    if (!code) {
      await telegramApi(
        env,
        'sendMessage',
        {
          chat_id: chatId,
          text: [
            'السلام عليكم ورحمة الله وبركاته',
            '',
            'እባክዎ ከ«ሸይኽ አቡ ዘር ሐሰን» መተግበሪያ ውስጥ ያለውን «ቻናሉን ይቀላቀሉና ያረጋግጡ» ቁልፍ ተጭነው ይምጡ።',
            'Please open this bot from inside the Sheikh Abu Zer Hassen app so your verification code is linked automatically.',
          ].join('\n'),
          reply_markup: {
            inline_keyboard: [[{ text: `📢 ${channel}`, url: channelToUrl(channel) }]],
          },
        },
        fetchImpl
      );
      return { handled: true, action: 'help' };
    }

    const check = await verifyChannelMember(env, userId, fetchImpl);
    if (!check.ok) {
      await telegramApi(
        env,
        'sendMessage',
        {
          chat_id: chatId,
          text: 'Temporarily unable to verify membership with Telegram. Please try again in a moment.',
          reply_markup: joinKeyboard(channel, code),
        },
        fetchImpl
      );
      return { handled: true, action: 'api_error' };
    }

    if (check.isMember) {
      const record = {
        verified: true,
        userId,
        channel,
        verifiedAt: new Date().toISOString(),
      };
      await env.VERIFY_KV.put(`verify:${code}`, JSON.stringify(record), {
        expirationTtl: VERIFIED_TTL_SECONDS,
      });
      await telegramApi(
        env,
        'sendMessage',
        {
          chat_id: chatId,
          text: verifiedMessage(channel),
          parse_mode: 'Markdown',
        },
        fetchImpl
      );
      return { handled: true, action: 'verified' };
    }

    await env.VERIFY_KV.put(
      `verify:${code}`,
      JSON.stringify({ verified: false, status: 'not_joined', updatedAt: new Date().toISOString() }),
      { expirationTtl: PENDING_TTL_SECONDS }
    );
    await telegramApi(
      env,
      'sendMessage',
      {
        chat_id: chatId,
        text: joinRequiredMessage(channel),
        reply_markup: joinKeyboard(channel, code),
      },
      fetchImpl
    );
    return { handled: true, action: 'not_joined' };
  }

  // 2) Handle inline "Verify" button press
  if (update?.callback_query?.id && update.callback_query.from?.id) {
    const cb = update.callback_query;
    const data = String(cb.data || '');
    const code = data.startsWith('verify:') ? data.slice(7).toLowerCase() : '';

    if (!isValidCode(code)) {
      await telegramApi(
        env,
        'answerCallbackQuery',
        { callback_query_id: cb.id, text: 'Invalid verification code.', show_alert: true },
        fetchImpl
      );
      return { handled: true, action: 'invalid_code' };
    }

    const check = await verifyChannelMember(env, cb.from.id, fetchImpl);
    if (!check.ok) {
      await telegramApi(
        env,
        'answerCallbackQuery',
        {
          callback_query_id: cb.id,
          text: 'Could not reach Telegram. Please try again.',
          show_alert: true,
        },
        fetchImpl
      );
      return { handled: true, action: 'api_error' };
    }

    if (check.isMember) {
      const record = {
        verified: true,
        userId: cb.from.id,
        channel,
        verifiedAt: new Date().toISOString(),
      };
      await env.VERIFY_KV.put(`verify:${code}`, JSON.stringify(record), {
        expirationTtl: VERIFIED_TTL_SECONDS,
      });
      await telegramApi(
        env,
        'answerCallbackQuery',
        { callback_query_id: cb.id, text: 'Verified! Return to the app.' },
        fetchImpl
      );
      if (cb.message?.chat?.id && cb.message?.message_id) {
        await telegramApi(
          env,
          'editMessageText',
          {
            chat_id: cb.message.chat.id,
            message_id: cb.message.message_id,
            text: verifiedMessage(channel),
            parse_mode: 'Markdown',
          },
          fetchImpl
        );
      }
      return { handled: true, action: 'verified_callback' };
    }

    await env.VERIFY_KV.put(
      `verify:${code}`,
      JSON.stringify({ verified: false, status: 'not_joined', updatedAt: new Date().toISOString() }),
      { expirationTtl: PENDING_TTL_SECONDS }
    );
    await telegramApi(
      env,
      'answerCallbackQuery',
      {
        callback_query_id: cb.id,
        text: `Please join ${channel} first, then tap Verify again.`,
        show_alert: true,
      },
      fetchImpl
    );
    return { handled: true, action: 'not_joined_callback' };
  }

  return { handled: false, action: 'ignored' };
}

export async function handleCheckRequest(url, env) {
  const rawCode = (url.searchParams.get('code') || '').trim().toLowerCase();
  if (!isValidCode(rawCode)) {
    return jsonResponse({ verified: false, status: 'invalid_code' }, 400);
  }
  const raw = await env.VERIFY_KV.get(`verify:${rawCode}`);
  if (!raw) {
    return jsonResponse({ verified: false, status: 'pending' }, 200);
  }
  const parsed = JSON.parse(raw);
  if (parsed?.verified === true) {
    return jsonResponse(
      {
        verified: true,
        status: 'verified',
        channel: parsed.channel || normalizeChannel(env.CHANNEL_USERNAME),
        verifiedAt: parsed.verifiedAt,
      },
      200
    );
  }
  return jsonResponse({ verified: false, status: parsed?.status || 'not_joined' }, 200);
}

const worker = {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return jsonResponse({ ok: true }, 204);
    }

    const url = new URL(request.url);
    const channel = normalizeChannel(env.CHANNEL_USERNAME);

    try {
      if (url.pathname === '/health' && request.method === 'GET') {
        return jsonResponse({
          ok: true,
          channel,
          configured: Boolean(env.BOT_TOKEN && env.WEBHOOK_SECRET && env.VERIFY_KV),
        });
      }

      if (url.pathname === '/check' && request.method === 'GET') {
        if (!env.VERIFY_KV) {
          return jsonResponse({ verified: false, status: 'server_not_configured' }, 503);
        }
        return await handleCheckRequest(url, env);
      }

      if (url.pathname === '/webhook' && request.method === 'POST') {
        if (!env.BOT_TOKEN || !env.WEBHOOK_SECRET || !env.VERIFY_KV) {
          return jsonResponse({ ok: false, error: 'server_not_configured' }, 503);
        }
        const headerSecret = request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '';
        if (!(await constantTimeEqual(headerSecret, env.WEBHOOK_SECRET))) {
          return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
        }
        const update = await request.json().catch(() => null);
        if (!update) {
          return jsonResponse({ ok: false, error: 'bad_json' }, 400);
        }
        const outcome = await handleTelegramUpdate(update, env);
        console.log(
          JSON.stringify({
            event: 'telegram_webhook',
            action: outcome.action,
            handled: outcome.handled,
          })
        );
        return jsonResponse({ ok: true }, 200);
      }

      return jsonResponse({ ok: false, error: 'not_found' }, 404);
    } catch (error) {
      console.error(
        JSON.stringify({
          event: 'worker_error',
          path: url.pathname,
          method: request.method,
          error: error instanceof Error ? error.message : String(error),
        })
      );
      return jsonResponse({ ok: false, error: 'internal_error' }, 500);
    }
  },
};

export default worker;
