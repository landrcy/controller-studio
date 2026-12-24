import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ControllerMaterials } from './controllerMaterials';

export interface ExplodablePart {
  obj: THREE.Object3D;
  basePos: THREE.Vector3;
  offset: THREE.Vector3;
  layer: number;
}

function mergeGroupByMaterial(group: THREE.Object3D, skipObjects: Set<THREE.Object3D> = new Set()): void {
  group.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map<THREE.Material, { geoms: THREE.BufferGeometry[]; noShadow: boolean }>();
  const toRemove: THREE.Mesh[] = [];

  const isSkipped = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur && cur !== group) {
      if (skipObjects.has(cur)) return true;
      cur = cur.parent;
    }
    return false;
  };

  group.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh || isSkipped(obj)) return;
    const m = obj as THREE.Mesh;
    if (Array.isArray(m.material)) return;
    let g = m.geometry.clone();
    if (g.index) g = g.toNonIndexed();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') g.deleteAttribute(key);
    }
    const rel = new THREE.Matrix4().multiplyMatrices(invRoot, m.matrixWorld);
    g.applyMatrix4(rel);

    let bucket = buckets.get(m.material);
    if (!bucket) {
      bucket = { geoms: [], noShadow: !!m.userData.noShadow };
      buckets.set(m.material, bucket);
    }
    bucket.geoms.push(g);
    toRemove.push(m);
  });

  if (toRemove.length <= buckets.size) {
    buckets.forEach((b) => b.geoms.forEach((g) => g.dispose()));
    return;
  }

  for (const m of toRemove) {
    m.parent?.remove(m);
    m.geometry.dispose();
  }
  buckets.forEach((b, mat) => {
    const merged = mergeGeometries(b.geoms, false);
    b.geoms.forEach((g) => g.dispose());
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, mat);
    if (b.noShadow) mesh.userData.noShadow = true;
    group.add(mesh);
  });
}

/**
 * Build a TRUE smooth sculpted organic ergonomic shell half (front or back) using smooth compound
 * spheres/tubes/capsules blended seamlessly — ZERO flat ExtrudeGeometry polygon facets & ZERO Z-fighting!
 */
function buildSculptedErgonomicShellHalf(
  isFront: boolean,
  whiteMat: THREE.Material,
  darkMat: THREE.Material
): THREE.Group {
  const grp = new THREE.Group();
  const zSign = isFront ? 1 : -1;

  // 1. Left & Right Smooth Rounded Control Pods (housing D-pad on left, Crystal ABXY on right)
  for (const side of [-1, 1]) {
    const podGeom = new THREE.SphereGeometry(0.92, 32, 22);
    podGeom.scale(1.02, 0.94, 0.42);
    const pod = new THREE.Mesh(podGeom, whiteMat);
    pod.position.set(side * 1.38, 0.34, zSign * 0.16);
    grp.add(pod);

    // 2. Ergonomic Swept Tapered Palm Grip Horn curving gracefully downward & slightly inward/back!
    const gripCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 1.44, 0.32, zSign * 0.14),
      new THREE.Vector3(side * 1.66, -0.34, zSign * 0.08 - 0.08),
      new THREE.Vector3(side * 1.74, -1.04, zSign * 0.04 - 0.24),
      new THREE.Vector3(side * 1.56, -1.66, zSign * 0.02 - 0.42),
    ]);
    const tSegs = 22;
    const rSegs = 22;
    const gGeom = new THREE.TubeGeometry(gripCurve, tSegs, 1.0, rSegs, false);
    const pos = gGeom.attributes.position;
    const center = new THREE.Vector3();
    const vtx = new THREE.Vector3();
    const ring = rSegs + 1;
    for (let i = 0; i <= tSegs; i++) {
      const f = i / tSegs;
      // Full rounded shoulder tapering cleanly to a sleek rounded ergonomic palm tip!
      const rx = 0.64 * (1.0 - f * 0.40) + Math.sin(f * Math.PI) * 0.08;
      const rz = 0.46 * (1.0 - f * 0.34);
      gripCurve.getPointAt(f, center);
      for (let j = 0; j < ring; j++) {
        const idx = i * ring + j;
        vtx.fromBufferAttribute(pos, idx).sub(center);
        // Sculpt only our shell half (front or back) smoothly so front & rear shells separate cleanly!
        vtx.x *= rx;
        vtx.y *= rx * 0.92;
        vtx.z *= rz;
        if (isFront && vtx.z < -0.06) vtx.z = -0.06 + (vtx.z + 0.06) * 0.18;
        if (!isFront && vtx.z > 0.06) vtx.z = 0.06 + (vtx.z - 0.06) * 0.18;
        vtx.add(center);
        pos.setXYZ(idx, vtx.x, vtx.y, vtx.z);
      }
    }
    pos.needsUpdate = true;
    gGeom.computeVertexNormals();
    grp.add(new THREE.Mesh(gGeom, whiteMat));

    // Smooth rounded bottom palm tip cap
    const tipCap = new THREE.Mesh(new THREE.SphereGeometry(0.39, 20, 16), whiteMat);
    tipCap.scale.set(1.0, 0.94, 0.72);
    tipCap.position.set(side * 1.56, -1.66, zSign * 0.02 - 0.42);
    grp.add(tipCap);
  }

  // 3. Smooth Upper Bridge connecting left & right pods behind the touchpad
  const topBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 2.38, 28), whiteMat);
  topBridge.rotation.z = Math.PI / 2;
  topBridge.scale.set(1.0, 1.0, 0.62);
  topBridge.position.set(0, 0.72, zSign * 0.14);
  grp.add(topBridge);

  if (isFront) {
    // Recessed matte-black optical touchpad well frame so the pearl-white touchpad & cyan lightbars pop cleanly!
    const tpWell = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.88, 0.14), darkMat);
    tpWell.position.set(0, 0.68, 0.30);
    grp.add(tpWell);
  } else {
    // Smooth dark central rear body bridge & contoured rubberized grip accents
    const backBridge = new THREE.Mesh(new THREE.BoxGeometry(2.10, 1.18, 0.28), darkMat);
    backBridge.position.set(0, 0.08, -0.22);
    grp.add(backBridge);
  }

  return grp;
}

