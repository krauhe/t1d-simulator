// Forskningsforsøg med vedvarende insulin ved hvile, 18. december 2026.
// Kør med tests/.bin/node.exe tests/research/2026-12-18-insulin-sustained.cjs
// Resultaterne skrives som JSON til standardoutput. Kun nye modelinstanser
// ændres. Der er ingen skrivning til projektfiler eller forslag til behandling.
// Forsøgsbeskrivelse og kildepassager findes i sustained.md i review-arkivet.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { HovorkaModel, HOVORKA_STATE_IDX: ix } = require('../../js/hovorka.js');
const { createEngine } = require('../../js/physiology-engine.js');

const MG_PER_MMOL = HovorkaModel.GLUCOSE_G_PER_MMOL * 1000;
const ISF_REFERENCE = 3.75; // js/physiology-engine.js
const shetty = [
    // Rækkefølgen er planlagt intensitet i procent af maksimal iltoptagelse.
    // Samme ni deltagere. Alle værdier er før motion. Spredning er SEM.
    { visit: 35, pmol: 343, insulinSem: 26, gir: 5.4, girSem: 1.4 },
    { visit: 50, pmol: 299, insulinSem: 27, gir: 4.4, girSem: 0.8 },
    { visit: 65, pmol: 278, insulinSem: 31, gir: 4.3, girSem: 1.2 },
    { visit: 80, pmol: 269, insulinSem: 46, gir: 3.5, girSem: 0.8 }
];

const mean = rows => rows.reduce((a, b) => a + b, 0) / rows.length;
const near = (a, b, tol = 1e-8) => assert(Math.abs(a - b) <= tol, a + ' versus ' + b);
const squareM = (kg, cm) => Math.sqrt(kg * cm / 3600);
const duBois = (kg, cm) => 0.007184 * kg ** 0.425 * cm ** 0.725;
const ordinary = Object.freeze({ kind: 'baseline' });

function root(fn, lo, hi, iterations = 36) {
    // Fortegnet på hver side bestemmes af den aktuelle funktion.
    const sign = Math.sign(fn(lo));
    assert(sign * fn(hi) <= 0, 'Root outside specified bounds');
    for (let n = 0; n < iterations; n++) {
        const mid = (lo + hi) / 2;
        if (sign * fn(mid) < 0) hi = mid;
        else lo = mid;
    }
    return (lo + hi) / 2;
}

// Analytisk kontrol KUN i hvile. Ved ligevægt er transport minus
// tilbagestrømning lig x2 × Q2. Ved et kort forsøg ændres Q2 stadig.
function equilibrium(h, I, G = 5.5) {
    assert(G > 0 && G < h.R_thr);
    const { x1, x2, x3 } = h.steadyStateActions(I);
    const q2 = x1 * h.V_G * G / (h.k_12 + x2);
    const mass = MG_PER_MMOL / h.BW;
    const egp = Math.max(0, h.EGP_0 * (1 - x3)) * mass;
    const rd = (h.F_01 / 0.85 * G / (1 + G) + x2 * q2) * mass;
    return { I, G, q2, egp, rd, gir: rd - egp };
}

