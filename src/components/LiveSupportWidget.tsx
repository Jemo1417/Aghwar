import React, { useState } from 'react';
import { MessageSquare, Send, Sparkles, X, Headphones, Clock, CheckCircle2 } from 'lucide-react';
import { SupportMessage, SupportTicket } from '../types/store';
import { formatSAR } from '../utils/commerce';

interface LiveSupportWidgetProps {
  onTicketSubmitted: (ticket: SupportTicket) => void;
}

const QUICK_PROMPTS = [
  { id: 'track', ar: 'أين طلبي ورقم الشحنة؟', answer: 'يمكنك تتبع حالة طلبك فوراً من خلال النقر على أيقونة "تتبع الطلب" في أعلى المتجر وإدخال رقم الطلب ورقم الجوال.' },
  { id: 'shipping', ar: 'ما هي مواعيد الشحن والتوصيل؟', answer: 'نقدم شحناً سريعاً لكافة مدن المملكة عبر سمسا وأرامكس (خلال 2-4 أيام عمل). التوصيل مجاني للطلبات فوق 299 ريال.' },
  { id: 'iban', ar: 'ما هي تفاصيل الحساب البنكي والآيبان؟', answer: 'يمكنك التحويل لحسابنا الرسمي في مصرف الراجحي باسم مؤسسة أغوار العود للتجارة، ورقم الآيبان: SA0380000000608010192929.' },
  { id: 'discount', ar: 'هل توجد خصومات على الكميات؟', answer: 'نعم! يمنحك المتجر خصماً تلقائياً بنسبة 10% عند إضافة عبوتين، و15% عند إضافة 3 عبوات فأكثر في سلة الشراء.' },
];

