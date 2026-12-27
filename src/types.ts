import type { components, operations } from './generated/api';
import type { EventType } from './generated/event-types';
import type { OperationId } from './operations';

/** Options every method takes as its last argument. */
export interface RequestOptions {
  /**
   * The `Idempotency-Key` to send. Only the calls the API takes one on accept it (the
   * README lists them); when you give none, the client makes a random one and reuses it
   * on every retry of the call.
   */
  idempotencyKey?: string;
  /** Aborts the call (no retry follows): it throws `AbortedError`. */
  signal?: AbortSignal;
  /**
   * Overrides the client's `timeoutMs` for this call (per attempt). While a call waits for
   * the partner-id lookup (`partner.retrieve()` included), it bounds that whole wait.
   */
  timeoutMs?: number;
  /**
   * Overrides the client's `maxRetries` for this call. The partner-id lookup
   * (`partner.retrieve()` included) always uses the client's own.
   */
  maxRetries?: number;
}

/** What the API answered, beside the object it returned. */
export interface LastResponse {
  /** The answer's `X-Request-ID`: quote it when you contact support. */
  readonly requestId: string | undefined;
  readonly status: number;
  /** Header names in lower case. */
  readonly headers: Readonly<Record<string, string>>;
}

/**
 * An object as the API sent it, with `lastResponse` added as a non-enumerable property
 * (so `JSON.stringify` gives exactly the API's JSON).
 */
export type APIResponse<T> = T & { readonly lastResponse: LastResponse };

// --- Internal helpers over the generated document (never exported from the package) ---

type Json<R> = R extends { content: { 'application/json': infer T } } ? T : never;

/** The JSON body of an operation's successful answer. */
export type Ok<O extends OperationId> = {
  [K in keyof operations[O]['responses']]: K extends 200 | 201 | 202
    ? Json<operations[O]['responses'][K]>
    : never;
}[keyof operations[O]['responses']];

/** The JSON body an operation takes. */
export type Body<O extends OperationId> = operations[O] extends {
  requestBody?: { content: { 'application/json': infer B } };
}
  ? B
  : never;

/** The query parameters an operation takes. */
export type Query<O extends OperationId> = NonNullable<operations[O]['parameters']['query']>;

type Schema<N extends keyof components['schemas']> = components['schemas'][N];

// --- The package's public names for what the API takes and returns ---
// (The server's own model names are not part of this package's API: only these are.)

/** A page of a list, as the API sends it. */
export interface List<T> {
  object?: 'list';
  data: T[];
  has_more: boolean;
}

/** The partner a credential belongs to (its id, name, environment and, for a token, account). */
export type Partner = Schema<'PartnerOut'>;

/** Your contract: limits, currency, prices, fees, capabilities and API version. */
export type Contract = Schema<'ContractOut'>;

/** A fixed monthly fee of your contract, in the contract's currency. */
export type ContractFee = Schema<'ContractFee'>;

/** An account. */
export type Account = Schema<'AccountOut'>;
/** An account, with its usage this period (`accounts.retrieve`). */
export type AccountWithUsage = Schema<'AccountWithUsageOut'>;
/** The answer to deleting an account. */
export type AccountDeletion = Schema<'AccountDeletionOut'>;
export type AccountCreateParams = Body<'create_account'>;
export type AccountUpdateParams = Body<'update_account'>;
export type AccountSuspendParams = NonNullable<Body<'suspend_account'>>;
export type AccountExtraMinutesParams = Body<'add_extra_minutes'>;
export type AccountListParams = Query<'list_accounts'>;
export type AccountDeleteParams = Query<'delete_account'>;

/** An access token, with its secret `token` (shown once). */
export type AccessToken = Schema<'AccessTokenOut'>;
/** The answer to revoking an access token. */
export type RevokedAccessToken = Schema<'AccessTokenRevokedOut'>;
export type AccessTokenCreateParams = Body<'mint_access_token'>;

/** A type's named members, without its index signature. */
type Named<T> = {
  [K in keyof T as string extends K ? never : number extends K ? never : K]: T[K];
};

