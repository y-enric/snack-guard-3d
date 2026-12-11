/* 질감, 재질, 동물 모형. 질감 그림은 textures.js (window.TEX) 에 들어 있다. */
const ART = (() => {
'use strict';
const lin = c => new THREE.Color(c).convertSRGBToLinear();

/* ---------- 질감 ---------- */
const cache = {}, images = {};
const ready = Promise.all(Object.keys(window.TEX || {}).map(name => new Promise(done => {
  const img = new Image(); img.onload = img.onerror = done; img.src = window.TEX[name]; images[name] = img;
})));
function tex(name, rx, ry){
  if (!window.TEX || !window.TEX[name]) return null;
  const key = name + ':' + rx + ':' + ry;
  if (!cache[key]){
    const t = new THREE.Texture(); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
    t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.repeat.set(rx||1, ry||rx||1);
    const img = images[name], set = () => { t.image = img; t.needsUpdate = true; };
    if (img.complete && img.width) set(); else img.addEventListener('load', set);
    cache[key] = t;
  }
  return cache[key];
}
// 표준 재질. color 는 평소 보는 색(sRGB)
function mat(color, o){
  o = o || {};
  const m = new THREE.MeshStandardMaterial({color:lin(color), roughness:o.rough === undefined ? 0.75 : o.rough, metalness:o.metal || 0});
  if (o.tex){ const t = tex(o.tex, o.repeat || 1, o.repeatY); if (t){ m.map = t; m.bumpMap = t; m.bumpScale = o.bump === undefined ? 0.03 : o.bump; } }
  if (o.emissive){ m.emissive = lin(o.emissive); m.emissiveIntensity = o.glow || 1; }
  if (o.fade) m.transparent = true;
  return m;
}
const plain = {};
const solidColor = (c, rough) => plain[c + ':' + rough] || (plain[c + ':' + rough] = mat(c, {rough}));

function mesh(geo, material, x, y, z, parent){
  const m = new THREE.Mesh(geo, typeof material === 'number' ? solidColor(material) : material);
  m.position.set(x||0, y||0, z||0); m.castShadow = m.receiveShadow = true;
  if (parent) parent.add(m); return m;
}
// 모서리를 둥글린 상자
function roundedGeo(w,h,d,r){
  r = Math.min(r, w/2 - 0.01, h/2 - 0.01, d/2 - 0.01);
  const s = new THREE.Shape(), x = w/2 - r, y = h/2 - r;
  s.absarc(x, y, r*0.999, 0, Math.PI/2); s.absarc(-x, y, r*0.999, Math.PI/2, Math.PI);
  s.absarc(-x, -y, r*0.999, Math.PI, Math.PI*1.5); s.absarc(x, -y, r*0.999, Math.PI*1.5, Math.PI*2);
  const g = new THREE.ExtrudeGeometry(s, {depth:d - r*2, bevelEnabled:true, bevelThickness:r, bevelSize:0.001, bevelSegments:3, curveSegments:4});
  g.translate(0, 0, -(d - r*2)/2); return g;
}
const ballGeo = new THREE.SphereGeometry(1, 24, 18);
function ball(material, x,y,z, sx,sy,sz, parent){ const m = mesh(ballGeo, material, x,y,z, parent); m.scale.set(sx, sy, sz); return m; }

/* ---------- 매끈한 몸통: 중심선을 따라 타원 단면을 이어 붙인다. pts = [x, y, z, 가로반지름, 세로반지름] ---------- */
function loft(pts, seg, rings){
  seg = seg || 20; rings = rings || 24;
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0],p[1],p[2])));
  const pos = [], uv = [], idx = [];
  const side = new THREE.Vector3(), up = new THREE.Vector3(), xAxis = new THREE.Vector3(1,0,0), t = new THREE.Vector3();
  for (let i=0;i<=rings;i++){
    const f = i/rings, k = f*(pts.length-1), a = Math.min(pts.length-2, Math.floor(k)), q = k - a;
    const rx = pts[a][3] + (pts[a+1][3]-pts[a][3])*q, ry = pts[a][4] + (pts[a+1][4]-pts[a][4])*q;
    // CatmullRom 의 매개변수와 점 번호를 맞춘다
    const c = curve.getPoint(f); t.copy(curve.getTangent(f));
    side.copy(xAxis).addScaledVector(t, -t.dot(xAxis)).normalize(); up.crossVectors(t, side).normalize();
    const cap = i === 0 || i === rings ? 0.05 : 1;
    for (let j=0;j<=seg;j++){
      const an = j/seg*Math.PI*2, cx = Math.cos(an)*rx*cap, cy = Math.sin(an)*ry*cap;
      pos.push(c.x + side.x*cx + up.x*cy, c.y + side.y*cx + up.y*cy, c.z + side.z*cx + up.z*cy);
      uv.push(j/seg, f);
    }
  }
  for (let i=0;i<rings;i++) for (let j=0;j<seg;j++){
    const a = i*(seg+1)+j, b = a+seg+1;
    idx.push(a, a+1, b, a+1, b+1, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx); g.computeVertexNormals();
  // 이음새의 법선을 맞춰 선이 보이지 않게
  const n = g.attributes.normal;
  for (let i=0;i<=rings;i++){
    const a = i*(seg+1), b = a+seg;
    const x = n.getX(a)+n.getX(b), y = n.getY(a)+n.getY(b), z = n.getZ(a)+n.getZ(b), l = Math.hypot(x,y,z)||1;
    n.setXYZ(a, x/l, y/l, z/l); n.setXYZ(b, x/l, y/l, z/l);
  }
  return g;
}

