# @vibeview/platforms

The server-side TypeScript client for the [VibeView Partner API](https://vibeview.io/docs/platforms/overview):
create an account for each of your customers, mint access tokens, and run sessions on live
devices from your server.

- Typed requests and answers, generated from the API's OpenAPI document.
- Safe retries: an idempotency key on every call the API takes one on, `Retry-After` honoured.
- Lost-answer recovery for access tokens.
- Webhook verification (Standard Webhooks signatures, checked against the raw body).
- Small: one dependency, [`standardwebhooks`](https://www.npmjs.com/package/standardwebhooks),
  for webhook signatures. Runs on Node 20 or newer.

## Install

```sh
npm install @vibeview/platforms
```

## Server only

This package holds your partner key. It runs on your server, on Node 20 or newer. A bundle built for a browser gets a stand-in that throws "server-only" as soon as it
loads. A browser never gets your key or an access token: give it a collab credential
(`sessions.collab.update`) for one session instead.

Test server code that uses this package in a Node test environment: a browser-like one
(jsdom) resolves the browser entry, which throws "server-only".

## Quickstart

Create a key on the **Partner** page in the dashboard: a test partner's key starts with
`vvp_test_…`, a live partner's with `vvp_live_…`. The key is all the client needs: the
first call that needs your partner id (or `partner.retrieve()`, which the client then reuses)
asks the API which partner the key belongs to, once, and the client keeps the answer.

- That lookup is at most `1 + maxRetries` requests, with the client's own `maxRetries` and
  `timeoutMs`. A call's own `timeoutMs` or `signal` only bound how long that call waits for
  it; a call's own `maxRetries` does not apply to it.
- Create the client once per process (or pass the `partner` option, `ptn_…`) so the lookup
  is not repeated.
- When the lookup fails, the call that needed it throws the lookup's error, with the same
  classes as any call (`APIError`, `ConnectionError`, …); the next call tries again.

```ts
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY }); // vvp_test_… or vvp_live_…

// Which partner and environment this key belongs to.
const me = await vibeview.partner.retrieve();
console.log(me.id, me.environment);

// One account per customer. Find it again by your own id before you create one.
// period_anchor_day: the day of the month its limits reset (defaults to the day it is created).
const account =
  (await vibeview.accounts.findByExternalRef('cust_1042')) ??
  (await vibeview.accounts.create({
    external_ref: 'cust_1042',
    display_name: 'Northwind',
    period_anchor_day: 15,
  }));
console.log(account.period.start, account.period.end); // its current period, unix seconds

// A short-lived access token for that account only.
const token = await vibeview.accounts.tokens.create(account.id, {
  scopes: ['sessions:read', 'sessions:write'],
  ttl_seconds: 3600,
});
console.log(token.expires_at);

// Every account of yours, page after page.
for await (const each of vibeview.accounts.list({ limit: 100 })) {
  console.log(each.id, each.external_ref, each.status);
}
```

## Acting in an account

Calls under `/partners/{ptn}` (accounts, tokens, contract, shares, embed keys, template revisions, events,
webhook endpoints and deliveries, `partnerUsage`) take your partner key. Calls that act in
one account (`sessions`, `devicePools`, `apps`, `usage`) need that account: with a partner key, name
it with `withAccount` (sent as the `VibeView-Account` header); an access token is bound to
its account already.

```ts
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
const customer = vibeview.withAccount('org_95aa9b33d49e3752');
const sessions = await customer.sessions.list({ limit: 10 });
// The apps the account can start a session on: its own and those you share with your partner.
const apps = await customer.apps.list();

// Or with an access token minted for the account:
const scoped = new VibeView({ accessToken: process.env.VIBEVIEW_TOKEN });
const pools = await scoped.devicePools.list();
console.log(sessions.data.length, apps.data.length, pools.data.length);
```

## Extra minutes

Give an account streaming minutes beyond its `streaming_minutes_per_month` for its current
period: they are used once the period's monthly minutes are used up, and end with the period
(`extra.expires_at`). Add a slice when a session starts and another when it is warned; the
client sends an `Idempotency-Key` with each, so a retry never adds twice.

```ts
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
const account = await vibeview.accounts.addExtraMinutes('org_95aa9b33d49e3752', {
  streaming_minutes: 30,
});
console.log(account.extra.streaming_minutes, account.extra.expires_at);

// On session.cutoff_warning: add to the period the warning names (a session that started
// in the previous period is still measured against it).
const periodStart = 1794700800; // the event's data.cutoff.period.start
await vibeview.accounts.addExtraMinutes(account.id, {
  streaming_minutes: 30,
  period_start: periodStart,
});

// At session.ended: settle with session.streaming_seconds, then set what is left. The set
// applies to the whole account: keep what its other running sessions still hold (0 only when
// none is running), or they lose those minutes and end.
const stillHeldByOtherSessions = 0; // your own record of the slices the other sessions hold
await vibeview.accounts.update(account.id, {
  extra: { streaming_minutes: stillHeldByOtherSessions },
});
```

Extra build minutes work the same way, beyond `build_minutes_per_month`: send `build_minutes`
(alone or beside `streaming_minutes`, in which case both are added or neither is), and read what
is left in `extra.build_minutes`. A build that ran past them counts its minutes over the limit.
Extra Mac build minutes (`build_minutes_mac`) work the same way for iOS and Apple TV builds,
beyond `build_minutes_mac_per_month`.

```ts
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
const account = await vibeview.accounts.addExtraMinutes('org_95aa9b33d49e3752', {
  build_minutes: 60,
});
console.log(account.extra.build_minutes);

// Cap one account's builds below your contract's build_time_limit_s (null: back to it).
await vibeview.accounts.update(account.id, { limits: { build_time_limit_s: 1200 } });
```

## Register an app

Give an account an app of its own without uploading a binary, so its first build can be made in
VibeView. `key` is your own id of the app; `platform` is `android`, `androidtv`, `ios`, `tvos`,
`roku`, `tizen` or `webos`, and `package_name` is the app's package name or, on `ios` and `tvos`,
its bundle id (letters, digits, `-` and `.`, at most 155 characters); on `tizen` (Samsung) and
`webos` (LG) the app id its package declares, and on `roku` a name you choose for the channel. A
Roku, Samsung or LG app needs a contract that includes sessions on physical TVs (else
`403 capability_disabled`). An iPhone app and an Apple TV app of one
bundle id are two apps, one per platform. One app per key and platform: the first registration
answers 201 (and sends `app.registered`), a repeat answers 200 with the same app, its `name` and
`package_name` set to the new values. The package can change only while the app has no stored
binary (an upload or a build's output), no build in progress and no successful production build;
otherwise `409 package_name_locked`.
For an app already in the store, `initial_build_number` raises the app's build-number counter
so its next automatically numbered build gets at least that number. Without it numbering starts
at 1: VibeView does not read the store's build numbers (App Store Connect or Google Play).

```ts
import { VibeView } from '@vibeview/platforms';

const customer = new VibeView({ apiKey: process.env.VIBEVIEW_KEY }).withAccount(
  'org_95aa9b33d49e3752',
);
const app = await customer.apps.register('shop-42', 'android', {
  package_name: 'com.example.shop42',
  name: 'Shop 42',
  initial_build_number: 100000042,
});
console.log(app.id, app.lastResponse.status === 201 ? 'registered' : 'already registered');

const [same] = (await customer.apps.list({ external_app_key: 'shop-42' })).data;
const versions = await customer.apps.versions.list(app.id);
await customer.apps.versions.set(app.id, 'android', { build_number: 100000050 });
console.log(same?.id, versions.data.length);
```

## Upload an app

`apps.upload` stores a runnable build in the account: an Android or Android TV `.apk`, an iOS or
Apple TV simulator build (a zipped `.app`), or, when your contract includes sessions on physical
TVs, a Roku channel `.zip`, a Samsung `.wgt` or an LG `.ipk`; at most
500 MB. The binary decides the app: a new
one, or a new build of the account's app of its package, or of the app your `external_app_key`
names (a registered app gets its first build). For an `.apk` that is both a phone app and a TV app
(VLC is one), `platform: 'android'` or `'androidtv'` says which app it becomes. `apps.uploadBuild` adds a build to one of the
account's own apps. Both answer the app build: `201` for a new file, `200` when the same file is
already stored (`lastResponse.status`). A new file also sends `app.uploaded`. On Node 20,
`fs.openAsBlob` hands the file over without reading it into memory first; these two calls wait
up to 10 minutes by default (`timeoutMs` changes it).

```ts
import { openAsBlob } from 'node:fs';
import { VibeView } from '@vibeview/platforms';

const customer = new VibeView({ apiKey: process.env.VIBEVIEW_KEY }).withAccount(
  'org_95aa9b33d49e3752',
);
const file = await openAsBlob('build/app-release.apk');
const uploaded = await customer.apps.upload({
  file,
  filename: 'app-release.apk',
  external_app_key: 'shop-42',
});
console.log(
  uploaded.app,
  uploaded.id,
  uploaded.lastResponse.status === 201 ? 'stored' : 'already stored',
);

const next = await customer.apps.uploadBuild(uploaded.app, {
  file: await openAsBlob('build/app-release-2.apk'),
  filename: 'app-release-2.apk',
  note: 'nightly',
});
console.log(next.runnable);
```

## Delete an app

`apps.del` deletes one of the account's own apps with its app builds and their files;
`apps.builds.del` deletes one app build. The account's live sessions on the app, or running that
build, end `app_unavailable` in the same request.

```ts
import { VibeView } from '@vibeview/platforms';

const customer = new VibeView({ apiKey: process.env.VIBEVIEW_KEY }).withAccount(
  'org_b4cc224dfd904062',
);

await customer.apps.builds.del('m4t8w2kq9dxa');
const gone = await customer.apps.del('Hq7tWc2xLp');
console.log(gone.deleted);
```

An app with a cloud build in progress, or a store submission that has not finished, is
`409 app_in_use`: wait for it, or cancel the build. A keystore VibeView generated for the app that
signed a build and was never exported is `409 signing_material_not_exported`; pass
`{ confirm_signing_material_loss: true }` to delete it with the app. A repeat is `404`.

## Pin a build

A session installs its app's newest build. To start one on a specific build, pass its build id
as `build` (the build's public id: `apps.builds.list` lists the builds of the account's own
apps, each with `runnable`; the organization that uploaded a shared app reads its builds in its
own list). The session's `build` confirms the pin; it is `null` for a session
that follows the newest build, or once the pinned build has been deleted. A build that is not one of the app's, whose file has expired or
that cannot run on the offering is refused with `422 invalid_request` and `field: "build"`.

```ts
import { VibeView } from '@vibeview/platforms';

const customer = new VibeView({ apiKey: process.env.VIBEVIEW_KEY }).withAccount(
  'org_95aa9b33d49e3752',
);
const builds = await customer.apps.builds.list('app_3f9c2a1b7d', { limit: 5 });
console.log(builds.data.filter((b) => b.runnable).map((b) => b.id));
const session = await customer.sessions.create({
  device_type: 'ios',
  device_category: 'phone',
  model: 'iPhone 16',
  os_version: 'iOS 18.6',
  app: 'app_3f9c2a1b7d',
  build: 'k3x9q2abm7tw',
});
if (session.build !== 'k3x9q2abm7tw') throw new Error('not pinned');
```

## Install a newer build

`sessions.install` installs a build of the session's app into an active session and opens it
(the app restarts); the answer is the session, its `installed_build` the build installed last.
It waits for the install (7 minutes by default). Only a build of the session's own app, on
every session (`app_not_in_session` for another). One install at a time per session: a second
while one runs is `session_not_ready`. If the install fails (`install_failed`), the session
keeps its previous build when the device can still show it; otherwise the session ends. If it
does not finish in time (`install_timeout`), the session ends (`infrastructure_error`): start a
new session with the build. If it could not reach the device (`device_unreachable`), the
session keeps its previous build. It is never retried: read `installed_build` before you send
it again.

```ts
import { VibeView } from '@vibeview/platforms';

const customer = new VibeView({ apiKey: process.env.VIBEVIEW_KEY }).withAccount(
  'org_95aa9b33d49e3752',
);
const session = await customer.sessions.install('ea2d0d1a-a6ee-498f-ba17-26dd51469efc', {
  build: 'm4t8w2kq9dxa',
  launch_params: { screen: 'cart' },
});
console.log(session.installed_build); // 'm4t8w2kq9dxa'
```

## Labels and reuse

Tag a session with `labels` (up to 10 pairs of 1 to 64 letters, digits and `. _ : -`; not for
personal data). With `reuse: true`, a live session of the account (pending, starting or
active) created through `sessions.create` with exactly the same labels, app, build, `confined`
and device offering is returned instead of a new one, with `reused: true`, however many of your
workers ask at once. With a `build`, that session's `installed_build` must be that build too (or
none yet). Its `launch_params` are not applied again.

```ts
import { VibeView } from '@vibeview/platforms';

const customer = new VibeView({ apiKey: process.env.VIBEVIEW_KEY }).withAccount(
  'org_95aa9b33d49e3752',
);
const preview = await customer.sessions.create({
  device_type: 'ios',
  device_category: 'phone',
  model: 'iPhone 16',
  os_version: 'iOS 18.6',
  app: 'app_3f9c2a1b7d',
  labels: { project: 'p-42', purpose: 'preview' },
  reuse: true,
});
// Always start: a reused session may never have been started by the worker that created it,
// and starting a session that is already starting or active returns it as it is.
const started = await customer.sessions.start(preview.id);
console.log(preview.reused, started.status, started.labels);
```

## Sessions that can leave their app

A session stays in its app by default. When your contract includes it, `confined: false` creates
one that can leave it: Home, the app switcher and the device's other apps work, for your server
and your users, and nothing brings the app back. Without it in your contract the call throws
`unconfined_sessions_not_allowed`.

```ts
import { VibeView } from '@vibeview/platforms';

const customer = new VibeView({ apiKey: process.env.VIBEVIEW_KEY }).withAccount(
  'org_95aa9b33d49e3752',
);
const session = await customer.sessions.create({
  device_type: 'ios',
  device_category: 'phone',
  model: 'iPhone 16',
  os_version: 'iOS 18.6',
  app: 'app_3f9c2a1b7d',
  confined: false,
});
console.log(session.confined); // false
```

## Sessions on physical TVs

When your contract includes sessions on physical TVs (`caps.concurrent_tv_sessions` above 0),
`devicePools.list` also lists physical Roku, Samsung and LG TVs (`type` `roku`, `tizen` or
`webos`, `category` `tv`), and `sessions.create` starts one like any other offering, with an app
of that platform. A TV session always needs an app and always stays in it. Your accounts
together hold at most `caps.concurrent_tv_sessions` of them at once (else
`partner_concurrent_tv_sessions_limit`); without TVs in your contract a create throws
`capability_disabled`. TV apps work by focus: drive them with the agent tools `press_button` and
`tap_focused_tv`. Samsung TV sessions take no `launch_params`. Roku, Samsung and LG apps cannot
be embedded.

## Google Play keys

Each account can hold its own Google Play keys: a service account's JSON key file, which
VibeView never returns. Upload one under a name (default `play`); an upload under a name the
account already has replaces that key's file and keeps its id.

```ts
import { readFile } from 'node:fs/promises';
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
const customer = vibeview.withAccount('org_2f9c0a7d41e3b856');
const key = await customer.playKeys.upload({
  name: 'play',
  file: await readFile('service-account.json'),
});
const check = await customer.playKeys.check(key.id);
console.log(key.client_email, check.status);
```

Each account can also hold App Store Connect API keys: a team key's `.p8` file with the team's
issuer id and the key's id (an individual key cannot be used). Apple checks the key before it is
saved: a key Apple refuses is `422 store_key_invalid`, and when Apple gives no usable answer
nothing is saved and the upload is `503 store_unavailable` (retried, with the same
`Idempotency-Key`). Uploads and key checks share the account's 10 store calls a minute
(`429 rate_limited`, `limit` `store_key_checks`). A check also says what Apple let the key read
in its team (`capabilities`): a read, never proof that the key may upload or create anything.

```ts
import { readFile } from 'node:fs/promises';
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
const customer = vibeview.withAccount('org_2f9c0a7d41e3b856');
const asc = await customer.appStoreKeys.upload({
  name: 'team',
  issuer_id: '69a6de7e-1234-47e3-a053-5b8c7c11a4d1',
  key_id: 'ABC123DEFG',
  file: await readFile('AuthKey_ABC123DEFG.p8'),
});
const report = await customer.appStoreKeys.check(asc.id);
console.log(report.status, report.capabilities);
```

Each account can also hold Amazon Appstore keys: the client ID and client secret of a security
profile attached to the App Submission API in the Amazon Developer Console. Amazon checks them
before they are saved (a sign-in for the App Submission API): credentials Amazon refuses are
`422 store_key_invalid`, and when Amazon gives no usable answer nothing is saved and the upload
is `503 store_unavailable` (retried, with the same `Idempotency-Key`). The client secret is
write-only: it is never returned. Uploads count with the key checks toward the account's 10
store calls a minute.

```ts
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
const customer = vibeview.withAccount('org_2f9c0a7d41e3b856');
const amazon = await customer.amazonKeys.upload({
  name: 'amazon',
  client_id: process.env.AMAZON_CLIENT_ID!,
  client_secret: process.env.AMAZON_CLIENT_SECRET!,
});
const checked = await customer.amazonKeys.check(amazon.id);
console.log(amazon.client_id, checked.status);
```

## Signing credentials

Each account can hold its own Android upload keystores, for one of its apps or for every app of
the account. Upload the keystore an app already uses, or have VibeView generate one: a keystore
file or its passwords are never returned to your server.

```ts
import { readFile } from 'node:fs/promises';
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
const customer = vibeview.withAccount('org_2f9c0a7d41e3b856');
const uploaded = await customer.signingCredentials.upload({
  name: 'release',
  app: 'Hq7tWc2xLp',
  file: await readFile('upload-keystore.p12'),
  store_password: process.env.STORE_PASSWORD!,
  key_password: process.env.KEY_PASSWORD!,
  key_alias: 'upload',
});
const generated = await customer.signingCredentials.generate({ name: 'new-app' });
console.log(uploaded.fingerprint, generated.generated);
```

An upload under a name the scope already has replaces that keystore and keeps its id.
Generating never replaces a credential: a name the scope already has is
`409 signing_credential_exists`. Only PKCS#12 keystores are accepted (convert a JKS one with
`keytool -importkeystore -srckeystore <file>.jks -destkeystore <file>.p12 -deststoretype PKCS12`);
the keystore is opened before it is stored: it must open with its passwords and alias, and its
certificate must be valid until at least 22 October 2033.

For an iOS or tvOS app, a credential is an Apple distribution certificate with the app's App Store
profile. Upload the customer's own (`file` is the `.p12` with its private key), or have VibeView
make one in the customer's Apple team with the account's App Store Connect key (see
`appStoreKeys`). The app's platform decides the kind. Generating an Apple certificate, and deleting
one with `revoke_certificate`, need `store_keys:write` as well as `signing:write`: they use the
account's App Store Connect key.

```ts
import { readFile } from 'node:fs/promises';
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
const customer = vibeview.withAccount('org_2f9c0a7d41e3b856');
const certificate = await customer.signingCredentials.upload({
  name: 'app-store',
  app: 'Ios7tWc2xL',
  file: await readFile('distribution.p12'),
  p12_password: process.env.P12_PASSWORD!,
  profile: await readFile('App_Store.mobileprovision'),
});
const made = await customer.signingCredentials.generate({
  name: 'app-store',
  app: 'Tv7tWc2xLp',
  asc_key: 'team',
});
console.log(certificate.expires, made.generated);
```

An uploaded certificate must open with `p12_password` and be an Apple distribution certificate
that has not expired; its profile must be an App Store profile of the app's platform, include that
certificate and be for exactly the app's bundle id. A generate reaches Apple: it registers the
bundle id if Apple does not know it, reuses the distribution certificate VibeView already made in
that team for the account (or makes one), and makes a profile. It takes one of the account's 10
store calls a minute. A team at Apple's limit of distribution certificates is
`409 apple_certificate_limit`: revoke one in the Apple Developer account, or upload the
certificate instead. `expires` is the earlier of `certificate_expires` and `profile_expires`.
Generate reuses the team's certificate only while it ends more than 30 days from now and Apple
still holds it. A bundle id VibeView registers has no capabilities: enable the ones the app needs
in the Apple Developer account first, or upload your own profile. A certificate a failed generate
made is revoked again, so `generate` is safe to retry (the client retries `503 store_unavailable`
and `409 signing_credential_busy` itself, and waits 60 seconds by default). Deleting a credential
revokes nothing at Apple unless you ask: `del(id, { revoke_certificate: true })` revokes the
certificate VibeView generated (never exported, and held by no other credential) before the
credential is deleted.

For a Samsung TV or Roku app, a credential is uploaded, never generated, and only while your
contract includes sessions on physical TVs (otherwise `403 capability_disabled`). A Samsung
certificate is the customer's author and distributor `.p12` files from
Samsung's Certificate Manager, each with its password; its `expires` is the earlier of `certificate_expires` and
`distributor_certificate_expires`. A Roku key is the signed package Roku's `genkey` made and its
password; VibeView checks it on a Roku after the upload (`verification`, an open set:
`verifying`, then `verified` with the key's Dev ID as `fingerprint`, or `invalid`; `unverified`
when the check could not finish: check it again with `signingCredentials.check(id)`). Both may be
for one app or for every app of the account of that platform. An account's Samsung certificate
also gets `credential.expiring` 30 and 7 days before its `expires`.

```ts
import { readFile } from 'node:fs/promises';
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
const customer = vibeview.withAccount('org_2f9c0a7d41e3b856');
const samsung = await customer.signingCredentials.upload({
  name: 'samsung',
  file: await readFile('author.p12'),
  author_password: process.env.AUTHOR_PASSWORD!,
  distributor: await readFile('distributor.p12'),
  distributor_password: process.env.DISTRIBUTOR_PASSWORD!,
});
const roku = await customer.signingCredentials.upload({
  name: 'roku',
  file: await readFile('roku-key.pkg'),
  password: process.env.ROKU_KEY_PASSWORD!,
});
console.log(samsung.expires, roku.verification);
```

## Build variables

An account's builds get its build variables as environment variables: values, or files (a
`google-services.json`). Each is set by name for the whole account or one of its own apps (`app`),
and for every build profile or one (`profile`); setting a name its scope already has replaces it
and keeps its id. A value is never returned, and neither is a `secret`'s hint.