/**
 * An event (`events.list`, `webhooks.verify`). `type` is an open set: a known type
 * (`EVENT_TYPES`), or any other string a newer API sends.
 */
export type Event = Omit<Named<Schema<'EventOut'>>, 'type'> & {
  type: EventType;
  [key: string]: unknown;
};
export type EventListParams = Query<'list_partner_events'>;

/** A webhook endpoint. */
export type WebhookEndpoint = Schema<'WebhookEndpointOut'>;
export type WebhookEndpointListParams = Query<'list_webhook_endpoints'>;
export type WebhookEndpointRecoverParams = Body<'recover_webhook_endpoint'>;

/** An app the account can start a session on: its own, or one shared with your partner. */
export type App = Schema<'App'>;
export type AppListParams = Query<'list_apps'>;
/** The app to register in the account, or a registered app's new values. */
export type AppRegisterParams = Body<'register_app'>;

/** One build-number counter of an app: the last number given out on a platform. */
export type AppVersion = Schema<'AppVersion'>;
export type AppVersionListParams = Query<'list_app_versions'>;
export type AppVersionSetParams = Body<'set_app_version'>;

/**
 * A runnable binary of one of the account's own apps: an upload, or the file a cloud build of
 * the account made.
 */
export type AppBuild = Schema<'AppBuild'>;
/** The answer to deleting an app (`apps.del`). */
export type AppDeleted = Schema<'AppDeleted'>;
/** `confirm_signing_material_loss` for an app delete (its signing credentials go with it). */
export type AppDeleteParams = Query<'delete_app'>;
/** The answer to deleting an app build (`apps.builds.del`). */
export type AppBuildDeleted = Schema<'AppBuildDeleted'>;
/** The list's parameters but `app`, which is the method's first argument. */
export type AppBuildListParams = Omit<Query<'list_app_builds'>, 'app'>;
/**
 * A runnable build's file for `apps.upload` and `apps.uploadBuild`: a `Blob` (a `File`, or
 * `fs.openAsBlob(path)` on Node 20 so a large file is never read into memory) or its bytes.
 * `filename` is the name the file is sent under: its ending (`.apk`, `.zip`, `.tar.gz`,
 * `.tgz`, `.app`) is how the kind of build is told. A `File`'s own name is used when it has one.
 */
export interface AppFileParams {
  file: Blob | Uint8Array;
  filename?: string;
  /** A note kept with the build, at most 1000 characters. */
  note?: string;
}
/** A new app, or a new build of the account's app the binary or `external_app_key` names. */
export interface AppUploadParams extends AppFileParams {
  /** The app's name when the upload makes a new app; default the binary's own. */
  name?: string;
  /** Your own id of the app, as `apps.register` takes it. */
  external_app_key?: string;
  /** For an `.apk` that is both a phone app and a TV app (a phone launcher and an Android TV
   *  launcher, no TV hardware required): `android` makes it a phone and tablet app, `androidtv`
   *  an Android TV app. Without it such an `.apk` is an Android TV app when it lists Android TV's
   *  Leanback feature or Fire TV's feature (even as optional), else a phone and tablet app. Any
   *  other file is the platform it is built for, whatever is sent. */
  platform?: 'android' | 'androidtv';
}
/** A new build of one of the account's own apps. */
export interface AppBuildUploadParams extends AppFileParams {
  /** The build's version; default the one the binary declares. */
  version?: string;
}

/**
 * An embed key: on an app your organization shares with your partner, or on one of an
 * account's own apps (`appEmbedKeys`). Never its visitor secret.
 */
export type EmbedKey = Schema<'PartnerEmbedKey'>;
export type EmbedKeyListParams = Query<'list_embed_keys'>;
/** An account's embed key with its visitor secret: the answer of a create and a rotation only. */
export type EmbedKeyWithSecret = Schema<'PartnerEmbedKeyWithSecret'>;
/** The answer to revoking an account's embed key (`appEmbedKeys.revoke`). */
export type EmbedKeyRevoked = Schema<'PartnerEmbedKeyDeletedOut'>;
export type AppEmbedKeyListParams = Query<'list_app_embed_keys'>;
export type AppEmbedKeyCreateParams = Body<'create_app_embed_key'>;
export type AppEmbedKeyUpdateParams = Body<'update_app_embed_key'>;
export type AppEmbedKeyRotateSecretParams = Body<'rotate_app_embed_key_secret'>;

