export interface GmailHeader {
  name?: string;
  value?: string;
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
  unread: boolean;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function encodeBase64UrlUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  return bytesToBase64(bytes)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function encodeRfc2047Subject(subject: string): string {
  const trimmed = subject.replace(/[\r\n]+/g, ' ').trim();
  if (/^[\x20-\x7E]*$/.test(trimmed)) {
    return trimmed;
  }
  const b64 = bytesToBase64(new TextEncoder().encode(trimmed));
  return `=?UTF-8?B?${b64}?=`;
}

export function buildGmailRawMime(input: {
  to: string;
  subject: string;
  body: string;
}): string {
  const cleanTo = input.to.replace(/[\r\n]+/g, '').trim();
  const encodedSubject = encodeRfc2047Subject(input.subject);
  const cleanBody = input.body.replace(/\r?\n/g, '\r\n');

  const mime = [
    `To: ${cleanTo}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    cleanBody,
  ].join('\r\n');

  return encodeBase64UrlUtf8(mime);
}

export function extractGmailHeader(headers: GmailHeader[] | undefined, targetName: string): string {
  if (!Array.isArray(headers)) return '';
  const lower = targetName.toLowerCase();
  const match = headers.find((h) => (h.name || '').toLowerCase() === lower);
  return match?.value?.trim() || '';
}
