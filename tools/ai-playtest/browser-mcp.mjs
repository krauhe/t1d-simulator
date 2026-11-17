import { chromium } from '@playwright/test';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import { matrix } from './personas.mjs';
import { safeAction } from './runner.mjs';
import { allowedAsset, servePreview } from './serve.mjs';

const viewport = { width: 1280, height: 800 };
const coordinate = { type: 'integer', minimum: 0, maximum: 999 };
const key = { type: 'string', enum: ['Tab', 'Shift+Tab', 'Enter', 'Escape', 'Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] };
const tool = (name, description, properties, required = Object.keys(properties)) => ({
  name, description, inputSchema: { type: 'object', properties, required, additionalProperties: false },
});
export const browserTools = [
  tool('screen', 'Se det aktuelle skærmbillede fra spillet.', {}),
  tool('click', 'Klik på en synlig knap med dens nøjagtige tekst eller med x/y på en skala fra 0 til 999 langs hver akse. Knapteksten Næste bane kan angives uden pil. Du får et nyt skærmbillede.', { label: { type: 'string', maxLength: 120 }, x: coordinate, y: coordinate }, []),
  tool('key', 'Tryk en tilladt tast i spillet og se resultatet.', { key }),
  tool('scroll', 'Rul lodret i spillet. Du får et nyt skærmbillede.', { deltaY: { type: 'integer', minimum: -1500, maximum: 1500 } }),
  tool('drag', 'Træk i spillet fra (x,y) til (toX,toY). Alle koordinater er 0 til 999.', { x: coordinate, y: coordinate, toX: coordinate, toY: coordinate }),
  tool('wait', 'Vent i spillet og se resultatet. Den simulerede browser venter ikke, mens du tænker.', { ms: { type: 'integer', minimum: 0, maximum: 10000 } }),
];
const tools = new Map(browserTools.map(definition => [definition.name, definition]));

// På Windows kan en synkroniseringstjeneste kort låse den eksisterende rapport.
export async function replaceBrowserReport(temporary, destination) {
  for (const waitMs of [50, 100, 200, 400, 800]) {
    try {
      await rename(temporary, destination);
      return;
    } catch (error) {
      if (!['EACCES', 'EBUSY', 'EPERM'].includes(error.code)) throw error;
      await delay(waitMs);
    }
  }
  await rename(temporary, destination);
}

function requestAction(name, args = {}) {
  const definition = tools.get(name);
  if (!definition || !args || typeof args !== 'object' || Array.isArray(args)) return null;
  const { properties, required } = definition.inputSchema;
  if (Object.keys(args).some(k => !Object.hasOwn(properties, k)) || required.some(k => !Object.hasOwn(args, k))) return null;
  if (name === 'screen') return { type: name };
  if (name === 'click' && Object.hasOwn(args, 'label') && (Object.hasOwn(args, 'x') || Object.hasOwn(args, 'y'))) return null;
  if (name === 'wait' && args.ms > 10000) return null;
  return safeAction({ ...args, type: name });
}

export function browserProtocol(dispatchAction) {
  return async request => {
    const id = request?.id;
    if (id === undefined) return;
    const ok = result => ({ jsonrpc: '2.0', id, result });
    const error = (code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });
    if (request.jsonrpc !== '2.0') return error(-32600, 'Invalid request.');
    switch (request.method) {
      case 'initialize':
        return ok({
          protocolVersion: request.params?.protocolVersion ?? '2024-11-05',
          capabilities: { tools: {} }, serverInfo: { name: 'blind-browser', version: '1.0.0' },
        });
      case 'ping':
        return ok({});
      case 'tools/list':
        return ok({ tools: browserTools });
      case 'tools/call': {
        const action = requestAction(request.params?.name, request.params?.arguments);
        if (!action) return error(-32602, 'Invalid or unavailable browser action.');
        try {
          const frame = await dispatchAction(action);
          return ok({ content: [
            { type: 'text', text: `Skærmbillede ${frame.step}` },
            { type: 'image', mimeType: 'image/jpeg', data: frame.image.toString('base64') },
          ] });
        } catch {
          return ok({ isError: true, content: [{ type: 'text', text: 'Handlingen kunne ikke udføres i det aktuelle spilbillede. Se skærmen igen.' }] });
        }
      }
      default:
        return error(-32601, 'Method unavailable.');
    }
  };
}

async function actionPoint(page, action) {
  if (!action.label) return {
    x: Math.round(action.x * (viewport.width - 1) / 999),
    y: Math.round(action.y * (viewport.height - 1) / 999),
  };
  const normalize = value => value.replace(/\s+/g, ' ').trim();
  const label = normalize(action.label);
  const locate = name => page.getByRole('button', { name, exact: true }).filter({ visible: true });
  let visibleLabel = label;
  let button = locate(label);
  if (label === 'Næste bane' && await button.count() === 0) {
    visibleLabel = 'Næste bane →';
    button = locate(visibleLabel);
  }
  if (await button.count() !== 1 || !await button.isEnabled()) throw new Error('Unresolved button.');
  if (normalize(await button.innerText()) !== visibleLabel) throw new Error('Unresolved visible caption.');
  const box = await button.boundingBox();
  if (!box) throw new Error('Unresolved button.');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (x < 0 || x >= viewport.width || y < 0 || y >= viewport.height) throw new Error('Outside viewport.');
  const hit = await button.evaluate((element, point) => element.contains(document.elementFromPoint(point.x, point.y)), { x, y });
  if (!hit) throw new Error('Unresolved button.');
  return { x, y };
}

async function visibleState(page, point) {
  return page.evaluate(target => {
    const element = target ? document.elementFromPoint(target.x, target.y) : document.activeElement;
    const control = element?.closest('button, a[href], input, select, textarea, [role=button], label');
    const actionable = control?.control ?? control;
    return {
      controlHit: Boolean(actionable && !actionable.matches(':disabled,[aria-disabled="true"]')),
      clock: document.querySelector('#clock')?.textContent ?? '',
      state: [
        document.querySelector('#level-number')?.textContent,
        document.querySelector('#feedback')?.textContent,
        document.querySelector('#actions')?.textContent,
        document.querySelector('#pause')?.textContent,
        document.querySelector('#speed')?.textContent,
        ...Array.from(document.querySelectorAll('input, select'), input => [input.value, input.checked]),
      ],
    };
  }, point);
}

async function perform(page, action) {
  const point = action.type === 'click' ? await actionPoint(page, action) : null;
  const before = await visibleState(page, point);
  switch (action.type) {
    case 'click':
      await page.mouse.click(point.x, point.y);
      break;
    case 'key':
      await page.keyboard.press(action.key);
      break;
    case 'scroll':
      await page.mouse.wheel(0, action.deltaY);
      break;
    case 'drag': {
      const start = await actionPoint(page, action);
      const end = await actionPoint(page, { x: action.toX, y: action.toY });
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      try {
        await page.mouse.move(end.x, end.y, { steps: 10 });
      } finally {
        await page.mouse.up();
      }
      break;
    }
  }
  await page.clock.runFor(200 + (action.type === 'wait' ? action.ms : 0));
  const after = await visibleState(page, null);
  const meaningful = action.type === 'wait' ? before.clock !== after.clock
    : action.type !== 'scroll' && ((action.type === 'click' && before.controlHit)
      || JSON.stringify(before.state) !== JSON.stringify(after.state));
  return { meaningful, controlHit: action.type === 'click' && before.controlHit };
}

export function createBlindBrowser({ output, scenario, model, maxTools = 200 }) {
  let server, browser, page;
  let count = 0;
  const started = Date.now();
  const run = {
    ...scenario, model, journey: true, status: 'running', actions: [], screenshots: [], reachedLevels: [],
    completedLevels: [], interview: null, findings: [], errors: [],
    meaningfulActionCount: 0,
  };
  const folder = path.join(output, scenario.id);
  const checkpoint = async () => {
    run.durationMs = Date.now() - started;
    const report = {
      schemaVersion: 1, mode: 'ai', adapter: 'browser-mcp',
      journey: true, startLevel: 1, throughLevel: 16,
      isolation: 'allowlisted-browser-tools-only', globalCodexInstructionsPossible: true, createdAt: new Date(started).toISOString(),
      levels: Array.from({ length: 16 }, (_, index) => index + 1), runs: [run],
    };
    await writeFile(path.join(output, '.report.json.tmp'), JSON.stringify(report, null, 2) + '\n');
    await replaceBrowserReport(path.join(output, '.report.json.tmp'), path.join(output, 'report.json'));
  };
  const start = async () => {
    server = await servePreview(1);
    const executablePath = process.env.PLAYTEST_BROWSER_PATH;
    browser = await chromium.launch(executablePath ? { executablePath } : {});
    const context = await browser.newContext({ viewport, locale: 'da-DK', serviceWorkers: 'block', acceptDownloads: false });
    await context.route('**/*', route => {
      const request = route.request();
      const uri = new URL(request.url());
      const okay = request.method() === 'GET' && uri.origin === server.target.origin
        && (request.isNavigationRequest() ? uri.href === server.target.href : allowedAsset(uri.pathname, server.target.pathname));
      return okay ? route.continue() : route.abort();
    });
    await context.routeWebSocket('**/*', socket => socket.close());
    page = await context.newPage();
    context.on('page', popup => { if (popup !== page) void popup.close().catch(() => {}); });
    page.on('dialog', dialog => void dialog.dismiss().catch(() => {}));
    page.on('pageerror', error => run.errors.push(error.message.slice(0, 400)));
    page.setDefaultTimeout(4000);
    const clockStart = Date.now();
    await page.clock.install({ time: clockStart });
    await page.clock.pauseAt(clockStart + 1000);
    const response = await page.goto(server.target.href, { waitUntil: 'domcontentloaded' });
    if (!response?.ok()) throw new Error('The preview did not load.');
  };
  return {
    async dispatch(action) {
      if (++count > maxTools) throw new Error('Action limit.');
      if (!page && action.type !== 'screen') throw new Error('Observe the screen first.');
      if (!page) {
        await mkdir(folder, { recursive: true });
        await start();
      }
      const previous = run.screenshots.at(-1);
      if (action.type !== 'screen') {
        const measured = await perform(page, action);
        if (measured.meaningful) run.meaningfulActionCount += 1;
        run.actions.push({
          step: previous.step, action, level: previous.level, screenshot: previous.path,
          atMs: Date.now() - started, ...measured,
        });
      }
      const label = page.locator('[data-playtest-level]:visible, #level-number:visible').first();
      const number = await label.count() ? (await label.innerText()).match(/\d+/) : null;
      const level = number ? Number(number[0]) : null;
      const complete = Boolean(level && await page.locator('[data-playtest-complete="1"]:visible').count());
      if (level && !run.reachedLevels.includes(level)) run.reachedLevels.push(level);
      if (complete && !run.completedLevels.includes(level)) run.completedLevels.push(level);
      const step = run.screenshots.length;
      const filename = `${String(step).padStart(3, '0')}.jpg`;
      const image = await page.screenshot({ path: path.join(folder, filename), type: 'jpeg', quality: 70 });
      run.screenshots.push({ step, path: `${scenario.id}/${filename}`, level, complete, seenByModel: true });
      await checkpoint();
      return { step, image };
    },
    async close() {
      await browser?.close();
      await server?.close();
    },
  };
}

async function main() {
  const { values } = parseArgs({ options: { output: { type: 'string' }, case: { type: 'string' }, model: { type: 'string' } } });
  const scenario = matrix.find(candidate => candidate.id === values.case);
  if (!scenario || !values.output || !values.model) throw new Error('Missing browser server options.');
  const browser = createBlindBrowser({ output: path.resolve(values.output), scenario, model: values.model });
  const handle = browserProtocol(action => browser.dispatch(action));
  try {
    const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
    for await (const line of input) {
      if (!line.trim()) continue;
      let reply;
      try {
        reply = await handle(JSON.parse(line));
      } catch {
        reply = { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Invalid JSON.' } };
      }
      if (reply) process.stdout.write(JSON.stringify(reply) + '\n');
    }
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(() => { process.exitCode = 1; });
}
