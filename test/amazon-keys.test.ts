import { inspect } from 'node:util';
import { describe, expect, it } from 'vitest';
import { VibeViewError, type AmazonKey, type StoreKeyCheck } from '../src/index';
import { errorBody, fakeApi, ORG, testClient } from './helpers';

const CLIENT_ID = 'amzn1.application-oa2-client.0123456789abcdef';
const SECRET = 'amzn1.oa2-cs.v1.never-shown';

const amazonKey: AmazonKey = {
  object: 'store_key',
  id: 'amznkey_3k9d2m7q1x',
  store: 'amazon',
  kind: 'client_credentials',
  name: 'amazon',
  client_id: CLIENT_ID,
  last_used_at: 1764072000,
  created: 1764072000,
  livemode: false,
};

const check: StoreKeyCheck = {
  object: 'store_key_check',
  store_key: amazonKey.id,
  status: 'accepted',
  message: 'Amazon accepted the key. Whether it may update an app is checked when you submit.',
  livemode: false,
};

describe('amazonKeys', () => {
  it('uploads the client id and secret as JSON, with an Idempotency-Key', async () => {
    const api = await fakeApi([{ status: 201, body: amazonKey }]);
    const got = await testClient(api, { account: ORG }).client.amazonKeys.upload({
      client_id: CLIENT_ID,
      client_secret: SECRET,
      name: 'amazon',
    });
    expect(got.id).toBe(amazonKey.id);
    expect(got.kind).toBe('client_credentials');
    expect(got.lastResponse.status).toBe(201);
    const seen = api.seen[0]!;
    expect(seen.method).toBe('POST');
    expect(seen.url.pathname).toBe('/api/v1/signing-credentials/amazon-keys');
    expect(seen.headers['vibeview-account']).toBe(ORG);
    expect(String(seen.headers['content-type'])).toMatch(/^application\/json/);
    expect(seen.headers['idempotency-key']).toMatch(/.+/);
    expect(JSON.parse(seen.body)).toEqual({
      client_id: CLIENT_ID,
      client_secret: SECRET,
      name: 'amazon',
    });
  });

  it('sends the same key and body again after a 503 store_unavailable', async () => {
    const api = await fakeApi([
      { status: 503, body: errorBody('store_unavailable', 'Amazon gave no usable answer') },
      { status: 201, body: amazonKey },
    ]);
    const { client } = testClient(api, { account: ORG });
    await client.amazonKeys.upload({ client_id: CLIENT_ID, client_secret: SECRET });
    expect(api.seen).toHaveLength(2);
    expect(api.seen[1]?.headers['idempotency-key']).toBe(api.seen[0]?.headers['idempotency-key']);
    expect(api.seen[1]?.body).toBe(api.seen[0]?.body);
  });

  it('a refused upload is a store_key_invalid error that never shows the secret', async () => {
    const api = await fakeApi([
      { status: 422, body: errorBody('store_key_invalid', 'Amazon did not accept this key.') },
    ]);
    const { client } = testClient(api, { account: ORG });
    const error = await client.amazonKeys
      .upload({ client_id: CLIENT_ID, client_secret: SECRET })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(VibeViewError);
    expect((error as { code?: string }).code).toBe('store_key_invalid');
    const shown = [
      inspect(error, { depth: 10, showHidden: true }),
      String(error),
      JSON.stringify(error),
      (error as Error).stack ?? '',
    ];
    for (const text of shown) expect(text).not.toContain(SECRET);
    expect(api.seen).toHaveLength(1);
  });

  it('lists, deletes and checks by id, and retries a check', async () => {
    const api = await fakeApi((seen, index) => {
      if (seen.method === 'GET')
        return { status: 200, body: { object: 'list', data: [amazonKey], has_more: false } };
      if (seen.method === 'DELETE')
        return { status: 200, body: { object: 'store_key', id: amazonKey.id, deleted: true } };
      return index === 2
        ? { status: 503, body: errorBody('busy', 'Busy') }
        : { status: 200, body: check };
    });
    const { client } = testClient(api, { account: ORG });
    const page = await client.amazonKeys.list({ limit: 5 });
    expect(page.data[0]?.store).toBe('amazon');
    expect(page.data[0]?.client_id).toBe(CLIENT_ID);
    expect((await client.amazonKeys.del(amazonKey.id)).deleted).toBe(true);
    const got = await client.amazonKeys.check(amazonKey.id);
    expect(got.status).toBe('accepted');
    expect(api.seen.map((s) => `${s.method} ${s.url.pathname}`)).toEqual([
      'GET /api/v1/signing-credentials/amazon-keys',
      `DELETE /api/v1/signing-credentials/amazon-keys/${amazonKey.id}`,
      `POST /api/v1/signing-credentials/amazon-keys/${amazonKey.id}/test`,
      `POST /api/v1/signing-credentials/amazon-keys/${amazonKey.id}/test`,
    ]);
    expect(api.seen[2]?.headers['idempotency-key']).toBeUndefined();
  });
});
