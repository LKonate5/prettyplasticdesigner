import { describe, expect, it } from 'vitest';
import { computeLayout } from '../core/layout';
import { computeOrder, computeSchedule } from '../core/schedule';
import { initialDesign } from '../core/state/reducer';
import { PRODUCTS } from '../data/products';
import {
  exportNotificationEmail,
  quoteEmail,
  sampleEmail,
  withLead,
  type ExportLead,
} from './email';

function fixtures() {
  const design = initialDesign('second-high', 123);
  const product = PRODUCTS[design.productId];
  const layout = computeLayout(product, design.rows, design.cols, design.options);
  const schedule = computeSchedule(product, layout, design.cells);
  const order = computeOrder(product, schedule, design.wastePct);
  return { design, product, schedule, order };
}

const lead: ExportLead = {
  firstName: 'Ari',
  lastName: 'Stone',
  email: 'ari@example.com',
  company: 'Facade Studio',
  projectName: 'Harbour House',
  projectSizeM2: 120,
  projectPhase: 'Tender',
};

describe('lead email content', () => {
  it('prefixes outgoing bodies with required contact and optional project details', () => {
    expect(withLead(lead, 'Body')).toContain('From: Ari Stone');
    expect(withLead(lead, 'Body')).toContain('Project name: Harbour House');
    expect(withLead(lead, 'Body')).toContain('Project size: 120 m²');
    expect(withLead(lead, 'Body')).toContain('Project phase: Tender');
  });

  it('includes the phone number only when given', () => {
    expect(withLead(lead, 'Body')).not.toContain('Phone:');
    expect(withLead({ ...lead, phone: '+31 6 12345678' }, 'Body')).toContain('Phone: +31 6 12345678');
  });

  it('adds project details to export notifications', () => {
    const { design, product, schedule } = fixtures();
    const { body } = exportNotificationEmail(lead, 'PDF spec sheet', product, schedule, design);
    expect(body).toContain('Project name: Harbour House');
    expect(body).toContain('Project phase: Tender');
  });

  it('includes the requested products in quote emails', () => {
    const { design, product, schedule, order } = fixtures();
    const { body } = quoteEmail(product, schedule, design, order, {
      productIds: ['first-one', 'basic-third'],
    });
    expect(body).toContain('Products: First One, Basic Third');
    expect(body).toContain('Design link: #d=');
  });

  it('includes address, products and colours in sample emails', () => {
    const { design, product, schedule } = fixtures();
    const { body } = sampleEmail(product, schedule, design, {
      streetName: 'Canal Street',
      streetNumber: '12',
      streetAddition: 'A',
      postalCode: '1011 AB',
      city: 'Amsterdam',
      country: 'Netherlands 🇳🇱',
      selections: [
        { productId: 'second-high', materialIds: ['green-medium', 'grey-dark'] },
        { productId: 'basic-third', materialIds: ['ochre-light'] },
      ],
    });
    expect(body).toContain('Canal Street 12 A');
    expect(body).toContain('1011 AB Amsterdam');
    expect(body).toContain('Netherlands 🇳🇱');
    expect(body).toContain('Second High: Green Medium, Grey Dark');
    expect(body).toContain('Basic Third: Ochre Light');
    expect(body).toContain('Design link: #d=');
  });
});

describe('repeat in emails', () => {
  it('states the repeat, the project area and the project tile counts in the quote email', () => {
    const { design, product, schedule } = fixtures();
    const repeated = { ...design, repeat: 4 };
    const order = computeOrder(product, schedule, repeated.wastePct, 4);
    const { body } = quoteEmail(product, schedule, repeated, order);
    expect(body).toContain('Wall size: 4 × ');
    expect(body).toContain(`${order.onWallM2} m² in total`);
    expect(body).toContain(`${schedule.rows[0].count * 4} tiles`);
    expect(body).toContain(`To order (incl. 10% waste): ${order.toOrderM2} m²`);
  });
});

