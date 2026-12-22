// Fritstående metodeforsøg til Hinshaw et al. 2013 (PMID 23447123).
// Sammenligner gruppekurver for tre måltider med nye, isolerede motorer.
// Kør fra projektroden med node tests/research/2026-12-18-meal-tracer.cjs.
// --json udskriver alle resultater og filhash til stdout. Ingen filer skrives.
// Forudsætninger og fortolkningsgrænser står i den tilhørende tracer.md.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createEngine } = require('../../js/physiology-engine.js');
const { HovorkaModel: Core, HOVORKA_STATE_IDX: ix } = require('../../js/hovorka.js');
const { CARB_TYPES } = require('../../js/foods.js');

const gramsPerMmol = Core.GLUCOSE_G_PER_MMOL;
const weight = 74.7;
const fatFreeMass = 53.6;
const fluxFactor = 1000 / fatFreeMass; // Fra mmol/min til µmol/(kg fedtfri masse · min).
const horizon = 360;
const gTimes = [-30, 0, 5, 10, 20, 30, 60, 90, 120, 150, 180, 240, 300, 360];
const raTimes = [0, 10, 20, 30, 60, 90, 120, 150, 180, 240, 300, 360];
const rdTimes = raTimes.slice(1);
const egpTimes = [0, 5, 10, ...rdTimes.slice(1)];

// Table 1, Table 2 og Supplementary Table 1. Tallene i kurverne er
// omtrentlige manuelle aflæsninger af markørerne i Fig. 1A–B og 2A–C.
// Tabelværdier ved tid nul, MRa(0) = 0. Måltidernes indhold er gruppemidler.
// De 50 g glukose i geléen er INKLUDERET i måltidets samlede kulhydrat.
const meals = [
    {
        id: 'B', hour: 7, carb: 53.2, kcal: 689.4, proteinPct: 28.8, fatPct: 39.6,
        g: [8.8, 8.4, 8.3, 8.6, 10.0, 12.2, 15.3, 15.4, 14.5, 13.7, 13.1, 12.4, 12.3, 12.4],
        insulin: [121, 120.1, 134, 166, 211, 224, 214, 200, 176, 160, 151, 124, 110, 103],
        ra: [0, 24, 81, 72, 54, 25, 22, 10, 10, 5.5, 4.5, 5],
        egp: [16.2, 14.7, 11.6, 8.4, 5.9, 4.1, 4.6, 5.4, 7.1, 7.8, 9.0, 11.9, 12.2],
        rd: [28, 55, 45, 49, 34, 33, 22, 21, 16, 16, 17],
        table: { peak: 16.2, gIAuc: 1657.5, iIAuc: 11808, raAuc: 6149.9, egpAuc: 2961.4, rdAuc: 8392.1 }
    },
    {
        id: 'L', hour: 13, carb: 52.5, kcal: 640.0, proteinPct: 26.6, fatPct: 39.5,
        g: [9.4, 8.5, 8.2, 8.3, 9.7, 11.7, 14.9, 14.6, 13.2, 11.8, 11.1, 10.4, 10.4, 10.2],
        insulin: [183, 163.9, 169, 201, 246, 261, 251, 222, 193, 169, 145, 117, 106, 98],
        ra: [0, 28, 70, 66, 59, 25, 21, 10, 11, 5, 4, 2],
        egp: [19.5, 17, 14.5, 11.4, 7.7, 4.1, 4.6, 4.6, 5.9, 6.7, 8.5, 11.8, 11.7],
        rd: [25, 48, 41, 54, 37, 35, 23, 21, 15, 15, 15],
        table: { peak: 15.4, gIAuc: 1092.3, iIAuc: -1147, raAuc: 6135.3, egpAuc: 2888.7, rdAuc: 8535.1 }
    },
    {
        id: 'D', hour: 19, carb: 53.0, kcal: 694.3, proteinPct: 28.6, fatPct: 40.2,
        g: [7.6, 7.1, 6.8, 6.9, 8.6, 10.5, 13.3, 13.0, 11.7, 10.6, 9.9, 9.3, 9.2, 9.4],
        insulin: [140, 125, 131, 161, 206, 225, 214, 185, 173, 158, 137, 114, 104, 93],
        ra: [0, 27, 85, 67, 64, 27, 21, 10, 10, 4, 4, 2],
        egp: [17.4, 16.3, 12.7, 8.7, 5.5, 3.4, 3.9, 4.2, 5.3, 6.7, 8.2, 10.5, 11.8],
        rd: [27, 58, 41, 61, 37, 34, 21, 20, 13, 14, 14],
        table: { peak: 14.1, gIAuc: 1222.8, iIAuc: 7684, raAuc: 6412.0, egpAuc: 2650.3, rdAuc: 8502.2 }
    }
];

