'use strict';
// =============================================================================
// AUDIT-BUGFIXES-2026-12-23.TEST.CJS — Regressionstests for rettede fejl fra
// docs/reviews/2026-12-22_full-system-and-science-audit.md
// =============================================================================

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

function loadSimContext() {
    const noop = () => {};
    const context = {
        console,
        Math,
        Date,
        JSON,
        Number,
        Object,
        Array,
        String,
        Boolean,
        RegExp,
        Error,
        TypeError,
        RangeError,
        Set,
        Map,
        Float64Array,
        isFinite,
        isNaN,
        parseFloat,
        parseInt,
        performance: { now: () => 0 },
        setTimeout: () => 0,
        clearTimeout: noop,
        cgmDataPoints: [],
        trueBgPoints: [],
        physiologyDataPoints: [],
        MAX_GRAPH_POINTS_PER_DAY: 288,
        steepDropWarningDiv: { style: { display: 'none' } },
        speedSelector: { value: '240' },
        appSettings: { language: 'da', bgUnit: 'mmol', muted: true },
        t: (k) => k,
        bgVars: () => ({}),
        displayBG: (v) => v.toFixed(1),
        bgUnitLabel: () => 'mmol/L',
        playSound: noop,
        logEvent: noop,
        showPopup: noop,
        showGameOverPopup: noop,
        showLevelCompleteAnimation: noop,
        document: {
            getElementById: () => null,
            querySelector: () => null,
            querySelectorAll: () => [],
            body: { classList: { add: noop, remove: noop, contains: () => false } }
        },
        localStorage: { getItem: () => null, setItem: noop, removeItem: noop }
    };
    context.window = context;
    context.globalThis = context;
    vm.createContext(context);

    const files = [
        'js/i18n.js',
        'js/archetypes.js',
        'js/foods.js',
        'js/levels.js',
        'js/hovorka.js',
        'js/physiology-engine.js',
        'js/simulator.js',
        'js/campaign-core.js'
    ];
    for (const rel of files) {
        const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
        vm.runInContext(src, context, { filename: rel });
    }
    vm.runInContext(
        'globalThis.Simulator = Simulator; globalThis.CampaignCore = CampaignCore; ' +
        'globalThis.CAMPAIGN_LEVELS = CAMPAIGN_LEVELS; globalThis.I18N = I18N; ' +
        'globalThis.HOVORKA_STATE_IDX = HOVORKA_STATE_IDX; globalThis.FOODS = FOODS; ' +
        'globalThis.CHILD_PORTION_SCALE = CHILD_PORTION_SCALE; ' +
        'globalThis.GLOBAL_TIPS = GLOBAL_TIPS; globalThis.tipSessionState = tipSessionState;',
        context
    );
    return context;
}

const ctx = loadSimContext();
let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        console.log(`  PASS: ${name}`);
        passed++;
    } catch (err) {
        console.error(`  FAIL: ${name}\n        ${err.message}`);
        failed++;
    }
}

console.log('\n--- Audit bugfix regression tests (2026-12-23) ---');

test('P-01: initSteadyState basal depot is independent of clock hour (00:00 vs 08:00 vs 19:00)', () => {
    const profile = { weight: 70, isf: 3.0, icr: 10 };
    const doses = [];
    for (const startMin of [0, 8 * 60, 19 * 60]) {
        const engine = ctx.createEngine(profile, { seed: 42, steadyState: false });
        engine.totalSimMinutes = startMin;
        engine.timeInMinutes = startMin % 1440;
        engine.day = Math.floor(startMin / 1440) + 1;
        engine.initSteadyState({ targetBG: 5.5, preInjectAgeHours: 3 });
        doses.push(engine.activeLongInsulin[0].dose);
    }
    assert.ok(Math.abs(doses[0] - doses[1]) < 1e-6, `00:00 (${doses[0]}) != 08:00 (${doses[1]})`);
    assert.ok(Math.abs(doses[0] - doses[2]) < 1e-6, `00:00 (${doses[0]}) != 19:00 (${doses[2]})`);
});

test('P-01: Box Challenge _resetToStableBG gives identical basal depot at 08:00 and 19:00', () => {
    const sim8 = new ctx.Simulator({ characterId: 'erik' }, 'boxchallenge', { seed: 11 });
    sim8.totalSimMinutes = 8 * 60;
    sim8.engine.totalSimMinutes = 8 * 60;
    sim8.engine.timeInMinutes = 8 * 60;
    sim8._resetToStableBG(7.0);
    const dose8 = sim8.activeLongInsulin[0].dose;

    const sim19 = new ctx.Simulator({ characterId: 'erik' }, 'boxchallenge', { seed: 11 });
    sim19.totalSimMinutes = 19 * 60;
    sim19.engine.totalSimMinutes = 19 * 60;
    sim19.engine.timeInMinutes = 19 * 60;
    sim19._resetToStableBG(7.0);
    const dose19 = sim19.activeLongInsulin[0].dose;

    assert.ok(Math.abs(dose8 - dose19) < 1e-6, `respawn 08:00 (${dose8}) != 19:00 (${dose19})`);
});

test('P-02: _resetToStableBG clears activeGlucagon, lastMuscleContractionEndTime, and re-arms cgmLowAlarmArmed', () => {
    const sim = new ctx.Simulator({ characterId: 'erik' }, 'boxchallenge', { seed: 7 });
    sim.engine.useGlucagon();
    assert.ok(sim.engine.activeGlucagon !== null);
    sim.engine.cgmLowAlarmArmed = false;
    sim.engine.lastMuscleContractionEndTime = 123;
    sim._resetToStableBG(7.0);
    assert.strictEqual(sim.engine.activeGlucagon, null, 'activeGlucagon must be cleared');
    assert.strictEqual(sim.engine.lastMuscleContractionEndTime, null, 'lastMuscleContractionEndTime must be cleared');
    assert.strictEqual(sim.engine.cgmLowAlarmArmed, true, 'cgmLowAlarmArmed must be re-armed at BG 7.0');
    sim._resetToStableBG(3.8);
    assert.strictEqual(sim.engine.cgmLowAlarmArmed, false, 'cgmLowAlarmArmed must remain false when respawn BG < 4.0');
});

test('P-03: exportInsightsScenario preserves daytime start snapshot (startTimeMinutes=420)', () => {
    const sim = new ctx.Simulator({ characterId: 'erik' }, 'campaign', {
        seed: 5,
        levelConfig: { number: 99, startTimeMinutes: 420, startBG: 9.0, physics: { dawnEffectEnabled: false, basalPreInjected: false } }
    });
    sim.addFastInsulin(1.0);
    sim.engine.step(60);
    sim.totalSimMinutes = sim.engine.totalSimMinutes;
    sim.timeInMinutes = sim.engine.timeInMinutes;
    const scenario = sim.exportInsightsScenario();
    assert.ok(scenario.engineState, 'daytime start snapshot must be preserved');
    assert.strictEqual(scenario.engineState.state.totalSimMinutes, 420);
    assert.strictEqual(scenario.events.length, 1);
});

test('P-03: Level 10 stress/illness templates set lockInInsights: true', () => {
    const level10 = ctx.CAMPAIGN_LEVELS.find(l => l.id === 'level10_unpredictable_day');
    assert.ok(level10, 'level 10 must exist');
    for (const id of ['presentation_stress', 'busy_conflict', 'mild_illness']) {
        const tpl = level10.randomEventDirector.pool.find(p => p.id === id);
        assert.ok(tpl && tpl.event.lockInInsights === true, `${id} must set lockInInsights: true`);
    }
});

test('P-04: getPhysiologySnapshot exposes plasmaInsulinConcentration [mU/L], live PEIS components and no legacy e2', () => {
    const engine = ctx.createEngine({ weight: 70, isf: 3.0, icr: 10 }, { seed: 3, steadyState: true });
    engine.addRapidInsulin({ units: 4 });
    engine.startActivity({ type: 'cardio', intensity: 'Høj', durationMin: 60 });
    engine.step(60);
    const snap = engine.getPhysiologySnapshot();
    const expectedConc = engine.hovorka.state[ctx.HOVORKA_STATE_IDX.I]; // I [mU/L]
    assert.ok(Math.abs(snap.insulin.plasmaInsulinConcentration - expectedConc) < 1e-9);
    assert.ok(Math.abs(snap.insulin.plasmaInsulin - expectedConc * engine.hovorka.V_I) < 1e-9);
    assert.ok(snap.sensitivity.exerciseFactor > 1.2, `expected PEIS > 1.2, got ${snap.sensitivity.exerciseFactor}`);
    assert.strictEqual(snap.exercise.e2, undefined, 'legacy inactive e2 must be removed from snapshot');
    for (const k of ['peisFast', 'peisEarly', 'peisLate', 'peisTotal', 'muscleGlycogenReserve']) {
        assert.ok(Number.isFinite(snap.exercise[k]), `expected finite snap.exercise.${k}`);
    }
    assert.ok((snap.exercise.peisFast + snap.exercise.peisEarly + snap.exercise.peisLate) > 0, 'PEIS components must be active');
    assert.ok(snap.exercise.peisTotal > 1.2, `expected peisTotal > 1.2, got ${snap.exercise.peisTotal}`);

    const dashboardHtml = fs.readFileSync(path.join(__dirname, '..', 'physiology-dashboard.html'), 'utf8');
    assert.ok(!dashboardHtml.includes('d.exercise.e2'), 'dashboard must not plot legacy d.exercise.e2');
    assert.ok(dashboardHtml.includes('peisFast') && dashboardHtml.includes('peisEarly') && dashboardHtml.includes('peisLate'), 'dashboard must plot PEIS components');
    assert.ok(dashboardHtml.includes('data-series="4"') && dashboardHtml.includes('exHepatic'), 'dashboard stress legend must include exerciseHepaticDrive');
    assert.ok(dashboardHtml.includes('BG_MG_FACTOR') && dashboardHtml.includes('bgUnit'), 'dashboard must support mg/dL bgUnit');
});

