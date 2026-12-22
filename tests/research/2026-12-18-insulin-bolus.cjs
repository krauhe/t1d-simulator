// Isoleret subkutan insulinprøve, 18. december 2026.
// Kør "node tests/research/2026-12-18-insulin-bolus.cjs" i projektroden.
// --json udskriver også følsomhedsforsøg og massebalancer uden at skrive filer.
// Kun de nyoprettede forsøgsobjekter ændres. Ingen patient- eller doseringsmodel.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const { createEngine } = require('../../js/physiology-engine.js');
const { HovorkaModel: Core, HOVORKA_STATE_IDX: s } = require('../../js/hovorka.js');
const hash = file => createHash('sha256').update(fs.readFileSync(require.resolve(file))).digest('hex');
const mgPerMmol = Core.GLUCOSE_G_PER_MMOL * 1000;
const profile = { weight: 77.4, isf: 3, icr: 10 };
const doses = [0.1, 0.2, 0.4];  // E/kg, studiearme
const target = 5.5;
const pmolPerMU = 6;  // tilnærmet konvertering af enheder, ingen antistofmodel

// Middelværdier i kolonnen "Insulin aspart", Heise et al. 2017, PMID 27878566.
// Supplement s. 5–8, tabel S2 og S3. Enheder fremgår af feltnavnene.
// De kliniske tal er sammenligningsgrundlag, ikke grænser for bestået.
const human = [
    { appearanceMin:10, halfMin:29.9, peakMin:65.7, peakPmolL:154.9,
      pkPmolHL:[2.2,17.4,77.3,140.6,191.5,330.4], onsetMin:24.8, halfGirMin:38.4, peakGirMin:116.6,
      peakGirMgKgMin:4.2, girMgKg:[23.6,110.6,205.7,315.7,656.1] },
    { appearanceMin:8.8, halfMin:32, peakMin:72.1, peakPmolL:287.3,
      pkPmolHL:[3.0,25.7,133.6,259.1,368.8,703.8], onsetMin:22.8, halfGirMin:46.6, peakGirMin:131.9,
      peakGirMgKgMin:7.3, girMgKg:[26.4,150.0,303.8,503.2,1391.1] },
    { appearanceMin:7.3, halfMin:36.1, peakMin:75.2, peakPmolL:691.4,
      pkPmolHL:[5.4,49.4,286.4,581.0,848.9,1737.1], onsetMin:21.7, halfGirMin:47.2, peakGirMin:162.7,
      peakGirMgKgMin:10.0, girMgKg:[30.9,194.2,411.0,675.6,2410.2] }
];
const pkWindowsMin = [15,30,60,90,120,720];
const pdWindowsMin = [30,60,90,120,720];
const variants = {
    original: {},
    // Flyt den omtrentlige plasmatop 10 min. Bevar form og samlet eksponering.
    tau65: { tau: 65 },
    // Test en enkelt transportforsinkelse før den eksisterende optagelseskæde.
    lag5: { delay: 5 },
    // Absorberet andel er her blot en repræsentation af F/(V_I*k_e).
    // Beregnet ud fra 0,2 E/kg-gruppens areal. Det er ikke målt biotilgængelighed.
    area02: { targetArea: human[1].pkPmolHL.at(-1) },
    // Fordobl én responstid ad gangen. Slutniveauer ved konstant I er uændrede.
    slowQ: { k1Ratio: 0.5 },
    slowL: { k3Ratio: 0.5 }
};
function engine(p = profile) {
    const e = createEngine(p, {
        seed: 20261218, steadyState:true, noiseEnabled:false,
        modules: { dawn:0, dawnVariability:0, insulinVariability:0, stressResponse:0,
            ffaResistance:0, glucotoxicity:0, sleepDisruption:0, cgmSensorFaults:false }
    });
    e.setBG(target);
    return e;
}
function changeAction(h, variant) {
    h.k_a1 *= variant.k1Ratio || 1;
    h.k_a3 *= variant.k3Ratio || 1;
}
function inject(e, units, variant) {
    if (!units) return;
    e.addRapidInsulin({ units });
    const bolus = e.activeFastInsulin.at(-1);
    if (variant.tau) bolus.tauI = variant.tau;
    if (variant.targetArea) {
        const h = e.hovorka;
        bolus.bioavailability = variant.targetArea * 60 * h.V_I * h.k_e /
            (doses[1] * h.BW * 1000 * pmolPerMU);
    }
    return bolus;
}
function crossing(curve, limit, dt) {
    const i = curve.findIndex(v => v >= limit);
    if (i < 0) return null;
    if (i === 0) return 0;
    return dt * (i - 1 + (limit - curve[i - 1]) / (curve[i] - curve[i - 1]));
}