function close(actual, target, tolerance = 1e-7) {
    assert.ok(Number.isFinite(actual) && Math.abs(actual - target) < tolerance,
        'Expected ' + target + ', got ' + actual);
}

function at(times, values, t) {
    if (t <= times[0]) return values[0];
    const i = times.findIndex(x => x >= t);
    assert.ok(i >= 1);
    return values[i - 1] + (values[i] - values[i - 1]) * (t - times[i - 1]) / (times[i] - times[i - 1]);
}

function area(times, values, until = horizon) {
    assert.equal(times.length, values.length);
    return times.reduce((sum, t, i) => i && t <= until
        ? sum + (t - times[i - 1]) * (values[i - 1] + values[i]) / 2 : sum, 0);
}

// Der er ingen sikker identifikation af absolut MRa i gram ud fra Table 2.
// Sammenlign derfor også den kumulative andel af arealet i det viste vindue
// på nøjagtig samme måletidspunkter som i Fig. 2A.
function shape(ra) {
    const auc = area(raTimes, ra);
    assert.ok(auc > 0);
    const peak = Math.max(...ra);
    return {
        auc, peak, peakMinute: raTimes[ra.indexOf(peak)],
        fractions: [30, 60, 120, 180].map(t => area(raTimes, ra, t) / auc)
    };
}

// Følsomhed for grafaflæsning. Hver af de 11 ikke-nul tidsmålinger kan
// flyttes ±2 µmol/(kg FFM · min), dog aldrig under nul. En andel er et
// forhold mellem to lineære udtryk med positiv nævner. Dens yderpunkter
// findes derfor i hjørnerne af dette intervalprodukt. Ikke et statistik-CI.
function readingBounds(m) {
    const limits = [30, 60, 120, 180].map(minute => ({ minute, low: 1, high: 0 }));
    for (let mask = 0; mask < 2 ** (m.ra.length - 1); mask++) {
        const perturbed = m.ra.map((rate, i) => i === 0 ? 0 :
            Math.max(0, rate + ((mask & (1 << (i - 1))) ? 2 : -2)));
        shape(perturbed).fractions.forEach((value, i) => {
            limits[i].low = Math.min(limits[i].low, value);
            limits[i].high = Math.max(limits[i].high, value);
        });
    }
    return limits;
}

function studySummary(m) {
    return {
        meal: m.id, carb: m.carb, protein: m.kcal * m.proteinPct / 400, fat: m.kcal * m.fatPct / 900,
        ...shape(m.ra), figEgpAuc: area(egpTimes, m.egp), figRd10to360: area(rdTimes, m.rd),
        figureGlucoseIAuc: area(gTimes.slice(1), m.g.slice(1).map(g => g - m.g[1])),
        figureInsulinIAuc: area(gTimes.slice(1), m.insulin.slice(1).map(i => i - m.insulin[1])),
        impliedGramsIfMicromol: m.table.raAuc / fluxFactor * gramsPerMmol,
        glucoseAt60: m.g[gTimes.indexOf(60)], egpAt60: m.egp[egpTimes.indexOf(60)],
        rdAt60: m.rd[rdTimes.indexOf(60)], table: m.table
    };
}

// Kun Q1 følger den observerede plasma-glukose i den betingede beregning.
// setBG() ville også flytte Q2 og dermed ændre den ønskede optagsmåling.
// Det nødvendige eksterne glukosebidrag føres særskilt i balancen.
function imposeGlucose(e, concentration) {
    const h = e.hovorka;
    const change = h.V_G * concentration - h.state[ix.Q1];
    h.state[ix.Q1] = h.V_G * concentration;
    e.trueBG = concentration;
    return change;
}

