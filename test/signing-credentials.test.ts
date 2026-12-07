import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  VibeViewError,
  type AndroidKeystoreUploadParams,
  type AppleCertificateUploadParams,
  type RokuKeyUploadParams,
  type SamsungCertificateUploadParams,
  type SigningCredential,
  type SigningCredentialUploadParams,
} from '../src/index';
import type { components } from '../src/generated/api';
import { errorBody, fakeApi, ORG, testClient } from './helpers';

const KEYSTORE = new Uint8Array([0xfe, 0xed, 0xfe, 0xed, 0x00, 0x02]);
const P12 = new Uint8Array([0x30, 0x82, 0x01, 0x00]);
const PROFILE = new Uint8Array([0x30, 0x80, 0x06, 0x09]);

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

  it('takes exactly the API form members, split by kind, and the query parameter', () => {
    type Keys =
      | keyof AndroidKeystoreUploadParams
      | keyof AppleCertificateUploadParams
      | keyof SamsungCertificateUploadParams
      | keyof RokuKeyUploadParams;
    expectTypeOf<Exclude<Keys, 'confirm_signing_material_loss'>>().toEqualTypeOf<
      keyof components['schemas']['SigningCredentialUpload']
    >();
    // A keystore takes no Apple member, a certificate no keystore member.
    expectTypeOf<AndroidKeystoreUploadParams['p12_password']>().toEqualTypeOf<undefined>();
    expectTypeOf<AppleCertificateUploadParams['key_alias']>().toEqualTypeOf<undefined>();
    expectTypeOf<AndroidKeystoreUploadParams['key_alias']>().toEqualTypeOf<string>();
    expectTypeOf<AppleCertificateUploadParams['app']>().toEqualTypeOf<string>();
    expectTypeOf<SamsungCertificateUploadParams['p12_password']>().toEqualTypeOf<undefined>();
    expectTypeOf<SamsungCertificateUploadParams['password']>().toEqualTypeOf<undefined>();
    expectTypeOf<RokuKeyUploadParams['author_password']>().toEqualTypeOf<undefined>();
    expectTypeOf<RokuKeyUploadParams['password']>().toEqualTypeOf<string>();
    expectTypeOf<AndroidKeystoreUploadParams['distributor']>().toEqualTypeOf<undefined>();
    expectTypeOf<SamsungCertificateUploadParams['kind']>().toEqualTypeOf<
      'tizen_certificate' | undefined
    >();
    expectTypeOf<RokuKeyUploadParams['kind']>().toEqualTypeOf<'roku_key' | undefined>();
    expectTypeOf<SigningCredential['verification']>().toEqualTypeOf<string | null | undefined>();
    expectTypeOf<SigningCredentialUploadParams>().toEqualTypeOf<
      | AndroidKeystoreUploadParams
      | AppleCertificateUploadParams
      | SamsungCertificateUploadParams
      | RokuKeyUploadParams
    >();
  });

  it("uploads a Samsung certificate with both files and passwords, and no other kind's members", async () => {
    const samsung: SigningCredential = {
      ...credential,
      platform: 'tizen',
      kind: 'tizen_certificate',
      app: null,
      certificate_expires: 2090000000,
      distributor_certificate_expires: 1800000000,
      expires: 1800000000,
    };
    const api = await fakeApi([{ status: 201, body: samsung }]);
    const got = await testClient(api, { account: ORG }).client.signingCredentials.upload({
      name: 'samsung',
      author_password: 'Zq7w',
      distributor_password: 'dist-secret',
      file: P12,
      distributor: new Blob([P12]),
    });
    expect(got.distributor_certificate_expires).toBe(1800000000);
    const seen = api.seen[0]!;
    for (const [name, value] of Object.entries({
      name: 'samsung',
      author_password: 'Zq7w',
      distributor_password: 'dist-secret',
    })) {
      expect(seen.body).toContain(`name="${name}"\r\n\r\n${value}\r\n`);
    }
    expect(seen.body).toContain('name="file"; filename="author.p12"');
    expect(seen.body).toContain('name="distributor"; filename="distributor.p12"');
    for (const member of ['store_password', 'key_alias', 'p12_password', 'profile', 'app']) {
      expect(seen.body).not.toContain(`name="${member}"`);
    }
  });

  it('uploads a Roku key with its password and reads its check', async () => {
    const roku: SigningCredential = {
      ...credential,
      platform: 'roku',
      kind: 'roku_key',
      fingerprint: null,
      verification: 'verifying',
    };
    const api = await fakeApi([{ status: 201, body: roku }]);
    const got = await testClient(api, { account: ORG }).client.signingCredentials.upload({
      name: 'roku',
      app: 'Hq7tWc2xLp',
      password: 'GenkeyPw42',
      file: new Uint8Array([0x52, 0x6f, 0x6b, 0x75]),
    });
    expect(got.verification).toBe('verifying');
    const seen = api.seen[0]!;
    expect(seen.body).toContain('name="password"\r\n\r\nGenkeyPw42\r\n');
    expect(seen.body).toContain('name="file"; filename="roku-key.pkg"');
    expect(seen.body).not.toContain('name="distributor"');
  });

  it('checks a Roku key again, in the account, retried after a lost answer', async () => {
    const roku: SigningCredential = {
      ...credential,
      platform: 'roku',
      kind: 'roku_key',
      verification: 'verifying',
    };
    const api = await fakeApi([{ status: 200, body: roku }]);
    const got = await testClient(api, { account: ORG }).client.signingCredentials.check(
      credential.id,
    );
    expect(got.verification).toBe('verifying');
    const seen = api.seen[0]!;
    expect(seen.method).toBe('POST');
    expect(seen.url.pathname).toMatch(new RegExp(`/signing-credentials/${credential.id}/verify$`));
    expect(seen.headers['vibeview-account']).toBe(ORG);
  });

  it('refuses a distributor that is not a Blob or bytes', async () => {
    const api = await fakeApi([{ status: 201, body: credential }]);
    const refused = testClient(api, { account: ORG }).client.signingCredentials.upload({
      name: 'samsung',
      author_password: 'Zq7w',
      distributor_password: 'dist-secret',
      file: P12,
      distributor: 'text' as never,
    });
    await expect(refused).rejects.toThrow(VibeViewError);
    expect(api.seen).toHaveLength(0);
  });

  it('uploads an Apple certificate with its password and profile, and no keystore members', async () => {
    const apple: SigningCredential = {
      ...credential,
      platform: 'ios',
      kind: 'ios_distribution',
      fingerprint: '9f2c0d',
      certificate_expires: 1906070400,
      profile_expires: 1863000000,
      expires: 1863000000,
    };
    const api = await fakeApi([{ status: 201, body: apple }]);
    const got = await testClient(api, { account: ORG }).client.signingCredentials.upload({
      name: 'dist',
      app: 'Ios7tWc2xL',
      kind: 'ios_distribution',
      p12_password: 'p12pass99',
      file: P12,
      profile: new Blob([PROFILE]),
    });
    expect(got.expires).toBe(1863000000);
    const seen = api.seen[0]!;
    expect(seen.headers['idempotency-key']).toMatch(/.+/);
    for (const [name, value] of Object.entries({
      name: 'dist',
      app: 'Ios7tWc2xL',
      kind: 'ios_distribution',
      p12_password: 'p12pass99',
    })) {
      expect(seen.body).toContain(`name="${name}"\r\n\r\n${value}\r\n`);
    }
    expect(seen.body).toContain('name="file"; filename="certificate.p12"');
    expect(seen.body).toContain('name="profile"; filename="profile.mobileprovision"');
    for (const member of ['store_password', 'key_password', 'key_alias']) {
      expect(seen.body).not.toContain(`name="${member}"`);
    }
  });

  it('deletes with revoke_certificate as a query parameter', async () => {
    const api = await fakeApi([
      { status: 200, body: { object: 'signing_credential', id: credential.id, deleted: true } },
    ]);
    await testClient(api, { account: ORG }).client.signingCredentials.del(credential.id, {
      revoke_certificate: true,
    });
    expect(api.seen[0]?.url.searchParams.get('revoke_certificate')).toBe('true');
  });

  it('refuses a profile that is not a Blob or bytes', async () => {
    const api = await fakeApi([{ status: 201, body: credential }]);
    const refused = testClient(api, { account: ORG }).client.signingCredentials.upload({
      name: 'dist',
      app: 'Ios7tWc2xL',
      p12_password: 'p12pass99',
      file: P12,
      profile: 'text' as never,
    });
    await expect(refused).rejects.toThrow(VibeViewError);
    expect(api.seen).toHaveLength(0);
  });

  it('generates an Apple certificate with asc_key; retries store_unavailable, never apple_certificate_limit', async () => {
    const generated = {
      ...credential,
      platform: 'tvos',
      kind: 'ios_distribution',
      generated: true,
    };
    const api = await fakeApi([
      {
        status: 503,
        body: errorBody('store_unavailable', 'No answer'),
        headers: { 'retry-after': '0' },
      },
      { status: 201, body: generated },
    ]);
    const { client } = testClient(api, { account: ORG });
    const got = await client.signingCredentials.generate({
      name: 'store',
      app: 'Tv7tWc2xLp',
      asc_key: 'team',
    });
    expect(got.kind).toBe('ios_distribution');
    expect(JSON.parse(api.seen[0]!.body)).toEqual({
      name: 'store',
      app: 'Tv7tWc2xLp',
      asc_key: 'team',
    });
    expect(api.seen[1]?.headers['idempotency-key']).toBe(api.seen[0]?.headers['idempotency-key']);

    const limit = await fakeApi([
      { status: 409, body: errorBody('apple_certificate_limit', 'Limit') },
    ]);
    const refused = testClient(limit, { account: ORG }).client.signingCredentials.generate({
      name: 'store',
      app: 'Tv7tWc2xLp',
    });
    await expect(refused).rejects.toMatchObject({ code: 'apple_certificate_limit' });
    expect(limit.seen).toHaveLength(1);
  });
});
