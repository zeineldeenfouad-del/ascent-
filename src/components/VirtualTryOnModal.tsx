import { useEffect, useState } from 'react';
import { ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import { auth } from '../lib/firebase';
import { ClothProductThumbnail } from './ClothProductThumbnail';
import type { GarmentColor, GarmentType } from '../types/studio';
import { phrasesFor } from '../lib/uiPhrases';
import type { LocaleCode } from '../types/marketplace';

interface TryOnJobItem {
  id: string;
  status: string;
  note: string;
  hasPrivatePhoto: boolean;
  hasGarmentReference?: boolean;
  retentionExpiresAt: number;
  resultUrl?: string;
  createdAt: number;
}

interface VirtualTryOnModalProps {
  locale?: LocaleCode;
  open: boolean;
  garment: GarmentType;
  garmentLabel: string;
  color: GarmentColor;
  toneHex?: string;
  getGarmentReferenceDataUrl?: () => string | null;
  onClose: () => void;
}

async function getOptionalAuthHeaders(includeJson = true): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // Guest flow uses per-job deleteToken
  }
  return headers;
}

export function VirtualTryOnModal({
  locale = 'en',
  open,
  garment,
  garmentLabel,
  color,
  toneHex,
  getGarmentReferenceDataUrl,
  onClose,
}: VirtualTryOnModalProps) {
  const tr = phrasesFor(locale);
  const [workerInfo, setWorkerInfo] = useState<{
    workerConfigured: boolean;
    message: string;
    modelLicense: string;
  } | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [garmentRefPreview, setGarmentRefPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<TryOnJobItem[]>([]);
  const [guestDeleteTokens, setGuestDeleteTokens] = useState<Record<string, string>>({});

  const loadState = async () => {
    fetch('/api/tryon/status')
      .then((r) => r.json())
      .then((d) => setWorkerInfo(d))
      .catch(() => {});
    const headers = await getOptionalAuthHeaders(false);
    fetch('/api/tryon/jobs', { headers })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.jobs) && d.jobs.length > 0) {
          setJobs((prev) => {
            const seen = new Set<string>(d.jobs.map((j: TryOnJobItem) => j.id));
            const guestLocal = prev.filter((p) => !seen.has(p.id) && guestDeleteTokens[p.id]);
            return [...d.jobs, ...guestLocal];
          });
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (open) {
      setGarmentRefPreview(getGarmentReferenceDataUrl?.() ?? null);
      void loadState();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setError(tr('Photograph must be 8 MB or smaller.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async () => {
    setError(null);
    if (!consentChecked) {
      setError(tr('Please confirm consent before submitting your photograph.'));
      return;
    }
    if (!photoDataUrl) {
      setError(tr('Please upload a personal photograph first.'));
      return;
    }
    setBusy(true);
    try {
      const headers = await getOptionalAuthHeaders(true);
      const refSnapshot = garmentRefPreview || getGarmentReferenceDataUrl?.() || undefined;
      const res = await fetch('/api/tryon/jobs', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          consentAccepted: true,
          garmentType: garment,
          garmentColorHex: toneHex || (color === 'white' ? '#F3F2EC' : '#15161A'),
          garmentPreviewLabel: garmentLabel,
          personPhotoDataUrl: photoDataUrl,
          ...(refSnapshot ? { garmentReferenceDataUrl: refSnapshot } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || tr('Try-on request failed.'));
      setPhotoDataUrl(null);
      if (data?.job) {
        if (typeof data.deleteToken === 'string') {
          setGuestDeleteTokens((prev) => ({ ...prev, [data.job.id]: data.deleteToken }));
        }
        setJobs((prev) => [data.job, ...prev.filter((j) => j.id !== data.job.id)]);
      }
      void loadState();
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('Unable to queue try-on job.'));
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePhoto = async (jobId: string) => {
    try {
      const headers = await getOptionalAuthHeaders(false);
      const guestToken = guestDeleteTokens[jobId];
      if (guestToken) headers['X-Tryon-Delete-Token'] = guestToken;
      const res = await fetch(`/api/tryon/jobs/${encodeURIComponent(jobId)}/photo`, {
        method: 'DELETE',
        headers,
      });
      if (res.ok) {
        setJobs((prev) => prev.filter((j) => j.id !== jobId));
        setGuestDeleteTokens((prev) => {
          const next = { ...prev };
          delete next[jobId];
          return next;
        });
      }
    } catch {
      // silent
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040713]/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={tr('AI Virtual Try-On')}
    >
      <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#232E66] bg-[#0B1130] text-[#F3F1FF] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#232E66] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold">{tr('AI Virtual Try-On')} — {garmentLabel}</h2>
            <p className="text-xs text-[#A7B0D6]">
              {tr('Illustrative preview only · Not an authoritative manufacturing proof')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Close virtual try-on modal')}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#232E66] text-[#A7B0D6] hover:bg-[#121A44] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-5 p-5 md:grid-cols-2">
          {/* Deterministic Garment Reference */}
          <div className="space-y-3 rounded-xl border border-[#232E66] bg-[#060A1F] p-4">
            <div className="text-xs font-semibold uppercase tracking-[0.06em] text-[#93C5FD]">
              {garmentRefPreview ? tr('Customized 3D Reference Snapshot') : tr('Selected Garment Reference')}
            </div>
            <div className="mx-auto h-52 w-44 overflow-hidden rounded-xl bg-white p-2">
              {garmentRefPreview ? (
                <img
                  src={garmentRefPreview}
                  alt={`${garmentLabel} customized 3D reference`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <ClothProductThumbnail
                  garment={garment}
                  color={color}
                  toneHex={toneHex}
                  side="front"
                  preferStudioWhite
                  className="h-full w-full object-contain"
                />
              )}
            </div>
            {workerInfo && (
              <div className="rounded-lg border border-[#232E66] bg-[#0B1130] p-3 text-[11.5px] leading-relaxed text-[#A7B0D6]">
                <div className="font-semibold text-[#F3F1FF]">
                  {tr('Worker Status')}:{' '}
                  <span className={workerInfo.workerConfigured ? 'text-emerald-400' : 'text-amber-300'}>
                    {workerInfo.workerConfigured ? tr('Live GPU Connected') : tr('Blueprint Ready (GPU Pending)')}
                  </span>
                </div>
                <p className="mt-1">{workerInfo.message}</p>
                <p className="mt-1 text-[10.5px] text-[#7E8BB8]">{workerInfo.modelLicense}</p>
              </div>
            )}
          </div>

          {/* Upload + Consent + Job Submit */}
          <div className="space-y-4">
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#3B82F6]/60 bg-[#060A1F] p-5 text-center transition-colors hover:border-[#60A5FA]">
              <Upload className="h-6 w-6 text-[#60A5FA]" />
              <span className="text-xs font-semibold text-[#E2E8F0]">
                {photoDataUrl ? tr('Change Personal Photograph') : tr('Upload PNG / JPEG / WebP (max 8 MB)')}
              </span>
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFile} className="hidden" />
            </label>

            {photoDataUrl && (
              <div className="overflow-hidden rounded-xl border border-[#232E66] bg-[#060A1F] p-2">
                <img src={photoDataUrl} alt={tr('Uploaded personal try-on preview')} className="mx-auto max-h-40 rounded-lg object-contain" />
              </div>
            )}

            <label className="flex items-start gap-2.5 text-[11.5px] leading-relaxed text-[#CBD5E1]">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#2563EB]"
              />
              <span>
                {tr('I consent to private, temporary storage of my photograph (auto-deleted within 24 hours, or immediately on request). I understand AI images are illustrative and may differ from the deterministic 3D preview and printed artwork.')}
              </span>
            </label>

            {error && <p className="text-xs font-semibold text-red-400">{error}</p>}

            <button
              type="button"
              onClick={handleSubmit}
              disabled={busy}
              className="h-11 w-full rounded-xl bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {busy ? tr('Queueing Private Job…') : tr('Submit Private Try-On Request')}
            </button>

            <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>{tr('Photos stay private behind authenticated ownership checks.')}</span>
            </div>
          </div>
        </div>

        {jobs.length > 0 && (
          <div className="border-t border-[#232E66] px-5 py-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#93C5FD]">
              {tr('Your Try-On Jobs')}
            </h3>
            <div className="mt-2.5 space-y-2">
              {jobs.map((job) => (
                <div
                  key={job.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#232E66] bg-[#060A1F] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#F3F1FF]">
                      {job.id} ·{' '}
                      <span className="text-[#C084FC] uppercase">{job.status.replace('_', ' ')}</span>
                    </div>
                    <p className="text-[11px] text-[#A7B0D6]">{job.note}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeletePhoto(job.id)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 text-[11px] font-semibold text-red-300 hover:bg-red-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{tr('Delete Photo')}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
