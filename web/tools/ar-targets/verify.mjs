import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {directory,sha256,originals,inspect} from './common.mjs';

const buffer=await readFile(new URL('targets.mind',directory));
const manifest=JSON.parse(await readFile(new URL('targets.manifest.json',directory),'utf8'));
assert.equal(manifest.mindarVersion,'1.2.5');assert.equal(manifest.formatVersion,2);
assert.equal(sha256(buffer),manifest.sha256);assert.equal(buffer.byteLength,manifest.bytes);
assert.deepEqual(inspect(buffer,await originals()),manifest.targets);
console.log('targets.mind verificado con CompilerBase de MindAR 1.2.5, SHA-256 y ambos JPEG originales en orden.');
console.log('Esto verifica el archivo; la captura de cámara y el seguimiento WebGL requieren navegador.');
