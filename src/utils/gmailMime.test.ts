import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGmailRawMime,
  encodeRfc2047Subject,
  extractGmailHeader,
} from './gmailMime';

function decodeBase64UrlUtf8(raw: string): string {
  const padded = raw.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((raw.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

test('encodeRfc2047Subject preserves ASCII and encodes Arabic UTF-8 cleanly', () => {
  assert.equal(encodeRfc2047Subject('Order #AGH-1042'), 'Order #AGH-1042');
  const encoded = encodeRfc2047Subject('عرض خاص من أغوار العود');
  assert.ok(encoded.startsWith('=?UTF-8?B?'));
  assert.ok(encoded.endsWith('?='));
});

test('buildGmailRawMime strips header CRLF injection and outputs valid base64url MIME', () => {
  const raw = buildGmailRawMime({
    to: 'customer@example.com\r\nBcc: evil@example.com',
    subject: 'تأكيد طلب أغوار العود',
    body: 'مرحباً بك في متجر أغوار للعود.',
  });

  assert.equal(raw.includes('+'), false);
  assert.equal(raw.includes('/'), false);
  assert.equal(raw.includes('='), false);

  const decoded = decodeBase64UrlUtf8(raw);
  assert.ok(decoded.includes('To: customer@example.comBcc: evil@example.com'));
  assert.ok(decoded.includes('Content-Type: text/plain; charset="UTF-8"'));
  assert.ok(decoded.includes('مرحباً بك في متجر أغوار للعود.'));
});

test('extractGmailHeader matches case-insensitively', () => {
  const headers = [
    { name: 'FROM', value: 'Aghwar Oud <alalkmy777@gmail.com>' },
    { name: 'Subject', value: 'فاتورة الطلب' },
  ];
  assert.equal(extractGmailHeader(headers, 'from'), 'Aghwar Oud <alalkmy777@gmail.com>');
  assert.equal(extractGmailHeader(headers, 'subject'), 'فاتورة الطلب');
  assert.equal(extractGmailHeader(headers, 'date'), '');
});
