import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { browserTools, replaceBrowserReport } from './browser-mcp.mjs';
import { codexModels } from './codex.mjs';
import { matrix } from './personas.mjs';

const serverId = 'blind_browser';
const toolNames = new Set(browserTools.map(tool => tool.name));
const itemEvents = new Set(['item.started', 'item.updated', 'item.completed']);
const passiveEvents = new Set(['thread.started', 'turn.started', 'turn.completed']);
const disabledFeatures = [
  'apps', 'browser_use', 'browser_use_external', 'browser_use_full_cdp_access', 'computer_use',
  'hooks', 'image_generation', 'in_app_browser', 'memories', 'multi_agent', 'multi_agent_v2',
  'plugins', 'shell_tool', 'skill_search', 'tool_suggest', 'unified_exec', 'view_image',
];
const object = properties => ({
  type: 'object', additionalProperties: false, properties, required: Object.keys(properties),
});
const endSchema = object({
  finished: { type: 'boolean' },
  interview: object(Object.fromEntries(
    ['understood', 'worked', 'confusing', 'change'].map(name => [name, { type: 'string' }]),
  )),
  findings: {
    type: 'array',
    items: object({
      step: { type: 'integer' }, severity: { type: 'integer', enum: [0, 1, 2, 3] },
      title: { type: 'string' }, observation: { type: 'string' }, quote: { type: 'string' },
    }),
  },
});

export function browserApprovalArgs(authorized) {
  if (!authorized) {
    throw new Error('Use --allow-browser-tools after the player has authorized the six sealed browser actions.');
  }
  const base = `mcp_servers.${serverId}`;
  return [
    '-c', `${base}.enabled_tools=${JSON.stringify([...toolNames])}`,
    '-c', `${base}.default_tools_approval_mode="prompt"`,
    ...[...toolNames].flatMap(name => ['-c', `${base}.tools.${name}.approval_mode="approve"`]),
  ];
}

export function auditBrowserEvent(event) {
  if (passiveEvents.has(event?.type)) return null;
  if (!itemEvents.has(event?.type)) throw new Error('Unexpected CLI event.');
  const item = event.item;
  if (['agent_message', 'reasoning'].includes(item?.type)) return null;
  if (item?.type === 'mcp_tool_call' && item.server === serverId && toolNames.has(item.tool)) {
    return event.type === 'item.completed' ? item.tool : null;
  }
  throw new Error('Disallowed non-browser tool event.');
}

function runCodex(args, cwd, prompt, signal, audit) {
  return new Promise((resolve, reject) => {
    const binary = process.env.PLAYTEST_CODEX_PATH || 'codex';
    const child = spawn(binary, args, { cwd, signal, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let pending = '';
    let problem;
    let completed = false;
    let stderr = '';
    function accept(line) {
      if (!line.trim() || problem) return;
      try {
        const event = JSON.parse(line);
        if (event.type === 'turn.failed' || event.type === 'error') throw providerFailure(event.message ?? event.error?.message);
        const tool = auditBrowserEvent(event);
        if (tool) audit.tools.push(tool);
        if (event.type === 'turn.completed') completed = true;
      } catch (error) {
        problem = error instanceof SyntaxError ? new Error('Invalid CLI event.') : error;
        child.kill();
      }
    }
    child.on('error', error => { problem ??= error; });
    child.stdin.on('error', error => { if (error.code !== 'EPIPE') problem ??= error; });
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      pending += chunk;
      const lines = pending.split('\n');
      pending = lines.pop();
      for (const line of lines) accept(line);
      if (pending.length > 4_194_304) {
        problem ??= new Error('CLI audit buffer exceeded.');
        child.kill();
      }
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-8192); });
    child.on('close', code => {
      accept(pending);
      if (problem) return reject(problem);
      if (code !== 0 || !completed) return reject(providerFailure(stderr));
      if (/switching (?:to )?model|using (?:a )?fallback model|falling back to model/i.test(stderr)) {
        return reject(new Error('Codex reported a model substitution.'));
      }
      return resolve();
    });
    child.stdin.end(prompt);
  });
}

function providerFailure(message = '') {
  if (/quota|usage limit|\b429\b/i.test(message)) return new Error('Codex quota or usage limit.');
  if (/auth|login|permission|\b401\b|\b403\b/i.test(message)) return new Error('Codex login or permission failure.');
  if (/unsupported|unavailable|unknown model/i.test(message)) return new Error('Requested model unavailable.');
  if (/\bmcp\b/i.test(message)) return new Error('Browser MCP startup failure.');
  return new Error('Codex did not complete the browser session.');
}

function compact(value, length = 1000) {
  return typeof value === 'string' ? value.trim().slice(0, length) : '';
}

