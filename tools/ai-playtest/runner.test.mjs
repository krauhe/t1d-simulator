import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rename, writeFile } from 'node:fs/promises';
import { setTimeout } from 'node:timers/promises';
import { once } from 'node:events';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { test } from 'node:test';
import { matrix, personas10, personas10Matrix } from './personas.mjs';
import { executeCodex, inspectCodexEvent } from './codex.mjs';
import { createHandoff } from './handoff.mjs';
import { parseTarget, playCase, safeAction } from './runner.mjs';
import { servePreview } from './serve.mjs';

test('test matrix and permitted action contract', () => {
  assert.equal(matrix.length, 10);
  assert.equal(new Set(matrix.map(item => item.persona.id)).size, 8);
  assert.deepEqual(matrix.filter(item => item.attempt === 2).map(item => item.persona.id), ['p01', 'p06']);
  assert.throws(() => parseTarget('https://example.org/'));
  assert.throws(() => parseTarget('http://127.0.0.1:80@example.org/index.html'));
  assert.equal(safeAction({ type: 'key', key: 'Control+L' }), null);
  assert.equal(safeAction({ type: 'navigate', url: 'file:///index.html' }), null);
  assert.equal(safeAction({ type: 'click', x: 1000, y: 0 }), null);
  assert.deepEqual(safeAction({ type: 'click', label: ' Bekræft ' }), { type: 'click', label: 'Bekræft' });
  assert.deepEqual(safeAction({ type: 'wait', ms: 50_000 }), { type: 'wait', ms: 10000 });
  assert.deepEqual(safeAction({ type: 'click', x: 25, y: 37, url: 'file:///index.html' }),
    { type: 'click', x: 25, y: 37 });
});

