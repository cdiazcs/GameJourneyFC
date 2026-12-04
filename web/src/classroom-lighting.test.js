import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Matrix4, Vector3} from 'three';
import {classroomAmbientGain, classroomFalloffBounds} from './classroom-lighting.js';
import {DEFAULT_AMBIENT} from './graphics-settings.js';

const model = JSON.parse(readFileSync(new URL('../public/generated/building.json', import.meta.url)));
const epsilon = 1e-6;

test('el refuerzo equivale a 0.60 con el valor por defecto y sigue el control ambiental', () => {
    const intensity = ambient => ambient * (1 + classroomAmbientGain(ambient));
    assert.ok(Math.abs(intensity(DEFAULT_AMBIENT) - 0.60) < epsilon);
    assert.ok(Math.abs(intensity(0.30) - 0.40) < epsilon);
    assert.equal(classroomAmbientGain(0), 0);
    assert.equal(intensity(0), 0);
    assert.equal(intensity(0.90), 1);
    assert.equal(classroomAmbientGain(1), 0);
});

test('las nueve pizarras del cuarto piso quedan en las franjas de refuerzo completo', () => {
    const {x, y, z} = classroomFalloffBounds(model.floorHeight);
    const boards = model.objects.filter(object =>
        object.material === 'grass' && object.position[1] > 3 * model.floorHeight
    );
    assert.equal(boards.length, 9);

    const inFullRange = (p, axis) => p >= axis.y - epsilon && p <= axis.z + epsilon;
    const centers = boards.map(board => new Vector3().applyMatrix4(new Matrix4().fromArray(board.matrix)));
    for (const xRange of x) {
        assert.equal(centers.filter(p => inFullRange(p.x, xRange)).length, 3);
    }
    for (const center of centers) {
        assert.ok(inFullRange(center.y, y) && inFullRange(center.z, z));
    }
});

test('los límites dejan fuera los pasillos, el ala abierta y la cara superior del techo', () => {
    const {x, y, z} = classroomFalloffBounds(model.floorHeight);
    for (const outsideX of [-18, -10.60, 13.20, 21]) {
        assert.ok(x.every(axis => outsideX < axis.x || outsideX > axis.w));
    }
    assert.ok(y.x > 2 * model.floorHeight);
    assert.ok(Math.abs(y.w - 4 * model.floorHeight) < epsilon);
    assert.ok(z.w < 0);
    for (const axis of [...x, y, z]) {
        assert.ok(axis.x < axis.y && axis.y < axis.z && axis.z < axis.w);
    }
});