/** An app your organization shares with your partner. */
export type Share = Schema<'ShareOut'>;
export type ShareListParams = Query<'list_shares'>;

/** A published revision of a build template: a manifest and a source archive. */
export type TemplateRevision = Schema<'TemplateRevisionOut'>;
/**
 * Who published a template revision: a partner key, a person, or a trusted publisher's GitHub
 * Actions workflow (`type` `trusted_publisher`).
 */
export type TemplateRevisionPublishedBy = NonNullable<TemplateRevision['published_by']>;
/** A GitHub Actions OIDC token to exchange for a publish credential (`oidc.exchange`). */
export interface OidcExchangeParams {
  /** Your partner id (`ptn_…`); default the client's `partner` option. */
  partner?: string;
  /** The template the workflow is a trusted publisher of (`tpl_…`). */
  template: string;
  /** The job's GitHub Actions OIDC token, with the audience `vibeview`. */
  token: string;
}
/** A publish credential (`vvtp_…`) for one template, valid until `expires_at` (unix seconds). */
export type PublishCredential = Schema<'OidcExchangeOut'>;
/** The answer of `oidc.revokeCredential`. */
export type PublishCredentialRevoked = Schema<'PublisherCredentialRevokedOut'>;
/** A revision to publish (`templates.revisions.publish`; scope `templates:publish`). */
export interface TemplateRevisionPublishParams {
  /**
   * The manifest: an object (sent as JSON) or its JSON text. `platforms` (each platform's
   * entry) and optionally `variables` (the names an account may supply).
   */
  manifest: Record<string, unknown> | string;
  /** The source archive: a gzip tar of at most 500 MB, as a `Blob` (a `File`) or its bytes. */
  source: Blob | Uint8Array;
  /** The archive's file name; default the `File`'s own name, else `source.tar.gz`. */
  filename?: string;
}

/** A delivery of an event to an endpoint. */
export type WebhookDelivery = Schema<'WebhookDeliveryOut'>;
/** A delivery, with its attempts (`webhookDeliveries.retrieve`). */
export type WebhookDeliveryDetail = Schema<'WebhookDeliveryDetailOut'>;
export type WebhookDeliveryListParams = Query<'list_webhook_deliveries'>;

/** One account's usage on one UTC day, in one unit. */
export type UsageRecord = Schema<'UsageRecord'>;
/** A page of usage records (with `current_period` for one account). */
export type UsageList = Schema<'UsageList'>;
export type UsageListParams = Query<'list_account_usage'>;
export type PartnerUsageListParams = Query<'list_partner_usage'>;
/** The month so far: usage per unit and the contract's fees (`partnerUsage.summary`). */
export type UsageSummary = Schema<'UsageSummary'>;
/** One usage unit's month in a summary: its quantity and amount over every account. */
export type UsageSummaryUnit = Schema<'UsageSummaryUnit'>;
/** One fixed fee of the contract in a summary, for the days of the month so far. */
export type UsageSummaryFee = Schema<'UsageSummaryFee'>;
export type UsageSummaryParams = Query<'get_partner_usage_summary'>;
/** An issued invoice: its month, status, currency, lines and totals. */
export type Invoice = Schema<'Invoice'>;
/** One line of an invoice. */
export type InvoiceLine = Schema<'InvoiceLine'>;
export type InvoiceListParams = Query<'list_partner_invoices'>;
/**
 * An invoice's usage per account as it downloads (`invoices.accountsCsv`): CSV text with one
 * header row (`account`, `unit`, `price_key`, `first_day`, `last_day`, `quantity`,
 * `unit_amount_micro`, `amount_micro`); storage's `unit` is `storage_byte_days`. The body is a
 * stream: read it once.
 */
