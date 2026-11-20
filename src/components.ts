import * as THREE from 'three';

export type PartName = 'flex' | 'motion' | 'controller' | 'battery';
export interface ComponentLayer {
  name: PartName;
  group: THREE.Group;
  home: THREE.Vector3;
  exploded: THREE.Vector3;
  anchor: THREE.Vector3;
}

export const descriptions: Record<PartName, string> = {
  flex: 'تلتقط انحناء الأصابع، علشان الحركة تتحوّل إلى إشارة قابلة للقراءة.',
  motion: 'يتابع اتجاه اليد وحركتها. الإشارة مش أصابع بس؛ الحركة جزء من المعنى.',
  controller: 'يجمع قراءات الحسّاسات، ويطابقها بإشارات متدرّب عليها ضمن قاموس محدد.',
  battery: 'تمدّ الدائرة بالطاقة. موضعها وشكلها هنا توضيحيان للفكرة، مش مواصفات مصنّع.'
};

const material = (color: THREE.ColorRepresentation, metalness = 0.25, roughness = 0.4) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness });

function box(parent: THREE.Object3D, size: number[], position: number[], mat: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), mat);
  mesh.position.set(position[0], position[1], position[2]);
  parent.add(mesh);
  return mesh;
}

function route(parent: THREE.Object3D, points: number[][], mat: THREE.Material, radius = 0.003) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p as [number, number, number])));
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, radius, 6, false), mat));
}

export function createComponents(): { root: THREE.Group; layers: ComponentLayer[] } {
  const root = new THREE.Group();
  const gold = material('#d3ad69', 0.8, 0.25);
  const substrate = material('#172c35', 0.1, 0.65);
  const teal = material('#47d5cc', 0.4, 0.27);
  const board = material('#075b55', 0.35, 0.38);
  const chip = material('#121c24', 0.5, 0.35);
  const silver = material('#b2bfc4', 0.85, 0.25);
  const layers: ComponentLayer[] = [];
  const addLayer = (name: PartName, home: THREE.Vector3, exploded: THREE.Vector3, anchor: THREE.Vector3) => {
    const group = new THREE.Group();
    group.position.copy(home);
    root.add(group);
    layers.push({ name, group, home, exploded, anchor });
    return group;
  };

  const flex = addLayer('flex', new THREE.Vector3(0, 0, 0.08), new THREE.Vector3(-0.13, 0.17, 0.48), new THREE.Vector3(0.04, 0.34, 0.014));
  const fingers = [
    [-0.235, 0.07, 0.26, 0.2], [-0.125, 0.13, 0.34, 0.04],
    [0, 0.15, 0.36, -0.03], [0.13, 0.11, 0.32, -0.1], [0.255, -0.055, 0.22, -0.67]
  ];
  fingers.forEach(([x, y, length, angle]) => {
    const sensor = new THREE.Group();
    sensor.position.set(x, y, 0);
    sensor.rotation.z = angle;
    flex.add(sensor);
    box(sensor, [0.025, length, 0.009], [0, length / 2, 0], substrate);
    box(sensor, [0.011, length * 0.9, 0.003], [0, length / 2, 0.006], gold);
    for (let i = 0; i < 11; i++) {
      box(sensor, [0.021, 0.004, 0.003], [0, length * (0.1 + i * 0.075), 0.008], gold);
    }
    box(sensor, [0.029, 0.025, 0.015], [0, 0, 0.004], teal);
    route(flex, [[x, y, 0], [x * 0.9, 0.01, 0.015], [0.018, -0.22, 0.003]], gold, 0.002);
  });

  const motion = addLayer('motion', new THREE.Vector3(-0.01, -0.13, 0.09), new THREE.Vector3(0.24, 0.005, 0.6), new THREE.Vector3());
  box(motion, [0.085, 0.067, 0.015], [0, 0, 0], board);
  box(motion, [0.033, 0.032, 0.014], [0, 0, 0.015], chip);
  for (let i = 0; i < 5; i++) {
    box(motion, [0.007, 0.009, 0.006], [-0.029 + i * 0.0145, -0.026, 0.012], gold);
  }
  box(motion, [0.011, 0.012, 0.005], [0.027, 0.017, 0.012], silver);

  const controller = addLayer('controller', new THREE.Vector3(0.025, -0.33, 0.1), new THREE.Vector3(-0.16, -0.2, 0.77), new THREE.Vector3());
  box(controller, [0.22, 0.14, 0.02], [0, 0, 0], board);
  box(controller, [0.08, 0.068, 0.018], [-0.025, 0, 0.02], silver);
  box(controller, [0.043, 0.039, 0.012], [0.042, 0.012, 0.019], chip);
  box(controller, [0.027, 0.045, 0.024], [0.111, 0, 0.008], silver);
  for (let i = 0; i < 11; i++) {
    const x = -0.089 + i * 0.0178;
    box(controller, [0.009, 0.012, 0.008], [x, -0.061, 0.018], gold);
    box(controller, [0.009, 0.012, 0.008], [x, 0.061, 0.018], gold);
    route(controller, [[x, -0.047, 0.012], [x, -0.022, 0.012], [0.04, -0.008, 0.012]], gold, 0.0008);
  }
  const led = new THREE.MeshStandardMaterial({ color: '#6effd9', emissive: '#23b59a', emissiveIntensity: 1.3 });
  box(controller, [0.009, 0.007, 0.008], [0.065, -0.03, 0.021], led);

  const battery = addLayer('battery', new THREE.Vector3(0.025, -0.49, 0.075), new THREE.Vector3(0.16, -0.49, 0.54), new THREE.Vector3());
  box(battery, [0.20, 0.115, 0.046], [0, 0, 0], silver);
  box(battery, [0.185, 0.09, 0.003], [0, 0, 0.025], substrate);
  box(battery, [0.009, 0.095, 0.004], [-0.075, 0, 0.028], teal);
  route(battery, [[0.02, 0.06, 0.01], [0.06, 0.1, 0.06], [0.01, 0.14, 0.09]], material('#be6267'), 0.0025);
  route(battery, [[-0.02, 0.06, 0.01], [0.03, 0.1, 0.06], [-0.02, 0.14, 0.09]], chip, 0.0025);
  return { root, layers };
}
