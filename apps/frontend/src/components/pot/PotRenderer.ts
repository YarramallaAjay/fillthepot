import * as THREE from "three";
import { OrbitControls } from "three-stdlib";
import {
  buildPotGeometry,
  buildPotBaseGeometry,
  buildRimGeometry,
  buildWaterGeometry,
} from "./PotGeometry";
import { createWaterMaterial } from "./WaterMaterial";
import { createDrop, updateDrop, type DropData } from "./DropParticle";
import type { IArticle } from "@fillthepot/shared";

export class PotRenderer {
  private canvas: HTMLCanvasElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private clock: THREE.Clock;

  private potMesh!: THREE.Mesh;
  private waterMesh!: THREE.Mesh;
  private waterMaterial!: THREE.ShaderMaterial;

  private drops = new Map<string, DropData>();
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private rafId = 0;

  private currentWaterLevel = 0;
  private targetWaterLevel = 0;

  // Pot interior constants — water fills from base to just below the neck
  private readonly POT_BASE_Y = -0.7;
  private readonly POT_WATER_MAX_Y = 1.08; // neck starts at profile y≈1.04
  private readonly POT_SCALE = 1.0;

  onDropClick?: (articleId: string) => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    this.scene = new THREE.Scene();
    this.scene.background = null; // transparent — let CSS handle background

    this.camera = new THREE.PerspectiveCamera(45, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
    this.camera.position.set(0, 1.2, 4.5);
    this.camera.lookAt(0, 0.5, 0);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    this.renderer.shadowMap.enabled = true;

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 2;
    this.controls.maxDistance = 9;
    this.controls.maxPolarAngle = Math.PI * 0.8;
    this.controls.target.set(0, 0.5, 0);

    this.clock = new THREE.Clock();

    this.buildScene();
    this.bindEvents();
    this.animate();
  }

  private buildScene(): void {
    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.4);
    this.scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xfff5e0, 1.3);
    sun.position.set(3, 5, 2);
    sun.castShadow = true;
    this.scene.add(sun);

    const potGlow = new THREE.PointLight(0x4fc3f7, 0.8, 4);
    potGlow.position.set(0, 0.4, 0);
    this.scene.add(potGlow);

    const rimLight = new THREE.DirectionalLight(0x9ecae1, 0.3);
    rimLight.position.set(-2, 3, -3);
    this.scene.add(rimLight);

    // Pot body
    const potGeo = buildPotGeometry();
    const potMat = new THREE.MeshPhongMaterial({
      color: new THREE.Color(0x8d6748),
      emissive: new THREE.Color(0x3b2414).multiplyScalar(0.3),
      shininess: 25,
      specular: new THREE.Color(0x4a3020),
    });
    this.potMesh = new THREE.Mesh(potGeo, potMat);
    this.potMesh.position.y = this.POT_BASE_Y;
    this.potMesh.castShadow = true;
    this.potMesh.receiveShadow = true;
    this.scene.add(this.potMesh);

    // Pot base
    const baseGeo = buildPotBaseGeometry();
    const baseMat = new THREE.MeshPhongMaterial({ color: 0x7a5c3e, shininess: 10 });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.set(0, this.POT_BASE_Y - 0.02, 0);
    this.scene.add(base);

    // Decorative rim — sits at the top of the neck (y=1.33 in profile)
    const rimGeo = buildRimGeometry();
    const rimMat = new THREE.MeshPhongMaterial({ color: 0x6b4c33, shininess: 40 });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.set(0, this.POT_BASE_Y + 1.33, 0);
    this.scene.add(rim);

    // Water surface — scale matches the interior belly (~0.75 radius)
    const waterGeo = buildWaterGeometry();
    this.waterMaterial = createWaterMaterial();
    this.waterMesh = new THREE.Mesh(waterGeo, this.waterMaterial);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.scale.set(0.62, 0.62, 1);
    this.waterMesh.renderOrder = 1;
    this.updateWaterPosition(0);
    this.scene.add(this.waterMesh);

    // Subtle ground plane
    const groundGeo = new THREE.CircleGeometry(3, 48);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x080810,
      roughness: 0.9,
      metalness: 0.1,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = this.POT_BASE_Y - 0.05;
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  private updateWaterPosition(level: number): void {
    const waterY = this.POT_BASE_Y + 0.12 + level * (this.POT_WATER_MAX_Y - 0.12);
    this.waterMesh.position.y = waterY;
    this.waterMesh.visible = level > 0.01;
  }

  addDrop(article: IArticle): void {
    if (this.drops.has(article._id)) return;
    const drop = createDrop(article);

    // Offset Y by pot base
    drop.mesh.position.y += this.POT_BASE_Y;
    const adjustedTarget = article.dropPosition.y + this.POT_BASE_Y;
    drop.targetY = Math.min(adjustedTarget, this.POT_BASE_Y + this.POT_WATER_MAX_Y - 0.1);

    this.scene.add(drop.mesh);
    this.scene.add(drop.clickTarget);
    this.drops.set(article._id, drop);
  }

  removeDrop(articleId: string): void {
    const drop = this.drops.get(articleId);
    if (!drop) return;
    this.scene.remove(drop.mesh);
    this.scene.remove(drop.clickTarget);
    drop.mesh.geometry.dispose();
    (drop.mesh.material as THREE.Material).dispose();
    this.drops.delete(articleId);
  }

  clearDrops(): void {
    for (const [id] of this.drops) this.removeDrop(id);
  }

  setWaterLevel(level: number): void {
    this.targetWaterLevel = Math.max(0, Math.min(1, level));
  }

  highlightDrop(articleId: string): void {
    for (const [id, drop] of this.drops) {
      const mat = drop.mesh.material as THREE.MeshPhongMaterial;
      if (id === articleId) {
        mat.emissiveIntensity = 0.6;
        mat.emissive.set(mat.color);
      } else {
        mat.emissiveIntensity = 0.15;
      }
    }
  }

  private animate(): void {
    this.rafId = requestAnimationFrame(() => this.animate());

    const delta = this.clock.getDelta();
    const elapsed = this.clock.elapsedTime;

    // Lerp water level
    this.currentWaterLevel += (this.targetWaterLevel - this.currentWaterLevel) * Math.min(delta * 1.5, 1);
    this.waterMaterial.uniforms.uFillLevel.value = this.currentWaterLevel;
    this.waterMaterial.uniforms.uTime.value = elapsed;
    this.updateWaterPosition(this.currentWaterLevel);

    // Update drops
    for (const [, drop] of this.drops) {
      updateDrop(drop, delta, elapsed);
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  private bindEvents(): void {
    this.canvas.addEventListener("click", this.handleClick);
    this.canvas.addEventListener("pointermove", this.handlePointerMove);
  }

  private handlePointerMove = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
  };

  private handleClick = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );

    this.raycaster.setFromCamera(this.pointer, this.camera);

    // Check click targets first (invisible larger spheres)
    const clickTargets = Array.from(this.drops.values()).map((d) => d.clickTarget);
    const hits = this.raycaster.intersectObjects(clickTargets);

    if (hits.length > 0) {
      const articleId = hits[0].object.userData.articleId as string;
      if (articleId && this.onDropClick) {
        this.onDropClick(articleId);
        this.highlightDrop(articleId);
      }
    }
  };

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.canvas.removeEventListener("click", this.handleClick);
    this.canvas.removeEventListener("pointermove", this.handlePointerMove);
    this.controls.dispose();
    this.renderer.dispose();
    this.clearDrops();
  }
}
