import { describe, expect, it } from 'vitest';
import { VibeViewError, type StoreKey } from '../src/index';
import { errorBody, fakeApi, ORG, testClient } from './helpers';

const KEY_FILE = JSON.stringify({
  type: 'service_account',
  client_email: 'publisher@my-project.iam.gserviceaccount.com',
  private_key: '-----BEGIN PRIVATE KEY-----\nfake\n-----END PRIVATE KEY-----\n',
});

const storeKey: StoreKey = {
  object: 'store_key',
  id: 'playkey_3k9d2m7q1x',
  store: 'play',
  kind: 'json_key',
  name: 'release',
  client_email: 'publisher@my-project.iam.gserviceaccount.com',
  last_used_at: null,
  created: 1764072000,
  livemode: false,
};

describe('playKeys', () => {
  it('uploads the key file as multipart/form-data in the account, with an Idempotency-Key', async () => {
    const api = await fakeApi([{ status: 201, body: storeKey }]);
    const got = await testClient(api, { account: ORG }).client.playKeys.upload({
      file: KEY_FILE,
      name: 'release',
    });
    expect(got.id).toBe(storeKey.id);
    expect(got.lastResponse.status).toBe(201);
    const seen = api.seen[0]!;
    expect(seen.method).toBe('POST');
    expect(seen.url.pathname).toBe('/api/v1/signing-credentials/play-keys');
    expect(seen.headers['vibeview-account']).toBe(ORG);
    expect(String(seen.headers['content-type'])).toMatch(/^multipart\/form-data; boundary=/);
    expect(seen.headers['idempotency-key']).toMatch(/.+/);
    expect(seen.body).toContain('name="name"\r\n\r\nrelease\r\n');
    expect(seen.body).toContain('name="file"; filename="service-account.json"');
    expect(seen.body).toContain(KEY_FILE);
  });

  it('sends the same key and the same form again on a retry', async () => {
    const api = await fakeApi([
      { status: 503, body: errorBody('busy', 'Busy') },
      { status: 200, body: storeKey },
    ]);
    const { client } = testClient(api, { account: ORG });
    await client.playKeys.upload({ file: new TextEncoder().encode(KEY_FILE) });
    expect(api.seen).toHaveLength(2);
    expect(api.seen[1]?.headers['idempotency-key']).toBe(api.seen[0]?.headers['idempotency-key']);
    for (const seen of api.seen) {
      expect(seen.body).toContain(KEY_FILE);
      expect(seen.body).not.toContain('name="name"');
    }
  });

  it('takes a Blob and refuses anything else', async () => {
    const api = await fakeApi([{ status: 201, body: storeKey }]);
    const { client } = testClient(api, { account: ORG });
    await client.playKeys.upload({ file: new Blob([KEY_FILE]) });
    expect(api.seen[0]?.body).toContain(KEY_FILE);
    // Through the returned promise, as every other call reports an error.
    const refused = client.playKeys.upload({ file: 42 as never });
    await expect(refused).rejects.toThrow(VibeViewError);
    expect(api.seen).toHaveLength(1);
  });

  it('lists, deletes and checks by id, and retries a check', async () => {
    const api = await fakeApi((seen, index) => {
      if (seen.method === 'GET')
        return { status: 200, body: { object: 'list', data: [storeKey], has_more: false } };
      if (seen.method === 'DELETE')
        return { status: 200, body: { object: 'store_key', id: storeKey.id, deleted: true } };
      return index === 2
        ? { status: 503, body: errorBody('busy', 'Busy') }
        : {
            status: 200,
            body: {
              object: 'store_key_check',
              store_key: storeKey.id,
              status: 'accepted',
              message: 'Google accepted the service account.',
              livemode: false,
            },
          };
    });
    const { client } = testClient(api, { account: ORG });
    const page = await client.playKeys.list({ limit: 5 });
    expect(page.data[0]?.kind).toBe('json_key');
    expect((await client.playKeys.del(storeKey.id)).deleted).toBe(true);
    expect((await client.playKeys.check(storeKey.id)).status).toBe('accepted');
    expect(api.seen.map((s) => `${s.method} ${s.url.pathname}`)).toEqual([
      'GET /api/v1/signing-credentials/play-keys',
      `DELETE /api/v1/signing-credentials/play-keys/${storeKey.id}`,
      `POST /api/v1/signing-credentials/play-keys/${storeKey.id}/test`,
      `POST /api/v1/signing-credentials/play-keys/${storeKey.id}/test`,
    ]);
    expect(api.seen[2]?.headers['idempotency-key']).toBeUndefined();
  });
});