```ts
import { readFile } from 'node:fs/promises';
import { VibeView } from '@vibeview/platforms';

const customer = new VibeView({ apiKey: process.env.VIBEVIEW_KEY }).withAccount(
  'org_2f9c0a7d41e3b856',
);
await customer.buildVariables.set({
  name: 'API_URL',
  value: 'https://api.example.com',
  visibility: 'plain',
  app: 'Hq7tWc2xLp',
});
const file = await customer.buildVariables.upload({
  name: 'GOOGLE_SERVICES_JSON',
  visibility: 'secret',
  app: 'Hq7tWc2xLp',
  file: await readFile('google-services.json'),
  filename: 'google-services.json',
});
const page = await customer.buildVariables.list({ app: 'Hq7tWc2xLp' });
await customer.buildVariables.del(file.id);
console.log(page.data.map((v) => v.name));
```

## Template revisions

A release pipeline publishes a revision of one of your build templates with a publish key: a
key that holds `templates:publish` and no other scope, with an IP allowlist of /16 or narrower
networks (/32 for IPv6), called from one of its addresses. Keep it separate from the key that
starts builds. Publishing
the same manifest and archive again answers the same revision, so a retry is safe; builds name
the revision by its `id`.

```ts
import { readFile } from 'node:fs/promises';
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_PUBLISH_KEY });
const revision = await vibeview.templates.revisions.publish('tpl_3f9a2c7d1e4b6a58', {
  manifest: {
    platforms: {
      android: {
        command: 'yarn install && yarn build:android',
        artifact_path: 'android/app/build/outputs/bundle/release/app-release.aab',
        distribution: 'production',
      },
    },
    variables: ['BRAND_ID'],
  },
  source: await readFile('release.tar.gz'),
});
console.log(revision.id);
```

