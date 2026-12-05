import * as THREE from 'three';

let sharedGradientMap: THREE.DataTexture | null = null;
let sharedOutlineMat: THREE.MeshBasicMaterial | null = null;

/**
 * Crisp 4-band cel-shading ramp for expressive character & pickup silhouettes.
 */
export function getToonGradientMap(): THREE.DataTexture {
  if (!sharedGradientMap) {
    const tones = new Uint8Array([98, 156, 216, 255]);
    sharedGradientMap = new THREE.DataTexture(tones, tones.length, 1, THREE.RedFormat);
    sharedGradientMap.minFilter = THREE.NearestFilter;
    sharedGradientMap.magFilter = THREE.NearestFilter;
    sharedGradientMap.generateMipmaps = false;
    sharedGradientMap.needsUpdate = true;
  }
  return sharedGradientMap;
}

export function getInkOutlineMaterial(): THREE.MeshBasicMaterial {
  if (!sharedOutlineMat) {
    sharedOutlineMat = new THREE.MeshBasicMaterial({
      color: 0x162033,
      side: THREE.BackSide,
    });
  }
  return sharedOutlineMat;
}

export interface ToonMatOptions {
  map?: THREE.Texture;
  emissive?: number;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  uncached?: boolean;
}

const toonMatCache = new Map<string, THREE.MeshToonMaterial>();
const pbrMatCache = new Map<string, THREE.MeshStandardMaterial>();

export function toonMat(color: number, opts: ToonMatOptions = {}): THREE.MeshToonMaterial {
  const canCache = !opts.uncached && !opts.map && opts.emissive === undefined;
  const key = canCache
    ? `${color}|${opts.transparent ? 1 : 0}|${opts.opacity ?? 1}|${opts.side ?? THREE.FrontSide}`
    : '';
  if (canCache) {
    const cached = toonMatCache.get(key);
    if (cached) return cached;
  }

  const params: THREE.MeshToonMaterialParameters = {
    color,
    gradientMap: getToonGradientMap(),
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
  };
  if (opts.map) params.map = opts.map;
  if (opts.emissive !== undefined) {
    params.emissive = new THREE.Color(opts.emissive);
    params.emissiveIntensity = opts.emissiveIntensity ?? 0.35;
  }
  const mat = new THREE.MeshToonMaterial(params);
  if (canCache) toonMatCache.set(key, mat);
  return mat;
}

export interface StylizedPbrOptions {
  roughness?: number;
  metalness?: number;
  map?: THREE.Texture;
  bumpMap?: THREE.Texture;
  bumpScale?: number;
  emissive?: number;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  envMapIntensity?: number;
  uncached?: boolean;
}

/**
 * Stylized Commercial PBR material (Nintendo / Supercell diorama finish):
 * uses calibrated roughness/metalness + RoomEnvironment IBL reflections
 * and caches identical non-textured materials to keep WebGL draw state switches minimal.
 */
export function pbrMat(color: number, opts: StylizedPbrOptions = {}): THREE.MeshStandardMaterial {
  const canCache = !opts.uncached && !opts.map && !opts.bumpMap && opts.emissive === undefined;
  const rough = opts.roughness ?? 0.52;
  const metal = opts.metalness ?? 0.06;
  const transp = opts.transparent ?? false;
  const opacity = opts.opacity ?? 1;
  const side = opts.side ?? THREE.FrontSide;
  const env = opts.envMapIntensity ?? 0.85;

  const key = canCache ? `${color}|${rough}|${metal}|${transp ? 1 : 0}|${opacity}|${side}|${env}` : '';
  if (canCache) {
    const cached = pbrMatCache.get(key);
    if (cached) return cached;
  }

  const params: THREE.MeshStandardMaterialParameters = {
    color,
    roughness: rough,
    metalness: metal,
    transparent: transp,
    opacity,
    side,
    envMapIntensity: env,
  };
  if (opts.map) params.map = opts.map;
  if (opts.bumpMap) {
    params.bumpMap = opts.bumpMap;
    params.bumpScale = opts.bumpScale ?? 0.03;
  }
  if (opts.emissive !== undefined) {
    params.emissive = new THREE.Color(opts.emissive);
    params.emissiveIntensity = opts.emissiveIntensity ?? 0.35;
  }
  const mat = new THREE.MeshStandardMaterial(params);
  if (canCache) pbrMatCache.set(key, mat);
  return mat;
}

/**
 * Adds a subtle dark ink silhouette rim around hero 3D silhouettes
 * (characters, pets, pickups) for unmistakable figure-ground pop.
 */
export function addInkOutline(mesh: THREE.Mesh, scaleFactor = 1.06): THREE.Mesh {
  const outline = new THREE.Mesh(mesh.geometry, getInkOutlineMaterial());
  outline.scale.setScalar(scaleFactor);
  mesh.add(outline);
  return outline;
}
