import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { App, AppBuild, AppVersion, List } from '../src/index';
import { APIError, VibeViewError } from '../src/index';
import { errorBody, fakeApi, ORG, testClient } from './helpers';

// A real `GET /apps/` answer in an account (the API's own test suite writes it).
const real = JSON.parse(
  readFileSync(new URL('fixtures/list-apps.json', import.meta.url), 'utf8'),
) as { status: number; body: List<App> };

describe('apps', () => {
  it('lists the apps of a real answer, typed, in the account', async () => {
    const api = await fakeApi([{ status: real.status, body: real.body }]);
    const page = await testClient(api, { account: ORG }).client.apps.list({ limit: 10 });
    expect(page.hasMore).toBe(false);
    const [app] = page.data;
    expect(app?.object).toBe('app');
    expect(app?.access).toBe('shared');
    expect(typeof app?.id).toBe('string');
    expect(typeof app?.platform).toBe('string');
    expect(JSON.parse(JSON.stringify(page))).toEqual(real.body);
    expect(api.seen[0]?.method).toBe('GET');
    expect(api.seen[0]?.url.pathname).toBe('/api/v1/apps/');
    expect(api.seen[0]?.url.searchParams.get('limit')).toBe('10');
  });

  it('retrieves one app by its id', async () => {
    const one = real.body.data[0];
    const api = await fakeApi([{ status: 200, body: one }]);
    const got = await testClient(api, { account: ORG }).client.apps.retrieve(one!.id);
    expect(got.id).toBe(one!.id);
    expect(api.seen[0]?.url.pathname).toBe(`/api/v1/apps/${one!.id}`);
  });

  it('registers an app by key and platform, with an Idempotency-Key, in the account', async () => {
    const one = { ...real.body.data[0]!, access: 'own', external_app_key: 'shop-42' };
    const api = await fakeApi([{ status: 201, body: one }]);
    const got = await testClient(api, { account: ORG }).client.apps.register('shop:42', 'android', {
      package_name: 'com.example.shop42',
      name: 'Shop 42',
      initial_build_number: 100000042,
    });
    expect(got.external_app_key).toBe('shop-42');
    expect(got.lastResponse.status).toBe(201);
    const sent = api.seen[0]!;
    expect(sent.method).toBe('PUT');
    expect(sent.url.pathname).toBe('/api/v1/apps/by-external-key/shop%3A42/android');
    expect(sent.headers['vibeview-account']).toBe(ORG);
    expect(typeof sent.headers['idempotency-key']).toBe('string');
    expect(JSON.parse(sent.body)).toEqual({
      package_name: 'com.example.shop42',
      name: 'Shop 42',
      initial_build_number: 100000042,
    });
  });

  it('registers a Roku, Samsung or LG app, or reads the contract refusal', async () => {
    const one = { ...real.body.data[0]!, access: 'own', platform: 'tizen' };
    const api = await fakeApi([
      { status: 201, body: one },
      { status: 403, body: errorBody('capability_disabled', 'not part of your contract') },
    ]);
    const { client } = testClient(api, { account: ORG, maxRetries: 0 });
    const got = await client.apps.register('samsung-1', 'tizen', {
      package_name: 'AbCdE12345.Player',
      name: 'Player',
    });
    expect(got.platform).toBe('tizen');
    expect(api.seen[0]?.url.pathname).toBe('/api/v1/apps/by-external-key/samsung-1/tizen');
    const err = await client.apps
      .register('roku-1', 'roku', { package_name: 'my-channel', name: 'Channel' })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(APIError);
    expect((err as APIError).code).toBe('capability_disabled');
  });

  it('lists and sets an app build-number counters', async () => {
    const version: AppVersion = {
      object: 'app_version',
      platform: 'android',
      build_number: 41,
      updated: 1795600000,
      livemode: false,
    };
    const api = await fakeApi([
      { status: 200, body: { object: 'list', data: [version], has_more: false } },
      { status: 200, body: version },
    ]);
    const { client } = testClient(api, { account: ORG });
    const page = await client.apps.versions.list('a_1', { limit: 5 });
    expect(page.data).toEqual([version]);
    expect(api.seen[0]?.url.pathname).toBe('/api/v1/apps/a_1/versions');
    expect(api.seen[0]?.url.searchParams.get('limit')).toBe('5');
    const set = await client.apps.versions.set('a_1', 'android', { build_number: 41 });
    expect(set.build_number).toBe(41);
    expect(api.seen[1]?.method).toBe('PUT');
    expect(api.seen[1]?.url.pathname).toBe('/api/v1/apps/a_1/versions/android');
    expect(api.seen[1]?.headers['idempotency-key']).toBeUndefined();
    expect(JSON.parse(api.seen[1]!.body)).toEqual({ build_number: 41 });
  });

  it("lists an app's builds page by page, keeping the app, and retrieves one", async () => {
    const build = (id: string): AppBuild => ({
      object: 'app_build',
      id,
      app: 'a_1',
      version: '1.2.3',
      build_number: '45',
      size_bytes: 2048,
      sha256: null,
      source: 'upload',
      build: null,
      expires_on: '2026-12-30',
      runnable: true,
      debug: false,
      livemode: false,
      created: 1795600000,
    });
    const api = await fakeApi([
      { status: 200, body: { object: 'list', data: [build('b_2')], has_more: true } },
      { status: 200, body: { object: 'list', data: [build('b_1')], has_more: false } },
      { status: 200, body: build('b_1') },
    ]);
    const { client } = testClient(api, { account: ORG });
    const first = await client.apps.builds.list('a_1', { limit: 1 });
    expect(first.data.map((b) => b.id)).toEqual(['b_2']);
    expect(api.seen[0]?.url.pathname).toBe('/api/v1/app-builds');
    expect(api.seen[0]?.url.searchParams.get('app')).toBe('a_1');
    expect(api.seen[0]?.url.searchParams.get('limit')).toBe('1');
    const second = await first.nextPage();
    expect(second?.data.map((b) => b.id)).toEqual(['b_1']);
    expect(api.seen[1]?.url.searchParams.get('app')).toBe('a_1');
    expect(api.seen[1]?.url.searchParams.get('starting_after')).toBe('b_2');
    const one = await client.apps.builds.retrieve('b_1');
    expect(one.runnable).toBe(true);
    expect(api.seen[2]?.url.pathname).toBe('/api/v1/app-builds/b_1');
  });

  it('deletes an app and an app build by id, with no Idempotency-Key', async () => {
    const api = await fakeApi([
      { status: 200, body: { object: 'app', id: 'a_1', deleted: true } },
      { status: 200, body: { object: 'app_build', id: 'b_1', deleted: true } },
    ]);
    const { client } = testClient(api, { account: ORG });
    const app = await client.apps.del('a_1', { confirm_signing_material_loss: true });
    expect(app).toMatchObject({ object: 'app', id: 'a_1', deleted: true });
    const build = await client.apps.builds.del('b_1');
    expect(build).toMatchObject({ object: 'app_build', id: 'b_1', deleted: true });
    expect(api.seen.map((s) => `${s.method} ${s.url.pathname}${s.url.search}`)).toEqual([
      'DELETE /api/v1/apps/a_1?confirm_signing_material_loss=true',
      'DELETE /api/v1/app-builds/b_1',
    ]);
    expect(api.seen.map((s) => s.headers['idempotency-key'])).toEqual([undefined, undefined]);
  });

  it('never retries a build-number set: a repeat could set back a number a build used', async () => {
    const api = await fakeApi([
      { status: 503, body: { error: { code: 'busy', message: 'm', request_id: 'r' } } },
      {
        status: 200,
        body: {
          object: 'app_version',
          platform: 'android',
          build_number: 7,
          updated: 1,
          livemode: false,
        },
      },
    ]);
    await expect(
      testClient(api, { account: ORG }).client.apps.versions.set('a_1', 'android', {
        build_number: 7,
      }),
    ).rejects.toMatchObject({ status: 503 });
    expect(api.seen).toHaveLength(1);
  });

  describe('uploads', () => {
    const uploaded: AppBuild = {
      object: 'app_build',
      id: 'b_9',
      app: 'a_1',
      version: '2.0',
      build_number: '7',
      size_bytes: 4,
      sha256: 'ab'.repeat(32),
      source: 'upload',
      build: null,
      expires_on: null,
      runnable: true,
      debug: false,
      livemode: false,
      created: 1795600000,
    };
    const APK = new Uint8Array([80, 75, 3, 4]);

    it('uploads an app as multipart/form-data in the account, with an Idempotency-Key', async () => {
      const api = await fakeApi([{ status: 201, body: uploaded }]);
      const got = await testClient(api, { account: ORG }).client.apps.upload({
        file: APK,
        filename: 'shop.apk',
        name: 'Shop',
        external_app_key: 'shop-42',
        note: 'nightly',
        platform: 'android',
      });
      expect(got.id).toBe('b_9');
      expect(got.lastResponse.status).toBe(201);
      const seen = api.seen[0]!;
      expect(seen.method).toBe('POST');
      expect(seen.url.pathname).toBe('/api/v1/apps/upload');
      expect(seen.headers['vibeview-account']).toBe(ORG);
      expect(String(seen.headers['content-type'])).toMatch(/^multipart\/form-data; boundary=/);
      expect(seen.headers['idempotency-key']).toMatch(/.+/);
      expect(seen.body).toContain('name="file"; filename="shop.apk"');
      expect(seen.body).toContain('name="name"\r\n\r\nShop\r\n');
      expect(seen.body).toContain('name="external_app_key"\r\n\r\nshop-42\r\n');
      expect(seen.body).toContain('name="note"\r\n\r\nnightly\r\n');
      expect(seen.body).toContain('name="platform"\r\n\r\nandroid\r\n');
    });

    it("uploads a build of an app, under a File's own name, and retries with the same key", async () => {
      const api = await fakeApi([
        { status: 503, body: { error: { code: 'busy', message: 'm', request_id: 'r' } } },
        { status: 200, body: uploaded },
      ]);
      const file = new File([APK], 'release.apk');
      const got = await testClient(api, { account: ORG }).client.apps.uploadBuild('a_1', {
        file,
        version: '2.0',
      });
      expect(got.lastResponse.status).toBe(200);
      expect(api.seen).toHaveLength(2);
      expect(api.seen[0]?.url.pathname).toBe('/api/v1/apps/a_1/builds');
      expect(api.seen[1]?.headers['idempotency-key']).toBe(api.seen[0]?.headers['idempotency-key']);
      for (const seen of api.seen) {
        expect(seen.body).toContain('name="file"; filename="release.apk"');
        expect(seen.body).toContain('name="version"\r\n\r\n2.0\r\n');
      }
    });

    it('waits 10 minutes by default, not the client default, and honours timeoutMs', async () => {
      const api = await fakeApi([
        { status: 201, body: uploaded, delayMs: 150 },
        { status: 201, body: uploaded, delayMs: 150 },
      ]);
      const { client } = testClient(api, { account: ORG, timeoutMs: 50, maxRetries: 0 });
      const got = await client.apps.upload({ file: APK, filename: 'a.apk' });
      expect(got.id).toBe('b_9');
      await expect(
        client.apps.uploadBuild('a_1', { file: APK, filename: 'a.apk' }, { timeoutMs: 50 }),
      ).rejects.toThrow(/within 50 ms/);
    });

    it('refuses a file that is neither a Blob nor bytes, and a file with no name', async () => {
      const api = await fakeApi([]);
      const { client } = testClient(api, { account: ORG });
      await expect(
        client.apps.upload({ file: 'text' as never, filename: 'a.apk' }),
      ).rejects.toThrow(VibeViewError);
      await expect(client.apps.uploadBuild('a_1', { file: new Blob([APK]) })).rejects.toThrow(
        /filename/,
      );
      expect(api.seen).toHaveLength(0);
    });
  });
});
