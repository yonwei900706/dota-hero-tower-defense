import * as THREE from 'three';
import { CreepInstance } from '../types';
import { modelLibrary } from './ModelLibrary';

export interface CreepRig {
  root: THREE.Group;
  body: THREE.Group;
  wingL?: THREE.Mesh;
  wingR?: THREE.Mesh;
  spellBlockDome?: THREE.Mesh;
  enrageAura?: THREE.Mesh;
  spinGroup?: THREE.Group;
  orbitGroup?: THREE.Group;
  slowRing: THREE.Mesh;
  poisonOrb: THREE.Mesh;
  baseY: number;
  lastX: number;
  lastZ: number;
  mixer?: THREE.AnimationMixer;
  modelRevision: number;
}

function mat(
  color: number,
  roughness = 0.6,
  metalness = 0.15,
  emissive = 0x000000,
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

function enableShadows(obj: THREE.Object3D): void {
  obj.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
}

export function createCreepRig(creep: CreepInstance, modelRevision = 0): CreepRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const type = creep.def.type;
  let wingL: THREE.Mesh | undefined;
  let wingR: THREE.Mesh | undefined;
  let spellBlockDome: THREE.Mesh | undefined;
  let enrageAura: THREE.Mesh | undefined;
  let spinGroup: THREE.Group | undefined;
  let orbitGroup: THREE.Group | undefined;
  let mixer: THREE.AnimationMixer | undefined;
  let baseY = 0;

  const modelKey = type === 'terrorblade_illusion' ? 'terrorblade_boss' : type;
  const customTargetHeight =
    type === 'terrorblade_boss'
      ? 3.8
      : type === 'terrorblade_illusion'
      ? 2.6
      : creep.isBoss
      ? 3.2
      : 1.5;
  const customOptions =
    type === 'terrorblade_illusion'
      ? { tintColor: 0x38bdf8, opacity: 0.62 }
      : undefined;

  const custom = modelLibrary.cloneNormalized(modelKey, customTargetHeight, customOptions);
  if (custom) {
    body.add(custom.object);
    mixer = custom.mixer;
    if (creep.isBoss) {
      const auraColor = type === 'terrorblade_boss' ? 0x22d3ee : 0xf97316;
      enrageAura = new THREE.Mesh(
        new THREE.RingGeometry(1.4, 2.2, 28),
        new THREE.MeshBasicMaterial({
          color: auraColor,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
        })
      );
      enrageAura.rotation.x = -Math.PI / 2;
      enrageAura.position.y = 0.12;
      enrageAura.visible = false;
      body.add(enrageAura);
    }
  } else if (type === 'roshan') {
    const res = buildRoshan(body);
    spellBlockDome = res.spellBlockDome;
    enrageAura = res.enrageAura;
  } else if (type === 'pudge_boss') {
    enrageAura = buildPudge(body);
  } else if (type === 'medusa_boss') {
    spellBlockDome = buildMedusa(body);
  } else if (type === 'void_boss') {
    enrageAura = buildFacelessVoid(body);
  } else if (type === 'terrorblade_boss' || type === 'terrorblade_illusion') {
    const wings = buildTerrorblade(body, type === 'terrorblade_illusion');
    wingL = wings.wingL;
    wingR = wings.wingR;
    enrageAura = wings.enrageAura;
  } else if (type === 'pa_boss') {
    enrageAura = buildPhantomAssassin(body);
  } else if (type === 'juggernaut_boss') {
    const res = buildJuggernaut(body);
    spinGroup = res.spinGroup;
    enrageAura = res.enrageAura;
  } else if (type === 'techies_boss') {
    enrageAura = buildTechies(body);
  } else if (type === 'invoker_boss') {
    orbitGroup = buildInvoker(body);
    baseY = 0.25;
  } else if (type === 'catapult') {
    buildCatapult(body);
  } else if (
    type === 'black_dragon' ||
    type === 'black_drake' ||
    type === 'dragon_boss' ||
    type === 'frost_wyrm_boss'
  ) {
    const isBossDragon = type === 'dragon_boss' || type === 'frost_wyrm_boss';
    const scale = isBossDragon ? 1.95 : type === 'black_dragon' ? 1.25 : 0.85;
    const primary =
      type === 'frost_wyrm_boss'
        ? 0x0284c7
        : type === 'dragon_boss'
        ? 0x0f172a
        : type === 'black_dragon'
        ? 0x1e293b
        : 0x334155;
    const accent =
      type === 'frost_wyrm_boss'
        ? 0xbae6fd
        : type === 'dragon_boss'
        ? 0xfacc15
        : type === 'black_dragon'
        ? 0xf59e0b
        : 0x38bdf8;
    const wings = buildDragon(body, primary, accent);
    wingL = wings.wingL;
    wingR = wings.wingR;
    body.scale.setScalar(scale);
    baseY = isBossDragon ? 1.25 : 0.85;
  } else if (type === 'mud_golem' || type === 'golem_boss' || type === 'obsidian_boss') {
    buildGolem(body);
    if (type === 'golem_boss') {
      body.scale.setScalar(1.75);
    } else if (type === 'obsidian_boss') {
      body.scale.setScalar(1.95);
    }
  } else if (type === 'centaur' || type === 'centaur_boss') {
    buildCentaur(body);
    if (type === 'centaur_boss') {
      body.scale.setScalar(1.55);
    }
  } else if (type === 'shadow_fiend_boss' || type === 'doom_boss') {
    const res = buildRoshan(body);
    enrageAura = res.enrageAura;
    if (res.spellBlockDome) res.spellBlockDome.visible = false;
    body.scale.setScalar(type === 'doom_boss' ? 0.92 : 0.82);
  } else {
    buildHumanoidCreep(body, creep);
  }

  enableShadows(body);

  // Frost slow indicator ring
  const ringR = creep.isBoss ? 1.55 : 0.68;
  const slowRing = new THREE.Mesh(
    new THREE.RingGeometry(ringR * 0.85, ringR, 24),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
    })
  );
  slowRing.rotation.x = -Math.PI / 2;
  slowRing.position.y = 0.08;
  slowRing.visible = false;
  root.add(slowRing);

  // Poison indicator orb
  const poisonOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x4ade80 })
  );
  poisonOrb.position.set(0.45, creep.isBoss ? 2.4 : 1.2, 0);
  poisonOrb.visible = false;
  root.add(poisonOrb);

  return {
    root,
    body,
    wingL,
    wingR,
    spellBlockDome,
    enrageAura,
    spinGroup,
    orbitGroup,
    slowRing,
    poisonOrb,
    baseY,
    lastX: 0,
    lastZ: 0,
    mixer,
    modelRevision,
  };
}

