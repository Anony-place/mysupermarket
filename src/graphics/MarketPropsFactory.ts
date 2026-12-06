import * as THREE from 'three';
import { DepartmentId } from '../game/types';
import {
  createAisleBannerTexture,
  createAwningStripeTexture,
  createExpansionPlotLotTexture,
  createWoodBumpTexture,
} from './TextureFactory';
import { addInkOutline, pbrMat, toonMat } from './ToonMaterials';

const sharedBox = new THREE.BoxGeometry(1, 1, 1);
const sharedCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
const sharedSphere = new THREE.SphereGeometry(0.5, 12, 10);
const sharedTorus = new THREE.TorusGeometry(0.32, 0.13, 8, 12, Math.PI * 1.15);

let cachedWoodBump: THREE.CanvasTexture | null = null;
function woodBump(): THREE.CanvasTexture {
  if (!cachedWoodBump) cachedWoodBump = createWoodBumpTexture(2, 2);
  return cachedWoodBump;
}

/**
 * Oversized, immediately-recognizable composite 3D retail products
 * with calibrated PBR roughness/metalness so shelves look rich and appetizing!
 */
export function createProductMesh(deptId: DepartmentId): THREE.Group {
  const g = new THREE.Group();

  switch (deptId) {
    case 'grocery': {
      // Slatted oak farm basket overflowing with glossy red & green apples + leaf!
      const tray = new THREE.Mesh(
        sharedBox,
        pbrMat(0xb45309, { roughness: 0.72, bumpMap: woodBump(), bumpScale: 0.025 }),
      );
      tray.scale.set(0.46, 0.14, 0.36);
      tray.position.y = 0.07;
      g.add(tray);

      const redMat = pbrMat(0xef4444, { roughness: 0.2, metalness: 0.05 });
      const greenMat = pbrMat(0x22c55e, { roughness: 0.22, metalness: 0.05 });
      const leafMat = pbrMat(0x15803d, { roughness: 0.5 });
      const positions = [
        [-0.12, 0.19, -0.07],
        [0.12, 0.19, -0.07],
        [-0.08, 0.19, 0.08],
        [0.09, 0.19, 0.08],
        [0, 0.29, 0.0],
      ];
      positions.forEach(([x, y, z], idx) => {
        const apple = new THREE.Mesh(sharedSphere, idx === 1 || idx === 3 ? greenMat : redMat);
        apple.scale.set(0.17, 0.15, 0.17);
        apple.position.set(x, y, z);
        g.add(apple);
      });
      const leaf = new THREE.Mesh(sharedBox, leafMat);
      leaf.scale.set(0.08, 0.02, 0.04);
      leaf.position.set(0.05, 0.37, 0);
      leaf.rotation.z = 0.35;
      g.add(leaf);
      break;
    }

    case 'beverages': {
      // 4-pack of glossy citrus soda cans / bottles with chrome pull-tops
      const pack = new THREE.Mesh(sharedBox, pbrMat(0xc2410c, { roughness: 0.6 }));
      pack.scale.set(0.38, 0.12, 0.32);
      pack.position.y = 0.06;
      g.add(pack);

      const canMat = pbrMat(0xf97316, { roughness: 0.24, metalness: 0.45 });
      const chromeMat = pbrMat(0xe2e8f0, { roughness: 0.18, metalness: 0.85 });
      for (const [bx, bz] of [
        [-0.09, -0.07],
        [0.09, -0.07],
        [-0.09, 0.07],
        [0.09, 0.07],
      ]) {
        const b = new THREE.Mesh(sharedCyl, canMat);
        b.scale.set(0.12, 0.3, 0.12);
        b.position.set(bx, 0.24, bz);
        g.add(b);
        const cap = new THREE.Mesh(sharedCyl, chromeMat);
        cap.scale.set(0.11, 0.03, 0.11);
        cap.position.set(bx, 0.4, bz);
        g.add(cap);
      }
      break;
    }

    case 'dairy': {
      // Tall gabled organic milk carton with vivid sky-blue label & white cap
      const body = new THREE.Mesh(sharedBox, pbrMat(0xf8fafc, { roughness: 0.32 }));
      body.scale.set(0.28, 0.34, 0.28);
      body.position.y = 0.17;
      g.add(body);

      const band = new THREE.Mesh(sharedBox, pbrMat(0x0284c7, { roughness: 0.35 }));
      band.scale.set(0.3, 0.14, 0.3);
      band.position.y = 0.18;
      g.add(band);

      const gable = new THREE.Mesh(sharedBox, pbrMat(0x38bdf8, { roughness: 0.28 }));
      gable.scale.set(0.26, 0.09, 0.14);
      gable.position.y = 0.37;
      g.add(gable);

      const cap = new THREE.Mesh(sharedCyl, pbrMat(0x0369a1, { roughness: 0.25 }));
      cap.scale.set(0.08, 0.05, 0.08);
      cap.position.set(0.05, 0.41, 0.07);
      g.add(cap);
      break;
    }

    case 'snacks': {
      // Plump golden foil potato chip bag with red racing stripe & sealed foil edges
      const bag = new THREE.Mesh(sharedBox, pbrMat(0xf59e0b, { roughness: 0.28, metalness: 0.25 }));
      bag.scale.set(0.34, 0.4, 0.18);
      bag.position.y = 0.2;
      g.add(bag);

      const stripe = new THREE.Mesh(sharedBox, pbrMat(0xdc2626, { roughness: 0.3 }));
      stripe.scale.set(0.36, 0.12, 0.195);
      stripe.position.y = 0.22;
      g.add(stripe);

      const foil = new THREE.Mesh(sharedBox, pbrMat(0xfef08a, { roughness: 0.2, metalness: 0.6 }));
      foil.scale.set(0.35, 0.04, 0.08);
      foil.position.y = 0.41;
      g.add(foil);
      break;
    }

    case 'frozen': {
      // Frosty gelato tub with domed lid & cyan icy stripe
      const tub = new THREE.Mesh(sharedCyl, pbrMat(0x06b6d4, { roughness: 0.3 }));
      tub.scale.set(0.34, 0.28, 0.34);
      tub.position.y = 0.14;
      g.add(tub);

      const lid = new THREE.Mesh(sharedCyl, pbrMat(0xe0f2fe, { roughness: 0.22 }));
      lid.scale.set(0.37, 0.07, 0.37);
      lid.position.y = 0.3;
      g.add(lid);

      const berry = new THREE.Mesh(sharedSphere, pbrMat(0xf472b6, { roughness: 0.25 }));
      berry.scale.set(0.14, 0.08, 0.14);
      berry.position.y = 0.35;
      g.add(berry);
      break;
    }

    case 'household': {
      // Sculpted teal laundry jug with side handle & bright yellow measuring cap
      const jug = new THREE.Mesh(sharedBox, pbrMat(0x0f766e, { roughness: 0.32 }));
      jug.scale.set(0.32, 0.38, 0.24);
      jug.position.y = 0.19;
      g.add(jug);

      const label = new THREE.Mesh(sharedBox, pbrMat(0xf8fafc, { roughness: 0.45 }));
      label.scale.set(0.24, 0.18, 0.26);
      label.position.y = 0.2;
      g.add(label);

      const cap = new THREE.Mesh(sharedCyl, pbrMat(0xfacc15, { roughness: 0.26 }));
      cap.scale.set(0.11, 0.09, 0.11);
      cap.position.set(0.06, 0.42, 0);
      g.add(cap);
      break;
    }

    case 'electronics': {
      // Premium dark obsidian box with glowing violet RGB accent strip & metallic badge
      const techBox = new THREE.Mesh(sharedBox, pbrMat(0x1e293b, { roughness: 0.25, metalness: 0.4 }));
      techBox.scale.set(0.42, 0.3, 0.32);
      techBox.position.y = 0.15;
      g.add(techBox);

      const glow = new THREE.Mesh(
        sharedBox,
        pbrMat(0xc084fc, { emissive: 0x9333ea, emissiveIntensity: 0.85, roughness: 0.15 }),
      );
      glow.scale.set(0.44, 0.07, 0.34);
      glow.position.y = 0.21;
      g.add(glow);
      break;
    }

    case 'croissant': {
      // Parchment bakery tray with golden glazed croissant crescent
      const tray = new THREE.Mesh(sharedBox, pbrMat(0xfef3c7, { roughness: 0.65 }));
      tray.scale.set(0.44, 0.05, 0.34);
      tray.position.y = 0.025;
      g.add(tray);

      const pastry = new THREE.Mesh(sharedTorus, pbrMat(0xd97706, { roughness: 0.45 }));
      pastry.scale.set(0.55, 0.55, 0.55);
      pastry.rotation.x = Math.PI / 2;
      pastry.position.set(0, 0.14, 0.03);
      g.add(pastry);

      const glaze = new THREE.Mesh(sharedSphere, pbrMat(0xf59e0b, { roughness: 0.28 }));
      glaze.scale.set(0.24, 0.14, 0.16);
      glaze.position.set(0, 0.17, -0.02);
      g.add(glaze);
      break;
    }

    case 'smoothie': {
      // Vibrant berry smoothie cup with frosted dome lid & green straw
      const cup = new THREE.Mesh(sharedCyl, pbrMat(0xec4899, { roughness: 0.22 }));
      cup.scale.set(0.24, 0.34, 0.24);
      cup.position.y = 0.17;
      g.add(cup);

      const dome = new THREE.Mesh(
        sharedSphere,
        pbrMat(0xffffff, { roughness: 0.12, transparent: true, opacity: 0.58 }),
      );
      dome.scale.set(0.24, 0.18, 0.24);
      dome.position.y = 0.34;
      g.add(dome);

      const straw = new THREE.Mesh(sharedCyl, pbrMat(0x22c55e, { roughness: 0.3 }));
      straw.scale.set(0.035, 0.22, 0.035);
      straw.position.set(0.04, 0.43, 0);
      straw.rotation.z = -0.2;
      g.add(straw);
      break;
    }

    case 'espresso': {
      // Ceramic espresso cup & saucer with dark crema & kraft coffee sleeve
      const saucer = new THREE.Mesh(sharedCyl, pbrMat(0xf8fafc, { roughness: 0.18 }));
      saucer.scale.set(0.36, 0.05, 0.36);
      saucer.position.y = 0.025;
      g.add(saucer);

      const cup = new THREE.Mesh(sharedCyl, pbrMat(0xfffbeb, { roughness: 0.2 }));
      cup.scale.set(0.23, 0.28, 0.23);
      cup.position.y = 0.17;
      g.add(cup);

      const sleeve = new THREE.Mesh(sharedCyl, pbrMat(0x78350f, { roughness: 0.72 }));
      sleeve.scale.set(0.245, 0.12, 0.245);
      sleeve.position.y = 0.17;
      g.add(sleeve);

      const crema = new THREE.Mesh(sharedCyl, pbrMat(0x451a03, { roughness: 0.15 }));
      crema.scale.set(0.2, 0.03, 0.2);
      crema.position.y = 0.31;
      g.add(crema);
      break;
    }

    case 'pizza': {
      // Kraft pizza box + hot golden pepperoni pie
      const box = new THREE.Mesh(sharedBox, pbrMat(0xfde68a, { roughness: 0.72 }));
      box.scale.set(0.42, 0.07, 0.42);
      box.position.y = 0.035;
      g.add(box);

      const crust = new THREE.Mesh(sharedCyl, pbrMat(0xd97706, { roughness: 0.6 }));
      crust.scale.set(0.36, 0.06, 0.36);
      crust.position.y = 0.09;
      g.add(crust);

      const cheese = new THREE.Mesh(sharedCyl, pbrMat(0xfacc15, { roughness: 0.35 }));
      cheese.scale.set(0.3, 0.03, 0.3);
      cheese.position.y = 0.125;
      g.add(cheese);

      const pepMat = pbrMat(0xdc2626, { roughness: 0.38 });
      for (const [px, pz] of [[-0.08, -0.05], [0.08, -0.04], [0, 0.08]]) {
        const pep = new THREE.Mesh(sharedCyl, pepMat);
        pep.scale.set(0.08, 0.02, 0.08);
        pep.position.set(px, 0.145, pz);
        g.add(pep);
      }
      break;
    }

    case 'sushi': {
      // Bamboo sushi boat tray + 2 maki rolls & salmon nigiri
      const tray = new THREE.Mesh(sharedBox, pbrMat(0x1e293b, { roughness: 0.28 }));
      tray.scale.set(0.42, 0.05, 0.3);
      tray.position.y = 0.025;
      g.add(tray);

      const noriMat = pbrMat(0x0f172a, { roughness: 0.65 });
      const riceMat = pbrMat(0xffffff, { roughness: 0.5 });
      const salmonMat = pbrMat(0xfb7185, { roughness: 0.22 });
      for (const sx of [-0.11, 0.02]) {
        const roll = new THREE.Mesh(sharedCyl, noriMat);
        roll.scale.set(0.11, 0.14, 0.11);
        roll.position.set(sx, 0.11, 0);
        g.add(roll);
        const rice = new THREE.Mesh(sharedCyl, riceMat);
        rice.scale.set(0.085, 0.15, 0.085);
        rice.position.set(sx, 0.115, 0);
        g.add(rice);
      }
      const nigiri = new THREE.Mesh(sharedBox, salmonMat);
      nigiri.scale.set(0.11, 0.08, 0.18);
      nigiri.position.set(0.14, 0.1, 0);
      g.add(nigiri);
      break;
    }

    case 'flowers': {
      // Wrapped floral bouquet with lush petals & green stems
      const wrap = new THREE.Mesh(sharedCyl, pbrMat(0xfef3c7, { roughness: 0.72 }));
      wrap.scale.set(0.2, 0.24, 0.2);
      wrap.position.y = 0.12;
      g.add(wrap);

      const colors = [0xf43f5e, 0xfacc15, 0xec4899, 0xa855f7];
      colors.forEach((col, i) => {
        const ang = (i / colors.length) * Math.PI * 2;
        const blossom = new THREE.Mesh(sharedSphere, pbrMat(col, { roughness: 0.45 }));
        blossom.scale.setScalar(0.14);
        blossom.position.set(Math.cos(ang) * 0.09, 0.28 + (i % 2) * 0.04, Math.sin(ang) * 0.09);
        g.add(blossom);
      });
      break;
    }

    case 'toys': {
      // Vibrant boxed plushie teddy bear
      const bearMat = pbrMat(0xd97706, { roughness: 0.78 });
      const body = new THREE.Mesh(sharedSphere, bearMat);
      body.scale.set(0.24, 0.22, 0.2);
      body.position.y = 0.12;
      g.add(body);

      const head = new THREE.Mesh(sharedSphere, bearMat);
      head.scale.setScalar(0.2);
      head.position.y = 0.28;
      g.add(head);

      const bow = new THREE.Mesh(sharedBox, pbrMat(0xef4444, { roughness: 0.35 }));
      bow.scale.set(0.16, 0.06, 0.08);
      bow.position.set(0, 0.19, 0.1);
      g.add(bow);
      break;
    }

    case 'donuts': {
      // Pink glazed frosted donut box
      const box = new THREE.Mesh(sharedBox, pbrMat(0xfdf2f8, { roughness: 0.5 }));
      box.scale.set(0.4, 0.08, 0.34);
      box.position.y = 0.04;
      g.add(box);
      const donut = new THREE.Mesh(sharedTorus, pbrMat(0xf472b6, { roughness: 0.25 }));
      donut.scale.set(0.52, 0.52, 0.52);
      donut.rotation.x = Math.PI / 2;
      donut.position.y = 0.14;
      g.add(donut);
      break;
    }

    case 'burgers': {
      // Stacked smash cheeseburger
      const bunBottom = new THREE.Mesh(sharedCyl, pbrMat(0xd97706, { roughness: 0.6 }));
      bunBottom.scale.set(0.34, 0.08, 0.34);
      bunBottom.position.y = 0.05;
      g.add(bunBottom);
      const patty = new THREE.Mesh(sharedCyl, pbrMat(0x78350f, { roughness: 0.72 }));
      patty.scale.set(0.36, 0.08, 0.36);
      patty.position.y = 0.12;
      g.add(patty);
      const cheese = new THREE.Mesh(sharedBox, pbrMat(0xfacc15, { roughness: 0.35 }));
      cheese.scale.set(0.32, 0.03, 0.32);
      cheese.position.y = 0.17;
      g.add(cheese);
      const bunTop = new THREE.Mesh(sharedSphere, pbrMat(0xd97706, { roughness: 0.55 }));
      bunTop.scale.set(0.34, 0.18, 0.34);
      bunTop.position.y = 0.22;
      g.add(bunTop);
      break;
    }

    case 'gelato': {
      // Swirl gelato cup with dual colorful scoops
      const cup = new THREE.Mesh(sharedCyl, pbrMat(0xf8fafc, { roughness: 0.35 }));
      cup.scale.set(0.24, 0.18, 0.24);
      cup.position.y = 0.09;
      g.add(cup);
      const s1 = new THREE.Mesh(sharedSphere, pbrMat(0x22d3ee, { roughness: 0.28 }));
      s1.scale.setScalar(0.18);
      s1.position.set(-0.05, 0.23, 0);
      g.add(s1);
      const s2 = new THREE.Mesh(sharedSphere, pbrMat(0xf472b6, { roughness: 0.28 }));
      s2.scale.setScalar(0.17);
      s2.position.set(0.06, 0.25, 0.02);
      g.add(s2);
      break;
    }

    case 'jewelry': {
      // Velvet ring box + sparkling gold diamond ring
      const velvet = new THREE.Mesh(sharedBox, pbrMat(0x1e1b4b, { roughness: 0.75 }));
      velvet.scale.set(0.34, 0.18, 0.32);
      velvet.position.y = 0.09;
      g.add(velvet);
      const band = new THREE.Mesh(sharedTorus, pbrMat(0xeab308, { roughness: 0.18, metalness: 0.85 }));
      band.scale.setScalar(0.34);
      band.position.y = 0.24;
      g.add(band);
      const gem = new THREE.Mesh(sharedSphere, pbrMat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 0.65, roughness: 0.1 }));
      gem.scale.setScalar(0.12);
      gem.position.y = 0.36;
      g.add(gem);
      break;
    }

    case 'sneakers': {
      // Hype red/white sneaker display box
      const shoeBox = new THREE.Mesh(sharedBox, pbrMat(0x1e293b, { roughness: 0.45 }));
      shoeBox.scale.set(0.42, 0.12, 0.32);
      shoeBox.position.y = 0.06;
      g.add(shoeBox);
      const sole = new THREE.Mesh(sharedBox, pbrMat(0xffffff, { roughness: 0.35 }));
      sole.scale.set(0.34, 0.06, 0.16);
      sole.position.y = 0.15;
      g.add(sole);
      const upper = new THREE.Mesh(sharedBox, pbrMat(0xef4444, { roughness: 0.32 }));
      upper.scale.set(0.28, 0.16, 0.15);
      upper.position.set(-0.02, 0.25, 0);
      g.add(upper);
      break;
    }

    case 'perfume': {
      // Crystal amethyst perfume bottle with gold cap
      const flacon = new THREE.Mesh(sharedBox, pbrMat(0xc084fc, { roughness: 0.12, metalness: 0.25 }));
      flacon.scale.set(0.26, 0.28, 0.18);
      flacon.position.y = 0.14;
      g.add(flacon);
      const goldCap = new THREE.Mesh(sharedCyl, pbrMat(0xeab308, { roughness: 0.18, metalness: 0.85 }));
      goldCap.scale.set(0.12, 0.12, 0.12);
      goldCap.position.y = 0.34;
      g.add(goldCap);
      break;
    }
  }

  return g;
}

