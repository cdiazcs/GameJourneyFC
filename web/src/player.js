import * as THREE from 'three';

// Avatar procedural original: articulaciones jerárquicas y ciclo de marcha.
export function makePlayer(){
    const group = new THREE.Group(); 
    const cloth = new THREE.MeshStandardMaterial({color:0x273f64});
    const skin = new THREE.MeshStandardMaterial({color:0xc99069});
    const pants = new THREE.MeshStandardMaterial({color:0x263139});
    const bag = new THREE.MeshStandardMaterial({color:0xa14439});

    function part(parent,mat,size,pos){
        const m = new THREE.Mesh(new THREE.BoxGeometry(...size),mat);
        m.position.set(...pos);
        parent.add(m);
        return m;
    }

    // Construcción del cuerpo (Transformaciones jerárquicas)
    part(group,cloth,[.46,.56,.28],[0,1.03,0]); // Torso
    part(group,skin,[.27,.29,.27],[0,1.49,0]);  // Cabeza
    part(group,pants,[.29,.09,.29],[0,1.65,0]); // Pelo
    part(group,bag,[.39,.46,.17],[0,1.05,.22]); // Mochila

    const legs = [], arms = [];
    
    for(const side of [-1,1]){
        // Piernas
        const leg = new THREE.Group();
        leg.position.set(side*.12,.73,0);
        group.add(leg);
        part(leg,pants,[.18,.62,.21],[0,-.31,0]); // Muslo/Pierna
        part(leg,pants,[.20,.12,.31],[0,-.66,-.05]); // Zapato
        legs.push(leg);
        
        // Brazos
        const arm = new THREE.Group();
        arm.position.set(side*.31,1.22,0);
        group.add(arm);
        part(arm,cloth,[.15,.37,.17],[0,-.18,0]); // Manga
        part(arm,skin,[.13,.20,.15],[0,-.44,0]);  // Mano
        arms.push(arm);
    }

    return {
        group,
        // Tarea 2: Caminar, correr y reposo (Máquina de estados)
        animate(t, state) {
            let speedMult = 0;
            let amplitude = 0;

            if (state === 'run') {
                speedMult = 14; // Más rápido
                amplitude = 0.75; // Zancada más amplia
            } else if (state === 'walk') {
                speedMult = 9; 
                amplitude = 0.45; 
            } else {
                // Estado de reposo (Idle) - Animación de respiración sutil
                legs[0].rotation.x = THREE.MathUtils.lerp(legs[0].rotation.x, 0, 0.1);
                legs[1].rotation.x = THREE.MathUtils.lerp(legs[1].rotation.x, 0, 0.1);
                arms[0].rotation.x = THREE.MathUtils.lerp(arms[0].rotation.x, 0, 0.1);
                arms[1].rotation.x = THREE.MathUtils.lerp(arms[1].rotation.x, 0, 0.1);
                return;
            }

            // Animación de caminata/carrera
            const a = Math.sin(t * speedMult) * amplitude;
            legs[0].rotation.x = a;
            legs[1].rotation.x = -a;
            arms[0].rotation.x = -a;
            arms[1].rotation.x = a;
        }
    };
}