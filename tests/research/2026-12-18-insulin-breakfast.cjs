// Samlet afprøvning af alternative forklaringer på morgenmadskurverne.
// Genbruger den frosne forsøgsplan og ændrer kun den lokale forsøgsinstans.
// Ingen af indstillingerne er doseringsregler eller nye spilparametre.
'use strict';
const assert = require('node:assert/strict');
const { run, loadVersion, meals, profiles } = require('../meal-literature-release-check.cjs');
const { applyCandidate } = require('./2026-12-18-insulin-sustained.cjs');
const version = loadVersion('local', null);
const abs = Math.abs;
const mean = a => a.reduce((s, n) => s + n, 0) / a.length;
const range = a => [Math.min(...a), Math.max(...a)];
// Smart 2013, tabel 3. Fælles klokkeslæt for sensormålingerne.
// Tal fra samme personer er ikke uafhængige observationer. Dette er
// afvigelser i mmol/L uden et påstået klinisk acceptinterval.
const times = [60, 90, 180, 210, 300];
const trial = { LFLP: [3.6,4,0.5,-0.5,-2.9], LFHP: [3.4,3.5,2.4,1.9,-0.3],
    HFLP: [2.2,3.4,1.8,1.8,0.6], HFHP: [3.5,4,4.2,3.9,2.5] };
// Tabel 1. Faktisk kulhydrat, fedt, protein og kulhydrat fra mælk/sukker.
// De fire portioner indeholdt hver 1,1 g fibre. At tildele alle kulhydrater
// uden for melet til den simple fraktion er en følsomhedsanalyse. Samme
// bolus for alle fire måltider bevares, også ved afrundingsforskelle.
const recipes = { LFLP:[30.3,4,5.3,9.8], LFHP:[30,3.9,40,9.5],
    HFLP:[30.3,35,5.3,9.8], HFHP:[29.8,35.2,40,9.3] };
const methods = {
    original: {},
    composition: { recipe: true },
    rapid65: { tau: 65 },
    transportSlow: { x1time: 0.5 },
    peripheral35: { kind: 'peripheral', muscleEC50: 35 },
    hepatic: { kind: 'hepatic', hepaticN: 1.5 },
    joint35: { kind: 'joint', muscleEC50: 35, hepaticN: 1.5 },
    restMatch: { kind: 'joint', muscleEC50: 29.71183, hepaticN: 1.5 },
    profileMatch: { isf: 1.710434 },
    gutFast: { gutScale: 0.5 },
    fasterFatLoss: { fatLife: 90 },
    slowerProtein: { proteinTau: 180 },
    gutAndFat: { gutScale: 0.5, fatLife: 90 },
    combinedCheck: { recipe: true, tau: 65, kind: 'joint', muscleEC50: 35, hepaticN: 1.5 }
};

// Hver gren starter med et nyt objekt. Opskrifts- og tidsindgrebet ligger
// ved indgangen til motoren, så bolus og de øvrige måltider er upåvirkede.
function experiment(spec, meal, profile, dt, start, food, minutes = 600) {
    let massAudit, filled = 0, dose = 0;
    const wrapped = { ...version, engine: { createEngine(person, options) {
        const e = version.engine.createEngine({ ...person, isf: person.isf * ((spec.isf ?? 3) / 3) }, options);
        const h = e.hovorka;
        if (spec.kind) applyCandidate(h, spec);
        if (spec.x1time) h.k_a1 *= spec.x1time;
        if (spec.fatLife) e.FFA_CLEARANCE_HALF = spec.fatLife;
        if (spec.proteinTau) e.TAU_PROT_ABS = spec.proteinTau;
        if (spec.shape) massAudit = require('./2026-12-18-insulin-shape.cjs').installShape(e, spec.shape);
        const add = e.addRapidInsulin.bind(e), eat = e.addFood.bind(e);
        e.addRapidInsulin = obj => {
            const ok = add(obj);
            assert(ok);
            dose += obj.units;
            if (spec.tau) e.activeFastInsulin.at(-1).tauI = spec.tau;
            return ok;
        };
        e.addFood = obj => {
            const c = obj.carbParams;
            if (spec.recipe) {
                const [carbs, fat, protein, simple] = recipes[meal.id];
                for (const [k,v] of Object.entries({ carbs, fat, protein })) obj[k] = v * person.portion;
                c.fiberPerGram = 1.1 / carbs;
                c.simpleFraction = simple / carbs;
            }
            if (spec.gutScale) c.appearanceTauMin *= spec.gutScale;
            const ok = eat(obj);
            if (ok) filled++;
            return ok;
        };
        return e;
    } } };
    const r = run(wrapped, profile, meal, dt, start, food, minutes);
    assert.equal(filled, meal ? 1 : 0);
    assert.equal(dose, meal ? 30 * profile.portion / profile.icr : 0);
    if (massAudit) assert(massAudit().worstBalanceMU < 1e-6);
    return r;
}

