import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { createComponents, type PartName } from './components';

const center = new THREE.Vector3(0.03438389673829079, 0.0013864435022696853, 0.005891906563192606);
const axes = [new THREE.Vector3(-0.8276304911185172, 0.5219207354967013, 0.2064618997042906), new THREE.Vector3(-0.10503811323395777, -0.5053721382357281, 0.8564846739220142), new THREE.Vector3(0.551357202672798, 0.6871664629139221, 0.473082960279904)];

export class GloveScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  private controls: OrbitControls;
  private model = new THREE.Group();
  private shell = new THREE.Group();
  private components = createComponents();
  private shellMaterials: THREE.MeshStandardMaterial[] = [];
  private timeline = gsap.timeline();
  private explosionTimeline = gsap.timeline();
  private pulseTimeline = gsap.timeline();
  private animationFrame = 0;
  private lastRender = performance.now();
  private sceneIndex = 0;
  private paused = false;
  private dragging = false;
  private interactive = false;
  private selected: PartName = 'flex';
  private markers: Record<string, HTMLElement> = {};
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private disposed = false;
  private failed = false;
  private visible = true;
  private partWorld = new THREE.Vector3();
  private point = new THREE.Vector3();
  private canvasSize = new THREE.Vector2();
  private observer: ResizeObserver;
  private environment: THREE.WebGLRenderTarget;
  private onVisibility = () => { this.visible = !document.hidden; this.syncRendering(); };
  private onReduced = (event: MediaQueryListEvent) => { this.reduced = event.matches; this.setScene(this.sceneIndex, true); };

  constructor(private host: HTMLElement, private onFailure: () => void) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 900 ? 1.5 : 2));
    this.renderer.setClearColor(0x06131c, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.35;
    this.host.appendChild(this.renderer.domElement);
    this.renderer.domElement.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      this.failed = true;
      this.syncRendering();
      this.onFailure();
    });
    this.camera.position.set(0, 0, 5.6);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 9;
    this.controls.enabled = false;
    this.controls.addEventListener('start', () => { this.dragging = true; this.timeline.kill(); });
    this.controls.addEventListener('end', () => { this.dragging = false; });
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.environment = pmrem.fromScene(room, 0.04);
    this.scene.environment = this.environment.texture;
    room.dispose();
    pmrem.dispose();
    this.scene.add(new THREE.AmbientLight('#6f9597', 0.8));
    const key = new THREE.DirectionalLight('#e5f3ec', 4.6);
    key.position.set(-3, 5, 6);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight('#58dacd', 6);
    rim.position.set(3, 1, -3);
    this.scene.add(rim);
    const fill = new THREE.DirectionalLight('#92b9e5', 2);
    fill.position.set(-4, -2, 1);
    this.scene.add(fill);
    this.model.scale.setScalar(3.25);
    this.model.add(this.shell, this.components.root);
    this.components.root.visible = false;
    this.shell.rotation.z = Math.PI;
    this.scene.add(this.model);
    document.querySelectorAll<HTMLElement>('[data-part]').forEach(marker => { this.markers[marker.dataset.part!] = marker; });
    this.addAtmosphere();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(this.host);
    document.addEventListener('visibilitychange', this.onVisibility);
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', this.onReduced);
    this.resize();
    this.loadModel();
    this.animate();
  }

  private addAtmosphere() {
    const ringMaterial = new THREE.MeshBasicMaterial({ color: '#3c9a91', transparent: true, opacity: 0.10 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.004, 6, 120), ringMaterial);
    ring.rotation.x = 1.25;
    ring.rotation.y = 0.15;
    ring.position.y = -1.45;
    this.scene.add(ring);
    const dots = new Float32Array(180 * 3);
    for (let i = 0; i < dots.length; i += 3) {
      dots[i] = Math.sin(i * 13.7) * 3.8;
      dots[i + 1] = Math.cos(i * 9.2) * 2.7;
      dots[i + 2] = Math.sin(i * 7.4) * 2 - 1.8;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(dots, 3));
    this.scene.add(new THREE.Points(geometry, new THREE.PointsMaterial({ color: '#75c7b4', size: 0.012, transparent: true, opacity: 0.24, sizeAttenuation: true })));
  }

  private async loadModel() {
    try {
      const gltf = await new GLTFLoader().loadAsync('/assets/glove-fast.glb');
      if (this.disposed) return;
      const alignment = new THREE.Matrix4().set(axes[0].x, axes[0].y, axes[0].z, -axes[0].dot(center), axes[1].x, axes[1].y, axes[1].z, -axes[1].dot(center), axes[2].x, axes[2].y, axes[2].z, -axes[2].dot(center), 0, 0, 0, 1);
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        const geometry = object.geometry.clone();
        geometry.applyMatrix4(object.matrixWorld);
        geometry.applyMatrix4(alignment);
        geometry.computeVertexNormals();
        const sourceMaterials = Array.isArray(object.material) ? object.material : [object.material];
        const materials = sourceMaterials.map(source => {
          const mat = source.clone() as THREE.MeshStandardMaterial;
          mat.side = THREE.DoubleSide;
          mat.transparent = true;
          mat.roughness = Math.max(mat.roughness, 0.47);
          mat.metalness = Math.min(mat.metalness, 0.3);
          this.shellMaterials.push(mat);
          return mat;
        });
        this.shell.add(new THREE.Mesh(geometry, Array.isArray(object.material) ? materials : materials[0]));
      });
      document.getElementById('model-loading')!.hidden = true;
      this.host.dataset.loaded = 'true';
      this.setScene(this.sceneIndex, true);
    } catch (error) {
      console.error('Glove model could not load', error);
      this.failed = true;
      this.onFailure();
    }
  }

  private resize() {
    const rect = this.host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.camera.aspect = rect.width / rect.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(rect.width, rect.height, false);
    this.canvasSize.set(rect.width, rect.height);
  }

  setScene(index: number, immediate = false) {
    this.sceneIndex = index;
    this.interactive = index === 2 || index === 3;
    this.controls.enabled = this.interactive && !this.failed;
    this.timeline.kill();
    this.explosionTimeline.kill();
    this.pulseTimeline.kill();
    this.timeline = gsap.timeline();
    const duration = immediate || this.reduced ? 0 : 1.5;
    const internal = index === 3;
    const mobile = innerWidth <= 900 && innerHeight > innerWidth;
    const scale = internal ? (mobile ? 2.05 : 2.85) : (mobile ? 2.6 : 3.25);
    this.timeline.to(this.model.scale, { x: scale, y: scale, z: scale, duration, ease: 'power3.inOut' }, 0);
    this.timeline.to(this.camera.position, { x: 0, y: 0, z: internal ? 6.35 : 5.6, duration, onUpdate: () => this.controls.update() }, 0);
    this.controls.target.set(0, internal ? -0.05 : 0, 0);
    this.timeline.to(this.model.position, { x: internal ? -0.12 : 0, y: internal ? -0.03 : 0.05, z: 0, duration }, 0);
    this.timeline.to(this.model.rotation, { x: internal ? -0.22 : -0.1, y: internal ? -0.62 : -0.36, z: internal ? -0.08 : -0.1, duration, ease: 'power3.inOut' }, 0);
    this.components.root.visible = internal;
    if (internal) {
      this.explode(true, immediate);
    } else {
      this.shell.position.set(0, 0, 0);
      this.shellMaterials.forEach(mat => { mat.opacity = 1; mat.depthWrite = true; });
    }
    if (immediate || this.reduced) this.timeline.progress(1);
    this.timeline.paused(this.paused);
    this.syncRendering();
  }

  explode(open: boolean, immediate = false) {
    if (this.sceneIndex !== 3 || this.failed) return;
    const duration = immediate || this.reduced ? 0 : 1.65;
    this.components.root.visible = true;
    this.explosionTimeline.kill();
    this.explosionTimeline = gsap.timeline();
    const at = immediate ? 0 : 0.1;
    this.explosionTimeline.to(this.shell.position, { x: open ? -0.06 : 0, y: open ? 0.03 : 0, z: open ? -0.22 : 0, duration, ease: 'power3.inOut' }, at);
    this.shellMaterials.forEach(mat => {
      mat.depthWrite = !open;
      this.explosionTimeline.to(mat, { opacity: open ? 0.15 : 1, duration: duration * 0.9 }, at);
    });
    this.components.layers.forEach((layer, i) => {
      const to = open ? layer.exploded : layer.home;
      this.explosionTimeline.to(layer.group.position, { x: to.x, y: to.y, z: to.z, duration, ease: 'back.out(1.05)' }, at + (immediate ? 0 : i * 0.14));
      this.explosionTimeline.to(layer.group.rotation, { x: open ? i * 0.04 : 0, y: open ? -0.07 * i : 0, z: open ? 0.03 * i : 0, duration }, at);
    });
    document.body.dataset.assembled = String(!open);
    if (immediate || this.reduced) this.explosionTimeline.progress(1);
    this.explosionTimeline.paused(this.paused);
  }

  selectPart(name: PartName) {
    this.selected = name;
    this.components.layers.forEach(layer => {
      this.markers[layer.name].dataset.selected = String(layer.name === name);
    });
    const layer = this.components.layers.find(part => part.name === name)!;
    this.pulseTimeline.kill();
    this.components.layers.forEach(part => part.group.scale.setScalar(1));
    this.pulseTimeline = gsap.timeline();
    this.pulseTimeline.to(layer.group.scale, { x: 1.14, y: 1.14, z: 1.14, duration: this.reduced ? 0 : 0.3, yoyo: true, repeat: 1 });
    this.pulseTimeline.paused(this.paused);
  }

  setView(view: 'front' | 'back' | 'side') {
    this.timeline.kill();
    this.timeline = gsap.timeline();
    const angle = view === 'back' ? Math.PI : view === 'side' ? Math.PI / 2 : -0.05;
    this.timeline.to(this.model.rotation, { x: 0, y: angle, z: 0, duration: this.reduced ? 0 : 1.1, ease: 'power3.inOut' });
    this.camera.position.set(0, 0, this.sceneIndex === 3 ? 6.35 : 5.6);
    this.controls.update();
    this.timeline.paused(this.paused);
  }

  zoom(direction: number) {
    const distance = this.camera.position.distanceTo(this.controls.target);
    const next = THREE.MathUtils.clamp(distance * (direction > 0 ? 0.82 : 1.22), this.controls.minDistance, this.controls.maxDistance);
    this.camera.position.sub(this.controls.target).normalize().multiplyScalar(next).add(this.controls.target);
    this.controls.update();
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    this.timeline.paused(paused);
    this.explosionTimeline.paused(paused);
    this.pulseTimeline.paused(paused);
  }

  private syncRendering() {
    const renderable = this.visible && !this.failed && this.sceneIndex !== 1 && this.sceneIndex !== 4;
    if (!renderable) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = 0;
    } else if (!this.animationFrame && !this.disposed) {
      this.lastRender = performance.now();
      this.animate();
    }
  }

  private animate = () => {
    if (this.disposed) return;
    this.animationFrame = requestAnimationFrame(this.animate);
    if (!this.visible || this.failed || this.sceneIndex === 1 || this.sceneIndex === 4) return;
    const now = performance.now();
    if (now - this.lastRender < 1000 / 45) return;
    const elapsed = (now - this.lastRender) / 1000;
    this.lastRender = now;
    if (!this.paused && !this.reduced && !this.dragging && !this.timeline.isActive()) {
      if (!this.interactive) this.model.rotation.y += Math.min(elapsed, 0.04) * 0.16;
      if (this.sceneIndex !== 3) this.model.position.y = 0.05 + Math.sin(now * 0.0006) * 0.045;
    }
    this.controls.update();
    if (this.sceneIndex === 3) this.updateMarkers();
    this.renderer.render(this.scene, this.camera);
  };

  private updateMarkers() {
    this.model.updateWorldMatrix(true, true);
    this.components.layers.forEach(layer => {
      this.partWorld.copy(layer.anchor);
      layer.group.localToWorld(this.partWorld);
      this.point.copy(this.partWorld).project(this.camera);
      const marker = this.markers[layer.name];
      const offsetX = layer.name === 'motion' || layer.name === 'battery' ? 38 : -56;
      const x = THREE.MathUtils.clamp((this.point.x * 0.5 + 0.5) * this.canvasSize.x + offsetX, 60, this.canvasSize.x - 65);
      const y = THREE.MathUtils.clamp((-this.point.y * 0.5 + 0.5) * this.canvasSize.y, 20, this.canvasSize.y - 30);
      marker.style.left = `${x}px`;
      marker.style.top = `${y}px`;
      marker.style.visibility = this.point.z < 1 ? 'visible' : 'hidden';
    });
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.animationFrame);
    this.timeline.kill();
    this.explosionTimeline.kill();
    this.pulseTimeline.kill();
    this.observer.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibility);
    matchMedia('(prefers-reduced-motion: reduce)').removeEventListener('change', this.onReduced);
    this.controls.dispose();
    this.environment.dispose();
    this.scene.traverse(object => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
        object.geometry.dispose();
        const mats = Array.isArray(object.material) ? object.material : [object.material];
        mats.forEach(mat => mat.dispose());
      }
    });
    this.renderer.dispose();
  }
}