// Kald på en frisk Hovorka-instans før initialisering. Kandidaterne deler
// samme teoretiske fastepunkt ved 5,5 mmol/L inden for hver profil.
// De må ikke blandes med en klargjort fysiologi eller stables på hinanden.
const changed = new WeakSet();
function applyCandidate(h, { kind = 'baseline', muscleEC50 = 35, hepaticN = 1.5 } = {}) {
    assert(['baseline', 'peripheral', 'hepatic', 'joint'].includes(kind));
    assert(h && h.steadyStateBasalRate == null && !changed.has(h), 'Use a fresh core');
    if (kind === 'baseline') return h;
    assert(muscleEC50 > 0 && hepaticN > 0);
    const anchor = root(I => equilibrium(h, I).gir, 0, 400);
    const original = h.steadyStateActions(anchor);
    assert(original.x3 > 0 && original.x3 < 1);
    changed.add(h);
    if (kind === 'peripheral' || kind === 'joint') {
        // Ved lavere EC50 med SAMME basalvirkning falder de to lofter.
        // Konstruktorens sædvanlige referencepunkt ved 35 mU/L er et
        // andet valg. En ændring af EC50 alene ville også flytte basal.
        h.EC50_muscle = muscleEC50;
        const proposed = h.steadyStateActions(anchor);
        h.x1max *= original.x1 / proposed.x1;
        h.x2max *= original.x2 / proposed.x2;
    }
    if (kind === 'hepatic' || kind === 'joint') {
        // Glat forsøgskurve for x3. Bevar amplitude og forsinkelsen k_a3.
        // Estimér ikke et nyt loft ud fra deltagernes glukosetilførsel.
        const k = anchor * ((1 - original.x3) / original.x3) ** (1 / hepaticN);
        const previous = h.steadyStateActions;
        h.steadyStateActions = function (I) {
            const targets = previous.call(this, I);
            targets.x3 = this._amplitudeMod * I ** hepaticN / (k ** hepaticN + I ** hepaticN);
            return targets;
        };
    }
    const now = h.steadyStateActions(anchor);
    for (const key of ['x1', 'x2', 'x3']) near(now[key], original[key], 1e-12);
    return h;
}

function prepare({ kg = 76, isf = 3, initialG = 5.5, candidate = ordinary }) {
    const h = applyCandidate(new HovorkaModel(kg, {
        insulinSensitivityScale: isf / ISF_REFERENCE
    }), candidate);
    h.initializeSteadyState(10, initialG);
    return h;
}

function directRate(t, maintenance, priming) {
    // Ukendt priming i Shetty. Eksponentiel nedgang fra den valgte faktor
    // til vedligeholdelse over 10 min. Ingen rekonstruktion af en given dosis.
    return maintenance * (t < 10 ? priming ** (1 - t / 10) : 1);
}

