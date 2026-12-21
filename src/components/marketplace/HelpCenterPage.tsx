import { useState } from 'react';
import { HelpCircle, Loader2, MessageSquare, Send, Sparkles } from 'lucide-react';
import {
  askAiSupportAssistantApi,
  createTicketApi,
  replyTicketApi,
} from '../../lib/marketplaceApi';
import type { SupportTicket } from '../../types/marketplace';
import type { UserAccount } from '../../types/studio';

interface HelpCenterPageProps {
  account: UserAccount | null;
  tickets: SupportTicket[];
  onTicketCreated: (t: SupportTicket) => void;
  onTicketUpdated: (t: SupportTicket) => void;
  onToast: (msg: string) => void;
}

const FAQS = [
  {
    q: 'How long does international shipping take?',
    a: 'Delivery takes 2–7 business days depending on your selected country. Every shipped order displays live tracking milestones in Account → My Orders.',
  },
  {
    q: 'Which countries support Cash on Delivery?',
    a: 'Cash on Delivery is currently supported in Iraq, UAE, Saudi Arabia, and Turkey. Availability updates automatically based on your checkout country.',
  },
  {
    q: 'Can I return customized 3D garments or jerseys?',
    a: 'Standard blank garments are eligible for 30-day unworn returns. Custom printed items and personalized jerseys qualify for free replacement if a print or sizing defect occurs.',
  },
  {
    q: 'How do Ascent Rewards points work?',
    a: 'Earn 1 point per $1 spent on eligible orders (up to 2× at Apex Violet tier) plus 15 points per verified-purchase product review.',
  },
];

export function HelpCenterPage({
  account,
  tickets,
  onTicketCreated,
  onTicketUpdated,
  onToast,
}: HelpCenterPageProps) {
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
      setAiError(err instanceof Error ? err.message : 'AI support is unavailable right now.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim() || !(account?.email || email.includes('@'))) {
      onToast('Please enter a subject, email, and message.');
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
      onToast('Support ticket submitted.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to submit ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-[#0B122E] p-6 text-white">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.18em] text-[#60A5FA] uppercase">
          <HelpCircle className="h-3.5 w-3.5" />
          Customer Care
        </div>
        <h1 className="mt-1.5 text-[26px] font-extrabold sm:text-[32px]">Help Center &amp; Support</h1>
        <p className="mt-1 text-[13.5px] text-[#CBD5E1]">
          Browse policies, ask our AI Support Assistant, or open a tracked support ticket.
        </p>
      </div>

      {/* AI Support Assistant */}
      <div className="rounded-2xl border border-[#7C3AED]/30 bg-white p-5 dark:border-[#7C3AED]/50 dark:bg-[#0B1130]">
        <div className="flex items-center gap-2 text-[15px] font-bold">
          <Sparkles className="h-4 w-4 text-[#7C3AED] dark:text-[#C084FC]" />
          <span>AI Support Assistant</span>
        </div>
        <form onSubmit={handleAskAi} className="mt-3 flex gap-2">
          <input
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="Ask about shipping, returns, Cash on Delivery, or order cancellation..."
            className="h-10 flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
          />
          <button
            type="submit"
            disabled={aiLoading}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 text-[13px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            <span>Ask</span>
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
        {FAQS.map((item) => (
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
            <span>Submit a Support Ticket</span>
          </h2>
          {!account && (
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email address"
              className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
            />
          )}
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as SupportTicket['category'])}
              className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
            >
              <option value="order">Order Help</option>
              <option value="delivery">Delivery Issue</option>
              <option value="return">Return / Refund</option>
              <option value="payment">Payment Help</option>
              <option value="account">Account Security</option>
              <option value="other">Other</option>
            </select>
            <input
              type="text"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="Order # (optional)"
              className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
            />
          </div>
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe your question or issue..."
            className="w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
          />
          <button
            type="submit"
            disabled={submitting}
            className="h-10 w-full rounded-xl bg-[#2563EB] text-[13px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            {submitting ? 'Submitting...' : 'Create Ticket'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-[16px] font-bold">Your Support Tickets ({tickets.length})</h2>
          {tickets.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-[13px] text-[#64748B] dark:border-[#232E66] dark:bg-[#0B1130] dark:text-[#94A3B8]">
              {account
                ? 'No open support tickets.'
                : 'Sign in to view and reply to your support ticket history.'}
            </div>
          ) : (
            tickets.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-2 dark:border-[#232E66] dark:bg-[#0B1130]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-bold">{t.subject}</span>
                  <span className="text-[11px] font-semibold uppercase text-[#2563EB] dark:text-[#60A5FA]">
                    {t.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-[12.5px] text-[#475569] dark:text-[#CBD5E1]">{t.message}</p>
                {t.replies.map((r) => (
                  <div key={r.id} className="rounded-xl bg-[#F8FAFC] p-2.5 text-[12px] dark:bg-[#121A44]">
                    <strong>{r.senderName}:</strong> {r.body}
                  </div>
                ))}
                {account && (
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={replyMap[t.id] ?? ''}
                      onChange={(e) => setReplyMap((m) => ({ ...m, [t.id]: e.target.value }))}
                      placeholder="Add a follow-up reply..."
                      className="h-9 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const body = (replyMap[t.id] ?? '').trim();
                        if (!body) return;
                        try {
                          const updated = await replyTicketApi(t.id, body);
                          onTicketUpdated(updated);
                          setReplyMap((m) => ({ ...m, [t.id]: '' }));
                        } catch (err) {
                          onToast(err instanceof Error ? err.message : 'Unable to send reply.');
                        }
                      }}
                      className="h-9 rounded-lg bg-[#2563EB] px-3 text-[12px] font-semibold text-white"
                    >
                      Reply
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
