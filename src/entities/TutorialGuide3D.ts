import * as THREE from 'three';
import { addInkOutline, toonMat } from '../graphics/ToonMaterials';

/**
 * Live 3D Visual Onboarding Guide (CrazyGames / Poki First-30-Seconds Hook):
 * - Bobbing golden 3D sky arrow hovering directly over the current objective
 * - Pulsing target floor ring
 * - Animated glowing chevron trail streaming from the player directly toward the goal!
 */
export class TutorialGuide3D {
  public readonly group = new THREE.Group();
  private readonly arrowGroup = new THREE.Group();
  private readonly targetRing: THREE.Mesh;
  private readonly chevrons: THREE.Mesh[] = [];
  private elapsed = 0;

  constructor(scene: THREE.Scene) {
    // 1. Bobbing Golden 3D Overhead Arrow
    const goldMat = toonMat(0xfacc15, { emissive: 0xf59e0b, emissiveIntensity: 0.45 });
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.72, 0.32), goldMat);
    shaft.position.y = 0.6;
    addInkOutline(shaft, 1.09);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.72, 4), goldMat);
    head.rotation.x = Math.PI;
    head.rotation.y = Math.PI / 4;
    head.position.y = 0.0;
    addInkOutline(head, 1.08);

    this.arrowGroup.add(shaft, head);
    this.group.add(this.arrowGroup);

    // 2. Ground Target Halo Ring
    this.targetRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.32, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      }),
    );
    this.targetRing.rotation.x = -Math.PI / 2;
    this.targetRing.position.y = 0.05;
    this.group.add(this.targetRing);

    // 3. 6 Streaming Floor Chevron Arrows leading from Player -> Target
    const chevShape = new THREE.Shape();
    chevShape.moveTo(0, 0.34);
    chevShape.lineTo(0.32, -0.18);
    chevShape.lineTo(0.14, -0.26);
    chevShape.lineTo(0, 0.04);
    chevShape.lineTo(-0.14, -0.26);
    chevShape.lineTo(-0.32, -0.18);
    chevShape.closePath();

    const chevGeo = new THREE.ShapeGeometry(chevShape);
    for (let i = 0; i < 6; i++) {
      const mesh = new THREE.Mesh(
        chevGeo,
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.06;
      this.group.add(mesh);
      this.chevrons.push(mesh);
    }

    scene.add(this.group);
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    targetX: number,
    targetZ: number,
  ): void {
    if (!this.group.visible) return;
    this.elapsed += dt;

    // Position & animate bobbing sky arrow over target
    this.arrowGroup.position.set(targetX, 3.05 + Math.sin(this.elapsed * 5.2) * 0.34, targetZ);
    this.arrowGroup.rotation.y += dt * 2.4;

    this.targetRing.position.set(targetX, 0.05, targetZ);
    const pulse = 1 + Math.sin(this.elapsed * 5.2) * 0.14;
    this.targetRing.scale.setScalar(pulse);

    // Stream floor chevrons along straight guide path from player -> target
    const dx = targetX - playerX;
    const dz = targetZ - playerZ;
    const dist = Math.hypot(dx, dz);
    // Shape tip is at local +Y; after rotation.x = -PI/2 local +Y points along world -Z
    const angle = Math.atan2(dx, -dz);

    for (let i = 0; i < this.chevrons.length; i++) {
      const c = this.chevrons[i];
      if (dist < 1.8) {
        c.visible = false;
        continue;
      }
      c.visible = true;
      const frac = ((i / this.chevrons.length) + this.elapsed * 0.45) % 1;
      const clampedDist = 0.8 + frac * Math.min(dist - 1.2, 11.5);
      const t = clampedDist / Math.max(0.01, dist);
      c.position.set(playerX + dx * t, 0.06, playerZ + dz * t);
      c.rotation.set(-Math.PI / 2, 0, -angle);
      const mat = c.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(frac * Math.PI) * 0.92;
    }
  }
}