function buildHumanoidCreep(body: THREE.Group, creep: CreepInstance): void {
  const cMain = new THREE.Color(creep.def.color).getHex();
  const cAcc = new THREE.Color(creep.def.accentColor).getHex();
  const scale = Math.max(0.75, creep.def.radius / 14);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.36, 0.72, 10),
    mat(cMain, 0.6, 0.25)
  );
  torso.position.y = 0.56;
  body.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), mat(cAcc, 0.5));
  head.position.y = 1.08;
  body.add(head);

  const eyeL = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 6, 6),
    mat(0xfef08a, 0.2, 0.2, 0xfef08a, 1.5)
  );
  eyeL.position.set(-0.08, 1.12, 0.19);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.08;
  body.add(eyeL, eyeR);

  // Weapon / shield silhouette
  const weapon = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.85, 0.14),
    mat(0x94a3b8, 0.3, 0.8)
  );
  weapon.position.set(0.36, 0.78, 0.18);
  weapon.rotation.x = 0.45;
  body.add(weapon);

  body.scale.setScalar(scale);
}

function buildCatapult(body: THREE.Group): void {
  const wood = mat(0x573b26, 0.85, 0.05);
  const iron = mat(0x475569, 0.35, 0.8);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.35, 1.25), wood);
  chassis.position.y = 0.38;
  body.add(chassis);

  // 4 wheels
  const wheelGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.12, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const positions: [number, number][] = [
    [-0.52, -0.4],
    [0.52, -0.4],
    [-0.52, 0.4],
    [0.52, 0.4],
  ];
  for (const [wx, wz] of positions) {
    const w = new THREE.Mesh(wheelGeo, iron);
    w.position.set(wx, 0.26, wz);
    body.add(w);
  }

  // Throwing arm & glowing fire boulder
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), wood);
  arm.position.set(0, 0.82, -0.15);
  arm.rotation.x = -0.45;
  body.add(arm);

  const firePot = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 10),
    mat(0xf97316, 0.2, 0.1, 0xf97316, 2.0)
  );
  firePot.position.set(0, 1.18, -0.35);
  body.add(firePot);
}

