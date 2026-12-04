import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createAROverlay} from './ar_overlay.js';

// Doble DOM mínimo. No representa un navegador ni prueba la capa modal nativa.
function documentDouble(){
  const doc={activeElement:null};
  class Node extends EventTarget{
    constructor(tag){super();this.tag=tag;this.children=[];this.dataset={};this.style={};this.hidden=false;this.open=false;}
    append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
    appendChild(node){this.append(node);return node;}
    setAttribute(name,value){this[name]=value;}
    focus(){doc.activeElement=this;}
    showModal(){this.open=true;}
    close(){this.open=false;}
    remove(){this.parent.children=this.parent.children.filter(node=>node!==this);this.parent=null;}
    get isConnected(){let node=this;while(node){if(node===doc.body)return true;node=node.parent;}return false;}
  }
  doc.createElement=tag=>new Node(tag);doc.body=new Node('body');
  const find=name=>{const search=node=>node.className===name?node:node.children.map(search).find(Boolean);return search(doc.body);};
  return {doc,find};
}
test('panel inicialmente oculto, botón por modo y ninguna cámara creada al montar',()=>{
  const {doc,find}=documentDouble(),overlay=createAROverlay({document:doc});
  assert.equal(find('gjar-trigger').hidden,true);assert.equal(find('gjar-dialog').open,false);
  assert.equal(overlay.container.children.length,0);overlay.setAvailable(true);assert.equal(find('gjar-trigger').hidden,false);
  overlay.setAvailable(false);assert.equal(find('gjar-trigger').hidden,true);overlay.destroy();assert.equal(doc.body.children.length,0);
});
test('cierre y cancelación se delegan al controlador; foco se restaura',()=>{
  const {doc,find}=documentDouble(),previous=doc.createElement('button');doc.body.appendChild(previous);previous.focus();
  const overlay=createAROverlay({document:doc});let closes=0;
  overlay.bind({activate(){},retry(){},close(){closes++;}});overlay.show();
  assert.equal(doc.activeElement,find('gjar-close'));const cancel=new Event('cancel',{cancelable:true});
  find('gjar-dialog').dispatchEvent(cancel);find('gjar-close').dispatchEvent(new Event('click'));
  assert.equal(cancel.defaultPrevented,true);assert.equal(closes,2);overlay.hide();assert.equal(doc.activeElement,previous);overlay.destroy();
});
test('comparte mensajes, permite reintentar y retira listeners al destruir',()=>{
  const {doc,find}=documentDouble(),overlay=createAROverlay({document:doc});let retries=0;
  overlay.bind({activate(){},close(){},retry(){retries++;}});overlay.show();
  overlay.setStatus({phase:'recognized',name:'Fachada'});assert.match(find('gjar-status').textContent,/Fachada reconocida/);
  overlay.setStatus({phase:'lost',name:'Fachada'});assert.equal(find('gjar-status').dataset.state,'tracking-lost');
  overlay.setStatus({phase:'error',error:new DOMException('denied','NotAllowedError')});assert.equal(find('gjar-status').dataset.state,'camera-error');
  overlay.setRetryVisible(true);assert.equal(find('gjar-retry').hidden,false);
  overlay.setClosing(true);assert.equal(find('gjar-close').disabled,true);overlay.setClosing(false);
  const retry=find('gjar-retry');retry.dispatchEvent(new Event('click'));overlay.destroy();retry.dispatchEvent(new Event('click'));assert.equal(retries,1);
});
test('los estilos se limitan a la raíz AR',()=>{
  const css=readFileSync(new URL('./ar_overlay.css',import.meta.url),'utf8');
  for(const match of css.matchAll(/([^{}]+)\{/g)){
    if(match[1].trim().startsWith('@'))continue;
    for(const selector of match[1].split(','))assert.ok(selector.trim().startsWith('.gjar-root '),selector);
  }
});