/* ---------- 털: 껍질을 여러 겹 씌운다 ---------- */
const noise = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), img = g.createImageData(128,128);
  for (let i=0;i<img.data.length;i+=4){ const v = Math.random()*255; img.data[i] = img.data[i+1] = img.data[i+2] = v; img.data[i+3] = 255; }
  g.putImageData(img,0,0);
  return c;
})();
const noiseCache = {};
function noiseTex(rx, ry){
  const key = rx+':'+ry;
  if (!noiseCache[key]){ const t = new THREE.CanvasTexture(noise); t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.repeat.set(rx,ry); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; noiseCache[key] = t; }
  return noiseCache[key];
}
// 털 한 벌: 속살 재질 하나와, 여러 겹을 한 번에 그리는 껍질 재질 하나
function furShader(shader){
  shader.vertexShader = 'attribute float layer;\nvarying float vLayer;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLayer = layer;');
  shader.fragmentShader = 'varying float vLayer;\n' + shader.fragmentShader
    .replace('#include <alphamap_fragment>', 'if (texture2D(alphaMap, vUv).g < 0.12 + vLayer*0.74) discard;\n  diffuseColor.rgb *= 0.82 + vLayer*0.38;')
    .replace('#include <alphatest_fragment>', '');
}
function coat(color, texName, rx, ry, layers, length){
  const map = texName ? tex(texName, rx, ry) : null;
  const base = new THREE.MeshStandardMaterial({color:lin(color), roughness:0.9, map, transparent:true});
  const shell = new THREE.MeshStandardMaterial({color:lin(color), roughness:1, map, alphaMap:noiseTex(rx,ry), transparent:true});
  shell.onBeforeCompile = furShader;
  return {base, shell, layers, length, all:[base, shell]};
}
function furry(geo, c, x,y,z, parent){
  const m = mesh(geo, c.base, x,y,z, parent);
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  const count = p.count, total = count*c.layers, index = geo.index.array;
  const pos = new Float32Array(total*3), nor = new Float32Array(total*3), uvs = new Float32Array(total*2), layer = new Float32Array(total), idx = new Uint16Array(index.length*c.layers);
  for (let k=0;k<c.layers;k++){
    const f = (k+1)/c.layers, h = f*c.length, at = k*count;
    for (let i=0;i<count;i++){
      const j = at+i;
      pos[j*3] = p.getX(i)+n.getX(i)*h; pos[j*3+1] = p.getY(i)+n.getY(i)*h - h*0.35; pos[j*3+2] = p.getZ(i)+n.getZ(i)*h;
      nor[j*3] = n.getX(i); nor[j*3+1] = n.getY(i); nor[j*3+2] = n.getZ(i);
      uvs[j*2] = uv.getX(i); uvs[j*2+1] = uv.getY(i); layer[j] = f;
    }
    for (let i=0;i<index.length;i++) idx[k*index.length+i] = index[i]+at;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos,3)); g.setAttribute('normal', new THREE.BufferAttribute(nor,3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs,2)); g.setAttribute('layer', new THREE.BufferAttribute(layer,1));
  g.setIndex(new THREE.BufferAttribute(idx,1));
  const fur = new THREE.Mesh(g, c.shell); fur.receiveShadow = true; m.add(fur);
  return m;
}
const ellipsoid = (rx,ry,rz) => { const g = new THREE.SphereGeometry(1, 28, 20); g.scale(rx,ry,rz); g.computeVertexNormals(); const n = g.attributes.normal, p = g.attributes.position; for (let i=0;i<p.count;i++){ const x = p.getX(i)/(rx*rx), y = p.getY(i)/(ry*ry), z = p.getZ(i)/(rz*rz), l = Math.hypot(x,y,z)||1; n.setXYZ(i, x/l, y/l, z/l); } return g; };