export const LiveSupportWidget: React.FC<LiveSupportWidgetProps> = ({ onTicketSubmitted }) => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<SupportMessage[]>([
    {
      id: 'welcome-msg',
      sender: 'bot',
      text: 'مرحباً بك في متجر أغوار العود الفاخر 🪵✨ كيف يمكنني مساعدتك اليوم في اختيار الطيب أو تتبع طلبك؟',
      createdAt: new Date().toISOString(),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [mode, setMode] = useState<'chat' | 'ticket'>('chat');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketSent, setTicketSent] = useState(false);

  const handleSendMessage = (textToSend?: string) => {
    const txt = textToSend || inputText;
    if (!txt.trim()) return;

    const userMsg: SupportMessage = {
      id: `msg-${Date.now()}`,
      sender: 'customer',
      text: txt,
      createdAt: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (!textToSend) setInputText('');

    // Check smart auto-reply
    setTimeout(() => {
      let botReply = 'شكراً لتواصلك معنا. قام فريق خدمة العملاء بتسجيل استفسارك وسيتم الرد عليك في أقرب وقت.';
      const lower = txt.toLowerCase();
      if (lower.includes('طلب') || lower.includes('شحن') || lower.includes('تتبع')) {
        botReply = QUICK_PROMPTS[0].answer;
      } else if (lower.includes('مواعيد') || lower.includes('توصيل') || lower.includes('يوم')) {
        botReply = QUICK_PROMPTS[1].answer;
      } else if (lower.includes('آيبان') || lower.includes('حساب') || lower.includes('بنك') || lower.includes('تحويل')) {
        botReply = QUICK_PROMPTS[2].answer;
      } else if (lower.includes('خصم') || lower.includes('كميات') || lower.includes('عرض')) {
        botReply = QUICK_PROMPTS[3].answer;
      }

      const botMsg: SupportMessage = {
        id: `bot-${Date.now()}`,
        sender: 'support',
        text: botReply,
        createdAt: new Date().toISOString(),
      };
      setMessages([...nextMessages, botMsg]);
    }, 600);
  };

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim() || !ticketSubject.trim()) return;

    const newTicket: SupportTicket = {
      id: `TICK-${Math.floor(1000 + Math.random() * 9000)}`,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      subject: ticketSubject.trim(),
      status: 'new',
      messages,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onTicketSubmitted(newTicket);
    setTicketSent(true);
    setTimeout(() => {
      setTicketSent(false);
      setMode('chat');
    }, 3000);
  };

  return (
    <div className="fixed bottom-6 left-6 z-40">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group relative flex items-center gap-3 bg-[#1C1917] dark:bg-[#9A6B2F] text-white px-5 py-3.5 rounded-full shadow-2xl hover:scale-105 transition-all cursor-pointer border border-[#9A6B2F]/40"
          aria-label="فتح خدمة الدعم الفني"
        >
          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-emerald-500 rounded-full animate-ping" />
          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-emerald-500 rounded-full" />
          <Headphones className="w-5 h-5 text-[#C99449] dark:text-white" />
          <span className="text-xs font-bold tracking-wide">الدعم الفني وخدمة العملاء</span>
        </button>
      ) : (
        <div className="w-[360px] sm:w-[380px] bg-[#FAF8F5] dark:bg-[#1C1917] border border-[#E7E2D8] dark:border-[#342F2A] rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-slideUp">
          {/* Header */}
          <div className="bg-[#1C1917] text-white p-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#9A6B2F] flex items-center justify-center text-white font-bold">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold">خدمة عملاء أغوار العود</h3>
                <span className="text-[10px] text-emerald-400 flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
                  متواجدون للرد على استفساراتكم
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMode(mode === 'chat' ? 'ticket' : 'chat')}
                className="text-[11px] underline text-[#C99449] hover:text-white cursor-pointer"
              >
                {mode === 'chat' ? 'فتح تذكرة' : 'الدردشة'}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 text-neutral-400 hover:text-white cursor-pointer"
                aria-label="إغلاق الدردشة"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          {mode === 'chat' ? (
            <div className="flex flex-col h-[420px]">
              {/* Messages viewport */}
              <div className="flex-1 p-3.5 overflow-y-auto space-y-3 text-xs">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.sender === 'customer' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] p-3 rounded-2xl leading-relaxed ${
                        m.sender === 'customer'
                          ? 'bg-[#9A6B2F] text-white rounded-br-none'
                          : 'bg-white dark:bg-[#26221E] text-[#1C1917] dark:text-[#FAF8F5] border border-[#E7E2D8] dark:border-[#342F2A] rounded-bl-none shadow-sm'
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                ))}
              </div>

              {/* Quick Prompts */}
              <div className="p-2 bg-white dark:bg-[#26221E] border-t border-[#E7E2D8] dark:border-[#342F2A] flex gap-1.5 overflow-x-auto no-scrollbar">
                {QUICK_PROMPTS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSendMessage(p.ar)}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-[#FAF8F5] dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] text-[11px] text-[#78716C] dark:text-[#A8A29E] hover:text-[#1C1917] hover:border-[#9A6B2F] cursor-pointer"
                  >
                    {p.ar}
                  </button>
                ))}
              </div>

              {/* Input bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="p-3 bg-white dark:bg-[#26221E] border-t border-[#E7E2D8] dark:border-[#342F2A] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="اكتب استفسارك هنا..."
                  className="flex-1 bg-[#FAF8F5] dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl px-3 py-2 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
                />
                <button
                  type="submit"
                  className="p-2.5 rounded-xl bg-[#9A6B2F] text-white hover:bg-[#825925] cursor-pointer"
                  aria-label="إرسال"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          ) : (
            <div className="p-5 h-[420px] overflow-y-auto space-y-4 text-xs">
              {ticketSent ? (
                <div className="py-12 text-center space-y-3">
                  <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                  <h4 className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">تم إرسال تذكرتك بنجاح!</h4>
                  <p className="text-[11px] text-[#78716C]">سيقوم فريق خدمة العملاء بمراجعتها والرد عبر الجوال قريباً.</p>
                </div>
              ) : (
                <form onSubmit={handleCreateTicket} className="space-y-3">
                  <h4 className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">فتح تذكرة دعم فني جديدة</h4>
                  <p className="text-[11px] text-[#78716C]">أدخل بياناتك وسيتم إنشاء تذكرة مباشرة في لوحة إدارة المتجر.</p>

                  <div>
                    <label className="block text-[11px] text-[#57534E] mb-1">الاسم الكامل</label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="محمد العتيبي"
                      className="w-full bg-white dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#57534E] mb-1">رقم الجوال</label>
                    <input
                      type="tel"
                      required
                      dir="ltr"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0551234567"
                      className="w-full text-right bg-white dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#57534E] mb-1">موضوع التذكرة أو الاستفسار</label>
                    <textarea
                      required
                      rows={3}
                      value={ticketSubject}
                      onChange={(e) => setTicketSubject(e.target.value)}
                      placeholder="استفسار بخصوص طلب سابقة أو استبدال..."
                      className="w-full bg-white dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-3 text-xs"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-[#9A6B2F] text-white font-semibold hover:bg-[#825925] cursor-pointer"
                  >
                    إرسال التذكرة لفريق الدعم
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
