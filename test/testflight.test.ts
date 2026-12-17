import { describe, expect, it } from 'vitest';
import type {
  AppExportCompliance,
  BetaReviewContact,
  Submission,
  TestflightGroup,
} from '../src/index';
import { APIError } from '../src/index';
import { errorBody, fakeApi, ORG, testClient } from './helpers';

const submission: Submission = {
  object: 'submission',
  id: 'sub_4k2m9q7x1d',
  build: 'Rb4kT9wQxZ',
  app: 'Hq7tWc2xLp',
  store: 'app_store',
  track: 'testflight',
  status: 'running',
  state: 'distributing',
  failure_reason: null,
  error_summary: null,
  play_key: null,
  version_code: null,
  version_name: '1.4.2',
  asc_key: 'team',
  beta_groups: [{ name: 'QA', internal: true, state: 'pending' }],
  release_notes: null,
  release_notes_by_locale: null,
  release_notes_not_added: null,
  export_compliance: null,
  needs_action_reason: null,
  build_number: '42',
  store_status: null,
  promoted_from: null,
  created: 1764072000,
  finished: null,
  livemode: false,
  amazon_key: null,
  amazon_app_id: null,
};

describe('TestFlight after the upload', () => {
  it('checks a submission again and stops following one', async () => {
    const api = await fakeApi([
      { status: 202, body: submission },
      { status: 200, body: { ...submission, status: 'succeeded', state: 'stopped' } },
    ]);
    const { client } = testClient(api, { account: ORG });
    const checked = await client.submissions.check(submission.id, {
      uses_non_exempt_encryption: false,
    });
    expect(checked.status).toBe('running');
    const stopped = await client.submissions.stop(submission.id);
    expect(stopped.state).toBe('stopped');
    expect(api.seen[0]!.url.pathname).toBe(`/api/v1/submissions/${submission.id}/check`);
    expect(JSON.parse(api.seen[0]!.body)).toEqual({ uses_non_exempt_encryption: false });
    expect(api.seen[1]!.url.pathname).toBe(`/api/v1/submissions/${submission.id}/stop`);
    expect(api.seen[1]!.headers['vibeview-account']).toBe(ORG);
  });

  it('cancels a submission whose upload waits', async () => {
    const api = await fakeApi([
      {
        status: 200,
        body: { ...submission, status: 'cancelled', state: 'cancelled', finished: 1764072300 },
      },
    ]);
    const out = await testClient(api, { account: ORG }).client.submissions.stop(submission.id);
    expect(out.status).toBe('cancelled');
    expect(api.seen[0]!.url.pathname).toBe(`/api/v1/submissions/${submission.id}/stop`);
  });

  it('answers a submission not in a state for it with its status', async () => {
    const api = await fakeApi([
      {
        status: 409,
        body: errorBody('submission_state_conflict', 'not now', { status: 'succeeded' }),
      },
    ]);
    const err = await testClient(api, { account: ORG })
      .client.submissions.stop(submission.id)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(APIError);
    expect((err as APIError).code).toBe('submission_state_conflict');
  });

  it('lists a finished distribution groups and adds more by name with an Idempotency-Key', async () => {
    const api = await fakeApi([
      {
        status: 200,
        body: {
          object: 'list',
          data: [
            {
              object: 'testflight_group',
              name: 'QA',
              internal: true,
              all_builds: false,
              added: true,
            },
          ],
          has_more: false,
        },
      },
      { status: 200, body: submission },
    ]);
    const { client } = testClient(api, { account: ORG });
    const groups = await client.submissions.listTestflightGroups(submission.id);
    expect(groups.data[0]?.name).toBe('QA');
    await client.submissions.addTestflightGroups(submission.id, { beta_groups: ['QA'] });
    const seen = api.seen[1]!;
    expect(seen.method).toBe('POST');
    expect(seen.url.pathname).toBe(`/api/v1/submissions/${submission.id}/testflight/groups`);
    expect(JSON.parse(seen.body)).toEqual({ beta_groups: ['QA'] });
    expect(seen.headers['idempotency-key']).toMatch(/.+/);
  });
});

describe('testflight', () => {
  const contact: BetaReviewContact = {
    object: 'beta_review_contact',
    app: 'Hq7tWc2xLp',
    first_name: 'Ada',
    last_name: 'Lovelace',
    phone: '+37060000000',
    email: 'ada@example.com',
    notes: null,
    demo_account_required: true,
    demo_account_name: 'demo',
    demo_account_password_set: true,
    livemode: false,
  };

  it('sets the review contact with a write-only password and never gets it back', async () => {
    const api = await fakeApi([{ status: 200, body: contact }]);
    const out = await testClient(api, { account: ORG }).client.testflight.setReviewContact(
      'Hq7tWc2xLp',
      { demo_account_required: true, demo_account_name: 'demo', demo_account_password: 'pw' },
    );
    expect(out.demo_account_password_set).toBe(true);
    expect('demo_account_password' in out).toBe(false);
    const seen = api.seen[0]!;
    expect(seen.method).toBe('PUT');
    expect(seen.url.pathname).toBe('/api/v1/apps/Hq7tWc2xLp/testflight/review-contact');
  });

  it('creates a group with an Idempotency-Key and answers export compliance', async () => {
    const group: TestflightGroup = {
      object: 'testflight_group',
      app: 'Hq7tWc2xLp',
      name: 'QA',
      internal: true,
      all_builds: false,
      added: null,
      livemode: false,
    };
    const answer: AppExportCompliance = {
      object: 'app_export_compliance',
      app: 'Hq7tWc2xLp',
      uses_non_exempt_encryption: false,
      resumed_submissions: 1,
      livemode: false,
    };
    const api = await fakeApi([
      { status: 201, body: group },
      { status: 200, body: answer },
    ]);
    const { client } = testClient(api, { account: ORG });
    expect(
      (await client.testflight.createGroup('Hq7tWc2xLp', { name: 'QA', internal: true })).name,
    ).toBe('QA');
    expect(api.seen[0]!.headers['idempotency-key']).toMatch(/.+/);
    const saved = await client.testflight.setExportCompliance('Hq7tWc2xLp', {
      uses_non_exempt_encryption: false,
    });
    expect(saved.resumed_submissions).toBe(1);
    expect(api.seen[1]!.url.pathname).toBe('/api/v1/apps/Hq7tWc2xLp/export-compliance');
    expect(api.seen[1]!.headers['idempotency-key']).toBeUndefined();
  });
});