test('browser sessions isolate saves and block page escape', async t => {
  let hiddenRequests = 0;
  const server = createServer((request, response) => {
    if (request.url === '/sequence.html') {
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(`<!doctype html>
        <div id="level-number">Bane 1</div>
        <div id="actions">
          <button style="position:absolute;left:60px;top:60px"
            onclick="document.querySelector('#confirm').hidden=false">Vælg mad</button>
          <button id="confirm" hidden style="position:absolute;left:60px;top:120px"
            onclick="const feedback=document.querySelector('#feedback');feedback.dataset.playtestComplete='1';feedback.textContent='Banen er slut';localStorage.tasted='1';document.querySelector('#next').hidden=false">Bekræft</button>
          <button id="next" hidden style="position:absolute;left:60px;top:180px"
            onclick="if(localStorage.tasted==='1'){document.querySelector('#level-number').textContent='Bane 2';document.querySelector('#confirm').hidden=true;this.hidden=true;delete document.querySelector('#feedback').dataset.playtestComplete}">Næste bane</button>
        </div>
        <p id="feedback"></p>`);
      return;
    }
    if (request.url !== '/game.html') {
      hiddenRequests += 1;
      response.writeHead(200).end('Hidden');
      return;
    }
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(`<!doctype html>
      <div id="level-number">Bane <span id="state"></span></div>
      <p id="feedback">Resultat</p>
      <button title="Mere info" style="position:absolute;left:60px;top:60px"
        onclick="localStorage.step=2; setTimeout(()=>{document.querySelector('#state').textContent=2; document.querySelector('#feedback').dataset.playtestComplete='1'},700); fetch('/private/notes.txt').catch(()=>{})">
        Mere info</button>
      <script>document.querySelector('#state').textContent=localStorage.step || 1</script>`);
  });
  server.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const executablePath = process.env.PLAYTEST_BROWSER_PATH;
  const browser = await chromium.launch(executablePath ? { executablePath } : {});
  t.after(() => browser.close());
  const output = await mkdtemp(path.resolve(process.env.PLAYTEST_TEST_OUTPUT ?? 'tests/playwright', 'ai-fixture-'));
  const options = {
    target: parseTarget(`http://127.0.0.1:${server.address().port}/game.html`),
    model: 'fixture', steps: 4, output, timeoutMs: 20_000, fixedClock: true,
  };
  {
    const first = await playCase(browser, async ({ step }) => {
      if (step === 0) return { action: { type: 'click', x: 70, y: 85 } };
      if (step === 1) {
        await setTimeout(800);
        return { action: { type: 'wait', ms: 0 } };
      }
      if (step === 2) return { action: { type: 'wait', ms: 600 } };
      return {
        action: { type: 'finish' }, interview: { worked: 'Mere info' },
        findings: [{ step: 0, severity: 0, title: 'Synlig hjælp' }],
      };
    }, matrix[0], { ...options, throughLevel: 2 });
    let rejectedScreenshot;
    let secondCalls = 0;
    const second = await playCase(browser, async ({ screenshot, step, actions, interviewOnly }) => {
      secondCalls += 1;
      if (!interviewOnly) {
        rejectedScreenshot = screenshot;
        return { action: { type: 'click', x: 1250, y: 900 } };
      }
      assert.equal(screenshot, rejectedScreenshot);
      assert.equal(step, 0);
      assert.deepEqual(actions, []);
      return {
        action: { type: 'finish' }, interview: { confusing: 'Svært at vælge næste trin' },
        findings: [{ step: 0, severity: 1, title: 'Svært at vælge næste trin' }],
      };
    }, matrix[1], options);
    assert.equal(first.status, 'finished', first.errors.join('\n'));
    assert.deepEqual(first.reachedLevels, [1, 2]);
    assert.deepEqual(first.completedLevels, [2]);
    assert.deepEqual(first.screenshots.map(item => item.level), [1, 1, 1, 2]);
    assert.ok(first.modelWaitMs >= 750);
    assert.equal(first.helpUses, 1);
    assert.equal(first.findings[0].screenshot, 'p01-1/000.jpg');
    assert.ok((await readFile(path.join(output, first.findings[0].screenshot))).length > 100);
    assert.deepEqual(second.reachedLevels, [1]);
    assert.equal(second.status, 'error');
    assert.equal(second.errorStage, 'model-action');
    assert.equal(second.actions.length, 0);
    assert.equal(secondCalls, 2);
    assert.equal(second.interview.confusing, 'Svært at vælge næste trin');
    assert.equal(second.findings[0].screenshot, 'p02-1/000.jpg');
    const batched = await playCase(browser, async ({ batch, interviewOnly }) => {
      if (batch) return { batch: [{ type: 'click', x: 70, y: 85 }, { type: 'wait', ms: 700 }] };
      assert.equal(interviewOnly, true);
      return {
        action: { type: 'finish' },
        interview: { worked: 'Aktiverede hjælpen' },
        findings: [
          { step: 1, severity: 1, title: 'Mellembillede var ikke vist' },
          { step: 2, severity: 0, title: 'Slutniveauet vises' },
        ],
      };
    }, matrix[2], { ...options, throughLevel: 2, batch: true });
    assert.equal(batched.status, 'finished', batched.errors.join('\n'));
    assert.equal(batched.modelCalls, 2);
    assert.deepEqual(batched.completedLevels, [2]);
    assert.equal(batched.meaningfulActionCount, 1);
    assert.deepEqual(batched.actions.map(action => action.controlHit), [true, false]);
    assert.deepEqual(batched.screenshots.map(item => item.seenByModel), [true, false, true]);
    assert.deepEqual(batched.findings.map(item => item.title), ['Slutniveauet vises']);
    let initialFrame;
    const sequenced = await playCase(browser, async ({ batch, interviewOnly, step, screenshot }) => {
      if (interviewOnly) return { action: { type: 'finish' } };
      assert.equal(batch, true);
      if (step === 0) {
        initialFrame = screenshot;
        return { batch: [{ type: 'click', x: 70, y: 85 }] };
      }
      assert.equal(step, 1);
      assert.notDeepEqual(screenshot, initialFrame);
      return { batch: [{ type: 'click', x: 70, y: 160 }] };
    }, matrix[3], {
      ...options, target: parseTarget(`http://127.0.0.1:${server.address().port}/sequence.html`),
      throughLevel: 1, batch: true,
    });
    assert.equal(sequenced.status, 'finished', sequenced.errors.join('\n'));
    assert.equal(sequenced.modelCalls, 3);
    assert.equal(sequenced.meaningfulActionCount, 2);
    assert.deepEqual(sequenced.completedLevels, [1]);
    const milestoneFrames = [];
    const itinerary = [
      { type: 'click', label: 'Vælg mad' }, { type: 'click', label: 'Bekræft' },
      { type: 'click', label: 'Næste bane' },
      { type: 'click', label: 'Vælg mad' }, { type: 'click', label: 'Bekræft' },
    ];
    let firstFrame;
    let firstRequests = 0;
    const journey = await playCase(browser, async ({ batch, interviewOnly, step, actions, journey, formatReminder, screenshot }) => {
      assert.equal(journey, true);
      if (interviewOnly) return { action: { type: 'finish' }, interview: { worked: 'Vi gik videre' } };
      assert.equal(batch, true);
      if (step === 0) {
        firstRequests += 1;
        if (firstRequests === 1) {
          firstFrame = screenshot;
          const error = new Error('Transient fixture error');
          error.httpStatus = 503;
          throw error;
        }
        assert.equal(screenshot, firstFrame);
        if (!formatReminder) {
          return { batch: [{ type: 'click', x: 1250, y: 75 }, { type: 'click', label: 'Bekræft' }] };
        }
      }
      if (step >= 3) assert.equal(actions[0].observation, 'Jeg lærte at vælge mad');
      return { batch: [itinerary[step]], observation: step === 0 ? 'Jeg lærte at vælge mad' : '' };
    }, matrix[4], {
      ...options, target: parseTarget(`http://127.0.0.1:${server.address().port}/sequence.html`),
      throughLevel: 2, steps: 12, batch: true, batchDepth: 2, journey: true,
      onProgress: run => milestoneFrames.push({
        reached: [...run.reachedLevels], completed: [...run.completedLevels], screenshot: run.screenshots.at(-1)?.path,
      }),
    });
    assert.equal(journey.status, 'finished', journey.errors.join('\n'));
    assert.equal(journey.stopReason, 'journey-complete');
    assert.equal(journey.modelCalls, 8);
    assert.deepEqual(journey.recoveries.map(event => event.kind), ['provider-retry', 'action-retry']);
    assert.deepEqual(journey.actions.map(event => event.action), itinerary);
    assert.deepEqual(journey.errors, []);
    assert.deepEqual(journey.levelBatches, { 1: 3, 2: 2 });
    assert.deepEqual(journey.reachedLevels, [1, 2]);
    assert.deepEqual(journey.completedLevels, [1, 2]);
    assert.deepEqual(milestoneFrames.map(({ reached, completed }) => ({ reached, completed })), [
      { reached: [1], completed: [] }, { reached: [1], completed: [1] },
      { reached: [1, 2], completed: [1] }, { reached: [1, 2], completed: [1, 2] },
    ]);
    assert.ok(milestoneFrames.every(frame => frame.screenshot));
    const quota = await playCase(browser, async () => {
      const error = new Error('fetch failed');
      error.httpStatus = 429;
      throw error;
    }, matrix[5], { ...options, batch: true, journey: true });
    assert.equal(quota.status, 'error');
    assert.equal(quota.modelCalls, 1);
    assert.deepEqual(quota.recoveries, []);
    assert.equal(hiddenRequests, 0);
  }
});

