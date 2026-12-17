import type { VibeView } from '../src/index';
import { ORG } from './helpers';

/** Every operation of the API, the SDK method that sends it, and a call of it. */
export const METHODS: Record<string, [string, (c: VibeView) => Promise<unknown>]> = {
  get_current_partner: ['partner.retrieve', (c) => c.partner.retrieve()],
  get_contract: ['contract.retrieve', (c) => c.contract.retrieve()],
  list_accounts: ['accounts.list', (c) => c.accounts.list()],
  create_account: ['accounts.create', (c) => c.accounts.create({ external_ref: 'r' })],
  get_account: ['accounts.retrieve', (c) => c.accounts.retrieve(ORG)],
  update_account: ['accounts.update', (c) => c.accounts.update(ORG, {})],
  delete_account: ['accounts.del', (c) => c.accounts.del(ORG)],
  suspend_account: ['accounts.suspend', (c) => c.accounts.suspend(ORG)],
  resume_account: ['accounts.resume', (c) => c.accounts.resume(ORG)],
  add_extra_minutes: [
    'accounts.addExtraMinutes',
    (c) => c.accounts.addExtraMinutes(ORG, { streaming_minutes: 30 }),
  ],
  mint_access_token: [
    'accounts.tokens.create',
    (c) => c.accounts.tokens.create(ORG, { scopes: ['sessions:read'] }),
  ],
  revoke_access_token: ['accounts.tokens.revoke', (c) => c.accounts.tokens.revoke(ORG, 'atok_1')],
  list_partner_usage: ['partnerUsage.list', (c) => c.partnerUsage.list()],
  get_partner_usage_summary: [
    'partnerUsage.summary',
    (c) => c.partnerUsage.summary({ month: '2026-10' }),
  ],
  list_partner_invoices: ['invoices.list', (c) => c.invoices.list()],
  get_partner_invoice: ['invoices.retrieve', (c) => c.invoices.retrieve('cinv_1')],
  get_partner_invoice_accounts_csv: [
    'invoices.accountsCsv',
    (c) => c.invoices.accountsCsv('cinv_1'),
  ],
  list_partner_events: ['events.list', (c) => c.events.list()],
  list_webhook_endpoints: ['webhookEndpoints.list', (c) => c.webhookEndpoints.list()],
  get_webhook_endpoint: ['webhookEndpoints.retrieve', (c) => c.webhookEndpoints.retrieve('whe_1')],
  recover_webhook_endpoint: [
    'webhookEndpoints.recover',
    (c) => c.webhookEndpoints.recover('whe_1', { since: 1 }),
  ],
  list_webhook_deliveries: ['webhookDeliveries.list', (c) => c.webhookDeliveries.list()],
  get_webhook_delivery: [
    'webhookDeliveries.retrieve',
    (c) => c.webhookDeliveries.retrieve('evd_1'),
  ],
  retry_webhook_delivery: ['webhookDeliveries.retry', (c) => c.webhookDeliveries.retry('evd_1')],
  list_shares: ['shares.list', (c) => c.shares.list()],
  list_embed_keys: ['embedKeys.list', (c) => c.embedKeys.list()],
  publish_template_revision: [
    'templates.revisions.publish',
    (c) =>
      c.templates.revisions.publish('tpl_1', {
        manifest: { platforms: {} },
        source: new Uint8Array([1]),
      }),
  ],
  exchange_oidc_token: [
    'oidc.exchange',
    (c) => c.oidc.exchange({ template: 'tpl_1', token: 'eyJ.e30.c2ln' }),
  ],
  revoke_publisher_credential: ['oidc.revokeCredential', (c) => c.oidc.revokeCredential()],
  list_device_pools: ['devicePools.list', (c) => c.devicePools.list()],
  list_apps: ['apps.list', (c) => c.apps.list()],
  get_app: ['apps.retrieve', (c) => c.apps.retrieve('a_1')],
  register_app: [
    'apps.register',
    (c) => c.apps.register('k_1', 'android', { package_name: 'com.example.app', name: 'App' }),
  ],
  list_app_versions: ['apps.versions.list', (c) => c.apps.versions.list('a_1')],
  list_app_builds: ['apps.builds.list', (c) => c.apps.builds.list('a_1')],
  get_app_build: ['apps.builds.retrieve', (c) => c.apps.builds.retrieve('b_1')],
  delete_app_build: ['apps.builds.del', (c) => c.apps.builds.del('b_1')],
  delete_app: ['apps.del', (c) => c.apps.del('a_1')],
  list_app_embed_keys: ['appEmbedKeys.list', (c) => c.appEmbedKeys.list()],
  get_app_embed_key: ['appEmbedKeys.retrieve', (c) => c.appEmbedKeys.retrieve('ek_test_1')],
  create_app_embed_key: [
    'appEmbedKeys.create',
    (c) => c.appEmbedKeys.create({ name: 'n', app: 'a_1', allowed_domains: ['example.com'] }),
  ],
  update_app_embed_key: [
    'appEmbedKeys.update',
    (c) => c.appEmbedKeys.update('ek_test_1', { name: 'm' }),
  ],
  revoke_app_embed_key: ['appEmbedKeys.revoke', (c) => c.appEmbedKeys.revoke('ek_test_1')],
  rotate_app_embed_key_secret: [
    'appEmbedKeys.rotateSecret',
    (c) => c.appEmbedKeys.rotateSecret('ek_test_1'),
  ],
  upload_app: [
    'apps.upload',
    (c) => c.apps.upload({ file: new Uint8Array([80, 75, 3, 4]), filename: 'app.apk' }),
  ],
  upload_build: [
    'apps.uploadBuild',
    (c) => c.apps.uploadBuild('a_1', { file: new Uint8Array([80, 75, 3, 4]), filename: 'app.apk' }),
  ],
  set_app_version: [
    'apps.versions.set',
    (c) => c.apps.versions.set('a_1', 'android', { build_number: 1 }),
  ],
  list_account_usage: ['usage.list', (c) => c.usage.list()],
  list_sessions: ['sessions.list', (c) => c.sessions.list()],
  create_session: ['sessions.create', (c) => c.sessions.create({} as never)],
  get_session: ['sessions.retrieve', (c) => c.sessions.retrieve('s_1')],
  start_session: ['sessions.start', (c) => c.sessions.start('s_1')],
  stop_session: ['sessions.end', (c) => c.sessions.end('s_1')],
  touch_session_presence: ['sessions.keepAlive', (c) => c.sessions.keepAlive('s_1')],
  control_session: ['sessions.control', (c) => c.sessions.control('s_1', {} as never)],
  launch_app: ['sessions.launchApp', (c) => c.sessions.launchApp('s_1', {} as never)],
  install_build_into_session: [
    'sessions.install',
    (c) => c.sessions.install('s_1', { build: 'b_1' }),
  ],
  run_agent_tool: ['sessions.runAgentTool', (c) => c.sessions.runAgentTool('s_1', {} as never)],
  get_collab_status: ['sessions.collab.retrieve', (c) => c.sessions.collab.retrieve('s_1')],
  update_collab: [
    'sessions.collab.update',
    (c) => c.sessions.collab.update('s_1', { enabled: false }),
  ],
  list_play_keys: ['playKeys.list', (c) => c.playKeys.list()],
  add_play_key: ['playKeys.upload', (c) => c.playKeys.upload({ file: '{}' })],
  delete_play_key: ['playKeys.del', (c) => c.playKeys.del('playkey_1')],
  test_play_key: ['playKeys.check', (c) => c.playKeys.check('playkey_1')],
  list_asc_keys: ['appStoreKeys.list', (c) => c.appStoreKeys.list()],
  add_asc_key: [
    'appStoreKeys.upload',
    (c) => c.appStoreKeys.upload({ file: 'p8', issuer_id: 'i', key_id: 'k' }),
  ],
  delete_asc_key: ['appStoreKeys.del', (c) => c.appStoreKeys.del('asckey_1')],
  test_asc_key: ['appStoreKeys.check', (c) => c.appStoreKeys.check('asckey_1')],
  list_amazon_keys: ['amazonKeys.list', (c) => c.amazonKeys.list()],
  add_amazon_key: [
    'amazonKeys.upload',
    (c) => c.amazonKeys.upload({ client_id: 'cid', client_secret: 'cs' }),
  ],
  delete_amazon_key: ['amazonKeys.del', (c) => c.amazonKeys.del('amznkey_1')],
  test_amazon_key: ['amazonKeys.check', (c) => c.amazonKeys.check('amznkey_1')],
  list_builds: ['builds.list', (c) => c.builds.list()],
  get_build: ['builds.retrieve', (c) => c.builds.retrieve('b_1')],
  get_build_logs: ['builds.logs', (c) => c.builds.logs('b_1', { offset: 10 })],
  get_build_artifact: ['builds.downloadArtifact', (c) => c.builds.downloadArtifact('b_1')],
  cancel_build: ['builds.cancel', (c) => c.builds.cancel('b_1')],
  create_build_from_template: [
    'builds.createFromTemplate',
    (c) =>
      c.builds.createFromTemplate({
        app: 'app_1',
        source: { template: 'tpl_1', revision: 'rev_1' },
        env: { BRAND_ID: 'acme' },
      }),
  ],
  create_build_from_source: [
    'builds.createFromSource',
    (c) =>
      c.builds.createFromSource({
        source: new Uint8Array([31, 139, 8, 0]),
        app: 'app_1',
        command: './gradlew bundleRelease',
        artifact_path: 'app/build/outputs/bundle/release/app-release.aab',
        distribution: 'production',
      }),
  ],
  list_signing_credentials: ['signingCredentials.list', (c) => c.signingCredentials.list()],
  create_signing_credential: [
    'signingCredentials.upload',
    (c) =>
      c.signingCredentials.upload({
        file: new Uint8Array([1]),
        name: 'release',
        store_password: 'storepass1',
        key_password: 'keypass12',
        key_alias: 'upload',
      }),
  ],
  generate_signing_credential: [
    'signingCredentials.generate',
    (c) => c.signingCredentials.generate({ name: 'release' }),
  ],
  delete_signing_credential: [
    'signingCredentials.del',
    (c) => c.signingCredentials.del('sgc_0000000000000000'),
  ],
  verify_roku_key_again: [
    'signingCredentials.check',
    (c) => c.signingCredentials.check('sgc_0000000000000000'),
  ],
  list_build_env_vars: ['buildVariables.list', (c) => c.buildVariables.list()],
  create_build_env_var: [
    'buildVariables.set',
    (c) => c.buildVariables.set({ name: 'API_URL', value: 'x', visibility: 'plain' }),
  ],
  update_build_env_var: [
    'buildVariables.update',
    (c) => c.buildVariables.update('bvar_1', { value: 'x' }),
  ],
  delete_build_env_var: ['buildVariables.del', (c) => c.buildVariables.del('bvar_1')],
  create_submission: [
    'submissions.create',
    (c) => c.submissions.create({ build: 'b_1', track: 'internal', play_key: 'release' }),
  ],
  list_submissions: ['submissions.list', (c) => c.submissions.list()],
  get_submission: ['submissions.retrieve', (c) => c.submissions.retrieve('sub_1')],
  get_submission_log: ['submissions.log', (c) => c.submissions.log('sub_1', { offset: 10 })],
  check_submission: ['submissions.check', (c) => c.submissions.check('sub_1')],
  stop_submission: ['submissions.stop', (c) => c.submissions.stop('sub_1')],
  list_submission_beta_groups: [
    'submissions.listTestflightGroups',
    (c) => c.submissions.listTestflightGroups('sub_1'),
  ],
  add_submission_beta_groups: [
    'submissions.addTestflightGroups',
    (c) => c.submissions.addTestflightGroups('sub_1', { beta_groups: ['QA'] }),
  ],
  create_release_change: [
    'submissions.createReleaseChange',
    (c) =>
      c.submissions.createReleaseChange('sub_1', {
        release_status: 'inProgress',
        rollout: 0.2,
        expected_release_statuses: ['inProgress'],
      }),
  ],
  list_release_changes: [
    'submissions.listReleaseChanges',
    (c) => c.submissions.listReleaseChanges('sub_1'),
  ],
  get_release_change: [
    'submissions.retrieveReleaseChange',
    (c) => c.submissions.retrieveReleaseChange('sub_1', 'rlc_1'),
  ],
  promote_submission: [
    'submissions.promote',
    (c) =>
      c.submissions.promote('sub_1', {
        track: 'production',
        release_status: 'inProgress',
        rollout: 0.1,
        expected_source_release_statuses: ['completed'],
      }),
  ],
  get_app_testflight: ['testflight.retrieve', (c) => c.testflight.retrieve('app_1')],
  set_app_beta_test_information: [
    'testflight.setTestInformation',
    (c) => c.testflight.setTestInformation('app_1', { locale: 'en-US', description: 'Try it' }),
  ],
  set_app_beta_review_contact: [
    'testflight.setReviewContact',
    (c) => c.testflight.setReviewContact('app_1', { first_name: 'Ada' }),
  ],
  create_app_beta_group: [
    'testflight.createGroup',
    (c) => c.testflight.createGroup('app_1', { name: 'QA', internal: true }),
  ],
  set_app_export_compliance: [
    'testflight.setExportCompliance',
    (c) => c.testflight.setExportCompliance('app_1', { uses_non_exempt_encryption: false }),
  ],
};