function buildCentaur(body: THREE.Group): void {
  const hide = mat(0x991b1b, 0.7, 0.1);
  const gold = mat(0xfbbf24, 0.25, 0.8);

  // Horse body
  const horseBody = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 1.25), hide);
  horseBody.position.y = 0.72;
  body.add(horseBody);

  // Upper warrior torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 0.45), mat(0xb91c1c, 0.55));
  torso.position.set(0, 1.26, 0.35);
  body.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), gold);
  head.position.set(0, 1.78, 0.38);
  body.add(head);

  // Giant war axe
  const axeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 8), mat(0x451a03));
  axeHandle.position.set(0.48, 1.35, 0.52);
  axeHandle.rotation.x = 0.35;
  const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.38), mat(0xcbd5e1, 0.2, 0.9));
  axeHead.position.set(0.48, 1.9, 0.72);
  body.add(axeHandle, axeHead);
}

function buildGolem(body: THREE.Group): void {
  const rock = mat(0x78350f, 0.92, 0.05);
  const core = mat(0xd97706, 0.4, 0.2, 0xd97706, 0.7);

  const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 0), rock);
  torso.position.y = 0.78;
  body.add(torso);

  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), core);
  head.position.set(0, 1.38, 0.12);
  body.add(head);

  const armL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), rock);
  armL.position.set(-0.62, 0.72, 0.15);
  const armR = armL.clone();
  armR.position.x = 0.62;
  body.add(armL, armR);
}

function buildDragon(
  body: THREE.Group,
  color: number,
  accent: number
): { wingL: THREE.Mesh; wingR: THREE.Mesh } {
  const scaleMat = mat(color, 0.4, 0.35);
  const glowMat = mat(accent, 0.2, 0.3, accent, 1.4);

  const torso = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.35, 10), scaleMat);
  torso.rotation.x = Math.PI / 2;
  body.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.48), scaleMat);
  head.position.set(0, 0.12, 0.75);
  body.add(head);

  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 6), glowMat);
  crest.position.set(0, 0.32, 0.72);
  body.add(crest);

  const wingGeo = new THREE.BoxGeometry(1.15, 0.06, 0.65);
  wingGeo.translate(0.58, 0, 0);
  const wingR = new THREE.Mesh(wingGeo, scaleMat);
  wingR.position.set(0.2, 0.1, 0.05);

  const wingGeoL = new THREE.BoxGeometry(1.15, 0.06, 0.65);
  wingGeoL.translate(-0.58, 0, 0);
  const wingL = new THREE.Mesh(wingGeoL, scaleMat);
  wingL.position.set(-0.2, 0.1, 0.05);

  body.add(wingL, wingR);
  return { wingL, wingR };
}

