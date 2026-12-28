# Changelog

All notable changes to this package are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this
package follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.29.1] - 2026-12-28

### Changed

- `sessions.control`: `x2` and `y2` on `touch_start`, `touch_move` and `touch_end` are a second
  finger, so a pinch or a twist can be sent live. Both or neither: one alone, or a second finger on
  a device that takes one, is a `422 invalid_request`. A `touch_end` is never refused for it and
  lifts every finger. No type changes.

## [0.29.0] - 2026-12-27

### Added

- `sessions.runAgentTool` results have `reached_device`: when `ok` is false on a tool that acts,
  `no` says it is certain that nothing was done on the device, so the call can be repeated, and
  `maybe` that it was done, done in part, or cannot be told: read the screen before you repeat it.
  `null` otherwise. An open set: handle a value you do not know, or none, as `maybe`.
- `APIError.reachedDevice`: the same on a `503 device_unreachable` of `sessions.control`,
  `sessions.launchApp`, `sessions.install` and `sessions.runAgentTool`; absent on every other
  error and for a tool that only reads.

## [0.28.2] - 2026-12-22

### Changed

- The tool result `reason` `capture_refused` also covers Android 15 and later: a `screenshot` of
  a screen the app keeps out of screenshots is `ok` false with this reason; read the screen with
  `ui_tree`. Before, it was `ok` true with a black picture. No type changes.

## [0.28.1] - 2026-12-17

### Changed

- The tool result `reason` `capture_refused`: a `screenshot` of a screen the app keeps out of
  screenshots (such as a PIN or payment screen on Android 13 and 14) is `ok` false with this
  reason; read the screen with `ui_tree`. Before, it was `ok` true with an empty data URL
  (`data:image/png;base64,`). No type changes.

## [0.28.0] - 2026-12-17

### Added

- `apps.upload` takes `platform` (`android` or `androidtv`) for an `.apk` that is both a phone app
  and a TV app (a phone launcher and an Android TV launcher, no TV hardware required): `android`
  makes it a phone and tablet app, which no upload could do for one that lists Android TV's Leanback
  feature. Without `platform` nothing changes; any other file is the platform it is built for,
  whatever is sent.

## [0.27.0] - 2026-12-16

### Added

- Google Play promotions: `submissions.promote` sends a succeeded Google Play submission's version
  to another track without uploading anything (a new submission, `queued`, whose new member
  `promoted_from` names the first one; `null` on every other submission), made only while the
  source release has one of the required `expected_source_release_statuses`; and the failure
  reasons `move_not_allowed`, `release_not_found`, `changes_in_review`, `review_required` and `busy`
  on a submission, whose `state` reads `promoting` while it runs; `track` on the `release_change`
  object (the track the change acts on, its submission's own).

## [0.26.0] - 2026-12-16

### Added

- Google Play release changes after the upload: `submissions.createReleaseChange` (start a staged
  rollout, raise or lower, halt, resume or complete it; a fully rolled-out release halts on the production
  track only; type `ReleaseChange`), `submissions.listReleaseChanges`
  and `submissions.retrieveReleaseChange`, the `release_change.succeeded` and `release_change.failed`
  event types, and the error codes `release_change_in_progress` and `release_change_not_found`.
  `expected_release_statuses` (required, one or more) makes a change only while Google Play shows one
  of them (an emergency halt of whatever is live: `["inProgress", "completed"]`); `store_status_behind`
  on a change Google took that VibeView could not fully record.

## [0.25.1] - 2026-12-16

### Fixed

- `sessions.runAgentTool` waits up to 6 minutes by default instead of the client's 30 seconds:
  a `scroll_until_visible` with a large `max_scrolls` (up to 50) or typing a long text can take a
  few minutes, and a timed-out call left the tool running on the device while the next call
  queued behind it. A call's own `timeoutMs` still wins.

## [0.25.0] - 2026-12-13

### Added

- Publishing a template revision from GitHub Actions with no stored key:
  `oidc.exchange({ partner, template, token })` exchanges the job's OIDC token (audience
  `vibeview`) for a publish credential (`vvtp_…`, valid 15 minutes, for one template). A client
  created with no credential (`new VibeView({})`) may call it, and only it; the exchange is sent
  without a credential and never repeated (each token is good once).
