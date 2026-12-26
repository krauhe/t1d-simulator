// Kontrollér træning over midnat i Hvad Nu Hvis og afbrudt træning i Box
// Challenge med den rigtige Simulator og motor. Bevar den optjente vågentid.
// Kør filen alene, da harness.js opretter spillets sædvanlige browser-globals.
const assert = require('node:assert/strict');
const { Simulator, resetGraphArrays } = require('./harness.js');
const { createEngine } = require('../js/physiology-engine.js');

// Hvad Nu Hvis vælger det første midnatstidspunkt inden for 72 timer.
// Spring frem til dag 4, så spillets oprindelige start ligger udenfor.
for (const dt of [1, 0.5]) {
    for (const planned of [null, 60, 30]) {
        resetGraphArrays();
        const sim = new Simulator({}, 'boxchallenge', { seed: 282 });
        sim.boxes = [];
        sim.engine.reset();
        sim.engine.setNoise(false);
        sim.engine.modules.dawn = sim.engine.modules.dawnVariability = 0;
        sim.day = 4;
        sim.timeInMinutes = 23 * 60 + 45;
        sim.totalSimMinutes = 3 * 1440 + sim.timeInMinutes;
        sim.engine.initSteadyState();
        assert(sim.startAktivitet('cardio', 'Medium', planned));
        for (let t = 0; t < 15; t += dt) sim._tickPhysiology(dt);
        const midnight = sim.engineSnapshots.at(-1).snap;
        const beforeStop = structuredClone(midnight);
        assert.equal(midnight.state.totalSimMinutes, 4 * 1440);
        assert.equal(midnight.state.activeAktivitet.varighed, planned);

        for (let t = 0; t < 15; t += dt) sim._tickPhysiology(dt);
        if (planned !== 30) sim.stopAktivitet();
        const scenario = sim.exportInsightsScenario();
        assert.equal(scenario.events.length, 0, 'starten før midnat må ikke afspilles to gange');
        assert.equal(scenario.engineState.state.activeAktivitet.varighed, 30,
            'hele passets faktiske varighed skal følge med over midnat');
        const replay = createEngine({}, { seed: 283 });
        replay.importState(scenario.engineState);
        for (let t = 0; t < 15; t += dt) replay.step(dt);
        assert.equal(replay.activeAktivitet, null);
        for (let t = 0; t < 120; t += dt) {
            sim.engine.step(dt);
            replay.step(dt);
        }
        assert.equal(replay.trueBG, sim.trueBG);
        assert.equal(replay.lostSleepHoursTonight, sim.lostSleepHoursTonight);
        assert.deepEqual(midnight, beforeStop, 'hverken eksport eller stop må skrive i den gemte tilstand');
        console.log(`PASS: midnat, planlagt ${planned ?? 'åbent'} pas, faktisk 30 min, dt=${dt}`);
    }
}

for (const dt of [1, 0.5]) {
    for (const cause of ['hypo', 'dka', 'box']) {
        resetGraphArrays();
        const sim = new Simulator({}, 'boxchallenge', { seed: 282 });
        sim.boxes = [];
        sim.engine.setNoise(false);
        sim.totalSimMinutes = sim.timeInMinutes = 23 * 60;
        const advance = minutes => {
            for (let t = 0; t < minutes; t += dt) sim.engine.step(dt);
        };
        assert(sim.startAktivitet('cardio', 'Lav', 30));
        advance(5);
        sim.engine.consumeEvents();

        // Registrér også hændelser, som spillet normalt henter og fjerner ved
        // genstart. Et afbrudt pas må ikke udløse et ekstra spillerstyret stop.
        const emitted = [];
        const emit = sim.engine.emitEvent.bind(sim.engine);
        sim.engine.emitEvent = (type, ...args) => {
            emitted.push(type);
            return emit(type, ...args);
        };
        sim.loseLife(cause);
        assert.equal(sim.lives, 2);
        assert(!emitted.includes('activity-ended'));
        if (cause === 'box') {
            // Almindelig kontakt med en kasse nulstiller ikke kroppen.
            assert(sim.activeAktivitet && sim.sleepAwakeOpen);
            advance(25);
        } else {
            assert.equal(sim.activeAktivitet, null);
            assert.equal(sim.sleepAwakeOpen, false);
            assert.equal(sim.activeMotion.length, 0);
            assert.equal(sim.engine._activeExerciseAwakeInterval, null);
        }
        advance(30 - dt);
        assert(sim.isNightAwake());
        advance(dt);
        assert(!sim.isNightAwake());
        advance(60);
        const expectedMinutes = cause === 'box' ? 60 : 35;
        assert.equal(sim.sleepAwakeIntervals.length, 1);
        assert.equal(sim.sleepAwakeIntervals[0].endMin, 23 * 60 + expectedMinutes);
        assert(Math.abs(sim.lostSleepHoursTonight * 60 - expectedMinutes) < 1e-8);
        assert.equal(emitted.filter(type => type === 'activity-ended').length,
            cause === 'box' ? 1 : 0);
        console.log(`PASS: Box Challenge, ${cause}, ${expectedMinutes} vågne minutter, dt=${dt}`);
    }
}