function buildRoshan(body: THREE.Group): {
  spellBlockDome: THREE.Mesh;
  enrageAura: THREE.Mesh;
} {
  const obsidian = mat(0x2d0a0a, 0.55, 0.3);
  const magma = mat(0xf97316, 0.2, 0.2, 0xf97316, 2.2);
  const hornMat = mat(0x1c1917, 0.35, 0.5);

  // Massive stomping legs
  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.95, 10), obsidian);
  legL.position.set(-0.52, 0.48, 0);
  const legR = legL.clone();
  legR.position.x = 0.52;
  body.add(legL, legR);

  // Towering hulking torso
  const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 1), obsidian);
  torso.scale.set(1.15, 1.15, 0.85);
  torso.position.y = 1.65;
  body.add(torso);

  // Glowing magma core on chest
  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), magma);
  chestCore.position.set(0, 1.72, 0.78);
  body.add(chestCore);

  // Giant clawed fists
  const armL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), obsidian);
  armL.position.set(-1.32, 1.35, 0.35);
  const armR = armL.clone();
  armR.position.x = 1.32;
  body.add(armL, armR);

  // Horned Demon Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.65, 0.72), obsidian);
  head.position.set(0, 2.68, 0.28);
  body.add(head);

  // Burning eyes
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), magma);
  eyeL.position.set(-0.2, 2.75, 0.64);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.2;
  body.add(eyeL, eyeR);

  // Sweeping obsidian horns
  const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.15, 8), hornMat);
  hornL.position.set(-0.65, 3.2, 0.15);
  hornL.rotation.z = 0.62;
  const hornR = hornL.clone();
  hornR.position.x = 0.65;
  hornR.rotation.z = -0.62;
  body.add(hornL, hornR);

  // Linken's Sphere Spell Block energy dome
  const spellBlockDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.85, 24, 24),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      wireframe: false,
    })
  );
  spellBlockDome.position.y = 1.6;
  body.add(spellBlockDome);

  // Molten Aegis Enrage ground aura
  const enrageAura = new THREE.Mesh(
    new THREE.RingGeometry(1.4, 2.25, 32),
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    })
  );
  enrageAura.rotation.x = -Math.PI / 2;
  enrageAura.position.y = 0.12;
  enrageAura.visible = false;
  body.add(enrageAura);

  return { spellBlockDome, enrageAura };
}

function buildPudge(body: THREE.Group): THREE.Mesh {
  const flesh = mat(0x9a4c42, 0.75, 0.08);
  const apron = mat(0x5c1818, 0.85);
  const iron = mat(0x94a3b8, 0.25, 0.85);

  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.85, 10), flesh);
  legL.position.set(-0.46, 0.42, 0);
  const legR = legL.clone();
  legR.position.x = 0.46;
  body.add(legL, legR);

  // Massive butcher belly
  const belly = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 14), flesh);
  belly.scale.set(1.08, 1.05, 0.95);
  belly.position.y = 1.48;
  body.add(belly);

  const bib = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 0.15), apron);
  bib.position.set(0, 1.35, 0.92);
  body.add(bib);

  // Head + spiky hair crest
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.65, 0.64), flesh);
  head.position.set(0, 2.52, 0.12);
  body.add(head);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), mat(0x84cc16, 0.2, 0.2, 0x84cc16, 2.0));
  eyeL.position.set(-0.18, 2.6, 0.44);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.18;
  body.add(eyeL, eyeR);

  // Butcher Cleaver (Right hand)
  const cleaver = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.25, 0.48), iron);
  cleaver.position.set(1.22, 1.65, 0.45);
  cleaver.rotation.x = 0.65;
  body.add(cleaver);

  // Curved Iron Meat Hook (Left hand)
  const hook = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.09, 8, 16, Math.PI * 1.35),
    mat(0xe2e8f0, 0.2, 0.9, 0x84cc16, 0.4)
  );
  hook.position.set(-1.18, 1.55, 0.6);
  hook.rotation.y = Math.PI / 2;
  body.add(hook);

  // Swirling green Rot ring
  const rotRing = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 2.0, 28),
    new THREE.MeshBasicMaterial({ color: 0x84cc16, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
  );
  rotRing.rotation.x = -Math.PI / 2;
  rotRing.position.y = 0.12;
  body.add(rotRing);
  return rotRing;
}

function buildMedusa(body: THREE.Group): THREE.Mesh {
  const scales = mat(0x0f766e, 0.45, 0.25);
  const gold = mat(0xfbbf24, 0.25, 0.85);

  // Coiled serpent tail
  const coil1 = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.28, 10, 22), scales);
  coil1.rotation.x = Math.PI / 2;
  coil1.position.y = 0.28;
  body.add(coil1);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.52, 1.25, 12), scales);
  torso.position.y = 1.15;
  body.add(torso);

  const armor = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.58), gold);
  armor.position.y = 1.55;
  body.add(armor);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 12), mat(0x5eead4, 0.5));
  head.position.y = 2.15;
  body.add(head);

  // Crown of glowing snakes
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const snake = new THREE.Mesh(
      new THREE.ConeGeometry(0.1, 0.65, 6),
      mat(0x2dd4bf, 0.3, 0.2, 0x4ade80, 1.4)
    );
    snake.position.set(Math.cos(a) * 0.32, 2.48, Math.sin(a) * 0.32);
    snake.rotation.z = -Math.cos(a) * 0.45;
    snake.rotation.x = Math.sin(a) * 0.45;
    body.add(snake);
  }

  // Mystic Bow
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.07, 8, 20, Math.PI * 1.15), gold);
  bow.position.set(0.65, 1.55, 0.45);
  bow.rotation.y = Math.PI / 2;
  bow.rotation.z = -Math.PI / 2;
  body.add(bow);

  // Mana Shield Dome
  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 22, 22),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22 })
  );
  shield.position.y = 1.45;
  body.add(shield);
  return shield;
}