function readRates(h) {
    const tissue = h._lastF01c + h._lastDisposal + h._lastContraction;
    return {
        ra: h._lastUG, egp: h._lastEGP, renal: h._lastFR, tissue,
        q1Loss: h._lastF01c + h._lastFR + h._lastContraction + h._lastTransport - h._lastReturn,
        rd: tissue + h._lastFR, independent: h._lastF01c, insulinDependent: h._lastDisposal
    };
}

// 'native' bruger motorens eget insulin, 'insulin' bruger Fig. 1B,
// 'both' bruger Fig. 1A og 1B. De to sidste lægger intet måltidsbolus
// oven i den observerede insulinkurve. Hver variant får en helt ny motor.
function run(m, options = {}) {
    const { drive = 'insulin', dt = 0.5, history = 30, eating = 10, exposure = 1,
        retention = 1, downstream = 25, isf = 3, configure = null } = options;
    assert.ok(['native', 'insulin', 'both'].includes(drive));
    assert.ok(dt > 0 && dt <= 1 && Number.isInteger(Math.log2(1 / dt)));
    assert.ok(history >= 0 && Number.isInteger(history) && Number.isInteger(eating) && eating > 0);
    assert.ok(exposure > 0 && retention > 0 && downstream > 0);
    const target = studySummary(m);
    const e = createEngine({ weight, isf, icr: 10 }, {
        seed: 42, noiseEnabled: false,
        modules: { insulinVariability: 0, dawnVariability: 0, cgmSensorFaults: false }
    });
    e.timeInMinutes = e.totalSimMinutes = m.hour * 60 - history;
    const h = e.hovorka;
    if (configure) configure(e);
    e.initSteadyState({ targetBG: m.g[1] });
    assert.equal(e.activeLongInsulin.length, 1);
    // Under spisning kan én ydre opdatering indeholde flere trin på højst
    // 0,1 min. Q1-panelet gemmer middelværdier, men x2·Q2 skal vi selv
    // integrere. Opsamleren på netop denne instans kalder originalen én gang.
    const originalStep = h.step.bind(h);
    let integrated = null;
    h.step = step => {
        originalStep(step);
        if (!integrated) return;
        for (const [k, rate] of Object.entries(readRates(h))) integrated[k] += step * rate;
    };
    const observeInsulin = t => {
        if (drive !== 'native') e.setPlasmaInsulinClamp(at(gTimes, m.insulin, t) * exposure / 6);
    };
    // Ukendt tidligere insulintilførsel. Ved 180 min holdes første aflæsning
    // konstant frem til −30. Ingen skjult nulstilling af x1, x2 eller x3 ved mad.
    for (let t = -history; t < 0; t += dt) {
        imposeGlucose(e, at(gTimes, m.g, t));
        observeInsulin(t + dt / 2);
        e.step(dt);
        e.consumeEvents();
    }
    imposeGlucose(e, m.g[1]);
    observeInsulin(0);
    close(e.totalSimMinutes, m.hour * 60);
    const preI = h.plasmaInsulin;
    const startQ2 = h.state[ix.Q2];
    const startMass = h.state[ix.Q1] + h.state[ix.Q2];
    const baseline = readRates(h);
    const dose = drive === 'native' ? m.carb / 10 : 0;
    if (dose) e.addRapidInsulin({ units: dose });
    const carbParams = { ...CARB_TYPES.druesukker, retentionFactor: retention, appearanceTauMin: downstream };
    // To samtidige andele kan bruges til at undersøge formen ved samme
    // gennemsnitlige efterfølgende transporttid. Samlet vægt og hele
    // mavens beregning er uændret. Hver andel får sin egen pulje i tarmen.
    const parts = options.parts ?? [[1, downstream]];
    close(parts.reduce((sum, [fraction]) => sum + fraction, 0), 1);
    parts.forEach(([fraction, tau], i) => {
        assert.ok(fraction > 0 && tau > 0);
        const profile = { ...carbParams, appearanceTauMin: tau };
        if (parts.length > 1) profile.appearanceProfileId += '-' + i;
        assert.equal(e.addFood({ carbs: m.carb * fraction, protein: target.protein * fraction,
            fat: target.fat * fraction, weight: 350 * fraction, eatTimeMin: eating,
            carbParams: profile }), true);
        const queue = e.activeIntake[i];
        close(queue.carbsTotalRate * queue.remainingMin, m.carb * fraction);
    });
    assert.equal(e.activeIntake.length, parts.length);
    const trace = [{ t: 0, g: e.trueBG, ...baseline, ra: 0 }];
    let peak = e.trueBG, nadir = e.trueBG, peakMinute = 0, maxI = preI;
    let correction = 0, numerical = 0, maxStepResidual = 0, maxGutResidual = 0;
    let iAuc = 0, glucoseIAuc = 0, maxRa = 0, raMinute = 0;
    const totals = Object.fromEntries(Object.keys(baseline).map(k => [k, 0]));
    let previousG = e.trueBG;
    let earlyRd = 0, earlyEgp = 0, q1Removal = 0, zeroEgpMinutes = 0;
    for (let t = 0; t < horizon; t += dt) {
        const before = h.state[ix.Q1] + h.state[ix.Q2];
        observeInsulin(t + dt / 2);
        const plasmaI = h.plasmaInsulin;
        maxI = Math.max(maxI, plasmaI);
        iAuc += (plasmaI - preI) * 6 * dt;
        integrated = Object.fromEntries(Object.keys(baseline).map(k => [k, 0]));
        e.step(dt);
        e.consumeEvents();
        const rates = Object.fromEntries(Object.entries(integrated).map(([k, value]) => [k, value / dt]));
        close(rates.ra, e.q1Fluxes.gut);
        close(rates.egp, e.q1Fluxes.egp);
        close(rates.renal, e.q1Fluxes.renal);
        close(rates.independent, e.q1Fluxes.independent);
        for (const key of Object.keys(totals)) totals[key] += rates[key] * dt;
        q1Removal += (e.q1Fluxes.exchange + rates.independent + rates.renal + h._lastContraction) * dt;
        // I disse hvileforsøg er der ingen muskelkontraktion.
        close(h._lastContraction, 0);
        if (t < 120) {
            earlyRd += rates.rd * dt;
            earlyEgp += rates.egp * dt;
        }
        if (rates.egp === 0) zeroEgpMinutes += dt;
        const residual = h.state[ix.Q1] + h.state[ix.Q2] - before -
            dt * (rates.ra + rates.egp - rates.rd + e.q1Fluxes.rescue + e.q1Fluxes.numerical);
        maxStepResidual = Math.max(maxStepResidual, Math.abs(residual));
        numerical += dt * e.q1Fluxes.numerical;
        close(e.q1Fluxes.rescue, 0);
        const pools = Object.values(h.carbPools);
        assert.equal(pools.length, parts.length);
        for (const p of pools) {
            const diff = p.deliveredGrams - p.stomachGrams - p.intestinalGrams - p.appearedGrams;
            maxGutResidual = Math.max(maxGutResidual, Math.abs(diff));
        }
        if (rates.ra > maxRa) { maxRa = rates.ra; raMinute = t + dt / 2; }
        if (drive === 'both') correction += imposeGlucose(e, at(gTimes, m.g, t + dt));
        const g = e.trueBG;
        glucoseIAuc += dt * ((previousG + g) / 2 - m.g[1]);
        if (g > peak) { peak = g; peakMinute = t + dt; }
        nadir = Math.min(nadir, g);
        previousG = g;
        if (egpTimes.includes(t + dt)) trace.push({ t: t + dt, g, ...rates });
    }
    const gut = field => Object.values(h.carbPools).reduce((sum, p) => sum + p[field], 0);
    assert.equal(e.activeIntake.length, 0);
    close(gut('deliveredGrams'), m.carb);
    close(totals.ra * gramsPerMmol, gut('appearedGrams') * h.A_G);
    close(maxStepResidual, 0);
    close(maxGutResidual, 0);
    close(e.totalSimMinutes, m.hour * 60 + horizon);
    const massChange = h.state[ix.Q1] + h.state[ix.Q2] - startMass;
    close(massChange, totals.ra + totals.egp - totals.rd + correction + numerical);
    const q2Change = h.state[ix.Q2] - startQ2;
    close(q1Removal, totals.rd + q2Change);
    close(q1Removal, totals.q1Loss);
    if (drive !== 'native' && exposure === 1) close(iAuc, target.figureInsulinIAuc, 1e-5);
    if (drive === 'both') close(glucoseIAuc, target.figureGlucoseIAuc, 1e-5);
    const lookup = (t, key) => trace.find(row => row.t === t)[key];
    const fluxPoints = (times, key) => times.map(t => lookup(t, key) * fluxFactor);
    const appearance = shape(fluxPoints(raTimes, 'ra'));
    const shapeError = appearance.fractions.reduce((sum, y, i) => sum + Math.abs(y - target.fractions[i]), 0) * 25;
    const byFfm = key => totals[key] * fluxFactor;
    return {
        meal: m.id, drive, dt, history, eating, exposure, retention, downstream, parts, isf, dose,
        preI, maxI, iAuc, glucoseIAuc, peak, peakMinute, nadir, end: e.trueBG,
        bg60: lookup(60, 'g'), bg120: lookup(120, 'g'), baselineEgp: history > 0 ? baseline.egp * fluxFactor : null,
        egp60: lookup(60, 'egp') * fluxFactor, rd60: lookup(60, 'rd') * fluxFactor,
        zeroEgpMinutes, earlyEgpAuc: earlyEgp * fluxFactor, earlyRdAuc: earlyRd * fluxFactor,
        q2ChangeG: q2Change * gramsPerMmol, q1RemovalAuc: q1Removal * fluxFactor,
        raPeak: maxRa * fluxFactor, raMinute, appearance, shapeError,
        systemicG: totals.ra * gramsPerMmol, labelledPortionG: totals.ra * gramsPerMmol * 50 / m.carb,
        gutRemainderG: gut('stomachGrams') + gut('intestinalGrams'),
        raAuc: byFfm('ra'), egpAuc: byFfm('egp'), rdAuc: byFfm('rd'),
        tissueAuc: byFfm('tissue'), renalAuc: byFfm('renal'),
        independentAuc: byFfm('independent'), insulinDependentAuc: byFfm('insulinDependent'),
        correctionG: correction * gramsPerMmol, numericalG: numerical * gramsPerMmol,
        massChangeG: massChange * gramsPerMmol, maxStepResidual, maxGutResidual,
        sameGrid: { ra: fluxPoints(raTimes, 'ra'), egp: fluxPoints(egpTimes, 'egp'),
            rd: fluxPoints(rdTimes, 'rd'), q1Loss: fluxPoints(rdTimes, 'q1Loss'),
            rdAuc10to360: area(rdTimes, fluxPoints(rdTimes, 'rd')), glucose: gTimes.slice(1).map(t => lookup(t, 'g')) }
    };
}

