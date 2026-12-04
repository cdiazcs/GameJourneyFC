// Navegador real + getUserMedia nativo con dispositivo SIMULADO de Chromium.
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const require=createRequire(new URL('../../../.ar-browser-tools/package.json',import.meta.url));
const {chromium}=require('playwright');
const args=process.argv.slice(2),option=(name,fallback)=>{const i=args.indexOf(name);return i<0?fallback:args[i+1];};
const base=option('--base','http://127.0.0.1:5187'),channel=option('--channel','chrome');
const output=path.resolve(option('--out',fileURLToPath(new URL('../../docs/ar-browser/before-dev',import.meta.url))));
await mkdir(output,{recursive:true});
const launchArgs=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'];
if(option('--camera',null))launchArgs.push('--use-file-for-fake-video-capture='+path.resolve(option('--camera')));
const browser=await chromium.launch({channel,headless:true,args:launchArgs});
const report={base,browser:browser.version(),playwright:require('playwright/package.json').version,
  simulatedCamera:true,physicalCamera:false,backendForcedForRegression:args.includes('--force-cpu')?'cpu':null,cases:[]};
try{
  for(const integrated of [false,true]){
    const name=integrated?'integrated':'standalone',record={name,console:[],pageErrors:[],failedRequests:[],responses:[]};
    const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await context.newPage();
    let stage='page-load';const logging=[];
    page.on('pageerror',error=>record.pageErrors.push({stage,message:error.message,stack:error.stack}));
    page.on('requestfailed',request=>record.failedRequests.push({stage,url:request.url(),error:request.failure()?.errorText}));
    page.on('response',response=>record.responses.push({stage,url:response.url(),status:response.status()}));
    page.on('console',message=>{
      const item={stage,type:message.type(),text:message.text(),location:message.location()};record.console.push(item);
      logging.push(Promise.all(message.args().map(arg=>arg.evaluate(value=>value instanceof Error?
        {name:value.name,message:value.message,stack:value.stack,cause:value.cause?.stack||value.cause?.message}:
        typeof value==='object'?JSON.parse(JSON.stringify(value)):String(value).slice(0,500)).catch(()=>null))).then(values=>{item.arguments=values;}));
    });
    await page.addInitScript(()=>{
      window.__arCameraStreams=[];window.__arCameraRequests=[];
      const getUserMedia=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia=async constraints=>{
        window.__arCameraRequests.push(constraints);
        const stream=await getUserMedia(constraints);window.__arCameraStreams.push(stream);return stream;
      };
    });
    try{
      await page.goto(base+(integrated?'/':'/ar.html'),{waitUntil:'networkidle',timeout:45000});
      if(integrated){
        await page.keyboard.press('v');await page.locator('.gjar-trigger').waitFor({state:'visible'});
        record.buttonBounds=await page.locator('.gjar-trigger').boundingBox();
      }
      if(args.includes('--force-cpu')){
        record.forcedBackend=await page.evaluate(async()=>{
          await import('https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image.prod.js');
          await import('https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image-three.prod.js');
          const tf=globalThis.MINDAR.IMAGE.tf;
          await tf.setBackend('cpu');await tf.ready();return tf.getBackend();
        });
      }
      stage='activate-AR';
      const selector=integrated?'.gjar-status':'#status';
      await page.evaluate(selector=>{
        window.__arStates=[];const node=document.querySelector(selector);
        const capture=()=>{const state=node.dataset.state;if(state&&window.__arStates.at(-1)?.state!==state)
          window.__arStates.push({state,text:node.textContent,time:performance.now()});};
        new MutationObserver(capture).observe(node,{attributes:true,childList:true,subtree:true});capture();
      },selector);
      await page.locator(integrated?'.gjar-trigger':'#start').click();
      await page.waitForFunction(selector=>{
        const node=document.querySelector(selector);
        return node?.dataset.state==='searching'||node?.dataset.state==='error'||node?.dataset.state==='camera-error'||node?.textContent.startsWith('Error:');
      },selector,{timeout:60000});
      record.status=await page.locator(selector).innerText();
      record.state=await page.locator(selector).getAttribute('data-state');
      record.scans=[];
      if(args.includes('--scan')&&!['error','camera-error'].includes(record.state)){
        const sequence=['facade-recognized','tracking-lost','room-recognized'];
        if(args.includes('--recover'))sequence.push('tracking-lost','facade-recognized','tracking-lost','room-recognized');
        let cursor=0;
        for(const [index,expected] of sequence.entries()){
          stage='scan-'+expected;
          await page.waitForFunction(({expected,cursor})=>window.__arStates.slice(cursor).some(event=>
            event.state===expected||['error','camera-error'].includes(event.state)),{expected,cursor},{timeout:45000});
          const found=await page.evaluate(({expected,cursor})=>{
            const index=window.__arStates.findIndex((event,index)=>index>=cursor&&(event.state===expected||['error','camera-error'].includes(event.state)));
            return {index,...window.__arStates[index]};
          },{expected,cursor});cursor=found.index+1;
          record.scans.push({expected,...found});
          if(!args.includes('--recover'))await page.screenshot({path:path.join(output,name+'-'+index+'-'+expected+'.png'),fullPage:true});
          if(['error','camera-error'].includes(found.state))break;
        }
        record.status=await page.locator(selector).innerText();record.state=await page.locator(selector).getAttribute('data-state');
      }
      record.details=await page.evaluate(integrated=>{
        const container=document.querySelector(integrated?'.gjar-viewport':'#container');
        return {secureContext:isSecureContext,threeRevision:window.__THREE__,tfVersion:window.MINDAR?.IMAGE?.tf?.version,tfBackend:window.MINDAR?.IMAGE?.tf?.getBackend(),
          cameraRequests:window.__arCameraRequests,tracks:window.__arCameraStreams.map(stream=>stream.getTracks().map(track=>({kind:track.kind,state:track.readyState}))),
          container:{width:container.clientWidth,height:container.clientHeight},
          videos:[...container.querySelectorAll('video')].map(video=>({width:video.videoWidth,height:video.videoHeight,readyState:video.readyState,paused:video.paused})),
          canvases:[...container.querySelectorAll('canvas')].map(canvas=>({width:canvas.width,height:canvas.height}))};
      },integrated);
      await page.screenshot({path:path.join(output,name+'.png'),fullPage:true});
      stage='close-AR';
      const stop=page.locator(integrated?'.gjar-close':'#stop');
      if(await stop.isEnabled())await stop.click();
      if(integrated)await page.locator('.gjar-dialog').waitFor({state:'hidden'});
      record.tracksAfterClose=await page.evaluate(()=>window.__arCameraStreams.map(stream=>stream.getTracks().map(track=>track.readyState)));
      await Promise.all(logging);
    }catch(error){record.testError={message:error.message,stack:error.stack};await Promise.all(logging);}
    finally{record.phaseHistory=await page.evaluate(()=>window.__arStates||[]).catch(()=>[]);report.cases.push(record);await context.close();}
    console.log(JSON.stringify({name:record.name,status:record.status,state:record.state,error:record.testError,
      stacks:record.console.filter(item=>item.type==='error').flatMap(item=>item.arguments||[]),scans:record.scans,details:record.details},null,2));
  }
}finally{await browser.close();await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');}
if(report.cases.some(item=>item.testError))process.exitCode=1;
