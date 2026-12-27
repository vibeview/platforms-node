// Calls that act in one account: with a partner key they need the client's account
// (`new VibeView({ account })` or `client.withAccount(account)`); an access token is
// bound to its account already.
import { mintWithRecovery, type OnAlreadyCreated } from '../idempotency';
import { OPERATIONS } from '../operations';
import type { PagePromise } from '../pagination';
import { ownTransport, type Transport } from '../transport';
import type {
  SessionRunAgentToolResult,
  APIResponse,
  App,
  AppBuild,
  AppBuildDeleted,
  AppBuildListParams,
  AppBuildUploadParams,
  AppDeleted,
  AppDeleteParams,
  AppEmbedKeyCreateParams,
  AppEmbedKeyListParams,
  AppEmbedKeyRotateSecretParams,
  AppEmbedKeyUpdateParams,
  AppFileParams,
  AppListParams,
  AppRegisterParams,
  AppUploadParams,
  AppVersion,
  AppVersionListParams,
  AppVersionSetParams,
  Build,
  BuildArtifactDownload,
  BuildCreateFromSourceParams,
  BuildCreateFromTemplateParams,
  BuildListParams,
  BuildLog,
  BuildLogParams,
  CollabCredential,
  CollabStatus,
  CollabUpdateParams,
  Device,
  EmbedKey,
  EmbedKeyRevoked,
  EmbedKeyWithSecret,
  List,
  RequestOptions,
  Session,
  SessionControlParams,
  SessionControlResult,
  SessionCreated,
  SessionCreateParams,
  SessionInstallParams,
  SessionLaunchAppParams,
  SessionLaunchAppResult,
  SessionListParams,
  SessionPresence,
  SessionRunAgentToolParams,
  PlayKeyUploadParams,
  AmazonKey,
  AmazonKeyListParams,
  AmazonKeyUploadParams,
  AppStoreKey,
  AppStoreKeyCheck,
  AppStoreKeyListParams,
  AppStoreKeyUploadParams,
  SigningCredential,
  SigningCredentialChangeParams,
  SigningCredentialDeleted,
  SigningCredentialGenerateParams,
  SigningCredentialListParams,
  SigningCredentialUploadParams,
  StoreKey,
  StoreKeyCheck,
  StoreKeyDeleted,
  StoreKeyListParams,
  Submission,
  SubmissionCreateParams,
  SubmissionListParams,
  SubmissionLog,
  SubmissionLogParams,
  SubmissionCheckParams,
  SubmissionGroupsAddParams,
  ReleaseChange,
  ReleaseChangeCreateParams,
  ReleaseChangeListParams,
  SubmissionPromoteParams,
  AppExportCompliance,
  AppTestflight,
  AppTestflightParams,
  BetaReviewContact,
  BetaReviewContactUpdateParams,
  ExportComplianceParams,
  TestflightGroup,
  TestflightGroupCreateParams,
  TestflightTestInformation,
  TestInformationUpdateParams,
  UsageList,
  UsageListParams,
  BuildVariable,
  BuildVariableDeleted,
  BuildVariableListParams,
  BuildVariableSetParams,
  BuildVariableUpdateParams,
  BuildVariableUploadParams,
} from '../types';
import { VibeViewError } from '../errors';

/** The devices a session can be started on. */
export class DevicePoolsResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /** Lists the device offerings, one per type, category, model and OS version. */
  list(options?: RequestOptions): PagePromise<List<Device>> {
    return this.#t.list(OPERATIONS.list_device_pools, { options });
  }
}

/** The build-number counters of one of the account's own apps (`builds:read` / `builds:write`). */
export class AppVersionsResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /**
   * Lists the app's counters, one per platform, by platform. An app the account does not own
   * (another account's, or one shared with your partner) is `404 app_not_found`.
   */
  list(
    app: string,
    params?: AppVersionListParams,
    options?: RequestOptions,
  ): PagePromise<List<AppVersion>> {
    return this.#t.list(OPERATIONS.list_app_versions, {
      path: { app_id: app },
      query: params,
      options,
    });
  }

  /**
   * Sets one counter: the app's next automatically numbered build on that platform gets
   * `build_number` plus one (0 starts it over). Never retried by the client: a repeat writes
   * the value again even when a build took a number in between, which would give that number
   * out twice. After a failure, read the counters before you set again.
   */
  set(
    app: string,
    platform: string,
    body: AppVersionSetParams,
    options?: RequestOptions,
  ): Promise<APIResponse<AppVersion>> {
    return this.#t.request(OPERATIONS.set_app_version, {
      path: { app_id: app, platform },
      body,
      options,
    });
  }
}

/**
 * The builds of the account's own apps (scope `apps:read`): the files a session can run, each
 * an upload or the file a cloud build of the account made. An app shared with your partner has
 * none here: its builds are your organization's.
 */
export class AppBuildsResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /**
   * Lists one of the account's own apps' builds, in the order they were first added, newest
   * first. An app the account does not
   * own (another account's, or one shared with your partner) is `404 app_not_found`.
   */
  list(
    app: string,
    params?: AppBuildListParams,
    options?: RequestOptions,
  ): PagePromise<List<AppBuild>> {
    return this.#t.list(OPERATIONS.list_app_builds, { query: { ...params, app }, options });
  }

  /** One build of the account's own apps; any other id is `404 app_build_not_found`. */
  retrieve(appBuild: string, options?: RequestOptions): Promise<APIResponse<AppBuild>> {
    return this.#t.request(OPERATIONS.get_app_build, { path: { public_id: appBuild }, options });
  }

  /**
   * Deletes one build of the account's own apps and its file (scope `apps:write`). The
   * account's live sessions running it end `app_unavailable` (each sends `session.ended`).
   * Any other id, or one already deleted, is `404 app_build_not_found`.
   */
  del(appBuild: string, options?: RequestOptions): Promise<APIResponse<AppBuildDeleted>> {
    return this.#t.request(OPERATIONS.delete_app_build, { path: { public_id: appBuild }, options });
  }
}

/**
 * The apps the account can start a session on (scope `apps:read`): its own, and the apps
 * your organization shares with your partner (`access: 'shared'`).
 */
