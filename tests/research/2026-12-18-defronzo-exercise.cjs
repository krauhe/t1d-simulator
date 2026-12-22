// DeFronzo 1981. Sammenlign publiceret glukosebehov med en kontrolleret
// gentagelse i spillets fysiologimotor. Separate modelobjekter, ingen lagring.
// Gennemsnittene er fra tabel I (s. 1470). Seks raske mænd i de tre
// hovedforsøg, fire andre til supplerende benmålinger. Ingen persondata.
// Skeln mellem infusion, forbrug, omfordeling til væv og egenproduktion.
// Kør med tests/.bin/node.exe tests/research/2026-12-18-defronzo-exercise.cjs
'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const { createEngine } = require('../../js/physiology-engine.js');
const { HovorkaModel, HOVORKA_STATE_IDX: S } = require('../../js/hovorka.js');
const mg = 1000 * HovorkaModel.GLUCOSE_G_PER_MMOL;
const intervals = [[0,20],[20,40],[40,60],[60,75],[75,90],[90,105],[105,120],
    [0,60],[60,90],[90,120]];
const study = {
    insulin:[3.65,6.27,7.74,8.58,8.87,8.97,9.01,5.88,8.73,8.99],
    // Artiklen viser stigningen fra hvile ved motion alene, ikke den fulde værdi.
    exerciseIncrement:[null,null,null,1.03,1.83,0.91,0.39,null,1.43,0.65],
    combined:[3.99,6.33,8.30,13.32,16.81,12.65,10.56,6.23,15.06,11.60]
};
const observed = intervals.map(([a,b],i)=>{
    const rest=study.insulin[i], active=study.combined[i], rise=study.exerciseIncrement[i];
    return {period:[a,b], rest, active, rise, excess:rise===null?null:active-rest-rise};
});
const near=(x,y,tol=1e-7)=>assert(Math.abs(x-y)<tol, x+' vs '+y);
near(observed[8].excess,4.90);
near(observed[9].excess,1.96);

// Kun modelkopier. maxShift afprøver den ekstreme grænse for at flytte
// musklens følsomhed under arbejdet uden at ændre hverken loft eller tempo.
// gate er et tankeeksperiment med akut transport udelukkende ved arbejde.
// Det er ikke en model af adenosin eller målt regulering af GLUT4.
function alter(h, test, isWorking) {
    if (!test) return;
    const original=h.step.bind(h);
    // Mål, hvor meget forsinkelsen af motionens særskilte signal betyder.
    // Ved uændret insulin og uden aktivitet forbliver begge bidrag nul.
    const extra={x1:0,x2:0};
    h.step=function(dt) {
        const shift=h._peisMuscleFactor, beta=h.beta;
        const I=h.state[S.I], n=h.hillN_muscle;
        const signal=I**n / (I**n + h.EC50_muscle**n);
        if (test.noShift) h._peisMuscleFactor=1;
        if (test.double) h._peisMuscleFactor=1+2*(shift-1);
        if (test.maxShift && isWorking() && I>0) h._peisMuscleFactor=1e8;
        // beta multiplicerer allerede arbejdssignalet E1. Samme signal
        // sikrer, at forskellen er nul ved hvile og aftager efter stop.
        if (test.gate) h.beta *= 1 + test.gate*signal;
        try {
            if (test.tau===undefined) return original(dt);
            // x = hvileled + ekstra bidrag fra det forskudte følsomhedsmål.
            // Motorens normale Euler-trin bruger k for begge. Justér kun
            // sidste del af ændringen fra k til kNy efter trinnet, så den
            // igangværende insulinvirkning i hvile er uberørt. Ved tau=0
            // når tillægget sit aktuelle mål på ét trin. Ingen ændring i
            // selve motionens start-/stopkurve eller dosis-responsfunktion.
            const target=h.steadyStateActions(I);
            h._peisMuscleFactor=1;
            const base=h.steadyStateActions(I);
            h._peisMuscleFactor=shift;
            const result=original(dt);
            for(const [name,k] of [['x1',h.k_a1],['x2',h.k_a2]]) {
                const kNew=test.tau===0 ? 1/dt : 1/test.tau;
                const residual=target[name]-base[name]-extra[name];
                h.state[S[name]] += dt*(kNew-k)*residual;
                extra[name] += dt*kNew*residual;
            }
            return result;
        }
        finally { h.beta=beta; h._peisMuscleFactor=shift; }
    };
}

