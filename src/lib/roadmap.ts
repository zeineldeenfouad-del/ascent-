export type RoadmapTaskStatus = 'incomplete' | 'in_progress' | 'complete';

export type RoadmapTaskPriority = 'critical' | 'high' | 'standard';

export type RoadmapNoteCategory =
  | 'general'
  | 'feedback'
  | 'printing'
  | 'risk'
  | 'approval';

export interface RoadmapTask {
  id: string;
  title: string;
  description: string;
  status: RoadmapTaskStatus;
  priority: RoadmapTaskPriority;
  dueDate?: string | null;
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RoadmapStage {
  id: string;
  number: number;
  title: string;
  shortTitle: string;
  goal: string;
  monthLabel: string;
  targetDate: string;
  completionRequirement: string;
  approved: boolean;
  approvedAt: string | null;
  approvedBy: string | null;
  tasks: RoadmapTask[];
}

export interface RoadmapNote {
  id: string;
  category: RoadmapNoteCategory;
  stageNumber: number | null;
  author: string;
  content: string;
  createdAt: string;
}

export interface RoadmapState {
  projectStartDate: string;
  targetLaunchDate: string;
  actualLaunchDate: string | null;
  budgetTotal: number;
  budgetSpent: number;
  budgetCurrency: 'USD' | 'IQD';
  currentStageNumber: number;
  launchApproved: boolean;
  launchApprovedAt: string | null;
  stages: RoadmapStage[];
  notes: RoadmapNote[];
  updatedAt: string;
}

export interface StageProgressSummary {
  stageId: string;
  stageNumber: number;
  total: number;
  completed: number;
  inProgress: number;
  incomplete: number;
  percent: number;
  criticalTotal: number;
  criticalIncomplete: number;
  criticalIncompleteTasks: RoadmapTask[];
  allTasksComplete: boolean;
  approved: boolean;
  isPastTarget: boolean;
}

export interface OverallProgressSummary {
  total: number;
  completed: number;
  inProgress: number;
  incomplete: number;
  percent: number;
  criticalIncompleteCount: number;
  approvedStagesCount: number;
  currentStage: RoadmapStage;
  remainingBudget: number;
  isOverBudget: boolean;
  budgetUtilizationPercent: number;
  isPastTargetLaunch: boolean;
  stageSummaries: StageProgressSummary[];
}

const VALID_STATUSES = new Set<RoadmapTaskStatus>(['incomplete', 'in_progress', 'complete']);
const VALID_PRIORITIES = new Set<RoadmapTaskPriority>(['critical', 'high', 'standard']);
const VALID_NOTE_CATEGORIES = new Set<RoadmapNoteCategory>([
  'general',
  'feedback',
  'printing',
  'risk',
  'approval',
]);

function makeTask(
  id: string,
  title: string,
  priority: RoadmapTaskPriority,
  nowIso: string,
  description = '',
): RoadmapTask {
  return {
    id,
    title,
    description,
    status: 'incomplete',
    priority,
    dueDate: null,
    completedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function isoDateOnly(raw: unknown, fallback: string | null): string | null {
  if (raw === null || raw === '') return null;
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return fallback;
  return trimmed;
}

function addMonthsIso(dateIso: string, months: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + months, d));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export const DEFAULT_PROJECT_START_DATE = '2026-12-24';

export function createDefaultRoadmap(
  startDate = DEFAULT_PROJECT_START_DATE,
  nowIso = new Date().toISOString(),
): RoadmapState {
  const safeStart = isoDateOnly(startDate, DEFAULT_PROJECT_START_DATE) ?? DEFAULT_PROJECT_START_DATE;

  const stages: RoadmapStage[] = [
    {
      id: 'stage_1',
      number: 1,
      title: '3D Design Quality',
      shortTitle: '3D Quality',
      goal: 'Make the clothing look realistic and professional.',
      monthLabel: 'Month 1',
      targetDate: addMonthsIso(safeStart, 1),
      completionRequirement:
        'The owner approves the clothing models and real testers are satisfied with the visual quality.',
      approved: false,
      approvedAt: null,
      approvedBy: null,
      tasks: [
        makeTask('s1_models', 'Improve all clothing 3D models.', 'critical', nowIso),
        makeTask('s1_textures', 'Improve fabric textures, stitching, folds and lighting.', 'critical', nowIso),
        makeTask('s1_views', 'Improve front, back and side views.', 'high', nowIso),
        makeTask('s1_colors', 'Make clothing colors look realistic.', 'critical', nowIso),
        makeTask('s1_audit', 'Check every clothing model individually.', 'critical', nowIso),
        makeTask('s1_accuracy', 'Ensure the 3D preview accurately represents the finished product.', 'critical', nowIso),
      ],
    },
    {
      id: 'stage_2',
      number: 2,
      title: 'Design Editor Experience',
      shortTitle: 'Editor UX',
      goal: 'Make designing clothing simple for everyone.',
      monthLabel: 'Month 2',
      targetDate: addMonthsIso(safeStart, 2),
      completionRequirement:
        'New users can create a design without needing someone to explain every step.',
      approved: false,
      approvedAt: null,
      approvedBy: null,
      tasks: [
        makeTask('s2_ui', 'Improve the design editor interface.', 'critical', nowIso),
        makeTask('s2_layers', 'Add unlimited practical design layers, subject to performance limits.', 'high', nowIso),
        makeTask('s2_layer_ops', 'Add, delete, duplicate, hide and reorder layers.', 'critical', nowIso),
        makeTask('s2_transform', 'Allow customers to move, resize and rotate designs.', 'critical', nowIso),
        makeTask('s2_precision', 'Allow precise design placement.', 'high', nowIso),
        makeTask('s2_front_back', 'Improve front and back customization.', 'critical', nowIso),
        makeTask('s2_fewer_clicks', 'Make adding designs easier with fewer clicks.', 'high', nowIso),
        makeTask('s2_undo_redo', 'Add undo and redo.', 'critical', nowIso),
        makeTask('s2_autosave', 'Add autosave.', 'critical', nowIso),
        makeTask('s2_persist', 'Prevent designs from disappearing.', 'critical', nowIso),
        makeTask('s2_responsive', 'Make the editor responsive on mobile and desktop.', 'critical', nowIso),
      ],
    },
    {
      id: 'stage_3',
      number: 3,
      title: 'App Quality and Bug Fixing',
      shortTitle: 'QA & Fixes',
      goal: 'Make the whole app reliable.',
      monthLabel: 'Month 3',
      targetDate: addMonthsIso(safeStart, 3),
      completionRequirement: 'No critical bugs remain in the main customer journey.',
      approved: false,
      approvedAt: null,
      approvedBy: null,
      tasks: [
        makeTask('s3_buttons', 'Test every button and menu.', 'high', nowIso),
        makeTask('s3_crashes', 'Fix crashes and loading problems.', 'critical', nowIso),
        makeTask('s3_previews', 'Fix broken product previews.', 'critical', nowIso),
        makeTask('s3_checkout', 'Fix cart and checkout problems.', 'critical', nowIso),
        makeTask('s3_accounts', 'Check customer accounts and login.', 'critical', nowIso),
        makeTask('s3_designs', 'Check saved designs.', 'critical', nowIso),
        makeTask('s3_orders', 'Check order information.', 'critical', nowIso),
        makeTask('s3_screens', 'Test different screen sizes.', 'high', nowIso),
        makeTask('s3_speed', 'Improve loading speed.', 'high', nowIso),
      ],
    },
    {
      id: 'stage_4',
      number: 4,
      title: 'Printing and Order Testing',
      shortTitle: 'Print Test',
      goal: 'Make sure the digital design can become a real product.',
      monthLabel: 'Month 4',
      targetDate: addMonthsIso(safeStart, 4),
      completionRequirement: "Test products meet ASCENT SHOP's quality standards.",
      approved: false,
      approvedAt: null,
      approvedBy: null,
      tasks: [
        makeTask('s4_sizes', 'Test small, medium, large, XL and 2XL prints.', 'critical', nowIso),
        makeTask('s4_placement', 'Confirm print placement and dimensions.', 'critical', nowIso),
        makeTask('s4_compare', 'Compare the digital preview with the physical printed shirt.', 'critical', nowIso),
        makeTask('s4_fabric', 'Check fabric quality.', 'high', nowIso),
        makeTask('s4_durability', 'Check print durability and color accuracy.', 'critical', nowIso),
        makeTask('s4_packaging', 'Test packaging.', 'standard', nowIso),
        makeTask('s4_prod_cost', 'Calculate actual production costs.', 'critical', nowIso),
        makeTask('s4_ship_cost', 'Calculate shipping costs to customers.', 'high', nowIso),
        makeTask('s4_order_flow', 'Test the complete order process.', 'critical', nowIso),
      ],
    },
    {
      id: 'stage_5',
      number: 5,
      title: 'Customer Testing',
      shortTitle: 'User Tests',
      goal: 'Collect feedback from real people.',
      monthLabel: 'Month 5',
      targetDate: addMonthsIso(safeStart, 5),
      completionRequirement:
        'The owner reviews the feedback and approves the customer experience.',
      approved: false,
      approvedAt: null,
      approvedBy: null,
      tasks: [
        makeTask('s5_invite', 'Invite new testers.', 'high', nowIso),
        makeTask('s5_independent', 'Ask them to create a design independently.', 'critical', nowIso),
        makeTask('s5_ease', 'Ask whether the editor is easy to use.', 'high', nowIso),
        makeTask('s5_realism', 'Ask whether the 3D models look realistic.', 'critical', nowIso),
        makeTask('s5_prices', 'Ask whether they understand the prices.', 'high', nowIso),
        makeTask('s5_buy', 'Ask whether they would purchase the finished product.', 'high', nowIso),
        makeTask('s5_record', 'Record complaints and suggestions.', 'standard', nowIso),
        makeTask('s5_fix', 'Fix the most important problems.', 'critical', nowIso),
        makeTask('s5_retest', 'Repeat testing after improvements.', 'critical', nowIso),
      ],
    },
    {
      id: 'stage_6',
      number: 6,
      title: 'Final Launch Preparation',
      shortTitle: 'Launch',
      goal: 'Prepare ASCENT SHOP for public advertising.',
      monthLabel: 'Month 6',
      targetDate: addMonthsIso(safeStart, 6),
      completionRequirement: 'Owner gives final launch approval.',
      approved: false,
      approvedAt: null,
      approvedBy: null,
      tasks: [
        makeTask('s6_qa', 'Final quality inspection.', 'critical', nowIso),
        makeTask('s6_stock', 'Confirm product availability.', 'critical', nowIso),
        makeTask('s6_fulfillment', 'Confirm printing and delivery arrangements.', 'critical', nowIso),
        makeTask('s6_margins', 'Verify pricing and profit calculations.', 'critical', nowIso),
        makeTask('s6_checkout_notif', 'Test checkout and order notifications.', 'critical', nowIso),
        makeTask('s6_security', 'Review privacy and security.', 'critical', nowIso),
        makeTask('s6_media', 'Prepare promotional images and videos.', 'high', nowIso),
        makeTask('s6_support', 'Prepare customer support.', 'high', nowIso),
        makeTask('s6_ads_budget', 'Create an advertising budget.', 'standard', nowIso),
        makeTask('s6_approve', 'Approve the launch only when all essential checks pass.', 'critical', nowIso),
      ],
    },
  ];

  return {
    projectStartDate: safeStart,
    targetLaunchDate: addMonthsIso(safeStart, 6),
    actualLaunchDate: null,
    budgetTotal: 10000,
    budgetSpent: 0,
    budgetCurrency: 'USD',
    currentStageNumber: 1,
    launchApproved: false,
    launchApprovedAt: null,
    stages,
    notes: [],
    updatedAt: nowIso,
  };
}

export function calculateStageProgress(
  stage: RoadmapStage,
  todayIso = new Date().toISOString().slice(0, 10),
): StageProgressSummary {
  const total = stage.tasks.length;
  let completed = 0;
  let inProgress = 0;
  let criticalTotal = 0;
  const criticalIncompleteTasks: RoadmapTask[] = [];

  for (const task of stage.tasks) {
    if (task.status === 'complete') completed += 1;
    else if (task.status === 'in_progress') inProgress += 1;

    if (task.priority === 'critical') {
      criticalTotal += 1;
      if (task.status !== 'complete') {
        criticalIncompleteTasks.push(task);
      }
    }
  }

  const incomplete = total - completed - inProgress;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  const allTasksComplete = total > 0 && completed === total;
  const isPastTarget = Boolean(stage.targetDate) && !stage.approved && todayIso > stage.targetDate;

  return {
    stageId: stage.id,
    stageNumber: stage.number,
    total,
    completed,
    inProgress,
    incomplete,
    percent,
    criticalTotal,
    criticalIncomplete: criticalIncompleteTasks.length,
    criticalIncompleteTasks,
    allTasksComplete,
    approved: stage.approved,
    isPastTarget,
  };
}

export function calculateOverallProgress(
  roadmap: RoadmapState,
  todayIso = new Date().toISOString().slice(0, 10),
): OverallProgressSummary {
  const stageSummaries = roadmap.stages.map((stage) => calculateStageProgress(stage, todayIso));
  const total = stageSummaries.reduce((sum, s) => sum + s.total, 0);
  const completed = stageSummaries.reduce((sum, s) => sum + s.completed, 0);
  const inProgress = stageSummaries.reduce((sum, s) => sum + s.inProgress, 0);
  const incomplete = total - completed - inProgress;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  const criticalIncompleteCount = stageSummaries.reduce((sum, s) => sum + s.criticalIncomplete, 0);
  const approvedStagesCount = stageSummaries.filter((s) => s.approved).length;
  const currentStage =
    roadmap.stages.find((s) => s.number === roadmap.currentStageNumber) ?? roadmap.stages[0];

  const remainingBudget = roadmap.budgetTotal - roadmap.budgetSpent;
  const isOverBudget = roadmap.budgetSpent > roadmap.budgetTotal;
  const budgetUtilizationPercent =
    roadmap.budgetTotal <= 0
      ? roadmap.budgetSpent > 0
        ? 100
        : 0
      : Math.min(100, Math.round((roadmap.budgetSpent / roadmap.budgetTotal) * 100));

  const isPastTargetLaunch =
    !roadmap.actualLaunchDate &&
    Boolean(roadmap.targetLaunchDate) &&
    todayIso > roadmap.targetLaunchDate;

  return {
    total,
    completed,
    inProgress,
    incomplete,
    percent,
    criticalIncompleteCount,
    approvedStagesCount,
    currentStage,
    remainingBudget,
    isOverBudget,
    budgetUtilizationPercent,
    isPastTargetLaunch,
    stageSummaries,
  };
}

export function setRoadmapTaskStatus(
  roadmap: RoadmapState,
  stageId: string,
  taskId: string,
  status: RoadmapTaskStatus,
  nowIso = new Date().toISOString(),
): RoadmapState {
  return {
    ...roadmap,
    updatedAt: nowIso,
    stages: roadmap.stages.map((stage) => {
      if (stage.id !== stageId) return stage;
      return {
        ...stage,
        tasks: stage.tasks.map((task) => {
          if (task.id !== taskId) return task;
          return {
            ...task,
            status,
            completedAt: status === 'complete' ? nowIso : null,
            updatedAt: nowIso,
          };
        }),
      };
    }),
  };
}

export function addRoadmapTask(
  roadmap: RoadmapState,
  stageId: string,
  input: {
    title: string;
    description?: string;
    priority?: RoadmapTaskPriority;
    status?: RoadmapTaskStatus;
    dueDate?: string | null;
  },
  nowIso = new Date().toISOString(),
): RoadmapState {
  const title = input.title.trim().slice(0, 180);
  if (!title) return roadmap;
  const status: RoadmapTaskStatus =
    input.status && VALID_STATUSES.has(input.status) ? input.status : 'incomplete';
  const priority: RoadmapTaskPriority =
    input.priority && VALID_PRIORITIES.has(input.priority) ? input.priority : 'standard';

  const nextTask: RoadmapTask = {
    id: makeId('task'),
    title,
    description: (input.description ?? '').trim().slice(0, 500),
    status,
    priority,
    dueDate: isoDateOnly(input.dueDate ?? null, null),
    completedAt: status === 'complete' ? nowIso : null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ...roadmap,
    updatedAt: nowIso,
    stages: roadmap.stages.map((stage) =>
      stage.id === stageId ? { ...stage, tasks: [...stage.tasks, nextTask] } : stage,
    ),
  };
}

export function updateRoadmapTask(
  roadmap: RoadmapState,
  stageId: string,
  taskId: string,
  patch: Partial<Pick<RoadmapTask, 'title' | 'description' | 'priority' | 'status' | 'dueDate'>>,
  nowIso = new Date().toISOString(),
): RoadmapState {
  return {
    ...roadmap,
    updatedAt: nowIso,
    stages: roadmap.stages.map((stage) => {
      if (stage.id !== stageId) return stage;
      return {
        ...stage,
        tasks: stage.tasks.map((task) => {
          if (task.id !== taskId) return task;
          const nextTitle =
            typeof patch.title === 'string' && patch.title.trim()
              ? patch.title.trim().slice(0, 180)
              : task.title;
          const nextStatus =
            patch.status && VALID_STATUSES.has(patch.status) ? patch.status : task.status;
          const nextPriority =
            patch.priority && VALID_PRIORITIES.has(patch.priority) ? patch.priority : task.priority;
          return {
            ...task,
            title: nextTitle,
            description:
              typeof patch.description === 'string'
                ? patch.description.trim().slice(0, 500)
                : task.description,
            priority: nextPriority,
            status: nextStatus,
            dueDate: patch.dueDate !== undefined ? isoDateOnly(patch.dueDate, null) : task.dueDate,
            completedAt:
              nextStatus === 'complete'
                ? task.completedAt || nowIso
                : null,
            updatedAt: nowIso,
          };
        }),
      };
    }),
  };
}

export function deleteRoadmapTask(
  roadmap: RoadmapState,
  stageId: string,
  taskId: string,
  nowIso = new Date().toISOString(),
): RoadmapState {
  return {
    ...roadmap,
    updatedAt: nowIso,
    stages: roadmap.stages.map((stage) =>
      stage.id === stageId
        ? { ...stage, tasks: stage.tasks.filter((task) => task.id !== taskId) }
        : stage,
    ),
  };
}

/**
 * Explicit owner-only stage approval.
 * Never auto-advances on date passage or task counts alone.
 */
export function approveRoadmapStage(
  roadmap: RoadmapState,
  stageId: string,
  approver = 'Owner',
  nowIso = new Date().toISOString(),
): RoadmapState {
  const stage = roadmap.stages.find((s) => s.id === stageId);
  if (!stage) return roadmap;

  const isFinalStage = stage.number === roadmap.stages.length;
  const nextStageNumber =
    !isFinalStage && roadmap.currentStageNumber === stage.number
      ? Math.min(roadmap.stages.length, stage.number + 1)
      : roadmap.currentStageNumber;

  return {
    ...roadmap,
    currentStageNumber: nextStageNumber,
    launchApproved: isFinalStage ? true : roadmap.launchApproved,
    launchApprovedAt: isFinalStage ? nowIso : roadmap.launchApprovedAt,
    updatedAt: nowIso,
    stages: roadmap.stages.map((s) =>
      s.id === stageId
        ? {
            ...s,
            approved: true,
            approvedAt: nowIso,
            approvedBy: approver.slice(0, 80) || 'Owner',
          }
        : s,
    ),
  };
}

export function revokeRoadmapStageApproval(
  roadmap: RoadmapState,
  stageId: string,
  nowIso = new Date().toISOString(),
): RoadmapState {
  const stage = roadmap.stages.find((s) => s.id === stageId);
  if (!stage) return roadmap;
  const isFinalStage = stage.number === roadmap.stages.length;

  return {
    ...roadmap,
    launchApproved: isFinalStage ? false : roadmap.launchApproved,
    launchApprovedAt: isFinalStage ? null : roadmap.launchApprovedAt,
    updatedAt: nowIso,
    stages: roadmap.stages.map((s) =>
      s.id === stageId ? { ...s, approved: false, approvedAt: null, approvedBy: null } : s,
    ),
  };
}

export function updateRoadmapMeta(
  roadmap: RoadmapState,
  patch: Partial<
    Pick<
      RoadmapState,
      | 'projectStartDate'
      | 'targetLaunchDate'
      | 'actualLaunchDate'
      | 'budgetTotal'
      | 'budgetSpent'
      | 'budgetCurrency'
      | 'currentStageNumber'
    >
  >,
  nowIso = new Date().toISOString(),
): RoadmapState {
  const nextStart =
    patch.projectStartDate !== undefined
      ? (isoDateOnly(patch.projectStartDate, roadmap.projectStartDate) ?? roadmap.projectStartDate)
      : roadmap.projectStartDate;
  const nextTarget =
    patch.targetLaunchDate !== undefined
      ? (isoDateOnly(patch.targetLaunchDate, roadmap.targetLaunchDate) ?? roadmap.targetLaunchDate)
      : roadmap.targetLaunchDate;
  const nextActual =
    patch.actualLaunchDate !== undefined
      ? isoDateOnly(patch.actualLaunchDate, null)
      : roadmap.actualLaunchDate;

  const budgetTotal =
    typeof patch.budgetTotal === 'number' && Number.isFinite(patch.budgetTotal)
      ? Math.max(0, Math.round(patch.budgetTotal * 100) / 100)
      : roadmap.budgetTotal;
  const budgetSpent =
    typeof patch.budgetSpent === 'number' && Number.isFinite(patch.budgetSpent)
      ? Math.max(0, Math.round(patch.budgetSpent * 100) / 100)
      : roadmap.budgetSpent;

  const budgetCurrency: 'USD' | 'IQD' =
    patch.budgetCurrency === 'IQD' || patch.budgetCurrency === 'USD'
      ? patch.budgetCurrency
      : roadmap.budgetCurrency;

  const currentStageNumber =
    typeof patch.currentStageNumber === 'number' && Number.isInteger(patch.currentStageNumber)
      ? Math.max(1, Math.min(roadmap.stages.length, patch.currentStageNumber))
      : roadmap.currentStageNumber;

  return {
    ...roadmap,
    projectStartDate: nextStart,
    targetLaunchDate: nextTarget,
    actualLaunchDate: nextActual,
    budgetTotal,
    budgetSpent,
    budgetCurrency,
    currentStageNumber,
    updatedAt: nowIso,
  };
}

export function addRoadmapNote(
  roadmap: RoadmapState,
  input: {
    content: string;
    category?: RoadmapNoteCategory;
    stageNumber?: number | null;
    author?: string;
  },
  nowIso = new Date().toISOString(),
): RoadmapState {
  const content = input.content.trim().slice(0, 1200);
  if (!content) return roadmap;
  const category: RoadmapNoteCategory =
    input.category && VALID_NOTE_CATEGORIES.has(input.category) ? input.category : 'general';
  const stageNumber =
    typeof input.stageNumber === 'number' &&
    input.stageNumber >= 1 &&
    input.stageNumber <= roadmap.stages.length
      ? input.stageNumber
      : null;

  const note: RoadmapNote = {
    id: makeId('note'),
    category,
    stageNumber,
    author: (input.author ?? 'Owner').trim().slice(0, 80) || 'Owner',
    content,
    createdAt: nowIso,
  };

  return {
    ...roadmap,
    updatedAt: nowIso,
    notes: [note, ...roadmap.notes].slice(0, 300),
  };
}

export function deleteRoadmapNote(
  roadmap: RoadmapState,
  noteId: string,
  nowIso = new Date().toISOString(),
): RoadmapState {
  return {
    ...roadmap,
    updatedAt: nowIso,
    notes: roadmap.notes.filter((note) => note.id !== noteId),
  };
}

function sanitizeTask(raw: unknown, nowIso: string): RoadmapTask | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 80) : '';
  const title = typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim().slice(0, 180) : '';
  if (!id || !title) return null;
  const status = VALID_STATUSES.has(obj.status as RoadmapTaskStatus)
    ? (obj.status as RoadmapTaskStatus)
    : 'incomplete';
  const priority = VALID_PRIORITIES.has(obj.priority as RoadmapTaskPriority)
    ? (obj.priority as RoadmapTaskPriority)
    : 'standard';
  return {
    id,
    title,
    description: typeof obj.description === 'string' ? obj.description.trim().slice(0, 500) : '',
    status,
    priority,
    dueDate: isoDateOnly(obj.dueDate, null),
    completedAt: status === 'complete' && typeof obj.completedAt === 'string' ? obj.completedAt : null,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : nowIso,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : nowIso,
  };
}