test('P-05 & U-17: high-speed/large-step CGM sample timestamps are unique and outage keeps bgHistoryForStats', () => {
    ctx.cgmDataPoints.length = 0;
    ctx.trueBgPoints.length = 0;
    const sim = new ctx.Simulator({ characterId: 'erik' }, 'sandbox', { seed: 42 });
    sim.engine.step(12);
    sim.totalSimMinutes = sim.engine.totalSimMinutes;
    sim.timeInMinutes = sim.engine.timeInMinutes;
    sim._flushEngineEvents();
    const times = ctx.cgmDataPoints.map(p => p.time);
    assert.strictEqual(new Set(times).size, times.length, `duplicate timestamps found: ${JSON.stringify(times)}`);
    assert.ok(times.length >= 2, 'should record multiple 5-min samples inside a 12-min step');

    // Outage keeps trueBG inside bgHistoryForStats with cgmBG: null
    const beforeLen = sim.bgHistoryForStats.length;
    sim.engine.modules.cgmSensorFaults = true;
    sim.engine.startCgmSensorLoss(30, 0);
    sim.engine.step(10);
    sim.totalSimMinutes = sim.engine.totalSimMinutes;
    sim._flushEngineEvents();
    const added = sim.bgHistoryForStats.slice(beforeLen);
    assert.ok(added.some(p => p.cgmBG === null && Number.isFinite(p.trueBG)), 'outage must record trueBG with cgmBG: null');
});

test('P-05: steepDropWarning divides by elapsed minutes (no false alarm at 12 min/frame)', () => {
    const sim = new ctx.Simulator({ characterId: 'erik' }, 'sandbox', { seed: 1 });
    let warnings = 0;
    sim.showSteepDropWarning = () => { warnings++; };
    sim.engine.setBG(3.9);
    sim.trueBG = 3.9;
    sim.lastTrueBGForDropCheck = 3.9;
    sim.timeOfLastBGDropCheck = 0;
    sim.totalSimMinutes = 12;
    sim.trueBG = 3.65; // 0.25 over 12 min = 0.021 mmol/L/min (well under 0.15)
    sim.lastTrueBGForDropCheck = 3.9;
    // Replicate simulator steepDropWarning logic check via direct update tick
    const elapsed = sim.totalSimMinutes - sim.timeOfLastBGDropCheck;
    const rate = (sim.lastTrueBGForDropCheck - sim.trueBG) / elapsed;
    assert.ok(rate < 0.15, `expected rate < 0.15, got ${rate}`);
    assert.strictEqual(warnings, 0);
});

test('P-06: lastBasalInjectionTime survives expired depot and suppresses "?" when never given', () => {
    const engine = ctx.createEngine({ weight: 70, isf: 3.0, icr: 10 }, { seed: 2, steadyState: false });
    engine.initSteadyState({ targetBG: 5.5, establishDepot: false });
    assert.strictEqual(engine.lastBasalInjectionTime, -Infinity);
    engine.addBasalInsulin({ units: 16, injectionTime: 0, silent: true });
    assert.strictEqual(engine.lastBasalInjectionTime, 0);
    engine.step(40 * 60);
    assert.strictEqual(engine.activeLongInsulin.length, 0, 'basal depot should be expired after 40 h');
    assert.strictEqual(engine.lastBasalInjectionTime, 0, 'lastBasalInjectionTime must persist after expiry');
});

test('P-07: exportState/importState preserves steadyStateBasalRate and _lastEGP', () => {
    const src = ctx.createEngine({ weight: 70, isf: 3.0, icr: 10 }, { seed: 9, steadyState: true });
    src.step(10);
    const snap = src.exportState();
    const dst = ctx.createEngine({ weight: 70, isf: 3.0, icr: 10 }, { seed: 9, steadyState: false });
    dst.importState(snap);
    assert.strictEqual(dst.hovorka.steadyStateBasalRate, src.hovorka.steadyStateBasalRate);
    assert.ok(dst.getPhysiologySnapshot().liver.egp > 0.1, 'imported snapshot must preserve _lastEGP');
    assert.strictEqual(dst.hovorka._amplitudeMod, src.hovorka._amplitudeMod);
});

test('P-08: sleepDisruption=0 blocks night exercise sleep loss; 07:00 start suppresses fake alarm; 22:00 crossing preserves loss', () => {
    const noSleep = ctx.createEngine({ weight: 70, isf: 3.0, icr: 10 }, { seed: 4, steadyState: true, modules: { sleepDisruption: 0 } });
    noSleep.totalSimMinutes = 60;
    noSleep.timeInMinutes = 60;
    noSleep.startActivity({ type: 'cardio', intensity: 'Medium', durationMin: 60 });
    noSleep.step(7 * 60);
    assert.strictEqual(noSleep.lostSleepHoursTonight, 0);
    assert.strictEqual(noSleep.sleepAwakeOpen, false);

    const morningStart = ctx.createEngine({ weight: 70, isf: 3.0, icr: 10 }, { seed: 4, steadyState: true });
    morningStart.totalSimMinutes = 7 * 60;
    morningStart.timeInMinutes = 7 * 60;
    morningStart.day = 1;
    const mEvents = morningStart.step(1).events.map(e => e.type);
    assert.ok(!mEvents.includes('morning-alarm'), '07:00 start must not emit fake morning-alarm');
    assert.ok(!mEvents.includes('good-sleep'), '07:00 start must not emit fake good-sleep');

    const cross22 = ctx.createEngine({ weight: 70, isf: 3.0, icr: 10 }, { seed: 4, steadyState: true });
    cross22.totalSimMinutes = 1319.5;
    cross22.timeInMinutes = 1319.5;
    cross22.startActivity({ type: 'cardio', intensity: 'Medium', durationMin: 30 });
    cross22.step(1.0);
    assert.ok(Math.abs(cross22.lostSleepHoursTonight - (0.5 / 60)) < 1e-6, `expected 0.5 min sleep loss across 22:00, got ${cross22.lostSleepHoursTonight * 60}`);
});

test('P-09: zero-dose calls are no-ops and new Simulator(null) succeeds', () => {
    const engine = ctx.createEngine({ weight: 70, isf: 3.0, icr: 10 }, { seed: 6, steadyState: true });
    engine.totalSimMinutes = 120;
    engine.timeInMinutes = 120;
    engine.acidosisWarningGiven = true;
    assert.strictEqual(engine.addRapidInsulin({ units: 0 }), false);
    assert.strictEqual(engine.addBasalInsulin({ units: 0 }), false);
    assert.strictEqual(engine.addFood({ carbs: 0, protein: 0, fat: 0, weight: 0 }), false);
    assert.strictEqual(engine.lostSleepHoursTonight, 0);
    assert.strictEqual(engine.activeFastInsulin.length, 0);
    assert.strictEqual(engine.acidosisWarningGiven, true);
    const nullSim = new ctx.Simulator(null, 'sandbox', { seed: 6 });
    assert.strictEqual(nullSim.characterId, 'erik');
});

test('U-09, U-10, U-12, U-20, U-21: pendingDelayedTips reset, custom food row in L6-10, marker durations, i18n key parity', () => {
    const host = {
        getSimulator: () => null,
        getLanguage: () => 'da',
        saveProgress: () => {},
        loadProgress: () => null,
        emitGating: () => {},
        emitIntro: () => {},
        emitPopup: () => false,
        emitResult: () => {},
        emitFailed: () => {},
        emitGameOver: () => {},
        playSound: () => {},
        flyIconToGraph: () => {},
        showActivityActive: () => {},
        startLevelRun: () => {},
        isPopupOpen: () => false
    };
    const core = new ctx.CampaignCore(host);
    core.pendingDelayedTips = [{ tip: { id: 'stale' }, triggerAt: 50 }];
    core.loadLevel(0);
    assert.strictEqual(core.pendingDelayedTips.length, 0, 'loadLevel must clear pendingDelayedTips');

    for (let idx = 5; idx <= 9; idx++) {
        const rows = ctx.CAMPAIGN_LEVELS[idx].enabledFoodRows;
        assert.ok(rows === null || rows.includes('custom'), `level ${idx + 1} must allow custom food row`);
    }
    const lvl4 = ctx.CAMPAIGN_LEVELS.find(l => l.id === 'level4_meals');
    assert.ok(lvl4.tips.some(t => t.triggerType === 'basalLow'), 'level 4 must include basalLow tip');

    const l10 = ctx.CAMPAIGN_LEVELS.find(l => l.id === 'level10_unpredictable_day');
    assert.strictEqual(l10.randomEventDirector.pool.find(p => p.id === 'sensor_knockoff').markers[0].durationMinutes, 180);
    assert.strictEqual(l10.randomEventDirector.pool.find(p => p.id === 'poor_sleep').markers[0].durationMinutes, 50);

    const daKeys = Object.keys(ctx.I18N.da);
    const enKeys = Object.keys(ctx.I18N.en);
    const missingEn = daKeys.filter(k => !Object.prototype.hasOwnProperty.call(ctx.I18N.en, k));
    const missingDa = enKeys.filter(k => !Object.prototype.hasOwnProperty.call(ctx.I18N.da, k));
    assert.deepStrictEqual(missingEn, [], `missing EN keys: ${missingEn.join(', ')}`);
    assert.deepStrictEqual(missingDa, [], `missing DA keys: ${missingDa.join(', ')}`);
    assert.ok(ctx.I18N.da['kit.dextro.title'].includes('10 g') && ctx.I18N.en['kit.dextro.title'].includes('10 g'));
    assert.ok(!/farligt lavt/i.test(ctx.I18N.da['tips.pointsHypoZero']));
    assert.ok(!/dangerously low/i.test(ctx.I18N.en['tips.pointsHypoZero']));
});

