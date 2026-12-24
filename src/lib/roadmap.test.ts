import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addRoadmapNote,
  addRoadmapTask,
  approveRoadmapStage,
  calculateOverallProgress,
  calculateStageProgress,
  createDefaultRoadmap,
  deleteRoadmapNote,
  deleteRoadmapTask,
  revokeRoadmapStageApproval,
  sanitizeRoadmapState,
  setRoadmapTaskStatus,
  updateRoadmapMeta,
  updateRoadmapTask,
} from './roadmap';

test('default roadmap has 6 stages and starts at 0% with all tasks incomplete', () => {
  const roadmap = createDefaultRoadmap('2026-12-24', '2026-12-24T00:00:00.000Z');
  assert.equal(roadmap.stages.length, 6);
  assert.equal(roadmap.currentStageNumber, 1);
  assert.equal(roadmap.projectStartDate, '2026-12-24');
  assert.equal(roadmap.targetLaunchDate, '2027-06-24');
  assert.equal(roadmap.actualLaunchDate, null);

  const summary = calculateOverallProgress(roadmap, '2026-12-24');
  assert.equal(summary.percent, 0);
  assert.equal(summary.completed, 0);
  assert.equal(summary.inProgress, 0);
  assert.equal(summary.incomplete, summary.total);
  assert.equal(summary.total, 54);
  assert.ok(summary.criticalIncompleteCount > 0);
  assert.equal(summary.approvedStagesCount, 0);
  assert.equal(summary.remainingBudget, 10000);
});

test('progress calculates strictly from completed tasks and detects incomplete critical warnings', () => {
  let roadmap = createDefaultRoadmap('2026-12-24');
  const stage1 = roadmap.stages[0];

  roadmap = setRoadmapTaskStatus(roadmap, stage1.id, stage1.tasks[0].id, 'complete', '2026-12-25T10:00:00.000Z');
  roadmap = setRoadmapTaskStatus(roadmap, stage1.id, stage1.tasks[1].id, 'in_progress', '2026-12-25T10:05:00.000Z');

  const s1 = calculateStageProgress(roadmap.stages[0], '2026-12-25');
  assert.equal(s1.completed, 1);
  assert.equal(s1.inProgress, 1);
  assert.equal(s1.incomplete, stage1.tasks.length - 2);
  assert.equal(s1.percent, Math.round((1 / stage1.tasks.length) * 100));
  assert.equal(s1.criticalIncomplete, 4);

  const overall = calculateOverallProgress(roadmap, '2026-12-25');
  assert.equal(overall.completed, 1);
  assert.equal(overall.inProgress, 1);
  assert.equal(overall.percent, Math.round((1 / 54) * 100));
});

test('passing target dates never auto-advances stages or marks tasks complete', () => {
  const roadmap = createDefaultRoadmap('2026-12-24');
  const farFuture = '2028-01-01';
  const overall = calculateOverallProgress(roadmap, farFuture);

  assert.equal(overall.currentStage.number, 1);
  assert.equal(overall.completed, 0);
  assert.equal(overall.approvedStagesCount, 0);
  assert.equal(overall.isPastTargetLaunch, true);
  assert.equal(overall.stageSummaries[0].isPastTarget, true);
});

test('explicit owner approval advances stage and revocation re-opens it', () => {
  let roadmap = createDefaultRoadmap('2026-12-24');
  roadmap = approveRoadmapStage(roadmap, 'stage_1', 'Owner', '2027-01-20T12:00:00.000Z');

  assert.equal(roadmap.stages[0].approved, true);
  assert.equal(roadmap.stages[0].approvedBy, 'Owner');
  assert.equal(roadmap.currentStageNumber, 2);
  // Approving never silently marks tasks complete
  assert.equal(calculateStageProgress(roadmap.stages[0]).completed, 0);

  roadmap = revokeRoadmapStageApproval(roadmap, 'stage_1');
  assert.equal(roadmap.stages[0].approved, false);
  assert.equal(roadmap.stages[0].approvedAt, null);

  // Stage 6 approval sets final launch sign-off
  roadmap = approveRoadmapStage(roadmap, 'stage_6', 'Owner', '2027-06-24T12:00:00.000Z');
  assert.equal(roadmap.launchApproved, true);
  roadmap = revokeRoadmapStageApproval(roadmap, 'stage_6');
  assert.equal(roadmap.launchApproved, false);
});