export class AppsResource {
  readonly #t: Transport;
  readonly versions: AppVersionsResource;
  readonly builds: AppBuildsResource;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
    this.versions = new AppVersionsResource(transport);
    this.builds = new AppBuildsResource(transport);
  }

  /**
   * Lists the apps the account can use, newest first. With `external_app_key`, only the
   * account's own apps registered with that key (one per platform).
   */
  list(params?: AppListParams, options?: RequestOptions): PagePromise<List<App>> {
    return this.#t.list(OPERATIONS.list_apps, { query: params, options });
  }

  /** One app the account can use; any other id is `404 app_not_found`. */
  retrieve(app: string, options?: RequestOptions): Promise<APIResponse<App>> {
    return this.#t.request(OPERATIONS.get_app, { path: { app_id: app }, options });
  }

  /**
   * Registers an app of the account without uploading a binary (scope `apps:write`), so its
   * first build can be made in VibeView: `key` is your own id of the app, `platform` `android`,
   * `androidtv`, `ios`, `tvos`, `roku`, `tizen` or `webos` (`package_name` is the package name; on
   * `ios` and `tvos` the bundle id; on `tizen` and `webos` the app id of the app's package; on
   * `roku` a name you choose for the channel). A Roku, Samsung (`tizen`) or LG (`webos`) app needs
   * a contract that includes sessions on physical TVs (else `403 capability_disabled`); on `tizen`
   * and `webos` there is no `initial_build_number`. One app per key and platform: a repeat is that app with the new `name`
   * and `package_name` (the first registration answers 201, a repeat 200; read
   * `lastResponse.status`). The package can change only while the app has no stored binary (an
   * upload or a build's output), no build in progress and no successful production build;
   * otherwise `409 package_name_locked`. `initial_build_number` raises the app's build-number
   * counter so its next automatically numbered build gets at least that number. Without it,
   * numbering starts at 1: VibeView does not read the store's build numbers, so pass it for an
   * app already in the store.
   */
  register(
    key: string,
    platform: string,
    body: AppRegisterParams,
    options?: RequestOptions,
  ): Promise<APIResponse<App>> {
    return this.#t.request(OPERATIONS.register_app, {
      path: { key, platform },
      body,
      options,
    });
  }

  /**
   * Uploads a runnable build (scope `apps:write`): a new app, or a new build of the account's
   * app the binary names (by `external_app_key` when given, else by its package on its
   * platform). Answers the `AppBuild` (`201`; its `app` is the app's id); the same file
   * already stored answers that app build (`200`; read `lastResponse.status`). Accepted: an
   * Android or Android TV `.apk`, an iOS or Apple TV simulator build (a zipped `.app`), a Roku
   * channel `.zip`, a Samsung `.wgt` or an LG `.ipk` (these three need a contract that includes
   * sessions on physical TVs, else `403 capability_disabled`), at most 500 MB. Sent with an `Idempotency-Key`; `timeoutMs` defaults to 10 minutes here.
   */
  upload(params: AppUploadParams, options?: RequestOptions): Promise<APIResponse<AppBuild>> {
    const form = appFileForm(params);
    if (form instanceof VibeViewError) return Promise.reject(form);
    if (params.name !== undefined) form.append('name', params.name);
    if (params.external_app_key !== undefined)
      form.append('external_app_key', params.external_app_key);
    if (params.platform !== undefined) form.append('platform', params.platform);
    return this.#t.request(OPERATIONS.upload_app, { form, options: uploadOptions(options) });
  }

  /**
   * Uploads a new build of one of the account's own apps (scope `apps:write`); its package
   * must be the app's (`409 package_mismatch`). Answers the `AppBuild` (`201`, or `200` for
   * the same file and version already stored). Sent with an `Idempotency-Key`; `timeoutMs`
   * defaults to 10 minutes here.
   */
  uploadBuild(
    app: string,
    params: AppBuildUploadParams,
    options?: RequestOptions,
  ): Promise<APIResponse<AppBuild>> {
    const form = appFileForm(params);
    if (form instanceof VibeViewError) return Promise.reject(form);
    if (params.version !== undefined) form.append('version', params.version);
    return this.#t.request(OPERATIONS.upload_build, {
      path: { app_id: app },
      form,
      options: uploadOptions(options),
    });
  }

  /**
   * Deletes one of the account's own apps with its app builds and their files, build numbers,
   * build variables set on the app, saved store defaults and signing credentials (scope
   * `apps:write`). Its finished cloud builds keep their records and stored output, which
   * counts toward storage until retention. The account's live sessions on it end
   * `app_unavailable` (each sends `session.ended`). While a cloud build of the app is queued
   * or running, a submission of one of its builds has not finished, or an automatic
   * submission is still to be sent, `409 app_in_use`. A generated keystore
   * never exported is `409 signing_material_not_exported` unless
   * `confirm_signing_material_loss: true`. An app already deleted is `404 app_not_found`.
   */
  del(
    app: string,
    params?: AppDeleteParams,
    options?: RequestOptions,
  ): Promise<APIResponse<AppDeleted>> {
    return this.#t.request(OPERATIONS.delete_app, {
      path: { app_id: app },
      query: params,
      options,
    });
  }
}

/** How long `sessions.install` waits by default (the call can take up to about five and a half minutes). */
const INSTALL_TIMEOUT_MS = 7 * 60 * 1000;

/** How long `sessions.runAgentTool` waits by default: the server answers within 6 minutes. */
const AGENT_TOOL_TIMEOUT_MS = 6 * 60 * 1000;

/** How long an app upload may take by default (a build is up to 500 MB). */
const UPLOAD_TIMEOUT_MS = 10 * 60 * 1000;

/** `options` with the uploads' own default `timeoutMs` when the call sets none. */
function uploadOptions(options?: RequestOptions): RequestOptions {
  return { ...options, timeoutMs: options?.timeoutMs ?? UPLOAD_TIMEOUT_MS };
}

/** The form of an app upload's file and note, or the error a bad file or name is. */
function appFileForm(params: AppFileParams): FormData | VibeViewError {
  const file = params?.file;
  let blob: Blob;
  if (typeof Blob !== 'undefined' && file instanceof Blob) blob = file;
  else if (file instanceof Uint8Array) blob = new Blob([file]);
  else return new VibeViewError('The file option must be a Blob or a Uint8Array.');
  const own = (file as { name?: unknown }).name;
  const filename = params.filename ?? (typeof own === 'string' && own !== '' ? own : undefined);
  if (filename === undefined)
    return new VibeViewError(
      'Give the filename option (for example app.apk): its ending tells the kind of build.',
    );
  const form = new FormData();
  if (params.note !== undefined) form.append('note', params.note);
  form.append('file', blob, filename);
  return form;
}

/** The form of a build from a source, or the error a bad archive option is. */
function sourceForm(params: BuildCreateFromSourceParams): FormData | VibeViewError {
  const file = params?.source;
  let blob: Blob;
  if (typeof Blob !== 'undefined' && file instanceof Blob) blob = file;
  else if (file instanceof Uint8Array) blob = new Blob([file]);
  else return new VibeViewError('The source option must be a Blob or a Uint8Array.');
  const own = (file as { name?: unknown }).name;
  const filename =
    params.filename ?? (typeof own === 'string' && own !== '' ? own : 'source.tar.gz');
  const form = new FormData();
  form.append('app', params.app);
  form.append('command', params.command);
  form.append('artifact_path', params.artifact_path);
  form.append('distribution', params.distribution);
  if (params.node !== undefined) form.append('node', params.node);
  if (params.xcode !== undefined) form.append('xcode', params.xcode);
  if (params.profile !== undefined) form.append('profile', params.profile);
  if (params.auto_increment !== undefined)
    form.append('auto_increment', params.auto_increment ? 'true' : 'false');
  if (params.time_limit_s !== undefined) form.append('time_limit_s', String(params.time_limit_s));
  if (params.env !== undefined) form.append('env', JSON.stringify(params.env));
  if (params.submit !== undefined) form.append('submit', JSON.stringify(params.submit));
  form.append('source', blob, filename);
  return form;
}

