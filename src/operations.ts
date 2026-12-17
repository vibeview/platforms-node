import type { operations } from './generated/api';

export type OperationId = keyof operations;

/**
 * How to send one operation of the API. test/coverage.test.ts checks every entry against
 * openapi.json: the method, the path, whether it takes `Idempotency-Key`, whether it acts
 * in an account (`VibeView-Account`), whether it pages with `starting_after`, whether
 * only a partner key may call it (`PartnerKey` and no `AccessToken`), whether a publish
 * credential may (`PublishCredential`) and whether it takes no credential at all (an empty
 * `security`).
 */
export interface Operation {
  readonly id: OperationId;
  readonly method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Relative to the base URL (`https://vibeview.io/api/v1`). */
  readonly path: string;
  readonly idempotencyKey: boolean;
  readonly account: boolean;
  readonly paginated: boolean;
  /** Only a partner key may call it (the routes under `/partners/{ptn}/`), never an access token. */
  readonly keyOnly: boolean;
  /** A publish credential (`vvtp_…`) may call it: a template revision's publish and its own revoke. */
  readonly publisher: boolean;
  /** Sent with no credential (the OIDC exchange: GitHub's token in the body is the credential). */
  readonly anonymous: boolean;
  /**
   * Safe to send again although it takes no key and is not a GET or DELETE (the API
   * documents repeating it as harmless).
   */
  readonly harmlessRepeat: boolean;
}

function op<K extends OperationId>(
  id: K,
  method: Operation['method'],
  path: string,
  flags: {
    idempotencyKey?: boolean;
    account?: boolean;
    paginated?: boolean;
    harmlessRepeat?: boolean;
    publisher?: 'also' | 'only';
    anonymous?: boolean;
  } = {},
): Operation & { id: K } {
  const anonymous = flags.anonymous ?? false;
  return {
    id,
    method,
    path,
    idempotencyKey: flags.idempotencyKey ?? false,
    account: flags.account ?? false,
    paginated: flags.paginated ?? false,
    keyOnly: path.startsWith('/partners/{ptn}') && !anonymous && flags.publisher !== 'only',
    publisher: flags.publisher !== undefined,
    anonymous,
    harmlessRepeat: flags.harmlessRepeat ?? false,
  };
}

const keyed = { idempotencyKey: true };
const inAccount = { account: true };

