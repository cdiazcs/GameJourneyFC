// Dependencias y reconocimiento reales; cámaras simuladas nativas de Chromium.
import {createRequire} from 'node:module';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(new URL('../../../.ar-browser-tools/package.json',import.meta.url));
const {chromium}=require('playwright');
const args=process.argv.slice(2),option=(name,fallback)=>{const i=args.indexOf(name);return i<0?fallback:args[i+1];};
const base=option('--base','http://127.0.0.1:5187'),stage=Number(option('--stage','1'));
const output=path.resolve(option('--out',`../docs/ar-sources/e${stage}`));await mkdir(output,{recursive:true});
const flags=['--use-fake-device-for-media-stream'];
if(stage<3)flags.push('--use-fake-ui-for-media-stream');
if(stage>=3)flags.push(args.includes('--reject-screen')?'--auto-reject-capture':'--auto-select-tab-capture-source-by-title=AR source capture fixture','--enable-usermedia-screen-capturing');
if(option('--camera',null))flags.push('--use-file-for-fake-video-capture='+path.resolve(option('--camera')));
const browser=await chromium.launch({channel:option('--channel','chrome'),headless:true,args:flags});
const report={stage,base,browser:browser.version(),physicalCamera:false,nativeSimulatedCamera:true,mobileEmulation:args.includes('--mobile'),localSelfSignedTLS:args.includes('--local-test-tls'),checks:[],pageErrors:[]};
const context=await browser.newContext({viewport:args.includes('--mobile')?{width:390,height:844}:{width:1280,height:1000},isMobile:args.includes('--mobile'),hasTouch:args.includes('--mobile'),permissions:['camera'],ignoreHTTPSErrors:args.includes('--local-test-tls')}),page=await context.newPage();
page.on('pageerror',error=>report.pageErrors.push({message:error.message,stack:error.stack}));
const status=()=>page.locator('.gjar-status');
const waitState=state=>page.waitForFunction(state=>document.querySelector('.gjar-status')?.dataset.state===state,state,{timeout:60000});
const remember=()=>page.locator('.gjar-viewport video').evaluate(video=>{
  window.__inputTestTracks||=[];window.__inputTestTracks.push(...video.srcObject.getTracks());
  return {width:video.videoWidth,height:video.videoHeight,settings:video.srcObject.getVideoTracks()[0].getSettings()};
});
const ended=()=>page.evaluate(()=>window.__inputTestTracks.every(track=>track.readyState==='ended'));
const ready=()=>page.waitForFunction(()=>document.querySelector('.gjar-status')?.dataset.state==='source-ready'&&!document.querySelector('.gjar-source-kind').disabled);
async function check(name,run){try{const details=await run();report.checks.push({name,passed:true,details});console.log('PASS '+name);}catch(error){report.checks.push({name,passed:false,error:error.stack,status:await status().innerText().catch(()=>null)});await page.screenshot({path:path.join(output,'failure.png'),fullPage:true}).catch(()=>{});console.error('FAIL '+name+': '+error.message);throw error;}}
try{
  await page.goto(base+'/',{waitUntil:'networkidle'});await page.keyboard.press('v');await page.locator('.gjar-trigger').click();await waitState('searching');
  await check('cámara original y selección nativa de deviceId',async()=>{
    const original=await remember();assert.ok(original.width>0);
    await page.waitForFunction(()=>document.querySelectorAll('.gjar-source-device option').length>1);
    const device=await page.locator('.gjar-source-device option').nth(1).getAttribute('value');
    // Las opciones creadas por JS exponen value como propiedad.
    const deviceId=device||await page.locator('.gjar-source-device option').nth(1).evaluate(node=>node.value);
    await page.locator('.gjar-source-kind').selectOption('device');await ready();assert.equal(await ended(),true);
    report.tensorBaseline=await page.evaluate(()=>window.MINDAR.IMAGE.tf.memory().numTensors);
    await page.locator('.gjar-source-device').selectOption(deviceId);await ready();
    await page.locator('.gjar-source-activate').click();await waitState('searching');
    const selected=await remember();assert.equal(selected.settings.deviceId,deviceId);
    assert.equal(await page.locator('.gjar-viewport video').count(),1);
    return {original,selected,virtualHardwareTested:false};
  });
  if(stage>=2&&!args.includes('--screen-only')){
    await check('fotografías locales: reconocimiento real independiente del nombre',async()=>{
      const results=[];
      for(const [photo,expected] of [['fachada.jpg','facade-recognized'],['salon_r.jpg','room-recognized']]){
        await page.locator('.gjar-source-kind').selectOption('image');await ready();assert.equal(await ended(),true);
        const buffer=await readFile(new URL('../public/targets/'+photo,import.meta.url));
        await page.locator('.gjar-source-file').setInputFiles({name:'sin-identidad.jpeg',mimeType:'image/jpeg',buffer});await ready();
        await page.locator('.gjar-source-activate').click();await waitState(expected);
        const video=await remember();results.push({photo,uploadedName:'sin-identidad.jpeg',state:await status().getAttribute('data-state'),video});
        await page.screenshot({path:path.join(output,expected+'.png'),fullPage:true});
      }
      return results;
    });
    if(stage>=4)await check('PNG y WebP reconocidos mediante sus píxeles',async()=>{
      const results=[];
      for(const type of ['image/png','image/webp']){
        const data=await page.evaluate(async({base,type})=>{
          const image=new Image();image.src=base+'/targets/salon_r.jpg';await image.decode();
          const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
          canvas.getContext('2d').drawImage(image,0,0);return canvas.toDataURL(type,.95).split(',')[1];
        },{base,type});
        await page.locator('.gjar-source-file').setInputFiles({name:'imagen-local',mimeType:type,buffer:Buffer.from(data,'base64')});await ready();
        await page.locator('.gjar-source-activate').click();await waitState('room-recognized');await remember();
        results.push({type,state:await status().getAttribute('data-state')});
      }
      return results;
    });
    await check('imagen ajena llamada salon_r.jpg no reconoce targets',async()=>{
      const png=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;const ctx=canvas.getContext('2d');ctx.fillStyle='#eee';ctx.fillRect(0,0,640,480);return canvas.toDataURL('image/png').split(',')[1];});
      await page.locator('.gjar-source-file').setInputFiles({name:'salon_r.jpg',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await ready();assert.equal(await ended(),true);
      await page.evaluate(()=>{window.__photoRecognition=[];const node=document.querySelector('.gjar-status');new MutationObserver(()=>{if(node.dataset.state.endsWith('recognized'))window.__photoRecognition.push(node.dataset.state);}).observe(node,{attributes:true});});
      await page.locator('.gjar-source-activate').click();await waitState('searching');await remember();await page.waitForTimeout(4000);
      assert.deepEqual(await page.evaluate(()=>window.__photoRecognition),[]);assert.equal(await status().getAttribute('data-state'),'searching');
      return {uploadedName:'salon_r.jpg',actualContent:'PNG uniforme, ajeno a los targets',recognized:[]};
    });
    await check('archivo dañado rechazado y regreso a cámara original',async()=>{
      await page.locator('.gjar-source-file').setInputFiles({name:'fachada.jpg',mimeType:'image/jpeg',buffer:Buffer.from('invalid image bytes')});await ready();
      await page.locator('.gjar-source-activate').click();await page.locator('.gjar-retry').waitFor();
      const message=await status().innerText();assert.match(message,/contenido|válida/);assert.equal(await ended(),true);
      await page.locator('.gjar-source-kind').selectOption('camera');await ready();await page.locator('.gjar-source-activate').click();await waitState('searching');
      return {message,recoveredCamera:await remember()};
    });
  }
  if(stage>=3&&!args.includes('--reject-screen')){
    await check('captura nativa de pestaña: targets reales, resolución y fin externo',async()=>{
      const fixture=await context.newPage();
      await fixture.goto(base+'/ar.html');
      await fixture.setContent(`<title>AR source capture fixture</title><style>body{margin:0;background:#777;display:grid;place-items:center;height:100vh}img{max-width:95vw;max-height:95vh}</style><img src="${base}/targets/fachada.jpg">`);
      await fixture.locator('img').waitFor();await page.bringToFront();
      await page.locator('.gjar-source-kind').selectOption('screen');await ready();assert.equal(await ended(),true);
      await page.locator('.gjar-source-activate').click();await waitState('facade-recognized');
      const original=await remember();
      await fixture.locator('img').evaluate((img,url)=>{img.src=url;},base+'/targets/salon_r.jpg');
      await waitState('room-recognized');
      await fixture.setViewportSize({width:900,height:700});await page.waitForTimeout(1500);
      const resized=await page.locator('.gjar-viewport video').evaluate(video=>({width:video.videoWidth,height:video.videoHeight}));
      assert.equal(resized.width,original.width);assert.equal(resized.height,original.height);
      await page.screenshot({path:path.join(output,'screen-room.png'),fullPage:true});
      await fixture.close();await page.locator('.gjar-retry').waitFor({timeout:15000});assert.equal(await ended(),true);
      const message=await status().innerText();
      await page.locator('.gjar-source-kind').selectOption('camera');await ready();await page.locator('.gjar-source-activate').click();await waitState('searching');
      return {capture:'getDisplayMedia nativo, pestaña de prueba seleccionada mediante flag Chromium',original,resized,message,recoveredCamera:await remember()};
    });
  }
  if(args.includes('--reject-screen'))await check('cancelación nativa de compartir pantalla y recuperación de cámara',async()=>{
    await page.locator('.gjar-source-kind').selectOption('screen');await ready();await page.locator('.gjar-source-activate').click();
    await page.locator('.gjar-retry').waitFor();assert.equal(await ended(),true);
    const message=await status().innerText();assert.match(message,/canceló|rechazó/);
    await page.locator('.gjar-source-kind').selectOption('camera');await ready();await page.locator('.gjar-source-activate').click();await waitState('searching');
    return {method:'Rechazo del selector nativo de Chromium mediante flag de prueba',message,camera:await remember()};
  });
  if(stage>=4&&!args.includes('--screen-only'))await check('ciclos fotografía/cámara, tensores y retorno al modo original',async()=>{
    const memory=[];
    const buffer=await readFile(new URL('../public/targets/salon_r.jpg',import.meta.url));
    for(let cycle=0;cycle<3;cycle++){
      await page.locator('.gjar-source-kind').selectOption('image');await ready();
      assert.equal(await ended(),true);memory.push(await page.evaluate(()=>window.MINDAR.IMAGE.tf.memory().numTensors));
      await page.locator('.gjar-source-file').setInputFiles({name:'cualquier-nombre.jpeg',mimeType:'image/jpeg',buffer});await ready();
      await page.locator('.gjar-source-activate').click();await waitState('room-recognized');await remember();
      await page.locator('.gjar-close').click();await page.locator('.gjar-dialog').waitFor({state:'hidden'});assert.equal(await ended(),true);
      await page.locator('.gjar-trigger').click();await waitState('searching');await remember();
      assert.equal(await page.locator('.gjar-source-kind').inputValue(),'camera');assert.equal(await page.locator('.gjar-source-file').inputValue(),'');
    }
    assert.ok(memory.every(value=>value===report.tensorBaseline),JSON.stringify({baseline:report.tensorBaseline,memory}));
    return {cycles:3,tensorBaseline:report.tensorBaseline,tensorsAfterCleanup:memory,defaultCameraRestored:true};
  });
  await page.locator('.gjar-close').click();await page.locator('.gjar-dialog').waitFor({state:'hidden'});
  assert.equal(await ended(),true);await page.keyboard.press('v');assert.equal(await page.locator('.gjar-trigger').isVisible(),false);
  report.finalMemory=await page.evaluate(()=>window.MINDAR.IMAGE.tf.memory());
  assert.equal(report.finalMemory.numTensors,report.tensorBaseline);
  assert.equal(report.pageErrors.length,0);
}finally{await context.close();await browser.close();await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');}