/** The account's usage records (scope `usage:read`). */
export class UsageResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /** Lists the account's usage records, by day and unit. */
  list(params?: UsageListParams, options?: RequestOptions): PagePromise<UsageList> {
    return this.#t.list(OPERATIONS.list_account_usage, { query: params, options });
  }
}

/** Browser access to a session: collab credentials. */
export class CollabResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /** Whether collaboration is on and how many guests are connected. Never a credential. */
  retrieve(session: string, options?: RequestOptions): Promise<APIResponse<CollabStatus>> {
    return this.#t.request(OPERATIONS.get_collab_status, {
      path: { session_id: session },
      options,
    });
  }

  /**
   * Mints a collab credential (`enabled: true`) or revokes every credential of the session
   * (`enabled: false`). A repeat of a mint with the same key answers `409 already_created`,
   * which is thrown: recovering would disconnect every guest of the session.
   */
  update(
    session: string,
    body: CollabUpdateParams,
    options?: RequestOptions,
  ): Promise<APIResponse<CollabCredential>> {
    return this.#t.request(OPERATIONS.update_collab, {
      path: { session_id: session },
      body,
      options,
    });
  }
}

/** Sessions on a device, in the account. */
export class SessionsResource {
  readonly #t: Transport;
  readonly collab: CollabResource;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
    this.collab = new CollabResource(transport);
  }

  /**
   * Creates a session on the app named by `app` (required: without it the API answers
   * `422 invalid_request` with `field: "app"`). The session stays in its app: another app,
   * Home and the app switcher are not available on its device (`launchApp` of another app and
   * `control` of such a button answer `409 app_not_in_session`); `relaunch_app` and
   * `set_app_language` stay available.
   *
   * The session installs the app's newest build, or the one `build` names (a build id of the
   * app; the answer's `build` confirms the pin: `null` without one, or once that build is
   * deleted). A build that is not one
   * of the app's, has expired or cannot run on the offering is `422 invalid_request` with
   * `field: "build"`.
   *
   * `labels` tag the session. With `reuse: true` (needs a label) the account's live session
   * created here with exactly the same labels, app, build, `confined` and offering is returned
   * instead of a new one (`reused: true`); its `launch_params` are not applied again.
   */
  create(
    body: SessionCreateParams,
    options?: RequestOptions,
  ): Promise<APIResponse<SessionCreated>> {
    return this.#t.request(OPERATIONS.create_session, { body, options });
  }

  /** Lists the account's sessions, newest first. */
  list(params?: SessionListParams, options?: RequestOptions): PagePromise<List<Session>> {
    return this.#t.list(OPERATIONS.list_sessions, { query: params, options });
  }

  /** Reads a session. */
  retrieve(session: string, options?: RequestOptions): Promise<APIResponse<Session>> {
    return this.#t.request(OPERATIONS.get_session, { path: { session_id: session }, options });
  }

  /** Starts a created session on a device. */
  start(session: string, options?: RequestOptions): Promise<APIResponse<Session>> {
    return this.#t.request(OPERATIONS.start_session, { path: { session_id: session }, options });
  }

  /** Ends a session. Ending it twice is safe. */
  end(session: string, options?: RequestOptions): Promise<APIResponse<Session>> {
    return this.#t.request(OPERATIONS.stop_session, { path: { session_id: session }, options });
  }

  /** Holds the session for 60 seconds: call it every 15 seconds. */
  keepAlive(session: string, options?: RequestOptions): Promise<APIResponse<SessionPresence>> {
    return this.#t.request(OPERATIONS.touch_session_presence, {
      path: { session_id: session },
      options,
    });
  }

  /**
   * Sends input to the device. Not idempotent: never retried, a repeat is a second input. A
   * button or key that leaves the session's app answers `409 app_not_in_session`.
   */
  control(
    session: string,
    body: SessionControlParams,
    options?: RequestOptions,
  ): Promise<APIResponse<SessionControlResult>> {
    return this.#t.request(OPERATIONS.control_session, {
      path: { session_id: session },
      body,
      options,
    });
  }

  /**
   * Opens the session's app on the device. Not idempotent: never retried. Another app
   * answers `409 app_not_in_session`.
   */
  launchApp(
    session: string,
    body: SessionLaunchAppParams,
    options?: RequestOptions,
  ): Promise<APIResponse<SessionLaunchAppResult>> {
    return this.#t.request(OPERATIONS.launch_app, { path: { session_id: session }, body, options });
  }

  /**
   * Installs a build of the session's app into its device and opens it (the app restarts),
   * then answers the session: its `installed_build` is the build installed last. Only a build
   * of the session's own app, on every session (another is `409 app_not_in_session`); one
   * install at a time per session (`409 session_not_ready` while one runs). A failed install
   * (`422 install_failed`) leaves the session on its previous build when the device can still
   * show it, else the session ends; one that does not finish in time (`504 install_timeout`)
   * ends the session; one that could not reach the device (`503 device_unreachable`) leaves it
   * on its previous build. Not idempotent: never retried;
   * read the session's `installed_build` before you send it again. `timeoutMs` defaults to 7
   * minutes here (the call itself can take up to about five and a half).
   */
  install(
    session: string,
    body: SessionInstallParams,
    options?: RequestOptions,
  ): Promise<APIResponse<Session>> {
    return this.#t.request(OPERATIONS.install_build_into_session, {
      path: { session_id: session },
      body,
      options: { ...options, timeoutMs: options?.timeoutMs ?? INSTALL_TIMEOUT_MS },
    });
  }

  /**
   * Runs one agent tool on the device. Not idempotent: never retried. `timeoutMs` defaults to 6
   * minutes here: a `scroll_until_visible` down a long list, or typing a long text, can take a
   * few minutes. A failed action says in `reached_device` whether it can have acted; a call
   * the device did not answer throws `device_unreachable`, with `APIError.reachedDevice`.
   */
  runAgentTool(
    session: string,
    body: SessionRunAgentToolParams,
    options?: RequestOptions,
  ): Promise<APIResponse<SessionRunAgentToolResult>> {
    return this.#t.request(OPERATIONS.run_agent_tool, {
      path: { session_id: session },
      body,
      options: { ...options, timeoutMs: options?.timeoutMs ?? AGENT_TOOL_TIMEOUT_MS },
    });
  }
}

/**
 * The account's Google Play keys (scopes `store_keys:metadata` to list, `store_keys:write`
 * to upload, delete and check). The key file is never returned.
 */
