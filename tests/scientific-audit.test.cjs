// Reproducerbare kontroller af modelpåstande, 18. december 2026.
// Kør med node tests/scientific-audit.test.cjs. Ingen filer skrives.
// Kun interne sammenhænge afgør, om prøver består. Eksterne resultater
// kræver særskilt vurdering af forsøg, population og observationsvindue.
const assert = require('node:assert/strict');
const { createEngine } = require('../js/physiology-engine.js');
const { HOVORKA_STATE_IDX: ix } = require('../js/hovorka.js');

function model(profile = {}) {
    return createEngine(profile, {
        seed: 42, steadyState: true, noiseEnabled: false,
        modules: { dawn: 0, dawnVariability: 0, insulinVariability: 0,
            stressResponse: 0, glucotoxicity: 0, cgmSensorFaults: false, ffaResistance: 0 }
    });
}
const round = value => Number(value.toFixed(4));
const near = (a, b) => assert(Math.abs(a - b) < 1e-8, a + ' vs ' + b);

// Afbryd kun fremtidigt input. Ved den kunstige nulstilling fjernes
// også det tilførte insulin, skyggepuljerne og den forsinkede virkning.
// Det er to forskellige spørgsmål. Ingen af dem er en klinisk pumpe.
function compareDelivery(dt, scenario) {
    const e = model();
    if (scenario !== 'control') e.activeLongInsulin = [];
    if (scenario === 'ablation') {
        for (const key of ['S1', 'S2', 'I', 'x1', 'x2', 'x3', 'S1b', 'S2b', 'Ib']) {
            e.hovorka.state[ix[key]] = 0;
        }
    }
    const series = [];
    for (let t = 0; t <= 720; t += dt) {
        if ([0, 60, 240, 480, 720].includes(t)) {
            series.push([t, round(e.trueBG), round(e.ketoneLevel), round(e.hovorka.plasmaInsulin)]);
        }
        if (t < 720) e.step(dt);
    }
    assert(series.flat().every(Number.isFinite));
    console.log('min, BG, BHB, I', dt, scenario, JSON.stringify(series));
    return series;
}

for (const dt of [1, 0.5]) {
    const control = compareDelivery(dt, 'control');
    const interrupted = compareDelivery(dt, 'interrupted');
    const ablation = compareDelivery(dt, 'ablation');
    assert.equal(interrupted[0][3], control[0][3]);
    assert(interrupted[1][3] > 0 && ablation[1][3] === 0);
    assert(interrupted[1][1] < ablation[1][1]);
    assert(interrupted[2][2] > control[2][2]);

    // Sammenlign to ellers ens forsøg ved samme tidspunkt, da nulforløbet
    // selv kan ændre sig. ISF er en profilparameter, ikke en testfacitliste.
    for (const [weight, isf] of [[40, 4], [70, 3], [100, 2]]) {
        const run = dose => {
            const e = model({ weight, isf });
            e.setBG(8);
            if (dose) e.addRapidInsulin({ units: dose });
            for (let t = 0; t < 300; t += dt) e.step(dt);
            return e.trueBG;
        };
        const difference = run(0) - run(1);
        assert(difference > 0);
        console.log('dt, kg, ISF, delta BG', dt, weight, isf, round(difference));
    }
}

// Prøv de to grænser direkte uden at lade ODE-kernen flytte glukose.
const e = model();
e.trueBG = 2.5;
e.updateHAAF(20);
near(e.hypoArea, 10);
near(e.counterRegFactor, 0.3 + 0.7 * Math.exp(-1 / 3));
e.updateHAAF(20);
near(e.hypoArea, 20);
for (const bg of [3, 3.99]) {
    e.trueBG = bg;
    e.updateHAAF(90);
    near(e.hypoArea, 20);
}
e.trueBG = 4;
e.updateHAAF(4320);
near(e.hypoArea, 10);
near(e.counterRegFactor, 0.3 + 0.7 * Math.exp(-1 / 3));

