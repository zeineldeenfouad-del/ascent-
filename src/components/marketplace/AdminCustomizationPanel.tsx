import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  CheckCircle2,
  Download,
  FileText,
  Printer,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { getAdminHeaders } from '../../lib/marketplaceApi';
import type { GarmentAssetManifest } from '../../lib/garmentManifest';
import { PRINT_TECHNIQUES } from '../../lib/printTechniques';
import type { ProductionJobRecord } from '../../../server/marketplaceStore';

interface CustomizationHealth {
  manifestsCount: number;
  publishedManifestsCount: number;
  licensedGlbCount: number;
  usdzCount?: number;
  productionJobsCount: number;
  failedProductionJobsCount: number;
  tryOnJobsCount: number;
  vtonWorkerConfigured: boolean;
  activeIccProfile?: {
    filename: string;
    label: string;
    byteLength: number;
    uploadedAt: number;
    uploadedBy: string;
  } | null;
  arSupport: { standardWebAr: boolean; mediapipeLiveBeta: boolean };
  printFormats: string[];
}

export function AdminCustomizationPanel({
  onToast,
}: {
  onToast: (msg: string) => void;
}) {
  const [health, setHealth] = useState<CustomizationHealth | null>(null);
  const [manifests, setManifests] = useState<GarmentAssetManifest[]>([]);
  const [jobs, setJobs] = useState<ProductionJobRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedManifest, setSelectedManifest] = useState<GarmentAssetManifest | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<'manifests' | 'jobs' | 'techniques'>('manifests');
  const [jobNotes, setJobNotes] = useState<Record<string, string>>({});
  const [reviewingJobId, setReviewingJobId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await getAdminHeaders(false);
      const [hRes, mRes, jRes] = await Promise.all([
        fetch('/api/admin/customization/health', { headers }),
        fetch('/api/admin/customization/manifests', { headers }),
        fetch('/api/admin/production/jobs', { headers }),
      ]);
      if (hRes.ok) setHealth(await hRes.json());
      if (mRes.ok) {
        const d = await mRes.json();
        if (Array.isArray(d.manifests)) setManifests(d.manifests);
      }
      if (jRes.ok) {
        const d = await jRes.json();
        if (Array.isArray(d.jobs)) setJobs(d.jobs);
      }
    } catch {
      onToast('Could not load 3D customization data.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveManifest = async (manifest: GarmentAssetManifest) => {
    setSaving(true);
    try {
      const headers = await getAdminHeaders(true);
      const res = await fetch('/api/admin/customization/manifests', {
        method: 'POST',
        headers,
        body: JSON.stringify(manifest),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to save manifest.');
      onToast(`Saved ${manifest.label} v${manifest.version} (${manifest.status}).`);
      setSelectedManifest(null);
      void loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save manifest.');
    } finally {
      setSaving(false);
    }
  };

  const handleRetryJob = async (jobId: string) => {
    try {
      const headers = await getAdminHeaders(true);
      const res = await fetch(`/api/admin/production/jobs/${encodeURIComponent(jobId)}/retry`, {
        method: 'POST',
        headers,
      });
      if (!res.ok) throw new Error('Retry failed.');
      onToast(`Queued retry for ${jobId}.`);
      void loadAll();
    } catch {
      onToast('Unable to retry production job.');
    }
  };

  const handleReviewJob = async (
    jobId: string,
    payload: { artworkStatus?: 'approved' | 'rejected'; qcStatus?: 'passed' | 'failed' },
  ) => {
    setReviewingJobId(jobId);
    try {
      const note = (jobNotes[jobId] ?? '').trim() || undefined;
      const headers = await getAdminHeaders(true);
      const res = await fetch(`/api/admin/production/jobs/${encodeURIComponent(jobId)}/review`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          ...(payload.artworkStatus ? { artworkStatus: payload.artworkStatus, artworkNote: note } : {}),
          ...(payload.qcStatus ? { qcStatus: payload.qcStatus, qcNote: note } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not record review.');
      setJobNotes((prev) => ({ ...prev, [jobId]: '' }));
      onToast(
        payload.artworkStatus
          ? `Job ${jobId}: Artwork ${payload.artworkStatus}.`
          : `Job ${jobId}: Quality check ${payload.qcStatus}.`,
      );
      void loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save production review.');
    } finally {
      setReviewingJobId(null);
    }
  };

  const handleUploadManifestAsset = async (manifestId: string, file: File) => {
    if (file.size > 9 * 1024 * 1024) {
      onToast('3D model must be 9 MB or smaller.');
      return;
    }
    setUploadingAsset(file.name);
    try {
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(file);
      });
      const headers = await getAdminHeaders(true);
      const res = await fetch(
        `/api/admin/customization/manifests/${encodeURIComponent(manifestId)}/upload-asset`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ filename: file.name, dataBase64 }),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Upload failed.');
      if (data.manifest) {
        setSelectedManifest(data.manifest);
      }
      onToast(`Uploaded ${String(data.format || 'model').toUpperCase()} for manifest.`);
      void loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to upload 3D model.');
    } finally {
      setUploadingAsset(null);
    }
  };

  const handleDownloadArtifact = async (artifactId: string, filename: string) => {
    try {
      const headers = await getAdminHeaders(false);
      const res = await fetch(`/api/production/artifacts/${encodeURIComponent(artifactId)}/download`, {
        headers,
      });
      if (!res.ok) throw new Error('Artifact download failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      onToast('Unable to download production artifact.');
    }
  };

  const handleUploadIcc = async (file: File) => {
    if (file.size > 2 * 1024 * 1024) {
      onToast('ICC profile must be 2 MB or smaller.');
      return;
    }
    try {
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read ICC file.'));
        reader.readAsDataURL(file);
      });
      const headers = await getAdminHeaders(true);
      const res = await fetch('/api/admin/customization/icc-profile', {
        method: 'POST',
        headers,
        body: JSON.stringify({ filename: file.name, dataBase64 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'ICC upload failed.');
      onToast(`Activated CMYK ICC profile: ${file.name}`);
      void loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to upload ICC profile.');
    }
  };

  const handleClearIcc = async () => {
    try {
      const headers = await getAdminHeaders(true);
      const res = await fetch('/api/admin/customization/icc-profile', {
        method: 'DELETE',
        headers,
      });
      if (!res.ok) throw new Error('Could not revert ICC profile.');
      onToast('Reverted to built-in CMYK ICC profile.');
      void loadAll();
    } catch {
      onToast('Unable to revert ICC profile.');
    }
  };

  const handlePingVton = async () => {
    try {
      const headers = await getAdminHeaders(true);
      const res = await fetch('/api/admin/customization/ping-vton-worker', {
        method: 'POST',
        headers,
      });
      const data = await res.json();
      onToast(data?.message || 'Checked GPU worker status.');
    } catch {
      onToast('Unable to check GPU worker.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#0F172A] dark:text-white">
            3D Studio &amp; Print Production
          </h2>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            Manage versioned garment manifests, print zones (mm), server exports, AR &amp; AI try-on health
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:border-[#2563EB] dark:border-[#253268] dark:bg-[#0B1438] dark:text-white"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Real Health Strip */}
      {health && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 dark:border-[#232E66] dark:bg-[#0B1130]">
            <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
              Published Manifests
            </div>
            <div className="mt-1 font-mono-tabular text-2xl font-extrabold text-[#0F172A] dark:text-white">
              {health.publishedManifestsCount} / {health.manifestsCount}
            </div>
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {health.licensedGlbCount} licensed GLBs uploaded
            </div>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 dark:border-[#232E66] dark:bg-[#0B1130]">
            <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
              Print Production Jobs
            </div>
            <div className="mt-1 font-mono-tabular text-2xl font-extrabold text-[#0F172A] dark:text-white">
              {health.productionJobsCount}
            </div>
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {health.failedProductionJobsCount} failed · 4 formats active
            </div>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 dark:border-[#232E66] dark:bg-[#0B1130]">
            <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
              AR Subsystems
            </div>
            <div className="mt-1 text-sm font-bold text-emerald-600 dark:text-emerald-400">
              WebAR + MediaPipe Beta
            </div>
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              GLB / USDZ / QR handoff active
            </div>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 dark:border-[#232E66] dark:bg-[#0B1130]">
            <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
              AI Try-On Worker
            </div>
            <div
              className={`mt-1 text-sm font-bold ${
                health.vtonWorkerConfigured
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-300'
              }`}
            >
              {health.vtonWorkerConfigured ? 'GPU Connected' : 'Blueprint (GPU Pending)'}
            </div>
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {health.tryOnJobsCount} queued/recorded jobs
            </div>
          </div>
        </div>
      )}

      {/* Custom CMYK ICC Profile & External Readiness Controls */}
      {health && (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 dark:border-[#232E66] dark:bg-[#0B1130] grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#0F172A] dark:text-white">
              Shop CMYK ICC Profile
            </div>
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
              {health.activeIccProfile
                ? `Active: ${health.activeIccProfile.label} (${Math.round(health.activeIccProfile.byteLength / 1024)} KB)`
                : 'Using built-in Sharp/libvips CMYK profile (upload custom .icc/.icm for RIP press matching)'}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#2563EB]/50 bg-[#EFF6FF] px-3 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] dark:bg-[#121E4C] dark:text-[#93C5FD]">
                <Upload className="h-3.5 w-3.5" />
                <span>Upload .icc / .icm</span>
                <input
                  type="file"
                  accept=".icc,.icm"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadIcc(f);
                    e.target.value = '';
                  }}
                />
              </label>
              {health.activeIccProfile && (
                <button
                  type="button"
                  onClick={() => void handleClearIcc()}
                  className="h-8 rounded-lg border border-[#CBD5E1] px-2.5 text-[11px] font-semibold text-[#475569] hover:border-rose-400 dark:border-[#253268] dark:text-[#94A3B8]"
                >
                  Revert to Default
                </button>
              )}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#0F172A] dark:text-white">
              External Release Gates
            </div>
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
              GLB Scans: {health.licensedGlbCount} · iOS USDZ: {health.usdzCount ?? 0} · GPU Host:{' '}
              {health.vtonWorkerConfigured ? 'Configured' : 'Pending VTON_WORKER_URL'}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handlePingVton()}
                className="h-8 rounded-lg border border-[#CBD5E1] px-3 text-[11px] font-semibold text-[#0F172A] hover:border-[#2563EB] dark:border-[#253268] dark:text-[#E2DDFF]"
              >
                Ping GPU Worker
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'manifests', label: `Garment Manifests (${manifests.length})`, icon: Box },
            { id: 'jobs', label: `Production Bundles (${jobs.length})`, icon: FileText },
            { id: 'techniques', label: `Print Techniques (${PRINT_TECHNIQUES.length})`, icon: Printer },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors ${
                subTab === item.id
                  ? 'border-[#2563EB] bg-[#2563EB] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#2563EB] dark:border-[#232E66] dark:bg-[#0B1130] dark:text-[#CBD5E1]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'manifests' && (
        <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white dark:border-[#232E66] dark:bg-[#0B1130]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:border-[#232E66] dark:bg-[#080E27] dark:text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-3">Garment</th>
                  <th className="px-4 py-3">Version</th>
                  <th className="px-4 py-3">Asset Source</th>
                  <th className="px-4 py-3">Zones (mm)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E295A]">
                {manifests.map((m) => (
                  <tr key={m.id} className="hover:bg-[#F8FAFC] dark:hover:bg-[#111A42]">
                    <td className="px-4 py-3 font-semibold text-[#0F172A] dark:text-white">
                      {m.label}
                      <div className="text-[11px] font-normal text-[#64748B] dark:text-[#94A3B8]">
                        {m.garmentType}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono-tabular">v{m.version}</td>
                    <td className="px-4 py-3 capitalize">{m.assetSource.replace('_', ' ')}</td>
                    <td className="px-4 py-3 font-mono-tabular text-[11px]">
                      {m.printZones.map((z) => `${z.side}: ${z.widthMm}×${z.heightMm}`).join(' · ')}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                          m.status === 'published'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-300'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {m.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedManifest({ ...m, printZones: m.printZones.map((z) => ({ ...z })) })}
                        className="rounded-lg border border-[#2563EB]/40 px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-[#EFF6FF] dark:text-[#60A5FA] dark:hover:bg-[#172554]"
                      >
                        Configure
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'jobs' && (
        <div className="space-y-3">
          {jobs.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B] dark:border-[#232E66] dark:bg-[#0B1130] dark:text-[#94A3B8]">
              No print production bundles generated yet. Use Studio → Print Proof to create 300 DPI PNG, PDF, SVG, and CMYK ICC TIFF outputs.
            </div>
          ) : (
            jobs.map((job) => (
              <div
                key={job.id}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#232E66] dark:bg-[#0B1130]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-[#0F172A] dark:text-white">
                      {job.garmentLabel} ({job.size}) · {job.zoneSide} · {job.technique.toUpperCase()}
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                      {job.orderId ? `Order ${job.orderId} · ` : ''}
                      Job {job.id} · Manifest {job.manifestId}@{job.manifestVersion} · Status: {job.status} · Retries: {job.retries}
                    </div>
                    {job.errorMessage && (
                      <div className="mt-1 text-[11px] font-medium text-rose-500">
                        {job.errorMessage}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRetryJob(job.id)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#CBD5E1] px-2.5 text-[11px] font-semibold hover:border-[#2563EB] dark:border-[#253268]"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>{job.status === 'failed' ? 'Retry' : 'Regenerate'}</span>
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {job.artifacts.map((art) => (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => void handleDownloadArtifact(art.id, art.filename)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#2563EB]/35 bg-[#EFF6FF] px-3 text-[11.5px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] dark:border-[#3B82F6]/40 dark:bg-[#121E4C] dark:text-[#93C5FD]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>
                        {art.format === 'png_300dpi'
                          ? 'PNG 300 DPI'
                          : art.format === 'tiff_cmyk_icc'
                            ? 'CMYK TIFF'
                            : art.format === 'svg_sanitized'
                              ? 'Sanitized SVG'
                              : 'PDF Sheet'}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs space-y-2 dark:border-[#232E66] dark:bg-[#080E27]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        job.artworkReview?.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : job.artworkReview?.status === 'rejected'
                            ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      Artwork: {job.artworkReview?.status ?? 'pending'}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        job.qualityCheck?.status === 'passed'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : job.qualityCheck?.status === 'failed'
                            ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      QC: {job.qualityCheck?.status ?? 'pending'}
                    </span>
                    {job.artworkReview?.note && (
                      <span className="text-[11px] text-[#475569] dark:text-[#CBD5E1]">
                        Artwork note: {job.artworkReview.note}
                      </span>
                    )}
                    {job.qualityCheck?.note && (
                      <span className="text-[11px] text-[#475569] dark:text-[#CBD5E1]">
                        QC note: {job.qualityCheck.note}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={jobNotes[job.id] ?? ''}
                      onChange={(e) => setJobNotes((prev) => ({ ...prev, [job.id]: e.target.value }))}
                      placeholder="Review / QC note (required for reject or fail)..."
                      className="h-8 min-w-[200px] flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[11.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                    />
                    <button
                      type="button"
                      disabled={reviewingJobId === job.id}
                      onClick={() => void handleReviewJob(job.id, { artworkStatus: 'approved' })}
                      className="h-8 rounded-lg border border-emerald-400 bg-white px-2.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-50 disabled:opacity-60 dark:border-emerald-800 dark:bg-transparent dark:text-emerald-300"
                    >
                      Approve Artwork
                    </button>
                    <button
                      type="button"
                      disabled={reviewingJobId === job.id}
                      onClick={() => void handleReviewJob(job.id, { artworkStatus: 'rejected' })}
                      className="h-8 rounded-lg border border-red-300 bg-white px-2.5 text-[11px] font-bold text-red-600 hover:bg-red-50 disabled:opacity-60 dark:border-red-800 dark:bg-transparent dark:text-red-400"
                    >
                      Reject Artwork
                    </button>
                    <button
                      type="button"
                      disabled={reviewingJobId === job.id}
                      onClick={() => void handleReviewJob(job.id, { qcStatus: 'passed' })}
                      className="h-8 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      QC Pass
                    </button>
                    <button
                      type="button"
                      disabled={reviewingJobId === job.id}
                      onClick={() => void handleReviewJob(job.id, { qcStatus: 'failed' })}
                      className="h-8 rounded-lg bg-red-600 px-2.5 text-[11px] font-bold text-white hover:bg-red-700 disabled:opacity-60"
                    >
                      QC Fail
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'techniques' && (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {PRINT_TECHNIQUES.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#232E66] dark:bg-[#0B1130]"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">{t.label}</h3>
                <span className="font-mono-tabular text-[11px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  +{t.pricing.baseSurchargeUsd.toFixed(2)} USD
                </span>
              </div>
              <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">{t.description}</p>
              <div className="mt-2.5 text-[11px] text-[#475569] dark:text-[#CBD5E1]">
                Relief: <strong className="font-mono-tabular">{t.surface.thicknessMm} mm</strong> · Bulk 25+: −
                {t.pricing.bulkDiscountAt25Pct}%
              </div>
              <div className="mt-2 flex items-start gap-1.5 text-[10.5px] text-[#64748B] dark:text-[#94A3B8]">
                <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-[#2563EB]" />
                <span>{t.constraints.manufacturingNote}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Inline Manifest Edit Modal */}
      {selectedManifest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#232E66] bg-[#0B1130] p-5 text-white shadow-2xl">
            <h3 className="text-lg font-bold">Configure {selectedManifest.label}</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs">
                <span className="text-[#94A3B8]">Version</span>
                <input
                  value={selectedManifest.version}
                  onChange={(e) => setSelectedManifest({ ...selectedManifest, version: e.target.value })}
                  className="mt-1 h-9 w-full rounded-lg border border-[#253268] bg-[#060A1F] px-3 text-xs text-white"
                />
              </label>
              <label className="text-xs">
                <span className="text-[#94A3B8]">Publication Status</span>
                <select
                  value={selectedManifest.status}
                  onChange={(e) =>
                    setSelectedManifest({
                      ...selectedManifest,
                      status: e.target.value as GarmentAssetManifest['status'],
                    })
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-[#253268] bg-[#060A1F] px-3 text-xs text-white"
                >
                  <option value="published">published</option>
                  <option value="draft">draft</option>
                  <option value="deprecated">deprecated</option>
                </select>
              </label>
              <label className="text-xs">
                <span className="text-[#94A3B8]">Asset Source</span>
                <select
                  value={selectedManifest.assetSource}
                  onChange={(e) =>
                    setSelectedManifest({
                      ...selectedManifest,
                      assetSource: e.target.value as GarmentAssetManifest['assetSource'],
                    })
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-[#253268] bg-[#060A1F] px-3 text-xs text-white"
                >
                  <option value="procedural">procedural</option>
                  <option value="studio_photo">studio_photo</option>
                  <option value="licensed_glb">licensed_glb</option>
                </select>
              </label>
              <label className="text-xs">
                <span className="text-[#94A3B8]">License SPDX</span>
                <input
                  value={selectedManifest.license.spdx}
                  onChange={(e) =>
                    setSelectedManifest({
                      ...selectedManifest,
                      license: { ...selectedManifest.license, spdx: e.target.value },
                    })
                  }
                  className="mt-1 h-9 w-full rounded-lg border border-[#253268] bg-[#060A1F] px-3 text-xs text-white"
                />
              </label>
              <label className="text-xs sm:col-span-2">
                <span className="text-[#94A3B8]">Optional GLB URL or Upload (.glb / .gltf)</span>
                <div className="mt-1 flex gap-2">
                  <input
                    value={selectedManifest.glbUrl || ''}
                    placeholder="/api/product-models/garment.glb"
                    onChange={(e) =>
                      setSelectedManifest({ ...selectedManifest, glbUrl: e.target.value || undefined })
                    }
                    className="h-9 flex-1 rounded-lg border border-[#253268] bg-[#060A1F] px-3 text-xs text-white"
                  />
                  <label className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#2563EB]/60 bg-[#121E4C] px-3 text-[11px] font-semibold text-[#93C5FD] hover:bg-[#1E3A8A]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingAsset ? 'Uploading...' : 'Upload GLB'}</span>
                    <input
                      type="file"
                      accept=".glb,.gltf"
                      className="hidden"
                      disabled={Boolean(uploadingAsset)}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleUploadManifestAsset(selectedManifest.id, file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </label>
              <label className="text-xs sm:col-span-2">
                <span className="text-[#94A3B8]">Optional iOS USDZ URL or Upload (.usdz)</span>
                <div className="mt-1 flex gap-2">
                  <input
                    value={selectedManifest.usdzUrl || ''}
                    placeholder="/api/product-models/garment.usdz"
                    onChange={(e) =>
                      setSelectedManifest({ ...selectedManifest, usdzUrl: e.target.value || undefined })
                    }
                    className="h-9 flex-1 rounded-lg border border-[#253268] bg-[#060A1F] px-3 text-xs text-white"
                  />
                  <label className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#2563EB]/60 bg-[#121E4C] px-3 text-[11px] font-semibold text-[#93C5FD] hover:bg-[#1E3A8A]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingAsset ? 'Uploading...' : 'Upload USDZ'}</span>
                    <input
                      type="file"
                      accept=".usdz"
                      className="hidden"
                      disabled={Boolean(uploadingAsset)}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleUploadManifestAsset(selectedManifest.id, file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </label>
            </div>

            <div className="mt-4 space-y-2">
              <div className="text-xs font-semibold text-[#93C5FD]">Print Zones (Millimeters)</div>
              {selectedManifest.printZones.map((zone, idx) => (
                <div key={zone.side} className="grid grid-cols-3 gap-2 rounded-lg border border-[#253268] bg-[#060A1F] p-2.5 text-xs">
                  <div className="self-center font-semibold capitalize">{zone.side.replace('_', ' ')}</div>
                  <label>
                    <span className="text-[10px] text-[#94A3B8]">W (mm)</span>
                    <input
                      type="number"
                      value={zone.widthMm}
                      onChange={(e) => {
                        const nextZones = [...selectedManifest.printZones];
                        nextZones[idx] = { ...zone, widthMm: Number(e.target.value) || 280 };
                        setSelectedManifest({ ...selectedManifest, printZones: nextZones });
                      }}
                      className="mt-0.5 h-8 w-full rounded border border-[#253268] bg-[#0B1130] px-2 text-xs text-white"
                    />
                  </label>
                  <label>
                    <span className="text-[10px] text-[#94A3B8]">H (mm)</span>
                    <input
                      type="number"
                      value={zone.heightMm}
                      onChange={(e) => {
                        const nextZones = [...selectedManifest.printZones];
                        nextZones[idx] = { ...zone, heightMm: Number(e.target.value) || 360 };
                        setSelectedManifest({ ...selectedManifest, printZones: nextZones });
                      }}
                      className="mt-0.5 h-8 w-full rounded border border-[#253268] bg-[#0B1130] px-2 text-xs text-white"
                    />
                  </label>
                </div>
              ))}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedManifest(null)}
                className="h-9 rounded-xl border border-[#253268] px-4 text-xs font-semibold text-[#CBD5E1]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveManifest(selectedManifest)}
                className="h-9 rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save Manifest'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
