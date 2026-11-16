import { SALES_EMAIL } from '../config';
import type { Order, Schedule } from '../core/schedule';
import type { DesignState } from '../core/state/reducer';
import type { MaterialId, ProductId, ProductSpec } from '../core/types';
import { MATERIALS } from '../data/palette';
import { PRODUCTS } from '../data/products';
import type { SceneInput } from '../export/svg';
import { shareUrl } from './share';

const m = (mm: number) => (mm / 1000).toFixed(2);

/** Visitor details captured once per tab before their first export/email (see ExportMenu). */
export interface ExportLead {
  firstName: string;
  lastName: string;
  email: string;
  /** International format, e.g. "+31 6 12345678". Optional. */
  phone?: string;
  company: string;
  projectName?: string;
  /** Façade area of the project — asked on every form, so Pretty Plastic knows its size. */
  projectSizeM2: number;
  projectPhase?: string;
  quote?: QuoteRequestDetails;
  sample?: SampleRequestDetails;
}

export interface QuoteRequestDetails {
  productIds: ProductId[];
}

export interface SampleRequestDetails {
  streetName: string;
  streetNumber: string;
  streetAddition?: string;
  postalCode: string;
  city: string;
  country: string;
  selections: SampleProductSelection[];
}

export interface SampleProductSelection {
  productId: ProductId;
  materialIds: MaterialId[];
}

export interface LeadRequestContext {
  mode: 'generic' | 'quote' | 'sample';
  quoteDefaults?: QuoteRequestDetails;
  sampleDefaults?: SampleRequestDetails;
}

function leadLines(lead: ExportLead): string[] {
  return [
    `From: ${lead.firstName} ${lead.lastName} ; ${lead.email} ; ${lead.company}`,
    lead.phone ? `Phone: ${lead.phone}` : '',
    lead.projectName ? `Project name: ${lead.projectName}` : '',
    `Project size: ${lead.projectSizeM2} m²`,
    lead.projectPhase ? `Project phase: ${lead.projectPhase}` : '',
  ].filter((line) => line !== '');
}

const productNames = (ids: ProductId[]): string =>
  ids.map((id) => PRODUCTS[id]?.name ?? id).join(', ');

const materialNames = (ids: MaterialId[]): string =>
  ids
    .map((id) => MATERIALS.find((material) => material.id === id)?.name ?? id)
    .join(', ');

const sampleSelectionLines = (sample: SampleRequestDetails): string[] =>
  sample.selections.map(
    (selection) =>
      `  • ${PRODUCTS[selection.productId]?.name ?? selection.productId}: ${materialNames(selection.materialIds)}`,
  );

const addressLine = (sample: SampleRequestDetails): string =>
  [sample.streetName, sample.streetNumber, sample.streetAddition].filter(Boolean).join(' ');

/** Prefixes an outgoing email body with who the visitor is. */
export function withLead(lead: ExportLead, body: string): string {
  return `${leadLines(lead).join('\n')}\n\n${body}`;
}

/** Internal notification sent when a visitor downloads a file (not the quote/sample flows). */
export function exportNotificationEmail(
  lead: ExportLead,
  formatLabel: string,
  product: ProductSpec,
  schedule: Schedule,
  design: DesignState,
) {
  const body = [
    `${lead.firstName} ${lead.lastName} just downloaded a ${formatLabel} of their facade design.`,
    '',
    ...leadLines(lead),
    '',
    ...projectLines(product, schedule, design),
    '',
    `Design link: ${shareUrl(design)}`,
  ].join('\n');
  return {
    subject: `${lead.firstName} ${lead.lastName} downloaded ${formatLabel} ; Pretty Plastic Designer`,
    body,
  };
}

/** Shared project details used in both the sample and quote emails. */
export function projectLines(
  product: ProductSpec,
  schedule: Schedule,
  design: DesignState,
): string[] {
  const n = design.repeat;
  const totalM2 = n === 1 ? schedule.roundedAreaM2 : Math.ceil(schedule.areaM2 * n - 1e-9);
  return [
    `Product: ${product.name} (${product.tile.w}×${product.tile.h}×${product.tile.d} mm)`,
    n === 1
      ? `Wall size: ${m(schedule.wallW)} × ${m(schedule.wallH)} m (${schedule.roundedAreaM2} m²)`
      : `Wall size: ${n} × ${m(schedule.wallW)} × ${m(schedule.wallH)} m (${totalM2} m² in total)`,
    design.productId === 'basic-third' ? `Bond: ${design.options.bond}` : '',
    '',
    'Colours used:',
    ...schedule.rows.map((r) => `  • ${r.material.name}: ${r.count * n} tiles (${r.pct.toFixed(0)}%)`),
  ].filter((l) => l !== '');
}

