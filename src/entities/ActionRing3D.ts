import * as THREE from 'three';

const SEGMENTS = 24;

/**
 * Snappy 3D radial action ring around the player's feet that fills smoothly (0..100%)
 * whenever picking up crates, restocking shelves, scanning at Checkout, serving Drive-Thru,
 * or funding an Unlock Pad! Zero per-frame geometry allocation.
 */
export class ActionRing3D {
  public readonly group = new THREE.Group();
  private readonly trackRing: THREE.Mesh;
  private readonly segmentMeshes: THREE.Mesh[] = [];
  private readonly segMat: THREE.MeshBasicMaterial;
  private pulseTime = 0;

  constructor() {
    this.trackRing = new THREE.Mesh(
      new THREE.RingGeometry(0.76, 1.0, 32),
      new THREE.MeshBasicMaterial({
        color: 0x0f172a,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.trackRing.rotation.x = -Math.PI / 2;
    this.trackRing.position.y = 0.045;
    this.group.add(this.trackRing);

    this.segMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const sliceAngle = (Math.PI * 2) / SEGMENTS;
    for (let i = 0; i < SEGMENTS; i++) {
      const geo = new THREE.RingGeometry(0.78, 0.98, 2, 1, i * sliceAngle, sliceAngle * 0.92);
      const seg = new THREE.Mesh(geo, this.segMat);
      seg.rotation.x = -Math.PI / 2;
      seg.position.y = 0.055;
      seg.visible = false;
      this.group.add(seg);
      this.segmentMeshes.push(seg);
    }

    this.group.visible = false;
  }

  public update(
    x: number,
    z: number,
    active: boolean,
    progress01: number,
    accentColor: number,
    dt: number,
  ): void {
    this.group.visible = active;
    if (!active) return;

    this.pulseTime += dt;
    this.group.position.set(x, 0, z);
    this.segMat.color.setHex(accentColor);

    const clamped = Math.max(0.05, Math.min(1, progress01));
    const litCount = Math.max(1, Math.round(clamped * SEGMENTS));
    for (let i = 0; i < SEGMENTS; i++) {
      this.segmentMeshes[i].visible = i < litCount;
    }

    const s = 1 + Math.sin(this.pulseTime * 10) * 0.045;
    this.group.scale.set(s, 1, s);
  }
}
