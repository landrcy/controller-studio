import * as THREE from 'three';

export interface ControllerMaterials {
  shellWhite: THREE.MeshStandardMaterial;
  trimBlack: THREE.MeshStandardMaterial;
  rubberGrip: THREE.MeshStandardMaterial;
  brushedTitanium: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  pcbGold: THREE.MeshStandardMaterial;
  siliconChip: THREE.MeshStandardMaterial;
  goldContact: THREE.MeshStandardMaterial;
  copperCoil: THREE.MeshStandardMaterial;
  brassWeight: THREE.MeshStandardMaterial;
  batteryPack: THREE.MeshStandardMaterial;
  siliconeMembrane: THREE.MeshStandardMaterial;
  ribbonOrange: THREE.MeshStandardMaterial;
  lightbarCyan: THREE.MeshStandardMaterial;
  crystalCap: THREE.MeshStandardMaterial;
  btnTri: THREE.MeshStandardMaterial;
  btnCir: THREE.MeshStandardMaterial;
  btnCrs: THREE.MeshStandardMaterial;
  btnSqr: THREE.MeshStandardMaterial;
  blueprint: THREE.ShaderMaterial;
  setFocusLayer: (layerId: number, meshesByLayer: Map<number, THREE.Mesh[]>) => void;
}

