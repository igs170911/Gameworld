import * as THREE from 'three';

const WHITE = '#f1efe6';
const BLUE = '#2f6fd0';
const RED = '#c8201c';

function sole(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(0, -1.35);
  shape.bezierCurveTo(0.62, -1.35, 0.55, -0.5, 0.45, 0);
  shape.bezierCurveTo(0.5, 0.5, 0.72, 1.35, 0, 1.4);
  shape.bezierCurveTo(-0.72, 1.35, -0.5, 0.5, -0.45, 0);
  shape.bezierCurveTo(-0.55, -0.5, -0.62, -1.35, 0, -1.35);
  return shape;
}

const plain = (color: string): THREE.Material =>
  new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.25 });

/** 藍白拖：白鞋底、藍鞋面 */
export function slipper(name: string): THREE.Mesh {
  const flat = new THREE.ExtrudeGeometry(sole(), {
    depth: 0.16,
    bevelSize: 0.06,
    bevelThickness: 0.05,
    bevelSegments: 2,
  });
  flat.rotateX(-Math.PI / 2).translate(0, -0.1, 0);
  const mesh = new THREE.Mesh(flat, plain(WHITE));
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.52, 0, -0.45),
    new THREE.Vector3(0, 1.1, -0.4),
    new THREE.Vector3(0.52, 0, -0.45),
  );
  const strap = new THREE.TubeGeometry(curve, 10, 0.3, 6).scale(1, 0.75, 1);
  mesh.add(new THREE.Mesh(strap, plain(BLUE)));
  mesh.name = name;
  return mesh;
}

/** 一小串鞭炮：兩排紅紙筒 */
export function crackers(name: string): THREE.Mesh {
  const tube = new THREE.CylinderGeometry(0.11, 0.11, 0.62, 8);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6), plain('#d9b45a'));
  for (let i = 0; i < 12; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const roll = new THREE.Mesh(tube, plain(RED));
    roll.position.set(side * 0.2, 0.7 - Math.floor(i / 2) * 0.27, 0);
    roll.rotation.z = side * -0.9;
    mesh.add(roll);
  }
  mesh.name = name;
  return mesh;
}