test('Codex audit rejects tool attempts and controlled cancellation ends the child', async () => {
  const allowed = '{"type":"item.completed","item":{"type":"agent_message"}}';
  const forbidden = '{"type":"item.started","item":{"type":"command_execution"}}';
  assert.equal(inspectCodexEvent(allowed).item.type, 'agent_message');
  assert.throws(() => inspectCodexEvent(forbidden), /command_execution/);
  assert.throws(() => inspectCodexEvent('{"type":"error","message":"unknown model"}'), /unsupported or unavailable/);
  await assert.rejects(
    executeCodex(process.execPath, ['-e', `console.log(${JSON.stringify(forbidden)});setInterval(()=>{},1000)`],
      process.cwd(), '', AbortSignal.timeout(3000)),
    /command_execution/,
  );
  await assert.rejects(
    executeCodex(process.execPath, ['-e', 'setInterval(()=>{},1000)'], process.cwd(), '', AbortSignal.timeout(150)),
    { name: 'AbortError' },
  );
});

test('operator handoff uses only visible input and matches the response envelope', async () => {
  const mailbox = await mkdtemp(path.resolve(process.env.PLAYTEST_TEST_OUTPUT ?? 'tests/playwright', 'ai-handoff-'));
  const scenario = matrix[0];
  const model = 'gpt-6-luna';
  const drive = createHandoff({ mailbox, persona: scenario.persona, caseId: scenario.id, model });
  const result = drive({
    screenshot: Buffer.from('test image'), step: 0, signal: AbortSignal.timeout(4000),
    actions: [{ step: 0, action: { type: 'wait', ms: 100 }, observation: 'Synligt', hidden: 'PRIVATE_ENGINE' }],
  });
  const folder = path.join(mailbox, scenario.id);
  let request;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      request = JSON.parse(await readFile(path.join(folder, '000.request.json'), 'utf8'));
      break;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await setTimeout(25);
    }
  }
  assert.ok(request);
  assert.equal(request.image, '000.jpg');
  assert.match(request.prompt, /Synligt/);
  assert.doesNotMatch(request.prompt, /PRIVATE_ENGINE/);
  await writeFile(path.join(folder, 'reply.tmp'), JSON.stringify({
    caseId: scenario.id, model, step: 0, reply: { action: { type: 'wait', ms: 150 } },
  }));
  await rename(path.join(folder, 'reply.tmp'), path.join(folder, '000.reply.json'));
  assert.deepEqual(await result, { action: { type: 'wait', ms: 150 } });
});

