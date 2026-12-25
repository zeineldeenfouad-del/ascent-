import { useState, type FormEvent } from 'react';
import { Bookmark, Check, Sparkles, Trash2, X } from 'lucide-react';
import {
  getGarmentMeta,
  getToneLabel,
  type SavedLookRecord,
  type StudioConfig,
} from '../types/studio';
import { GarmentSilhouetteIcon } from './GarmentSilhouetteIcon';
import { localizeGarmentLabel } from '../lib/catalogLocalization';
import { phrasesFor } from '../lib/uiPhrases';
import type { LocaleCode } from '../types/marketplace';

interface SavedLooksModalProps {
  locale?: LocaleCode;
  open: boolean;
  looks: SavedLookRecord[];
  currentConfig: StudioConfig;
  saving: boolean;
  onSaveLook: (name: string) => Promise<void>;
  onLoadLook: (look: SavedLookRecord) => void;
  onDeleteLook: (lookId: string) => Promise<void>;
  onClose: () => void;
}

export function SavedLooksModal({
  locale = 'en',
  open,
  looks,
  currentConfig,
  saving,
  onSaveLook,
  onLoadLook,
  onDeleteLook,
  onClose,
}: SavedLooksModalProps) {
  const tr = phrasesFor(locale);
  const [lookName, setLookName] = useState('');
  const [appliedId, setAppliedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const activeMeta = getGarmentMeta(currentConfig.garment);
  const toneLabel = getToneLabel(currentConfig.fabricToneHex, currentConfig.color);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed =
      lookName.trim() || `${activeMeta.label} · ${toneLabel}`;
    try {
      await onSaveLook(trimmed);
      setLookName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('Unable to save look.'));
    }
  };

  const handleConfirmDelete = async (lookId: string) => {
    setDeletingId(lookId);
    setError(null);
    try {
      await onDeleteLook(lookId);
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('Could not delete saved design.'));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr('Atelier Saved Looks Locker')}
      className="fixed inset-0 z-50 bg-[#060A1F]/88 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#0B1130] border border-[#232E66] rounded-2xl shadow-2xl overflow-hidden text-[#F3F1FF] flex flex-col max-h-[85vh]"
      >
        <div className="px-5 py-4 bg-[#060A1F] border-b border-[#232E66] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#121A44] border border-[#A855F7]/50 flex items-center justify-center text-[#C084FC]">
              <Bookmark className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold leading-tight">
                {tr('Studio Saved Looks Locker')}
              </h2>
              <p className="text-[11px] text-[#A7B0D6]">
                {tr('Keep your custom garments, colors and prints here ({n} saved).', { n: looks.length })}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Close locker')}
            className="p-1.5 text-[#A7B0D6] hover:text-[#F3F1FF] rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Save Current 3D Outfit Form */}
        <form
          onSubmit={handleSubmit}
          className="p-4 sm:p-5 bg-[#060A1F] border-b border-[#232E66] space-y-2.5 shrink-0"
        >
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={lookName}
              onChange={(e) => setLookName(e.target.value)}
              placeholder={`${localizeGarmentLabel(currentConfig.garment, locale, activeMeta.label)} · ${tr(toneLabel)} (${tr('{n} layers', { n: currentConfig.layers.length })})`}
              maxLength={60}
              className="flex-1 px-3.5 py-2.5 text-xs sm:text-sm bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-xl focus:outline-none focus:border-[#A855F7]"
            />
            <button
              type="submit"
              disabled={saving}
              data-testid="save-current-look-btn"
              className="px-4 py-2.5 text-xs font-semibold bg-[#9333EA] hover:bg-[#A855F7] text-white rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{saving ? tr('Saving Look...') : tr('Save Current 3D Look')}</span>
            </button>
          </div>
          {error && <p className="text-xs text-red-400">{error}</p>}
        </form>

        {/* Saved Looks Grid */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1">
          {looks.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="font-display text-base font-semibold">{tr('No Saved Looks Yet')}</p>
              <p className="text-xs text-[#A7B0D6] max-w-sm mx-auto">
                {tr('Style any garment with custom dye tones and placed artwork, then click Save Current 3D Look to keep it in your locker.')}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {looks.map((look) => {
                const gMeta = getGarmentMeta(look.garment);
                const labelTone = getToneLabel(look.fabricToneHex, look.color);
                const isApplied = appliedId === look.id;
                const confirmingDelete = confirmDeleteId === look.id;
                return (
                  <div
                    key={look.id}
                    className="p-3 rounded-xl bg-[#060A1F] border border-[#232E66] flex items-center gap-3"
                  >
                    <div className="w-16 h-16 rounded-lg bg-[#121A44] border border-[#232E66] overflow-hidden shrink-0 flex items-center justify-center">
                      {look.thumbnailDataUrl ? (
                        <img
                          src={look.thumbnailDataUrl}
                          alt={look.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <GarmentSilhouetteIcon
                          garment={look.garment}
                          className="w-7 h-7 text-[#C084FC]"
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3 className="text-xs font-semibold text-[#F3F1FF] truncate">
                        {look.name}
                      </h3>
                      <p className="text-[11px] text-[#A7B0D6] truncate mt-0.5">
                        {localizeGarmentLabel(look.garment, locale, gMeta.label)} · {tr(labelTone)} · {look.size}
                      </p>
                      <p className="text-[10px] font-mono-tabular text-[#C084FC] mt-0.5">
                        {tr('{n} placed layers', { n: look.layers.length })}
                      </p>

                      {confirmingDelete ? (
                        <div className="mt-2 flex items-center gap-1.5" data-testid={`confirm-delete-look-${look.id}`}>
                          <span className="text-[10.5px] text-red-300 font-semibold mr-auto">
                            {tr('Delete look?')}
                          </span>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-[10.5px] font-semibold bg-[#121A44] border border-[#232E66] text-[#E2DDFF] rounded-lg cursor-pointer"
                          >
                            {tr('Cancel')}
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === look.id}
                            onClick={() => void handleConfirmDelete(look.id)}
                            className="px-2.5 py-1 text-[10.5px] font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg cursor-pointer disabled:opacity-50"
                          >
                            {deletingId === look.id ? '...' : tr('Delete')}
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 mt-2">
                          <button
                            type="button"
                            onClick={() => {
                              onLoadLook(look);
                              setAppliedId(look.id);
                              window.setTimeout(() => onClose(), 180);
                            }}
                            className="px-2.5 py-1 text-[11px] font-semibold bg-[#9333EA] hover:bg-[#A855F7] text-white rounded-lg inline-flex items-center gap-1 cursor-pointer"
                          >
                            {isApplied && <Check className="w-3 h-3" />}
                            <span>{isApplied ? tr('Loaded') : tr('Continue Editing')}</span>
                          </button>
                          <button
                            type="button"
                            aria-label={tr('Delete saved look {v}', { v: look.name })}
                            onClick={() => setConfirmDeleteId(look.id)}
                            className="p-1.5 text-red-400 hover:bg-red-950/50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