- The `publishCredential` client option (with `partner`): such a client may call only
  `templates.revisions.publish` (for the credential's template) and `oidc.revokeCredential()`;
  every other method fails before a request is sent.
- `published_by` on `TemplateRevision` can be
  `{ type: 'trusted_publisher', trusted_publisher, livemode }` (a trusted publisher's GitHub
  Actions workflow); as for a key, a test partner's is for test accounts only. New types:
  `TemplateRevisionPublishedBy`, `OidcExchangeParams`, `PublishCredential`,
  `PublishCredentialRevoked`, and the `OidcResource` class.

## [0.24.0] - 2026-12-13

### Added

- Two error codes in `ERROR_CODES`, for publishing templates from GitHub Actions without a
  stored key: `trusted_publisher_not_matched` (401: a GitHub Actions token was not accepted
  for a publish credential; `message` says why, with the token's repository, workflow, ref
  and environment) and `oidc_unavailable` (503: GitHub's signing keys cannot be reached right
  now; retry after `Retry-After`).

## [0.23.0] - 2026-12-13

### Added

- Credit notes on invoices: `Invoice.credit_notes` lists the credit notes issued on an invoice
  (`id`, `number`, `issued`, `subtotal_minor`, `tax_minor`, `total_minor`, `status` `issued` or
  `void`, `pdf_url`, `memo`), and `Invoice.amount_credited_minor` adds up the issued ones. The
  credit note's PDF link is time-limited like the invoice's: read the invoice again for a
  current one.
- Event type `invoice.credited`: a credit note was issued on one of your invoices; `data.object`
  is the invoice as `invoices.retrieve` returns it. An open invoice credited down to nothing left
  to pay is paid: `invoice.paid` follows.

### Changed

- `Invoice.amount_remaining_minor` also goes down when a credit note is issued on an unpaid
  invoice; `Invoice.amount_due_minor` still does not change after the invoice is issued.

## [0.22.0] - 2026-12-13

### Added

- Invoices are issued: `invoices.list()` and `invoices.retrieve(invoice)` now return your
  monthly invoices once they are issued, with `number`, `hosted_invoice_url` (a page where the
  invoice can be read and paid), `invoice_pdf_url`, `due_date`, `tax_minor`, `total_minor` and
  `amount_due_minor` filled, and the new nullable members `finalized`, `paid` and `voided`
  (unix seconds) and `amount_remaining_minor` (what is still to pay; a bank transfer can pay
  part of an invoice). The hosted and PDF links are time-limited: read the invoice again for
  current ones.
- Event types `invoice.finalized` (an invoice was issued), `invoice.paid` and
  `invoice.overdue` (past its due date and not paid). Each event's `data.object` is the
  invoice as `invoices.retrieve` returns it. An invoice with nothing to pay is issued already
  paid: `invoice.finalized` then `invoice.paid`.

### Changed

- `Invoice.amount_due_minor` is described as what the invoice asked to be paid when it was
  issued; it does not go down when the invoice is paid.
- An invoice's `carried_micro` can now be positive: a month whose lines add up to more than
  zero but less than the minimum invoice amount (0.50 in the invoice's currency) is brought to
  zero by a `carry` line (its `amount_micro` negative), and the charge appears on the next
  invoice. Negative is still a credit carried to the next invoice.

## [0.21.0] - 2026-12-12

### Added

- `partnerUsage.summary({ month })` (scope `billing:read`): the month so far, each usage unit's
  `quantity` (a whole number of its `unit`: the usage unit, or `storage_byte_days` for storage,
  each day's peak summed over the days), `unit_amounts_micro` and `amount_micro` over every
  account, and your contract's fixed fees (`key`, `label`, days, `unit_amount_micro`) for the
  days so far, in the contract's currency, before adjustments and rounding to cents; `estimate`
  stays true until the month is closed. Types `UsageSummary`, `UsageSummaryUnit`,
  `UsageSummaryFee`.
- `invoices.list()`, `invoices.retrieve(invoice)` and `invoices.accountsCsv(invoice)` (scope
  `billing:read`): your issued invoices (`open`, `paid`, `void`, `uncollectible`), newest month
  first, each with its `month` (`YYYY-MM`), `first_day` and `last_day`, its lines (`quantity`
  in the line's `unit`, `unit_amount_micro`, `amount_micro`, `amount_minor`; a `carry` line
  brings a negative total to zero and the credit appears on the next invoice) and
  `subtotal_minor`, `tax_minor`, `total_minor`, `amount_due_minor`, `carried_micro`, and an
  invoice's usage per account as CSV (with `price_key` and `unit_amount_micro`). The list is
  empty unless you are billed by invoice, and an invoice appears once it is issued.
- The `billing:read` scope for a partner key, and the error code `invoice_not_found`.

## [0.20.0] - 2026-12-12

### Added

- `currency` on the contract (`contract.retrieve()`): the currency of every price and fee of your
  contract, a string: `usd` or `eur` today; new values may be added.
- `fees` on the contract: your contract's fixed monthly fees, each with a `key`, a `label` and an
  `amount_micro` (millionths of the contract's currency per month); empty when it has none.
- A usage record's `price.currency` is the currency of the contract in force that day, and may now
  be `eur`: it is typed as a string, since new values may be added.

## [0.19.0] - 2026-12-11

### Added

- `xcode` on `builds.createFromSource` and in a template's iOS or Apple TV entry also takes a
  major version alone (for example `"27"`), the newest Xcode of that major offered; a build that
  asks for a version no longer offered that has a replacement builds with the replacement, and
  its log's first line says so.

## [0.18.0] - 2026-12-09

### Added

- `templates.revisions.publish(template, { manifest, source })`: publish a revision of one of
  your build templates from a release pipeline, with a publish key (a key holding
  `templates:publish` alone, with an IP allowlist of /16 or narrower networks, /32 for IPv6).
  The same manifest and archive again answer the same revision, so a retry is safe.
  `TemplateRevision.published_by` says who published it (`key` with the key's id and its
  `livemode`, or `person`); a revision published with a test key is for test accounts only,
  until the same release is published again with a live key or on the Partner page.
- Release notes in several languages: `release_notes_by_locale` on `submissions.create` (both
  stores) and in a template build's `submit`, an object of the store's language code to that
  language's notes, beside `release_notes` (the default language's note, still required with it).
  The submission object returns it.
- `release_notes_not_added` on the submission object: for TestFlight, the language codes App Store
  Connect did not set for the build (the submission still goes on); `null` until What to Test is
  set, when every language was set, and for Google Play.
- `release_notes_by_locale` on `submissions.addTestflightGroups` too. You set the languages you
  send: a language you never sent for the submission is never touched, and one you sent is
  written again with the text you last sent; to change it, send it.
- `download_url` on a build's `artifact` (`BuildArtifact`), in a read and in the
  `build.succeeded` event: the absolute address of the build's artifact download. It holds no
  signature and does not expire, so it works whenever you use it, also from an event delivered
  again later; send it with the account's credential (or use `builds.downloadArtifact`).
- All the text of a submission together (notes in every language and the TestFlight group names)
  must fit in one event of 64 KB, about 45,000 characters of plain English text, fewer in other
  scripts: more is `422 invalid_request` on the member that takes the most
  (`release_notes_by_locale`, `release_notes` or `beta_groups`).
- `store_status` on the submission object (type `SubmissionStoreStatus`): what Google Play or
  TestFlight says about a submission after its upload (`state`, the store's own `store_value`,
  `changed`, `checked`, `following`; `null` until the store reported it, and for the Amazon
  Appstore), and the `store_state` filter on `submissions.list` (one of the listed states).
- The `submission.store_status_changed` event (`EVENT_TYPES['submission.store_status_changed']`,
  `sent: true`): sent once each time a submission's `store_status` `state`, `store_value`,
  `release_status` or `rollout` changes (not for a first status that only matches the
  submission's own `state`), with the submission as `data.object` and the status before the
  change as `data.previous_store_status` (`null` when it had none).
- Amazon Appstore keys of an account: the new `amazonKeys` resource (`list`, `upload`, `del`,
  `check`) for a security profile's client ID and client secret (the secret is write-only and
  never returned). An upload is checked with Amazon before it is saved: refused credentials are
  `422 store_key_invalid`, no usable answer `503 store_unavailable`. New types `AmazonKey`,
  `AmazonKeyListParams` and `AmazonKeyUploadParams`; a store key's `store` can be `amazon`, its
  `kind` `client_credentials`.
- Amazon Appstore submissions: `submissions.create` takes a third shape, `store: 'amazon'`, for a
  succeeded production Android or Android TV `.apk`, with `amazon_key`, `amazon_app_id` and
  `release_notes` (required). It goes straight to Amazon's review; `succeeded` with `state`
  `amazon_review` means Amazon has it. A build's `submit` takes the same shape. A submission has
  the new members `amazon_key` and `amazon_app_id`, and a build's `submit` the new member
  `amazon_key`; both read `track` `amazon`. New failure reasons `amazon_app_not_found`,
  `amazon_edit_in_progress`, `amazon_binary_unsupported` and `amazon_review_in_progress`. Not for an account of a test partner
  (`403 submission_not_allowed_on_test`).

## [0.17.0] - 2026-12-07

### Added

- How many apps an account may hold: `apps` in an account's `limits` (set it with
  `accounts.create` or `accounts.update`, like the other limits) and in the contract's
  `account_defaults` and `account_maxima`. A contract that names no app limit gives each account
  100. Registering or uploading a new app over it is refused with the new error code
  `app_limit_reached` (403; the error's `max` is the account's limit); a build of an app the
  account already holds never is.
- `caps.concurrent_tv_sessions` in the contract: how many of `caps.concurrent_sessions` may be
  sessions on physical TVs at once, across all your accounts (0: none).
- Sessions on physical TVs: `device_type` `roku`, `tizen` (Samsung) and `webos` (LG) on
  `sessions.create`, offered by `devicePools.list` only when your contract includes sessions on
  physical TVs (else 403 `capability_disabled`, also at `sessions.start` when the contract stopped
  including them after the create). A session on a physical TV always needs an app. At the
  contract's cap a create is refused with the new error code `partner_concurrent_tv_sessions_limit`
  (403). A session waiting for a physical TV your contract no longer includes ends with the new
  `end_reason` `capability_disabled`. The agent tool `scroll` (LG TVs).
- Roku, Samsung and LG apps in an account, when your contract includes sessions on physical TVs:
  `apps.upload` and `apps.uploadBuild` take a Roku channel `.zip`, a Samsung `.wgt` and an LG
  `.ipk`; `apps.register` takes `platform` `roku`, `tizen` and `webos` (on `tizen` and `webos`,
  `package_name` is the app id its package declares, and `initial_build_number` is refused; on
  `roku` it is a name you choose). Without physical TVs in the contract these are refused with
  `403 capability_disabled`; reading and deleting such an app stay open. Embed keys stay refused
  for these apps (`422 invalid_request`).
- The error code `tv_launch_blocked` (403) and the `end_reason` `tv_launch_blocked` are listed but
  no longer returned: Samsung TV sessions are never paused after an app fails to start.
- The tool result reason `app_not_in_front`: the session's app is not in front right now. It also
  appears on phone, tablet and TV simulator or emulator sessions that stay in their app, where the
  same refusal read `action_failed` before.
- When your contract includes sessions on physical TVs:
  `signingCredentials.upload` takes a Samsung certificate (`SamsungCertificateUploadParams`:
  `file` and `distributor`, the author and distributor `.p12`, with `author_password` and
  `distributor_password`) and a Roku key (`RokuKeyUploadParams`: `file`, the signed package, with
  its `password`), each for one Samsung TV or Roku app of the account or for all of them. A
  `SigningCredential` of kind `tizen_certificate` carries `certificate_expires`,
  `distributor_certificate_expires` and `expires`; one of kind `roku_key` carries `verification`
  (an open set). Without physical TVs in the contract they are refused with
  `403 capability_disabled`.
- `signingCredentials.check(id)` checks a Roku key again (`unverified` or `invalid`), when your
  contract includes sessions on physical TVs.
- `credential.expiring` is also sent for an account's Samsung certificate (`expiring`:
  `certificate`), when your contract includes sessions on physical TVs.
- Builds of an account's Roku, Samsung and LG apps with `builds.createFromTemplate` and
  `builds.createFromSource`, when your contract includes sessions on physical TVs (else 403
  `capability_disabled`): a production build makes a Samsung `.wgt` signed with the app's Samsung
  certificate, an LG `.ipk`, or a Roku `.pkg` signed with the app's Roku key; a simulator build
  makes a package the account's sessions can run.
- A build's `failure_reason` may be `signing_failed` (when your contract includes sessions on
  physical TVs): a Roku build whose channel could not be
  signed with the app's Roku key (a wrong key password, another key than the one checked, or a
  channel Roku refused; `error_summary` says which).