/**
 * Open-top slatted wooden Warehouse Crate with actual recognizable 3D goods peeking out!
 * Instantly tells players what is inside every Warehouse bay at a single glance.
 */
export function createWarehouseCrate(deptId: DepartmentId, accentColor: number): THREE.Group {
  const g = new THREE.Group();
  const woodMat = pbrMat(0xc88d55, { roughness: 0.76, bumpMap: woodBump(), bumpScale: 0.035 });
  const darkWoodMat = pbrMat(0x92400e, { roughness: 0.8 });
  const accentMat = pbrMat(accentColor, { roughness: 0.38 });

  // Solid crate lower hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.48, 0.8), woodMat);
  hull.position.y = 0.24;
  hull.castShadow = true;
  hull.receiveShadow = true;
  g.add(hull);

  // Corner wooden reinforcement posts
  for (const [cx, cz] of [
    [-0.44, -0.38],
    [0.44, -0.38],
    [-0.44, 0.38],
    [0.44, 0.38],
  ]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.56, 0.1), darkWoodMat);
    post.position.set(cx, 0.28, cz);
    g.add(post);
  }

  // Bold department color stripe around crate waist
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.16, 0.84), accentMat);
  band.position.y = 0.26;
  g.add(band);

  // Two oversized 3D products visibly nestled inside the top of the crate!
  for (const ox of [-0.21, 0.21]) {
    const prod = createProductMesh(deptId);
    prod.scale.setScalar(0.88);
    prod.position.set(ox, 0.46, 0);
    g.add(prod);
  }

  return g;
}

