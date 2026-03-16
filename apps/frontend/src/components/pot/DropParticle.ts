import * as THREE from "three";
import { DROP_GEOMETRY } from "./PotGeometry";
import type { IArticle } from "@fillthepot/shared";

export interface DropData {
  mesh: THREE.Mesh;
  clickTarget: THREE.Mesh;
  articleId: string;
  article: IArticle;
  targetY: number;
  startY: number;
  progress: number;         // 0 → 1 (animation completion)
  isAnimating: boolean;
  bobOffset: number;        // random phase for idle bobbing
}

const CLICK_TARGET_GEO = new THREE.SphereGeometry(1.8, 8, 8); // larger invisible sphere

function easeOutBounce(t: number): number {
  if (t < 1 / 2.75) return 7.5625 * t * t;
  if (t < 2 / 2.75) { t -= 1.5 / 2.75; return 7.5625 * t * t + 0.75; }
  if (t < 2.5 / 2.75) { t -= 2.25 / 2.75; return 7.5625 * t * t + 0.9375; }
  t -= 2.625 / 2.75;
  return 7.5625 * t * t + 0.984375;
}

export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function createDrop(article: IArticle): DropData {
  const { x, z, size, color, y: targetY } = article.dropPosition;

  const material = new THREE.MeshPhongMaterial({
    color: new THREE.Color(color),
    emissive: new THREE.Color(color).multiplyScalar(0.15),
    transparent: true,
    opacity: 0.9,
    shininess: 100,
    specular: new THREE.Color(0xffffff),
  });

  const mesh = new THREE.Mesh(DROP_GEOMETRY, material);
  mesh.scale.setScalar(size);
  mesh.position.set(x, 4.0, z); // start above pot
  mesh.userData = { articleId: article._id, type: "drop" };

  // Invisible larger sphere for easier clicking
  const clickMaterial = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const clickTarget = new THREE.Mesh(CLICK_TARGET_GEO, clickMaterial);
  clickTarget.scale.setScalar(size);
  clickTarget.position.copy(mesh.position);
  clickTarget.userData = { articleId: article._id, type: "drop-target" };

  return {
    mesh,
    clickTarget,
    articleId: article._id,
    article,
    targetY,
    startY: 4.0,
    progress: 0,
    isAnimating: true,
    bobOffset: Math.random() * Math.PI * 2,
  };
}

export function updateDrop(drop: DropData, delta: number, elapsed: number): void {
  if (drop.isAnimating) {
    drop.progress = Math.min(drop.progress + delta * 1.2, 1);
    const easedY = drop.startY + easeOutBounce(drop.progress) * (drop.targetY - drop.startY);
    drop.mesh.position.y = easedY;
    drop.clickTarget.position.y = easedY;

    if (drop.progress >= 1) {
      drop.isAnimating = false;
    }
  } else {
    // Gentle idle bob
    const bob = Math.sin(elapsed * 1.5 + drop.bobOffset) * 0.012;
    drop.mesh.position.y = drop.targetY + bob;
    drop.clickTarget.position.y = drop.mesh.position.y;

    // Slow rotation
    drop.mesh.rotation.y += delta * 0.4;
  }
}
