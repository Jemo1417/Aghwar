import React, { useState } from 'react';
import { Headphones, CheckCircle2, Clock, MessageSquare, Send, User } from 'lucide-react';
import { SupportTicket, LanguageCode } from '../types/store';

interface SellerSupportTabProps {
  tickets: SupportTicket[];
  language: LanguageCode;
  onTicketUpdated: (ticketId: string, status: 'new' | 'in_progress' | 'resolved') => void;
}

export const SellerSupportTab: React.FC<SellerSupportTabProps> = ({
  tickets,
  language,
  onTicketUpdated,
}) => {
  const isEn = language === 'en';
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(tickets[0]?.id || null);

  const selectedTicket = tickets.find((t) => t.id === selectedTicketId) || tickets[0];

  return (
    <div className="space-y-6" data-testid="seller-support-tab">
      <div className="flex items-center justify-between pb-3 border-b border-[#F2EFE9] dark:border-[#342F2A]">
        <div className="flex items-center gap-2">
          <Headphones className="w-5 h-5 text-[#9A6B2F] dark:text-[#C99449]" />
          <h3 className="font-display text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
            {isEn ? 'Customer Support & Tickets Inbox' : 'صندوق تذاكر الدعم الفني ورسائل العملاء'} ({tickets.length})
          </h3>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Tickets List */}
        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-2xl p-4 space-y-2.5 h-[520px] overflow-y-auto">
          {tickets.length === 0 ? (
            <div className="text-center py-16 text-[#78716C] text-xs">
              لا توجد تذاكر دعم فني واردة حالياً.
            </div>
          ) : (
            tickets.map((t) => (
              <div
                key={t.id}
                onClick={() => setSelectedTicketId(t.id)}
                className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
                  selectedTicket?.id === t.id
                    ? 'border-[#9A6B2F] bg-[#9A6B2F]/10'
                    : 'border-[#E7E2D8] dark:border-[#342F2A] hover:bg-[#FAF8F5] dark:hover:bg-[#1E1B18]'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono font-bold text-xs text-[#1C1917] dark:text-[#FAF8F5]">{t.id}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      t.status === 'resolved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : t.status === 'in_progress'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {t.status === 'resolved' ? 'تم الحل' : t.status === 'in_progress' ? 'قيد المعالجة' : 'جديدة'}
                  </span>
                </div>
                <h4 className="text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] truncate">{t.customerName}</h4>
                <p className="text-[11px] text-[#78716C] truncate mt-0.5">{t.subject}</p>
              </div>
            ))
          )}
        </div>

        {/* Selected Ticket Conversation */}
        <div className="lg:col-span-2 bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-2xl p-5 flex flex-col h-[520px]">
          {selectedTicket ? (
            <div className="flex flex-col h-full space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#F2EFE9] dark:border-[#342F2A]">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-sm text-[#1C1917] dark:text-[#FAF8F5]">التذكرة #{selectedTicket.id}</h4>
                    <span className="text-xs text-[#78716C]">{selectedTicket.customerName}</span>
                  </div>
                  <span className="text-xs text-[#9A6B2F]" dir="ltr">{selectedTicket.customerPhone}</span>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={selectedTicket.status}
                    onChange={(e) => onTicketUpdated(selectedTicket.id, e.target.value as 'new' | 'in_progress' | 'resolved')}
                    className="bg-[#FAF8F5] dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg px-2.5 py-1.5 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
                  >
                    <option value="new">جديدة</option>
                    <option value="in_progress">قيد المعالجة</option>
                    <option value="resolved">تم الحل وإغلاق التذكرة</option>
                  </select>
                </div>
              </div>

              {/* Messages History */}
              <div className="flex-1 overflow-y-auto space-y-3 p-2 text-xs">
                {selectedTicket.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.sender === 'customer' ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[85%] p-3 rounded-2xl leading-relaxed ${
                        m.sender === 'customer'
                          ? 'bg-[#FAF8F5] dark:bg-[#1E1B18] text-[#1C1917] dark:text-[#FAF8F5] border border-[#E7E2D8] dark:border-[#342F2A]'
                          : 'bg-[#9A6B2F] text-white'
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-[#78716C]">
              اختر تذكرة من القائمة لعرض رسائل العميل.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