/**
 * Stylized PBR Brick Bakery Oven with warm glowing hearth, granite ledge, & iron chimney.
 */
export function createBakeryOven(): { group: THREE.Group; fireMesh: THREE.Mesh } {
  const group = new THREE.Group();

  const stoneMat = pbrMat(0xc25918, { roughness: 0.78, bumpMap: woodBump(), bumpScale: 0.03 });
  const brickMat = pbrMat(0x9a3412, { roughness: 0.82 });
  const graniteMat = pbrMat(0xfef3c7, { roughness: 0.35, metalness: 0.05 });
  const ironMat = pbrMat(0x1e293b, { roughness: 0.4, metalness: 0.72 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.15, 2.25), brickMat);
  base.position.y = 0.575;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const ledge = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.18, 2.48), graniteMat);
  ledge.position.y = 1.22;
  ledge.castShadow = true;
  group.add(ledge);

  const dome = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.14, 1.35, 16), stoneMat);
  dome.position.y = 1.95;
  dome.castShadow = true;
  group.add(dome);

  const domeCap = new THREE.Mesh(
    new THREE.SphereGeometry(1.06, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    brickMat,
  );
  domeCap.position.y = 2.6;
  group.add(domeCap);

  const archFrame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.84, 1.08), ironMat);
  archFrame.position.set(1.02, 1.72, 0);
  group.add(archFrame);

  const fireMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.64, 0.84),
    pbrMat(0xfb923c, { emissive: 0xf97316, emissiveIntensity: 1.35, roughness: 0.2 }),
  );
  fireMesh.position.set(1.08, 1.7, 0);
  group.add(fireMesh);

  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 2.3, 12), ironMat);
  chimney.position.set(-0.2, 3.8, 0);
  group.add(chimney);

  const chimneyCap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.3, 10), ironMat);
  chimneyCap.position.set(-0.2, 5.05, 0);
  group.add(chimneyCap);

  return { group, fireMesh };
}

/**
 * Glossy PBR Berry Juice Press with glass hopper, brushed steel cap, & spinning fruit blend.
 */
export function createJuicePress(): { group: THREE.Group; spinner: THREE.Group } {
  const group = new THREE.Group();

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.2, 2.15), pbrMat(0xfdf2f8, { roughness: 0.35 }));
  cabinet.position.y = 0.6;
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  group.add(cabinet);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.22, 2.24), pbrMat(0xec4899, { roughness: 0.28 }));
  trim.position.y = 1.24;
  group.add(trim);

  const hopper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.58, 1.28, 18),
    pbrMat(0xfbcfe8, { roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.48 }),
  );
  hopper.position.y = 1.98;
  group.add(hopper);

  const spinner = new THREE.Group();
  spinner.position.y = 1.92;
  const colors = [0xf97316, 0xec4899, 0x84cc16, 0xfacc15];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const fruit = new THREE.Mesh(sharedSphere, pbrMat(colors[i % colors.length], { roughness: 0.24 }));
    fruit.scale.set(0.34, 0.34, 0.34);
    fruit.position.set(Math.cos(angle) * 0.28, ((i % 2) - 0.5) * 0.34, Math.sin(angle) * 0.28);
    spinner.add(fruit);
  }
  group.add(spinner);

  const steelMat = pbrMat(0xe2e8f0, { roughness: 0.2, metalness: 0.8 });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.22, 16), steelMat);
  cap.position.y = 2.68;
  group.add(cap);

  const spout = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.22), steelMat);
  spout.position.set(0.95, 1.56, 0);
  group.add(spout);

  return { group, spinner };
}

/**
 * Brass & Marble Outdoor Espresso Cafe Station with striped canopy.
 */
export function createEspressoMachine(): THREE.Group {
  const group = new THREE.Group();

  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 1.15, 2.15),
    pbrMat(0x78350f, { roughness: 0.68, bumpMap: woodBump(), bumpScale: 0.03 }),
  );
  counter.position.y = 0.575;
  counter.castShadow = true;
  group.add(counter);

  const top = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.14, 2.26), pbrMat(0xfffbeb, { roughness: 0.24 }));
  top.position.y = 1.2;
  group.add(top);

  const brassMat = pbrMat(0xf59e0b, { roughness: 0.22, metalness: 0.78 });
  const machine = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.88, 1.32), brassMat);
  machine.position.set(-0.2, 1.68, 0);
  group.add(machine);

  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.48, 14), brassMat);
  dome.position.set(-0.2, 2.32, 0);
  group.add(dome);

  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(2.85, 0.15, 2.75),
    pbrMat(0xffffff, { map: createAwningStripeTexture('#92400e'), roughness: 0.75 }),
  );
  canopy.position.set(0.1, 3.2, 0);
  canopy.rotation.z = -0.14;
  group.add(canopy);

  const poleMat = pbrMat(0x1e293b, { roughness: 0.35, metalness: 0.6 });
  for (const [px, pz] of [
    [-1.0, -1.0],
    [-1.0, 1.0],
    [1.0, -1.0],
    [1.0, 1.0],
  ]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.0, 10), poleMat);
    pole.position.set(px, 2.2, pz);
    group.add(pole);
  }

  return group;
}

/**
 * Multi-part glossy PBR Drive-Thru sedan with wheel arches, chrome grille, mirrors, tinted glass & headlights!
 */
export function createDriveThruCar(bodyColor: number): THREE.Group {
  const car = new THREE.Group();

  const paintMat = pbrMat(bodyColor, { roughness: 0.22, metalness: 0.24 });
  const glassMat = pbrMat(0x1e3a8a, { roughness: 0.1, metalness: 0.55 });
  const chromeMat = pbrMat(0xe2e8f0, { roughness: 0.16, metalness: 0.88 });
  const wheelMat = pbrMat(0x1e293b, { roughness: 0.88, metalness: 0.05 });

  // Soft contact shadow under car
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 4.55),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.32, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  car.add(shadow);

  // Main chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.66, 4.2), paintMat);
  chassis.position.y = 0.64;
  chassis.castShadow = true;
  car.add(chassis);

  // Sculpted hood taper
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.18, 1.35), paintMat);
  hood.position.set(0, 1.0, 1.28);
  car.add(hood);

  // Roof cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.62, 2.12), paintMat);
  cabin.position.set(0, 1.24, -0.18);
  cabin.castShadow = true;
  car.add(cabin);

  // Tinted wraparound windshield
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.44, 2.2), glassMat);
  windshield.position.set(0, 1.23, -0.18);
  car.add(windshield);

  // Side mirrors
  for (const mx of [-1.05, 1.05]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.18), paintMat);
    mirror.position.set(mx, 1.04, 0.52);
    car.add(mirror);
  }

  // Chrome bumpers + grille
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.18, 0.24), chromeMat);
  frontBumper.position.set(0, 0.42, 2.08);
  car.add(frontBumper);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.22, 0.12), wheelMat);
  grille.position.set(0, 0.66, 2.1);
  car.add(grille);

  const headMat = pbrMat(0xfef08a, { emissive: 0xfde047, emissiveIntensity: 1.1, roughness: 0.15 });
  const tailMat = pbrMat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 0.85, roughness: 0.2 });
  for (const sx of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.12), headMat);
    hl.position.set(sx, 0.68, 2.1);
    car.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.12), tailMat);
    tl.position.set(sx, 0.68, -2.1);
    car.add(tl);
  }

  for (const [wx, wz] of [
    [-1.0, 1.28],
    [1.0, 1.28],
    [-1.0, -1.28],
    [1.0, -1.28],
  ]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.28, 14), wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.39, wz);
    car.add(w);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10), chromeMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(wx, 0.39, wz);
    car.add(hub);
  }

  return car;
}

