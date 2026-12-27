/**
 * 人体 3D 模型构建器（Three.js 几何体程序化拼装，无第三方模型文件）
 * 同时供：离线原型（内联脚本）与 hms-admin-web Vue3 组件复用
 * 依赖：three (UMD 全局 THREE 或 ESM import)
 */
export const MODEL_VERSION = '1.0.0';

function colorOf(THREE, hex) {
  return new THREE.Color(hex || '#cccccc');
}

/** 单条几何体 -> Mesh */
function buildMesh(THREE, g, part, quality) {
  const seg = quality === 'low' ? 12 : 24;
  const segH = quality === 'low' ? 8 : 16;
  const mat = new THREE.MeshStandardMaterial({
    color: colorOf(THREE, g.c),
    roughness: 0.62,
    metalness: 0.04,
    transparent: !!g.opacity,
    opacity: typeof g.opacity === 'number' ? g.opacity : 1,
    depthWrite: g.opacity ? false : true,
    side: g.opacity ? THREE.DoubleSide : THREE.FrontSide
  });
  let geo;
  if (g.t === 'sphere') {
    geo = new THREE.SphereGeometry(1, seg, segH);
    const s = g.s || [g.r || 1, g.r || 1, g.r || 1];
    geo.scale(s[0], s[1], s[2]);
  } else if (g.t === 'capsule') {
    const dir = new THREE.Vector3(g.b[0] - g.a[0], g.b[1] - g.a[1], g.b[2] - g.a[2]);
    const len = dir.length();
    geo = new THREE.CapsuleGeometry(g.r, Math.max(len - 2 * g.r, 0.001), quality === 'low' ? 3 : 6, seg);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((g.a[0] + g.b[0]) / 2, (g.a[1] + g.b[1]) / 2, (g.a[2] + g.b[2]) / 2);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    applyRotation(mesh, g.rot);
    mesh.userData.partId = part.id;
    mesh.userData.layer = part.layer;
    return mesh;
  } else if (g.t === 'box') {
    geo = new THREE.BoxGeometry(g.s[0], g.s[1], g.s[2]);
  } else if (g.t === 'torus') {
    geo = new THREE.TorusGeometry(g.R, g.tube || 0.01, quality === 'low' ? 6 : 10, seg, g.arc || Math.PI * 2);
  } else if (g.t === 'cyl') {
    geo = new THREE.CylinderGeometry(g.rt ?? g.r ?? 0.02, g.rb ?? g.rt ?? g.r ?? 0.02, g.h ?? 0.1, seg);
  } else {
    return null;
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(g.p[0], g.p[1], g.p[2]);
  applyRotation(mesh, g.rot);
  mesh.userData.partId = part.id;
  mesh.userData.layer = part.layer;
  return mesh;
}

function applyRotation(mesh, rot) {
  if (!rot) return;
  mesh.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
}

/**
 * 构建人体模型
 * @param {THREE} THREE
 * @param {object} map body-parts-map.json
 * @param {{quality?: 'high'|'low'}} opts
 */
export function buildBodyModel(THREE, map, opts = {}) {
  const quality = opts.quality || 'high';
  const group = new THREE.Group();
  group.name = 'humanBody';
  const partEntries = [];
  const partIndex = new Map();

  for (const part of map.parts) {
    const entry = {
      id: part.id,
      name: part.name,
      nameEn: part.nameEn,
      code: part.code,
      system: part.system,
      category: part.category,
      layer: part.layer,
      description: part.description,
      meshes: [],
      center: new THREE.Vector3(),
      visible: true
    };
    const holder = new THREE.Group();
    holder.name = 'part_' + part.id;
    for (const g of part.geometry || []) {
      const mesh = buildMesh(THREE, g, part, quality);
      if (!mesh) continue;
      holder.add(mesh);
      entry.meshes.push(mesh);
    }
    if (!entry.meshes.length) continue;
    // 计算部位包围盒中心（用于标签定位）
    const box = new THREE.Box3();
    entry.meshes.forEach((m) => box.expandByObject(m));
    box.getCenter(entry.center);
    holder.userData.partId = part.id;
    holder.userData.layer = part.layer;
    group.add(holder);
    entry.holder = holder;
    partEntries.push(entry);
    partIndex.set(part.id, entry);
  }

  const organMeshes = [];
  const surfaceMeshes = [];
  partEntries.forEach((e) => {
    (e.layer === 'surface' ? surfaceMeshes : organMeshes).push(...e.meshes);
  });

  return { group, parts: partEntries, partIndex, organMeshes, surfaceMeshes };
}

/** 选中/取消高亮 */
export function setHighlight(THREE, entry, active, color = '#2f6bff') {
  if (!entry) return;
  entry.meshes.forEach((m) => {
    m.material.emissive = m.material.emissive || new THREE.Color(0x000000);
    if (active) {
      m.material.emissive.set(color);
      m.material.emissiveIntensity = 0.55;
    } else {
      m.material.emissive.set(0x000000);
      m.material.emissiveIntensity = 0;
    }
  });
}
