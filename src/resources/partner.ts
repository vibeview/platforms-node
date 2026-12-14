import { VibeViewError } from '../errors';
import { OPERATIONS } from '../operations';
import type { PagePromise } from '../pagination';
import { ownTransport, type Transport } from '../transport';
import { dispositionFilename } from './account-scoped';
import type {
  APIResponse,
  EmbedKey,
  EmbedKeyListParams,
  Partner,
  Contract,
  Event,
  EventListParams,
  Invoice,
  InvoiceAccountsCsv,
  InvoiceListParams,
  List,
  OidcExchangeParams,
  PartnerUsageListParams,
  PublishCredential,
  PublishCredentialRevoked,
  RequestOptions,
  Share,
  ShareListParams,
  TemplateRevision,
  TemplateRevisionPublishParams,
  UsageList,
  UsageSummary,
  UsageSummaryParams,
  WebhookDelivery,
  WebhookDeliveryDetail,
  WebhookDeliveryListParams,
  WebhookEndpoint,
  WebhookEndpointListParams,
  WebhookEndpointRecoverParams,
} from '../types';

/** The partner this client's credential belongs to. */
export class PartnerResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /**
   * Which partner and environment the credential belongs to (and, for an access token,
   * its account). Works with a key or a token. Its answer is also the partner id the
   * client uses for the calls under `/partners/{ptn}/`, so calling it first saves the
   * lookup those calls would make. It runs with the client's own `maxRetries` and
   * `timeoutMs` per attempt: this call's `timeoutMs` and `signal` only bound how long it
   * waits, and its `maxRetries` does not apply.
   */
  retrieve(options?: RequestOptions): Promise<APIResponse<Partner>> {
    // Shares a lookup in flight, and refills the client's cache of the partner id.
    return this.#t.retrievePartner(options);
  }
}

/** Your contract: limits, prices, capabilities and API version. */
export class ContractResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /** Reads your current contract. */
  retrieve(options?: RequestOptions): Promise<APIResponse<Contract>> {
    return this.#t.request(OPERATIONS.get_contract, { options });
  }
}

/** The events VibeView recorded for your partner. */
export class EventsResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /** Lists events, newest first. */
  list(params?: EventListParams, options?: RequestOptions): PagePromise<List<Event>> {
    return this.#t.list(OPERATIONS.list_partner_events, { query: params, options });
  }
}

/** Usage records of every account of yours (scope `partner_usage:read`). */
export class PartnerUsageResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /** Lists usage records, by day, account and unit. */
  list(params?: PartnerUsageListParams, options?: RequestOptions): PagePromise<UsageList> {
    return this.#t.list(OPERATIONS.list_partner_usage, { query: params, options });
  }

  /**
   * The month so far (scope `billing:read`; `month` `YYYY-MM`, default the current month):
   * each unit's quantity and amount over every account, and your contract's fixed fees for the
   * days so far, in the contract's currency, before adjustments and rounding to cents.
   * Storage's quantity is in `storage_byte_days` (each day's peak summed over the days).
   * `estimate` stays true until the month is closed: a few days after it ends, once every
   * account's usage for it is final.
   */
  summary(
    params?: UsageSummaryParams,
    options?: RequestOptions,
  ): Promise<APIResponse<UsageSummary>> {
    return this.#t.request(OPERATIONS.get_partner_usage_summary, { query: params, options });
  }
}

/**
 * Your issued invoices (scope `billing:read`): empty unless you are billed by invoice; an
 * invoice appears once it is issued. Amounts are in millionths of the currency (`*_micro`) or
 * cents (`*_minor`).
 */
