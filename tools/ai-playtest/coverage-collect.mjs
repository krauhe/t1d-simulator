import { readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [directory, destination, target = '7', ...journeyReports] = process.argv.slice(2);
const minimum = Number(target);
if (!directory || !destination || !Number.isInteger(minimum) || minimum < 1 || minimum > 8) {
  throw new Error('Usage: node coverage-collect.mjs <coverage-run-directory> <new-report-directory> [minimum] [journey-report.json ...]');
}
const state = JSON.parse(await readFile(path.join(directory, 'coverage.json'), 'utf8'));
const references = [];
const levels = [];
for (const level of Object.keys(state.coverage).map(Number).sort((a, b) => a - b)) {
  const byProfile = new Map();
  for (const job of state.jobs.filter(item => item.level === level && item.counted)) {
    if (!/^l\d{2}-p\d{2}-r\d[/\\]report\.json$/.test(job.report) ||
        !/^p0[1-8]$/.test(job.profile)) throw new Error('Unexpected report or profile id');
    const saved = byProfile.get(job.profile);
    if (!saved || (job.completed && !saved.completed)) byProfile.set(job.profile, job);
  }
  const jobs = [...byProfile.values()];
  levels.push({
    level, profiles: jobs.map(job => job.profile).sort(),
    completedProfiles: jobs.filter(job => job.completed).map(job => job.profile).sort(),
    models: [...new Set(jobs.map(job => job.model))].sort(),
  });
  references.push(...jobs.map(job => path.join(directory, job.report)));
}
if (!references.length && !journeyReports.length) throw new Error('No counted browser runs.');
const combine = fileURLToPath(new URL('./combine-reports.mjs', import.meta.url));
const processResult = spawnSync(process.execPath, [combine, destination, ...references, ...journeyReports], { stdio: 'inherit', windowsHide: true });
if (processResult.status !== 0) throw new Error('Could not combine playtest reports.');
const reportPath = path.join(destination, 'report.json');
const report = JSON.parse(await readFile(reportPath, 'utf8'));
const journeyRuns = report.runs.filter(run => run.journey && run.startLevel === 1);
const journeyLevels = report.levels.map(level => {
  const played = journeyRuns.filter(run => run.actions?.some(action => action.level === level && action.meaningful));
  const completed = played.filter(run => run.completedLevels?.includes(level));
  return {
    level,
    profiles: [...new Set(played.map(run => run.persona.id))].sort(),
    completedProfiles: [...new Set(completed.map(run => run.persona.id))].sort(),
    models: [...new Set(played.map(run => run.model))].sort(),
  };
});
report.coverage = { minimum, levels, journeyLevels, build: state.build };
await writeFile(reportPath, JSON.stringify(report, null, 2) + '\n');
console.log(`${levels.filter(level => level.profiles.length >= minimum).length}/${levels.length} baner har mindst ${minimum} profiler.`);
