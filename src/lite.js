import * as THREE from 'three';

// Phones and tablets: lighter shading so scrolling stays smooth. Decided once, at load.
export const LITE = matchMedia('(max-width:860px), (pointer:coarse)').matches;

// clearcoat and sheen are what make MeshPhysicalMaterial expensive; phones get the standard material instead
const PHYS_ONLY = ['clearcoat', 'clearcoatRoughness', 'sheen', 'sheenColor', 'sheenRoughness', 'transmission', 'thickness', 'ior'];
export function phys(params) {
  if (!LITE) return new THREE.MeshPhysicalMaterial(params);
  const p = { ...params };
  PHYS_ONLY.forEach((k) => delete p[k]);
  return new THREE.MeshStandardMaterial(p);
}
