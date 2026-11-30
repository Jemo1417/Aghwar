import React, { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  Inbox,
  Mail,
  RefreshCw,
  Reply,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import {
  createGmailDraft,
  fetchGmailMessages,
  sendGmailMessage,
  trashGmailMessage,
} from '../services/gmailService';
import { CustomerSubscriber, LanguageCode } from '../types/store';
import { GmailMessageSummary } from '../utils/gmailMime';

interface SellerGmailPanelProps {
  language: LanguageCode;
  gmailAccessToken: string | null;
  connectedEmail?: string | null;
  customers: CustomerSubscriber[];
  onAuthorizeGmail: () => Promise<void>;
  onResetGmailToken: () => void;
}

type PendingGmailMutation =
  | { kind: 'send'; to: string; subject: string; body: string }
  | { kind: 'draft'; to: string; subject: string; body: string }
  | { kind: 'trash'; message: GmailMessageSummary };

export const SellerGmailPanel: React.FC<SellerGmailPanelProps> = ({
  language,
  gmailAccessToken,
  connectedEmail,
  customers,
  onAuthorizeGmail,
  onResetGmailToken,
}) => {
  const isEn = language === 'en';
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [inboxError, setInboxError] = useState<string | null>(null);
  const [actionStatus, setActionStatus] = useState<string | null>(null);
  const [authorizing, setAuthorizing] = useState(false);

  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [pendingAction, setPendingAction] = useState<PendingGmailMutation | null>(null);
  const [executingMutation, setExecutingMutation] = useState(false);

  const loadInbox = useCallback(async () => {
    if (!gmailAccessToken) return;
    setLoadingInbox(true);
    setInboxError(null);
    try {
      const list = await fetchGmailMessages(gmailAccessToken, {
        maxResults: 8,
        query: searchQuery,
      });
      setMessages(list);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'GMAIL_AUTH_REQUIRED') {
        onResetGmailToken();
        setInboxError(
          isEn
            ? 'Your Gmail authorization expired. Please sign in with Google again.'
            : 'انتهت صلاحية جلسة Gmail المؤقتة. يرجى إعادة تسجيل الدخول بحساب Google.'
        );
      } else {
        setInboxError(msg || 'تعذر تحميل رسائل Gmail.');
      }
    } finally {
      setLoadingInbox(false);
    }
  }, [gmailAccessToken, searchQuery, isEn, onResetGmailToken]);

  useEffect(() => {
    if (gmailAccessToken) {
      void loadInbox();
    } else {
      setMessages([]);
    }
  }, [gmailAccessToken, loadInbox]);

  const handleConnectClick = async () => {
    setAuthorizing(true);
    setInboxError(null);
    try {
      await onAuthorizeGmail();
    } catch (err) {
      setInboxError(
        err instanceof Error
          ? err.message
          : 'تعذر ربط حساب Google Gmail، يرجى السماح للنوافذ المنبثقة والمحاولة مجدداً.'
      );
    } finally {
      setAuthorizing(false);
    }
  };

  const handleConfirmMutation = async () => {
    if (!pendingAction || !gmailAccessToken) return;
    setExecutingMutation(true);
    setInboxError(null);
    setActionStatus(null);
    try {
      if (pendingAction.kind === 'send') {
        await sendGmailMessage(gmailAccessToken, {
          to: pendingAction.to,
          subject: pendingAction.subject,
          body: pendingAction.body,
        });
        setActionStatus(
          isEn
            ? `Email sent via Gmail to ${pendingAction.to}.`
            : `تم إرسال الرسالة عبر Gmail إلى ${pendingAction.to} بنجاح.`
        );
        setComposeSubject('');
        setComposeBody('');
        await loadInbox();
      } else if (pendingAction.kind === 'draft') {
        await createGmailDraft(gmailAccessToken, {
          to: pendingAction.to,
          subject: pendingAction.subject,
          body: pendingAction.body,
        });
        setActionStatus(
          isEn
            ? `Draft saved in Gmail for ${pendingAction.to}.`
            : `تم حفظ المسودة في حسابك على Gmail.`
        );
      } else if (pendingAction.kind === 'trash') {
        await trashGmailMessage(gmailAccessToken, pendingAction.message.id);
        setMessages((prev) => prev.filter((m) => m.id !== pendingAction.message.id));
        setActionStatus(
          isEn
            ? 'Message moved to Trash in Gmail.'
            : 'تم نقل الرسالة إلى سلة المهملات في Gmail.'
        );
      }
      setPendingAction(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'GMAIL_AUTH_REQUIRED') {
        onResetGmailToken();
        setPendingAction(null);
        setInboxError(
          isEn
            ? 'Gmail session expired. Please reconnect with Google.'
            : 'انتهت صلاحية تصريح Gmail. يرجى إعادة الربط بحساب Google.'
        );
      } else {
        setInboxError(msg || 'تعذر تنفيذ العملية في Gmail.');
      }
    } finally {
      setExecutingMutation(false);
    }
  };

  const requestComposeAction = (kind: 'send' | 'draft') => {
    setInboxError(null);
    setActionStatus(null);
    if (!composeTo.trim() || !composeSubject.trim() || !composeBody.trim()) {
      setInboxError(
        isEn
          ? 'Please enter recipient email, subject, and message body.'
          : 'يرجى تعبئة البريد المستلم، العنوان، ونص الرسالة.'
      );
      return;
    }
    setPendingAction({
      kind,
      to: composeTo.trim(),
      subject: composeSubject.trim(),
      body: composeBody.trim(),
    });
  };

  if (!gmailAccessToken) {
    return (
      <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-6 text-center space-y-4">
        <Mail className="w-10 h-10 text-[#9A6B2F] mx-auto" />
        <div className="space-y-1.5">
          <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
            {isEn
              ? 'Connect Gmail to Manage Store Emails'
              : 'ربط حساب Gmail لإدارة رسائل العملاء وإرسال العروض'}
          </h3>
          <p className="text-xs text-[#57534E] dark:text-[#D6D3D1] max-w-md mx-auto leading-relaxed">
            {isEn
              ? 'Sign in with Google to read incoming customer inquiries, save drafts, and send promotional emails directly from your Gmail account with your permission.'
              : 'سجّل الدخول بحساب Google لقراءة رسائل العملاء الواردة، حفظ المسودات، وإرسال العروض وتأكيدات الطلبات مباشرة من بريدك في Gmail بعد موافقتك.'}
          </p>
        </div>

        {inboxError && (
          <p role="alert" className="text-xs text-red-700 dark:text-red-300">
            {inboxError}
          </p>
        )}

        <div className="flex justify-center pt-1">
          <button
            type="button"
            disabled={authorizing}
            onClick={() => void handleConnectClick()}
            className="inline-flex items-center gap-3 px-4 py-2.5 rounded-lg border border-[#747775] bg-white text-[#1f1f1f] text-sm font-medium hover:bg-[#f8f9fa] transition-colors cursor-pointer disabled:opacity-60"
          >
            <svg
              version="1.1"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 48 48"
              className="w-5 h-5 shrink-0 block"
              aria-hidden="true"
            >
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
              <path fill="none" d="M0 0h48v48H0z" />
            </svg>
            <span>
              {authorizing
                ? isEn
                  ? 'Connecting...'
                  : 'جاري الربط...'
                : 'Sign in with Google'}
            </span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Status */}
      <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Mail className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
          <div>
            <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              {isEn ? 'Gmail Connected' : 'بريد Gmail متصل'}
            </p>
            {connectedEmail && (
              <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E]">{connectedEmail}</p>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={loadingInbox}
          onClick={() => void loadInbox()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] hover:border-[#9A6B2F] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingInbox ? 'animate-spin' : ''}`} />
          <span>{isEn ? 'Refresh Inbox' : 'تحديث الوارد'}</span>
        </button>
      </div>

      {inboxError && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-4 py-2.5 text-xs text-red-800 dark:text-red-200"
        >
          {inboxError}
        </div>
      )}

      {actionStatus && (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200"
        >
          {actionStatus}
        </div>
      )}

      {/* Compose Email Form */}
      <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Send className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
            <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              {isEn ? 'Compose Email via Gmail' : 'إرسال بريد إلكتروني عبر Gmail'}
            </h3>
          </div>

          {customers.length > 0 && (
            <select
              aria-label={isEn ? 'Pick customer email' : 'اختر بريد عميل مسجل'}
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) setComposeTo(e.target.value);
              }}
              className="border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-2.5 py-1.5 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
            >
              <option value="">
                {isEn ? 'Select registered customer...' : 'تعبئة من سجل العملاء...'}
              </option>
              {customers.map((c) => (
                <option key={c.uid} value={c.email}>
                  {c.displayName ? `${c.displayName} (${c.email})` : c.email}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="gmail-to" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
              {isEn ? 'Recipient Email' : 'البريد المستلم (To)'}
            </label>
            <input
              id="gmail-to"
              type="email"
              dir="ltr"
              value={composeTo}
              onChange={(e) => setComposeTo(e.target.value)}
              placeholder="customer@example.com"
              className="w-full text-right border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
            />
          </div>

          <div>
            <label htmlFor="gmail-subject" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
              {isEn ? 'Subject' : 'الموضوع'}
            </label>
            <input
              id="gmail-subject"
              type="text"
              value={composeSubject}
              onChange={(e) => setComposeSubject(e.target.value)}
              placeholder={isEn ? 'Aghwar Oud Exclusive Offer' : 'عرض خاص من أغوار للعود'}
              className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="gmail-body" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
              {isEn ? 'Message Body' : 'نص الرسالة'}
            </label>
            <textarea
              id="gmail-body"
              rows={3}
              value={composeBody}
              onChange={(e) => setComposeBody(e.target.value)}
              placeholder={
                isEn
                  ? 'Write your message to the customer...'
                  : 'اكتب رسالتك للعميل أو تفاصيل العرض وكود الخصم...'
              }
              className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => requestComposeAction('draft')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#9A6B2F] cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-[#9A6B2F]" />
            <span>{isEn ? 'Save Draft' : 'حفظ كمسودة'}</span>
          </button>

          <button
            type="button"
            onClick={() => requestComposeAction('send')}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#9A6B2F] text-white text-xs font-semibold hover:bg-[#825925] cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isEn ? 'Send via Gmail' : 'إرسال عبر Gmail'}</span>
          </button>
        </div>
      </div>

      {/* Inbox List */}
      <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Inbox className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
            <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              {isEn ? 'Recent Gmail Messages' : 'أحدث رسائل صندوق الوارد في Gmail'}
            </h3>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadInbox();
            }}
            className="flex items-center gap-1.5"
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#78716C] absolute right-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isEn ? 'Search Gmail...' : 'بحث في البريد...'}
                aria-label={isEn ? 'Search Gmail' : 'البحث في رسائل Gmail'}
                className="pr-8 pl-3 py-1.5 text-xs rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium hover:border-[#9A6B2F] cursor-pointer"
            >
              {isEn ? 'Search' : 'بحث'}
            </button>
          </form>
        </div>

        {loadingInbox ? (
          <p className="text-xs text-[#78716C] dark:text-[#A8A29E] py-6 text-center">
            {isEn ? 'Loading Gmail messages...' : 'جاري تحميل الرسائل من Gmail...'}
          </p>
        ) : messages.length === 0 ? (
          <p className="text-xs text-[#78716C] dark:text-[#A8A29E] py-6 text-center">
            {isEn ? 'No messages matched.' : 'لا توجد رسائل مطابقة في صندوق الوارد.'}
          </p>
        ) : (
          <div className="divide-y divide-[#F2EFE9] dark:divide-[#342F2A]">
            {messages.map((msg) => (
              <div key={msg.id} className="py-3 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                    {msg.subject}
                    {msg.unread && (
                      <span className="mx-2 text-[11px] font-medium text-[#9A6B2F] dark:text-[#C99449]">
                        · {isEn ? 'Unread' : 'غير مقروءة'}
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E]">
                    {msg.from} {msg.date ? `· ${msg.date}` : ''}
                  </p>
                  {msg.snippet && (
                    <p className="text-xs text-[#57534E] dark:text-[#D6D3D1] line-clamp-2">
                      {msg.snippet}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const emailMatch = /<([^>]+)>/.exec(msg.from);
                      setComposeTo(emailMatch ? emailMatch[1] : msg.from);
                      setComposeSubject(
                        msg.subject.startsWith('Re:') ? msg.subject : `Re: ${msg.subject}`
                      );
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium hover:border-[#9A6B2F] cursor-pointer"
                  >
                    <Reply className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Reply' : 'رد'}</span>
                  </button>

                  <button
                    type="button"
                    aria-label={isEn ? `Delete ${msg.subject}` : `نقل ${msg.subject} للمهملات`}
                    onClick={() => setPendingAction({ kind: 'trash', message: msg })}
                    className="p-1.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-[#78716C] hover:text-red-600 hover:border-red-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Explicit Confirmation Dialog for Gmail Mutating Operations */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gmail-confirm-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1E1B18] border border-[#E7E2D8] dark:border-[#342F2A] p-5 space-y-4 shadow-2xl">
            <h4 id="gmail-confirm-title" className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              {pendingAction.kind === 'send'
                ? isEn
                  ? 'Confirm Sending Email via Gmail?'
                  : 'تأكيد إرسال البريد عبر Gmail'
                : pendingAction.kind === 'draft'
                ? isEn
                  ? 'Confirm Saving Gmail Draft?'
                  : 'تأكيد حفظ المسودة في Gmail'
                : isEn
                ? 'Confirm Moving Email to Trash?'
                : 'تأكيد نقل الرسالة إلى المهملات؟'}
            </h4>

            {pendingAction.kind === 'trash' ? (
              <p className="text-xs text-[#57534E] dark:text-[#D6D3D1] leading-relaxed">
                {isEn
                  ? `Are you sure you want to move "${pendingAction.message.subject}" from ${pendingAction.message.from} to Gmail Trash?`
                  : `هل أنت متأكد من نقل الرسالة "${pendingAction.message.subject}" (${pendingAction.message.from}) إلى سلة المهملات في Gmail؟`}
              </p>
            ) : (
              <div className="text-xs text-[#57534E] dark:text-[#D6D3D1] space-y-1.5 rounded-xl bg-[#FAF8F5] dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] p-3">
                <p>
                  <strong className="text-[#1C1917] dark:text-[#FAF8F5]">
                    {isEn ? 'To:' : 'إلى:'}
                  </strong>{' '}
                  {pendingAction.to}
                </p>
                <p>
                  <strong className="text-[#1C1917] dark:text-[#FAF8F5]">
                    {isEn ? 'Subject:' : 'الموضوع:'}
                  </strong>{' '}
                  {pendingAction.subject}
                </p>
                <p className="line-clamp-3 pt-1 border-t border-[#E7E2D8] dark:border-[#342F2A]">
                  {pendingAction.body}
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={executingMutation}
                onClick={() => setPendingAction(null)}
                className="px-4 py-2 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] cursor-pointer"
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </button>
              <button
                type="button"
                disabled={executingMutation}
                onClick={() => void handleConfirmMutation()}
                className={`px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-60 ${
                  pendingAction.kind === 'trash'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-[#9A6B2F] hover:bg-[#825925]'
                }`}
              >
                {executingMutation
                  ? isEn
                    ? 'Processing...'
                    : 'جاري التنفيذ...'
                  : pendingAction.kind === 'trash'
                  ? isEn
                    ? 'Move to Trash'
                    : 'نقل للمهملات'
                  : isEn
                  ? 'Confirm & Continue'
                  : 'تأكيد والمتابعة'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