// Lokal andengradstilpasning med tricube-vægte på GIR i étminutsintervaller.
// Spændet 10 % følger studiet. Detaljer om kantbehandling i SAS er ukendte.
// Med centreret tid er skæring med y-aksen værdien i det enkelte minut.
function smoothGir(samples) {
    const width = Math.max(5, Math.ceil(samples.length * 0.1));
    return samples.map((_, i) => {
        const from = Math.max(0, Math.min(i - Math.floor(width / 2), samples.length - width));
        const radius = Math.max(i - from, from + width - 1 - i);
        let a=0, b=0, c=0, d=0, f=0, g=0, j=0, k=0;
        for (let t = from; t < from + width; t++) {
            const x = (t - i) / radius;
            const w = (1 - Math.abs(x) ** 3) ** 3;
            const y = samples[t];
            a += w;
            b += w*x;
            c += w*x*x;
            d += w*x*x*x;
            f += w*x*x*x*x;
            g += w*y;
            j += w*x*y;
            k += w*x*x*y;
        }
        const det = a*(c*f-d*d) - b*(b*f-d*c) + c*(b*d-c*c);
        return (g*(c*f-d*d) - b*(j*f-d*k) + c*(j*d-c*k)) / det;
    });
}

// Til den isolerede prøve bruger vi motorens faktiske injektionsdepoter og
// Hovorka-trin. Spillets måltider, bevægelse og hormonmoduler er udenfor.
// "taper" aflader den intravenøse baggrund. "continue" bevarer spillets basal.
// "fixed" fastholder glukose helt fra start med en fortegnet glukosebalance.
function runClamp({ dose, name='original', dt=0.1, background='taper',
    taperMin=25, returnMin=5, sensitivity=3, ivInitialMUkgMin, record=false }) {
    assert(Number.isFinite(dose) && dose >= 0);
    assert(Object.hasOwn(variants, name) && ['taper', 'stop', 'continue', 'fixed'].includes(background));
    assert(dt > 0 && dt <= 1 && returnMin >= dt && taperMin > 0);
    const variant = variants[name];
    const e = engine({ ...profile, isf:sensitivity });
    const h = e.hovorka, x = h.state;
    changeAction(h, variant);
    const perMin = Math.round(1/dt);
    assert(Math.abs(perMin*dt - 1) < 1e-10);
    const units = dose * h.BW, factor = mgPerMmol / h.BW;
    const basal = h.k_e * h.V_I * x[s.Ib];
    // Fig. S1 viser en lavere gennemsnitlig IV-rate omkring injektionen.
    // Alternativet ændrer kun input efter t=0. Historikken holdes konstant.
    const ivInitial = ivInitialMUkgMin === undefined ? basal : ivInitialMUkgMin * h.BW;
    const targetQ1 = h.V_G * target;
    const initialQ = x[s.Q1] + x[s.Q2];
    const initialEgp = h.EGP_0 * (1 - x[s.x3]);
    const initialRd = h.F_01 / 0.85 * target / (target + 1) + x[s.x2] * x[s.Q2];
    const off = background === 'taper' || background === 'stop';
    if (off) {
        e.activeLongInsulin = [];
        x[s.S1b] = x[s.S2b] = 0;
    }
    const mobile = () => x[s.I] - x[s.Ib];
    // GIR registreres som tilført masse pr. afsluttet minut. Insulin er
    // en punktmåling ved slutningen af hvert finere simulationstrin.
    const rapid = [0], gir = [0];
    const pkPmolHL = [], girMgKg = [], snapshots = [];
    let effect = 0, pk = 0, eliminatedMU = 0, unitsInMU = 0;
    let hepatic = 0, disposal = 0, independent = 0, renal = 0;
    let exposureHepatic = 0, exposurePeripheral = 0;
    let periodGIR = 0, noGirMin = 0;
    let onset = null, stop = null, lastPositive = null, lateBG = null;
    let balanceError = 0, massError = 0, physicalMinBG = Infinity;
    let at120, at60, injected, firstEgpZero = null, lastEgpZero = null;
    for (let i=1; i<=720*perMin; i++) {
        const start = (i-1)/perMin, end = i/perMin;
        if (start === (variant.delay || 0)) {
            injected = inject(e, units, variant);
            unitsInMU = injected ? 1000*units*injected.bioavailability : 0;
        }
        const beforeQ = x[s.Q1];
        const from = mobile();
        e.totalSimMinutes = end;
        e.timeInMinutes = end;
        e._prepInsulinRates();
        e._substepRapidInsulin(dt);
        h.step(dt);

        // Tilsæt det intravenøse baggrundsinput til både total- og basalpuljen
        // efter Euler-trinnet. Forskellen I-Ib indeholder kun det indsprøjtede stof.
        if (background === 'taper' && onset === null) {
            const iv = ivInitial * Math.max(0, 1 - (start + dt/2) / taperMin);
            x[s.I] += iv * dt / h.V_I;
            x[s.Ib] += iv * dt / h.V_I;
        }
        const current = mobile();
        assert.equal(h._lastUG, 0);
        assert.equal(h._lastContraction, 0);
        rapid.push(current*pmolPerMU);
        pk += (from + current) / 2 * pmolPerMU * dt / 60;
        eliminatedMU += from * h.k_e * h.V_I * dt;
        massError = Math.max(massError, Math.abs(unitsInMU - eliminatedMU -
            (x[s.S1] + x[s.S2] + current * h.V_I)));
        if (Number.isInteger(end) && pkWindowsMin.includes(end)) pkPmolHL.push(pk);

        // Efter en fri nedgang på 0,3 mmol/L startes en ensidig infusion.
        // Der fjernes aldrig glukose i studiets efterligning. Genopretningen
        // udjævnes over nogle minutter for at undgå et kunstigt 1/dt-spidsbidrag.
        const lower = (target - 0.3)*h.V_G;
        if (onset === null && x[s.Q1] <= lower) {
            onset = start + dt * (beforeQ - lower) / (beforeQ - x[s.Q1]);
        }
        let infused = 0;
        if (background === 'fixed') {
            infused = targetQ1 - x[s.Q1];
        } else if (onset !== null && onset <= start && stop === null) {
            const unrecovered = Math.max(0, targetQ1 - beforeQ) * (1 - dt / returnMin);
            infused = Math.max(0, targetQ1 - x[s.Q1] - unrecovered);
        }

        // Efter forsøgets stop bruges de resterende trin kun til insulinets
        // 12-timers areal. Ingen sene glukoseværdier indgår derefter.
        if (stop === null) {
            x[s.Q1] += infused;
            const qBG = x[s.Q1] / h.V_G;
            if (h._lastEGP === 0) {
                if (firstEgpZero === null) firstEgpZero = end;
                lastEgpZero = end;
            }
            physicalMinBG = Math.min(physicalMinBG, qBG);
            lateBG = qBG;
            effect += factor * infused;
            periodGIR += factor * infused;
            noGirMin = infused > 0 ? 0 : noGirMin + dt;
            if (infused > 0) lastPositive = end;
            hepatic += (initialEgp - h._lastEGP)*factor*dt;
            disposal += (h._lastDisposal + h._lastF01c - initialRd)*factor*dt;
            independent += h._lastF01c*factor*dt;
            renal += h._lastFR*factor*dt;
            exposureHepatic += h._lastEGP*factor*dt;
            exposurePeripheral += h._lastDisposal*factor*dt;
            const stored = (x[s.Q1]+x[s.Q2]-initialQ)*factor;
            const predicted = exposurePeripheral + independent + renal - exposureHepatic + stored;
            balanceError = Math.max(balanceError, Math.abs(effect - predicted));
            if (end === 120 || end === 60) {
                const terms = { hepatic, disposal, stored, renal, residual:(initialRd-initialEgp)*factor*end, effect };
                if (end === 120) at120 = terms;
                else at60 = terms;
            }
            if (i % perMin === 0) {
                gir.push(periodGIR);
                if (record && end % 5 === 0) snapshots.push({ min:end, glucose:qBG, lagged:x[s.C],
                    rapidPmolL:current*pmolPerMU, basalPmolL:x[s.Ib]*pmolPerMU,
                    gir:periodGIR, egp:h._lastEGP*factor, rd:(h._lastF01c+h._lastDisposal)*factor });
                periodGIR = 0;
                if (qBG > 11.1 && noGirMin >= 30-1e-9) stop = end;
            }
        }
        if (Number.isInteger(end) && pdWindowsMin.includes(end)) girMgKg.push(effect);
    }

    assert(massError < 1e-6 && balanceError < 1e-7, 'Massebalance afviger');
    const smooth = smoothGir(gir);
    const peakPmolL = Math.max(...rapid);
    const peakGirMgKgMin = Math.max(...smooth);
    const endPK = unitsInMU * pmolPerMU / (60*h.k_e*h.V_I);
    // Studiets blodprøvetider som separat stikprøve af modelkurven. Ingen
    // imputation eller censur ved lave værdier. Det isolerer tidsplanens effekt.
    const drawTimes = [0,2,4,6,8,10,12,14,16,18,20,25,30,35,40,45,50,55,60,
        65,70,75,80,90,100,110,120,135,150,180,210,240,330,420,540,720];
    const sampled = drawTimes.map(min => rapid[min*perMin]);
    const sampledPeak = Math.max(...sampled);
    let sampled30 = 0;
    for (let i=1; drawTimes[i]<=30; i++) {
        sampled30 += (sampled[i] + sampled[i-1]) / 2 * (drawTimes[i]-drawTimes[i-1])/60;
    }
    const row = {
        name, dose, dt, background, taperMin, returnMin, sensitivity,
        ivInitialMUkgMin:background === 'taper' ? ivInitial/h.BW : 0,
        units, tau:injected?.tauI, effectiveFraction:injected?.bioavailability, basalMUkgMin:basal/h.BW,
        appearanceMin:crossing(rapid,10,dt), halfMin:dose?crossing(rapid,peakPmolL/2,dt):null,
        sampled:{ peakPmolL:sampledPeak, peakMin:drawTimes[sampled.indexOf(sampledPeak)], auc30PmolHL:sampled30 },
        peakMin:rapid.indexOf(peakPmolL)*dt, peakPmolL, pkPmolHL, analyticAUC:endPK, onsetMin:onset,
        halfGirMin:crossing(smooth,peakGirMgKgMin/2,1), peakGirMin:smooth.indexOf(peakGirMgKgMin),
        peakGirMgKgMin, rawPeakMgKgMin:Math.max(...gir), girMgKg, stopMin:stop, lastPositive,
        lateBG, minBG:physicalMinBG, firstEgpZero, lastEgpZero, at60, at120, massErrorMU:massError, balanceErrorMgKg:balanceError
    };
    if (record) row.snapshots = snapshots;
    return row;
}