module.exports = { run, meals, studySummary };

// Læs kun den særskilte insulinundersøgelse, når den eksplicit er valgt.
// Resultaterne kan således også gentages med de tre produktionsfiler alene.
function experiments(withCandidates = false) {
    const variants = {
        reference: {},
        gastric: { retention: 0.4 },
        intestine: { downstream: 16 },
        fasterBoth: { retention: 0.4, downstream: 16 },
        slow: { downstream: 45 },
        split25: { parts: [[0.8, 10], [0.2, 85]] },
        split25b: { parts: [[0.7, 10], [0.3, 60]] },
        split45: { parts: [[0.5, 10], [0.5, 80]] },
        eating5: { eating: 5 }, eating20: { eating: 20 },
        history0: { history: 0 }, history180: { history: 180 },
        exposure90: { exposure: 0.9 }, exposure110: { exposure: 1.1 },
        conversionOffset: { exposure: 6 / 6.945 },
        smallerStep: { dt: 0.125 },
        fasterTransportAction: { configure: e => { e.hovorka.k_a1 *= 3; } },
        halfTransportCeiling: { configure: e => { e.hovorka.x1max *= 0.5; } },
        halfDisposalCeiling: { configure: e => { e.hovorka.x2max *= 0.5; } },
        halfLiverSensitivity: { configure: e => { e.hovorka.S_IE *= 0.5; } },
        halfIsf: { isf: 1.5 },
        noDawn: { configure: e => { e.modules.dawn = 0; } },
        noProteinSignal: { configure: e => { e.PROTEIN_GLUCAGON_MAX = 0; } }
    };
    let transfer = null;
    const files = [__filename, require.resolve('../../js/physiology-engine.js'),
        require.resolve('../../js/hovorka.js'), require.resolve('../../js/foods.js')];
    if (withCandidates) {
        const partner = './2026-12-18-insulin-sustained.cjs';
        const { applyCandidate, clamp } = require(partner);
        files.push(require.resolve(partner));
        // Samme fire Shetty-besøg som i søsterforsøget. KUN hvilemålingerne
        // bestemmer de to sammenligningsværdier. Ingen Hinshaw-værdier indgår.
        const pooledRest = opts => [343, 299, 278, 269].reduce((sum, pmol) =>
            sum + clamp({ I: pmol / 6, ...opts }).gir / 4, 0);
        const estimate = (makeOptions, lo, hi) => {
            const diff = x => pooledRest(makeOptions(x)) - 4.4;
            const sign = Math.sign(diff(lo));
            assert.ok(sign * diff(hi) < 0);
            for (let j = 0; j < 16; j++) {
                const mid = (lo + hi) / 2;
                if (Math.sign(diff(mid)) === sign) lo = mid;
                else hi = mid;
            }
            const result = (lo + hi) / 2;
            close(diff(result), 0, 0.001);
            return result;
        };
        const joint = muscleEC50 => ({ kind: 'joint', muscleEC50, hepaticN: 1.5 });
        const k = estimate(x => ({ candidate: joint(x) }), 18, 55);
        const isf = estimate(x => ({ isf: x }), 1, 3);
        transfer = { shettyMean: 4.4, fittedEC50: k, fittedIsf: isf };
        variants.restJoint = { configure: e => applyCandidate(e.hovorka, joint(k)) };
        variants.restProfile = { isf };
        for (const kind of ['peripheral', 'hepatic', 'joint']) {
            for (const muscleEC50 of (kind === 'hepatic' ? [35] : [35, 20, 12])) {
                const key = kind === 'hepatic' ? kind : kind + muscleEC50;
                variants[key] = { configure: e => applyCandidate(e.hovorka, { kind, muscleEC50, hepaticN: 1.5 }) };
            }
        }
    }
    const hashes = Object.fromEntries(files.map(f => [path.basename(f),
        crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')]));
    const rows = [];
    for (const [variant, spec] of Object.entries(variants)) {
        const drives = variant === 'reference' ? ['native', 'insulin', 'both'] : ['insulin', 'both'];
        for (const drive of drives) {
            for (const m of meals) rows.push({ variant, ...run(m, { ...spec, drive }) });
        }
    }
    // Opdag bl.a. at en variabel fra en foregående arm skulle overleve.
    assert.deepEqual(run(meals[0]), rows.filter(r => r.variant === 'reference' &&
        r.drive === 'insulin').map(({ variant, ...r }) => r)[0]);
    const targets = meals.map(m => ({ ...studySummary(m), readingBounds: readingBounds(m) }));
    return { hashes, times: { gTimes, raTimes, rdTimes, egpTimes }, targets, transfer, rows };
}

if (require.main === module) {
    const results = experiments(process.argv.includes('--candidates'));
    if (process.argv.includes('--json')) {
        process.stdout.write(JSON.stringify(results) + '\n');
    } else {
        console.log('SHA256', results.hashes);
        if (results.transfer) console.log('Rest-only transfer parameters', results.transfer);
        console.log('Control checks completed for ' + results.rows.length + ' six-hour simulations.');
        console.log('All flux areas are in mmol/kg fat-free mass over six hours. BG in mmol/L.');
        console.log('The insulin arm predicts BG. The paired arm also imposes BG to compare fluxes.');
        const display = results.rows.filter(r => r.drive === 'both').map(r => {
            const free = results.rows.find(a => a.variant === r.variant && a.meal === r.meal && a.drive === 'insulin');
            return { variant: r.variant, meal: r.meal, BGpeak: free.peak, BGend: free.end,
                MRaPeakMin: r.appearance.peakMinute, fraction60: r.appearance.fractions[1],
                shapeErrorPP: r.shapeError, egp: r.egpAuc / 1000, rd: r.rdAuc / 1000,
                tissue: r.tissueAuc / 1000, externalG: r.correctionG };
        });
        console.table(display.map(row => Object.fromEntries(Object.entries(row)
            .map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(3) : v]))));
        console.log('Research only. The article and limitations are documented in tracer.md.');
    }
}