export class PlayKeysResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /** Lists the account's Google Play keys, newest first. */
  list(params?: StoreKeyListParams, options?: RequestOptions): PagePromise<List<StoreKey>> {
    return this.#t.list(OPERATIONS.list_play_keys, { query: params, options });
  }

  /**
   * Uploads a service account's JSON key file under `name` (default `play`). An upload under
   * a name the account already has replaces that key's file (the same id, answered `200`); a
   * new name answers `201`. A file that is not a service account's JSON key, or is over
   * 256 KB, answers `422 store_key_invalid`.
   */
  upload(params: PlayKeyUploadParams, options?: RequestOptions): Promise<APIResponse<StoreKey>> {
    const file = params?.file;
    let blob: Blob;
    if (typeof Blob !== 'undefined' && file instanceof Blob) blob = file;
    else if (typeof file === 'string' || file instanceof Uint8Array)
      blob = new Blob([file], { type: 'application/json' });
    else
      return Promise.reject(
        new VibeViewError('The file option must be a Blob, a Uint8Array or a string.'),
      );
    const form = new FormData();
    if (params.name !== undefined) form.append('name', params.name);
    form.append('file', blob, 'service-account.json');
    return this.#t.request(OPERATIONS.add_play_key, { form, options });
  }

  /** Deletes one of the account's Google Play keys. */
  del(key: string, options?: RequestOptions): Promise<APIResponse<StoreKeyDeleted>> {
    return this.#t.request(OPERATIONS.delete_play_key, { path: { public_id: key }, options });
  }

  /** Signs in to Google Play with the key, now, and returns what Google answered. */
  check(key: string, options?: RequestOptions): Promise<APIResponse<StoreKeyCheck>> {
    return this.#t.request(OPERATIONS.test_play_key, { path: { public_id: key }, options });
  }
}

/**
 * The account's App Store Connect API keys (scopes `store_keys:metadata` to list,
 * `store_keys:write` to upload, delete and check). Team keys only. The key file is never
 * returned.
 */
export class AppStoreKeysResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /** Lists the account's App Store Connect keys, newest first. */
  list(params?: AppStoreKeyListParams, options?: RequestOptions): PagePromise<List<AppStoreKey>> {
    return this.#t.list(OPERATIONS.list_asc_keys, { query: params, options });
  }

  /**
   * Uploads a team's App Store Connect API key under `name` (default `team`), checked with
   * Apple first: nothing is saved unless Apple accepts it. An upload under a name the account
   * already has replaces that key (the same id, answered `200`); a new name answers `201`. A
   * file that is not a `.p8` key, or a key Apple refuses, answers `422 store_key_invalid`;
   * no usable answer from Apple answers `503 store_unavailable` (try again). Each upload that
   * reaches Apple counts toward the account's 10 store calls a minute, shared with key checks
   * (`429 rate_limited`, `limit` `store_key_checks`).
   */
  upload(
    params: AppStoreKeyUploadParams,
    options?: RequestOptions,
  ): Promise<APIResponse<AppStoreKey>> {
    const file = params?.file;
    let blob: Blob;
    if (typeof Blob !== 'undefined' && file instanceof Blob) blob = file;
    else if (typeof file === 'string' || file instanceof Uint8Array)
      blob = new Blob([file], { type: 'application/octet-stream' });
    else
      return Promise.reject(
        new VibeViewError('The file option must be a Blob, a Uint8Array or a string.'),
      );
    const form = new FormData();
    if (params.name !== undefined) form.append('name', params.name);
    form.append('issuer_id', params.issuer_id);
    form.append('key_id', params.key_id);
    form.append('file', blob, 'AuthKey.p8');
    return this.#t.request(OPERATIONS.add_asc_key, { form, options });
  }

  /** Deletes one of the account's App Store Connect keys. */
  del(key: string, options?: RequestOptions): Promise<APIResponse<StoreKeyDeleted>> {
    return this.#t.request(OPERATIONS.delete_asc_key, { path: { public_id: key }, options });
  }

  /**
   * Uses the key with Apple, now, and returns what Apple answered and, for an accepted key,
   * what Apple let it read (`capabilities`: the team's apps, TestFlight groups and
   * certificates; a read is not a write).
   */
  check(key: string, options?: RequestOptions): Promise<APIResponse<AppStoreKeyCheck>> {
    return this.#t.request(OPERATIONS.test_asc_key, { path: { public_id: key }, options });
  }
}

/**
 * The account's Amazon Appstore keys (scopes `store_keys:metadata` to list, `store_keys:write`
 * to upload, delete and check): a security profile's client ID and client secret. The client
 * secret is never returned.
 */
export class AmazonKeysResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /** Lists the account's Amazon Appstore keys, newest first. */
  list(params?: AmazonKeyListParams, options?: RequestOptions): PagePromise<List<AmazonKey>> {
    return this.#t.list(OPERATIONS.list_amazon_keys, { query: params, options });
  }

  /**
   * Uploads an Amazon security profile's client ID and client secret under `name` (default
   * `amazon`), checked with Amazon first: nothing is saved unless Amazon accepts them. An
   * upload under a name the account already has replaces that key (the same id, answered
   * `200`); a new name answers `201`. Credentials Amazon refuses answer
   * `422 store_key_invalid`; no usable answer from Amazon answers `503 store_unavailable`
   * (try again). Each upload that reaches Amazon counts toward the account's 10 store calls a
   * minute, shared with key checks (`429 rate_limited`, `limit` `store_key_checks`).
   */
  upload(params: AmazonKeyUploadParams, options?: RequestOptions): Promise<APIResponse<AmazonKey>> {
    return this.#t.request(OPERATIONS.add_amazon_key, { body: params, options });
  }

  /** Deletes one of the account's Amazon Appstore keys. */
  del(key: string, options?: RequestOptions): Promise<APIResponse<StoreKeyDeleted>> {
    return this.#t.request(OPERATIONS.delete_amazon_key, { path: { public_id: key }, options });
  }

  /** Signs in to Amazon with the key, now, and returns what Amazon answered. */
  check(key: string, options?: RequestOptions): Promise<APIResponse<StoreKeyCheck>> {
    return this.#t.request(OPERATIONS.test_amazon_key, { path: { public_id: key }, options });
  }
}

/** The file name in a `Content-Disposition` header (its `filename*` UTF-8 form first). */
export function dispositionFilename(header: string | undefined): string | null {
  if (header === undefined) return null;
  const extended = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (extended?.[1] !== undefined) {
    try {
      return decodeURIComponent(extended[1].trim());
    } catch {
      // A malformed form falls back to the plain one.
    }
  }
  return (
    /filename="([^"]*)"/i.exec(header)?.[1] ?? /filename=([^;]+)/i.exec(header)?.[1]?.trim() ?? null
  );
}

/** A `Content-Length` header as a number of bytes, or `null`. */
function contentLength(header: string | undefined): number | null {
  if (header === undefined || !/^\d+$/.test(header.trim())) return null;
  const n = Number(header);
  return Number.isSafeInteger(n) ? n : null;
}

/**
 * The account's builds: start one from a build template, read them, their logs and their
 * artifacts, and cancel one.
 */
