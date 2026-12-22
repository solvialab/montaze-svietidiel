import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../src/index.js';

const VALID = {
  lang: 'sk',
  _honey: '',
  category: 'Montáž svietidiel',
  name: 'Žofia Kôňová',
  phone: '+421 900 000 000',
  email: 'zofia@example.com',
  location: 'Bratislava',
  scope: '2 až 5 svietidiel',
  term: 'Dohodou',
  message: 'Prvý riadok\r\nDruhý riadok',
};

const submit = async (fields = {}, { headers = {}, method = 'POST', send, withinLimit = true } = {}) => {
  const sent = [];
  const body = method === 'POST' ? new URLSearchParams({ ...VALID, ...fields }).toString() : undefined;
  const request = new Request('https://montaze-svietidiel.eu/api/dopyt', {
    method,
    body,
    headers: {
      Accept: 'application/json',
      Origin: 'https://montaze-svietidiel.eu',
      'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      ...(body ? { 'Content-Length': String(Buffer.byteLength(body)) } : {}),
      ...headers,
    },
  });
  const response = await worker.fetch(request, {
    EMAIL: { send: send ?? (async (message) => (sent.push(message), { messageId: 'test' })) },
    INQUIRY_LIMIT: { limit: async () => ({ success: withinLimit }) },
  });
  return { response, sent };
};

test('sends a valid enquiry to the company inbox', async () => {
  const { response, sent } = await submit();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true });
  assert.equal(sent.length, 1);
  const [mail] = sent;
  assert.equal(mail.to, 'info@montaze-svietidiel.eu');
  assert.equal(mail.from.email, 'formular@montaze-svietidiel.eu');
  assert.equal(mail.replyTo, 'zofia@example.com');
  assert.equal(mail.subject, 'Dopyt z webu — Montáž svietidiel');
  assert.match(mail.text, /Meno: Žofia Kôňová/);
  assert.match(mail.text, /Popis dopytu: Prvý riadok\nDruhý riadok/);
  assert.match(mail.html, /Prvý riadok<br>Druhý riadok/);
});

test('marks enquiries from the English page', async () => {
  const { sent } = await submit({ lang: 'en', category: 'Lighting design' });
  assert.equal(sent[0].subject, 'Dopyt z webu — Lighting design (anglická verzia webu)');
  assert.match(sent[0].text, /Jazyk webu: anglický/);
});

test('leaves out reply-to when no e-mail is given', async () => {
  const { response, sent } = await submit({ email: '' });
  assert.equal(response.status, 200);
  assert.equal('replyTo' in sent[0], false);
  assert.match(sent[0].text, /E-mail: Neuvedené/);
});

test('escapes HTML and removes line breaks from the subject', async () => {
  const { sent } = await submit({ category: 'Servis\r\nBcc: x@example.com', message: '<img src=x onerror=alert(1)>' });
  assert.equal(sent[0].subject, 'Dopyt z webu — Servis Bcc: x@example.com');
  assert.doesNotMatch(sent[0].html, /<img/);
  assert.match(sent[0].html, /&lt;img src=x/);
});

test('rejects missing, too long and malformed values', async () => {
  for (const fields of [{ name: ' ' }, { phone: '' }, { message: 'a'.repeat(1501) }, { email: 'nie je e-mail' }]) {
    const { response, sent } = await submit(fields);
    assert.equal(response.status, 422, JSON.stringify(fields).slice(0, 60));
    assert.equal(sent.length, 0);
  }
});

test('accepts a message at the form limit that contains line breaks', async () => {
  const { response } = await submit({ message: `${'a'.repeat(749)}\r\n${'b'.repeat(750)}` });
  assert.equal(response.status, 200);
});

test('pretends success for bots that fill the honeypot', async () => {
  const { response, sent } = await submit({ _honey: 'spam' });
  assert.equal(response.status, 200);
  assert.equal(sent.length, 0);
});

test('rejects other methods, origins and oversized bodies', async () => {
  assert.equal((await submit({}, { method: 'GET' })).response.status, 405);
  assert.equal((await submit({}, { headers: { Origin: 'https://example.com' } })).response.status, 403);
  assert.equal((await submit({}, { headers: { 'Content-Length': '40000' } })).response.status, 413);
});

test('reports rate limiting and failed sending without success', async () => {
  const limited = await submit({}, { withinLimit: false });
  assert.equal(limited.response.status, 429);
  assert.equal(limited.sent.length, 0);

  const failed = await submit({}, {
    send: async () => {
      throw Object.assign(new Error('nope'), { code: 'E_DELIVERY_FAILED' });
    },
  });
  assert.equal(failed.response.status, 502);
  assert.deepEqual(await failed.response.json(), { success: false });
});

test('answers with a page when the form is sent without JavaScript', async () => {
  const { response } = await submit({ lang: 'en' }, { headers: { Accept: 'text/html' } });
  assert.match(response.headers.get('Content-Type'), /text\/html/);
  assert.match(await response.text(), /Thank you, we have received your enquiry/);
});
