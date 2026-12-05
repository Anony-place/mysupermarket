import * as THREE from 'three';
import { PetId } from '../game/types';
import { addInkOutline, toonMat } from '../graphics/ToonMaterials';

/**
 * Animated 3D Companion Pet that follows smoothly behind the Store Manager!
 * 4 unique toon-shaded pets: Sunny Corgi, Cash Drone Bot, Pastry Chef Cat, Golden Robo-Cart.
 */
export class PetRig {
  public readonly group = new THREE.Group();
  private readonly body = new THREE.Group();
  private currentPet: PetId = 'none';
  private propeller: THREE.Object3D | null = null;
  private tail: THREE.Object3D | null = null;
  private animPhase = 0;

  constructor() {
    this.group.add(this.body);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 14),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.24 }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    this.group.add(shadow);
    this.group.visible = false;
  }

  public setPet(petId: PetId): void {
    if (petId === this.currentPet) return;
    this.currentPet = petId;
    this.body.clear();
    this.propeller = null;
    this.tail = null;

    if (petId === 'none') {
      this.group.visible = false;
      return;
    }

    this.group.visible = true;
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    if (petId === 'corgi') {
      const fur = toonMat(0xf59e0b);
      const cream = toonMat(0xfffbeb);
      const collar = toonMat(0x0f766e);

      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.62), fur);
      torso.position.y = 0.34;
      addInkOutline(torso, 1.08);
      this.body.add(torso);

      const belly = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.56), cream);
      belly.position.y = 0.24;
      this.body.add(belly);

      const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.14), collar);
      scarf.position.set(0, 0.4, 0.24);
      this.body.add(scarf);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), fur);
      head.position.set(0, 0.56, 0.3);
      addInkOutline(head, 1.07);
      this.body.add(head);

      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.14), cream);
      snout.position.set(0, 0.51, 0.5);
      this.body.add(snout);

      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), eyeMat);
      nose.position.set(0, 0.54, 0.57);
      this.body.add(nose);

      for (const ex of [-0.09, 0.09]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 6), fur);
        ear.position.set(ex * 1.5, 0.78, 0.26);
        ear.rotation.z = ex > 0 ? -0.22 : 0.22;
        this.body.add(ear);

        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), eyeMat);
        eye.position.set(ex, 0.6, 0.51);
        this.body.add(eye);
      }

      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), cream);
      tail.position.set(0, 0.44, -0.34);
      this.tail = tail;
      this.body.add(tail);

      for (const [lx, lz] of [
        [-0.14, 0.2],
        [0.14, 0.2],
        [-0.14, -0.2],
        [0.14, -0.2],
      ]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 6), cream);
        leg.position.set(lx, 0.11, lz);
        this.body.add(leg);
      }
    } else if (petId === 'drone') {
      const hull = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), toonMat(0x0ea5e9));
      hull.position.y = 0.95;
      addInkOutline(hull, 1.07);
      this.body.add(hull);

      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.14, 0.14),
        toonMat(0x0f172a, { emissive: 0x38bdf8, emissiveIntensity: 0.5 }),
      );
      visor.position.set(0, 0.96, 0.24);
      this.body.add(visor);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.04, 6, 16),
        toonMat(0xfbbf24, { emissive: 0xd97706, emissiveIntensity: 0.35 }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.95;
      this.body.add(ring);

      const propGroup = new THREE.Group();
      propGroup.position.y = 1.28;
      const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 0.09), toonMat(0xf8fafc));
      const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.56), toonMat(0xf8fafc));
      propGroup.add(blade1, blade2);
      this.propeller = propGroup;
      this.body.add(propGroup);
    } else if (petId === 'chefcat') {
      const fur = toonMat(0xfef3c7);
      const white = toonMat(0xffffff);

      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.22, 6, 10), fur);
      torso.position.y = 0.34;
      addInkOutline(torso, 1.08);
      this.body.add(torso);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), fur);
      head.position.set(0, 0.65, 0.05);
      addInkOutline(head, 1.07);
      this.body.add(head);

      // Cute tiny chef hat!
      const toque = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), white);
      toque.position.set(0, 0.94, 0.04);
      addInkOutline(toque, 1.08);
      this.body.add(toque);

      for (const ex of [-0.08, 0.08]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 5), toonMat(0xf97316));
        ear.position.set(ex * 1.7, 0.84, 0.05);
        this.body.add(ear);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), eyeMat);
        eye.position.set(ex, 0.67, 0.26);
        this.body.add(eye);
        const glint = new THREE.Mesh(new THREE.SphereGeometry(0.014, 4, 4), glintMat);
        glint.position.set(ex + 0.012, 0.68, 0.29);
        this.body.add(glint);
      }

      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.22, 4, 6), toonMat(0xf97316));
      tail.position.set(0, 0.35, -0.25);
      tail.rotation.x = -0.6;
      this.tail = tail;
      this.body.add(tail);
    } else if (petId === 'robocart') {
      const gold = toonMat(0xf59e0b, { emissive: 0xd97706, emissiveIntensity: 0.25 });
      const cartBody = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.56), gold);
      cartBody.position.y = 0.4;
      addInkOutline(cartBody, 1.07);
      this.body.add(cartBody);

      const face = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.2, 0.06),
        toonMat(0x0f172a, { emissive: 0x22c55e, emissiveIntensity: 0.45 }),
      );
      face.position.set(0, 0.42, 0.29);
      this.body.add(face);

      const wheelMat = toonMat(0x1e293b);
      for (const [wx, wz] of [
        [-0.26, 0.2],
        [0.26, 0.2],
        [-0.26, -0.2],
        [0.26, -0.2],
      ]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 8), wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.11, wz);
        this.body.add(w);
      }
    }
  }

  public update(dt: number, playerPos: THREE.Vector3, playerRotY: number): void {
    if (!this.group.visible) return;
    this.animPhase += dt * 7.5;

    // Follow smoothly slightly behind and to the right of the player
    const offsetX = -Math.sin(playerRotY) * 1.25 + Math.cos(playerRotY) * 0.75;
    const offsetZ = -Math.cos(playerRotY) * 1.25 - Math.sin(playerRotY) * 0.75;
    const targetX = playerPos.x + offsetX;
    const targetZ = playerPos.z + offsetZ;

    const dx = targetX - this.group.position.x;
    const dz = targetZ - this.group.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 6.5) {
      // Snap cleanly when player warps wings
      this.group.position.set(targetX, 0, targetZ);
    } else if (dist > 0.08) {
      const t = 1 - Math.exp(-6.5 * dt);
      this.group.position.x += dx * t;
      this.group.position.z += dz * t;
      const desiredRot = Math.atan2(dx, dz);
      let diff = desiredRot - this.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.group.rotation.y += diff * Math.min(1, dt * 10);
    }

    if (this.currentPet === 'drone') {
      this.body.position.y = Math.sin(this.animPhase * 0.8) * 0.12;
      if (this.propeller) this.propeller.rotation.y += dt * 18;
    } else {
      const hop = dist > 0.25 ? Math.abs(Math.sin(this.animPhase * 1.4)) * 0.16 : 0;
      this.body.position.y = hop;
      if (this.tail) this.tail.rotation.z = Math.sin(this.animPhase * 2.2) * 0.45;
    }
  }
}
