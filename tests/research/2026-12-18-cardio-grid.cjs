// Undersøgelse af små ekstra insulininput ved cardio i den lokale model.
// Fælles forhistorie og matchet glukose ved træningsstart er to forskellige
// forsøg. Begge kræver fire arme. Se den daterede rapport for afgrænsning.
'use strict';
const assert = require('node:assert/strict');
const { fixedHistory, flatStart, interaction, postMeal, turnover } = require('./2026-12-18-cardio-insulin.cjs');
const intensities = ['Lav','Medium','Høj'];
const fixed = [], flat = [], exclusions = [], meal = [], flux = [];
for (const dt of [0.25, 0.125]) {
    for (const age of [15,30,60,90,120,180]) for (const bg of [7,9,11.7]) for (const intensity of intensities) {
        const [a,b] = [0,0.5].map(units => fixedHistory({ units, age, bg, intensity, dt }));
        const gap = interaction(a,b);
        fixed.push({ dt, age, bg, intensity, start: b.start.G, nadir: b.nadir, same: gap.during, late: gap.later });
    }
    for (const age of [60,90,120,180]) for (const targetCGM of [10.7,11.7,13.1]) for (const intensity of intensities) {
        let a,b;
        try {
            [a,b] = [0,0.01].map(iobPerKg => flatStart({ age, targetCGM, intensity, dt, iobPerKg }));
        } catch (e) {
            // Der kan mangle en løsning i den forud fastlagte ramme på
            // 5–19 mmol/L med ét tidligere måltid og en enkelt injektion.
            // Andre fejl må ikke skjules som en manglende starttilstand.
            if (!String(e.message).startsWith('{"options":')) throw e;
            const err = JSON.parse(e.message);
            assert(Array.isArray(err.errors) && err.errors.some(y => Math.abs(y) >= 0.005));
            exclusions.push({ dt, age, targetCGM, intensity, errors: err.errors });
            continue;
        }
        const gap = interaction(a,b);
        flat.push({ dt, age, targetCGM, intensity, bPrev: b.priorCarbs, atStop: gap.during.sensor,
            extra: gap.later.sensor, no: a.later.extraCGM, plus: b.later.extraCGM });
    }
}
for (const carbs of [55,70]) for (const bg of [5.5,7,9]) for (const icr of [8,10,14])
    for (const intensity of intensities) for (const carbType of ['mixed','hvidt_mel']) {
        const r = postMeal({ carbs,bg,icr,intensity,carbType });
        const format = x => [x.start.G,x.during.active,x.nadir];
        meal.push({ bg,icr,intensity,carbType,carbs,half: format(r.half),full: format(r.full),net: r.gap.during.plasma });
    }
// Hold insulinkoncentrationerne faste og kontrollér andre intensiteter,
// længere indkøring og omregningen fra pmol/L. Ændringer af lever og
// muskler er lånt fra hvileforsøget, ikke tilpasset motionsresultatet.
const candidates = {
    original: {},
    fittedAtRest: { kind: 'joint', muscleEC50: 29.71183, hepaticN: 1.5 },
    joint35: { kind: 'joint', muscleEC50: 35, hepaticN: 1.5 },
    liverOnly: { liver: 1 }
};
for (const [label,option] of Object.entries(candidates))
    for (const [intensity,start,dt,scale] of [
        ['Lav',120,0.25,false], ['Medium',120,0.25,false], ['Høj',120,0.25,false],
        ['Medium',120,0.125,false], ['Medium',360,0.25,false], ['Medium',120,0.25,true]
    ]) for (const [insulin,glucose] of [[scale ? 140/6 : 20,5.5],[scale ? 400/6 : 60,5.5],[scale ? 140/6 : 20,10]]) {
        const x = turnover({ insulin, glucose, dt, intensity, option, start });
        flux.push({ label,intensity,start,dt,scale,...x });
    }
assert.equal(fixed.length,108);
assert.equal(flat.length + exclusions.length,72);
assert.equal(meal.length,108);
assert.equal(flux.length,72);
const compare = (rows, key) => {
    const a = rows.filter(r => r.dt === 0.125), b = rows.filter(r => r.dt === 0.25);
    assert.equal(a.length, b.length);
    return Math.max(...a.map((r,i) => {
        for (const k of ['age','intensity','targetCGM','bg']) assert.equal(r[k],b[i][k]);
        return Math.abs(key(r) - key(b[i]));
    }));
};
const convergence = { fixed:compare(fixed, x=>x.same.plasma), flat:compare(flat, x=>x.extra) };
console.log(JSON.stringify({ fixed, flat, exclusions, meal, flux, convergence }, (k,v) => {
    if (typeof v === 'number') { assert(Number.isFinite(v)); return +v.toFixed(7); }
    return v;
}));