// Kontrast uden glukoseinfusion og med spillets normale step-kald. Den samme
// basalhistorik og vægt indgår i armen uden bolus. Viser både plasma og sensor.
function runCorrection({ name='original', dt=0.1, units=1 }) {
    const variant = variants[name];
    const e = engine();
    changeAction(e.hovorka, variant);
    e.setBG(9);
    assert([0.1, 0.25, 1, 5].includes(dt));
    const stepsPerFive = Math.round(5/dt);
    const samples = [];
    let area = 0, prev = 0;
    for (let i=0; i<=48*stepsPerFive; i++) {
        const min = i * 5 / stepsPerFive;
        if (i > 0) e.step(dt);
        if (min === (variant.delay || 0)) inject(e, units, variant);
        const x = e.hovorka.state;
        const rapid = (x[s.I] - x[s.Ib]) * pmolPerMU;
        if (i > 0) area += (prev + rapid) / 2 * dt / 60;
        prev = rapid;
        if (i % stepsPerFive === 0) {
            samples.push({ min, plasma:e.trueBG, interstitial:x[s.C], cgm:e.cgmBG, rapid });
        }
    }
    return { name, dt, units, samples, area };
}

function contrasts() {
    const results = [];
    for (const dt of [0.1, 1, 5]) {
        for (const name of Object.keys(variants)) {
            const control = runCorrection({ dt, name, units:0 });
            const at = (trial, i, key) => control.samples[i][key] - trial.samples[i][key];
            const trial = runCorrection({ dt, name });
            const fields = ['plasma', 'interstitial', 'cgm'];
            const differences = [30,60,120,240].map(minute => ({
                minute, ...Object.fromEntries(fields.map(key => [key, at(trial,minute/5,key)]))
            }));
            assert(differences.every(point=>fields.every(field=>Number.isFinite(point[field]))));
            results.push({ name, dt, units:trial.units, differences,
                maxPlasma:Math.max(...trial.samples.map((_,i)=>at(trial,i,'plasma'))),
                peakAspart:Math.max(...trial.samples.map(p=>p.rapid)) });
        }
    }
    return results;
}