function buildFacelessVoid(body: THREE.Group): THREE.Mesh {
  const skin = mat(0x581c87, 0.42, 0.35);
  const violet = mat(0xc084fc, 0.2, 0.4, 0xa855f7, 1.8);

  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.9, 10), skin);
  legL.position.set(-0.34, 0.45, 0);
  const legR = legL.clone();
  legR.position.x = 0.34;
  body.add(legL, legR);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.4, 1.15, 12), skin);
  torso.position.y = 1.42;
  body.add(torso);

  // Iconic Faceless Hammerhead
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.35, 10), skin);
  neck.position.y = 2.15;
  const hammer = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.38, 0.46), mat(0x7e22ce, 0.35, 0.4));
  hammer.position.y = 2.42;
  body.add(neck, hammer);

  // Timebreaker Mace
  const maceHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.85, 8), mat(0x1e1b4b, 0.3, 0.8));
  maceHandle.position.set(0.86, 1.55, 0.4);
  maceHandle.rotation.x = 0.5;
  const maceHead = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), violet);
  maceHead.position.set(0.86, 2.25, 0.82);
  body.add(maceHandle, maceHead);

  const aura = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 1.85, 28),
    new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.12;
  body.add(aura);
  return aura;
}

function buildTerrorblade(
  body: THREE.Group,
  isIllusion: boolean
): { wingL: THREE.Mesh; wingR: THREE.Mesh; enrageAura: THREE.Mesh } {
  const armor = isIllusion
    ? new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.55 })
    : mat(0x0f172a, 0.4, 0.55);
  const cyan = mat(0x38bdf8, 0.15, 0.3, 0x0ea5e9, 2.2);

  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.9, 8), armor);
  legL.position.set(-0.34, 0.45, 0);
  const legR = legL.clone();
  legR.position.x = 0.34;
  body.add(legL, legR);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.15, 0.55), armor);
  torso.position.y = 1.48;
  body.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.52, 0.48), armor);
  head.position.y = 2.32;
  body.add(head);

  // Sweeping Demon Horns
  const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.85, 6), cyan);
  hornL.position.set(-0.42, 2.75, 0.1);
  hornL.rotation.z = 0.55;
  const hornR = hornL.clone();
  hornR.position.x = 0.42;
  hornR.rotation.z = -0.55;
  body.add(hornL, hornR);

  // Twin Glowing Warglaives
  const glaiveL = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.08, 6, 14, Math.PI * 1.25), cyan);
  glaiveL.position.set(-0.98, 1.48, 0.35);
  glaiveL.rotation.y = Math.PI / 2;
  const glaiveR = glaiveL.clone();
  glaiveR.position.x = 0.98;
  body.add(glaiveL, glaiveR);

  // Demon Wings
  const wingGeoR = new THREE.BoxGeometry(1.4, 0.85, 0.08);
  wingGeoR.translate(0.7, 0, 0);
  const wingR = new THREE.Mesh(wingGeoR, armor);
  wingR.position.set(0.22, 1.75, -0.32);

  const wingGeoL = new THREE.BoxGeometry(1.4, 0.85, 0.08);
  wingGeoL.translate(-0.7, 0, 0);
  const wingL = new THREE.Mesh(wingGeoL, armor);
  wingL.position.set(-0.22, 1.75, -0.32);
  body.add(wingL, wingR);

  const enrageAura = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 2.1, 28),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
  );
  enrageAura.rotation.x = -Math.PI / 2;
  enrageAura.position.y = 0.12;
  enrageAura.visible = false;
  body.add(enrageAura);

  if (isIllusion) body.scale.setScalar(0.72);
  return { wingL, wingR, enrageAura };
}