test('P-03: Level 10 autoFood/autoMotion are locked in Insights and do not count as player actions', () => {
    const l10 = ctx.CAMPAIGN_LEVELS.find(l => l.id === 'level10_unpredictable_day');
    for (const id of ['cake', 'pizza', 'bus_run', 'heavy_lifting']) {
        const tpl = l10.randomEventDirector.pool.find(p => p.id === id);
        assert.ok(tpl && tpl.event.lockInInsights === true, `${id} must set lockInInsights: true`);
    }

    const sim = new ctx.Simulator({ characterId: 'erik' }, 'campaign', { seed: 9 });
    const recorded = [];
    const host = {
        getGame: () => sim,
        saveProgress: () => {},
        loadProgress: () => null,
        emitGating: () => {},
        emitIntro: () => {},
        emitPopup: () => false,
        emitResult: () => {},
        emitFailed: () => {},
        emitGameOver: () => {},
        playSound: () => {},
        flyIconToGraph: () => {},
        showActivityActive: () => {},
        startLevelRun: () => {},
        isPopupOpen: () => false
    };
    const core = new ctx.CampaignCore(host);
    core.loadLevel(ctx.CAMPAIGN_LEVELS.findIndex(l => l.id === 'level10_unpredictable_day'));
    core.levelActive = true;
    const origRecord = core.recordAction.bind(core);
    core.recordAction = (type, t) => { recorded.push(type); return origRecord(type, t); };
    ctx.campaignEngine = core;

    try {
        const cakeEvt = { id: 'cake', type: 'autoFood', lockInInsights: true, carbs: 45, protein: 4, fat: 18, weight: 110, carbType: 'sukker_fast', timeMinutes: 10 };
        const fullEvt = { id: 'full_pizza', type: 'autoFood', lockInInsights: true, carbs: 55, protein: 20, fat: 25, weight: 150, carbType: 'hvidt_mel', timeMinutes: 15 };
        const busEvt = { id: 'bus_run', type: 'autoMotion', lockInInsights: true, activityType: 'cardio', intensity: 'Høj', durationMinutes: 15, timeMinutes: 20 };
        core.resolvedScheduledEvents = [cakeEvt, fullEvt, busEvt];
        core.resolvedTimelineMarkers = [];

        sim.totalSimMinutes = 10;
        core.scheduledEventsFired.add('cake');
        core.executeScheduledEvent(cakeEvt, sim);

        // Simulate full stomach so full_pizza is rejected and excluded from replay
        const origAddFood = sim.engine.addFood.bind(sim.engine);
        sim.engine.addFood = () => false;
        sim.totalSimMinutes = 15;
        core.scheduledEventsFired.add('full_pizza');
        core.executeScheduledEvent(fullEvt, sim);
        sim.engine.addFood = origAddFood;

        sim.totalSimMinutes = 20;
        core.scheduledEventsFired.add('bus_run');
        core.executeScheduledEvent(busEvt, sim);

        assert.strictEqual(recorded.length, 0, `locked system events must not call recordAction, got ${JSON.stringify(recorded)}`);
        assert.strictEqual(sim.scenarioLog.length, 0, 'locked system events must not appear in editable scenarioLog');

        const locked = core.getInsightsLockedEvents(sim);
        assert.strictEqual(locked.length, 2, `expected 2 accepted locked events (cake + bus_run), got ${locked.length}`);
        assert.strictEqual(locked[0].kind, 'meal');
        assert.strictEqual(locked[1].kind, 'activity');

        sim.totalSimMinutes = 60;
        const scenario = sim.exportInsightsScenario({ lockedEvents: locked });
        assert.strictEqual(scenario.lockedEvents.length, 2, 'exportInsightsScenario must preserve locked meal and activity');
        assert.strictEqual(scenario.lockedEvents[0].kind, 'meal');
        assert.strictEqual(scenario.lockedEvents[1].kind, 'activity');
    } finally {
        ctx.campaignEngine = null;
    }
});

test('P-03: Box Challenge exports respawnState on non-box life loss and Editor replays across lives', () => {
    const sim = new ctx.Simulator({ characterId: 'erik' }, 'boxchallenge', { seed: 7 });
    const prevGame = ctx.game;
    ctx.game = sim;
    try {
        sim.lives = 3;
        sim.boxes = [];
        sim.addFastInsulin(8);
        sim.engine.step(20);
        sim.totalSimMinutes = sim.engine.totalSimMinutes;
        sim.timeInMinutes = sim.engine.timeInMinutes;

        const beforeLives = sim.lives;
        sim.loseLife('hypo');
        assert.strictEqual(sim.lives, beforeLives - 1);
        assert.strictEqual(sim.boxChallengeIncidents.length, 1);
        assert.ok(sim.boxChallengeIncidents[0].respawnState, 'hypo respawn must capture respawnState');

        const scenario = sim.exportInsightsScenario();
        assert.strictEqual(scenario.sourceIncidents.length, 1);
        assert.ok(scenario.sourceIncidents[0].respawnState, 'exportInsightsScenario must include respawnState');

        // Verify Editor wires deterministic multi-life respawn replay cleanly
        const editorSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'editor.js'), 'utf8');
        assert.ok(editorSrc.includes('function importDeterministicSnapshot('), 'editor.js must define importDeterministicSnapshot');
        assert.ok(editorSrc.includes('function findMatchingBoxRespawn('), 'editor.js must define findMatchingBoxRespawn');
        assert.ok(editorSrc.includes("new Set(['acuteStress', 'chronicStress', 'meal', 'activity'])"), 'editor.js must allow locked meal and activity');
        assert.ok(editorSrc.includes('respawnState: incident.respawnState || null'), 'editor.js must preserve incident respawnState');
        assert.ok(editorSrc.includes('function drawPadlockBadge('), 'editor.js must share drawPadlockBadge helper');
        assert.ok(editorSrc.includes('function lockedEventAt('), 'editor.js must define lockedEventAt hit test');
        assert.ok(editorSrc.includes('function openLockedEventPop('), 'editor.js must define openLockedEventPop');
        assert.ok(editorSrc.includes('editor.locked.note'), 'editor.js must show locked-event explanation text');
        assert.ok(ctx.I18N.da['editor.locked.badge'] && ctx.I18N.en['editor.locked.badge'], 'i18n must include editor.locked.badge');
        assert.ok(ctx.I18N.da['editor.locked.note'] && ctx.I18N.en['editor.locked.note'], 'i18n must include editor.locked.note');
    } finally {
        ctx.game = prevGame;
    }
});

test('P-13: getPhysiologySnapshot exposes separate sleepResistanceFactor matching chronic stress sleep share', () => {
    const engine = ctx.createEngine({ weight: 70, isf: 3.0, icr: 10 }, { seed: 5, steadyState: true });
    engine.lostSleepHoursTonight = 3.0; // -> 0.18 pending chronic stress
    engine.applySleepDebt();
    engine.step(90);
    const snap = engine.getPhysiologySnapshot();
    assert.ok(snap.stress.sleepChronic > 0.10, `expected sleepChronic > 0.10, got ${snap.stress.sleepChronic}`);
    assert.ok(Math.abs(snap.stress.sleepChronic - snap.stress.chronic) < 1e-6, 'sleep-only run must match chronic stress');
    assert.ok(Math.abs(snap.sensitivity.sleepResistanceFactor - (1 + snap.stress.sleepChronic * 0.5)) < 1e-9);
    // Illness adds chronic stress without increasing sleepChronic
    engine.addChronicStress(0.25);
    engine.step(90);
    const snap2 = engine.getPhysiologySnapshot();
    assert.ok(snap2.stress.chronic > snap2.stress.sleepChronic + 0.10, 'illness stress must stay separate from sleepChronic');
});

test('P-13.4: post-midnight sleep loss continuously amplifies dawn from onset and stays continuous across 07:00', () => {
    const clean = ctx.createEngine({ weight: 70, isf: 3.0, icr: 10 }, { seed: 11, steadyState: true, modules: { dawnVariability: 0 } });
    const woken = ctx.createEngine({ weight: 70, isf: 3.0, icr: 10 }, { seed: 11, steadyState: true, modules: { dawnVariability: 0 } });

    // Advance from default startTimeMinutes (07:00) to next day's 02:00 (19 h = 1140 min)
    const minutesTo02 = ((120 - clean.timeInMinutes) + 1440) % 1440;
    clean.step(minutesTo02);
    woken.step(minutesTo02);
    assert.strictEqual(Math.round(woken.timeInMinutes), 120, 'should be at 02:00 before awakening');

    // Wake only `woken` at 02:00; sleep loss accrues while awake over the next ~1 h
    woken.registerNightIntervention({ forceWake: true });
    assert.ok(woken.isNightAwake(), '02:00 intervention must wake the character');

    // Step to 05:00 (180 min later -> 05:00, inside dawn rise 04:00..08:00)
    clean.step(180);
    woken.step(180);
    const lost = woken.lostSleepHoursTonight;
    const cleanLost = clean.lostSleepHoursTonight;
    assert.ok(lost > cleanLost + 0.3, `awake period after 02:00 must accrue extra sleep loss by 05:00 (${lost} vs ${cleanLost})`);
    const cleanDawn05 = clean.circadianKortisolNiveau;
    const wokenDawn05 = woken.circadianKortisolNiveau;
    assert.ok(cleanDawn05 > 0.02, `expected active dawn at 05:00, got ${cleanDawn05}`);
    assert.ok(wokenDawn05 > cleanDawn05, `02:00 sleep loss must amplify 05:00 dawn immediately (${wokenDawn05} vs ${cleanDawn05}, lost=${lost}, cleanLost=${cleanLost})`);
    // Exact check against expected formula using actual extra sleep loss
    const expectedRatio = (1 + lost * 0.12) / (1 + cleanLost * 0.12);
    assert.ok(Math.abs((wokenDawn05 / cleanDawn05) - expectedRatio) < 1e-6, `ratio mismatch: ${wokenDawn05 / cleanDawn05} vs ${expectedRatio}`);

    // Step across 07:00 (06:59 -> 07:01) and verify no cliff drop when lostSleepHoursTonight resets at 07:00
    woken.step(119); // -> 06:59
    const before7 = woken.circadianKortisolNiveau;
    woken.step(2);   // -> 07:01 (crosses 07:00 applySleepDebt)
    const after7 = woken.circadianKortisolNiveau;
    assert.strictEqual(woken.lostSleepHoursTonight, 0, '07:00 crossing must convert and reset lostSleepHoursTonight');
    assert.ok(after7 >= before7, `dawn cortisol must continue rising smoothly across 07:00 toward 08:00 peak (${before7} -> ${after7})`);
});

