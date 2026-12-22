// =============================================================================
// CALIBRATION SCRIPT — Dietary fat → ketone pathway (BHB_DIET_FAT_FRAC alpha)
// =============================================================================
//
// Ét fast input til kostens fedtsyrebidrag. Morgenprøve, maksimum og
// gennemsnit beskriver forskellige udfald. 30 g og 15 g kulhydrat pr.
// dag ligger begge under Ozorans grænse på 50 g. De tidligere mål
// 0,3–0,5 og 0,5–1,5 mmol/L var valgte kalibreringsintervaller.
//
// Run with: tests/.bin/node.exe tests/calibrate-ketone-diet-fat.js
// =============================================================================

const { createSim, advanceTo, clampBG, runSchedule, applyParams } = require('./ketone-test-setup.cjs');

// Funktionsnavnene følger de historiske forsøg. I HTML hedder kapitlet nu I.

function scenarioG1(alpha) {
    // I.1: Normal day, 48h, 3 meals + basal, BG clamp 5.5 at 07:00
    const sim = createSim();
    applyParams(sim, { BHB_DIET_FAT_FRAC: alpha });
    sim.addLongInsulin(20, -2 * 60, true);
    advanceTo(sim, 7 * 60);
    clampBG(sim, 5.5);
    const schedule = [];
    for (let day = 0; day < 2; day++) {
        const d = day * 24 * 60;
        schedule.push(
            { time: (8 * 60) + d, food: [50, 5, 10], insulin: 5 },
            { time: (12 * 60) + d, food: [60, 10, 15], insulin: 6 },
            { time: (18 * 60) + d, food: [70, 15, 20], insulin: 7 },
            { time: (22 * 60) + d, basal: 20 }
        );
    }
    return runSchedule(sim, schedule, 48 * 60, 15);
}

function scenarioG2(alpha) {
    // I.2: Low-carb 30g/day, 72h
    const sim = createSim();
    applyParams(sim, { BHB_DIET_FAT_FRAC: alpha });
    sim.addLongInsulin(20, -2 * 60, true);
    advanceTo(sim, 8 * 60);
    clampBG(sim, 6.0);
    const schedule = [];
    for (let day = 0; day < 3; day++) {
        const d = day * 24 * 60;
        schedule.push(
            { time: (8 * 60) + d, food: [10, 5, 30], insulin: 1 },
            { time: (13 * 60) + d, food: [10, 5, 25], insulin: 1 },
            { time: (18 * 60) + d, food: [10, 5, 25], insulin: 1 },
            { time: (22 * 60) + d, basal: 20 }
        );
    }
    return runSchedule(sim, schedule, 72 * 60, 15);
}

function scenarioG6(alpha) {
    // I.6: 24h normal day + insulin removal at hour 24 (all insulin cleared) + 48h no insulin
    const sim = createSim();
    applyParams(sim, { BHB_DIET_FAT_FRAC: alpha });
    sim.addLongInsulin(14, -2 * 60, true);
    advanceTo(sim, 7 * 60);
    clampBG(sim, 5.5);
    const day1Schedule = [
        { time: 8 * 60, food: [50, 5, 10], insulin: 5 },
        { time: 12 * 60, food: [60, 10, 15], insulin: 6 },
        { time: 18 * 60, food: [70, 15, 20], insulin: 7 },
        { time: 22 * 60, basal: 14 },
    ];
    const day1 = runSchedule(sim, day1Schedule, 24 * 60);
    // Pump failure: ryd al insulin
    sim.activeFastInsulin = [];
    sim.activeLongInsulin = [];
    sim.lastInsulinTime = sim.totalSimMinutes - 12 * 60;
    sim.hovorka.state[2] = 0; sim.hovorka.state[3] = 0;
    sim.hovorka.state[6] = 0; sim.hovorka.state[7] = 0;
    sim.hovorka.state[8] = 0; sim.hovorka.state[9] = 0;
    sim.hovorka.state[13] = 0; sim.hovorka.state[14] = 0; sim.hovorka.state[15] = 0;
    const day2 = runSchedule(sim, [], 48 * 60);
    // Returnér kun day2 data (efter insulin removal) med korrigeret tid (24h+)
    return day2.map(s => ({ time: s.time + 24 * 60, bhb: s.bhb }));
}

function scenarioG5(alpha) {
    // I.5: 72h fast (no food), basal 14U pre-injected + daily re-inj
    const sim = createSim();
    applyParams(sim, { BHB_DIET_FAT_FRAC: alpha });
    sim.addLongInsulin(14, -2 * 60, true);
    advanceTo(sim, 8 * 60);
    clampBG(sim, 6.0);
    const schedule = [
        { time: 22 * 60, basal: 14 },
        { time: (22 + 24) * 60, basal: 14 },
        { time: (22 + 48) * 60, basal: 14 },
    ];
    return runSchedule(sim, schedule, 72 * 60, 15);
}

function scenarioG3(alpha) {
    // I.3: Keto <20g carbs, high fat, 72h
    const sim = createSim();
    applyParams(sim, { BHB_DIET_FAT_FRAC: alpha });
    sim.addLongInsulin(20, -2 * 60, true);
    advanceTo(sim, 8 * 60);
    clampBG(sim, 5.5);
    const schedule = [];
    for (let day = 0; day < 3; day++) {
        const d = day * 24 * 60;
        schedule.push(
            { time: (8 * 60) + d, food: [5, 10, 50], insulin: 0.5 },
            { time: (13 * 60) + d, food: [5, 20, 40], insulin: 0.5 },
            { time: (18 * 60) + d, food: [5, 15, 45], insulin: 0.5 },
            { time: (22 * 60) + d, basal: 20 }
        );
    }
    return runSchedule(sim, schedule, 72 * 60, 15);
}

// =============================================================================
// CALIBRATION SWEEP
// =============================================================================

function metrics(samples) {
    // Samme tidsvægtning som i HTML. Slutpunkterne tæller halvt ved ens trin.
    const area = samples.slice(1).reduce((sum, point, i) => sum +
        (point.time - samples[i].time) * (point.bhb + samples[i].bhb) / 2, 0);
    return { max: Math.max(...samples.map(s => s.bhb)), end: samples.at(-1).bhb,
        mean: area / (samples.at(-1).time - samples[0].time) };
}

if (require.main === module) {
    const alpha = createSim().BHB_DIET_FAT_FRAC;
    console.log('Ketone scenarios. BHB in mmol/L, BHB_DIET_FAT_FRAC = ' + alpha);
    for (const [label, scenario] of [['I.1', scenarioG1], ['I.2', scenarioG2],
        ['I.3', scenarioG3], ['I.5', scenarioG5]]) {
        const values = metrics(scenario(alpha));
        console.log(label + '   max ' + values.max.toFixed(3) + '   final ' +
            values.end.toFixed(3) + '   time-weighted mean ' + values.mean.toFixed(3));
    }
    const after = scenarioG6(alpha);
    console.log('I.6: removal of all insulin states after 24 h, not pump interruption.');
    for (const hour of [4, 8, 12, 24, 48]) {
        const sample = after.find(point => point.time === (24 + hour) * 60);
        if (!Number.isFinite(sample?.bhb)) throw new Error('Missing ketone measurement');
        console.log('  +' + hour + 'h   ' + sample.bhb.toFixed(2));
    }
}

module.exports = { scenarioG1, scenarioG2, scenarioG3, scenarioG5, scenarioG6, metrics };