### Changed

- `launch_params` on a Samsung TV session (`sessions.create`, `sessions.install`,
  `sessions.launchApp`) are refused with 422 `invalid_request` (`field: launch_params`): Samsung
  TV apps are opened without launch parameters.
- Live partners' keys (`vvp_live_…`) and their access tokens are accepted by the API
  (server-side; no change in this package: any earlier version already sends them).

## [0.16.0] - 2026-12-03

### Added

- After a TestFlight upload: `submissions.check` (Check again), `submissions.stop` (cancels a
  submission whose upload still waits, else stops following), `submissions.listTestflightGroups` and `submissions.addTestflightGroups` (more
  groups for a finished distribution, by name), and the new `testflight` resource for an app:
  `retrieve` (test information, the Beta App Review contact and the groups),
  `setTestInformation`, `setReviewContact` (its `demo_account_password` is write-only),
  `createGroup` and `setExportCompliance`. New types `AppTestflight`, `TestflightTestInformation`,
  `BetaReviewContact`, `TestflightGroup` (one object wherever a group appears), `AppExportCompliance` and
  their params. New error codes: `submission_state_conflict`, `beta_group_exists`. A submission's
  `status` can be `cancelled`, with the new event type `submission.cancelled`.
- TestFlight submissions: `submissions.create` takes a second shape, `store: 'app_store'`, for a
  succeeded production iOS or Apple TV build, with `asc_key`, `beta_groups`, `release_notes` and
  `uses_non_exempt_encryption`; a build's `submit` takes the same shape for an iOS or Apple TV
  app. `Submission` gains `asc_key`, `beta_groups` (`name`, `internal` (`null` until looked up), `state`),
  `release_notes`, `export_compliance`, `needs_action_reason` and `build_number`; for the App
  Store `version_name` is the build's version. A build's `submit` gains `store` and `asc_key`.
  New error codes: `apple_app_not_found`, `apple_agreement_required`, `beta_group_not_found`.
  `NEEDS_ACTION_REASONS` and `SUBMISSION_FAILURE_REASONS` list the submission reasons the API
  documents (open sets), with their types.

