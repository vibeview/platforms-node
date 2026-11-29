import { describe, expect, it } from 'vitest';
import { VibeViewError, type BuildVariable } from '../src/index';
import { errorBody, fakeApi, ORG, testClient } from './helpers';

const variable: BuildVariable = {
  object: 'build_variable',
  id: 'bvar_3f9a1c2e7b6d4058',
  name: 'API_URL',
  app: 'Hq7tWc2xLp',
  profile: null,
  visibility: 'plain',
  is_file: false,
  filename: null,
  size: null,
  hint: '.com',
  created: 1764072000,
  updated: 1764072000,
  livemode: false,
};

describe('buildVariables', () => {
  it('sets a value as JSON in the account, with an Idempotency-Key', async () => {
    const api = await fakeApi([{ status: 201, body: variable }]);
    const got = await testClient(api, { account: ORG }).client.buildVariables.set({
      name: 'API_URL',
      value: 'https://api.example.com',
      visibility: 'plain',
      app: 'Hq7tWc2xLp',
    });
    expect(got.id).toBe(variable.id);
    const seen = api.seen[0]!;
    expect(seen.method).toBe('POST');
    expect(seen.url.pathname).toBe('/api/v1/build-env/');
    expect(seen.headers['vibeview-account']).toBe(ORG);
    expect(seen.headers['idempotency-key']).toMatch(/.+/);
    expect(JSON.parse(seen.body)).toEqual({
      name: 'API_URL',
      value: 'https://api.example.com',
      visibility: 'plain',
      app: 'Hq7tWc2xLp',
    });
  });

  it('uploads a file as multipart/form-data', async () => {
    const api = await fakeApi([{ status: 201, body: { ...variable, is_file: true } }]);
    await testClient(api, { account: ORG }).client.buildVariables.upload({
      name: 'GOOGLE_SERVICES_JSON',
      visibility: 'secret',
      app: 'Hq7tWc2xLp',
      file: '{"project_info": {}}',
      filename: 'google-services.json',
    });
    const seen = api.seen[0]!;
    expect(seen.url.pathname).toBe('/api/v1/build-env/');
    expect(String(seen.headers['content-type'])).toMatch(/^multipart\/form-data; boundary=/);
    expect(seen.body).toContain('name="name"\r\n\r\nGOOGLE_SERVICES_JSON\r\n');
    expect(seen.body).toContain('name="visibility"\r\n\r\nsecret\r\n');
    expect(seen.body).toContain('name="app"\r\n\r\nHq7tWc2xLp\r\n');
    expect(seen.body).not.toContain('name="profile"');
    expect(seen.body).toContain('name="file"; filename="google-services.json"');
    expect(seen.body).toContain('{"project_info": {}}');
  });

  it('sends the same key and the same form again on a retry of an upload', async () => {
    const api = await fakeApi([
      { status: 503, body: errorBody('busy', 'Busy'), headers: { 'retry-after': '0' } },
      { status: 201, body: { ...variable, is_file: true } },
    ]);
    const { client } = testClient(api, { account: ORG });
    await client.buildVariables.upload({ name: 'CFG', visibility: 'plain', file: 'file-body-1' });
    expect(api.seen).toHaveLength(2);
    expect(api.seen[0]?.headers['idempotency-key']).toMatch(/.+/);
    expect(api.seen[1]?.headers['idempotency-key']).toBe(api.seen[0]?.headers['idempotency-key']);
    for (const seen of api.seen) {
      expect(seen.body).toContain('name="file"; filename="CFG"');
      expect(seen.body).toContain('file-body-1');
    }
  });

  it('refuses a file that is not a Blob, bytes or text', async () => {
    const api = await fakeApi([]);
    const { client } = testClient(api, { account: ORG });
    await expect(
      client.buildVariables.upload({ name: 'A', visibility: 'plain', file: 42 as never }),
    ).rejects.toBeInstanceOf(VibeViewError);
    expect(api.seen).toHaveLength(0);
  });

  it('edits and deletes by id, and lists with app', async () => {
    const api = await fakeApi([
      { status: 200, body: variable },
      { status: 200, body: { object: 'build_variable', id: variable.id, deleted: true } },
      { status: 200, body: { object: 'list', data: [variable], has_more: false } },
    ]);
    const { client } = testClient(api, { account: ORG });
    await client.buildVariables.update(variable.id, { visibility: 'secret' });
    const gone = await client.buildVariables.del(variable.id);
    expect(gone.deleted).toBe(true);
    const page = await client.buildVariables.list({ app: 'Hq7tWc2xLp' });
    expect(page.data[0]?.id).toBe(variable.id);
    expect(api.seen.map((s) => `${s.method} ${s.url.pathname}${s.url.search}`)).toEqual([
      `PATCH /api/v1/build-env/${variable.id}`,
      `DELETE /api/v1/build-env/${variable.id}`,
      'GET /api/v1/build-env/?app=Hq7tWc2xLp',
    ]);
    expect(JSON.parse(api.seen[0]!.body)).toEqual({ visibility: 'secret' });
  });
});