function scenario({kg=70,isf=3,glucose=82,dt=0.125,intensity='Medium',test=null,
    startI=null,runIn=60,plasma='basal',active=false,ramp=0,
    startMinute=60,duration=30,finish=120,sampleTimes=null,initialG=null}={}) {
    const e=createEngine({weight:kg,isf,icr:10},{seed:42,noiseEnabled:false,
        modules:{dawn:0,dawnVariability:0,sleepDisruption:0,insulinVariability:0,cgmSensorFaults:false}});
    e.totalSimMinutes=e.timeInMinutes=720;
    // 1 mmol/L er 18,016 mg/dL. Brug vægt i kg og tid i minutter.
    const g=glucose*10/mg;
    e.initSteadyState({targetBG:initialG??g});
    e.lastCgmCalculationTime=720;
    const h=e.hovorka, x=h.state, basal=x[S.I], q=g*h.V_G;
    near(e.trueBG,initialG??g,0.001);
    const pre=startI??basal;
    const windows=sampleTimes||intervals;
    const sums=windows.map(()=>({steps:0}));
    let peakError=0, peakStart, end, extraQ=0;
    alter(h,test,()=>!!e.activeAktivitet);
    function imposed(t) {
        if (t<0) return pre;
        if (plasma==='basal') return basal;
        if (plasma==='natural') {
            // Følsomhedsprøve. Kun værdier ved start, slut og efter
            // restitution er kendt. Mellem dem antages rette linjer.
            return 18-3*Math.max(0,1-Math.abs(t-90)/30);
        }
        const target=typeof plasma==='function'?plasma(t):plasma;
        if (ramp>0 && t<ramp) return pre+(target-pre)*(t+dt/2)/ramp;
        return target;
    }
    for (let k=-runIn/dt;k<finish/dt;k++) {
        const t=k*dt, I=imposed(t);
        e.setPlasmaInsulinClamp(I);
        x[S.Q1]=q; e.trueBG=g;
        if(t===startMinute) {
            peakStart=Array.from(x);
            if(active) assert(e.startActivity({type:'cardio',durationMin:duration,intensity}));
        }
        const q2=x[S.Q2];
        e.step(dt);e.consumeEvents();
        near(x[S.I],I);
        assert(x[S.Q1]>0 && x[S.Q2]>=0 && x.every(Number.isFinite));
        if(t+dt===startMinute+duration) {
            assert(!e.activeAktivitet);
            end={x1:x[S.x1],x2:x[S.x2],insulin:x[S.I],q2:x[S.Q2],shift:h._peisMuscleFactor};
        }
        if (t<0) continue;
        const replacement=(q-x[S.Q1])/dt, storage=(x[S.Q2]-q2)/dt;
        const rd=h._lastF01c+h._lastDisposal+h._lastContraction;
        const residual=replacement-(rd+storage+h._lastFR-h._lastUG-h._lastEGP);
        near(residual,0,1e-7);
        peakError=Math.max(peakError,Math.abs(residual));
        near(h._lastUG,0);
        // Ved 10 mmol/L i det separate T1D-forsøg medregnes nyretabet
        // i erstatningen, men aldrig som vævsforbrug. Ved normoglykæmi er det nul.
        if(!sampleTimes) near(h._lastFR,0);
        const row={gir:replacement,rd,storage,renal:h._lastFR,egp:h._lastEGP,work:h._lastContraction,
            insulinUse:h._lastDisposal,netTransport:h._lastTransport-h._lastReturn};
        for(let i=0;i<windows.length;i++) {
            const [a,b]=windows[i];
            if(t<a||t>=b) continue;
            const y=sums[i];
            y.steps++;
            for(const [name,v] of Object.entries(row)) y[name]=(y[name]||0)+v*mg/kg;
            y.i=(y.i||0)+I;
        }
        if(t>=startMinute&&t<startMinute+duration) extraQ+=storage*dt;
    }
    const results=sums.map(({steps,...s},i)=>{
        near(steps*dt,windows[i][1]-windows[i][0]);
        return Object.fromEntries(Object.entries(s).map(([k,v])=>[k,v/steps]));
    });
    near(end.q2-peakStart[S.Q2],extraQ);
    return {basal,results,peakStart,end,peakError};
}