export interface InvoiceAccountsCsv {
  readonly body: ReadableStream<Uint8Array>;
  /** The file name the API gave (`Content-Disposition`), or `null`. */
  readonly filename: string | null;
  readonly lastResponse: LastResponse;
}

/** A device a session can be started on (one offering of `devicePools.list`). */
export type Device = Schema<'DeviceOut'>;

/** A session. */
export type Session = Schema<'SessionOut'>;
/** The answer to `sessions.create`: the session, and whether `reuse` returned an existing one. */
export type SessionCreated = Schema<'SessionCreated'>;
export type SessionCreateParams = Body<'create_session'>;
export type SessionListParams = Query<'list_sessions'>;
/** The answer to `sessions.keepAlive`. */
export type SessionPresence = Schema<'SessionPresenceOut'>;
export type SessionControlParams = Body<'control_session'>;
/** The answer to `sessions.control`. */
export type SessionControlResult = Schema<'SessionControlOut'>;
export type SessionLaunchAppParams = Body<'launch_app'>;
/** The answer to `sessions.launchApp`. */
export type SessionLaunchAppResult = Schema<'AppLaunchOut'>;
/** The body of `sessions.install`: the app build and the launch parameters. */
export type SessionInstallParams = Body<'install_build_into_session'>;
export type SessionRunAgentToolParams = Body<'run_agent_tool'>;
/** The answer to `sessions.runAgentTool`. An older server's has no `reached_device`: read that,
 *  on a tool that acts and whose `ok` is false, as `maybe`. */
export type SessionRunAgentToolResult = Omit<Schema<'ToolResultOut'>, 'reached_device'> &
  Partial<Pick<Schema<'ToolResultOut'>, 'reached_device'>>;

/** A Google Play key of the account (never the key file). */
export type StoreKey = Schema<'StoreKey'>;
export type StoreKeyListParams = Query<'list_play_keys'>;
/** The answer to deleting a store key. */
export type StoreKeyDeleted = Schema<'StoreKeyDeleted'>;
/** What Google Play answered when VibeView signed in with a key (`playKeys.check`). */
export type StoreKeyCheck = Schema<'StoreKeyCheck'>;
/** An App Store Connect API key of the account (never the key file). */
export type AppStoreKey = Schema<'AppStoreKey'>;
export type AppStoreKeyListParams = Query<'list_asc_keys'>;
/**
 * What Apple answered when VibeView used a key (`appStoreKeys.check`), and what Apple let an
 * accepted key read (`capabilities`; a read, never proof the key may write).
 */
export type AppStoreKeyCheck = Schema<'AppStoreKeyCheck'>;
/** An Amazon Appstore key of the account (never the client secret). */
export type AmazonKey = Schema<'AmazonKey'>;
export type AmazonKeyListParams = Query<'list_amazon_keys'>;
/**
 * An Amazon security profile's client ID and client secret, and the name to store them under
 * (`amazonKeys.upload`). The client secret is write-only.
 */
export type AmazonKeyUploadParams = Body<'add_amazon_key'>;
/** A signing credential of the account (never a keystore file or a password). */
export type SigningCredential = Schema<'SigningCredential'>;
export type SigningCredentialListParams = Query<'list_signing_credentials'>;
/** The answer to deleting a signing credential. */
export type SigningCredentialDeleted = Schema<'SigningCredentialDeleted'>;
export type SigningCredentialGenerateParams = Body<'generate_signing_credential'>;
/** `confirm_signing_material_loss` for an upload over, or a delete of, a credential. */
export type SigningCredentialChangeParams = Query<'delete_signing_credential'>;
type SigningCredentialUploadMembers = Omit<
  Schema<'SigningCredentialUpload'>,
  'file' | 'profile' | 'distributor'
