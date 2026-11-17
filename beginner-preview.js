// Lokal PC-prototype for begynderbaner. Kun modellens egne fiktive data
// anvendes. Ingen kampagneprogression eller brugerens saves læses eller skrives.
(() => {
    'use strict';
    // Prototypen er kun til lokal afprøvning, ikke til netværksudrulning.
    if(location.protocol!=='file:'&&!['localhost','127.0.0.1','[::1]'].includes(location.hostname)){
        document.body.textContent='Denne lokale prototype kan kun åbnes på denne computer.';return;
    }
    const $ = id => document.getElementById(id);
    const levels = [
        { title:'Bananstykker ved lavt blodsukker', bg:4, food:['banan'], signal:'food', story:'Eriks blodsukker er lavt. Sukkeret fra bananen kommer gradvist over i blodet.', task:'Giv Erik bananstykker. Se, hvornår sukkeret fra maden kommer over i blodet, og hvornår blodsukkeret stiger.' },
        { title:'Giv den forberedte dosis', bg:8, dose:0.5, signal:'insulin', story:'Eriks blodsukker ligger over spillets mål. Insulinet kommer gradvist over i blodet.', task:'Giv Erik den forberedte dosis. Følg insulin i blodet og blodsukkeret.' },
        { title:'Flyt insulinmarkøren', bg:6, timing:true, signal:'both', story:'Erik skal have bananstykker. Tidspunktet for snacken ligger fast.', task:'Flyt insulinmarkøren på grafen eller brug skyderen. Grafen viser straks det nye forløb. Prøv to tidspunkter, og se, hvornår Eriks blodsukker ændrer sig mindst. Tryk Færdig, når du har sammenlignet.' },
        { title:'Undersøg virkningen af en dosis', bg:10, chooseDose:true, rescue:'banan', story:'Eriks blodsukker ligger over spillets mål.', task:'Vælg en dosis til Erik. Forudsig faldet, og følg hele forløbet. Hvis han får lavt blodsukker, kan du give bananstykker.' },
        { title:'Vælg mellem snacks', bg:4.5, food:['banan','slik','druesukker','chokolade','caffeLatte'], story:'Eriks blodsukker er under spillets pointmål.', task:'Vælg én snack eller drik. Se, hvornår blodsukkeret ændrer sig.' },
        { title:'Vælg dosis ved et nyt startniveau', bg:9, chooseDose:true, rescue:'druesukker', story:'Eriks blodsukker ligger over spillets mål, men starter et andet sted end i bane 4.', task:'Vælg selv en dosis. Hvis hans blodsukker bliver lavt i banen, kan du give ham druesukker.' },
        { title:'Giv Erik juice', bg:8, food:['juice'], preload:true, story:'Erik har allerede fået for meget insulin. Hans blodsukker er på vej ned og kan blive for lavt.', task:'Giv Erik juice. Hvornår holder blodsukkertallet op med at falde og begynder at stige?' },
        { title:'Se forskellen på sensor og blodsukker', bg:5.5, food:['banan'], cgm:'compare', story:'En CGM er en sensor, der måler glukose løbende. Sensorens tal kan halte efter simulatorens blodsukker.', task:'Giv Erik bananstykker. Se, hvilket af de to tal der ændrer sig først.' },
        { title:'Brug sensoren omkring en snack', bg:5.5, food:['banan'], cgm:'only', duration:480, story:'Erik skal have en velkendt snack. Du følger ham nu med sensorens tal.', task:'Giv Erik bananstykker. Brug sensoren til at se, hvordan snacken påvirker ham.' },
        { title:'Et måltid og kulhydrat tilbage', bg:6, meal:true, cob:true, signal:'food', story:'Erik skal have havregryn med 30 g kulhydrat og en forberedt dosis på 2,5 E. Kulhydrat tilbage (COB) er modellens skøn over kulhydrat fra maden, som endnu ikke er optaget.', task:'Bekræft Eriks faste måltid og forberedte dosis. Følg COB og kurven Sukker fra maden.' },
        { title:'To planlagte snacks', bg:6, scheduled:true, duration:420, story:'Erik har to planlagte snacks. Hver har en forberedt dosis.', task:'Start tiden. Giv insulin og bananstykker med de almindelige knapper, når hver handling bliver tilgængelig.' },
        { title:'Sammenlign sukker fra to madvarer', bg:6, experiment:'absorption', story:'To modelkørsler starter ens og indeholder hver 24 g kulhydrat: juice og havregryn.', task:'Start sammenligningen. Se, hvornår sukkeret fra hver madvare kommer over i blodet, og hvor længe det fortsætter.' },
        { title:'Samme handling, forskellige forløb', bg:6, experiment:'variation', story:'To fiktive modelkørsler har samme snack, dosis og tidspunkt. Her varierer kun modellens insulinoptagelse.', task:'Start sammenligningen. Se, hvordan blodsukkerforløbene kan være forskellige. CGM-støj er slået fra.' },
        { title:'Et kulhydratforhold fra et forsøg', bg:6, fixture:'icr', story:'Erik får et fast modelmåltid med 30 g kulhydrat og 2,5 E insulin. Et kulhydratforhold (ICR) beskrives i gram kulhydrat pr. enhed insulin. Tallene gælder kun dette fiktive forsøg.', task:'Gennemfør forsøget. Åbn bagefter regnestykket med tallene fra Eriks forsøg.' },
        { title:'Et følsomhedsskøn fra et forsøg', bg:9, fixture:'isf', story:'Erik starter på 9 mmol/L og får 1 E insulin. Der er ingen mad i forsøget. Insulinfølsomhed (ISF) beskrives i mmol/L pr. enhed.', task:'Gennemfør forsøget. Åbn bagefter regnestykket for at se forskellen mellem Eriks blodsukker ved start og slut.' },
        { title:'Havregryn ved et nyt startniveau', bg:9, combined:true, story:'Erik starter på 9 mmol/L og skal have en fast portion havregryn med 30 g kulhydrat.', task:'Vælg et af de forberedte forsøgsvalg og tidspunktet. Følg hele Eriks simulerede forløb og sammenlign med spillets mål.' }
    ];
    const names = {banan:'Bananstykker',slik:'Slik',druesukker:'Druesukker',chokolade:'Chokolade',caffeLatte:'Caffè latte',juice:'Juice',havregryn:'Havregryn'};
    if(new URLSearchParams(location.search).get('playtest')==='1'){$('exit-preview').hidden=true;$('skip-level').hidden=true;}
    let index=0, engine, trace, comparison=null, elapsed, score, running, speed=1, acted, rescued, finished, timer, selectedFood, dose=0.5, predicted='', scheduleStep=0, scheduledSelection='', combinedDose='', combinedTime='', events=[];
    const levelSelect=$('level-select');
    levels.forEach((l,i)=>levelSelect.add(new Option(`${i+1}. ${l.title}`,i)));
    function makeEngine(bg, preload=false, seed=20261116, variability=false) {
        const e=createEngine({weight:70,isf:3,icr:10},{seed,noiseEnabled:false,modules:{dawn:false,dawnVariability:false,insulinVariability:false,sleepDisruption:false,cgmSensorFaults:false}});
        e.totalSimMinutes=e.timeInMinutes=preload?810:900;
        e.initSteadyState({targetBG:6}); e.setBG(bg);
        // Fast basalbaggrund først; kun den efterfølgende bolus må variere.
        e.modules.insulinVariability=variability?1:0;
        if(preload){e.addRapidInsulin({units:2});for(let i=0;i<90;i++)e.step(1);}
        e.consumeEvents(); return e;
    }
    function addFood(e,key,carbs=null){const f=FOODS[key],scale=carbs===null?1:carbs/f.carbs;return e.addFood({...f,carbs:f.carbs*scale,protein:f.protein*scale,fat:f.fat*scale,weight:f.weight*scale,carbParams:CARB_TYPES[f.carbType]});}
    // Den glidende grundscore fra frokostpiloten, beregnet på sandt BG.
    function pointRate(bg){
        if(bg<=4||bg>=14)return 0;
        if(bg>10)return 1-Math.pow((bg-10)/4,2);
        const knots=[[4,0],[5.5,1.9],[6,2],[6.5,1.9],[8,1.5],[10,1]];
        for(let i=1;i<knots.length;i++){const [x,y]=knots[i], [px,py]=knots[i-1];if(bg<=x)return py+(y-py)*(bg-px)/(x-px);}
        return 0;
    }
    function sample(e,minute){return {minute,bg:e.trueBG,cgm:e.cgmBG,food:e.hovorka._lastUG||0,insulin:e.hovorka.state[HOVORKA_STATE_IDX.I],iob:e.displayIOB};}
    function initialise(i){
        index=Math.max(0,Math.min(levels.length-1,i));const l=levels[index];
        engine=makeEngine(l.bg,l.preload);trace=[sample(engine,0)];
        if(l.preload){const history=makeEngine(l.bg,false);history.totalSimMinutes=history.timeInMinutes=810;history.addRapidInsulin({units:2});const before=[];for(let m=0;m<90;m++){if(m>=60&&m%5===0)before.push(sample(history,m-90));history.step(1);}trace=before.concat(trace);}
        elapsed=score=0;running=false;speed=1;acted=!!l.scheduled;rescued=false;finished=false;selectedFood=null;comparison=null;dose=0.5;predicted='';scheduleStep=0;scheduledSelection='';combinedDose='';combinedTime='';events=[];
        $('level-number').textContent=`Bane ${index+1} af ${levels.length}`;$('level-title').textContent=l.title;$('story').textContent=l.story;$('task').textContent=l.task;levelSelect.value=index;
        $('previous').disabled=index===0;$('next').disabled=true;$('feedback').textContent='';$('feedback').className='';delete $('feedback').dataset.playtestComplete;
        $('time-controls').hidden=!!(l.timing||l.experiment);renderActions();update();if(l.timing)recalculateTiming(30);
    }
    function button(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>{if(typeof Tone!=='undefined')Tone.start().catch(()=>{});fn();};return b;}
    function finishSound(){if(typeof playLevelFanfare==='function')playLevelFanfare(2);}
    // Forklar kun den aktuelle lås; sidste bane har ingen efterfølger.
    function updateNextHint(){const l=levels[index];$('next-hint').textContent=finished||index===levels.length-1?'':l.experiment&&!acted?'Start sammenligningen, og tryk Færdig for at gå videre.':l.timing||l.experiment?'Tryk Færdig for at gå videre.':'Gennemfør hele forløbet for at åbne næste bane.';}
    function renderActions(){
        const l=levels[index], area=$('actions');area.replaceChildren();updateNextHint();
        if(finished){area.append(button('Prøv igen',()=>initialise(index)));if(index===4){const p=document.createElement('p');p.textContent='Sammenlign med en anden snack fra samme start:';area.append(p);l.food.filter(key=>key!==selectedFood).forEach(key=>area.append(button(names[key],()=>compareFood(key))));}if(l.fixture)area.append(button('Vis regnestykket',()=>showFixture(l.fixture)));return;}
        if(l.experiment){area.append(button('Start sammenligningen',()=>runExperiment(l.experiment)));return;}
        if(l.scheduled){
            const checkpoints=[30,60,210,240],labels=['Giv insulin (0,5 E)','Giv bananstykker','Giv insulin (0,5 E)','Giv bananstykker'];
            if(scheduleStep<4){const p=document.createElement('p');p.textContent=`${scheduleStep<2?'Første':'Anden'} snack · næste handling ved minut ${checkpoints[scheduleStep]}.`;area.append(p);
                if(elapsed>=checkpoints[scheduleStep]){
                    // Den synlige Giv-knap udfører netop denne ene handling.
                    // Tiden starter selv igen, men stopper ved næste planlagte valg.
                    area.append(button(labels[scheduleStep],()=>{const insulin=scheduleStep%2===0;if(insulin)engine.addRapidInsulin({units:0.5});else addFood(engine,'banan');events.push({minute:elapsed,label:insulin?'Insulin':'Snack'});scheduleStep++;$('feedback').textContent=`${insulin?'Insulin':'Bananstykker'} er givet. Tiden fortsætter.`;running=true;renderActions();update();}));
                }
            }
            return;
        }
        if(l.combined&&!acted){
            const dl=document.createElement('label');dl.textContent='Vælg forsøgsdosis';area.append(dl);
            [['2','2 E'],['2.5','2,5 E'],['3','3 E']].forEach(([value,label])=>{const b=button(label,()=>{combinedDose=value;$('feedback').textContent='';renderActions();});b.setAttribute('aria-pressed',String(combinedDose===value));area.append(b);});
            const tl=document.createElement('label');tl.textContent='Vælg insulintidspunkt';area.append(tl);
            [['30','30 min før'],['45','15 min før'],['60','Samtidig']].forEach(([value,label])=>{const b=button(label,()=>{combinedTime=value;$('feedback').textContent='';renderActions();});b.setAttribute('aria-pressed',String(combinedTime===value));area.append(b);});
            area.append(button('Bekræft forsøgsvalg',()=>{if(!combinedDose||!combinedTime){$('feedback').textContent='Vælg både dosis og tidspunkt til Eriks forsøg.';return;}events=[{minute:Number(combinedTime),label:'Insulin',dose:Number(combinedDose)},{minute:60,label:'Måltid',food:'havregryn'}];$('feedback').textContent='Forsøgsvalget er registreret. Følg forløbet på grafen.';acted=true;running=true;renderActions();update();}));return;
        }
        if((l.meal||l.fixture)&&!acted){const label=l.fixture==='isf'?'Vælg den forberedte dosis':'Vælg det faste måltid og dosis';area.append(button(label,()=>{scheduledSelection=label;renderActions();}));if(scheduledSelection){const p=document.createElement('p');p.textContent=l.fixture==='isf'?'Dosis er valgt. Bekræft for at give den.':'Måltid og dosis er valgt. Bekræft for at give dem.';area.append(p,button('Bekræft',()=>{if(l.fixture!=='isf')addFood(engine,'havregryn');engine.addRapidInsulin({units:l.fixture==='isf'?1:2.5});$('feedback').textContent='Handlingen er registreret. Følg forløbet på grafen.';acted=true;running=true;renderActions();update();}));}return;}
        if(l.timing){
            const label=document.createElement('label');label.htmlFor='timing';label.textContent='Insulinmarkør: 30 minutter før snacken';
            const slider=document.createElement('input');slider.type='range';slider.id='timing';slider.min=0;slider.max=120;slider.step=5;slider.value=30;
            slider.oninput=()=>{const n=Number(slider.value),delta=n-60;label.textContent=`Insulinmarkør: ${delta===0?'samtidig med snacken':Math.abs(delta)+' minutter '+(delta<0?'før':'efter')+' snacken'}`;recalculateTiming(n);};
            area.append(label,slider,button('Færdig',()=>{finished=true;finishSound();$('next').disabled=index===levels.length-1;renderActions();$('feedback').dataset.playtestComplete='1';$('feedback').textContent='Banen er slut. Vælg Næste bane for at fortsætte.';}));return;
        }
        if(!acted&&l.food){
            l.food.forEach(key=>area.append(button(names[key],()=>{selectedFood=key;renderActions();})));
            if(selectedFood){const p=document.createElement('p');p.textContent=`Valgt: ${names[selectedFood]}. Bekræft for at give portionen.`;area.append(p,button('Bekræft',()=>{addFood(engine,selectedFood);$('feedback').textContent='Handlingen er registreret. Følg forløbet på grafen.';acted=true;running=true;renderActions();update();}));}
        }
        if(!acted&&(l.dose||l.chooseDose)){
            if(l.chooseDose){const label=document.createElement('label');label.textContent=`Dosis: ${dose.toFixed(1)} E`;const slider=document.createElement('input');slider.type='range';slider.min=0.5;slider.max=1.5;slider.step=0.5;slider.value=dose;slider.oninput=()=>{dose=Number(slider.value);label.textContent=`Dosis: ${dose.toFixed(1)} E`;};
                const hint=document.createElement('label');hint.textContent='Vælg din forventning';area.append(label,slider,hint);
                ['Falder lidt','Falder mod målet','Falder langt'].forEach(value=>{const b=button(value,()=>{predicted=value;$('feedback').textContent='';renderActions();});b.setAttribute('aria-pressed',String(predicted===value));area.append(b);});
            } else {const p=document.createElement('p');p.textContent=`Forberedt dosis: ${l.dose.toFixed(1)} E`;area.append(p);}
            area.append(button('Bekræft dosis',()=>{if(l.chooseDose&&!predicted){$('feedback').textContent='Vælg først, hvad du forventer.';return;}engine.addRapidInsulin({units:l.dose||dose});$('feedback').textContent='Handlingen er registreret. Følg forløbet på grafen.';acted=true;running=true;renderActions();update();}));
        }
        if(acted&&l.rescue&&!rescued&&engine.trueBG<4.5)area.append(button(`Giv ${names[l.rescue].toLowerCase()}`,()=>{addFood(engine,l.rescue);rescued=true;renderActions();}));
    }
    function recalculateTiming(insulinMinute){
        const e=makeEngine(6),rows=[];let points=0;
        for(let m=0;m<=360;m++){if(m===insulinMinute)e.addRapidInsulin({units:0.5});if(m===60)addFood(e,'banan');if(m%5===0)rows.push(sample(e,m));if(m<360){e.step(1);points+=pointRate(e.trueBG)/60;}}
        trace=rows;score=points;draw();$('reading-label').textContent='Simulatorens blodsukker';$('reading-value').textContent=`${rows[0].bg.toFixed(1)} mmol/L`;$('second-reading').textContent='';$('iob').textContent='';$('legend').textContent='Blodsukker (blå) · Sukker fra maden (grøn) · Insulin i blodet (lilla)';$('score').textContent=`Point for hele forsøget: ${points.toFixed(1)}`;$('chart-note').textContent='Point gives løbende og er højest nær spillets mål på 6 mmol/L. Kurverne deler tidsakse; mad og insulin har hver sin relative skala.';
    }
    function compareFood(key){const e=makeEngine(levels[index].bg),rows=[];addFood(e,key);for(let m=0;m<=360;m++){if(m%5===0)rows.push(sample(e,m));if(m<360)e.step(1);}comparison=rows;$('legend').textContent=`${names[selectedFood]} (lys blå) · ${names[key]} (orange)`;$('chart-note').textContent='Begge modelkørsler starter samme sted og bruger samme tidsakse og skala.';draw();}
    // To modelkørsler har samme start, handlinger og tidsakse. I bane 13 er
    // insulinoptagelsens eksisterende stokastik den eneste tilsigtede forskel.
    function runExperiment(kind){
        const run=(key,seed)=>{const e=makeEngine(6,false,seed,kind==='variation'),rows=[];
            if(kind==='absorption')addFood(e,key,24);else{addFood(e,'banan');e.addRapidInsulin({units:0.5});}
            for(let m=0;m<=360;m++){if(m%5===0)rows.push(sample(e,m));if(m<360)e.step(1);}return rows;};
        trace=run(kind==='absorption'?'juice':'banan',7);comparison=run(kind==='absorption'?'havregryn':'banan',5);acted=true;updateNextHint();
        $('legend').textContent=kind==='absorption'?'Juice (blå) · Havregryn (orange)':'Modelkørsel 1 (blå) · Modelkørsel 2 (orange)';
        $('chart-note').textContent=kind==='absorption'?'Samme 24 g kulhydrat; begge optagelseskurver bruger samme tidsakse og skala i mmol/min.':'Samme handlinger og start; kun modellens insulinoptagelse varierer. Det er to mulige simulerede forløb.';
        $('score').textContent='';$('reading-label').textContent='Fiktivt modeleksempel';$('reading-value').textContent='To forløb';$('second-reading').textContent='';$('iob').textContent='';draw();
        const area=$('actions');area.replaceChildren(button('Færdig',()=>{finished=true;finishSound();$('feedback').dataset.playtestComplete='1';$('feedback').textContent='Sammenlign de to simulerede kurver.';$('next').disabled=index===levels.length-1;renderActions();}));
    }
    // Formlerne viser kun allerede gennemførte, låste modeldata; de modtager
    // aldrig personlige værdier og producerer ikke et forslag til en dosis.
    function showFixture(kind){
        const start=trace.find(row=>row.minute===0).bg,end=trace[trace.length-1].bg;
        const expression=kind==='icr'?`30 g ÷ 2,5 E = 12 g/E. Start ${start.toFixed(1)}, slut ${end.toFixed(1)} mmol/L.`:`(${start.toFixed(1)} − ${end.toFixed(1)}) mmol/L ÷ 1 E = ${(start-end).toFixed(1)} mmol/L pr. E.`;
        $('feedback').textContent=`Låst beregning fra Eriks gennemførte modelkørsel: ${expression} Det er et skøn for netop dette forsøg og ikke nødvendigvis modellens indstillede faktor; resultater varierer og er ikke en personlig doseringsregel.`;
    }
    function tick(){
        if(!running||finished||!acted)return;const l=levels[index];
        for(let n=0;n<speed&&elapsed<(l.duration||360);n++){
            if(l.scheduled&&scheduleStep<4&&elapsed>=[30,60,210,240][scheduleStep]){running=false;$('feedback').textContent='Tiden er på pause. Vælg den planlagte handling for at fortsætte.';renderActions();break;}
            for(const event of events){if(l.combined&&event.minute===elapsed&&!event.done){if(event.dose)engine.addRapidInsulin({units:event.dose});if(event.food)addFood(engine,event.food);event.done=true;}}
            engine.step(1);elapsed++;score+=pointRate(engine.trueBG)/60;if(elapsed%5===0)trace.push(sample(engine,elapsed));
        }
        if(l.rescue&&!rescued&&engine.trueBG<4.5){$('feedback').textContent=`Eriks blodsukker er lavt. Du kan give ham ${names[l.rescue].toLowerCase()}.`;renderActions();}
        if(elapsed>=(l.duration||360)){
            running=false;finished=true;finishSound();$('next').disabled=index===levels.length-1;renderActions();
            const sensor=l.cgm==='only',initial=trace.find(row=>row.minute===0),earlier=trace[Math.max(0,trace.length-7)];
            const value=sensor?engine.cgmBG:engine.trueBG,start=sensor?initial.cgm:initial.bg,old=sensor?earlier.cgm:earlier.bg;
            const trend=value<old-0.1?' I den sidste halve time faldt tallet stadig.':value>old+0.1?' I den sidste halve time steg tallet.':'';
            let comparisonFeedback='';
            if(l.cgm==='compare'){
                // Afgør resultatet ud fra de faktisk viste kurvepunkter.
                const firstBg=trace.find(p=>p.bg>=initial.bg+0.1),firstCgm=trace.find(p=>p.cgm>=initial.cgm+0.1);
                if(firstBg&&firstCgm&&firstBg.minute<firstCgm.minute)comparisonFeedback=' I dette forsøg steg blodsukkeret før sensorens tal. Sensoren kan halte efter, når blodsukkeret ændrer sig.';
                else comparisonFeedback=' Sammenlign kurverne: sensorens tal kan halte efter, når blodsukkeret ændrer sig.';
            }
            const ending=index===levels.length-1?'Du er nået til slutningen af læringsforløbet.':'Banen er slut.';
            $('feedback').className='result';$('feedback').dataset.playtestComplete='1';$('feedback').textContent=`${ending} ${sensor?'Sensorens tal':'Blodsukkeret'} gik fra ${start.toFixed(1)} til ${value.toFixed(1)} mmol/L.${trend}${comparisonFeedback} ${predicted?'Du forventede: '+predicted.toLowerCase()+'. ':''}Se hele forløbet og prøv eventuelt igen.`;
        }
        update();
    }
    function update(){const l=levels[index],s=sample(engine,elapsed),sensor=l.cgm==='only';
        $('reading-label').textContent=sensor?'Sensorens tal':'Simulatorens blodsukker';$('reading-value').textContent=`${(sensor?s.cgm:s.bg).toFixed(1)} mmol/L`;
        $('second-reading').textContent=l.cgm==='compare'?`CGM: ${s.cgm.toFixed(1)} mmol/L`:'';
        $('iob').textContent=l.preload?`IOB: ${s.iob.toFixed(1)} E · insulin fra tidligere doser, der stadig kan virke`:l.cob?`COB: ${engine.cob.toFixed(1)} g · kulhydrat tilbage til optagelse`:'';
        $('score').textContent=sensor&&!finished?'Point vises efter banen':`Point: ${score.toFixed(1)} · ${pointRate(s.bg).toFixed(1)} point/time`;
        $('legend').textContent=l.cgm==='compare'?'Blodsukker (lys blå) · CGM (gul)':sensor?'CGM (gul)':l.signal==='food'?'Blodsukker (lys blå) · Sukker fra maden (grøn)':l.signal==='insulin'?'Blodsukker (lys blå) · Insulin i blodet (lilla)':'Blodsukker (lys blå)';
        $('chart-note').textContent=l.signal==='food'?'Sukker fra maden: hvor hurtigt sukker fra maden kommer over i blodet. Kurven har sin egen relative skala.':l.signal==='insulin'?'Insulin i blodet: hvor meget insulin der er i Eriks blod. Kurven har sin egen relative skala.':l.cgm==='compare'?'Begge glukosekurver bruger samme tidsakse og skala.':sensor?'Kun sensorens tal vises i denne bane.':index===4?'Point optjenes over tid og er højest nær spillets mål på 6 mmol/L.':'Spillets målområde og point er en del af denne simulation.';
        $('pause').textContent=running?'Pause':'Start tiden';$('pause').disabled=!acted||finished||!!(l.scheduled&&scheduleStep<4&&elapsed>=[30,60,210,240][scheduleStep]);$('speed').textContent=`Hastighed: ${speed}×`;$('clock').textContent=!acted&&!l.timing&&!l.experiment?'Bekræft først handlingen for at starte tiden.':`${elapsed} / ${l.duration||360} simulerede minutter`;draw();
    }
    function draw(){const canvas=$('chart'),ctx=canvas.getContext('2d'),l=levels[index],w=canvas.width,h=canvas.height,left=65,right=w-25,top=25,bottom=h-45,duration=l.duration||360,start=l.preload?-30:0,span=duration-start;
        ctx.clearRect(0,0,w,h);ctx.fillStyle='#101c2b';ctx.fillRect(0,0,w,h);const absorption=l.experiment==='absorption'&&comparison;const vals=absorption?trace.map(p=>p.food).concat(comparison.map(p=>p.food)):trace.flatMap(p=>l.cgm==='only'?[p.cgm]:l.cgm==='compare'?[p.bg,p.cgm]:[p.bg]).concat(comparison?comparison.map(p=>p.bg):[]);let lo=absorption?0:Math.max(0,Math.floor(Math.min(...vals)-1)),hi=absorption?Math.max(.1,Math.max(...vals)*1.1):Math.max(lo+3,Math.ceil(Math.max(...vals)+1));
        ctx.font='16px system-ui';ctx.textAlign='right';for(let i=0;i<=4;i++){const y=top+(bottom-top)*i/4,v=hi-(hi-lo)*i/4;ctx.strokeStyle='#34485c';ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();ctx.fillStyle='#acc2d2';ctx.fillText(v.toFixed(1),left-8,y+5);}ctx.textAlign='center';for(let m=0;m<=duration;m+=60){const x=left+(right-left)*(m-start)/span;ctx.fillStyle='#acc2d2';ctx.fillText(String(m),x,bottom+25);}ctx.fillText('minutter',right-20,h-5);
        function line(key,color,min,max){ctx.strokeStyle=color;ctx.lineWidth=3;ctx.beginPath();trace.forEach((p,i)=>{const x=left+(right-left)*(p.minute-start)/span,y=bottom-(p[key]-min)/(max-min)*(bottom-top);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();
            // En enkelt måling har ingen linjelængde. Vis den som en prik,
            // så grafen allerede ved start afspejler det viste tal.
            if(trace.length===1){const p=trace[0],x=left+(right-left)*(p.minute-start)/span,y=bottom-(p[key]-min)/(max-min)*(bottom-top);ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();}}
        if(absorption)line('food','#7fd6ef',lo,hi);else if(l.cgm!=='only')line('bg','#7fd6ef',lo,hi);if(l.cgm)line('cgm','#ffd777',lo,hi);
        if(comparison){const original=trace;trace=comparison;line(absorption?'food':'bg','#ffad72',lo,hi);trace=original;}
        // Havregrynsportionen har større optagelseskurve end banansnacken.
        // Fast skala pr. øvelse undgår, at kurven hopper under afspilningen.
        const foodScale=l.meal?1.2:0.6;
        if(l.signal==='food'||l.signal==='both'){canvas.dataset.foodScale=String(foodScale);canvas.dataset.foodPeak=String(Math.max(...trace.map(p=>p.food)));line('food','#84dca0',0,foodScale);}else{delete canvas.dataset.foodScale;delete canvas.dataset.foodPeak;}
        if(l.signal==='insulin'||l.signal==='both')line('insulin','#c09df6',0,15);
        if(!l.timing&&acted&&!l.scheduled&&!l.combined){const x=left+(right-left)*(0-start)/span;ctx.strokeStyle='#ffffff88';ctx.setLineDash([6,6]);ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#fff';const label=l.experiment==='absorption'?'Mad':l.experiment==='variation'||l.meal||l.fixture==='icr'?'Mad + insulin':selectedFood?names[selectedFood]:'Insulin';canvas.dataset.actionLabel=label;ctx.textAlign='left';ctx.fillText(label,x+5,top+14);ctx.textAlign='center';}else delete canvas.dataset.actionLabel;
        if(l.timing){for(const [m,label] of [[60,'Snack'],[Number($('timing')?.value||30),'Insulin']]){const x=left+(right-left)*m/duration;ctx.strokeStyle='#ffffff88';ctx.setLineDash([6,6]);ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#fff';ctx.fillText(label,x,top+14);if(label==='Insulin'){ctx.fillStyle='#c09df6';ctx.beginPath();ctx.arc(x,top+32,8,0,Math.PI*2);ctx.fill();}}}
        if(l.scheduled||l.combined)for(const event of events.filter(e=>l.scheduled||e.done)){const x=left+(right-left)*(event.minute-start)/span;ctx.strokeStyle='#ffffff88';ctx.setLineDash([6,6]);ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#fff';ctx.fillText(event.label,x,top+14);}
    }
    // Markøren kan trækkes direkte på grafen. Den tilhørende slider bevares
    // som tastaturtilgængelig betjening og er altid synkroniseret med grafen.
    let draggingMarker=false;
    function moveMarker(event){
        const canvas=$('chart'),rect=canvas.getBoundingClientRect();
        const x=(event.clientX-rect.left)*canvas.width/rect.width;
        const slider=$('timing');if(!slider)return;
        slider.value=String(Math.max(0,Math.min(120,Math.round(((x-65)/(canvas.width-90)*360)/5)*5)));
        slider.dispatchEvent(new Event('input',{bubbles:true}));
    }
    $('chart').addEventListener('pointerdown',event=>{
        if(!levels[index].timing||finished)return;
        const canvas=$('chart'),rect=canvas.getBoundingClientRect();
        const x=(event.clientX-rect.left)*canvas.width/rect.width;
        const markerX=65+(canvas.width-90)*Number($('timing').value)/360;
        if(Math.abs(x-markerX)>24)return;
        draggingMarker=true;canvas.setPointerCapture(event.pointerId);moveMarker(event);
    });
    $('chart').addEventListener('pointermove',event=>{if(draggingMarker)moveMarker(event);});
    $('chart').addEventListener('pointerup',()=>{draggingMarker=false;});
    $('chart').addEventListener('pointercancel',()=>{draggingMarker=false;});
    $('pause').onclick=()=>{running=!running;if(levels[index].scheduled&&running)$('feedback').textContent='';update();};$('speed').onclick=()=>{speed=speed===1?5:speed===5?15:1;update();};$('previous').onclick=()=>initialise(index-1);$('next').onclick=()=>initialise(index+1);levelSelect.onchange=()=>initialise(Number(levelSelect.value));
    const startParam=new URLSearchParams(location.search).get('start');
    const startIndex=/^(?:[1-9]|1[0-6])$/.test(startParam||'')?Number(startParam)-1:0;
    initialise(startIndex);timer=setInterval(tick,80);
})();
