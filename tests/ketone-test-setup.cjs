// Fælles opstart for de to værktøjer til ketonkalibrering. Samme person,
// ur og tilfældighed som i tests/model-validation.html, kapitel I.
// Ingen af disse funktioner ændrer standardparametrene i selve spillet.
const { Simulator } = require('./harness.js');

// På simulatorens ydre objekt er konstanterne kun læsbare. Direkte
// tildeling dér blev ignoreret, så flere kandidater fik samme virkning.
// Skriv kun til dette forsøgs egen motor, og kontrollér hver tildeling.
const allowed = new Set([
    'LIPOLYSIS_MAX', 'LIPOLYSIS_EC50', 'LIPOLYSIS_HILL_N', 'CPT1_EC50',
    'CPT1_HILL_N', 'CPT1_MAX_SUPP', 'BHB_PROD_RATE', 'FFA_LIPO_CLEAR_HALF',
    'BHB_DIET_FAT_FRAC', 'BHB_VMAX', 'BHB_KM', 'BHB_RENAL_VMAX'
]);
function applyParams(sim, params) {
    for (const [key, value] of Object.entries(params)) {
        if (!allowed.has(key) || !Number.isFinite(value) || !Number.isFinite(sim.engine[key])) {
            throw new Error('Invalid ketone test parameter: ' + key);
        }
        sim.engine[key] = value;
        if (sim.engine[key] !== value || sim[key] !== value) {
            throw new Error('Ketone parameter did not reach the engine: ' + key);
        }
    }
}

function createSim(profile = { weight: 70, isf: 3, icr: 10 }) {
    global.cgmDataPoints = [];
    global.trueBgPoints = [];
    global.physiologyDataPoints = [];
    const sim = new Simulator(profile, 'sandbox', { seed: 20260723 });
    sim.gameOver = () => {};
    sim.engine.modules.dawnVariability = 0;
    sim.engine.modules.insulinVariability = 0;
    sim.engine.setNoise(false);
    sim._dawnAmplitude = 0.15;
    sim._dawnPeakMinutes = 480;
    sim._dawnDay = 1;
    // Hvert tidsforløb angiver selv den foregående aftens depot.
    // Fjern kun standarddepotet. Allerede optaget insulin bevares.
    sim.activeLongInsulin = [];
    return sim;
}

function advanceTo(sim, target) {
    if (!Number.isFinite(target) || !Number.isFinite(sim.totalSimMinutes) || target < sim.totalSimMinutes) {
        throw new Error('Invalid simulation time');
    }
    while (target - sim.totalSimMinutes > 1e-8) {
        const to = Math.min(target, sim.totalSimMinutes + 5);
        sim.update(to - sim.totalSimMinutes);
        if (!Number.isFinite(sim.totalSimMinutes) || Math.abs(sim.totalSimMinutes - to) > 1e-8 ||
            !Number.isFinite(sim.trueBG) || !Number.isFinite(sim.ketoneLevel)) {
            throw new Error('Invalid clock, glucose or ketone measurement');
        }
    }
}

function clampBG(sim, target) {
    const start = sim.totalSimMinutes;
    sim.engine.setBG(target);
    if (sim.totalSimMinutes !== start || !(Math.abs(sim.trueBG - target) < 1e-8)) {
        throw new Error('Incorrect starting glucose or simulation time');
    }
}

// Planen angives i absolutte minutter. Aflæsninger bruger tiden fra start.
// Hvis en prøve og et indgreb falder sammen, aflæses prøven først.
function runSchedule(sim, schedule, duration, interval = 5) {
    const start = sim.totalSimMinutes;
    const end = start + duration;
    if (!Number.isFinite(end) || duration < 0 || !Number.isFinite(interval) || interval <= 0 ||
        !Number.isFinite(sim.ketoneLevel) ||
        schedule.some((item, i) => !Number.isFinite(item.time) || item.time < start ||
            item.time >= end || (i > 0 && item.time < schedule[i - 1].time))) {
        throw new Error('Invalid ketone schedule');
    }
    const samples = [{ time: 0, bhb: sim.ketoneLevel }];
    let i = 0;
    while (end - sim.totalSimMinutes > 1e-8) {
        const next = Math.min(end, start + samples.length * interval);
        while (i < schedule.length && schedule[i].time < next) {
            const event = schedule[i++];
            advanceTo(sim, event.time);
            if (event.food && !sim.addFood(...event.food)) throw new Error('Meal was rejected');
            if (event.insulin) sim.addFastInsulin(event.insulin);
            if (event.basal) sim.addLongInsulin(event.basal);
        }
        advanceTo(sim, next);
        samples.push({ time: next - start, bhb: sim.ketoneLevel });
    }
    return samples;
}

module.exports = { createSim, advanceTo, clampBG, runSchedule, applyParams };