## Publish from GitHub Actions

A GitHub Actions workflow can publish a template revision with no stored key. Register the
workflow as a trusted publisher of the template on the Partner page, give its job
`permissions: id-token: write`, then: get the job's OIDC token for the audience `vibeview`,
exchange it with a client that holds no credential, publish with the publish credential it
returns (valid 15 minutes, for that template only), and revoke the credential.

```ts
import { readFile } from 'node:fs/promises';
import { getIDToken } from '@actions/core';
import { VibeView } from '@vibeview/platforms';

const partner = 'ptn_8d2e4f6a1b3c5d7e';
const template = 'tpl_3f9a2c7d1e4b6a58';
const { credential } = await new VibeView({}).oidc.exchange({
  partner,
  template,
  token: await getIDToken('vibeview'),
});
const publisher = new VibeView({ publishCredential: credential, partner });
try {
  const revision = await publisher.templates.revisions.publish(template, {
    manifest: JSON.parse(await readFile('vibeview-template.json', 'utf8')),
    source: await readFile('release.tar.gz'),
  });
  console.log(revision.id, revision.published_by);
} finally {
  await publisher.oidc.revokeCredential();
}
```

A client with no credential can only call `oidc.exchange`, and a client with a publish
credential only `templates.revisions.publish` and `oidc.revokeCredential`: any other call fails
before a request is sent. Each token is good once: on a network error during the exchange, ask
GitHub for a new token and exchange again. A revision published this way has
`published_by.type` `trusted_publisher`; one a test partner's workflow published is for test
accounts only.

