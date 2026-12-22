// Isoleret afprøvning af ét ekstra transitdepot for hurtigt insulin.
// Kør "node tests/research/2026-12-18-insulin-shape.cjs" fra projektroden.
// Ingen ændringer i motorens kilde, klasser eller globale modulregistrering.
// Middelværdier og den kliniske måleprotokol genbruges fra insulin-bolus.cjs.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { compileFunction } = require('node:vm');
const { createRequire } = require('node:module');
const { createHash } = require('node:crypto');
const { HOVORKA_STATE_IDX: s } = require('../../js/hovorka.js');
const { createEngine } = require('../../js/physiology-engine.js');
const originalFile = require.resolve('./2026-12-18-insulin-bolus.cjs');
const original = require(originalFile);
const digest = data => createHash('sha256').update(data).digest('hex');
const installed = new WeakSet();

// Kald på en frisk motor før den første injektion. audit() læses først
// efter et helt trin. Alle mængder er mU inklusive den tilgængelige del
// af dosen, det eksterne tab, alle tre depoter, plasma og elimination.
// En evt. skala ændrer udelukkende den andel af dosis, der kommer ind.
function installShape(e, {extraMin=10, exposureScale=1}={}) {
    const h = e.hovorka, x = h.state;
    const plasma = () => (x[s.I] - x[s.Ib]) * h.V_I;
    const adjustedFraction = e.sessionBioavFast * exposureScale;
    assert(!installed.has(e) && e.activeFastInsulin.length === 0);
    assert(x[s.S1] === 0 && x[s.S2] === 0 && Math.abs(plasma()) < 1e-8);
    assert(Number.isFinite(extraMin) && (extraMin === 0 || extraMin >= 1));
    assert(adjustedFraction > 0 && adjustedFraction <= 1);
    installed.add(e);
    e.sessionBioavFast = adjustedFraction;
    const nativeStep = e._substepRapidInsulin.bind(e);
    const entries = new WeakMap();
    let injectedMU=0, effectiveMU=0, eliminatedMU=0, absorbedMU=0;
    let worstDepotMU=0, worstBalanceMU=0, peakExtraMU=0;
    function audit() {
        let extraMU = 0;
        for (const dose of e.activeFastInsulin) extraMU += entries.get(dose)?.extra || 0;
        const s1MU = x[s.S1] - extraMU;
        const s2MU = x[s.S2];
        const plasmaMU = plasma();
        const depotMU = x[s.S1] + x[s.S2];
        const lossMU = injectedMU - effectiveMU;
        const balanceMU = injectedMU - lossMU - depotMU - plasmaMU - eliminatedMU;
        worstBalanceMU = Math.max(worstBalanceMU,Math.abs(balanceMU));
        return { injectedMU, effectiveMU, lossMU, extraMU, s1MU, s2MU, plasmaMU, depotMU, eliminatedMU,
            absorbedMU, balanceMU, worstDepotMU, worstBalanceMU, peakExtraMU, clearancePerMin:h.k_e, volumeL:h.V_I };
    }

    // S1 er mellem trinnene summen af D og det oprindelige S1. Dermed
    // ser både aktivt insulin og oprydning al restmasse. Under hvert
    // Euler-trin ser motorens optagelsesrutine kun det oprindelige S1.
    e._substepRapidInsulin = function(dt) {
        const previousBalance = audit();
        assert(Math.abs(previousBalance.balanceMU)<1e-5);
        const speed = 1 + 0.5 * Math.max(0, (h.heartRate - h.HR_base) / h.HR_base);
        const fraction = extraMin === 0 ? 0 : dt * speed / extraMin;
        assert(dt>0 && fraction>=0 && fraction<=1);
        for (const dose of e.activeFastInsulin) {
            assert(dose.deposited);
            if (!entries.has(dose)) {
                injectedMU += dose.dose * 1000;
                effectiveMU += dose.dose * dose.bioavailability * 1000;
                entries.set(dose, { extra:extraMin ? dose.s1 : 0 });
            }
            const entry = entries.get(dose);
            dose.s1 -= entry.extra;
            assert(dose.s1 >= -1e-9);
        }
        eliminatedMU += plasma() * h.k_e * dt;
        nativeStep(dt);
        absorbedMU += h.rapidU_I * dt;
        let remainingExtra = 0;
        for (const dose of e.activeFastInsulin) {
            const entry = entries.get(dose);
            // dD/dt = -D/tau. Hele den gamle D består af tilbageværende D
            // og den nye tilførsel til S1. Begge skal tælles præcis én gang.
            dose.s1 += entry.extra;
            x[s.S1] += entry.extra;
            entry.extra *= 1 - fraction;
            remainingExtra += entry.extra;
            assert(dose.s1>=entry.extra && entry.extra>=0 && dose.s2>=0);
        }
        peakExtraMU = Math.max(peakExtraMU,remainingExtra);
        worstDepotMU = Math.max(worstDepotMU, Math.abs(effectiveMU - x[s.S1] - x[s.S2] - absorbedMU));
        assert(worstDepotMU<1e-5);
    };
    return audit;
}
module.exports = {installShape};

