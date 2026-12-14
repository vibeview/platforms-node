import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { VibeView } from '../src/index';
import { OPERATIONS } from '../src/operations';
import { KEY, ORG, PTN } from './helpers';
import { METHODS } from './methods';

interface SnapshotOperation {
  operationId: string;
  parameters?: {
    in: string;
    name: string;
    schema?: { type?: string; anyOf?: { type?: string }[] };
  }[];
  security?: Record<string, unknown>[];
}
const document = JSON.parse(readFileSync(new URL('../openapi.json', import.meta.url), 'utf8')) as {
  paths: Record<string, Record<string, SnapshotOperation>>;
};
const PREFIX = '/api/v1';
const PUBLISH = 'vvtp_' + 'z'.repeat(38);

const snapshot = Object.entries(document.paths).flatMap(([path, methods]) =>
  Object.entries(methods).map(([method, operation]) => ({
    path,
    method: method.toUpperCase(),
    id: operation.operationId,
    params: operation.parameters ?? [],
    security: (operation.security ?? []).flatMap((s) => Object.keys(s)),
  })),
);

describe('every operation of the API has exactly one SDK method', () => {
  it('the table and the API list the same operations', () => {
    expect(Object.keys(METHODS).sort()).toEqual(snapshot.map((o) => o.id).sort());
    expect(Object.keys(OPERATIONS).sort()).toEqual(snapshot.map((o) => o.id).sort());
    const names = Object.values(METHODS).map(([name]) => name);
    expect(new Set(names).size).toBe(names.length);
  });

  it.each(snapshot)('$method $path ($id)', async (expected) => {
    const op = OPERATIONS[expected.id as keyof typeof OPERATIONS];
    expect(op.method).toBe(expected.method);
    expect(PREFIX + op.path).toBe(expected.path);
    const has = (where: string, name: string) =>
      expected.params.some((p) => p.in === where && p.name === name);
    expect(op.idempotencyKey).toBe(has('header', 'Idempotency-Key'));
    expect(op.account).toBe(has('header', 'VibeView-Account'));
    expect(op.paginated).toBe(has('query', 'starting_after'));
    // Only a partner key (never an access token) may call an operation that names PartnerKey
    // and not AccessToken; a publish credential one that names PublishCredential; an operation
    // with no scheme at all takes no credential (the OIDC exchange).
    expect(op.keyOnly).toBe(
      expected.security.includes('PartnerKey') && !expected.security.includes('AccessToken'),
    );
    expect(op.publisher).toBe(expected.security.includes('PublishCredential'));
    expect(op.anonymous).toBe(expected.security.length === 0);
    // Repeated although it takes no key: presence, a store key check, a build's cancel and a
    // template revision's publish
    // ("repeating it is harmless").
    expect(op.harmlessRepeat).toBe(
      [
        'touch_session_presence',
        'test_play_key',
        'test_asc_key',
        'test_amazon_key',
        'cancel_build',
        'verify_roku_key_again',
        'set_app_export_compliance',
        'set_app_beta_test_information',
        'set_app_beta_review_contact',
        'publish_template_revision',
      ].includes(expected.id),
    );

    const sent: { method: string; path: string }[] = [];
    const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      sent.push({ method: init?.method ?? 'GET', path: new URL(String(url)).pathname });
      return new Response(
        JSON.stringify({ object: 'list', id: 'x_1', data: [], has_more: false }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }) as typeof fetch;
    // Each operation through a client holding a credential that may make it.
    const client = new VibeView({
      ...(op.publisher && !op.keyOnly ? { publishCredential: PUBLISH } : { apiKey: KEY }),
      partner: PTN,
      ...(op.publisher && !op.keyOnly ? {} : { account: ORG }),
      baseUrl: 'https://api.example.test/api/v1',
      fetch: fakeFetch,
    });
    const entry = METHODS[expected.id];
    expect(entry).toBeDefined();
    await entry?.[1](client);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.method).toBe(expected.method);
    const pattern = new RegExp(
      '^' + expected.path.replace(/\{[^}]+\}/g, '[^/]+').replace(/\//g, '\\/') + '$',
    );
    expect(sent[0]?.path).toMatch(pattern);
  });
});

describe('query parameters', () => {
  it('the only list-typed query parameter is sessions.list status (sent repeated; see transport.test.ts)', () => {
    const lists = snapshot.flatMap((o) =>
      o.params
        .filter(
          (p) =>
            p.in === 'query' &&
            (p.schema?.type === 'array' || (p.schema?.anyOf ?? []).some((a) => a.type === 'array')),
        )
        .map((p) => `${o.id}.${p.name}`),
    );
    expect(lists).toEqual(['list_sessions.status']);
  });
});
