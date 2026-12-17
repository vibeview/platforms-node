import { describe, expect, it } from 'vitest';
import type { Submission, SubmissionLog } from '../src/index';
import { errorBody, fakeApi, ORG, testClient } from './helpers';

const submission: Submission = {
  object: 'submission',
  id: 'sub_4k2m9q7x1d',
  build: 'Rb4kT9wQxZ',
  app: 'Hq7tWc2xLp',
  store: 'play',
  track: 'internal',
  status: 'succeeded',
  state: 'released',
  failure_reason: null,
  error_summary: null,
  play_key: 'release',
  version_code: 42,
  version_name: '1.4.2',
  asc_key: null,
  beta_groups: null,
  release_notes: null,
  release_notes_by_locale: null,
  release_notes_not_added: null,
  export_compliance: null,
  needs_action_reason: null,
  build_number: null,
  store_status: {
    state: 'available',
    store_value: 'RELEASE_LIFECYCLE_STATE_PUBLISHED',
    track: 'internal',
    release_status: 'completed',
    rollout: null,
    changed: 1764072400,
    checked: 1764072400,
    following: true,
  },
  promoted_from: null,
  created: 1764072000,
  finished: 1764072190,
  livemode: false,
  amazon_key: null,
  amazon_app_id: null,
};