// Den samme forsøgsfunktion som tidligere, med en lokal motorfabrik.
// Indlæs den uændrede forskningsfil med lokalt require og særskilt exports.
// Intet udskiftes i Node-cachen. Installer kun tillægget på nyoprettede motorer.
const originalText = fs.readFileSync(originalFile, 'utf8');
const loadProtocol = compileFunction(originalText, ['require','module'], {filename:originalFile});
function experiment(options) {
    const protocol = { exports:{} };
    const localRequire = createRequire(originalFile);
    let audit;
    function bindEngine(id) {
        if (id !== '../../js/physiology-engine.js') return localRequire(id);
        return {createEngine(...args) {
            const e = createEngine(...args);
            audit = installShape(e, options);
            return e;
        }};
    }
    bindEngine.resolve = localRequire.resolve;
    loadProtocol(bindEngine,protocol);
    return args => {
        audit = null;
        const row = protocol.exports.runClamp(args);
        assert(audit, 'Forsøget brugte ikke den instrumenterede motor');
        const mass = audit();
        assert(mass.worstBalanceMU < 1e-6);
        return {...row, ...options, mass};
    };
}
function features(row) {
    const total = row.pkPmolHL.at(-1);
    return [row.pkPmolHL[1]/total, row.halfMin, row.peakMin, row.peakPmolL/total];
}
function cost(rows, targets) {
    const residuals = rows.flatMap((row,i) => features(row).map((value,k) => Math.log(value/features(targets[i])[k])));
    return Math.sqrt(residuals.reduce((sum,z)=>sum+z*z,0)/residuals.length);
}
function choose(data, dt=0.1) {
    const train=[0,2];
    const targets = train.map(i=>data.human[i]);
    const grid=[];
    for (const extraMin of [0,2,4,6,8,10,12,14,16,18,20]) {
        const run=experiment({extraMin,exposureScale:1});
        const rows=train.map(i=>run({dose:data.doses[i],dt}));
        grid.push({extraMin,cost:cost(rows,targets),measurements:features(rows[0])});
    }
    const best = grid.reduce((a,b)=>a.cost<b.cost ? a : b);
    const ratios = train.map(i=>data.human[i].pkPmolHL.at(-1)/
        data.trials.find(r=>r.name==='original' && r.dose===data.doses[i] && r.dt===dt).analyticAUC);
    return {extraMin:best.extraMin, exposureScale:Math.sqrt(ratios[0]*ratios[1]), grid, ratios};
}

// Lås 0,1 og 0,4 E/kg til valg af tid og skala. 0,2 er intern kontrol.
// Den ekstra dosisafhængige prøve er rent geometrisk: et tænkt kugleformet
// depot ved samme koncentration får en radius proportional med kubikroden
// af volumen. Ingen antagelse om, at spredningen i huden er kugleformet.
function variantsFor(fit,dose) {
    const {extraMin,exposureScale}=fit;
    return {
        original: {extraMin:0,exposureScale:1},
        shape: {extraMin,exposureScale:1},
        scale: {extraMin:0,exposureScale},
        both: {extraMin,exposureScale},
        radius: {extraMin:extraMin*Math.cbrt(dose/Math.sqrt(0.1*0.4)),exposureScale:1}
    };
}