// Den tilførte glukose i arm 1 og 3 svarer til artiklens primære mål.
// I arm 2 måltes i stedet nettoafgivelsen fra det splanchniske område.
// Da modellen ikke selv holder glukosen konstant under motion, vises både
// det ekstra behov ved fastholdt glukose, selve forbruget og ændringen i
// egenproduktionen. Ingen af dem forudsættes at være en katetermåling.
function compare(config={}) {
    const {prior=false,sameI=null,sameG=false,measuredLow=false,glucose=82,exerciseGlucose=77,
        ...base}=config;
    const one={...base,glucose,plasma:sameI??115,startI:prior?18:null};
    const three={...base,glucose,plasma:sameI??(t=>t<60?76:77),startI:prior?11:null};
    const two={...base,glucose:sameG?glucose:exerciseGlucose,
        plasma:measuredLow?'natural':'basal',startI:measuredLow?18:null};
    const rest=scenario(one), combined=scenario({...three,active:true}), matched=scenario(three);
    const cycling=scenario({...two,active:true}), low=scenario(two);
    assert.deepEqual(combined.peakStart,matched.peakStart);
    assert.deepEqual(cycling.peakStart,low.peakStart);
    for(const i of [0,1,2,7]) {
        assert.deepEqual(combined.results[i],matched.results[i]);
        assert.deepEqual(cycling.results[i],low.results[i]);
    }
    const rows=intervals.map((period,i)=>{
        const a=rest.results[i],b=combined.results[i],c=cycling.results[i],
            highRest=matched.results[i],lowRest=low.results[i];
        const high=b.gir-highRest.gir, rise=c.gir-lowRest.gir;
        const lowUse=c.rd-lowRest.rd, highUse=b.rd-highRest.rd;
        const lowProduction=c.egp-lowRest.egp;
        const result={period,rest:a.gir,active:b.gir,rise,lowUse,lowProduction,
            excess:b.gir-a.gir-rise,observedExerciseOnly:study.exerciseIncrement[i]===null?
                null:b.gir-a.gir-study.exerciseIncrement[i],
            high,interaction:high-rise,interactionUse:highUse-lowUse,
            restMatched:highRest.gir,activeRd:b.rd,restRd:a.rd,
            activeStorage:b.storage,restStorage:a.storage,activeEGP:b.egp,restEGP:a.egp,
            work:b.work,highUse,lowGIR:lowRest.gir,lowExerciseGIR:c.gir,
            lowI:c.i,highI:b.i,restI:a.i};
        near(b.gir,b.rd+b.storage-b.egp);
        near(result.excess,result.interaction+highRest.gir-a.gir);
        return result;
    });
    return {config,basalAtRest:rest.basal,basalCycling:low.basal,rows,
        body:combined.end,maxStepError:Math.max(...[rest,combined,cycling,matched,low].map(x=>x.peakError))};
}

// Modprøve i et andet forsøg med type 1-diabetes. Samme måletider,
// insulin og glukose som i den tidligere analyse af Romeres et al. (2020).
// Fasthold altid Q1 og insulin, men lad vævspuljen Q2 udvikle sig frit.
function transfer(test,dt=0.25) {
    return [[20,5.5],[60,5.5],[20,10]].map(([plasma,g])=>{
        const windows=[100,120,170,175,180].map(t=>[t-dt,t]);
        const opts={test,dt,kg:87.8,glucose:g*mg/10,plasma,runIn:0,
            startMinute:120,duration:60,finish:180,sampleTimes:windows,initialG:5.5};
        const a=scenario({...opts,active:true}),r=scenario(opts);
        assert.deepEqual(a.peakStart,r.peakStart);
        const scale=87.8/mg*1000/56.2;
        const late=s=>s.results.slice(2).reduce((u,v)=>u+v.rd,0)/3;
        const pre=(a.results[0].rd+a.results[1].rd)/2;
        return {plasma,g,rd:(late(a)-pre)*scale,aboveRest:(late(a)-late(r))*scale};
    });
}

