import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  DollarSign,
  Edit3,
  Layers,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AscentLogo } from './AscentLogo';
import {
  addRoadmapNote,
  addRoadmapTask,
  approveRoadmapStage,
  calculateOverallProgress,
  calculateStageProgress,
  deleteRoadmapNote,
  deleteRoadmapTask,
  revokeRoadmapStageApproval,
  setRoadmapTaskStatus,
  updateRoadmapMeta,
  updateRoadmapTask,
  type RoadmapNoteCategory,
  type RoadmapState,
  type RoadmapTask,
  type RoadmapTaskPriority,
  type RoadmapTaskStatus,
} from '../../lib/roadmap';
import { fetchAdminRoadmapApi, saveAdminRoadmapApi } from '../../lib/marketplaceApi';

interface AdminRoadmapDashboardProps {
  ownerLabel?: string;
  onToast: (message: string) => void;
}

const NOTE_CATEGORY_META: Record<
  RoadmapNoteCategory,
  { label: string; badgeClass: string }
> = {
  general: {
    label: 'General Note',
    badgeClass: 'border-blue-500/35 bg-blue-500/15 text-blue-200',
  },
  feedback: {
    label: 'Tester Feedback',
    badgeClass: 'border-purple-500/35 bg-purple-500/15 text-purple-200',
  },
  printing: {
    label: 'Printing Check',
    badgeClass: 'border-cyan-500/35 bg-cyan-500/15 text-cyan-200',
  },
  risk: {
    label: 'Risk / Blocker',
    badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-200',
  },
  approval: {
    label: 'Approval',
    badgeClass: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200',
  },
};

const PRIORITY_META: Record<
  RoadmapTaskPriority,
  { label: string; badgeClass: string }
> = {
  critical: {
    label: 'Critical',
    badgeClass: 'border-rose-500/45 bg-rose-500/15 text-rose-200',
  },
  high: {
    label: 'High',
    badgeClass: 'border-purple-500/40 bg-purple-500/15 text-purple-200',
  },
  standard: {
    label: 'Standard',
    badgeClass: 'border-slate-500/40 bg-slate-500/15 text-slate-300',
  },
};

function formatBudgetAmount(value: number, currency: 'USD' | 'IQD'): string {
  const abs = Math.abs(value);
  const formatted =
    currency === 'IQD'
      ? Math.round(abs).toLocaleString('en-US')
      : abs.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const prefix = value < 0 ? '-' : '';
  return currency === 'IQD' ? `${prefix}IQD ${formatted}` : `${prefix}$${formatted}`;
}

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return 'Not set';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function CompletionRing({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, percent));
  const size = 128;
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex h-[128px] w-[128px] shrink-0 items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="ascentRoadmapRing" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="55%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#A855F7" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(148, 163, 184, 0.16)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#ascentRoadmapRing)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          data-testid="roadmap-overall-percent"
          className="font-mono-tabular text-[30px] font-extrabold leading-none tracking-tight text-white"
        >
          {clamped}%
        </span>
        <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#93C5FD]">
          Complete
        </span>
      </div>
    </div>
  );
}

