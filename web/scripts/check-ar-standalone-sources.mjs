import {createRequire} from 'node:module';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const require=createRequire(new URL('../../../.ar-browser-tools/package.json',import.meta.url));
const {chromium}=require('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});
const report={physicalCamera:false,nativeSimulatedCamera:true,checks:[]};
try{
  const page=await browser.newPage();await page.goto('http://127.0.0.1:5187/ar.html');
  const wait=state=>page.waitForFunction(state=>document.querySelector('#status').dataset.state===state,state,{timeout:60000});
  await page.locator('#start').click();await wait('searching');
  await page.locator('#container video').evaluate(video=>{window.__standaloneTracks=[...video.srcObject.getTracks()];});
  await page.locator('#stop').click();await page.locator('#start:enabled').waitFor();
  assert.equal(await page.evaluate(()=>window.__standaloneTracks.every(track=>track.readyState==='ended')),true);
  report.checks.push({name:'Cámara original independiente y cierre',passed:true});
  await page.locator('.gjar-source-kind').selectOption('image');
  await page.locator('#start:enabled').waitFor();
  const buffer=await readFile(new URL('../public/targets/salon_r.jpg',import.meta.url));
  await page.locator('.gjar-source-file').setInputFiles({name:'foto-sin-nombre.jpeg',mimeType:'image/jpeg',buffer});
  await page.locator('#start:enabled').waitFor();await page.locator('#start').click();await wait('room-recognized');
  await page.locator('#container video').evaluate(video=>window.__standaloneTracks.push(...video.srcObject.getTracks()));
  await page.locator('#stop').click();await page.locator('#start:enabled').waitFor();
  assert.equal(await page.evaluate(()=>window.__standaloneTracks.every(track=>track.readyState==='ended')),true);
  const tensors=await page.evaluate(()=>window.MINDAR.IMAGE.tf.memory().numTensors);assert.equal(tensors,0);
  report.checks.push({name:'Foto local independiente: salón reconocido y recursos liberados',passed:true,tensorsAfterStop:tensors});
  console.log(JSON.stringify(report));
}finally{await browser.close();await mkdir('../docs/ar-sources',{recursive:true});await writeFile('../docs/ar-sources/standalone.json',JSON.stringify(report,null,2)+'\n');}
