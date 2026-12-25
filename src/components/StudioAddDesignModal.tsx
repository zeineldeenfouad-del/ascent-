import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Check,
  Eraser,
  FolderHeart,
  ImagePlus,
  Library,
  Loader2,
  Lock,
  LogIn,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  getDesignPreviewUrl,
  padDesignNumber,
  type DesignCategory,
  type GraphicDesign,
} from '../data/designs';
import { MAX_STUDIO_LAYERS, type UploadedDesignRecord } from '../lib/studioEditor';
import { MAX_USER_DESIGN_NAME_LEN } from '../lib/userDesigns';
import { localizeSideLabel } from '../lib/catalogLocalization';
import { phrasesFor } from '../lib/uiPhrases';
import type { LocaleCode } from '../types/marketplace';
import type { BgRemovalMode, DesignSide, GarmentColor } from '../types/studio';

type ModalTab = 'library' | 'my_designs';

const CATEGORY_FILTER_DEFS: { id: DesignCategory; label: string }[] = [
  { id: 'all', label: 'All Styles' },
  { id: 'featured', label: 'Featured' },
  { id: 'street', label: 'Street' },
  { id: 'emblem', label: 'Emblem' },
  { id: 'geometric', label: 'Geometric' },
  { id: 'typography', label: 'Type' },
  { id: 'botanical', label: 'Flora' },
];

interface PendingSelection {
  kind: 'library' | 'uploaded' | 'new_upload';
  designId?: string;
  uploadRecord?: UploadedDesignRecord;
  name: string;
  previewUrl: string;
  removeBg: boolean;
  bgMode: BgRemovalMode;
  bgTolerance: number;
}

interface StudioAddDesignModalProps {
  open: boolean;
  initialTab?: ModalTab;
  locale?: LocaleCode;
  color: GarmentColor;
  activeSide: DesignSide;
  printableSides: DesignSide[];
  currentLayerCount: number;
  libraryDesigns: GraphicDesign[];
  uploadedDesigns: UploadedDesignRecord[];
  isCloudSignedIn?: boolean;
  uploadProgress?: number | null;
  uploadBusy: boolean;
  uploadError: string | null;
  pendingUploadPreview: string | null;
  rawUploadPreview: string | null;
  customDesignName: string;
  removeUploadBg: boolean;
  uploadBgMode: BgRemovalMode;
  uploadBgTolerance: number;
  onClose: () => void;
  onOpenSignIn?: () => void;
  onPickGalleryFile: (e: ChangeEvent<HTMLInputElement>) => void;
  onClearPendingUpload?: () => void;
  onChangeCustomName: (name: string) => void;
  onToggleRemoveUploadBg: (checked: boolean) => void;
  onChangeUploadBgMode: (mode: BgRemovalMode) => void;
  onChangeUploadBgTolerance: (tol: number) => void;
  onConfirmAddLibrary: (designId: string, side: DesignSide) => void;
  onConfirmAddUploaded: (record: UploadedDesignRecord, side: DesignSide) => void;
  onConfirmAddNewUpload: (side: DesignSide) => Promise<boolean> | void;
  onRenameUploaded?: (recordId: string, nextName: string) => Promise<void> | void;
  onDeleteUploaded: (recordId: string) => Promise<void> | void;
}

