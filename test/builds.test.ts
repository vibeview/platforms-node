import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import { VibeViewError } from '../src/index';
import type { Build, BuildArtifact, BuildArtifactDownload, BuildLog } from '../src/index';
import type { components } from '../src/generated/api';
import { errorBody, fakeApi, ORG, testClient } from './helpers';

const build: Build = {
  object: 'build',
  id: 'Rb4kT9wQxZ',
  app: 'Hq7tWc2xLp',
  app_build: null,
  platform: 'android',
  status: 'succeeded',
  failure_reason: null,
  error_summary: null,
  source: { type: 'template', template: 'tpl_3f9a2c7d1e4b6a58', revision: '9c1e' },
  build_number: 7,
  minutes: 9,
  minutes_over_limit: 0,
  period: { start: 1764547200, end: 1767225600 },
  time_limit_s: 3000,
  artifact: {
    filename: 'app-release.aab',
    size: 4,
    sha256: null,
    available: true,
    download_url: 'https://vibeview.io/api/v1/builds/Rb4kT9wQxZ/artifact',
  },
  signing_credential: 'sgc_5d0c8e2f9a7b1346',
  submit: {
    track: 'internal',
    play_key: 'release',
    status: 'sent',
    submission: 'sub_4k2m9q7x1d',
    store: 'play',
    asc_key: null,
    amazon_key: null,
  },
  created: 1764072000,
  started: 1764072010,
  finished: 1764072560,
  livemode: false,
};