export class InvoicesResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /** Lists your invoices, newest month first. */
  list(params?: InvoiceListParams, options?: RequestOptions): PagePromise<List<Invoice>> {
    return this.#t.list(OPERATIONS.list_partner_invoices, { query: params, options });
  }

  /** Reads one invoice: its `month`, `first_day`, `last_day`, status, lines and totals. */
  retrieve(invoice: string, options?: RequestOptions): Promise<APIResponse<Invoice>> {
    return this.#t.request(OPERATIONS.get_partner_invoice, { path: { cinv: invoice }, options });
  }

  /**
   * Downloads the invoice's usage per account as CSV, a stream resolved as soon as the answer
   * starts. The rows of one price key and unit amount add up to that usage line's
   * `amount_micro`.
   */
  async accountsCsv(invoice: string, options?: RequestOptions): Promise<InvoiceAccountsCsv> {
    const { body, meta } = await this.#t.stream(OPERATIONS.get_partner_invoice_accounts_csv, {
      path: { cinv: invoice },
      options,
    });
    return {
      body,
      filename: dispositionFilename(meta.headers['content-disposition']),
      lastResponse: meta,
    };
  }
}

/** Your webhook endpoints. */
export class WebhookEndpointsResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /** Lists your webhook endpoints. */
  list(
    params?: WebhookEndpointListParams,
    options?: RequestOptions,
  ): PagePromise<List<WebhookEndpoint>> {
    return this.#t.list(OPERATIONS.list_webhook_endpoints, { query: params, options });
  }

  /** Reads one webhook endpoint. */
  retrieve(endpoint: string, options?: RequestOptions): Promise<APIResponse<WebhookEndpoint>> {
    return this.#t.request(OPERATIONS.get_webhook_endpoint, { path: { whe: endpoint }, options });
  }

  /** Sends the endpoint every event since `since` again. */
  recover(
    endpoint: string,
    body: WebhookEndpointRecoverParams,
    options?: RequestOptions,
  ): Promise<APIResponse<WebhookEndpoint>> {
    return this.#t.request(OPERATIONS.recover_webhook_endpoint, {
      path: { whe: endpoint },
      body,
      options,
    });
  }
}

/** Deliveries of events to your webhook endpoints. */
export class WebhookDeliveriesResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /** Lists deliveries, newest first. */
  list(
    params?: WebhookDeliveryListParams,
    options?: RequestOptions,
  ): PagePromise<List<WebhookDelivery>> {
    return this.#t.list(OPERATIONS.list_webhook_deliveries, { query: params, options });
  }

  /** Reads one delivery, with its attempts. */
  retrieve(
    delivery: string,
    options?: RequestOptions,
  ): Promise<APIResponse<WebhookDeliveryDetail>> {
    return this.#t.request(OPERATIONS.get_webhook_delivery, { path: { evd: delivery }, options });
  }

  /** Sends a delivery again now. */
  retry(delivery: string, options?: RequestOptions): Promise<APIResponse<WebhookDelivery>> {
    return this.#t.request(OPERATIONS.retry_webhook_delivery, { path: { evd: delivery }, options });
  }
}

/**
 * Your partner's embed keys on the apps your organization shares with it (scope
 * `accounts:read`). Keys are created and managed on the Partner page; a key never carries its
 * visitor secret here.
 */
export class EmbedKeysResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /** Lists your partner's live embed keys, newest first. */
  list(params?: EmbedKeyListParams, options?: RequestOptions): PagePromise<List<EmbedKey>> {
    return this.#t.list(OPERATIONS.list_embed_keys, { query: params, options });
  }
}

/** The apps your organization shares with your partner (scope `accounts:read`). */
export class SharesResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /** Lists the apps your organization shares with your partner, newest first. */
  list(params?: ShareListParams, options?: RequestOptions): PagePromise<List<Share>> {
    return this.#t.list(OPERATIONS.list_shares, { query: params, options });
  }
}

/** How long a revision's publish may take by default (an archive is up to 500 MB). */
const PUBLISH_TIMEOUT_MS = 10 * 60 * 1000;

/** The revisions of your organization's build templates. */
export class TemplateRevisionsResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /**
   * Publishes a revision of the template (`POST /partners/{ptn}/templates/{tpl}/revisions`):
   * a partner key with the `templates:publish` scope, from one of its allowed IP ranges, or,
   * in GitHub Actions, a publish credential for this template (`oidc.exchange`), so a release
   * pipeline can publish without a person. Answers the revision (`201`); the same
   * manifest and archive published again answer the existing revision (`200`), so a retry is
   * safe. Accounts build on a revision by its id.
   */
  publish(
    template: string,
    params: TemplateRevisionPublishParams,
    options?: RequestOptions,
  ): Promise<APIResponse<TemplateRevision>> {
    const form = revisionForm(params);
    if (form instanceof VibeViewError) return Promise.reject(form);
    return this.#t.request(OPERATIONS.publish_template_revision, {
      path: { tpl: template },
      form,
      options: { ...options, timeoutMs: options?.timeoutMs ?? PUBLISH_TIMEOUT_MS },
    });
  }
}