// Supplerende kontrol ved en lille forskel i insulin. Glukosen holdes på
// 9 mmol/L i 120 minutter. Under de næste 30 minutter er glukosen fri,
// mens insulinen fortsat holdes fast i hver gren. Positiv forskel betyder,
// at det højere insulin gav et større EKSTRA fald under cardio end i hvile.
function released(test,dt=0.125) {
    const initial=9;
    const runs=[8,10].map(insulin=>{
        function arm(exercise) {
            const e=createEngine({weight:70,isf:3,icr:10},{seed:20260906,noiseEnabled:false,
                modules:{dawn:0,dawnVariability:0,sleepDisruption:0,insulinVariability:0,cgmSensorFaults:false}});
            e.totalSimMinutes=e.timeInMinutes=720;
            e.initSteadyState({targetBG:initial});
            e.setPlasmaInsulinClamp(insulin);
            e.lastCgmCalculationTime=720;
            const h=e.hovorka;
            for(let k=0;k<120/dt;k++) {
                e.step(dt);e.consumeEvents();
                h.state[S.Q1]=initial*h.V_G;
                e.trueBG=initial;
            }
            const before=Array.from(h.state);
            alter(h,test,()=>!!e.activeAktivitet);
            if(exercise) assert(e.startActivity({type:'cardio',durationMin:30,intensity:'Medium'}));
            for(let k=0;k<30/dt;k++) {
                e.step(dt);e.consumeEvents();
                near(h.state[S.I],insulin);
                assert(h.state.every(Number.isFinite));
            }
            assert(!e.activeAktivitet);
            return {before,fall:initial-e.trueBG};
        }
        const rest=arm(false),active=arm(true);
        assert.deepEqual(rest.before,active.before);
        return {insulin,rest:rest.fall,active:active.fall};
    });
    const extraRest=runs[1].rest-runs[0].rest,extraActive=runs[1].active-runs[0].active;
    return {runs,extraRest,extraActive,extraFall:extraActive-extraRest};
}

const clamp={sameG:true,sameI:77};
const probes={current:null,noShift:{noShift:true},double:{double:true},maxShift:{maxShift:true},
    faster:{tau:5},oneStep:{tau:0},gateOne:{gate:1}};
