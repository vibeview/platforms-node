import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { EmbedKey, List } from '../src/index';
import { errorBody, fakeApi, ORG, PTN, testClient } from './helpers';

// A real `GET /partners/{ptn}/embed-keys` answer (the API's own test suite writes it).
const real = JSON.parse(
  readFileSync(new URL('fixtures/list-embed-keys.json', import.meta.url), 'utf8'),
) as { status: number; body: List<EmbedKey> };

describe('embed keys', () => {
  it('lists the embed keys of a real answer, typed, from the partner tree', async () => {
    const api = await fakeApi([{ status: real.status, body: real.body }]);
    const page = await testClient(api).client.embedKeys.list({ limit: 10 });
    expect(page.hasMore).toBe(false);
    const [key] = page.data;
    expect(key?.object).toBe('embed_key');
    expect(key?.id).toMatch(/^ek_test_[a-z0-9]{24}$/);
    expect(typeof key?.app).toBe('string');
    expect(key?.livemode).toBe(false);
    expect(key?.allowed_domains).toEqual(['demo.example.com']);
    expect(key?.limits.sessions_per_visitor).toBe(1);
    expect(key?.device_config.show_picker).toBe(false);
    expect(key && 'secret' in key).toBe(false);
    expect(JSON.parse(JSON.stringify(page))).toEqual(real.body);
    expect(api.seen[0]?.method).toBe('GET');
    expect(api.seen[0]?.url.pathname).toBe(`/api/v1/partners/${PTN}/embed-keys`);
    expect(api.seen[0]?.url.searchParams.get('limit')).toBe('10');
  });
});

const keyObject = (id: string, secret?: string) => ({
  object: 'embed_key',
  id,
  name: 'Docs demo',
  app: 'Q7mZ2xR4kd',
  platform: 'android',
  allowed_domains: ['docs.example.com'],
  device_config: { show_picker: false, models: [], default_model: null, default_os_version: null },
  limits: { concurrent_sessions: null, max_session_minutes: null, sessions_per_visitor: 1 },
  previous_secret_expires_at: null,
  livemode: false,
  created: 1795270629,
  ...(secret === undefined ? {} : { secret }),
});

describe("appEmbedKeys (an account's own apps)", () => {
  const base = '/api/v1/app-embed-keys';

  it('creates in the account with an Idempotency-Key and answers the secret once', async () => {
    const api = await fakeApi([{ status: 201, body: keyObject('ek_test_first', 'vvis_x') }]);
    const key = await testClient(api, { account: ORG }).client.appEmbedKeys.create({
      name: 'Docs demo',
      app: 'Q7mZ2xR4kd',
      allowed_domains: ['docs.example.com'],
    });
    expect(key.secret).toBe('vvis_x');
    expect(api.seen[0]?.method).toBe('POST');
    expect(api.seen[0]?.url.pathname).toBe(base);
    expect(api.seen[0]?.headers['idempotency-key']).toBeDefined();
    expect(api.seen[0]?.headers['vibeview-account']).toBeDefined();
  });

  it('after a lost create answer: revokes the key the first attempt made, then creates with a new key', async () => {
    const api = await fakeApi([
      'drop',
      {
        status: 409,
        body: errorBody('already_created', 'Already created.', {
          object: 'embed_key',
          id: 'ek_test_first',
        }),
      },
      { status: 200, body: { object: 'embed_key', id: 'ek_test_first', deleted: true } },
      { status: 201, body: keyObject('ek_test_second', 'vvis_y') },
    ]);
    const key = await testClient(api, { account: ORG }).client.appEmbedKeys.create({
      name: 'n',
      app: 'a',
    });
    expect(key.id).toBe('ek_test_second');
    expect(api.seen.map((s) => `${s.method} ${s.url.pathname}`)).toEqual([
      `POST ${base}`,
      `POST ${base}`,
      `DELETE ${base}/ek_test_first`,
      `POST ${base}`,
    ]);
  });

  it('a repeated rotation is thrown, never recovered', async () => {
    const api = await fakeApi([
      'drop',
      {
        status: 409,
        body: errorBody('already_created', 'Already created.', {
          object: 'embed_key',
          id: 'ek_test_first',
        }),
      },
    ]);
    const error = await testClient(api, { account: ORG })
      .client.appEmbedKeys.rotateSecret('ek_test_first', { expire_previous_now: true })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 409, code: 'already_created' });
    expect(api.seen.map((s) => `${s.method} ${s.url.pathname}`)).toEqual([
      `POST ${base}/ek_test_first/rotate-secret`,
      `POST ${base}/ek_test_first/rotate-secret`,
    ]);
  });

  it('reads never carry a secret in their type', async () => {
    const api = await fakeApi([{ status: 200, body: keyObject('ek_test_first') }]);
    const key = await testClient(api, { account: ORG }).client.appEmbedKeys.retrieve(
      'ek_test_first',
    );
    expect('secret' in key).toBe(false);
    expect(api.seen[0]?.url.pathname).toBe(`${base}/ek_test_first`);
  });
});
