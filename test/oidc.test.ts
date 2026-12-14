import { describe, expect, it } from 'vitest';
import { VibeView, VibeViewError } from '../src/index';
import type { PublishCredential, TemplateRevision } from '../src/index';
import { errorBody, fakeApi, KEY, ORG, PTN, TOKEN } from './helpers';

const CREDENTIAL = 'vvtp_' + 'z'.repeat(38);
const OIDC_TOKEN = 'eyJhbGciOiJSUzI1NiJ9.e30.c2ln';
const TPL = 'tpl_3f9a2c7d1e4b6a58';
const TPUB = 'tpub_5d0c8e2f9a7b1346';

const exchanged: PublishCredential = {
  credential: CREDENTIAL,
  expires_at: 1764072900,
  template: TPL,
  trusted_publisher: TPUB,
};

const revision: TemplateRevision = {
  object: 'template_revision',
  id: '8ab515f38e7ee394bc9ba35548823d294f5b9c6e4536636ff6e0178df2b08052',
  template: TPL,
  source_sha256: 'a'.repeat(64),
  manifest: { platforms: {} },
  size: 4,
  published_by: { type: 'trusted_publisher', trusted_publisher: TPUB, livemode: true },
  created: 1764072000,
  livemode: true,
};

describe('publishing from GitHub Actions', () => {
  it('a client with no credential exchanges the OIDC token, sending no Authorization', async () => {
    const api = await fakeApi([{ status: 201, body: exchanged }]);
    const vibeview = new VibeView({ baseUrl: api.baseUrl });
    const got = await vibeview.oidc.exchange({ partner: PTN, template: TPL, token: OIDC_TOKEN });
    expect(got.credential).toBe(CREDENTIAL);
    const seen = api.seen[0]!;
    expect(seen.method).toBe('POST');
    expect(seen.url.pathname).toBe(`/api/v1/partners/${PTN}/oidc/exchange`);
    expect(seen.headers.authorization).toBeUndefined();
    expect(seen.headers['idempotency-key']).toBeUndefined();
    expect(JSON.parse(seen.body)).toEqual({ template: TPL, token: OIDC_TOKEN });
    expect(vibeview.toJSON().credential).toBe('(none)');
  });

  it('takes the partner from the client option, and never repeats the exchange', async () => {
    const api = await fakeApi([
      {
        status: 503,
        body: errorBody('oidc_unavailable', 'Later.'),
        headers: { 'retry-after': '0' },
      },
    ]);
    const vibeview = new VibeView({ baseUrl: api.baseUrl, partner: PTN });
    await expect(
      vibeview.oidc.exchange({ template: TPL, token: OIDC_TOKEN }),
    ).rejects.toMatchObject({
      status: 503,
      code: 'oidc_unavailable',
    });
    // A token is good once: a lost answer is never sent again.
    expect(api.seen).toHaveLength(1);
    expect(api.seen[0]?.url.pathname).toBe(`/api/v1/partners/${PTN}/oidc/exchange`);
  });

  it('a client with a key sends the exchange without its key', async () => {
    const api = await fakeApi([{ status: 201, body: exchanged }]);
    const vibeview = new VibeView({ apiKey: KEY, partner: PTN, baseUrl: api.baseUrl });
    await vibeview.oidc.exchange({ template: TPL, token: OIDC_TOKEN });
    expect(api.seen[0]?.headers.authorization).toBeUndefined();
  });

  it('refuses an exchange without a partner, template or token before any request', async () => {
    const api = await fakeApi([{ status: 201, body: exchanged }]);
    const vibeview = new VibeView({ baseUrl: api.baseUrl });
    await expect(vibeview.oidc.exchange({ template: TPL, token: OIDC_TOKEN })).rejects.toThrow(
      /partner/,
    );
    await expect(
      vibeview.oidc.exchange({ partner: PTN, template: 'a b', token: OIDC_TOKEN }),
    ).rejects.toThrow(/template/);
    await expect(
      vibeview.oidc.exchange({ partner: PTN, template: TPL, token: '' }),
    ).rejects.toThrow(/token/);
    expect(api.seen).toHaveLength(0);
  });

  it('a client with no credential makes no other call', async () => {
    const api = await fakeApi([{ status: 200, body: {} }]);
    const vibeview = new VibeView({ baseUrl: api.baseUrl, partner: PTN });
    const calls: (() => unknown)[] = [
      () => vibeview.partner.retrieve(),
      () => vibeview.contract.retrieve(),
      () =>
        vibeview.templates.revisions.publish(TPL, { manifest: {}, source: new Uint8Array([1]) }),
      () => vibeview.oidc.revokeCredential(),
      () => vibeview.withAccount(ORG).apps.list(),
    ];
    for (const call of calls) {
      await expect(Promise.resolve().then(call)).rejects.toThrow(VibeViewError);
    }
    await expect(vibeview.contract.retrieve()).rejects.toThrow(/oidc\.exchange/);
    expect(api.seen).toHaveLength(0);
  });

  it('a publish credential publishes its template and revokes itself', async () => {
    const api = await fakeApi([
      { status: 201, body: revision },
      {
        status: 200,
        body: { object: 'publisher_credential', trusted_publisher: TPUB, revoked: true },
      },
    ]);
    const vibeview = new VibeView({
      publishCredential: CREDENTIAL,
      partner: PTN,
      baseUrl: api.baseUrl,
    });
    const published = await vibeview.templates.revisions.publish(TPL, {
      manifest: { platforms: {} },
      source: new Uint8Array([31, 139]),
    });
    expect(published.published_by).toEqual({
      type: 'trusted_publisher',
      trusted_publisher: TPUB,
      livemode: true,
    });
    const revoked = await vibeview.oidc.revokeCredential();
    expect(revoked.revoked).toBe(true);
    const [publish, revoke] = api.seen;
    expect(publish?.url.pathname).toBe(`/api/v1/partners/${PTN}/templates/${TPL}/revisions`);
    expect(publish?.headers.authorization).toBe(`Bearer ${CREDENTIAL}`);
    expect(publish?.headers['vibeview-account']).toBeUndefined();
    expect(revoke?.method).toBe('DELETE');
    expect(revoke?.url.pathname).toBe(`/api/v1/partners/${PTN}/oidc/credential`);
    expect(revoke?.headers.authorization).toBe(`Bearer ${CREDENTIAL}`);
    expect(vibeview.toJSON().credential).toBe('vvtp_…(redacted)');
    expect(JSON.stringify(vibeview)).not.toContain(CREDENTIAL);
  });

  it('a publish credential makes no other call, and fails before any request', async () => {
    const api = await fakeApi([{ status: 200, body: {} }]);
    const vibeview = new VibeView({
      publishCredential: CREDENTIAL,
      partner: PTN,
      baseUrl: api.baseUrl,
    });
    const calls: (() => unknown)[] = [
      () => vibeview.partner.retrieve(),
      () => vibeview.contract.retrieve(),
      () => vibeview.accounts.list(),
      () => vibeview.oidc.exchange({ template: TPL, token: OIDC_TOKEN }),
    ];
    for (const call of calls) {
      await expect(Promise.resolve().then(call)).rejects.toThrow(
        /templates\.revisions\.publish.*oidc\.revokeCredential/,
      );
    }
    expect(() => vibeview.withAccount(ORG)).toThrow(VibeViewError);
    expect(api.seen).toHaveLength(0);
  });

  it('the revoke needs a publish credential', async () => {
    const api = await fakeApi([{ status: 200, body: {} }]);
    for (const options of [{ apiKey: KEY }, { accessToken: TOKEN }]) {
      const vibeview = new VibeView({ ...options, partner: PTN, baseUrl: api.baseUrl });
      await expect(vibeview.oidc.revokeCredential()).rejects.toThrow(/publishCredential/);
    }
    expect(api.seen).toHaveLength(0);
  });

  it('checks the publishCredential option', () => {
    expect(() => new VibeView({ publishCredential: CREDENTIAL })).toThrow(/partner option/);
    expect(() => new VibeView({ publishCredential: KEY, partner: PTN })).toThrow(/vvtp_/);
    expect(
      () => new VibeView({ publishCredential: CREDENTIAL, apiKey: KEY, partner: PTN }),
    ).toThrow(/at most one/);
    expect(() => new VibeView({ apiKey: KEY, accessToken: TOKEN })).toThrow(/at most one/);
  });

  it('a credential option present but undefined or empty is refused, never a no-credential client', () => {
    for (const options of [
      { apiKey: undefined },
      { accessToken: undefined },
      { publishCredential: undefined },
    ]) {
      expect(() => new VibeView(options)).toThrow(
        'Pass exactly one of the apiKey and accessToken options.',
      );
    }
    expect(() => new VibeView({ apiKey: '' })).toThrow(/apiKey option must be a partner key/);
    expect(() => new VibeView({ accessToken: '' })).toThrow(
      /accessToken option must be an access token/,
    );
    expect(() => new VibeView({ publishCredential: '', partner: PTN })).toThrow(
      /publishCredential option must be a publish credential/,
    );
    // An undefined option beside a real credential stays allowed, as before.
    expect(new VibeView({ apiKey: KEY, accessToken: undefined }).toJSON().credential).toBe(
      'vvp_test_…(redacted)',
    );
    expect(new VibeView({}).toJSON().credential).toBe('(none)');
  });
});
