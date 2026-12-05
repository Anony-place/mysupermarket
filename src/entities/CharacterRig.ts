import * as THREE from 'three';
import { addInkOutline, toonMat } from '../graphics/ToonMaterials';

export type HatStyle = 'none' | 'cap' | 'apron' | 'hair' | 'crown' | 'visor' | 'chef' | 'bandit' | 'security';

export interface CharacterConfig {
  shirtColor: number;
  pantsColor: number;
  skinColor?: number;
  hatColor?: number;
  hatStyle?: HatStyle;
  isBandit?: boolean;
  scale?: number;
}

/**
 * Stylized commercial Toon-Shaded expressive character with crisp cel-shading ramp,
 * dark ink silhouette outlines, bouncy squash-and-stretch stride, live skin-swapping,
 * stacked carry items, overhead status bubble, and Turbo Skates aura!
 */
export class CharacterRig {
  public readonly group: THREE.Group;
  public readonly bodyGroup: THREE.Group;
  public readonly head: THREE.Mesh;
  public readonly leftArm: THREE.Group;
  public readonly rightArm: THREE.Group;
  public readonly leftLeg: THREE.Group;
  public readonly rightLeg: THREE.Group;
  public readonly carryAnchor: THREE.Group;
  public readonly carriedMeshes: THREE.Object3D[] = [];

  private readonly shirtMat: THREE.MeshToonMaterial;
  private readonly pantsMat: THREE.MeshToonMaterial;
  private readonly headgearAnchor = new THREE.Group();
  private apronMesh: THREE.Mesh | null = null;

  private walkPhase = 0;
  private bubbleSprite: THREE.Sprite | null = null;
  private bubbleText = '';
  private bubbleBg = '';
  private turboRing: THREE.Mesh | null = null;
  private scooterGroup: THREE.Group | null = null;
  private scooterWheels: THREE.Mesh[] = [];
  private ridingScooter = false;

