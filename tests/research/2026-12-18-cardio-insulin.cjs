// Cardio og aktiv insulin, 18. december 2026. Forsøgsberegninger i særskilte
// kopier af motoren. Ingen af forslagene bruges af spillet. Ændringer i
// glukose er i mmol/L. Negative tal betyder fald. Ingen doseringsvejledning.
'use strict';
const assert = require('node:assert/strict');
const { createEngine } = require('../../js/physiology-engine.js');
const { HOVORKA_STATE_IDX: S } = require('../../js/hovorka.js');
const { CARB_TYPES } = require('../../js/foods.js');
const { matchedStart, clone, pair } = require('../exercise-pemberton-review.cjs');
const { applyCandidate } = require('./2026-12-18-insulin-sustained.cjs');
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const abs = Math.abs;
const profile = { weight: 70, isf: 3, icr: 10 };
const opts = { seed: 20260906, noiseEnabled: false, modules: {
    dawn: 0, dawnVariability: 0, insulinVariability: 0, sleepDisruption: 0, cgmSensorFaults: false
} };
const near = (a, b, tol = 1e-8) => assert(abs(a - b) < tol, a + ' versus ' + b);
const s = e => ({ G: e.trueBG, C: e.hovorka.cgmValue, I: e.hovorka.state[S.I], iob: e.iob });
const init = (bg, person = profile, altered = {}) => {
    const e = createEngine(person, opts);
    e.totalSimMinutes = e.timeInMinutes = 720;
    if (altered.kind) applyCandidate(e.hovorka, altered);
    e.initSteadyState({ targetBG: bg });
    e.lastCgmCalculationTime = 720;
    return e;
};

// Indgrebene isolerer én del af responsen ad gangen. Hurtig insulin
// og basal følger to forskellige kæder, som normalt påvirkes ens af puls.
// Selve arbejdet og hjertets pulskurve ændres ikke ved disse to indgreb.
function probe(e, option) {
    const h = e.hovorka;
    if (option.noRapidPulse) {
        const rapid = e._substepRapidInsulin.bind(e);
        e._substepRapidInsulin = dt => {
            const hr = h.heartRate;
            try { h.heartRate = h.HR_base; return rapid(dt); }
            finally { h.heartRate = hr; }
        };
    }
    const original = h.step.bind(h);
    const beta = h.beta;
    h.step = dt => {
        const { heartRate, stressMultiplier, _peisMuscleFactor } = h;
        // I Hovorka-trinnet læses pulsen kun af den basale absorptionskæde.
        // Lynvirkende insulins tilførsel er allerede beregnet af motoren.
        if (option.noBasalPulse) h.heartRate = h.HR_base;
        if (option.peis !== undefined) h._peisMuscleFactor = 1 + option.peis * (_peisMuscleFactor - 1);
        h.beta = beta * (option.contraction ?? 1);
        if (option.liver) {
            // Bevidst følsomhedsforsøg, ikke foreslået kalibrering. Forankr
            // et ekstra bidrag i Romeres' stigning ved 5,5 og lavt insulin.
            // Responsen drives af det eksisterende glatte E1-signal og har
            // lavere amplitude ved højt insulin og højt glukoseniveau.
            // Ændringen af kildetermen afprøver udelukkende den akutte effekt.
            const I = h.state[S.I], G = h.state[S.Q1] / h.V_G;
            const response = h.state[S.E1] / ((130 - h.HR_base) / h.HR_base);
            const gate = option.smooth
                ? (1 + (20 / 30) ** 3) / (1 + (I / 30) ** 3)
                : (1 + (20 / 25) ** 2) / (1 + (Math.max(20, I) / 25) ** 2);
            const glucose = (1 + (5.5 / 5.5) ** 2) / (1 + (G / 5.5) ** 2);
            const extra = option.liver * (19.2 / 1000) * (56.2 / 87.8) * h.BW * response * gate * glucose;
            if (extra > 0) h.stressMultiplier = Math.max(stressMultiplier, h.state[S.x3]) + extra / h.EGP_0;
        }
        // Alternativ, der kun ændrer kontraktionsleddet over 5,5.
        // Ved knækpunktet er værdi og første afledte uændrede. Lave
        // værdier skal ikke give et større træk på en lille glukosepulje.
        if (option.limitHigh) {
            const g = h.state[S.Q1] / h.V_G;
            if (g > 5.5) h.beta *= (5.5 + 2 * Math.tanh((g - 5.5) / 2)) / g;
        }
        try { return original(dt); }
        finally {
            h.heartRate = heartRate;
            h.beta = beta;
            h.stressMultiplier = stressMultiplier;
            h._peisMuscleFactor = _peisMuscleFactor;
        }
    };
}