function loadTex(
  loader: THREE.TextureLoader,
  url: string,
  srgb: boolean,
  rx: number,
  ry: number,
  maxAniso: number,
  clamp = false,
  onLoad?: () => void
): THREE.Texture {
  const tex = loader.load(
    url,
    (loaded) => {
      loaded.needsUpdate = true;
      onLoad?.();
    },
    undefined,
    () => {
      const sep = url.includes('?') ? '&' : '?';
      loader.load(`${url}${sep}t=${Date.now()}`, (retried) => {
        tex.image = retried.image;
        tex.needsUpdate = true;
        onLoad?.();
      });
    }
  );
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

export function createControllerMaterials(
  renderer: THREE.WebGLRenderer,
  maxAnisoOverride?: number,
  onTextureLoad?: () => void
): ControllerMaterials {
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');
  const maxAniso = maxAnisoOverride ?? renderer.capabilities.getMaxAnisotropy();

  const wDiff = loadTex(loader, './assets/textures/shell_white_diff.jpg', true, 3, 3, maxAniso, false, onTextureLoad);
  const wNor = loadTex(loader, './assets/textures/shell_white_nor.jpg', false, 3, 3, maxAniso, false, onTextureLoad);
  const wRough = loadTex(loader, './assets/textures/shell_white_rough.jpg', false, 3, 3, maxAniso, false, onTextureLoad);

  const gDiff = loadTex(loader, './assets/textures/rubber_grip_diff.jpg', true, 4, 4, maxAniso, false, onTextureLoad);
  const gNor = loadTex(loader, './assets/textures/rubber_grip_nor.jpg', false, 4, 4, maxAniso, false, onTextureLoad);
  const gRough = loadTex(loader, './assets/textures/rubber_grip_rough.jpg', false, 4, 4, maxAniso, false, onTextureLoad);

  const tiDiff = loadTex(loader, './assets/textures/brushed_titanium_diff.jpg', true, 2, 2, maxAniso, false, onTextureLoad);
  const tiNor = loadTex(loader, './assets/textures/brushed_titanium_nor.jpg', false, 2, 2, maxAniso, false, onTextureLoad);
  const tiRough = loadTex(loader, './assets/textures/brushed_titanium_rough.jpg', false, 2, 2, maxAniso, false, onTextureLoad);

  const pcbDiff = loadTex(loader, './assets/textures/pcb_gold_diff.jpg', true, 1.5, 1.0, maxAniso, false, onTextureLoad);
  const pcbNor = loadTex(loader, './assets/textures/pcb_gold_nor.jpg', false, 1.5, 1.0, maxAniso, false, onTextureLoad);
  const pcbRough = loadTex(loader, './assets/textures/pcb_gold_rough.jpg', false, 1.5, 1.0, maxAniso, false, onTextureLoad);

  const copDiff = loadTex(loader, './assets/textures/copper_coil_diff.jpg', true, 2, 2, maxAniso, false, onTextureLoad);
  const copNor = loadTex(loader, './assets/textures/copper_coil_nor.jpg', false, 2, 2, maxAniso, false, onTextureLoad);

  const batDiff = loadTex(loader, './assets/textures/battery_label_diff.jpg', true, 1, 1, maxAniso, true, onTextureLoad);

  const triTex = loadTex(loader, './assets/textures/btn_tri.jpg', true, 1, 1, maxAniso, true, onTextureLoad);
  const cirTex = loadTex(loader, './assets/textures/btn_cir.jpg', true, 1, 1, maxAniso, true, onTextureLoad);
  const crsTex = loadTex(loader, './assets/textures/btn_crs.jpg', true, 1, 1, maxAniso, true, onTextureLoad);
  const sqrTex = loadTex(loader, './assets/textures/btn_sqr.jpg', true, 1, 1, maxAniso, true, onTextureLoad);

  const shellWhite = new THREE.MeshStandardMaterial({
    map: wDiff,
    normalMap: wNor,
    normalScale: new THREE.Vector2(0.62, 0.62),
    roughnessMap: wRough,
    color: new THREE.Color(0xd8dde6),
    metalness: 0.02,
    roughness: 0.82,
    side: THREE.DoubleSide,
  });

  const trimBlack = new THREE.MeshStandardMaterial({
    map: gDiff,
    normalMap: gNor,
    normalScale: new THREE.Vector2(0.42, 0.42),
    color: new THREE.Color(0x282c34),
    metalness: 0.14,
    roughness: 0.42,
    side: THREE.DoubleSide,
  });

  const rubberGrip = new THREE.MeshStandardMaterial({
    map: gDiff,
    normalMap: gNor,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: gRough,
    color: new THREE.Color(0x646b78),
    metalness: 0.04,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });

  const brushedTitanium = new THREE.MeshStandardMaterial({
    map: tiDiff,
    normalMap: tiNor,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: tiRough,
    color: new THREE.Color(0xd6dce6),
    metalness: 0.88,
    roughness: 0.22,
    side: THREE.DoubleSide,
  });

  const darkMetal = new THREE.MeshStandardMaterial({
    map: tiDiff,
    normalMap: tiNor,
    normalScale: new THREE.Vector2(0.5, 0.5),
    color: new THREE.Color(0x4c5460),
    metalness: 0.82,
    roughness: 0.36,
    side: THREE.DoubleSide,
  });

  const pcbGold = new THREE.MeshStandardMaterial({
    map: pcbDiff,
    normalMap: pcbNor,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughnessMap: pcbRough,
    color: new THREE.Color(0xf4f0e8),
    metalness: 0.42,
    roughness: 0.36,
    side: THREE.DoubleSide,
  });

  const siliconChip = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x181c24),
    metalness: 0.32,
    roughness: 0.28,
  });

  const goldContact = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xe6be54),
    metalness: 0.90,
    roughness: 0.20,
  });

  const copperCoil = new THREE.MeshStandardMaterial({
    map: copDiff,
    normalMap: copNor,
    normalScale: new THREE.Vector2(1.8, 1.8),
    color: new THREE.Color(0xf0b27a),
    metalness: 0.85,
    roughness: 0.26,
  });

  const brassWeight = new THREE.MeshStandardMaterial({
    map: tiDiff,
    color: new THREE.Color(0xdca944),
    metalness: 0.88,
    roughness: 0.24,
  });

  const batteryPack = new THREE.MeshStandardMaterial({
    map: batDiff,
    metalness: 0.22,
    roughness: 0.34,
  });

  const siliconeMembrane = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xc8d8e6),
    metalness: 0.02,
    roughness: 0.55,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });

  const ribbonOrange = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xd96b1f),
    metalness: 0.28,
    roughness: 0.32,
    side: THREE.DoubleSide,
  });

  const lightbarCyan = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x2898ff),
    emissive: new THREE.Color(0x0088ff),
    emissiveIntensity: 2.6,
    roughness: 0.14,
    metalness: 0.05,
  });

  const crystalCap = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xa6b8cc),
    metalness: 0.12,
    roughness: 0.06,
    envMapIntensity: 2.2,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  const makeBtnMat = (tex: THREE.Texture) =>
    new THREE.MeshStandardMaterial({
      map: tex,
      metalness: 0.18,
      roughness: 0.16,
      envMapIntensity: 1.5,
    });

  const blueprint = new THREE.ShaderMaterial({
    uniforms: {
      uColorBase: { value: new THREE.Color(0x093566) },
      uColorEdge: { value: new THREE.Color(0x9ce3ff) },
    },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColorBase;
      uniform vec3 uColorEdge;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(gl_FrontFacing ? vNormalW : -vNormalW);
        vec3 V = normalize(vViewDir);
        float ndv = max(dot(N, V), 0.0);
        float rim = pow(max(1.0 - ndv, 0.0001), 2.0);
        float grid = smoothstep(0.95, 0.99, abs(sin(vWorldPos.y * 18.0))) * 0.14;
        vec3 col = mix(uColorBase, uColorEdge, clamp(0.16 + rim * 0.85 + grid, 0.0, 1.0));
        gl_FragColor = vec4(col, 0.92);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
  });

  const dimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x3a4352),
    metalness: 0.25,
    roughness: 0.80,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  return {
    shellWhite,
    trimBlack,
    rubberGrip,
    brushedTitanium,
    darkMetal,
    pcbGold,
    siliconChip,
    goldContact,
    copperCoil,
    brassWeight,
    batteryPack,
    siliconeMembrane,
    ribbonOrange,
    lightbarCyan,
    crystalCap,
    btnTri: makeBtnMat(triTex),
    btnCir: makeBtnMat(cirTex),
    btnCrs: makeBtnMat(crsTex),
    btnSqr: makeBtnMat(sqrTex),
    blueprint,
    setFocusLayer(layerId: number, meshesByLayer: Map<number, THREE.Mesh[]>) {
      meshesByLayer.forEach((meshes, id) => {
        for (const m of meshes) {
          if (!m.userData.baseMat) m.userData.baseMat = m.material;
          m.material = layerId < 0 || id === layerId ? m.userData.baseMat : dimMat;
        }
      });
    },
  };
}