## Builds

Start a build of one of the account's own apps from a build template your organization
shares with you (with `submit`, it is sent to Google Play, the Amazon Appstore or TestFlight once it succeeds), read the
account's builds, follow a build's log, download what it made and cancel one.

```ts
import { APIError, VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
const customer = vibeview.withAccount('org_2f9c0a7d41e3b856');
try {
  const queued = await customer.builds.createFromTemplate(
    {
      app: 'Hq7tWc2xLp',
      source: {
        template: 'tpl_3f9a2c7d1e4b6a58',
        revision: '9b0e6f2d4c8a1e3b5d7f9a1c3e5b7d9f1a3c5e7b9d1f3a5c7e9b1d3f5a7c9e1b',
      },
      env: { BRAND_ID: 'acme' },
      submit: { track: 'internal', play_key: 'release' },
    },
    { idempotencyKey: 'build-acme-42' },
  );
  console.log(queued.id, queued.status); // "queued"
} catch (err) {
  if (err instanceof APIError && err.code === 'signing_not_ready') {
    // Upload or generate a keystore for the app, then retry with the same key.
  } else {
    throw err;
  }
}
```

`env` gives values for this build only, for names the revision declares (another name is
`422 invalid_request`); they are never returned. `submit` needs the `submissions:write` scope
as well; its refusals (a missing store key, a test partner's track) come before the build is
queued. For an iOS or Apple TV app, `submit` takes the TestFlight shape (`store: 'app_store'`,
`asc_key`, `beta_groups`, `release_notes`, `uses_non_exempt_encryption`); creating the build never
asks App Store Connect, so a TestFlight group problem shows up on the submission, not on the
build create. For an Android app's `.apk`, `submit` may take the Amazon Appstore shape (`store:
'amazon'`, `amazon_key`, `amazon_app_id`, `release_notes`); creating the build never asks Amazon.
A production build needs a keystore of the
account (`409 signing_not_ready`). A revision entry with `distribution: "simulator"` makes an
app build of the app that sessions can run instead (the build's `app_build` once it succeeds,
and an `app.uploaded` event); it needs no keystore and takes no `submit`. When no builder that can run it is online the API answers
`503 build_capacity_offline` with `Retry-After: 120`, longer than the client waits on its own
(60 seconds), so the client throws: call again after `err.retryAfterMs` milliseconds with the
same `idempotencyKey`. While VibeView is
being updated the call may briefly answer `405`, which the client does not retry: nothing was
queued, so call again after a short wait with the same `idempotencyKey` (pass your own: the
client makes a new key for each call).

Or build the account's app from its own project: send the project as a gzip-compressed tar
archive (the whole request at most 500 MB). On Node 20, `fs.openAsBlob(path)` sends the file without reading it
into memory first; the call waits 10 minutes by default.

```ts
import { openAsBlob } from 'node:fs';
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
const customer = vibeview.withAccount('org_2f9c0a7d41e3b856');
const queued = await customer.builds.createFromSource(
  {
    source: await openAsBlob('project.tar.gz'),
    app: 'Hq7tWc2xLp',
    command: './gradlew bundleRelease',
    artifact_path: 'app/build/outputs/bundle/release/app-release.aab',
    distribution: 'production',
    auto_increment: true,
    env: { API_URL: 'https://api.acme.example' },
  },
  { idempotencyKey: 'source-build-acme-42' },
);
console.log(queued.id, queued.source); // { type: 'upload', template: null, revision: null }
```

The command runs at the archive's top level; the account's and the app's variables apply,
and `env` adds values for this build only (any valid name VibeView does not reserve; never
returned). Signing, minutes, limits, `submit` and the refusals are those of a template build.
An iOS or Apple TV app builds the same way on the Mac builders: a `production` build makes a
signed `.ipa` with the app's Apple distribution certificate (`409 signing_not_ready` without a
usable one), a `simulator` build a simulator `.app` for sessions; `xcode` picks the Xcode
version (for example `xcode: '26.5'`), and the build counts Mac build minutes. `submit` is for
Android and Android TV apps (Google Play) and iOS and Apple TV apps (TestFlight). With physical
TVs in your contract, Roku, Samsung and LG apps build the same way: a production build makes a
Samsung `.wgt` signed with the app's Samsung certificate, an LG `.ipk`, or a Roku `.pkg` signed
with its Roku key; a simulator build makes a package the account's sessions can run.
The archive is removed once the build ends; leave `node_modules` and build outputs
out of it (they are not refused, but they make the upload and the build slower).

```ts
import { createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
const customer = vibeview.withAccount('org_2f9c0a7d41e3b856');
const build = await customer.builds.retrieve('Rb4kT9wQxZ');
const log = await customer.builds.logs(build.id, { offset: 0 });
console.log(build.status, build.failure_reason, log.content);
if (build.artifact?.available) {
  const file = await customer.builds.downloadArtifact(build.id);
  await pipeline(
    Readable.fromWeb(file.body as NodeReadableStream<Uint8Array>),
    createWriteStream(file.filename ?? 'artifact'),
  );
}
```

`builds.downloadArtifact` resolves as soon as the file starts to arrive and hands over its
`body` as a stream, with its `size`, `contentType` and `filename`: write it to a file without
holding it in memory, and check it against `build.artifact.sha256` if you like. `timeoutMs`
bounds only the wait for the file to start, and the call is never retried once it has; the
call's `signal` stops the stream. A body that stalls has no time limit of its own: to bound
the whole download, pass `signal: AbortSignal.timeout(600_000)` (or your own controller's
signal). A build still queued or running is `409 build_not_finished`,
one with nothing to download `410 artifact_unavailable`.

`builds.list` takes `app` and `status`. `builds.cancel` returns the build, `cancelled`; a build
already cancelled comes back unchanged, so it is retried like a read. A build that a builder
starts sends `build.started`; every build sends exactly one of `build.succeeded`,
`build.failed` or `build.cancelled` when it ends, including one that ends before a builder
starts it (refused, or cancelled while queued), which sends no `build.started`.

## Store submissions

Send one of the account's builds to Google Play, the Amazon Appstore or TestFlight, then follow it.

```ts
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
const customer = vibeview.withAccount('org_2f9c0a7d41e3b856');
const submission = await customer.submissions.create({
  build: 'Rb4kT9wQxZ',
  track: 'internal',
  play_key: 'release',
  release_notes: 'Bug fixes',
});
let offset = 0;
const log = await customer.submissions.log(submission.id, { offset });
offset = log.offset;
console.log(submission.status, submission.state, submission.failure_reason, log.content);
const page = await customer.submissions.list({ build: 'Rb4kT9wQxZ' });
console.log(page.data.length);
```

`submissions.create` takes `build`, `track` (`internal`, `alpha`, `beta` or `production`; an
account of a test partner submits to `internal` only) and optional `play_key` (the name of the
account's Google Play key; without it, its only key or the one named `play`),
`release_status`, `rollout`, `release_notes` and `changes_not_sent_for_review`. It is sent with
an `Idempotency-Key`, so a retry never uploads twice.

An iOS or Apple TV build goes to TestFlight with `store: 'app_store'`:

```ts
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
const customer = vibeview.withAccount('org_2f9c0a7d41e3b856');
const testflight = await customer.submissions.create({
  build: 'Tq8vY3kLmP',
  store: 'app_store',
  asc_key: 'team',
  beta_groups: ['QA'],
  release_notes: 'Try the new checkout',
  uses_non_exempt_encryption: false,
});
console.log(testflight.status, testflight.needs_action_reason, testflight.beta_groups);
```

`asc_key` names the account's App Store Connect key (without it, its only key). `beta_groups`
are TestFlight group names, looked up in App Store Connect when you call (`422
beta_group_not_found` for an unknown one); none uploads the build only. An account of a test
partner sends to internal groups only. A TestFlight submission that waits for the developer
account has `status` `needs_action` and a `needs_action_reason` (`NEEDS_ACTION_REASONS` lists
them): `apple_app_not_found` (create the app record in App Store Connect),
`apple_agreement_required`, `store_key_invalid`, `export_compliance_required` and others. `submissions.list` takes `build` and
`app`. Read the log again from the answer's `offset` while `status` is `queued` or `running`. A submission sends `submission.succeeded`,
`submission.failed` or `submission.needs_action` when it reaches an outcome.

An Android or Android TV `.apk` goes to the Amazon Appstore with `store: 'amazon'`:

```ts
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
const customer = vibeview.withAccount('org_2f9c0a7d41e3b856');
const amazon = await customer.submissions.create({
  build: 'Fk2pW8nRtV',
  store: 'amazon',
  amazon_key: 'fire',
  amazon_app_id: 'amzn1.devportal.mobileapp.0123456789abcdef0123456789abcdef',
  release_notes: 'Faster search',
});
console.log(amazon.status, amazon.state, amazon.failure_reason);
```

`amazon_key` names the account's Amazon Appstore key (without it, its only key or the one named
`amazon`); `amazon_app_id` is the app's App ID in the Amazon Developer Console, saved on the app
so later submissions may leave it out; `release_notes` is required. The app must already exist in
the Amazon Developer Console, the build must be an `.apk` of at most 300 MB, and the submission goes
straight to Amazon's review: `succeeded` with `state` `amazon_review` means Amazon has it (Amazon
reports nothing after that). Not for an account of a test partner (`403
submission_not_allowed_on_test`). Its `track` reads `amazon`. A failure's `failure_reason`
includes `amazon_app_not_found`, `amazon_edit_in_progress`, `amazon_binary_unsupported` and
`amazon_review_in_progress` (`SUBMISSION_FAILURE_REASONS` lists them all).

### After a TestFlight upload

```ts
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
const customer = vibeview.withAccount('org_2f9c0a7d41e3b856');
const app = 'Hq7tWc2xLp';
await customer.testflight.setExportCompliance(app, { uses_non_exempt_encryption: false });
await customer.testflight.setTestInformation(app, {
  locale: 'en-US',
  description: 'Try the new checkout',
  feedback_email: 'qa@example.com',
});
await customer.testflight.setReviewContact(app, {
  first_name: 'Ada',
  last_name: 'Lovelace',
  phone: '+37060000000',
  email: 'ada@example.com',
});
const details = await customer.testflight.retrieve(app);
console.log(details.test_information_complete, details.review_contact_complete, details.groups);
await customer.submissions.check('sub_4k2m9q7x1d');
```

When a TestFlight submission waits `needs_action`, fix the cause and call `submissions.check`
(at most once every 30 seconds per submission; it takes no `Idempotency-Key`: a repeat inside
that time is `429 rate_limited`, and a repeated `submissions.stop` is `409`). `testflight.setExportCompliance` saves the
app's answer and lets its waiting submissions go on. `testflight.setReviewContact` takes
`demo_account_password`, which is sent to Apple and never returned (`demo_account_password_set`
says whether Apple has one). `testflight.createGroup` makes a group; `submissions.addTestflightGroups`
sends a finished build to more groups by name, and `submissions.listTestflightGroups` lists them.
`submissions.stop` cancels a submission whose upload still waits (`status` `cancelled`,
`submission.cancelled`; the build can be sent again; a file already sent to App Store Connect
stays there), and past the upload stops following the
distribution (Apple is told nothing). An account of a test
partner creates and adds internal groups only. A submission not in a state for a call answers
`409 submission_state_conflict` with its `status`. Calls that reach App Store Connect count toward
the account's 10 store calls a minute. Testers are added in App Store Connect.

A succeeded Google Play submission's release can be changed without uploading again:
`submissions.createReleaseChange` starts a staged rollout from a draft, raises or lowers it, halts
it, resumes it or completes it (a fully rolled-out release halts on the production track only), and answers the `release_change`, `queued`. It ends with
`release_change.succeeded` or `release_change.failed`; read it meanwhile with
`submissions.retrieveReleaseChange`, or every change of the submission with
`submissions.listReleaseChanges`. One change of a submission runs at a time. `expected_release_statuses`
is required: if Google Play shows a status not in it when the change runs, nothing is changed and the
change's `previous` says what Google Play has.

```ts
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
const customer = vibeview.withAccount('org_2f9c0a7d41e3b856');
// A change acts on that submission's own track (`change.track`): to change a promoted release,
// send it to the promotion's id.
const change = await customer.submissions.createReleaseChange('sub_4k2m9q7x1d', {
  release_status: 'halted',
  // Halt whatever is live (a completed release halts on the production track only); else nothing changes.
  expected_release_statuses: ['inProgress', 'completed'],
});
console.log(change.status); // 'queued'

// Later: resume the halted rollout at 30% (higher or lower than where it was halted).
await customer.submissions.createReleaseChange('sub_4k2m9q7x1d', {
  release_status: 'inProgress',
  rollout: 0.3,
  expected_release_statuses: ['halted'],
});
```

`submissions.promote` sends a succeeded Google Play submission's version to another track of the
app without uploading anything, and answers a new submission, `queued`, whose `promoted_from` is
the first one; it ends with `submission.succeeded` or `submission.failed`. The release on the
source track is left as it is. `expected_source_release_statuses` is required, as above; without
`release_notes` the source release's notes are copied. While it runs its `state` is `promoting`.

```ts
import { VibeView } from '@vibeview/platforms';

const customer = new VibeView({ apiKey: process.env.VIBEVIEW_KEY }).withAccount(
  'org_2f9c0a7d41e3b856',
);
const promotion = await customer.submissions.promote('sub_4k2m9q7x1d', {
  track: 'production',
  release_status: 'inProgress',
  rollout: 0.1,
  expected_source_release_statuses: ['completed'],
});
console.log(promotion.promoted_from); // 'sub_4k2m9q7x1d'
```

## Errors

A failed call throws. Branch on `code`, which is stable; `message` is a sentence for people.
New codes may be added, so keep a default branch.

```ts
import { APIError, RateLimitError, VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
try {
  await vibeview.accounts.create({ external_ref: 'cust_1042' });
} catch (error) {
  if (error instanceof RateLimitError) {
    console.log('rate limited', error.limit, error.retryAfterMs);
  } else if (error instanceof APIError && error.code === 'external_ref_taken') {
    console.log('already have it:', error.error.account);
  } else if (error instanceof APIError) {
    console.log(error.status, error.code, error.message, error.requestId);
  } else {
    throw error;
  }
}
```

| Class                      | When                                                                                       |
| -------------------------- | ------------------------------------------------------------------------------------------ |
| `APIError`                 | The API answered with an error: `status`, `code`, `message`, `requestId`, `field`, `error` |
| `RateLimitError`           | A `429` (an `APIError`): also `retryAfterMs` and `limit`                                   |
| `ConnectionError`          | No answer: the connection failed or was cut                                                |
| `TimeoutError`             | No answer within `timeoutMs` (a `ConnectionError`)                                         |
| `AbortedError`             | Your `signal` aborted the call; `cause` is the abort reason                                |
| `WebhookVerificationError` | A webhook did not verify (`webhooks.verify`): `reason` says why                            |
| `VibeViewError`            | The base class of all of the above, of a bad option or argument, and of a redirect         |

`ERROR_CODES` lists the codes the API documents, each with its status and meaning. An
`APIError` also carries the answer's `headers` and, when the API sent `Retry-After`,
`retryAfterMs`.

The package ships an ES module and a CommonJS build. If your program loads both (one part
imports it, another requires it), `instanceof` fails across the two: check `error.name` and
`error.code` instead when that can happen.

## Retries and idempotency

A call is retried (at most `maxRetries` times, 2 by default) when the connection fails, the
attempt times out, or the API answers `5xx`, `429`, `409 idempotency_in_progress` or
`409 signing_credential_busy`. It waits
`Retry-After` when the API sends one, else a random back-off. The client waits at most 60
seconds: when `Retry-After` asks for longer, the call fails at once with that error, and its
`retryAfterMs` says how long to wait before you try again.

Only a call that is safe to repeat is retried:

- reads, deletes, `sessions.keepAlive`, `playKeys.check`, `appStoreKeys.check`,
  `amazonKeys.check`, `builds.cancel`, `testflight.setExportCompliance`, `testflight.setTestInformation` and
  `testflight.setReviewContact` (each sets the same values again);
- `accounts.update`: sending the same change again leaves the account as it is and sends no
  second event. If another writer changed the account between two attempts, the retry writes
  this call's values again (the last writer wins). For `extra`, a retry sets what is left again
  at the time of the retry: it replaces an add made between the two attempts and gives back
  the seconds used between them;
- the calls the API takes an `Idempotency-Key` on: `accounts.create`, `accounts.suspend`,
  `accounts.resume`, `accounts.addExtraMinutes`, `accounts.tokens.create`, `webhookEndpoints.recover`,
  `webhookDeliveries.retry`, `apps.register`, `apps.upload`, `apps.uploadBuild`, `sessions.create`, `sessions.start`,
  `sessions.collab.update`, `playKeys.upload`, `appStoreKeys.upload`, `amazonKeys.upload`, `signingCredentials.upload`,
  `signingCredentials.generate`, `buildVariables.set`, `buildVariables.upload`,
  `builds.createFromTemplate`, `builds.createFromSource`, `submissions.create`,
  `submissions.addTestflightGroups`, `submissions.createReleaseChange`, `submissions.promote`,
  `testflight.createGroup`,
  `appEmbedKeys.create` and `appEmbedKeys.rotateSecret`.
  The client sends a key with each, the same one on every retry, so a retry never acts twice;
  pass `idempotencyKey` to choose it yourself. No other call takes one.

Device inputs (`sessions.control`, `sessions.launchApp`, `sessions.install`,
`sessions.runAgentTool`) are never retried: a repeated tap is a second tap. Neither is `apps.versions.set`: a repeat writes the
number again even when a build used one in between, so the next build would get a number already
given out. After a failure, read the counters with `apps.versions.list` before you set again.
`sessions.runAgentTool` waits up to 6 minutes by default (`timeoutMs` changes it): a
`scroll_until_visible` with a large `max_scrolls` or typing a long text can take a few minutes.
A failed input says whether it is safe to repeat: `reached_device` on a tool's result whose `ok`
is false, and `reachedDevice` on a `device_unreachable` error. `no`: nothing was done on the
device, call it again. `maybe`: it may have been done, so read the screen first.
A redirect is never followed: it throws a `VibeViewError` (check `baseUrl`).

The `baseUrl` option (default `https://vibeview.io/api/v1`) must be an absolute `https` URL,
without a query, a fragment, or a user name or password; `http` is accepted only to this
machine (`localhost`, `127.0.0.1` or `[::1]`), for local testing.

An access token is shown once. When the client made the key and the answer to a mint is
lost, the retry answers `409 already_created`: `accounts.tokens.create` then revokes that token
and mints a new one with a new key. Pass `onAlreadyCreated: 'throw'` to handle it yourself.
With your own `idempotencyKey`, a repeat of a mint answers `409 already_created` naming the
token (`error.id`), and that is always thrown: if you no longer hold its secret, revoke it with
`accounts.tokens.revoke` and mint again with a new key.

An account's embed key's visitor secret is shown once too. When the client made the key and
the answer to `appEmbedKeys.create` is lost, the retry answers `409 already_created`: the
client then revokes that embed key and creates a new one with a new key (`onAlreadyCreated:
'throw'` to handle it yourself). A repeated `appEmbedKeys.rotateSecret` is always thrown. Only one replaced secret is kept: if
a rotation's answer was lost, rotating again replaces the secret you never saw and ends the one
before it at once, so pages still signing with that one stop working. Deploy the new secret
everywhere before relying on the 24-hour overlap.

A collab credential is shown once too, but a repeated mint (`sessions.collab.update` with
`enabled: true`, answered `409 already_created`) is always thrown, never recovered: a collab
credential cannot be revoked on its own, only with every credential of the session
(`enabled: false`, or `regenerate: true` on the next mint), which disconnects every guest
already watching. Decide yourself whether to do that, then mint again with a new key.

When recovery cannot run, a token whose secret nobody holds stays live until its
`ttl_seconds` end. If the revoke failed, the thrown `409` names it (`error.id`, with the
revoke's error as `cause`): revoke it with `accounts.tokens.revoke`. If the call's retries ran
out before any answer, the API may still have made one.

```ts
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({
  apiKey: process.env.VIBEVIEW_KEY,
  maxRetries: 3,
  timeoutMs: 10_000,
});
const controller = new AbortController();
const created = await vibeview.accounts.create(
  { external_ref: 'cust_1043' },
  { idempotencyKey: 'create-cust_1043', signal: controller.signal, timeoutMs: 5_000 },
);
console.log(created.id, created.lastResponse.requestId);
```

## Pagination

A list call returns the first page: the API's answer (`data`, `has_more`), plus `hasMore`
and `nextPage()`. Iterate the call with `for await` to walk every page.

```ts
import { VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({ apiKey: process.env.VIBEVIEW_KEY });
let page = await vibeview.events.list({ limit: 50 });
for (;;) {
  for (const event of page.data) console.log(event.id, event.type);
  const next = page.nextPage();
  if (next === null) break;
  page = await next;
}
```

## Embedding

A partner embed key's frame starts each visitor's session in the account their visitor
token names. Sign the token on your server for each page load and put it in the frame URL's
fragment; the visitor secret never reaches the browser.

```ts
import { signVisitorToken } from '@vibeview/platforms';

const token = await signVisitorToken({
  embedKey: 'ek_test_0a1b2c3d4e5f6g7h8i9j0k1l',
  secret: process.env.VIBEVIEW_VISITOR_SECRET ?? '',
  account: 'org_0123456789abcdef',
  subject: 'customer-42',
  ttl: 300,
});
// The frame's address, for your page: the token is a credential, so never log it.
export const embedSrc = `https://vibeview.io/embed/ek_test_0a1b2c3d4e5f6g7h8i9j0k1l#visitor_token=${token}`;
```

### An account's own apps

An account can embed an app it owns. `appEmbedKeys` (scopes `embed:read` and `embed:write`)
creates, lists, changes, revokes and rotates its keys, in the account. The visitor secret is in
the answers of `create` and `rotateSecret` only: store it then, since no read returns it. The
sites a key lists count with every other embed key of your partner against your contract. An
app with a live embed key cannot be deleted: revoke the key first.

```ts
import { signVisitorToken, VibeView } from '@vibeview/platforms';

const vibeview = new VibeView({
  apiKey: process.env.VIBEVIEW_KEY,
  account: 'org_0123456789abcdef',
});
const key = await vibeview.appEmbedKeys.create({
  name: 'Docs demo',
  app: 'Q7mZ2xR4kd',
  allowed_domains: ['docs.example.com'],
});
// Keep key.secret in your own secret store; key.id goes in your page.
const token = await signVisitorToken({
  embedKey: key.id,
  secret: key.secret,
  account: 'org_0123456789abcdef',
  subject: 'customer-42',
});
for await (const k of vibeview.appEmbedKeys.list({ app: 'Q7mZ2xR4kd' })) console.log(k.id, k.name);
const rotated = await vibeview.appEmbedKeys.rotateSecret(key.id, { expire_previous_now: true });
await vibeview.appEmbedKeys.revoke(rotated.id);
console.log(token.length);
```

## Webhooks

Verify every delivery before you trust it. `VibeView.webhooks.verify` checks the signature
and the timestamp (at most 5 minutes from your clock) and returns the event; it needs no
partner key, only your endpoint's signing secret (`whsec_…`, from the **Partner** page). Pass
the **raw request body** exactly as received: a body your framework already parsed, or one
serialised again, does not verify.

```ts
import { createServer } from 'node:http';
import { VibeView, WebhookVerificationError } from '@vibeview/platforms';

const secret = process.env.VIBEVIEW_WEBHOOK_SECRET; // whsec_…
if (!secret) throw new Error('Set VIBEVIEW_WEBHOOK_SECRET.');

createServer((req, res) => {
  const chunks: Buffer[] = [];
  req.on('data', (chunk: Buffer) => chunks.push(chunk));
  req.on('end', () => {
    try {
      const event = VibeView.webhooks.verify(Buffer.concat(chunks), req.headers, secret);
      console.log(event.id, event.type);
      res.writeHead(204).end();
    } catch (error) {
      if (error instanceof WebhookVerificationError) {
        console.log('refused a webhook:', error.reason);
        res.writeHead(400).end();
      } else {
        // A wrong secret setting, or a bug: never throw out of the callback.
        console.error('webhook handler failed:', error instanceof Error ? error.name : error);
        res.writeHead(500).end();
      }
    }
  });
}).listen(3000);
```

A failure throws `WebhookVerificationError` with a `reason`: `raw_body_required`,
`missing_headers`, `bad_signature` or `timestamp_out_of_tolerance`. Answer it with a `400`.
A delivery can be repeated: de-duplicate on the `webhook-id` header (it is the event's `id`)
and skip one you have already handled.

Getting the raw body in a framework:

- Express: `express.raw({ type: 'application/json' })` on the webhook route, before any JSON
  parser runs for it; `req.body` is then a `Buffer`.
- Next.js route handlers: `await request.text()`.
- Fastify: in a plugin that holds only the webhook route, call `removeAllContentTypeParsers()`,
  then `addContentTypeParser('application/json', { parseAs: 'buffer' }, (req, body, done) => done(null, body))`;
  `request.body` is then a `Buffer`.

Event types are an open set: `EVENT_TYPES` lists the ones this version knows, and a newer
API may send a `type` it does not, so keep a `default` branch. A known type may be listed
before the API sends it (`EVENT_TYPES[type].sent` is `false`); the API may start sending it
later, so handle a type by its name, never by its `sent` flag.

```ts
import type { Event } from '@vibeview/platforms';

function handle(event: Event): void {
  switch (event.type) {
    case 'account.created':
    case 'account.updated':
      console.log('account changed', event.account?.id);
      break;
    case 'session.ended':
      console.log('session ended', event.data.object);
      break;
    default:
      // A type this code does not handle, or one a newer API added.
      console.log('ignored', event.type);
  }
}
```

While you rotate the signing secret, pass both secrets (`[newSecret, oldSecret]`): a
delivery signed with either one verifies.

## Answers

Every answer is the API's JSON object as it was sent (field names as in the
[Platforms API reference](https://vibeview.io/docs/platforms/api-reference)). Each also has a
non-enumerable `lastResponse` (`requestId`, `status`, `headers`): quote the `requestId` when
you contact support.

## Licence

MIT