function step(e, dt) {
    e.step(dt);
    e.consumeEvents();
    assert(e.trueBG > 0 && e.hovorka.state[S.Q2] >= 0 && e.hovorka.state.every(Number.isFinite));
}

// Arbejde og hvile har nøjagtig samme tilstand ved start.
// Ved kendte måltider med samme tidsplan kan kulhydratmængden være identisk,
// mens en matchet start i den anden protokol kræver forskellig forhistorie.
function paired(e, duration, intensity, dt, option = {}) {
    const activity = clone(e), rest = clone(e);
    const start = s(e);
    for (const copy of [activity, rest]) {
        assert.deepEqual(s(copy), start);
        probe(copy, option);
    }
    assert(activity.startActivity({ type: 'cardio', durationMin: duration, intensity }));
    near(activity.trueBG, start.G);
    const totals = { liver: 0, muscle: 0, work: 0, gut: 0, independent: 0, renal: 0 };
    const pool = h => h.state[S.Q1] + h.state[S.Q2];
    let nadir = start.G, nadirAt = 0, integrated = 0, during;
    const readings = [], trajectory = [];
    trajectory.push([0, start.G, start.G, start.C, start.C]);
    for (let k = 1; k <= (duration + 20) / dt; k++) {
        const t = k * dt;
        step(activity, dt);
        step(rest, dt);
        const a = activity.hovorka, r = rest.hovorka;
        for (const [label, field] of Object.entries({ liver: '_lastEGP', muscle: '_lastDisposal',
            work: '_lastContraction', gut: '_lastUG', independent: '_lastF01c', renal: '_lastFR' })) {
            totals[label] += (a[field] - r[field]) * dt;
        }
        integrated += (s(activity).I - s(rest).I) * dt;
        if (t <= duration && activity.trueBG < nadir) { nadir = activity.trueBG; nadirAt = t; }
        if (Number.isInteger(t)) trajectory.push([t, activity.trueBG, rest.trueBG, a.cgmValue, r.cgmValue]);
        if ([5, 10, 15, 20, duration, duration + 20].includes(t)) {
            const m = s(activity), c = s(rest);
            const sample = { t, active: m.G - start.G, rest: c.G - start.G,
                extra: m.G - c.G, activeCGM: m.C - start.C, restCGM: c.C - start.C,
                extraCGM: m.C - c.C, insulinGap: m.I - c.I, insulinAreaGap: integrated,
                transportPoolGap: a.state[S.Q2] - r.state[S.Q2], differenceFluxes: { ...totals } };
            readings.push(sample);
            if (t === duration) during = sample;
        }
        if (t === duration) assert(!activity.activeAktivitet);
    }
    // Regnskabet gælder forskellen i de to glukosepuljer i mmol og alle
    // faktiske strømme. Også ved aktivitet må massen kun tælles én gang.
    const expected = totals.liver + totals.gut - totals.work - totals.muscle - totals.independent - totals.renal;
    near(pool(activity.hovorka) - pool(rest.hovorka), expected, 1e-6);
    return { start, during, later: readings.at(-1), nadir, nadirAt, readings, trajectory };
}