function main() {
    const inputs=['../../js/physiology-engine.js','../../js/hovorka.js'];
    const hashes=Object.fromEntries(inputs.map(file=>[file,crypto.createHash('sha256')
        .update(fs.readFileSync(require.resolve(file))).digest('hex')]));
    const all={};
    for (const [label,config] of Object.entries({
        reference:{},low:{intensity:'Lav'},high:{intensity:'Høj'},
        coarse:{dt:0.25},fine:{dt:0.0625},prior:{prior:true},
        ramp:{prior:true,ramp:10},measuredLow:{measuredLow:true},
        imposedBaselines:{prior:true,measuredLow:true,ramp:10},
        same77:clamp,same115:{sameG:true,sameI:115},same77low:{...clamp,intensity:'Lav'},
        same77high:{...clamp,intensity:'Høj'},bg77:{glucose:77},bg87:{glucose:87},
        smaller:{kg:60},larger:{kg:85},isf2:{isf:2},isf4:{isf:4},isf5:{isf:5},
        prior360:{runIn:360,prior:true,measuredLow:true},noShift:{test:probes.noShift},
        double:{test:probes.double},maxShift:{test:probes.maxShift},gateOne:{test:probes.gateOne},
        faster:{test:probes.faster},oneStep:{test:probes.oneStep}
    })) all[label]=compare(config);
    // Giver hvilefejlen i sig selv det dårlige resultat under motion?
    // Tilpas kun modelpersonens følsomhed til arm 1, minut 60–90.
    // Arm 2 og 3 holdes helt ude af denne beregning.
    let left=2,right=3;
    assert(all.isf2.rows[8].rest<observed[8].rest && all.reference.rows[8].rest>observed[8].rest);
    for(let i=0;i<20;i++) {
        const isf=(left+right)/2;
        const rest=scenario({isf,plasma:115}).results[8].gir;
        if(rest<observed[8].rest) left=isf;
        else right=isf;
    }
    const restIsf=(left+right)/2;
    all.restFit=compare({isf:restIsf});
    near(all.restFit.rows[8].rest,observed[8].rest,0.00001);
    const mainRow=all.reference.rows[8];
    const transferTests=Object.fromEntries(Object.entries(probes).map(([label,p])=>[label,transfer(p)]));
    const atEqual=Object.fromEntries(Object.entries(probes).map(([label,test])=>[label,compare({...clamp,test}).rows[8]]));
    near(atEqual.noShift.interaction,0,1e-6);
    // Hvis en forstærkning af kontraktionsleddet alene skal lukke hullet
    // ved forsøgets to insulinkoncentrationer, hvor stor bliver den så?
    // Det er en bevidst overtilpasning. Uafhængig af påstanden om GLUT4.
    const delta=all.gateOne.rows[8].excess-mainRow.excess;
    assert(delta>0);
    const gain=(observed[8].excess-mainRow.excess)/delta;
    const fitted=compare({test:{gate:gain}});
    near(fitted.rows[8].excess,observed[8].excess,1e-5);
    all.fitted=fitted;
    transferTests.fitted=transfer({gate:gain});
    // Tilpas også direkte til kombinationsarmen, så resultatet er
    // uafhængigt af det indirekte mål for motion alene i studiet.
    const combinedGain=(observed[8].active-mainRow.active)/(all.gateOne.rows[8].active-mainRow.active);
    all.combinedFit=compare({test:{gate:combinedGain}});
    near(all.combinedFit.rows[8].active,observed[8].active,1e-5);
    transferTests.combinedFit=transfer({gate:combinedGain});
    const variants={...probes,fitted:{gate:gain},combinedFit:{gate:combinedGain}};
    const small=Object.fromEntries(Object.entries(variants).map(([label,p])=>[label,released(p)]));
    for (const q of Object.values(small)) {
        for(const [i,row] of q.runs.entries()) near(row.rest,small.current.runs[i].rest);
    }
    for (const name of ['faster','oneStep']) {
        for(const [i,row] of all[name].rows.entries()) near(row.rest,all.reference.rows[i].rest);
        const finer=compare({dt:0.0625,test:probes[name]});
        near(finer.rows[8].active,all[name].rows[8].active,0.03);
    }
    for (const p of [null,variants.combinedFit]) {
        near(released(p,0.0625).extraFall,small[p?'combinedFit':'current'].extraFall,0.005);
    }
    const differences=['rest','active','rise','excess','interaction','activeRd','activeStorage'].map(k=>
        Math.abs(mainRow[k]-all.fine.rows[8][k]));
    assert(Math.max(...differences)<0.02);
    const restCorrection=all.reference.rows[2].active-all.reference.rows[2].rest;
    const adjusted={observed:observed[8].excess-(observed[2].active-observed[2].rest),
        model:mainRow.excess-restCorrection};
    const fasterDifference=all.faster.rows[8].active-mainRow.active;
    const storageShare=(all.faster.rows[8].activeStorage-mainRow.activeStorage)/fasterDifference;
    near(fasterDifference,all.faster.rows[8].activeRd-mainRow.activeRd+fasterDifference*storageShare);
    return {hashes,observed,all,atEqual,transferTests,gain,combinedGain,small,
        restIsf,adjusted,storageShare,maxDiffFine:Math.max(...differences)};
}
// Kort udtræk til den gemte rapport. Standardkørslen bevarer alle
// tidsvinduer og kontrolberegninger. Begge former udfører samme prøver.
function compact(r) {
    const {all,small,observed,atEqual,transferTests,...details}=r;
    const select=(obj,get)=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,get(v)]));
    return {
        note:'Research only. See 2026-12-18_defronzo-cardio-review.md for endpoint definitions and protocol mismatches.',
        units:{reference:'mg/kg/min, whole body mass',transfer:'micromol/kg fat-free mass/min',
            small:'mmol/L, positive extraFall means stronger glucose fall with extra insulin during cardio than at rest'},
        ...details,
        observed,
        reference:all.reference.rows,
        same77:all.same77.rows.slice(3,7),
        sensitivity:select(all,v=>{
            const {rest,active,rise,excess,activeRd,activeStorage}=v.rows[8];
            return {rest,active,rise,excess,activeRd,activeStorage,recovery:v.rows[9].active};
        }),
        matchedInteraction:select(atEqual,v=>v.interaction),
        transfer:select(transferTests,runs=>runs.map(v=>v.rd)),
        small:select(small,({extraRest,extraActive,extraFall})=>({extraRest,extraActive,extraFall}))
    };
}
if(require.main===module) {
    const r=main(),brief=process.argv.includes('--compact');
    console.log(JSON.stringify(brief?compact(r):r,(k,v)=>{
        if(typeof v==='number'){assert(Number.isFinite(v));return +v.toFixed(7);}
        return v;
    },brief?2:0));
}
module.exports={scenario,compare,transfer,observed,main,compact};