export class BuildsResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /**
   * Queues a build of one of the account's own apps (`app`) from a revision of a build
   * template shared with you (`source`), and returns it, `queued`. `env` gives values for
   * names the revision declares, for this build only; they are never returned. Android,
   * Android TV, iOS and Apple TV apps build; an iOS or Apple TV build counts Mac build minutes
   * and needs a contract with Mac builds (`403 capability_disabled`). `submit` sends the build
   * to Google Play once it succeeds, or with `store: 'app_store'` an iOS or Apple TV build to
   * TestFlight (needs `submissions:write`). Sent with an `Idempotency-Key` (yours, or one the client makes), so a
   * retry never queues a second build.
   */
  createFromTemplate(
    params: BuildCreateFromTemplateParams,
    options?: RequestOptions,
  ): Promise<APIResponse<Build>> {
    return this.#t.request(OPERATIONS.create_build_from_template, { body: params, options });
  }

  /**
   * Queues a build of one of the account's own apps (`app`) from its own project, sent as
   * `source` (a gzip-compressed tar archive; the whole request at most 500 MB), and returns it, `queued`, its
   * `source` `{ type: 'upload' }`. `command` runs at the archive's top level and leaves its
   * file at `artifact_path`; `distribution` `production` is signed with the account's keystore
   * (an iOS or Apple TV app: its Apple distribution certificate), `simulator` becomes a new build
   * of the app. `xcode` picks the Xcode version of an iOS or Apple TV build, which counts Mac
   * build minutes and needs a contract with Mac builds (`403 capability_disabled`). The account's
   * and the app's variables apply, `env` adds values for this build only (never returned).
   * `submit` sends the build to Google Play once it succeeds, or with `store: 'app_store'` an
   * iOS or Apple TV build to TestFlight (needs `submissions:write`). The archive is removed once the build
   * ends. Sent with an `Idempotency-Key`, so a retry never queues a second build; `timeoutMs`
   * defaults to 10 minutes here.
   */
  createFromSource(
    params: BuildCreateFromSourceParams,
    options?: RequestOptions,
  ): Promise<APIResponse<Build>> {
    const form = sourceForm(params);
    if (form instanceof VibeViewError) return Promise.reject(form);
    return this.#t.request(OPERATIONS.create_build_from_source, {
      form,
      options: uploadOptions(options),
    });
  }

  /** Lists the account's builds, newest first (`app` and `status` filter them). */
  list(params?: BuildListParams, options?: RequestOptions): PagePromise<List<Build>> {
    return this.#t.list(OPERATIONS.list_builds, { query: params, options });
  }

  /** Retrieves one of the account's builds. */
  retrieve(build: string, options?: RequestOptions): Promise<APIResponse<Build>> {
    return this.#t.request(OPERATIONS.get_build, { path: { public_id: build }, options });
  }

  /**
   * Reads a build's log from `offset` (in characters; default 0), every secret value
   * masked. Read on from the answer's `offset` while its `status` is `queued` or `running`.
   */
  logs(
    build: string,
    params?: BuildLogParams,
    options?: RequestOptions,
  ): Promise<APIResponse<BuildLog>> {
    return this.#t.request(OPERATIONS.get_build_logs, {
      path: { public_id: build },
      query: params,
      options,
    });
  }

  /**
   * Downloads the file a successful production build made, as a stream: it resolves as soon
   * as the answer starts (`timeoutMs` bounds only that wait; the body then takes as long as
   * it needs), with its `size`, `contentType` and `filename`. Read `body` once, for example
   * piped to a file. The call's `signal` stops the stream. It is retried only before a
   * successful answer starts. A build still queued or running answers
   * `409 build_not_finished`; one with nothing to download `410 artifact_unavailable`.
   */
  async downloadArtifact(build: string, options?: RequestOptions): Promise<BuildArtifactDownload> {
    const { body, meta } = await this.#t.stream(OPERATIONS.get_build_artifact, {
      path: { public_id: build },
      options,
    });
    return {
      body,
      size: contentLength(meta.headers['content-length']),
      contentType: meta.headers['content-type'] ?? null,
      filename: dispositionFilename(meta.headers['content-disposition']),
      lastResponse: meta,
    };
  }

  /**
   * Cancels a queued or running build and returns it, `cancelled`. A build already
   * cancelled is returned unchanged; one that ended otherwise answers
   * `409 build_not_cancellable`.
   */
  cancel(build: string, options?: RequestOptions): Promise<APIResponse<Build>> {
    return this.#t.request(OPERATIONS.cancel_build, { path: { public_id: build }, options });
  }
}

/**
 * The account's store submissions: each one sends a build of the account to a store (Google
 * Play today). Scope `submissions:write` to send one, `submissions:read` to read them.
 */