- iOS and Apple TV builds of an account: `builds.createFromTemplate` and `builds.createFromSource`
  build an account's `ios` and `tvos` apps, `production` (a signed `.ipa`, with the app's Apple
  distribution certificate) or `simulator` (a simulator `.app` that becomes an app build).
  `BuildCreateFromSourceParams` gains `xcode` (the Xcode version, sent as a form field). Such a
  build counts Mac build minutes; a contract without Mac builds refuses it at create
  (`403 capability_disabled`), and one whose partner's contract no longer includes Mac builds is
  cancelled before it starts with `failure_reason` `capability_disabled`.
  Automatic build numbers start at 1 unless the app was registered with `initial_build_number`:
  VibeView does not read the store's build numbers.
- `APIError.unit`: on a `403 build_minutes_exhausted`, which minutes ran out (`build_minutes` or
  `build_minutes_mac`), read from the error's new `unit` member.

- Mac build minutes, their own unit beside `build_minutes` (which counts the builds on the Linux
  builders): `build_minutes_mac_per_month` in an account's `limits` and in the contract's
  `account_defaults` and `account_maxima`, `build_minutes_mac` in an account's `usage`, a usage
  list's `current_period` and its `extra` (what is left of the extra Mac build minutes),
  `caps.concurrent_builds_mac` in the contract, and the optional `build_minutes_mac` member of
  `accounts.addExtraMinutes` and of `accounts.update`'s `extra`. The usage units
  `build_minutes_mac` and `build_minutes_mac_over_limit` and the price keys `build_minute_mac`
  and `build_minute_mac_over_limit` are documented on the usage and contract types. iOS and
  Apple TV builds of an account count there.
- `appStoreKeys`: the account's App Store Connect API keys (scopes `store_keys:metadata` and
  `store_keys:write`, in the account): `list(params?)` (newest first; `limit`,
  `starting_after`), `upload(params)` (a team key's `.p8` file with `issuer_id` and `key_id`,
  under `name`, default `team`; an upload under a name the account already has replaces that key
  and keeps its id; sends an `Idempotency-Key`), `del(key)` and `check(key)`. Apple checks an
  uploaded key before it is saved: a key Apple refuses is `422 store_key_invalid`. `check`
  answers `AppStoreKeyCheck`: `status` (the same four words as `playKeys.check`) and, for an
  accepted key, `capabilities`: what Apple let the key read (`upload` the team's apps,
  `testflight` its TestFlight groups, `signing` its certificates, and `agreements`), each `ok`,
  `refused` or `unknown`. Uploads, `appStoreKeys.check` and `playKeys.check` share the account's
  10 store calls a minute (`429 rate_limited`, `limit` `store_key_checks`); a replayed upload does
  not count. Type `AppStoreKeyListParams`.
- `store_unavailable` (`503`) is a known error code: the store gave no usable answer and nothing
  was saved (an App Store Connect key upload); try again.
- `signingCredentials` takes Apple distribution certificates for an account's iOS and tvOS apps:
  `upload(params)` takes `p12_password` and `profile` (the App Store `.mobileprovision`, a `Blob` or
  bytes) beside the certificate's `.p12` as `file`, and an optional `kind`; `generate(params)` takes
  `asc_key` (the name of the account's App Store Connect key) and an optional `kind`. The app's
  platform decides the kind. `SigningCredential` gains `certificate_expires`, `profile_expires` and
  `expires` (unix seconds) on an `ios_distribution` credential; they are absent from a keystore's.
  An Apple generate and `del(id, { revoke_certificate: true })` need `store_keys:write` as well as
  `signing:write`. `generate` waits 60 seconds by default (`timeoutMs`). `del(id, { revoke_certificate: true })`
  revokes a certificate VibeView generated in the customer's Apple team before deleting it. Types
  `AndroidKeystoreUploadParams` and `AppleCertificateUploadParams`.
- `apple_certificate_limit` (`409`) is a known error code: the Apple team already has the most
  distribution certificates Apple allows.
- The `credential.expiring` event is sent, for an account's Apple distribution certificate
  (`ios_distribution`): 30 days and again 7 days before it stops signing (the earlier of the
  certificate's and the profile's end). Its `data.object` names the credential (`id`, `platform`,
  `account`, `kind`, `app`), and the new `data.expiry` member carries `expires` (unix seconds),
  `days_left`, `threshold` (`30` or `7`) and `expiring` (`certificate` or `profile`).

### Changed

- Keys and access tokens holding `submissions:read` or `submissions:write` now also reach an app's
  TestFlight details, test information, Beta App Review contact, groups and export-compliance
  answer, and a submission's Check again, Stop and TestFlight groups (reads with
  `submissions:read`, changes with `submissions:write`); mint narrower credentials if a server
  should not change these.
- `track` is `testflight` on an App Store submission and on a build's App Store `submit`; it stays
  the Google Play track for Google Play. Its type is unchanged.
- `playKeys.check`'s `message` for an `unreadable` key says to upload the key again under the same
  name (it named a dashboard page before). The checks' 10 a minute now also count App Store Connect
  key uploads.
- The meaning of `store_key_invalid` names App Store Connect keys too (a file that is not a `.p8`
  key, or a key Apple refused). Its status is unchanged.
- `apps.register` takes `ios` and `tvos` as well as `android` and `androidtv`: `package_name` is
  then the app's bundle id (letters, digits, `-` and `.`, at least two parts, at most 155
  characters). One bundle id on `ios` and on `tvos` is two apps, one per platform.
- The description of `apps.register`: a production `.ipa` whose bundle id is not exactly the
  app's (character for character) fails the build `package_mismatch`, as an Android output of
  another package does. `AppRegisterParams.package_name` no longer carries the Android pattern
  in the schema: each platform's rule is checked by the API, with the same answer as before on
  Android.
- `SigningCredentialUploadParams` is the union of `AndroidKeystoreUploadParams` (`store_password`,
  `key_password` and `key_alias` required, as before) and `AppleCertificateUploadParams`. The
  meanings of `signing_credential_invalid` and `signing_credential_busy` name Apple certificates
  too.
- `EVENT_TYPES['credential.expiring'].sent` is `true`.

## [0.15.0] - 2026-12-01

### Added