// Fire arme måler ændringen i den ekstra aktivitetseffekt ved ekstra insulin.
// Fald før start fratrækkes separat i hvert par. Med samme forhistorie før
// injektionen kan glukose og trend ved start godt være forskellige.
function interaction(low, high) {
    const delta = k => ({ activity: high[k].active - low[k].active,
        rest: high[k].rest - low[k].rest, plasma: high[k].extra - low[k].extra,
        sensor: high[k].extraCGM - low[k].extraCGM });
    const r = { during: delta('during'), later: delta('later') };
    for (const k of ['during', 'later']) near(r[k].activity - r[k].rest, r[k].plasma);
    return r;
}

function fixedHistory({ units, age = 60, bg = 9, duration = 30, intensity = 'Medium',
    dt = 0.25, food = null, option = {} }) {
    const e = init(bg);
    if (units > 0) assert(e.addRapidInsulin({ units }));
    if (food) assert(e.addFood(food));
    let before;
    for (let k = 0; k < age / dt; k++) {
        if (k * dt === age - 15) before = s(e);
        step(e, dt);
    }
    const result = paired(e, duration, intensity, dt, option);
    return { units, age, ...result, trend: (result.start.C - before.C) / 15 };
}

// Nul-bolusarmen har ingen måltidstilførsel. En lille drift i høj steady
// state kan placere startglukose på begge sider af målet. Tillad derfor
// også start under målet, og brug kun tiden før motion i løsningen.
const emptyStarts = new Map();
function emptyStart(targetCGM, age, dt) {
    const id = [targetCGM, age, dt].join('/');
    if (emptyStarts.has(id)) return emptyStarts.get(id);
    let initial = targetCGM;
    for (let n = 0; n < 8; n++) {
        const e = init(initial);
        const history = [];
        for (let k = 0; k < age / dt; k++) {
            if (k * dt === age - 15) history.push({ t: -15, sensor: e.hovorka.cgmValue });
            step(e, dt);
        }
        const error = e.hovorka.cgmValue - targetCGM;
        if (abs(error) < 0.0001) {
            const row = { e, history, units: 0, mealCarbs: 0 };
            emptyStarts.set(id, row);
            return row;
        }
        initial -= error;
    }
    throw new Error('Kan ikke matche starten uden måltid');
}

// Den observerede sammenhæng er justeret for startglukose og trend.
// Match samme start som i september-forsøget. Uopnåelige kombinationer
// udelades eksplicit i stedet for at flytte målet. Ingen senere måling
// er med til at vælge forhistorien. IOB her følger artiklens beregning.
function flatStart({ age = 120, iobPerKg = 0.01, targetCGM = 11.7, dt = 0.25, intensity = 'Medium', option = {} }) {
    const p = iobPerKg === 0 ? emptyStart(targetCGM, age, dt) :
        matchedStart({ targetCGM, age, iobPerKg, dt, flat: true });
    assert(!p.excluded);
    const start = s(p.e);
    near(start.C, targetCGM, 0.006);
    const trend = (start.C - p.history.find(x => x.t === -15).sensor) / 15;
    assert(Math.abs(trend) < 0.0004);
    return { iobPerKg, age, units: p.units, priorCarbs: p.mealCarbs, trend,
        ...paired(p.e, 23, intensity, dt, option) };
}