function sanitizeNote(raw: unknown, maxStages: number, nowIso: string): RoadmapNote | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 80) : '';
  const content = typeof obj.content === 'string' && obj.content.trim() ? obj.content.trim().slice(0, 1200) : '';
  if (!id || !content) return null;
  const category = VALID_NOTE_CATEGORIES.has(obj.category as RoadmapNoteCategory)
    ? (obj.category as RoadmapNoteCategory)
    : 'general';
  const stageNumber =
    typeof obj.stageNumber === 'number' && obj.stageNumber >= 1 && obj.stageNumber <= maxStages
      ? obj.stageNumber
      : null;
  return {
    id,
    category,
    stageNumber,
    author: typeof obj.author === 'string' && obj.author.trim() ? obj.author.trim().slice(0, 80) : 'Owner',
    content,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : nowIso,
  };
}

/**
 * Safely hydrates a saved roadmap snapshot while preserving all owner customizations.
 * Never marks tasks complete automatically and never auto-advances stages.
 */
export function sanitizeRoadmapState(raw: unknown, nowIso = new Date().toISOString()): RoadmapState {
  const base = createDefaultRoadmap(DEFAULT_PROJECT_START_DATE, nowIso);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const rawStages = Array.isArray(obj.stages) ? obj.stages : [];
  const stages = base.stages.map((defStage) => {
    const found = rawStages.find(
      (s) => s && typeof s === 'object' && ((s as Record<string, unknown>).id === defStage.id || (s as Record<string, unknown>).number === defStage.number),
    ) as Record<string, unknown> | undefined;
    if (!found) return defStage;

    const seenIds = new Set<string>();
    const rawTasks = Array.isArray(found.tasks) ? found.tasks : null;
    const tasks = rawTasks
      ? rawTasks
          .map((t) => sanitizeTask(t, nowIso))
          .filter((t): t is RoadmapTask => {
            if (!t || seenIds.has(t.id)) return false;
            seenIds.add(t.id);
            return true;
          })
      : defStage.tasks;

    return {
      ...defStage,
      targetDate: isoDateOnly(found.targetDate, defStage.targetDate) ?? defStage.targetDate,
      approved: Boolean(found.approved),
      approvedAt: found.approved && typeof found.approvedAt === 'string' ? found.approvedAt : null,
      approvedBy:
        found.approved && typeof found.approvedBy === 'string'
          ? found.approvedBy.slice(0, 80)
          : null,
      tasks,
    };
  });

  const notes = Array.isArray(obj.notes)
    ? obj.notes
        .map((n) => sanitizeNote(n, stages.length, nowIso))
        .filter((n): n is RoadmapNote => Boolean(n))
        .slice(0, 300)
    : [];

  const budgetTotal =
    typeof obj.budgetTotal === 'number' && Number.isFinite(obj.budgetTotal)
      ? Math.max(0, Math.round(obj.budgetTotal * 100) / 100)
      : base.budgetTotal;
  const budgetSpent =
    typeof obj.budgetSpent === 'number' && Number.isFinite(obj.budgetSpent)
      ? Math.max(0, Math.round(obj.budgetSpent * 100) / 100)
      : base.budgetSpent;

  const currentStageNumber =
    typeof obj.currentStageNumber === 'number' && Number.isInteger(obj.currentStageNumber)
      ? Math.max(1, Math.min(stages.length, obj.currentStageNumber))
      : base.currentStageNumber;

  return {
    projectStartDate: isoDateOnly(obj.projectStartDate, base.projectStartDate) ?? base.projectStartDate,
    targetLaunchDate: isoDateOnly(obj.targetLaunchDate, base.targetLaunchDate) ?? base.targetLaunchDate,
    actualLaunchDate: isoDateOnly(obj.actualLaunchDate, null),
    budgetTotal,
    budgetSpent,
    budgetCurrency: obj.budgetCurrency === 'IQD' ? 'IQD' : 'USD',
    currentStageNumber,
    launchApproved: Boolean(obj.launchApproved),
    launchApprovedAt:
      obj.launchApproved && typeof obj.launchApprovedAt === 'string' ? obj.launchApprovedAt : null,
    stages,
    notes,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : nowIso,
  };
}