- `appEmbedKeys`: the embed keys of the account's own apps (scopes `embed:read` and
  `embed:write`, in the account): `list(params?)` (newest first; `app`, `limit`,
  `starting_after`), `retrieve(key)`, `create(params)`, `update(key, params)`, `revoke(key)` and
  `rotateSecret(key, params?)`. `create` and `rotateSecret` answer the new `EmbedKeyWithSecret`,
  whose `secret` (the visitor secret) no read returns again; both send an `Idempotency-Key`, and
  a lost `create` answer is recovered as `accounts.tokens.create`'s (`onAlreadyCreated`). Every
  session such a key starts needs a visitor token whose `account` is that account. The sites a
  key lists count with every other embed key of your partner against your contract
  (`422 limit_above_contract`). `revoke` answers `EmbedKeyRevoked`; an app with a live embed key
  is refused `409 app_in_use` on `apps.del` until its keys are revoked.
- `secret_rotation_conflict` (`409`) is a known error code: two rotations of one embed key's
  visitor secret at the same moment.

### Changed

- The descriptions of the app uploads and of a build from source: a file over the 500 MB limit is
  `413 file_too_large` with its `field` (`file` or `source`); only a request over 600 MB is
  refused with a plain `413` and no error object.
- The description of `sessions.install`: a `409 session_not_ready` from the install itself can
  also mean the device no longer runs the session; the session may then end. Read the session
  after `Retry-After`.

## [0.14.0] - 2026-11-29

### Added

- Every session carries `installed_build`: the id of the app build its device runs (the build it
  installs when it starts: its `build`, or the app's newest when it has none), in reads and in
  `session.*` events; `null` until the session has a device, and once that build is deleted.
  `build` keeps its meaning (the build the session was created with). With `reuse: true` and a
  `build`, a session is returned only while its `installed_build` is that build (or it has none
  yet).
- `sessions.install(session, {build, launch_params?})`: installs a build of the session's app
  into an active session and opens it (the app restarts), answering the session with its
  `installed_build` (the build installed last). Only a build of the session's own app, on every
  session (`409 app_not_in_session` for another). One install at a time per session
  (`409 session_not_ready` while one runs). A failed install (`422 install_failed`) leaves the
  session on its previous build when the device can still show it, otherwise the session ends;
  one that does not finish in time (`504 install_timeout`) ends the session
  (`infrastructure_error`); one that could not reach the device (`503 device_unreachable`)
  leaves it on its previous build. Not idempotent and never retried; `timeoutMs` defaults to 7
  minutes. Scope `sessions:write`.
- The `install_failed` (422) and `install_timeout` (504) error codes.
- `apps.builds.list(app, params?)` and `apps.builds.retrieve(appBuild)`: the builds of one of the
  account's own apps, in the order they were first added, newest first (`limit`,
  `starting_after`), as the new `AppBuild` object: `version`, `build_number`, `size_bytes`,
  `sha256`, `source` (`upload` or `build`, with `build` naming the oldest build of the account
  that succeeded with it, `null` while none has; in `app.uploaded`, the still running build
  that stored it),
  `expires_on` (`YYYY-MM-DD`: the day its file is removed unless the build is kept, as
  `retention.expiring` shows it; null until such a day is set, at least 14 days ahead, and once
  the file is gone), `runnable` (a session started through this API can run it now) and `debug`
  (it needs a development server to run; a session started without `build` may prefer a build
  that needs none). An app shared with your partner has none here (`404 app_not_found`), another
  id is `404 app_build_not_found`. Scope `apps:read`.
- `apps.upload(params)` and `apps.uploadBuild(app, params)`: upload a runnable build (an Android or
  Android TV `.apk`, or an iOS or Apple TV simulator build, at most 500 MB) as a new app or a new
  build of the account's app (by package, or by `external_app_key`), or as a new build of one of
  the account's own apps. `file` is a `Blob` (on Node 20 `fs.openAsBlob(path)`, so the file is not
  read into memory first) or a `Uint8Array`, sent under `filename` (a `File`'s own name when it has
  one). Each answers the `AppBuild`: `201` for a new file, `200` when the same file is already
  stored. Sent with an `Idempotency-Key`; these two calls wait 10 minutes by default. Scope
  `apps:write`, now allowed by a contract with any of the `sessions`, `embed` or `builds`
  capabilities (as `apps:read`).
- `apps.del(app, params?)` and `apps.builds.del(appBuild)`: delete one of the account's own apps
  (with its app builds and their files, build numbers, build variables set on the app, saved
  store defaults and signing credentials; its finished cloud builds keep their records and
  stored output, which counts until retention) or one app build, answering
  the new `AppDeleted` / `AppBuildDeleted` (`{ object, id, deleted: true }`). The account's live
  sessions on the app, or running the build, end `app_unavailable` in the same request. An app
  with a cloud build in progress, an unfinished submission of one of its builds or an automatic
  submission not sent yet is
  `409 app_in_use` (new error code); a generated keystore never exported is
  `409 signing_material_not_exported` unless `confirm_signing_material_loss: true`. A repeat is
  `404`. Scope `apps:write`.
- `Build.app_build` names the app build a simulator build made, once that build succeeded.
- Template builds of simulator entries: a template revision's Android or Android TV entry may
  name `distribution: "simulator"`. `builds.createFromTemplate` from such an entry builds an
  app build of the account's app that sessions can run (the `Build`'s `app_build` once it
  succeeds; the `app.uploaded` event is sent for it, its `AppBuild` with `source: "build"`),
  with no signing credential needed. Its `artifact` stays null. `submit` with a simulator
  entry is `422 invalid_request` (`field` `submit`). An output whose package is not the app's
  fails the build with `failure_reason: "package_mismatch"`.
- The `retention.expiring` event's items name each app build in `app_build`.
- The `app_blocked` `failure_reason`: the app a simulator build made is one VibeView does not
  allow to run. Nothing was stored; the build's minutes count.
- The `app.uploaded` event is sent: for each new file an upload or a simulator template build
  stores, with the app as `data.object` and the new `AppBuild` as `data.app_build`.
- The `app_build_not_found` (404) error code, and the upload refusals `unsupported_platform` (422: a
  file of a kind no session runs; the message names the accepted files), `invalid_app_file` (422),
  `app_build_not_runnable` (422) and `package_mismatch` (409).
- `builds.createFromTemplate`: queues a build of one of the account's own apps from a
  revision of a build template shared with you (`app`, `source: {template, revision}`, and
  optional `env`: values for names the revision declares, at most 50 names, 10 KB a value
  and 64 KB together, never returned). Answers the `Build`, `queued`. Sent with an
  `Idempotency-Key`. Scope `builds:write`.