/** Sleek curved aerodynamic shoulder bumper / trigger extruded from a real contoured arc profile! */
function makeCurvedShoulderGeom(widthX: number, radius: number, thickness: number, arcAngle: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const rOut = radius;
  const rIn = radius - thickness;
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const a = -arcAngle * 0.5 + (i / steps) * arcAngle;
    const x = Math.cos(a) * rOut;
    const y = Math.sin(a) * rOut;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const a = -arcAngle * 0.5 + (i / steps) * arcAngle;
    s.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: widthX,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.020,
    bevelSegments: 3,
  });
  g.translate(0, 0, -widthX * 0.5);
  g.rotateY(Math.PI / 2);
  return g;
}

/** Precision toothed gear for motorized adaptive trigger tensioner */
function makeMiniGear(outerR: number, teeth: number, thick: number): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  const rootR = outerR * 0.78;
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? outerR : rootR;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) sh.moveTo(x, y);
    else sh.lineTo(x, y);
  }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false });
  g.translate(0, 0, -thick * 0.5);
  return g;
}

export class ControllerRig {
  public readonly root = new THREE.Group();
  public readonly layerGroups: THREE.Group[] = [];
  public readonly meshesByLayer = new Map<number, THREE.Mesh[]>();

  private materials: ControllerMaterials;
  private explodables: ExplodablePart[] = [];

  // Animated mechatronic handles
  private leftStickPivot = new THREE.Group();
  private rightStickPivot = new THREE.Group();
  private leftTriggerPivot = new THREE.Group();
  private rightTriggerPivot = new THREE.Group();
  private leftTriggerGear!: THREE.Mesh;
  private rightTriggerGear!: THREE.Mesh;
  private leftRumbleWeight = new THREE.Group();
  private rightRumbleWeight = new THREE.Group();