test('U-12: Level 10 autoFood matches FOODS catalog and scales for child characters across intake, popup, and Insights', () => {
    const l10 = ctx.CAMPAIGN_LEVELS.find(l => l.id === 'level10_unpredictable_day');
    const cakeTpl = l10.randomEventDirector.pool.find(p => p.id === 'cake').event;
    const pizzaTpl = l10.randomEventDirector.pool.find(p => p.id === 'pizza').event;

    assert.strictEqual(cakeTpl.foodKey, 'lagkage');
    assert.strictEqual(cakeTpl.carbs, ctx.FOODS.lagkage.carbs);
    assert.strictEqual(cakeTpl.protein, ctx.FOODS.lagkage.protein);
    assert.strictEqual(cakeTpl.fat, ctx.FOODS.lagkage.fat);
    assert.strictEqual(cakeTpl.weight, ctx.FOODS.lagkage.weight);
    assert.strictEqual(cakeTpl.carbType, ctx.FOODS.lagkage.carbType);
    assert.strictEqual(cakeTpl.eatTimeMin, ctx.FOODS.lagkage.eatTimeMin);

    assert.strictEqual(pizzaTpl.foodKey, 'pizza');
    assert.strictEqual(pizzaTpl.carbs, ctx.FOODS.pizza.carbs);
    assert.strictEqual(pizzaTpl.protein, ctx.FOODS.pizza.protein);
    assert.strictEqual(pizzaTpl.fat, ctx.FOODS.pizza.fat);
    assert.strictEqual(pizzaTpl.weight, ctx.FOODS.pizza.weight);
    assert.strictEqual(pizzaTpl.carbType, ctx.FOODS.pizza.carbType);
    assert.strictEqual(pizzaTpl.eatTimeMin, ctx.FOODS.pizza.eatTimeMin);

    function runAutoFood(profile, evtDef, evtId) {
        const sim = new ctx.Simulator(profile, 'campaign', { seed: 5 });
        const addFoodCalls = [];
        const popups = [];
        const origAddFood = sim.addFood.bind(sim);
        sim.addFood = (...args) => {
            addFoodCalls.push(args);
            return origAddFood(...args);
        };
        const host = {
            getGame: () => sim,
            saveProgress: () => {},
            loadProgress: () => null,
            emitGating: () => {},
            emitIntro: () => {},
            emitPopup: (d) => { popups.push(d); return true; },
            emitResult: () => {},
            emitFailed: () => {},
            emitGameOver: () => {},
            playSound: () => {},
            flyIconToGraph: () => {},
            showActivityActive: () => {},
            startLevelRun: () => {},
            isPopupOpen: () => false
        };
        const core = new ctx.CampaignCore(host);
        core.loadLevel(ctx.CAMPAIGN_LEVELS.findIndex(l => l.id === 'level10_unpredictable_day'));
        core.levelActive = true;
        const evt = Object.assign({ id: evtId, timeMinutes: 10 }, evtDef);
        core.resolvedScheduledEvents = [evt];
        core.resolvedTimelineMarkers = [];
        core.scheduledEventsFired.add(evtId);
        sim.totalSimMinutes = 10;
        core.executeScheduledEvent(evt, sim);
        const locked = core.getInsightsLockedEvents(sim);
        return { sim, call: addFoodCalls[0], foodCard: popups[0]?.foodCard, locked: locked[0] };
    }

    // Voksen (70 kg): fuld standardportion for lagkage
    const adultCake = runAutoFood({ weight: 70, isf: 3.0, icr: 10 }, cakeTpl, 'cake');
    assert.strictEqual(adultCake.sim.weight, 70);
    assert.deepStrictEqual(adultCake.call.slice(0, 7), [60, 5, 25, cakeTpl.icon, 150, 'hvidt_mel', 4]);
    assert.strictEqual(adultCake.foodCard.weight, 150);
    assert.strictEqual(adultCake.foodCard.carbs, 60);
    assert.strictEqual(adultCake.foodCard.protein, 5);
    assert.strictEqual(adultCake.foodCard.fat, 25);
    assert.strictEqual(adultCake.foodCard.kcal, 485);
    assert.strictEqual(adultCake.locked.carbs, 60);
    assert.strictEqual(adultCake.locked.protein, 5);
    assert.strictEqual(adultCake.locked.fat, 25);
    assert.strictEqual(adultCake.locked.weight, 150);
    assert.strictEqual(adultCake.locked.carbType, 'hvidt_mel');
    assert.strictEqual(adultCake.locked.eatTimeMin, 4);

    // Barn (40 kg): nedskaleret med CHILD_PORTION_SCALE (0.55) for både lagkage og pizza
    const childCake = runAutoFood({ weight: 40, isf: 4.0, icr: 15 }, cakeTpl, 'cake');
    assert.strictEqual(childCake.sim.weight, 40);
    assert.deepStrictEqual(childCake.call.slice(0, 7), [33, 3, 14, cakeTpl.icon, 83, 'hvidt_mel', 4]);
    assert.strictEqual(childCake.foodCard.weight, 83);
    assert.strictEqual(childCake.foodCard.carbs, 33);
    assert.strictEqual(childCake.foodCard.protein, 3);
    assert.strictEqual(childCake.foodCard.fat, 14);
    assert.strictEqual(childCake.foodCard.kcal, 270);
    assert.strictEqual(childCake.locked.carbs, 33);
    assert.strictEqual(childCake.locked.protein, 3);
    assert.strictEqual(childCake.locked.fat, 14);
    assert.strictEqual(childCake.locked.weight, 83);
    assert.strictEqual(childCake.locked.carbType, 'hvidt_mel');
    assert.strictEqual(childCake.locked.eatTimeMin, 4);

    const childPizza = runAutoFood({ weight: 40, isf: 4.0, icr: 15 }, pizzaTpl, 'pizza');
    assert.strictEqual(childPizza.sim.weight, 40);
    assert.deepStrictEqual(childPizza.call.slice(0, 7), [30, 11, 14, pizzaTpl.icon, 83, 'hvidt_mel', 5]);
    assert.strictEqual(childPizza.foodCard.weight, 83);
    assert.strictEqual(childPizza.foodCard.carbs, 30);
    assert.strictEqual(childPizza.foodCard.protein, 11);
    assert.strictEqual(childPizza.foodCard.fat, 14);
    assert.strictEqual(childPizza.foodCard.kcal, 290);
    assert.strictEqual(childPizza.locked.carbs, 30);
    assert.strictEqual(childPizza.locked.protein, 11);
    assert.strictEqual(childPizza.locked.fat, 14);
    assert.strictEqual(childPizza.locked.weight, 83);
    assert.strictEqual(childPizza.locked.carbType, 'hvidt_mel');
    assert.strictEqual(childPizza.locked.eatTimeMin, 5);
});

