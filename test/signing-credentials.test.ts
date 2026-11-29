import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  VibeViewError,
  type SigningCredential,
  type SigningCredentialUploadParams,
} from '../src/index';
import type { components } from '../src/generated/api';
import { errorBody, fakeApi, ORG, testClient } from './helpers';

const KEYSTORE = new Uint8Array([0xfe, 0xed, 0xfe, 0xed, 0x00, 0x02]);

const credential: SigningCredential = {
  object: 'signing_credential',
  id: 'sgc_5d0c8e2f9a7b1346',
  app: 'Hq7tWc2xLp',
  platform: 'android',
  kind: 'android_keystore',
  name: 'release',
  fingerprint: 'cert-sha256:9f2c',
  generated: false,
  exported: false,
  created: 1764072000,
  livemode: false,
};

const upload = {
  file: KEYSTORE,
  name: 'release',
  app: 'Hq7tWc2xLp',
  store_password: 'storepass1',
  key_password: 'keypass12',
  key_alias: 'upload',
};

describe('signingCredentials', () => {
  it('uploads the keystore as multipart/form-data in the account, with an Idempotency-Key', async () => {
    const api = await fakeApi([{ status: 201, body: credential }]);
    const got = await testClient(api, { account: ORG }).client.signingCredentials.upload(upload);
    expect(got.id).toBe(credential.id);
    expect(got.lastResponse.status).toBe(201);
    const seen = api.seen[0]!;
    expect(seen.method).toBe('POST');
    expect(seen.url.pathname).toBe('/api/v1/signing-credentials/');
    expect(seen.url.search).toBe('');
    expect(seen.headers['vibeview-account']).toBe(ORG);
    expect(String(seen.headers['content-type'])).toMatch(/^multipart\/form-data; boundary=/);
    expect(seen.headers['idempotency-key']).toMatch(/.+/);
    for (const [name, value] of Object.entries(upload)) {
      if (name !== 'file') expect(seen.body).toContain(`name="${name}"\r\n\r\n${value}\r\n`);
    }
    expect(seen.body).toContain('name="file"; filename="upload-keystore.p12"');
  });

  it('sends confirm_signing_material_loss as a query parameter, and the same key on a retry', async () => {
    const api = await fakeApi([
      { status: 503, body: errorBody('busy', 'Busy') },
      { status: 200, body: credential },
    ]);
    const { client } = testClient(api, { account: ORG });
    await client.signingCredentials.upload({
      ...upload,
      app: undefined,
      confirm_signing_material_loss: true,
    });
    expect(api.seen).toHaveLength(2);
    expect(api.seen[1]?.headers['idempotency-key']).toBe(api.seen[0]?.headers['idempotency-key']);
    for (const seen of api.seen) {
      expect(seen.url.searchParams.get('confirm_signing_material_loss')).toBe('true');
      expect(seen.body).not.toContain('name="app"');
    }
  });

  it('takes a Blob and refuses anything else', async () => {
    const api = await fakeApi([{ status: 201, body: credential }]);
    const { client } = testClient(api, { account: ORG });
    await client.signingCredentials.upload({ ...upload, file: new Blob([KEYSTORE]) });
    expect(api.seen).toHaveLength(1);
    const refused = client.signingCredentials.upload({ ...upload, file: 'text' as never });
    await expect(refused).rejects.toThrow(VibeViewError);
    expect(api.seen).toHaveLength(1);
  });

  it('generates with an Idempotency-Key, kept on a retry', async () => {
    const generated = { ...credential, generated: true };
    const api = await fakeApi([
      { status: 503, body: errorBody('busy', 'Busy') },
      { status: 201, body: generated },
    ]);
    const { client } = testClient(api, { account: ORG });
    const got = await client.signingCredentials.generate({ name: 'release', app: 'Hq7tWc2xLp' });
    expect(got.generated).toBe(true);
    expect(api.seen.map((s) => `${s.method} ${s.url.pathname}`)).toEqual([
      'POST /api/v1/signing-credentials/generate',
      'POST /api/v1/signing-credentials/generate',
    ]);
    expect(JSON.parse(api.seen[0]!.body)).toEqual({ name: 'release', app: 'Hq7tWc2xLp' });
    expect(api.seen[0]?.headers['idempotency-key']).toMatch(/.+/);
    expect(api.seen[1]?.headers['idempotency-key']).toBe(api.seen[0]?.headers['idempotency-key']);
  });

  it('lists and deletes by id', async () => {
    const api = await fakeApi((seen) =>
      seen.method === 'GET'
        ? { status: 200, body: { object: 'list', data: [credential], has_more: false } }
        : {
            status: 200,
            body: { object: 'signing_credential', id: credential.id, deleted: true },
          },
    );
    const { client } = testClient(api, { account: ORG });
    const page = await client.signingCredentials.list({ limit: 5 });
    expect(page.data[0]?.kind).toBe('android_keystore');
    const deleted = await client.signingCredentials.del(credential.id, {
      confirm_signing_material_loss: true,
    });
    expect(deleted.deleted).toBe(true);
    expect(api.seen.map((s) => `${s.method} ${s.url.pathname}${s.url.search}`)).toEqual([
      'GET /api/v1/signing-credentials/?limit=5',
      `DELETE /api/v1/signing-credentials/${credential.id}?confirm_signing_material_loss=true`,
    ]);
    expect(api.seen[1]?.headers['idempotency-key']).toBeUndefined();
  });

  it('retries 409 signing_credential_busy with the same key, never 409 signing_credential_exists', async () => {
    const busy = await fakeApi([
      {
        status: 409,
        body: errorBody('signing_credential_busy', 'Busy'),
        headers: { 'retry-after': '0' },
      },
      { status: 201, body: { ...credential, generated: true } },
    ]);
    await testClient(busy, { account: ORG }).client.signingCredentials.generate({
      name: 'release',
    });
    expect(busy.seen).toHaveLength(2);
    expect(busy.seen[1]?.headers['idempotency-key']).toBe(busy.seen[0]?.headers['idempotency-key']);

    const exists = await fakeApi([
      { status: 409, body: errorBody('signing_credential_exists', 'Taken') },
    ]);
    const refused = testClient(exists, { account: ORG }).client.signingCredentials.generate({
      name: 'release',
    });
    await expect(refused).rejects.toMatchObject({ code: 'signing_credential_exists' });
    expect(exists.seen).toHaveLength(1);
  });

  it('takes exactly the API form members besides the file and the query parameter', () => {
    type Form = Omit<components['schemas']['SigningCredentialUpload'], 'file'>;
    expectTypeOf<
      Omit<SigningCredentialUploadParams, 'file' | 'confirm_signing_material_loss'>
    >().toEqualTypeOf<Form>();
  });
});
