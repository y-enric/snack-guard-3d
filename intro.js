/* 인트로 영상 장면 (게임 화면으로 바로 연출한다). 약 22초, 언제든 건너뛸 수 있다. */
const INTRO = (() => {
'use strict';
const SCENES = [
  {len:4.6, text:'intro1'},   // 어두운 집을 훑는다
  {len:4.8, text:'intro2'},   // 쥐가 치즈를 훔친다
  {len:5.0, text:'intro3'},   // 개의 순찰
  {len:5.0, text:'intro4'},   // 고양이가 눈을 뜬다
  {len:2.6, text:''}          // 뛰어나가고 제목
];
const TOTAL = SCENES.reduce((a,s) => a + s.len, 0);
const ease = f => f*f*(3-2*f);
const mix = (a,b,f) => a + (b-a)*f;

// ctx = {scene, camera, pose, legs, tone, sfx, outfit, caption, title, shade, light, done}
function create(ctx){
  const {scene, camera, pose, legs, sfx, tone} = ctx;
  const cat = ART.cat(ctx.outfit.cat, false, ctx.outfit), dog = ART.dog(), mouse = ART.mouse(), thief = ART.mouse();
  const actors = [cat, dog, mouse, thief];
  actors.forEach(a => scene.add(a));
  const spot = new THREE.SpotLight(ART.lin(0xffe3b0), 0, 40, 0.55, 0.6, 1.2); scene.add(spot, spot.target); actors.push(spot, spot.target);
  let t = 0, current = -1, ended = false;
  const cam = (a, b, la, lb, f) => {
    camera.position.set(mix(a[0],b[0],f), mix(a[1],b[1],f), mix(a[2],b[2],f));
    camera.lookAt(mix(la[0],lb[0],f), mix(la[1],lb[1],f), mix(la[2],lb[2],f));
  };
  const once = {};
  const cue = (name, when, fn) => { if (!once[name] && t >= when){ once[name] = true; fn(); } };
  function enter(i){
    current = i;
    ctx.caption(SCENES[i].text);
    cat.visible = i >= 3; dog.visible = i === 2; mouse.visible = thief.visible = i === 1;
    mouse.userData.cheese.visible = false; thief.userData.cheese.visible = false;
    spot.intensity = 0;
    tone([110,104,87,131,196][i], i === 4 ? 1.6 : 1.4, 'triangle', 0.16);
    tone([220,208,175,262,392][i], 1.2, 'sine', 0.08, 0.12);
  }
  function finish(){
    if (ended) return;
    ended = true;
    actors.forEach(a => scene.remove(a));
    ctx.light(1); ctx.shade(0);
    ctx.done();
  }
  return {
    finish,
    get time(){ return t; },
    update(dt){
      if (ended) return;
      t += dt;
      if (t >= TOTAL){ finish(); return; }
      let i = 0, start = 0;
      while (t >= start + SCENES[i].len){ start += SCENES[i].len; i++; }
      if (i !== current) enter(i);
      const s = t - start, f = s/SCENES[i].len;
      // 장면 사이 어두워졌다 밝아지기
      ctx.shade(Math.max(0, 1 - s/0.45, i < 4 ? 1 - (SCENES[i].len - s)/0.35 : 0));
      if (i === 0){
        ctx.light(0.4);
        cam([-30, 17, -24], [-8, 9, -20], [-4, 1, 6], [0, 1.5, 3], ease(f));
      } else if (i === 1){
        ctx.light(0.65);
        spot.intensity = 2.4; spot.position.set(3, 13, -4); spot.target.position.set(0, 0, 0);
        // 한 마리는 치즈를 물고 달아나고, 한 마리는 다가온다
        const run = Math.max(0, s - 2);
        mouse.position.set(s < 2 ? mix(-9, -2.2, ease(s/2)) : -2.2 - run*1.7, Math.abs(Math.sin(t*16))*0.12, s < 2 ? -3.6 : -3.6 - run*0.35);
        mouse.rotation.y = s < 2 ? Math.PI/2 : -Math.PI*0.56;
        mouse.userData.cheese.visible = s > 2;
        thief.position.set(mix(10, 2.8, ease(Math.min(1, s/2.8))), Math.abs(Math.sin(t*14))*0.1, 0.4); thief.rotation.y = -Math.PI/2;
        cue('squeak1', start+0.5, sfx.squeak); cue('squeak2', start+2.1, sfx.squeak);
        cam([-1, 3.2, -10.5], [-3.5, 2.6, -8], [0, 1.2, 0], [-2.5, 1, -1], ease(f));
      } else if (i === 2){
        ctx.light(0.5);
        const z = mix(15, 6, f);
        dog.position.set(1.5, 0, z); dog.rotation.y = Math.PI;
        legs(dog.userData.feet, t*7, 0.45);
        dog.userData.body.position.y = Math.abs(Math.sin(t*7))*0.12;
        dog.userData.head.rotation.y = Math.sin(t*1.8)*0.35;
        spot.intensity = 3; spot.position.set(-4, 9, z - 7); spot.target.position.set(1.5, 2, z);
        cue('bark', start+2.1, sfx.bark);
        cam([3.5, 1.6, z - 11], [0, 3.4, z - 7], [1.5, 2.6, z], [1.5, 3, z], ease(f));
      } else if (i === 3){
        ctx.light(0.6);
        cat.position.set(0, 0, -9); cat.rotation.y = Math.PI + 0.25;
        pose(cat, 0, false, true, 0, t);
        cat.userData.head.rotation.y = s < 1.2 ? -0.5 : mix(-0.5, 0, ease(Math.min(1, (s-1.2)/0.5)));
        spot.intensity = mix(0, 2.6, Math.min(1, s/1.2)); spot.position.set(5, 8, -16); spot.target.position.set(0, 2, -9);
        cue('meow', start+1.5, sfx.meow);
        cam([-3.4, 2.4, -13.8], [-0.9, 2.5, -13], [0, 1.9, -9.6], [0, 2, -9.8], ease(f));
      } else {
        ctx.light(1);
        const run = Math.max(0, s - 0.15);
        const z = -9 - run*7, y = Math.max(0, Math.sin(Math.min(1, run/0.75)*Math.PI))*2.6;
        cat.position.set(0, y, z); cat.rotation.y = Math.PI;
        pose(cat, run*14, run > 0, y < 0.05, y > 0.05 ? (0.38-run)*20 : 0, t);
        cue('jump', start+0.2, sfx.jump); cue('title', start+0.5, () => { ctx.title(true); sfx.win(); });
        cam([-1.2, 3, -22], [-1.6, 4.6, -27], [0, 2, -11], [0, 2.4, -12], ease(f));
      }
    }
  };
}
return {create, TOTAL};
})();