  constructor(config: CharacterConfig) {
    this.group = new THREE.Group();
    this.bodyGroup = new THREE.Group();
    this.group.add(this.bodyGroup);

    const scale = config.scale ?? 1.0;
    this.group.scale.setScalar(scale);

    const skinMat = toonMat(config.skinColor ?? 0xffdbb5);
    this.shirtMat = toonMat(config.shirtColor);
    this.pantsMat = toonMat(config.pantsColor);
    const shoeMat = toonMat(0x1e293b);

    // Soft grounded contact shadow
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.48, 16),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.28 }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    this.group.add(shadow);

    // Legs
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.15, 0.44, 0);
    const legGeo = new THREE.CapsuleGeometry(0.11, 0.24, 5, 8);
    const lLegMesh = new THREE.Mesh(legGeo, this.pantsMat);
    lLegMesh.position.y = -0.18;
    lLegMesh.castShadow = true;
    const lShoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.28), shoeMat);
    lShoe.position.set(0, -0.37, 0.05);
    this.leftLeg.add(lLegMesh, lShoe);
    this.bodyGroup.add(this.leftLeg);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.15, 0.44, 0);
    const rLegMesh = new THREE.Mesh(legGeo, this.pantsMat);
    rLegMesh.position.y = -0.18;
    rLegMesh.castShadow = true;
    const rShoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.28), shoeMat);
    rShoe.position.set(0, -0.37, 0.05);
    this.rightLeg.add(rLegMesh, rShoe);
    this.bodyGroup.add(this.rightLeg);

    // Expressive rounded torso with crisp ink silhouette outline
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.36, 7, 12), this.shirtMat);
    torso.position.y = 0.78;
    torso.castShadow = true;
    addInkOutline(torso, 1.06);
    this.bodyGroup.add(torso);

    // Optional burglar horizontal stripes
    if (config.isBandit) {
      const stripeMat = toonMat(0xf8fafc);
      for (const sy of [0.66, 0.8, 0.94]) {
        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.295, 0.06, 12), stripeMat);
        stripe.position.y = sy;
        this.bodyGroup.add(stripe);
      }
    }

    // Arms
    const armGeo = new THREE.CapsuleGeometry(0.088, 0.26, 5, 8);
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.36, 0.96, 0);
    const lArmMesh = new THREE.Mesh(armGeo, this.shirtMat);
    lArmMesh.position.y = -0.15;
    lArmMesh.castShadow = true;
    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.092, 8, 6), skinMat);
    lHand.position.y = -0.34;
    this.leftArm.add(lArmMesh, lHand);
    this.bodyGroup.add(this.leftArm);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.36, 0.96, 0);
    const rArmMesh = new THREE.Mesh(armGeo, this.shirtMat);
    rArmMesh.position.y = -0.15;
    rArmMesh.castShadow = true;
    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.092, 8, 6), skinMat);
    rHand.position.y = -0.34;
    this.rightArm.add(rArmMesh, rHand);
    this.bodyGroup.add(this.rightArm);

    // Friendly slightly oversized chibi head with crisp cel-shaded outline
    this.head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), skinMat);
    this.head.position.y = 1.39;
    this.head.castShadow = true;
    addInkOutline(this.head, 1.055);
    this.bodyGroup.add(this.head);

    this.head.add(this.headgearAnchor);

    // Expressive eyes with white catchlights + rosy cheeks
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const blushMat = new THREE.MeshBasicMaterial({ color: 0xfda4af, transparent: true, opacity: 0.7 });
    for (const ex of [-0.11, 0.11]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), eyeMat);
      eye.position.set(ex, 0.02, 0.29);
      this.head.add(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 4), glintMat);
      glint.position.set(ex + 0.015, 0.036, 0.325);
      this.head.add(glint);

      const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.05, 8), blushMat);
      cheek.position.set(ex * 1.48, -0.055, 0.285);
      cheek.rotation.y = ex > 0 ? 0.35 : -0.35;
      this.head.add(cheek);
    }

    if (config.hatStyle !== 'bandit') {
      const smile = new THREE.Mesh(
        new THREE.TorusGeometry(0.055, 0.013, 6, 10, Math.PI),
        eyeMat,
      );
      smile.rotation.z = Math.PI;
      smile.position.set(0, -0.065, 0.305);
      this.head.add(smile);
    }

    this.buildOutfitDetails(config.hatStyle ?? 'none', config.hatColor ?? 0x0f766e);

    // Stack anchor in front of chest for visible carried goods
    this.carryAnchor = new THREE.Group();
    this.carryAnchor.position.set(0, 0.86, 0.45);
    this.bodyGroup.add(this.carryAnchor);
  }

  private buildOutfitDetails(hatStyle: HatStyle, hatColor: number): void {
    this.headgearAnchor.clear();
    if (this.apronMesh) {
      this.bodyGroup.remove(this.apronMesh);
      this.apronMesh = null;
    }

    if (hatStyle === 'apron' || hatStyle === 'cap' || hatStyle === 'visor' || hatStyle === 'chef') {
      const apronColor = hatStyle === 'chef' ? 0xffffff : hatColor;
      this.apronMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.1), toonMat(apronColor));
      this.apronMesh.position.set(0, 0.74, 0.24);
      this.bodyGroup.add(this.apronMesh);
    }

    const hatMat = toonMat(hatColor);

    if (hatStyle === 'cap' || hatStyle === 'visor' || hatStyle === 'security') {
      const capColor = hatStyle === 'security' ? 0x1e3a8a : hatColor;
      const cMat = toonMat(capColor);
      const capTop = new THREE.Mesh(
        new THREE.SphereGeometry(0.335, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
        cMat,
      );
      capTop.position.y = 0.03;
      addInkOutline(capTop, 1.05);
      this.headgearAnchor.add(capTop);

      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.28), cMat);
      brim.position.set(0, 0.06, 0.24);
      this.headgearAnchor.add(brim);

      if (hatStyle === 'security') {
        const badge = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.065, 0),
          toonMat(0xfbbf24, { emissive: 0xd97706, emissiveIntensity: 0.35 }),
        );
        badge.position.set(0, 0.16, 0.32);
        this.headgearAnchor.add(badge);
      }
    } else if (hatStyle === 'chef') {
      const whiteMat = toonMat(0xffffff);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.29, 0.18, 12), whiteMat);
      band.position.y = 0.26;
      this.headgearAnchor.add(band);

      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.33, 12, 10), whiteMat);
      puff.scale.set(1.05, 0.78, 1.05);
      puff.position.y = 0.45;
      addInkOutline(puff, 1.06);
      this.headgearAnchor.add(puff);
    } else if (hatStyle === 'bandit') {
      const mask = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.13, 0.14), toonMat(0x0f172a));
      mask.position.set(0, 0.02, 0.27);
      this.headgearAnchor.add(mask);

      const beanie = new THREE.Mesh(
        new THREE.SphereGeometry(0.34, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
        toonMat(0x1e293b),
      );
      beanie.position.y = 0.05;
      this.headgearAnchor.add(beanie);
    } else if (hatStyle === 'crown') {
      const goldMat = toonMat(0xfbbf24, { emissive: 0xd97706, emissiveIntensity: 0.45 });
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.24, 7), goldMat);
      crown.position.y = 0.33;
      addInkOutline(crown, 1.07);
      this.headgearAnchor.add(crown);
    } else if (hatStyle === 'hair' || hatStyle === 'apron') {
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.335, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6),
        hatMat,
      );
      hair.position.set(0, 0.04, -0.02);
      this.headgearAnchor.add(hair);
    }
  }

  /**
   * Swaps the player's 3D uniform & headgear instantaneously when equipping a skin!
   */
  public applySkin(shirtColor: number, pantsColor: number, hatColor: number, hatStyle: HatStyle): void {
    this.shirtMat.color.setHex(shirtColor);
    this.pantsMat.color.setHex(pantsColor);
    this.buildOutfitDetails(hatStyle, hatColor);
  }

  public setTurboAura(active: boolean): void {
    if (active && !this.turboRing) {
      this.turboRing = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.86, 20),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        }),
      );
      this.turboRing.rotation.x = -Math.PI / 2;
      this.turboRing.position.y = 0.04;
      this.group.add(this.turboRing);
    }
    if (this.turboRing) {
      this.turboRing.visible = active;
    }
  }

  /**
   * Equips or dismounts the stylized 3D Golden Electric Delivery Scooter right under the player's feet!
   */
  public setRidingScooter(riding: boolean): void {
    this.ridingScooter = riding;
    if (riding && !this.scooterGroup) {
      const g = new THREE.Group();
      const bodyMat = toonMat(0xf59e0b, { emissive: 0xd97706, emissiveIntensity: 0.2 });
      const tealMat = toonMat(0x0d9488);
      const darkMat = toonMat(0x1e293b);
      const chromeMat = toonMat(0xe2e8f0);
      const lightMat = toonMat(0xfef08a, { emissive: 0xfde047, emissiveIntensity: 1.2 });

      // Foot deck
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 1.08), tealMat);
      deck.position.set(0, 0.18, 0.06);
      deck.castShadow = true;
      addInkOutline(deck, 1.06);
      g.add(deck);

      // Front aerodynamic fairing
      const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), bodyMat);
      fairing.position.set(0, 0.54, 0.52);
      addInkOutline(fairing, 1.05);
      g.add(fairing);

      // Steering stem + chrome handlebars
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.92, 10), chromeMat);
      stem.position.set(0, 0.68, 0.45);
      stem.rotation.x = -0.18;
      g.add(stem);

      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.68, 10), darkMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 1.08, 0.36);
      g.add(bar);

      // Bright LED headlight
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), lightMat);
      lamp.position.set(0, 0.72, 0.64);
      g.add(lamp);

      // Rear cargo fender
      const fender = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 0.36), bodyMat);
      fender.position.set(0, 0.32, -0.44);
      g.add(fender);

      // Front & rear rubber wheels
      const wheelGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.16, 12);
      for (const wz of [0.5, -0.44]) {
        const wheel = new THREE.Mesh(wheelGeo, darkMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(0, 0.18, wz);
        g.add(wheel);
        this.scooterWheels.push(wheel);
      }

      this.scooterGroup = g;
      this.group.add(g);
    }
    if (this.scooterGroup) {
      this.scooterGroup.visible = riding;
    }
  }

  public setCarriedVisuals(meshes: THREE.Object3D[]): void {
    for (const old of this.carriedMeshes) {
      this.carryAnchor.remove(old);
    }
    this.carriedMeshes.length = 0;

    meshes.forEach((mesh, idx) => {
      mesh.position.set(0, idx * 0.22, 0);
      mesh.rotation.y = (idx % 2 === 0 ? 1 : -1) * 0.08;
      this.carryAnchor.add(mesh);
      this.carriedMeshes.push(mesh);
    });
  }

  public setBubble(text: string | null, bgColor = '#ffffff', textColor = '#0f172a'): void {
    if (!text) {
      if (this.bubbleSprite) this.bubbleSprite.visible = false;
      this.bubbleText = '';
      return;
    }
    if (text === this.bubbleText && bgColor === this.bubbleBg && this.bubbleSprite) {
      this.bubbleSprite.visible = true;
      return;
    }
    this.bubbleText = text;
    this.bubbleBg = bgColor;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(10, 10, 236, 72, 26);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = '900 32px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 48);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;

    if (!this.bubbleSprite) {
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
      this.bubbleSprite = new THREE.Sprite(mat);
      this.bubbleSprite.position.set(0, 2.42, 0);
      this.bubbleSprite.scale.set(1.65, 0.62, 1);
      this.bubbleSprite.renderOrder = 25;
      this.group.add(this.bubbleSprite);
    } else {
      const mat = this.bubbleSprite.material as THREE.SpriteMaterial;
      mat.map?.dispose();
      mat.map = tex;
      mat.needsUpdate = true;
      this.bubbleSprite.visible = true;
    }
  }

  public updateAnimation(dt: number, speed: number, isCarrying: boolean): void {
    if (this.turboRing && this.turboRing.visible) {
      this.turboRing.rotation.z += dt * 5.0;
    }

    if (this.ridingScooter && this.scooterGroup) {
      // Smooth scooter stance + spinning wheels + playful speed lean!
      this.leftLeg.rotation.x = 0.08;
      this.rightLeg.rotation.x = -0.08;
      this.leftArm.rotation.x = isCarrying ? -1.18 : -0.82;
      this.rightArm.rotation.x = isCarrying ? -1.18 : -0.82;
      this.bodyGroup.position.y = 0.22 + (speed > 0.2 ? Math.sin(this.walkPhase * 2) * 0.025 : 0);
      this.bodyGroup.rotation.x = speed > 0.2 ? 0.14 : 0.02;
      this.bodyGroup.rotation.z = 0;
      this.bodyGroup.scale.set(1, 1, 1);
      if (speed > 0.2) {
        this.walkPhase += dt * speed * 1.4;
        for (const w of this.scooterWheels) {
          w.rotation.x += dt * speed * 3.2;
        }
      }
      return;
    }

    this.bodyGroup.rotation.x = 0;

    if (speed > 0.15) {
      this.walkPhase += dt * Math.min(18, 6.5 + speed * 1.45);
      const swing = Math.sin(this.walkPhase) * 0.72;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;

      if (isCarrying) {
        this.leftArm.rotation.x = -1.18;
        this.rightArm.rotation.x = -1.18;
      } else {
        this.leftArm.rotation.x = -swing * 0.85;
        this.rightArm.rotation.x = swing * 0.85;
      }
      const bounce = Math.abs(Math.sin(this.walkPhase));
      this.bodyGroup.position.y = bounce * 0.11;
      this.bodyGroup.scale.set(1 + bounce * 0.045, 1 - bounce * 0.035, 1 + bounce * 0.045);
      this.bodyGroup.rotation.z = Math.sin(this.walkPhase) * 0.055;
    } else {
      const damp = Math.min(1, dt * 10);
      this.leftLeg.rotation.x *= 1 - damp;
      this.rightLeg.rotation.x *= 1 - damp;
      const targetArm = isCarrying ? -1.14 : 0;
      this.leftArm.rotation.x += (targetArm - this.leftArm.rotation.x) * damp;
      this.rightArm.rotation.x += (targetArm - this.rightArm.rotation.x) * damp;
      this.bodyGroup.position.y *= 1 - damp;
      this.bodyGroup.scale.set(1, 1, 1);
      this.bodyGroup.rotation.z *= 1 - damp;
    }
  }

  public faceDirection(dx: number, dz: number, dt: number): void {
    if (dx * dx + dz * dz < 1e-4) return;
    const target = Math.atan2(dx, dz);
    let diff = target - this.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y += diff * Math.min(1, dt * 14);
  }
}