function clamp({
    kg = 76, cm = 177, isf = 3, target = 5.5, initialG = target, candidate = ordinary,
    I = 299 / 6, duration = 120, dt = 1, route = 'measured', priming = 4,
    window = 30, prior = 'clear', matchedClearance = false,
    maintenance = 30, profile = null, size = squareM, restoreEvery = dt,
    freeze = [], speedX1 = 1, linearMuscle = false
} = {}) {
    assert(['measured', 'iv', 'sc'].includes(route));
    assert(['clear', 'decay'].includes(prior));
    assert(window <= duration && [window, duration, restoreEvery].every(m => Number.isInteger(m / dt)));
    const h = prepare({ kg, isf, initialG, candidate });
    const z = h.state;
    const basal = { I: z[ix.I], egp: h._lastEGP * MG_PER_MMOL / kg,
        UperDay: h.steadyStateBasalRate * 1.44 };
    // Diagnostiske indgreb efter initialisering. Et frosset led beholder
    // præcis den virkning, det havde lige før insulinkoncentrationen steg.
    // I linearMuscle isoleres forskellen fra S × I ved samme starttilstand.
    for (const key of freeze) {
        assert(['x1', 'x2', 'x3'].includes(key));
        h['k_a' + key[1]] = 0;
    }
    h.k_a1 *= speedX1;
    if (linearMuscle) {
        const previous = h.steadyStateActions;
        h.steadyStateActions = function (I) {
            return { ...previous.call(this, I), x1: this.S_IT * I, x2: this.S_ID * I };
        };
    }
    const area = size(kg, cm);
    // IV går direkte til I via rapidU_I [mU/min] uden et ekstra depot.
    // SC bruger kernens S1b/S2b med samme tilførte mU og uden biotilgængelighedstab.
    // I alle tilfælde stopper den tidligere løbende tilførsel. Kontrollen med
    // restdepot beholder kun det insulin, der allerede er i S1b/S2b.
    h.basalInsRate = 0;
    if (prior === 'clear') z[ix.S1b] = z[ix.S2b] = z[ix.Ib] = 0;
    if (matchedClearance) h.k_e = maintenance * area / (I * h.V_I);
    const sum = { I: 0, G: 0, gir: 0, egp: 0, rd: 0, q1Storage: 0, q2Storage: 0, renal: 0 };
    const q1Target = target * h.V_G;
    const n = Math.round(duration / dt);
    const from = n - Math.round(window / dt);
    const every = Math.round(restoreEvery / dt);
    assert(from % every === 0 && n % every === 0);
    let gMin = Infinity, gMax = -Infinity, firstGir, lastGir;
    let infusedRate = 0, intervalStart = q1Target;
    z[ix.Q1] = q1Target;
    for (let i = 0; i < n; i++) {
        const t = (i + 0.5) * dt;
        const u = area * (profile ? profile(t) : directRate(t, maintenance, priming));
        if (route === 'measured') z[ix.I] = I;
        if (route === 'iv') h.rapidU_I = u;
        if (route === 'sc') h.basalInsRate = u;
        const insulin = z[ix.I], g = z[ix.Q1] / h.V_G, q2 = z[ix.Q2];
        h.step(dt);
        // Kun Q1 korrigeres. Tillad et fortegnet glukosebehov, så en
        // eventuel nettotilførsel fra leveren ikke tælles som nul.
        // Ved 5/10 minutters observation holdes infusionsraten konstant
        // mellem observationerne. Tilpasningen bruger det seneste tab og
        // indhenter en eventuel afvigelse over det næste interval. Dette
        // er et følsomhedsforsøg, ikke den oprindelige kliniske algoritme.
        const replacement = every === 1 ? q1Target - z[ix.Q1] : infusedRate * dt;
        z[ix.Q1] += replacement;
        if (every > 1 && (i + 1) % every === 0) {
            const loss = infusedRate + (intervalStart - z[ix.Q1]) / restoreEvery;
            infusedRate = Math.max(0, loss + (q1Target - z[ix.Q1]) / restoreEvery);
            intervalStart = z[ix.Q1];
        }
        if (i >= from) {
            const G = z[ix.Q1] / h.V_G;
            gMin = Math.min(gMin, G, g);
            gMax = Math.max(gMax, G, g);
            sum.I += insulin * dt;
            sum.G += g * dt;
            sum.gir += replacement;
            sum.egp += h._lastEGP * dt;
            sum.rd += (h._lastF01c + h._lastDisposal + h._lastContraction) * dt;
            sum.q1Storage += z[ix.Q1] - g * h.V_G;
            sum.q2Storage += z[ix.Q2] - q2;
            sum.renal += h._lastFR * dt;
            near(h._lastUG, 0);
            if ((i + 1) % every === 0) {
                lastGir = replacement * MG_PER_MMOL / (kg * dt);
                firstGir ??= lastGir;
            }
        }
    }
    const out = { basal, gMin, gMax, firstGir, lastGir, ke: h.k_e };
    for (const [k, x] of Object.entries(sum)) {
        out[k] = (k === 'I' || k === 'G') ? x / window : x * MG_PER_MMOL / (kg * window);
        assert(Number.isFinite(out[k]));
    }
    near(out.gir, out.rd + out.q1Storage + out.q2Storage + out.renal - out.egp);
    return out;
}


// Fire gentagne besøg, vægtet ens. Et eventuelt fit til 4,4 er rent
// illustrativt. De fire gruppemiddelværdier er ikke fire uafhængige forsøg.
function visits(opts = {}) {
    const rows = shetty.map(v => ({
        visit: v.visit, observed: v.gir, ...clamp({ I: v.pmol / 6, ...opts })
    }));
    return {
        gir: mean(rows.map(x => x.gir)),
        mae: mean(rows.map(x => Math.abs(x.gir - x.observed))),
        rows
    };
}

