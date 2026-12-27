// =============================================================================
// VERIFY-10-SHORT-LEVELS.CJS — Numerisk verifikation af 10 korte baner (+ 10b)
// =============================================================================
//
// Kører standardkarakteren Erik (70 kg, ISF = 3,0, ICR = 10, fast seed) gennem
// den rigtige Simulator / PhysiologyEngine via tests/harness.js for alle 10
// kandidatbaner i "Eriks første uge hjemme" (Ep. 1–10) samt kandidat 10b
// (cardio efter frokost med aktiv måltidsinsulin).
//
// Kørsel:
//   tests/.bin/node.exe tests/verify-10-short-levels.cjs
//
// Formål:
//   1. Levere reproducerbare, numeriske målinger (bund, tid til stigning/fald,
//      top, slut-BG, udsving, TIR/TBR, normoPoints, IOB, CGM-lag, FFA-resistens)
//      til docs/reviews/2026-12-27_10-korte-baner-fysiologi-spec.md.
//   2. Verificere med assertions at hver bane faktisk producerer det ønskede,
//      tydelige fysiologiske læringssignal uden at ændre modellens tidskonstanter.
// =============================================================================

'use strict';

const assert = require('assert');
const {
    Simulator,
    FOODS,
    resetGraphArrays,
    setSimulatorBG,
} = require('./harness.js');

const SEED = 20261227;
const ERIK_PROFILE = Object.freeze({
    weight: 70,
    isf: 3.0,
    icr: 10,
    characterId: 'erik',
});

// -----------------------------------------------------------------------------
// Hjælpefunktioner
// -----------------------------------------------------------------------------

