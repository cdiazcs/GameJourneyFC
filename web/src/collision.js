
// Tarea 5: Colisiones con paredes (AABB)
// Tarea 6: Subir y bajar escaleras
// Física: gravedad y salto mejorado

const GRAVITY = 9.8;
const STEP_HEIGHT = 0.26;
const RADIUS = 0.24;
const PLAYER_HEIGHT = 1.65;

// Fuerza del salto
const JUMP_FORCE = 3.5;

export function bounds(o) {
    const [x, y, z] = o.position;
    const [w, h, d] = o.size;

    return {
        minX: x - w / 2,
        maxX: x + w / 2,

        minY: y - h / 2,
        maxY: y + h / 2,

        minZ: z - d / 2,
        maxZ: z + d / 2
    };
}

export function overlaps(b, x, z, r = RADIUS) {
    return (
        x + r > b.minX &&
        x - r < b.maxX &&
        z + r > b.minZ &&
        z - r < b.maxZ
    );
}

export function supportAt(surfaces, x, z, y, step = STEP_HEIGHT) {
    let best = -Infinity;

    for (const b of surfaces) {
        if (
            overlaps(b, x, z) &&
            b.maxY <= y + step + 1e-6
        ) {
            best = Math.max(best, b.maxY);
        }
    }

    return best;
}

export function blocked(
    solids,
    x,
    z,
    y,
    r = RADIUS,
    h = PLAYER_HEIGHT
) {
    return solids.some(b =>
        overlaps(b, x, z, r) &&
        y + h > b.minY + 0.025 &&
        y + 0.04 < b.maxY
    );
}

export function movePlayer(
    p,
    dx,
    dz,
    dt,
    solids,
    surfaces,
    jump = false
) {
    // ==========================================
    // 1. MOVIMIENTO HORIZONTAL
    // ==========================================

    const moves = [
        [dx, 0],
        [0, dz]
    ];

    for (const [mx, mz] of moves) {
        const targetX = p.x + mx;
        const targetZ = p.z + mz;

        const floorY = supportAt(
            surfaces,
            targetX,
            targetZ,
            p.y
        );

        let targetY = p.y;

        // Subir escalones solamente cuando no estamos saltando
        if (
            p.vy <= 0 &&
            floorY >= p.y - STEP_HEIGHT &&
            floorY !== -Infinity
        ) {
            targetY = floorY;
        }

        if (!blocked(solids, targetX, targetZ, targetY)) {
            p.x = targetX;
            p.z = targetZ;
            p.y = targetY;
        }
    }

    // ==========================================
    // 2. DETECTAR EL SUELO
    // ==========================================

    const floorY = supportAt(
        surfaces,
        p.x,
        p.z,
        p.y
    );

    const onGround =
        floorY !== -Infinity &&
        p.vy <= 0 &&
        Math.abs(p.y - floorY) <= STEP_HEIGHT;

    // ==========================================
    // 3. CONTROL DEL SALTO
    // ==========================================

    // El bloqueo se libera cuando se suelta espacio
    if (!jump) {
        p.jumpLocked = false;
    }

    // Saltar únicamente si estamos en el suelo
    // y no hemos utilizado ya esta pulsación
    if (
        jump &&
        onGround &&
        !p.jumpLocked
    ) {
        p.vy = JUMP_FORCE;
        p.jumpLocked = true;
    }

    // ==========================================
    // 4. GRAVEDAD Y MOVIMIENTO VERTICAL
    // ==========================================

    if (p.vy !== 0 || !onGround) {

        // Aplicar gravedad
        p.vy -= GRAVITY * dt;

        // Actualizar posición vertical
        p.y += p.vy * dt;

        // ======================================
        // 5. COLISIÓN AL ATERRIZAR
        // ======================================

        const landingFloor = supportAt(
            surfaces,
            p.x,
            p.z,
            p.y
        );

        if (
            landingFloor !== -Infinity &&
            p.vy <= 0 &&
            p.y <= landingFloor + STEP_HEIGHT
        ) {
            p.y = landingFloor;
            p.vy = 0;
        }

    } else if (onGround) {

        // Mantener al jugador apoyado en el suelo
        p.y = floorY;
        p.vy = 0;
    }
}
