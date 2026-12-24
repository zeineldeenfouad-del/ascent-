import { useState } from 'react';
import { HelpCircle, Loader2, MessageSquare, Send, Sparkles } from 'lucide-react';
import {
  askAiSupportAssistantApi,
  createTicketApi,
  replyTicketApi,
} from '../../lib/marketplaceApi';
import { formatI18nTemplate, getTranslations } from '../../lib/i18n';
import { resolveDeliveryPromise } from '../../lib/deliveryPromise';
import { localizeTicketStatus } from '../../lib/catalogLocalization';
import type {
  CountryCode,
  LocaleCode,
  PlatformSettings,
  SupportTicket,
} from '../../types/marketplace';
import type { UserAccount } from '../../types/studio';

interface HelpCenterPageProps {
  account: UserAccount | null;
  tickets: SupportTicket[];
  locale?: LocaleCode;
  country?: CountryCode;
  governorateOrCity?: string;
  settings?: PlatformSettings;
  onTicketCreated: (t: SupportTicket) => void;
  onTicketUpdated: (t: SupportTicket) => void;
  onToast: (msg: string) => void;
}

function buildLocalizedFaqs(
  locale: LocaleCode,
  country: CountryCode,
  governorateOrCity?: string,
  settings?: PlatformSettings,
): Array<{ q: string; a: string }> {
  const t = getTranslations(locale);
  const promise = resolveDeliveryPromise({
    country,
    governorateOrCity,
    settings,
    locale,
  });
  const deliveryAnswer = formatI18nTemplate(t.helpDeliveryFaqAnswer, {
    destination: promise.destinationLabel,
    estimate: promise.estimate,
  });
  const codAnswer = formatI18nTemplate(t.helpCodCountriesFaqAnswer, {
    countries: promise.codCountries.formattedList,
  });

  if (locale === 'ar') {
    return [
      { q: 'كم يستغرق التوصيل؟', a: deliveryAnswer },
      { q: 'ما هي الدول التي تدعم الدفع عند الاستلام؟', a: codAnswer },
      {
        q: 'هل يمكنني إرجاع الملابس أو القمصان المخصصة ثلاثية الأبعاد؟',
        a: 'الملابس القياسية غير الملبوسة مؤهلة للإرجاع خلال 30 يوماً. القطع المطبوعة حسب الطلب مؤهلة للاستبدال المجاني في حال وجود عيب في الطباعة أو المقاس.',
      },
      {
        q: 'كيف تعمل نقاط مكافآت Ascent؟',
        a: 'تكسب نقطة واحدة مقابل كل دولار على الطلبات المؤهلة بالإضافة إلى 15 نقطة لكل تقييم منتج من عملية شراء موثقة.',
      },
    ];
  }
  if (locale === 'ckb') {
    return [
      { q: 'گەیاندن چەند کات دەخایەنێت؟', a: deliveryAnswer },
      { q: 'کام وڵاتانە پارەدان لە کاتی گەیاندن پشتگیری دەکەن؟', a: codAnswer },
      {
        q: 'دەتوانم جلوبەرگی دیزاینکراو یان درێسی ناودار بگەڕێنمەوە؟',
        a: 'جلوبەرگە سادەکان کە لەبەر نەکراون تا 30 ڕۆژ دەکرێت بگەڕێنرێنەوە. بەرهەمە چاپکراوە تایبەتەکان لە کاتی بوونی کێشەی چاپ یان قەبارەدا بێبەرامبەر دەگۆڕدرێن.',
      },
      {
        q: 'خاڵەکانی خەڵاتی Ascent چۆن کار دەکەن؟',
        a: 'بۆ هەر دۆلارێک خاڵێک بەدەست دەهێنیت، لەگەڵ 15 خاڵ بۆ هەر هەڵسەنگاندنێکی بەرهەم دوای کڕینی پشتڕاستکراو.',
      },
    ];
  }
  return [
    { q: 'How long does delivery take?', a: deliveryAnswer },
    { q: 'Which countries support Cash on Delivery?', a: codAnswer },
    {
      q: 'Can I return customized 3D garments or jerseys?',
      a: 'Standard blank garments are eligible for 30-day unworn returns. Custom printed items and personalized jerseys qualify for free replacement if a print or sizing defect occurs.',
    },
    {
      q: 'How do Ascent Rewards points work?',
      a: 'Earn 1 point per $1 spent on eligible orders (up to 2× at Apex Violet tier) plus 15 points per verified-purchase product review.',
    },
  ];
}

