import * as THREE from "three";

/**
 * Builds a traditional clay pot (matka) using LatheGeometry.
 * Profile: narrow rounded base → bulging belly → narrowing shoulder → neck → flared rim.
 * LatheGeometry rotates the 2D profile 360° around the Y axis.
 */
export function buildPotGeometry(): THREE.LatheGeometry {
  // Vector2(radius, height) — carefully tuned for a clay pot silhouette
  const points = [
    new THREE.Vector2(0.08, 0.00),  // very narrow rounded base
    new THREE.Vector2(0.18, 0.06),  // base curve begins
    new THREE.Vector2(0.38, 0.16),  // lower belly expanding
    new THREE.Vector2(0.62, 0.32),  // mid belly
    new THREE.Vector2(0.80, 0.52),  // widest belly point
    new THREE.Vector2(0.82, 0.66),  // belly top (still wide)
    new THREE.Vector2(0.72, 0.80),  // shoulder starts narrowing
    new THREE.Vector2(0.52, 0.94),  // shoulder taper
    new THREE.Vector2(0.38, 1.04),  // neck (noticeably narrow)
    new THREE.Vector2(0.36, 1.12),  // neck mid
    new THREE.Vector2(0.42, 1.20),  // rim starts flaring
    new THREE.Vector2(0.50, 1.28),  // rim flare out
    new THREE.Vector2(0.52, 1.33),  // rim outer edge
    new THREE.Vector2(0.48, 1.37),  // rim top (slight inward curl)
  ];
  return new THREE.LatheGeometry(points, 80); // 80 segments for smoothness
}

export function buildPotBaseGeometry(): THREE.CylinderGeometry {
  // Small disc cap for the very bottom
  return new THREE.CylinderGeometry(0.09, 0.09, 0.03, 32);
}

export function buildRimGeometry(): THREE.TorusGeometry {
  // Decorative rim ring that sits at the top of the neck
  return new THREE.TorusGeometry(0.50, 0.028, 12, 80);
}

/** Water surface plane at a given fill level inside the pot */
export function buildWaterGeometry(): THREE.PlaneGeometry {
  // We scale this dynamically in PotRenderer
  return new THREE.PlaneGeometry(1.6, 1.6, 32, 32);
}

/** Shared drop geometry — spheres for individual articles */
export const DROP_GEOMETRY = new THREE.SphereGeometry(1, 16, 12);
