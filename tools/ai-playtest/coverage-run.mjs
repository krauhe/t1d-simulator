import { spawn } from 'node:child_process';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: {
  output: { type: 'string' },
  levels: { type: 'string' },
  workers: { type: 'string', default: '8' },
  minimum: { type: 'string', default: '7' },
  rounds: { type: 'string', default: '3' },
} });
const models = ['gpt-6-luna', 'gpt-6.1-terra', 'gpt-6.1-sol'];
const levels = values.levels ? [...new Set(values.levels.split(',').map(Number))]
  : Array.from({ length: 16 }, (_, index) => index + 1);
const workers = Number(values.workers);
const minimum = Number(values.minimum);
const rounds = Number(values.rounds);
const inRange = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
if (!values.output || !levels.length || levels.some(n => !inRange(n, 1, 16)) ||
    !inRange(workers, 1, 12) || !inRange(minimum, 1, 8) || !inRange(rounds, 1, 4)) {
  throw new Error('Usage: node coverage-run.mjs --output <directory> [--levels 1,2] [--workers 8] [--minimum 7] [--rounds 3]');
}
const directory = path.resolve(values.output);
await mkdir(directory, { recursive: true });
const build = createHash('sha256');
for (const file of ['beginner-preview.html', 'beginner-preview.css', 'beginner-preview.js']) {
  build.update(await readFile(file));
}
const fingerprint = build.digest('hex');
const statusFile = path.join(directory, 'coverage.json');
const state = await readFile(statusFile, 'utf8').then(JSON.parse).catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return { build: fingerprint, started: new Date().toISOString(), jobs: [] };
});
if (state.build !== fingerprint) throw new Error('Preview changed: use a new output directory.');
const visited = level => new Set(state.jobs.filter(job => job.level === level && job.counted).map(job => job.profile));
let persistence = Promise.resolve();
function checkpoint(status = 'running') {
  state.status = status;
  state.updated = new Date().toISOString();
  state.coverage = Object.fromEntries(levels.map(level => [level, visited(level).size]));
  const snapshot = JSON.stringify(state, null, 2) + '\n';
  persistence = persistence.then(async () => {
    const temporary = statusFile + '.tmp';
    await writeFile(temporary, snapshot);
    await rename(temporary, statusFile);
  });
  return persistence;
}

let providerStop = false;
const consecutiveAuthFailures = new Map();
const unavailableModels = new Set();
const processes = new Set();
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
  providerStop = true;
  for (const process of processes) process.kill();
});

async function attempt(job) {
  if (unavailableModels.has(job.model)) {
    const replacement = models.find(model => !unavailableModels.has(model));
    if (!replacement) { providerStop = true; return; }
    job = { ...job, model: replacement };
  }
  const prefix = `l${String(job.level).padStart(2, '0')}-${job.profile}-r${job.round}`;
  const output = path.join(directory, prefix);
  const child = spawn(process.execPath, [
    'tools/ai-playtest/runner.mjs', '--mode', 'codex', '--model', job.model,
    '--cases', job.profile + '-1', '--start-level', String(job.level),
    '--through-level', String(job.level), '--steps', '12', '--seconds-per-case', '120',
    '--fixed-clock', '--batch', '--output', output,
  ], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  processes.add(child);
  let stderr = '';
  child.stdout.resume();
  child.stderr.on('data', data => { stderr = (stderr + data).slice(-1200); });
  const exit = await new Promise(resolve => {
    child.once('error', error => { stderr = error.message; resolve(1); });
    child.once('close', code => resolve(code ?? 1));
  });
  processes.delete(child);
  const file = path.join(output, 'report.json');
  const report = await readFile(file, 'utf8').then(JSON.parse).catch(() => null);
  const run = report?.runs?.[0];
  const failure = [...(run?.errors ?? []), stderr].join(' ').trim().slice(0, 400);
  const counted = Boolean(run?.reachedLevels?.includes(job.level) && run.meaningfulActionCount > 0);
  if (/usage limit|quota exhausted|RESOURCE_EXHAUSTED|HTTP 429/i.test(failure)) {
    providerStop = true;
  }
  if (/authentication or permission error/i.test(failure)) {
    const failures = (consecutiveAuthFailures.get(job.model) ?? 0) + 1;
    consecutiveAuthFailures.set(job.model, failures);
    if (failures >= 2) unavailableModels.add(job.model);
    if (unavailableModels.size === models.length) providerStop = true;
  } else if (counted) {
    consecutiveAuthFailures.delete(job.model);
  }
  state.jobs.push({ ...job, report: report ? path.relative(directory, file) : null, counted,
    completed: Boolean(run?.completedLevels?.includes(job.level)), status: run?.status ?? 'setup-error',
    meaningfulActions: run?.meaningfulActionCount ?? 0, interview: Boolean(run?.interview), exit, failure });
  await checkpoint();
  console.log(`${prefix} ${job.model} ${run?.status ?? 'setup-error'} | bane ${job.level}: ${visited(job.level).size}/${minimum}`);
}

await checkpoint();
for (let round = 1; round <= rounds && !providerStop; round++) {
  // At most one job for a profile per level in each round. Reserve an eighth profile until needed.
  const queue = [];
  for (let index = 0; index < 8; index++) {
    for (const level of levels) {
      const profile = `p${String((index + level - 1) % 8 + 1).padStart(2, '0')}`;
      if (index >= minimum && round === 1) continue;
      if (visited(level).has(profile) || state.jobs.some(job => job.level === level && job.profile === profile && job.round === round)) continue;
      queue.push({ level, profile, round, model: models[(index + level + round) % models.length] });
    }
  }
  let next = 0;
  await Promise.all(Array.from({ length: workers }, async () => {
    while (next < queue.length && !providerStop) {
      const job = queue[next++];
      if (visited(job.level).size < minimum) await attempt(job);
    }
  }));
  if (levels.every(level => visited(level).size >= minimum)) break;
}
const complete = levels.every(level => visited(level).size >= minimum);
await checkpoint(complete ? 'complete' : providerStop ? 'provider-stop' : 'incomplete');
if (!complete) process.exitCode = 1;
