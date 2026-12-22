import assert from 'node:assert/strict';
import test from 'node:test';
import worker, {
  handleCheckRequest,
  handleTelegramUpdate,
  isMemberStatus,
  isValidCode,
} from '../telegram-verifier/src/index.js';

function createMockKV() {
  const store = new Map();
  return {
    store,
    async get(key) {
      return store.has(key) ? store.get(key) : null;
    },
    async put(key, value) {
      store.set(key, String(value));
    },
  };
}

function createEnv(kv = createMockKV()) {
  return {
    BOT_TOKEN: 'test-token-123',
    WEBHOOK_SECRET: 'super-secret-webhook-value',
    CHANNEL_USERNAME: '@UmmahTechEthiopia',
    VERIFY_KV: kv,
  };
}

const VALID_CODE = '0123456789abcdef0123456789abcdef';

test('isValidCode and isMemberStatus enforce strict rules', () => {
  assert.equal(isValidCode(VALID_CODE), true);
  assert.equal(isValidCode('short'), false);
  assert.equal(isValidCode('NOT_HEX_0123456789abcdef'), false);

  assert.equal(isMemberStatus({ status: 'member' }), true);
  assert.equal(isMemberStatus({ status: 'administrator' }), true);
  assert.equal(isMemberStatus({ status: 'creator' }), true);
  assert.equal(isMemberStatus({ status: 'restricted', is_member: true }), true);
  assert.equal(isMemberStatus({ status: 'restricted', is_member: false }), false);
  assert.equal(isMemberStatus({ status: 'left' }), false);
  assert.equal(isMemberStatus({ status: 'kicked' }), false);
});

test('/start with joined user saves verified record and /check returns verified:true', async () => {
  const env = createEnv();
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    if (url.endsWith('/getChatMember')) {
      return new Response(JSON.stringify({ ok: true, result: { status: 'member' } }));
    }
    return new Response(JSON.stringify({ ok: true, result: {} }));
  };

  const result = await handleTelegramUpdate(
    { message: { chat: { id: 100 }, from: { id: 555 }, text: `/start ${VALID_CODE}` } },
    env,
    mockFetch
  );
  assert.equal(result.action, 'verified');
  assert.equal(calls.length, 2);

  const res = await handleCheckRequest(new URL(`https://example.com/check?code=${VALID_CODE}`), env);
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.verified, true);
  assert.equal(body.channel, '@UmmahTechEthiopia');
});

test('/start with non-member replies with inline buttons and callback_query unlocks once joined', async () => {
  const env = createEnv();
  let joined = false;
  const mockFetch = async (url, init) => {
    const payload = JSON.parse(init.body);
    if (url.endsWith('/getChatMember')) {
      return new Response(
        JSON.stringify({ ok: true, result: { status: joined ? 'member' : 'left' } })
      );
    }
    if (url.endsWith('/sendMessage')) {
      assert.equal(payload.reply_markup.inline_keyboard.length, 2);
      assert.equal(payload.reply_markup.inline_keyboard[1][0].callback_data, `verify:${VALID_CODE}`);
    }
    return new Response(JSON.stringify({ ok: true, result: {} }));
  };

  const first = await handleTelegramUpdate(
    { message: { chat: { id: 100 }, from: { id: 777 }, text: `/start ${VALID_CODE}` } },
    env,
    mockFetch
  );
  assert.equal(first.action, 'not_joined');

  const checkBefore = await (
    await handleCheckRequest(new URL(`https://example.com/check?code=${VALID_CODE}`), env)
  ).json();
  assert.equal(checkBefore.verified, false);
  assert.equal(checkBefore.status, 'not_joined');

  joined = true;
  const cbResult = await handleTelegramUpdate(
    {
      callback_query: {
        id: 'cb-1',
        from: { id: 777 },
        data: `verify:${VALID_CODE}`,
        message: { chat: { id: 100 }, message_id: 42 },
      },
    },
    env,
    mockFetch
  );
  assert.equal(cbResult.action, 'verified_callback');

  const checkAfter = await (
    await handleCheckRequest(new URL(`https://example.com/check?code=${VALID_CODE}`), env)
  ).json();
  assert.equal(checkAfter.verified, true);
});

test('worker rejects webhook without valid secret header and exposes safe /health', async () => {
  const env = createEnv();
  const badReq = new Request('https://example.com/webhook', {
    method: 'POST',
    headers: { 'X-Telegram-Bot-Api-Secret-Token': 'wrong-secret' },
    body: JSON.stringify({}),
  });
  const badRes = await worker.fetch(badReq, env);
  assert.equal(badRes.status, 401);

  const healthRes = await worker.fetch(new Request('https://example.com/health'), env);
  const healthBody = await healthRes.json();
  assert.equal(healthRes.status, 200);
  assert.equal(healthBody.ok, true);
  assert.equal(healthBody.configured, true);
  assert.equal('BOT_TOKEN' in healthBody, false);

  const invalidCheck = await worker.fetch(
    new Request('https://example.com/check?code=bad'),
    env
  );
  assert.equal(invalidCheck.status, 400);
});
