
import * as THREE from 'three';
import {academicMaterial} from './academic.js';
import {classroomFalloffBounds} from './classroom-lighting.js';
import {bounds} from './collision.js';

export function makeBuilding(data,scene){

    const materials={};

    // ==========================================
    // PALETA DE COLORES MEJORADA
    // ==========================================
    const palette={
        brick:0xd49a78,
        concrete:0xd8d5cc,
        floor:0x795044,
        stairs:0xaaa69d,
        wood:0xa77d50,
        metal:0x46515a,
        glass:0x75aabf,
        board:0x285f49,
        red:0xa94d47,
        grass:0x66864b,
        light:0xf5e8c8
    };

    // Parámetros artísticos de Phong, no mediciones físicas.
    const finish={
        brick:{specularStrength:0.05,shininess:8,uvTileSize:[2.4,1.2]},
        concrete:{specularStrength:0.08,shininess:12},
        floor:{specularStrength:0.12,shininess:24},
        stairs:{specularStrength:0.08,shininess:12},
        wood:{specularStrength:0.15,shininess:24},
        metal:{specularStrength:0.65,shininess:96},
        glass:{specularStrength:0.8,shininess:128},
        board:{specularStrength:0.08,shininess:16},
        red:{specularStrength:0.15,shininess:32},
        grass:{specularStrength:0.03,shininess:8},
        light:{specularStrength:0.15,shininess:32}
    };

    // Textura de ladrillo
    const tex=new THREE.TextureLoader().load(
        import.meta.env.BASE_URL+'textures/brick.jpg'
    );

    tex.colorSpace=THREE.SRGBColorSpace;
    tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
    tex.anisotropy=4;

    const classroomBounds=classroomFalloffBounds(data.floorHeight);
    for(const [name,color] of Object.entries(palette)){

        materials[name]=academicMaterial(
            color,
            name==='brick'?tex:null,
            name==='glass'?0.45:1,
            {...finish[name],classroomBounds}
        );
    }

    // ==========================================
    // GEOMETRÍAS
    // ==========================================
    function geometry(m){

        const g=new THREE.BufferGeometry();

        g.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(m.positions,3)
        );

        g.setAttribute(
            'normal',
            new THREE.Float32BufferAttribute(m.normals,3)
        );

        g.setAttribute(
            'uv',
            new THREE.Float32BufferAttribute(m.uvs,2)
        );

        g.setIndex(m.indices);

        return g;
    }

    const gs={
        cube:geometry(data.mesh),
        cylinder:geometry(data.cylinder)
    };

    // ==========================================
    // OBJETOS INSTANCIADOS
    // ==========================================
    for(const [name,mat] of Object.entries(materials)){

        for(const [primitive,g] of Object.entries(gs)){

            const list=data.objects.filter(
                o=>o.material===name &&
                (o.primitive||'cube')===primitive
            );

            if(!list.length)continue;

            const mesh=new THREE.InstancedMesh(
                g,
                mat,
                list.length
            );

            // Sombras
            mesh.castShadow=true;
            mesh.receiveShadow=true;

             mesh.frustumCulled = true;

            list.forEach((o,i)=>{
                mesh.setMatrixAt(
                    i,
                    new THREE.Matrix4().fromArray(o.matrix)
                );
            });

            mesh.instanceMatrix.needsUpdate=true;

            scene.add(mesh);
        }
    }

    // ==========================================
    // VEGETACIÓN
    // ==========================================
    const points=data.vegetation.flat(2);

    const plant=new THREE.BufferGeometry();

    plant.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(points,3)
    );

    const leaves=new THREE.LineSegments(
        plant,
        new THREE.LineBasicMaterial({
            color:0x548b43
        })
    );

    leaves.position.set(-16,.5,2);

    scene.add(leaves);

    // ==========================================
    // RÓTULOS
    // ==========================================
    for(const l of data.labels){

        const canvas=document.createElement('canvas');

        canvas.width=512;
        canvas.height=96;

        const c=canvas.getContext('2d');

        c.fillStyle='#eee9de';
        c.fillRect(0,0,512,96);

        c.fillStyle='#55352e';
        c.font='bold 25px sans-serif';

        c.textAlign='center';
        c.textBaseline='middle';

        c.fillText(l.text,256,48,490);

        const t=new THREE.CanvasTexture(canvas);

        t.colorSpace=THREE.SRGBColorSpace;

        const sp=new THREE.Sprite(
            new THREE.SpriteMaterial({
                map:t,
                depthTest:true
            })
        );

        sp.position.set(...l.position);

        sp.scale.set(1.9,.36,1);

        scene.add(sp);
    }

    // ==========================================
    // DATOS DEL ESCENARIO
    // ==========================================
    return {
        materials,

        solids:data.objects
            .filter(o=>o.solid)
            .map(bounds),

        surfaces:data.objects
            .filter(o=>o.walk)
            .map(bounds)
    };
}