/**
 * Glossy Obsidian & Gold VIP Limousine with glowing crown hood ornament!
 */
export function createVipLimousine(): THREE.Group {
  const limo = new THREE.Group();

  const blackMat = pbrMat(0x111827, { roughness: 0.16, metalness: 0.35 });
  const goldMat = pbrMat(0xf59e0b, { emissive: 0xd97706, emissiveIntensity: 0.32, roughness: 0.2, metalness: 0.82 });
  const tintMat = pbrMat(0x1e293b, { roughness: 0.08, metalness: 0.6 });
  const wheelMat = pbrMat(0x0f172a, { roughness: 0.88 });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(7.6, 2.5),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.35, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  limo.add(shadow);

  const body = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.78, 2.18), blackMat);
  body.position.y = 0.68;
  body.castShadow = true;
  limo.add(body);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(7.38, 0.14, 2.24), goldMat);
  trim.position.y = 0.66;
  limo.add(trim);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.85, 0.64, 1.9), blackMat);
  roof.position.set(-0.25, 1.32, 0);
  limo.add(roof);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.45, 1.96), tintMat);
  glass.position.set(-0.25, 1.32, 0);
  limo.add(glass);

  const ornament = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), goldMat);
  ornament.position.set(3.48, 1.24, 0);
  limo.add(ornament);

  const headMat = pbrMat(0xfef08a, { emissive: 0xfde047, emissiveIntensity: 1.2, roughness: 0.1 });
  for (const sz of [-0.68, 0.68]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.38), headMat);
    hl.position.set(3.66, 0.72, sz);
    limo.add(hl);
  }

  for (const [wx, wz] of [
    [-2.4, -1.08],
    [-2.4, 1.08],
    [2.3, -1.08],
    [2.3, 1.08],
  ]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.28, 14), wheelMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.41, wz);
    limo.add(w);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.3, 10), goldMat);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(wx, 0.41, wz);
    limo.add(hub);
  }

  return limo;
}

/**
 * Glowing Mystery Booster Gift Crate with crisp toon outline & gold ribbon.
 */
export function createMysteryCrate(): THREE.Group {
  const g = new THREE.Group();
  const boxMat = toonMat(0x7c3aed, { emissive: 0x6d28d9, emissiveIntensity: 0.48 });
  const ribbonMat = pbrMat(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 0.55, roughness: 0.22, metalness: 0.6 });

  const cube = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.96, 0.96), boxMat);
  cube.position.y = 0.74;
  cube.castShadow = true;
  addInkOutline(cube, 1.06);
  g.add(cube);

  const rib1 = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.0, 0.22), ribbonMat);
  rib1.position.y = 0.74;
  g.add(rib1);

  const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.0, 1.02), ribbonMat);
  rib2.position.y = 0.74;
  g.add(rib2);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.78, 1.12, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  g.add(ring);

  return g;
}

/**
 * Glowing Golden Express Delivery Pallet for the Delivery Truck Unloading Rush mini-event!
 */
export function createExpressDeliveryPallet(): THREE.Group {
  const g = new THREE.Group();
  const pallet = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 1.1), pbrMat(0xb45309, { roughness: 0.75 }));
  pallet.position.y = 0.07;
  g.add(pallet);

  const crate = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.82, 0.88),
    pbrMat(0xfacc15, { emissive: 0xd97706, emissiveIntensity: 0.45, roughness: 0.28, metalness: 0.35 }),
  );
  crate.position.y = 0.55;
  addInkOutline(crate, 1.055);
  g.add(crate);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.84, 1.2, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  g.add(ring);

  return g;
}

export function createCafeTableWithUmbrella(stripeHex: string): THREE.Group {
  const g = new THREE.Group();
  const poleMat = pbrMat(0x334155, { roughness: 0.35, metalness: 0.6 });
  const tableMat = pbrMat(0xfffbeb, { roughness: 0.28 });
  const chairMat = pbrMat(0x0f766e, { roughness: 0.45 });

  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.09, 16), tableMat);
  tableTop.position.y = 0.86;
  tableTop.castShadow = true;
  g.add(tableTop);

  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.55, 10), poleMat);
  leg.position.y = 1.28;
  g.add(leg);

  const umbrella = new THREE.Mesh(
    new THREE.ConeGeometry(1.6, 0.58, 12),
    pbrMat(0xffffff, { map: createAwningStripeTexture(stripeHex), roughness: 0.72 }),
  );
  umbrella.position.y = 2.68;
  umbrella.castShadow = true;
  g.add(umbrella);

  for (const cx of [-1.04, 1.04]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.46), chairMat);
    seat.position.set(cx, 0.5, 0);
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.46, 0.46), chairMat);
    back.position.set(cx + (cx > 0 ? 0.2 : -0.2), 0.73, 0);
    g.add(back);
  }

  return g;
}

export function createMarketAwningStall(stripeHex: string, goodsColor: number): THREE.Group {
  const g = new THREE.Group();
  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(2.65, 0.94, 1.28),
    pbrMat(0xb45309, { roughness: 0.74, bumpMap: woodBump(), bumpScale: 0.03 }),
  );
  counter.position.y = 0.47;
  counter.castShadow = true;
  g.add(counter);

  const goodsMat = pbrMat(goodsColor, { roughness: 0.26 });
  for (let i = -1; i <= 1; i++) {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), goodsMat);
    mound.scale.set(1.2, 0.68, 1.0);
    mound.position.set(i * 0.78, 1.04, 0);
    g.add(mound);
  }

  const poleMat = pbrMat(0x78350f, { roughness: 0.7 });
  for (const px of [-1.22, 1.22]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.35, 8), poleMat);
    p.position.set(px, 1.18, -0.52);
    g.add(p);
  }

  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(2.86, 0.14, 1.64),
    pbrMat(0xffffff, { map: createAwningStripeTexture(stripeHex), roughness: 0.72 }),
  );
  awning.position.set(0, 2.34, 0.05);
  awning.rotation.x = 0.22;
  g.add(awning);

  return g;
}

/**
 * Lush decorative indoor ceramic planter with stylized broadleaf foliage for commercial polish.
 */
export function createIndoorPlanter(potColor = 0xffffff): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.3, 0.56, 12),
    pbrMat(potColor, { roughness: 0.32 }),
  );
  pot.position.y = 0.28;
  pot.castShadow = true;
  g.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 10), pbrMat(0x573b26, { roughness: 0.9 }));
  soil.position.y = 0.55;
  g.add(soil);

  const leafMat1 = pbrMat(0x16a34a, { roughness: 0.42 });
  const leafMat2 = pbrMat(0x22c55e, { roughness: 0.38 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), i % 2 === 0 ? leafMat1 : leafMat2);
    leaf.scale.set(0.75, 1.45, 0.55);
    leaf.position.set(Math.cos(a) * 0.22, 0.88 + (i % 2) * 0.12, Math.sin(a) * 0.22);
    leaf.rotation.set(Math.sin(a) * 0.35, -a, -Math.cos(a) * 0.35);
    g.add(leaf);
  }
  return g;
}

export function createShoppingCart(): THREE.Group {
  const cart = new THREE.Group();
  const metalMat = pbrMat(0xcbd5e1, { roughness: 0.22, metalness: 0.82 });
  const handleMat = pbrMat(0x0f766e, { roughness: 0.35 });
  const wheelMat = pbrMat(0x1e293b, { roughness: 0.85 });

  const basket = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.36, 0.68),
    pbrMat(0x94a3b8, { roughness: 0.25, metalness: 0.7, transparent: true, opacity: 0.72 }),
  );
  basket.position.set(0, 0.62, 0.08);
  cart.add(basket);

  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.055, 0.72), handleMat);
  rim.position.set(0, 0.8, 0.08);
  cart.add(rim);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.56, 8), handleMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 0.86, -0.28);
  cart.add(handle);

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.62), metalMat);
  base.position.set(0, 0.2, 0.06);
  cart.add(base);

  for (const [wx, wz] of [
    [-0.22, -0.2],
    [0.22, -0.2],
    [-0.22, 0.32],
    [0.22, 0.32],
  ]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 8), wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.08, wz);
    cart.add(wheel);
  }

  return cart;
}

export function createDeliveryTruck(): THREE.Group {
  const truck = new THREE.Group();

  const cargo = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.75, 2.6), pbrMat(0xf8fafc, { roughness: 0.34 }));
  cargo.position.set(-0.8, 1.88, 0);
  cargo.castShadow = true;
  truck.add(cargo);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(5.85, 0.58, 2.64), pbrMat(0x0f766e, { roughness: 0.32 }));
  stripe.position.set(-0.8, 1.88, 0);
  truck.add(stripe);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.15, 2.42), pbrMat(0xf59e0b, { roughness: 0.24, metalness: 0.18 }));
  cab.position.set(3.12, 1.58, 0);
  cab.castShadow = true;
  truck.add(cab);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.86, 2.08), pbrMat(0x0f172a, { roughness: 0.1, metalness: 0.6 }));
  glass.position.set(4.18, 1.9, 0);
  truck.add(glass);

  const chromeMat = pbrMat(0xe2e8f0, { roughness: 0.18, metalness: 0.85 });
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 2.48), chromeMat);
  bumper.position.set(4.2, 0.68, 0);
  truck.add(bumper);

  const wheelMat = pbrMat(0x1e293b, { roughness: 0.88 });
  for (const [wx, wz] of [
    [-2.5, -1.28],
    [-2.5, 1.28],
    [0.5, -1.28],
    [0.5, 1.28],
    [3.15, -1.28],
    [3.15, 1.28],
  ]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.36, 14), wheelMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.52, wz);
    truck.add(w);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.38, 10), chromeMat);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(wx, 0.52, wz);
    truck.add(hub);
  }

  return truck;
}

