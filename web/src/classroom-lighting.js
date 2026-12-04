import {Vector4} from 'three';
import {DEFAULT_AMBIENT} from './graphics-settings.js';

const CLASSROOM_AMBIENT = 0.60;

export function classroomAmbientGain(ambient) {
    if (ambient === 0) return 0;
    return Math.min(CLASSROOM_AMBIENT / DEFAULT_AMBIENT, 1 / ambient) - 1;
}

export function classroomFalloffBounds(floorHeight) {
    const floor = 3 * floorHeight;
    const roof = floor + floorHeight;
    const slab = 0.24;
    const facade = 0.22;
    const halfPartition = 0.10;

    // p4_corridors(): tres franjas de aulas, separadas de los pasillos.
    // Cada Vector4 delimita entrada, zona de refuerzo completo y salida.
    return {
        x: [
            new Vector4(-17.50, -17.50 + facade, -11.80 - halfPartition, -11.80 + halfPartition),
            new Vector4(6.30, 6.30 + facade, 12.00 - halfPartition, 12.00 + halfPartition),
            new Vector4(14.40 - halfPartition, 14.40 + halfPartition, 20.10 - facade, 20.10),
        ],
        y: new Vector4(floor - slab, floor, roof - slab, roof),
        z: new Vector4(-24.80, -24.80 + facade, -3.80 - facade / 2, -3.80 + facade / 2),
    };
}
