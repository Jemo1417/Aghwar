import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import { ChatMessage, LanguageCode } from '../types/store';

interface GeminiChatWidgetProps {
  language: LanguageCode;
}

function getWelcomeText(language: LanguageCode): string {
  return language === 'en'
    ? 'Welcome to Aghwar Oud. Ask me to recommend an aged Dehn Al-Oud, compare wood chips, or check shipping and payment options.'
    : 'أهلاً بك في أغوار للعود. كيف أساعدك اليوم في اختيار دهن العود المناسب أو معرفة خيارات الدفع والشحن؟';
}

export const GeminiChatWidget: React.FC<GeminiChatWidgetProps> = ({ language }) => {
  const isEn = language === 'en';
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      role: 'assistant',
      text: getWelcomeText(language),
      createdAt: new Date().toISOString(),
    },
  ]);

  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages((prev) =>
      prev.map((m) => (m.id === 'welcome-msg' ? { ...m, text: getWelcomeText(language) } : m))
    );
  }, [language]);

  const quickPrompts = isEn
    ? ['Recommend a gift bundle', 'Compare Kalamantan vs Moroki', 'What payment methods work?']
    : ['رشح لي عوداً أو بكج إهداء', 'الفرق بين الكلمنتان والموروكي', 'ما هي وسائل الدفع المتوفرة؟'];

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const priorHistory = messages
      .filter((m) => m.id !== 'welcome-msg' && !m.error)
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    setTimeout(() => listEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          language,
          history: priorHistory,
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: data.error || (isEn ? 'Unable to reach Gemini assistant right now.' : 'تعذر الاتصال بالمساعد الذكي حالياً.'),
            createdAt: new Date().toISOString(),
            error: true,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          role: 'assistant',
          text: data.reply!,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: isEn ? 'Network error while contacting Gemini.' : 'حدث خطأ في الاتصال بالشبكة.',
          createdAt: new Date().toISOString(),
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => listEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    }
  };

  return (
    <>
      {/* Floating Chat Trigger */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={isEn ? 'Open Gemini Oud Concierge' : 'فتح مستشار أغوار الذكي'}
          className="fixed bottom-5 left-5 z-30 inline-flex items-center gap-2 rounded-full bg-[#1C1917] dark:bg-[#9A6B2F] text-[#FAF8F5] px-4 py-3 text-xs sm:text-sm font-semibold shadow-lg hover:opacity-95 transition-transform hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A6B2F]"
        >
          <MessageSquare className="w-4 h-4 text-[#C99449] dark:text-white" />
          <span>{isEn ? 'Oud Concierge' : 'مستشار العود'}</span>
        </button>
      )}

      {/* Chat Dialog Panel */}
      {open && (
        <section
          aria-label={isEn ? 'Gemini Oud Concierge Chat' : 'محادثة مستشار العود الذكي'}
          className="fixed bottom-4 left-4 right-4 sm:right-auto sm:w-96 z-40 rounded-2xl bg-[#FAF8F5] dark:bg-[#1E1B18] border border-[#E7E2D8] dark:border-[#342F2A] shadow-2xl flex flex-col overflow-hidden max-h-[75vh]"
        >
          <div className="px-4 py-3.5 bg-[#1C1917] text-[#FAF8F5] flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold">
                {isEn ? 'Aghwar Oud Concierge' : 'مستشار أغوار للعود'}
              </h3>
              <p className="text-[11px] text-[#D6D3D1]">
                {isEn ? 'Ask about oud notes, gifts & orders' : 'توصيات العود والهدايا والدفع الفوري'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={isEn ? 'Close chat' : 'إغلاق المحادثة'}
              className="p-1.5 rounded-lg text-[#D6D3D1] hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[240px]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#9A6B2F] text-white'
                      : msg.error
                      ? 'bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-800 text-red-800 dark:text-red-200'
                      : 'bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] text-[#1C1917] dark:text-[#FAF8F5]'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="rounded-xl px-3.5 py-2.5 text-xs bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] text-[#78716C]">
                  {isEn ? 'Thinking...' : 'جاري كتابة الرد...'}
                </div>
              </div>
            )}
            <div ref={listEndRef} />
          </div>

          {/* Quick Prompt Suggestions */}
          <div className="px-4 pb-2 flex flex-wrap gap-1.5">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendMessage(prompt)}
                className="text-[11px] px-2.5 py-1 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#26221E] text-[#57534E] dark:text-[#D6D3D1] hover:border-[#9A6B2F] cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-3 bg-white dark:bg-[#26221E] border-t border-[#E7E2D8] dark:border-[#342F2A] flex gap-2"
          >
            <label htmlFor="gemini-chat-input" className="sr-only">
              {isEn ? 'Ask Gemini Oud Concierge' : 'اكتب سؤالك لمستشار العود'}
            </label>
            <input
              id="gemini-chat-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={isEn ? 'Ask about oud, gifts, or shipping...' : 'اسأل عن العود أو التوصيل...'}
              className="flex-1 bg-[#FAF8F5] dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg px-3 py-2 text-xs text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#9A6B2F]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label={isEn ? 'Send message' : 'إرسال الرسالة'}
              className="p-2.5 rounded-lg bg-[#9A6B2F] text-white hover:bg-[#825925] disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      )}
    </>
  );
};