// Romeres 2020, Methods og tabel 1. De samme seks T1D-personer indgår i
// 2021-modelleringen. G og I påtvinges kun som betingelser ved trinnets start.
// Det er et glukose-clampforsøg. Glukosen i Q2 skal stadig udvikle sig frit.
// Sammenlign altid med en lige så lang hvile, også når insulin har været
// konstant i 120 minutter. Vævets forsinkelse kan ellers ligne motion.
function turnover({ insulin, glucose = 5.5, dt = 0.25, intensity = 'Medium',
    option = {}, start = 120, isf = 3 }) {
    const person = { ...profile, weight: 87.8, isf };
    function run(active) {
        const e = init(5.5, person, option), h = e.hovorka;
        e.setPlasmaInsulinClamp(insulin);
        probe(e, option);
        const samples = [];
        for (let k = 0; k < (start + 60) / dt; k++) {
            const t = k * dt - start;
            if (t === 0 && active) assert(e.startActivity({ type: 'cardio', durationMin: 60, intensity }));
            h.state[S.Q1] = glucose * h.V_G;
            e.trueBG = glucose;
            step(e, dt);
            if ([-20, 0, 50, 55, 60].includes(t + dt)) {
                near(h.state[S.I], insulin);
                const factor = 1000 / 56.2;
                samples.push({
                    egp: h._lastEGP * factor,
                    rd: (h._lastF01c + h._lastDisposal + h._lastContraction) * factor,
                    contraction: h._lastContraction * factor,
                    mediated: h._lastDisposal * factor
                });
            }
        }
        assert.equal(samples.length, 5);
        const summarize = part => Object.fromEntries(Object.keys(part[0]).map(k => [k, mean(part.map(p => p[k]))]));
        return { pre: summarize(samples.slice(0, 2)), late: summarize(samples.slice(2)) };
    }
    const a = run(true), r = run(false);
    assert.deepEqual(a.pre, r.pre);
    const diff = (p, q) => Object.fromEntries(Object.keys(p).map(k => [k, p[k] - q[k]]));
    return { glucose, insulin, pre: a.pre, late: a.late, change: diff(a.late, a.pre),
        restChange: diff(r.late, r.pre), exerciseOnly: diff(a.late, r.late) };
}

// Lahouel 2026, kun jævn cykling. Protein og fedt, portionsvægt og ISF/ICR
// er scenarieantagelser. Forsøget rapporterer 55/70 g kulhydrat samt
// personlige insulinforhold. Tidspunkter og relative doser er forsøgsinput.
// Ingen justering efter målt forskel og ingen efterligning af redningsmad.
function postMeal({ carbs = 55, bg = 7, icr = 10, dt = 0.25, option = {}, intensity = 'Medium',
    fat = 15, protein = 20, carbType = 'mixed' } = {}) {
    const food = { carbs, fat, protein, weight: 350, eatTimeMin: 20, carbParams: { ...CARB_TYPES[carbType] } };
    const arm = frac => fixedHistory({ units: carbs * frac / icr, age: 90, bg, food, dt, intensity, option });
    const half = arm(0.5), full = arm(1);
    return { carbs, bg, icr, half, full, gap: interaction(half, full) };
}

const probes = {
    original: {}, noBasalPulse: { noBasalPulse: true }, noRapidPulse: { noRapidPulse: true },
    noMuscleShift: { peis: 0 }, noContraction: { contraction: 0 },
    muscleTwice: { peis: 2 }, liverHalf: { liver: 0.5 }, liverFull: { liver: 1 }
};
const compact = ({ readings, trajectory, ...rest }) => rest;
function screen(option = {}, dt = 0.25) {
    const fixed = [0, 0.5, 1, 1.5].map(units => compact(fixedHistory({ units, dt, option })));
    const flat = [0, 0.005, 0.01, 0.015].map(iobPerKg => compact(flatStart({ iobPerKg, dt, option })));
    const clamp = [[20, 5.5], [60, 5.5], [20, 10]].map(([insulin, glucose]) => turnover({ insulin, glucose, dt, option }));
    const meal = postMeal({ dt, option });
    return { fixed, flat, clamp, meal: { half: compact(meal.half), full: compact(meal.full), gap: meal.gap } };
}
module.exports = { probe, paired, interaction, fixedHistory, flatStart, turnover, postMeal, screen, probes };

if (require.main === module) {
    const selected = process.argv.includes('--quick') ? { original: {} } : probes;
    const methods = Object.fromEntries(Object.entries(selected).map(([k, v]) => [k, screen(v)]));
    const baseline = methods.original;
    const old = pair({ flat: true, dt: 0.25 });
    near(old.extraCGM, baseline.flat[2].later.extraCGM, 0.00001);
    console.log(JSON.stringify({ date: '2026-12-18', methods }, (k, v) => {
        if (typeof v === 'number') { assert(Number.isFinite(v)); return +v.toFixed(7); }
        return v;
    }));
}