test('personas10 suite and main app server isolation', async t => {
  assert.equal(personas10.length, 10);
  assert.equal(personas10Matrix.length, 10);
  assert.equal(new Set(personas10Matrix.map(item => item.persona.id)).size, 10);
  assert.deepEqual(personas10Matrix.map(item => item.id), [
    'p01-1', 'p02-1', 'p03-1', 'p04-1', 'p05-1',
    'p06-1', 'p07-1', 'p08-1', 'p09-1', 'p10-1',
  ]);
  assert.equal(personas10[8].name, 'Kasper');
  assert.equal(personas10[8].age, 21);
  assert.equal(personas10[9].name, 'Hanne');
  assert.equal(personas10[9].age, 52);

  const mainServer = await servePreview(1, { app: 'main' });
  t.after(() => mainServer.close());
  assert.equal(mainServer.app, 'main');
  assert.equal(mainServer.levelCount, 10);
  assert.equal(mainServer.target.pathname, '/index.html');
  assert.equal(mainServer.target.searchParams.get('t1d_platform'), 'desktop');

  const response = await fetch(mainServer.target.href);
  assert.equal(response.status, 200);
  const csp = response.headers.get('content-security-policy') ?? '';
  assert.match(csp, /script-src 'self' 'unsafe-inline'/);
  assert.match(csp, /connect-src 'none'/);
  const html = await response.text();
  assert.match(html, /id="bg-graph"/);

  const blocked = await fetch(new URL('/beginner-preview.js', mainServer.target.origin));
  assert.equal(blocked.status, 404);
});