// What an id sent in the exchange's path or body may hold (visible ASCII).
const EXCHANGE_ID = /^[\x21-\x7e]+$/;

/**
 * Publishing a template revision from GitHub Actions with no stored key: the job's OIDC token
 * (audience `vibeview`) is exchanged for a 15-minute publish credential (`vvtp_…`) for one
 * template, which publishes with `templates.revisions.publish` and then revokes itself.
 */
export class OidcResource {
  readonly #t: Transport;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.#t = ownTransport(transport);
  }

  /**
   * Exchanges a GitHub Actions OIDC token for a publish credential
   * (`POST /partners/{ptn}/oidc/exchange`). Needs no credential: a client created with none
   * (`new VibeView({})`) may call it, and only it. `partner` is your partner id (default: the
   * client's `partner` option), `template` the template the workflow is a trusted publisher
   * of, `token` the job's OIDC token with the audience `vibeview`. Each token is good once,
   * so the call is never repeated. The credential is valid for 15 minutes; create a client
   * with `{ publishCredential: credential, partner }` to publish.
   */
  exchange(
    params: OidcExchangeParams,
    options?: RequestOptions,
  ): Promise<APIResponse<PublishCredential>> {
    const partner = params?.partner ?? this.#t.partner;
    if (partner === undefined) {
      return Promise.reject(
        new VibeViewError(
          "Pass your partner id: the partner parameter or the client's partner option (ptn_…).",
        ),
      );
    }
    for (const [name, value] of [
      ['partner', partner],
      ['template', params?.template],
    ] as const) {
      if (typeof value !== 'string' || !EXCHANGE_ID.test(value)) {
        return Promise.reject(new VibeViewError(`The ${name} parameter must be an id.`));
      }
    }
    if (typeof params.token !== 'string' || params.token === '') {
      return Promise.reject(
        new VibeViewError("The token parameter must be the job's GitHub Actions OIDC token."),
      );
    }
    return this.#t.request(OPERATIONS.exchange_oidc_token, {
      partner,
      body: { template: params.template, token: params.token },
      options,
    });
  }

  /**
   * Revokes the publish credential this client holds (`DELETE /partners/{ptn}/oidc/credential`):
   * call it once the workflow has published. Only a client created with `publishCredential`
   * may call it. It stops working at once.
   */
  revokeCredential(options?: RequestOptions): Promise<APIResponse<PublishCredentialRevoked>> {
    return this.#t.request(OPERATIONS.revoke_publisher_credential, { options });
  }
}

/** Your organization's build templates. */
export class TemplatesResource {
  /** Their revisions. */
  readonly revisions: TemplateRevisionsResource;

  /** @internal Built by `new VibeView()` only. */
  constructor(transport: Transport) {
    this.revisions = new TemplateRevisionsResource(transport);
  }
}

/** The form of a revision's publish, or the error a bad option is. */
function revisionForm(params: TemplateRevisionPublishParams): FormData | VibeViewError {
  const manifest = params?.manifest;
  let text: string;
  if (typeof manifest === 'string') text = manifest;
  else if (manifest !== null && typeof manifest === 'object' && !Array.isArray(manifest))
    text = JSON.stringify(manifest);
  else return new VibeViewError('The manifest option must be an object or its JSON text.');
  const file = params.source;
  let blob: Blob;
  if (typeof Blob !== 'undefined' && file instanceof Blob) blob = file;
  else if (file instanceof Uint8Array) blob = new Blob([file]);
  else return new VibeViewError('The source option must be a Blob or a Uint8Array.');
  const own = (file as { name?: unknown }).name;
  const filename =
    params.filename ?? (typeof own === 'string' && own !== '' ? own : 'source.tar.gz');
  const form = new FormData();
  form.append('manifest', text);
  form.append('source', blob, filename);
  return form;
}