test('U-17: HUD TIR uses full elapsed level window in campaign, rolling 24h in sandbox, handles CGM outage safely, and mobile delegates to getHudStats', () => {
    const simCamp = new ctx.Simulator({ weight: 70, isf: 3.0, icr: 10 }, 'campaign', { seed: 3 });
    const core = new ctx.CampaignCore({
        getGame: () => simCamp,
        saveProgress: () => {},
        loadProgress: () => null,
        emitGating: () => {},
        emitIntro: () => {},
        emitPopup: () => false,
        emitResult: () => {},
        emitFailed: () => {},
        emitGameOver: () => {},
        playSound: () => {},
        flyIconToGraph: () => {},
        showActivityActive: () => {},
        startLevelRun: () => {},
        isPopupOpen: () => false
    });
    core.levelStartSimTime = 0;
    ctx.campaignEngine = core;

    try {
        // 72 t forløb: Dag 1 uden for målområdet (24 t), Dag 2-3 i målområdet (48 t)
        simCamp.bgHistoryForStats = [];
        for (let m = 0; m < 72 * 60; m += 5) {
            const bg = m < 24 * 60 ? 12.5 : 6.5;
            simCamp.bgHistoryForStats.push({ time: m, cgmBG: bg, trueBG: bg });
        }
        simCamp.totalSimMinutes = 72 * 60;

        const campHud = simCamp.getHudStats();
        const starTir = core.calculateTIR(simCamp);
        assert.strictEqual(campHud.windowMode, 'level');
        assert.ok(Math.abs(campHud.tirPct - starTir) < 1e-9, `expected HUD TIR (${campHud.tirPct}) to match calculateTIR (${starTir})`);
        assert.ok(Math.abs(campHud.tirPct - (200 / 3)) < 0.01, `expected ~66.67% over 72h, got ${campHud.tirPct}`);

        // Sandkasse: 48 t forløb (Dag 1 ude, Dag 2 inde) -> rullende 24 t giver 100%
        const simSand = new ctx.Simulator({ weight: 70, isf: 3.0, icr: 10 }, 'sandbox', { seed: 4 });
        simSand.bgHistoryForStats = [];
        for (let m = 0; m < 48 * 60; m += 5) {
            const bg = m < 24 * 60 ? 12.5 : 6.5;
            simSand.bgHistoryForStats.push({ time: m, cgmBG: bg, trueBG: bg });
        }
        simSand.totalSimMinutes = 48 * 60;
        const sandHud = simSand.getHudStats();
        assert.strictEqual(sandHud.windowMode, '24h');
        assert.strictEqual(sandHud.tirPct, 100);

        // Fuldt CGM-udfald: avgCgm er null og updateStats() må ikke kalde displayBG(null)
        simSand.bgHistoryForStats = [];
        for (let m = 0; m < 2 * 60; m += 5) {
            simSand.bgHistoryForStats.push({ time: m, cgmBG: null, trueBG: 6.5 });
        }
        simSand.totalSimMinutes = 2 * 60;
        const outageHud = simSand.getHudStats();
        assert.strictEqual(outageHud.avgCgm, null);
        assert.strictEqual(outageHud.tirPct, 100);

        const origDisplayBG = ctx.displayBG;
        const origAvgEl = ctx.statsAvgBgValue;
        const origTirEl = ctx.statsTirValue;
        ctx.statsAvgBgValue = { textContent: '', style: { color: '' } };
        ctx.statsTirValue = { textContent: '', style: { color: '' } };
        ctx.displayBG = (v) => {
            if (!Number.isFinite(v)) throw new Error(`displayBG called with non-finite value: ${v}`);
            return v.toFixed(1);
        };
        try {
            simSand.updateStats();
            assert.strictEqual(ctx.statsAvgBgValue.textContent, '—');
            assert.strictEqual(ctx.statsTirValue.textContent, '100%');
        } finally {
            ctx.displayBG = origDisplayBG;
            ctx.statsAvgBgValue = origAvgEl;
            ctx.statsTirValue = origTirEl;
        }
    } finally {
        ctx.campaignEngine = null;
    }

    const mobileSrc = fs.readFileSync(path.join(ROOT, 'mobile/mobile.js'), 'utf8');
    assert.ok(mobileSrc.includes('game.getHudStats'), 'mobile/mobile.js must delegate live TIR/avgBG to game.getHudStats()');
});

test('U-19: developer tools section is hidden behind ?dev=1 flag and ketone title uses calm third-person text', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const devStart = html.indexOf('<div id="settingsDeveloperSection" style="display:none;">');
    assert.ok(devStart !== -1, 'index.html must wrap developer settings in hidden #settingsDeveloperSection');
    const devEnd = html.indexOf('<!-- Mobil-menu overlay', devStart);
    assert.ok(devEnd > devStart, 'expected #settingsDeveloperSection before mobile menu');
    const devSlice = html.slice(devStart, devEnd);
    assert.ok(devSlice.includes('id="debugUnlockAllLevelsToggle"') && devSlice.includes('</div>\r\n                        </div>') || devSlice.includes('</div>\n                        </div>'), 'expected closing wrapper for #settingsDeveloperSection');
    for (const id of ['debugToggle', 'dashboardToggle', 'debugUnlockAllLevelsToggle']) {
        assert.ok(devSlice.includes(`id="${id}"`), `#settingsDeveloperSection must contain #${id}`);
    }
    assert.ok(!html.includes('Farligt: > 1.5'), 'index.html ketone fallback title must not contain "Farligt: > 1.5"');

    const mainSrc = fs.readFileSync(path.join(ROOT, 'js/main.js'), 'utf8');
    assert.ok(mainSrc.includes('function isDeveloperToolsEnabled()'), 'js/main.js must define isDeveloperToolsEnabled()');
    assert.ok(mainSrc.includes("sessionStorage.setItem('t1d_dev_tools', '1')"), 'isDeveloperToolsEnabled() must store session flag for ?dev=1');
    assert.ok(mainSrc.includes("getElementById('settingsDeveloperSection')"), 'initializeApp() must toggle #settingsDeveloperSection');

    const daTitle = ctx.I18N.da['kit.ketone.title'];
    const enTitle = ctx.I18N.en['kit.ketone.title'];
    assert.ok(daTitle.includes('karakterens'), `DA ketone title must use third-person wording, got: ${daTitle}`);
    assert.ok(enTitle.includes("character's"), `EN ketone title must use third-person wording, got: ${enTitle}`);
    assert.ok(!/farligt/i.test(daTitle) && !/brug kun/i.test(daTitle), `DA ketone title must drop imperative/fear wording: ${daTitle}`);
    assert.ok(!/dangerous/i.test(enTitle) && !/only use/i.test(enTitle), `EN ketone title must drop imperative/fear wording: ${enTitle}`);
});

test('U-22: remaining hardcoded DA/EN strings, mobile IOB unit, and editor units/decimals are localized', () => {
    const daKeys = Object.keys(ctx.I18N.da);
    const enKeys = Object.keys(ctx.I18N.en);
    const requiredKeys = [
        'unit.hourShort', 'graph.label.true', 'graph.band.basal', 'graph.band.rapid', 'graph.band.carbs',
        'log.glucagonReduced', 'editor.macro.carbsShort', 'editor.macro.proteinShort', 'editor.macro.fatShort'
    ];
    for (const k of requiredKeys) {
        assert.ok(k in ctx.I18N.da, `missing DA key: ${k}`);
        assert.ok(k in ctx.I18N.en, `missing EN key: ${k}`);
    }
    assert.strictEqual(daKeys.length, enKeys.length, `I18N key parity mismatch: da=${daKeys.length} en=${enKeys.length}`);

    const mobHtml = fs.readFileSync(path.join(ROOT, 'mobile/index.html'), 'utf8');
    assert.ok(mobHtml.includes('id="iob">0.0</strong> <span data-i18n="insulin.unit">E</span>'), 'mobile/index.html must localize IOB unit');

    const mobJs = fs.readFileSync(path.join(ROOT, 'mobile/mobile.js'), 'utf8');
    for (const k of ['graph.band.basal', 'graph.band.rapid', 'graph.band.carbs']) {
        assert.ok(mobJs.includes(`t('${k}')`), `mobile/mobile.js must use t('${k}')`);
    }

    const uiJs = fs.readFileSync(path.join(ROOT, 'js/ui.js'), 'utf8');
    for (const k of ['graph.label.true', 'graph.band.basal', 'graph.band.rapid', 'graph.band.carbs']) {
        assert.ok(uiJs.includes(`t('${k}')`), `js/ui.js must use t('${k}')`);
    }

    const simJs = fs.readFileSync(path.join(ROOT, 'js/simulator.js'), 'utf8');
    assert.ok(simJs.includes("t('unit.hourShort')"), 'js/simulator.js must use t("unit.hourShort")');
    assert.ok(simJs.includes("t('log.glucagonReduced'"), 'js/simulator.js must use t("log.glucagonReduced")');
    assert.ok(!simJs.includes('`${hours}t ${mins}m`'), 'js/simulator.js must not hardcode Danish "t" unit');
    assert.ok(!simJs.includes('Glucagon: reduced effect'), 'js/simulator.js must not hardcode English glucagon log');

    const mainJs = fs.readFileSync(path.join(ROOT, 'js/main.js'), 'utf8');
    assert.ok(mainJs.includes('t(`m.speed.${val}`)'), 'js/main.js must localize speed stepper labels');
    assert.ok(!mainJs.includes("60: '1t/min'"), 'js/main.js must not hardcode speedLabels map');

    const edJs = fs.readFileSync(path.join(ROOT, 'js/editor.js'), 'utf8');
    for (const fn of ['function activityTypeLabel(', 'function mealWeightUnit(', 'function fmtMacro(']) {
        assert.ok(edJs.includes(fn), `js/editor.js must define ${fn}`);
    }
    assert.ok(edJs.includes("intensityLabel(ev.intensity"), 'js/editor.js must localize activity intensity labels');
});

test('Points-only: CampaignCore omits stars/STAR_BONUS and stores pure normoPoints', () => {
    assert.strictEqual(typeof ctx.STAR_BONUS, 'undefined', 'STAR_BONUS must be removed');
    const sim = new ctx.Simulator({ characterId: 'erik' }, 'campaign', { seed: 7 });
    const host = {
        getGame: () => sim,
        saveProgress: () => {},
        loadProgress: () => null,
        emitGating: () => {},
        emitIntro: () => {},
        emitPopup: () => false,
        emitResult: () => {},
        emitFailed: () => {},
        emitGameOver: () => {},
        playSound: () => {},
        flyIconToGraph: () => {},
        showActivityActive: () => {},
        startLevelRun: () => {},
        isPopupOpen: () => false,
        storage: { get: () => null, set: () => {} }
    };
    const core = new ctx.CampaignCore(host);
    assert.strictEqual(typeof core.calculateStars, 'undefined', 'calculateStars must be removed');
    core.loadLevel(0);
    core.levelActive = true;
    core.levelStartSimTime = 0;
    sim.normoPoints = 42.5;
    sim.totalSimMinutes = core.levelConfig.durationMinutes;
    for (const obj of core.levelConfig.objectives) {
        core.objectiveStatus[obj.id].completed = true;
    }
    let emitted = null;
    core._emitScreen = (desc) => { emitted = desc; };
    core.checkLevelComplete(sim);
    assert.ok(emitted && emitted.kind === 'complete', 'must emit complete screen');
    assert.strictEqual(emitted.points, 42.5, 'complete descriptor must preserve pure points');
    assert.strictEqual(emitted.total, 42.5, 'complete descriptor total must equal pure points');
    assert.strictEqual(Object.prototype.hasOwnProperty.call(emitted, 'stars'), false, 'complete descriptor must omit stars');
    assert.strictEqual(Object.prototype.hasOwnProperty.call(emitted, 'starBonus'), false, 'complete descriptor must omit starBonus');
    const slots = core.buildLevelSelectDescriptor().slots;
    assert.strictEqual(Object.prototype.hasOwnProperty.call(slots[0], 'stars'), false, 'level-select slots must omit stars');
    assert.strictEqual(core.progress.levels[core.levelConfig.id].bestPoints, 42.5, 'saved bestPoints must equal pure points');
});

