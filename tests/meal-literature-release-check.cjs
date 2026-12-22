// Afgrænset litteraturorienteret måltidskontrol før udgivelse.
// Sammenligner fire Smart-lignende måltider i gammel og ny motor uden checkout.
// Retningstargets er fra originalens protokol/resultater; ingen kliniske
// talintervaller opfindes. En retningstest er ikke et fit eller klinisk validering.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
// Med --summary-only skrives en sammenligning til skærmen uden at
// overskrive de arkiverede udgivelsesresultater. Fx b2780bd --summary-only.
const summaryOnly = process.argv.includes('--summary-only');
const baselineRef = process.argv.slice(2).find(arg => arg !== '--summary-only') || 'e4b8494';
const out = path.join(root, '.local-artifacts/2026-10-25-release-meal-check');
const clone = x => JSON.parse(JSON.stringify(x));

// Fastlagt før resultaterne: Smart 2013, original HTML, Methods og Results.
// Bolus 10 min før mad, 20 min indtag, 5 timer CGM. Grænserne er tidspunkter
// fra originalen, ikke opfundne størrelsestolerancer for en virtuel deltager.
const targets = [
  { id: 'protein_late', comparison: 'LFHP-LFLP', minute: 180, direction: 'positive' },
  { id: 'fat_late', comparison: 'HFLP-LFLP', minute: 210, direction: 'positive' },
  { id: 'combined_late', comparison: 'HFHP-max(other meals)', minutes: [180, 210, 240, 270, 300], direction: 'positive' },
  { id: 'fat_early', comparison: 'HFLP-LFLP', interval: [0, 90], direction: 'negative glucose excursion area' },
  { id: 'combined_peak', comparison: 'HFHP-LFLP peak time', direction: 'later' },
];
const meals = [
  { id: 'LFLP', carbs: 30, fat: 4, protein: 5 },
  { id: 'LFHP', carbs: 30, fat: 4, protein: 40 },
  { id: 'HFLP', carbs: 30, fat: 35, protein: 5 },
  { id: 'HFHP', carbs: 30, fat: 35, protein: 40 },
];
const profiles = [
  { id: 'adult_reference', weight: 70, isf: 3, icr: 10, portion: 1 },
  { id: 'smaller_reference', weight: 40, isf: 5, icr: 16.6666666667, portion: 0.75 },
];
const options = { seed: 20261025, noiseEnabled: false, modules: {
  dawn: 0, dawnVariability: 0, insulinVariability: 0, cgmSensorFaults: false, sleepDisruption: 0,
} };
function loadVersion(label, ref) {
  const cache = new Map(), hashes = {};
  function load(file) {
    file = path.posix.normalize(file);
    assert.ok(file.startsWith('js/') && !file.includes('../'));
    if (cache.has(file)) return cache.get(file).exports;
    const source = ref ? execFileSync('git', ['show', `${ref}:${file}`], { cwd: root, encoding: 'utf8' }) : fs.readFileSync(path.join(root, file), 'utf8');
    hashes[file] = crypto.createHash('sha256').update(source).digest('hex');
    const module = { exports: {} }; cache.set(file, module);
    vm.runInThisContext(`(function(require,module,exports){\n${source}\n})`, { filename: `${label}/${file}` })(
      request => { assert.ok(request.startsWith('.')); return load(path.posix.join(path.posix.dirname(file), request)); }, module, module.exports);
    return module.exports;
  }
  return { label, ref, engine: load('js/physiology-engine.js'), foods: load('js/foods.js'), hashes };
}
function run(version, profile, meal, dt, startBG, carbType, minutes = 300) {
  const engine = version.engine.createEngine(profile, options);
  engine.totalSimMinutes = engine.timeInMinutes = 470; // Kl. 07:50: bolus, mad kl. 08:00.
  engine.initSteadyState({ targetBG: startBG });
  engine.setBG(startBG);
  engine.lastCgmCalculationTime = 470;
  // Den fastende kontrol har kun basaltilførsel. En uændret bolus hører
  // til sammenligningen mellem to måltider med samme kulhydratmængde.
  const dose = meal ? meal.carbs * profile.portion / profile.icr : 0;
  if (meal) engine.addRapidInsulin({ units: dose });
  let premeal = null, firstHypoMin = null;
  const trace = [];
  const ticks = Math.round((minutes + 10) / dt);
  for (let tick = 0; tick <= ticks; tick++) {
    const minute = Math.round((-10 + tick * dt) * 1e8) / 1e8;
    if (minute === 0) {
      premeal = { plasma: engine.trueBG, cgm: engine.cgmBG };
      if (meal) assert.equal(engine.addFood({ carbs: meal.carbs * profile.portion,
        fat: meal.fat * profile.portion, protein: meal.protein * profile.portion,
        weight: 250 * profile.portion, eatTimeMin: 20,
        carbParams: clone(version.foods.CARB_TYPES[carbType]) }), true);
    }
    assert.ok(Number.isFinite(engine.trueBG) && Number.isFinite(engine.cgmBG));
    if (minute >= 0) {
      if (engine.trueBG < 3.6 && firstHypoMin === null) firstHypoMin = minute;
      trace.push({ minute, plasma: engine.trueBG, cgm: engine.cgmBG,
        plasmaExcursion: engine.trueBG - premeal.plasma,
        cgmExcursion: engine.cgmBG - premeal.cgm,
        gastricTau: engine.hovorka.tauGastric ?? engine.hovorka.tau_G,
        ffaResistance: engine.ffaResistanceFactor });
    }
    if (tick < ticks) engine.step(dt);
    engine.consumeEvents();
  }
  const at = minute => trace.find(row => row.minute === minute);
  const peak = field => trace.reduce((best, row) => row[field] > best[field] ? row : best);
  // Signeret areal relativt til præmåltid; ikke positiv-only GI-iAUC.
  const area = (start, end) => trace.slice(1).reduce((sum, row, i) =>
    row.minute > start && row.minute <= end ? sum + dt * (trace[i].cgmExcursion + row.cgmExcursion) / 2 : sum, 0);
  return { version: version.label, profile: profile.id, meal: meal?.id ?? 'basal', dt, startBG, carbType,
    dose, premeal, firstHypoMin, endpoints: [0, 30, 60, 90, 120, 180, 210, 240, 270, 300].map(at),
    cgmPeak: peak('cgmExcursion'), plasmaPeak: peak('plasmaExcursion'), area0to90: area(0, 90),
    area180to300: area(180, 300), trace };
}
// Giv de senere metodeforsøg adgang til præcis den samme morgenmad.
// En import må hverken hente en historisk version eller gemme resultater.
if (require.main !== module) {
  module.exports = { run, loadVersion, meals, profiles };
  return;
}
const versions = [loadVersion('before', baselineRef), loadVersion('after', null)];
const results = [], contrasts = [];
// To beskrevne profiler, to relevante sammensætningsproxyer og to initiale BG.
// Primærarmen er voksenreference, hvidt mel, BG 5.5, dt=0.5; dt=1 måler numerik.
for (const version of versions) for (const profile of profiles) for (const carbType of ['hvidt_mel', 'mixed']) for (const startBG of [5.5, 7]) for (const dt of [0.5, 1]) {
  const rows = Object.fromEntries(meals.map(meal => {
    const result = run(version, profile, meal, dt, startBG, carbType);
    results.push(result); return [meal.id, result];
  }));
  const value = (id, minute) => rows[id].endpoints.find(row => row.minute === minute).cgmExcursion;
  const observed = {
    proteinAt180: value('LFHP', 180) - value('LFLP', 180),
    fatAt210: value('HFLP', 210) - value('LFLP', 210),
    combinedMargins: [180, 210, 240, 270, 300].map(minute => ({ minute,
      margin: value('HFHP', minute) - Math.max(...['LFLP', 'LFHP', 'HFLP'].map(id => value(id, minute))) })),
    fatEarlyAreaDifference: rows.HFLP.area0to90 - rows.LFLP.area0to90,
    combinedPeakTimeDifference: rows.HFHP.cgmPeak.minute - rows.LFLP.cgmPeak.minute,
  };
  contrasts.push({ version: version.label, profile: profile.id, carbType, startBG, dt, observed,
    directions: { protein_late: observed.proteinAt180 > 0, fat_late: observed.fatAt210 > 0,
      combined_late: observed.combinedMargins.every(row => row.margin > 0),
      fat_early: observed.fatEarlyAreaDifference < 0, combined_peak: observed.combinedPeakTimeDifference > 0 },
    hypoCensoring: Object.fromEntries(Object.entries(rows).map(([id, row]) => [id, row.firstHypoMin])) });
}
const notes = [
  'Qualitative protocol approximation, not a fitted clinical reproduction or clinical release certification.',
  'Smart original cohort aged 8–17; virtual 70 kg/40 kg profiles and ISF/ICR are illustrative, not estimated cohort participants.',
  'Same carbohydrate and fixed bolus within each factorial group; 10-minute prebolus and 20-minute ingestion matched.',
  'Full portions above 45 kg; 75% at 40 kg. Pancake sugar/fibre and physical weight are not identified: white-flour and mixed catalog proxies; weight assumed 250 g.',
  'Baseline basal state is computed by the engine; no recreated fasting day or individually optimized patient ICR. Dawn/noise/variability disabled.',
  'Smart used iPro2 CGM; this uses simulator CGM. Hypoglycaemia (<3.6 plasma proxy) is flagged but not rescued; subsequent values cannot be interpreted as trial-matched observations.',
  'No significance testing of virtual profiles. Positive direction does not establish effect size, onset accuracy, or mechanistic validity.',
  'Wolpert closed-loop insulin and Bell dual-wave protocols were not reproduced; they cannot calibrate this fixed-bolus experiment.',
];
const output = { generatedAt: new Date().toISOString(), baselineRef, targets, notes,
  profiles, options, versions: versions.map(v => ({ label: v.label, ref: v.ref, hashes: v.hashes })), contrasts, results };