async function finishReport(output, scenario, model, result, audit, failure) {
  const reportPath = path.join(output, 'report.json');
  let report;
  try {
    report = JSON.parse(await readFile(reportPath, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    report = {
      schemaVersion: 1, mode: 'ai', adapter: 'browser-mcp',
      journey: true, startLevel: 1, throughLevel: 16,
      isolation: 'allowlisted-browser-tools-only', createdAt: new Date().toISOString(),
      levels: Array.from({ length: 16 }, (_, index) => index + 1),
      runs: [{ ...scenario, model, journey: true, actions: [], screenshots: [], reachedLevels: [], completedLevels: [], findings: [], errors: [] }],
    };
  }
  const [run] = report.runs;
  run.toolAudit = audit;
  report.globalCodexInstructionsPossible = true;
  if (failure) {
    run.status = failure.name === 'AbortError' ? 'timed-out' : 'error';
    run.errors.push(compact(failure.message, 240));
  } else {
    run.status = run.completedLevels.includes(16) ? 'finished' : 'blocked';
    if (result?.interview && typeof result.interview === 'object') {
      run.interview = Object.fromEntries(Object.keys(endSchema.properties.interview.properties).map(key => [key, compact(result.interview[key])]));
    }
    run.findings = (Array.isArray(result?.findings) ? result.findings : []).slice(0, 12).flatMap(finding => {
      const evidence = run.screenshots.find(image => image.seenByModel && image.step === finding?.step);
      if (!evidence || ![0, 1, 2, 3].includes(finding.severity) || !compact(finding.title)) return [];
      return [{
        step: evidence.step, screenshot: evidence.path, level: evidence.level, severity: finding.severity,
        title: compact(finding.title, 100), observation: compact(finding.observation), quote: compact(finding.quote),
      }];
    });
  }
  const temporary = path.join(output, '.final-report.json.tmp');
  await writeFile(temporary, JSON.stringify(report, null, 2) + '\n');
  await replaceBrowserReport(temporary, reportPath);
  return run;
}

async function main() {
  const { values } = parseArgs({ options: {
    output: { type: 'string' }, case: { type: 'string' }, model: { type: 'string' },
    'seconds-per-case': { type: 'string', default: '1800' }, 'allow-browser-tools': { type: 'boolean' },
    help: { type: 'boolean' },
  } });
  if (values.help) {
    console.log('node tools/ai-playtest/browser-mcp-run.mjs --allow-browser-tools --case p02-1 --model gpt-6.1-terra --output <new-directory> [--seconds-per-case 1800]');
    return;
  }
  const scenario = matrix.find(candidate => candidate.id === values.case);
  const seconds = Number(values['seconds-per-case']);
  if (!scenario || !values.output || !codexModels.has(values.model) || !Number.isInteger(seconds) || seconds < 5 || seconds > 3600) {
    throw new Error('Specify an available profile, Codex model, new output folder and a valid time limit.');
  }
  const approvalArgs = browserApprovalArgs(values['allow-browser-tools']);
  const output = path.resolve(values.output);
  await mkdir(path.dirname(output), { recursive: true });
  await mkdir(output);
  const tempRoot = path.resolve(os.tmpdir());
  const work = await mkdtemp(path.join(tempRoot, 't1d-blind-mcp-'));
  if (!/^t1d-blind-mcp-[\w-]+$/.test(path.relative(tempRoot, work))) throw new Error('Invalid isolated working folder.');
  const audit = { allowedServer: serverId, tools: [] };
  let result, failure;
  try {
    const answer = path.join(work, 'answer.json');
    const schema = path.join(work, 'schema.json');
    await writeFile(schema, JSON.stringify(endSchema));
    const browserServer = fileURLToPath(new URL('./browser-mcp.mjs', import.meta.url));
    const args = [
      '-a', 'never', 'exec', '--ephemeral', '--ignore-user-config', '--skip-git-repo-check',
      '--sandbox', 'read-only', '--cd', work, '--model', values.model, '--json',
      '-c', 'project_doc_max_bytes=0', '-c', 'web_search="disabled"',
      '-c', 'shell_environment_policy.inherit="none"', '-c', 'model_reasoning_effort="low"',
      ...disabledFeatures.flatMap(feature => ['--disable', feature]),
      '-c', `mcp_servers.${serverId}.command=${JSON.stringify(process.execPath)}`,
      '-c', `mcp_servers.${serverId}.args=${JSON.stringify([browserServer, '--output', output, '--case', scenario.id, '--model', values.model])}`,
      '-c', `mcp_servers.${serverId}.env_vars=["PLAYTEST_BROWSER_PATH"]`,
      '-c', `mcp_servers.${serverId}.startup_timeout_sec=35`,
      '-c', `mcp_servers.${serverId}.tool_timeout_sec=30`,
      ...approvalArgs,
      '--output-schema', schema, '--output-last-message', answer, '--', '-',
    ];
    const prompt = [
      `Du afprøver et spil som denne fiktive spiller: ${scenario.persona.label}. ${scenario.persona.description}`,
      'Brug kun blind_browser-værktøjerne. Start med screen, og se på billederne. Styr spillet selv og brug kun det, du kan se, og det, du har lært i din profil eller under spillet.',
      'Prøv at spille banerne i rækkefølge fra start. Brug Næste bane på resultatskærmen, når du vil fortsætte. Stop når spillet er gennemført, eller når du selv ville give op. Brug almindelig hjælp i spillet, hvis du ønsker det.',
      'Giv til sidst et kort efterinterview. Dine eventuelle fund skal pege på det billede, du så, via dets nummer. Angiv severity 0 for noget der virkede, 1 for tøven, 2 for gentagne problemer og 3 for noget der stoppede dig.',
    ].join('\n');
    await runCodex(args, work, prompt, AbortSignal.timeout(seconds * 1000), audit);
    result = JSON.parse(await readFile(answer, 'utf8'));
    if (!audit.tools.includes('screen')) throw new Error('No audited browser screenshot.');
  } catch (error) {
    failure = error;
  } finally {
    await rm(work, { recursive: true, force: true, maxRetries: 2, retryDelay: 100 });
  }
  const run = await finishReport(output, scenario, values.model, result, audit, failure);
  console.log(`${scenario.id} ${values.model}: ${run.status}, ${run.actions.length} audited browser inputs`);
  if (failure) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
