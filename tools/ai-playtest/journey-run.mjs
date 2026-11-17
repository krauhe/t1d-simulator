import { spawn } from 'node:child_process';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: {
  output: { type: 'string' }, workers: { type: 'string', default: '4' },
  profiles: { type: 'string', default: 'p01,p02,p03,p04,p05,p06,p07' },
} });
const profiles = [...new Set(values.profiles.split(','))];
const workers = Number(values.workers);
if (!values.output || profiles.some(profile => !/^p0[1-8]$/.test(profile)) ||
    !Number.isInteger(workers) || workers < 1 || workers > 8) {
  throw new Error('Usage: node journey-run.mjs --output <new-directory> [--workers 4] [--profiles p01,p02,...]');
}
const directory = path.resolve(values.output);
await mkdir(path.dirname(directory), { recursive: true });
await mkdir(directory);
const models = ['gpt-6-luna', 'gpt-6.1-terra', 'gpt-6.1-sol'];
const cases = profiles.map((profile, index) => ({ profile, model: models[index % models.length], status: 'queued' }));
let persistence = Promise.resolve();
function checkpoint() {
  const snapshot = JSON.stringify({ updated: new Date().toISOString(), cases }, null, 2) + '\n';
  persistence = persistence.then(async () => {
    const destination = path.join(directory, 'journeys.json');
    const temporary = destination + '.tmp';
    await writeFile(temporary, snapshot);
    await rename(temporary, destination);
  });
  return persistence;
}
await checkpoint();
let stop = false;
const children = new Set();
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
  stop = true;
  for (const child of children) child.kill();
});
let next = 0;
await Promise.all(Array.from({ length: workers }, async () => {
  while (!stop && next < cases.length) {
    const entry = cases[next++];
    const output = path.join(directory, entry.profile);
    entry.status = 'running';
    await checkpoint();
    const child = spawn(process.execPath, [
      'tools/ai-playtest/runner.mjs', '--mode', 'codex', '--model', entry.model,
      '--cases', entry.profile + '-1', '--journey', '--fixed-clock', '--seconds-per-case', '1800', '--output', output,
    ], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    children.add(child);
    child.stdout.on('data', data => process.stdout.write(entry.profile + ': ' + data));
    child.stderr.on('data', data => process.stderr.write(entry.profile + ': ' + data));
    const exit = await new Promise(resolve => {
      child.once('error', () => resolve(1));
      child.once('close', code => resolve(code ?? 1));
    });
    children.delete(child);
    const run = await readFile(path.join(output, 'report.json'), 'utf8').then(JSON.parse)
      .then(report => report.runs[0]).catch(() => null);
    Object.assign(entry, {
      exit, status: run?.status ?? 'setup-error',
      reachedLevels: run?.reachedLevels ?? [], completedLevels: run?.completedLevels ?? [],
      errors: run?.errors ?? [],
    });
    if (/usage limit|quota exhausted|RESOURCE_EXHAUSTED|HTTP 429/i.test(entry.errors.join(' '))) stop = true;
    await checkpoint();
  }
}));
if (cases.some(entry => !entry.completedLevels?.includes(16))) process.exitCode = 1;