function formatClock(absMinutes) {
    const wrapped = ((Math.round(absMinutes) % 1440) + 1440) % 1440;
    const h = Math.floor(wrapped / 60);
    const m = wrapped % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function round(val, dec = 2) {
    if (!Number.isFinite(val)) return NaN;
    const p = 10 ** dec;
    return Math.round(val * p) / p;
}

/**
 * Opretter en deterministisk Erik-simulator med injiceret levelConfig.
 * Vi deaktiverer kun insulinVariability når vi vil sammenligne rene timing-
 * eller dosiseffekter uden per-injektion RNG-støj mellem arme — og holder
 * ellers modellen standard.
 */
function createErikSim({
    startTimeMinutes,
    startBG = 5.5,
    dawnEffectEnabled = false,
    basalPreInjected = true,
    basalPreInjectedAgeHours = 12,
    basalPreInjectedDurationHours = 28,
    noiseEnabled = false,
    disableInsulinVariability = true,
    seed = SEED,
    dayShift = 0,
}) {
    resetGraphArrays();
    const absStart = startTimeMinutes + dayShift * 1440;
    const sim = new Simulator(ERIK_PROFILE, 'campaign', {
        seed,
        levelConfig: {
            startTimeMinutes: absStart,
            startBG,
            physics: {
                weightTrackingEnabled: false,
                dawnEffectEnabled,
                basalPreInjected,
                basalPreInjectedAgeHours,
                basalPreInjectedDurationHours,
                cgmSensorFaultsEnabled: false,
            },
        },
    });
    sim.engine.setNoise(noiseEnabled);
    if (disableInsulinVariability) {
        // Slå stokastisk PK-variation fra for fair A/B-sammenligninger mellem arme
        sim.engine.modules.insulinVariability = 0;
        sim.engine.modules.dawnVariability = 0;
        // Neutralisér sessions-bioavailabilitet til standardfastsatte værdier?
        // Nej: behold motorens faste sessionBioavFast/Basal (0.78/0.82), så
        // niveauerne svarer til rigtigt spil.
    }
    return sim;
}

function addFoodKey(sim, key, scale = 1) {
    const f = FOODS[key];
    assert(f, `Ukendt FOODS-nøgle: ${key}`);
    sim.addFood(
        f.carbs * scale,
        f.protein * scale,
        f.fat * scale,
        f.icon,
        f.weight * scale,
        f.carbType,
        f.eatTimeMin
    );
}

/**
 * Kører simulation i 1-minuts skridt fra nu til `durationMin` og logger en
 * række hvert minut. Undervejs kan `actions` fyres på præcise relative minutter.
 */
function runTrace(sim, durationMin, actions = [], options = {}) {
    const measureStartRel = options.measureStartRel || 0;
    const simSpeedPerStep = options.simSpeed || 60; // 60 => 1 sim-min pr. tick(1.0)
    const rows = [];
    const actionMap = new Map();
    for (const act of actions) {
        const list = actionMap.get(act.atMin) || [];
        list.push(act.fn);
        actionMap.set(act.atMin, list);
    }

    const t0 = sim.totalSimMinutes;
    const startPoints = sim.normoPoints;
    const stepMinutes = simSpeedPerStep / 60;

    // Reset points ved measureStartRel, hvis varm-start-forhistorie er kørt inde i runTrace
    let pointsAtMeasureStart = startPoints;

    const recordRow = (relMin) => {
        rows.push({
            relMin,
            absMin: sim.totalSimMinutes,
            clock: formatClock(sim.totalSimMinutes),
            trueBG: sim.trueBG,
            cgmBG: sim.cgmBG,
            iob: sim.engine.displayIOB,
            cob: sim.cob,
            basalRate: sim.engine.basalInsulinRate || 0,
            egp: sim.hovorka._lastEGP || 0,
            ug: sim.hovorka._lastUG || 0,
            x3: sim.hovorka.state[9] || 0,
            ffaResist: sim.engine.ffaResistanceFactor || 1.0,
            normoPoints: sim.normoPoints,
        });
    };

    // Fyr actions ved t=0 før første måling
    if (actionMap.has(0)) {
        for (const fn of actionMap.get(0)) fn(sim);
    }
    recordRow(0);

    sim.simulationSpeed = simSpeedPerStep;
    let rel = 0;
    while (rel < durationMin - 1e-9) {
        sim.update(1.0);
        rel = sim.totalSimMinutes - t0;
        const roundedRel = Math.round(rel);
        if (Math.abs(rel - roundedRel) < 1e-6 && roundedRel === measureStartRel) {
            pointsAtMeasureStart = sim.normoPoints;
        }
        if (Math.abs(rel - roundedRel) < 1e-6 && actionMap.has(roundedRel) && roundedRel > 0) {
            for (const fn of actionMap.get(roundedRel)) fn(sim);
        }
        recordRow(roundedRel);
    }

    return {
        rows,
        pointsAtMeasureStart,
        sim,
    };
}

/**
 * Udregner nøgletal på et delvindue [fromRel, toRel] af en trace.
 */
function summarizeTrace(rows, fromRel, toRel, baselineBGOverride = null, refEventRel = null) {
    const slice = rows.filter(r => r.relMin >= fromRel && r.relMin <= toRel);
    assert(slice.length > 0, `Tomt målevindue [${fromRel}, ${toRel}]`);

    const startRow = slice[0];
    const endRow = slice[slice.length - 1];
    const baseBG = baselineBGOverride != null ? baselineBGOverride : startRow.trueBG;
    const refMin = refEventRel != null ? refEventRel : fromRel;

    let minRow = slice[0];
    let maxRow = slice[0];
    let maxAbsDiff = 0;
    let maxDiffRow = slice[0];
    let maxFfaResist = 1.0;
    let maxEgp = 0;
    let minEgp = Infinity;
    let minBasalRate = Infinity;
    let maxBasalRate = 0;

    let inTarget = 0;
    let below4 = 0;
    let below3 = 0;
    let above10 = 0;

    let rise03Min = null;
    let drop03Min = null;

    for (const r of slice) {
        if (r.trueBG < minRow.trueBG) minRow = r;
        if (r.trueBG > maxRow.trueBG) maxRow = r;
        const diff = Math.abs(r.trueBG - r.cgmBG);
        if (diff > maxAbsDiff) {
            maxAbsDiff = diff;
            maxDiffRow = r;
        }
        if (r.ffaResist > maxFfaResist) maxFfaResist = r.ffaResist;
        if (r.egp > maxEgp) maxEgp = r.egp;
        if (r.egp < minEgp) minEgp = r.egp;
        if (r.basalRate < minBasalRate) minBasalRate = r.basalRate;
        if (r.basalRate > maxBasalRate) maxBasalRate = r.basalRate;

        if (r.trueBG >= 4.0 && r.trueBG <= 10.0) inTarget++;
        if (r.trueBG < 4.0) below4++;
        if (r.trueBG < 3.0) below3++;
        if (r.trueBG > 10.0) above10++;

        if (r.relMin >= refMin) {
            if (rise03Min === null && r.trueBG - baseBG >= 0.3) {
                rise03Min = r.relMin - refMin;
            }
            if (drop03Min === null && baseBG - r.trueBG >= 0.3) {
                drop03Min = r.relMin - refMin;
            }
        }
    }

    const n = slice.length;
    const points = endRow.normoPoints - startRow.normoPoints;
    const atRel = (rel) => rows.find(r => r.relMin === rel);

    return {
        startBG: round(startRow.trueBG, 2),
        startCgm: round(startRow.cgmBG, 2),
        minBG: round(minRow.trueBG, 2),
        minClock: minRow.clock,
        minRel: minRow.relMin - refMin,
        peakBG: round(maxRow.trueBG, 2),
        peakClock: maxRow.clock,
        peakRel: maxRow.relMin - refMin,
        endBG: round(endRow.trueBG, 2),
        endCgm: round(endRow.cgmBG, 2),
        swing: round(maxRow.trueBG - minRow.trueBG, 2),
        rise03Min,
        drop03Min,
        tirPct: round((inTarget / n) * 100, 1),
        tbr4Pct: round((below4 / n) * 100, 1),
        tbr3Pct: round((below3 / n) * 100, 1),
        tar10Pct: round((above10 / n) * 100, 1),
        points: round(points, 2),
        maxTrueCgmDiff: round(maxAbsDiff, 2),
        maxDiffClock: maxDiffRow.clock,
        maxDiffTrue: round(maxDiffRow.trueBG, 2),
        maxDiffCgm: round(maxDiffRow.cgmBG, 2),
        maxFfaResist: round(maxFfaResist, 3),
        minBasalRate: round(minBasalRate, 2),
        maxBasalRate: round(maxBasalRate, 2),
        minEgp: round(minEgp, 4),
        maxEgp: round(maxEgp, 4),
        atRel,
    };
}

/**
 * Estimerer den tidsforskydning (lag i minutter, 0..30) hvor cgmBG[t + lag]
 * bedst matcher trueBG[t] målt ved laveste RMSE over vinduet.
 */
function estimateCgmLagMinutes(rows, fromRel, toRel) {
    const byMin = new Map(rows.map(r => [r.relMin, r]));
    let bestLag = 0;
    let bestRmse = Infinity;
    const errors = [];
    for (let lag = 0; lag <= 30; lag++) {
        let sumSq = 0;
        let count = 0;
        for (let t = fromRel; t <= toRel - lag; t++) {
            const a = byMin.get(t);
            const b = byMin.get(t + lag);
            if (!a || !b) continue;
            const d = a.trueBG - b.cgmBG;
            sumSq += d * d;
            count++;
        }
        const rmse = count > 0 ? Math.sqrt(sumSq / count) : Infinity;
        errors.push({ lag, rmse: round(rmse, 4) });
        if (rmse < bestRmse) {
            bestRmse = rmse;
            bestLag = lag;
        }
    }
    return { bestLag, bestRmse: round(bestRmse, 4), zeroLagRmse: errors[0].rmse };
}

function header(title) {
    console.log('\n' + '='.repeat(88));
    console.log(title);
    console.log('='.repeat(88));
}

// =============================================================================
// SCENARIE 1–10 + 10b
// =============================================================================

const results = {};

// -----------------------------------------------------------------------------
// Ep. 1 — Bananen på køkkenbordet
// Vindue: 15:00–18:00 (180 min) + 2 t varm-start-forhistorie 13:00–15:00 (120 min)
// Start-BG: ~4,4 mmol/L kl. 15:00
// -----------------------------------------------------------------------------
header('Ep. 1 — Bananen på køkkenbordet (13:00–18:00, aktivt 15:00–18:00, start ~4,4 mmol/L)');
{
    const run = (bananPortions) => {
        const sim = createErikSim({
            startTimeMinutes: 13 * 60,
            startBG: 4.4,
            dawnEffectEnabled: false,
            basalPreInjected: true,
            basalPreInjectedAgeHours: 5,      // givet kl. 08:00 -> midt i stabilt plateau
            basalPreInjectedDurationHours: 28,
        });
        const actions = bananPortions > 0
            ? [{ atMin: 120, fn: (s) => addFoodKey(s, 'banan', bananPortions) }]
            : [];
        const { rows } = runTrace(sim, 300, actions, { measureStartRel: 120 });
        return summarizeTrace(rows, 120, 300, rows[120].trueBG, 120);
    };

    const none = run(0);
    const one = run(1);
    const two = run(2);
    const three = run(3);
    results.ep1 = { none, one, two, three };

    console.table({
        'Ingen handling (0 g)': { start: none.startBG, min: none.minBG, minT: none.minClock, rise03m: none.rise03Min, peak: none.peakBG, peakT: none.peakClock, end: none.endBG, pts: none.points },
        '1× banan (5,9 g KH)':  { start: one.startBG,  min: one.minBG,  minT: one.minClock,  rise03m: one.rise03Min,  peak: one.peakBG,  peakT: one.peakClock,  end: one.endBG,  pts: one.points },
        '2× banan (11,8 g KH)': { start: two.startBG,  min: two.minBG,  minT: two.minClock,  rise03m: two.rise03Min,  peak: two.peakBG,  peakT: two.peakClock,  end: two.endBG,  pts: two.points },
        '3× banan (17,7 g KH)': { start: three.startBG, min: three.minBG, minT: three.minClock, rise03m: three.rise03Min, peak: three.peakBG, peakT: three.peakClock, end: three.endBG, pts: three.points },
    });

    assert(one.peakBG > none.peakBG + 0.5, 'Ep. 1: 1× banan skal løfte BG > 0,5 mmol/L over ingen handling');
    assert(one.points > none.points, 'Ep. 1: 1× banan skal give flere normoPoints end ingen handling');
    assert(one.rise03Min !== null && one.rise03Min <= 30, 'Ep. 1: Stigning >= 0,3 mmol/L skal ses inden for 30 min');
}

// -----------------------------------------------------------------------------
// Ep. 2 — Den første korrektion
// Vindue: 16:00–20:00 (240 min) + 2 t forhistorie 14:00–16:00 (120 min)
// Start-BG: ~8,5 mmol/L kl. 16:00
// -----------------------------------------------------------------------------
header('Ep. 2 — Den første korrektion (14:00–20:00, aktivt 16:00–20:00, start ~8,5 mmol/L)');
{
    const run = (dose) => {
        const sim = createErikSim({
            startTimeMinutes: 14 * 60,
            startBG: 8.5,
            dawnEffectEnabled: false,
            basalPreInjected: true,
            basalPreInjectedAgeHours: 6,      // givet kl. 08:00 -> plateau
            basalPreInjectedDurationHours: 28,
        });
        const actions = dose > 0
            ? [{ atMin: 120, fn: (s) => s.addFastInsulin(dose) }]
            : [];
        const { rows } = runTrace(sim, 360, actions, { measureStartRel: 120 });
        const sum = summarizeTrace(rows, 120, 360, rows[120].trueBG, 120);
        return { sum, baseDrift: rows[360].trueBG - rows[120].trueBG };
    };

    const d0 = run(0);
    const d05 = run(0.5);
    const d10 = run(1.0);
    results.ep2 = { d0: d0.sum, d05: d05.sum, d10: d10.sum };

    console.table({
        '0,0 E (ingen)': { start: d0.sum.startBG, drop03m: d0.sum.drop03Min, min: d0.sum.minBG, minT: d0.sum.minClock, end: d0.sum.endBG, pts: d0.sum.points },
        '0,5 E hurtig':  { start: d05.sum.startBG, drop03m: d05.sum.drop03Min, min: d05.sum.minBG, minT: d05.sum.minClock, end: d05.sum.endBG, pts: d05.sum.points },
        '1,0 E hurtig':  { start: d10.sum.startBG, drop03m: d10.sum.drop03Min, min: d10.sum.minBG, minT: d10.sum.minClock, end: d10.sum.endBG, pts: d10.sum.points },
    });

    assert(d05.sum.endBG < d0.sum.endBG - 0.5, 'Ep. 2: 0,5 E skal sænke slut-BG markant ift. 0 E');
    assert(d10.sum.endBG < d05.sum.endBG - 0.5, 'Ep. 2: 1,0 E skal sænke slut-BG mere end 0,5 E');
    assert(d05.sum.drop03Min !== null && d05.sum.drop03Min >= 20, 'Ep. 2: 0,5 E skal vise absorptionsforsinkelse (>= 20 min før 0,3 mmol/L fald)');
}

// -----------------------------------------------------------------------------
// Ep. 3 — Forspringet før snacken
// Vindue: 15:00–19:00 (240 min), banan kl. 16:00 (rel 60) + 0,5 E ved -30/-15/0/+15
// -----------------------------------------------------------------------------
header('Ep. 3 — Forspringet før snacken (15:00–19:00, banan kl. 16:00 + 0,5 E)');
{
    const run = (offsetMin, bananPortions = 1, startBG = 5.8) => {
        const sim = createErikSim({
            startTimeMinutes: 15 * 60,
            startBG,
            dawnEffectEnabled: false,
            basalPreInjected: true,
            basalPreInjectedAgeHours: 7,
            basalPreInjectedDurationHours: 28,
        });
        const actions = [
            { atMin: 60 + offsetMin, fn: (s) => s.addFastInsulin(0.5) },
            { atMin: 60, fn: (s) => addFoodKey(s, 'banan', bananPortions) },
        ];
        const { rows } = runTrace(sim, 240, actions);
        return summarizeTrace(rows, 0, 240, rows[0].trueBG, 60);
    };

    const timings = [-30, -15, 0, 15];
    const table1 = {};
    const table2 = {};
    results.ep3 = { singleBanana: {}, doubleBanana: {} };
    for (const off of timings) {
        const label = off < 0 ? `${Math.abs(off)} min før` : off === 0 ? 'Samtidig (0 min)' : `${off} min efter`;
        const s1 = run(off, 1, 5.8);
        results.ep3.singleBanana[off] = s1;
        table1[label] = { start: s1.startBG, min: s1.minBG, minT: s1.minClock, peak: s1.peakBG, peakT: s1.peakClock, end: s1.endBG, swing: s1.swing, pts: s1.points };

        const s2 = run(off, 2, 5.8);
        results.ep3.doubleBanana[off] = s2;
        table2[label] = { start: s2.startBG, min: s2.minBG, minT: s2.minClock, peak: s2.peakBG, peakT: s2.peakClock, end: s2.endBG, swing: s2.swing, pts: s2.points };
    }
    console.log('--- 1× banan (5,9 g KH) + 0,5 E ---');
    console.table(table1);
    console.log('--- 2× banan (11,8 g KH) + 0,5 E (reference) ---');
    console.table(table2);

    assert(results.ep3.singleBanana[-30].peakBG < results.ep3.singleBanana[15].peakBG,
        'Ep. 3: Bolus 30 min før skal give lavere top end 15 min efter');
    assert(results.ep3.singleBanana[-15].peakBG < results.ep3.singleBanana[0].peakBG,
        'Ep. 3: Bolus 15 min før skal give lavere top end samtidig');
}

// -----------------------------------------------------------------------------
// Ep. 4 — Selv ved roret i kaffepausen (14:00–18:00 + 2 t forhistorie)
// -----------------------------------------------------------------------------
header('Ep. 4 — Selv ved roret i kaffepausen (12:00–18:00, aktivt 14:00–18:00, start ~6,0)');
{
    const combos = [
        { name: '2× banan (11,8 g) + 1,0 E samtidig',  food: 'banan',      scale: 2, dose: 1.0, bolusOff: 0 },
        { name: '2× druesukker (6 g) + 0,5 E samtidig', food: 'druesukker', scale: 2, dose: 0.5, bolusOff: 0 },
        { name: '2× slik (9,2 g) + 1,0 E (-15 min)',    food: 'slik',       scale: 2, dose: 1.0, bolusOff: -15 },
        { name: '3× chokolade (9,6 g) + 1,0 E (-10 m)', food: 'chokolade',  scale: 3, dose: 1.0, bolusOff: -10 },
        { name: '1× juice (24 g) + 1,5 E (-15 min)',    food: 'juice',      scale: 1, dose: 1.5, bolusOff: -15 },
        { name: '1× juice (24 g) + 1,5 E samtidig',     food: 'juice',      scale: 1, dose: 1.5, bolusOff: 0 },
    ];
    const table = {};
    results.ep4 = {};
    for (const c of combos) {
        const sim = createErikSim({
            startTimeMinutes: 12 * 60,
            startBG: 6.0,
            dawnEffectEnabled: false,
            basalPreInjected: true,
            basalPreInjectedAgeHours: 4,
            basalPreInjectedDurationHours: 28,
        });
        const eatAt = 120;
        const actions = [
            { atMin: eatAt + c.bolusOff, fn: (s) => s.addFastInsulin(c.dose) },
            { atMin: eatAt, fn: (s) => addFoodKey(s, c.food, c.scale) },
        ];
        const { rows } = runTrace(sim, 360, actions, { measureStartRel: 120 });
        const sum = summarizeTrace(rows, 120, 360, rows[120].trueBG, 120);
        results.ep4[c.name] = sum;
        table[c.name] = { start: sum.startBG, min: sum.minBG, peak: sum.peakBG, peakT: sum.peakClock, end: sum.endBG, swing: sum.swing, tir: sum.tirPct, pts: sum.points };
    }
    console.table(table);

    assert(results.ep4['1× juice (24 g) + 1,5 E (-15 min)'].peakBG < results.ep4['1× juice (24 g) + 1,5 E samtidig'].peakBG,
        'Ep. 4: 15 min forspring til juice skal sænke kurvetoppen');
}

// -----------------------------------------------------------------------------
// Ep. 5 — Mellem måltiderne (Basal)
// Vindue: 09:30–15:30 (360 min) + forhistorie 07:00–09:30 (150 min), udløbet basal
// -----------------------------------------------------------------------------
header('Ep. 5 — Mellem måltiderne / Basal (07:00–15:30, aktivt 09:30–15:30, udløbet basal)');
{
    const run = (giveBasal, basalAgeHours, basalDurHours) => {
        const sim = createErikSim({
            startTimeMinutes: 7 * 60,
            startBG: 5.8,
            dawnEffectEnabled: false,
            basalPreInjected: true,
            basalPreInjectedAgeHours: basalAgeHours,
            basalPreInjectedDurationHours: basalDurHours,
        });
        const basalDose = sim.basalDose;
        const actions = giveBasal
            ? [{ atMin: 150, fn: (s) => s.addLongInsulin(basalDose) }]
            : [];
        const { rows } = runTrace(sim, 510, actions, { measureStartRel: 150 });
        const sum = summarizeTrace(rows, 150, 510, rows[150].trueBG, 150);
        // Find tid fra injektion kl. 09:30 til basalRate >= 50% og >= 90% af steady-state
        const ssRate = sim.hovorkaSteadyStateBasalRate;
        const halfRow = rows.find(r => r.relMin >= 150 && r.basalRate >= ssRate * 0.5);
        const fullRow = rows.find(r => r.relMin >= 150 && r.basalRate >= ssRate * 0.9);
        const at1130 = rows.find(r => r.relMin === 270);
        const at1330 = rows.find(r => r.relMin === 390);
        return {
            basalDose,
            ssRate: round(ssRate, 2),
            sum,
            halfMin: halfRow ? halfRow.relMin - 150 : null,
            fullMin: fullRow ? fullRow.relMin - 150 : null,
            bg0930: round(rows[150].trueBG, 2),
            bg1130: round(at1130.trueBG, 2),
            bg1330: round(at1330.trueBG, 2),
            basal0930: round(rows[150].basalRate, 2),
            basal1130: round(at1130.basalRate, 2),
            basal1330: round(at1330.basalRate, 2),
            egp0930: round(rows[150].egp, 4),
            egp1530: round(rows[510].egp, 4),
        };
    };

    // Basal givet 24 t før 07:00 med varighed 26 t => i nedtrapning fra kl. 03:00, helt tom kl. 09:00
    const none = run(false, 24, 26);
    const given = run(true, 24, 26);
    // Reference: helt uden medbragt basal (basalPreInjected: false)
    const runEmpty = (giveBasal) => {
        const sim = createErikSim({
            startTimeMinutes: 7 * 60,
            startBG: 5.8,
            dawnEffectEnabled: false,
            basalPreInjected: false,
        });
        const actions = giveBasal
            ? [{ atMin: 150, fn: (s) => s.addLongInsulin(s.basalDose) }]
            : [];
        const { rows } = runTrace(sim, 510, actions, { measureStartRel: 150 });
        return {
            basalDose: sim.basalDose,
            sum: summarizeTrace(rows, 150, 510, rows[150].trueBG, 150),
            bg0930: round(rows[150].trueBG, 2),
            bg1130: round(rows[270].trueBG, 2),
            bg1330: round(rows[390].trueBG, 2),
            egp0930: round(rows[150].egp, 4),
            egp1530: round(rows[510].egp, 4),
        };
    };
    const emptyNone = runEmpty(false);
    const emptyGiven = runEmpty(true);
    results.ep5 = { none, given, emptyNone, emptyGiven };

    console.log(`Eriks basalDose: ${given.basalDose} E (steady-state rate: ${given.ssRate} mU/min)`);
    console.table({
        'Udløbet (24t/26t) — ingen basal':   { bg0930: none.bg0930, bg1130: none.bg1130, bg1330: none.bg1330, peak: none.sum.peakBG, end: none.sum.endBG, egp0930: none.egp0930, egp1530: none.egp1530, pts: none.sum.points },
        'Udløbet (24t/26t) — basal kl 09:30': { bg0930: given.bg0930, bg1130: given.bg1130, bg1330: given.bg1330, peak: given.sum.peakBG, end: given.sum.endBG, egp0930: given.egp0930, egp1530: given.egp1530, pts: given.sum.points, bHalfM: given.halfMin, b90M: given.fullMin },
        'Helt tom — ingen basal':            { bg0930: emptyNone.bg0930, bg1130: emptyNone.bg1130, bg1330: emptyNone.bg1330, peak: emptyNone.sum.peakBG, end: emptyNone.sum.endBG, egp0930: emptyNone.egp0930, egp1530: emptyNone.egp1530, pts: emptyNone.sum.points },
        'Helt tom — basal kl 09:30':         { bg0930: emptyGiven.bg0930, bg1130: emptyGiven.bg1130, bg1330: emptyGiven.bg1330, peak: emptyGiven.sum.peakBG, end: emptyGiven.sum.endBG, egp0930: emptyGiven.egp0930, egp1530: emptyGiven.egp1530, pts: emptyGiven.sum.points },
    });

    assert(none.sum.endBG > none.bg0930 + 3.0, 'Ep. 5: Uden basal skal BG stige markant (> 3 mmol/L) pga. EGP');
    assert(given.sum.endBG < none.sum.endBG - 2.0, 'Ep. 5: Basal kl. 09:30 skal dæmpe slut-BG markant ift. ingen basal');
    assert(given.halfMin !== null && given.halfMin >= 45, 'Ep. 5: Basalopstart skal være gradvis');
}

// -----------------------------------------------------------------------------
// Ep. 6 — Morgenstigningen (Dawn & IOB)
// Vindue: 04:30–10:30 (360 min) + natforhistorie 01:00–04:30 (210 min)
// Dækkende basal + aktiv dawn
// -----------------------------------------------------------------------------
header('Ep. 6 — Morgenstigningen / Dawn & IOB (01:00–10:30, aktivt 04:30–10:30)');
{
    const run = (bolusActions) => {
        const sim = createErikSim({
            startTimeMinutes: 1 * 60,
            startBG: 5.5,
            dawnEffectEnabled: true,
            basalPreInjected: true,
            basalPreInjectedAgeHours: 10,     // givet kl. 15:00 i går -> plateau dækker hele natten + morgen
            basalPreInjectedDurationHours: 28,
        });
        const actions = bolusActions.map(b => ({
            atMin: 210 + b.relAfter0430,
            fn: (s) => s.addFastInsulin(b.dose),
        }));
        const { rows } = runTrace(sim, 570, actions, { measureStartRel: 210 });
        const sum = summarizeTrace(rows, 210, 570, rows[210].trueBG, 210);
        const at2nd = rows.find(r => r.relMin === 210 + 150 + 45);
        return {
            sum,
            bg0430: round(rows[210].trueBG, 2),
            bg0700: round(rows[210 + 150].trueBG, 2),
            bg0800: round(rows[210 + 210].trueBG, 2),
            iobAt2nd: round(at2nd.iob, 2),
            dawnAmp: round(sim.engine._dawnAmplitude, 3),
            dawnPeakMin: round(sim.engine._dawnPeakMinutes, 0),
        };
    };

    const none = run([]);
    // Korrektion kl. 07:00 (relAfter0430 = 150 min)
    const c05 = run([{ relAfter0430: 150, dose: 0.5 }]);
    const c10 = run([{ relAfter0430: 150, dose: 1.0 }]);
    const dbl = run([{ relAfter0430: 150, dose: 1.0 }, { relAfter0430: 195, dose: 1.0 }]);
    results.ep6 = { none, c05, c10, dbl };

    console.log(`Dawn-amplitude (seed=${SEED}, variabilitet=0): ${none.dawnAmp}, peak kl. ${formatClock(none.dawnPeakMin)}`);
    console.table({
        '0,0 E (kun basal + dawn)':       { bg0430: none.bg0430, bg0700: none.bg0700, peak: none.sum.peakBG, peakT: none.sum.peakClock, min: none.sum.minBG, end: none.sum.endBG, tbr4: none.sum.tbr4Pct, pts: none.sum.points },
        '0,5 E kl. 07:00':                { bg0430: c05.bg0430,  bg0700: c05.bg0700,  peak: c05.sum.peakBG,  peakT: c05.sum.peakClock,  min: c05.sum.minBG,  end: c05.sum.endBG,  tbr4: c05.sum.tbr4Pct,  pts: c05.sum.points },
        '1,0 E kl. 07:00':                { bg0430: c10.bg0430,  bg0700: c10.bg0700,  peak: c10.sum.peakBG,  peakT: c10.sum.peakClock,  min: c10.sum.minBG,  end: c10.sum.endBG,  tbr4: c10.sum.tbr4Pct,  pts: c10.sum.points },
        '1,0 E kl. 07:00 + 1,0 E kl. 07:45': { bg0430: dbl.bg0430, bg0700: dbl.bg0700, peak: dbl.sum.peakBG, peakT: dbl.sum.peakClock, min: dbl.sum.minBG, end: dbl.sum.endBG, tbr4: dbl.sum.tbr4Pct, pts: dbl.sum.points, iob45m: dbl.iobAt2nd },
    });

    assert(none.sum.peakBG > none.bg0430 + 0.5, 'Ep. 6: Dawn skal løfte morgen-BG > 0,5 mmol/L over kl. 04:30');
    assert(dbl.sum.endBG < c10.sum.endBG - 0.8, 'Ep. 6: Dobbeltdosis (stacking) skal give markant lavere slut-BG end enkelt 1,0 E');
}

// -----------------------------------------------------------------------------
// Ep. 7 — Sensoren og bloddråben (Sandt BG vs. CGM)
// Vindue: 15:00–18:00 (180 min) + 90 min forhistorie 13:30–15:00
// Hurtig ændring: juice (24 g) kl. 15:10 + hurtiginsulin 2,5 E kl. 15:30
// -----------------------------------------------------------------------------
header('Ep. 7 — Sensoren og bloddråben (13:30–18:00, aktivt 15:00–18:00)');
{
    const run = (noiseEnabled) => {
        const sim = createErikSim({
            startTimeMinutes: 13 * 60 + 30,
            startBG: 5.5,
            dawnEffectEnabled: false,
            basalPreInjected: true,
            basalPreInjectedAgeHours: 6,
            basalPreInjectedDurationHours: 28,
            noiseEnabled,
        });
        const actions = [
            { atMin: 100, fn: (s) => addFoodKey(s, 'juice', 1) },      // kl. 15:10
            { atMin: 120, fn: (s) => s.addFastInsulin(2.5) },           // kl. 15:30
        ];
        const { rows } = runTrace(sim, 270, actions, { measureStartRel: 90 });
        const sum = summarizeTrace(rows, 90, 270, rows[90].trueBG, 100);
        const lag = estimateCgmLagMinutes(rows, 90, 270);
        return { sum, lag, rows };
    };

    const clean = run(false);
    const noisy = run(true);
    results.ep7 = { clean: { ...clean.sum, lag: clean.lag }, noisy: { ...noisy.sum, lag: noisy.lag } };

    console.table({
        'Ren sensorforsinkelse (noise=false)': {
            start: clean.sum.startBG, peakTrue: clean.sum.peakBG, minTrue: clean.sum.minBG,
            maxDiff: clean.sum.maxTrueCgmDiff, at: clean.sum.maxDiffClock,
            trueAtMax: clean.sum.maxDiffTrue, cgmAtMax: clean.sum.maxDiffCgm,
            lagMin: clean.lag.bestLag, rmse0: clean.lag.zeroLagRmse, rmseLag: clean.lag.bestRmse,
        },
        'Med deterministisk CGM-støj (noise=true)': {
            start: noisy.sum.startBG, peakTrue: noisy.sum.peakBG, minTrue: noisy.sum.minBG,
            maxDiff: noisy.sum.maxTrueCgmDiff, at: noisy.sum.maxDiffClock,
            trueAtMax: noisy.sum.maxDiffTrue, cgmAtMax: noisy.sum.maxDiffCgm,
            lagMin: noisy.lag.bestLag, rmse0: noisy.lag.zeroLagRmse, rmseLag: noisy.lag.bestRmse,
        },
    });

    assert(clean.sum.maxTrueCgmDiff >= 0.5, 'Ep. 7: Hurtig ændring skal give tydelig forskel (>= 0,5 mmol/L) mellem trueBG og cgmBG');
    assert(clean.lag.bestLag >= 4 && clean.lag.bestLag <= 15, `Ep. 7: Forventet interstitiel forsinkelse 4–15 min, fik ${clean.lag.bestLag} min`);
}

// -----------------------------------------------------------------------------
// Ep. 8 — Havregrød før kontoret (07:00–12:00, kun CGM, start ~8,8 mmol/L)
// + 2 t forhistorie 05:00–07:00, FOODS.havregryn (30 g KH) kl. 07:30
// -----------------------------------------------------------------------------
header('Ep. 8 — Havregrød før kontoret (05:00–12:00, aktivt 07:00–12:00, start ~8,8 mmol/L)');
{
    const run = (dose, bolusOffFromMeal) => {
        const sim = createErikSim({
            startTimeMinutes: 5 * 60,
            startBG: 8.8,
            dawnEffectEnabled: true,
            basalPreInjected: true,
            basalPreInjectedAgeHours: 14,     // plateau dækker frem til formiddag
            basalPreInjectedDurationHours: 28,
            noiseEnabled: false,
        });
        const mealAt = 150; // kl. 07:30 (2 t forhistorie + 30 min spiller-vindue før mad)
        const actions = [
            { atMin: mealAt + bolusOffFromMeal, fn: (s) => s.addFastInsulin(dose) },
            { atMin: mealAt, fn: (s) => addFoodKey(s, 'havregryn', 1) },
        ];
        const { rows } = runTrace(sim, 420, actions, { measureStartRel: 120 });
        return summarizeTrace(rows, 120, 420, rows[120].trueBG, mealAt);
    };

    const mealOnly0 = run(3.0, 0);
    const mealPlusCorr0 = run(4.0, 0);
    const mealPlusCorr15 = run(4.0, -15);
    const mealPlusCorr20 = run(4.0, -20);
    results.ep8 = { mealOnly0, mealPlusCorr0, mealPlusCorr15, mealPlusCorr20 };

    console.table({
        '3,0 E måltid, samtidig':        { start: mealOnly0.startBG, peak: mealOnly0.peakBG, peakT: mealOnly0.peakClock, min: mealOnly0.minBG, end: mealOnly0.endBG, tir: mealOnly0.tirPct, pts: mealOnly0.points },
        '4,0 E (3+1 korr), samtidig':    { start: mealPlusCorr0.startBG, peak: mealPlusCorr0.peakBG, peakT: mealPlusCorr0.peakClock, min: mealPlusCorr0.minBG, end: mealPlusCorr0.endBG, tir: mealPlusCorr0.tirPct, pts: mealPlusCorr0.points },
        '4,0 E (3+1 korr), 15 min før':  { start: mealPlusCorr15.startBG, peak: mealPlusCorr15.peakBG, peakT: mealPlusCorr15.peakClock, min: mealPlusCorr15.minBG, end: mealPlusCorr15.endBG, tir: mealPlusCorr15.tirPct, pts: mealPlusCorr15.points },
        '4,0 E (3+1 korr), 20 min før':  { start: mealPlusCorr20.startBG, peak: mealPlusCorr20.peakBG, peakT: mealPlusCorr20.peakClock, min: mealPlusCorr20.minBG, end: mealPlusCorr20.endBG, tir: mealPlusCorr20.tirPct, pts: mealPlusCorr20.points },
    });

    assert(mealPlusCorr15.peakBG < mealOnly0.peakBG - 1.0, 'Ep. 8: Måltid + korrektion + 15 min forspring skal dæmpe toppen markant');
    assert(mealPlusCorr20.peakBG < mealPlusCorr0.peakBG, 'Ep. 8: 20 min forspring skal give lavere top end samtidig');
}

// -----------------------------------------------------------------------------
// Ep. 9 — Samme gram kulhydrat, to hastigheder (11:30–16:30)
// NB: FOODS indeholder ikke `rugbroed`; vi tester iso-KH (30 g) `juice` (1,25×)
//     vs. `havregryn` (1×) samt knapportion-ref `juice` (24 g KH).
// -----------------------------------------------------------------------------
header('Ep. 9 — Samme gram kulhydrat, to hastigheder (11:30–16:30, bolus 3,0 E samtidig)');
{
    const run = (key, scale, dose) => {
        const sim = createErikSim({
            startTimeMinutes: 11 * 60 + 30,
            startBG: 6.0,
            dawnEffectEnabled: false,
            basalPreInjected: true,
            basalPreInjectedAgeHours: 4,
            basalPreInjectedDurationHours: 28,
        });
        const actions = [
            { atMin: 30, fn: (s) => s.addFastInsulin(dose) },
            { atMin: 30, fn: (s) => addFoodKey(s, key, scale) },
        ];
        const { rows } = runTrace(sim, 300, actions);
        return summarizeTrace(rows, 0, 300, rows[0].trueBG, 30);
    };

    const juiceIso = run('juice', 30 / 24, 3.0);
    const havre = run('havregryn', 1, 3.0);
    const juice1x = run('juice', 1, 2.4);
    results.ep9 = { juiceIso, havre, juice1x };

    console.table({
        'Juice 30 g KH (1,25×) + 3,0 E': { start: juiceIso.startBG, peak: juiceIso.peakBG, peakT: juiceIso.peakClock, peakMin: juiceIso.peakRel, min: juiceIso.minBG, end: juiceIso.endBG, swing: juiceIso.swing, pts: juiceIso.points },
        'Havregryn 30 g KH (1×) + 3,0 E': { start: havre.startBG, peak: havre.peakBG, peakT: havre.peakClock, peakMin: havre.peakRel, min: havre.minBG, end: havre.endBG, swing: havre.swing, pts: havre.points },
        'Juice 24 g KH (1×) + 2,4 E':     { start: juice1x.startBG, peak: juice1x.peakBG, peakT: juice1x.peakClock, peakMin: juice1x.peakRel, min: juice1x.minBG, end: juice1x.endBG, swing: juice1x.swing, pts: juice1x.points },
    });

    assert(juiceIso.peakBG > havre.peakBG + 1.0, 'Ep. 9: Flydende 30 g KH juice skal toppe > 1,0 mmol/L højere end 30 g KH havregryn');
    assert(juiceIso.peakRel < havre.peakRel, 'Ep. 9: Juice skal toppe tidligere end havregryn');
}

// -----------------------------------------------------------------------------
// Ep. 10 — Fredagspizza med vennerne (18:00–02:00)
// Aktivt 18:00–20:30 (150 min) + 5,5 t tidsspring (330 min) til 02:00 (480 min)
// FOODS.pizza: 55 g KH, 20 g P, 25 g F (kl. 18:30 = rel 30)
// -----------------------------------------------------------------------------
header('Ep. 10 — Fredagspizza med vennerne (18:00–02:00, checkpoint kl. 20:30 + 5,5 t spring)');
{
    const runMeal = (foodSpec, bolusActions, simSpeed = 60) => {
        const sim = createErikSim({
            startTimeMinutes: 18 * 60,
            startBG: 6.0,
            dawnEffectEnabled: false,
            basalPreInjected: true,
            basalPreInjectedAgeHours: 10,
            basalPreInjectedDurationHours: 28,
        });
        const actions = [
            { atMin: 30, fn: (s) => s.addFood(foodSpec.carbs, foodSpec.protein, foodSpec.fat, 'pizza', foodSpec.weight, foodSpec.carbType, foodSpec.eatTimeMin) },
            ...bolusActions.map(b => ({ atMin: b.atMin, fn: (s) => s.addFastInsulin(b.dose) })),
        ];
        const { rows } = runTrace(sim, 480, actions, { simSpeed });
        const sum = summarizeTrace(rows, 0, 480, rows[0].trueBG, 30);
        const at2030 = rows.find(r => Math.abs(r.relMin - 150) < 1e-6);
        const at0000 = rows.find(r => Math.abs(r.relMin - 360) < 1e-6);
        const at0200 = rows.find(r => Math.abs(r.relMin - 480) < 1e-6);
        return {
            sum,
            bg2030: round(at2030.trueBG, 2),
            cgm2030: round(at2030.cgmBG, 2),
            bg0000: round(at0000.trueBG, 2),
            bg0200: round(at0200.trueBG, 2),
            lateRise: round(at0200.trueBG - at2030.trueBG, 2),
            maxFfa: sum.maxFfaResist,
            iob2030: round(at2030.iob, 2),
        };
    };

    const pizzaSingle = runMeal(FOODS.pizza, [{ atMin: 30, dose: 5.5 }]);
    const pizzaSplit  = runMeal(FOODS.pizza, [{ atMin: 30, dose: 4.0 }, { atMin: 150, dose: 1.5 }]);
    const pizzaFollow = runMeal(FOODS.pizza, [{ atMin: 30, dose: 5.5 }, { atMin: 150, dose: 1.5 }]);
    // Eksakt iso-KH (55 g) fedtfattig reference (spøgelseskurve)
    const lowFatGhost = runMeal({ carbs: 55, protein: 20, fat: 0, weight: 150, carbType: 'hvidt_mel', eatTimeMin: 5 }, [{ atMin: 30, dose: 5.5 }]);
    // FOOD-katalog reference: FOODS.pasta (50 g KH, 10 g P, 5 g F)
    const pastaGhost  = runMeal(FOODS.pasta, [{ atMin: 30, dose: 5.0 }]);
    // Ækvivalenskontrol: samme pizzaløb ved 24 t/min (1440x) i hele perioden
    // (bruger 1-minuts actions ved t=30, så vi kører fase 1 ved 60x og tidsspring 20:30–02:00 ved 1440x)
    const simJump = createErikSim({
        startTimeMinutes: 18 * 60,
        startBG: 6.0,
        dawnEffectEnabled: false,
        basalPreInjected: true,
        basalPreInjectedAgeHours: 10,
        basalPreInjectedDurationHours: 28,
    });
    simJump.simulationSpeed = 60;
    for (let i = 0; i < 30; i++) simJump.update(1.0);
    addFoodKey(simJump, 'pizza', 1);
    simJump.addFastInsulin(5.5);
    for (let i = 30; i < 150; i++) simJump.update(1.0);
    const jump2030 = simJump.trueBG;
    // Tidsspring 20:30 → 02:00 = 330 min / 24 min/s = 13,75 sek.
    // Vi simulerer med 24 t/min i 60 fps (dt = 1/60 s) svarende til reel browserkørsel.
    simJump.simulationSpeed = 1440;
    const ticks = Math.round(13.75 * 60);
    for (let i = 0; i < ticks; i++) simJump.update(1 / 60);
    const jump0200 = simJump.trueBG;
    const jumpDiff = Math.abs(jump0200 - pizzaSingle.bg0200);

    results.ep10 = { pizzaSingle, pizzaSplit, pizzaFollow, lowFatGhost, pastaGhost, jump2030: round(jump2030, 2), jump0200: round(jump0200, 2), jumpDiff: round(jumpDiff, 3) };

    console.table({
        'Pizza + 5,5 E engangs':        { cgm2030: pizzaSingle.cgm2030, bg0000: pizzaSingle.bg0000, bg0200: pizzaSingle.bg0200, lateRise: pizzaSingle.lateRise, peak: pizzaSingle.sum.peakBG, min: pizzaSingle.sum.minBG, maxFfa: pizzaSingle.maxFfa, pts: pizzaSingle.sum.points },
        'Pizza + 4,0 E / 1,5 E (20:30)': { cgm2030: pizzaSplit.cgm2030, bg0000: pizzaSplit.bg0000, bg0200: pizzaSplit.bg0200, lateRise: pizzaSplit.lateRise, peak: pizzaSplit.sum.peakBG, min: pizzaSplit.sum.minBG, maxFfa: pizzaSplit.maxFfa, pts: pizzaSplit.sum.points },
        'Pizza + 5,5 E / 1,5 E (20:30)': { cgm2030: pizzaFollow.cgm2030, bg0000: pizzaFollow.bg0000, bg0200: pizzaFollow.bg0200, lateRise: pizzaFollow.lateRise, peak: pizzaFollow.sum.peakBG, min: pizzaFollow.sum.minBG, maxFfa: pizzaFollow.maxFfa, pts: pizzaFollow.sum.points },
        'Fedtfattig ref (55g/20P/0F)':   { cgm2030: lowFatGhost.cgm2030, bg0000: lowFatGhost.bg0000, bg0200: lowFatGhost.bg0200, lateRise: lowFatGhost.lateRise, peak: lowFatGhost.sum.peakBG, min: lowFatGhost.sum.minBG, maxFfa: lowFatGhost.maxFfa, pts: lowFatGhost.sum.points },
        'FOODS.pasta (50g/10P/5F) 5,0E': { cgm2030: pastaGhost.cgm2030, bg0000: pastaGhost.bg0000, bg0200: pastaGhost.bg0200, lateRise: pastaGhost.lateRise, peak: pastaGhost.sum.peakBG, min: pastaGhost.sum.minBG, maxFfa: pastaGhost.maxFfa, pts: pastaGhost.sum.points },
    });
    console.log(`Tidsspring-ækvivalens (20:30 → 02:00 ved 24 t/min, 60 fps): bg0200=${round(jump0200, 2)} vs. 1-min=${pizzaSingle.bg0200} (forskel ${round(jumpDiff, 3)} mmol/L)`);

    assert(pizzaSingle.bg0200 > lowFatGhost.bg0200 + 2.0, 'Ep. 10: Pizza skal ligge markant højere kl. 02:00 end fedtfattig reference');
    assert(pizzaSingle.lateRise > 1.0, 'Ep. 10: Pizza med engangsbolus skal stige tydeligt (> 1,0 mmol/L) fra kl. 20:30 til kl. 02:00');
    assert(pizzaFollow.bg0200 < pizzaSingle.bg0200 - 1.5, 'Ep. 10: Opfølgende dosis kl. 20:30 skal sænke kl. 02:00-BG markant');
    assert(pizzaSingle.maxFfa > 1.15, 'Ep. 10: FFA-resistensfaktor skal stige tydeligt efter pizza');
    assert(jumpDiff < 0.05, `Ep. 10: 24 t/min tidsspring skal matche 1-min step (< 0,05 mmol/L afvigelse, fik ${jumpDiff})`);
}

// -----------------------------------------------------------------------------
// Kandidat 10b — Gåtur/løb med aktiv måltidsinsulin (12:00–16:30)
// Frokost kl. 12:00 (FOODS.pasta 50 g KH + 5,0 E hurtiginsulin), start-BG 6,0
// Motion starter kl. 13:00 (rel 60) mens måltids-IOB er aktiv
// -----------------------------------------------------------------------------
header('Kandidat 10b — Gåtur/løb efter frokost med aktiv IOB (12:00–16:30)');
{
    const run = (intensity, durationMin, preSnackKey = null, preSnackScale = 1) => {
        const sim = createErikSim({
            startTimeMinutes: 12 * 60,
            startBG: 6.0,
            dawnEffectEnabled: false,
            basalPreInjected: true,
            basalPreInjectedAgeHours: 4,
            basalPreInjectedDurationHours: 28,
        });
        const actions = [
            { atMin: 0, fn: (s) => { addFoodKey(s, 'pasta', 1); s.addFastInsulin(5.0); } },
        ];
        if (preSnackKey) {
            actions.push({ atMin: 55, fn: (s) => addFoodKey(s, preSnackKey, preSnackScale) });
        }
        if (intensity) {
            actions.push({ atMin: 60, fn: (s) => s.startAktivitet('cardio', intensity, durationMin) });
        }
        const { rows } = runTrace(sim, 270, actions);
        const sum = summarizeTrace(rows, 0, 270, rows[0].trueBG, 60);
        const at1300 = rows.find(r => r.relMin === 60);
        const atEndMotion = rows.find(r => r.relMin === 60 + (durationMin || 0));
        return {
            sum,
            bg1300: round(at1300.trueBG, 2),
            iob1300: round(at1300.iob, 2),
            bgEndMotion: round(atEndMotion.trueBG, 2),
        };
    };

    const rest = run(null, 0);
    const low20 = run('Lav', 20);
    const low30 = run('Lav', 30);
    const med20 = run('Medium', 20);
    const med30 = run('Medium', 30);
    const med30Snack2B = run('Medium', 30, 'banan', 2);
    const med30Juice = run('Medium', 30, 'juice', 1);
    results.ep10b = { rest, low20, low30, med20, med30, med30Snack2B, med30Juice };

    console.table({
        'Hvile (kontrol)':                 { bg1300: rest.bg1300, iob1300: rest.iob1300, min: rest.sum.minBG, minT: rest.sum.minClock, peak: rest.sum.peakBG, end: rest.sum.endBG, tbr4: rest.sum.tbr4Pct, pts: rest.sum.points },
        'Cardio Lav 20 min':               { bg1300: low20.bg1300, iob1300: low20.iob1300, min: low20.sum.minBG, minT: low20.sum.minClock, peak: low20.sum.peakBG, end: low20.sum.endBG, tbr4: low20.sum.tbr4Pct, pts: low20.sum.points },
        'Cardio Lav 30 min':               { bg1300: low30.bg1300, iob1300: low30.iob1300, min: low30.sum.minBG, minT: low30.sum.minClock, peak: low30.sum.peakBG, end: low30.sum.endBG, tbr4: low30.sum.tbr4Pct, pts: low30.sum.points },
        'Cardio Medium 20 min':            { bg1300: med20.bg1300, iob1300: med20.iob1300, min: med20.sum.minBG, minT: med20.sum.minClock, peak: med20.sum.peakBG, end: med20.sum.endBG, tbr4: med20.sum.tbr4Pct, pts: med20.sum.points },
        'Cardio Medium 30 min':            { bg1300: med30.bg1300, iob1300: med30.iob1300, min: med30.sum.minBG, minT: med30.sum.minClock, peak: med30.sum.peakBG, end: med30.sum.endBG, tbr4: med30.sum.tbr4Pct, pts: med30.sum.points },
        'Medium 30m + 2× banan (11,8 g)':  { bg1300: med30Snack2B.bg1300, iob1300: med30Snack2B.iob1300, min: med30Snack2B.sum.minBG, minT: med30Snack2B.sum.minClock, peak: med30Snack2B.sum.peakBG, end: med30Snack2B.sum.endBG, tbr4: med30Snack2B.sum.tbr4Pct, pts: med30Snack2B.sum.points },
        'Medium 30m + 1× juice (24 g)':    { bg1300: med30Juice.bg1300, iob1300: med30Juice.iob1300, min: med30Juice.sum.minBG, minT: med30Juice.sum.minClock, peak: med30Juice.sum.peakBG, end: med30Juice.sum.endBG, tbr4: med30Juice.sum.tbr4Pct, pts: med30Juice.sum.points },
    });

    assert(low20.sum.minBG < rest.sum.minBG - 0.5, '10b: 20 min cardio Lav skal sænke BG-bund ift. hvile');
    assert(med30.sum.minBG < low30.sum.minBG - 0.5, '10b: Medium cardio skal give lavere bund end Lav cardio');
    assert(med30Snack2B.sum.minBG > med30.sum.minBG + 0.5, '10b: Forebyggende snack skal hæve BG-bund under cardio');
}

console.log('\nALLE ASSERTIONS FOR DE 10 KORTE BANER + KANDIDAT 10b BESTOD.');