if (summaryOnly) {
  // Retningskontrollerne ovenfor bruger præcis fem timer som i Smart 2013.
  // Ved et maksimum i sidste måling kendes toppens tid ikke fra dette vindue.
  // Den forlængede kørsel har ingen klinisk reference efter 300 min.
  const range = values => {
    assert.ok(values.length && values.every(Number.isFinite));
    return [Math.min(...values), Math.max(...values)];
  };
  const summaries = versions.map(version => {
    const group = contrasts.filter(row => row.version === version.label);
    const arms = results.filter(row => row.version === version.label);
    const byMeal = Object.fromEntries(meals.map(meal => {
      const subset = arms.filter(row => row.meal === meal.id);
      const boundary = subset.filter(row => row.cgmPeak.minute === 300);
      return [meal.id, {
        peakMinute: range(subset.map(row => row.cgmPeak.minute)),
        peakExcursion: range(subset.map(row => row.cgmPeak.cgmExcursion)),
        maximumAtEnd: boundary.length,
        higherAt300Than270: boundary.filter(row => row.cgmPeak.cgmExcursion >
          row.endpoints.find(sample => sample.minute === 270).cgmExcursion).length
      }];
    }));
    return {
      version: version.label, combinations: group.length, arms: arms.length,
      allDirections: group.filter(row => Object.values(row.directions).every(Boolean)).length,
      belowCensorThreshold: arms.filter(row => row.firstHypoMin !== null).length,
      proteinAt180: range(group.map(row => row.observed.proteinAt180)),
      fatAt210: range(group.map(row => row.observed.fatAt210)), byMeal
    };
  });

  // Ingen ekstra mad eller bolus i de næste fem timer. Genberegn hele
  // kurven og kontrollér, at den fælles del er uændret gennem minut 300.
  const combined = results.filter(row => row.version === 'after' && row.meal === 'HFHP');
  const modelOnly = combined.map(row => {
    const profile = profiles.find(p => p.id === row.profile);
    const extend = id => {
      const meal = meals.find(m => m.id === id);
      assert.ok(meal, 'Måltidet skal findes i forsøgsplanen');
      return run(versions[1], profile, meal, row.dt, row.startBG, row.carbType, 600);
    };
    const extended = extend('HFHP');
    const reference = extend('LFLP');
    const basal = run(versions[1], profile, null, row.dt, row.startBG, row.carbType, 600);
    assert.deepEqual(extended.trace.slice(0, row.trace.length), row.trace);
    assert.equal(extended.dose, reference.dose);
    const atPeak = arm => arm.trace.find(sample => sample.minute === extended.cgmPeak.minute).cgmExcursion;
    const difference = extended.trace.map((p, i) => {
      assert.equal(p.minute, reference.trace[i].minute);
      return { minute: p.minute, delta: p.cgmExcursion - reference.trace[i].cgmExcursion };
    }).reduce((max, p) => p.delta > max.delta ? p : max);
    return { profile: row.profile, carbType: row.carbType, startBG: row.startBG, dt: row.dt,
      maximumMinute: extended.cgmPeak.minute, maximumExcursion: extended.cgmPeak.cgmExcursion,
      referenceAtPeak: atPeak(reference), basalOnlyAtPeak: atPeak(basal),
      matchedDifferenceAtPeak: atPeak(extended) - atPeak(reference), maximumMatchedDifference: difference,
      referenceFirstHypo: reference.firstHypoMin, basalFirstHypo: basal.firstHypoMin,
      firstHypoMin: extended.firstHypoMin };
  });
  // Undersøg hvilke dele af modellen der kan fastholde en forskel mellem
  // måltider sent i forløbet. Begge arme får identisk indgreb i hver sin
  // friske motor. Ingen konstanter ændres i kilden eller i basisforsøget.
  const sensitivity = [];
  for (const proteinSignal of [true, false]) for (const fatResistance of [true, false]) {
    const original = versions[1];
    const probe = { ...original, engine: { createEngine(profile, options) {
      const engine = original.engine.createEngine(profile, options);
      if (!proteinSignal) engine.PROTEIN_GLUCAGON_MAX = 0;
      if (!fatResistance) engine.FFA_RESIST_MAX = 0;
      return engine;
    } } };
    const pairs = combined.map(row => {
      const profile = profiles.find(p => p.id === row.profile);
      const arm = id => {
        const meal = meals.find(m => m.id === id);
        assert.ok(meal);
        return run(probe, profile, meal, row.dt, row.startBG, row.carbType, 600);
      };
      const high = arm('HFHP'), low = arm('LFLP');
      assert.equal(high.dose, low.dose);
      const at = (data, t) => data.trace.find(p => p.minute === t).cgmExcursion;
      return { peakTime: high.cgmPeak.minute, at300: at(high, 300) - at(low, 300),
        at540: at(high, 540) - at(low, 540), low: [high, low].some(x => x.firstHypoMin !== null) };
    });
    sensitivity.push({ proteinSignal, fatResistance, pairs: pairs.length,
      peakTime: range(pairs.map(p => p.peakTime)), difference300: range(pairs.map(p => p.at300)),
      difference540: range(pairs.map(p => p.at540)), pairsBelowCensorThreshold: pairs.filter(p => p.low).length });
  }
  // Kurver til den daterede illustration. Madtypen og tidsopløsningen
  // følger den på forhånd valgte referencearm, også for den mindre profil.
  // Gem kun samtidige femminutters sensormålinger, afrundet til 0,001.
  const illustration = profiles.map(profile => ({
    profile: profile.id, carbType: 'hvidt_mel', startBG: 5.5, dt: 0.5, sampleMinutes: 5,
    curves: Object.fromEntries(meals.map(meal => {
      const extended = run(versions[1], profile, meal, 0.5, 5.5, 'hvidt_mel', 600);
      const original = results.find(r => r.version === 'after' && r.profile === profile.id &&
        r.meal === meal.id && r.dt === 0.5 && r.startBG === 5.5 && r.carbType === 'hvidt_mel');
      assert.deepEqual(extended.trace.slice(0, original.trace.length), original.trace);
      const values = extended.trace.filter(p => p.minute % 5 === 0)
        .map(p => Number(p.cgmExcursion.toFixed(3)));
      assert.equal(values.length, 121);
      return [meal.id, values];
    }))
  }));
  const clean = row => ({ ...row, version: null });
  const armsOf = label => results.filter(row => row.version === label).map(clean);
  console.log(JSON.stringify({ baselineRef, targets, notes, versions: output.versions, summaries,
    identicalFiveHourResults: JSON.stringify(armsOf('before')) === JSON.stringify(armsOf('after')),
    modelOnlyHFHP600: modelOnly, modelOnlySensitivity: sensitivity, illustration }, null, 2));
} else {
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(output, null, 2) + '\n');
  const primary = contrasts.filter(r => r.profile === 'adult_reference' && r.carbType === 'hvidt_mel' && r.startBG === 5.5 && r.dt === 0.5);
  console.log(JSON.stringify({ arms: results.length, outputDirectory: out, primary,
    failures: contrasts.filter(r => Object.values(r.directions).some(x => !x)).map(r => ({ ...r, observed: undefined })) }, null, 2));
}
// Gør en ændret retning synlig for testkørslen; ingen amplituder tilpasses her.
if (contrasts.some(row => Object.values(row.directions).some(passed => !passed))) process.exitCode = 1;