- `builds.createFromTemplate` takes an optional `submit`: send the build to Google Play once it
  succeeds, with the members of `submissions.create` but `build` (`track`, `play_key`,
  `release_status`, `rollout`, `release_notes`, `changes_not_sent_for_review`). It needs the
  scope `submissions:write` and a contract with submissions, and is refused before the build is
  queued when the account cannot publish, when a test partner names a track other than
  `internal` (`submission_not_allowed_on_test`), or when the Google Play key is missing
  (`store_key_not_found`, `store_key_required`). The submission is made on your partner's
  authority, whichever credential asked for the build. The `Build` object carries `submit`:
  `track`, `play_key`, `status` and `submission`, or `null` when the build asked for none.
  `status` is `pending` (not finished, or succeeded and about to be sent), `sent`, `refused`
  (`submission` names the submission), or `skipped` (nothing was sent: the build did not
  succeed, or it could not be sent within a day of succeeding).
- The `template_not_found` and `template_revision_not_found` (404), `signing_not_ready` (409),
  `build_minutes_exhausted` (403), `build_capacity_offline`, `build_capacity_unavailable` and
  `builds_unavailable` (503) error codes.
- Store submissions of an account, read only: `submissions.list` (newest first; `build` and
  `app` filter it), `submissions.retrieve` and `submissions.log` (from an `offset`, and the
  offset to read on from). The `Submission` object carries `build`, `app`, `store`, `track`,
  `status` (`queued`, `running`, `succeeded`, `failed`, `needs_action`), `state`,
  `failure_reason`, `error_summary`, `play_key`, `version_code`, `version_name`, `created`,
  `finished` and `livemode`. Scope `submissions:read`.