>;
/** The members of the other kinds, absent from a Samsung certificate's or a Roku key's upload. */
type NoKeystoreOrAppleMembers = {
  store_password?: never;
  key_password?: never;
  key_alias?: never;
  p12_password?: never;
  profile?: never;
};
type SigningCredentialUploadCommon = {
  /**
   * The keystore file's content, the Apple certificate's .p12, the Samsung author
   * certificate's .p12 (each at most 256 KB) or the Roku key's signed package (at most 64 MB):
   * a `Blob` (a `File`) or its bytes.
   */
  file: Blob | Uint8Array;
  /** `true` replaces a generated keystore that signed a build and was never exported. */
  confirm_signing_material_loss?: boolean;
};
/** An Android upload keystore (PKCS#12) and its passwords. */
export type AndroidKeystoreUploadParams = Omit<
  SigningCredentialUploadMembers,
  TvMembers | 'store_password' | 'key_password' | 'key_alias' | 'p12_password'
> &
  SigningCredentialUploadCommon &
  NoTvMembers & {
    store_password: string;
    key_password: string;
    key_alias: string;
    p12_password?: never;
    profile?: never;
  };
/** An Apple distribution certificate (`file`, a .p12), its password and the app's App Store profile. */
export type AppleCertificateUploadParams = Omit<
  SigningCredentialUploadMembers,
  TvMembers | 'store_password' | 'key_password' | 'key_alias' | 'p12_password' | 'app'
> &
  SigningCredentialUploadCommon &
  NoTvMembers & {
    /** One of the account's own iOS or tvOS apps. */
    app: string;
    p12_password: string;
    /** The app's App Store provisioning profile (.mobileprovision). At most 256 KB. */
    profile: Blob | Uint8Array;
    store_password?: never;
    key_password?: never;
    key_alias?: never;
  };
type TvMembers = 'author_password' | 'distributor_password' | 'password';
type NoTvMembers = {
  author_password?: never;
  distributor?: never;
  distributor_password?: never;
  password?: never;
};
/**
 * A Samsung certificate, as Samsung's Certificate Manager exports it: the author .p12 (`file`)
 * with `author_password`, the distributor .p12 (`distributor`) with `distributor_password`.
 * For one of the account's Samsung TV apps (`app`) or, without it, all of them.
 */
export type SamsungCertificateUploadParams = Omit<
  SigningCredentialUploadMembers,
  TvMembers | 'store_password' | 'key_password' | 'key_alias' | 'p12_password' | 'kind'
> &
  SigningCredentialUploadCommon &
  NoKeystoreOrAppleMembers & {
    kind?: 'tizen_certificate';
    author_password: string;
    /** The distributor certificate's .p12, with its private key and CA. At most 256 KB. */
    distributor: Blob | Uint8Array;
    distributor_password: string;
    password?: never;
  };
/**
 * A Roku signing key: the signed package Roku's genkey made (`file`) and its `password`. For
 * one of the account's Roku apps (`app`) or, without it, all of them. VibeView checks it on a
 * Roku after the upload (the credential's `verification`).
 */
export type RokuKeyUploadParams = Omit<
  SigningCredentialUploadMembers,
  TvMembers | 'store_password' | 'key_password' | 'key_alias' | 'p12_password' | 'kind'
> &
  SigningCredentialUploadCommon &
  NoKeystoreOrAppleMembers & {
    kind?: 'roku_key';
    password: string;
    author_password?: never;
    distributor?: never;
    distributor_password?: never;
  };
/**
 * A signing credential and where to store it: an Android keystore's members, an Apple
 * certificate's, a Samsung certificate's or a Roku key's (each derived from the API's schema,
 * so they cannot drift), the files as bytes, and the query parameter.
 */
export type SigningCredentialUploadParams =
  | AndroidKeystoreUploadParams
  | AppleCertificateUploadParams
  | SamsungCertificateUploadParams
  | RokuKeyUploadParams;