function buildPhantomAssassin(body: THREE.Group): THREE.Mesh {
  const cloak = mat(0x134e4a, 0.45, 0.35);
  const bladeMat = mat(0x2dd4bf, 0.15, 0.7, 0x14b8a6, 1.8);

  const robe = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.85, 12), cloak);
  robe.position.y = 0.95;
  body.add(robe);

  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 12), mat(0x0f172a, 0.3, 0.6));
  helm.position.y = 2.05;
  body.add(helm);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.1, 0.28),
    mat(0x2dd4bf, 0.1, 0.3, 0x2dd4bf, 2.2)
  );
  visor.position.set(0, 2.06, 0.25);
  body.add(visor);

  // Twin Assassin Blades
  const bL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.45, 0.22), bladeMat);
  bL.position.set(-0.78, 1.35, 0.48);
  bL.rotation.x = 0.75;
  const bR = bL.clone();
  bR.position.x = 0.78;
  body.add(bL, bR);

  const blurRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.65, 24),
    new THREE.MeshBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.4, side: THREE.DoubleSide })
  );
  blurRing.rotation.x = -Math.PI / 2;
  blurRing.position.y = 0.12;
  body.add(blurRing);
  return blurRing;
}

function buildJuggernaut(body: THREE.Group): { spinGroup: THREE.Group; enrageAura: THREE.Mesh } {
  const armor = mat(0x991b1b, 0.45, 0.45);
  const maskMat = mat(0xf8fafc, 0.3, 0.1);
  const spinGroup = new THREE.Group();
  body.add(spinGroup);

  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.75, 0.3), mat(0x451a03, 0.7));
  legL.position.set(-0.28, 0.38, 0);
  const legR = legL.clone();
  legR.position.x = 0.28;
  spinGroup.add(legL, legR);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.56), armor);
  torso.position.y = 1.25;
  spinGroup.add(torso);

  // Iconic White Samurai Mask
  const mask = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.48), maskMat);
  mask.position.set(0, 2.08, 0.08);
  spinGroup.add(mask);

  const eyeSlit = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.1, 0.1),
    mat(0xf97316, 0.1, 0.2, 0xf97316, 2.2)
  );
  eyeSlit.position.set(0, 2.12, 0.32);
  spinGroup.add(eyeSlit);

  // Flaming Odachi Katana
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 2.1, 0.22),
    mat(0xfbbf24, 0.15, 0.75, 0xf97316, 1.8)
  );
  blade.position.set(0.85, 1.45, 0.65);
  blade.rotation.x = 1.05;
  spinGroup.add(blade);

  const enrageAura = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 2.0, 28),
    new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  enrageAura.rotation.x = -Math.PI / 2;
  enrageAura.position.y = 0.12;
  enrageAura.visible = false;
  body.add(enrageAura);

  return { spinGroup, enrageAura };
}

function buildTechies(body: THREE.Group): THREE.Mesh {
  const wood = mat(0x573b26, 0.8);
  const red = mat(0xdc2626, 0.45, 0.2);

  const cart = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.55, 1.65), wood);
  cart.position.y = 0.55;
  body.add(cart);

  // 4 iron-rimmed wheels
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.16, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.75, -0.55],
    [0.75, -0.55],
    [-0.75, 0.55],
    [0.75, 0.55],
  ]) {
    const w = new THREE.Mesh(wheelGeo, mat(0x475569, 0.4, 0.7));
    w.position.set(wx, 0.36, wz);
    body.add(w);
  }

  // Stacked Crimson Powder Barrels + Brass Mortar Cannon
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.85, 12), red);
  barrel.position.set(-0.28, 1.15, -0.2);
  const mortar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.38, 1.15, 12),
    mat(0xd97706, 0.3, 0.8)
  );
  mortar.position.set(0.25, 1.25, 0.35);
  mortar.rotation.x = 0.55;
  const fuse = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    mat(0xfef08a, 0.1, 0.1, 0xf97316, 2.5)
  );
  fuse.position.set(-0.28, 1.68, -0.2);
  body.add(barrel, mortar, fuse);

  const aura = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 1.95, 24),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.12;
  aura.visible = false;
  body.add(aura);
  return aura;
}