describe('submissions', () => {
  it('lists the account submissions with the filters as query parameters', async () => {
    const api = await fakeApi([
      { status: 200, body: { object: 'list', data: [submission], has_more: false } },
    ]);
    const page = await testClient(api, { account: ORG }).client.submissions.list({
      build: 'Rb4kT9wQxZ',
      app: 'Hq7tWc2xLp',
      store_state: 'available',
      limit: 5,
    });
    expect(page.data[0]?.id).toBe(submission.id);
    expect(page.data[0]?.store_status?.state).toBe('available');
    const seen = api.seen[0]!;
    expect(seen.method).toBe('GET');
    expect(seen.url.pathname).toBe('/api/v1/submissions');
    expect(Object.fromEntries(seen.url.searchParams)).toEqual({
      build: 'Rb4kT9wQxZ',
      app: 'Hq7tWc2xLp',
      store_state: 'available',
      limit: '5',
    });
    expect(seen.headers['vibeview-account']).toBe(ORG);
  });

  it('retrieves one and reads its log from an offset', async () => {
    const log: SubmissionLog = {
      object: 'submission_log',
      submission: submission.id,
      content: 'tail',
      offset: 14,
      status: 'running',
      livemode: false,
    };
    const api = await fakeApi([
      { status: 200, body: submission },
      { status: 200, body: log },
    ]);
    const { client } = testClient(api, { account: ORG });
    expect((await client.submissions.retrieve(submission.id)).play_key).toBe('release');
    expect((await client.submissions.log(submission.id, { offset: 10 })).offset).toBe(14);
    expect(api.seen[0]!.url.pathname).toBe(`/api/v1/submissions/${submission.id}`);
    expect(api.seen[1]!.url.pathname).toBe(`/api/v1/submissions/${submission.id}/log`);
    expect(Object.fromEntries(api.seen[1]!.url.searchParams)).toEqual({ offset: '10' });
  });

  it('creates one with an Idempotency-Key and the body as given', async () => {
    const queued: Submission = {
      ...submission,
      status: 'queued',
      state: 'uploading',
      version_code: null,
      version_name: null,
      finished: null,
    };
    const api = await fakeApi([{ status: 201, body: queued }]);
    const out = await testClient(api, { account: ORG }).client.submissions.create({
      build: 'Rb4kT9wQxZ',
      track: 'internal',
      play_key: 'release',
      release_notes: 'Bug fixes',
    });
    expect(out.status).toBe('queued');
    const seen = api.seen[0]!;
    expect(seen.method).toBe('POST');
    expect(seen.url.pathname).toBe('/api/v1/submissions');
    expect(JSON.parse(seen.body)).toEqual({
      build: 'Rb4kT9wQxZ',
      track: 'internal',
      play_key: 'release',
      release_notes: 'Bug fixes',
    });
    expect(seen.headers['idempotency-key']).toMatch(/.+/);
    expect(seen.headers['vibeview-account']).toBe(ORG);
  });

  it('sends an iOS build to TestFlight with the App Store shape', async () => {
    const testflight: Submission = {
      ...submission,
      store: 'app_store',
      track: 'testflight',
      play_key: null,
      status: 'needs_action',
      state: 'needs_action',
      version_code: null,
      version_name: '2.0',
      asc_key: 'team',
      beta_groups: [{ name: 'QA', internal: true, state: 'pending' }],
      release_notes: 'Try the new checkout',
      export_compliance: { uses_non_exempt_encryption: false, source: 'submission' },
      needs_action_reason: 'apple_app_not_found',
      build_number: '17',
      finished: null,
    };
    const api = await fakeApi([{ status: 201, body: testflight }]);
    const out = await testClient(api, { account: ORG }).client.submissions.create({
      build: 'Rb4kT9wQxZ',
      store: 'app_store',
      asc_key: 'team',
      beta_groups: ['QA'],
      release_notes: 'Try the new checkout',
      uses_non_exempt_encryption: false,
    });
    expect(out.needs_action_reason).toBe('apple_app_not_found');
    expect(out.beta_groups?.[0]?.internal).toBe(true);
    expect(JSON.parse(api.seen[0]!.body)).toEqual({
      build: 'Rb4kT9wQxZ',
      store: 'app_store',
      asc_key: 'team',
      beta_groups: ['QA'],
      release_notes: 'Try the new checkout',
      uses_non_exempt_encryption: false,
    });
    expect(api.seen[0]!.headers['idempotency-key']).toMatch(/.+/);
  });

  it('sends notes in other languages beside the default one', async () => {
    const notes = { 'de-DE': 'Fehlerbehebungen', 'fr-FR': 'Corrections' };
    const queued: Submission = {
      ...submission,
      status: 'queued',
      state: 'uploading',
      release_notes: 'Bug fixes',
      release_notes_by_locale: notes,
      finished: null,
    };
    const api = await fakeApi([{ status: 201, body: queued }]);
    const out = await testClient(api, { account: ORG }).client.submissions.create({
      build: 'Rb4kT9wQxZ',
      track: 'internal',
      release_notes: 'Bug fixes',
      release_notes_by_locale: notes,
    });
    expect(out.release_notes_by_locale).toEqual(notes);
    expect(JSON.parse(api.seen[0]!.body)).toEqual({
      build: 'Rb4kT9wQxZ',
      track: 'internal',
      release_notes: 'Bug fixes',
      release_notes_by_locale: notes,
    });
  });

  it('sends an Android .apk to the Amazon Appstore with the Amazon shape', async () => {
    const amazon: Submission = {
      ...submission,
      store: 'amazon',
      track: 'amazon',
      play_key: null,
      status: 'queued',
      state: 'uploading',
      version_code: null,
      version_name: null,
      release_notes: 'Faster search',
      finished: null,
      amazon_key: 'fire',
      amazon_app_id: 'amzn1.devportal.mobileapp.0123456789abcdef0123456789abcdef',
    };
    const api = await fakeApi([{ status: 201, body: amazon }]);
    const out = await testClient(api, { account: ORG }).client.submissions.create({
      build: 'Rb4kT9wQxZ',
      store: 'amazon',
      amazon_key: 'fire',
      amazon_app_id: 'amzn1.devportal.mobileapp.0123456789abcdef0123456789abcdef',
      release_notes: 'Faster search',
    });
    expect(out.store).toBe('amazon');
    expect(out.amazon_key).toBe('fire');
    expect(JSON.parse(api.seen[0]!.body)).toEqual({
      build: 'Rb4kT9wQxZ',
      store: 'amazon',
      amazon_key: 'fire',
      amazon_app_id: 'amzn1.devportal.mobileapp.0123456789abcdef0123456789abcdef',
      release_notes: 'Faster search',
    });
    expect(api.seen[0]!.headers['idempotency-key']).toMatch(/.+/);
  });

  it('lists the Amazon failure reasons', async () => {
    const { SUBMISSION_FAILURE_REASONS } = await import('../src/index');
    for (const reason of [
      'amazon_app_not_found',
      'amazon_edit_in_progress',
      'amazon_binary_unsupported',
      'amazon_review_in_progress',
    ]) {
      expect(SUBMISSION_FAILURE_REASONS).toContain(reason);
    }
  });

  it('surfaces beta_group_not_found as a known code', async () => {
    const api = await fakeApi([
      {
        status: 422,
        body: errorBody(
          'beta_group_not_found',
          'beta_groups: the app has no TestFlight group named Nope in App Store Connect.',
          { field: 'beta_groups' },
        ),
      },
    ]);
    await expect(
      testClient(api, { account: ORG }).client.submissions.create({
        build: 'Rb4kT9wQxZ',
        store: 'app_store',
        beta_groups: ['Nope'],
      }),
    ).rejects.toMatchObject({ status: 422, code: 'beta_group_not_found' });
  });

  it('surfaces a test partner refused a track other than internal', async () => {
    const api = await fakeApi([
      {
        status: 403,
        body: errorBody(
          'submission_not_allowed_on_test',
          "An account of a test partner submits to Google Play's `internal` track only.",
        ),
      },
    ]);
    await expect(
      testClient(api, { account: ORG }).client.submissions.create({
        build: 'Rb4kT9wQxZ',
        track: 'production',
      }),
    ).rejects.toMatchObject({ status: 403, code: 'submission_not_allowed_on_test' });
  });

  it('surfaces submission_in_progress with the submission it names', async () => {
    const api = await fakeApi([
      {
        status: 409,
        body: errorBody(
          'submission_in_progress',
          'A submission of this build is already running: sub_4k2m9q7x1d.',
          { field: 'build', submission: 'sub_4k2m9q7x1d', status: 'running' },
        ),
      },
    ]);
    await expect(
      testClient(api, { account: ORG }).client.submissions.create({
        build: 'Rb4kT9wQxZ',
        track: 'internal',
      }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'submission_in_progress',
      error: { submission: 'sub_4k2m9q7x1d', status: 'running' },
    });
  });

  it('surfaces submission_not_found', async () => {
    const api = await fakeApi([
      {
        status: 404,
        body: errorBody('submission_not_found', 'No submission of this account has that id.'),
      },
    ]);
    await expect(
      testClient(api, { account: ORG }).client.submissions.retrieve('sub_nope'),
    ).rejects.toMatchObject({ status: 404, code: 'submission_not_found' });
  });
});