// Frit forløb med basal, uden IV-glukose. Kontrolarmen starter på samme
// glukoseniveau og med samme historik. Sammenlign altid samme minut.
function smallBolus(profile, options, dt, schedule) {
    const e = createEngine(profile, {seed:20261218,steadyState:true,noiseEnabled:false,
        modules:{dawn:0,dawnVariability:0,insulinVariability:0,stressResponse:0,ffaResistance:0,
            glucotoxicity:0,sleepDisruption:0,cgmSensorFaults:false}});
    e.setBG(9);
    const audit = installShape(e,options);
    const x = e.hovorka.state;
    const every = Math.round(5/dt);
    assert([0.1,0.25,1,5].includes(dt));
    const samples=[];
    let iobError=0,displayError=0;
    for (let i=0;i<48*every;i++) {
        const start=i*5/every;
        for (const [minute,units] of schedule) {
            if (minute===start && units>0) e.addRapidInsulin({units});
        }
        e.step(dt);
        if ((i+1)%every!==0) continue;
        const mass = audit();
        const expectedIOB=(mass.effectiveMU-mass.eliminatedMU)/1000;
        iobError=Math.max(iobError,Math.abs(expectedIOB-e.iob));
        displayError=Math.max(displayError,Math.abs(expectedIOB/e.sessionBioavFast-e.displayIOB));
        samples.push({minute:(i+1)*5/every, plasma:e.trueBG, interstitial:x[s.C], cgm:e.cgmBG,
            rapidPmolL:(x[s.I]-x[s.Ib])*6, iob:e.iob, display:e.displayIOB, depotMU:mass.depotMU});
    }
    const mass = audit();
    assert(iobError<1e-8 && displayError<1e-8 && mass.worstBalanceMU<1e-6);
    return {samples,iobError,displayError,mass};
}
function pairedSmall(data,fit) {
    const contrasts=[], split=[];
    for (const dt of [0.1,1,5]) {
        const run=(opts,doses)=>smallBolus(data.profile,opts,dt,doses);
        const control=run({extraMin:0,exposureScale:1},[]);
        for (const units of [0.5,1,2]) {
            for (const [name,opts] of Object.entries(variantsFor(fit,units/data.profile.weight))) {
                const trial=run(opts,[[0,units]]);
                const differences=[30,60,120,240].map(minute=>{
                    const c=control.samples[minute/5-1], t=trial.samples[minute/5-1];
                    return {minute,plasma:c.plasma-t.plasma,interstitial:c.interstitial-t.interstitial,
                        cgm:c.cgm-t.cgm,rapidPmolL:t.rapidPmolL,iob:t.iob,display:t.display};
                });
                contrasts.push({name,dt,units,...opts,differences,mass:trial.mass});
            }
        }
        // Samtidige depoter skal kunne lægges sammen på insulinsiden.
        // Glukosevirkninger må derimod gerne afhænge af den samlede dosis.
        const opts=variantsFor(fit,0.2).shape;
        const both=run(opts,[[0,0.5],[30,1.5]]);
        const first=run(opts,[[0,0.5]]);
        const second=run(opts,[[30,1.5]]);
        const maxError = key=>Math.max(...both.samples.map((v,i)=>
            Math.abs(v[key]-first.samples[i][key]-second.samples[i][key])));
        assert(maxError('depotMU')<1e-7 && maxError('rapidPmolL')<1e-7 && maxError('iob')<1e-8);
        split.push({dt,depotErrorMU:maxError('depotMU'),plasmaErrorPmolL:maxError('rapidPmolL'),
            iobErrorU:maxError('iob'),displayErrorU:both.displayError,mass:both.mass});
    }
    for (const row of contrasts.filter(r=>r.dt===5)) {
        const one=contrasts.find(r=>r.dt===1 && r.units===row.units && r.name===row.name);
        assert.deepEqual(one.differences,row.differences);
    }
    return {contrasts,split};
}

