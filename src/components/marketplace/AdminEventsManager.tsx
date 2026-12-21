import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Eye,
  Image as ImageIcon,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_EVENT_BANNER_PATHS,
  formatEventDateRange,
  getEventBannerUrl,
  getEventDiscountPercent,
  type EventOverrideMode,
  type StoreEventConfig,
} from '../../lib/events';
import {
  EventAnimationOverlay,
  getEventAnimationLabel,
} from './EventAnimationOverlay';
import {
  createAdminEventApi,
  deleteAdminEventApi,
  fetchAdminEventsApi,
  updateAdminEventApi,
  uploadAdminEventBannerApi,
  type AdminEventRow,
} from '../../lib/marketplaceApi';

interface AdminEventsManagerProps {
  onChanged: () => void;
  onToast: (msg: string) => void;
}

const CATEGORIES: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All Events' },
  { id: 'global', label: 'Global' },
  { id: 'religious', label: 'Religious' },
  { id: 'kurdish', label: 'Kurdish' },
  { id: 'iraqi', label: 'Iraqi' },
  { id: 'shopping', label: 'Shopping' },
  { id: 'seasonal', label: 'Seasonal' },
];

export function AdminEventsManager({ onChanged, onToast }: AdminEventsManagerProps) {
  const [events, setEvents] = useState<AdminEventRow[]>([]);
  const [baghdadTime, setBaghdadTime] = useState('');
  const [activeEventId, setActiveEventId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [activeOnly, setActiveOnly] = useState(false);

  // Settings modal state
  const [editing, setEditing] = useState<AdminEventRow | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editHeadline, setEditHeadline] = useState('');
  const [editBadge, setEditBadge] = useState('');
  const [editCta, setEditCta] = useState('');
  const [editOverride, setEditOverride] = useState<EventOverrideMode>('auto');
  const [editStartMd, setEditStartMd] = useState('');
  const [editEndMd, setEditEndMd] = useState('');
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editAccent, setEditAccent] = useState('#2563EB');
  const [editSecondary, setEditSecondary] = useState('#7C3AED');
  const [editDiscountPct, setEditDiscountPct] = useState('20');
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Create custom event modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState<StoreEventConfig['category']>('shopping');
  const [newStartDate, setNewStartDate] = useState('');
  const [newEndDate, setNewEndDate] = useState('');
  const [newBadge, setNewBadge] = useState('SPECIAL');
  const [newAccent, setNewAccent] = useState('#2563EB');
  const [newSecondary, setNewSecondary] = useState('#7C3AED');
  const [newDiscountPct, setNewDiscountPct] = useState('20');
  const [newActiveOn, setNewActiveOn] = useState(false);
  const [creating, setCreating] = useState(false);

  const loadEvents = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchAdminEventsApi();
      setEvents(data.events);
      setBaghdadTime(data.baghdadTime);
      setActiveEventId(data.activeEventId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load events from backend.';
      setLoadError(msg);
      onToast(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadEvents();
  }, []);

  const visibleEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (filterCat !== 'all' && ev.category !== filterCat) return false;
      if (activeOnly && !ev.status.active) return false;
      if (!q) return true;
      return (
        ev.name.toLowerCase().includes(q) ||
        (ev.description ?? ev.subtitles.en ?? '').toLowerCase().includes(q) ||
        ev.category.toLowerCase().includes(q) ||
        ev.promoBadge.toLowerCase().includes(q)
      );
    });
  }, [events, filterCat, activeOnly, search]);

  const activeCount = useMemo(() => events.filter((e) => e.status.active).length, [events]);

  const handleToggleEvent = async (ev: AdminEventRow) => {
    const nextMode: EventOverrideMode = ev.status.active ? 'force_off' : 'force_on';
    setTogglingId(ev.id);
    try {
      const res = await updateAdminEventApi(ev.id, { overrideMode: nextMode });
      setEvents((prev) => prev.map((item) => (item.id === ev.id ? res.event : item)));
      setActiveEventId(res.activeEventId);
      onChanged();
      const pct = getEventDiscountPercent(res.event);
      onToast(
        nextMode === 'force_on'
          ? `"${res.event.name}" is ON — ${pct}% off ALL items & live animation activated!`
          : `"${res.event.name}" turned OFF — regular prices restored.`,
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to toggle event status.');
    } finally {
      setTogglingId(null);
    }
  };

  const openSettings = (ev: AdminEventRow) => {
    setEditing(ev);
    setEditName(ev.name);
    setEditDesc(ev.description ?? ev.subtitles.en ?? '');
    setEditHeadline(ev.customHeadline ?? ev.titles.en ?? ev.name);
    setEditBadge(ev.promoBadge || 'EVENT');
    setEditCta(ev.ctaLabels.en || 'Shop Now');
    setEditOverride(ev.overrideMode);
    setEditStartMd(ev.startMonthDay);
    setEditEndMd(ev.endMonthDay);
    setEditStartDate(ev.customStartDate ?? '');
    setEditEndDate(ev.customEndDate ?? '');
    setEditImageUrl(getEventBannerUrl(ev));
    setEditAccent(ev.theme.accentHex || '#2563EB');
    setEditSecondary(ev.theme.secondaryHex || '#7C3AED');
    setEditDiscountPct(String(getEventDiscountPercent(ev)));
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editName.trim()) {
      onToast('Event name cannot be empty.');
      return;
    }
    setSavingSettings(true);
    try {
      const res = await updateAdminEventApi(editing.id, {
        name: editName.trim(),
        description: editDesc.trim() || null,
        customHeadline: editHeadline.trim() || null,
        promoBadge: editBadge.trim() || 'EVENT',
        ctaLabel: editCta.trim() || 'Shop Now',
        overrideMode: editOverride,
        startMonthDay: /^\d{2}-\d{2}$/.test(editStartMd) ? editStartMd : undefined,
        endMonthDay: /^\d{2}-\d{2}$/.test(editEndMd) ? editEndMd : undefined,
        customStartDate: editStartDate || null,
        customEndDate: editEndDate || null,
        imageUrl: editImageUrl.trim() || null,
        discountPercent: Math.max(0, Math.min(90, Math.round(Number(editDiscountPct) || 0))),
        theme: {
          accentHex: editAccent,
          secondaryHex: editSecondary,
          bannerGradient: `linear-gradient(110deg, #060A1F 0%, ${editAccent} 55%, ${editSecondary} 100%)`,
          motifLabel: editName.trim(),
        },
      });
      setEvents((prev) => prev.map((item) => (item.id === editing.id ? res.event : item)));
      setActiveEventId(res.activeEventId);
      setEditing(res.event);
      onChanged();
      onToast(`Saved settings for "${res.event.name}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save event settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleBannerFileSelected = async (file: File | null) => {
    if (!file || !editing) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      onToast('Please choose a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      onToast('Image must be smaller than 2 MB.');
      return;
    }
    setUploadingBanner(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read selected file.'));
        reader.readAsDataURL(file);
      });
      const res = await uploadAdminEventBannerApi(editing.id, dataUrl);
      setEvents((prev) => prev.map((item) => (item.id === editing.id ? res.event : item)));
      setEditImageUrl(res.imageUrl);
      setEditing(res.event);
      setActiveEventId(res.activeEventId);
      onChanged();
      onToast(`Updated banner picture for "${res.event.name}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Banner upload failed.');
    } finally {
      setUploadingBanner(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteCustomEvent = async (ev: AdminEventRow) => {
    setDeletingId(ev.id);
    try {
      const res = await deleteAdminEventApi(ev.id);
      setEvents((prev) => prev.filter((item) => item.id !== ev.id));
      setActiveEventId(res.activeEventId);
      setEditing(null);
      onChanged();
      onToast(`Deleted custom event "${ev.name}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete event.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      onToast('Please enter a name for the custom event.');
      return;
    }
    setCreating(true);
    try {
      const res = await createAdminEventApi({
        name: newName.trim(),
        description: newDesc.trim(),
        category: newCategory,
        customStartDate: newStartDate || undefined,
        customEndDate: newEndDate || undefined,
        promoBadge: newBadge.trim() || 'SPECIAL',
        accentHex: newAccent,
        secondaryHex: newSecondary,
        discountPercent: Math.max(0, Math.min(90, Math.round(Number(newDiscountPct) || 0))),
        overrideMode: newActiveOn ? 'force_on' : 'force_off',
      });
      setEvents((prev) => [...prev, res.event]);
      setActiveEventId(res.activeEventId);
      setCreateOpen(false);
      setNewName('');
      setNewDesc('');
      setNewStartDate('');
      setNewEndDate('');
      setNewActiveOn(false);
      onChanged();
      onToast(`Created custom event "${res.event.name}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to create custom event.');
    } finally {
      setCreating(false);
    }
  };

  const previewGradient = `linear-gradient(110deg, #060A1F 0%, ${editAccent} 55%, ${editSecondary} 100%)`;

  return (
    <div className="space-y-5">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#60A5FA] text-white shadow-md shadow-[#2563EB]/25">
            <Calendar className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-[22px] font-bold tracking-tight text-white sm:text-[26px]">
              Events &amp; Themes
            </h2>
            <p className="text-[13px] text-[#94A3B8]">
              Manage seasonal events, promotions and themes ·{' '}
              <span className="font-mono tabular-nums text-[#CBD5E1]">
                {baghdadTime || 'Asia/Baghdad'}
              </span>{' '}
              · {activeCount} active / {events.length} total
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadEvents()}
            disabled={loading}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#233266] bg-[#0F1738] px-4 text-[13px] font-semibold text-[#E2E8F0] transition hover:border-[#3B82F6] hover:text-white disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2563EB] px-4 text-[13px] font-semibold text-white shadow-md shadow-[#2563EB]/30 transition hover:bg-[#1D4ED8] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Create Custom Event
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2A55] pb-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilterCat(cat.id)}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold transition whitespace-nowrap ${
                filterCat === cat.id
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-[#0F1738] text-[#94A3B8] hover:bg-[#172352] hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setActiveOnly((v) => !v)}
            className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold transition whitespace-nowrap ${
              activeOnly
                ? 'bg-[#16A34A] text-white'
                : 'bg-[#0F1738] text-[#94A3B8] hover:bg-[#172352] hover:text-white'
            }`}
          >
            Active Only ({activeCount})
          </button>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#64748B]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events..."
            className="h-9 w-full rounded-lg border border-[#233266] bg-[#0B1230] pr-3 pl-9 text-[12.5px] text-white placeholder-[#64748B] focus:border-[#3B82F6] focus:outline-none"
          />
        </div>
      </div>

      {/* Storefront Theme Notice */}
      {activeEventId && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#16A34A]/35 bg-[#052E16]/45 px-4 py-2.5 text-[12.5px] text-[#BBF7D0]">
          <span>
            Live on customer storefront:{' '}
            <strong className="text-white">
              {events.find((e) => e.id === activeEventId)?.name || activeEventId}
            </strong>
            . If multiple events are ON, the highest-priority manually enabled event leads the storefront hero.
          </span>
        </div>
      )}

      {/* Error State */}
      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-950/50 p-4 text-[13px] text-red-200">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadEvents()}
            className="rounded-lg bg-red-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-red-500"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton Grid */}
      {loading && events.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-[#1E2A55] bg-[#0C1435] p-3"
            >
              <div className="aspect-[16/9] animate-pulse rounded-xl bg-[#16204A]" />
              <div className="mt-3 h-4 w-1/2 animate-pulse rounded bg-[#16204A]" />
              <div className="mt-2 h-3 w-4/5 animate-pulse rounded bg-[#16204A]" />
            </div>
          ))}
        </div>
      ) : visibleEvents.length === 0 ? (
        <div className="rounded-2xl border border-[#1E2A55] bg-[#0C1435] p-10 text-center">
          <p className="text-[14px] text-[#94A3B8]">
            No events match your current filter. Try clearing the search or category filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setFilterCat('all');
              setActiveOnly(false);
            }}
            className="mt-3 h-9 rounded-lg bg-[#2563EB] px-4 text-[12.5px] font-semibold text-white"
          >
            Show All Events
          </button>
        </div>
      ) : (
        /* Events Grid — Matching Reference Visual Dashboard */
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visibleEvents.map((ev) => {
            const isOn = ev.status.active;
            const isWinner = activeEventId === ev.id;
            const bannerUrl = getEventBannerUrl(ev);
            const busy = togglingId === ev.id;
            const desc = ev.description || ev.subtitles.en;
            const dateLabel = formatEventDateRange(ev);

            return (
              <article
                key={ev.id}
                data-testid={`event-card-${ev.id}`}
                className={`group flex flex-col overflow-hidden rounded-2xl border bg-[#0B1333] transition ${
                  isWinner
                    ? 'border-[#22C55E]/70 shadow-lg shadow-[#16A34A]/15'
                    : 'border-[#233266] hover:border-[#3B82F6]/60'
                }`}
              >
                {/* Unique Event Banner */}
                <div
                  className="relative aspect-[16/9] w-full overflow-hidden bg-[#0F172A]"
                  style={{ background: ev.theme.bannerGradient }}
                >
                  <img
                    src={bannerUrl}
                    alt={`${ev.name} seasonal event banner`}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className={`h-full w-full object-cover transition duration-300 group-hover:scale-[1.03] ${
                      isOn ? 'opacity-100' : 'opacity-65 saturate-50'
                    }`}
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1333]/90 via-transparent to-[#0B1333]/25" />
                  {isOn && (
                    <EventAnimationOverlay
                      eventId={ev.id}
                      accentHex={ev.theme.accentHex}
                      secondaryHex={ev.theme.secondaryHex}
                      variant="banner"
                    />
                  )}

                  <div className="relative z-[2] flex h-full flex-col justify-between p-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-md bg-[#16A34A]/95 px-2 py-0.5 text-[10.5px] font-extrabold tracking-wide text-white uppercase shadow">
                        {getEventDiscountPercent(ev)}% OFF ALL
                      </span>
                      {isWinner && (
                        <span className="rounded-md bg-[#2563EB] px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase shadow">
                          Live on Store
                        </span>
                      )}
                    </div>
                    <div className="mt-auto flex items-end justify-between gap-2">
                      <span className="text-[11px] font-semibold tracking-wider text-white/90 uppercase drop-shadow">
                        {ev.category}
                        {ev.isCustom ? ' · custom' : ''}
                      </span>
                      <span className="rounded bg-[#060A1F]/70 px-1.5 py-0.5 text-[9.5px] font-medium text-[#CBD5E1]">
                        {getEventAnimationLabel(ev.id)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Body & Controls */}
                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-[16px] font-bold text-white">
                        {ev.name}
                      </h3>
                      <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-[#94A3B8]">
                        {desc}
                      </p>
                    </div>

                    {/* Large Independent GREEN ON / GREY OFF Toggle Switch */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isOn}
                      aria-label={`Toggle ${ev.name} ${isOn ? 'off' : 'on'}`}
                      data-testid={`event-toggle-${ev.id}`}
                      disabled={busy}
                      onClick={() => void handleToggleEvent(ev)}
                      className={`relative inline-flex h-9 w-[78px] shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors focus-visible:ring-2 focus-visible:ring-[#60A5FA] focus-visible:outline-none disabled:opacity-60 ${
                        isOn ? 'bg-[#16A34A]' : 'bg-[#475569]'
                      }`}
                    >
                      <span
                        className={`text-[11px] font-bold tracking-wide text-white transition-all ${
                          isOn ? 'pl-2.5 pr-8 text-left' : 'pl-8 pr-2 text-right'
                        }`}
                      >
                        {busy ? '…' : isOn ? 'ON' : 'OFF'}
                      </span>
                      <span
                        className={`pointer-events-none absolute top-1 h-7 w-7 rounded-full bg-white shadow-md transition-transform ${
                          isOn ? 'translate-x-[42px]' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Date & Settings Footer Row */}
                  <div className="flex items-center justify-between gap-2 border-t border-[#1E2A55] pt-3">
                    <div className="flex min-w-0 items-center gap-1.5 text-[12px] text-[#CBD5E1]">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-[#60A5FA]" />
                      <span className="truncate font-mono tabular-nums">{dateLabel}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-[11px] font-medium text-[#94A3B8]">
                        {ev.overrideMode === 'auto'
                          ? 'Auto'
                          : ev.overrideMode === 'force_on'
                            ? 'Manual ON'
                            : 'Manual OFF'}
                      </span>
                      <button
                        type="button"
                        data-testid={`event-settings-${ev.id}`}
                        onClick={() => openSettings(ev)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#2C3E78] bg-[#16214A] px-3 text-[12px] font-semibold text-white transition hover:border-[#3B82F6] hover:bg-[#1E2D63] whitespace-nowrap"
                      >
                        <Settings className="h-3.5 w-3.5" />
                        Settings
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* EVENT SETTINGS & LIVE PREVIEW MODAL */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#020617]/80 p-3 backdrop-blur-sm">
          <form
            onSubmit={handleSaveSettings}
            className="relative w-full max-w-3xl overflow-hidden rounded-2xl border border-[#2B3B73] bg-[#0B1333] text-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#1E2A55] px-5 py-4">
              <div>
                <h3 className="text-[18px] font-bold">Event Settings — {editing.name}</h3>
                <p className="text-[12px] text-[#94A3B8]">
                  Configure schedule in Asia/Baghdad time, banner picture, theme colors, and manual override.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close event settings"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#16214A] text-[#CBD5E1] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[76vh] space-y-5 overflow-y-auto p-5">
              {/* Live Storefront Preview */}
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-[#93C5FD]">
                  <Eye className="h-4 w-4" />
                  <span>Live Customer Storefront Preview</span>
                </div>
                <div
                  className="relative overflow-hidden rounded-xl p-5 shadow-lg"
                  style={{ background: previewGradient }}
                >
                  {editImageUrl && (
                    <img
                      src={editImageUrl}
                      alt="Event preview"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 h-full w-full object-cover opacity-55"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-r from-[#060A1F]/90 via-[#060A1F]/65 to-[#060A1F]/35" />
                  <div className="relative flex flex-wrap items-center justify-between gap-4">
                    <div className="max-w-lg">
                      <span
                        className="inline-block rounded-md px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase"
                        style={{ backgroundColor: editAccent, color: '#FFFFFF' }}
                      >
                        {editBadge || 'EVENT'}
                      </span>
                      <h4 className="mt-2 text-[22px] font-bold leading-tight text-white">
                        {editHeadline || editName}
                      </h4>
                      <p className="mt-1 text-[13px] text-white/90">{editDesc}</p>
                    </div>
                    <span className="inline-flex h-10 items-center rounded-lg bg-white px-4 text-[12.5px] font-bold text-[#0B122E]">
                      {editCta || 'Shop Now'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Activation Mode */}
              <div>
                <label className="mb-2 block text-[12px] font-semibold text-[#CBD5E1]">
                  Activation Mode (Asia/Baghdad)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { id: 'auto', label: 'Automatic Schedule' },
                    { id: 'force_on', label: 'Manual ON' },
                    { id: 'force_off', label: 'Manual OFF' },
                  ] as const).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setEditOverride(m.id)}
                      className={`h-10 rounded-lg border text-[12.5px] font-semibold transition ${
                        editOverride === m.id
                          ? m.id === 'force_on'
                            ? 'border-[#16A34A] bg-[#16A34A] text-white'
                            : m.id === 'force_off'
                              ? 'border-[#64748B] bg-[#475569] text-white'
                              : 'border-[#2563EB] bg-[#2563EB] text-white'
                          : 'border-[#233266] bg-[#111B42] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Name, Description, Headline, Badge, CTA */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">Event Name</label>
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#233266] bg-[#111B42] px-3 text-[13px] text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">Promo Badge Text</label>
                  <input
                    value={editBadge}
                    onChange={(e) => setEditBadge(e.target.value)}
                    placeholder="HOLIDAY EDIT"
                    className="h-10 w-full rounded-lg border border-[#233266] bg-[#111B42] px-3 text-[13px] text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">Banner Headline</label>
                  <input
                    value={editHeadline}
                    onChange={(e) => setEditHeadline(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#233266] bg-[#111B42] px-3 text-[13px] text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">Short Description / Promo Copy</label>
                  <textarea
                    rows={2}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="w-full rounded-lg border border-[#233266] bg-[#111B42] p-3 text-[13px] text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">Button Label (CTA)</label>
                  <input
                    value={editCta}
                    onChange={(e) => setEditCta(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#233266] bg-[#111B42] px-3 text-[13px] text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#4ADE80]">
                    All-Items Discount (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="90"
                    value={editDiscountPct}
                    onChange={(e) => setEditDiscountPct(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#16A34A]/60 bg-[#111B42] px-3 font-mono text-[14px] font-bold text-[#4ADE80] focus:border-[#22C55E] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">Accent Color</label>
                    <div className="flex h-10 items-center gap-2 rounded-lg border border-[#233266] bg-[#111B42] px-2">
                      <input
                        type="color"
                        value={editAccent}
                        onChange={(e) => setEditAccent(e.target.value)}
                        className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent"
                      />
                      <span className="font-mono text-[11.5px] text-[#CBD5E1]">{editAccent}</span>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">Secondary</label>
                    <div className="flex h-10 items-center gap-2 rounded-lg border border-[#233266] bg-[#111B42] px-2">
                      <input
                        type="color"
                        value={editSecondary}
                        onChange={(e) => setEditSecondary(e.target.value)}
                        className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent"
                      />
                      <span className="font-mono text-[11.5px] text-[#CBD5E1]">{editSecondary}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Event Banner Picture Upload & Replace */}
              <div className="space-y-2.5 rounded-xl border border-[#1E2A55] bg-[#0F1738] p-4">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-white">
                  <ImageIcon className="h-4 w-4 text-[#60A5FA]" />
                  <span>Event Banner Picture</span>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => void handleBannerFileSelected(e.target.files?.[0] ?? null)}
                  />
                  <button
                    type="button"
                    disabled={uploadingBanner}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#2563EB] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                  >
                    {uploadingBanner ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    {uploadingBanner ? 'Uploading…' : 'Upload New Picture'}
                  </button>
                  {DEFAULT_EVENT_BANNER_PATHS[editing.id] && (
                    <button
                      type="button"
                      onClick={() => setEditImageUrl(DEFAULT_EVENT_BANNER_PATHS[editing.id])}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#2C3E78] px-3 text-[12px] font-semibold text-[#CBD5E1] hover:text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset Default
                    </button>
                  )}
                  <span className="text-[11.5px] text-[#94A3B8]">PNG, JPG, or WebP · max 2 MB</span>
                </div>
                <input
                  value={editImageUrl}
                  onChange={(e) => setEditImageUrl(e.target.value)}
                  placeholder="Or enter an https:// banner image URL"
                  className="h-9 w-full rounded-lg border border-[#233266] bg-[#0B1333] px-3 text-[12px] text-[#E2E8F0] placeholder-[#64748B] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              {/* Start / End Dates */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">
                    Exact Start Date (override)
                  </label>
                  <input
                    type="date"
                    value={editStartDate}
                    onChange={(e) => setEditStartDate(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#233266] bg-[#111B42] px-3 text-[13px] text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">
                    Exact End Date (override)
                  </label>
                  <input
                    type="date"
                    value={editEndDate}
                    onChange={(e) => setEditEndDate(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#233266] bg-[#111B42] px-3 text-[13px] text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">
                    Recurring Start (MM-DD)
                  </label>
                  <input
                    value={editStartMd}
                    onChange={(e) => setEditStartMd(e.target.value)}
                    placeholder="12-20"
                    className="h-10 w-full rounded-lg border border-[#233266] bg-[#111B42] px-3 font-mono text-[13px] text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">
                    Recurring End (MM-DD)
                  </label>
                  <input
                    value={editEndMd}
                    onChange={(e) => setEditEndMd(e.target.value)}
                    placeholder="12-31"
                    className="h-10 w-full rounded-lg border border-[#233266] bg-[#111B42] px-3 font-mono text-[13px] text-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1E2A55] bg-[#080E27] px-5 py-3.5">
              <div>
                {editing.isCustom && (
                  <button
                    type="button"
                    disabled={deletingId === editing.id}
                    onClick={() => void handleDeleteCustomEvent(editing)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-500/40 px-3 text-[12px] font-semibold text-red-300 hover:bg-red-950/60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Event
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="h-9 rounded-lg border border-[#233266] px-4 text-[12.5px] font-semibold text-[#CBD5E1] hover:text-white"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#2563EB] px-5 text-[12.5px] font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  {savingSettings && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {savingSettings ? 'Saving…' : 'Save & Publish'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* CREATE CUSTOM EVENT MODAL */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#020617]/80 p-3 backdrop-blur-sm">
          <form
            onSubmit={handleCreateCustom}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#2B3B73] bg-[#0B1333] text-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#1E2A55] px-5 py-4">
              <h3 className="text-[18px] font-bold">Create Custom Event</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#16214A] text-[#CBD5E1]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3.5 p-5">
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">Event Name</label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Spring Collection Launch"
                  className="h-10 w-full rounded-lg border border-[#233266] bg-[#111B42] px-3 text-[13px] text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">Short Description</label>
                <textarea
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Describe this seasonal event or promotion..."
                  className="w-full rounded-lg border border-[#233266] bg-[#111B42] p-3 text-[13px] text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as StoreEventConfig['category'])}
                    className="h-10 w-full rounded-lg border border-[#233266] bg-[#111B42] px-2.5 text-[13px] text-white"
                  >
                    <option value="shopping">Shopping</option>
                    <option value="seasonal">Seasonal</option>
                    <option value="global">Global</option>
                    <option value="kurdish">Kurdish</option>
                    <option value="iraqi">Iraqi</option>
                    <option value="religious">Religious</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">Badge Label</label>
                  <input
                    value={newBadge}
                    onChange={(e) => setNewBadge(e.target.value)}
                    placeholder="SPECIAL"
                    className="h-10 w-full rounded-lg border border-[#233266] bg-[#111B42] px-3 text-[13px] text-white"
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block text-[12px] font-semibold text-[#4ADE80]">
                    Automatic Discount on ALL Items (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="90"
                    value={newDiscountPct}
                    onChange={(e) => setNewDiscountPct(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#16A34A]/60 bg-[#111B42] px-3 font-mono text-[14px] font-bold text-[#4ADE80]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">Start Date</label>
                  <input
                    type="date"
                    value={newStartDate}
                    onChange={(e) => setNewStartDate(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#233266] bg-[#111B42] px-2.5 text-[13px] text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">End Date</label>
                  <input
                    type="date"
                    value={newEndDate}
                    onChange={(e) => setNewEndDate(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#233266] bg-[#111B42] px-2.5 text-[13px] text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">Accent Color</label>
                  <input
                    type="color"
                    value={newAccent}
                    onChange={(e) => setNewAccent(e.target.value)}
                    className="h-10 w-full cursor-pointer rounded-lg border border-[#233266] bg-[#111B42] p-1"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">Secondary Color</label>
                  <input
                    type="color"
                    value={newSecondary}
                    onChange={(e) => setNewSecondary(e.target.value)}
                    className="h-10 w-full cursor-pointer rounded-lg border border-[#233266] bg-[#111B42] p-1"
                  />
                </div>
              </div>
              <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[#E2E8F0]">
                <input
                  type="checkbox"
                  checked={newActiveOn}
                  onChange={(e) => setNewActiveOn(e.target.checked)}
                  className="h-4 w-4 accent-[#16A34A]"
                />
                Turn ON immediately after creating
              </label>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-[#1E2A55] bg-[#080E27] px-5 py-3.5">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="h-9 rounded-lg border border-[#233266] px-4 text-[12.5px] font-semibold text-[#CBD5E1]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#2563EB] px-5 text-[12.5px] font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Create Event
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
