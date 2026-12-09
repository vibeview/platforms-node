import { describe, expect, it } from 'vitest';
import { VibeViewError } from '../src/index';
import type { TemplateRevision } from '../src/index';
import { errorBody, fakeApi, PTN, testClient } from './helpers';

const revision: TemplateRevision = {
  object: 'template_revision',
  id: '8ab515f38e7ee394bc9ba35548823d294f5b9c6e4536636ff6e0178df2b08052',
  template: 'tpl_3f9a2c7d1e4b6a58',
  source_sha256: 'a'.repeat(64),
  manifest: { platforms: { android: { distribution: 'production' } } },
  size: 4,
  published_by: { type: 'key', key: 'pkey_5d0c8e2f9a7b1346', livemode: false },
  created: 1764072000,
  livemode: false,
};

describe('templates', () => {
  it('publishes a revision: a form with the manifest as JSON and the archive, no key', async () => {
    const api = await fakeApi([{ status: 201, body: revision }]);
    const manifest = {
      platforms: {
        android: { command: 'yarn build', artifact_path: 'a.aab', distribution: 'production' },
      },
      variables: ['BRAND_ID'],
    };
    const got = await testClient(api).client.templates.revisions.publish('tpl_3f9a2c7d1e4b6a58', {
      manifest,
      source: new Uint8Array([31, 139, 8, 0]),
    });
    expect(got.id).toBe(revision.id);
    const seen = api.seen[0]!;
    expect(seen.method).toBe('POST');
    expect(seen.url.pathname).toBe(
      `/api/v1/partners/${PTN}/templates/tpl_3f9a2c7d1e4b6a58/revisions`,
    );
    expect(seen.headers['idempotency-key']).toBeUndefined();
    expect(seen.headers['vibeview-account']).toBeUndefined();
    expect(seen.body).toContain(`name="manifest"\r\n\r\n${JSON.stringify(manifest)}\r\n`);
    expect(seen.body).toContain('name="source"; filename="source.tar.gz"');
  });

  it('sends a manifest given as text unchanged, and the same revision on a repeat (200)', async () => {
    const api = await fakeApi([
      { status: 503, body: errorBody('busy', 'Busy.'), headers: { 'retry-after': '0' } },
      { status: 200, body: revision },
    ]);
    const text = '{"platforms": {"android": {"distribution": "production"}}}';
    const got = await testClient(api).client.templates.revisions.publish('tpl_1', {
      manifest: text,
      source: new Blob([new Uint8Array([1])]),
      filename: 'release-42.tgz',
    });
    expect(got.id).toBe(revision.id);
    // A publish is safe to send again: the busy answer was retried.
    expect(api.seen).toHaveLength(2);
    expect(api.seen[1]?.body).toContain(`name="manifest"\r\n\r\n${text}\r\n`);
    expect(api.seen[1]?.body).toContain('name="source"; filename="release-42.tgz"');
  });

  it('refuses a manifest or a source of the wrong kind before sending', async () => {
    const api = await fakeApi([]);
    const { client } = testClient(api);
    await expect(
      client.templates.revisions.publish('tpl_1', {
        manifest: ['x'] as never,
        source: new Uint8Array([1]),
      }),
    ).rejects.toThrow(VibeViewError);
    await expect(
      client.templates.revisions.publish('tpl_1', { manifest: {}, source: 'text' as never }),
    ).rejects.toThrow(VibeViewError);
    expect(api.seen).toHaveLength(0);
  });
});
