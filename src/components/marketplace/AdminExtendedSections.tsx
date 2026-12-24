import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Calendar,
  CheckCircle2,
  Coins,
  Copy,
  Download,
  Globe,
  HelpCircle,
  KeyRound,
  Languages,
  Lock,
  Megaphone,
  Plus,
  RefreshCw,
  Shield,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { generateCsv } from '../../lib/adminPricing';
import { formatMoney } from '../../lib/i18n';
import {
  approveAdminDeviceApi,
  createPromotionApi,
  disableAdmin2faApi,
  fetchAdminBroadcastsApi,
  fetchAdminEventsApi,
  fetchAdminFxApi,
  fetchAdminLanguagesApi,
  fetchAdminSecurityStatusApi,
  fetchPromotionsApi,
  refreshAdminFxApi,
  regenerateRecoveryCodesApi,
  revokeAdminDeviceApi,
  sendAdminBroadcastApi,
  setupAdmin2faApi,
  updateAdminEventApi,
  updateAdminFxApi,
  updateAdminLanguagesApi,
  updateAdminSecurityPolicyApi,
  updatePromotionStatusApi,
  verifyEnableAdmin2faApi,
  type AdminEventRow,
  type AdminOverviewData,
} from '../../lib/marketplaceApi';
import type {
  AdminBroadcastLog,
  AdminSecurityPublicState,
  CurrencyCode,
  FxRateConfig,
  FxRateSnapshot,
  LanguageConfig,
  MarketplaceProduct,
  NotificationItem,
  PromotionCampaign,
} from '../../types/marketplace';

interface PromotionsSectionProps {
  products: MarketplaceProduct[];
  flashSaleEnabled: boolean;
  flashSaleHeadline: string;
  flashSaleEndsAt: string;
  onChangeFlashSale: (patch: { enabled?: boolean; headline?: string; endsAt?: string }) => void;
  onSaveFlashSale: (e: React.FormEvent) => void;
  savingSettings: boolean;
  onToast: (msg: string) => void;
}