export function HelpCenterPage({
  account,
  tickets,
  locale = 'en',
  country = 'IQ',
  governorateOrCity,
  settings,
  onTicketCreated,
  onTicketUpdated,
  onToast,
}: HelpCenterPageProps) {
  const t = getTranslations(locale);
  const faqs = buildLocalizedFaqs(locale, country, governorateOrCity, settings);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<SupportTicket['category']>('order');
  const [orderNumber, setOrderNumber] = useState('');
  const [email, setEmail] = useState(account?.email ?? '');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});

  const handleAskAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await askAiSupportAssistantApi(aiPrompt.trim());
      setAiAnswer(res.reply);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : t.aiSupportUnavailable);
    } finally {
      setAiLoading(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim() || !(account?.email || email.includes('@'))) {
      onToast(t.ticketRequiredFieldsToast);
      return;
    }
    setSubmitting(true);
    try {
      const created = await createTicketApi({
        subject: subject.trim(),
        category,
        orderNumber: orderNumber.trim() || undefined,
        message: message.trim(),
        userEmail: account?.email || email.trim(),
        userName: account?.displayName,
      });
      onTicketCreated(created);
      setSubject('');
      setOrderNumber('');
      setMessage('');
      onToast(t.ticketSubmittedToast);
    } catch (err) {
      onToast(err instanceof Error ? err.message : t.ticketFailedToast);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-[#0B122E] p-6 text-white">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.18em] text-[#60A5FA] uppercase">
          <HelpCircle className="h-3.5 w-3.5" />
          {t.navHelp}
        </div>
        <h1 className="mt-1.5 text-[26px] font-extrabold sm:text-[32px]">{t.helpCenterTitle}</h1>
        <p className="mt-1 text-[13.5px] text-[#CBD5E1]">
          {t.helpCenterSubtitle}
        </p>
      </div>

      {/* AI Support Assistant */}
      <div className="rounded-2xl border border-[#7C3AED]/30 bg-white p-5 dark:border-[#7C3AED]/50 dark:bg-[#0B1130]">
        <div className="flex items-center gap-2 text-[15px] font-bold">
          <Sparkles className="h-4 w-4 text-[#7C3AED] dark:text-[#C084FC]" />
          <span>{t.aiAssistant}</span>
        </div>
        <form onSubmit={handleAskAi} className="mt-3 flex gap-2">
          <input
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder={t.helpCenterSubtitle}
            className="h-10 flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
          />
          <button
            type="submit"
            disabled={aiLoading}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 text-[13px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            <span>{t.sendTicket}</span>
          </button>
        </form>
        {aiError && <p className="mt-2.5 text-[12.5px] text-red-500">{aiError}</p>}
        {aiAnswer && (
          <div className="mt-3 rounded-xl bg-[#F8FAFC] p-3.5 text-[13px] leading-relaxed dark:bg-[#121A44]">
            {aiAnswer}
          </div>
        )}
      </div>

      {/* FAQs */}
      <div className="grid gap-3 sm:grid-cols-2">
        {faqs.map((item) => (
          <div
            key={item.q}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#232E66] dark:bg-[#0B1130]"
          >
            <h3 className="text-[14px] font-bold">{item.q}</h3>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
              {item.a}
            </p>
          </div>
        ))}
      </div>

      {/* Support Ticket Form + History */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleCreateTicket}
          className="lg:col-span-5 space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]"
        >
          <h2 className="flex items-center gap-2 text-[16px] font-bold">
            <MessageSquare className="h-4 w-4 text-[#2563EB]" />
            <span>{t.contactSupport}</span>
          </h2>
          {!account && (
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t.emailAddress}
              className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
            />
          )}
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={t.ticketSubject}
            className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as SupportTicket['category'])}
              className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
            >
              <option value="order">{t.myOrders}</option>
              <option value="delivery">{t.stepDelivery}</option>
              <option value="return">{t.requestReturn}</option>
              <option value="payment">{t.stepPayment}</option>
              <option value="account">{t.navAccount}</option>
              <option value="other">{t.navHelp}</option>
            </select>
            <input
              type="text"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder={t.orderNumber}
              className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
            />
          </div>
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t.ticketMessage}
            className="w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
          />
          <button
            type="submit"
            disabled={submitting}
            className="h-10 w-full rounded-xl bg-[#2563EB] text-[13px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            {submitting ? '...' : t.sendTicket}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-[16px] font-bold">{t.yourTickets} ({tickets.length})</h2>
          {tickets.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-[13px] text-[#64748B] dark:border-[#232E66] dark:bg-[#0B1130] dark:text-[#94A3B8]">
              {account ? t.yourTickets + ': 0' : t.signInPrompt}
            </div>
          ) : (
            tickets.map((ticket) => (
              <div
                key={ticket.id}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-2 dark:border-[#232E66] dark:bg-[#0B1130]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-bold">{ticket.subject}</span>
                  <span className="text-[11px] font-semibold uppercase text-[#2563EB] dark:text-[#60A5FA]">
                    {localizeTicketStatus(ticket.status, locale)}
                  </span>
                </div>
                <p className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">{ticket.message}</p>
                {ticket.replies.map((r) => (
                  <div key={r.id} className="rounded-xl bg-[#F8FAFC] p-2.5 text-[12px] dark:bg-[#121A44]">
                    <strong>{r.senderName}:</strong> {r.body}
                  </div>
                ))}
                {account && (
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={replyMap[ticket.id] ?? ''}
                      onChange={(e) => setReplyMap((m) => ({ ...m, [ticket.id]: e.target.value }))}
                      placeholder={t.replyPlaceholder}
                      className="h-9 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const body = (replyMap[ticket.id] ?? '').trim();
                        if (!body) return;
                        try {
                          const updated = await replyTicketApi(ticket.id, body);
                          onTicketUpdated(updated);
                          setReplyMap((m) => ({ ...m, [ticket.id]: '' }));
                        } catch (err) {
                          onToast(err instanceof Error ? err.message : t.replyFailedToast);
                        }
                      }}
                      className="h-9 rounded-lg bg-[#2563EB] px-3 text-[12px] font-semibold text-white"
                    >
                      {t.replyLabel}
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