test('CRUD operations add, edit, and delete tasks and preserve valid counts', () => {
  let roadmap = createDefaultRoadmap('2026-12-24');
  const initialCount = roadmap.stages[0].tasks.length;

  roadmap = addRoadmapTask(roadmap, 'stage_1', {
    title: 'Inspect cotton twill specular sheen',
    description: 'Check matte fabric response under studio key light',
    priority: 'critical',
    status: 'incomplete',
    dueDate: '2027-01-10',
  });
  assert.equal(roadmap.stages[0].tasks.length, initialCount + 1);
  const created = roadmap.stages[0].tasks[initialCount];

  roadmap = updateRoadmapTask(roadmap, 'stage_1', created.id, {
    title: 'Inspect cotton twill lighting',
    status: 'complete',
    priority: 'high',
  });
  const edited = roadmap.stages[0].tasks.find((t) => t.id === created.id);
  assert.equal(edited?.title, 'Inspect cotton twill lighting');
  assert.equal(edited?.status, 'complete');
  assert.equal(edited?.priority, 'high');
  assert.ok(edited?.completedAt);

  roadmap = deleteRoadmapTask(roadmap, 'stage_1', created.id);
  assert.equal(roadmap.stages[0].tasks.length, initialCount);
});

test('budget, dates, and notes update accurately including over-budget detection', () => {
  let roadmap = createDefaultRoadmap('2026-12-24');
  roadmap = updateRoadmapMeta(roadmap, {
    budgetTotal: 5000,
    budgetSpent: 6200,
    budgetCurrency: 'USD',
    actualLaunchDate: '2027-07-02',
    currentStageNumber: 4,
  });

  const summary = calculateOverallProgress(roadmap, '2027-07-10');
  assert.equal(summary.remainingBudget, -1200);
  assert.equal(summary.isOverBudget, true);
  assert.equal(summary.budgetUtilizationPercent, 100);
  assert.equal(summary.isPastTargetLaunch, false);
  assert.equal(summary.currentStage.number, 4);

  roadmap = addRoadmapNote(roadmap, {
    content: 'Testers asked for clearer layer hide toggle.',
    category: 'feedback',
    stageNumber: 2,
    author: 'Owner',
  });
  assert.equal(roadmap.notes.length, 1);
  const noteId = roadmap.notes[0].id;
  roadmap = deleteRoadmapNote(roadmap, noteId);
  assert.equal(roadmap.notes.length, 0);
});

test('sanitizeRoadmapState safely upgrades empty or malformed payloads and preserves custom tasks', () => {
  const fromEmpty = sanitizeRoadmapState(null);
  assert.equal(fromEmpty.stages.length, 6);
  assert.equal(fromEmpty.stages[0].tasks.length, 6);

  let custom = createDefaultRoadmap('2026-12-24');
  custom = addRoadmapTask(custom, 'stage_2', { title: 'Custom keyboard shortcut support', priority: 'high' });
  custom = setRoadmapTaskStatus(custom, 'stage_2', custom.stages[1].tasks[0].id, 'complete');
  custom = addRoadmapNote(custom, { content: 'Keep print proof DPI >= 300', category: 'printing', stageNumber: 4 });

  const hydrated = sanitizeRoadmapState({
    ...custom,
    budgetSpent: -50,
    currentStageNumber: 99,
  });

  assert.equal(hydrated.budgetSpent, 0);
  assert.equal(hydrated.currentStageNumber, 6);
  assert.equal(hydrated.stages[1].tasks[0].status, 'complete');
  assert.ok(hydrated.stages[1].tasks.some((t) => t.title === 'Custom keyboard shortcut support'));
  assert.equal(hydrated.notes.length, 1);
});
