/* 맵 세 곳: 집, 밤 정원, 밤 마트. 모두 같은 크기이고 가운데(0,0)에 치즈, 아래쪽에 고양이 방석이 있다. */
const MAPS = (() => {
'use strict';
const HW = 36, HD = 28;
const {mat, mesh, ball, roundedGeo, group} = ART;

// 맵 하나를 담는 그릇
function builder(root){
  const w = {root, solids:[], hides:[], dogOnly:[], holes:[], fireflies:null};
  w.solid = (x,z,wd,d,h,block) => w.solids.push({x,z,w:wd,d,h, block: block === undefined ? h >= 3 && wd > 1 : block});
  w.box = (wd,h,d,m,x,y,z,r) => mesh(r === 0 ? new THREE.BoxGeometry(wd,h,d) : roundedGeo(wd,h,d,r || 0.12), m, x,y,z, root);
  w.cyl = (r1,r2,h,m,x,y,z,seg) => mesh(new THREE.CylinderGeometry(r1,r2,h,seg || 24), m, x,y,z, root);
  w.ball = (m,x,y,z,sx,sy,sz) => ball(m, x,y,z, sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz, root);
  w.floor = (m) => { const f = mesh(new THREE.PlaneGeometry(HW*2, HD*2), m, 0,0,0, root); f.rotation.x = -Math.PI/2; f.castShadow = false; };
  w.disc = (r, m, x, y, z) => { const c = mesh(new THREE.CircleGeometry(r, 48), m, x, y, z, root); c.rotation.x = -Math.PI/2; c.castShadow = false; return c; };
  // 뛰어넘을 수 있는 낮은 물건
  w.low = (x,z,wd,d,h,m,top) => { w.box(wd,h,d,m,x,h/2,z,0.18); if (top) w.box(wd+0.2,0.22,d+0.2,top,x,h,z,0.1); w.solid(x,z,wd+0.2,d+0.2,h+0.1); };
  // 밑에 숨는 탁자
  w.table = (x,z,wd,d,color,texName) => {
    const top = mat(color, {tex:texName, repeat:0.25, rough:0.45, fade:true}), legM = mat(color, {tex:texName, repeat:0.4, rough:0.55});
    w.box(wd,0.45,d,top,x,3.5,z,0.14);
    [-1,1].forEach(a => [-1,1].forEach(b => { const lx = x+a*(wd/2-0.6), lz = z+b*(d/2-0.6); w.cyl(0.32,0.22,3.3,legM,lx,1.65,lz,12); w.solid(lx,lz,0.6,0.6,3.5,false); }));
    w.hides.push({x,z,w:wd-0.6,d:d-0.6,mats:[top],roof:3.2}); w.dogOnly.push({x,z,w:wd,d});
  };
  // 종이 상자
  w.carton = (x,z) => {
    const m = mat(0xb5844d, {rough:0.92, fade:true}), tape = mat(0x8c6234, {rough:0.5, fade:true});
    [[0,-1.9,4,0.16],[0,1.9,4,0.16],[-1.9,0,0.16,3.8],[1.9,0,0.16,3.8]].forEach(([dx,dz,wd,d]) => w.box(wd,1.5,d,m,x+dx,0.75,z+dz,0.06));
    [-1,1].forEach(s => { const f = w.box(4,0.12,1.5,m,x,1.75,z+s*2.4,0.04); f.rotation.x = s*0.5; const t = w.box(0.6,0.02,0.5,tape,x,1.9,z+s*2.4,0); t.rotation.x = s*0.5; });
    w.hides.push({x,z,w:4,d:4,mats:[m,tape]}); w.dogOnly.push({x,z,w:4.4,d:4.4});
  };
  // 벽에 붙은 커튼 (x 가 오른쪽 벽이면 안쪽은 -x)
  w.curtain = (x,z,d,color,rail) => {
    const m = mat(color, {rough:0.85, fade:true}), side = x > 0 ? -1 : 1;
    for (let i=0;i<d;i+=0.8) w.cyl(0.42,0.6,7,m, x+side*(1.3 + (Math.round(i/0.8)%2)*0.25), 3.5, z-d/2+0.4+i, 10);
    w.box(0.4,0.35,d+1,rail,x+side*1.4,7.2,z,0.1);
    w.hides.push({x,z,w:3,d,mats:[m]}); w.dogOnly.push({x,z,w:3.6,d});
  };
  // 덤불
  w.bush = (x,z,size) => {
    const m = mat(0x8fb98a, {tex:'leaves', repeat:2, rough:0.9, bump:0.12, fade:true});
    [[0,1,0,1.7],[-1.3,0.8,0.7,1.2],[1.3,0.85,-0.6,1.3],[0.8,0.7,1.2,1.1],[-0.9,0.75,-1.2,1.15],[0,2.1,0,1.1]].forEach(([dx,y,dz,r]) => w.ball(m, x+dx*size, y*size, z+dz*size, r*size));
    w.hides.push({x,z,w:4.4*size,d:4.4*size,mats:[m]}); w.dogOnly.push({x,z,w:4.6*size,d:4.6*size});
  };
  // 쥐구멍
  w.hole = (x,z) => {
    const side = Math.abs(x) === HW;
    const m = mesh(new THREE.CircleGeometry(1.5, 28, 0, Math.PI), new THREE.MeshBasicMaterial({color:0x050308}), side ? x - Math.sign(x)*0.08 : x, 0, side ? z : z - Math.sign(z)*0.08, root);
    m.rotation.y = side ? -Math.sign(x)*Math.PI/2 : z > 0 ? Math.PI : 0; m.castShadow = false;
    const arch = mesh(new THREE.TorusGeometry(1.55, 0.18, 8, 24, Math.PI), mat(0x241a20), m.position.x, 0, m.position.z, root); arch.rotation.y = m.rotation.y;
    w.holes.push({x: side ? x - Math.sign(x)*1.5 : x, z: side ? z : z - Math.sign(z)*1.5});
  };
  // 방 벽 (안쪽에서만 보인다)
  w.walls = (m, trim, height) => [[0,HD,Math.PI,HW*2],[0,-HD,0,HW*2],[HW,0,-Math.PI/2,HD*2],[-HW,0,Math.PI/2,HD*2]].forEach(([x,z,ry,len]) => {
    const wall = mesh(new THREE.PlaneGeometry(len, height), m, x, height/2, z, root); wall.rotation.y = ry; wall.castShadow = false;
    const base = mesh(new THREE.PlaneGeometry(len, 0.8), trim, x*0.998, 0.4, z*0.998, root); base.rotation.y = ry; base.castShadow = false;
  });
  w.lamp = (color, power, x,y,z, dist) => { const l = new THREE.PointLight(ART.lin(color), power, dist || 36, 1.6); l.position.set(x,y,z); root.add(l); };
  w.sky = (color, fogNear, fogFar) => { w.bg = color; w.fogNear = fogNear; w.fogFar = fogFar; };
  return w;
}

const maps = [
{ id:'house',
  light:{sky:0xc4cbff, ground:0x5a3d33, hemi:0.72, sun:0xffe2b8, power:0.95},
  home:[0,-11], robot:{x:-22,z:16,color:0x3a3f4b},
  routes:[[[-27,17],[-6,17],[22,18],[28,-3],[6,-13],[-4,-18],[-22,-22],[-27,2]], [[28,-23],[3,-15],[-4,0],[6,16],[23,17],[29,-10]]],
  spots:[[-30,12],[30,6],[-30,-11],[22,-24],[8,19],[-8,16],[31,-8],[-20,-25]],
  build(w){
    w.sky(0x1b1530, 70, 150);
    w.floor(mat(0xd8c4b0, {tex:'wood', repeat:5, repeatY:4, rough:0.55}));
    w.walls(mat(0x7b6a9c, {rough:0.95}), mat(0xe8ddc8, {rough:0.6}), 11);
    const frame = mat(0xe8ddc8, {rough:0.5});
    const glass = mesh(new THREE.PlaneGeometry(9,5), new THREE.MeshBasicMaterial({color:0x8fb0e8}), -14, 7, -HD+0.05, w.root); glass.castShadow = false;
    [[0,2.6,9.6,0.4],[0,-2.6,9.6,0.4],[0,0,9.6,0.2],[-4.7,0,0.4,5.4],[4.7,0,0.4,5.4],[0,0,0.2,5.4]].forEach(([dx,dy,a,b]) => w.box(a,b,0.3,frame,-14+dx,7+dy,-HD+0.2,0.05));
    w.disc(7, mat(0xffffff, {tex:'rug', repeat:2, rough:1}), 0, 0.04, 0);
    const teal = mat(0x3f7f7c, {rough:0.4}), stone = mat(0xe9e2d4, {rough:0.25}), steel = mat(0xcdd5da, {metal:0.75, rough:0.28}), wood = mat(0xa9744c, {tex:'wood', repeat:0.3, rough:0.5});
    w.box(24,3,5,teal,-18,1.5,25.5); w.box(24.6,0.45,5.4,stone,-18,3.25,25.5); w.solid(-18,25.5,24.6,5.4,3.5);
    for (let x=-27;x<=-9;x+=6){ w.box(5.4,2.3,0.2,teal,x,1.6,22.95); w.box(1.2,0.16,0.2,steel,x,2.4,22.75,0.05); }
    w.box(6,9,5,steel,2,4.5,25.5,0.4); w.box(0.25,3,0.35,mat(0x6b7580, {metal:0.8, rough:0.3}),0,6.4,22.9); w.box(5.8,0.1,0.1,mat(0x6b7580),2,4.2,23,0); w.solid(2,25.5,6,5,9);
    w.box(14,6.4,4,wood,24,3.2,26); w.solid(24,26,14,4,6.4);
    const jars = [0xffcb47,0x6fb7e8,0xe0455e,0x8ecf6a].map(c => mat(c, {rough:0.12, metal:0.2}));
    for (let y=1.4;y<6;y+=2){ w.box(13.4,0.2,0.8,wood,24,y-0.35,23.8,0.05); for (let x=18.5;x<30;x+=2.2){ w.cyl(0.5,0.55,1.2,jars[(x*3+y|0)%4],x,y+0.35,23.8,16); w.cyl(0.38,0.38,0.2,steel,x,y+1.05,23.8,16); } }
    w.box(10,3,4,teal,12,1.5,11); w.box(10.6,0.45,4.6,stone,12,3.25,11); w.solid(12,11,10.6,4.6,3.5);
    const sofa = mat(0xc96a47, {rough:0.95}), cush = mat(0xdb7f58, {rough:0.95});
    w.box(14,1.6,5,sofa,18,0.9,-17,0.5); w.box(14,3,1.4,sofa,18,2.8,-19,0.6); w.box(1.6,2.8,5,sofa,11,1.7,-17,0.6); w.box(1.6,2.8,5,sofa,25,1.7,-17,0.6);
    [14.7,21.3].forEach(x => w.box(6.2,0.8,3.8,cush,x,2,-16.5,0.38)); w.solid(18,-17.2,15.6,5.4,4);
    w.box(3,6.5,12,wood,-12,3.25,-13,0.15);
    const books = [0xa83a4c,0x3f6f9c,0xd9a93a,0x4f8a5a].map(c => mat(c, {rough:0.6}));
    for (let z=-18.4;z<=-7.6;z+=0.8) [1.3,3.4,5.4].forEach((y,i) => w.box(3.2,1.35 + ((Math.round(z*5)+i)%3)*0.12,0.62,books[Math.abs(Math.round(z*1.3)+i)%4],-12,y,z,0.06));
    w.solid(-12,-13,3.2,12,6.5);
    w.low(-7,7,2.4,2.4,1.4,wood,stone); w.low(7,-8,3.6,2.4,1.2,mat(0x5a86b8,{rough:0.9}),mat(0x6fa0d0,{rough:0.9})); w.low(-24,-5,7,1.6,1.3,mat(0x9c3f52,{rough:0.9})); w.low(28,1,3,3,1.5,mat(0x6f9a58,{rough:0.9})); w.low(-2,17,5,1.6,1.1,wood);
    w.table(-19,9,11,8,0xc99a72,'wood'); w.table(18,-6,8,5.5,0x6a4a86);
    [[-29,-20],[30,17],[3,-21],[-29,19]].forEach(([x,z]) => w.carton(x,z));
    const gold = mat(0xd9a93a, {metal:0.8, rough:0.3});
    w.curtain(34.4,-23,8,0x8e3b6a,gold); w.curtain(-34.4,3,9,0x8e3b6a,gold);
    w.cyl(3,2.6,0.4,mat(0xf4f1ea,{rough:0.18}),0,0.25,0,40);
    [[-36,-9],[36,9],[-8,-28],[17,-28],[36,-12]].forEach(([x,z]) => w.hole(x,z));
    w.lamp(0xffb867, 1.1, -18,10,18); w.lamp(0xffb867, 1.0, 18,10,-2);
  }
},
{ id:'garden',
  light:{sky:0x9fb8ff, ground:0x1f3a28, hemi:0.75, sun:0xcfe0ff, power:1.05},
  home:[0,-11], robot:{x:20,z:2,color:0x3f8a4f},
  routes:[[[-24,9],[0,16],[24,18],[26,0],[12,-16],[-12,-18],[-26,-4]], [[28,-20],[10,-4],[16,10],[-10,10],[-18,-12],[4,-20]]],
  spots:[[-31,24],[31,23],[-31,-23],[31,-23],[0,23],[-30,2],[30,3],[14,-24]],
  build(w){
    w.sky(0x14213f, 55, 135);
    w.floor(mat(0x9fb59a, {tex:'grass', repeat:8, repeatY:6, rough:1, bump:0.15}));
    const fence = mat(0xb08a62, {tex:'wood', repeat:0.5, rough:0.8});
    for (let x=-HW;x<=HW;x+=2.4) [-HD-0.2,HD+0.2].forEach(z => w.box(1.7,5 + (Math.round(x)%3)*0.15,0.3,fence,x,2.5,z,0.1));
    for (let z=-HD;z<=HD;z+=2.4) [-HW-0.2,HW+0.2].forEach(x => w.box(0.3,5 + (Math.round(z)%3)*0.15,1.7,fence,x,2.5,z,0.1));
    const hedge = mat(0x7fa87c, {tex:'leaves', repeat:0.35, rough:0.95, bump:0.15});
    [[-16,6,14,2.6],[16,-12,2.6,12],[8,12,12,2.6],[-8,-17,2.6,9]].forEach(([x,z,a,d]) => { w.box(a,4.2,d,hedge,x,2.1,z,0.9); w.solid(x,z,a,d,4.2); });
    // 창고
    const shed = mat(0x8d4f46, {tex:'wood', repeat:0.25, rough:0.8}), roof = mat(0x3d3550, {rough:0.6});
    w.box(11,6,7,shed,-24,3,18,0.15); w.box(12.4,0.5,5,roof,-24,6.9,16.2,0.1).rotation.x = -0.42; w.box(12.4,0.5,5,roof,-24,6.9,19.8,0.1).rotation.x = 0.42;
    w.box(2.8,4,0.2,mat(0x4a2c2c),-24,2,14.4); w.box(2,1.6,0.2,mat(0xffd98a,{emissive:0xffb648, glow:0.9}),-20.5,3.6,14.4); w.solid(-24,18,11,7,6);
    // 나무
    const bark = mat(0x6d4d36, {tex:'wood', repeat:1, rough:0.95, bump:0.2}), crown = mat(0x6d9a6c, {tex:'leaves', repeat:3, rough:0.95, bump:0.2});
    [[24,12],[-24,-14],[26,-5]].forEach(([x,z]) => { w.cyl(0.9,1.3,8,bark,x,4,z,14); [[0,10,0,4],[2,9,1,2.6],[-2.2,9.4,-0.8,2.8],[0.4,12,-0.5,2.8]].forEach(([dx,y,dz,r]) => w.ball(crown,x+dx,y,z+dz,r,r*0.8,r)); w.solid(x,z,2.4,2.4,8,false); });
    // 연못
    const water = mat(0x2d5e82, {metal:0.7, rough:0.08}), rock = mat(0x8c8a92, {rough:0.9});
    w.disc(4.6, water, 15, 0.12, 20);
    for (let i=0;i<18;i++){ const a = i/18*Math.PI*2; w.ball(rock, 15+Math.cos(a)*4.7, 0.25, 20+Math.sin(a)*4.7, 0.9, 0.5 + (i%3)*0.12, 0.75).rotation.y = a; }
    w.solid(15,20,9,9,3,false);
    const pot = mat(0xb5613f, {rough:0.8}), soil = mat(0x4a3326);
    [[-8,6],[7,-7],[-20,-2],[22,-18]].forEach(([x,z]) => { w.cyl(1.4,1,1.4,pot,x,0.7,z); w.cyl(1.2,1.2,0.12,soil,x,1.42,z); ['#e86a8a','#ffd24a','#f4f0ff','#e86a8a','#ffd24a'].forEach((c,i) => w.ball(mat(c), x+Math.cos(i*1.26)*0.7, 1.75, z+Math.sin(i*1.26)*0.7, 0.28)); w.solid(x,z,2.6,2.6,1.6); });
    w.low(-2,18,6,1.8,1.2,mat(0x8d6a4a,{tex:'wood',repeat:0.5}));
    w.table(-18,-7,9,7,0xc08a5c,'wood'); w.table(20,2,8,6,0xd8d3c8);
    [[-29,-21,1],[29,21,1],[3,-22,0.95],[-30,8,1.05],[28,-21,1]].forEach(([x,z,s]) => w.bush(x,z,s));
    // 개집
    w.box(5,3,5,mat(0x5b6fa8,{rough:0.7}),30,1.5,-12,0.15); const cone = mesh(new THREE.ConeGeometry(4.2,2.4,4), roof, 30,4.2,-12, w.root); cone.rotation.y = Math.PI/4; w.solid(30,-12,5,5,5);
    // 돗자리
    w.disc(6.5, mat(0xffffff, {tex:'rug', repeat:2, rough:1}), 0, 0.05, 0);
    w.cyl(3,2.6,0.4,mat(0xf4f1ea,{rough:0.18}),0,0.25,0,40);
    [[-36,-9],[36,12],[-12,-28],[20,-28],[10,28]].forEach(([x,z]) => w.hole(x,z));
    // 정원등과 반딧불, 달
    const post = mat(0x2a2a34, {metal:0.6, rough:0.4}), glow = mat(0xffe2a0, {emissive:0xffc766, glow:1.6});
    [[-8,-8],[8,8],[-28,12],[27,-27]].forEach(([x,z],i) => { w.cyl(0.14,0.2,4,post,x,2,z,8); w.ball(glow,x,4.3,z,0.5); w.solid(x,z,0.5,0.5,4.5,false); if (i<3) w.lamp(0xffc46b, 1.3, x,4.6,z, 22); });
    w.ball(new THREE.MeshBasicMaterial({color:0xf2f0dc, fog:false}), -30, 30, 60, 5);
    const pts = []; for (let i=0;i<90;i++) pts.push(new THREE.Vector3((Math.random()-0.5)*70, 1+Math.random()*7, (Math.random()-0.5)*54));
    w.fireflies = new THREE.Points(new THREE.BufferGeometry().setFromPoints(pts), new THREE.PointsMaterial({color:0xd8ff7a, size:0.28, transparent:true, opacity:0.85}));
    w.root.add(w.fireflies);
  }
},
{ id:'market',
  light:{sky:0xe6f0ff, ground:0x6a6a78, hemi:0.85, sun:0xf2f6ff, power:0.7},
  home:[0,-11], robot:{x:0,z:17,color:0xd8a32a},
  routes:[[[-28,18],[-6,17],[22,18],[29,0],[22,-17],[-6,-17],[-28,-14]], [[6,17],[6,-3],[18,0],[18,-17],[-8,-4],[-8,16]]],
  spots:[[-31,24],[31,23],[-31,-23],[31,-23],[-15,2],[26,8],[-30,4],[13,24]],
  build(w){
    w.sky(0x20242f, 65, 150);
    w.floor(mat(0xd6d8de, {tex:'tile', repeat:8, repeatY:6, rough:0.22}));
    w.walls(mat(0x8794a6, {rough:0.9}), mat(0x2f6f8f, {rough:0.5}), 11);
    const metal = mat(0xb9c1ca, {metal:0.7, rough:0.35}), board = mat(0xe8e6df, {rough:0.6});
    const goods = [0xd94f4f,0xe8b13a,0x4f9a6a,0x3f7fc4,0x9a6fc4,0xe87a3a,0xf0eee6].map(c => mat(c, {rough:0.35}));
    // 진열대
    [[-22,4,3,16],[-12,-12,3,12],[12,2,3,12],[22,-8,3,16],[12,16,3,9],[-14,17,12,3]].forEach(([x,z,a,d]) => {
      const along = a > d, len = along ? a : d;
      w.box(along ? a : 0.3, 6, along ? 0.3 : d, board, x, 3, z, 0.05);
      for (let y=0.4;y<6;y+=1.8){
        w.box(a,0.18,d,metal,x,y,z,0.04);
        for (let s=-len/2+0.8;s<len/2-0.3;s+=1.25) [-0.75,0.75].forEach(o => {
          const n = Math.abs(Math.round(s*3 + y*5 + o*4 + x)), px = along ? x+s : x+o, pz = along ? z+o : z+s;
          if (n%3) w.box(0.95, 0.9 + (n%4)*0.12, 0.95, goods[n%7], px, y+0.55 + (n%4)*0.06, pz, 0.1);
          else { w.cyl(0.45,0.45,1.1,goods[n%7],px,y+0.65,pz,14); w.cyl(0.46,0.46,0.12,metal,px,y+1.25,pz,14); }
        });
      }
      w.solid(x,z,a,d,6.2);
    });
    // 냉장 진열장
    const cold = mat(0xdfeaf2, {metal:0.3, rough:0.3}), glass = mat(0x9fd4ee, {emissive:0x58b8e8, glow:0.55, rough:0.1});
    for (let x=-2;x<=30;x+=6.4){ w.box(6,8,3,cold,x,4,26.5,0.2); w.box(5.2,6,0.15,glass,x,4.2,24.95,0.05); w.box(0.2,3,0.2,metal,x+2,4,24.75,0.05); } w.solid(14,26.5,38.4,3,8);
    // 계산대와 팔레트
    const counter = mat(0x2f6f8f, {rough:0.35}), belt = mat(0x23242c, {rough:0.8});
    [[-8,7],[8,-8],[-22,-18]].forEach(([x,z]) => { w.low(x,z,5,2.4,1.5,counter,belt); w.box(0.9,0.8,0.5,belt,x+1.8,2,z); });
    const pallet = mat(0xb0844f, {tex:'wood', repeat:0.4});
    [[-2,17],[27,7],[-28,-6]].forEach(([x,z]) => { w.low(x,z,3.6,3.6,1.2,pallet); [[-0.8,-0.8],[0.8,-0.8],[-0.8,0.8],[0.8,0.8]].forEach(([dx,dz],i) => w.ball(goods[[1,5,2,0][i]], x+dx, 1.55, z+dz, 0.6)); });
    // 과일 진열 탁자와 상자
    w.table(-18,-5,8,6,0xb98a5a,'wood'); w.table(26,17,8,6,0xb04f4f);
    [[-29,-22],[30,-21],[3,-22],[-29,20],[18,8]].forEach(([x,z]) => w.carton(x,z));
    w.curtain(-34.4,11,8,0x5f9ab0,metal); w.curtain(34.4,-3,8,0x5f9ab0,metal);
    // 가운데 치즈 진열대
    w.disc(6.5, mat(0xffffff, {tex:'rug', repeat:2, rough:1}), 0, 0.04, 0);
    w.cyl(3,2.6,0.4,mat(0xd6b06a,{tex:'wood', repeat:1}),0,0.25,0,40);
    // 천장 조명(빛나는 띠)과 비상구 표시
    const tube = mat(0xffffff, {emissive:0xdcecff, glow:0.9});
    [-HD+0.2, HD-0.2].forEach(z => { for (let x=-28;x<=28;x+=14) w.box(8,0.35,0.2,tube,x,9.6,z,0.05); });
    w.box(3,1.1,0.2,mat(0x2fbf6a,{emissive:0x1f9f52, glow:1}),-20,8,-HD+0.2);
    [[-36,-12],[36,14],[-8,-28],[18,-28],[-24,28]].forEach(([x,z]) => w.hole(x,z));
    w.lamp(0xcfe4ff, 0.8, -14,12,6, 40); w.lamp(0xcfe4ff, 0.8, 16,12,-4, 40);
  }
}
];
maps.HW = HW; maps.HD = HD; maps.builder = builder;
return maps;
})();