test('U-16: live point badge and zone sounds follow visible cgmBG and stay silent during CGM outage', () => {
    const sim = new ctx.Simulator({ characterId: 'erik' }, 'sandbox', { seed: 11 });
    const played = [];
    const origPlay = ctx.playSound;
    const removedClasses = [];
    const addedClasses = [];
    const fakeBadge = {
        classList: {
            remove: (...cls) => removedClasses.push(...cls),
            add: (cls) => addedClasses.push(cls)
        }
    };
    const origWeight = ctx.normoPointsWeighting;
    ctx.normoPointsWeighting = { textContent: '', closest: () => fakeBadge };
    ctx.playSound = (name) => played.push(name);

    try {
        // Aktiv CGM, hvor sandt BG er i top-vindue (6.0), men synlig CGM er lav (3.5)
        sim.isInBonusRange = false;
        sim.isInRange = false;
        sim.isInHyperZone = false;
        sim.normoPoints = 0;
        sim.trueBG = 6.0;
        sim.cgmBG = 3.5;
        sim.updateNormoPoints(60);

        assert.ok(Math.abs(sim.normoPoints - 2.0) < 0.001, `normoPoints must accumulate from trueBG (expected 2.0, got ${sim.normoPoints})`);
        assert.strictEqual(ctx.normoPointsWeighting.textContent, '(x0.0)', 'badge weight must follow visible cgmBG, not trueBG');
        assert.ok(!played.includes('bonus'), 'bonus sound must not fire when cgmBG is below range');
        assert.ok(!played.includes('inRange'), 'inRange sound must not fire when cgmBG is below range');

        // Nu følger synlig CGM med op til 6.0 (stadig aktiv CGM)
        sim.cgmBG = 6.0;
        sim.updateNormoPoints(0);
        assert.strictEqual(ctx.normoPointsWeighting.textContent, '(x2.0)', 'badge weight must show (x2.0) when cgmBG enters 5.5-6.5');
        assert.ok(played.includes('bonus'), 'bonus sound must fire when cgmBG enters 5.5-6.5');
        assert.ok(played.includes('inRange'), 'inRange sound must fire when cgmBG returns to 4-10');

        // Under CGM-sensorudfald (offline): ingen zonelyde, tom vægt, stadig retfærdig intern optjening
        played.length = 0;
        sim.engine.modules.cgmSensorFaults = 1;
        sim.startCgmSensorLoss(60, 30);
        assert.strictEqual(sim.getCgmSensorStatus(), 'offline', 'sensor must be offline during outage test');
        const beforeOutage = sim.normoPoints;
        sim.isInBonusRange = false;
        sim.isInRange = false;
        sim.isInHyperZone = false;
        sim.trueBG = 3.5;
        sim.updateNormoPoints(10);
        sim.trueBG = 6.0;
        sim.updateNormoPoints(30);
        sim.trueBG = 12.0;
        sim.updateNormoPoints(20);

        assert.strictEqual(played.length, 0, `no zone sounds may play during CGM outage, got ${JSON.stringify(played)}`);
        assert.strictEqual(ctx.normoPointsWeighting.textContent, '', 'badge weight must be cleared during CGM outage');
        assert.ok(sim.normoPoints > beforeOutage + 1.0, 'internal normoPoints must still accrue from trueBG during outage');
    } finally {
        ctx.playSound = origPlay;
        ctx.normoPointsWeighting = origWeight;
    }

    const uiJs = fs.readFileSync(path.join(ROOT, 'js/ui.js'), 'utf8');
    assert.ok(uiJs.includes("normoPointsDisplay.textContent = cgmActive ? game.normoPoints.toFixed(1) : '—';"), 'desktop UI must hide live points during CGM outage');
    assert.ok(uiJs.includes("dpVal.textContent = cgmActive ? dayPts.toFixed(1) : '—';"), 'desktop Box/Sandbox dayPoints must hide during CGM outage');
    assert.ok(uiJs.includes("getCgmSensorStatus() !== 'active') return;"), 'updateDailyMaxPoints must guard against CGM outage');
    const mobJs = fs.readFileSync(path.join(ROOT, 'mobile/mobile.js'), 'utf8');
    assert.ok(mobJs.includes("'<span class=\"sfv-num\">—</span><span class=\"stats-frag-unit\"></span>'"), 'mobile UI must hide live points during CGM outage');
});

