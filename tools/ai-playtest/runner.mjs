import { chromium } from '@playwright/test';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { matrix, personas10Matrix } from './personas.mjs';
import { createScripted, createVertex } from './model.mjs';
import { createCodex } from './codex.mjs';
import { createHandoff } from './handoff.mjs';
import { allowedAsset, resolveEntry, servePreview } from './serve.mjs';

const viewport = { width: 1280, height: 800 };
const journeyDepthDefault = 10;
const journeyDepthMaximum = 14;
const keys = new Set(['Tab', 'Shift+Tab', 'Enter', 'Escape', 'Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
const text = (value, limit = 1000) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const inRange = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

export function safeAction(action) {
  const { type, x, y, toX, toY, key, label, deltaY, ms } = action ?? {};
  const point = (a, b) => inRange(a, 0, 999) && inRange(b, 0, 999);
  switch (type) {
    case 'click':
      if (typeof label === 'string' && label.trim() && label.length <= 120 && !/[\u0000-\u001f]/.test(label)) {
        return { type, label: label.trim() };
      }
      return point(x, y) ? { type, x, y } : null;
    case 'drag':
      return point(x, y) && point(toX, toY) ? { type, x, y, toX, toY } : null;
    case 'key':
      return keys.has(key) ? { type, key } : null;
    case 'scroll':
      return inRange(deltaY, -1500, 1500) ? { type, deltaY } : null;
    case 'wait':
      return Number.isSafeInteger(ms) && ms >= 0 ? { type, ms: Math.min(ms, 10_000) } : null;
    case 'finish':
      return { type };
    default:
      return null;
  }
}

export function parseTarget(value) {
  const url = new URL(value);
  if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.username || url.password || !url.port) {
    throw new Error('Target must be http://127.0.0.1:<port>/<game page>.');
  }
  return url;
}

function isolatedRoute(route, target) {
  const request = route.request();
  const url = new URL(request.url());
  const allowedPage = url.pathname === target.pathname && url.search === target.search;
  const allowed = request.method() === 'GET' && url.origin === target.origin
    && (request.isNavigationRequest() ? allowedPage : allowedAsset(url.pathname, target.pathname));
  return allowed ? route.continue() : route.abort();
}

function browserOptions() {
  const executablePath = process.env.PLAYTEST_BROWSER_PATH;
  return executablePath ? { executablePath } : {};
}

async function act(page, action) {
  const absolute = (coord, dimension) => Math.round((coord / 999) * (dimension - 1));
  const x = absolute(action.x, viewport.width);
  const y = absolute(action.y, viewport.height);
  switch (action.type) {
    case 'click':
      return page.mouse.click(x, y);
    case 'drag':
      await page.mouse.move(x, y);
      await page.mouse.down();
      try {
        await page.mouse.move(absolute(action.toX, viewport.width), absolute(action.toY, viewport.height), { steps: 12 });
      } finally {
        await page.mouse.up();
      }
      return;
    case 'key':
      return page.keyboard.press(action.key);
    case 'scroll':
      return page.mouse.wheel(0, action.deltaY);
    case 'wait':
      return new Promise(resolve => setTimeout(resolve, action.ms));
  }
}

async function resolveScreenAction(page, action) {
  if (action?.type !== 'click' || !action.label) return action;
  const button = page.getByRole('button', { name: action.label, exact: true }).filter({ visible: true });
  if (await button.count() !== 1 || !await button.isEnabled()) return null;
  const box = await button.boundingBox();
  if (!box) return null;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (x < 0 || x >= viewport.width || y < 0 || y >= viewport.height) return null;
  const hit = await button.evaluate((element, point) => element.contains(document.elementFromPoint(point.x, point.y)), { x, y });
  if (!hit) return null;
  return { type: 'click', x: Math.round(x / (viewport.width - 1) * 999), y: Math.round(y / (viewport.height - 1) * 999) };
}

async function visibleLevel(page) {
  // Measurements are for the local report only. The model receives the corresponding pixels.
  const levelLabel = page.locator('[data-playtest-level]:visible, #level-number:visible, #capsuleLevelLabel:visible').first();
  if (!(await levelLabel.count())) return null;
  const label = await levelLabel.innerText({ timeout: 1500 });
  const ordinal = label.match(/\d+/);
  return ordinal ? Number(ordinal[0]) : text(label, 100) || null;
}

async function visibleCompletion(page) {
  return (await page.locator('[data-playtest-complete="1"]:visible, #feedback.result:visible').count()) > 0;
}

async function helpAtPointer(page, action) {
  if (action.type !== 'click') return false;
  return page.evaluate(({ x, y }) => {
    const element = document.elementFromPoint(x * (innerWidth - 1) / 999, y * (innerHeight - 1) / 999);
    const control = element?.closest('button,a,[role=button]');
    const label = control && [control.getAttribute('aria-label'), control.getAttribute('title'), control.innerText].join(' ');
    return !!label && /(?:hjælp|hjælp|mere info|spilguide|guide|\bhelp\b|vis bane-info)/i.test(label);
  }, action);
}

async function interactionState(page, action) {
  return page.evaluate(({ type, x, y }) => {
    const indicated = type === 'click' ? document.elementFromPoint(x * (innerWidth - 1) / 999, y * (innerHeight - 1) / 999)
      : type === 'key' ? document.activeElement : null;
    const control = indicated?.closest('button, a[href], input, select, textarea, [role=button], label');
    const actionable = control?.control ?? control;
    const mainClock = [
      document.querySelector('#dayDisplay')?.textContent,
      document.querySelector('#timeDisplay')?.textContent,
      document.querySelector('#simTime')?.textContent,
    ].filter(Boolean).join(' ');
    const clock = document.querySelector('#clock')?.textContent ?? mainClock;
    const popupText = Array.from(document.querySelectorAll('.popup-overlay'), el => el.textContent?.trim() ?? '');
    return {
      controlHit: Boolean(actionable && !actionable.matches(':disabled,[aria-disabled="true"]')),
      clock,
      state: [
        document.querySelector('#level-number')?.textContent,
        document.querySelector('#capsuleLevelLabel')?.textContent,
        document.querySelector('#cgmValue')?.textContent,
        document.querySelector('#cgmValueDisplayGraph')?.textContent,
        document.querySelector('#feedback')?.textContent,
        document.querySelector('#actions')?.textContent,
        document.querySelector('#speed')?.textContent,
        document.querySelector('#pause')?.textContent,
        ...popupText,
        ...Array.from(document.querySelectorAll('input, select'), input => [input.value, input.checked]),
      ],
    };
  }, action);
}

async function actionWasMeaningful(before, page, action) {
  if (action.type === 'click' && before.controlHit) return true;
  if (action.type === 'scroll') return false;
  const after = await interactionState(page, action);
  if (action.type === 'wait') return before.clock !== after.clock;
  return JSON.stringify(before.state) !== JSON.stringify(after.state);
}

function applyInterview(run, reply) {
  const interview = reply?.interview;
  if (interview && typeof interview === 'object') {
    run.interview = Object.fromEntries(
      ['understood', 'worked', 'confusing', 'change'].map(key => [key, text(interview[key])])
    );
  }
  if (!Array.isArray(reply?.findings)) return;
  run.findings = reply.findings.slice(0, 12).flatMap(finding => {
    if (!finding || !inRange(finding.severity, 0, 3)) return [];
    const evidence = run.screenshots.find(item => item.step === finding.step);
    if (!evidence?.seenByModel || !text(finding.title, 100)) return [];
    return [{
      step: evidence.step, screenshot: evidence.path,
      level: evidence.level ?? (text(finding.level, 100) || null), title: text(finding.title, 100),
      severity: finding.severity, observation: text(finding.observation), quote: text(finding.quote),
    }];
  });
}

function transientModelError(error) {
  if ([401, 403, 429].includes(error?.httpStatus)) return false;
  if ([408, 500, 502, 503, 504].includes(error?.httpStatus)) return true;
  if (['ECONNRESET', 'ETIMEDOUT', 'EPIPE'].includes(error?.code ?? error?.cause?.code)) return true;
  const message = error?.message ?? '';
  return /(?:Codex reported a failure|Codex exit \d+): (?:see local Codex diagnostics|network or provider error)|fetch failed/i.test(message);
}

function proposedActions(plan) {
  const actions = Array.isArray(plan?.batch) ? plan.batch.slice(0, 6) : [];
  if (!actions.length) return plan?.action ? [plan] : [];
  return actions.map((action, index) => ({ action, observation: index === 0 ? plan.observation : '' }));
}

export async function playCase(browser, driver, scenario, options) {
  const run = {
    ...scenario, model: options.model, status: 'step-limit', durationMs: 0,
    modelWaitMs: 0, modelCalls: 0, meaningfulActionCount: 0, clampedWaits: 0,
    actions: [], screenshots: [], interview: null, findings: [], reachedLevels: [], completedLevels: [], helpUses: 0,
    errors: [],
  };
  const correctionsByLevel = new Map();
  let retriedProvider = false;
  if (options.journey) run.recoveries = [];
  const started = Date.now();
  const deadline = AbortSignal.timeout(options.timeoutMs);
  const getReply = async (screenshot, step, interviewOnly, formatReminder = false) => {
    const evidence = run.screenshots.at(-1);
    if (evidence?.step === step) evidence.seenByModel = true;
    const input = {
      screenshot, step, actions: run.actions, signal: deadline, interviewOnly, formatReminder,
      batch: options.batch && !interviewOnly, journey: options.journey,
    };
    for (;;) {
      const requestedAt = Date.now();
      run.modelCalls += 1;
      try {
        return await driver(input);
      } catch (error) {
        if (!options.journey || retriedProvider || deadline.aborted || !transientModelError(error)) throw error;
        retriedProvider = true;
        run.recoveries.push({ kind: 'provider-retry', level: evidence?.level, step, message: text(error.message, 200) });
      } finally {
        run.modelWaitMs += Date.now() - requestedAt;
      }
    }
  };
  const context = await browser.newContext({
    viewport, locale: 'da-DK', serviceWorkers: 'block', acceptDownloads: false,
  });
  let phase = 'setup';
  try {
    await context.route('**/*', route => isolatedRoute(route, options.target));
    await context.routeWebSocket('**/*', socket => socket.close());
    if (options.target.pathname === '/index.html') {
      await context.addInitScript(() => {
        try { localStorage.setItem('t1d_platform', 'desktop'); } catch {}
      });
    }
    const page = await context.newPage();
    context.on('page', other => {
      if (other !== page) void other.close().catch(() => {});
    });
    page.on('dialog', dialog => void dialog.dismiss().catch(() => {}));
    page.on('pageerror', error => run.errors.push(text(error.message, 400)));
    page.setDefaultTimeout(5000);
    if (options.fixedClock) {
      const clockStart = Date.now();
      await page.clock.install({ time: clockStart });
      await page.clock.pauseAt(clockStart + 1000);
    }
    const response = await page.goto(options.target.href, {
      waitUntil: 'domcontentloaded', timeout: Math.min(options.timeoutMs, 20_000),
    });
    if (!response?.ok()) throw new Error(`Game page returned HTTP ${response?.status() ?? 'unknown'}.`);
    const folder = path.join(options.output, scenario.id);
    await mkdir(folder);
    let queued = [];
    let batches = 0;
    let activeLevel;
    let continuationAsked = false;
    if (options.journey) run.levelBatches = {};
    for (let step = 0; step <= options.steps; step += 1) {
      phase = 'browser';
      deadline.throwIfAborted();
      const level = await visibleLevel(page);
      if (options.journey && level !== null && activeLevel !== level) {
        activeLevel = level;
        queued = [];
        batches = 0;
        continuationAsked = false;
      }
      const newlyReached = level !== null && !run.reachedLevels.includes(level);
      if (newlyReached) run.reachedLevels.push(level);
      const complete = level !== null && await visibleCompletion(page);
      const newlyCompleted = complete && !run.completedLevels.includes(level);
      if (newlyCompleted) run.completedLevels.push(level);
      const file = `${String(step).padStart(3, '0')}.jpg`;
      const screenshot = await page.screenshot({ path: path.join(folder, file), type: 'jpeg', quality: 70 });
      const evidence = { step, path: `${scenario.id}/${file}`, level, complete, seenByModel: false };
      run.screenshots.push(evidence);
      if (options.journey && (newlyReached || newlyCompleted)) {
        run.durationMs = Date.now() - started;
        await options.onProgress?.(run);
      }
      const reachedEnd = complete && level === options.throughLevel;
      const offerContinuation = options.journey && complete && !reachedEnd && !continuationAsked;
      const depth = options.batchDepth ?? (options.journey ? journeyDepthDefault : 2);
      const finishedBatches = options.batch && queued.length === 0
        && batches >= depth && !offerContinuation;
      let interviewOnly = reachedEnd || step === options.steps || finishedBatches;
      phase = 'model';
      let reply;
      if (options.batch && !interviewOnly) {
        if (!queued.length) {
          if (offerContinuation) continuationAsked = true;
          else batches += 1;
          if (options.journey) {
            const stage = level ?? 'unknown';
            run.levelBatches[stage] = (run.levelBatches[stage] ?? 0) + 1;
          }
          const plan = await getReply(screenshot, step, false);
          queued = proposedActions(plan);
          if (!queued.length && plan?.action?.type === 'finish') {
            if (plan.interview) reply = plan;
          } else if (!queued.length && plan?.action) {
            queued = [plan];
          }
        }
        if (!reply) reply = queued.shift();
        if (!reply && !options.journey) {
          interviewOnly = true;
          if (options.journey) run.stopReason = 'no-action-proposed';
          reply = await getReply(screenshot, step, true);
        }
      } else {
        reply = await getReply(screenshot, step, interviewOnly);
      }
      let action = safeAction(reply?.action);
      let execution = await resolveScreenAction(page, action);
      while (options.journey && !interviewOnly && !execution && !deadline.aborted) {
        const stage = level ?? 'unknown';
        const previousCorrections = correctionsByLevel.get(stage) ?? 0;
        if (previousCorrections >= 2) break;
        correctionsByLevel.set(stage, previousCorrections + 1);
        const invalidType = text(reply?.action?.type, 30);
        run.recoveries.push({
          kind: 'action-retry', level, step, attempt: previousCorrections + 1,
          type: /^[a-z-]+$/.test(invalidType) ? invalidType : 'missing or malformed',
        });
        queued = proposedActions(await getReply(screenshot, step, false, true));
        reply = queued.shift();
        action = safeAction(reply?.action);
        execution = await resolveScreenAction(page, action);
      }
      phase = 'browser';
      if (action?.type === 'finish') {
        run.status = reachedEnd ? 'finished' : interviewOnly ? 'step-limit' : reply.status === 'blocked' ? 'blocked' : 'finished';
        applyInterview(run, reply);
        if (options.journey) {
          run.stopLevel = level;
          run.stopReason ??= reachedEnd ? 'journey-complete' : finishedBatches ? 'level-batch-limit'
            : step === options.steps ? 'journey-step-limit' : 'agent-stopped';
        }
        break;
      }
      if (interviewOnly) {
        if (reachedEnd) run.status = 'finished';
        if (options.journey) {
          run.stopLevel = level;
          run.stopReason ??= reachedEnd ? 'journey-complete' : finishedBatches ? 'level-batch-limit' : 'journey-step-limit';
        }
        break;
      }
      if (!execution) {
        const declaredType = text(reply?.action?.type, 30);
        const type = /^[a-z-]+$/.test(declaredType) ? declaredType : 'missing or malformed';
        run.errors.push(`Step ${step}: disallowed or invalid action (${type}) blocked.`);
        run.status = 'error';
        run.errorStage = 'model-action';
        if (options.journey) {
          run.stopLevel = level;
          run.stopReason = 'invalid-action';
        }
        // The rejected action never happened. Ask only for observations from the existing trace.
        if (!deadline.aborted) {
          try {
            applyInterview(run, await getReply(screenshot, step, true));
          } catch (error) {
            if (Number.isInteger(error.httpStatus)) run.httpStatus = error.httpStatus;
            run.errors.push(`After-interview unavailable: ${text(error.message, 300)}`);
          }
        }
        break;
      }
      if (action.type === 'wait' && action.ms !== reply.action.ms) run.clampedWaits += 1;
      const help = await helpAtPointer(page, execution);
      if (help) run.helpUses += 1;
      const beforeAction = await interactionState(page, execution);
      const event = {
        step, action, screenshot: evidence.path, level, help, atMs: Date.now() - started,
        observation: text(reply.observation, 250),
        controlHit: beforeAction.controlHit, meaningful: false,
      };
      run.actions.push(event);
      if (options.fixedClock) {
        if (action.type !== 'wait') await act(page, execution);
        await page.clock.runFor(200 + (action.type === 'wait' ? action.ms : 0));
      } else {
        await act(page, execution);
        await new Promise(resolve => setTimeout(resolve, 200));
      }
      event.meaningful = await actionWasMeaningful(beforeAction, page, execution);
      if (event.meaningful) run.meaningfulActionCount += 1;
    }
  } catch (error) {
    run.status = deadline.aborted ? 'timed-out' : 'error';
    run.errorStage = phase;
    if (Number.isInteger(error.httpStatus)) run.httpStatus = error.httpStatus;
    run.errors.push(text(error.message, 400));
  } finally {
    run.durationMs = Date.now() - started;
    await context.close().catch(() => {});
  }
  return run;
}

async function saveReport(folder, report) {
  const target = path.join(folder, 'report.json');
  const staged = path.join(folder, '.report.json.tmp');
  await writeFile(staged, JSON.stringify(report, null, 2) + '\n');
  await rename(staged, target);
}

async function main() {
  const { values } = parseArgs({
    options: {
      target: { type: 'string' }, serve: { type: 'boolean' },
      app: { type: 'string', default: 'preview' },
      suite: { type: 'string', default: 'default' },
      output: { type: 'string' }, mode: { type: 'string', default: 'scripted' },
      model: { type: 'string' }, cases: { type: 'string' },
      steps: { type: 'string' }, 'seconds-per-case': { type: 'string' },
      script: { type: 'string' }, 'fixed-clock': { type: 'boolean' }, help: { type: 'boolean' },
      'start-level': { type: 'string', default: '1' }, 'through-level': { type: 'string' },
      mailbox: { type: 'string' },
      batch: { type: 'boolean' },
      'batch-depth': { type: 'string' },
      journey: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log(`node tools/ai-playtest/runner.mjs --output <new directory> [--serve | --target http://127.0.0.1:8765/beginner-preview.html] [--app preview|main] [--suite default|personas10] [--mode scripted|ai|codex|handoff] [--mailbox <new directory>] [--model <model id>] [--start-level 1] [--through-level 16] [--cases p01-1,p06-1] [--steps 24] [--seconds-per-case 240] [--fixed-clock] [--batch [--batch-depth 1..3] | --journey [--batch-depth 1..${journeyDepthMaximum}]]`);
    return;
  }
  if (!values.output || !['scripted', 'ai', 'codex', 'handoff'].includes(values.mode)) throw new Error('Specify --output and a valid --mode.');
  if (!['default', 'personas10'].includes(values.suite)) throw new Error('Specify --suite default or --suite personas10.');
  const entryInfo = resolveEntry(values.app);
  const maxLevels = entryInfo.levelCount;
  if ((values.mode === 'handoff') !== Boolean(values.mailbox)) throw new Error('--mode handoff requires --mailbox.');
  if (values.target && values.serve) throw new Error('Use --serve or --target.');
  const journey = Boolean(values.journey);
  const batch = journey || Boolean(values.batch);
  const fixedClock = journey || Boolean(values['fixed-clock']);
  if (journey && (values.target || values.mode === 'handoff')) {
    throw new Error('--journey requires the built-in blind server and an automated adapter.');
  }
  const steps = Number(values.steps ?? (journey ? 200 : 24));
  const seconds = Number(values['seconds-per-case'] ?? (journey ? 1800 : 240));
  if (!inRange(steps, 1, 200) || !inRange(seconds, 5, journey ? 3600 : 1800)) {
    throw new Error('Invalid step or time limit.');
  }
  const batchDepth = batch ? Number(values['batch-depth'] ?? (journey ? journeyDepthDefault : 2)) : undefined;
  const maxDepth = journey ? journeyDepthMaximum : 3;
  if ((values['batch-depth'] !== undefined && !batch) || (batch && !inRange(batchDepth, 1, maxDepth))) {
    throw new Error(`--batch-depth requires --batch or --journey and an integer from 1 to ${maxDepth}.`);
  }
  const startLevel = Number(values['start-level']);
  const throughLevel = values['through-level'] === undefined ? (journey ? maxLevels : batch ? startLevel : undefined) : Number(values['through-level']);
  if (!inRange(startLevel, 1, maxLevels) || (throughLevel !== undefined && !inRange(throughLevel, startLevel, maxLevels))) {
    throw new Error(`Choose start/through levels between 1 and ${maxLevels}.`);
  }
  if (journey && (startLevel !== 1 || throughLevel !== maxLevels)) {
    throw new Error(`--journey starts at level 1 and continues through level ${maxLevels}.`);
  }
  if (startLevel > 1 && values.target) throw new Error('Use the built-in blind server with --start-level.');
  const activeMatrix = values.suite === 'personas10' ? personas10Matrix : matrix;
  const cases = values.cases?.split(',').map(id => id.trim());
  const scenarios = cases ? activeMatrix.filter(test => cases.includes(test.id)) : activeMatrix;
  if (!scenarios.length || (cases && scenarios.length !== cases.length)) throw new Error('Unknown or duplicate test case.');
  const script = values.script
    ? JSON.parse(await readFile(values.script, 'utf8'))
    : [{ type: 'wait', ms: 150 }, { type: 'key', key: 'Tab' }];
  if (!Array.isArray(script) || script.some(action => !safeAction(action))) throw new Error('Invalid scripted actions.');
  const model = values.model ?? (['codex', 'handoff'].includes(values.mode) ? 'gpt-6-luna' : 'gemini-3.8-flash');
  const output = path.resolve(values.output);
  await mkdir(path.dirname(output), { recursive: true });
  await mkdir(output);
  const mailbox = values.mailbox ? path.resolve(values.mailbox) : undefined;
  if (mailbox) await mkdir(mailbox);
  const adapters = { ai: createVertex, codex: createCodex, handoff: createHandoff, scripted: () => createScripted(script) };
  const tests = scenarios.map(scenario => ({
    scenario, driver: adapters[values.mode]({ model, persona: scenario.persona, caseId: scenario.id, mailbox }),
  }));
  const server = values.target ? null : await servePreview(startLevel, { app: entryInfo.app });
  const target = server?.target ?? parseTarget(values.target);
  try {
    const report = {
      schemaVersion: 1, mode: values.mode === 'scripted' ? 'scripted' : 'ai', adapter: values.mode,
      app: entryInfo.app, suite: values.suite,
      createdAt: new Date().toISOString(), target: target.href,
      isolation: values.mode === 'codex' ? 'ephemeral-codex-with-machine-user-instructions'
        : values.mode === 'handoff' ? 'operator-relay-screenshot-only' : 'direct-screenshot-input',
      levels: Array.from({ length: maxLevels }, (_, index) => index + 1), startLevel, throughLevel,
      batch, journey,
      batchDepth,
      stepsPerCase: steps, secondsPerCase: seconds, clock: fixedClock ? 'controlled' : 'real-time', runs: [],
    };
    const browser = await chromium.launch(browserOptions());
    try {
      for (const { scenario, driver } of tests) {
        const run = await playCase(browser, driver, scenario, {
          model: values.mode === 'scripted' ? 'scripted' : model,
          target, output, steps, timeoutMs: seconds * 1000, fixedClock, throughLevel, batch, batchDepth, journey,
          onProgress: journey ? current => saveReport(output, {
            ...report, runs: [...report.runs, { ...current, status: 'running' }],
          }) : undefined,
        });
        report.runs.push(run);
        await saveReport(output, report);
        console.log(`${run.id}: ${run.status}, ${run.actions.length} actions`);
        if ([401, 403, 429].includes(run.httpStatus)) {
          console.error(`Stopped remaining cases after Vertex HTTP ${run.httpStatus}.`);
          break;
        }
      }
    } finally {
      await browser.close();
    }
    if (report.runs.some(run => run.status === 'error' || run.status === 'timed-out')) process.exitCode = 1;
  } finally {
    await server?.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
