import { useState } from 'react';
import { Loader2, Send, Sparkles, X } from 'lucide-react';
import { formatMoney, getLocaleDir, getTranslations } from '../../lib/i18n';
import { localizeProductTitle } from '../../lib/catalogLocalization';
import { askAiShoppingAssistantApi } from '../../lib/marketplaceApi';
import type {
  CurrencyCode,
  FxRateSnapshot,
  LocaleCode,
  MarketplaceProduct,
} from '../../types/marketplace';

interface AiAssistantDrawerProps {
  open: boolean;
  products: MarketplaceProduct[];
  currency: CurrencyCode;
  locale?: LocaleCode;
  fx?: FxRateSnapshot | null;
  onClose: () => void;
  onViewProduct: (p: MarketplaceProduct) => void;
}

interface ChatMessage {
  role: 'user' | 'assistant' | 'error';
  text: string;
  productIds?: string[];
}

export function AiAssistantDrawer({
  open,
  products,
  currency,
  locale = 'en',
  fx = null,
  onClose,
  onViewProduct,
}: AiAssistantDrawerProps) {
  const t = getTranslations(locale);
  const dir = getLocaleDir(locale);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  if (!open) return null;

  const handleSend = async (promptText?: string) => {
    const clean = (promptText ?? input).trim();
    if (!clean || loading) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text: clean }]);
    setLoading(true);
    try {
      const res = await askAiShoppingAssistantApi(clean, { currency });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          productIds: res.recommendedProductIds,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'error',
          text: err instanceof Error ? err.message : t.aiDrawerError,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div dir={dir} className="fixed inset-0 z-50 flex justify-end bg-[#060A1F]/60 backdrop-blur-sm">
      <div className="ascent-drawer-in flex h-full w-full max-w-md flex-col bg-white shadow-2xl dark:bg-[#0B1130] dark:text-white">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#0B122E] px-5 py-4 text-white dark:border-[#232E66]">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#C084FC]" />
            <div>
              <h2 className="text-[15px] font-bold">{t.aiAssistant}</h2>
              <p className="text-[11px] text-[#93C5FD]">{t.aiDrawerSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeLabel}
            className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {[t.aiDrawerChip1, t.aiDrawerChip2, t.aiDrawerChip3].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => handleSend(chip)}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-[11.5px] font-medium hover:border-[#2563EB] dark:border-[#232E66] dark:bg-[#121A44]"
              >
                {chip}
              </button>
            ))}
          </div>

          <div className="space-y-2 text-start">
            <div className="inline-block max-w-[90%] rounded-2xl bg-[#F1F5F9] px-3.5 py-2.5 text-[13px] leading-relaxed text-[#0F172A] dark:bg-[#121A44] dark:text-[#F3F1FF]">
              {t.aiDrawerWelcome}
            </div>
          </div>

          {messages.map((m, idx) => (
            <div key={idx} className={`space-y-2 ${m.role === 'user' ? 'text-end' : 'text-start'}`}>
              <div
                className={`inline-block max-w-[90%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#2563EB] text-white'
                    : m.role === 'error'
                      ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                      : 'bg-[#F1F5F9] text-[#0F172A] dark:bg-[#121A44] dark:text-[#F3F1FF]'
                }`}
              >
                {m.text}
              </div>

              {m.productIds && m.productIds.length > 0 && (
                <div className="grid gap-1.5">
                  {m.productIds
                    .map((id) => products.find((p) => p.id === id))
                    .filter((p): p is MarketplaceProduct => Boolean(p))
                    .map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => {
                          onViewProduct(prod);
                          onClose();
                        }}
                        className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-start text-[12.5px] hover:border-[#2563EB] dark:border-[#232E66] dark:bg-[#060A1F]"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold">{localizeProductTitle(prod, locale)}</div>
                          <div className="truncate text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                            {prod.brand}
                          </div>
                        </div>
                        <span className="font-mono-tabular shrink-0 font-bold text-[#2563EB] dark:text-[#60A5FA]">
                          {formatMoney(
                            prod.price,
                            currency,
                            fx
                              ? { usdToIqdRate: fx.effectiveRate, iqdRoundingStep: fx.iqdRoundingStep }
                              : undefined,
                          )}
                        </span>
                      </button>
                    ))}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="inline-flex items-center gap-2 rounded-2xl bg-[#F1F5F9] px-3.5 py-2 text-[12.5px] dark:bg-[#121A44]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" />
              {t.aiDrawerChecking}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="flex items-center gap-2 border-t border-[#E2E8F0] p-3 dark:border-[#232E66]"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.aiDrawerPlaceholder}
            className="h-10 flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label={t.aiDrawerSendLabel}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB] text-white hover:bg-[#1D4ED8] disabled:opacity-50"
          >
            <Send className="h-4 w-4 rtl:rotate-180" />
          </button>
        </form>
      </div>
    </div>
  );
}