/** A build of the account. */
export type Build = Schema<'Build'>;
export type BuildListParams = Query<'list_builds'>;
/** A build's log from an offset (secrets masked), and the offset to read on from. */
export type BuildLog = Schema<'BuildLog'>;
export type BuildLogParams = Query<'get_build_logs'>;
/** The file a successful production build made, as a build describes it (`build.artifact`). */
export type BuildArtifact = Schema<'BuildArtifact'>;
/**
 * A build's artifact as it downloads (`builds.downloadArtifact`): the body is a stream, read
 * it once (pipe it to a file); `build.artifact.sha256` can verify it.
 */
export interface BuildArtifactDownload {
  /** The file's bytes, as they arrive. */
  readonly body: ReadableStream<Uint8Array>;
  /** The file's size in bytes (`Content-Length`), or `null` when the answer gave none. */
  readonly size: BuildArtifact['size'];
  /** The answer's `Content-Type`, or `null`. */
  readonly contentType: string | null;
  /** The file name the API gave (`Content-Disposition`), or `null`. */
  readonly filename: BuildArtifact['filename'] | null;
  readonly lastResponse: LastResponse;
}

/** A store submission of one of the account's builds. */
export type Submission = Schema<'Submission'>;
export type SubmissionListParams = Query<'list_submissions'>;
/**
 * A submission of one of the account's builds: to a Google Play track, (with
 * `store: 'app_store'`) to TestFlight, or (with `store: 'amazon'`, an Android `.apk`) to the
 * Amazon Appstore.
 */
export type SubmissionCreateParams = Body<'create_submission'>;
/** A submission's log from an offset, and the offset to read on from. */
export type SubmissionLog = Schema<'SubmissionLog'>;
export type SubmissionLogParams = Query<'get_submission_log'>;
/** Check again: optionally with the app's export-compliance answer. */
export type SubmissionCheckParams = Body<'check_submission'>;
/** More TestFlight groups (by name) or new What to Test notes for a finished distribution. */
export type SubmissionGroupsAddParams = Body<'add_submission_beta_groups'>;
/** What the store says about a submission after its upload (a submission's `store_status`). */
export type SubmissionStoreStatus = Schema<'SubmissionStoreStatus'>;
/** A change of a Google Play submission's release on its track, after the upload. */
export type ReleaseChange = Schema<'ReleaseChange'>;
/** The release to move to: `inProgress` (with `rollout`), `halted` or `completed`. */
export type ReleaseChangeCreateParams = Body<'create_release_change'>;
export type ReleaseChangeListParams = Query<'list_release_changes'>;
/** Where a Google Play submission's version goes: the target `track` and its `release_status`. */
export type SubmissionPromoteParams = Body<'promote_submission'>;
/** An app's TestFlight details: test information, the Beta App Review contact, its groups. */
export type AppTestflight = Schema<'AppTestflight'>;
export type AppTestflightParams = Query<'get_app_testflight'>;
/** One language's TestFlight test information of an app. */
export type TestflightTestInformation = Schema<'TestflightTestInformation'>;
export type TestInformationUpdateParams = Body<'set_app_beta_test_information'>;
/** The Beta App Review contact of an app (the sign-in password is never returned). */
export type BetaReviewContact = Schema<'BetaReviewContact'>;
/** The Beta App Review contact; `demo_account_password` is write-only. */
export type BetaReviewContactUpdateParams = Body<'set_app_beta_review_contact'>;
/**
 * A TestFlight group of an app, by name: the same object in an app's details and in a
 * submission's list of groups (where `added` says whether the build goes to it).
 */
export type TestflightGroup = Schema<'TestflightGroup'>;
export type TestflightGroupCreateParams = Body<'create_app_beta_group'>;
/** An app's export-compliance answer, and how many submissions it let go on. */
export type AppExportCompliance = Schema<'AppExportCompliance'>;
export type ExportComplianceParams = Body<'set_app_export_compliance'>;

/** A Google Play service account's JSON key file, and the name to store it under. */
export interface PlayKeyUploadParams {
  /** The key file's content: a `Blob` (a `File`), its bytes, or its text. */
  file: Blob | Uint8Array | string;
  /** 1 to 256 characters; default `play`. An account key of this name is replaced. */
  name?: string;
}

