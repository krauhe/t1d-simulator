// Modelafprøvning af to mulige CGM-situationer til bane 8.
// Samme Erik-profil og deterministiske sensor; resultaterne er kun simulerede.
const { createEngine } = require('../js/physiology-engine.js');
const { FOODS, CARB_TYPES } = require('../js/foods.js');
function run(key, activeInsulin) {
    const engine = createEngine({ weight: 70, isf: 3, icr: 10 }, {
        seed: 20261116, noiseEnabled: false,
        modules: { dawn: false, dawnVariability: false, insulinVariability: false,
            sleepDisruption: false, cgmSensorFaults: false }
    });
    engine.totalSimMinutes = engine.timeInMinutes = 900 - (activeInsulin ? 45 : 0);
    engine.initSteadyState({ targetBG: activeInsulin ? 8 : 5.5 });
    if (activeInsulin) {
        engine.addRapidInsulin({ units: 1 });
        for (let i = 0; i < 45; i++) engine.step(1);
    }
    const food = FOODS[key];
    engine.addFood({ ...food, carbParams: CARB_TYPES[food.carbType] });
    const rows = [];
    for (let minute = 0; minute <= 360; minute++) {
        if (minute % 5 === 0) rows.push({ minute, bg: engine.trueBG, cgm: engine.cgmBG });
        if (minute < 360) engine.step(1);
    }
    const max = rows.reduce((a, b) => Math.abs(b.bg - b.cgm) > Math.abs(a.bg - a.cgm) ? b : a);
    return { candidate: key, activeInsulin, start: rows[0], maxDifference: max,
        difference: Math.abs(max.bg - max.cgm), minBG: Math.min(...rows.map(r => r.bg)),
        maxBG: Math.max(...rows.map(r => r.bg)) };
}
// Sammenlign bane 7 med og uden samme katalogportion juice, alt andet lige.
function juiceScenario(giveJuice) {
    const engine = createEngine({ weight: 70, isf: 3, icr: 10 }, {
        seed: 20261116, noiseEnabled: false,
        modules: { dawn: false, dawnVariability: false, insulinVariability: false,
            sleepDisruption: false, cgmSensorFaults: false }
    });
    engine.totalSimMinutes = engine.timeInMinutes = 810;
    engine.initSteadyState({targetBG: 6}); engine.setBG(8);
    engine.addRapidInsulin({units: 2});
    for(let i=0;i<90;i++) engine.step(1);
    const start=engine.trueBG;
    if(giveJuice){const f=FOODS.juice;engine.addFood({...f,carbParams:CARB_TYPES[f.carbType]});}
    let min=start,max=start;
    for(let i=0;i<360;i++){engine.step(1);min=Math.min(min,engine.trueBG);max=Math.max(max,engine.trueBG);}
    return {giveJuice,start,min,max,end:engine.trueBG};
}
const without=juiceScenario(false),withJuice=juiceScenario(true);
const assert=require('node:assert/strict');
assert(without.min<4 && withJuice.min>4 && withJuice.max<10);
console.log(JSON.stringify({cgmCandidates:[run('banan', false), run('juice', true)],juiceComparison:[without,withJuice]}, null, 2));