export function AdminRoadmapDashboard({
  ownerLabel = 'Owner',
  onToast,
}: AdminRoadmapDashboardProps) {
  const [roadmap, setRoadmap] = useState<RoadmapState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  const [selectedStageId, setSelectedStageId] = useState<string>('stage_1');
  const [viewMode, setViewMode] = useState<'stage' | 'overview'>('stage');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | RoadmapTaskStatus>('all');
  const [criticalOnly, setCriticalOnly] = useState(false);

  // Task Modal (Add / Edit)
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTaskRef, setEditingTaskRef] = useState<{ stageId: string; task: RoadmapTask } | null>(
    null,
  );
  const [formStageId, setFormStageId] = useState('stage_1');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formPriority, setFormPriority] = useState<RoadmapTaskPriority>('high');
  const [formStatus, setFormStatus] = useState<RoadmapTaskStatus>('incomplete');
  const [formDueDate, setFormDueDate] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Stage Approval Confirmation (when critical tasks are still incomplete)
  const [pendingApproveStageId, setPendingApproveStageId] = useState<string | null>(null);

  // Notes form
  const [noteContent, setNoteContent] = useState('');
  const [noteCategory, setNoteCategory] = useState<RoadmapNoteCategory>('feedback');
  const [noteStageNumber, setNoteStageNumber] = useState<number | ''>('');

  // Budget drafts (local text inputs to avoid jarring cursor jumps)
  const [budgetTotalDraft, setBudgetTotalDraft] = useState('');
  const [budgetSpentDraft, setBudgetSpentDraft] = useState('');

  const pendingSaveRef = useRef<RoadmapState | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const syncBudgetDrafts = useCallback((state: RoadmapState) => {
    setBudgetTotalDraft(String(state.budgetTotal));
    setBudgetSpentDraft(String(state.budgetSpent));
  }, []);

  const loadRoadmap = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchAdminRoadmapApi();
      setRoadmap(data);
      syncBudgetDrafts(data);
      const current = data.stages.find((s) => s.number === data.currentStageNumber) ?? data.stages[0];
      if (current) setSelectedStageId(current.id);
      setSaveState('saved');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load development roadmap.');
    } finally {
      setLoading(false);
    }
  }, [syncBudgetDrafts]);

  useEffect(() => {
    void loadRoadmap();
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [loadRoadmap]);

  const flushSave = useCallback(async (snapshot: RoadmapState) => {
    setSaveState('saving');
    setSaveError(null);
    try {
      await saveAdminRoadmapApi(snapshot);
      if (pendingSaveRef.current === snapshot) {
        pendingSaveRef.current = null;
      }
      setSaveState('saved');
    } catch (err) {
      setSaveState('error');
      setSaveError(err instanceof Error ? err.message : 'Autosave failed.');
    }
  }, []);

  const applyRoadmapUpdate = useCallback(
    (updater: (current: RoadmapState) => RoadmapState, immediate = false) => {
      setRoadmap((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        if (next === prev) return prev;
        pendingSaveRef.current = next;
        setSaveState('saving');
        if (saveTimerRef.current !== null) {
          window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = null;
        }
        if (immediate) {
          void flushSave(next);
        } else {
          saveTimerRef.current = window.setTimeout(() => {
            saveTimerRef.current = null;
            if (pendingSaveRef.current) {
              void flushSave(pendingSaveRef.current);
            }
          }, 420);
        }
        return next;
      });
    },
    [flushSave],
  );

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const overall = useMemo(
    () => (roadmap ? calculateOverallProgress(roadmap, todayIso) : null),
    [roadmap, todayIso],
  );

  const activeStage = useMemo(() => {
    if (!roadmap) return null;
    return roadmap.stages.find((s) => s.id === selectedStageId) ?? roadmap.stages[0] ?? null;
  }, [roadmap, selectedStageId]);

  const activeStageSummary = useMemo(() => {
    if (!activeStage) return null;
    return calculateStageProgress(activeStage, todayIso);
  }, [activeStage, todayIso]);

  const filteredTasks = useMemo(() => {
    if (!activeStage) return [];
    const q = searchQuery.trim().toLowerCase();
    return activeStage.tasks.filter((task) => {
      if (statusFilter !== 'all' && task.status !== statusFilter) return false;
      if (criticalOnly && task.priority !== 'critical') return false;
      if (q) {
        const hay = `${task.title} ${task.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeStage, searchQuery, statusFilter, criticalOnly]);

  const openAddTaskModal = (stageId?: string) => {
    setEditingTaskRef(null);
    setFormStageId(stageId ?? activeStage?.id ?? 'stage_1');
    setFormTitle('');
    setFormDescription('');
    setFormPriority('high');
    setFormStatus('incomplete');
    setFormDueDate('');
    setFormError(null);
    setTaskModalOpen(true);
  };

  const openEditTaskModal = (stageId: string, task: RoadmapTask) => {
    setEditingTaskRef({ stageId, task });
    setFormStageId(stageId);
    setFormTitle(task.title);
    setFormDescription(task.description);
    setFormPriority(task.priority);
    setFormStatus(task.status);
    setFormDueDate(task.dueDate ?? '');
    setFormError(null);
    setTaskModalOpen(true);
  };

  const handleSaveTaskModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      setFormError('Please enter a task title.');
      return;
    }
    if (editingTaskRef) {
      applyRoadmapUpdate(
        (cur) =>
          updateRoadmapTask(cur, editingTaskRef.stageId, editingTaskRef.task.id, {
            title: formTitle,
            description: formDescription,
            priority: formPriority,
            status: formStatus,
            dueDate: formDueDate || null,
          }),
        true,
      );
      onToast('Roadmap task updated.');
    } else {
      applyRoadmapUpdate(
        (cur) =>
          addRoadmapTask(cur, formStageId, {
            title: formTitle,
            description: formDescription,
            priority: formPriority,
            status: formStatus,
            dueDate: formDueDate || null,
          }),
        true,
      );
      setSelectedStageId(formStageId);
      setViewMode('stage');
      onToast('Task added to roadmap.');
    }
    setTaskModalOpen(false);
  };

  const handleDeleteTask = (stageId: string, task: RoadmapTask) => {
    applyRoadmapUpdate((cur) => deleteRoadmapTask(cur, stageId, task.id), true);
    onToast(`Removed task "${task.title.slice(0, 40)}".`);
  };

  const handleRequestApproveStage = (stageId: string) => {
    if (!roadmap) return;
    const stage = roadmap.stages.find((s) => s.id === stageId);
    if (!stage) return;
    const summary = calculateStageProgress(stage, todayIso);
    if (summary.criticalIncomplete > 0) {
      setPendingApproveStageId(stageId);
      return;
    }
    applyRoadmapUpdate((cur) => approveRoadmapStage(cur, stageId, ownerLabel), true);
    onToast(`Stage ${stage.number} approved by owner.`);
  };

  const handleConfirmApproveStage = () => {
    if (!pendingApproveStageId) return;
    const stageId = pendingApproveStageId;
    setPendingApproveStageId(null);
    applyRoadmapUpdate((cur) => approveRoadmapStage(cur, stageId, ownerLabel), true);
    onToast('Stage approved with owner override.');
  };

  const handleRevokeApproval = (stageId: string) => {
    applyRoadmapUpdate((cur) => revokeRoadmapStageApproval(cur, stageId), true);
    onToast('Stage approval revoked.');
  };

  const handleCommitBudget = () => {
    const parsedTotal = Number(budgetTotalDraft.replace(/,/g, '').trim());
    const parsedSpent = Number(budgetSpentDraft.replace(/,/g, '').trim());
    if (!Number.isFinite(parsedTotal) || parsedTotal < 0) return;
    if (!Number.isFinite(parsedSpent) || parsedSpent < 0) return;
    applyRoadmapUpdate(
      (cur) =>
        updateRoadmapMeta(cur, {
          budgetTotal: parsedTotal,
          budgetSpent: parsedSpent,
        }),
      true,
    );
    onToast('Development budget saved.');
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    applyRoadmapUpdate(
      (cur) =>
        addRoadmapNote(cur, {
          content: noteContent,
          category: noteCategory,
          stageNumber: noteStageNumber === '' ? null : noteStageNumber,
          author: ownerLabel,
        }),
      true,
    );
    setNoteContent('');
    onToast('Roadmap note saved.');
  };

  if (loading) {
    return (
      <div className="flex min-h-[420px] flex-col items-center justify-center rounded-3xl border border-[#1E2B61] bg-[#060C24] p-8 text-center">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-[#3B82F6] border-t-transparent" />
        <p className="mt-4 text-[13.5px] font-medium text-[#CBD5E1]">
          Loading 6-Month Development Roadmap…
        </p>
      </div>
    );
  }

  if (loadError || !roadmap || !overall || !activeStage || !activeStageSummary) {
    return (
      <div className="rounded-3xl border border-rose-500/40 bg-[#0B1130] p-6 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-rose-400" />
        <p className="mt-3 text-[14px] font-semibold text-white">
          {loadError || 'Roadmap data could not be loaded.'}
        </p>
        <button
          type="button"
          onClick={() => void loadRoadmap()}
          className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-[#2563EB] px-4 text-[13px] font-semibold text-white transition hover:bg-[#1D4ED8]"
        >
          <RefreshCw className="h-4 w-4" />
          Retry
        </button>
      </div>
    );
  }

  const pendingApproveStage = pendingApproveStageId
    ? roadmap.stages.find((s) => s.id === pendingApproveStageId) ?? null
    : null;
  const pendingApproveSummary = pendingApproveStage
    ? calculateStageProgress(pendingApproveStage, todayIso)
    : null;

  return (
    <div
      data-testid="roadmap-dashboard"
      className="space-y-6 rounded-3xl bg-[#04081A] p-3 text-white sm:p-5"
    >
      {/* HERO CONTROL HEADER */}
      <section className="relative overflow-hidden rounded-3xl border border-[#1E2C66] bg-gradient-to-br from-[#070F2E] via-[#060B22] to-[#130D31] p-5 shadow-2xl sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-[#2563EB]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 h-64 w-64 rounded-full bg-[#7C3AED]/20 blur-3xl"
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-3">
              <AscentLogo compact lightText sizeClass="h-10" />
              <div className="h-6 w-px bg-white/15" aria-hidden="true" />
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B82F6]/40 bg-[#2563EB]/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[#93C5FD]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Owner Control Center
              </span>
              {roadmap.launchApproved && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                  <Rocket className="h-3.5 w-3.5" />
                  Launch Approved
                </span>
              )}
            </div>
            <div>
              <h2 className="text-[24px] font-extrabold tracking-tight text-white sm:text-[30px]">
                6-Month Development Roadmap
              </h2>
              <p className="mt-1 text-[13px] text-[#A5B4CF]">
                WEAR YOUR STYLE. — Track every build stage, quality gate, print test, budget, and launch approval.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="status"
              aria-live="polite"
              className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-[12px] font-semibold ${
                saveState === 'error'
                  ? 'border-rose-500/45 bg-rose-500/15 text-rose-200'
                  : saveState === 'saving'
                    ? 'border-[#3B82F6]/40 bg-[#2563EB]/15 text-[#BFDBFE]'
                    : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
              }`}
            >
              {saveState === 'saving' ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : saveState === 'error' ? (
                <AlertTriangle className="h-3.5 w-3.5" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>
                {saveState === 'saving'
                  ? 'Saving…'
                  : saveState === 'error'
                    ? 'Save failed'
                    : 'Auto-saved'}
              </span>
              {saveState === 'error' && pendingSaveRef.current && (
                <button
                  type="button"
                  onClick={() => pendingSaveRef.current && void flushSave(pendingSaveRef.current)}
                  className="ml-1 underline hover:text-white"
                >
                  Retry
                </button>
              )}
            </div>

            <div className="inline-flex rounded-xl border border-[#243470] bg-[#060C24] p-1">
              <button
                type="button"
                onClick={() => setViewMode('stage')}
                className={`h-8 rounded-lg px-3 text-[12px] font-semibold transition ${
                  viewMode === 'stage'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Active Stage
              </button>
              <button
                type="button"
                onClick={() => setViewMode('overview')}
                className={`h-8 rounded-lg px-3 text-[12px] font-semibold transition ${
                  viewMode === 'overview'
                    ? 'bg-[#7C3AED] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                All 6 Stages
              </button>
            </div>

            <button
              type="button"
              onClick={() => openAddTaskModal()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 text-[13px] font-bold text-white shadow-lg shadow-[#2563EB]/25 transition hover:brightness-110"
            >
              <Plus className="h-4 w-4" />
              Add Task
            </button>
          </div>
        </div>
        {saveError && (
          <p className="relative mt-3 text-[12px] text-rose-300">{saveError}</p>
        )}
      </section>

      {/* EXECUTIVE KPI DECK */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Overall Completion Ring + Counts */}
        <div className="flex flex-col gap-5 rounded-3xl border border-[#1E2C66] bg-[#08102E] p-5 sm:flex-row sm:items-center xl:col-span-5">
          <CompletionRing percent={overall.percent} />
          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#93C5FD]">
                Overall Progress
              </p>
              <p className="mt-0.5 text-[13px] text-[#CBD5E1]">
                {overall.approvedStagesCount} of {roadmap.stages.length} stages owner-approved
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-2.5">
                <div className="font-mono-tabular text-[19px] font-extrabold text-emerald-300">
                  {overall.completed}
                </div>
                <div className="text-[10.5px] font-semibold text-emerald-200/80">Completed</div>
              </div>
              <div className="rounded-xl border border-purple-500/30 bg-purple-500/10 p-2.5">
                <div className="font-mono-tabular text-[19px] font-extrabold text-purple-300">
                  {overall.inProgress}
                </div>
                <div className="text-[10.5px] font-semibold text-purple-200/80">In Progress</div>
              </div>
              <div className="rounded-xl border border-slate-500/30 bg-slate-500/10 p-2.5">
                <div className="font-mono-tabular text-[19px] font-extrabold text-slate-200">
                  {overall.incomplete}
                </div>
                <div className="text-[10.5px] font-semibold text-slate-300/80">Remaining</div>
              </div>
            </div>
          </div>
        </div>

        {/* Current Stage & Timeline Card */}
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[#1E2C66] bg-[#08102E] p-5 xl:col-span-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#A855F7]">
                <Calendar className="h-3.5 w-3.5" />
                Stage &amp; Timeline
              </p>
              <label htmlFor="roadmap-current-stage" className="sr-only">
                Current Development Stage
              </label>
              <select
                id="roadmap-current-stage"
                value={roadmap.currentStageNumber}
                onChange={(e) => {
                  const nextNum = Number(e.target.value);
                  applyRoadmapUpdate(
                    (cur) => updateRoadmapMeta(cur, { currentStageNumber: nextNum }),
                    true,
                  );
                  const found = roadmap.stages.find((s) => s.number === nextNum);
                  if (found) setSelectedStageId(found.id);
                }}
                className="mt-2 h-10 w-full rounded-xl border border-[#2B3E87] bg-[#050A20] px-3 text-[13px] font-bold text-white focus:border-[#60A5FA] focus:outline-none"
              >
                {roadmap.stages.map((s) => (
                  <option key={s.id} value={s.number}>
                    Stage {s.number}: {s.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="block">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Start Date
              </span>
              <input
                type="date"
                value={roadmap.projectStartDate}
                onChange={(e) =>
                  applyRoadmapUpdate(
                    (cur) => updateRoadmapMeta(cur, { projectStartDate: e.target.value }),
                    true,
                  )
                }
                className="mt-1 h-9 w-full rounded-lg border border-[#243470] bg-[#050A20] px-2 text-[11.5px] font-medium text-white focus:border-[#60A5FA] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Target Launch
              </span>
              <input
                type="date"
                value={roadmap.targetLaunchDate}
                onChange={(e) =>
                  applyRoadmapUpdate(
                    (cur) => updateRoadmapMeta(cur, { targetLaunchDate: e.target.value }),
                    true,
                  )
                }
                className="mt-1 h-9 w-full rounded-lg border border-[#243470] bg-[#050A20] px-2 text-[11.5px] font-medium text-white focus:border-[#60A5FA] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Actual Launch
              </span>
              <input
                type="date"
                value={roadmap.actualLaunchDate ?? ''}
                onChange={(e) =>
                  applyRoadmapUpdate(
                    (cur) => updateRoadmapMeta(cur, { actualLaunchDate: e.target.value || null }),
                    true,
                  )
                }
                className="mt-1 h-9 w-full rounded-lg border border-[#243470] bg-[#050A20] px-2 text-[11.5px] font-medium text-white focus:border-[#60A5FA] focus:outline-none"
              />
            </label>
          </div>
          <p className="text-[11px] text-[#94A3B8]">
            {overall.isPastTargetLaunch
              ? 'Past target launch date — stages remain under owner control.'
              : roadmap.actualLaunchDate
                ? `Launched ${formatShortDate(roadmap.actualLaunchDate)}.`
                : 'Stages never auto-advance when a date passes.'}
          </p>
        </div>

        {/* Development Budget Card */}
        <div className="flex flex-col justify-between gap-3 rounded-3xl border border-[#1E2C66] bg-[#08102E] p-5 xl:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#60A5FA]">
              <DollarSign className="h-3.5 w-3.5" />
              Dev Budget
            </p>
            <select
              aria-label="Budget currency"
              value={roadmap.budgetCurrency}
              onChange={(e) =>
                applyRoadmapUpdate(
                  (cur) =>
                    updateRoadmapMeta(cur, {
                      budgetCurrency: e.target.value === 'IQD' ? 'IQD' : 'USD',
                    }),
                  true,
                )
              }
              className="h-7 rounded-lg border border-[#243470] bg-[#050A20] px-2 text-[11px] font-bold text-[#CBD5E1]"
            >
              <option value="USD">USD</option>
              <option value="IQD">IQD</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Total
              </span>
              <input
                type="number"
                min={0}
                step="any"
                value={budgetTotalDraft}
                onChange={(e) => setBudgetTotalDraft(e.target.value)}
                onBlur={handleCommitBudget}
                onKeyDown={(e) => e.key === 'Enter' && handleCommitBudget()}
                className="font-mono-tabular mt-1 h-9 w-full rounded-lg border border-[#243470] bg-[#050A20] px-2.5 text-[13px] font-bold text-white focus:border-[#60A5FA] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Spent
              </span>
              <input
                type="number"
                min={0}
                step="any"
                value={budgetSpentDraft}
                onChange={(e) => setBudgetSpentDraft(e.target.value)}
                onBlur={handleCommitBudget}
                onKeyDown={(e) => e.key === 'Enter' && handleCommitBudget()}
                className="font-mono-tabular mt-1 h-9 w-full rounded-lg border border-[#243470] bg-[#050A20] px-2.5 text-[13px] font-bold text-white focus:border-[#60A5FA] focus:outline-none"
              />
            </label>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="text-[#94A3B8]">Remaining</span>
              <span
                data-testid="roadmap-remaining-budget"
                className={`font-mono-tabular font-extrabold ${
                  overall.isOverBudget ? 'text-rose-400' : 'text-emerald-300'
                }`}
              >
                {formatBudgetAmount(overall.remainingBudget, roadmap.budgetCurrency)}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  overall.isOverBudget
                    ? 'bg-rose-500'
                    : 'bg-gradient-to-r from-[#2563EB] to-[#A855F7]'
                }`}
                style={{ width: `${overall.budgetUtilizationPercent}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* CRITICAL WARNING BANNER */}
      {overall.criticalIncompleteCount > 0 && (
        <section
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-rose-500/40 bg-rose-950/35 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
            <div>
              <p className="text-[13.5px] font-bold text-rose-200">
                {overall.criticalIncompleteCount} critical{' '}
                {overall.criticalIncompleteCount === 1 ? 'task remains' : 'tasks remain'} incomplete
              </p>
              <p className="text-[12px] text-rose-200/75">
                {activeStageSummary.criticalIncomplete > 0
                  ? `${activeStageSummary.criticalIncomplete} in Stage ${activeStage.number}: ${activeStage.title}. Review before granting launch approval.`
                  : 'Complete essential quality, printing, and security checks before approving launch.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setViewMode('stage');
              setCriticalOnly((v) => !v);
            }}
            className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl border border-rose-400/50 bg-rose-500/15 px-3.5 text-[12px] font-bold text-rose-100 transition hover:bg-rose-500/25"
          >
            {criticalOnly ? 'Show All Tasks' : 'Filter Critical Tasks'}
          </button>
        </section>
      )}

      {/* 6-STAGE INTERACTIVE PIPELINE */}
      <section aria-label="Development Stages" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {roadmap.stages.map((stage, idx) => {
          const sum = overall.stageSummaries[idx];
          const isSelected = viewMode === 'stage' && stage.id === activeStage.id;
          const isCurrent = stage.number === roadmap.currentStageNumber;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => {
                setSelectedStageId(stage.id);
                setViewMode('stage');
              }}
              className={`group flex flex-col justify-between rounded-2xl border p-3.5 text-left transition ${
                isSelected
                  ? 'border-[#3B82F6] bg-gradient-to-b from-[#102058] to-[#08102E] shadow-lg shadow-[#2563EB]/20'
                  : 'border-[#1C2A5E] bg-[#08102E] hover:border-[#3B82F6]/60 hover:bg-[#0B1540]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-[11px] font-bold tracking-widest text-[#93C5FD]">
                    0{stage.number} · {stage.monthLabel.toUpperCase()}
                  </span>
                  {stage.approved ? (
                    <span className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                      Approved
                    </span>
                  ) : isCurrent ? (
                    <span className="rounded-md border border-purple-400/45 bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-bold text-purple-200">
                      Active
                    </span>
                  ) : sum.isPastTarget ? (
                    <span className="rounded-md border border-amber-400/45 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                      Delayed
                    </span>
                  ) : null}
                </div>
                <div className="mt-2 line-clamp-2 text-[13.5px] font-bold text-white">
                  {stage.title}
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#94A3B8]">
                    {sum.completed}/{sum.total} tasks
                  </span>
                  <span className="font-mono-tabular font-bold text-[#BFDBFE]">
                    {sum.percent}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      stage.approved
                        ? 'bg-emerald-400'
                        : 'bg-gradient-to-r from-[#2563EB] to-[#A855F7]'
                    }`}
                    style={{ width: `${sum.percent}%` }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* MAIN STAGE VIEW OR ALL-STAGES OVERVIEW */}
      {viewMode === 'overview' ? (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {roadmap.stages.map((stage, idx) => {
            const sum = overall.stageSummaries[idx];
            return (
              <div
                key={stage.id}
                className="flex flex-col justify-between rounded-3xl border border-[#1E2C66] bg-[#08102E] p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#93C5FD]">
                        Stage {stage.number} · {stage.monthLabel} · Target {formatShortDate(stage.targetDate)}
                      </p>
                      <h3 className="mt-1 text-[18px] font-extrabold text-white">{stage.title}</h3>
                      <p className="mt-1 text-[13px] text-[#A5B4CF]">{stage.goal}</p>
                    </div>
                    <span className="font-mono-tabular text-[22px] font-extrabold text-[#60A5FA]">
                      {sum.percent}%
                    </span>
                  </div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full ${
                        stage.approved
                          ? 'bg-emerald-400'
                          : 'bg-gradient-to-r from-[#2563EB] to-[#A855F7]'
                      }`}
                      style={{ width: `${sum.percent}%` }}
                    />
                  </div>
                  <ul className="mt-4 space-y-1.5">
                    {stage.tasks.map((task) => (
                      <li
                        key={task.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#050A20]/70 px-3 py-1.5 text-[12.5px]"
                      >
                        <span
                          className={
                            task.status === 'complete'
                              ? 'text-emerald-300 line-through opacity-80'
                              : 'text-[#E2E8F0]'
                          }
                        >
                          {task.title}
                        </span>
                        <span
                          className={`shrink-0 text-[10.5px] font-bold uppercase ${
                            task.status === 'complete'
                              ? 'text-emerald-300'
                              : task.status === 'in_progress'
                                ? 'text-purple-300'
                                : 'text-[#94A3B8]'
                          }`}
                        >
                          {task.status === 'in_progress' ? 'In Progress' : task.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#1A2756] pt-3">
                  <span className="text-[11.5px] text-[#94A3B8]">
                    {sum.criticalIncomplete > 0
                      ? `${sum.criticalIncomplete} critical incomplete`
                      : 'All critical tasks cleared'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStageId(stage.id);
                      setViewMode('stage');
                    }}
                    className="h-8 rounded-lg border border-[#3B82F6]/45 bg-[#2563EB]/15 px-3 text-[12px] font-semibold text-[#BFDBFE] hover:bg-[#2563EB]/30"
                  >
                    Manage Stage {stage.number}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      ) : (
        <section className="rounded-3xl border border-[#1E2C66] bg-[#08102E] p-5 sm:p-6">
          {/* Active Stage Header & Owner Approval */}
          <div className="flex flex-col gap-4 border-b border-[#1A2756] pb-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B82F6]/40 bg-[#2563EB]/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#93C5FD]">
                  <Layers className="h-3.5 w-3.5" />
                  Stage {activeStage.number} · {activeStage.monthLabel}
                </span>
                <span className="text-[12px] text-[#94A3B8]">
                  Target: {formatShortDate(activeStage.targetDate)}
                </span>
                {activeStage.approved && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approved {activeStage.approvedAt ? formatShortDate(activeStage.approvedAt) : ''}
                  </span>
                )}
              </div>
              <h3 className="text-[22px] font-extrabold text-white">{activeStage.title}</h3>
              <p className="text-[13.5px] text-[#CBD5E1]">
                <span className="font-semibold text-white">Goal:</span> {activeStage.goal}
              </p>
              <div className="rounded-xl border border-[#243470] bg-[#050A20] px-3.5 py-2.5 text-[12.5px] text-[#CBD5E1]">
                <span className="font-bold text-[#A855F7]">Completion Requirement:</span>{' '}
                {activeStage.completionRequirement}
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:min-w-[230px]">
              <div className="rounded-2xl border border-[#243470] bg-[#050A20] p-3.5 text-center">
                <div className="font-mono-tabular text-[26px] font-extrabold text-white">
                  {activeStageSummary.percent}%
                </div>
                <div className="text-[11px] text-[#94A3B8]">
                  {activeStageSummary.completed} of {activeStageSummary.total} tasks complete
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      activeStage.approved
                        ? 'bg-emerald-400'
                        : 'bg-gradient-to-r from-[#2563EB] to-[#A855F7]'
                    }`}
                    style={{ width: `${activeStageSummary.percent}%` }}
                  />
                </div>
              </div>

              {activeStage.approved ? (
                <button
                  type="button"
                  onClick={() => handleRevokeApproval(activeStage.id)}
                  className="h-10 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 text-[12.5px] font-bold text-amber-200 transition hover:bg-amber-500/25"
                >
                  Revoke Stage Approval
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleRequestApproveStage(activeStage.id)}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-4 text-[12.5px] font-bold text-white shadow-md shadow-[#2563EB]/25 transition hover:brightness-110"
                >
                  <Sparkles className="h-4 w-4" />
                  {activeStage.number === 6 ? 'Approve Final Launch' : `Approve Stage ${activeStage.number}`}
                </button>
              )}
            </div>
          </div>

          {/* Filter Toolbar */}
          <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1 md:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks in this stage…"
                aria-label="Search tasks in this stage"
                className="h-10 w-full rounded-xl border border-[#243470] bg-[#050A20] pl-9 pr-3 text-[13px] text-white placeholder:text-[#64748B] focus:border-[#60A5FA] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'incomplete', 'in_progress', 'complete'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`h-9 rounded-xl border px-3 text-[12px] font-semibold transition ${
                    statusFilter === status
                      ? 'border-[#3B82F6] bg-[#2563EB] text-white'
                      : 'border-[#243470] bg-[#050A20] text-[#CBD5E1] hover:border-[#3B82F6]/60'
                  }`}
                >
                  {status === 'all'
                    ? `All (${activeStage.tasks.length})`
                    : status === 'in_progress'
                      ? `In Progress (${activeStageSummary.inProgress})`
                      : status === 'complete'
                        ? `Complete (${activeStageSummary.completed})`
                        : `Incomplete (${activeStageSummary.incomplete})`}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setCriticalOnly((v) => !v)}
                className={`h-9 rounded-xl border px-3 text-[12px] font-semibold transition ${
                  criticalOnly
                    ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                    : 'border-[#243470] bg-[#050A20] text-[#CBD5E1] hover:border-rose-400/60'
                }`}
              >
                Critical Only
              </button>
              <button
                type="button"
                onClick={() => openAddTaskModal(activeStage.id)}
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#3B82F6]/50 bg-[#2563EB]/15 px-3 text-[12px] font-bold text-[#93C5FD] transition hover:bg-[#2563EB]/30"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Here
              </button>
            </div>
          </div>

          {/* Task Cards */}
          <div className="mt-4 space-y-2.5">
            {filteredTasks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#243470] bg-[#050A20]/60 p-8 text-center">
                <p className="text-[13.5px] font-semibold text-[#CBD5E1]">
                  No tasks match the current filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                    setCriticalOnly(false);
                  }}
                  className="mt-3 text-[12px] font-bold text-[#60A5FA] hover:underline"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              filteredTasks.map((task) => {
                const prio = PRIORITY_META[task.priority];
                return (
                  <article
                    key={task.id}
                    className={`flex flex-col gap-3 rounded-2xl border p-4 transition lg:flex-row lg:items-center lg:justify-between ${
                      task.status === 'complete'
                        ? 'border-emerald-500/30 bg-emerald-950/15'
                        : task.status === 'in_progress'
                          ? 'border-purple-500/40 bg-purple-950/20'
                          : 'border-[#1E2C66] bg-[#050A20] hover:border-[#2E438E]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider ${prio.badgeClass}`}
                        >
                          {prio.label}
                        </span>
                        {task.dueDate && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-[#243470] bg-[#0A1338] px-2 py-0.5 text-[10.5px] font-medium text-[#CBD5E1]">
                            <Clock className="h-3 w-3 text-[#60A5FA]" />
                            Due {formatShortDate(task.dueDate)}
                          </span>
                        )}
                      </div>
                      <h4
                        className={`text-[14px] font-bold ${
                          task.status === 'complete'
                            ? 'text-emerald-200 line-through decoration-emerald-400/70'
                            : 'text-white'
                        }`}
                      >
                        {task.title}
                      </h4>
                      {task.description && (
                        <p className="text-[12.5px] text-[#94A3B8]">{task.description}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* 3-State Status Switcher */}
                      <div
                        role="group"
                        aria-label={`Status for ${task.title}`}
                        className="inline-flex rounded-xl border border-[#243470] bg-[#08102E] p-1"
                      >
                        {(
                          [
                            { value: 'incomplete', label: 'Incomplete', icon: Circle },
                            { value: 'in_progress', label: 'In Progress', icon: Clock },
                            { value: 'complete', label: 'Complete', icon: CheckCircle2 },
                          ] as const
                        ).map((opt) => {
                          const Icon = opt.icon;
                          const active = task.status === opt.value;
                          const activeStyle =
                            opt.value === 'complete'
                              ? 'bg-emerald-600 text-white'
                              : opt.value === 'in_progress'
                                ? 'bg-[#7C3AED] text-white'
                                : 'bg-[#2563EB] text-white';
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                applyRoadmapUpdate((cur) =>
                                  setRoadmapTaskStatus(cur, activeStage.id, task.id, opt.value),
                                )
                              }
                              className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11.5px] font-semibold transition ${
                                active ? activeStyle : 'text-[#94A3B8] hover:text-white'
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        aria-label={`Edit '${task.title}'`}
                        onClick={() => openEditTaskModal(activeStage.id, task)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#243470] bg-[#08102E] text-[#CBD5E1] transition hover:border-[#60A5FA] hover:text-white"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete '${task.title}'`}
                        onClick={() => handleDeleteTask(activeStage.id, task)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#243470] bg-[#08102E] text-[#CBD5E1] transition hover:border-rose-500/70 hover:text-rose-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* NOTES & TESTER FEEDBACK LOG */}
      <section className="rounded-3xl border border-[#1E2C66] bg-[#08102E] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-[17px] font-extrabold text-white">
              <MessageSquarePlus className="h-5 w-5 text-[#A855F7]" />
              Notes &amp; Tester Feedback
            </h3>
            <p className="mt-0.5 text-[12.5px] text-[#94A3B8]">
              Record print test results, tester observations, risks, and owner launch decisions.
            </p>
          </div>
          <span className="font-mono-tabular text-[12px] font-semibold text-[#93C5FD]">
            {roadmap.notes.length} {roadmap.notes.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        <form onSubmit={handleAddNote} className="mt-4 space-y-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <label className="block">
              <span className="sr-only">Note category</span>
              <select
                value={noteCategory}
                onChange={(e) => setNoteCategory(e.target.value as RoadmapNoteCategory)}
                className="h-10 w-full rounded-xl border border-[#243470] bg-[#050A20] px-3 text-[12.5px] font-semibold text-white"
              >
                {Object.entries(NOTE_CATEGORY_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="sr-only">Linked stage</span>
              <select
                value={noteStageNumber}
                onChange={(e) => setNoteStageNumber(e.target.value ? Number(e.target.value) : '')}
                className="h-10 w-full rounded-xl border border-[#243470] bg-[#050A20] px-3 text-[12.5px] font-semibold text-white"
              >
                <option value="">All Stages (General)</option>
                {roadmap.stages.map((s) => (
                  <option key={s.id} value={s.number}>
                    Stage {s.number}: {s.title}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={!noteContent.trim()}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-4 text-[13px] font-bold text-white transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Save Note
            </button>
          </div>
          <label className="block">
            <span className="sr-only">Note content</span>
            <textarea
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              rows={2}
              placeholder="Write tester feedback, printing check observations, or development notes…"
              className="w-full rounded-xl border border-[#243470] bg-[#050A20] px-3.5 py-2.5 text-[13px] text-white placeholder:text-[#64748B] focus:border-[#60A5FA] focus:outline-none"
            />
          </label>
        </form>

        <div className="mt-4 space-y-2.5">
          {roadmap.notes.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#243470] bg-[#050A20]/50 px-4 py-5 text-center text-[12.5px] text-[#94A3B8]">
              No notes recorded yet. Add your first observation above.
            </p>
          ) : (
            roadmap.notes.map((note) => {
              const meta = NOTE_CATEGORY_META[note.category];
              return (
                <div
                  key={note.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-[#1E2C66] bg-[#050A20] p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      {note.stageNumber && (
                        <span className="text-[11px] font-semibold text-[#93C5FD]">
                          Stage {note.stageNumber}
                        </span>
                      )}
                      <span className="text-[11px] text-[#64748B]">
                        {note.author} · {formatShortDate(note.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-[13px] text-[#E2E8F0]">
                      {note.content}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete note"
                    onClick={() => {
                      applyRoadmapUpdate((cur) => deleteRoadmapNote(cur, note.id), true);
                      onToast('Note deleted.');
                    }}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#243470] text-[#94A3B8] transition hover:border-rose-500/60 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* ADD / EDIT TASK MODAL */}
      {taskModalOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={editingTaskRef ? 'Edit roadmap task' : 'Add roadmap task'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setTaskModalOpen(false);
          }}
        >
          <form
            onSubmit={handleSaveTaskModal}
            className="w-full max-w-lg space-y-4 rounded-3xl border border-[#2B3E87] bg-[#08102E] p-6 text-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[18px] font-extrabold">
                {editingTaskRef ? 'Edit Roadmap Task' : 'Add Roadmap Task'}
              </h3>
              <button
                type="button"
                aria-label="Close task modal"
                onClick={() => setTaskModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#243470] text-[#CBD5E1] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!editingTaskRef && (
              <label className="block">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#93C5FD]">
                  Stage
                </span>
                <select
                  value={formStageId}
                  onChange={(e) => setFormStageId(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-[#243470] bg-[#050A20] px-3 text-[13px] font-semibold text-white"
                >
                  {roadmap.stages.map((s) => (
                    <option key={s.id} value={s.id}>
                      Stage {s.number}: {s.title}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#93C5FD]">
                Task Title
              </span>
              <input
                type="text"
                value={formTitle}
                onChange={(e) => {
                  setFormTitle(e.target.value);
                  setFormError(null);
                }}
                placeholder="e.g., Verify XL sleeve seam alignment"
                className="mt-1 h-10 w-full rounded-xl border border-[#243470] bg-[#050A20] px-3 text-[13px] text-white placeholder:text-[#64748B] focus:border-[#60A5FA] focus:outline-none"
                autoFocus
              />
            </label>

            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#93C5FD]">
                Details / Acceptance Notes
              </span>
              <textarea
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                rows={3}
                placeholder="Optional details, checklist criteria, or links..."
                className="mt-1 w-full rounded-xl border border-[#243470] bg-[#050A20] px-3 py-2 text-[13px] text-white placeholder:text-[#64748B] focus:border-[#60A5FA] focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#93C5FD]">
                  Priority
                </span>
                <select
                  value={formPriority}
                  onChange={(e) => setFormPriority(e.target.value as RoadmapTaskPriority)}
                  className="mt-1 h-10 w-full rounded-xl border border-[#243470] bg-[#050A20] px-2.5 text-[12.5px] font-semibold text-white"
                >
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="standard">Standard</option>
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#93C5FD]">
                  Status
                </span>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as RoadmapTaskStatus)}
                  className="mt-1 h-10 w-full rounded-xl border border-[#243470] bg-[#050A20] px-2.5 text-[12.5px] font-semibold text-white"
                >
                  <option value="incomplete">Incomplete</option>
                  <option value="in_progress">In Progress</option>
                  <option value="complete">Complete</option>
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#93C5FD]">
                  Target Date
                </span>
                <input
                  type="date"
                  value={formDueDate}
                  onChange={(e) => setFormDueDate(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-[#243470] bg-[#050A20] px-2.5 text-[12px] text-white"
                />
              </label>
            </div>

            {formError && <p className="text-[12px] font-semibold text-rose-300">{formError}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTaskModalOpen(false)}
                className="h-10 rounded-xl border border-[#243470] px-4 text-[13px] font-semibold text-[#CBD5E1] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-10 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-5 text-[13px] font-bold text-white shadow-lg shadow-[#2563EB]/25 hover:brightness-110"
              >
                {editingTaskRef ? 'Save Changes' : 'Add Task'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CRITICAL WARNING CONFIRMATION FOR STAGE APPROVAL */}
      {pendingApproveStage && pendingApproveSummary && (
        <div
          className="fixed inset-0 z-[125] flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Incomplete critical tasks warning"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPendingApproveStageId(null);
          }}
        >
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-rose-500/45 bg-[#0B1130] p-6 text-white shadow-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-rose-400" />
              <div>
                <h3 className="text-[17px] font-extrabold">
                  {pendingApproveSummary.criticalIncomplete} Critical Tasks Still Incomplete
                </h3>
                <p className="mt-1 text-[13px] text-[#CBD5E1]">
                  Stage {pendingApproveStage.number} ({pendingApproveStage.title}) still has unfinished critical checks. Only approve if you are intentionally signing off as owner.
                </p>
              </div>
            </div>
            <ul className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-rose-500/25 bg-[#050A20] p-3 text-[12px] text-rose-200">
              {pendingApproveSummary.criticalIncompleteTasks.map((t) => (
                <li key={t.id}>• {t.title}</li>
              ))}
            </ul>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingApproveStageId(null)}
                className="h-10 rounded-xl border border-[#243470] px-4 text-[13px] font-semibold text-[#CBD5E1] hover:text-white"
              >
                Keep Working
              </button>
              <button
                type="button"
                onClick={handleConfirmApproveStage}
                className="h-10 rounded-xl bg-rose-600 px-4 text-[13px] font-bold text-white hover:bg-rose-500"
              >
                Approve Anyway
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
