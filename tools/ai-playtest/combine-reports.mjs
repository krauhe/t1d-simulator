import { copyFile, mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import path from 'node:path';

const [destination, ...sourceFiles] = process.argv.slice(2);
if (!destination || sourceFiles.length === 0) {
  throw new Error('Usage: node combine-reports.mjs <new-report-directory> <report.json> ...');
}

const sources = await Promise.all(sourceFiles.map(async file => {
  const report = JSON.parse(await readFile(file, 'utf8'));
  if (report.schemaVersion !== 1 || report.mode !== 'ai' || !Array.isArray(report.runs)) {
    throw new Error(`Expected an AI playtest report: ${file}`);
  }
  return { report, folder: await realpath(path.dirname(file)) };
}));

const output = path.resolve(destination);
await mkdir(output);
const combined = {
  schemaVersion: 1,
  mode: 'ai',
  createdAt: new Date().toISOString(),
  levels: [...new Set(sources.flatMap(({ report }) => report.levels ?? []))].sort((a, b) => a - b),
  runs: [],
};

function resolveFinding(run, adapter, finding) {
  if (adapter !== 'browser-mcp' || typeof finding.quote !== 'string') return finding;
  const references = [...finding.quote.matchAll(/\bskærmbillede\s+(\d+)\b/gi)];
  if (references.length !== 1) return finding;
  const step = Number(references[0][1]);
  const frame = run.screenshots?.find(photo => photo.step === step && photo.seenByModel);
  return frame ? { ...finding, step, level: frame.level, screenshot: frame.path } : finding;
}

for (const [sourceIndex, { report, folder }] of sources.entries()) {
  for (const [runIndex, run] of report.runs.entries()) {
    const id = `k${sourceIndex + 1}-${runIndex + 1}`;
    const images = new Map();
    for (const photo of run.screenshots ?? []) {
      if (!Number.isSafeInteger(photo.step) || photo.step < 0 || typeof photo.path !== 'string' ||
          !/^[\w-]+\/[\w.-]+\.(?:jpe?g|png)$/i.test(photo.path)) {
        throw new Error(`Invalid playtest screenshot: ${photo.path}`);
      }
      const source = await realpath(path.resolve(folder, photo.path));
      const relative = path.relative(folder, source);
      if (relative.startsWith('..') || path.isAbsolute(relative) || images.has(photo.path)) {
        throw new Error(`Invalid or duplicate screenshot: ${photo.path}`);
      }
      const target = `${id}/${photo.step}${path.extname(relative)}`;
      if (images.size === 0) await mkdir(path.join(output, id));
      await copyFile(source, path.join(output, target));
      images.set(photo.path, target);
    }
    combined.runs.push({
      ...run,
      id,
      originalRunId: run.id,
      sourceReport: path.basename(folder),
      adapter: report.adapter ?? run.adapter,
      clock: report.clock,
      startLevel: run.startLevel ?? report.startLevel ?? 1,
      journey: run.journey ?? report.journey ?? false,
      screenshots: (run.screenshots ?? []).map(photo => ({ ...photo, path: images.get(photo.path) })),
      actions: (run.actions ?? []).map(action => ({ ...action, screenshot: images.get(action.screenshot) ?? null })),
      findings: (run.findings ?? []).map(finding => {
        const evidence = resolveFinding(run, report.adapter, finding);
        return { ...evidence, screenshot: images.get(evidence.screenshot) ?? null };
      }),
    });
  }
}

await writeFile(path.join(output, 'report.json'), JSON.stringify(combined, null, 2) + '\n', { flag: 'wx' });
console.log(`Samlet ${combined.runs.length} forsøg i ${output}`);