// Uafhængig kontrol af, at den isolerede S1/S2-vej svarer til engine.step.
// Kør uden et efterlignet IV-input. Sammenlign blodets hurtige insulin trods
// forskellige glukoseforløb. Det tester ikke en bestemt insulintype i mennesker.
function checkNative(pkTrials) {
    let largest = 0;
    for (const dt of [0.1,1]) {
        const e = engine();
        inject(e, profile.weight * 0.2, variants.original);
        const h = e.hovorka;
        const trial = pkTrials.find(row=>row.dt === dt && row.name === 'original' && row.dose === 0.2);
        let area = 0, prev = 0, n = 0;
        for (let i=1; i<=120/dt; i++) {
            e.step(dt);
            const rapid = (h.state[s.I]-h.state[s.Ib])*pmolPerMU;
            area += (rapid + prev) / 2 * dt / 60;
            prev = rapid;
            if (pkWindowsMin.includes(i*dt)) largest = Math.max(largest, Math.abs(area - trial.pkPmolHL[n++]));
        }
        assert.equal(n,pkWindowsMin.indexOf(120)+1);
    }
    assert(largest < 1e-8, 'Den isolerede hurtige insulinvej afviger fra motorens');
    return largest;
}

function analysis(trace = false) {
    const trials = [];
    for (const name of Object.keys(variants)) {
        for (const dose of doses) {
            for (const dt of [1,0.25,0.1]) trials.push(runClamp({ dose,name,dt,record:trace && dt===0.1 }));
        }
    }
    const checks = [];
    for (const dose of doses) {
        for (const opts of [{ background:'stop' }, { background:'continue' }, { background:'fixed' },
            { taperMin:15 }, { taperMin:35 }, { returnMin:2 }, { returnMin:10 },
            { ivInitialMUkgMin:0.07 }, { sensitivity:2 }, { sensitivity:4 }]) checks.push(runClamp({dose,...opts}));
    }
    // Ingen test af en parameter mod sig selv. Tjek masse, det parrede nulforløb,
    // PK-uafhængighed af ændringer efter plasma og trinlængden i det normale spil.
    const zeros = ['taper','continue','fixed'].map(background => runClamp({ dose:0, background }));
    for (const row of zeros) {
        assert(row.pkPmolHL.every(v=>Math.abs(v)<1e-8));
        if (row.background !== 'fixed') {
            assert.equal(row.onsetMin, null);
            assert(row.girMgKg.every(v=>v === 0));
        }
    }
    const maxNativeError = checkNative(trials);
    const paired = contrasts();
    for (const name of Object.keys(variants)) {
        const subset = trials.filter(r=>r.name===name && r.dt===0.1);
        for (let i=0;i<doses.length;i++) {
            const baseline = trials.find(r=>r.name==='original' && r.dose===doses[i] && r.dt===0.1);
            const candidate = subset[i];
            assert(candidate.onsetMin !== null && candidate.appearanceMin !== null);
            assert(Math.abs(candidate.pkPmolHL.at(-1) - candidate.analyticAUC) / candidate.analyticAUC < 0.001);
            if (name.startsWith('slow')) {
                // IV-nedtrapningen afhænger af effekten. I minus Ib kan derfor
                // afvige med afrundingsfejl selv ved samme indsprøjtning.
                assert(candidate.pkPmolHL.every((v,n) => Math.abs(v - baseline.pkPmolHL[n]) < 1e-8));
            }
        }
        const one = paired.find(r=>r.name===name && r.dt===1);
        const five = paired.find(r=>r.name===name && r.dt===5);
        assert.deepEqual(one.differences, five.differences, 'Ét og fem minutter skal dele motorens étminutstrin');
    }
    return {
        version:1,
        sourceSha256:{ core:hash('../../js/hovorka.js'), engine:hash('../../js/physiology-engine.js') },
        profile, pkWindowsMin, pdWindowsMin, doses, human, variants, maxNativeError, trials, checks, zeros, paired
    };
}