describe('builds', () => {
  it('starts a build from a template: the body as JSON, with an Idempotency-Key', async () => {
    const api = await fakeApi([{ status: 201, body: { ...build, status: 'queued' } }]);
    const params = {
      app: 'Hq7tWc2xLp',
      source: { template: 'tpl_3f9a2c7d1e4b6a58', revision: '9c1e' },
      env: { BRAND_ID: 'acme' },
      submit: { track: 'internal' as const, play_key: 'release' },
    };
    const got = await testClient(api, { account: ORG }).client.builds.createFromTemplate(params);
    expect(got.status).toBe('queued');
    const seen = api.seen[0]!;
    expect(seen.method).toBe('POST');
    expect(seen.url.pathname).toBe('/api/v1/builds/from-template');
    expect(seen.headers['vibeview-account']).toBe(ORG);
    expect(seen.headers['idempotency-key']).toMatch(/.+/);
    expect(JSON.parse(seen.body)).toEqual(params);
  });

  it('starts a build from a source: a form with the archive, JSON env, a key, 10 minutes', async () => {
    const api = await fakeApi([
      { status: 503, body: errorBody('busy', 'Busy.'), headers: { 'retry-after': '0' } },
      {
        status: 201,
        body: {
          ...build,
          status: 'queued',
          source: { type: 'upload', template: null, revision: null },
        },
      },
    ]);
    const { client } = testClient(api, { account: ORG, timeoutMs: 50 });
    const got = await client.builds.createFromSource(
      {
        source: new Uint8Array([31, 139, 8, 0]),
        app: 'Hq7tWc2xLp',
        command: './gradlew bundleRelease',
        artifact_path: 'app/build/outputs/bundle/release/app-release.aab',
        distribution: 'production',
        auto_increment: true,
        time_limit_s: 1200,
        env: { BRAND_ID: 'acme' },
        submit: { track: 'internal' },
      },
      { timeoutMs: 1000 },
    );
    expect(got.source).toEqual({ type: 'upload', template: null, revision: null });
    expect(api.seen).toHaveLength(2);
    expect(api.seen[1]?.headers['idempotency-key']).toBe(api.seen[0]?.headers['idempotency-key']);
    const seen = api.seen[1]!;
    expect(seen.url.pathname).toBe('/api/v1/builds/from-source');
    expect(seen.headers['vibeview-account']).toBe(ORG);
    expect(seen.body).toContain('name="source"; filename="source.tar.gz"');
    expect(seen.body).toContain('name="app"\r\n\r\nHq7tWc2xLp\r\n');
    expect(seen.body).toContain('name="distribution"\r\n\r\nproduction\r\n');
    expect(seen.body).toContain('name="auto_increment"\r\n\r\ntrue\r\n');
    expect(seen.body).toContain('name="time_limit_s"\r\n\r\n1200\r\n');
    expect(seen.body).toContain('name="env"\r\n\r\n{"BRAND_ID":"acme"}\r\n');
    expect(seen.body).toContain('name="submit"\r\n\r\n{"track":"internal"}\r\n');
  });

  it('refuses a source that is neither a Blob nor bytes', async () => {
    const api = await fakeApi([]);
    const { client } = testClient(api, { account: ORG });
    await expect(
      client.builds.createFromSource({
        source: 'text' as never,
        app: 'a',
        command: 'c',
        artifact_path: 'p',
        distribution: 'simulator',
      }),
    ).rejects.toThrow(VibeViewError);
    expect(api.seen).toHaveLength(0);
  });

  it("types createFromTemplate's body by the generated schema", () => {
    expectTypeOf<
      Parameters<ReturnType<typeof testClient>['client']['builds']['createFromTemplate']>[0]
    >().toEqualTypeOf<components['schemas']['BuildFromTemplate']>();
  });

  it('builds an iOS app from a source with its Xcode, sent as a form field', async () => {
    const api = await fakeApi([
      {
        status: 201,
        body: {
          ...build,
          platform: 'ios',
          status: 'queued',
          artifact: null,
          source: { type: 'upload', template: null, revision: null },
        },
      },
    ]);
    const { client } = testClient(api, { account: ORG });
    const got = await client.builds.createFromSource({
      source: new Uint8Array([31, 139, 8, 0]),
      app: 'Ios7tWc2xL',
      command: 'xcodebuild -scheme App archive',
      artifact_path: 'build/App.ipa',
      distribution: 'production',
      xcode: '26.5',
    });
    expect(got.platform).toBe('ios');
    const seen = api.seen[0]!;
    expect(seen.body).toContain('name="xcode"\r\n\r\n26.5\r\n');
    expect(seen.body).not.toContain('name="node"');
  });

  it('types the source form members by the generated schema', () => {
    type Schema = components['schemas']['BuildFromSource'];
    expectTypeOf<
      Parameters<ReturnType<typeof testClient>['client']['builds']['createFromSource']>[0]['xcode']
    >().toEqualTypeOf<NonNullable<Schema['xcode']> | undefined>();
  });

  it('lists the account builds with the filters as query parameters', async () => {
    const api = await fakeApi([
      { status: 200, body: { object: 'list', data: [build], has_more: false } },
    ]);
    const page = await testClient(api, { account: ORG }).client.builds.list({
      status: 'failed',
      app: 'Hq7tWc2xLp',
      limit: 5,
    });
    expect(page.data[0]?.id).toBe(build.id);
    const seen = api.seen[0]!;
    expect(seen.url.pathname).toBe('/api/v1/builds/');
    expect(Object.fromEntries(seen.url.searchParams)).toEqual({
      status: 'failed',
      app: 'Hq7tWc2xLp',
      limit: '5',
    });
    expect(seen.headers['vibeview-account']).toBe(ORG);
  });

  it('reads a log from an offset', async () => {
    const log: BuildLog = {
      object: 'build_log',
      build: build.id,
      content: 'tail',
      offset: 14,
      status: 'running',
      livemode: false,
    };
    const api = await fakeApi([{ status: 200, body: log }]);
    const got = await testClient(api, { account: ORG }).client.builds.logs(build.id, {
      offset: 10,
    });
    expect(got.offset).toBe(14);
    expect(api.seen[0]!.url.pathname).toBe(`/api/v1/builds/${build.id}/logs`);
    expect(api.seen[0]!.url.search).toBe('?offset=10');
  });

  it('streams an artifact: it resolves when the answer starts, before the whole body arrived', async () => {
    const api = await fakeApi([
      {
        status: 200,
        raw: '',
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': 'attachment; filename="app-release.aab"',
          'Content-Length': '12',
        },
        chunks: [
          { data: 'AAAA', delayMs: 5 },
          { data: 'BBBB', delayMs: 150 },
          { data: 'CCCC', delayMs: 150 },
        ],
      },
    ]);
    const { client } = testClient(api, { account: ORG });
    // The call's timeout bounds only the wait for the answer to start: the body takes
    // longer than it, and still arrives whole.
    const file = await client.builds.downloadArtifact(build.id, { timeoutMs: 100 });
    expect(file.filename).toBe('app-release.aab');
    expect(file.size).toBe(12);
    expect(file.contentType).toBe('application/octet-stream');
    expect(file.lastResponse.status).toBe(200);
    const text = await new Response(file.body).text();
    expect(text).toBe('AAAABBBBCCCC');
    expect(api.seen).toHaveLength(1);
    expect(String(api.seen[0]!.headers.accept)).toContain('application/octet-stream');
  });

  it('never retries once a successful answer has begun, and a cut body is an error', async () => {
    const api = await fakeApi([
      {
        status: 200,
        raw: '',
        headers: { 'Content-Length': '100' },
        chunks: [{ data: 'AB', delayMs: 5 }],
        cut: true,
      },
    ]);
    const file = await testClient(api, { account: ORG }).client.builds.downloadArtifact(build.id);
    await expect(new Response(file.body).arrayBuffer()).rejects.toBeTruthy();
    expect(api.seen).toHaveLength(1);
  });

  it('retries before any byte of a success arrived (a 503), then streams', async () => {
    const api = await fakeApi([
      { status: 503, body: errorBody('busy', 'Busy'), headers: { 'Retry-After': '0' } },
      { status: 200, raw: 'AAB!' },
    ]);
    const file = await testClient(api, { account: ORG }).client.builds.downloadArtifact(build.id);
    expect(await new Response(file.body).text()).toBe('AAB!');
    expect(api.seen).toHaveLength(2);
  });

  it('stops the stream when the signal aborts while it is read', async () => {
    const api = await fakeApi([
      {
        status: 200,
        raw: '',
        chunks: [
          { data: 'AAAA', delayMs: 5 },
          { data: 'BBBB', delayMs: 2000 },
        ],
      },
    ]);
    const controller = new AbortController();
    const file = await testClient(api, { account: ORG }).client.builds.downloadArtifact(build.id, {
      signal: controller.signal,
    });
    const reader = file.body.getReader();
    const first = await reader.read();
    expect(new TextDecoder().decode(first.value)).toBe('AAAA');
    controller.abort();
    await expect(reader.read()).rejects.toBeTruthy();
  });

  it('lets go of the caller signal once the stream ends, errors or is cancelled', async () => {
    for (const how of ['end', 'error', 'cancel'] as const) {
      const api = await fakeApi([
        {
          status: 200,
          raw: '',
          headers: { 'Content-Length': how === 'error' ? '100' : '4' },
          chunks: [
            { data: 'AAAA', delayMs: 5 },
            ...(how === 'cancel' ? [{ data: 'BBBB', delayMs: 2000 }] : []),
          ],
          cut: how === 'error',
        },
      ]);
      const controller = new AbortController();
      const added = vi.spyOn(controller.signal, 'addEventListener');
      const removed = vi.spyOn(controller.signal, 'removeEventListener');
      const file = await testClient(api, { account: ORG }).client.builds.downloadArtifact(
        build.id,
        {
          signal: controller.signal,
        },
      );
      expect(removed.mock.calls.filter(([type]) => type === 'abort')).toHaveLength(0);
      if (how === 'end') await new Response(file.body).text();
      if (how === 'error') await expect(new Response(file.body).text()).rejects.toBeTruthy();
      if (how === 'cancel') {
        const reader = file.body.getReader();
        await reader.read();
        await reader.cancel();
      }
      const listener = added.mock.calls.find(([type]) => type === 'abort')?.[1];
      expect(listener).toBeDefined();
      expect(removed.mock.calls.some(([type, fn]) => type === 'abort' && fn === listener)).toBe(
        true,
      );
    }
  });

  it('reads the UTF-8 file name form first, and no size when none is sent', async () => {
    const api = await fakeApi([
      {
        status: 200,
        raw: '',
        headers: { 'Content-Disposition': "attachment; filename*=utf-8''r%C3%A9lease.aab" },
        chunks: [{ data: 'x', delayMs: 1 }],
      },
    ]);
    const got = await testClient(api, { account: ORG }).client.builds.downloadArtifact(build.id);
    expect(got.filename).toBe('rélease.aab');
    expect(got.size).toBeNull();
    await new Response(got.body).arrayBuffer();
  });

  it('answers an unavailable artifact as the API error', async () => {
    const api = await fakeApi([
      { status: 410, body: errorBody('artifact_unavailable', 'Nothing to download') },
    ]);
    const got = testClient(api, { account: ORG }).client.builds.downloadArtifact(build.id);
    await expect(got).rejects.toMatchObject({ status: 410, code: 'artifact_unavailable' });
  });

  it('retries a cancel after a 503 (a repeat returns the cancelled build unchanged)', async () => {
    const cancelled = { ...build, status: 'cancelled' };
    const api = await fakeApi([
      { status: 503, body: errorBody('busy', 'Busy'), headers: { 'Retry-After': '0' } },
      { status: 200, body: cancelled },
    ]);
    const got = await testClient(api, { account: ORG }).client.builds.cancel(build.id);
    expect(got.status).toBe('cancelled');
    expect(api.seen).toHaveLength(2);
    expect(api.seen[1]!.method).toBe('POST');
    expect(api.seen[1]!.url.pathname).toBe(`/api/v1/builds/${build.id}/cancel`);
    expect(api.seen[1]!.headers['idempotency-key']).toBeUndefined();
  });

  it('ties the hand-written types to the API schema', () => {
    expectTypeOf<BuildArtifact>().toEqualTypeOf<components['schemas']['BuildArtifact']>();
    expectTypeOf<NonNullable<Build['artifact']>>().toEqualTypeOf<BuildArtifact>();
    expectTypeOf<BuildArtifactDownload['body']>().toEqualTypeOf<ReadableStream<Uint8Array>>();
    expectTypeOf<BuildArtifactDownload['size']>().toEqualTypeOf<
      components['schemas']['BuildArtifact']['size']
    >();
    expectTypeOf<BuildArtifactDownload['filename']>().toEqualTypeOf<
      components['schemas']['BuildArtifact']['filename'] | null
    >();
    expectTypeOf<BuildArtifactDownload['contentType']>().toEqualTypeOf<string | null>();
    expectTypeOf<BuildArtifact['download_url']>().toEqualTypeOf<string>();
  });

  it("downloads from the address a build's artifact names", async () => {
    const api = await fakeApi([{ status: 200, raw: 'AAB!' }]);
    const file = await testClient(api, { account: ORG }).client.builds.downloadArtifact(build.id);
    expect(await new Response(file.body).text()).toBe('AAB!');
    expect(api.seen[0]!.url.pathname).toBe(new URL(build.artifact!.download_url).pathname);
  });
});
