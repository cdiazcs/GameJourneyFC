// Tarea 5: Colisiones con paredes (AABB)
// Tarea 6: Subir y bajar escaleras (Vectores y física)

const GRAVITY = 9.8;
const STEP_HEIGHT = 0.26; // Altura máxima para subir un escalón automáticamente
const RADIUS = 0.24;      // Radio del jugador para colisiones
const PLAYER_HEIGHT = 1.65;
const JUMP_FORCE = 8.0; 

export function bounds(o) {
    const [x, y, z] = o.position;
    const [w, h, d] = o.size;
    return { 
        minX: x - w/2, maxX: x + w/2, 
        minY: y - h/2, maxY: y + h/2, 
        minZ: z - d/2, maxZ: z + d/2 
    };
}

export function overlaps(b, x, z, r = RADIUS) {
    return x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ;
}

export function supportAt(surfaces, x, z, y, step = STEP_HEIGHT) {
    let best = -Infinity;
    for (const b of surfaces) {
        if (overlaps(b, x, z) && b.maxY <= y + step + 1e-6) {
            best = Math.max(best, b.maxY);
        }
    }
    return best;
}

export function blocked(solids, x, z, y, r = RADIUS, h = PLAYER_HEIGHT) {
    return solids.some(b => 
        overlaps(b, x, z, r) && 
        y + h > b.minY + 0.025 && 
        y + 0.04 < b.maxY
    );
}

export function movePlayer(p, dx, dz, dt, solids, surfaces, jump = false) {
    // 1. Movimiento Horizontal (AABB y deslizamiento)
    // Evaluamos X y Z por separado para permitir que el jugador se deslice por las paredes
    const moves = [[dx, 0], [0, dz]];
    
    for (const [mx, mz] of moves) {
        const targetX = p.x + mx;
        const targetZ = p.z + mz;
        
        // Buscamos si hay suelo en la nueva posición
        const floorY = supportAt(surfaces, targetX, targetZ, p.y);
        // Si el suelo está dentro del rango de paso, el jugador sube.
        const targetY = floorY >= p.y - STEP_HEIGHT ? floorY : p.y;
        
        // Si no hay pared bloqueando, nos movemos
        if (!blocked(solids, targetX, targetZ, targetY)) {
            p.x = targetX;
            p.z = targetZ;
            p.y = targetY;
        }
    }

    // 2. Física Vertical (Vectores y Gravedad)
    const floorY = supportAt(surfaces, p.x, p.z, p.y);

    // Salto: Si estamos en el suelo (vy=0) y presionamos espacio
    if (jump && p.vy === 0) {
        p.vy = JUMP_FORCE; // Vector de impulso hacia arriba
    }

    // Si estamos en el suelo (o bajando un escalón)
    if (floorY >= p.y - STEP_HEIGHT && p.vy <= 0) {
        p.y = floorY;
        p.vy = 0;
    } else {
        // En el aire: aplicamos vector de gravedad
        p.vy -= GRAVITY * dt;
        p.y += p.vy * dt;
        
        // Colisión con el suelo al caer
        if (p.y <= floorY) {
            p.y = floorY;
            p.vy = 0;
        }
    }
}