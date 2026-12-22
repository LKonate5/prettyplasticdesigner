// Anonymous counts for everyone, also without cookie consent: the same PostHog (EU) project and settings as
// prettyplastic.nl (marketing dashboard repo → docs/squarespace-posthog.html). Cookieless: nothing is stored in the
// browser, no visitor profiles, no recordings, no automatic click capture, and never what someone types.
// Counts: page views (with the utm_ tags that name the ad), starting a form, and a form that was sent = a lead.
const PROJECT_TOKEN = 'phc_qahnbqsoi8FXPyCnEAgZxTZoBGiKP3dTLVu9ZeHgSAPM'; // public by design, it can only send events
const API_HOST = 'https://eu.i.posthog.com';
const SCRIPT_URL = 'https://eu-assets.i.posthog.com/static/array.js';

export type DesignerForm = 'sample' | 'quote' | 'download';
/** The names the dashboard shows and matches (public/ads.js there): keep them in step. */
export const FORM_NAMES: Record<DesignerForm, string> = {
  sample: 'Designer sample request',
  quote: 'Designer quote request',
  download: 'Designer download form',
};

type Props = Record<string, unknown>;
interface CaptureEvent {
  properties?: Props;
  $set?: Props;
  $set_once?: Props;
}
type Stub = unknown[] & {
  _i: unknown[];
  __SV?: number;
  people?: unknown[];
  init?: (token: string, options: object, name?: string) => void;
  capture?: (name: string, props?: Props) => void;
};

declare global {
  interface Window {
    posthog?: Stub;
  }
}

// Click ids (gclid, fbclid, ...) can point to one person: remove them. The utm_ tags only name the ad.
const CLICK_ID =
  /^(\$initial_|\$session_entry_)?(gclid|gad_source|gclsrc|dclid|gbraid|wbraid|fbclid|msclkid|twclid|li_fat_id|mc_cid|igshid|ttclid|rdt_cid|epik|qclid|sccid|irclid|_kx)$/;

/** Keeps only the utm_ tags; the hash holds the visitor's design (Share link) and goes too. */
export function cleanUrl(value: string): string {
  try {
    const url = new URL(value);
    const keep = new URLSearchParams();
    url.searchParams.forEach((v, k) => {
      if (k.startsWith('utm_')) keep.set(k, v);
    });
    url.search = keep.toString();
    url.hash = '';
    return url.toString();
  } catch {
    return value;
  }
}

export function cleanEvent<T extends CaptureEvent | null>(event: T): T {
  for (const props of [event?.properties, event?.$set, event?.$set_once]) {
    if (!props) continue;
    for (const key of Object.keys(props)) {
      const value = props[key];
      if (CLICK_ID.test(key)) delete props[key];
      else if (typeof value === 'string' && /(url|referrer)$/.test(key) && /^https?:/.test(value)) props[key] = cleanUrl(value);
    }
  }
  return event;
}

let live = false;
const started = new Set<DesignerForm>();

/** Called by initAnalytics, on the production hosts only. */
export function initCounts(): void {
  if (live) return;
  live = true;
  // PostHog's own loader: calls wait in the queue until the script has arrived.
  const stub = [] as unknown[] as Stub;
  stub._i = [];
  stub.people = [];
  stub.capture = (...args) => void stub.push(['capture', ...args]);
  stub.__SV = 1;
  window.posthog = stub;
  stub._i.push([
    PROJECT_TOKEN,
    {
      api_host: API_HOST,
      defaults: '2026-08-30',
      cookieless_mode: 'always',
      person_profiles: 'never',
      autocapture: false,
      rageclick: false,
      capture_dead_clicks: false,
      capture_heatmaps: false,
      capture_exceptions: false,
      capture_performance: false,
      disable_session_recording: true,
      disable_surveys: true,
      advanced_disable_flags: true,
      before_send: cleanEvent,
    },
    'posthog',
  ]);
  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = SCRIPT_URL;
  document.head.appendChild(script);
}

function count(name: string, form: DesignerForm): void {
  if (!live) return;
  try {
    window.posthog?.capture?.(name, { form_name: FORM_NAMES[form] });
  } catch {
    /* counting must never interrupt a design */
  }
}

/** Someone begins filling in a form: once per form per page view. */
export function countFormStarted(form: DesignerForm): void {
  if (started.has(form)) return;
  started.add(form);
  count('form_started', form);
}

/** A form that was sent: this is what counts as a lead. */
export function countFormSent(form: DesignerForm): void {
  count('form_sent', form);
}