export class SubmissionsResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /**
   * Sends one of the account's builds (`build`: a succeeded production Android or Android TV
   * build) to a Google Play `track`, uploaded with the account's own Google Play key (the one
   * named `play_key`, else its only key, or the one named `play`), and returns the
   * submission, `queued`. With `store: 'app_store'`, sends a succeeded production iOS or Apple
   * TV build to TestFlight instead: uploaded with the account's App Store Connect key (`asc_key`,
   * else its only key), to the TestFlight groups named in `beta_groups` (none: uploaded only),
   * with `release_notes` (What to Test) and `uses_non_exempt_encryption`. On either store,
   * `release_notes` is the note in the app's default language and `release_notes_by_locale`
   * adds the notes in other languages, by the store's language code. Sent with an
   * `Idempotency-Key` (yours, or one the client makes), so a retry never uploads twice. An
   * account of a test partner submits to Google Play's `internal` track and to internal
   * TestFlight groups only.
   */
  create(
    params: SubmissionCreateParams,
    options?: RequestOptions,
  ): Promise<APIResponse<Submission>> {
    return this.#t.request(OPERATIONS.create_submission, { body: params, options });
  }

  /** Lists the account's submissions, newest first (`build` and `app` filter them). */
  list(params?: SubmissionListParams, options?: RequestOptions): PagePromise<List<Submission>> {
    return this.#t.list(OPERATIONS.list_submissions, { query: params, options });
  }

  /** Retrieves one of the account's submissions. */
  retrieve(submission: string, options?: RequestOptions): Promise<APIResponse<Submission>> {
    return this.#t.request(OPERATIONS.get_submission, { path: { public_id: submission }, options });
  }

  /**
   * Reads a submission's log from `offset` (in characters; default 0). Read on from the
   * answer's `offset` while its `status` is `queued` or `running`.
   */
  log(
    submission: string,
    params?: SubmissionLogParams,
    options?: RequestOptions,
  ): Promise<APIResponse<SubmissionLog>> {
    return this.#t.request(OPERATIONS.get_submission_log, {
      path: { public_id: submission },
      query: params,
      options,
    });
  }

  /**
   * Check again: looks at a TestFlight submission again now, after the developer account fixed
   * what it waits for (a distribution goes on; a waiting upload is tried again). Answers `202`
   * with the submission; follow its `status`. At most once every 30 seconds per submission. A
   * submission not in a state for it answers `409 submission_state_conflict`.
   */
  check(
    submission: string,
    params?: SubmissionCheckParams,
    options?: RequestOptions,
  ): Promise<APIResponse<Submission>> {
    return this.#t.request(OPERATIONS.check_submission, {
      path: { public_id: submission },
      body: params ?? {},
      options,
    });
  }

  /**
   * Stop: cancels a TestFlight submission whose upload still waits (`status` `cancelled`, the
   * build can be sent again); past the upload, VibeView stops following the distribution
   * (`state` `stopped`). Apple is told nothing; an uploaded build stays in TestFlight.
   */
  stop(submission: string, options?: RequestOptions): Promise<APIResponse<Submission>> {
    return this.#t.request(OPERATIONS.stop_submission, {
      path: { public_id: submission },
      body: {},
      options,
    });
  }

  /** The TestFlight groups of a finished distribution's app, by name, each `added` or not. */
  listTestflightGroups(
    submission: string,
    options?: RequestOptions,
  ): Promise<APIResponse<List<TestflightGroup>>> {
    return this.#t.request(OPERATIONS.list_submission_beta_groups, {
      path: { public_id: submission },
      options,
    });
  }

  /**
   * Sends a build whose TestFlight distribution finished to more of the app's groups (by name),
   * or sets new What to Test notes, without uploading it again. Only the languages sent change
   * (`release_notes`, `release_notes_by_locale`); a language sent earlier for this submission is
   * written again with the text last sent, and one never sent for it is never touched. Sent with
   * an `Idempotency-Key`. An account of a test partner sends to internal groups only.
   */
  addTestflightGroups(
    submission: string,
    params: SubmissionGroupsAddParams,
    options?: RequestOptions,
  ): Promise<APIResponse<Submission>> {
    return this.#t.request(OPERATIONS.add_submission_beta_groups, {
      path: { public_id: submission },
      body: params,
      options,
    });
  }

  /**
   * Changes a Google Play submission's release on its track, without uploading again: start a
   * staged rollout from a draft, raise or lower it, halt it, resume it or complete it
   * (`release_status` `inProgress` with `rollout`, `halted` or `completed`). Answers `202` with
   * the `release_change`, `queued`; it ends with `release_change.succeeded` or
   * `release_change.failed`. `expected_release_statuses` (required, one or more) are the statuses
   * the release may have: if Google Play shows another, nothing is changed and the change's
   * `previous` says what it has. Sent with an `Idempotency-Key`. While another change of the submission is queued
   * or running: `409 release_change_in_progress`.
   */
  createReleaseChange(
    submission: string,
    params: ReleaseChangeCreateParams,
    options?: RequestOptions,
  ): Promise<APIResponse<ReleaseChange>> {
    return this.#t.request(OPERATIONS.create_release_change, {
      path: { public_id: submission },
      body: params,
      options,
    });
  }

  /** Lists a Google Play submission's release changes, newest first. */
  listReleaseChanges(
    submission: string,
    params?: ReleaseChangeListParams,
    options?: RequestOptions,
  ): PagePromise<List<ReleaseChange>> {
    return this.#t.list(OPERATIONS.list_release_changes, {
      path: { public_id: submission },
      query: params,
      options,
    });
  }

  /**
   * Promotes a Google Play submission's version to another track of the app (`track`, with its
   * `release_status`, and `rollout` for a staged rollout), without uploading anything. Answers
   * `202` with a new submission, `queued`, whose `promoted_from` is this one; it ends with
   * `submission.succeeded` or `submission.failed`. The release on the source track is left as it
   * is. `expected_source_release_statuses` (required, one or more) are the statuses the source
   * release may have: if Google Play shows another, nothing is changed. Without `release_notes`
   * the source release's notes are copied. Sent with an `Idempotency-Key`. While the build has
   * another submission queued or running: `409 submission_in_progress`.
   */
  promote(
    submission: string,
    params: SubmissionPromoteParams,
    options?: RequestOptions,
  ): Promise<APIResponse<Submission>> {
    return this.#t.request(OPERATIONS.promote_submission, {
      path: { public_id: submission },
      body: params,
      options,
    });
  }

  /** Retrieves one release change of a Google Play submission. */
  retrieveReleaseChange(
    submission: string,
    releaseChange: string,
    options?: RequestOptions,
  ): Promise<APIResponse<ReleaseChange>> {
    return this.#t.request(OPERATIONS.get_release_change, {
      path: { public_id: submission, rlc_id: releaseChange },
      options,
    });
  }
}

/**
 * An app's TestFlight settings in App Store Connect (scopes `submissions:read` to read,
 * `submissions:write` to change): the export-compliance answer, test information per language,
 * the Beta App Review contact and groups. Each call that reaches App Store Connect counts toward
 * the account's 10 store calls a minute.
 */
export class TestflightResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /** Reads an app's TestFlight details (never the review sign-in password). */
  retrieve(
    app: string,
    params?: AppTestflightParams,
    options?: RequestOptions,
  ): Promise<APIResponse<AppTestflight>> {
    return this.#t.request(OPERATIONS.get_app_testflight, {
      path: { app_id: app },
      query: params,
      options,
    });
  }

  /** Sets one language's test information; only the members sent change. */
  setTestInformation(
    app: string,
    params: TestInformationUpdateParams,
    options?: RequestOptions,
  ): Promise<APIResponse<TestflightTestInformation>> {
    return this.#t.request(OPERATIONS.set_app_beta_test_information, {
      path: { app_id: app },
      body: params,
      options,
    });
  }

  /**
   * Sets the Beta App Review contact and sign-in account. `demo_account_password` is sent to
   * Apple and never returned (`demo_account_password_set` says whether Apple has one).
   */
  setReviewContact(
    app: string,
    params: BetaReviewContactUpdateParams,
    options?: RequestOptions,
  ): Promise<APIResponse<BetaReviewContact>> {
    return this.#t.request(OPERATIONS.set_app_beta_review_contact, {
      path: { app_id: app },
      body: params,
      options,
    });
  }

  /**
   * Creates a TestFlight group of the app. Sent with an `Idempotency-Key`. An account of a test
   * partner creates internal groups only.
   */
  createGroup(
    app: string,
    params: TestflightGroupCreateParams,
    options?: RequestOptions,
  ): Promise<APIResponse<TestflightGroup>> {
    return this.#t.request(OPERATIONS.create_app_beta_group, {
      path: { app_id: app },
      body: params,
      options,
    });
  }

  /**
   * Saves the app's export-compliance answer; its submissions waiting on it go on. Asks Apple
   * nothing.
   */
  setExportCompliance(
    app: string,
    params: ExportComplianceParams,
    options?: RequestOptions,
  ): Promise<APIResponse<AppExportCompliance>> {
    return this.#t.request(OPERATIONS.set_app_export_compliance, {
      path: { app_id: app },
      body: params,
      options,
    });
  }
}

