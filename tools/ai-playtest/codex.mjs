import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { interfaceBrief, visiblePrompt } from './model.mjs';

export const codexModels = new Set(['gpt-6.1-terra', 'gpt-6-luna', 'gpt-6.1-sol']);

const disabled = [
  'apps', 'browser_use', 'browser_use_external', 'computer_use', 'hooks', 'image_generation',
  'in_app_browser', 'memories', 'multi_agent', 'multi_agent_v2', 'plugins', 'shell_tool',
  'unified_exec', 'view_image',
];

const nullable = type => ({ type: [type, 'null'] });
const object = properties => ({
  type: 'object', properties, additionalProperties: false, required: Object.keys(properties),
});
const actionSchema = object({
    type: { type: 'string', enum: ['click', 'drag', 'key', 'scroll', 'wait', 'finish'] },
    x: nullable('integer'), y: nullable('integer'), toX: nullable('integer'), toY: nullable('integer'),
    key: nullable('string'), label: nullable('string'), deltaY: nullable('integer'), ms: nullable('integer'),
});
const responseSchema = object({
  action: { anyOf: [actionSchema, { type: 'null' }] },
  batch: { type: 'array', items: actionSchema },
  observation: nullable('string'),
  status: { enum: ['finished', 'blocked', null] },
  interview: {
    anyOf: [object(Object.fromEntries(['understood', 'worked', 'confusing', 'change'].map(field => [field, { type: 'string' }]))), { type: 'null' }],
  },
  findings: {
    type: 'array',
    items: object({
      step: { type: 'integer' },
      level: nullable('string'),
      title: { type: 'string' },
      severity: { type: 'integer', enum: [0, 1, 2, 3] },
      observation: { type: 'string' },
      quote: { type: 'string' },
    }),
  },
});

const quietEvents = new Set(['thread.started', 'turn.started', 'turn.completed']);
const itemEvents = new Set(['item.started', 'item.updated', 'item.completed']);
const permittedItems = new Set(['agent_message', 'reasoning']);

export function inspectCodexEvent(line) {
  const event = JSON.parse(line);
  if (quietEvents.has(event.type)) return event;
  if (itemEvents.has(event.type) && permittedItems.has(event.item?.type)) return event;
  if (event.type === 'error' || event.type === 'turn.failed') {
    throw new Error(`Codex reported a failure: ${errorSummary(event.message ?? event.error?.message)}`);
  }
  throw new Error(`Unexpected Codex event blocked: ${event.item?.type ?? event.type ?? 'unknown'}.`);
}

function errorSummary(value) {
  // Emit only facts useful for diagnosis, with no access tokens or local trace paths.
  const message = typeof value === 'string' ? value : '';
  if (/not supported|unsupported|unknown model|model.*unavailable|does not exist/i.test(message)) return 'model unsupported or unavailable';
  if (/auth|login|unauthorized|token.*expired|\b401\b|\b403\b/i.test(message)) return 'authentication or permission error';
  if (/quota|limit|\b429\b/i.test(message)) return 'usage limit';
  if (/network|connect|timed out|websocket|\b5\d\d\b/i.test(message)) return 'network or provider error';
  return 'see local Codex diagnostics';
}

export function executeCodex(binary, args, cwd, prompt, signal) {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, { cwd, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], signal });
    let pending = '';
    let stderr = '';
    let problem;
    let completed = false;
    const fail = error => {
      problem ??= error;
      if (child.exitCode === null) child.kill();
    };
    const receive = line => {
      if (!line.trim() || problem) return;
      try {
        if (inspectCodexEvent(line).type === 'turn.completed') completed = true;
      } catch (error) {
        fail(error instanceof SyntaxError ? new Error('Codex emitted invalid JSONL.') : error);
      }
    };
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      pending += chunk;
      if (pending.length > 262_144) return fail(new Error('Codex output exceeded the audit limit.'));
      const lines = pending.split('\n');
      pending = lines.pop();
      lines.forEach(receive);
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', chunk => {
      stderr = (stderr + chunk).slice(-8192);
    });
    child.on('error', error => {
      problem ??= error;
    });
    child.stdin.on('error', error => {
      if (error.code !== 'EPIPE') fail(error);
    });
    child.on('close', code => {
      receive(pending);
      if (problem) return reject(problem);
      if (code !== 0 || !completed) return reject(new Error(`Codex exit ${code}: ${errorSummary(stderr)}.`));
      const substitutedModel = /switching (?:to )?model|using (?:a )?fallback model|falling back to model/i.test(stderr);
      if (substitutedModel) return reject(new Error('Codex reported a model substitution.'));
      return resolve();
    });
    child.stdin.end(prompt);
  });
}

export function createCodex({ model, persona }) {
  if (!codexModels.has(model)) throw new Error('Choose gpt-6.1-terra, gpt-6-luna or gpt-6.1-sol.');
  const binary = process.env.PLAYTEST_CODEX_PATH || 'codex';
  return async ({ screenshot, step, actions, signal, interviewOnly, batch, journey, formatReminder }) => {
    const tempRoot = path.resolve(os.tmpdir());
    const decisionFolder = await mkdtemp(path.join(tempRoot, 't1d-blind-decision-'));
    if (!/^t1d-blind-decision-[\w-]+$/.test(path.relative(tempRoot, decisionFolder))) {
      throw new Error('Invalid isolated decision path.');
    }
    try {
      const cwd = path.join(decisionFolder, 'session');
      const imagePath = path.join(decisionFolder, 'screen.jpg');
      const schemaPath = path.join(decisionFolder, 'response.schema.json');
      const outputPath = path.join(decisionFolder, 'response.json');
      await Promise.all([
        mkdir(cwd),
        writeFile(imagePath, screenshot),
        writeFile(schemaPath, JSON.stringify(responseSchema)),
      ]);
      const args = [
        '-a', 'never', 'exec', '--ephemeral', '--ignore-user-config', '--skip-git-repo-check',
        '--sandbox', 'read-only', '--cd', cwd, '--model', model, '--json',
        '-c', 'project_doc_max_bytes=0', '-c', 'web_search="disabled"',
        '-c', 'model_reasoning_effort="low"', '-c', 'shell_environment_policy.inherit="none"',
        ...disabled.flatMap(feature => ['--disable', feature]),
        '--output-schema', schemaPath, '--output-last-message', outputPath, '--image', imagePath, '--', '-',
      ];
      const prompt = [
        interfaceBrief,
        `Spillerprofil: ${persona.label}. ${persona.description}`,
        'Dette er en billedopgave. Undlad værktøjer, filadgang, søgninger og browsing. Svar kun med struktureret output. Brug null for irrelevante felter og [] hvis du ikke har fund.',
        visiblePrompt({ step, actions, interviewOnly, batch, journey, formatReminder }),
      ].join('\n');
      await executeCodex(binary, args, cwd, prompt, signal);
      return JSON.parse(await readFile(outputPath, 'utf8'));
    } finally {
      await rm(decisionFolder, { recursive: true, force: true, maxRetries: 2, retryDelay: 100 });
    }
  };
}