/** An email attachment, base64-encoded for api/send-email.ts. */
export interface EmailAttachment {
  filename: string;
  contentBase64: string;
}

/**
 * Picture of the design to attach to an email. Best-effort: if rendering
 * fails, the email still goes out with its design link.
 */
export async function designPhoto(
  scene: SceneInput,
  schedule: Schedule,
): Promise<EmailAttachment | undefined> {
  try {
    const [{ renderEmailPhoto }, { baseName }] = await Promise.all([
      import('../export/raster'),
      import('../export/download'),
    ]);
    const name = baseName(scene.product.id, scene.layout.rows, scene.layout.cols);
    return (await renderEmailPhoto(scene, schedule, `${name}.jpg`)) ?? undefined;
  } catch {
    // Best-effort attachment. Stale-chunk failures after a deploy are handled
    // in ExportMenu / main.tsx (this path must not reload mid-flow).
    return undefined;
  }
}

/** Open the visitor's email app with a pre-filled message to Pretty Plastic. */
export function openMail(subject: string, body: string): void {
  const href = `mailto:${SALES_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const a = document.createElement('a');
  a.href = href;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export interface SubmitEmailResult {
  ok: boolean;
  error?: string;
}

/**
 * Actually SEND the message via the server-side Resend integration
 * (api/send-email.ts), instead of just opening the visitor's own mail app.
 * Reliable regardless of whether the visitor's device has a mail client
 * configured. The Resend API key never reaches the browser.
 */
export async function submitEmail(
  subject: string,
  text: string,
  attachment?: EmailAttachment,
): Promise<SubmitEmailResult> {
  try {
    const res = await fetch(emailEndpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject, text, attachment }),
    });
    const json = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (!res.ok || !json?.ok) {
      return { ok: false, error: json?.error ?? `Send failed (${res.status}).` };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not reach the email service ; check your connection.' };
  }
}

function emailEndpoint(): string {
  const configured = import.meta.env.VITE_EMAIL_API_URL;
  if (configured) return configured;
  const { hostname } = window.location;
  return hostname === 'localhost' || hostname === '127.0.0.1'
    ? 'https://prettyplasticdesigner.vercel.app/api/send-email'
    : '/api/send-email';
}

export function sampleEmail(
  product: ProductSpec,
  schedule: Schedule,
  design: DesignState,
  sample?: SampleRequestDetails,
) {
  const body = [
    'Hi Pretty Plastic,',
    '',
    'I would like to request samples for the following facade design:',
    '',
    ...(sample
      ? [
          'Sample request details:',
          'Products and colours / shades:',
          ...sampleSelectionLines(sample),
          '',
          'Delivery address:',
          addressLine(sample),
          `${sample.postalCode} ${sample.city}`,
          `${sample.country}`,
          '',
        ]
      : []),
    ...projectLines(product, schedule, design),
    '',
    `Design link: ${shareUrl(design)}`,
    '',
    'Please let me know how to receive the samples. Thank you!',
  ].join('\n');
  return { subject: `Sample request ; Pretty Plastic ${product.name}`, body };
}

export function quoteEmail(
  product: ProductSpec,
  schedule: Schedule,
  design: DesignState,
  order: Order,
  quote?: QuoteRequestDetails,
) {
  const body = [
    'Hi Pretty Plastic,',
    '',
    'Please could you quote the following facade design (pricing + availability)?',
    '',
    ...(quote
      ? [
          'Quote request details:',
          `Products: ${productNames(quote.productIds)}`,
          '',
        ]
      : []),
    ...projectLines(product, schedule, design),
    '',
    `To order (incl. ${Math.round(order.wastePct * 100)}% waste): ${order.toOrderM2} m²`,
    `Pallets: ${order.pallets} (${order.palletM2} m² per europallet)`,
    `Approx. weight: ${order.weightKg} kg`,
    '',
    `Design link: ${shareUrl(design)}`,
    '',
    'Thank you!',
  ].join('\n');
  return { subject: `Quote request ; Pretty Plastic ${product.name}`, body };
}