/** A file option as a `Blob`: a `Blob` (a `File`) as is, bytes wrapped; anything else undefined. */
function asBlob(file: unknown): Blob | undefined {
  if (typeof Blob !== 'undefined' && file instanceof Blob) return file;
  if (file instanceof Uint8Array) return new Blob([file], { type: 'application/octet-stream' });
  return undefined;
}

/**
 * How long `signingCredentials.generate` waits by default: an Apple certificate's generate asks
 * App Store Connect several times and takes about 48 seconds at worst.
 */
const GENERATE_TIMEOUT_MS = 60 * 1000;

/**
 * The account's signing credentials (scopes `signing:metadata` to list, `signing:write` to
 * upload, generate and delete): Android upload keystores, Apple distribution certificates
 * with their App Store profiles, Samsung certificates and Roku keys. A file or a password is
 * never returned.
 */
export class SigningCredentialsResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /** Lists the account's signing credentials, newest first. */
  list(
    params?: SigningCredentialListParams,
    options?: RequestOptions,
  ): PagePromise<List<SigningCredential>> {
    return this.#t.list(OPERATIONS.list_signing_credentials, { query: params, options });
  }

  /**
   * Uploads a signing credential under `name`: an Android upload keystore and its passwords,
   * for one of the account's own Android or Android TV apps (`app`) or for every app of the
   * account; or an Apple distribution certificate (`file`, a .p12 with its private key), its
   * `p12_password` and the app's App Store profile (`profile`), for one of the account's iOS or
   * tvOS apps (`app`, required); a Samsung certificate (`file`, the author .p12, with
   * `author_password`; `distributor`, the distributor .p12, with `distributor_password`); or a
   * Roku key (`file`, the signed package Roku's genkey made, with its `password`), each for one
   * of the account's Samsung TV or Roku apps or for all of them. VibeView then checks a Roku key
   * on a Roku (the credential's `verification`; `check` checks it again). Samsung certificates and Roku
   * keys need a contract with the Roku, Samsung and LG TVs (`403 capability_disabled`). The
   * app's platform decides the kind. An upload under a name the
   * scope already has replaces that credential of the same kind (the same id, answered `200`);
   * a new name answers `201`. A refused password or file answers `422
   * signing_credential_invalid` with `field` naming the member.
   */
  upload(
    params: SigningCredentialUploadParams,
    options?: RequestOptions,
  ): Promise<APIResponse<SigningCredential>> {
    const blob = asBlob(params?.file);
    if (blob === undefined)
      return Promise.reject(new VibeViewError('The file option must be a Blob or a Uint8Array.'));
    const profile = params.profile === undefined ? undefined : asBlob(params.profile);
    if (params.profile !== undefined && profile === undefined)
      return Promise.reject(
        new VibeViewError('The profile option must be a Blob or a Uint8Array.'),
      );
    const distributor = params.distributor === undefined ? undefined : asBlob(params.distributor);
    if (params.distributor !== undefined && distributor === undefined)
      return Promise.reject(
        new VibeViewError('The distributor option must be a Blob or a Uint8Array.'),
      );
    const form = new FormData();
    form.append('name', params.name);
    for (const member of [
      'app',
      'kind',
      'store_password',
      'key_password',
      'key_alias',
      'p12_password',
      'author_password',
      'distributor_password',
      'password',
    ] as const) {
      const value = params[member];
      if (value !== undefined && value !== null) form.append(member, value);
    }
    const sent = (value: unknown) => value !== undefined && value !== null;
    const filename = sent(params.p12_password)
      ? 'certificate.p12'
      : sent(params.author_password)
        ? 'author.p12'
        : sent(params.password)
          ? 'roku-key.pkg'
          : 'upload-keystore.p12';
    form.append('file', blob, filename);
    if (profile !== undefined) form.append('profile', profile, 'profile.mobileprovision');
    if (distributor !== undefined) form.append('distributor', distributor, 'distributor.p12');
    const query =
      params.confirm_signing_material_loss === undefined
        ? undefined
        : { confirm_signing_material_loss: params.confirm_signing_material_loss };
    return this.#t.request(OPERATIONS.create_signing_credential, { form, query, options });
  }

  /**
   * VibeView makes a new signing credential for the account: an Android upload keystore, or,
   * for an iOS or tvOS app, an Apple distribution certificate and App Store profile made in
   * the customer's Apple team with the account's App Store Connect key (`asc_key`, its name;
   * omitted, the account's only key; this needs `store_keys:write` as well as `signing:write`).
   * The answer is its metadata only: the files and passwords
   * are never returned to your server. A name the scope already has answers `409
   * signing_credential_exists` (not retried); while another request is creating that name,
   * `409 signing_credential_busy` is retried after `Retry-After`. An Apple generate reaches
   * Apple: a team at Apple's certificate limit answers `409 apple_certificate_limit`, no usable
   * answer `503 store_unavailable` (retried), and while another generate makes the team's
   * certificate `409 signing_credential_busy` (retried). The client sends an `Idempotency-Key`,
   * so a retry never makes a second credential. `timeoutMs` defaults to 60 seconds here.
   */
  generate(
    params: SigningCredentialGenerateParams,
    options?: RequestOptions,
  ): Promise<APIResponse<SigningCredential>> {
    return this.#t.request(OPERATIONS.generate_signing_credential, {
      body: params,
      options: { ...options, timeoutMs: options?.timeoutMs ?? GENERATE_TIMEOUT_MS },
    });
  }

  /**
   * Deletes one of the account's signing credentials. With `revoke_certificate: true`, an Apple
   * certificate VibeView generated (never exported, held by no other credential) is first
   * revoked in the customer's Apple team (this needs `store_keys:write` too); if Apple does not
   * answer, nothing is deleted.
   */
  del(
    credential: string,
    params?: SigningCredentialChangeParams,
    options?: RequestOptions,
  ): Promise<APIResponse<SigningCredentialDeleted>> {
    return this.#t.request(OPERATIONS.delete_signing_credential, {
      path: { cred_id: credential },
      query: params,
      options,
    });
  }

  /**
   * Checks one of the account's Roku keys again, on a Roku: the answer has `verification`
   * `verifying`, which then becomes `verified` or `invalid`. Only an `unverified` or `invalid`
   * key is checked; a `verifying` or `verified` one is answered as it is and checks nothing, so
   * repeating it is harmless (a repeat never queues a second check).
   */
  check(credential: string, options?: RequestOptions): Promise<APIResponse<SigningCredential>> {
    return this.#t.request(OPERATIONS.verify_roku_key_again, {
      path: { cred_id: credential },
      options,
    });
  }
}

/**
 * The account's build variables (scopes `builds:read` to list, `builds:write` to set, edit
 * and delete). A value is never returned, and neither is a `secret`'s hint.
 */