function analysis() {
    const data=original.analysis();
    const fit=choose(data);
    const stability=[0.25,1].map(dt=>({dt,...choose(data,dt)}));
    const trials=[];
    for (const dose of data.doses) {
        for (const [name,opts] of Object.entries(variantsFor(fit,dose))) {
            const run=experiment(opts);
            for (const dt of [0.1,0.25,1]) {
                const row=run({dose,dt});
                const reference=data.trials.find(v=>v.name==='original' && v.dose===dose && v.dt===dt);
                if (name==='original') {
                    // En instrumenteret motor uden ekstra led skal give præcis
                    // samme svar for alle uændrede felter som forskningsfilen.
                    for (const key of Object.keys(reference)) assert.deepEqual(row[key],reference[key]);
                }
                const measured=row.pkPmolHL.at(-1);
                const expected=reference.analyticAUC*opts.exposureScale;
                const remainder=(row.mass.depotMU + row.mass.plasmaMU*(1-dt*row.mass.clearancePerMin/2))*6/
                    (60*row.mass.clearancePerMin*row.mass.volumeL);
                // Trapezareal + resterende hale ved nøjagtig Euler-bogføring.
                // Korrigér halvtrinnet ved sidste plasmaprøve nedenfor.
                const corrected=measured+remainder;
                assert(Math.abs(corrected-expected)<1e-8);
                const target=data.human[data.doses.indexOf(dose)];
                trials.push({...row,name,residualAucPmolHL:corrected-expected,score:cost([row],[target]),fraction30:features(row)[0]});
            }
        }
    }
    const sensitivity=[];
    const shape=experiment({extraMin:fit.extraMin,exposureScale:1});
    // Den tidlige infusion kan begynde lige ved 30-minuttersgrænsen.
    // Kontroller netop dette vindue med yderligere tre fine tidsopløsninger.
    const fine=[0.05,0.025,0.01].map(dt=>shape({dose:0.2,dt}));
    for (const opts of [{returnMin:2},{returnMin:10},{ivInitialMUkgMin:0.07},{taperMin:15},{taperMin:35},
        {sensitivity:2},{sensitivity:4},{background:'continue'},{background:'stop'}]) {
        sensitivity.push(shape({dose:0.2,...opts}));
    }
    const zero=experiment({extraMin:fit.extraMin,exposureScale:1})({dose:0});
    assert(zero.onsetMin===null && zero.girMgKg.every(v=>v===0));
    return {sourceSha256:{...data.sourceSha256,bolus:digest(originalText)},profile:data.profile,
        references:data.human,doses:data.doses,pkWindowsMin:data.pkWindowsMin,pdWindowsMin:data.pdWindowsMin,
        fit, stability,trials,sensitivity,fine,zero,...pairedSmall(data,fit)};
}

function printSummary(a) {
    console.log('Extra depot mean transit (min):',a.fit.extraMin,'Separate exposure multiplier:',a.fit.exposureScale);
    console.log('U/kg, min, %, pmol/L, pmol h/L, mg/kg. Reference and 0.1 min runs.');
    console.log('arm dose extra pct30 t10 tHalf tPeak Cmax PK30 PK720 onset tGIRmax GIR30 GIR120 GIRtotal');
    const rows=[...a.references.map((v,i)=>({...v,name:'Heise',dose:a.doses[i],extraMin:null})),
        ...a.trials.filter(r=>r.dt===0.1)];
    for (const r of rows) {
        const summary=[r.extraMin,100*features(r)[0],r.appearanceMin,r.halfMin,r.peakMin,r.peakPmolL,
            r.pkPmolHL[1],r.pkPmolHL.at(-1),r.onsetMin,r.peakGirMin,r.girMgKg[0],r.girMgKg[3],r.girMgKg.at(-1)];
        console.log(r.name,r.dose,...summary.map(v=>Number.isFinite(v)?v.toFixed(2):'-'));
    }
    console.log('Numerical checks passed. Exploratory study comparison. Use --json to include contrasts and balances.');
}

if (require.main === module) {
    const results=analysis();
    if (process.argv.includes('--json')) console.log(JSON.stringify(results));
    else printSummary(results);
}