function buildInvoker(body: THREE.Group): THREE.Group {
  const robe = mat(0x991b1b, 0.45, 0.25);
  const gold = mat(0xfbbf24, 0.2, 0.85);

  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.85, 12), robe);
  skirt.position.y = 0.95;
  body.add(skirt);

  const cape = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.55, 0.12), mat(0x7c2d12, 0.5));
  cape.position.set(0, 1.15, -0.45);
  cape.rotation.x = 0.22;
  body.add(cape);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.09, 8, 16), gold);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.78;
  body.add(collar);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), mat(0xfde2cf, 0.5));
  head.position.y = 2.08;
  const hair = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.68, 8), mat(0xfef08a, 0.4));
  hair.position.set(0, 2.45, -0.05);
  body.add(head, hair);

  // Orbiting Quas (Blue), Wex (Violet), Exort (Orange) spheres
  const orbitGroup = new THREE.Group();
  orbitGroup.position.y = 2.15;
  const orbs: [number, number][] = [
    [0x38bdf8, 0],
    [0xc084fc, (Math.PI * 2) / 3],
    [0xf97316, (Math.PI * 4) / 3],
  ];
  for (const [col, ang] of orbs) {
    const s = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 12),
      mat(col, 0.1, 0.2, col, 2.2)
    );
    s.position.set(Math.cos(ang) * 1.15, 0, Math.sin(ang) * 1.15);
    orbitGroup.add(s);
  }
  body.add(orbitGroup);
  return orbitGroup;
}

export function updateCreepRig(
  rig: CreepRig,
  creep: CreepInstance,
  wx: number,
  wz: number,
  time: number,
  dt = 0.016
): void {
  if (rig.mixer) {
    rig.mixer.update(dt);
  }

  const dx = wx - rig.lastX;
  const dz = wz - rig.lastZ;
  if (Math.hypot(dx, dz) > 0.002) {
    rig.body.rotation.y = Math.atan2(dx, dz);
  }
  rig.lastX = wx;
  rig.lastZ = wz;

  rig.root.position.set(wx, 0, wz);

  // Walk bob / stomp / wing flap animation
  if (creep.stunTimer <= 0) {
    const speedFreq = creep.isBoss ? 5.5 : 10;
    const amp = creep.isBoss ? 0.12 : 0.07;
    rig.body.position.y = rig.baseY + Math.abs(Math.sin(time * speedFreq + creep.id)) * amp;
  }

  if (rig.wingL && rig.wingR) {
    const flap = Math.sin(time * 12 + creep.id) * 0.55;
    rig.wingL.rotation.z = -flap;
    rig.wingR.rotation.z = flap;
  }

  if (rig.spinGroup) {
    if (creep.magicImmuneTimer > 0) {
      rig.spinGroup.rotation.y += dt * 18;
    } else {
      rig.spinGroup.rotation.y = 0;
    }
  }

  if (rig.orbitGroup) {
    rig.orbitGroup.rotation.y = time * 2.6;
  }

  rig.slowRing.visible = creep.slowTimer > 0;
  rig.poisonOrb.visible = creep.poisonTimer > 0;
  if (rig.poisonOrb.visible) {
    rig.poisonOrb.position.x = Math.cos(time * 5 + creep.id) * 0.55;
    rig.poisonOrb.position.z = Math.sin(time * 5 + creep.id) * 0.55;
  }

  if (rig.spellBlockDome) {
    rig.spellBlockDome.visible =
      creep.bossKind === 'medusa_boss' ? true : creep.spellBlockCooldown <= 0;
    rig.spellBlockDome.rotation.y = time * 0.8;
  }
  if (rig.enrageAura) {
    const showAura =
      creep.bossKind === 'pudge_boss' ||
      creep.bossKind === 'void_boss' ||
      creep.bossKind === 'pa_boss' ||
      creep.regenTimer > 0 ||
      creep.enraged;
    rig.enrageAura.visible = showAura;
    if (showAura) {
      const s = 1 + Math.sin(time * 8) * 0.1;
      rig.enrageAura.scale.set(s, s, 1);
    }
  }
  if (creep.bossKind === 'terrorblade_boss' && creep.enraged) {
    rig.body.scale.setScalar(1.22);
  }
}
