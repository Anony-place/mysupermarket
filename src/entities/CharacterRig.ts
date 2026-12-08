import * as THREE from 'three';
import { addInkOutline, toonMat } from '../graphics/ToonMaterials';
import { CharacterEmote, CharacterMood } from '../systems/shopperEmotes';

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

// Shared module-level static geometries & materials so spawning/retiring 100+ shoppers allocates ZERO BufferGeometries
const SHARED_SHADOW_GEO = new THREE.CircleGeometry(0.48, 16);
const SHARED_SHADOW_MAT = new THREE.MeshBasicMaterial({
  color: 0x0f172a,
  transparent: true,
  opacity: 0.28,
});
const SHARED_LEG_GEO = new THREE.CapsuleGeometry(0.11, 0.24, 5, 8);
const SHARED_SHOE_GEO = new THREE.BoxGeometry(0.2, 0.11, 0.28);
const SHARED_TORSO_GEO = new THREE.CapsuleGeometry(0.28, 0.36, 7, 12);
const SHARED_STRIPE_GEO = new THREE.CylinderGeometry(0.295, 0.295, 0.06, 12);
const SHARED_ARM_GEO = new THREE.CapsuleGeometry(0.088, 0.26, 5, 8);
const SHARED_HAND_GEO = new THREE.SphereGeometry(0.092, 8, 6);
const SHARED_HEAD_GEO = new THREE.SphereGeometry(0.32, 14, 12);
const SHARED_EYE_GEO = new THREE.SphereGeometry(0.045, 8, 6);
const SHARED_GLINT_GEO = new THREE.SphereGeometry(0.017, 6, 4);
const SHARED_CHEEK_GEO = new THREE.CircleGeometry(0.05, 8);
const SHARED_SMILE_GEO = new THREE.TorusGeometry(0.055, 0.013, 6, 10, Math.PI);
const SHARED_APRON_GEO = new THREE.BoxGeometry(0.38, 0.44, 0.1);
const SHARED_CAP_TOP_GEO = new THREE.SphereGeometry(0.335, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
const SHARED_BRIM_GEO = new THREE.BoxGeometry(0.42, 0.055, 0.28);
const SHARED_BADGE_GEO = new THREE.OctahedronGeometry(0.065, 0);
const SHARED_CHEF_BAND_GEO = new THREE.CylinderGeometry(0.28, 0.29, 0.18, 12);
const SHARED_CHEF_PUFF_GEO = new THREE.SphereGeometry(0.33, 12, 10);
const SHARED_MASK_GEO = new THREE.BoxGeometry(0.48, 0.13, 0.14);
const SHARED_BEANIE_GEO = new THREE.SphereGeometry(0.34, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
const SHARED_CROWN_GEO = new THREE.CylinderGeometry(0.24, 0.21, 0.24, 7);
const SHARED_HAIR_GEO = new THREE.SphereGeometry(0.335, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6);

const SHARED_EYE_MAT = new THREE.MeshBasicMaterial({ color: 0x0f172a });
const SHARED_GLINT_MAT = new THREE.MeshBasicMaterial({ color: 0xffffff });
const SHARED_BLUSH_MAT = new THREE.MeshBasicMaterial({
  color: 0xfda4af,
  transparent: true,
  opacity: 0.7,
});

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

  private readonly skinMat: THREE.MeshToonMaterial;
  private readonly baseSkinColor: THREE.Color;
  private readonly angerColor = new THREE.Color(0xef4444);
  private readonly shirtMat: THREE.MeshToonMaterial;
  private readonly pantsMat: THREE.MeshToonMaterial;
  private readonly headgearAnchor = new THREE.Group();
  private apronMesh: THREE.Mesh | null = null;

  private walkPhase = 0;
  private idleTime = Math.random() * Math.PI * 2;
  private bubbleSprite: THREE.Sprite | null = null;
  private bubbleText = '';
  private bubbleBg = '';
  private turboRing: THREE.Mesh | null = null;
  private scooterGroup: THREE.Group | null = null;
  private scooterWheels: THREE.Mesh[] = [];
  private ridingScooter = false;

  // Expressive funny comedy animation states (zero per-frame heap allocations)
  private activeEmote: CharacterEmote = 'none';
  private emoteTimer = 0;
  private emoteDuration = 0.45;
  private moodPose: CharacterMood = 'normal';
  private targetBlush = 0;
  private currentBlush = 0;
  private cartWheelieTilt = 0;
  private stackSwayX = 0;
  private stackSwayZ = 0;
  private stackVelX = 0;
  private stackVelZ = 0;
  private prevYaw = 0;
  private prevSpeed = 0;

  constructor(config: CharacterConfig) {
    this.group = new THREE.Group();
    this.bodyGroup = new THREE.Group();
    this.group.add(this.bodyGroup);

    const scale = config.scale ?? 1.0;
    this.group.scale.setScalar(scale);

    const skinHex = config.skinColor ?? 0xffdbb5;
    this.baseSkinColor = new THREE.Color(skinHex);
    // Uncached per-rig materials so blush tint & live skin swaps never bleed across other characters
    this.skinMat = toonMat(skinHex, { uncached: true });
    const skinMat = this.skinMat;
    this.shirtMat = toonMat(config.shirtColor, { uncached: true });
    this.pantsMat = toonMat(config.pantsColor, { uncached: true });
    const shoeMat = toonMat(0x1e293b);

    // Soft grounded contact shadow
    const shadow = new THREE.Mesh(SHARED_SHADOW_GEO, SHARED_SHADOW_MAT);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    this.group.add(shadow);

    // Legs
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.15, 0.44, 0);
    const lLegMesh = new THREE.Mesh(SHARED_LEG_GEO, this.pantsMat);
    lLegMesh.position.y = -0.18;
    lLegMesh.castShadow = true;
    const lShoe = new THREE.Mesh(SHARED_SHOE_GEO, shoeMat);
    lShoe.position.set(0, -0.37, 0.05);
    this.leftLeg.add(lLegMesh, lShoe);
    this.bodyGroup.add(this.leftLeg);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.15, 0.44, 0);
    const rLegMesh = new THREE.Mesh(SHARED_LEG_GEO, this.pantsMat);
    rLegMesh.position.y = -0.18;
    rLegMesh.castShadow = true;
    const rShoe = new THREE.Mesh(SHARED_SHOE_GEO, shoeMat);
    rShoe.position.set(0, -0.37, 0.05);
    this.rightLeg.add(rLegMesh, rShoe);
    this.bodyGroup.add(this.rightLeg);

    // Expressive rounded torso with crisp ink silhouette outline
    const torso = new THREE.Mesh(SHARED_TORSO_GEO, this.shirtMat);
    torso.position.y = 0.78;
    torso.castShadow = true;
    addInkOutline(torso, 1.06);
    this.bodyGroup.add(torso);

    // Optional burglar horizontal stripes
    if (config.isBandit) {
      const stripeMat = toonMat(0xf8fafc);
      for (const sy of [0.66, 0.8, 0.94]) {
        const stripe = new THREE.Mesh(SHARED_STRIPE_GEO, stripeMat);
        stripe.position.y = sy;
        this.bodyGroup.add(stripe);
      }
    }

    // Arms
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.36, 0.96, 0);
    const lArmMesh = new THREE.Mesh(SHARED_ARM_GEO, this.shirtMat);
    lArmMesh.position.y = -0.15;
    lArmMesh.castShadow = true;
    const lHand = new THREE.Mesh(SHARED_HAND_GEO, skinMat);
    lHand.position.y = -0.34;
    this.leftArm.add(lArmMesh, lHand);
    this.bodyGroup.add(this.leftArm);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.36, 0.96, 0);
    const rArmMesh = new THREE.Mesh(SHARED_ARM_GEO, this.shirtMat);
    rArmMesh.position.y = -0.15;
    rArmMesh.castShadow = true;
    const rHand = new THREE.Mesh(SHARED_HAND_GEO, skinMat);
    rHand.position.y = -0.34;
    this.rightArm.add(rArmMesh, rHand);
    this.bodyGroup.add(this.rightArm);

    // Friendly slightly oversized chibi head with crisp cel-shaded outline
    this.head = new THREE.Mesh(SHARED_HEAD_GEO, skinMat);
    this.head.position.y = 1.39;
    this.head.castShadow = true;
    addInkOutline(this.head, 1.055);
    this.bodyGroup.add(this.head);

    this.head.add(this.headgearAnchor);

    // Expressive eyes with white catchlights + rosy cheeks
    for (const ex of [-0.11, 0.11]) {
      const eye = new THREE.Mesh(SHARED_EYE_GEO, SHARED_EYE_MAT);
      eye.position.set(ex, 0.02, 0.29);
      this.head.add(eye);

      const glint = new THREE.Mesh(SHARED_GLINT_GEO, SHARED_GLINT_MAT);
      glint.position.set(ex + 0.015, 0.036, 0.325);
      this.head.add(glint);

      const cheek = new THREE.Mesh(SHARED_CHEEK_GEO, SHARED_BLUSH_MAT);
      cheek.position.set(ex * 1.48, -0.055, 0.285);
      cheek.rotation.y = ex > 0 ? 0.35 : -0.35;
      this.head.add(cheek);
    }

    if (config.hatStyle !== 'bandit') {
      const smile = new THREE.Mesh(SHARED_SMILE_GEO, SHARED_EYE_MAT);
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
      this.apronMesh = new THREE.Mesh(SHARED_APRON_GEO, toonMat(apronColor));
      this.apronMesh.position.set(0, 0.74, 0.24);
      this.bodyGroup.add(this.apronMesh);
    }

    const hatMat = toonMat(hatColor);

    if (hatStyle === 'cap' || hatStyle === 'visor' || hatStyle === 'security') {
      const capColor = hatStyle === 'security' ? 0x1e3a8a : hatColor;
      const cMat = toonMat(capColor);
      const capTop = new THREE.Mesh(SHARED_CAP_TOP_GEO, cMat);
      capTop.position.y = 0.03;
      addInkOutline(capTop, 1.05);
      this.headgearAnchor.add(capTop);

      const brim = new THREE.Mesh(SHARED_BRIM_GEO, cMat);
      brim.position.set(0, 0.06, 0.24);
      this.headgearAnchor.add(brim);

      if (hatStyle === 'security') {
        const badge = new THREE.Mesh(
          SHARED_BADGE_GEO,
          toonMat(0xfbbf24, { emissive: 0xd97706, emissiveIntensity: 0.35 }),
        );
        badge.position.set(0, 0.16, 0.32);
        this.headgearAnchor.add(badge);
      }
    } else if (hatStyle === 'chef') {
      const whiteMat = toonMat(0xffffff);
      const band = new THREE.Mesh(SHARED_CHEF_BAND_GEO, whiteMat);
      band.position.y = 0.26;
      this.headgearAnchor.add(band);

      const puff = new THREE.Mesh(SHARED_CHEF_PUFF_GEO, whiteMat);
      puff.scale.set(1.05, 0.78, 1.05);
      puff.position.y = 0.45;
      addInkOutline(puff, 1.06);
      this.headgearAnchor.add(puff);
    } else if (hatStyle === 'bandit') {
      const mask = new THREE.Mesh(SHARED_MASK_GEO, toonMat(0x0f172a));
      mask.position.set(0, 0.02, 0.27);
      this.headgearAnchor.add(mask);

      const beanie = new THREE.Mesh(SHARED_BEANIE_GEO, toonMat(0x1e293b));
      beanie.position.y = 0.05;
      this.headgearAnchor.add(beanie);
    } else if (hatStyle === 'crown') {
      const goldMat = toonMat(0xfbbf24, { emissive: 0xd97706, emissiveIntensity: 0.45 });
      const crown = new THREE.Mesh(SHARED_CROWN_GEO, goldMat);
      crown.position.y = 0.33;
      addInkOutline(crown, 1.07);
      this.headgearAnchor.add(crown);
    } else if (hatStyle === 'hair' || hatStyle === 'apron') {
      const hair = new THREE.Mesh(SHARED_HAIR_GEO, hatMat);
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

  /**
   * Triggers a hilarious one-shot cartoon emote (backflip, victory spin, line hop, peek hop, shimmy, wheelie, mop spin, startle)!
   */
  public playEmote(
    emote: Exclude<CharacterEmote, 'none'>,
    durationSec?: number,
  ): void {
    // Do not let tiny catch_pop interrupt big celebratory flips, spins, or mop dances
    if (
      emote === 'catch_pop' &&
      (this.activeEmote === 'victory_flip' ||
        this.activeEmote === 'victory_spin' ||
        this.activeEmote === 'victory_dance' ||
        this.activeEmote === 'mop_spin') &&
      this.emoteTimer > 0
    ) {
      return;
    }
    this.activeEmote = emote;
    const defaultDurations: Record<Exclude<CharacterEmote, 'none'>, number> = {
      happy_hop: 0.44,
      victory_flip: 0.64,
      victory_spin: 0.62,
      victory_dance: 0.66,
      line_hop: 0.5,
      peek_hop: 0.52,
      shimmy_dance: 0.52,
      cart_wheelie: 0.52,
      mop_spin: 0.54,
      startle_jump: 0.42,
      catch_pop: 0.18,
    };
    this.emoteDuration = durationSec ?? defaultDurations[emote];
    this.emoteTimer = this.emoteDuration;
  }

  public setMoodPose(mood: CharacterMood): void {
    this.moodPose = mood;
  }

  public setAngerBlush(level: number): void {
    this.targetBlush = Math.max(0, Math.min(1, level));
  }

  public getCartWheelieTilt(): number {
    return this.cartWheelieTilt;
  }

  public getActiveEmote(): CharacterEmote {
    return this.emoteTimer > 0 ? this.activeEmote : 'none';
  }

  public getMoodPose(): CharacterMood {
    return this.moodPose;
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

  private updateCarryTowerPhysics(dt: number, speed: number): void {
    const count = this.carriedMeshes.length;
    if (count === 0) {
      this.stackSwayX = 0;
      this.stackSwayZ = 0;
      this.stackVelX = 0;
      this.stackVelZ = 0;
      return;
    }

    // Angular turn velocity + forward acceleration inject spring impulse into the towering stack!
    let yawDelta = this.group.rotation.y - this.prevYaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    const safeDt = Math.max(0.008, dt);
    const yawRate = Math.max(-8, Math.min(8, yawDelta / safeDt));
    const accel = Math.max(-18, Math.min(18, (speed - this.prevSpeed) / safeDt));

    const targetX = -yawRate * 0.042 + Math.sin(this.walkPhase) * (speed > 0.2 ? 0.032 : 0.006);
    const targetZ = -accel * 0.012 - Math.min(0.14, speed * 0.011);

    const stiffness = 68;
    const damping = 9.5;
    this.stackVelX += ((targetX - this.stackSwayX) * stiffness - this.stackVelX * damping) * dt;
    this.stackVelZ += ((targetZ - this.stackSwayZ) * stiffness - this.stackVelZ * damping) * dt;
    this.stackSwayX = Math.max(-0.42, Math.min(0.42, this.stackSwayX + this.stackVelX * dt));
    this.stackSwayZ = Math.max(-0.38, Math.min(0.38, this.stackSwayZ + this.stackVelZ * dt));

    for (let i = 0; i < count; i++) {
      const mesh = this.carriedMeshes[i];
      const heightFactor = i * (0.42 + i * 0.14);
      mesh.position.set(
        this.stackSwayX * heightFactor,
        i * 0.22,
        this.stackSwayZ * heightFactor,
      );
      mesh.rotation.z = -this.stackSwayX * (0.28 + i * 0.08);
      mesh.rotation.x = this.stackSwayZ * (0.26 + i * 0.07);
    }
  }

  public updateAnimation(dt: number, speed: number, isCarrying: boolean): void {
    this.idleTime += dt;
    if (this.turboRing && this.turboRing.visible) {
      this.turboRing.rotation.z += dt * 5.0;
    }

    // Update wobbly towering carry stack before updating prevYaw/prevSpeed
    this.updateCarryTowerPhysics(dt, speed);
    this.prevYaw = this.group.rotation.y;
    this.prevSpeed = speed;

    // Smoothly interpolate anger blush tint on this character's head/hands
    if (Math.abs(this.currentBlush - this.targetBlush) > 0.004) {
      this.currentBlush += (this.targetBlush - this.currentBlush) * Math.min(1, dt * 6);
      this.skinMat.color.copy(this.baseSkinColor).lerp(this.angerColor, this.currentBlush * 0.72);
    }

    // Reset transient head/body overrides before applying pose + emote
    this.head.rotation.set(0, 0, 0);
    this.head.scale.set(1, 1, 1);
    this.bodyGroup.rotation.y = 0;
    this.cartWheelieTilt = 0;

    // 1. Scooter riding posture (still supports celebratory emotes!)
    if (this.ridingScooter && this.scooterGroup) {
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
      this.applyEmoteOverlay(dt);
      return;
    }

    const carryCount = this.carriedMeshes.length;
    const heavyLoad = carryCount >= 4;

    // 2. Base locomotion or idle breathing / mood postures
    if (speed > 0.15) {
      const rushCadence = this.moodPose === 'rush_lean' ? 1.28 : 1.0;
      const heavyWaddle = heavyLoad ? 1.18 : 1.0;
      this.walkPhase += dt * Math.min(18, (6.4 + speed * 1.38) * rushCadence * heavyWaddle);
      const swing = Math.sin(this.walkPhase) * (heavyLoad ? 0.64 : 0.74);
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;

      if (isCarrying) {
        this.leftArm.rotation.x = heavyLoad ? -1.32 : -1.18;
        this.rightArm.rotation.x = heavyLoad ? -1.32 : -1.18;
      } else {
        this.leftArm.rotation.x = -swing * 0.88;
        this.rightArm.rotation.x = swing * 0.88;
      }

      const bounce = Math.abs(Math.sin(this.walkPhase));
      this.bodyGroup.position.y = bounce * (heavyLoad ? 0.095 : 0.115);
      this.bodyGroup.scale.set(1 + bounce * 0.048, 1 - bounce * 0.038, 1 + bounce * 0.048);

      // Comical heavy-load backward lean + big waddle OR Rush Hour forward sprint lean!
      if (this.moodPose === 'rush_lean') {
        this.bodyGroup.rotation.x = 0.22;
        this.bodyGroup.rotation.z = Math.sin(this.walkPhase) * 0.095;
      } else if (heavyLoad) {
        this.bodyGroup.rotation.x = -Math.min(0.16, 0.05 + carryCount * 0.018);
        this.bodyGroup.rotation.z = Math.sin(this.walkPhase) * 0.115;
      } else {
        this.bodyGroup.rotation.x = Math.min(0.12, speed * 0.01);
        this.bodyGroup.rotation.z = Math.sin(this.walkPhase) * 0.055;
      }
    } else {
      const damp = Math.min(1, dt * 10);
      this.leftLeg.rotation.x *= 1 - damp;
      this.rightLeg.rotation.x *= 1 - damp;
      const targetArm = isCarrying ? -1.16 : 0;
      this.leftArm.rotation.x += (targetArm - this.leftArm.rotation.x) * damp;
      this.rightArm.rotation.x += (targetArm - this.rightArm.rotation.x) * damp;
      this.bodyGroup.position.y *= 1 - damp;
      this.bodyGroup.rotation.z *= 1 - damp;

      if (this.moodPose === 'mega_rage') {
        // Stage 3 full-steam cartoon meltdown: frantic wobble, huge pulsing head, flailing arms & stomps!
        const shake = Math.sin(this.idleTime * 46);
        this.bodyGroup.rotation.z = shake * 0.18;
        this.bodyGroup.rotation.x = 0.12 + Math.sin(this.idleTime * 23) * 0.06;
        this.bodyGroup.position.y = Math.abs(Math.sin(this.idleTime * 21)) * 0.14;
        this.leftLeg.rotation.x = Math.sin(this.idleTime * 28) * 0.45;
        this.rightLeg.rotation.x = -Math.sin(this.idleTime * 28) * 0.45;
        this.leftArm.rotation.x = -2.1 + Math.sin(this.idleTime * 32) * 0.65;
        this.rightArm.rotation.x = -2.1 - Math.sin(this.idleTime * 32) * 0.65;
        this.head.scale.setScalar(1.16 + Math.abs(shake) * 0.1);
        this.bodyGroup.scale.set(1.08, 0.92, 1.08);
      } else if (this.moodPose === 'rage_shake') {
        // Stage 2 heated shopper: foot-stomp, side-to-side rage tremble & swelling head!
        const shake = Math.sin(this.idleTime * 34);
        this.bodyGroup.rotation.z = shake * 0.11;
        this.bodyGroup.rotation.x = 0.08;
        this.bodyGroup.position.y = Math.abs(Math.sin(this.idleTime * 15)) * 0.075;
        this.rightLeg.rotation.x = Math.sin(this.idleTime * 22) * 0.34;
        this.head.scale.setScalar(1.08 + Math.abs(shake) * 0.055);
        this.bodyGroup.scale.set(1.04, 0.96, 1.04);
      } else if (this.moodPose === 'fidget_tap') {
        // Stage 1 restless queue fidget: gentle toe tap & impatient glancing side-to-side!
        this.bodyGroup.rotation.x = 0.02;
        this.bodyGroup.rotation.z = Math.sin(this.idleTime * 4.5) * 0.04;
        this.rightLeg.rotation.x = Math.max(0, Math.sin(this.idleTime * 12)) * 0.24;
        this.head.rotation.y = Math.sin(this.idleTime * 3.1) * 0.32;
        this.bodyGroup.scale.set(1, 1, 1);
      } else if (this.moodPose === 'sleepy_nod') {
        // Sleepy staff slouched forward, gently bobbing head off to dreamland!
        const nod = Math.sin(this.idleTime * 2.1);
        const breath = Math.sin(this.idleTime * 2.1);
        this.bodyGroup.rotation.x = 0.16;
        this.bodyGroup.rotation.z = Math.sin(this.idleTime * 1.1) * 0.04;
        this.head.rotation.x = 0.24 + Math.max(0, nod) * 0.22;
        this.leftArm.rotation.x = 0.12;
        this.rightArm.rotation.x = 0.12;
        this.bodyGroup.scale.set(1 + breath * 0.02, 1 - breath * 0.025, 1 + breath * 0.02);
      } else {
        // Alive subtle idle breathing + heavy-load lean even while standing
        const breath = Math.sin(this.idleTime * 3.1);
        this.bodyGroup.rotation.x = heavyLoad ? -0.09 : 0;
        this.bodyGroup.scale.set(1 + breath * 0.016, 1 - breath * 0.016, 1 + breath * 0.016);
      }
    }

    // 3. Apply one-shot comedy emote overlay on top!
    this.applyEmoteOverlay(dt);
  }

  private applyEmoteOverlay(dt: number): void {
    if (this.emoteTimer <= 0 || this.activeEmote === 'none') return;
    this.emoteTimer = Math.max(0, this.emoteTimer - dt);
    const u = 1 - this.emoteTimer / Math.max(0.01, this.emoteDuration);

    if (this.activeEmote === 'happy_hop') {
      const arc = Math.sin(u * Math.PI);
      this.bodyGroup.position.y += arc * 0.56;
      this.leftArm.rotation.x = -2.35 * arc;
      this.rightArm.rotation.x = -2.35 * arc;
      const stretch = 1 + arc * 0.14;
      const squash = 1 / Math.sqrt(stretch);
      this.bodyGroup.scale.set(squash, stretch, squash);
    } else if (this.activeEmote === 'line_hop') {
      // Springy impatient double-hop in queue!
      const hop = Math.abs(Math.sin(u * Math.PI * 2));
      this.bodyGroup.position.y += hop * 0.44;
      this.leftArm.rotation.x = -1.75 * hop;
      this.rightArm.rotation.x = -1.75 * hop;
      this.bodyGroup.scale.set(1 - hop * 0.08, 1 + hop * 0.14, 1 - hop * 0.08);
    } else if (this.activeEmote === 'peek_hop') {
      // Comical tiptoe crane-stretch + side-to-side peeking over the shopper ahead!
      const stretch = Math.sin(u * Math.PI);
      this.bodyGroup.position.y += stretch * 0.34;
      this.bodyGroup.rotation.z = Math.sin(u * Math.PI * 2) * 0.22;
      this.head.rotation.y = Math.sin(u * Math.PI * 2) * 0.5;
      this.bodyGroup.scale.set(1 - stretch * 0.12, 1 + stretch * 0.24, 1 - stretch * 0.12);
    } else if (this.activeEmote === 'shimmy_dance') {
      // Goofy celebratory shoulder/torso shimmy wiggle!
      const w = Math.sin(u * Math.PI * 6);
      const env = Math.sin(u * Math.PI);
      this.bodyGroup.rotation.z = w * 0.22 * env;
      this.bodyGroup.rotation.y = w * 0.28 * env;
      this.bodyGroup.position.y += Math.abs(w) * 0.14 * env;
      this.leftArm.rotation.x = -1.5 + w * 0.7;
      this.rightArm.rotation.x = -1.5 - w * 0.7;
    } else if (this.activeEmote === 'cart_wheelie') {
      // Excited Rush Hour / shelf-grab cart wheelie tilt!
      const arc = Math.sin(u * Math.PI);
      this.cartWheelieTilt = arc * 0.38;
      this.bodyGroup.rotation.x = -0.18 * arc;
      this.bodyGroup.position.y += arc * 0.22;
      this.leftArm.rotation.x = -1.55;
      this.rightArm.rotation.x = -1.55;
    } else if (this.activeEmote === 'victory_spin') {
      // Ecstatic 360-degree post-checkout victory twirl!
      const arc = Math.sin(u * Math.PI);
      this.bodyGroup.position.y += arc * 0.52;
      this.bodyGroup.rotation.y = u * Math.PI * 2;
      this.leftArm.rotation.x = -2.5;
      this.rightArm.rotation.x = -2.5;
      this.bodyGroup.scale.set(1 - arc * 0.08, 1 + arc * 0.14, 1 - arc * 0.08);
    } else if (this.activeEmote === 'victory_dance') {
      // Playful post-checkout disco bounce dance!
      const beat = Math.sin(u * Math.PI * 4);
      this.bodyGroup.position.y += Math.abs(beat) * 0.34;
      this.bodyGroup.rotation.z = beat * 0.24;
      this.leftArm.rotation.x = beat > 0 ? -2.6 : -0.6;
      this.rightArm.rotation.x = beat > 0 ? -0.6 : -2.6;
      this.bodyGroup.scale.set(1 + Math.abs(beat) * 0.08, 1 - Math.abs(beat) * 0.06, 1 + Math.abs(beat) * 0.08);
    } else if (this.activeEmote === 'victory_flip') {
      const arc = Math.sin(u * Math.PI);
      this.bodyGroup.position.y += arc * 1.15;
      this.bodyGroup.rotation.x = u * Math.PI * 2;
      this.leftArm.rotation.x = -2.6;
      this.rightArm.rotation.x = -2.6;
      const landSquash = u > 0.82 ? Math.sin(((u - 0.82) / 0.18) * Math.PI) * 0.2 : 0;
      this.bodyGroup.scale.set(1 + landSquash, 1 - landSquash * 0.8, 1 + landSquash);
    } else if (this.activeEmote === 'mop_spin') {
      // Hilarious cartoon slip-spin + bubbly mop dance!
      const arc = Math.abs(Math.sin(u * Math.PI * 2));
      this.bodyGroup.position.y += arc * 0.36;
      this.bodyGroup.rotation.y = u * Math.PI * 4;
      this.bodyGroup.rotation.z = Math.sin(u * Math.PI * 4) * 0.22;
      this.leftArm.rotation.x = -1.6 + Math.sin(u * Math.PI * 6) * 0.8;
      this.rightArm.rotation.x = -1.6 - Math.sin(u * Math.PI * 6) * 0.8;
      this.bodyGroup.scale.set(1.08, 0.94, 1.08);
    } else if (this.activeEmote === 'startle_jump') {
      const arc = Math.sin(u * Math.PI);
      this.bodyGroup.position.y += arc * 0.72;
      this.leftArm.rotation.x = -2.75 * arc;
      this.rightArm.rotation.x = -2.75 * arc;
      this.head.scale.setScalar(1 + arc * 0.18);
      this.bodyGroup.scale.set(1 - arc * 0.1, 1 + arc * 0.18, 1 - arc * 0.1);
    } else if (this.activeEmote === 'catch_pop') {
      const pop = Math.sin(u * Math.PI) * 0.15;
      this.bodyGroup.scale.set(1 + pop, 1 - pop * 0.65, 1 + pop);
    }

    if (this.emoteTimer <= 0) {
      this.activeEmote = 'none';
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

  /**
   * Releases per-instance materials and speech-bubble CanvasTexture cleanly on character despawn.
   * Shared module-level geometries are intentionally preserved for reuse across future shoppers.
   */
  public dispose(): void {
    this.skinMat.dispose();
    this.shirtMat.dispose();
    this.pantsMat.dispose();
    if (this.bubbleSprite) {
      const mat = this.bubbleSprite.material as THREE.SpriteMaterial;
      mat.map?.dispose();
      mat.dispose();
      this.bubbleSprite = null;
    }
    if (this.turboRing) {
      this.turboRing.geometry.dispose();
      (this.turboRing.material as THREE.Material).dispose();
      this.turboRing = null;
    }
    this.carryAnchor.clear();
    this.carriedMeshes.length = 0;
  }
}