export function createCashStack(): THREE.Group {
  const g = new THREE.Group();
  const bill = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.15, 0.3),
    pbrMat(0x22c55e, { emissive: 0x15803d, emissiveIntensity: 0.24, roughness: 0.38 }),
  );
  bill.position.y = 0.075;
  g.add(bill);

  const band = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.32), pbrMat(0xfef08a, { roughness: 0.3 }));
  band.position.y = 0.075;
  g.add(band);
  return g;
}

export function createSpillDecal(): THREE.Group {
  const g = new THREE.Group();
  const puddleMat = pbrMat(0x38bdf8, { roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.82 });
  const main = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.03, 14), puddleMat);
  main.position.y = 0.015;
  g.add(main);

  const lobe = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.03, 10), puddleMat);
  lobe.position.set(0.44, 0.015, 0.24);
  g.add(lobe);

  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.44, 4), pbrMat(0xfacc15, { roughness: 0.35 }));
  cone.position.set(-0.55, 0.22, -0.35);
  addInkOutline(cone, 1.07);
  g.add(cone);

  return g;
}

export function createBroomMesh(): THREE.Group {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.35, 8), pbrMat(0xd97706, { roughness: 0.65 }));
  handle.position.y = 0.68;
  g.add(handle);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.16), pbrMat(0x38bdf8, { roughness: 0.5 }));
  head.position.y = 0.07;
  g.add(head);
  return g;
}

/**
 * Italian Stone-Fired Brick Pizza Oven for the West Food Court Wing!
 */
export function createPizzaOvenStation(): THREE.Group {
  const g = new THREE.Group();
  const baseMat = pbrMat(0xfef3c7, { roughness: 0.65 });
  const brickMat = pbrMat(0xb91c1c, { roughness: 0.78 });
  const ironMat = pbrMat(0x1e293b, { roughness: 0.32, metalness: 0.62 });
  const glowMat = pbrMat(0xffedd5, { emissive: 0xf97316, emissiveIntensity: 1.5, roughness: 0.2 });

  const hearth = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.12, 2.35), baseMat);
  hearth.position.y = 0.56;
  hearth.castShadow = true;
  hearth.receiveShadow = true;
  g.add(hearth);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.12, 2.55), pbrMat(0xf8fafc, { roughness: 0.22 }));
  counter.position.y = 1.16;
  g.add(counter);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.1, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    brickMat,
  );
  dome.position.y = 1.18;
  dome.castShadow = true;
  addInkOutline(dome, 1.03);
  g.add(dome);

  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.66, 0.96), glowMat);
  mouth.position.set(1.04, 1.54, 0);
  g.add(mouth);

  const arch = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.8, 1.14), ironMat);
  arch.position.set(0.98, 1.54, 0);
  g.add(arch);

  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.35, 12), ironMat);
  chimney.position.set(-0.2, 2.6, 0);
  g.add(chimney);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.28, 12), ironMat);
  cap.position.set(-0.2, 3.32, 0);
  g.add(cap);

  return g;
}

/**
 * Japanese Cedar Conveyor Sushi Bar Station with glowing paper lanterns!
 */
export function createSushiBarStation(): THREE.Group {
  const g = new THREE.Group();
  const cedarMat = pbrMat(0xd9a066, { roughness: 0.62, bumpMap: woodBump(), bumpScale: 0.03 });
  const darkMat = pbrMat(0x0f172a, { roughness: 0.32, metalness: 0.35 });
  const redMat = pbrMat(0xe11d48, { roughness: 0.45 });
  const lanternMat = pbrMat(0xfef3c7, { emissive: 0xfb7185, emissiveIntensity: 0.85, roughness: 0.3 });

  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.1, 2.6), cedarMat);
  counter.position.y = 0.55;
  counter.castShadow = true;
  g.add(counter);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.14, 2.72), darkMat);
  belt.position.y = 1.16;
  g.add(belt);

  // Overhead Japanese roof frame + glowing lanterns
  for (const [px, pz] of [[-0.95, -1.05], [-0.95, 1.05], [0.95, -1.05], [0.95, 1.05]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.9, 10), darkMat);
    post.position.set(px, 2.1, pz);
    g.add(post);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 2.9), redMat);
  roof.position.y = 3.05;
  addInkOutline(roof, 1.03);
  g.add(roof);

  for (const lz of [-0.7, 0, 0.7]) {
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), lanternMat);
    lantern.scale.set(0.85, 1.25, 0.85);
    lantern.position.set(1.18, 2.65, lz);
    g.add(lantern);
  }

  return g;
}

/**
 * Glowing Retro Arcade Cabinet for the passive-income Mega-Mall Arcade Zone!
 */
export function createArcadeCabinet(accentColor: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = pbrMat(accentColor, { roughness: 0.35, metalness: 0.15 });
  const darkMat = pbrMat(0x0f172a, { roughness: 0.45 });
  const screenMat = pbrMat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 0.95, roughness: 0.15 });
  const marqueeMat = pbrMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.0, roughness: 0.2 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.2, 1.05), bodyMat);
  base.position.y = 1.1;
  base.castShadow = true;
  addInkOutline(base, 1.04);
  g.add(base);

  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.66, 0.12), screenMat);
  screen.position.set(0, 1.48, 0.5);
  screen.rotation.x = -0.18;
  g.add(screen);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.18, 0.48), darkMat);
  deck.position.set(0, 1.02, 0.65);
  g.add(deck);

  const stick = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), pbrMat(0xef4444, { roughness: 0.25 }));
  stick.position.set(-0.24, 1.18, 0.72);
  g.add(stick);

  const marquee = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.28, 0.18), marqueeMat);
  marquee.position.set(0, 2.02, 0.52);
  g.add(marquee);

  return g;
}

/**
 * Giant colorful 3D Spinning Lucky Prize Wheel Stand in the Mega-Mall Lobby!
 */
export function createLobbyPrizeWheel3D(): { group: THREE.Group; wheelDisc: THREE.Group } {
  const group = new THREE.Group();
  const goldMat = pbrMat(0xf59e0b, { roughness: 0.24, metalness: 0.68 });
  const baseMat = pbrMat(0x0f172a, { roughness: 0.42 });

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.86, 0.45, 16), baseMat);
  ped.position.y = 0.225;
  group.add(ped);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.75, 12), goldMat);
  pole.position.y = 1.25;
  group.add(pole);

  const wheelDisc = new THREE.Group();
  wheelDisc.position.set(0, 2.05, 0.16);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.11, 10, 24), goldMat);
  wheelDisc.add(rim);

  const sliceColors = [0x10b981, 0xf59e0b, 0x0ea5e9, 0xec4899, 0x8b5cf6, 0xef4444];
  const sliceAngle = (Math.PI * 2) / sliceColors.length;
  for (let i = 0; i < sliceColors.length; i++) {
    const wedge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 0.14, 6, 1, false, i * sliceAngle, sliceAngle),
      pbrMat(sliceColors[i], { roughness: 0.35 }),
    );
    wedge.rotation.x = Math.PI / 2;
    wheelDisc.add(wedge);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.22, 12), goldMat);
  hub.rotation.x = Math.PI / 2;
  wheelDisc.add(hub);
  group.add(wheelDisc);

  // Top red pointer arrow
  const pointer = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 4), pbrMat(0xef4444, { roughness: 0.3 }));
  pointer.rotation.x = Math.PI;
  pointer.position.set(0, 3.12, 0.22);
  group.add(pointer);

  return { group, wheelDisc };
}

/**
 * Tiered Marble Entrance Plaza Water Fountain with shimmering aqua water tiers!
 */
export function createPlazaFountain(): { group: THREE.Group; waterJet: THREE.Mesh } {
  const group = new THREE.Group();
  const stoneMat = pbrMat(0xf1f5f9, { roughness: 0.52 });
  const waterMat = pbrMat(0x38bdf8, {
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.85,
  });

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 0.52, 20), stoneMat);
  rim.position.y = 0.26;
  rim.receiveShadow = true;
  group.add(rim);

  const pool = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 0.12, 20), waterMat);
  pool.position.y = 0.48;
  group.add(pool);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 1.35, 14), stoneMat);
  pillar.position.y = 0.92;
  group.add(pillar);

  const upperBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.55, 0.28, 16), stoneMat);
  upperBowl.position.y = 1.55;
  group.add(upperBowl);

  const waterJet = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.9, 12), waterMat);
  waterJet.position.y = 2.02;
  group.add(waterJet);

  return { group, waterJet };
}

/**
 * Food Court Bistro Dining Table + 2 Chairs + Striped Umbrella!
 */