function group(parent, x,y,z){ const g = new THREE.Group(); g.position.set(x||0,y||0,z||0); if (parent) parent.add(g); return g; }
// 관절이 있는 다리: 엉덩이에서 발까지
function leg(parent, c, paw, x, y, z, hind, s){
  const hip = group(parent, x,y,z);
  const pts = hind
    ? [[0,0.12*s,0, 0.2*s,0.3*s], [0,-0.3*s,0.1*s, 0.19*s,0.24*s], [0,-0.62*s,-0.2*s, 0.11*s,0.12*s], [0,-0.95*s,-0.06*s, 0.1*s,0.1*s], [0,-y+0.12,0.04*s, 0.11*s,0.11*s]]
    : [[0,0.15*s,0, 0.19*s,0.26*s], [0,-0.35*s,0, 0.15*s,0.17*s], [0,-0.75*s,0.01*s, 0.11*s,0.11*s], [0,-y+0.14,0.07*s, 0.11*s,0.11*s]];
  furry(loft(pts, 14, 16), c, 0,0,0, hip);
  furry(ellipsoid(0.15*s, 0.1*s, 0.2*s), paw, 0, -y+0.11, 0.12*s, hip);
  return hip;
}
function eye(parent, x,y,z, r, iris, slit){
  const shine = new THREE.MeshStandardMaterial({color:lin(iris), roughness:0.12, emissive:lin(iris), emissiveIntensity:0.18, transparent:true});
  const dark = new THREE.MeshStandardMaterial({color:lin(0x0b0710), roughness:0.08, transparent:true});
  const glint = new THREE.MeshBasicMaterial({color:0xffffff, transparent:true});
  ball(shine, x,y,z, r, r, r*0.65, parent);
  ball(dark, x,y,z+r*0.5, slit ? r*0.3 : r*0.68, r*(slit ? 0.82 : 0.68), r*0.22, parent);
  ball(glint, x+r*0.28,y+r*0.35,z+r*0.72, r*0.16, r*0.16, r*0.08, parent);
  return [shine, dark, glint];
}
function skin(color, rough){ return new THREE.MeshStandardMaterial({color:lin(color), roughness:rough === undefined ? 0.6 : rough, transparent:true}); }