function protocolControls() {
    // De metaboliske kontraster her holdes adskilt fra ændringerne i
    // insulinaktivitet. Afslut alle forsøg med et klart målevindue.
    const probes = {
        visit50: {},
        frequent: { dt: 0.1 },
        observe5: { restoreEvery: 5, dt: 0.5 },
        observe10: { restoreEvery: 10, dt: 0.5 },
        last10: { window: 10 },
        last60: { window: 60 },
        end150: { duration: 150 },
        end180: { duration: 180 },
        end240: { duration: 240 },
        end1440: { duration: 1440 },
        lowGlucose: { target: 5 },
        highGlucose: { target: 6 },
        lowerInsulinSem: { I: (299 - 27) / 6 },
        higherInsulinSem: { I: (299 + 27) / 6 },
        conversionOffset: { I: 299 / (6 * 1.15) },
        light: { kg: 64.5 },
        standard: { kg: 70 },
        heavy: { kg: 87.5 },
        reducedSensitivity: { isf: 2 },
        higherSensitivity: { isf: 4 },
        fixedTransport: { freeze: ['x1'] },
        fixedDisposal: { freeze: ['x2'] },
        fixedHepatic: { freeze: ['x3'] },
        fixedMuscle: { freeze: ['x1', 'x2'] },
        allFixed: { freeze: ['x1', 'x2', 'x3'] },
        slowerTransport: { speedX1: 0.5 },
        fasterTransport: { speedX1: 2 },
        linearMuscle: { linearMuscle: true },
        // Samme pumpeinput ad tre veje. En model uden startdepot
        // indeholder stadig den oprindelige insulinmængde i plasma.
        iv: { route: 'iv' },
        ivDuBois: { route: 'iv', size: duBois },
        ivResidual: { route: 'iv', prior: 'decay' },
        ivNoPrime: { route: 'iv', priming: 1 },
        ivPrime2: { route: 'iv', priming: 2 },
        ivPrime8: { route: 'iv', priming: 8 },
        ivMatched: { route: 'iv', matchedClearance: true },
        ivMatchedResidual: { route: 'iv', matchedClearance: true, prior: 'decay' },
        ivMatchedFrequent: { route: 'iv', matchedClearance: true, dt: 0.1 },
        sc: { route: 'sc' },
        scResidual: { route: 'sc', prior: 'decay' }
    };
    const runs = Object.fromEntries(Object.entries(probes).map(([k, opts]) => [k, clamp(opts)]));
    near(runs.visit50.gir, runs.frequent.gir, 0.01);
    near(runs.visit50.gir, runs.heavy.gir, 0.001);
    near(runs.visit50.gir, runs.light.gir, 0.001);
    // Den numeriske start er tæt på teoretisk ligevægt, men har en
    // lille restdrift. Samme frosne tilstand ved basal I er kontrollen.
    const frozenBasal = clamp({ I: runs.allFixed.basal.I, freeze: ['x1', 'x2', 'x3'] });
    near(runs.allFixed.gir, frozenBasal.gir, 1e-10);
    const h = prepare({});
    const steadies = [24, 35, 299 / 6, 55, 60, 92, 130].map(I => equilibrium(h, I));
    near(runs.end1440.gir, steadies[2].gir, 0.01);
    return { runs, frozenBasal, steadies };
}

function donga(candidate, isf = 3) {
    // Normal søvn. Kun angivet insulinniveau og glukosemål fastlægges.
    // Sammenlign to forhold, der ikke kræver konvertering af fedtfri masse.
    const config = { candidate, isf, initialG: 7.2, target: 5.1, duration: 180, I: 24 };
    const measured = clamp(config);
    const iv = clamp({ ...config, route: 'iv', maintenance: 20,
        profile: t => t < 5 ? 80 : t < 10 ? 40 : 20 });
    return { measured, iv,
        remainingFraction: measured.egp / measured.basal.egp,
        share: measured.egp / measured.rd,
        observedRemainingFraction: 6.2 / 17.6, observedShare: 6.2 / 25.5 };
}

