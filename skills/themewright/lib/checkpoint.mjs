// Project-local, resumable run records: <project>/.themewright/runs/<runId>/checkpoint.json
// A checkpoint records what a run claims; it is not proof. On resume, every check
// marked verified is reset to "needs re-check" until it is run again.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

export const PIPELINE = [
  'interpret', 'inspect', 'discover', 'load-specs', 'contract', 'baseline',
  'primitives', 'implement', 'integrate', 'verify', 'fix', 'report',
]
const runsDir = (projectDir) => join(projectDir, '.themewright', 'runs')
const file = (projectDir, runId) => join(runsDir(projectDir), runId, 'checkpoint.json')

export function startRun(projectDir, { request, plan, now = new Date() }) {
  const runId = now.toISOString().replace(/[:.]/g, '-')
  const cp = {
    version: 1, runId, request, plan, createdAt: now.toISOString(), updatedAt: now.toISOString(),
    steps: Object.fromEntries(PIPELINE.map((s) => [s, { status: 'pending' }])),
    decisions: [], pending: [], blockers: [], evidence: [], integrations: [], checks: [],
  }
  write(projectDir, cp)
  return cp
}

function write(projectDir, cp) {
  mkdirSync(join(runsDir(projectDir), cp.runId), { recursive: true })
  writeFileSync(file(projectDir, cp.runId), JSON.stringify(cp, null, 2) + '\n')
}

export function readRun(projectDir, runId) {
  return JSON.parse(readFileSync(file(projectDir, runId), 'utf8'))
}

/** Applies a patch: {step, status, note, decision, pending, blocker, evidence, integration, check, done:[pendingText]}. */
export function updateRun(projectDir, runId, patch, now = new Date()) {
  const cp = readRun(projectDir, runId)
  if (patch.step) {
    if (!PIPELINE.includes(patch.step)) throw new Error(`unknown step "${patch.step}" (${PIPELINE.join(', ')})`)
    cp.steps[patch.step] = { status: patch.status ?? 'done', note: patch.note ?? cp.steps[patch.step].note, at: now.toISOString() }
  }
  for (const [k, list] of [['decision', 'decisions'], ['pending', 'pending'], ['blocker', 'blockers'], ['evidence', 'evidence'], ['integration', 'integrations'], ['check', 'checks']]) {
    if (patch[k] !== undefined) cp[list].push(patch[k])
  }
  if (patch.done) cp.pending = cp.pending.filter((p) => p !== patch.done)
  cp.updatedAt = now.toISOString()
  write(projectDir, cp)
  return cp
}

export function listRuns(projectDir) {
  if (!existsSync(runsDir(projectDir))) return []
  return readdirSync(runsDir(projectDir)).filter((d) => existsSync(file(projectDir, d))).sort()
}

/** The newest run whose report step is not done, prepared for resuming. */
export function resumeRun(projectDir) {
  const open = listRuns(projectDir).map((id) => readRun(projectDir, id)).filter((cp) => cp.steps.report.status !== 'done')
  const cp = open.at(-1)
  if (!cp) return null
  const next = PIPELINE.find((s) => cp.steps[s].status !== 'done')
  return {
    runId: cp.runId,
    request: cp.request,
    plan: cp.plan,
    nextStep: next,
    done: PIPELINE.filter((s) => cp.steps[s].status === 'done'),
    pending: cp.pending,
    blockers: cp.blockers,
    decisions: cp.decisions,
    evidence: cp.evidence,
    // Earlier passing checks are claims from another session: re-run before relying on them.
    checksToRerun: cp.checks.map((c) => ({ ...c, status: 'needs re-check' })),
  }
}