export class BuildVariablesResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /** Lists the account's build variables, newest first; with `app`, only that app's. */
  list(
    params?: BuildVariableListParams,
    options?: RequestOptions,
  ): PagePromise<List<BuildVariable>> {
    return this.#t.list(OPERATIONS.list_build_env_vars, { query: params, options });
  }

  /**
   * Sets a variable's value by name and scope (the account, or `app`; every profile, or
   * `profile`). A name the scope already has is replaced (the same id, answered `200`); a
   * new name answers `201`.
   */
  set(
    params: BuildVariableSetParams,
    options?: RequestOptions,
  ): Promise<APIResponse<BuildVariable>> {
    return this.#t.request(OPERATIONS.create_build_env_var, { body: params, options });
  }

  /**
   * Sets a file variable by name and scope, sent as `multipart/form-data`: at most 64 KB for
   * a variable of the whole account, 5 MB for one set on an app.
   */
  upload(
    params: BuildVariableUploadParams,
    options?: RequestOptions,
  ): Promise<APIResponse<BuildVariable>> {
    const file = params?.file;
    let blob: Blob;
    if (typeof Blob !== 'undefined' && file instanceof Blob) blob = file;
    else if (typeof file === 'string' || file instanceof Uint8Array) blob = new Blob([file]);
    else
      return Promise.reject(
        new VibeViewError('The file option must be a Blob, a Uint8Array or a string.'),
      );
    const ownName = typeof File !== 'undefined' && file instanceof File ? file.name : undefined;
    const form = new FormData();
    form.append('name', params.name);
    form.append('visibility', params.visibility);
    if (params.app !== undefined) form.append('app', params.app);
    if (params.profile !== undefined) form.append('profile', params.profile);
    form.append('file', blob, params.filename ?? ownName ?? params.name);
    return this.#t.request(OPERATIONS.create_build_env_var, { form, options });
  }

  /** Changes a variable's value and/or visibility (a file cannot be edited). */
  update(
    variable: string,
    params: BuildVariableUpdateParams,
    options?: RequestOptions,
  ): Promise<APIResponse<BuildVariable>> {
    return this.#t.request(OPERATIONS.update_build_env_var, {
      path: { var_id: variable },
      body: params,
      options,
    });
  }

  /** Deletes one of the account's build variables. */
  del(variable: string, options?: RequestOptions): Promise<APIResponse<BuildVariableDeleted>> {
    return this.#t.request(OPERATIONS.delete_build_env_var, {
      path: { var_id: variable },
      options,
    });
  }
}

/** Options of `appEmbedKeys.create`. */
export interface AppEmbedKeyCreateOptions extends RequestOptions {
  /**
   * When the client made the `Idempotency-Key` (you passed none) and a retry of this call
   * answers `409 already_created` (the API made the key but the answer to an earlier attempt
   * was lost, so nobody holds its visitor secret): `"recover"` (the default) revokes that key
   * and creates a new one with a new `Idempotency-Key`; `"throw"` throws the `APIError`.
   *
   * With your own `idempotencyKey`, a `409 already_created` is always thrown: another call
   * may hold that key's secret. Its `error.id` names the key; rotate its secret, or revoke it
   * and create another.
   */
  onAlreadyCreated?: OnAlreadyCreated;
}

/**
 * The embed keys of the account's own apps (scopes `embed:read` to list and read,
 * `embed:write` to create, change, revoke and rotate). Every session a key starts needs a
 * visitor token signed with its visitor secret whose `account` is this account
 * (`signVisitorToken`). The secret is answered by `create` and `rotateSecret` only: no read
 * returns it. Keys on the apps your organization shares with your partner are `embedKeys`.
 */
export class AppEmbedKeysResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /** Lists the account's live embed keys, newest first; with `app`, only that app's. */
  list(params?: AppEmbedKeyListParams, options?: RequestOptions): PagePromise<List<EmbedKey>> {
    return this.#t.list(OPERATIONS.list_app_embed_keys, { query: params, options });
  }

  /** One live embed key of the account's own apps; any other id is `404 embed_key_not_found`. */
  retrieve(key: string, options?: RequestOptions): Promise<APIResponse<EmbedKey>> {
    return this.#t.request(OPERATIONS.get_app_embed_key, { path: { ek: key }, options });
  }

  /**
   * Creates an embed key on one of the account's own apps (`app`; any other app is
   * `404 app_not_found`). The answer carries the key's visitor `secret`, shown this once:
   * store it on your server. `allowed_domains` count with every other embed key of your
   * partner against your contract (`422 limit_above_contract`).
   */
  create(
    body: AppEmbedKeyCreateParams,
    options: AppEmbedKeyCreateOptions = {},
  ): Promise<APIResponse<EmbedKeyWithSecret>> {
    const { onAlreadyCreated = 'recover', ...request } = options;
    if (onAlreadyCreated !== 'recover' && onAlreadyCreated !== 'throw') {
      throw new VibeViewError('The onAlreadyCreated option must be "recover" or "throw".');
    }
    return mintWithRecovery(
      (idempotencyKey, sent) =>
        this.#t.request<EmbedKeyWithSecret>(OPERATIONS.create_app_embed_key, {
          body,
          options: { ...request, idempotencyKey },
          sent,
        }),
      (id) =>
        this.revoke(id, {
          signal: request.signal,
          timeoutMs: request.timeoutMs,
          maxRetries: request.maxRetries,
        }),
      'embed_key',
      request.idempotencyKey,
      onAlreadyCreated,
    );
  }

  /**
   * Changes a key's `name`, `allowed_domains`, `device_config` or `limits` (in each, only the
   * members you send change).
   */
  update(
    key: string,
    body: AppEmbedKeyUpdateParams,
    options?: RequestOptions,
  ): Promise<APIResponse<EmbedKey>> {
    return this.#t.request(OPERATIONS.update_app_embed_key, {
      path: { ek: key },
      body,
      options,
    });
  }

  /**
   * Revokes a key: it starts no session again, and its live sessions end (`link_revoked`).
   * An app with a live embed key cannot be deleted: revoke its keys first.
   */
  revoke(key: string, options?: RequestOptions): Promise<APIResponse<EmbedKeyRevoked>> {
    return this.#t.request(OPERATIONS.revoke_app_embed_key, { path: { ek: key }, options });
  }

  /**
   * A new visitor secret, answered once. The replaced one keeps working for 24 hours, unless
   * `expire_previous_now` (a leaked secret). Only one replaced secret is kept: a second
   * rotation within 24 hours ends the oldest at once. A repeat with the same
   * `Idempotency-Key` answers `409 already_created`, which is thrown. After a lost answer,
   * rotating again replaces the secret you never saw and ends the one before it at once, so
   * pages still signing with that one stop working: plan for it.
   */
  rotateSecret(
    key: string,
    body?: AppEmbedKeyRotateSecretParams,
    options?: RequestOptions,
  ): Promise<APIResponse<EmbedKeyWithSecret>> {
    return this.#t.request(OPERATIONS.rotate_app_embed_key_secret, {
      path: { ek: key },
      body: body ?? {},
      options,
    });
  }
}