export const OPERATIONS = {
  get_current_partner: op('get_current_partner', 'GET', '/partners/me'),
  get_contract: op('get_contract', 'GET', '/partners/{ptn}/contract'),
  list_accounts: op('list_accounts', 'GET', '/partners/{ptn}/accounts', { paginated: true }),
  create_account: op('create_account', 'POST', '/partners/{ptn}/accounts', keyed),
  get_account: op('get_account', 'GET', '/partners/{ptn}/accounts/{org}'),
  update_account: op('update_account', 'PATCH', '/partners/{ptn}/accounts/{org}'),
  delete_account: op('delete_account', 'DELETE', '/partners/{ptn}/accounts/{org}'),
  suspend_account: op('suspend_account', 'POST', '/partners/{ptn}/accounts/{org}/suspend', keyed),
  resume_account: op('resume_account', 'POST', '/partners/{ptn}/accounts/{org}/resume', keyed),
  add_extra_minutes: op(
    'add_extra_minutes',
    'POST',
    '/partners/{ptn}/accounts/{org}/extra-minutes',
    keyed,
  ),
  mint_access_token: op(
    'mint_access_token',
    'POST',
    '/partners/{ptn}/accounts/{org}/tokens',
    keyed,
  ),
  revoke_access_token: op(
    'revoke_access_token',
    'DELETE',
    '/partners/{ptn}/accounts/{org}/tokens/{atok}',
  ),
  list_partner_usage: op('list_partner_usage', 'GET', '/partners/{ptn}/usage', {
    paginated: true,
  }),
  get_partner_usage_summary: op(
    'get_partner_usage_summary',
    'GET',
    '/partners/{ptn}/usage/summary',
  ),
  list_partner_invoices: op('list_partner_invoices', 'GET', '/partners/{ptn}/invoices', {
    paginated: true,
  }),
  get_partner_invoice: op('get_partner_invoice', 'GET', '/partners/{ptn}/invoices/{cinv}'),
  get_partner_invoice_accounts_csv: op(
    'get_partner_invoice_accounts_csv',
    'GET',
    '/partners/{ptn}/invoices/{cinv}/accounts.csv',
  ),
  list_partner_events: op('list_partner_events', 'GET', '/partners/{ptn}/events', {
    paginated: true,
  }),
  list_webhook_endpoints: op('list_webhook_endpoints', 'GET', '/partners/{ptn}/webhook-endpoints', {
    paginated: true,
  }),
  get_webhook_endpoint: op(
    'get_webhook_endpoint',
    'GET',
    '/partners/{ptn}/webhook-endpoints/{whe}',
  ),
  recover_webhook_endpoint: op(
    'recover_webhook_endpoint',
    'POST',
    '/partners/{ptn}/webhook-endpoints/{whe}/recover',
    keyed,
  ),
  list_webhook_deliveries: op(
    'list_webhook_deliveries',
    'GET',
    '/partners/{ptn}/webhook-deliveries',
    { paginated: true },
  ),
  get_webhook_delivery: op(
    'get_webhook_delivery',
    'GET',
    '/partners/{ptn}/webhook-deliveries/{evd}',
  ),
  retry_webhook_delivery: op(
    'retry_webhook_delivery',
    'POST',
    '/partners/{ptn}/webhook-deliveries/{evd}/retry',
    keyed,
  ),
  list_shares: op('list_shares', 'GET', '/partners/{ptn}/shares', { paginated: true }),
  list_embed_keys: op('list_embed_keys', 'GET', '/partners/{ptn}/embed-keys', { paginated: true }),
  // Publishing the same manifest and archive again answers the same revision (200).
  publish_template_revision: op(
    'publish_template_revision',
    'POST',
    '/partners/{ptn}/templates/{tpl}/revisions',
    { harmlessRepeat: true, publisher: 'also' },
  ),
  // Publishing from GitHub Actions: the exchange takes no credential (GitHub's OIDC token is in
  // its body, and is good once: never repeated), the revoke only the publish credential.
  exchange_oidc_token: op('exchange_oidc_token', 'POST', '/partners/{ptn}/oidc/exchange', {
    anonymous: true,
  }),
  revoke_publisher_credential: op(
    'revoke_publisher_credential',
    'DELETE',
    '/partners/{ptn}/oidc/credential',
    { publisher: 'only' },
  ),
  list_device_pools: op('list_device_pools', 'GET', '/devices/pools', inAccount),
  list_apps: op('list_apps', 'GET', '/apps/', { ...inAccount, paginated: true }),
  get_app: op('get_app', 'GET', '/apps/{app_id}', inAccount),
  register_app: op('register_app', 'PUT', '/apps/by-external-key/{key}/{platform}', {
    ...inAccount,
    ...keyed,
  }),
  list_app_versions: op('list_app_versions', 'GET', '/apps/{app_id}/versions', {
    ...inAccount,
    paginated: true,
  }),
  set_app_version: op('set_app_version', 'PUT', '/apps/{app_id}/versions/{platform}', inAccount),
  list_app_builds: op('list_app_builds', 'GET', '/app-builds', { ...inAccount, paginated: true }),
  get_app_build: op('get_app_build', 'GET', '/app-builds/{public_id}', inAccount),
  upload_app: op('upload_app', 'POST', '/apps/upload', { ...inAccount, ...keyed }),
  upload_build: op('upload_build', 'POST', '/apps/{app_id}/builds', { ...inAccount, ...keyed }),
  delete_app: op('delete_app', 'DELETE', '/apps/{app_id}', inAccount),
  delete_app_build: op('delete_app_build', 'DELETE', '/app-builds/{public_id}', inAccount),
  list_app_embed_keys: op('list_app_embed_keys', 'GET', '/app-embed-keys', {
    ...inAccount,
    paginated: true,
  }),
  get_app_embed_key: op('get_app_embed_key', 'GET', '/app-embed-keys/{ek}', inAccount),
  create_app_embed_key: op('create_app_embed_key', 'POST', '/app-embed-keys', {
    ...inAccount,
    ...keyed,
  }),
  update_app_embed_key: op('update_app_embed_key', 'PATCH', '/app-embed-keys/{ek}', inAccount),
  revoke_app_embed_key: op('revoke_app_embed_key', 'DELETE', '/app-embed-keys/{ek}', inAccount),
  rotate_app_embed_key_secret: op(
    'rotate_app_embed_key_secret',
    'POST',
    '/app-embed-keys/{ek}/rotate-secret',
    { ...inAccount, ...keyed },
  ),
  list_account_usage: op('list_account_usage', 'GET', '/usage', { ...inAccount, paginated: true }),
  list_sessions: op('list_sessions', 'GET', '/sessions/', { ...inAccount, paginated: true }),
  create_session: op('create_session', 'POST', '/sessions/', { ...inAccount, ...keyed }),
  get_session: op('get_session', 'GET', '/sessions/{session_id}', inAccount),
  start_session: op('start_session', 'POST', '/sessions/{session_id}/start', {
    ...inAccount,
    ...keyed,
  }),
  stop_session: op('stop_session', 'DELETE', '/sessions/{session_id}', inAccount),
  touch_session_presence: op(
    'touch_session_presence',
    'POST',
    '/sessions/{session_id}/presence',
    // "…/presence takes no key either; repeating it is harmless" (the errors page).
    { ...inAccount, harmlessRepeat: true },
  ),
  control_session: op('control_session', 'POST', '/sessions/{session_id}/control', inAccount),
  launch_app: op('launch_app', 'POST', '/sessions/{session_id}/launch-app', inAccount),
  install_build_into_session: op(
    'install_build_into_session',
    'POST',
    '/sessions/{session_id}/install',
    inAccount,
  ),
  run_agent_tool: op('run_agent_tool', 'POST', '/sessions/{session_id}/agent/tools', inAccount),
  get_collab_status: op('get_collab_status', 'GET', '/sessions/{session_id}/collab', inAccount),
  update_collab: op('update_collab', 'PUT', '/sessions/{session_id}/collab', {
    ...inAccount,
    ...keyed,
  }),
  list_play_keys: op('list_play_keys', 'GET', '/signing-credentials/play-keys', {
    ...inAccount,
    paginated: true,
  }),
  add_play_key: op('add_play_key', 'POST', '/signing-credentials/play-keys', {
    ...inAccount,
    ...keyed,
  }),
  delete_play_key: op(
    'delete_play_key',
    'DELETE',
    '/signing-credentials/play-keys/{public_id}',
    inAccount,
  ),
  test_play_key: op(
    'test_play_key',
    'POST',
    '/signing-credentials/play-keys/{public_id}/test',
    // "a store key check … changes nothing but the key's last_used_at, so repeating it is
    // harmless" (the errors page).
    { ...inAccount, harmlessRepeat: true },
  ),
  list_asc_keys: op('list_asc_keys', 'GET', '/signing-credentials/asc-keys', {
    ...inAccount,
    paginated: true,
  }),
  add_asc_key: op('add_asc_key', 'POST', '/signing-credentials/asc-keys', {
    ...inAccount,
    ...keyed,
  }),
  delete_asc_key: op(
    'delete_asc_key',
    'DELETE',
    '/signing-credentials/asc-keys/{public_id}',
    inAccount,
  ),
  test_asc_key: op(
    'test_asc_key',
    'POST',
    '/signing-credentials/asc-keys/{public_id}/test',
    // As the Google Play check: it changes nothing but the key's last_used_at.
    { ...inAccount, harmlessRepeat: true },
  ),
  list_amazon_keys: op('list_amazon_keys', 'GET', '/signing-credentials/amazon-keys', {
    ...inAccount,
    paginated: true,
  }),
  add_amazon_key: op('add_amazon_key', 'POST', '/signing-credentials/amazon-keys', {
    ...inAccount,
    ...keyed,
  }),
  delete_amazon_key: op(
    'delete_amazon_key',
    'DELETE',
    '/signing-credentials/amazon-keys/{public_id}',
    inAccount,
  ),
  test_amazon_key: op(
    'test_amazon_key',
    'POST',
    '/signing-credentials/amazon-keys/{public_id}/test',
    // As the other store key checks: it changes nothing but the key's last_used_at.
    { ...inAccount, harmlessRepeat: true },
  ),
  list_builds: op('list_builds', 'GET', '/builds/', { ...inAccount, paginated: true }),
  get_build: op('get_build', 'GET', '/builds/{public_id}', inAccount),
  create_build_from_template: op('create_build_from_template', 'POST', '/builds/from-template', {
    ...inAccount,
    ...keyed,
  }),
  create_build_from_source: op('create_build_from_source', 'POST', '/builds/from-source', {
    ...inAccount,
    ...keyed,
  }),
  get_build_logs: op('get_build_logs', 'GET', '/builds/{public_id}/logs', inAccount),
  get_build_artifact: op('get_build_artifact', 'GET', '/builds/{public_id}/artifact', inAccount),
  cancel_build: op(
    'cancel_build',
    'POST',
    '/builds/{public_id}/cancel',
    // "…/cancel on a build that is already cancelled returns it unchanged, so repeating it
    // is harmless" (the errors page).
    { ...inAccount, harmlessRepeat: true },
  ),
  list_submissions: op('list_submissions', 'GET', '/submissions', {
    ...inAccount,
    paginated: true,
  }),
  create_submission: op('create_submission', 'POST', '/submissions', { ...inAccount, ...keyed }),
  get_submission: op('get_submission', 'GET', '/submissions/{public_id}', inAccount),
  get_submission_log: op('get_submission_log', 'GET', '/submissions/{public_id}/log', inAccount),
  check_submission: op('check_submission', 'POST', '/submissions/{public_id}/check', inAccount),
  stop_submission: op('stop_submission', 'POST', '/submissions/{public_id}/stop', inAccount),
  list_submission_beta_groups: op(
    'list_submission_beta_groups',
    'GET',
    '/submissions/{public_id}/testflight/groups',
    inAccount,
  ),
  add_submission_beta_groups: op(
    'add_submission_beta_groups',
    'POST',
    '/submissions/{public_id}/testflight/groups',
    {
      ...inAccount,
      ...keyed,
    },
  ),
  create_release_change: op(
    'create_release_change',
    'POST',
    '/submissions/{public_id}/release-changes',
    { ...inAccount, ...keyed },
  ),
  list_release_changes: op(
    'list_release_changes',
    'GET',
    '/submissions/{public_id}/release-changes',
    {
      ...inAccount,
      paginated: true,
    },
  ),
  get_release_change: op(
    'get_release_change',
    'GET',
    '/submissions/{public_id}/release-changes/{rlc_id}',
    inAccount,
  ),
  promote_submission: op('promote_submission', 'POST', '/submissions/{public_id}/promote', {
    ...inAccount,
    ...keyed,
  }),
  // The app's TestFlight settings: PUTs the API documents as safe to repeat.
  set_app_export_compliance: op(
    'set_app_export_compliance',
    'PUT',
    '/apps/{app_id}/export-compliance',
    {
      ...inAccount,
      harmlessRepeat: true,
    },
  ),
  get_app_testflight: op('get_app_testflight', 'GET', '/apps/{app_id}/testflight', inAccount),
  set_app_beta_test_information: op(
    'set_app_beta_test_information',
    'PUT',
    '/apps/{app_id}/testflight/test-info',
    {
      ...inAccount,
      harmlessRepeat: true,
    },
  ),
  set_app_beta_review_contact: op(
    'set_app_beta_review_contact',
    'PUT',
    '/apps/{app_id}/testflight/review-contact',
    {
      ...inAccount,
      harmlessRepeat: true,
    },
  ),
  create_app_beta_group: op('create_app_beta_group', 'POST', '/apps/{app_id}/testflight/groups', {
    ...inAccount,
    ...keyed,
  }),
  list_signing_credentials: op('list_signing_credentials', 'GET', '/signing-credentials/', {
    ...inAccount,
    paginated: true,
  }),
  create_signing_credential: op('create_signing_credential', 'POST', '/signing-credentials/', {
    ...inAccount,
    ...keyed,
  }),
  generate_signing_credential: op(
    'generate_signing_credential',
    'POST',
    '/signing-credentials/generate',
    { ...inAccount, ...keyed },
  ),
  delete_signing_credential: op(
    'delete_signing_credential',
    'DELETE',
    '/signing-credentials/{cred_id}',
    inAccount,
  ),
  verify_roku_key_again: op(
    'verify_roku_key_again',
    'POST',
    '/signing-credentials/{cred_id}/verify',
    {
      ...inAccount,
      harmlessRepeat: true,
    },
  ),
  list_build_env_vars: op('list_build_env_vars', 'GET', '/build-env/', {
    ...inAccount,
    paginated: true,
  }),
  create_build_env_var: op('create_build_env_var', 'POST', '/build-env/', {
    ...inAccount,
    ...keyed,
  }),
  update_build_env_var: op('update_build_env_var', 'PATCH', '/build-env/{var_id}', inAccount),
  delete_build_env_var: op('delete_build_env_var', 'DELETE', '/build-env/{var_id}', inAccount),
} as const satisfies { [K in OperationId]: Operation & { id: K } };