function condition(spec, p, dt, bg, food, keepCurves = false) {
    const data = {};
    for (const m of meals) {
        const r = experiment(spec, m, p, dt, bg, food);
        const points = times.map(t => r.trace.find(row => row.minute === t).cgmExcursion);
        const peakWithin = r.trace.filter(row => row.minute <= 300)
            .reduce((a,b) => a.cgm > b.cgm ? a : b);
        // Hovedmålet følger studiets fem timer. Beregningen frem til ti
        // timer bruges kun til at se om en ændring udskyder en top.
        data[m.id] = { points, peakWithin: peakWithin.minute, peakExtended: r.cgmPeak.minute,
            earlyArea: r.area0to90, low: r.firstHypoMin, max: r.cgmPeak.cgmExcursion,
            curves: keepCurves ? r.trace.filter(x => x.minute % 5 === 0).map(x => x.cgmExcursion) : undefined };
    }
    const { LFLP:a, LFHP:pOnly, HFLP:fOnly, HFHP:b } = data;
    const possibleLow = Object.values(data).filter(x => x.low !== null && x.low <= 300).length;
    const differences = (lo, hi) => meals.flatMap(m => data[m.id].points.map((y,i) =>
        abs(y - trial[m.id][i])).slice(lo,hi));
    const jointMeal = (t, id) => data[id].points[t] - a.points[t];
    const directional = [jointMeal(2, 'LFHP') > 0, jointMeal(3,'HFLP') > 0,
        [180,210,300].every(t => {
            const i = times.indexOf(t);
            return b.points[i] > Math.max(a.points[i],pOnly.points[i],fOnly.points[i]);
        }), fOnly.earlyArea < a.earlyArea, b.peakWithin > a.peakWithin];
    return { weight: p.weight, food, bg, dt, early: mean(differences(0,2)),
        late: mean(differences(2,5)), allTimes: mean(differences(0,5)),
        reference90: a.points[1], reference300: a.points[4], combined300: b.points[4],
        protein180: jointMeal(2,'LFHP'), fat210: jointMeal(3,'HFLP'), combinedGap: jointMeal(4,'HFHP'),
        maxReference: a.peakExtended, maxCombined: b.peakExtended,
        possibleLow, directional, data };
}

function evaluate(spec, fine = false, keepCurves = false) {
    const rows = [];
    for (const p of profiles) for (const food of ['hvidt_mel','mixed']) for (const bg of [5.5,7]) {
        rows.push(condition(spec, p, fine ? 0.25 : 0.5, bg, food, keepCurves && food === 'hvidt_mel' && bg === 5.5));
    }
    const summary = Object.fromEntries(['early','late','allTimes','reference90','reference300','combined300',
        'protein180','fat210','combinedGap','maxReference','maxCombined'].map(key =>
        [key, { range: range(rows.map(r => r[key])), average: mean(rows.map(r => r[key])) }]));
    summary.directionsSelectedTimes = rows.filter(r => r.directional.every(Boolean)).length;
    summary.armsBelowThreshold = rows.reduce((v,r) => v+r.possibleLow,0);
    return { summary, rows };
}
module.exports = { experiment, evaluate, condition, methods, trial, times, version };
if (require.main === module) {
    const specs = { ...methods };
    if (process.argv.includes('--shape')) {
        // Forudgående tidsprofil estimeret helt uden måltider på Heises
        // yderdoser. I den første variant bevares hele eksponeringen.
        // Undersøg også, om glukosekurven kan se rigtig ud, selv når
        // kulhydrattilførslen eller eksponeringen er forkert.
        const shape = { extraMin: 10, exposureScale: 1 };
        Object.assign(specs, {
            shape: { shape },
            shapeScaled: { shape: { ...shape, exposureScale: 0.8042075825285719 } },
            recipeShape: { recipe: true, shape },
            recipeFast: { recipe: true, gutScale: 0.5 },
            recipeShapeFast: { recipe: true, shape, gutScale: 0.5 },
            recipeShapeRapid65: { recipe: true, shape, tau: 65 },
            recipeShapeRest: { recipe: true, shape, ...methods.restMatch },
            recipeShapeFat: { recipe: true, shape, fatLife: 90 }
        });
    }
    const cases = {};
    for (const [name, spec] of Object.entries(specs)) {
        const { summary, rows } = evaluate(spec, process.argv.includes('--fine'), process.argv.includes('--curves'));
        cases[name] = { spec, summary, rows:process.argv.includes('--full') ? rows : undefined,
            examples:process.argv.includes('--curves') ? rows.filter(r => r.data.LFLP.curves) : undefined };
    }
    assert.equal(cases.original.summary.directionsSelectedTimes, 8);
    assert.equal(cases.original.summary.armsBelowThreshold, 0);
    assert.deepEqual(evaluate({}, process.argv.includes('--fine')).summary, cases.original.summary);
    console.log(JSON.stringify({ times, trial, cases }, (key,v) => {
        if (typeof v === 'number') { assert(Number.isFinite(v)); return +v.toFixed(5); }
        return v;
    }));
}
