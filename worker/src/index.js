// Receives enquiries from the website form and e-mails them to the company
// inbox through Cloudflare Email Service. Nothing is stored.
const ALLOWED_ORIGIN = 'https://montaze-svietidiel.eu';
const INBOX = 'info@montaze-svietidiel.eu';
const SENDER = { email: 'formular@montaze-svietidiel.eu', name: 'Web montaze-svietidiel.eu' };
const MAX_BODY_BYTES = 32 * 1024;

// The limits match the maxlength attributes in index.html and en.html.
// The labels are always Slovak, because the company reads the e-mail.
const FIELDS = [
  { name: 'category', label: 'Služba', max: 100, required: true },
  { name: 'name', label: 'Meno', max: 100, required: true },
  { name: 'phone', label: 'Telefón', max: 40, required: true },
  { name: 'email', label: 'E-mail', max: 120 },
  { name: 'location', label: 'Lokalita montáže', max: 120, required: true },
  { name: 'scope', label: 'Rozsah zákazky', max: 100 },
  { name: 'term', label: 'Preferovaný termín', max: 100 },
  { name: 'message', label: 'Popis dopytu', max: 1500, required: true, multiline: true },
];

const PAGE_COPY = {
  sk: {
    sent: 'Ďakujeme, dopyt sme prijali. Ozveme sa vám čo najskôr.',
    failed: `Dopyt sa nepodarilo odoslať. Skúste to znova alebo nám napíšte na ${INBOX}.`,
    back: 'Späť na stránku',
    home: '/',
  },
  en: {
    sent: 'Thank you, we have received your enquiry. We will get back to you as soon as possible.',
    failed: `Your enquiry could not be sent. Please try again or email us at ${INBOX}.`,
    back: 'Back to the website',
    home: '/en',
  },
};

const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

// Single-line values end up in the subject, so line breaks and other control
// characters must not survive in them.
const cleanValue = (value, { multiline }) => {
  const text = typeof value === 'string' ? value : '';
  return multiline
    ? text.replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n\t]/gu, '').trim()
    : text.replace(/\p{Cc}+/gu, ' ').trim();
};

const isEmail = (value) => /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(value);

export const readInquiry = (formData) => {
  const values = {};
  const invalid = [];
  for (const field of FIELDS) {
    const value = cleanValue(formData.get(field.name), field);
    // Browsers count a line break as one character for maxlength, as we do here.
    if ((field.required && !value) || value.length > field.max) invalid.push(field.name);
    values[field.name] = value;
  }
  if (values.email && !isEmail(values.email)) invalid.push('email');
  return { values, invalid };
};

export const buildEmail = (values, isEnglish) => {
  const rows = [
    ...FIELDS.map(({ name, label }) => [label, values[name] || 'Neuvedené']),
    ['Jazyk webu', isEnglish ? 'anglický' : 'slovenský'],
  ];
  const cell = 'padding:8px 12px;border-bottom:1px solid #e5e0d8;text-align:left;vertical-align:top';
  return {
    to: INBOX,
    from: SENDER,
    ...(values.email ? { replyTo: values.email } : {}),
    subject: `Dopyt z webu — ${values.category}${isEnglish ? ' (anglická verzia webu)' : ''}`,
    text: rows.map(([label, value]) => `${label}: ${value}`).join('\n'),
    html: `<table style="border-collapse:collapse;font:15px/1.5 Arial,sans-serif;color:#222">${rows
      .map(
        ([label, value]) =>
          `<tr><th style="${cell};white-space:nowrap">${escapeHtml(label)}</th><td style="${cell}">${escapeHtml(value).replace(/\n/g, '<br>')}</td></tr>`,
      )
      .join('')}</table>`,
  };
};

// script.js asks for JSON. Without JavaScript the browser submits the form
// itself, so the visitor gets a small page instead.
const respond = (request, status, isEnglish, headers = {}) => {
  const success = status === 200;
  const baseHeaders = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers };
  if (request.headers.get('Accept')?.includes('application/json')) {
    return Response.json({ success }, { status, headers: baseHeaders });
  }
  const copy = PAGE_COPY[isEnglish ? 'en' : 'sk'];
  return new Response(
    `<!doctype html><html lang="${isEnglish ? 'en' : 'sk'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Flash of Light</title><body style="font:18px/1.6 Arial,sans-serif;max-width:560px;margin:15vh auto;padding:0 24px"><p>${success ? copy.sent : copy.failed}</p><p><a href="${copy.home}">${copy.back}</a></p></body></html>`,
    { status, headers: { ...baseHeaders, 'Content-Type': 'text/html; charset=utf-8' } },
  );
};

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return respond(request, 405, false, { Allow: 'POST' });
    if (request.headers.get('Origin') !== ALLOWED_ORIGIN) return respond(request, 403, false);

    const length = Number(request.headers.get('Content-Length'));
    if (!(length > 0 && length <= MAX_BODY_BYTES)) return respond(request, 413, false);

    let formData;
    try {
      formData = await request.formData();
    } catch {
      return respond(request, 400, false);
    }
    const isEnglish = formData.get('lang') === 'en';

    // Honeypot: real visitors never see this field, so a value means a bot.
    if (formData.get('_honey')) return respond(request, 200, isEnglish);

    const { values, invalid } = readInquiry(formData);
    if (invalid.length) return respond(request, 422, isEnglish);

    const { success: withinLimit } = await env.INQUIRY_LIMIT.limit({
      key: request.headers.get('CF-Connecting-IP') || 'unknown',
    });
    if (!withinLimit) return respond(request, 429, isEnglish);

    try {
      await env.EMAIL.send(buildEmail(values, isEnglish));
    } catch (error) {
      // Log only the reason, never the visitor's details.
      console.error('Enquiry could not be sent:', error?.code ?? error?.name ?? 'unknown error');
      return respond(request, 502, isEnglish);
    }
    return respond(request, 200, isEnglish);
  },
};
