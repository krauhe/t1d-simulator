// Cardio. Kontrollér blodglukose, trend og forhistorie uden et tilpasset måltid.
// Suppleret med de fire frie kurver til den danske oversigt. Alle alternative
// mekanismer er afgrænsede til kopier i dette forsøg.
'use strict';
const assert = require('node:assert/strict');
const { createEngine } = require('../../js/physiology-engine.js');
const { HOVORKA_STATE_IDX: S } = require('../../js/hovorka.js');
const { probe, paired, flatStart, fixedHistory, interaction, turnover, postMeal } = require('./2026-12-18-cardio-insulin.cjs');
const { clone } = require('../exercise-pemberton-review.cjs');

// En kunstig glukosetilførsel holder kun plasma fast indtil motionens start.
// Derefter slippes glukosen fri. Plasmainsulinen holdes fast i begge arme
// for at fjerne pulsbetinget optagelse fra depoter som forklaring.
const matched = new Map();
function prepare(bg, I, dt) {
    const key = [bg,I,dt].join('/');
    if (matched.has(key)) return matched.get(key);
    const e = createEngine({ weight:70, isf:3, icr:10 }, {seed:20260906,noiseEnabled:false,
        modules:{dawn:0,dawnVariability:0,insulinVariability:0,cgmSensorFaults:false,sleepDisruption:0}});
    e.totalSimMinutes = e.timeInMinutes = 720;
    e.initSteadyState({targetBG:bg});
    e.setPlasmaInsulinClamp(I);
    e.lastCgmCalculationTime = 720;
    for (let k=0;k<120/dt;k++) {
        e.step(dt);
        e.consumeEvents();
        e.hovorka.state[S.Q1] = bg * e.hovorka.V_G;
        e.trueBG = bg;
    }
    assert(Math.abs(e.hovorka.cgmValue-bg)<0.001);
    const copy = clone(e);
    assert.equal(copy.plasmaInsulinClamp, I);
    copy.step(dt);
    assert.equal(copy.hovorka.state[S.I], I);
    matched.set(key,e);
    return e;
}

const changes = {
    original:{}, noBasalPulse:{noBasalPulse:true}, noRapidPulse:{noRapidPulse:true},
    noShift:{peis:0}, muscleTwice:{peis:2}, noContraction:{contraction:0},
    smoothLiver:{liver:1,smooth:true}, limitedHigh:{limitHigh:true},
    smoothAndLimit:{liver:1,smooth:true,limitHigh:true}
};
const response = {};
for (const [label,option] of Object.entries(changes)) {
    const fixedPlasma = [];
    for (const bg of [7,9,11.7]) for (const dt of [0.25,0.125]) {
        const arms = [8,10,12].map(I=>paired(prepare(bg,I,dt),30,'Medium',dt,option));
        for (const r of arms) assert(Math.abs(r.during.insulinGap)<1e-10);
        fixedPlasma.push({bg,dt,activity:arms.map(a=>a.during.active),rest:arms.map(a=>a.during.rest),
            exerciseOnly:arms.map(a=>a.during.extra),lowest:arms.map(a=>a.nadir),
            extra8to10:interaction(arms[0],arms[1]),extra8to12:interaction(arms[0],arms[2])});
    }
    const a = flatStart({iobPerKg:0,dt:0.125,option}), b = flatStart({iobPerKg:0.01,dt:0.125,option});
    const exercise = [[20,5.5],[60,5.5],[20,10]].map(([insulin,glucose])=>turnover({insulin,glucose,dt:0.25,option}).change);
    const lunch = postMeal({option});
    response[label] = { fixedPlasma,flat:[a.later.extraCGM,b.later.extraCGM],exercise,
        lunch:[lunch.half.during.active,lunch.full.during.active] };
}
// Negativ kontrol. Når insulin er påtvunget, må pulsvirkningen i hvert depot
// ikke kunne ændre resultatet. Denne kontrol er uafhængig af størrelsen af
// det kliniske respons og opdager et svigt i forsøgets isolering.
assert.deepEqual(response.original.fixedPlasma,response.noBasalPulse.fixedPlasma);
assert.deepEqual(response.original.fixedPlasma,response.noRapidPulse.fixedPlasma);
// Gentag de samme 30 minutter med glukosen fastholdt. Det skiller et
// ændret behov for glukose fra et fald i selve koncentrationen. Hvert trin
// erstattes præcis den mængde, der ville være forsvundet fra plasma. Et
// negativt tal svarer til kunstig fjernelse. Dette er ingen klinisk måling.
function held(bg, insulin, dt, option) {
    const source = prepare(bg, insulin, dt);
    function run(active) {
        const e = clone(source), h = e.hovorka;
        probe(e, option);
        if (active) assert(e.startActivity({type:'cardio', durationMin:30, intensity:'Medium'}));
        const startPool = h.state[S.Q2], target = bg * h.V_G;
        const sum = {replacement:0, disposal:0, contraction:0, production:0, other:0};
        for (let k=0;k<30/dt;k++) {
            e.step(dt);
            e.consumeEvents();
            assert.equal(h.state[S.I],insulin);
            sum.replacement += target - h.state[S.Q1];
            sum.disposal += dt * h._lastDisposal;
            sum.contraction += dt * h._lastContraction;
            sum.production += dt * h._lastEGP;
            sum.other += dt * (h._lastF01c + h._lastFR - h._lastUG);
            e.trueBG = bg;
            h.state[S.Q1] = target;
        }
        // Transport fra plasma til vævet kan fylde et depot uden at
        // glukosen er forbrugt. Regn derfor også ændringen i Q2 med.
        sum.storage = h.state[S.Q2] - startPool;
        assert(Math.abs(sum.replacement - sum.disposal - sum.contraction - sum.other
            - sum.storage + sum.production) < 1e-6);
        return sum;
    }
    const a=run(true), r=run(false);
    return Object.fromEntries(Object.keys(a).map(k=>[k,a[k]-r[k]]));
}
const heldPairs = [];
for (const label of ['original','noContraction','noShift','smoothLiver','limitedHigh','smoothAndLimit']) {
    for (const bg of [7,9,11.7]) for (const dt of [0.25,0.125]) {
        const low=held(bg,8,dt,changes[label]), high=held(bg,10,dt,changes[label]);
        const difference=Object.fromEntries(Object.keys(low).map(k=>[k,high[k]-low[k]]));
        // Ved samme glukose og arbejde i alle trin afhænger det direkte
        // kontraktionsled alene af glukose og arbejde i denne modeludgave.
        assert(Math.abs(difference.contraction)<1e-8);
        heldPairs.push({label,bg,dt,low,high,difference});
    }
}
assert.equal(heldPairs.length,36);

const curves=[];
for (const intensity of ['Lav','Medium','Høj']) for (const age of [15,30,60,90,120,180]) {
    const arms = [0,0.5].map(units=>fixedHistory({bg:9,units,intensity,age,dt:0.125}));
    const trajectory = arms.map(a=>a.trajectory.map(p=>p.slice(1,3)));
    assert(trajectory.every(a=>a.length===51));
    curves.push({ intensity,age,trajectory });
}
console.log(JSON.stringify({response,curves,heldPairs},(k,v)=>{
    if (typeof v==='number') {assert(Number.isFinite(v));return +v.toFixed(7);}
    return v;
}));
