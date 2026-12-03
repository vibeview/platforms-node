import { describe, expect, it } from 'vitest';
import { VibeViewError, type AppStoreKey, type AppStoreKeyCheck } from '../src/index';
import { errorBody, fakeApi, ORG, testClient } from './helpers';

const P8 = '-----BEGIN PRIVATE KEY-----\nfake\n-----END PRIVATE KEY-----\n';
const ISSUER = '69a6de7e-1234-47e3-a053-5b8c7c11a4d1';

const appStoreKey: AppStoreKey = {
  object: 'store_key',
  id: 'asckey_3k9d2m7q1x',
  store: 'app_store',
  kind: 'api_key',
  name: 'team',
  issuer_id: ISSUER,
  key_id: 'ABC123DEFG',
  last_used_at: null,
  created: 1764072000,
  livemode: false,
};

const check: AppStoreKeyCheck = {
  object: 'store_key_check',
  store_key: appStoreKey.id,
  status: 'accepted',
  message: 'App Store Connect accepted the key: it can upload builds and manage TestFlight.',
  capabilities: { upload: 'ok', testflight: 'ok', signing: 'refused', agreements: 'ok' },
  livemode: false,
};

describe('appStoreKeys', () => {
  it('uploads the key file and both ids as multipart/form-data, with an Idempotency-Key', async () => {
    const api = await fakeApi([{ status: 201, body: appStoreKey }]);
    const got = await testClient(api, { account: ORG }).client.appStoreKeys.upload({
      file: P8,
      issuer_id: ISSUER,
      key_id: 'ABC123DEFG',
      name: 'team',
    });
    expect(got.id).toBe(appStoreKey.id);
    expect(got.lastResponse.status).toBe(201);
    const seen = api.seen[0]!;
    expect(seen.method).toBe('POST');
    expect(seen.url.pathname).toBe('/api/v1/signing-credentials/asc-keys');
    expect(seen.headers['vibeview-account']).toBe(ORG);
    expect(String(seen.headers['content-type'])).toMatch(/^multipart\/form-data; boundary=/);
    expect(seen.headers['idempotency-key']).toMatch(/.+/);
    expect(seen.body).toContain('name="name"\r\n\r\nteam\r\n');
    expect(seen.body).toContain(`name="issuer_id"\r\n\r\n${ISSUER}\r\n`);
    expect(seen.body).toContain('name="key_id"\r\n\r\nABC123DEFG\r\n');
    expect(seen.body).toContain('name="file"; filename="AuthKey.p8"');
    expect(seen.body).toContain(P8);
  });

  it('sends the same key and form again after a 503 store_unavailable', async () => {
    const api = await fakeApi([
      {
        status: 503,
        body: errorBody('store_unavailable', 'App Store Connect gave no usable answer'),
      },
      { status: 201, body: appStoreKey },
    ]);
    const { client } = testClient(api, { account: ORG });
    await client.appStoreKeys.upload({
      file: new TextEncoder().encode(P8),
      issuer_id: ISSUER,
      key_id: 'ABC123DEFG',
    });
    expect(api.seen).toHaveLength(2);
    expect(api.seen[1]?.headers['idempotency-key']).toBe(api.seen[0]?.headers['idempotency-key']);
    for (const seen of api.seen) {
      expect(seen.body).toContain(P8);
      expect(seen.body).not.toContain('name="name"');
    }
  });

  it('takes a Blob and refuses anything else', async () => {
    const api = await fakeApi([{ status: 201, body: appStoreKey }]);
    const { client } = testClient(api, { account: ORG });
    await client.appStoreKeys.upload({ file: new Blob([P8]), issuer_id: ISSUER, key_id: 'K1' });
    expect(api.seen[0]?.body).toContain(P8);
    const refused = client.appStoreKeys.upload({
      file: 42 as never,
      issuer_id: ISSUER,
      key_id: 'K1',
    });
    await expect(refused).rejects.toThrow(VibeViewError);
    expect(api.seen).toHaveLength(1);
  });

  it('lists, deletes and checks by id, and retries a check', async () => {
    const api = await fakeApi((seen, index) => {
      if (seen.method === 'GET')
        return { status: 200, body: { object: 'list', data: [appStoreKey], has_more: false } };
      if (seen.method === 'DELETE')
        return { status: 200, body: { object: 'store_key', id: appStoreKey.id, deleted: true } };
      return index === 2
        ? { status: 503, body: errorBody('busy', 'Busy') }
        : { status: 200, body: check };
    });
    const { client } = testClient(api, { account: ORG });
    const page = await client.appStoreKeys.list({ limit: 5 });
    expect(page.data[0]?.kind).toBe('api_key');
    expect(page.data[0]?.issuer_id).toBe(ISSUER);
    expect((await client.appStoreKeys.del(appStoreKey.id)).deleted).toBe(true);
    const got = await client.appStoreKeys.check(appStoreKey.id);
    expect(got.status).toBe('accepted');
    expect(got.capabilities.signing).toBe('refused');
    expect(api.seen.map((s) => `${s.method} ${s.url.pathname}`)).toEqual([
      'GET /api/v1/signing-credentials/asc-keys',
      `DELETE /api/v1/signing-credentials/asc-keys/${appStoreKey.id}`,
      `POST /api/v1/signing-credentials/asc-keys/${appStoreKey.id}/test`,
      `POST /api/v1/signing-credentials/asc-keys/${appStoreKey.id}/test`,
    ]);
    expect(api.seen[2]?.headers['idempotency-key']).toBeUndefined();
  });
});