// Modellens belastning kan også aftage ved højt BHB, hvis porten er lukket.
e.hovorka.state[ix.I] = 5;
e.ketoneLevel = 4;
e.acidosisLoad = 0;
e.updateAcidosisLoad(1);
near(e.acidosisLoad, (0.3 + 0.05) * 0.5);
e.hovorka.state[ix.I] = 8;
e.acidosisLoad = 100;
e.updateAcidosisLoad(45);
near(e.acidosisLoad, 50);
e.hovorka.state[ix.I] = 0;
e.ketoneLevel = 3;
e.updateAcidosisLoad(45);
near(e.acidosisLoad, 25);
// Gentag beregningen med studiets fire insulinniveauer. Genopret målet
// efter hvert trin. Beregn erstattet glukose i mg/kg/min, og brug kun
// de sidste 30 minutter. Ingen ændring af kalibreringen ud fra middelværdien.
function finiteClamp(pmol, dt) {
    const h = model({ weight: 76, isf: 3 }).hovorka;
    const target = 5.5 * h.V_G;
    let glucoseMg = 0;
    for (let n = 0; n < Math.round(120 / dt); n++) {
        h.state[ix.I] = pmol / 6;
        h.state[ix.Q1] = target;
        h.step(dt);
        if (n >= Math.round(90 / dt)) glucoseMg += (target - h.state[ix.Q1]) * 180.16;
    }
    return glucoseMg / (76 * 30);
}
for (const pmol of [343, 299, 278, 269]) {
    const one = finiteClamp(pmol, 1);
    const tenth = finiteClamp(pmol, 0.1);
    assert(Number.isFinite(one) && Number.isFinite(tenth));
    // Sammenlign med samme numeriske opløsning som rapportens tabel.
    // Målet er højst én hundrededels forskel mellem de to trinlængder
    // i mg/kg/min. Afvigelsen fra forsøgspersonerne vurderes separat.
    assert(Math.abs(one - tenth) <= 0.01,
        'Trinlængden ændrede glukosebehovet ved ' + pmol + ' pmol/L: ' + one + ' vs ' + tenth);
    console.log('pmol/L, GIR ved dt=1 og dt=0,1', pmol, round(one), round(tenth));
}
console.log('PASS: tilførselsstop, profilforsøg, HAAF, ketonbelastning og beregning ved fast glukose.');

// De to kalibreringsværktøjer skal starte med samme ene basalindsprøjtning
// som I.2. Før rettelsen var der to, og klokken kunne blive 08.15.
const fixture = require('./ketone-test-setup.cjs');
const diet = require('./calibrate-ketone-diet-fat.js');
const pathway = require('./calibrate-ketone-pathway.js');
const start = fixture.createSim();
start.addLongInsulin(20, -120, true);
fixture.advanceTo(start, 480);
fixture.clampBG(start, 6);
assert.equal(start.activeLongInsulin.length, 1);
assert.equal(start.activeLongInsulin[0].injectionTime, -120);
assert.equal(start.totalSimMinutes, 480);
near(start.trueBG, 6);

// Målet er gentagelighed samt en virkning af fedtleddet. Der er intet
// klinisk acceptinterval for et individ i denne prøve.
const alpha = start.BHB_DIET_FAT_FRAC;
// Ændret forsøgsparameter skal slå igennem i præcis én motor. Løkken
// over kandidater kan ellers gentage standardværdien uden en fejlbesked.
const copy = fixture.createSim();
fixture.applyParams(copy, { BHB_DIET_FAT_FRAC: 0 });
assert.equal(copy.engine.BHB_DIET_FAT_FRAC, 0);
assert.equal(start.engine.BHB_DIET_FAT_FRAC, alpha);
assert.throws(() => fixture.applyParams(copy, { UNKNOWN: 1 }), /Invalid ketone test parameter/);
assert.throws(() => fixture.applyParams(copy, { CPT1_EC50: NaN }), /Invalid ketone test parameter/);
assert(pathway.steadyStateBHB({ LIPOLYSIS_EC50: 8 }, 9) > pathway.steadyStateBHB({}, 9));
near(pathway.steadyStateBHB({ BHB_PROD_RATE: 0 }, 9), 0);
const lowCarb = diet.scenarioG2(alpha);
assert.deepEqual(lowCarb, diet.scenarioG2(alpha));
assert.equal(lowCarb.length, 72 * 4 + 1);
assert.equal(lowCarb.at(-1).time, 72 * 60);
assert(diet.metrics(diet.scenarioG3(alpha)).end > diet.metrics(diet.scenarioG3(0)).end);
const ablation = diet.scenarioG6(alpha);
const paired = pathway.scenarioG6({});
for (const hour of [4, 8, 12, 24]) {
    const row = ablation.find(point => point.time === (24 + hour) * 60);
    near(row.bhb, paired['at' + hour + 'h']);
}
assert(ketonesDecreaseWithInsulin([5, 7, 9, 12, 20].map(i => pathway.steadyStateBHB({}, i))));
function ketonesDecreaseWithInsulin(concentrations) {
    return concentrations.every((value, i) => Number.isFinite(value) && value >= 0 &&
        (i === 0 || concentrations[i - 1] > value));
}
console.log('PASS: ét startdepot, fast klokkeslæt, gentaget kostforsøg og sammenfaldende ketonmålinger.');