/* ---------- 고양이 ---------- */
const CAT_LOOK = [
  {color:0xffffff, flat:0xf0a050, tex:'fur-tabby',   belly:0xfbe7c8, paw:0xfbe7c8, iris:0xd8b422, ear:0xffffff},                 // 치즈
  {color:0x34303a, flat:0x34303a, tex:'fur-neutral', belly:0xf6f3ee, paw:0xf6f3ee, iris:0x9ccf3a, ear:0x34303a},                 // 턱시도
  {color:0xffffff, flat:0xe8d2b8, tex:'fur-calico',  belly:0xfbf7f0, paw:0xfbf7f0, iris:0x59b6d6, ear:0xd9843c},                 // 삼색이
  {color:0xdde3ee, flat:0x8a8e98, tex:'fur-grey',    belly:0xe9e6e0, paw:0xe9e6e0, iris:0xc7c93a, ear:0x6c7078, boost:1.35},     // 고등어
  {color:0xf3e6cf, flat:0xf3e6cf, tex:'fur-neutral', belly:0xfaf1e0, paw:0x4a342b, iris:0x4fa8e8, ear:0x4a342b, point:0x4a342b}, // 샴
  {color:0x201d24, flat:0x201d24, tex:'fur-neutral', belly:0x26222b, paw:0x201d24, iris:0xffb81f, ear:0x201d24},                 // 까망이
  {color:0xffffff, flat:0xffffff, tex:'fur-neutral', belly:0xffffff, paw:0xffffff, iris:0x4fb4f0, iris2:0xe8b028, ear:0xffffff}, // 눈송이
  {color:0x6e7d94, flat:0x6e7d94, tex:'fur-neutral', belly:0x8493a8, paw:0x6e7d94, iris:0x58c878, ear:0x6e7d94}                  // 블루
];
const shiny = (color, metal, rough) => new THREE.MeshStandardMaterial({color:lin(color), metalness:metal, roughness:rough, transparent:true});
// 장신구: 머리(hat, face)와 목(neck)
function wearHat(kind, head, add){
  if (kind === 'ribbon'){
    const m = add(skin(0xe0345e, 0.45)), g = group(head, 0.27,0.45,0.08); g.rotation.z = -0.25;
    [-1,1].forEach(s => { const c = mesh(new THREE.ConeGeometry(0.15,0.28,16), m, s*0.14,0,0, g); c.rotation.z = s*Math.PI/2; c.scale.z = 0.5; });
    ball(m, 0,0,0, 0.08,0.08,0.08, g);
  } else if (kind === 'party'){
    const g = group(head, 0,0.5,0); g.rotation.z = -0.12;
    mesh(new THREE.ConeGeometry(0.24,0.6,24), add(skin(0x3f8fe0, 0.4)), 0,0.24,0, g);
    const y = add(skin(0xffd23f, 0.4));
    [[0.19,0.12],[0.11,0.32]].forEach(([r,h]) => mesh(new THREE.TorusGeometry(r,0.025,8,24), y, 0,h,0, g).rotation.x = Math.PI/2);
    ball(y, 0,0.56,0, 0.08,0.08,0.08, g);
  } else if (kind === 'beanie'){
    const m = add(skin(0x2f9a7a, 0.95)), w = add(skin(0xf2efe6, 1)), g = group(head, 0,0.27,-0.03);
    const dome = new THREE.SphereGeometry(0.42, 28, 16, 0, Math.PI*2, 0, Math.PI/2);
    mesh(dome, m, 0,0,0, g).scale.set(1,0.85,1);
    mesh(new THREE.TorusGeometry(0.41,0.07,10,32), w, 0,0.02,0, g).rotation.x = Math.PI/2;
    ball(w, 0,0.43,0, 0.12,0.12,0.12, g);
  } else if (kind === 'wizard'){
    const m = add(skin(0x45308a, 0.7)), y = add(shiny(0xffd23f, 0.6, 0.3)), g = group(head, 0,0.4,-0.03); g.rotation.set(-0.18,0,0.08);
    mesh(new THREE.CylinderGeometry(0.55,0.55,0.05,32), m, 0,0,0, g);
    mesh(new THREE.ConeGeometry(0.34,0.85,28), m, 0,0.43,0, g);
    mesh(new THREE.TorusGeometry(0.31,0.04,8,28), y, 0,0.09,0, g).rotation.x = Math.PI/2;
    [[0.06,0.34,0.22],[-0.1,0.55,0.13]].forEach(([x,h,z]) => mesh(new THREE.OctahedronGeometry(0.065), y, x,h,z, g));
  } else if (kind === 'crown'){
    const gold = add(shiny(0xffc22e, 0.9, 0.22)), gem = add(shiny(0xe02b55, 0.4, 0.1)), g = group(head, 0,0.47,0);
    mesh(new THREE.CylinderGeometry(0.27,0.25,0.15,32,1,true), gold, 0,0,0, g).material.side = THREE.DoubleSide;
    for (let i=0;i<6;i++){ const a = i/6*Math.PI*2; mesh(new THREE.ConeGeometry(0.07,0.2,8), gold, Math.sin(a)*0.25,0.16,Math.cos(a)*0.25, g); ball(gem, Math.sin(a)*0.265,0,Math.cos(a)*0.265, 0.04,0.04,0.04, g); }
  }
}
function wearFace(kind, head, add){
  if (kind !== 'round' && kind !== 'shades') return;
  const frame = add(shiny(kind === 'round' ? 0xc99a3a : 0x14121a, 0.8, 0.25));
  const lens = add(new THREE.MeshStandardMaterial({color:lin(kind === 'round' ? 0xbfe4ff : 0x14101c), roughness:0.05, metalness:0.5, transparent:true, opacity:kind === 'round' ? 0.22 : 0.88}));
  lens.userData.alpha = lens.opacity;
  const g = group(head, 0,0.05,0.56);
  [-1,1].forEach(s => {
    mesh(new THREE.TorusGeometry(0.17,0.022,10,32), frame, s*0.21,0,0, g);
    mesh(new THREE.CircleGeometry(0.17,32), lens, s*0.21,0,0, g).castShadow = false;
    const arm = mesh(new THREE.CylinderGeometry(0.018,0.018,0.5,8), frame, s*0.43,0,-0.2, g); arm.rotation.set(Math.PI/2, 0, 0); arm.rotation.y = -s*0.35;
  });
  const bridge = mesh(new THREE.CylinderGeometry(0.02,0.02,0.09,8), frame, 0,0.03,0, g); bridge.rotation.z = Math.PI/2;
}
function wearNeck(kind, body, add){
  const ring = color => { mesh(new THREE.TorusGeometry(0.36,0.055,10,28), add(skin(color, 0.4)), 0,1.62,0.96, body).rotation.x = 1.0; };
  const bell = color => ball(add(shiny(color, 0.85, 0.25)), 0,1.26,1.28, 0.11,0.11,0.11, body);
  if (kind === 'blue'){ ring(0x2f6fd0); bell(0xe6e9f0); }
  else if (kind === 'green'){ ring(0x2f9a52); bell(0xffc83d); }
  else if (kind === 'bowtie'){
    ring(0xf4f1ea);
    const m = add(skin(0x1f1b2c, 0.5)), g = group(body, 0,1.3,1.33); g.rotation.x = -0.45;
    [-1,1].forEach(s => { const c = mesh(new THREE.ConeGeometry(0.14,0.27,16), m, s*0.14,0,0, g); c.rotation.z = s*Math.PI/2; c.scale.z = 0.5; });
    ball(m, 0,0,0, 0.07,0.08,0.07, g);
  } else if (kind === 'scarf'){
    const m = add(skin(0xd23a3a, 0.95)), w = add(skin(0xf2efe6, 1));
    mesh(new THREE.TorusGeometry(0.37,0.13,12,32), m, 0,1.62,0.98, body).rotation.x = 1.0;
    const end = group(body, 0.17,1.36,1.32); end.rotation.set(-0.35,0,0.16);
    mesh(roundedGeo(0.22,0.52,0.08,0.03), m, 0,-0.18,0, end);
    mesh(roundedGeo(0.23,0.08,0.09,0.03), w, 0,-0.33,0, end);
  } else if (kind === 'gold'){
    const g = add(shiny(0xffc22e, 0.95, 0.18));
    mesh(new THREE.TorusGeometry(0.38,0.065,10,40), g, 0,1.57,0.99, body).rotation.x = 1.1;
    const coin = mesh(new THREE.CylinderGeometry(0.16,0.16,0.05,32), g, 0,1.2,1.31, body); coin.rotation.x = 1.15;
  } else { ring(0xc22f45); bell(0xffc83d); }
}
/* ---------- 고양이 ---------- */
function cat(look, kitten, outfit){
  outfit = outfit || {};
  const L = CAT_LOOK[look], layers = kitten ? 4 : 8;
  const useTex = !!(window.TEX && window.TEX[L.tex]);
  const main = coat(useTex ? L.color : L.flat, useTex ? L.tex : null, 2, 2, layers, 0.11);
  if (L.boost) main.all.forEach(m => m.color.multiplyScalar(L.boost));
  const belly = coat(L.belly, useTex ? 'fur-neutral' : null, 2, 2, layers, 0.12);
  const paw = coat(L.paw, useTex ? 'fur-neutral' : null, 1, 1, Math.min(layers,5), 0.07);
  const earCoat = coat(L.tex === 'fur-tabby' ? L.flat : L.ear, null, 1, 1, 4, 0.05);
  const point = L.point ? coat(L.point, useTex ? 'fur-neutral' : null, 1, 1, 5, 0.08) : null;
  const extra = [], add = m => { extra.push(m); return m; };
  const pink = add(skin(0xe9909a)), nose = add(skin(L.point ? 0x3a2622 : 0xd9707e, 0.35));
  const line = add(new THREE.LineBasicMaterial({color:L.color === 0xffffff && L.tex === 'fur-neutral' ? 0xb9b2c4 : 0xfff6ea, transparent:true, opacity:0.75}));
  line.userData.alpha = 0.75;
  const g = new THREE.Group(), body = group(g);
  furry(loft([[0,1.28,-1.2,0.1,0.1],[0,1.24,-1.02,0.42,0.45],[0,1.21,-0.62,0.52,0.54],[0,1.16,-0.05,0.45,0.47],[0,1.2,0.45,0.5,0.56],[0,1.42,0.84,0.37,0.42],[0,1.65,1.03,0.27,0.28]], 28, 34), main, 0,0,0, body);
  furry(ellipsoid(0.33,0.32,0.42), belly, 0,1.03,0.62, body);
  const head = group(body, 0,1.9,1.18);
  furry(ellipsoid(0.52,0.46,0.46), main, 0,0,0, head);
  if (point) furry(ellipsoid(0.3,0.25,0.2), point, 0,-0.08,0.27, head);
  [-1,1].forEach(s => {
    furry(ellipsoid(0.24,0.2,0.22), main, s*0.29,-0.14,0.14, head);
    furry(ellipsoid(0.15,0.12,0.14), point || belly, s*0.1,-0.17,0.38, head);
    const ear = group(head, s*0.31,0.34,-0.02); ear.rotation.set(-0.12, s*0.28, -s*0.34);
    const cone = new THREE.ConeGeometry(0.22, 0.46, 16); cone.scale(1,1,0.55);
    furry(cone, earCoat, 0,0.17,0, ear);
    const inner = new THREE.ConeGeometry(0.13, 0.32, 12); inner.scale(1,1,0.3);
    mesh(inner, pink, 0,0.14,0.11, ear);
    eye(head, s*0.21,0.04,point ? 0.45 : 0.41, 0.135, s > 0 && L.iris2 ? L.iris2 : L.iris, true).forEach(add);
    const w = [];
    [0.05,-0.01,-0.07].forEach((dy,i) => w.push(new THREE.Vector3(s*0.16,-0.15+dy*0.4,0.5), new THREE.Vector3(s*0.82,-0.14+dy*1.8,0.34-i*0.03)));
    head.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(w), line));
  });
  furry(ellipsoid(0.17,0.09,0.15), point || belly, 0,-0.26,0.31, head);
  ball(nose, 0,-0.085,0.51, 0.065,0.045,0.04, head);
  wearHat(outfit.hat, head, add);
  wearFace(outfit.face, head, add);
  wearNeck(outfit.neck, body, add);
  const tail = []; let parent = body;
  for (let i=0;i<7;i++){
    const j = group(parent, 0, i ? 0.27 : 1.32, i ? 0 : -1.12), r = 0.15 - i*0.008;
    furry(loft([[0,-0.05,0,r,r],[0,0.15,0,r,r],[0,0.32,0,r*0.95,r*0.95]], 12, 5), point || (i === 6 && look > 0 && look < 4 ? belly : main), 0,0,0, j);
    tail.push(j); parent = j;
  }
  furry(ellipsoid(0.09,0.12,0.09), point || (look > 0 && look < 4 ? belly : main), 0,0.32,0, parent);
  const feet = [leg(body, main, paw, -0.3,1.14,0.55, false, 1), leg(body, main, paw, 0.3,1.14,0.55, false, 1), leg(body, main, paw, 0.32,1.15,-0.72, true, 1), leg(body, main, paw, -0.32,1.15,-0.72, true, 1)];
  const mats = new Set([...main.all, ...belly.all, ...paw.all, ...earCoat.all, ...(point ? point.all : []), ...extra]);
  g.userData = {body, head, tail, feet, mats:[...mats]};
  if (kitten){ head.scale.setScalar(1.25); g.scale.setScalar(0.5); }
  return g;
}
/* ---------- 개 ---------- */
function dog(){
  const f = !!(window.TEX && window.TEX['fur-neutral']), t = f ? 'fur-neutral' : null;
  const tan = coat(0xb0773f, t, 3, 3, 7, 0.11), cream = coat(0xead4ac, t, 3, 3, 7, 0.11), dark = coat(0x6b4224, t, 2, 2, 6, 0.1);
  const black = skin(0x1a1216, 0.3);
  const g = new THREE.Group(), body = group(g);
  furry(loft([[0,2.15,-1.75,0.18,0.18],[0,2.1,-1.5,0.72,0.76],[0,1.98,-0.8,0.78,0.78],[0,1.9,0.0,0.82,0.86],[0,2.02,0.7,0.92,1.02],[0,2.45,1.15,0.56,0.66],[0,2.95,1.45,0.42,0.46]], 30, 36), tan, 0,0,0, body);
  furry(ellipsoid(0.62,0.6,0.75), cream, 0,1.7,0.82, body);
  const head = group(body, 0,3.2,1.65);
  furry(ellipsoid(0.72,0.68,0.68), tan, 0,0,0, head);
  furry(loft([[0,-0.1,0.3,0.46,0.42],[0,-0.22,0.7,0.36,0.3],[0,-0.22,1.08,0.28,0.23],[0,-0.22,1.22,0.1,0.09]], 22, 16), cream, 0,0,0, head);
  ball(black, 0,-0.1,1.25, 0.17,0.13,0.12, head);
  ball(skin(0x8c4650), 0,-0.42,0.9, 0.2,0.05,0.28, head);
  [-1,1].forEach(s => {
    const ear = group(head, s*0.62,0.3,-0.05); ear.rotation.z = s*0.28;
    furry(loft([[0,0.05,0,0.1,0.2],[s*0.14,-0.25,0.02,0.13,0.36],[s*0.18,-0.65,0.06,0.12,0.3],[s*0.17,-0.88,0.08,0.05,0.1]], 16, 14), dark, 0,0,0, ear);
    eye(head, s*0.28,0.16,0.62, 0.115, 0x5a3314, false);
    furry(ellipsoid(0.17,0.07,0.1), dark, s*0.3,0.34,0.6, head).rotation.z = s*0.28;
  });
  const collar = mesh(new THREE.TorusGeometry(0.55,0.09,12,30), skin(0x2f6bc0, 0.35), 0,2.78,1.36, body); collar.rotation.x = 0.95;
  ball(new THREE.MeshStandardMaterial({color:lin(0xd6d9de), metalness:0.9, roughness:0.2}), 0,2.18,1.78, 0.16,0.16,0.05, body);
  const tail = group(body, 0,2.4,-1.65); tail.rotation.x = -0.75;
  furry(loft([[0,0,0,0.2,0.2],[0,0.6,-0.05,0.15,0.15],[0,1.15,-0.25,0.06,0.06]], 14, 14), tan, 0,0,0, tail);
  const feet = [leg(body, tan, cream, -0.52,1.85,0.85, false, 1.65), leg(body, tan, cream, 0.52,1.85,0.85, false, 1.65), leg(body, tan, cream, 0.55,1.85,-1.05, true, 1.65), leg(body, tan, cream, -0.55,1.85,-1.05, true, 1.65)];
  g.userData = {body, head, feet, tail};
  return g;
}
/* ---------- 쥐 ---------- */
let mouseParts = null;
function mouse(){
  if (!mouseParts){
    const f = !!(window.TEX && window.TEX['fur-neutral']), t = f ? 'fur-neutral' : null;
    mouseParts = new THREE.Group();
    const grey = coat(0x8f8794, t, 2, 2, 4, 0.07), light = coat(0xcfc6c8, t, 1, 1, 3, 0.06);
    const pink = skin(0xe59aa6), black = skin(0x0d0910, 0.1);
    furry(loft([[0,0.4,-0.72,0.06,0.06],[0,0.46,-0.52,0.36,0.38],[0,0.48,-0.1,0.4,0.4],[0,0.46,0.3,0.3,0.31],[0,0.52,0.62,0.27,0.25],[0,0.47,0.92,0.13,0.12],[0,0.45,1.06,0.04,0.04]], 20, 24), grey, 0,0,0, mouseParts);
    furry(ellipsoid(0.26,0.17,0.45), light, 0,0.28,0, mouseParts);
    [-1,1].forEach(s => {
      furry(ellipsoid(0.24,0.25,0.05), grey, s*0.27,0.88,0.48, mouseParts).rotation.y = s*0.35;
      ball(pink, s*0.28,0.88,0.53, 0.17,0.18,0.03, mouseParts).rotation.y = s*0.35;
      ball(black, s*0.17,0.62,0.82, 0.07,0.07,0.06, mouseParts);
      [-0.3,0.28].forEach(z => ball(pink, s*0.24,0.08,z, 0.08,0.06,0.14, mouseParts));
    });
    ball(pink, 0,0.45,1.08, 0.065,0.06,0.05, mouseParts);
    const curve = new THREE.CatmullRomCurve3([[0,0.36,-0.65],[0.12,0.16,-1.1],[-0.18,0.1,-1.55],[0.08,0.14,-1.95]].map(p => new THREE.Vector3(...p)));
    mesh(new THREE.TubeGeometry(curve, 20, 0.045, 6), pink, 0,0,0, mouseParts);
  }
  const g = mouseParts.clone(true);
  const cheese = mesh(new THREE.CylinderGeometry(0.5,0.5,0.38,3), solidColor(0xffc928, 0.5), 0,1.15,0, g);
  g.userData = {cheese};
  return g;
}
function robot(color){
  const g = new THREE.Group();
  mesh(new THREE.CylinderGeometry(1.45,1.58,0.62,40), new THREE.MeshStandardMaterial({color:lin(color), metalness:0.55, roughness:0.3}), 0,0.4,0, g);
  mesh(new THREE.CylinderGeometry(0.85,0.95,0.16,32), new THREE.MeshStandardMaterial({color:lin(0x1b1d24), metalness:0.3, roughness:0.15}), 0,0.78,0, g);
  mesh(new THREE.CylinderGeometry(0.2,0.2,0.1,16), new THREE.MeshBasicMaterial({color:0xff4a3d}), 0,0.9,0.65, g);
  return g;
}
function fish(){
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({color:lin(0x7fb4d8), metalness:0.6, roughness:0.28, emissive:lin(0x2b6a8f), emissiveIntensity:0.5});
  mesh(loft([[0,0,-0.7,0.03,0.1],[0,0,-0.35,0.13,0.28],[0,0,0.15,0.2,0.42],[0,0,0.55,0.16,0.3],[0,0,0.82,0.04,0.06]], 18, 20), m, 0,0,0, g);
  const tail = mesh(new THREE.ConeGeometry(0.38,0.5,3), m, 0,0,-0.86, g); tail.rotation.x = Math.PI/2; tail.scale.set(0.15,1,1);
  [-1,1].forEach(s => ball(solidColor(0x0d0910, 0.1), s*0.15,0.1,0.55, 0.06,0.07,0.07, g));
  return g;
}
return {ready, lin, tex, mat, mesh, ball, roundedGeo, loft, ellipsoid, group, cat, dog, mouse, robot, fish, CAT_LOOK};
})();