  constructor(materials: ControllerMaterials) {
    this.materials = materials;
    for (let i = 0; i < 8; i++) {
      const g = new THREE.Group();
      this.layerGroups.push(g);
      this.meshesByLayer.set(i, []);
      this.root.add(g);
    }

    this.buildFrontFaceplate(0);
    this.buildTouchpadAndLightbar(1);
    this.buildButtonsAndDPad(2);
    this.buildHallEffectGimbals(3);
    this.buildAdaptiveTriggers(4);
    this.buildMultilayerPCB(5);
    this.buildHapticsAndBattery(6);
    this.buildChassisAndRearShell(7);

    const skip = new Set<THREE.Object3D>([
      this.leftStickPivot,
      this.rightStickPivot,
      this.leftTriggerPivot,
      this.rightTriggerPivot,
      this.leftTriggerGear,
      this.rightTriggerGear,
      this.leftRumbleWeight,
      this.rightRumbleWeight,
    ]);
    for (const part of this.explodables) {
      mergeGroupByMaterial(part.obj, skip);
    }

    for (let i = 0; i < 8; i++) {
      const list = this.meshesByLayer.get(i)!;
      this.layerGroups[i].traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.castShadow = !m.userData.noShadow;
          m.receiveShadow = !m.userData.noShadow;
          m.userData.baseMat = m.material;
          list.push(m);
        }
      });
    }
  }

  private registerPart(layer: number, obj: THREE.Object3D, offset: [number, number, number]) {
    this.layerGroups[layer].add(obj);
    this.explodables.push({
      obj,
      basePos: obj.position.clone(),
      offset: new THREE.Vector3(offset[0], offset[1], offset[2]),
      layer,
    });
  }

  /** Layer 0: Smooth Ergonomic Pearl-White Shell, Flush DualSense Black Chin Arch & Brushed Titanium Stick Rings (3 parts) */
  private buildFrontFaceplate(layer: number) {
    // 1. Smooth Sculpted Pearl-White Front Upper Shell (compound curved spheres & tapered tubes — zero flat facets!)
    const faceGrp = buildSculptedErgonomicShellHalf(true, this.materials.shellWhite, this.materials.trimBlack);
    this.registerPart(layer, faceGrp, [0, 0.22, 2.38]);

    // 2. Proudly Seated Satin-Black DualSense Lower Chin Trim & Flush Inner-Grip Arch (matches reference photo!)
    const chinGrp = new THREE.Group();
    const chinMain = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.82, 0.34), this.materials.trimBlack);
    chinMain.position.set(0, -0.20, 0.24);
    const chinBevel = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 1.92, 26), this.materials.trimBlack);
    chinBevel.rotation.z = Math.PI / 2;
    chinBevel.scale.set(1.0, 1.0, 0.56);
    chinBevel.position.set(0, -0.22, 0.28);
    // Seamless dark neck joining the black chin into the touchpad well (exact DualSense Y-bridge!)
    const chinNeck = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.46, 0.26), this.materials.trimBlack);
    chinNeck.position.set(0, 0.26, 0.28);
    chinGrp.add(chinMain, chinBevel, chinNeck);

    // Flush Curved Satin-Black Inner Grip Trim hugging the inside wall of each white palm horn!
    for (const side of [-1, 1]) {
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.92, -0.34, 0.24),
        new THREE.Vector3(side * 1.24, -0.62, 0.14),
        new THREE.Vector3(side * 1.38, -1.08, -0.06),
        new THREE.Vector3(side * 1.34, -1.54, -0.32),
      ]);
      const archGeom = new THREE.TubeGeometry(archCurve, 18, 1.0, 14, false);
      const aPos = archGeom.attributes.position;
      const ctr = new THREE.Vector3();
      const v = new THREE.Vector3();
      const rRing = 15;
      for (let i = 0; i <= 18; i++) {
        const f = i / 18;
        const rad = 0.27 * (1.0 - f * 0.42);
        archCurve.getPointAt(f, ctr);
        for (let j = 0; j < rRing; j++) {
          const idx = i * rRing + j;
          v.fromBufferAttribute(aPos, idx).sub(ctr);
          v.x *= rad * 0.92;
          v.y *= rad * 0.92;
          v.z *= rad * 0.85;
          v.add(ctr);
          aPos.setXYZ(idx, v.x, v.y, v.z);
        }
      }
      aPos.needsUpdate = true;
      archGeom.computeVertexNormals();
      chinGrp.add(new THREE.Mesh(archGeom, this.materials.trimBlack));

      // Rounded outer collar pod around each recessed stick socket
      const stickPod = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.43, 0.18, 28), this.materials.trimBlack);
      stickPod.rotation.x = Math.PI / 2;
      stickPod.position.set(side * 0.74, -0.26, 0.43);
      chinGrp.add(stickPod);

      // Deep dark recessed stick sockets on chin front
      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.14, 28), this.materials.siliconChip);
      sock.rotation.x = Math.PI / 2;
      sock.position.set(side * 0.74, -0.26, 0.48);
      chinGrp.add(sock);
    }
    // Crisp 2x5 speaker grille micro-holes + center mute LED slit
    for (let r = 0; r < 2; r++) {
      for (let c = -2; c <= 2; c++) {
        const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 10), this.materials.siliconChip);
        dot.rotation.x = Math.PI / 2;
        dot.position.set(c * 0.068, 0.08 - r * 0.062, 0.53);
        chinGrp.add(dot);
      }
    }
    this.registerPart(layer, chinGrp, [0, -0.20, 2.86]);

    // 3. Twin Hairline-Brushed Titanium Anti-Friction Thumbstick Collar Rings
    const ringsGrp = new THREE.Group();
    for (const sx of [-0.74, 0.74]) {
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.044, 16, 36),
        this.materials.brushedTitanium
      );
      collar.position.set(sx, -0.26, 0.545);
      ringsGrp.add(collar);
    }
    this.registerPart(layer, ringsGrp, [0, -0.14, 3.16]);
  }

  /** Layer 1: Sloped Pearl Touchpad, Capacitive Flex PCB & Glowing Cyan Optical Lightbar Strips (3 parts) */
  private buildTouchpadAndLightbar(layer: number) {
    // 4. Sleek Beveled Pearl-White Capacitive Touchpad seated cleanly inside the dark top well!
    const padGrp = new THREE.Group();
    const padShape = new THREE.Shape();
    padShape.moveTo(-0.68, 1.06);
    padShape.lineTo(0.68, 1.06);
    padShape.lineTo(0.58, 0.28);
    padShape.quadraticCurveTo(0, 0.24, -0.58, 0.28);
    padShape.closePath();
    const padMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(padShape, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.032, bevelSize: 0.026, bevelSegments: 4 }),
      this.materials.shellWhite
    );
    padMesh.position.z = 0.37;
    padGrp.add(padMesh);
    this.registerPart(layer, padGrp, [0, 0.54, 1.98]);

    // 5. Touchpad Capacitive Sensor PCB + Orange Kapton Flex Ribbon
    const padPcbGrp = new THREE.Group();
    const pBoard = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.58, 0.035), this.materials.pcbGold);
    pBoard.position.set(0, 0.66, 0.24);
    const pIc = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.04), this.materials.siliconChip);
    pIc.position.set(0, 0.66, 0.21);
    const flexRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.015), this.materials.ribbonOrange);
    flexRibbon.position.set(0, 0.34, 0.15);
    flexRibbon.rotation.x = 0.52;
    padPcbGrp.add(pBoard, pIc, flexRibbon);
    this.registerPart(layer, padPcbGrp, [0, 0.42, 1.24]);

    // 6. Visible Twin Glowing Cyan RGB Optical Lightbar Strips flanking the Touchpad edges (matches reference photo!)
    const lbGrp = new THREE.Group();
    for (const side of [-1, 1]) {
      const pipe = new THREE.Mesh(new THREE.CapsuleGeometry(0.030, 0.72, 6, 12), this.materials.lightbarCyan);
      pipe.position.set(side * 0.675, 0.67, 0.455);
      pipe.rotation.z = side * 0.125;
      pipe.userData.noShadow = true;
      lbGrp.add(pipe);
    }
    // Subtle lower touchpad cyan accent glow bar
    const botGlow = new THREE.Mesh(new THREE.CapsuleGeometry(0.020, 0.94, 6, 10), this.materials.lightbarCyan);
    botGlow.rotation.z = Math.PI / 2;
    botGlow.position.set(0, 0.26, 0.455);
    botGlow.userData.noShadow = true;
    lbGrp.add(botGlow);
    this.registerPart(layer, lbGrp, [0, 0.78, 1.62]);
  }

  /** Layer 2: 4 Crystal Resin Face Buttons, Sculpted 4-Wedge D-Pad, Silicone Membranes & System Buttons (8 parts) */
  private buildButtonsAndDPad(layer: number) {
    // 7–10. 4 Individually Separating Crystal-Resin Face Buttons (Triangle, Circle, Cross, Square)
    const cx = 1.44;
    const cy = 0.36;
    const d = 0.31;
    const btnSpecs: [number, number, THREE.Material, [number, number, number]][] = [
      [cx, cy + d, this.materials.btnTri, [0.35, 0.42, 2.22]],
      [cx + d, cy, this.materials.btnCir, [0.68, 0.16, 2.22]],
      [cx, cy - d, this.materials.btnCrs, [0.35, -0.14, 2.22]],
      [cx - d, cy, this.materials.btnSqr, [0.06, 0.16, 2.22]],
    ];
    for (const [bx, by, faceMat, off] of btnSpecs) {
      const bg = new THREE.Group();
      bg.position.set(bx, by, 0.56);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.016, 10, 24), this.materials.darkMetal);
      collar.position.z = 0.015;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.142, 0.12, 26), this.materials.trimBlack);
      body.rotation.x = Math.PI / 2;
      const glyphDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.128, 0.022, 26), faceMat);
      glyphDisc.rotation.x = Math.PI / 2;
      glyphDisc.position.z = 0.056;
      const clearDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.134, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
        this.materials.crystalCap
      );
      clearDome.rotation.x = Math.PI / 2;
      clearDome.scale.set(1, 0.48, 1);
      clearDome.position.z = 0.055;
      clearDome.userData.noShadow = true;
      bg.add(collar, body, glyphDisc, clearDome);
      this.registerPart(layer, bg, off);
    }

    // 11. Flagship Sculpted 4-Wedge Directional D-Pad seated inside a Recessed Circular Dish (NOT a flat '+' slab!)
    const dpGrp = new THREE.Group();
    dpGrp.position.set(-1.44, 0.36, 0.54);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.06, 32), this.materials.siliconChip);
    dish.rotation.x = Math.PI / 2;
    const dishRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.024, 12, 32), this.materials.darkMetal);
    dishRim.position.z = 0.025;
    dpGrp.add(dish, dishRim);
    // 4 individual contoured DualSense wedge keys pointing inward!
    const wedgeShape = new THREE.Shape();
    wedgeShape.moveTo(-0.105, 0.36);
    wedgeShape.lineTo(0.105, 0.36);
    wedgeShape.lineTo(0.105, 0.13);
    wedgeShape.lineTo(0, 0.055);
    wedgeShape.lineTo(-0.105, 0.13);
    wedgeShape.closePath();
    const wedgeGeom = new THREE.ExtrudeGeometry(wedgeShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.016,
      bevelSegments: 3,
    });
    for (let i = 0; i < 4; i++) {
      const w = new THREE.Mesh(wedgeGeom, this.materials.trimBlack);
      w.rotation.z = (i * Math.PI) / 2;
      w.position.z = 0.01;
      dpGrp.add(w);
    }
    this.registerPart(layer, dpGrp, [-0.45, 0.24, 2.20]);

    // 12–13. Left & Right Translucent Silicone Conductive Carbon-Pill Dome Membranes
    for (const [mx, offX] of [[-1.44, -0.32], [1.44, 0.32]]) {
      const memGrp = new THREE.Group();
      memGrp.position.set(mx, 0.36, 0.24);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.03, 24), this.materials.siliconeMembrane);
      pad.rotation.x = Math.PI / 2;
      memGrp.add(pad);
      for (const [ox, oy] of [[0, 0.27], [0.27, 0], [0, -0.27], [-0.27, 0]]) {
        const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 0.075, 16), this.materials.siliconeMembrane);
        dome.rotation.x = Math.PI / 2;
        dome.position.set(ox, oy, 0.04);
        const pill = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.02, 12), this.materials.darkMetal);
        pill.rotation.x = Math.PI / 2;
        pill.position.set(ox, oy, -0.02);
        memGrp.add(dome, pill);
      }
      this.registerPart(layer, memGrp, [offX, 0.18, 1.08]);
    }

    // 14. Create, Options, Center Home & Mic-Mute Micro-Buttons
    const sysGrp = new THREE.Group();
    for (const sx of [-0.94, 0.94]) {
      const pill = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.13, 6, 14), this.materials.shellWhite);
      pill.position.set(sx, 0.80, 0.51);
      pill.rotation.z = sx < 0 ? 0.14 : -0.14;
      sysGrp.add(pill);
    }
    const homeBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 22), this.materials.darkMetal);
    homeBtn.rotation.x = Math.PI / 2;
    homeBtn.position.set(0, -0.18, 0.53);
    const muteBar = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.052, 0.06), this.materials.trimBlack);
    muteBar.position.set(0, -0.44, 0.52);
    const muteLed = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.018, 0.066), this.materials.lightbarCyan);
    muteLed.position.set(0, -0.44, 0.524);
    sysGrp.add(homeBtn, muteBar, muteLed);
    this.registerPart(layer, sysGrp, [0, 0.34, 2.38]);
  }

  /** Layer 3: Dual Concave Rubberized Thumbsticks & Magnetic Hall-Effect Gimbal Cages (4 parts) */
  private buildHallEffectGimbals(layer: number) {
    const buildThumbstick = (x: number, pivot: THREE.Group, off: [number, number, number]) => {
      pivot.position.set(x, -0.26, 0.36);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 16), this.materials.trimBlack);
      dome.scale.set(1, 1, 0.82);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.088, 0.32, 20), this.materials.brushedTitanium);
      stem.rotation.x = Math.PI / 2;
      stem.position.z = 0.24;
      const capRim = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.056, 14, 32), this.materials.rubberGrip);
      capRim.position.z = 0.40;
      const capCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.22, 0.06, 28), this.materials.rubberGrip);
      capCenter.rotation.x = Math.PI / 2;
      capCenter.position.z = 0.375;
      pivot.add(dome, stem, capRim, capCenter);
      this.registerPart(layer, pivot, off);
    };

    buildThumbstick(-0.74, this.leftStickPivot, [-0.46, -0.24, 1.98]);
    buildThumbstick(0.74, this.rightStickPivot, [0.46, -0.24, 1.98]);

    for (const [x, offX] of [[-0.74, -0.32], [0.74, 0.32]]) {
      const gCage = new THREE.Group();
      gCage.position.set(x, -0.26, 0.06);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.24), this.materials.brushedTitanium);
      const potX = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.20), this.materials.darkMetal);
      potX.position.set(0, -0.25, -0.02);
      const potY = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.38, 0.20), this.materials.darkMetal);
      potY.position.set(0.25, 0, -0.02);
      const spring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 20), this.materials.copperCoil);
      spring.position.z = 0.12;
      for (const [px, py] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8), this.materials.goldContact);
        pin.rotation.x = Math.PI / 2;
        pin.position.set(px, py, -0.17);
        gCage.add(pin);
      }
      gCage.add(box, potX, potY, spring);
      this.registerPart(layer, gCage, [offX, -0.20, 0.65]);
    }
  }

  /** Layer 4: Sleek Curved Brushed-Titanium L1/R1 Bumpers, Curved L2/R2 Triggers & Motorized Worm-Gear Gearboxes (6 parts) */
  private buildAdaptiveTriggers(layer: number) {
    // 19–20. Contoured Curved Brushed-Titanium L1/R1 Shoulder Bumpers hugging the upper shell!
    for (const side of [-1, 1]) {
      const bump = new THREE.Group();
      bump.position.set(side * 1.38, 0.96, 0.08);
      const curvedBar = new THREE.Mesh(
        makeCurvedShoulderGeom(0.76, 0.38, 0.095, 1.35),
        this.materials.brushedTitanium
      );
      curvedBar.rotation.z = -side * 0.22;
      curvedBar.position.set(0, -0.18, 0.04);
      bump.add(curvedBar);
      this.registerPart(layer, bump, [side * 0.62, 0.82, 0.56]);
    }

    // 21–22. Sleek Swept Curved Brushed-Titanium L2/R2 Adaptive Triggers (actuate live!)
    const buildTrigger = (side: number, pivot: THREE.Group) => {
      pivot.position.set(side * 1.38, 0.88, -0.24);
      const curvedBlade = new THREE.Mesh(
        makeCurvedShoulderGeom(0.68, 0.44, 0.11, 1.55),
        this.materials.brushedTitanium
      );
      curvedBlade.rotation.x = -0.78;
      curvedBlade.rotation.z = -side * 0.18;
      curvedBlade.position.set(0, 0.02, -0.16);
      pivot.add(curvedBlade);
      this.registerPart(layer, pivot, [side * 0.84, 0.98, -0.45]);
    };
    buildTrigger(-1, this.leftTriggerPivot);
    buildTrigger(1, this.rightTriggerPivot);

    // 23–24. Motorized Adaptive Trigger Gearboxes (DC torque motor, brass worm gear, POM sector gear, copper torsion coil!)
    for (const side of [-1, 1]) {
      const gb = new THREE.Group();
      gb.position.set(side * 1.34, 0.68, -0.18);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.26), this.materials.trimBlack);
      const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.36, 18), this.materials.brushedTitanium);
      motor.rotation.z = Math.PI / 2;
      motor.position.set(-side * 0.12, -0.05, 0.04);
      const worm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.18, 12), this.materials.brassWeight);
      worm.rotation.z = Math.PI / 2;
      worm.position.set(side * 0.15, -0.05, 0.04);
      const gear = new THREE.Mesh(makeMiniGear(0.16, 14, 0.055), this.materials.shellWhite);
      gear.position.set(side * 0.14, 0.11, 0.04);
      if (side < 0) this.leftTriggerGear = gear;
      else this.rightTriggerGear = gear;
      const springCoil = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 8, 16), this.materials.copperCoil);
      springCoil.rotation.y = Math.PI / 2;
      springCoil.position.set(side * 0.20, 0.14, -0.08);
      gb.add(housing, motor, worm, gear, springCoil);
      this.registerPart(layer, gb, [side * 1.04, 0.62, -0.16]);
    }
  }

  /** Layer 5: Real Gold-Trace Multilayer PCB, ARM SoC/IMU Silicon, USB-C Port & Speaker (4 parts) */
  private buildMultilayerPCB(layer: number) {
    const pcbGrp = new THREE.Group();
    const pcbShape = new THREE.Shape();
    pcbShape.moveTo(-0.98, 0.82);
    pcbShape.lineTo(0.98, 0.82);
    pcbShape.lineTo(1.80, 0.52);
    pcbShape.lineTo(1.80, -0.16);
    pcbShape.lineTo(0.98, -0.58);
    pcbShape.lineTo(-0.98, -0.58);
    pcbShape.lineTo(-1.80, -0.16);
    pcbShape.lineTo(-1.80, 0.52);
    pcbShape.closePath();

    const boardGeom = new THREE.ExtrudeGeometry(pcbShape, { depth: 0.06, bevelEnabled: false });
    boardGeom.translate(0, 0, -0.03);
    const bUv = boardGeom.attributes.uv;
    const bPos = boardGeom.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
      bUv.setXY(i, (bPos.getX(i) + 1.9) / 3.8, (bPos.getY(i) + 0.7) / 1.6);
    }
    bUv.needsUpdate = true;
    const board = new THREE.Mesh(boardGeom, this.materials.pcbGold);
    board.position.z = -0.04;
    for (const [mx, my] of [[-1.44, 0.36], [1.44, 0.36]]) {
      for (const [ox, oy] of [[0, 0.27], [0.27, 0], [0, -0.27], [-0.27, 0]]) {
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.015, 16), this.materials.goldContact);
        pad.rotation.x = Math.PI / 2;
        pad.position.set(mx + ox, my + oy, 0.002);
        pcbGrp.add(pad);
      }
    }
    pcbGrp.add(board);
    this.registerPart(layer, pcbGrp, [0, 0, 0.06]);

    const chipsGrp = new THREE.Group();
    const soc = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.07), this.materials.siliconChip);
    soc.position.set(0, 0.22, -0.11);
    const rfShield = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.32, 0.08), this.materials.brushedTitanium);
    rfShield.position.set(-0.64, 0.34, -0.115);
    const imuChip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.05), this.materials.siliconChip);
    imuChip.position.set(0.56, 0.36, -0.10);
    const dacChip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.05), this.materials.siliconChip);
    dacChip.position.set(0.54, -0.04, -0.10);
    for (let i = -3; i <= 3; i++) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.085, 0.042), this.materials.goldContact);
      cap.position.set(i * 0.11, 0.54, -0.095);
      chipsGrp.add(cap);
    }
    chipsGrp.add(soc, rfShield, imuChip, dacChip);
    this.registerPart(layer, chipsGrp, [0, 0.12, -0.44]);

    const ioGrp = new THREE.Group();
    const usbc = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.16, 0.24), this.materials.brushedTitanium);
    usbc.position.set(0, 0.88, -0.06);
    const jack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.34, 16), this.materials.darkMetal);
    jack.position.set(0, -0.50, -0.06);
    const jackRing = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.018, 8, 18), this.materials.goldContact);
    jackRing.rotation.x = Math.PI / 2;
    jackRing.position.set(0, -0.65, -0.06);
    ioGrp.add(usbc, jack, jackRing);
    this.registerPart(layer, ioGrp, [0, 0.42, -0.18]);

    const spkGrp = new THREE.Group();
    const spk = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.11, 24), this.materials.darkMetal);
    spk.rotation.x = Math.PI / 2;
    spk.position.set(0, 0.04, 0.12);
    const spkMagnet = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.13, 20), this.materials.brushedTitanium);
    spkMagnet.rotation.x = Math.PI / 2;
    spkMagnet.position.set(0, 0.04, 0.11);
    spkGrp.add(spk, spkMagnet);
    this.registerPart(layer, spkGrp, [0, -0.06, 0.62]);
  }

  /** Layer 6: Dual Voice-Coil Copper Haptic Actuators & 1560mAh Li-Po Battery Cell (3 parts) */
  private buildHapticsAndBattery(layer: number) {
    const buildHapticMotor = (side: number, weightGrp: THREE.Group) => {
      const mGrp = new THREE.Group();
      mGrp.position.set(side * 1.60, -0.96, -0.22);
      mGrp.rotation.z = side * 0.24;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.20, 0.54, 22), this.materials.brushedTitanium);
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.232, 0.232, 0.24, 22), this.materials.copperCoil);
      coil.position.y = 0.02;
      weightGrp.position.set(0, -0.37, 0);
      const wScale = side < 0 ? 1.12 : 0.85;
      const halfDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22 * wScale, 0.22 * wScale, 0.22, 18, 1, false, 0, Math.PI),
        this.materials.brassWeight
      );
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.32, 12), this.materials.darkMetal);
      weightGrp.add(halfDisc, axle);
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.38, 8), this.materials.ribbonOrange);
      wire.position.set(-side * 0.11, 0.40, 0.04);
      wire.rotation.z = -side * 0.35;
      mGrp.add(body, coil, weightGrp, wire);
      this.registerPart(layer, mGrp, [side * 1.05, -0.38, -0.18]);
    };

    buildHapticMotor(-1, this.leftRumbleWeight);
    buildHapticMotor(1, this.rightRumbleWeight);

    const batGrp = new THREE.Group();
    batGrp.position.set(0, 0.10, -0.24);
    const cell = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.88, 0.18), this.materials.darkMetal);
    const labelFront = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.80), this.materials.batteryPack);
    labelFront.position.z = -0.094;
    labelFront.rotation.y = Math.PI;
    const labelTop = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.80), this.materials.batteryPack);
    labelTop.position.z = 0.094;
    const jstPlug = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.11, 0.09), this.materials.shellWhite);
    jstPlug.position.set(-0.58, 0.46, 0.04);
    batGrp.add(cell, labelFront, labelTop, jstPlug);
    this.registerPart(layer, batGrp, [0, -0.14, -1.04]);
  }

  /** Layer 7: Mid-Chassis Frame, Smooth Sculpted Rear Shell & Dual Magnetic Titanium Rear Paddles (3 parts) */
  private buildChassisAndRearShell(layer: number) {
    const frameGrp = new THREE.Group();
    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.68, 1.00, 0.075), this.materials.darkMetal);
    tray.position.set(0, 0.10, -0.14);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 0.09), this.materials.darkMetal);
      arm.position.set(side * 1.20, 0.34, -0.13);
      frameGrp.add(arm);
    }
    frameGrp.add(tray);
    this.registerPart(layer, frameGrp, [0, 0, -0.58]);

    const rearGrp = buildSculptedErgonomicShellHalf(false, this.materials.shellWhite, this.materials.trimBlack);
    for (const side of [-1, 1]) {
      const gPad = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.90, 8, 16), this.materials.rubberGrip);
      gPad.position.set(side * 1.64, -0.96, -0.44);
      gPad.rotation.z = side * 0.22;
      gPad.scale.set(0.86, 1.0, 0.44);
      rearGrp.add(gPad);
    }
    this.registerPart(layer, rearGrp, [0, -0.18, -2.42]);

    const padGrp = new THREE.Group();
    for (const side of [-1, 1]) {
      const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.68, 0.05), this.materials.brushedTitanium);
      paddle.position.set(side * 0.88, -0.28, -0.58);
      paddle.rotation.z = side * 0.22;
      paddle.rotation.y = -side * 0.18;
      padGrp.add(paddle);
    }
    this.registerPart(layer, padGrp, [0, -0.30, -2.96]);
  }

  public setExplode(amount: number) {
    const t = Math.max(0, Math.min(1, amount));
    const smooth = t * t * (3 - 2 * t);
    for (const p of this.explodables) {
      p.obj.position.copy(p.basePos).addScaledVector(p.offset, smooth);
    }
  }

  public update(dt: number, triggerNorm: number, rumbleNorm: number) {
    const t = performance.now() * 0.0018;
    this.leftStickPivot.rotation.x = Math.sin(t) * 0.16;
    this.leftStickPivot.rotation.y = Math.cos(t * 0.85) * 0.16;
    this.rightStickPivot.rotation.x = Math.cos(t * 0.9) * 0.14;
    this.rightStickPivot.rotation.y = Math.sin(t * 1.1) * 0.14;

    this.leftTriggerPivot.rotation.x = triggerNorm * 0.46;
    this.rightTriggerPivot.rotation.x = triggerNorm * 0.46;
    this.leftTriggerGear.rotation.z = triggerNorm * 2.4;
    this.rightTriggerGear.rotation.z = -triggerNorm * 2.4;

    if (rumbleNorm > 0.01) {
      const spd = 2.0 + rumbleNorm * 24.0;
      this.leftRumbleWeight.rotation.y += dt * spd;
      this.rightRumbleWeight.rotation.y -= dt * spd * 1.35;
    }

    this.materials.lightbarCyan.emissiveIntensity = 1.9 + Math.sin(t * 2.2) * 0.45 + rumbleNorm * 0.7;
  }

  public setLayerVisibility(index: number, visible: boolean) {
    if (this.layerGroups[index]) {
      this.layerGroups[index].visible = visible;
    }
  }

  public setBlueprintMode(enabled: boolean) {
    this.meshesByLayer.forEach((meshes) => {
      for (const m of meshes) {
        m.material = enabled ? this.materials.blueprint : m.userData.baseMat;
      }
    });
  }
}