/**
 * A team's App Store Connect API key: the `.p8` file, the team's issuer id and the key's id,
 * and the name to store it under.
 */
export interface AppStoreKeyUploadParams {
  /** The `.p8` file's content: a `Blob` (a `File`), its bytes, or its text. At most 256 KB. */
  file: Blob | Uint8Array | string;
  /** The team's issuer id, a UUID, as App Store Connect shows it above the keys. */
  issuer_id: string;
  /** The key's id, 1 to 20 letters and digits (Apple's are 10). */
  key_id: string;
  /** 1 to 256 characters; default `team`. An account key of this name is replaced. */
  name?: string;
}

/** A build variable of the account (never its value; never a `secret`'s hint). */
export type BuildVariable = Schema<'BuildVariable'>;
export type BuildVariableListParams = Query<'list_build_env_vars'>;
/** A build variable's value, set by name and scope (`buildVariables.set`). */
export type BuildVariableSetParams = Body<'create_build_env_var'>;
/** A build of one of the account's apps from a build template revision shared with you. */
export type BuildCreateFromTemplateParams = Body<'create_build_from_template'>;
/** The settings of a build's `submit`, as `builds.createFromTemplate` takes them. */
type BuildSubmitSettings = NonNullable<BuildCreateFromTemplateParams['submit']>;
/**
 * A build of one of the account's apps from its own project (`builds.createFromSource`).
 * `source` is the project as a gzip-compressed tar archive (the whole request at most 500 MB): a `Blob` (on
 * Node 20 `fs.openAsBlob(path)`, so it is never read into memory) or its bytes, sent under
 * `filename` (a `File`'s own name when it has one, else `source.tar.gz`). The other members
 * are sent as form fields; `env` and `submit` as JSON.
 */
export interface BuildCreateFromSourceParams {
  source: Blob | Uint8Array;
  filename?: string;
  /** One of the account's own apps (its id); the build's platform is the app's. */
  app: string;
  /** The command that builds the app, run at the archive's top level. */
  command: string;
  /** Where the command leaves the file, relative to the archive's top level. */
  artifact_path: string;
  /** `production` (a signed store file) or `simulator` (a new build of the app for sessions). */
  distribution: 'production' | 'simulator';
  /** The Node.js major version to build with, for example `"22"`. */
  node?: string;
  /** iOS and Apple TV apps only: the Xcode version to build with, for example `"26.5"`. */
  xcode?: string;
  /** A build profile name. */
  profile?: string;
  /** `true`: the build gets the app's next build number. */
  auto_increment?: boolean;
  /** This build's time limit in seconds. */
  time_limit_s?: number;
  /** Values for this build only, by name; never returned. */
  env?: Record<string, string>;
  /** Send the build to Google Play once it succeeds (an Android or Android TV app; needs `submissions:write`). */
  submit?: BuildSubmitSettings;
}
/** The form members of a build variable's file upload, as the API documents them. */
type BuildVariableForm =
  operations['create_build_env_var']['requestBody']['content']['multipart/form-data'];
/** A build variable's file, set by name and scope (`buildVariables.upload`). */
export type BuildVariableUploadParams = {
  [K in 'name' | 'visibility']: NonNullable<BuildVariableForm[K]>;
} & {
  [K in 'app' | 'profile']?: NonNullable<BuildVariableForm[K]>;
} & {
  /** The file's content: a `Blob` (a `File`), its bytes, or its text. */
  file: Blob | Uint8Array | string;
  /** The file's name on the builder; default the `File`'s own name, else `name`. */
  filename?: string;
};
export type BuildVariableUpdateParams = Body<'update_build_env_var'>;
/** The answer to deleting a build variable. */
export type BuildVariableDeleted = Schema<'BuildVariableDeleted'>;

/** Whether collaboration is on for a session (never a credential). */
export type CollabStatus = Schema<'CollabStatusOut'>;
/** A collab credential (its `url` and `token` are shown once), or the answer to turning it off. */
export type CollabCredential = Schema<'CollabCredentialOut'>;
export type CollabUpdateParams = Body<'update_collab'>;
