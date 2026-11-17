// Desktop-gennemgang af de lokale begynderbaner med faktiske knaptryk.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const http = require('http');
(async () => {
    // Samme proces ejer server og browser, så loopback også virker i sandbox.
    const root=path.resolve(__dirname,'..');
    const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
    const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(data);});});
    // Port 8765 bruges allerede af den anden lokale test; vælg en fri port.
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const out=path.join(__dirname,'playwright','2026-11-17_beginner-preview');fs.mkdirSync(out,{recursive:true});
    const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});const page=await browser.newPage({viewport:{width:1280,height:800}});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const base=`http://127.0.0.1:${server.address().port}/beginner-preview.html`;
    await page.goto(base+'?playtest=1');
    assert.equal(await page.locator('#skip-level').isVisible(),false);assert.equal(await page.locator('#exit-preview').isVisible(),false);
    assert.equal(await page.locator('#next').isDisabled(),true);assert.match(await page.locator('#next-hint').innerText(),/hele forløbet/);
    await page.goto(base+'?playtest=1&start=9');
    const point=await page.locator('#chart').evaluate(canvas=>Array.from(canvas.getContext('2d').getImageData(65,220,1,1).data));
    assert(point[0]>200&&point[1]>150&&point[2]<160,'CGM-startprikken skal være synlig');
    assert.equal(await page.locator('#second-reading').innerText(),'');await page.goto(base);
    await page.getByRole('button',{name:'Bananstykker'}).click();await page.getByRole('button',{name:'Bekræft',exact:true}).click();
    await page.waitForTimeout(500);assert.match(await page.locator('#clock').innerText(),/[1-9]/);assert.match(await page.locator('#feedback').innerText(),/Handlingen er registreret/);
    await page.screenshot({path:path.join(out,'01-bane1.png')});
    for(let n=1;n<=9;n++){
        await page.locator('#level-select').selectOption(String(n-1));
        assert.match(await page.locator('#level-number').innerText(),new RegExp(`Bane ${n} af 16`,'i'));
        if(n===3){const box=await page.locator('#chart').boundingBox();const x=m=>box.x+box.width*(65+(1100-90)*m/360)/1100;await page.mouse.move(x(30),box.y+50);await page.mouse.down();await page.mouse.move(x(90),box.y+50,{steps:4});await page.mouse.up();assert.equal(await page.locator('#timing').inputValue(),'90');assert.match(await page.locator('#score').innerText(),/hele forsøget/);assert.match(await page.locator('#task').innerText(),/Grafen viser straks det nye forløb/);await page.screenshot({path:path.join(out,'03-markoer.png')});await page.getByRole('button',{name:'Færdig'}).click();assert.match(await page.locator('#feedback').innerText(),/Vælg Næste bane/);assert.equal(await page.locator('#next').isEnabled(),true);continue;}
        if([1,5,7,8,9].includes(n)){
            const choice=n===7?'Juice':'Bananstykker';await page.getByRole('button',{name:choice,exact:true}).click();await page.getByRole('button',{name:'Bekræft',exact:true}).click();
        }else{
            if([4,6].includes(n)){await page.getByRole('button',{name:'Bekræft dosis'}).click();assert.match(await page.locator('#feedback').innerText(),/Vælg først/);await page.getByRole('button',{name:'Falder mod målet'}).click();assert.equal(await page.locator('#feedback').innerText(),'');assert.equal(await page.getByRole('button',{name:'Falder mod målet'}).getAttribute('aria-pressed'),'true');await page.locator('#actions input[type=range]').fill('1');assert.match(await page.locator('#actions label').first().innerText(),/1\.0 E/);}
            await page.getByRole('button',{name:'Bekræft dosis'}).click();
            assert.match(await page.locator('#feedback').innerText(),/Handlingen er registreret/);
        }
        if(n===9){assert.match(await page.locator('#reading-label').innerText(),/Sensor/);assert.equal(await page.locator('#second-reading').innerText(),'');assert.match(await page.locator('#score').innerText(),/efter banen/);await page.screenshot({path:path.join(out,'09-cgm-alene.png')});}
        if(n===7)assert.equal(await page.locator('#chart').getAttribute('data-action-label'),'Juice');
        await page.getByRole('button',{name:'Hastighed: 1×'}).click();await page.getByRole('button',{name:'Hastighed: 5×'}).click();
        if(n===8){await page.waitForFunction(()=>parseInt(document.querySelector('#clock').textContent,10)>=45);await page.getByRole('button',{name:'Pause'}).click();await page.screenshot({path:path.join(out,'08-cgm-sammenligning.png')});await page.getByRole('button',{name:'Start tiden'}).click();}
        await page.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('Banen er slut'),null,{timeout:10000});
        assert.equal(await page.getByRole('button',{name:'Prøv igen'}).count(),1);
        if(n===2){const result=await page.locator('#feedback').innerText();assert.match(result,/fra 8\.0 til [0-9.]+ mmol\/L/);assert.doesNotMatch(result,/er næsten uændret/);}
        if(n===8)assert.match(await page.locator('#feedback').innerText(),/steg blodsukkeret før sensorens tal/);
        if(n===5){await page.getByRole('button',{name:'Slik',exact:true}).click();assert.match(await page.locator('#legend').innerText(),/Bananstykker.*Slik/);await page.evaluate(()=>window.scrollTo(0,0));const next=page.getByRole('button',{name:'Næste bane →'});assert.equal(await next.count(),1);const box=await next.boundingBox();assert(box&&box.x>=0&&box.y>=0&&box.x+box.width<=1280&&box.y+box.height<=800,'Næste bane skal være synlig i viewporten efter sammenligning');await page.screenshot({path:path.join(out,'05-sammenligning-naeste.png')});await next.focus();assert.equal(await next.evaluate(el=>document.activeElement===el),true);await page.keyboard.press('Enter');assert.match(await page.locator('#level-number').innerText(),/BANE 6 AF 16/i);}
    }
    await page.goto(base+'?playtest=1&start=10');assert.match(await page.locator('#level-number').innerText(),/10 AF 16/i);assert.equal(await page.locator('#next').isDisabled(),true);
    async function fast(){await page.getByRole('button',{name:'Hastighed: 1×'}).click();await page.getByRole('button',{name:'Hastighed: 5×'}).click();}
    async function finish(){await page.waitForFunction(()=>document.querySelector('#feedback').dataset.playtestComplete==='1',null,{timeout:12000});}
    for(let n=10;n<=16;n++){
        assert.match(await page.locator('#level-number').innerText(),new RegExp(`${n} AF 16`,'i'));
        if(n===10){assert.match(await page.locator('#clock').innerText(),/Bekræft først/);await page.getByRole('button',{name:'Vælg det faste måltid og dosis'}).click();assert.match(await page.locator('#actions').innerText(),/Bekræft for at give dem/);await page.getByRole('button',{name:'Bekræft',exact:true}).click();await fast();await page.waitForFunction(()=>parseInt(document.querySelector('#clock').textContent,10)>=90);await page.getByRole('button',{name:'Pause'}).click();assert.match(await page.locator('#iob').innerText(),/COB:/);const graph=page.locator('#chart');assert(Number(await graph.getAttribute('data-food-peak'))<Number(await graph.getAttribute('data-food-scale')));await page.screenshot({path:path.join(out,'10-hele-optagelseskurven.png')});await page.getByRole('button',{name:'Start tiden'}).click();}
        if(n===11){await fast();await page.getByRole('button',{name:'Start tiden'}).click();const choices=['Giv insulin (0,5 E)','Giv bananstykker','Giv insulin (0,5 E)','Giv bananstykker'],checkpoints=[30,60,210,240];for(let i=0;i<choices.length;i++){const action=page.getByRole('button',{name:choices[i],exact:true});await action.waitFor({state:'visible',timeout:12000});assert.equal(parseInt(await page.locator('#clock').innerText(),10),checkpoints[i]);assert.match(await page.locator('#feedback').innerText(),/på pause/);assert.equal(await page.getByRole('button',{name:'Start tiden'}).isDisabled(),true);await action.click();assert.match(await page.locator('#feedback').innerText(),/er givet\. Tiden fortsætter/);assert.equal(await page.getByRole('button',{name:'Pause',exact:true}).isEnabled(),true);} }
        if(n===12||n===13){await page.getByRole('button',{name:'Start sammenligningen'}).click();assert.match(await page.locator('#chart-note').innerText(),n===12?/24 g/:/insulinoptagelse/);await page.screenshot({path:path.join(out,`${n}-sammenligning.png`)});await page.getByRole('button',{name:'Færdig'}).click();}
        if(n===14||n===15){await page.getByRole('button',{name:n===14?'Vælg det faste måltid og dosis':'Vælg den forberedte dosis'}).click();assert.match(await page.locator('#actions').innerText(),/Bekræft for at give/);await page.getByRole('button',{name:'Bekræft',exact:true}).click();await fast();}
        if(n===16){await page.getByRole('button',{name:'Bekræft forsøgsvalg'}).click();assert.match(await page.locator('#feedback').innerText(),/Vælg både/);await page.getByRole('button',{name:'2,5 E',exact:true}).click();await page.getByRole('button',{name:'15 min før',exact:true}).click();assert.equal(await page.getByRole('button',{name:'15 min før'}).getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#feedback').innerText(),'');await page.getByRole('button',{name:'Bekræft forsøgsvalg'}).click();await fast();}
        await finish();assert.equal(await page.getByRole('button',{name:'Prøv igen'}).count(),1);
        if(n===14||n===15){await page.getByRole('button',{name:'Vis regnestykket'}).click();assert.match(await page.locator('#feedback').innerText(),/netop dette forsøg/);assert.match(await page.locator('#feedback').innerText(),n===14?/30 g ÷ 2,5 E/:/÷ 1 E/);await page.screenshot({path:path.join(out,`${n}-resultat.png`)});}
        if(n<16){assert.equal(await page.locator('#next').isEnabled(),true);assert.equal(await page.locator('#next-hint').innerText(),'');await page.locator('#next').click();}
        else {assert.match(await page.locator('#feedback').innerText(),/^Du er nået til slutningen af læringsforløbet\./);assert.equal(await page.locator('#next').isDisabled(),true);}
    }
    for(const bad of ['0','17','10.0','-1','1x']){await page.goto(base+'?playtest=1&start='+bad);assert.match(await page.locator('#level-number').innerText(),/1 AF 16/i);}
    // Simulér en anden værtsadresse uden at gøre prototypen offentligt tilgængelig.
    await page.route('http://preview.invalid/**',async route=>{const file=path.join(root,new URL(route.request().url()).pathname.slice(1));try{await route.fulfill({status:200,contentType:types[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});}catch{await route.fulfill({status:404,body:''});}});
    await page.goto('http://preview.invalid/beginner-preview.html?start=10');assert.match(await page.locator('body').innerText(),/kun åbnes på denne computer/);
    assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'rapport.txt'),'Alle 16 baner gennemgået med brugerhandlinger; startparameter, progression, CGM-skjulning og låste modelberegninger kontrolleret. Ingen JavaScript-fejl.\n');
    await browser.close();server.close();console.log('OK: alle 16 previewbaner og målrettet start');
})().catch(error=>{console.error(error);process.exit(1);});