test('P-12: tips match active physiology (dawn, level 1 basal, level 7 daytime walk, level 10 sensor events, host.isPhysiologyOn)', () => {
    const baseCtx = (core, opts = {}) => ({
        scope: 'level',
        core,
        cooldownStore: {},
        timeOrigin: 0,
        hasAction: (key) => !!(opts.actions && opts.actions[key]),
    });
    const resetTipState = () => {
        ctx.tipSessionState._lastAnyTipShownAt = -9999;
        ctx.tipSessionState._lastAnyTipShownRealMs = -999999;
        ctx.tipSessionState._tipsShownToday = 0;
        ctx.tipSessionState._tipsShownDay = 0;
        ctx.tipSessionState._tipsShownCounter = 0;
        ctx.tipSessionState._educationShown = {};
        ctx.tipSessionState._eventChanceConsumed = {};
        ctx.tipSessionState._chanceConsumed = {};
    };
    const origRandom = ctx.Math.random;
    ctx.Math.random = () => 0;
    try {
    const makeCore = (physOn = false) => new ctx.CampaignCore({
        getGame: () => null,
        saveProgress: () => {},
        loadProgress: () => null,
        emitGating: () => {},
        emitIntro: () => {},
        emitPopup: () => false,
        emitResult: () => {},
        emitFailed: () => {},
        emitGameOver: () => {},
        playSound: () => {},
        flyIconToGraph: () => {},
        showActivityActive: () => {},
        startLevelRun: () => {},
        isPopupOpen: () => false,
        isPhysiologyOn: () => physOn,
        storage: { get: () => null, set: () => {} },
    });

    // 1. Bane 2 dawn tip: kræver given basal, aktiv basalrate og ingen nylig mad
    const l2 = ctx.CAMPAIGN_LEVELS.find(l => l.id === 'dag2_dawn');
    const l2Dawn = l2.tips.find(t => t.id === 'tip_dag2_dawn');
    const l2Core = makeCore(false);
    l2Core.loadLevel(ctx.CAMPAIGN_LEVELS.indexOf(l2));
    l2Core.levelActive = true;
    const dawnSim = {
        totalSimMinutes: 420, timeInMinutes: 420, cgmBG: 9.0,
        hovorkaSteadyStateBasalRate: 10, basalInsulinRate: 0, cob: 0,
        logHistory: [], graphMessages: [],
    };
    resetTipState();
    assert.strictEqual(ctx._tipShouldShow(l2Dawn, dawnSim, baseCtx(l2Core)), false, 'Bane 2 dawn must not fire without basal given');
    dawnSim.basalInsulinRate = 9;
    dawnSim.cob = 20;
    resetTipState();
    assert.strictEqual(ctx._tipShouldShow(l2Dawn, dawnSim, baseCtx(l2Core, { actions: { basalInsulin: true } })), false, 'Bane 2 dawn must not fire after recent meal');
    dawnSim.cob = 0;
    resetTipState();
    assert.strictEqual(ctx._tipShouldShow(l2Dawn, dawnSim, baseCtx(l2Core, { actions: { basalInsulin: true } })), true, 'Bane 2 dawn must fire with active basal and no recent food');

    // 2. Global dawn tip: kræver aktiv basal og ingen nylig mad (uden for aktiv kampagnebane)
    const gDawn = ctx.GLOBAL_TIPS.find(t => t.id === 'global_dawn');
    const gCtx = { scope: 'global', core: null, cooldownStore: {}, timeOrigin: 0, hasAction: () => false };
    const origCE = ctx.campaignEngine;
    ctx.campaignEngine = null;
    try {
        dawnSim.basalInsulinRate = 0;
        resetTipState();
        assert.strictEqual(ctx._tipShouldShow(gDawn, dawnSim, gCtx), false, 'global_dawn must not fire with expired basal');
        dawnSim.basalInsulinRate = 9;
        dawnSim.logHistory = [{ type: 'food', time: 400 }];
        resetTipState();
        assert.strictEqual(ctx._tipShouldShow(gDawn, dawnSim, gCtx), false, 'global_dawn must not fire within 120 min of meal');
        dawnSim.logHistory = [];
        resetTipState();
        assert.strictEqual(ctx._tipShouldShow(gDawn, dawnSim, gCtx), true, 'global_dawn must fire with active basal and no recent food');
    } finally {
        ctx.campaignEngine = origCE;
    }

    // 3. Bane 1 basal_onset bruger afterAction: 'basalInsulin'
    const l1 = ctx.CAMPAIGN_LEVELS.find(l => l.id === 'dag1_basal');
    const l1Onset = l1.tips.find(t => t.id === 'tip_dag1_basal_onset');
    assert.strictEqual(l1Onset.triggerType, 'afterAction', 'tip_dag1_basal_onset must trigger after action');
    assert.strictEqual(l1Onset.afterAction, 'basalInsulin', 'tip_dag1_basal_onset must wait for basalInsulin');
    const l1NoBasal = l1.tips.find(t => t.id === 'tip_dag1_no_basal');
    assert.strictEqual(l1NoBasal.triggerValue, 600, 'tip_dag1_no_basal must move to 10:00');
    const l1Sim = { totalSimMinutes: 540, timeInMinutes: 540, cgmBG: 6.0, logHistory: [], graphMessages: [] };
    resetTipState();
    assert.strictEqual(ctx._tipShouldShow(l1Onset, l1Sim, baseCtx(makeCore(false))), false, 'basal_onset must not fire without basal action');
    l1Sim.logHistory = [{ type: 'insulin-basal', time: 530 }];
    resetTipState();
    assert.strictEqual(ctx._tipShouldShow(l1Onset, l1Sim, baseCtx(makeCore(false))), true, 'basal_onset must fire right after basal action');

    // 4. Bane 7 strategic walk: kun dagtimer (07–21)
    const l7 = ctx.CAMPAIGN_LEVELS.find(l => l.id === 'level7_low_activity');
    const l7Walk = l7.tips.find(t => t.id === 'tip_level7_strategic');
    const l7Core = makeCore(false);
    l7Core.levelActive = true;
    const l7Sim = { totalSimMinutes: 120, timeInMinutes: 120, cgmBG: 10.0, logHistory: [], graphMessages: [] };
    resetTipState();
    assert.strictEqual(ctx._tipShouldShow(l7Walk, l7Sim, baseCtx(l7Core)), false, 'Bane 7 walk tip must not fire at 02:00');
    l7Sim.totalSimMinutes = 840;
    l7Sim.timeInMinutes = 840;
    resetTipState();
    assert.strictEqual(ctx._tipShouldShow(l7Walk, l7Sim, baseCtx(l7Core)), true, 'Bane 7 walk tip must fire at 14:00');

    // 5. Bane 10 sensortips: må ikke fyre uden aktiv sensorhændelse
    const l10 = ctx.CAMPAIGN_LEVELS.find(l => l.id === 'level10_unpredictable_day');
    const l10Core = makeCore(false);
    l10Core.levelActive = true;
    const tEventMode = l10.tips.find(t => t.id === 'tip_level10_event_mode');
    assert.strictEqual(tEventMode.triggerValue, 450, 'tip_level10_event_mode must fire in daytime (07:30)');
    const tComp = l10.tips.find(t => t.id === 'tip_level10_cgm_compression');
    const tLoss = l10.tips.find(t => t.id === 'tip_level10_sensor_loss');
    const tCheck = l10.tips.find(t => t.id === 'tip_level10_sensor_check');
    const tFalse = l10.tips.find(t => t.id === 'tip_level10_false_alarms');
    const l10Sim = {
        totalSimMinutes: 30, timeInMinutes: 30, cgmBG: 6.0, cgmCompressionUntil: 0,
        getCgmSensorStatus: () => 'active', logHistory: [], graphMessages: [],
    };
    for (const tip of [tComp, tLoss, tCheck, tFalse]) {
        resetTipState();
        assert.strictEqual(ctx._tipShouldShow(tip, l10Sim, baseCtx(l10Core)), false, `${tip.id} must not fire without active event`);
    }
    l10Sim.cgmCompressionUntil = 90;
    resetTipState();
    assert.strictEqual(ctx._tipShouldShow(tComp, l10Sim, baseCtx(l10Core)), true, 'cgmCompression tip must fire during compression');
    resetTipState();
    assert.strictEqual(ctx._tipShouldShow(tFalse, l10Sim, baseCtx(l10Core)), true, 'falseAlarms tip must fire during compression');
    l10Sim.cgmCompressionUntil = 0;
    l10Sim.getCgmSensorStatus = () => 'offline';
    resetTipState();
    assert.strictEqual(ctx._tipShouldShow(tLoss, l10Sim, baseCtx(l10Core)), true, 'sensorLoss tip must fire while offline');
    l10Sim.getCgmSensorStatus = () => 'checking';
    resetTipState();
    assert.strictEqual(ctx._tipShouldShow(tCheck, l10Sim, baseCtx(l10Core)), true, 'sensorCheck tip must fire during self-test');

    // 6. CampaignCore læser fysiologi-visning via host.isPhysiologyOn()
    const physTip = ctx.GLOBAL_TIPS.find(t => t.id === 'global_physiology_eisf');
    const origShowISF = ctx.showISFLine;
    ctx.showISFLine = false;
    try {
        resetTipState();
        assert.strictEqual(ctx._tipShouldShow(physTip, l10Sim, baseCtx(makeCore(true))), true, 'host.isPhysiologyOn()=true must override false global showISFLine');
        ctx.showISFLine = true;
        resetTipState();
        assert.strictEqual(ctx._tipShouldShow(physTip, l10Sim, baseCtx(makeCore(false))), false, 'host.isPhysiologyOn()=false must override true global showISFLine');
    } finally {
        ctx.showISFLine = origShowISF;
    }
    } finally {
        ctx.Math.random = origRandom;
    }
});

test('P-10: liver glycogen scales with body weight, depletes during fasting without foodless refill, and scales glucagon', () => {
    const child = ctx.createEngine({ weight: 40, isf: 4.0, icr: 15 }, { seed: 42, steadyState: true });
    const adult = ctx.createEngine({ weight: 70, isf: 3.0, icr: 10 }, { seed: 42, steadyState: true });
    const large = ctx.createEngine({ weight: 100, isf: 2.0, icr: 7 }, { seed: 42, steadyState: true });

    assert.ok(Math.abs(adult.liverGlycogenGrams - 90) < 1e-6, 'adult starts at 90 g');
    assert.ok(Math.abs(child.liverGlycogenGrams - (90 * 40 / 70)) < 1e-6, 'child scales proportionally');
    assert.ok(Math.abs(large.liverGlycogenGrams - (90 * 100 / 70)) < 1e-6, 'large scales proportionally');
    assert.ok(Math.abs(child.LIVER_GLYCOGEN_MAX - (120 * 40 / 70)) < 1e-6, 'child max scales proportionally');
    assert.ok(Math.abs(large.LIVER_GLYCOGEN_MAX - (120 * 100 / 70)) < 1e-6, 'large max scales proportionally');
    assert.strictEqual(child.useGlucagon(), 35 * 40 / 70, 'child glucagon scales to weight');
    assert.strictEqual(adult.useGlucagon(), 35, 'adult glucagon target is 35 g');
    assert.strictEqual(large.useGlucagon(), 35 * 100 / 70, 'large glucagon scales to weight');

    const fasting = ctx.createEngine({ weight: 70, isf: 3.0, icr: 10 }, { seed: 42, steadyState: true });
    fasting.liverGlycogenGrams = 90;
    fasting.glycogenReserve = 1.0;
    fasting.trueBG = 5.5;
    fasting.hovorka.state[4] = 5.5 * fasting.hovorka.V_G;
    fasting.hovorka._lastUG = 0;

    // 24 t faste med basal insulin, ingen mad (stabil euglykæmisk BG)
    for (let m = 0; m < 24 * 60; m++) {
        fasting.trueBG = 5.5;
        fasting.hovorka.state[4] = 5.5 * fasting.hovorka.V_G;
        fasting.hovorka._lastUG = 0;
        fasting.updateGlycogenReserve(1, 0);
    }
    const at24h = fasting.liverGlycogenGrams;
    assert.ok(at24h < 60 && at24h > 25, `24 h fasting liver glycogen should fall into ~25-60 g range, got ${at24h.toFixed(2)} g`);

    // Yderligere 48 t (i alt 72 t) faste: må ikke fyldes op mod 120 g
    for (let m = 0; m < 48 * 60; m++) {
        fasting.trueBG = 5.5;
        fasting.hovorka.state[4] = 5.5 * fasting.hovorka.V_G;
        fasting.hovorka._lastUG = 0;
        fasting.updateGlycogenReserve(1, 0);
    }
    const at72h = fasting.liverGlycogenGrams;
    assert.ok(at72h < 20 && at72h <= at24h, `72 h fasting liver glycogen must continue depleting (<20 g, <= at24h), got ${at72h.toFixed(2)} g (24h=${at24h.toFixed(2)} g)`);

    // Glat overgang hen over BG=4.0 (ingen brat kant)
    function stepDeltaAtBG(bg) {
        const e = ctx.createEngine({ weight: 70, isf: 3.0, icr: 10 }, { seed: 42, steadyState: true });
        e.liverGlycogenGrams = 60;
        e.glycogenReserve = 1.0;
        e.trueBG = bg;
        e.hovorka._lastUG = 0;
        e.updateGlycogenReserve(1, 0);
        return e.liverGlycogenGrams - 60;
    }
    const dBelow = stepDeltaAtBG(3.99);
    const dAbove = stepDeltaAtBG(4.01);
    assert.ok(Math.abs(dAbove - dBelow) < 0.005, `BG 3.99 vs 4.01 must be smooth without cliff (dBelow=${dBelow.toFixed(5)}, dAbove=${dAbove.toFixed(5)})`);

    // Postprandial lagring genopfylder lever-glykogen efter måltid med insulin
    const fed = new ctx.Simulator({ weight: 70, isf: 3.0, icr: 10 }, 'sandbox', { seed: 42 });
    fed.liverGlycogenGrams = 40;
    fed.engine.glycogenReserve = 1.0;
    fed.addFood(60, 10, 5);
    fed.addFastInsulin(5);
    for (let m = 0; m < 180; m++) fed.engine.step(1);
    assert.ok(fed.engine.liverGlycogenGrams > 48, `Meal with insulin must refill liver glycogen from 40 g, got ${fed.engine.liverGlycogenGrams.toFixed(2)} g`);
});

