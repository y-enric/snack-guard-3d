/* 고양이와 꾸미기 아이템 목록, 전시대(스튜디오), 3D 미리보기 그림 */
const WARDROBE = (() => {
'use strict';
// need = 잠금 해제에 필요한 별 수
const CATS = [
  {speed:1,    cloak:4, cool:9,   jump:1,    need:0},
  {speed:1.14, cloak:4, cool:9,   jump:1,    need:0},
  {speed:1,    cloak:6, cool:9,   jump:1,    need:0},
  {speed:1,    cloak:4, cool:9,   jump:1.18, need:0},
  {speed:1,    cloak:4, cool:6,   jump:1,    need:0},
  {speed:1.08, cloak:5, cool:9,   jump:1,    need:4},
  {speed:1,    cloak:4, cool:7,   jump:1.12, need:8},
  {speed:1.1,  cloak:4, cool:7.5, jump:1,    need:12}
];
const SLOTS = {
  hat:  [['none',0],['ribbon',0],['party',2],['beanie',5],['wizard',10],['crown',18]],
  face: [['none',0],['round',0],['shades',6]],
  neck: [['red',0],['blue',0],['green',0],['bowtie',3],['scarf',7],['gold',14]]
};
const {lin} = ART;

function lights(scene, strong){
  scene.add(new THREE.HemisphereLight(lin(0xdfe4ff), lin(0x4a2f3a), 0.8));
  const key = new THREE.DirectionalLight(lin(0xfff0d8), 1.15); key.position.set(5, 9, 7); scene.add(key);
  const rim = new THREE.DirectionalLight(lin(0x7fb8ff), strong ? 1.2 : 0.7); rim.position.set(-7, 5, -6); scene.add(rim);
  return key;
}

/* ---------- 전시대 ---------- */
function studio(){
  const scene = new THREE.Scene();
  const bg = document.createElement('canvas'); bg.width = 512; bg.height = 512;
  const g = bg.getContext('2d'), grad = g.createRadialGradient(330, 250, 20, 300, 270, 420);
  grad.addColorStop(0, '#5b3f86'); grad.addColorStop(0.5, '#2c1f4a'); grad.addColorStop(1, '#0d0a1c');
  g.fillStyle = grad; g.fillRect(0,0,512,512);
  scene.background = new THREE.CanvasTexture(bg); scene.background.encoding = THREE.sRGBEncoding;
  const key = lights(scene, true);
  key.castShadow = true; key.shadow.mapSize.set(1024,1024); Object.assign(key.shadow.camera, {left:-5, right:5, top:5, bottom:-5, near:1, far:30}); key.shadow.bias = -0.001; key.shadow.normalBias = 0.02;
  const stage = new THREE.Group(); scene.add(stage);
  ART.mesh(new THREE.CylinderGeometry(2.7, 3, 0.55, 64), new THREE.MeshStandardMaterial({color:lin(0x3a2c5e), metalness:0.5, roughness:0.3}), 0,-0.28,0, stage);
  const glow = new THREE.MeshBasicMaterial({color:0xffc65c});
  [[2.72, 0.02], [3.02, -0.5]].forEach(([r,y]) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 8, 96), glow); t.rotation.x = Math.PI/2; t.position.y = y; stage.add(t); });
  const dots = []; for (let i=0;i<160;i++) dots.push(new THREE.Vector3((Math.random()-0.5)*26, Math.random()*12-2, -3 - Math.random()*12));
  const stars = new THREE.Points(new THREE.BufferGeometry().setFromPoints(dots), new THREE.PointsMaterial({color:0xcfd8ff, size:0.06, transparent:true, opacity:0.8}));
  scene.add(stars);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 80);
  let model = null, angle = 0.55, spin = 0, held = false, hop = 0;
  return {
    scene, camera,
    set(outfit){
      if (model){ scene.remove(model); dispose(model); }
      model = ART.cat(outfit.cat, false, outfit); scene.add(model); hop = 0.45;
    },
    get model(){ return model; },
    drag(dx){ angle += dx*0.012; spin = dx*0.012; },
    hold(v){ held = v; },
    // 화면의 왼쪽(패널)을 피해 고양이를 보여 준다
    update(dt, t, w, h, pose){
      if (!held){ angle += spin; spin *= 0.92; angle += dt*0.22; }
      camera.aspect = w/h;
      const wide = w > h*1.1;
      camera.fov = wide ? 32 : 46;
      camera.position.set(0, 3.5, wide ? 11.5 : 18);
      camera.lookAt(0, wide ? 1.5 : 1.6, 0);
      if (wide) camera.setViewOffset(w, h, -w*0.2, 0, w, h); else camera.setViewOffset(w, h, 0, h*0.29, w, h);
      if (!model) return;
      hop = Math.max(0, hop - dt);
      model.rotation.y = angle; model.position.y = Math.sin(hop/0.45*Math.PI)*0.5;
      pose(model, 0, false, true, 0, t);
    }
  };
}
function dispose(o){ o.traverse(c => { if (c.geometry && c.geometry.type !== 'SphereGeometry') c.geometry.dispose(); }); }

/* ---------- 3D 미리보기 그림 ---------- */
let renderer = null, scene = null, camera = null;
const cache = {};
function setup(){
  if (renderer) return;
  renderer = new THREE.WebGLRenderer({antialias:true, alpha:true, preserveDrawingBuffer:true});
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
  scene = new THREE.Scene(); lights(scene);
  camera = new THREE.PerspectiveCamera(28, 1, 0.5, 80);
}
function shot(key, w, h, model, pos, aim){
  setup();
  renderer.setSize(w, h, false); camera.aspect = w/h; camera.updateProjectionMatrix();
  camera.position.set(...pos); camera.lookAt(...aim);
  scene.add(model); renderer.render(scene, camera); scene.remove(model);
  return cache[key] = renderer.domElement.toDataURL();
}
function catThumb(look){
  const key = 'cat'+look;
  if (cache[key]) return cache[key];
  const m = ART.cat(look); m.rotation.y = 0.5;
  const url = shot(key, 200, 200, m, [0, 3, 9.4], [0.1, 1.55, 0]); dispose(m); return url;
}
function itemThumb(slot, name){
  const key = slot+name;
  if (cache[key]) return cache[key];
  const m = ART.cat(0, false, {[slot]:name}); m.rotation.y = 0.35;
  const near = slot === 'neck' ? [[1.1, 2.1, 5.4], [0.42, 1.55, 1.1]] : [[1.5, 2.8, 5.5], [0.42, 2.12, 1.1]];
  const url = shot(key, 200, 200, m, near[0], near[1]); dispose(m); return url;
}
// 맵 그림: 지금 불러온 장면을 한 장 찍는다
function mapThumb(index, sceneToShoot){
  const key = 'map'+index;
  if (cache[key]) return cache[key];
  setup();
  renderer.setSize(320, 180, false);
  const cam = new THREE.PerspectiveCamera(52, 16/9, 0.5, 300); cam.position.set(0, 25, -36); cam.lookAt(0, 0, 0);
  renderer.render(sceneToShoot, cam);
  return cache[key] = renderer.domElement.toDataURL('image/jpeg', 0.85);
}
return {CATS, SLOTS, studio, catThumb, itemThumb, mapThumb, has: key => !!cache[key]};
})();