export function StudioAddDesignModal({
  open,
  initialTab = 'library',
  locale = 'en',
  color,
  activeSide,
  printableSides,
  currentLayerCount,
  libraryDesigns,
  uploadedDesigns,
  isCloudSignedIn = false,
  uploadProgress = null,
  uploadBusy,
  uploadError,
  pendingUploadPreview,
  rawUploadPreview,
  customDesignName,
  removeUploadBg,
  uploadBgMode,
  uploadBgTolerance,
  onClose,
  onOpenSignIn,
  onPickGalleryFile,
  onClearPendingUpload,
  onChangeCustomName,
  onToggleRemoveUploadBg,
  onChangeUploadBgMode,
  onChangeUploadBgTolerance,
  onConfirmAddLibrary,
  onConfirmAddUploaded,
  onConfirmAddNewUpload,
  onRenameUploaded,
  onDeleteUploaded,
}: StudioAddDesignModalProps) {
  const tr = phrasesFor(locale);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<ModalTab>(initialTab);
  const [targetSide, setTargetSide] = useState<DesignSide>(activeSide);
  const [searchQuery, setSearchQuery] = useState('');
  const [libraryCategory, setLibraryCategory] = useState<DesignCategory>('all');
  const [selectedLibraryId, setSelectedLibraryId] = useState<string | null>(null);
  const [selectedUploadId, setSelectedUploadId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const atLayerLimit = currentLayerCount >= MAX_STUDIO_LAYERS;
  const safeSide: DesignSide = printableSides.includes(targetSide)
    ? targetSide
    : (printableSides[0] ?? 'front');

  const officialLibraryDesigns = useMemo(
    () => libraryDesigns.filter((d) => !d.isCustomUpload),
    [libraryDesigns],
  );

  const filteredLibrary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^#/, '');
    const pool =
      libraryCategory === 'all'
        ? officialLibraryDesigns
        : officialLibraryDesigns.filter((d) => d.category === libraryCategory);
    if (!q) return pool.slice(0, 64);
    return pool.filter((d) => {
      const numStr = d.index > 0 ? padDesignNumber(d.index) : '';
      return (
        d.name.toLowerCase().includes(q) ||
        numStr.includes(q) ||
        (d.styleTitle?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [officialLibraryDesigns, libraryCategory, searchQuery]);

  const activeSelection: PendingSelection | null = useMemo(() => {
    if (tab === 'my_designs' && (pendingUploadPreview || rawUploadPreview)) {
      return {
        kind: 'new_upload',
        name: customDesignName.trim() || tr('My Custom Upload'),
        previewUrl: pendingUploadPreview || rawUploadPreview || '',
        removeBg: removeUploadBg,
        bgMode: uploadBgMode,
        bgTolerance: uploadBgTolerance,
      };
    }
    if (tab === 'my_designs' && selectedUploadId) {
      const rec = uploadedDesigns.find((u) => u.id === selectedUploadId);
      if (rec) {
        return {
          kind: 'uploaded',
          uploadRecord: rec,
          name: rec.name,
          previewUrl: rec.previewDataUrl || rec.originalDataUrl,
          removeBg: rec.removeBg,
          bgMode: rec.bgMode,
          bgTolerance: rec.bgTolerance,
        };
      }
    }
    if (tab === 'library' && selectedLibraryId) {
      const d = officialLibraryDesigns.find((item) => item.id === selectedLibraryId);
      if (d) {
        return {
          kind: 'library',
          designId: d.id,
          name: d.name,
          previewUrl: d.imageSrc || getDesignPreviewUrl(d, color, 240),
          removeBg: true,
          bgMode: 'edge',
          bgTolerance: 42,
        };
      }
    }
    return null;
  }, [
    tab,
    pendingUploadPreview,
    rawUploadPreview,
    customDesignName,
    removeUploadBg,
    uploadBgMode,
    uploadBgTolerance,
    selectedUploadId,
    uploadedDesigns,
    selectedLibraryId,
    officialLibraryDesigns,
    color,
    tr,
  ]);

  if (!open) return null;

  const handleConfirm = async () => {
    if (!activeSelection || uploadBusy || atLayerLimit) return;
    if (activeSelection.kind === 'library' && activeSelection.designId) {
      onConfirmAddLibrary(activeSelection.designId, safeSide);
      setSelectedLibraryId(null);
      onClose();
    } else if (activeSelection.kind === 'uploaded' && activeSelection.uploadRecord) {
      onConfirmAddUploaded(activeSelection.uploadRecord, safeSide);
      setSelectedUploadId(null);
      onClose();
    } else if (activeSelection.kind === 'new_upload') {
      const ok = await onConfirmAddNewUpload(safeSide);
      if (ok !== false) {
        onClose();
      }
    }
  };

  const handleCommitRename = async (recordId: string) => {
    const trimmed = renameDraft.trim().slice(0, MAX_USER_DESIGN_NAME_LEN);
    if (trimmed && onRenameUploaded) {
      await onRenameUploaded(recordId, trimmed);
    }
    setRenamingId(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr('Add Design')}
      data-testid="add-design-modal"
      className="fixed inset-0 z-50 bg-[#060A1F]/88 flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-[#0B1130] border border-[#232E66] rounded-2xl shadow-2xl overflow-hidden text-[#F3F1FF] flex flex-col max-h-[90dvh]"
      >
        {/* Header */}
        <div className="px-4 py-3 bg-[#060A1F] border-b border-[#232E66] flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold leading-tight">
              {tr('Add Design')}
            </h2>
            <p className="text-[11px] text-[#A7B0D6]">
              {tr('Pick from ready-made Design Library or your private My Designs, preview, then confirm.')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Close')}
            className="p-2 rounded-lg text-[#A7B0D6] hover:text-white hover:bg-[#121A44] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Two Source Tabs + Placement Zone */}
        <div className="px-4 pt-3 pb-2 bg-[#080F2B] border-b border-[#232E66] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div role="tablist" aria-label={tr('Design tabs')} className="flex items-center gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'library'}
              data-testid="modal-tab-design-library"
              onClick={() => setTab('library')}
              className={`px-3.5 min-h-[38px] rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                tab === 'library'
                  ? 'bg-[#2563EB] text-white shadow-[0_0_14px_rgba(37,99,235,0.4)]'
                  : 'bg-[#060A1F] text-[#A7B0D6] border border-[#232E66] hover:text-white'
              }`}
            >
              <Library className="w-4 h-4" />
              <span>{tr('Design Library')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'my_designs'}
              data-testid="modal-tab-my-designs"
              onClick={() => setTab('my_designs')}
              className={`px-3.5 min-h-[38px] rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                tab === 'my_designs'
                  ? 'bg-[#9333EA] text-white shadow-[0_0_14px_rgba(147,51,234,0.4)]'
                  : 'bg-[#060A1F] text-[#A7B0D6] border border-[#232E66] hover:text-white'
              }`}
            >
              <FolderHeart className="w-4 h-4" />
              <span>
                {tr('My Designs')} ({uploadedDesigns.length})
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            <span className="text-[11px] text-[#A7B0D6] mr-1">{tr('Place on')}:</span>
            {printableSides.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setTargetSide(s)}
                className={`px-2.5 min-h-[30px] rounded-lg text-[11px] font-semibold cursor-pointer ${
                  safeSide === s
                    ? 'bg-[#C084FC] text-[#060A1F]'
                    : 'bg-[#060A1F] text-[#E2DDFF] border border-[#232E66] hover:border-[#A855F7]'
                }`}
              >
                {localizeSideLabel(s, locale)}
              </button>
            ))}
          </div>
        </div>

        {/* Body: Two-tab Selection + Live Preview Column */}
        <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-[1fr_250px]">
          <div className="p-4 overflow-y-auto space-y-3 border-b md:border-b-0 md:border-r border-[#232E66]">
            {tab === 'library' && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="w-3.5 h-3.5 text-[#A7B0D6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={tr('Search ready-made graphics, typography, symbols...')}
                      className="w-full min-h-[38px] pl-9 pr-3 text-xs bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-xl focus:outline-none focus:border-[#60A5FA]"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {CATEGORY_FILTER_DEFS.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setLibraryCategory(cat.id)}
                      className={`px-2.5 min-h-[30px] rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer transition-colors ${
                        libraryCategory === cat.id
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-[#060A1F] text-[#A7B0D6] border border-[#232E66] hover:text-white'
                      }`}
                    >
                      {tr(cat.label)}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {filteredLibrary.map((design) => {
                    const isPicked = selectedLibraryId === design.id;
                    const previewUrl = design.imageSrc || getDesignPreviewUrl(design, color, 160);
                    return (
                      <button
                        key={design.id}
                        type="button"
                        onClick={() => setSelectedLibraryId(design.id)}
                        className={`rounded-xl border p-1.5 text-left transition cursor-pointer ${
                          isPicked
                            ? 'border-[#60A5FA] ring-1 ring-[#60A5FA] bg-[#121C4A]'
                            : 'border-[#232E66] bg-[#060A1F] hover:border-[#A855F7]'
                        }`}
                      >
                        <div
                          className={`aspect-square rounded-lg overflow-hidden ${
                            color === 'black' ? 'bg-[#121A44]' : 'bg-[#F3F1FF]'
                          }`}
                        >
                          <img
                            src={previewUrl}
                            alt={design.name}
                            loading="lazy"
                            className="w-full h-full object-contain p-1"
                          />
                        </div>
                        <p className="mt-1 text-[10.5px] font-medium text-[#F3F1FF] truncate">
                          {design.name}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {tab === 'my_designs' && (
              <div className="space-y-3">
                {!isCloudSignedIn ? (
                  <div
                    data-testid="my-designs-signin-gate"
                    className="py-10 px-4 text-center rounded-xl border border-dashed border-[#A855F7]/50 bg-[#060A1F]/85 space-y-3"
                  >
                    <Lock className="w-7 h-7 text-[#C084FC] mx-auto" />
                    <p className="text-sm font-bold text-[#F3F1FF]">
                      {tr('Sign in required for private My Designs')}
                    </p>
                    <p className="text-xs text-[#A7B0D6] max-w-sm mx-auto leading-relaxed">
                      {tr('Sign into your account before uploading images so your original files are saved permanently, kept private, and synced across products and devices.')}
                    </p>
                    {onOpenSignIn && (
                      <button
                        type="button"
                        data-testid="my-designs-signin-btn"
                        onClick={() => {
                          onClose();
                          onOpenSignIn();
                        }}
                        className="px-5 min-h-[40px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>{tr('Sign In to Upload')}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={onPickGalleryFile}
                      className="hidden"
                    />

                    {/* Upload Image Bar */}
                    <div className="p-3 rounded-xl border border-dashed border-[#60A5FA]/60 bg-[#060A1F] flex flex-wrap items-center justify-between gap-2.5">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F3F1FF] inline-flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>{tr('Upload to your private My Designs library')}</span>
                        </p>
                        <p className="text-[11px] text-[#A7B0D6]">
                          {tr('PNG, JPG, WebP, or GIF up to 10 MB · Original file kept unchanged')}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={uploadBusy}
                        onClick={() => fileInputRef.current?.click()}
                        className="px-4 min-h-[38px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <ImagePlus className="w-4 h-4" />
                        <span>
                          {uploadBusy
                            ? tr('Uploading...')
                            : pendingUploadPreview
                              ? tr('Change Photo')
                              : tr('Upload Image')}
                        </span>
                      </button>
                    </div>

                    {uploadProgress !== null && (
                      <div className="p-2.5 rounded-xl bg-[#060A1F] border border-[#2563EB]/60 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-semibold">
                          <span className="text-[#93C5FD] inline-flex items-center gap-1.5">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            {uploadProgress >= 100
                              ? tr('Saving to account...')
                              : tr('Uploading...')}
                          </span>
                          <span className="font-mono-tabular text-[#F3F1FF]">{uploadProgress}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#121A44] overflow-hidden">
                          <div
                            className="h-full bg-[#2563EB] transition-all duration-150"
                            style={{ width: `${Math.max(4, Math.min(100, uploadProgress))}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {uploadError && (
                      <div
                        role="alert"
                        className="px-3 py-2 rounded-xl bg-red-950/60 border border-red-500/50 text-xs text-red-200 flex items-start gap-2"
                      >
                        <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                        <span>{uploadError}</span>
                      </div>
                    )}

                    {/* Pending New Upload Composer */}
                    {pendingUploadPreview && (
                      <div className="p-3 rounded-xl bg-[#121A44] border border-[#60A5FA]/60 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#93C5FD]">
                            {tr('Ready to save & preview')}
                          </span>
                          {onClearPendingUpload && (
                            <button
                              type="button"
                              onClick={onClearPendingUpload}
                              className="text-[11px] text-[#A7B0D6] hover:text-white cursor-pointer"
                            >
                              {tr('Clear')}
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          maxLength={MAX_USER_DESIGN_NAME_LEN}
                          value={customDesignName}
                          onChange={(e) => onChangeCustomName(e.target.value)}
                          placeholder={tr('Design name (e.g. Custom Crest)')}
                          className="w-full min-h-[36px] px-3 text-xs bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleRemoveUploadBg(!removeUploadBg)}
                            className={`px-2.5 min-h-[30px] text-[11px] font-semibold rounded-lg border inline-flex items-center gap-1.5 cursor-pointer ${
                              removeUploadBg
                                ? 'bg-emerald-600 text-white border-emerald-500'
                                : 'bg-[#060A1F] text-[#F3F1FF] border-[#232E66]'
                            }`}
                          >
                            <Eraser className="w-3.5 h-3.5" />
                            <span>
                              {removeUploadBg ? tr('Background Stripped ✓') : tr('Original Background')}
                            </span>
                          </button>

                          {removeUploadBg && (
                            <>
                              {(['edge', 'white', 'dark'] as BgRemovalMode[]).map((m) => (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => onChangeUploadBgMode(m)}
                                  className={`px-2 min-h-[26px] text-[10.5px] font-semibold rounded-lg cursor-pointer ${
                                    uploadBgMode === m
                                      ? 'bg-[#9333EA] text-white'
                                      : 'bg-[#060A1F] text-[#A7B0D6] border border-[#232E66]'
                                  }`}
                                >
                                  {m === 'edge' ? tr('Smart Edge') : m === 'white' ? tr('White') : tr('Dark')}
                                </button>
                              ))}
                              <label className="flex items-center gap-1.5 text-[11px] text-[#A7B0D6] ml-auto">
                                <span>{tr('Trim')}</span>
                                <input
                                  type="range"
                                  min={15}
                                  max={85}
                                  step={1}
                                  value={uploadBgTolerance}
                                  onChange={(e) => onChangeUploadBgTolerance(Number(e.target.value))}
                                  className="ascent-slider w-20"
                                />
                              </label>
                            </>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Customer's Saved My Designs Cards */}
                    {uploadedDesigns.length === 0 ? (
                      <div className="py-8 text-center rounded-xl border border-dashed border-[#232E66] bg-[#060A1F]/70 space-y-1.5">
                        <FolderHeart className="w-6 h-6 text-[#C084FC] mx-auto" />
                        <p className="text-xs font-semibold text-[#F3F1FF]">
                          {tr('No saved designs in My Designs yet')}
                        </p>
                        <p className="text-[11px] text-[#A7B0D6]">
                          {tr('Click Upload Image above to store artwork permanently in your account.')}
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {uploadedDesigns.map((rec) => {
                          const isPicked = selectedUploadId === rec.id && !pendingUploadPreview;
                          const isConfirming = confirmDeleteId === rec.id;
                          const isRenaming = renamingId === rec.id;
                          return (
                            <div
                              key={rec.id}
                              className={`rounded-xl border p-2 bg-[#060A1F] ${
                                isPicked ? 'border-[#A855F7] ring-1 ring-[#A855F7]' : 'border-[#232E66]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  onClearPendingUpload?.();
                                  setSelectedUploadId(rec.id);
                                }}
                                className="w-full text-left cursor-pointer"
                              >
                                <div className="aspect-square rounded-lg overflow-hidden checkerboard-alpha p-1">
                                  <img
                                    src={rec.previewDataUrl || rec.originalDataUrl}
                                    alt={rec.name}
                                    className="w-full h-full object-contain"
                                  />
                                </div>
                              </button>

                              {isRenaming ? (
                                <div className="mt-1.5 flex items-center gap-1">
                                  <input
                                    type="text"
                                    maxLength={MAX_USER_DESIGN_NAME_LEN}
                                    value={renameDraft}
                                    onChange={(e) => setRenameDraft(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') void handleCommitRename(rec.id);
                                      if (e.key === 'Escape') setRenamingId(null);
                                    }}
                                    className="flex-1 min-w-0 px-2 py-1 text-[11px] bg-[#0B1130] border border-[#60A5FA] rounded text-[#F3F1FF] focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => void handleCommitRename(rec.id)}
                                    className="p-1 text-emerald-400 cursor-pointer"
                                    aria-label={tr('Save name')}
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : isConfirming ? (
                                <div className="mt-1.5 flex items-center justify-between gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2 py-0.5 text-[10px] rounded bg-[#121A44] text-[#E2DDFF] cursor-pointer"
                                  >
                                    {tr('Cancel')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (selectedUploadId === rec.id) setSelectedUploadId(null);
                                      setConfirmDeleteId(null);
                                      void onDeleteUploaded(rec.id);
                                    }}
                                    className="px-2 py-0.5 text-[10px] rounded bg-red-600 text-white font-semibold cursor-pointer"
                                  >
                                    {tr('Delete')}
                                  </button>
                                </div>
                              ) : (
                                <div className="mt-1.5 flex items-center justify-between gap-1">
                                  <p className="text-[11px] font-semibold text-[#F3F1FF] truncate flex-1">
                                    {rec.name}
                                  </p>
                                  {onRenameUploaded && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRenamingId(rec.id);
                                        setRenameDraft(rec.name);
                                      }}
                                      aria-label={tr('Rename {v}', { v: rec.name })}
                                      className="p-1 text-[#A7B0D6] hover:text-white rounded cursor-pointer"
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(rec.id)}
                                    aria-label={tr('Delete uploaded design {v}', { v: rec.name })}
                                    className="p-1 text-red-400 hover:text-red-300 rounded cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Live Preview Before Adding */}
          <div className="p-4 bg-[#080F2B] flex flex-col justify-between gap-3 shrink-0">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#93C5FD]">
                  {tr('Preview Before Adding')}
                </p>
                <span className="text-[10px] font-mono-tabular text-[#A7B0D6]">
                  {currentLayerCount}/{MAX_STUDIO_LAYERS}
                </span>
              </div>
              <div
                className={`aspect-square w-full max-w-[180px] mx-auto rounded-2xl border border-[#232E66] p-3 flex items-center justify-center ${
                  color === 'black' ? 'bg-[#121A44]' : 'bg-[#F3F1FF]'
                }`}
              >
                {activeSelection ? (
                  <img
                    src={activeSelection.previewUrl}
                    alt={activeSelection.name}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-center text-[#A7B0D6] px-2">
                    {tr('Select or upload a design to preview it here.')}
                  </span>
                )}
              </div>

              {activeSelection && (
                <div className="text-center space-y-0.5">
                  <p className="text-xs font-semibold text-[#F3F1FF] truncate">
                    {activeSelection.name}
                  </p>
                  <p className="text-[11px] text-[#C084FC]">
                    {localizeSideLabel(safeSide, locale)}
                  </p>
                </div>
              )}

              {atLayerLimit && (
                <p className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-500/40 rounded-lg px-2.5 py-1.5 text-center">
                  {tr('Maximum {n} layers reached on this clothing item. Delete a layer first.', {
                    n: MAX_STUDIO_LAYERS,
                  })}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={!activeSelection || uploadBusy || atLayerLimit}
                onClick={() => void handleConfirm()}
                data-testid="confirm-add-design"
                className="w-full min-h-[42px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-40 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
              >
                {uploadBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>{tr('Confirm & Add')}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[38px] rounded-xl bg-[#060A1F] border border-[#232E66] hover:border-[#A855F7] text-[#E2DDFF] text-xs font-semibold cursor-pointer"
              >
                {tr('Cancel')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