export function AdminPromotionsSection({
  products,
  flashSaleEnabled,
  flashSaleHeadline,
  flashSaleEndsAt,
  onChangeFlashSale,
  onSaveFlashSale,
  savingSettings,
  onToast,
}: PromotionsSectionProps) {
  const [campaigns, setCampaigns] = useState<PromotionCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const [placement, setPlacement] = useState<PromotionCampaign['placement']>('featured_banner');
  const [headline, setHeadline] = useState('');
  const [budgetUsd, setBudgetUsd] = useState('0');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchPromotionsApi()
      .then((list) => {
        if (active) setCampaigns(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId || !headline.trim()) {
      onToast('Select a product and enter a campaign headline.');
      return;
    }
    setCreating(true);
    try {
      const created = await createPromotionApi({
        productId,
        placement,
        headline: headline.trim(),
        budgetUsd: Math.max(0, Number(budgetUsd) || 0),
      });
      setCampaigns((prev) => [created, ...prev]);
      setHeadline('');
      onToast('Promotion campaign created.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to create promotion.');
    } finally {
      setCreating(false);
    }
  };

  const handleStatus = async (id: string, status: PromotionCampaign['status']) => {
    try {
      const updated = await updatePromotionStatusApi(id, status);
      setCampaigns((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      onToast(`Campaign set to ${status}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to update campaign.');
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <form
        onSubmit={onSaveFlashSale}
        className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 lg:col-span-5 dark:border-[#232E66] dark:bg-[#0B1130]"
      >
        <div className="flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-[#2563EB]" />
          <h3 className="text-[16px] font-extrabold">Flash Sale Top Banner</h3>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-[13px] font-bold">
          <input
            type="checkbox"
            checked={flashSaleEnabled}
            onChange={(e) => onChangeFlashSale({ enabled: e.target.checked })}
            className="h-4 w-4 accent-[#2563EB]"
          />
          Show live flash sale strip on storefront
        </label>
        <div>
          <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Headline</label>
          <input
            value={flashSaleHeadline}
            onChange={(e) => onChangeFlashSale({ headline: e.target.value })}
            placeholder="e.g. WEEKEND DROP — 20% OFF 3D HOODIES"
            className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">End Date (optional)</label>
          <input
            type="date"
            value={flashSaleEndsAt}
            onChange={(e) => onChangeFlashSale({ endsAt: e.target.value })}
            className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
          />
        </div>
        <button
          type="submit"
          disabled={savingSettings}
          className="h-10 w-full rounded-xl bg-[#2563EB] text-[13px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
        >
          {savingSettings ? 'Saving…' : 'Save Flash Banner'}
        </button>

        <div className="border-t border-[#E2E8F0] pt-4 dark:border-[#232E66]">
          <h4 className="text-[14px] font-extrabold">Create Featured Campaign</h4>
          <div className="mt-2.5 space-y-2.5">
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
            <select
              value={placement}
              onChange={(e) => setPlacement(e.target.value as PromotionCampaign['placement'])}
              className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
            >
              <option value="featured_banner">Featured Banner</option>
              <option value="sponsored_grid">Featured Grid Slot</option>
              <option value="trending_collection">Trending Collection</option>
            </select>
            <input
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Campaign headline..."
              className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
            />
            <input
              type="number"
              min="0"
              value={budgetUsd}
              onChange={(e) => setBudgetUsd(e.target.value)}
              placeholder="Internal budget ($)"
              className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[12.5px] dark:border-[#232E66] dark:bg-[#121A44]"
            />
            <button
              type="button"
              onClick={(e) => void handleCreate(e)}
              disabled={creating}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B122E] text-[12.5px] font-bold text-white hover:bg-[#1E2952] disabled:opacity-60 dark:bg-[#2563EB]"
            >
              <Plus className="h-4 w-4" />
              {creating ? 'Creating…' : 'Launch Campaign'}
            </button>
          </div>
        </div>
      </form>

      <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 lg:col-span-7 dark:border-[#232E66] dark:bg-[#0B1130]">
        <h3 className="text-[16px] font-extrabold">Official Store Campaigns ({campaigns.length})</h3>
        {loading ? (
          <p className="text-[13px] text-[#64748B]">Loading campaigns…</p>
        ) : campaigns.length === 0 ? (
          <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
            No promotion campaigns created yet. Use the form on the left to feature an official Ascent Shop product.
          </p>
        ) : (
          <div className="space-y-2.5">
            {campaigns.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#232E66] dark:bg-[#121A44]"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[13.5px]">{c.headline}</div>
                  <div className="text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                    {c.productTitle} · {c.placement.replace(/_/g, ' ')} · Status: <strong>{c.status}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {c.status !== 'active' && (
                    <button
                      type="button"
                      onClick={() => void handleStatus(c.id, 'active')}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      Activate
                    </button>
                  )}
                  {c.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => void handleStatus(c.id, 'paused')}
                      className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      Pause
                    </button>
                  )}
                  {c.status !== 'ended' && (
                    <button
                      type="button"
                      onClick={() => void handleStatus(c.id, 'ended')}
                      className="rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-[11px] font-bold dark:border-[#232E66]"
                    >
                      End
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminEventsSection({
  onChanged,
  onToast,
}: {
  onChanged: () => void;
  onToast: (msg: string) => void;
}) {
  const [events, setEvents] = useState<AdminEventRow[]>([]);
  const [baghdadTime, setBaghdadTime] = useState('');
  const [activeEventId, setActiveEventId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [filterCat, setFilterCat] = useState<string>('all');
  const [drafts, setDrafts] = useState<Record<string, { headline: string; startDate: string; endDate: string }>>({});

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchAdminEventsApi();
      setEvents(data.events);
      setBaghdadTime(data.baghdadTime);
      setActiveEventId(data.activeEventId);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load events.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const updateEvent = async (
    id: string,
    patch: { overrideMode?: 'auto' | 'force_on' | 'force_off'; customHeadline?: string | null; customStartDate?: string | null; customEndDate?: string | null },
  ) => {
    setSavingId(id);
    try {
      const res = await updateAdminEventApi(id, patch);
      setEvents((prev) => prev.map((ev) => (ev.id === id ? res.event : ev)));
      setActiveEventId(res.activeEventId);
      onChanged();
      onToast(`Updated "${res.event.name}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to update event.');
    } finally {
      setSavingId(null);
    }
  };

  const visibleEvents = filterCat === 'all' ? events : events.filter((e) => e.category === filterCat);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#232E66] dark:bg-[#0B1130]">
        <div>
          <div className="flex items-center gap-2 text-[15px] font-extrabold">
            <Calendar className="h-5 w-5 text-[#2563EB]" />
            <span>22 Seasonal &amp; Cultural Events (Asia/Baghdad)</span>
          </div>
          <p className="mt-0.5 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
            Baghdad time: <strong className="font-mono-tabular">{baghdadTime || '—'}</strong> · Active storefront theme:{' '}
            <strong>{activeEventId ? events.find((e) => e.id === activeEventId)?.name || activeEventId : 'None (default Ascent Navy)'}</strong>
            . Themes only style the customer storefront, never this Admin Panel.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] font-semibold dark:border-[#232E66] dark:bg-[#121A44]"
          >
            <option value="all">All Categories ({events.length})</option>
            <option value="kurdish">Kurdish</option>
            <option value="iraqi">Iraqi</option>
            <option value="religious">Religious</option>
            <option value="global">Global</option>
            <option value="shopping">Shopping</option>
            <option value="seasonal">Seasonal</option>
          </select>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] px-3 text-[12px] font-bold dark:border-[#232E66]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {visibleEvents.map((ev) => {
          const isWinner = activeEventId === ev.id;
          const draft = drafts[ev.id] ?? {
            headline: ev.customHeadline ?? '',
            startDate: ev.customStartDate ?? '',
            endDate: ev.customEndDate ?? '',
          };
          return (
            <div
              key={ev.id}
              className={`rounded-2xl border bg-white p-4 space-y-3 dark:bg-[#0B1130] ${
                isWinner ? 'border-[#2563EB] ring-1 ring-[#2563EB]/30' : 'border-[#E2E8F0] dark:border-[#232E66]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/40"
                      style={{ background: ev.theme.accentHex }}
                    />
                    <span className="text-[14px] font-extrabold">{ev.name}</span>
                    <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#475569] dark:bg-[#121A44] dark:text-[#CBD5E1]">
                      {ev.category}
                    </span>
                    {isWinner && (
                      <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                        LIVE NOW
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                    Schedule: {ev.startMonthDay} → {ev.endMonthDay} · Priority {ev.priority}
                    {ev.dateNote ? ` · ${ev.dateNote}` : ''}
                  </div>
                </div>
                <span className="shrink-0 text-[10.5px] font-bold uppercase text-[#64748B]">
                  {ev.status.source.replace(/_/g, ' ')}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'auto', label: 'Auto' },
                  { id: 'force_on', label: 'Force ON' },
                  { id: 'force_off', label: 'Force OFF' },
                ] as const).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    disabled={savingId === ev.id}
                    onClick={() => void updateEvent(ev.id, { overrideMode: mode.id })}
                    className={`h-8 rounded-lg border text-[11.5px] font-bold transition ${
                      ev.overrideMode === mode.id
                        ? mode.id === 'force_on'
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : mode.id === 'force_off'
                            ? 'border-red-600 bg-red-600 text-white'
                            : 'border-[#2563EB] bg-[#2563EB] text-white'
                        : 'border-[#CBD5E1] bg-white text-[#475569] dark:border-[#232E66] dark:bg-[#121A44] dark:text-[#CBD5E1]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  value={draft.headline}
                  onChange={(e) =>
                    setDrafts((prev) => ({ ...prev, [ev.id]: { ...draft, headline: e.target.value } }))
                  }
                  placeholder="Custom headline..."
                  className="h-8 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[11.5px] sm:col-span-3 dark:border-[#232E66] dark:bg-[#121A44]"
                />
                <input
                  type="date"
                  value={draft.startDate}
                  onChange={(e) =>
                    setDrafts((prev) => ({ ...prev, [ev.id]: { ...draft, startDate: e.target.value } }))
                  }
                  aria-label={`${ev.name} custom start date`}
                  className="h-8 rounded-lg border border-[#CBD5E1] bg-white px-2 text-[11px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
                <input
                  type="date"
                  value={draft.endDate}
                  onChange={(e) =>
                    setDrafts((prev) => ({ ...prev, [ev.id]: { ...draft, endDate: e.target.value } }))
                  }
                  aria-label={`${ev.name} custom end date`}
                  className="h-8 rounded-lg border border-[#CBD5E1] bg-white px-2 text-[11px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
                <button
                  type="button"
                  disabled={savingId === ev.id}
                  onClick={() =>
                    void updateEvent(ev.id, {
                      customHeadline: draft.headline.trim() || null,
                      customStartDate: draft.startDate || null,
                      customEndDate: draft.endDate || null,
                    })
                  }
                  className="h-8 rounded-lg bg-[#0B122E] text-[11.5px] font-bold text-white hover:bg-[#1E2952] disabled:opacity-60 dark:bg-[#2563EB]"
                >
                  Save Overrides
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AdminLanguagesSection({
  onChanged,
  onToast,
}: {
  onChanged: () => void;
  onToast: (msg: string) => void;
}) {
  const [languages, setLanguages] = useState<LanguageConfig[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetchAdminLanguagesApi()
      .then(setLanguages)
      .catch((err) => onToast(err instanceof Error ? err.message : 'Unable to load languages.'));
  }, []);

  const handleSave = async () => {
    if (!languages.some((l) => l.enabled)) {
      onToast('At least one language must remain enabled.');
      return;
    }
    setSaving(true);
    try {
      const updated = await updateAdminLanguagesApi(languages);
      setLanguages(updated);
      onChanged();
      onToast('Store languages updated.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save languages.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
      <div className="flex items-center gap-2">
        <Languages className="h-5 w-5 text-[#2563EB]" />
        <h3 className="text-[16px] font-extrabold">Store Languages (Strictly 3)</h3>
      </div>
      <p className="text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
        Ascent Shop supports strictly <strong>Arabic (RTL)</strong>, <strong>English (LTR)</strong>, and <strong>Kurdish Sorani (RTL)</strong>.
      </p>
      <div className="space-y-2.5">
        {languages.map((lang) => (
          <div
            key={lang.code}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#232E66] dark:bg-[#121A44]"
          >
            <div>
              <div className="text-[14px] font-bold">
                {lang.name} ({lang.nativeName})
              </div>
              <div className="text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                Code: <code>{lang.code}</code> · Direction: <strong>{lang.dir.toUpperCase()}</strong>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <label className="flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold">
                <input
                  type="checkbox"
                  checked={lang.enabled}
                  onChange={(e) =>
                    setLanguages((prev) =>
                      prev.map((x) => (x.code === lang.code ? { ...x, enabled: e.target.checked } : x)),
                    )
                  }
                  className="h-4 w-4 accent-[#2563EB]"
                />
                Enabled
              </label>
              <button
                type="button"
                onClick={() =>
                  setLanguages((prev) =>
                    prev.map((x) => ({
                      ...x,
                      isDefault: x.code === lang.code,
                      enabled: x.code === lang.code ? true : x.enabled,
                    })),
                  )
                }
                className={`h-8 rounded-lg px-3 text-[11.5px] font-bold ${
                  lang.isDefault
                    ? 'bg-[#2563EB] text-white'
                    : 'border border-[#CBD5E1] text-[#475569] dark:border-[#232E66] dark:text-[#CBD5E1]'
                }`}
              >
                {lang.isDefault ? 'Default' : 'Set Default'}
              </button>
            </div>
          </div>
        ))}
      </div>
      <button
        type="button"
        disabled={saving}
        onClick={() => void handleSave()}
        className="h-10 rounded-xl bg-[#2563EB] px-5 text-[13px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
      >
        {saving ? 'Saving…' : 'Save Language Settings'}
      </button>
    </div>
  );
}

export function AdminCurrenciesSection({
  fx,
  onJumpToRates,
}: {
  fx: FxRateSnapshot | null;
  onJumpToRates: () => void;
}) {
  return (
    <div className="max-w-3xl space-y-4">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3 dark:border-[#232E66] dark:bg-[#0B1130]">
        <div className="flex items-center gap-2">
          <Coins className="h-5 w-5 text-[#2563EB]" />
          <h3 className="text-[16px] font-extrabold">Supported Currencies (Strictly 2)</h3>
        </div>
        <p className="text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
          All base product prices are stored in USD. Customers can switch between USD and IQD. Orders lock the exchange rate at purchase time so historical receipts never drift.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#2563EB]/40 bg-[#EFF6FF]/60 p-4 dark:bg-[#121A44]">
            <div className="text-[11px] font-bold uppercase text-[#2563EB]">Base Currency</div>
            <div className="mt-1 text-[20px] font-extrabold">USD ($)</div>
            <p className="mt-1 text-[12px] text-[#475569] dark:text-[#CBD5E1]">
              US Dollar · 2 decimal places · Used for catalog pricing, coupons, and HMAC order verification.
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-[#232E66] dark:bg-[#121A44]">
            <div className="text-[11px] font-bold uppercase text-[#64748B]">Local Display Currency</div>
            <div className="mt-1 text-[20px] font-extrabold">IQD (د.ع)</div>
            <p className="mt-1 text-[12px] text-[#475569] dark:text-[#CBD5E1]">
              Iraqi Dinar · Rounded to nearest <strong>{fx?.iqdRoundingStep ?? 250} IQD</strong> · Effective rate:{' '}
              <strong className="font-mono-tabular">
                1 USD = {Math.round(fx?.effectiveRate ?? 1310).toLocaleString()} IQD
              </strong>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onJumpToRates}
          className="h-9 rounded-xl bg-[#2563EB] px-4 text-[12.5px] font-bold text-white hover:bg-[#1D4ED8]"
        >
          Configure USD → IQD Exchange Rates
        </button>
      </div>
    </div>
  );
}

export function AdminExchangeRatesSection({
  onChanged,
  onToast,
}: {
  onChanged: (fx: FxRateSnapshot) => void;
  onToast: (msg: string) => void;
}) {
  const [fxConfig, setFxConfig] = useState<FxRateConfig | null>(null);
  const [fx, setFx] = useState<FxRateSnapshot | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void fetchAdminFxApi()
      .then((res) => {
        setFxConfig(res.fxConfig);
        setFx(res.fx);
        onChanged(res.fx);
      })
      .catch((err) => onToast(err instanceof Error ? err.message : 'Unable to load FX rates.'));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fxConfig) return;
    setBusy(true);
    try {
      const res = await updateAdminFxApi(fxConfig);
      setFxConfig(res.fxConfig);
      setFx(res.fx);
      onChanged(res.fx);
      onToast('Exchange rate settings saved.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save FX settings.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshNow = async () => {
    setBusy(true);
    try {
      const res = await refreshAdminFxApi();
      setFxConfig(res.fxConfig);
      setFx(res.fx);
      onChanged(res.fx);
      onToast(res.ok ? 'Live USD → IQD rate refreshed!' : res.error || 'Could not reach live FX provider; fallback retained.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'FX refresh failed.');
    } finally {
      setBusy(false);
    }
  };

  if (!fxConfig || !fx) {
    return <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-[13px] dark:border-[#232E66] dark:bg-[#0B1130]">Loading exchange rate controls…</div>;
  }

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 lg:col-span-5 dark:border-[#232E66] dark:bg-[#0B1130]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[16px] font-extrabold">Live FX Status</h3>
          {fx.isStale && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              Stale
            </span>
          )}
        </div>
        <div className="rounded-xl bg-[#F8FAFC] p-4 dark:bg-[#121A44]">
          <div className="text-[11px] font-bold uppercase text-[#64748B]">Active Storefront Rate</div>
          <div className="mt-1 font-mono-tabular text-[26px] font-extrabold">
            1 USD = {Math.round(fx.effectiveRate).toLocaleString()} IQD
          </div>
          <div className="mt-1 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
            Source: <strong>{fx.source.replace(/_/g, ' ')}</strong> · Provider: {fx.provider}
          </div>
          <div className="mt-0.5 text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
            Official API rate: {fx.liveOfficialRate ? `${Math.round(fx.liveOfficialRate).toLocaleString()} IQD` : 'Not fetched yet'}
          </div>
          <div className="mt-0.5 text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
            Last updated: {fx.lastUpdatedAt ? new Date(fx.lastUpdatedAt).toLocaleString() : 'Never'}
          </div>
          {fx.lastError && (
            <p className="mt-2 text-[11.5px] font-medium text-red-600 dark:text-red-400">
              Last fetch notice: {fx.lastError}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => void handleRefreshNow()}
          disabled={busy}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#0B122E] text-[13px] font-bold text-white hover:bg-[#1E2952] disabled:opacity-60 dark:bg-[#2563EB]"
        >
          <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
          Refresh Official Rate Now
        </button>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 lg:col-span-7 dark:border-[#232E66] dark:bg-[#0B1130]"
      >
        <h3 className="text-[16px] font-extrabold">Rate Strategy &amp; Iraqi Market Override</h3>
        <div>
          <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Active Rate Mode</label>
          <select
            value={fxConfig.mode}
            onChange={(e) => setFxConfig({ ...fxConfig, mode: e.target.value as FxRateConfig['mode'] })}
            className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] font-semibold dark:border-[#232E66] dark:bg-[#121A44]"
          >
            <option value="live_api">Official Live API (auto-refresh)</option>
            <option value="market_override">Iraqi Market Rate Override</option>
            <option value="manual_fallback">Manual Fallback Rate</option>
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Iraqi Market Rate (IQD per $1)</label>
            <input
              type="number"
              min="500"
              max="5000"
              value={fxConfig.marketUsdToIqdRate}
              onChange={(e) => setFxConfig({ ...fxConfig, marketUsdToIqdRate: Number(e.target.value) || 1310 })}
              className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] font-mono-tabular dark:border-[#232E66] dark:bg-[#121A44]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Manual Fallback Rate (IQD per $1)</label>
            <input
              type="number"
              min="500"
              max="5000"
              value={fxConfig.manualFallbackUsdToIqdRate}
              onChange={(e) => setFxConfig({ ...fxConfig, manualFallbackUsdToIqdRate: Number(e.target.value) || 1310 })}
              className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] font-mono-tabular dark:border-[#232E66] dark:bg-[#121A44]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">IQD Rounding Step</label>
            <select
              value={fxConfig.iqdRoundingStep}
              onChange={(e) => setFxConfig({ ...fxConfig, iqdRoundingStep: Number(e.target.value) || 250 })}
              className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
            >
              {[1, 50, 100, 250, 500, 1000].map((step) => (
                <option key={step} value={step}>Nearest {step} IQD</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-[#64748B]">Stale Warning After (hours)</label>
            <input
              type="number"
              min="1"
              max="168"
              value={fxConfig.staleAfterHours}
              onChange={(e) => setFxConfig({ ...fxConfig, staleAfterHours: Math.max(1, Number(e.target.value) || 24) })}
              className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="h-10 rounded-xl bg-[#2563EB] px-5 text-[13px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
        >
          {busy ? 'Saving…' : 'Save Exchange Rate Policy'}
        </button>
      </form>
    </div>
  );
}

export function AdminNotificationsSection({ onToast }: { onToast: (msg: string) => void }) {
  const [logs, setLogs] = useState<AdminBroadcastLog[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [type, setType] = useState<NotificationItem['type']>('promo');
  const [audience, setAudience] = useState<'all_customers' | 'recent_buyers'>('all_customers');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    void fetchAdminBroadcastsApi()
      .then(setLogs)
      .catch(() => {});
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      onToast('Enter both notification title and message.');
      return;
    }
    setSending(true);
    try {
      const res = await sendAdminBroadcastApi({
        title: title.trim(),
        body: body.trim(),
        type,
        audience,
      });
      setLogs(res.broadcasts);
      setTitle('');
      setBody('');
      onToast(`Notification sent to ${res.broadcast.recipientCount} recipient(s).`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to send notification.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <form
        onSubmit={handleSend}
        className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 lg:col-span-5 dark:border-[#232E66] dark:bg-[#0B1130]"
      >
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-[#2563EB]" />
          <h3 className="text-[16px] font-extrabold">Send Customer Notification</h3>
        </div>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Notification title"
          className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
        />
        <textarea
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Message to customers..."
          className="w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
        />
        <div className="grid grid-cols-2 gap-2">
          <select
            value={type}
            onChange={(e) => setType(e.target.value as NotificationItem['type'])}
            className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] dark:border-[#232E66] dark:bg-[#121A44]"
          >
            <option value="promo">Promotion</option>
            <option value="order">Order Update</option>
            <option value="price_drop">Price Drop</option>
            <option value="system">Store Notice</option>
          </select>
          <select
            value={audience}
            onChange={(e) => setAudience(e.target.value as 'all_customers' | 'recent_buyers')}
            className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] dark:border-[#232E66] dark:bg-[#121A44]"
          >
            <option value="all_customers">All Customers</option>
            <option value="recent_buyers">Recent Buyers</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={sending}
          className="h-10 w-full rounded-xl bg-[#2563EB] text-[13px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
        >
          {sending ? 'Sending…' : 'Broadcast Notification'}
        </button>
      </form>

      <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 lg:col-span-7 dark:border-[#232E66] dark:bg-[#0B1130]">
        <h3 className="text-[16px] font-extrabold">Broadcast History ({logs.length})</h3>
        {logs.length === 0 ? (
          <p className="text-[13px] text-[#64748B]">No broadcasts sent yet.</p>
        ) : (
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#232E66]">
            {logs.map((log) => (
              <div key={log.id} className="py-3 text-[12.5px]">
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[#0F172A] dark:text-white">{log.title}</strong>
                  <span className="text-[11px] text-[#64748B]">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="mt-0.5 text-[#475569] dark:text-[#CBD5E1]">{log.body}</p>
                <div className="mt-1 text-[11px] text-[#64748B]">
                  {log.type} · {log.audience.replace(/_/g, ' ')} · {log.recipientCount} recipient(s)
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminAnalyticsSection({
  overview,
  currency,
  fx,
  onToast,
}: {
  overview: AdminOverviewData | null;
  currency: CurrencyCode;
  fx: FxRateSnapshot | null;
  onToast: (msg: string) => void;
}) {
  const fxOpts = fx ? { usdToIqdRate: fx.effectiveRate, iqdRoundingStep: fx.iqdRoundingStep } : undefined;

  const exportAnalytics = () => {
    if (!overview) return;
    const csv = generateCsv(
      ['Metric', 'Value'],
      [
        ['Total Revenue USD', overview.kpis.totalRevenueUsd.toFixed(2)],
        ['Total Orders', overview.kpis.totalOrders],
        ['Total Views', overview.kpis.totalViews],
        ['Total Searches', overview.kpis.totalSearches],
        ['Total Cart Additions', overview.kpis.totalCartAdds],
        ['Estimated Conversion Rate %', overview.kpis.conversionRatePercent],
        ['Active Deals', overview.kpis.activeDealsCount ?? 0],
        ['Active Coupons', overview.kpis.activeCouponsCount ?? 0],
        ['Open Support Tickets', overview.kpis.openTickets],
      ],
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ascent-shop-analytics.csv';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onToast('Analytics report exported as CSV.');
  };

  if (!overview) {
    return <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-[13px] dark:border-[#232E66] dark:bg-[#0B1130]">Loading analytics…</div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-[#2563EB]" />
          <h3 className="text-[17px] font-extrabold">Recorded Store Analytics &amp; Reports</h3>
        </div>
        <button
          type="button"
          onClick={exportAnalytics}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[12px] font-bold dark:border-[#232E66] dark:bg-[#121A44]"
        >
          <Download className="h-4 w-4" />
          Export CSV Report
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Recorded Revenue', val: currency === 'IQD' && overview.kpis.totalRevenueIqd !== undefined
              ? `IQD ${overview.kpis.totalRevenueIqd.toLocaleString('en-US')}`
              : formatMoney(overview.kpis.totalRevenueUsd, currency, fxOpts) },
          { label: 'Product Views', val: String(overview.kpis.totalViews) },
          { label: 'Searches Logged', val: String(overview.kpis.totalSearches) },
          { label: 'Conversion (Orders / Views)', val: `${overview.kpis.conversionRatePercent}%` },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#232E66] dark:bg-[#0B1130]">
            <div className="text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">{item.label}</div>
            <div className="mt-1 font-mono-tabular text-[22px] font-extrabold">{item.val}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
          <h4 className="text-[15px] font-bold">Top Categories by Recorded Activity</h4>
          {overview.topCategories.length === 0 ? (
            <p className="mt-2 text-[12.5px] text-[#64748B]">No activity recorded yet.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {overview.topCategories.map((c) => (
                <div key={c.categoryId} className="flex items-center justify-between text-[13px]">
                  <span className="capitalize">{c.categoryId.replace(/-/g, ' ')}</span>
                  <span className="font-mono-tabular font-bold text-[#2563EB]">{c.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 dark:border-[#232E66] dark:bg-[#0B1130]">
          <h4 className="text-[15px] font-bold">Recent Audit Entries ({overview.auditLogs.length})</h4>
          {overview.auditLogs.length === 0 ? (
            <p className="mt-2 text-[12.5px] text-[#64748B]">No admin audit logs recorded yet.</p>
          ) : (
            <div className="mt-2 max-h-60 space-y-2 overflow-y-auto text-[12px]">
              {overview.auditLogs.slice(0, 15).map((l) => (
                <div key={l.id} className="border-b border-[#E2E8F0] pb-2 dark:border-[#232E66]">
                  <div className="font-bold">{l.action}</div>
                  <div className="text-[#64748B] dark:text-[#94A3B8]">{l.summary}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminHelpSection() {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3 dark:border-[#232E66] dark:bg-[#0B1130]">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-5 w-5 text-[#2563EB]" />
          <h3 className="text-[16px] font-extrabold">Single-Owner Operations Checklist</h3>
        </div>
        <ul className="space-y-2 text-[13px] text-[#334155] dark:text-[#CBD5E1]">
          <li>• Store model: Official single-owner store only (no third-party sellers or gift cards).</li>
          <li>• Languages supported: Arabic (RTL), English (LTR), Kurdish Sorani (RTL).</li>
          <li>• Currencies supported: USD (base) and IQD (converted with rounding &amp; order rate lock).</li>
          <li>• Events &amp; Themes: Evaluated automatically in <strong>Asia/Baghdad</strong> time, with manual Force ON / Force OFF overrides.</li>
          <li>• Kids apparel: 9 of 10 kids products open directly in 3D Studio with custom front/back placement; sneakers are non-customizable footwear.</li>
        </ul>
      </div>
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3 dark:border-[#232E66] dark:bg-[#0B1130]">
        <div className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-[#2563EB]" />
          <h3 className="text-[16px] font-extrabold">External Configuration Notes</h3>
        </div>
        <ul className="space-y-2 text-[13px] text-[#334155] dark:text-[#CBD5E1]">
          <li>• <strong>Online Card Payments:</strong> Requires connecting a live payment provider (e.g. Stripe) on the server before marking card orders as paid.</li>
          <li>• <strong>AI Features:</strong> AI Search, Trend Discovery, Assistant, and Support require <code>GEMINI_API_KEY</code> on the server environment.</li>
          <li>• <strong>Email Delivery:</strong> Verification &amp; password reset emails use Firebase Auth settings.</li>
          <li>• <strong>Owner Recovery:</strong> Keep your generated 2FA recovery codes stored safely offline.</li>
        </ul>
      </div>
    </div>
  );
}

export function OwnerSecurityPanel({ onToast }: { onToast: (msg: string) => void }) {
  const [sec, setSec] = useState<AdminSecurityPublicState | null>(null);
  const [setupSecret, setSetupSecret] = useState<{ secretBase32: string; otpauthUri: string } | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const s = await fetchAdminSecurityStatusApi();
      setSec(s);
    } catch {
      // handled silently on non-admin
    }
  };

  useEffect(() => {
    void load();
  }, []);

  if (!sec) return null;

  return (
    <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 lg:col-span-2 dark:border-[#232E66] dark:bg-[#0B1130]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Lock className="h-5 w-5 text-[#2563EB]" />
          <h3 className="text-[16px] font-extrabold">Owner Security &amp; Session Controls</h3>
        </div>
        <span className={`rounded-lg px-2.5 py-0.5 text-[11px] font-bold ${sec.totpEnabled ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'}`}>
          {sec.totpEnabled ? '2FA Enabled' : '2FA Not Enrolled'}
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* TOTP 2FA */}
        <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-[#232E66] dark:bg-[#121A44]">
          <div className="flex items-center gap-2 text-[13.5px] font-bold">
            <KeyRound className="h-4 w-4 text-[#2563EB]" />
            <span>Authenticator App (TOTP 2FA)</span>
          </div>
          {!sec.totpEnabled ? (
            !setupSecret ? (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const res = await setupAdmin2faApi();
                    setSetupSecret(res);
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : 'Unable to start 2FA setup.');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="h-9 rounded-lg bg-[#2563EB] px-4 text-[12px] font-bold text-white"
              >
                Start 2FA Setup
              </button>
            ) : (
              <div className="space-y-2 text-[12px]">
                <div className="rounded-lg border border-[#CBD5E1] bg-white p-2.5 dark:border-[#232E66] dark:bg-[#0B1130]">
                  <div className="text-[10.5px] font-bold uppercase text-[#64748B]">Secret Key</div>
                  <div className="mt-0.5 flex items-center justify-between gap-2 font-mono-tabular font-bold break-all">
                    <span>{setupSecret.secretBase32}</span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(setupSecret.secretBase32);
                        onToast('2FA secret copied.');
                      }}
                      className="shrink-0 text-[#2563EB]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex gap-2">
                  <input
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="6-digit code"
                    className="h-9 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12.5px] font-mono-tabular dark:border-[#232E66] dark:bg-[#0B1130]"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const res = await verifyEnableAdmin2faApi(totpCode.trim());
                        setSec(res.security);
                        setRecoveryCodes(res.recoveryCodes);
                        setSetupSecret(null);
                        setTotpCode('');
                        onToast('2FA enabled! Save your recovery codes.');
                      } catch (err) {
                        onToast(err instanceof Error ? err.message : 'Invalid code.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="h-9 rounded-lg bg-emerald-600 px-3 text-[12px] font-bold text-white"
                  >
                    Verify &amp; Enable
                  </button>
                </div>
              </div>
            )
          ) : (
            <div className="space-y-2 text-[12px]">
              <p className="text-[#475569] dark:text-[#CBD5E1]">
                Recovery codes remaining: <strong>{sec.recoveryCodesRemaining}</strong>
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const res = await regenerateRecoveryCodesApi();
                      setSec(res.security);
                      setRecoveryCodes(res.recoveryCodes);
                      onToast('Recovery codes regenerated.');
                    } catch (err) {
                      onToast(err instanceof Error ? err.message : 'Failed.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="h-8 rounded-lg border border-[#CBD5E1] px-3 font-bold dark:border-[#232E66]"
                >
                  Regenerate Codes
                </button>
              </div>
              <div className="flex gap-2 pt-1">
                <input
                  value={disableCode}
                  onChange={(e) => setDisableCode(e.target.value)}
                  placeholder="Code to disable 2FA"
                  className="h-8 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[12px] font-mono-tabular dark:border-[#232E66] dark:bg-[#0B1130]"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const next = await disableAdmin2faApi(disableCode.trim());
                      setSec(next);
                      setDisableCode('');
                      onToast('2FA disabled.');
                    } catch (err) {
                      onToast(err instanceof Error ? err.message : 'Could not disable 2FA.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="h-8 rounded-lg bg-red-600 px-3 text-[11.5px] font-bold text-white"
                >
                  Disable
                </button>
              </div>
            </div>
          )}

          {recoveryCodes && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-[11.5px] dark:border-amber-800 dark:bg-amber-950/40">
              <div className="font-bold text-amber-800 dark:text-amber-300">Save These One-Time Recovery Codes Now</div>
              <div className="mt-1.5 grid grid-cols-2 gap-1 font-mono-tabular font-bold text-[#0F172A] dark:text-white">
                {recoveryCodes.map((c) => <span key={c}>{c}</span>)}
              </div>
            </div>
          )}
        </div>

        {/* Policy */}
        <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-[#232E66] dark:bg-[#121A44]">
          <div className="flex items-center gap-2 text-[13.5px] font-bold">
            <Shield className="h-4 w-4 text-[#2563EB]" />
            <span>Device &amp; Session Policy</span>
          </div>
          <label className="flex cursor-pointer items-center justify-between text-[12.5px] font-semibold">
            <span>Require approved device for admin access</span>
            <input
              type="checkbox"
              checked={sec.requireTrustedDevice}
              onChange={async (e) => {
                try {
                  const next = await updateAdminSecurityPolicyApi({ requireTrustedDevice: e.target.checked });
                  setSec(next);
                  onToast('Trusted device policy updated.');
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Unable to update policy.');
                }
              }}
              className="h-4 w-4 accent-[#2563EB]"
            />
          </label>
          <div className="flex items-center justify-between gap-2 text-[12.5px]">
            <span className="font-semibold">Session expiry (minutes)</span>
            <select
              value={sec.sessionTtlMinutes}
              onChange={async (e) => {
                try {
                  const next = await updateAdminSecurityPolicyApi({ sessionTtlMinutes: Number(e.target.value) });
                  setSec(next);
                  onToast('Session timeout updated.');
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Unable to update session timeout.');
                }
              }}
              className="h-8 rounded-lg border border-[#CBD5E1] bg-white px-2 text-[12px] font-bold dark:border-[#232E66] dark:bg-[#0B1130]"
            >
              {[15, 30, 60, 120, 240, 480, 1440].map((m) => (
                <option key={m} value={m}>{m} min</option>
              ))}
            </select>
          </div>
          <p className="text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">{sec.recoveryInstructions}</p>
        </div>
      </div>

      {/* Trusted Devices & Recent Logins */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-[#E2E8F0] p-3.5 dark:border-[#232E66]">
          <div className="mb-2 flex items-center gap-1.5 text-[13px] font-bold">
            <Smartphone className="h-4 w-4 text-[#2563EB]" />
            <span>Authorized Devices ({sec.trustedDevices.length})</span>
          </div>
          <div className="space-y-2 text-[12px]">
            {sec.trustedDevices.map((d) => (
              <div key={d.id} className="flex items-center justify-between gap-2 rounded-lg bg-[#F8FAFC] p-2 dark:bg-[#121A44]">
                <div className="min-w-0">
                  <div className="truncate font-bold">
                    {d.label} {d.id === sec.currentDeviceId && <span className="text-[#2563EB]">(This device)</span>}
                  </div>
                  <div className="text-[10.5px] text-[#64748B]">
                    {d.status} · {new Date(d.lastSeenAt).toLocaleString()}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  {d.status !== 'approved' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const next = await approveAdminDeviceApi(d.id);
                        setSec(next);
                        onToast('Device approved.');
                      }}
                      className="rounded bg-emerald-600 px-2 py-1 text-[10.5px] font-bold text-white"
                    >
                      Approve
                    </button>
                  )}
                  {d.status !== 'revoked' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const next = await revokeAdminDeviceApi(d.id);
                        setSec(next);
                        onToast('Device revoked.');
                      }}
                      className="inline-flex items-center gap-0.5 rounded bg-red-600 px-2 py-1 text-[10.5px] font-bold text-white"
                    >
                      <Trash2 className="h-3 w-3" />
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] p-3.5 dark:border-[#232E66]">
          <div className="mb-2 flex items-center gap-1.5 text-[13px] font-bold">
            <CheckCircle2 className="h-4 w-4 text-[#2563EB]" />
            <span>Recent Owner Login Activity ({sec.recentLogins.length})</span>
          </div>
          <div className="max-h-48 space-y-1.5 overflow-y-auto text-[11.5px]">
            {sec.recentLogins.slice(0, 15).map((ev) => (
              <div key={ev.id} className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] pb-1.5 dark:border-[#1E2952]">
                <div className="min-w-0 truncate">
                  <strong className={ev.outcome === 'success' ? 'text-emerald-600' : 'text-red-500'}>
                    {ev.outcome.replace(/_/g, ' ')}
                  </strong>{' '}
                  · {ev.email}
                </div>
                <span className="shrink-0 text-[10.5px] text-[#64748B]">
                  {new Date(ev.createdAt).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
