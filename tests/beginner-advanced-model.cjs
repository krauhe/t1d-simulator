// Kontrollerede modeldata til de nye begynderbaner, ikke behandlingsanvisninger.
const assert=require('node:assert/strict');
const {createEngine}=require('../js/physiology-engine.js');
const {FOODS,CARB_TYPES}=require('../js/foods.js');
function engine(bg,seed=20261116,variability=false){const e=createEngine({weight:70,isf:3,icr:10},{seed,noiseEnabled:false,modules:{dawn:false,dawnVariability:false,insulinVariability:false,sleepDisruption:false,cgmSensorFaults:false}});e.totalSimMinutes=e.timeInMinutes=900;e.initSteadyState({targetBG:6});e.setBG(bg);e.modules.insulinVariability=variability?1:0;return e;}
function food(e,key,carbs){const f=FOODS[key],scale=carbs/f.carbs;e.addFood({...f,carbs,protein:f.protein*scale,fat:f.fat*scale,weight:f.weight*scale,carbParams:CARB_TYPES[f.carbType]});}
function run({bg=6,seed=20261116,variability=false,meal=null,carbs=0,dose=0,mealAt=0,doseAt=0}){const e=engine(bg,seed,variability),rows=[];for(let m=0;m<=360;m++){if(meal&&m===mealAt)food(e,meal,carbs);if(dose&&m===doseAt)e.addRapidInsulin({units:dose});if(m%5===0)rows.push({minute:m,bg:e.trueBG,food:e.hovorka._lastUG||0,cob:e.cob});if(m<360)e.step(1);}return rows;}
const basal=[7,5].map(seed=>run({seed,meal:'banan',carbs:5.9,dose:.5}));
assert.deepEqual(basal[0],basal[1],'Frøet må ikke ændre den deterministiske kontrol');
assert.deepEqual(engine(6,7,true).activeLongInsulin,engine(6,5,true).activeLongInsulin,'Den forberedte basalbaggrund skal være identisk');
const varied=[7,5].map(seed=>run({seed,variability:true,meal:'banan',carbs:5.9,dose:.5}));
const maximumDifference=Math.max(...varied[0].map((r,i)=>Math.abs(r.bg-varied[1][i].bg)));
assert(maximumDifference>0.01,'Variationen skal være synlig i modeldata');
const juice=run({meal:'juice',carbs:24}),oats=run({meal:'havregryn',carbs:24});
assert(juice.some((r,i)=>Math.abs(r.food-oats[i].food)>0.01),'Optagelseskurverne skal være forskellige');
const icr=run({meal:'havregryn',carbs:30,dose:2.5});
assert(Math.abs(icr.at(-1).bg-icr[0].bg)<1,'Det faste ICR-forsøg skal ende nær start');
assert(Math.max(...icr.map(r=>r.cob))>0,'COB skal stige efter måltidet');
const isf=run({bg:9,dose:1});assert(isf.at(-1).bg<isf[0].bg);
const combined=[];for(const dose of [2,2.5,3])for(const doseAt of [30,45,60]){const rows=run({bg:9,meal:'havregryn',carbs:30,mealAt:60,dose,doseAt});combined.push({dose,doseAt,min:Math.min(...rows.map(r=>r.bg)),max:Math.max(...rows.map(r=>r.bg)),end:rows.at(-1).bg});}
assert(combined.every(r=>Number.isFinite(r.min)&&r.min>2.5));
console.log(JSON.stringify({variationMaxDifference:maximumDifference,icrStart:icr[0].bg,icrEnd:icr.at(-1).bg,isfStart:isf[0].bg,isfEnd:isf.at(-1).bg,combined},null,2));