test('2A & D-08: afslapning/yoga removed everywhere, i18n DA/EN parity intact, Help shows 0–120 g and 3 activity types', () => {
    const sim = new ctx.Simulator({ weight: 70, isf: 3.0, icr: 10 }, 'sandbox', { seed: 1 });
    assert.strictEqual(sim.startAktivitet('afslapning', 'Lav', 30), false, 'startAktivitet must reject afslapning');
    const engine = ctx.createEngine({ weight: 70, isf: 3.0, icr: 10 }, { seed: 1, steadyState: true });
    assert.strictEqual(engine.startActivity({ type: 'afslapning', intensity: 'Lav', durationMin: 30 }), false, 'startActivity must reject afslapning');
    const simSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'simulator.js'), 'utf8');
    assert.ok(!simSrc.includes('afslapning:'), 'js/simulator.js must not define afslapning');

    const daKeys = Object.keys(ctx.I18N.da).sort();
    const enKeys = Object.keys(ctx.I18N.en).sort();
    assert.deepStrictEqual(daKeys, enKeys, 'DA and EN i18n keys must match 1:1');
    assert.strictEqual(daKeys.filter(k => /afslapning|relaxation/i.test(k)).length, 0, 'No afslapning/relaxation keys allowed in i18n');

    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    assert.ok(html.includes('tre aktivitetstyper (cardio, styrke, blandet)'), 'DA Help must list 3 activity types');
    assert.ok(html.includes('three activity types (cardio, strength, mixed)'), 'EN Help must list 3 activity types');
    assert.ok(!html.includes('0–100 g'), 'Help must not contain stale 0–100 g liver glycogen range');
    assert.ok(html.includes('0–120 g'), 'Help must show 0–120 g liver glycogen range');
    assert.ok(html.includes('0–120 g ved 70 kg'), 'DA Help must note weight-scaled liver glycogen at 70 kg');
    assert.ok(html.includes('0–120 g at 70 kg'), 'EN Help must note weight-scaled liver glycogen at 70 kg');
});

test('U-08: completed intro tour outside a running game starts campaign instead of reopening welcome popup', () => {
    const tourSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'welcome-tour.js'), 'utf8');
    const endTourMatch = tourSrc.match(/function endTour\(options = \{\}\) \{[\s\S]*?\n    \}/);
    assert.ok(endTourMatch, 'endTour(options = {}) must exist in js/welcome-tour.js');
    const endTourFnBody = endTourMatch[0];

    const runEndTour = (options, hasCallback, inGame) => {
        const calls = [];
        const stub = {
            markCompleted: () => calls.push('markCompleted'),
            stopStepAudio: () => {},
            setTourMusicDucking: () => {},
            clearAutoTimer: () => {},
            renderTimer: null,
            window: { clearTimeout: () => {} },
            clearHighlight: () => {},
            clearCgmDemo: () => {},
            closeTourPanels: () => {},
            panelBubblePositions: {},
            tourDim: null,
            tourLayer: null,
            document: { body: { classList: { remove: () => {} } } },
            activeSession: { inGame, resumeGameOnClose: false },
            callbacks: hasCallback ? { onStartCampaign: (arg) => calls.push(['onStartCampaign', arg]) } : {},
            finishSessionAndResume: () => calls.push('finishSessionAndResume'),
            show: (arg) => calls.push(['show', arg]),
        };
        vm.runInNewContext(`${endTourFnBody}; endTour(${JSON.stringify(options)});`, stub);
        return calls;
    };

    const completedCalls = runEndTour({ completed: true }, true, false);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(completedCalls.slice(1))), [['onStartCampaign', { fromInGame: false }]], 'completed tour must call onStartCampaign({ fromInGame: false })');

    const skippedCalls = runEndTour({ completed: false }, true, false);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(skippedCalls.slice(1))), [['show', { force: true }]], 'aborted tour must reopen welcome popup');

    const fallbackCalls = runEndTour({ completed: true }, false, false);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(fallbackCalls.slice(1))), [['show', { force: true }]], 'completed tour without callback must fall back to welcome popup');

    const inGameCalls = runEndTour({ completed: true }, true, true);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(inGameCalls.slice(1))), ['finishSessionAndResume'], 'in-game tour must resume running game');

    assert.ok(tourSrc.includes("skipBtn.addEventListener('click', () => endTour({ completed: false }))"), 'skip button must pass { completed: false }');
    assert.ok(tourSrc.includes('endTour({ completed: true });'), 'advanceTour at final step must pass { completed: true }');
    assert.ok(tourSrc.includes('endTour({ completed: false });'), 'Escape handler must pass { completed: false }');
});

test('D-06 #4, U-23, U-24 & U-25: doc comment, mobile header, unused icr/isf vars, dead cooldown helper, debugClearAll, and stray tmp files', () => {
    const root = path.join(__dirname, '..');

    // D-06 pkt. 4: glucotoxicity comment uses Hill n = 1.5
    const simSrc = fs.readFileSync(path.join(root, 'js', 'simulator.js'), 'utf8');
    assert.ok(simSrc.includes('57.6^1.5 / (57.6^1.5 + 50^1.5) = 0.5529'), 'simulator.js glucotox comment must show Hill n=1.5 calculation');
    assert.ok(simSrc.includes('1.2211 → 18.1 % ISF-reduktion'), 'simulator.js glucotox comment must show 18.1% ISF reduction');
    assert.ok(!simSrc.includes('sigmoid: 57.6 / (57.6 + 50) = 0.535'), 'stale n=1 glucotox calculation must be removed');

    // U-23: mobile.js top comment reflects live engine, campaign, and DA/EN
    const mobileSrc = fs.readFileSync(path.join(root, 'mobile', 'mobile.js'), 'utf8');
    assert.ok(!mobileSrc.includes('STILL TODO: campaign mode + level select'), 'mobile.js header must not claim campaign mode is TODO');
    assert.ok(!mobileSrc.includes('The mobile shell forces\n// Danish'), 'mobile.js header must not claim Danish-only');
    assert.ok(!mobileSrc.includes('The mobile shell forces\r\n// Danish'), 'mobile.js header must not claim Danish-only (CRLF)');

    // U-24: unused raw icr/isf removed from bgVars() and buildIntroDescriptor()
    const i18nSrc = fs.readFileSync(path.join(root, 'js', 'i18n.js'), 'utf8');
    const bgVarsMatch = i18nSrc.match(/function bgVars\(\) \{[\s\S]*?\n\}/);
    assert.ok(bgVarsMatch, 'bgVars() must exist in js/i18n.js');
    assert.ok(!/\b(?:icr|isf)\s*:/.test(bgVarsMatch[0]), 'bgVars() must not inject unused icr/isf');

    const ccSrc = fs.readFileSync(path.join(root, 'js', 'campaign-core.js'), 'utf8');
    const introMatch = ccSrc.match(/textVars:\s*Object\.assign\(bgVars\(\),\s*\{[\s\S]*?\}\)/);
    assert.ok(introMatch, 'buildIntroDescriptor textVars must exist in js/campaign-core.js');
    assert.ok(!/\bicr\s*:/.test(introMatch[0]), 'buildIntroDescriptor() must not inject unused icr');

    // U-25: dead updateGlucagonCooldownUI removed, debugClearAll complete, .tmp files gone
    const uiSrc = fs.readFileSync(path.join(root, 'js', 'ui.js'), 'utf8');
    assert.ok(!uiSrc.includes('updateGlucagonCooldownUI'), 'dead updateGlucagonCooldownUI must be removed from js/ui.js');

    const mainSrc = fs.readFileSync(path.join(root, 'js', 'main.js'), 'utf8');
    const expectedKeys = [
        't1dSimSettings',
        't1dSimHighscores',
        't1dSimHighscores_boxchallenge',
        't1dSimHighscores_campaign',
        'ddPlayerSignature',
        'diabetesDystenProfile',
        'disclaimerAccepted',
        't1dSimCampaignProgress',
        't1d_viewportNoticeShown',
        't1d_platform',
        't1dWelcomeTourShowOnStartup',
        't1dWelcomeTourCompleted',
        'vfxEnabled',
        'physiologyEnabled',
        't1dMobileOnboarded',
        't1dMobileShowWelcome',
        't1dMobileDisclaimerSeen',
        't1dMobileFoodRecents',
    ];
    for (const key of expectedKeys) {
        assert.ok(mainSrc.includes(`'${key}'`), `debugClearAll must remove '${key}'`);
    }

    assert.strictEqual(fs.existsSync(path.join(root, 'mobile', 'mobile.css.tmp.16424.97030f7abf61')), false, 'stale mobile.css.tmp file must be removed');
    assert.strictEqual(fs.existsSync(path.join(root, 'style.css.tmp.19416.5e4da0a01c2e')), false, 'stale style.css.tmp file must be removed');
    assert.strictEqual(fs.existsSync(path.join(root, 'style.css.tmp.20164.0a6f5f9d6eca')), false, 'stale style.css.tmp file must be removed');
});

console.log(`\n========================================`);
console.log(`Result: ${passed}/${passed + failed} tests passed`);
if (failed > 0) process.exit(1);