- `submissions.create`: sends one of the account's builds (a succeeded production Android or
  Android TV build) to a Google Play `track`, uploaded with the account's own Google Play key
  (`play_key` names it; without it, the account's only key or the one named `play`), with
  optional `release_status`, `rollout`, `release_notes` and `changes_not_sent_for_review`.
  Answers the `Submission`, `queued`. Sent with an `Idempotency-Key`, so a retry never uploads
  twice. An account of a test partner submits to `internal` only. Scope `submissions:write`.
- The `build_not_submittable`, `submission_in_progress` (with `submission` and `status`) and
  `store_key_required` (409) and `submission_not_allowed_on_test` (403) error codes;
  `build_not_finished` (409) is also answered by `submissions.create`.
- The `submission_not_found` (404) error code, and the `submission.succeeded`,
  `submission.failed` and `submission.needs_action` events, now sent.
- Build variables of an account: `buildVariables.list` (with `app`, only that app's),
  `buildVariables.set` (a value), `buildVariables.upload` (a file, sent as
  `multipart/form-data`; at most 64 KB for a variable of the whole account, 5 MB on an app),
  `buildVariables.update` and `buildVariables.del`. Setting a name its scope (the account or
  one of its apps, every profile or one) already has replaces it and keeps its id. The
  `BuildVariable` object carries `name`, `app`, `profile`, `visibility`, `is_file`,
  `filename`, `size`, `hint`, `created`, `updated` and `livemode`; never the value, and never
  a `secret`'s hint. Scopes `builds:read` and `builds:write`.
- The `variable_not_found` (404), `variable_limit_reached` (409), `file_too_large` (413) and
  `storage_limit_reached` (403) error codes.
- Google Play keys of an account: `playKeys.list`, `playKeys.upload` (a service account's
  JSON key file, sent as `multipart/form-data`; an upload under a name the account already has
  replaces that key's file and keeps its id), `playKeys.del` and `playKeys.check` (signs in to
  Google Play with the key and returns `status`: `accepted`, `refused`, `unreadable` or
  `unavailable`). The store key object (`StoreKey`) carries `store`, `kind`, `name`,
  `client_email`, `last_used_at`, `created` and `livemode`; never the key file. Scopes
  `store_keys:metadata` and `store_keys:write`.
- The `store_key_not_found` (404) and `store_key_invalid` (422) error codes. An account may
  check at most 10 keys a minute (`429 rate_limited`, `limit` `store_key_checks`).
- Signing credentials of an account: `signingCredentials.list`, `signingCredentials.upload` (an
  Android upload keystore in PKCS#12 format and its passwords, sent as `multipart/form-data`;
  JKS and JCEKS are refused with `422 signing_credential_invalid`, convert them with
  `keytool -importkeystore`; for one of the
  account's own apps or for every app; an upload under a name the scope already has replaces
  that keystore and keeps its id), `signingCredentials.generate` (VibeView makes a new Android
  upload keystore; the answer is its metadata only, never the keystore or its passwords; a
  name the scope already has is `409 signing_credential_exists`) and `signingCredentials.del`.
  `upload` and `del` take `confirm_signing_material_loss`. The signing credential object
  (`SigningCredential`) carries `app`, `platform`, `kind`, `name`, `fingerprint`, `generated`,
  `exported`, `created` and `livemode`. Scopes `signing:metadata` and `signing:write`.
- The `signing_credential_not_found` (404), `signing_material_not_exported` (409),
  `signing_credential_exists` (409), `signing_credential_busy` (409) and
  `signing_credential_invalid` (422) error codes. A `409 signing_credential_busy` (another
  request is creating a credential of that name) is retried after `Retry-After`.
- The `signing_material.exported` and `credential.export_required` event types are sent.
- Shares of build templates: a share carries `template` (the build template's id; `null` for a
  share that is not a template) beside `app`, in the shares list and in `share.*` events. A
  template share has `kind: "template"` and `app`, `app_name` and `platform` `null`.
- The `template.created`, `template.deleted`, `template.revision_published` and
  `template.revision_deleted` event types, sent when your organization changes a build
  template on the Partner page.
- The `template.variable_set` and `template.variable_deleted` event types, sent when your
  organization sets or deletes a variable of a build template on the Partner page. The event
  names the template and the variable, never its value.
- Registering an app without a binary: `apps.register(key, platform, { package_name, name,
initial_build_number? })` gives the account an app of its own, so its first build can be made
  in VibeView. `key` is your own id of the app; `platform` is `android` or `androidtv`. One app
  per key and platform: the first registration answers 201 and sends `app.registered`, a repeat
  answers 200 with the same app and its new `name` and `package_name`. It takes an
  `Idempotency-Key` (sent for you). `initial_build_number` raises the app's build-number
  counter so its next automatically numbered build gets at least that number.
- `apps.list({ external_app_key })`: the account's own apps registered with that key, one per
  platform.
- Every app carries `external_app_key` (the key of the account's own app; `null` without one
  and for an app shared with your partner) and `registered` (when the account's own app was
  registered, unix seconds; `null` for an app never registered and for a shared app).
- `apps.versions.list(app)` and `apps.versions.set(app, platform, { build_number })`: an own
  app's build-number counters (`app_version` objects). A set is never retried by the client
  (a repeat could give a number a build already used out again).
- The `package_name_locked` error code (409: the package can change only while the app has no
  stored binary (an upload or a build's output), no build in progress and no successful
  production build) and `app_version_not_found` (404: a `starting_after` the app has no build
  number for).
- The `app.registered` event is sent.
- Builds of an account: `builds.list` (newest first; `app` and `status` filters),
  `builds.retrieve`, `builds.logs` (from an `offset`, every secret value masked; read on from
  the answer's `offset`), `builds.downloadArtifact` (the file a successful production build
  made, as a stream: `body`, `size`, `contentType` and `filename`, resolved as soon as the file
  starts to arrive; `timeoutMs` bounds only that wait and it is never retried once it has
  started) and `builds.cancel` (a build already cancelled is returned unchanged, so it is
  retried like a read). The build object (`Build`) carries `app`, `app_build`, `platform`,
  `status` (`queued`, `running`, `succeeded`, `failed`, `cancelled`), `failure_reason`,
  `error_summary`, `source`, `build_number`, `minutes`, `minutes_over_limit`, `period`,
  `artifact` (`BuildArtifact`), `signing_credential`, `created`, `started`, `finished` and
  `livemode`; a log is a `BuildLog`. Scopes `builds:read` and `builds:write`.
- The `build_not_found` (404), `build_not_cancellable` (409), `build_not_finished` (409) and
  `artifact_unavailable` (410) error codes.
- The `build.started`, `build.succeeded`, `build.failed`, `build.cancelled` and
  `retention.expiring` event types are sent.
- Extra build minutes: `accounts.addExtraMinutes` takes `build_minutes` (1 to 100,000; a
  period's total at most 1,000,000) beside `streaming_minutes`; each is optional and at least one
  is required, and when both are sent both are added to the same period or neither is.
  `accounts.update` takes `extra.build_minutes` (what is left from now on, 0 to 100,000) beside
  `extra.streaming_minutes`, each optional. The account's `extra` carries `build_minutes`, what
  is left now. They are used once the period's `build_minutes_per_month` are used up and end
  with the period.
- `limits.build_time_limit_s` on `accounts.create` and `accounts.update`: an account's own build
  time limit in seconds, at least 60 and at most your contract's (`null` goes back to the
  contract's). The account's `limits` carry `build_time_limit_s`, the limit that applies.
- `builds.createFromTemplate` takes `time_limit_s`: that build's own time limit in seconds, from
  60 up to what it gets without it. The `Build` carries `time_limit_s`.
- `builds.createFromSource(params)`: a build of one of the account's own apps from its own
  project, sent as `source` (a gzip-compressed tar archive, the whole request at most 500 MB: a
  `Blob`, on Node 20 `fs.openAsBlob(path)`, or a `Uint8Array`, under `filename`, default
  `source.tar.gz`) with
  `app`, `command`, `artifact_path`, `distribution` (`production` or `simulator`) and optional
  `node`, `profile`, `auto_increment`, `time_limit_s`, `env` and `submit`. Answers the queued
  `Build`, its `source` `{ type: 'upload' }`. Sent with an `Idempotency-Key`; it waits 10
  minutes by default. Scope `builds:write` (`submit` also `submissions:write`).

### Changed

- A build's `source` carries `type`: `template` (made from a build template; `template` and
  `revision` as before) or `upload` (made from a project archive sent with the build;
  `template` and `revision` are `null`).
- A production build of an account's app now fails with `failure_reason` `package_mismatch`
  when the package it made is not the app's, whether the app was registered or uploaded (it was
  checked only for a registered app).

## [0.13.0] - 2026-11-24

### Added

- Pinned builds: `sessions.create` takes `build`, a build id of the session's `app` (the
  build's public id, as the organization that uploaded it reads it). The session installs that
  build instead of the app's newest. Every session carries `build` (the pinned build's id;
  `null` without a pin or once the pinned build is deleted), in reads and in `session.*`
  events, and `reuse` matches on it. A build that is not one of the app's, has expired or
  cannot run on the offering is `422 invalid_request` with `field: "build"`.

## [0.12.0] - 2026-11-24

### Added

- Sessions that can leave their app: `sessions.create` takes `confined` (`true` by default).
  `confined: false` asks for a session that is not held in its app (Home, the app switcher and
  the device's other apps work), only when your contract includes it; `app` is still required.
  Every session carries `confined`, in reads and in `session.*` events. A reuse matches it too:
  a confined and an unconfined session are never returned for each other.
- The `unconfined_sessions_not_allowed` error code (403: `confined: false` without it in your
  contract; nothing is created).

## [0.11.0] - 2026-11-24

### Added

- Labels and reuse for sessions: `sessions.create` takes `labels` (up to 10 pairs, keys and
  values 1 to 64 letters, digits and `. _ : -`; a key given twice keeps its last value) and
  `reuse: true` (needs a label), which returns the account's live session created with exactly
  the same labels, app and offering instead of a new one. Its answer is `SessionCreated`: the
  session plus `reused`. Every session carries `labels` (an empty object for none), in reads
  and in `session.*` events.
- The `session_create_in_progress` error code (409: another request with the same labels is
  creating the account's session). The client retries it like `idempotency_in_progress`.

## [0.10.0] - 2026-11-24

### Added

- `signVisitorToken({ embedKey, secret, account, subject, ttl })`: signs the visitor token a
  page passes to a partner embed key's frame (`#visitor_token=…`). The token names the account
  the visitor's session runs in (`acc`); the same `subject` in another account is another
  visitor. Sign it on your server. `VISITOR_TOKEN_MAX_TTL` (900 seconds) is the longest a
  token may live.
- The `visitor_account_required` and `visitor_account_invalid` error codes (403, answered to the
  embed frame): the token has no `acc`, or names no usable account of yours.
- `session.created` of a session one of your embed keys started carries `data.created_via`
  (`embed`), `data.embed_key` and `data.visitor`.

## [0.9.0] - 2026-11-24

### Added

- The `app_lost` session end reason: the session's app kept closing or leaving the screen and
  could not be brought back. A new session may work; if it keeps happening, check the app.

## [0.8.0] - 2026-11-24

### Added

- Extra streaming minutes: `accounts.addExtraMinutes(account, { streaming_minutes, period_start? })`
  gives an account minutes beyond its `streaming_minutes_per_month` for one period (used once
  the period's monthly minutes are used up, ending with the period; sent with an
  `Idempotency-Key`, so a retry never adds twice). `accounts.update(account, { extra: {
streaming_minutes } })` sets what is left. The account carries `extra` (`streaming_minutes`
  left now, `expires_at`). `AccountExtraMinutesParams`.
- The `extra_not_applicable` error code (409: the account's `streaming_minutes_per_month` is
  `"unlimited"`).
- `session.streaming_seconds`: the session's metered streaming time (also on `session.ended`).
- `cutoff.period` on `session.cutoff_warning`: the account period the session is measured
  against (its `start` is the `period_start` that extends it).

### Changed

- `period_change_blocked` (409) is also answered for a change of anchor day to today's day while a
  session or build that started before today is still running (the rule: anything started before
  the period the change would make current). A change to a later day is refused as before.
- An account's sessions are warned 120 seconds or less before its streaming limit and end at
  it (they were warned after it and ended a minute later). `cutoff.ends_at` is the estimated
  moment the limit is reached at the current rate.

## [0.7.0] - 2026-11-24

### Added

- Account periods: an account's monthly limits now count in its own period, which starts on
  its `period_anchor_day` (1 to 31; the day it was created unless you set another). The
  account carries `period_anchor_day` and `period` (`start`, `end`); `accounts.create` and
  `accounts.update` take `period_anchor_day`. A change cuts the current period at the next
  occurrence of the new day.
- The `period_change_blocked` error code (409: a session or build that started before the
  account's current period is still running; retry once it has ended).

### Changed

- `usage.period`, `current_period` and an account's `usage.threshold` lines are the
  account's period instead of the calendar month. `streaming_minutes_per_month` and
  `build_minutes_per_month` count per period. Usage records and their default range stay
  per calendar month (UTC).

## [0.6.0] - 2026-11-24

### Changed

- `sessions.create()` needs `app`: a session without one is refused (`422 invalid_request`,
  `field: "app"`). The type still marks it optional, so a later change can lift the rule
  without a type change.
- A session stays in its app: `sessions.launchApp()` of another app and `sessions.control()`
  of a button or key that leaves the app (Home, the app switcher, Lock, Siri) answer
  `409 app_not_in_session`. The `press_button` agent tool for those buttons, and `open_url`
  on iOS, answer `ok: false` with `reason: "app_not_in_session"`.
- A session's app must be in front before the device takes input or a screen read: until the
  session has opened its app, and while another app is in front (the app is being brought
  back), `sessions.control()`, `sessions.launchApp()` and `sessions.runAgentTool()` (every
  tool, reads included) answer `409 session_not_ready`. Retry in a few seconds.
- `SessionRunAgentToolResult.reason` is now `string | null` instead of a union of known
  values: new reasons may appear, so handle one you do not know as `action_failed`. The
  known values are listed in its documentation (`app_not_in_session` is new).

### Added

- The `app_not_in_session` and `session_not_ready` error codes (409), and the
  `app_not_in_session` agent tool result reason.

## [0.4.0] - 2026-11-24

### Added

- `embedKeys.list()`: your partner's embed keys on the apps your organization shares with it
  (`EmbedKey`, `EmbedKeyListParams`; scope `accounts:read`). Keys are created and managed on
  the Partner page and start serving sessions with a later release.
- The `embed_key.created`, `embed_key.updated`, `embed_key.revoked` (with `data.reason`:
  `requested`, `share_removed` or `partner_terminated`), `embed_key.secret_rotated` and
  `embed_key.secret_revealed` event types, and the `embed_key_not_found` error code.

## [0.3.0] - 2026-11-23

### Added

- `apps.list()` and `apps.retrieve()`: the apps an account can start a session on, its own
  and those your organization shares with your partner (`App`, `AppListParams`; `access` is
  `own` or `shared`). `sessions.create({ app })` accepts a shared app's id.
- The `app_unavailable` session end reason: the app the session was started on is no
  longer shared with the account (its share was removed).
- The `app_blocked` (403: the app is not allowed to run) and `app_cannot_run` (409: the
  app's build cannot run on the device the session asked for) error codes.

### Changed

- The `app_not_found` error now reads "No app this account can use has that id." (its code
  and status are unchanged).

## [0.2.0] - 2026-11-23

Not published on its own: these changes first shipped in 0.3.0.

### Added

- `shares.list()`: the apps your organization shares with your partner (`Share`,
  `ShareListParams`), the `share.created` and `share.deleted` event types (`share.deleted`
  carries `data.reason`), and the `share_not_found` error code.

## [0.1.0] - 2026-11-23

### Added

- `VibeView`, a server-side client for the VibeView Partner API, with a partner key
  (`apiKey`) or an account access token (`accessToken`); `withAccount` acts in one account.
- One method per operation of the API: accounts, access tokens, contract, events, webhook
  endpoints and deliveries, partner and account usage, device pools, sessions (create, start,
  keep alive, control, launch an app, agent tools, end) and collab credentials.
- Request and answer types generated from the API's OpenAPI document.
- Retries of the calls that are safe to repeat, with `Retry-After` honoured (up to 60 seconds)
  and an `Idempotency-Key` sent on every call the API takes one on, the same on each retry.
- Lost-answer recovery for access tokens (`onAlreadyCreated`).
- Pagination: `nextPage()` and `for await` over every item of a list.
- Errors: `APIError` (with `code`, an open set, and `ERROR_CODES`), `RateLimitError`,
  `ConnectionError`, `TimeoutError`, `AbortedError`, all extending `VibeViewError`; no error
  shows a key or a token.
- Webhook verification: `VibeView.webhooks.verify` (Standard Webhooks signatures over the raw
  body, a 5-minute timestamp tolerance, secret rotation) and `WebhookVerificationError`.
- Event types: `EVENT_TYPES`, `KnownEventType` and `EventType` (an open set).
- A server-only guard: a browser bundle gets a stand-in that throws.
- ES module and CommonJS builds, with types, for Node 20 or newer.