function snaith(candidate, isf = 3) {
    // Snaith 2025, tabel 1–2. Brug gruppens fedtmasse + fedtfri masse
    // som proxy for kg og beregn en tilnærmet højde ud fra gruppens BMI.
    // Der foreligger ikke en individuel kobling mellem disse middelværdier.
    const kg = 24.1 + 55.4;
    const cm = 100 * Math.sqrt(kg / 26.3);
    const config = { kg, cm, candidate, isf, target: 5.5, route: 'iv', size: duBois,
        profile: t => t < 120 ? 20 : t < 122 ? 240 : t < 124 ? 120 : 60 };
    const low = clamp(config);
    const high = clamp({ ...config, duration: 240 });
    // Følsomhed for opnået frem for ordineret eksponering. Skaler
    // clearance for den valgte høje koncentration, så også første
    // trins plateau ændres. Ingen datapunkter digitaliseres fra fig. 1.
    const exposure = [100, 130, 160].map(I => {
        const adjusted = { ...config, I, maintenance: 60, matchedClearance: true };
        const first = clamp(adjusted), second = clamp({ ...adjusted, duration: 240 });
        return { I: second.I, lowInsulin: first.I, lowEgp: first.egp, highGir: second.gir };
    });
    const mgPerKg = MG_PER_MMOL * 55.4 / kg / 1000;
    return { kg, cm, low, high, exposure,
        observedLowEgpApprox: 5.9 * mgPerKg, observedHighGirApprox: 61.9 * mgPerKg };
}

// Den fulde motor anvendes til konsekvenser ved samme mad, samme indsats
// og samme bolus. Spillerens faktorer er ikke kliniske doseringsmål.
function engineFor(candidate, isf, weight, targetBG) {
    const e = createEngine({ weight, isf, icr: 10 }, {
        seed: 42, noiseEnabled: false,
        modules: { dawn: 0, dawnVariability: 0, insulinVariability: 0,
            sleepDisruption: 0, cgmSensorFaults: false, glucotoxicity: 0, ffaResistance: 0 }
    });
    e.day = 1;
    e.totalSimMinutes = e.timeInMinutes = 840;
    applyCandidate(e.hovorka, candidate);
    e.initSteadyState({ targetBG });
    return e;
}

function pairedEffect(candidate, isf, context, dt = 1) {
    const meal = context === 'meal', cardio = context === 'cardio';
    const initial = meal ? 5.5 : cardio ? 10 : 8;
    const dose = meal ? 4.5 : 1;
    function run(dosed) {
        const e = engineFor(candidate, isf, 70, initial);
        if (dosed) assert(e.addRapidInsulin({ units: dose }));
        if (meal) assert(e.addFood({ carbs: 45, protein: 15, fat: 10, weight: 250, eatTimeMin: 5 }));
        if (cardio) assert(e.startActivity({ type: 'cardio', intensity: 'Medium', durationMin: 60 }));
        const bg = [e.trueBG];
        for (let step = 0; step < 300 / dt; step++) {
            e.step(dt);
            bg.push(e.trueBG);
            e.consumeEvents();
        }
        assert(bg.every(Number.isFinite));
        return bg;
    }
    const control = run(false), treated = run(true);
    const delta = control.map((x, i) => x - treated[i]);
    near(delta[0], 0);
    const maxDrop = Math.max(...delta);
    return { dose, maxDrop, minute: delta.indexOf(maxDrop) * dt,
        peak: Math.max(...treated), nadir: Math.min(...treated),
        at60: treated[60 / dt], control60: control[60 / dt], at180: treated[180 / dt],
        paired180: delta[180 / dt] };
}

function exerciseClamp(candidate, isf, dt = 1) {
    // Mål både stigning fra hvile før passet og forskel fra en kontrol
    // ved samme tidspunkt. Ved langsom opbygning af x1 kan tallene afvige.
    function arm(cardio) {
        const e = engineFor(candidate, isf, 76, 5.5);
        const h = e.hovorka;
        e.setPlasmaInsulinClamp(299 / 6);
        const target = 5.5 * h.V_G;
        let before = 0, during = 0;
        for (let i = 0; i < 160 / dt; i++) {
            if (i === 120 / dt && cardio) {
                assert(e.startActivity({ type: 'cardio', intensity: 'Medium', durationMin: 40 }));
            }
            e.step(dt);
            const mgKg = (target - h.state[ix.Q1]) * MG_PER_MMOL / 76;
            if (i >= 120 / dt) during += mgKg;
            else if (i >= 90 / dt) before += mgKg;
            h.state[ix.Q1] = target;
            e.trueBG = 5.5;
            e.consumeEvents();
        }
        return { before: before / 30, during: during / 40 };
    }
    const exercise = arm(true), rest = arm(false);
    near(exercise.before, rest.before);
    return { before: rest.before, rest: rest.during, exercise: exercise.during,
        extraVsPre: exercise.during - exercise.before, extraVsRest: exercise.during - rest.during };
}