function printSummary(results) {
    const fixed = n => Number.isFinite(n) ? n.toFixed(2) : '-';
    console.log('Study and isolated counterparts, units per kg, minutes, pmol/L, pmol h/L, mg/kg and mg/kg/min.');
    console.log('arm dose t10 tHalf tPeak Cmax PK15 PK30 PK60 PK90 PK120 PK720 onset tHalfGIR tGIRmax GIRmax GIR30 GIR60 GIR90 GIR120 GIRtotal');
    for (const row of [...human.map((h,i)=>({name:'Heise',dose:doses[i],...h})),...results.trials.filter(r=>r.dt===0.1)]) {
        const vector = [row.appearanceMin, row.halfMin, row.peakMin, row.peakPmolL, ...row.pkPmolHL,
            row.onsetMin,row.halfGirMin,row.peakGirMin,row.peakGirMgKgMin,...row.girMgKg];
        console.log(row.name, row.dose, ...vector.map(fixed));
    }
    console.log('Matched 1U, BG 9 mmol/L, continued basal, no glucose infusion. Difference at 4 h, plasma and sensor (mmol/L).');
    for (const r of results.paired.filter(r=>r.dt===0.1)) console.log(r.name, fixed(r.differences.at(-1).plasma), fixed(r.differences.at(-1).cgm));
    console.log('Internal checks completed. Clinical comparison remains exploratory. Use --json for all protocols and --trace for 5 min samples.');
}

module.exports = { runClamp, runCorrection, inject, changeAction, variants, analysis };
if (require.main === module) {
    const trace = process.argv.includes('--trace');
    const result = analysis(trace);
    if (trace || process.argv.includes('--json')) console.log(JSON.stringify(result));
    else printSummary(result);
}
