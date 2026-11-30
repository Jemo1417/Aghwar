import {
  buildGmailRawMime,
  extractGmailHeader,
  GmailHeader,
  GmailMessageSummary,
} from '../utils/gmailMime';

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

interface GmailListResponse {
  messages?: Array<{ id: string; threadId: string }>;
  error?: { message?: string };
}

interface GmailMessageDetailResponse {
  id: string;
  threadId: string;
  labelIds?: string[];
  snippet?: string;
  payload?: {
    headers?: GmailHeader[];
  };
  error?: { message?: string };
}

export async function fetchGmailMessages(
  accessToken: string,
  options?: { maxResults?: number; query?: string }
): Promise<GmailMessageSummary[]> {
  const params = new URLSearchParams({
    maxResults: String(options?.maxResults ?? 8),
  });
  if (options?.query?.trim()) {
    params.set('q', options.query.trim());
  }

  const listRes = await fetch(`${GMAIL_API_BASE}/messages?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (listRes.status === 401 || listRes.status === 403) {
    throw new Error('GMAIL_AUTH_REQUIRED');
  }
  const listData = (await listRes.json()) as GmailListResponse;
  if (!listRes.ok) {
    throw new Error(listData.error?.message || 'تعذر قراءة رسائل Gmail.');
  }

  const refs = listData.messages || [];
  if (refs.length === 0) return [];

  const details = await Promise.all(
    refs.map(async (ref) => {
      const detailUrl = `${GMAIL_API_BASE}/messages/${encodeURIComponent(
        ref.id
      )}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`;
      const res = await fetch(detailUrl, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) return null;
      const item = (await res.json()) as GmailMessageDetailResponse;
      const headers = item.payload?.headers;
      return {
        id: item.id,
        threadId: item.threadId,
        from: extractGmailHeader(headers, 'From') || 'مرسل غير معروف',
        subject: extractGmailHeader(headers, 'Subject') || '(بدون عنوان)',
        date: extractGmailHeader(headers, 'Date'),
        snippet: item.snippet || '',
        unread: Boolean(item.labelIds?.includes('UNREAD')),
      } satisfies GmailMessageSummary;
    })
  );

  return details.filter((d): d is GmailMessageSummary => d !== null);
}

export async function sendGmailMessage(
  accessToken: string,
  input: { to: string; subject: string; body: string }
): Promise<{ id: string }> {
  const raw = buildGmailRawMime(input);
  const res = await fetch(`${GMAIL_API_BASE}/messages/send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
  });

  if (res.status === 401 || res.status === 403) {
    throw new Error('GMAIL_AUTH_REQUIRED');
  }
  const data = (await res.json()) as { id?: string; error?: { message?: string } };
  if (!res.ok || !data.id) {
    throw new Error(data.error?.message || 'تعذر إرسال الرسالة عبر Gmail.');
  }
  return { id: data.id };
}

export async function createGmailDraft(
  accessToken: string,
  input: { to: string; subject: string; body: string }
): Promise<{ id: string }> {
  const raw = buildGmailRawMime(input);
  const res = await fetch(`${GMAIL_API_BASE}/drafts`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ message: { raw } }),
  });

  if (res.status === 401 || res.status === 403) {
    throw new Error('GMAIL_AUTH_REQUIRED');
  }
  const data = (await res.json()) as { id?: string; error?: { message?: string } };
  if (!res.ok || !data.id) {
    throw new Error(data.error?.message || 'تعذر حفظ المسودة في Gmail.');
  }
  return { id: data.id };
}

export async function trashGmailMessage(
  accessToken: string,
  messageId: string
): Promise<void> {
  const res = await fetch(
    `${GMAIL_API_BASE}/messages/${encodeURIComponent(messageId)}/trash`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (res.status === 401 || res.status === 403) {
    throw new Error('GMAIL_AUTH_REQUIRED');
  }
  if (!res.ok) {
    throw new Error('تعذر نقل الرسالة إلى المهملات في Gmail.');
  }
}