export function createBistroDiningSet(umbrellaHex: string): THREE.Group {
  const g = new THREE.Group();
  const tableMat = pbrMat(0xf8fafc, { roughness: 0.35 });
  const metalMat = pbrMat(0x334155, { roughness: 0.32, metalness: 0.65 });
  const seatMat = pbrMat(0xf59e0b, { roughness: 0.55 });

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.28, 0.78, 10), metalMat);
  ped.position.y = 0.39;
  g.add(ped);

  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.1, 16), tableMat);
  top.position.y = 0.82;
  top.castShadow = true;
  g.add(top);

  for (const cx of [-1.05, 1.05]) {
    const chair = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.46, 10), seatMat);
    chair.position.set(cx, 0.23, 0);
    g.add(chair);
  }

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 8), metalMat);
  pole.position.y = 1.65;
  g.add(pole);

  const umbrella = new THREE.Mesh(
    new THREE.ConeGeometry(1.42, 0.52, 12),
    pbrMat(0xffffff, { map: createAwningStripeTexture(umbrellaHex), roughness: 0.72 }),
  );
  umbrella.position.y = 2.8;
  g.add(umbrella);

  return g;
}

/**
 * Pink Glazed Donut Fryer & Sprinkles Bar (Bakery Wing)
 */
export function createDonutStation(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.12, 2.2), pbrMat(0xfdf2f8, { roughness: 0.35 }));
  base.position.y = 0.56;
  g.add(base);
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.18, 2.32), pbrMat(0xf472b6, { roughness: 0.25 }));
  top.position.y = 1.18;
  g.add(top);
  const giantDonut = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.26, 10, 18), pbrMat(0xf472b6, { roughness: 0.22 }));
  giantDonut.position.set(0, 2.25, 0);
  addInkOutline(giantDonut, 1.05);
  g.add(giantDonut);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.7, 10), pbrMat(0xe2e8f0, { roughness: 0.25, metalness: 0.7 }));
  stand.position.y = 1.52;
  g.add(stand);
  return g;
}

/**
 * Sizzling Smash Burger Chrome Grill Station (Food Court Wing)
 */
export function createBurgerGrillStation(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.1, 2.3), pbrMat(0xb45309, { roughness: 0.55 }));
  base.position.y = 0.55;
  g.add(base);
  const grill = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 2.15), pbrMat(0x1e293b, { roughness: 0.4, metalness: 0.7 }));
  grill.position.y = 1.18;
  g.add(grill);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 2.4), pbrMat(0xe2e8f0, { roughness: 0.22, metalness: 0.75 }));
  hood.position.y = 2.65;
  g.add(hood);
  for (const [px, pz] of [[-1.0, -1.0], [-1.0, 1.0], [1.0, -1.0], [1.0, 1.0]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.35, 8), pbrMat(0x475569, { roughness: 0.3, metalness: 0.7 }));
    post.position.set(px, 1.85, pz);
    g.add(post);
  }
  const glow = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 1.4), pbrMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 0.9, roughness: 0.3 }));
  glow.position.y = 1.28;
  g.add(glow);
  return g;
}

/**
 * Pastel Italian Gelato Cart with Striped Parasol (SW Garden & Pet Plaza)
 */
export function createGelatoCartStation(): THREE.Group {
  const g = new THREE.Group();
  const cart = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.05, 1.65), pbrMat(0xecfeff, { roughness: 0.3 }));
  cart.position.y = 0.65;
  g.add(cart);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.2, 1.75), pbrMat(0x06b6d4, { roughness: 0.25 }));
  trim.position.y = 1.18;
  g.add(trim);
  for (const [wx, wz] of [[-0.85, 0.88], [0.85, 0.88], [-0.85, -0.88], [0.85, -0.88]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 10), pbrMat(0x1e293b, { roughness: 0.8 }));
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.28, wz);
    g.add(w);
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 8), pbrMat(0xe2e8f0, { roughness: 0.25, metalness: 0.7 }));
  pole.position.y = 2.0;
  g.add(pole);
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(1.75, 0.58, 12),
    pbrMat(0xffffff, { map: createAwningStripeTexture('#06b6d4'), roughness: 0.7 }),
  );
  roof.position.y = 2.88;
  g.add(roof);
  return g;
}

/**
 * Passive Generator: Pink Claw Machine Cluster (Main Hall SW Corner)
 */
export function createClawMachineCluster(): THREE.Group {
  const g = new THREE.Group();
  const colors = [0xec4899, 0x06b6d4];
  colors.forEach((col, i) => {
    const sub = new THREE.Group();
    sub.position.x = (i - 0.5) * 1.25;
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.95, 1.05), pbrMat(col, { roughness: 0.35 }));
    base.position.y = 0.475;
    sub.add(base);
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 1.05, 1.0),
      pbrMat(0xe0f2fe, { roughness: 0.1, transparent: true, opacity: 0.42 }),
    );
    glass.position.y = 1.48;
    sub.add(glass);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.28, 1.1), pbrMat(col, { emissive: col, emissiveIntensity: 0.35, roughness: 0.28 }));
    cap.position.y = 2.12;
    sub.add(cap);
    // Plushie inside
    const plush = new THREE.Mesh(sharedSphere, pbrMat(0xfacc15, { roughness: 0.5 }));
    plush.scale.setScalar(0.42);
    plush.position.y = 1.18;
    sub.add(plush);
    g.add(sub);
  });
  return g;
}

/**
 * Passive Generator: Cyber VR Arena Pod (Food Court Wing)
 */
export function createVRArenaPod(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.6, 0.24, 16), pbrMat(0x0f172a, { roughness: 0.35, metalness: 0.45 }));
  base.position.y = 0.12;
  g.add(base);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.38, 0.08, 8, 20),
    pbrMat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 1.1, roughness: 0.2 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.26;
  g.add(ring);
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(1.25, 0.12, 8, 16, Math.PI),
    pbrMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.65, roughness: 0.2 }),
  );
  arch.position.y = 0.25;
  g.add(arch);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.9, 0.85), pbrMat(0x1e293b, { roughness: 0.45 }));
  seat.position.y = 0.68;
  g.add(seat);
  return g;
}

/**
 * Passive Generator: VIP Luxury Cinema Lounge (NE Galleria Wing)
 */
export function createCinemaLounge(): THREE.Group {
  const g = new THREE.Group();
  const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.2, 0.24), pbrMat(0x0f172a, { roughness: 0.35 }));
  screenFrame.position.set(0, 1.55, -1.2);
  g.add(screenFrame);
  const screen = new THREE.Mesh(
    new THREE.BoxGeometry(3.3, 1.9, 0.12),
    pbrMat(0x38bdf8, { emissive: 0x2563eb, emissiveIntensity: 0.8, roughness: 0.15 }),
  );
  screen.position.set(0, 1.55, -1.08);
  g.add(screen);
  const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.14, 0.28), pbrMat(0xeab308, { roughness: 0.2, metalness: 0.85 }));
  goldTrim.position.set(0, 2.7, -1.2);
  g.add(goldTrim);
  const carpet = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.06, 3.0), pbrMat(0x991b1b, { roughness: 0.85 }));
  carpet.position.set(0, 0.03, 0.2);
  g.add(carpet);
  for (const sx of [-0.9, 0.9]) {
    const sofa = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.72, 0.88), pbrMat(0xdc2626, { roughness: 0.65 }));
    sofa.position.set(sx, 0.39, 0.85);
    g.add(sofa);
  }
  return g;
}

/**
 * Passive Generator: Luxury Pet Grooming Spa Booth (SW Garden & Pet Plaza)
 */
export function createPetSpaBooth(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.96, 2.1), pbrMat(0xfff1f2, { roughness: 0.35 }));
  base.position.y = 0.48;
  g.add(base);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.18, 2.22), pbrMat(0xf43f5e, { roughness: 0.3 }));
  trim.position.y = 1.02;
  g.add(trim);
  const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.55, 0.55, 14), pbrMat(0x38bdf8, { roughness: 0.15 }));
  tub.position.set(-0.5, 1.32, 0);
  g.add(tub);
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(3.1, 0.16, 2.4),
    pbrMat(0xffffff, { map: createAwningStripeTexture('#f43f5e'), roughness: 0.7 }),
  );
  canopy.position.y = 2.65;
  g.add(canopy);
  for (const [px, pz] of [[-1.3, -0.95], [1.3, -0.95], [-1.3, 0.95], [1.3, 0.95]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.65, 8), pbrMat(0x334155, { roughness: 0.4 }));
    post.position.set(px, 1.82, pz);
    g.add(post);
  }
  return g;
}

/**
 * Passive Generator: EV Supercharger Hub (East Drive-Thru South Apron)
 */
export function createEVChargerHub(): THREE.Group {
  const g = new THREE.Group();
  const pad = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 2.4), pbrMat(0x1e293b, { roughness: 0.75 }));
  pad.position.y = 0.05;
  g.add(pad);
  for (const cx of [-0.95, 0.95]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.95, 0.48), pbrMat(0xf8fafc, { roughness: 0.25 }));
    pillar.position.set(cx, 1.02, -0.55);
    g.add(pillar);
    const glow = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.55, 0.52),
      pbrMat(0x10b981, { emissive: 0x059669, emissiveIntensity: 1.1, roughness: 0.2 }),
    );
    glow.position.set(cx, 1.38, -0.55);
    g.add(glow);
  }
  const solarRoof = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.12, 2.2), pbrMat(0x0f172a, { roughness: 0.2, metalness: 0.75 }));
  solarRoof.position.set(0, 2.68, -0.2);
  solarRoof.rotation.x = 0.12;
  g.add(solarRoof);
  return g;
}

/**
 * Passive Generator: VIP Valet Parking Kiosk (SW Garden Plaza West)
 */
