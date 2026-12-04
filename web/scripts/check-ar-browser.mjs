// Pruebas de integración en Chrome real. El dispositivo de cámara es simulado.
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(new URL('../../../.ar-browser-tools/package.json',import.meta.url));
const {chromium}=require('playwright');
const args=process.argv.slice(2),option=(name,fallback)=>{const i=args.indexOf(name);return i<0?fallback:args[i+1];};
const base=option('--base','http://127.0.0.1:5187'),output=path.resolve(option('--out','../docs/ar-browser/checks-dev'));
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});
const report={base,browser:browser.version(),simulatedCamera:true,physicalCamera:false,checks:[],errors:[]};
async function check(name,run){
  if(option('--only','')&&!name.includes(option('--only','')))return;
  try{const details=await run();report.checks.push({name,passed:true,details});console.log('PASS '+name);}
  catch(error){report.checks.push({name,passed:false,error:error.stack});console.error('FAIL '+name+': '+error.message);}
}
async function openPage(integrated,engine=browser){
  const context=await engine.newContext({viewport:{width:1280,height:800}}),page=await context.newPage();
  page.on('pageerror',error=>report.errors.push({message:error.message,stack:error.stack}));
  await page.addInitScript(()=>{
    window.__arProbe={streams:[],requests:0,maxLive:0,delay:false,pending:[],draws:0};
    const probe=window.__arProbe,native=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia=async constraints=>{
      probe.requests++;const stream=await native(constraints);probe.streams.push(stream);
      probe.maxLive=Math.max(probe.maxLive,probe.streams.filter(s=>s.getTracks().some(t=>t.readyState==='live')).length);
      if(probe.delay)await new Promise(resolve=>probe.pending.push(resolve));
      return stream;
    };
    for(const type of [WebGLRenderingContext,WebGL2RenderingContext]){
      const nativeDraw=type.prototype.drawElements;
      type.prototype.drawElements=function(...args){if(this.canvas.parentElement===document.body)probe.draws++;return nativeDraw.apply(this,args);};
    }
  });
  await page.goto(base+(integrated?'/':'/ar.html'),{waitUntil:'networkidle'});
  const trigger=integrated?'.gjar-trigger':'#start',stop=integrated?'.gjar-close':'#stop',status=integrated?'.gjar-status':'#status';
  if(integrated){assert.equal(await page.locator(trigger).isVisible(),false);await page.keyboard.press('v');await page.locator(trigger).waitFor();}
  return {context,page,trigger,stop,status};
}
const waitSearching=(page,status)=>page.waitForFunction(selector=>document.querySelector(selector)?.dataset.state==='searching',status,{timeout:60000});
const tracks=page=>page.evaluate(()=>window.__arProbe.streams.flatMap(s=>s.getTracks().map(t=>t.readyState)));
try{
  for(const integrated of [false,true]){
    await check((integrated?'integrated':'standalone')+' — 3 activaciones, cierre, cámara única y render del juego',async()=>{
      const f=await openPage(integrated),{page,context,trigger,stop,status}=f;
      try{
        for(let cycle=0;cycle<3;cycle++){
          if(integrated&&cycle===1){await page.keyboard.press('f');await page.keyboard.press('f');}
          else await page.locator(trigger).click();
          await waitSearching(page,status);
          assert.equal(await page.locator(integrated?'.gjar-viewport video':'#container video').count(),1);
          assert.equal((await tracks(page)).filter(state=>state==='live').length,1);
          if(integrated){
            assert.equal(await page.locator('.gjar-close').evaluate(node=>node===document.activeElement),true);
            const before=await page.evaluate(()=>window.__arProbe.draws);
            await page.keyboard.press('w');await page.waitForTimeout(250);
            assert.equal(await page.evaluate(()=>window.__arProbe.draws),before,'El juego no debe renderizar mientras AR está abierto');
          }
          await page.locator(stop).click();
          if(integrated)await page.locator('.gjar-dialog').waitFor({state:'hidden'});
          assert.ok((await tracks(page)).every(state=>state==='ended'));
          if(integrated){
            const before=await page.evaluate(()=>window.__arProbe.draws);
            await page.waitForFunction(before=>window.__arProbe.draws>before,before);
          }
        }
        const details=await page.evaluate(()=>({requests:window.__arProbe.requests,maxLive:window.__arProbe.maxLive}));
        assert.equal(details.requests,3);assert.equal(details.maxLive,1);
        if(integrated){await page.keyboard.press('v');assert.equal(await page.locator(trigger).isVisible(),false);}
        return {...details,tracks:await tracks(page)};
      }finally{await context.close();}
    });
  }
  await check('integrated — cierre durante entrega pendiente del permiso y concesión tardía',async()=>{
    const {page,context,trigger}=await openPage(true);
    try{
      await page.evaluate(()=>{window.__arProbe.delay=true;});await page.locator(trigger).click();
      await page.waitForFunction(()=>window.__arProbe.pending.length===1);
      await page.keyboard.press('Escape');await page.locator('.gjar-dialog').waitFor({state:'hidden'});
      assert.equal(await page.locator('.gjar-trigger').getAttribute('aria-busy'),'false');
      await page.evaluate(()=>{window.__arProbe.delay=false;window.__arProbe.pending.shift()();});
      await page.waitForFunction(()=>window.__arProbe.streams.every(s=>s.getTracks().every(t=>t.readyState==='ended')));
      await page.locator(trigger).click();await waitSearching(page,'.gjar-status');await page.locator('.gjar-close').click();
      await page.locator('.gjar-dialog').waitFor({state:'hidden'});
      return {method:'Entrega del stream nativo retenida por el test; no representa el diálogo físico del sistema',tracks:await tracks(page)};
    }finally{await context.close();}
  });
  await check('standalone — WebGL no disponible falla antes de solicitar cámara',async()=>{
    const engine=await chromium.launch({channel:'chrome',headless:true,args:['--disable-webgl','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
    const {page,context,trigger}=await openPage(false,engine);
    try{
      await page.locator(trigger).click();
      await page.waitForFunction(()=>document.querySelector('#status')?.textContent.includes('Error'));
      const message=await page.locator('#status').innerText();assert.match(message,/WebGL/);
      assert.equal(await page.evaluate(()=>window.__arProbe.requests),0);return {message,tracks:await tracks(page)};
    }finally{await context.close();await engine.close();}
  });
  await check('integrated — error real HTTP de targets, diagnóstico y reintento',async()=>{
    const {page,context,trigger}=await openPage(true);let reject=true;
    const consoleErrors=[];page.on('console',message=>{if(message.type()==='error')consoleErrors.push(message.text());});
    try{
      await page.route('**/targets/targets.mind',route=>reject?route.fulfill({status:503,body:'AR test: target unavailable'}):route.continue());
      await page.locator(trigger).click();
      await page.locator('.gjar-retry').waitFor();
      assert.equal(await page.evaluate(()=>window.__arProbe.requests),0);
      reject=false;await page.locator('.gjar-retry').click();await waitSearching(page,'.gjar-status');
      await page.locator('.gjar-close').click();await page.locator('.gjar-dialog').waitFor({state:'hidden'});
      assert.ok((await tracks(page)).every(state=>state==='ended'));return {consoleErrors,tracks:await tracks(page)};
    }finally{await context.close();}
  });
  await check('integrated — permiso rechazado por Chrome y reintento con permiso concedido',async()=>{
    // fake-ui fuerza la concesión e ignora el permiso: este caso NO usa esa opción.
    const engine=await chromium.launch({channel:'chrome',headless:true,args:['--use-fake-device-for-media-stream']});
    const {page,context,trigger}=await openPage(true,engine);
    try{
      const cdp=await context.newCDPSession(page);
      const {targetInfo}=await cdp.send('Target.getTargetInfo'),browserContextId=targetInfo.browserContextId;
      await cdp.send('Browser.setPermission',{permission:{name:'camera'},setting:'denied',origin:base,browserContextId});
      await page.locator(trigger).click();await page.locator('.gjar-retry').waitFor();
      assert.equal(await page.locator('.gjar-status').getAttribute('data-state'),'camera-error');
      const message=await page.locator('.gjar-status').innerText();assert.match(message,/denegado/);
      assert.deepEqual(await tracks(page),[]);
      await cdp.send('Browser.setPermission',{permission:{name:'camera'},setting:'granted',origin:base,browserContextId});
      await page.locator('.gjar-retry').click();await waitSearching(page,'.gjar-status');
      await page.locator('.gjar-close').click();await page.locator('.gjar-dialog').waitFor({state:'hidden'});
      return {method:'Permiso camera de Chrome controlado por CDP; cámara simulada',message,tracks:await tracks(page)};
    }finally{await context.close();await engine.close();}
  });
  await check('integrated — botón dentro de pantalla y separado de HUD/minimapa/ayuda',async()=>{
    const {page,context}=await openPage(true),layouts=[];
    try{
      for(const [width,height] of [[1280,800],[1024,768],[768,1024],[390,844],[360,640],[320,480],[844,390]]){
        await page.setViewportSize({width,height});await page.waitForTimeout(150);
        const bounds=await page.locator('.gjar-trigger').boundingBox();
        const obstacles=await page.locator('#hud,#help,#minimap').evaluateAll(nodes=>nodes.map(node=>({id:node.id,...node.getBoundingClientRect().toJSON()})));
        const overlaps=obstacles.filter(o=>bounds.x<o.right&&bounds.x+bounds.width>o.left&&bounds.y<o.bottom&&bounds.y+bounds.height>o.top).map(o=>o.id);
        const inViewport=bounds.x>=8&&bounds.y>=8&&bounds.x+bounds.width<=width-8&&bounds.y+bounds.height<=height-8;
        layouts.push({width,height,bounds,overlaps,inViewport});
        await page.screenshot({path:path.join(output,`button-${width}x${height}.png`)});
      }
      await writeFile(path.join(output,'layouts.json'),JSON.stringify(layouts,null,2)+'\n');
      assert.ok(layouts.every(layout=>layout.inViewport&&!layout.overlaps.length),JSON.stringify(layouts.filter(l=>!l.inViewport||l.overlaps.length)));
      return layouts;
    }finally{await context.close();}
  });
}finally{
  await browser.close();await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');
}
assert.equal(report.errors.length,0,'No deben existir excepciones sin manejar');
assert.ok(report.checks.every(check=>check.passed),'Revisar report.json');