function analyse(candidate, isf = 3) {
    const results = visits({ candidate, isf });
    const main = results.rows[1];
    const steady = equilibrium(prepare({ candidate, isf }), 299 / 6);
    const exercise = exerciseClamp(candidate, isf);
    const half = exerciseClamp(candidate, isf, 0.5);
    const fine = clamp({ candidate, isf, dt: 0.1 });
    near(main.gir, fine.gir, 0.02);
    // Motoren og den isolerede kerne skal give samme resultat i hvile.
    near(exercise.before, main.gir, 0.005);
    return { candidate, isf, visits: results, steady, exercise, half, fine,
        donga: donga(candidate, isf), snaith: snaith(candidate, isf),
        rapid: pairedEffect(candidate, isf, 'rapid'),
        meal: pairedEffect(candidate, isf, 'meal'),
        cardio: pairedEffect(candidate, isf, 'cardio'),
        mealHalf: pairedEffect(candidate, isf, 'meal', 0.5)
    };
}

function main() {
    // De illustrative ét-parameter-tilpasninger bruger kun den samlede
    // hvileværdi. Donga, Snaith, måltider og aktivitet indgår ikke i roden.
    const fittedK = root(k => visits({ candidate: { kind: 'joint', muscleEC50: k } }).gir - 4.4, 18, 55, 16);
    const fittedIsf = root(isf => visits({ isf }).gir - 4.4, 1, 3, 16);
    const baseline = analyse(ordinary);
    const peripheral = analyse({ kind: 'peripheral' });
    const hepatic = analyse({ kind: 'hepatic' });
    const joint = analyse({ kind: 'joint' });
    const fittedJoint = analyse({ kind: 'joint', muscleEC50: fittedK });
    const fittedProfile = analyse(ordinary, fittedIsf);
    near(fittedJoint.visits.gir, 4.4, 0.001);
    near(fittedProfile.visits.gir, 4.4, 0.001);
    // Genstart den oprindelige kerne efter alle indgreb og kontrollér,
    // at ingen ændring er sluppet ud af den enkelte instans.
    const controls = protocolControls();
    near(controls.runs.visit50.gir, baseline.visits.rows[1].gir, 1e-10);
    const sensitivity = [];
    for (const hepaticN of [1, 1.5, 2]) {
        for (const muscleEC50 of [27.5, 35, 45]) {
            const candidate = { kind: 'joint', muscleEC50, hepaticN };
            const sh = clamp({ candidate }), other = donga(candidate);
            sensitivity.push({ hepaticN, muscleEC50, gir: sh.gir, egp: sh.egp,
                dongaEgpRatio: other.remainingFraction });
        }
    }
    const hashes = {};
    for (const name of [__filename, require.resolve('../../js/hovorka.js'),
        require.resolve('../../js/physiology-engine.js')]) {
        hashes[path.basename(name)] = crypto.createHash('sha256').update(fs.readFileSync(name)).digest('hex');
    }
    return { hashes, mgPerMmol: MG_PER_MMOL, shetty, controls, sensitivity,
        baseline, peripheral, hepatic, joint, fittedJoint, fittedProfile };
}

if (require.main === module) {
    // Afrund kun udskriften. Kontroller og beregninger bruger fuld præcision.
    const results = main();
    process.stdout.write(JSON.stringify(results, (_, x) => {
        if (typeof x !== 'number') return x;
        assert(Number.isFinite(x));
        return Number(x.toFixed(7));
    }, 2) + '\n');
}

module.exports = { applyCandidate, clamp, equilibrium };