export function createValetBooth(): THREE.Group {
  const g = new THREE.Group();
  const podium = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.15, 1.1), pbrMat(0x0f172a, { roughness: 0.35 }));
  podium.position.y = 0.575;
  g.add(podium);
  const goldTop = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 1.2), pbrMat(0xf59e0b, { roughness: 0.22, metalness: 0.8 }));
  goldTop.position.y = 1.2;
  g.add(goldTop);
  const carpet = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.05, 3.2), pbrMat(0xb91c1c, { roughness: 0.85 }));
  carpet.position.set(0, 0.025, 0.5);
  g.add(carpet);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 2.2), pbrMat(0x0f172a, { roughness: 0.4 }));
  canopy.position.set(0, 2.65, 0);
  g.add(canopy);
  for (const px of [-1.1, 1.1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), pbrMat(0xf59e0b, { roughness: 0.25, metalness: 0.8 }));
    post.position.set(px, 1.3, -0.8);
    g.add(post);
  }
  return g;
}

/**
 * Robotic Warehouse Auto-Loader Forklift (North Warehouse Upgrade)
 */
export function createWarehouseForkliftLoader(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.92, 1.1), pbrMat(0x2563eb, { roughness: 0.32, metalness: 0.25 }));
  body.position.y = 0.62;
  g.add(body);
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.9, 0.72), pbrMat(0x1e293b, { roughness: 0.35, metalness: 0.7 }));
  mast.position.set(0.76, 1.05, 0);
  g.add(mast);
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.16, 0.22, 10),
    pbrMat(0xfacc15, { emissive: 0xf59e0b, emissiveIntensity: 1.1, roughness: 0.2 }),
  );
  beacon.position.set(-0.2, 1.2, 0);
  g.add(beacon);
  for (const [wx, wz] of [[-0.45, -0.58], [-0.45, 0.58], [0.45, -0.58], [0.45, 0.58]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 10), pbrMat(0x0f172a, { roughness: 0.85 }));
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.24, wz);
    g.add(w);
  }
  return g;
}

/**
 * Striped yellow/black Construction Barrier blocking un-expanded wings until bought!
 */
export function createConstructionBarrier(length: number, alongZ = true): THREE.Group {
  const g = new THREE.Group();
  const yellowMat = pbrMat(0xfacc15, { roughness: 0.4 });
  const blackMat = pbrMat(0x0f172a, { roughness: 0.5 });
  const coneMat = pbrMat(0xf97316, { roughness: 0.4 });

  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(alongZ ? 0.18 : length, 0.28, alongZ ? length : 0.18),
    yellowMat,
  );
  rail.position.y = 0.92;
  g.add(rail);

  const count = Math.max(2, Math.floor(length / 2.2));
  for (let i = 0; i <= count; i++) {
    const t = -length / 2 + (i / count) * length;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.12, 0.22), blackMat);
    post.position.set(alongZ ? 0 : t, 0.56, alongZ ? t : 0);
    g.add(post);

    if (i % 2 === 0) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.52, 8), coneMat);
      cone.position.set(alongZ ? 0.42 : t, 0.26, alongZ ? t : 0.42);
      g.add(cone);
    }
  }
  return g;
}

/**
 * Visible "ADJACENT PLOT FOR SALE" surveyed construction lot with blueprint floor pad,
 * 4 corner bollards, and a standing real-estate signpost — vanishes when the player expands!
 */
export function createExpansionPlotLot(
  width: number,
  depth: number,
  title: string,
  priceText: string,
  accentHex: string,
): THREE.Group {
  const g = new THREE.Group();
  const accentNum = parseInt(accentHex.replace('#', ''), 16) || 0xf59e0b;

  // Blueprint survey pad flush on ground
  const padMat = new THREE.MeshBasicMaterial({
    map: createExpansionPlotLotTexture(title, priceText, accentHex),
    transparent: true,
    opacity: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const lotPad = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.8, depth - 0.8), padMat);
  lotPad.rotation.x = -Math.PI / 2;
  lotPad.position.y = 0.012;
  g.add(lotPad);

  // 4 Corner construction bollards
  const postMat = pbrMat(0x1e293b, { roughness: 0.45 });
  const capMat = pbrMat(accentNum, { emissive: accentNum, emissiveIntensity: 0.45, roughness: 0.3 });
  const hw = width / 2 - 0.65;
  const hd = depth / 2 - 0.65;
  for (const [cx, cz] of [
    [-hw, -hd],
    [hw, -hd],
    [-hw, hd],
    [hw, hd],
  ]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.05, 8), postMat);
    post.position.set(cx, 0.525, cz);
    g.add(post);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.24, 8), capMat);
    cap.position.set(cx, 1.12, cz);
    g.add(cap);
  }

  // Standing Real-Estate Signpost
  const signPostMat = pbrMat(0x334155, { roughness: 0.4, metalness: 0.5 });
  for (const sx of [-1.2, 1.2]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.3, 8), signPostMat);
    pole.position.set(sx, 1.15, -hd + 0.5);
    g.add(pole);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.15, 0.16), pbrMat(0x0f172a, { roughness: 0.35 }));
  board.position.set(0, 1.95, -hd + 0.5);
  addInkOutline(board, 1.03);
  g.add(board);

  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 0.96),
    new THREE.MeshBasicMaterial({
      map: createAisleBannerTexture(`PLOT: ${title.toUpperCase()}`, `EXPAND FOR ${priceText}`, accentHex),
    }),
  );
  signFace.position.set(0, 1.95, -hd + 0.6);
  g.add(signFace);

  return g;
}

/**
 * Walk-In Blast Chiller Freezer Unit for the Cold Storage Wing expansion!
 */
export function createBlastChillerUnit(): THREE.Group {
  const g = new THREE.Group();
  const steelMat = pbrMat(0xe2e8f0, { roughness: 0.25, metalness: 0.68 });
  const iceMat = pbrMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.65, roughness: 0.15 });
  const darkMat = pbrMat(0x0f172a, { roughness: 0.35, metalness: 0.5 });

  // Main insulated steel chiller cabinet
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.55, 2.2), steelMat);
  body.position.y = 1.275;
  body.castShadow = true;
  addInkOutline(body, 1.02);
  g.add(body);

  // Twin frosted glass freezer doors with glowing icy blue interior
  for (const dx of [-0.74, 0.74]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.24, 1.95, 0.12), darkMat);
    frame.position.set(dx, 1.15, 1.08);
    g.add(frame);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.72, 0.15), iceMat);
    glass.position.set(dx, 1.15, 1.09);
    g.add(glass);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.16), steelMat);
    handle.position.set(dx > 0 ? 0.26 : -0.26, 1.15, 1.18);
    g.add(handle);
  }

  // Top cooling compressor & frost condenser fans
  const compressor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 1.6), darkMat);
  compressor.position.set(0, 2.82, 0);
  g.add(compressor);
  for (const fx of [-0.75, 0.75]) {
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 12), iceMat);
    fan.rotation.x = Math.PI / 2;
    fan.position.set(fx, 2.82, 0.8);
    g.add(fan);
  }

  // Digital temperature header banner
  const tempSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.44),
    new THREE.MeshBasicMaterial({ map: createAisleBannerTexture('BLAST CHILLER -18°C', '+10% COLD CHAIN PROFIT', '#0284c7') }),
  );
  tempSign.position.set(0, 2.34, 1.16);
  g.add(tempSign);

  return g;
}

/**
 * Sleek Cyber Tech & Gaming Showcase Pod for the Electronics Wing expansion!
 */
export function createTechShowcaseDisplay(): THREE.Group {
  const g = new THREE.Group();
  const obsidianMat = pbrMat(0x0f172a, { roughness: 0.24, metalness: 0.55 });
  const cyanNeon = pbrMat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 1.25, roughness: 0.15 });
  const violetNeon = pbrMat(0xa78bfa, { emissive: 0x7c3aed, emissiveIntensity: 1.1, roughness: 0.18 });

  // Illuminated obsidian display plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.88, 2.1), obsidianMat);
  base.position.y = 0.44;
  base.castShadow = true;
  g.add(base);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.1, 2.22), cyanNeon);
  trim.position.y = 0.88;
  g.add(trim);

  // Curved triple ultra-wide gaming monitors
  for (const [mx, rotY] of [
    [-1.02, 0.28],
    [0, 0],
    [1.02, -0.28],
  ]) {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.72, 0.09), obsidianMat);
    bezel.position.set(mx, 1.62, -0.35);
    bezel.rotation.y = rotY;
    g.add(bezel);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.6, 0.11), mx === 0 ? cyanNeon : violetNeon);
    screen.position.set(mx, 1.62, -0.34);
    screen.rotation.y = rotY;
    g.add(screen);
  }

  // Holographic center prism above plinth
  const holo = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.38, 0),
    pbrMat(0x67e8f9, { emissive: 0x06b6d4, emissiveIntensity: 1.35, roughness: 0.1, transparent: true, opacity: 0.88 }),
  );
  holo.position.set(0, 1.55, 0.48);
  g.add(holo);

  return g;
}

/**
 * Smart Delivery Drone Helipad Hub for the Electronics Wing expansion!
 */
export function createDroneDeliveryHub(): THREE.Group {
  const g = new THREE.Group();
  const padMat = pbrMat(0x1e293b, { roughness: 0.35, metalness: 0.55 });
  const ringMat = pbrMat(0xa855f7, { emissive: 0x8b5cf6, emissiveIntensity: 1.15, roughness: 0.2 });
  const cyanMat = pbrMat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 1.2, roughness: 0.18 });
  const bodyMat = pbrMat(0xf8fafc, { roughness: 0.22, metalness: 0.3 });

  // Hexagonal illuminated landing platform
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.85, 0.28, 6), padMat);
  platform.position.y = 0.14;
  platform.receiveShadow = true;
  g.add(platform);

  const glowRing = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.08, 8, 24), ringMat);
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = 0.3;
  g.add(glowRing);

  // 2 Corner charging pylons
  for (const px of [-1.45, 1.45]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.35, 0.24), padMat);
    pylon.position.set(px, 0.68, -1.0);
    g.add(pylon);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), cyanMat);
    tip.position.set(px, 1.45, -1.0);
    g.add(tip);
  }

  // Hovering quad-rotor delivery drone above the pad
  const drone = new THREE.Group();
  drone.position.set(0, 1.65, 0);
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.26, 0.72), bodyMat);
  addInkOutline(hull, 1.04);
  drone.add(hull);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.76), cyanMat);
  drone.add(visor);
  for (const [rx, rz] of [
    [-0.65, -0.52],
    [0.65, -0.52],
    [-0.65, 0.52],
    [0.65, 0.52],
  ]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.08), padMat);
    arm.position.set(rx * 0.65, 0.05, rz * 0.65);
    drone.add(arm);
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 12), ringMat);
    rotor.position.set(rx, 0.14, rz);
    drone.add(rotor);
  }
  // Carrying parcel underneath drone
  const parcel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.46), pbrMat(0xf59e0b, { roughness: 0.45 }));
  parcel.position.y = -0.32;
  drone.add(parcel);
  g.add(drone);

  return g;
}

export type LitterPropVariant = 'cup' | 'wrapper' | 'box';

let cachedTrashBadgeTex: THREE.CanvasTexture | null = null;
function getTrashBadgeTexture(): THREE.CanvasTexture {
  if (cachedTrashBadgeTex) return cachedTrashBadgeTex;
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(8, 8, 144, 144, 24);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#e2e8f0';
  ctx.stroke();

  // Crisp trash-can icon
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(50, 48, 60, 10);
  ctx.fillRect(68, 36, 24, 12);
  ctx.beginPath();
  ctx.moveTo(54, 64);
  ctx.lineTo(106, 64);
  ctx.lineTo(98, 114);
  ctx.lineTo(62, 114);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(70, 72);
  ctx.lineTo(72, 106);
  ctx.moveTo(80, 72);
  ctx.lineTo(80, 106);
  ctx.moveTo(90, 72);
  ctx.lineTo(88, 106);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 22px Outfit, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TRASH', 80, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedTrashBadgeTex = tex;
  return tex;
}

/**
 * Composite 8-part arcade 3D Trash Bin with spring-hinged flip lid, chrome rim,
 * crisp front TRASH badge, and state-reactive interactive floor ring.
 */
export function createTrashBinModel(): {
  group: THREE.Group;
  lidPivot: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();

  const baseMat = pbrMat(0x1e293b, { roughness: 0.72, metalness: 0.12 });
  const bodyMat = pbrMat(0x0f766e, { roughness: 0.42, metalness: 0.1 });
  const ribMat = pbrMat(0x115e59, { roughness: 0.55 });
  const chromeMat = pbrMat(0xe2e8f0, { roughness: 0.16, metalness: 0.82 });
  const lidMat = pbrMat(0x334155, { roughness: 0.32, metalness: 0.28 });

  // Grounded rubber base ring (y = 0)
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.1, 16), baseMat);
  base.position.y = 0.05;
  base.receiveShadow = true;
  group.add(base);

  // Tapered main bin hull
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.43, 1.02, 16), bodyMat);
  body.position.y = 0.6;
  body.castShadow = true;
  body.receiveShadow = true;
  addInkOutline(body, 1.045);
  group.add(body);

  // Decorative side structural ribs
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 0.06), ribMat);
    rib.position.set(Math.cos(a) * 0.47, 0.58, Math.sin(a) * 0.47);
    rib.rotation.y = -a;
    group.add(rib);
  }

  // Dark inner recess so opening the lid looks genuinely deep
  const inner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.39, 0.08, 16),
    pbrMat(0x090d16, { roughness: 0.95 }),
  );
  inner.position.y = 1.08;
  group.add(inner);

  // Brushed chrome upper rim
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.055, 10, 20), chromeMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.11;
  group.add(rim);

  // Front crisp TRASH badge plaque
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.52, 0.52),
    new THREE.MeshBasicMaterial({ map: getTrashBadgeTexture() }),
  );
  badge.position.set(0, 0.64, 0.49);
  badge.rotation.x = -0.07;
  group.add(badge);

  // Spring-hinged lid pivoted cleanly at rear hinge (z = -0.48, y = 1.13)
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 1.13, -0.48);

  const lidDome = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 0.16, 16), lidMat);
  lidDome.position.set(0, 0.08, 0.48);
  lidDome.castShadow = true;
  addInkOutline(lidDome, 1.045);
  lidPivot.add(lidDome);

  const lidHandle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.09), chromeMat);
  lidHandle.position.set(0, 0.19, 0.66);
  lidPivot.add(lidHandle);

  group.add(lidPivot);

  // Interactive floor proximity ring (shifts emerald for trash tips, amber for crate dump)
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.18, 28), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;
  group.add(ring);

  return { group, lidPivot, ringMat };
}

/**
 * Composite floor litter props (tipped cup, crumpled takeout wrapper, or open snack box)
 * with a bright arcade floor halo so players spot and scoop them effortlessly.
 */
export function createFloorLitterProp(variant: LitterPropVariant): THREE.Group {
  const g = new THREE.Group();

  // Subtle glowing lime-amber pickup ring so litter reads cleanly on cream tiles
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.44, 0.62, 20),
    new THREE.MeshBasicMaterial({
      color: 0x84cc16,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.02;
  g.add(halo);

  if (variant === 'cup') {
    const cupGroup = new THREE.Group();
    cupGroup.position.set(0, 0.16, 0);
    cupGroup.rotation.z = Math.PI * 0.46;
    cupGroup.rotation.y = 0.6;

    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.11, 0.34, 12),
      pbrMat(0xf43f5e, { roughness: 0.42 }),
    );
    addInkOutline(cup, 1.07);
    cupGroup.add(cup);

    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.13, 0.11, 12),
      pbrMat(0xfef3c7, { roughness: 0.78 }),
    );
    cupGroup.add(sleeve);

    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.175, 0.175, 0.045, 12),
      pbrMat(0xf8fafc, { roughness: 0.25 }),
    );
    lid.position.y = 0.18;
    cupGroup.add(lid);

    const straw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.22, 6),
      pbrMat(0x22c55e, { roughness: 0.22 }),
    );
    straw.position.set(0.03, 0.26, 0);
    straw.rotation.z = -0.25;
    cupGroup.add(straw);
    g.add(cupGroup);
  } else if (variant === 'wrapper') {
    const bag = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.24, 0),
      pbrMat(0xd97706, { roughness: 0.85 }),
    );
    bag.scale.set(1.2, 0.68, 0.95);
    bag.position.set(-0.08, 0.16, 0.04);
    bag.rotation.set(0.4, 0.8, 0.2);
    addInkOutline(bag, 1.07);
    g.add(bag);

    const foil = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.14, 0),
      pbrMat(0xe2e8f0, { roughness: 0.22, metalness: 0.72 }),
    );
    foil.position.set(0.19, 0.12, -0.1);
    g.add(foil);

    const crumb = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.04, 0.14),
      pbrMat(0x38bdf8, { roughness: 0.45 }),
    );
    crumb.position.set(0.12, 0.04, 0.18);
    crumb.rotation.y = 0.5;
    g.add(crumb);
  } else {
    // Open mini snack / pizza takeout box
    const boxMat = pbrMat(0xfef3c7, { roughness: 0.76 });
    const stripeMat = pbrMat(0xef4444, { roughness: 0.55 });
    const bottom = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.42), boxMat);
    bottom.position.y = 0.06;
    bottom.rotation.y = 0.35;
    addInkOutline(bottom, 1.06);
    g.add(bottom);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.42), boxMat);
    lid.position.set(-0.08, 0.22, -0.18);
    lid.rotation.set(-0.75, 0.35, 0.12);
    g.add(lid);

    const logo = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.16), stripeMat);
    logo.position.set(-0.08, 0.24, -0.18);
    logo.rotation.set(-0.75, 0.35, 0.12);
    g.add(logo);
  }

  return g;
}

/**
 * Plump glossy knotted charcoal Trash Bag with bright yellow drawstring tie
 * for the player's hilarious wobbly trash-cleanup stack!
 */
export function createCarriedTrashBagMesh(): THREE.Group {
  const g = new THREE.Group();
  const sackMat = pbrMat(0x1e293b, { roughness: 0.28, metalness: 0.12 });
  const tieMat = pbrMat(0xfacc15, { emissive: 0xca8a04, emissiveIntensity: 0.28, roughness: 0.35 });

  const belly = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 1), sackMat);
  belly.scale.set(1.12, 0.82, 0.96);
  belly.position.y = 0.11;
  belly.castShadow = true;
  addInkOutline(belly, 1.055);
  g.add(belly);

  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.025, 8, 14), tieMat);
  tie.rotation.x = Math.PI / 2;
  tie.position.y = 0.27;
  g.add(tie);

  for (const sx of [-0.07, 0.07]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.11, 6), sackMat);
    ear.position.set(sx, 0.33, 0);
    ear.rotation.z = sx < 0 ? 0.45 : -0.45;
    g.add(ear);
  }

  return g;
}



