(() => {
  'use strict';
  const body = document.body;
  const chapters = [...document.querySelectorAll('[data-film]')];
  const controls = document.querySelector('.film-controls');
  const toggle = document.getElementById('motion-toggle');
  if (chapters.length !== 4 || !controls || !toggle) return;
  const nav = [...controls.querySelectorAll('nav a')];
  const progressBar = controls.querySelector('.film-progress i');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const mobileMedia = matchMedia('(max-width:700px)');
  const TAU = Math.PI * 2;
  const clamp = v => Math.max(0, Math.min(1, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  const fract = x => x - Math.floor(x);
  const seed = n => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);
  let reduced = media.matches, paused = reduced, raf = 0, last = 0;
  let clock = 0, lastPaint = 0, active = 0, pointer = {x: 0, y: 0};
  const scenes = chapters.map((chapter, i) => {
    const stage = chapter.querySelector('.film-stage');
    const canvas = chapter.querySelector('.scene-fx');
    return {chapter, i, stage, canvas, ctx: canvas?.getContext('2d'),
      world: chapter.querySelector('.world'), copy: chapter.querySelector('.film-copy'),
      img: chapter.querySelector('.plate'), p: 0, target: 0, visible: false,
      w: 0, h: 0, zoom: 1, tx: 0, ty: 0, objectX: .5, objectY: .5,
      blueprint: chapter.querySelector('.blueprint'), light: chapter.querySelector('.reveal-light'),
      steps: [...chapter.querySelectorAll('.engine-steps span')],
      checks: [...chapter.querySelectorAll('.inspection li')].map(el=>({el,mark:el.querySelector('b'),passed:null})), phase: chapter.querySelector('.phase-label'),
      label: '', beat: -1, reading: false, subtitle: chapter.querySelector('.film-subtitle'), accent: chapter.querySelector('h1 em, h2 em'), cards: [...chapter.querySelectorAll('.real-work a')], sprites: new Map()};
  });

  const narration = [
    ['Создаю ИИ-агентов и приложения. Связываю сервисы.', 'Сообщения и документы приходят в одну систему.', 'Повторяющиеся задачи больше не требуют вашего внимания.'],
    ['Чтобы одно действие запускало нужную цепочку.', 'Заявка попадает в систему без ручного переноса.', 'Данные обрабатываются. Нужные сервисы включаются.', 'Результат приходит туда, где его ждут.'],
    ['Проверяем полноту входящих данных.', 'Находим повторы до того, как они станут проблемой.', 'Проверяем, как система справится со сбоем.', 'Сценарии проверены. Можно переходить к запуску.']
  ];
  const phaseText = [[], ['Собираем связи', 'Принимаем заявку', 'Запускаем обработку', 'Цепочка работает'], ['Проверяем данные', 'Исключаем повторы', 'Проверяем сбои', 'Проверка завершена']];
  function cue(el, name) {
    if (!el || reduced || paused) return;
    el.classList.remove(name);
    void el.offsetWidth;
    el.classList.add(name);
  }
  function storyFocus(s) {
    const p = s.p;
    const reading = active === s.i;
    const readingChanged = reading !== s.reading;
    const entered = reading && !s.reading;
    s.reading = reading;
    s.chapter.classList.toggle('is-reading', reading);
    const beat = s.i === 1 ? Math.min(3, Math.floor(p / .22)) : s.i === 2 ? Math.min(3, Math.floor(p / .26)) : Math.min(2, Math.floor(p / .34));
    if (beat === s.beat && !readingChanged) return;
    const changed = beat !== s.beat;
    s.beat = beat;
    s.chapter.dataset.storyBeat = String(beat);
    if (s.subtitle && narration[s.i]) s.subtitle.textContent = narration[s.i][beat];
    if (s.phase && phaseText[s.i]) s.phase.textContent = phaseText[s.i][beat];
    s.steps.forEach((el, i) => el.classList.toggle('is-current', reading && i === Math.max(0, beat - 1)));
    s.checks.forEach((item, i) => {
      item.el.classList.toggle('is-current', reading && i === Math.min(beat, 2));
      if (reading && changed && i === beat - 1) cue(item.mark, 'check-cue');
    });
    s.cards.forEach((el, i) => el.classList.toggle('is-current', reading && i === beat));
    if (reading) { cue(s.accent, 'word-cue'); cue(s.subtitle, 'line-cue'); cue(s.phase, 'line-cue'); }
  }

  // Cached paper textures, not flat icon cards. The sheet is warped in narrow strips below.
  const papers = Array.from({length: 6}, (_, n) => {
    const tile = document.createElement('canvas'); tile.width = 440; tile.height = 310;
    const c = tile.getContext('2d'); if (!c) return tile;
    const wash = c.createLinearGradient(0, 0, 440, 310);
    wash.addColorStop(0, '#d6c49b'); wash.addColorStop(.35, '#f2e6c7'); wash.addColorStop(1, '#c0a978');
    c.fillStyle = wash; c.fillRect(0, 0, 440, 310);
    for (let i = 0; i < 850; i++) {
      c.fillStyle = i % 2 ? '#4c3c2110' : '#fff9e320';
      c.fillRect(seed(i + n * 50) * 440, seed(i * 3 + n) * 310, seed(i + 17) * 2 + .3, .6);
    }
    c.strokeStyle = '#53483170'; c.lineWidth = 1.2; c.strokeRect(18, 18, 404, 274);
    c.strokeStyle = '#594b3280'; c.beginPath(); c.moveTo(38, 85); c.lineTo(398, 85); c.stroke();
    c.fillStyle = '#3a3e37'; c.font = 'bold 25px Georgia';
    c.fillText(['ЗАЯВКА', 'ДОКУМЕНТ', 'ДАННЫЕ'][n % 3], 37, 61);
    c.font = '10px monospace'; c.fillText('МАСТЕРСКАЯ / ВХОДЯЩИЕ', 38, 77);
    if (n % 3 === 0) {
      for (let j = 0; j < 7; j++) {
        c.fillStyle = '#4e4937a0'; c.fillRect(38, 105 + j * 18, 190 + seed(j + n * 10) * 110, 2);
        c.fillStyle = '#79705270'; c.fillRect(38, 111 + j * 18, 135 + seed(j + 2) * 180, 1);
      }
    } else if (n % 3 === 1) {
      c.strokeStyle = '#6c634c66';
      for (let j = 0; j < 7; j++) {c.beginPath(); c.moveTo(38, 103 + j * 21); c.lineTo(398, 103 + j * 21); c.stroke();}
      for (let j = 0; j < 4; j++) {c.beginPath(); c.moveTo(38 + j * 120, 103); c.lineTo(38 + j * 120, 229); c.stroke();}
      for (let j = 0; j < 22; j++) {c.fillStyle='#62583b99';c.fillRect(47+(j%3)*120,112+Math.floor(j/3)*17,38+seed(j)*55,2);}
    } else {
      c.strokeStyle = '#5d614e99'; c.lineWidth = 1.3;
      [[70,135],[200,135],[330,135],[200,215]].forEach(([x,y])=>c.strokeRect(x-32,y-17,64,34));
      c.beginPath(); c.moveTo(102,135); c.lineTo(168,135); c.moveTo(232,135); c.lineTo(298,135); c.moveTo(200,152); c.lineTo(200,198); c.stroke();
      for(let j=0;j<7;j++) c.fillRect(42,250+j*3,190+seed(j)*115,.7);
    }
    if(n%3!==1){c.fillStyle='#e7d8b4';c.fillRect(31,96,377,151);for(let row=0;row<11;row++)for(let col=0;col<31;col++){if(seed(row*31+col+n*97)>.54){c.fillStyle='#564a32';c.fillRect(38+col*11.5,102+row*12,3.6,6.5);c.fillStyle='#2c281e55';c.fillRect(38+col*11.5,102+row*12,3.6,1.1);}}}
    c.save(); c.translate(357,255); c.rotate(-.18+n*.035); c.strokeStyle='#9b5c3680';c.lineWidth=2.8;
    c.beginPath();c.arc(0,0,25,0,TAU);c.stroke();c.beginPath();c.arc(0,0,20,0,TAU);c.stroke();
    c.font='12px Georgia';c.fillStyle='#93562caa';c.textAlign='center';c.fillText('ВХОД',0,4);c.restore();
    return tile;
  });
  const mist = document.createElement('canvas'); mist.width = mist.height = 128;
  {const c = mist.getContext('2d'); if(c){const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#bbcdd066');g.addColorStop(.4,'#9bb5bd35');g.addColorStop(1,'#8babb000');c.fillStyle=g;c.fillRect(0,0,128,128);}}

  function resize() {
    scenes.forEach(s => {
      s.w = s.stage.clientWidth; s.h = s.stage.clientHeight;
      s.dpr = Math.min(devicePixelRatio || 1, mobileMedia.matches ? 1.25 : 1.5, Math.sqrt(1600000 / Math.max(1,s.w*s.h)));
      const pos = getComputedStyle(s.img).objectPosition.split(' ');
      const px=parseFloat(pos[0])/100,py=parseFloat(pos[1])/100;
      s.objectX=Number.isFinite(px)?px:.5;s.objectY=Number.isFinite(py)?py:.5;
    });
    measure();
  }
  function measure() {
    const h = innerHeight;
    scenes.forEach(s => {
      const r = s.chapter.getBoundingClientRect();
      s.visible = r.top < h && r.bottom > 0;
      if(s.canvas&&s.ctx){const cw=s.visible?Math.max(1,Math.round(s.w*s.dpr)):1,ch=s.visible?Math.max(1,Math.round(s.h*s.dpr)):1;
        if(s.canvas.width!==cw||s.canvas.height!==ch){s.canvas.width=cw;s.canvas.height=ch;s.ctx.setTransform(s.dpr,0,0,s.dpr,0,0);}}
      s.target = reduced ? 1 : clamp(-r.top / Math.max(1, s.chapter.offsetHeight - s.h));
      if (r.top <= h * .5 && r.bottom > h * .5) active = s.i;
    });
    nav.forEach((a, i) => i === active ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'));
    controls.classList.toggle('away', scenes[3].chapter.getBoundingClientRect().bottom < h * .2);
    wake();
  }
  function coords(s, x, y) {
    const ratio = (s.img.naturalWidth || 1672) / (s.img.naturalHeight || 941);
    const w = Math.max(s.w, s.h * ratio), h = w / ratio;
    return {x: ((s.w - w) * s.objectX + w * x - s.w / 2) * s.zoom + s.w / 2 + s.tx,
      y: ((s.h - h) * s.objectY + h * y - s.h / 2) * s.zoom + s.h / 2 + s.ty,
      scale: h * s.zoom};
  }
  function glow(c, x, y, r, a = .2, cool = false) {
    if (!(r > 0) || a <= 0) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, cool ? `rgba(185,227,242,${a})` : `rgba(255,232,167,${a})`);
    g.addColorStop(.22, cool ? `rgba(83,155,181,${a*.45})` : `rgba(255,169,40,${a*.45})`);
    g.addColorStop(1, 'rgba(255,176,42,0)'); c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function dust(s) {
    const c=s.ctx, count=s.w<700?16:28;
    c.save();
    for(let i=0;i<count;i++) {
      const x=(seed(i+1)*s.w+Math.sin(clock*.00008+i)*10), y=fract(seed(i+71)-clock*(.000005+seed(i+12)*.000008))*s.h;
      c.globalAlpha=.07+seed(i+25)*.24;c.fillStyle='#ffe4ad';
      const z=.5+seed(i+50)*1.2;c.beginPath();c.arc(x,y,z,0,TAU);c.fill();
    } c.restore();
  }
  function steam(s, nx, ny, strength=1, drift=.025, scale=.085) {
    if(reduced) return;
    const c=s.ctx, origin=coords(s,nx,ny), t=clock*.000065;
    c.save();c.globalCompositeOperation='screen';
    const count=s.w<700?7:11;
    for(let j=0;j<count;j++) {
      const q=fract(t+j/count), fade=Math.sin(q*Math.PI), size=origin.scale*scale*(.3+q*1.1);
      const x=origin.x+origin.scale*(q*drift+Math.sin(q*6+j)*.005);
      const y=origin.y-origin.scale*q*scale*1.8;
      c.globalAlpha=fade*.20*strength;c.drawImage(mist,x-size/2,y-size/2,size,size);
    }c.restore();
  }
  // Use the actual illustration's metal detail, with a feathered edge, to keep its drawing style.
  function rotor(s,nx,ny,rx,ry,speed,phase=0) {
    if(!s.img.complete||!s.img.naturalWidth)return;
    const key=[nx,ny,rx,ry].join(':');let tile=s.sprites.get(key);
    if(!tile){tile=document.createElement('canvas');tile.width=tile.height=192;const t=tile.getContext('2d');
      if(!t)return;const iw=s.img.naturalWidth,ih=s.img.naturalHeight;
      t.drawImage(s.img,(nx-rx)*iw,(ny-ry)*ih,rx*2*iw,ry*2*ih,0,0,192,192);
      t.globalCompositeOperation='destination-in';const g=t.createRadialGradient(96,96,78,96,96,96);g.addColorStop(0,'#fff');g.addColorStop(1,'#fff0');t.fillStyle=g;t.fillRect(0,0,192,192);s.sprites.set(key,tile);
    }
    const q=coords(s,nx,ny),ratio=s.img.naturalWidth/s.img.naturalHeight;
    const c=s.ctx;c.save();c.translate(q.x,q.y);c.scale(rx*ratio/ry,1);c.rotate(clock*speed+phase);
    const r=q.scale*ry;c.drawImage(tile,-r,-r,r*2,r*2);c.restore();
  }
  function paper(c,x,y,size,angle,opacity,n,flutter,depth) {
    if(opacity<.005)return;
    const texture=papers[n%papers.length],w=size,h=size*texture.height/texture.width;
    const yaw=Math.sin(flutter+n*.9)*.42, bend=Math.sin(flutter*1.17+n)*h*.09;
    c.save();c.translate(x,y);c.rotate(angle);c.scale(Math.max(.52,Math.cos(yaw)),1);
    c.globalAlpha=opacity;
    // A separate floating silhouette supplies depth without applying a shadow to each strip.
    c.save();c.translate(5+depth*8,10+depth*13);c.rotate(.03);c.fillStyle='#000d17';c.globalAlpha*=.28;c.filter=depth>.5?'blur(8px)':'blur(4px)';
    c.beginPath();c.moveTo(-w/2,-h/2);c.quadraticCurveTo(0,-h/2+bend,w/2,-h/2);c.lineTo(w/2,h/2);c.quadraticCurveTo(0,h/2+bend,-w/2,h/2);c.closePath();c.fill();c.restore();
    const slices=16;
    for(let k=0;k<slices;k++) {
      const u=k/slices, x1=-w/2+u*w, sw=w/slices+.7;
      const offset=Math.sin(u*Math.PI)*bend+Math.sin(u*TAU+flutter)*h*.018;
      c.drawImage(texture,k*texture.width/slices,0,texture.width/slices+1,texture.height,x1,-h/2+offset,sw,h);
      const shade=Math.sin(u*Math.PI+flutter)*.075;
      c.fillStyle=shade>0?`rgba(255,251,223,${shade})`:`rgba(38,28,14,${-shade})`;c.fillRect(x1,-h/2+offset,sw,h);
    }
    // A curled leading corner catches the lamp, instead of a square sticky-note fold.
    c.fillStyle='#fff1c7';c.beginPath();c.moveTo(w*.31,-h/2+Math.sin(.81*Math.PI)*bend);c.quadraticCurveTo(w*.46,-h*.59,w/2,-h*.41);c.lineTo(w*.43,-h*.32);c.quadraticCurveTo(w*.39,-h*.44,w*.31,-h/2);c.fill();
    c.restore();
  }
  function bezier(pts,t) {const a=1-t;return{x:a*a*a*pts[0].x+3*a*a*t*pts[1].x+3*a*t*t*pts[2].x+t*t*t*pts[3].x,y:a*a*a*pts[0].y+3*a*a*t*pts[1].y+3*a*t*t*pts[2].y+t*t*t*pts[3].y};}
  function curve(c,pts){c.moveTo(pts[0].x,pts[0].y);c.bezierCurveTo(pts[1].x,pts[1].y,pts[2].x,pts[2].y,pts[3].x,pts[3].y);}

  function drawAtelier(s) {
    const c=s.ctx,p=s.p,t=clock*.001,mobile=mobileMedia.matches;
    // Fixed brackets and perspective wheel remain intact; only light and signal interiors move.
    const lamp=coords(s,.604,.274), tube=coords(s,.658,.342);
    c.save();c.globalCompositeOperation='screen';
    glow(c,lamp.x,lamp.y,lamp.scale*.18,.11+Math.sin(t*.75)*.035);
    glow(c,tube.x,tube.y,tube.scale*.065,.18+Math.sin(t*1.8)*.07);
    const wave=coords(s,.933,.32), ws=wave.scale;
    c.strokeStyle='#a0d9e6';c.lineWidth=1;c.globalAlpha=.28;c.beginPath();
    for(let j=0;j<=34;j++){const x=wave.x+(j/34-.5)*ws*.055,y=wave.y+Math.sin(j*.63-t*2.7)*ws*.009*(.6+.4*Math.sin(j*.24));j?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();c.restore();
    [[.683,.330],[.707,.319]].forEach(([x,y],i)=>{const q=coords(s,x,y);glow(c,q.x,q.y,q.scale*.038,.12+.055*Math.sin(t*1.7+i*1.6));});
    dust(s);
    const count=mobile?5:7;
    for(let i=0;i<count;i++) {
      const lane=i%3; // Three flight depths have separate arcs, scale, roll and timing.
      const progress=clamp((p-.02-i*.04)/(.79-i*.025)), e=smooth(progress);
      const start=coords(s,.451+seed(i+20)*.07,.800+seed(i+80)*.06),end=coords(s,.780,.360);
      const points=[start,{x:start.x+s.w*(.14+lane*.095),y:start.y-s.h*(.20+lane*.18+seed(i+5)*.045)},
        {x:end.x+s.w*(.015+lane*.075),y:end.y+s.h*(.19-lane*.15)},end];
      const q=bezier(points,e), depth=Math.sin(e*Math.PI);
      const flutter=t*(1.05+lane*.18)+i*1.7, idle=Math.sin(flutter)*(4+lane*3)*(1-progress);
      const alpha=clamp((p-.01)*9)*clamp((.97-progress)*9);
      const size=(mobile?42:57)+(lane*(mobile?10:20))+depth*(mobile?17:35)+seed(i+11)*9;
      paper(c,q.x+Math.sin(flutter*.7)*6*depth,q.y+idle,size,mix([-.46,.17,.52][lane],-.16,e)+Math.sin(e*Math.PI*1.4+i)*.23,alpha,i,flutter,depth);
    }
    // Continuous output slips make the machine alive after the scroll choreography has ended.
    if(p>.72&&!reduced){const q=fract(t*.055);const a=Math.sin(q*Math.PI)*clamp((p-.72)*5)*.55;
      const start=coords(s,.780,.360),end=coords(s,.72,.78);
      paper(c,mix(start.x,end.x,q)+Math.sin(q*Math.PI)*35,mix(start.y,end.y,q),mobile?44:64,.1+Math.sin(q*TAU)*.2,a,4,t*.8,0.2);}
  }
  function polyPoint(points,t){const q=clamp(t)*(points.length-1),i=Math.min(points.length-2,Math.floor(q)),u=q-i;return{x:mix(points[i].x,points[i+1].x,u),y:mix(points[i].y,points[i+1].y,u)};}
  function drawEngine(s) {
    const c=s.ctx,p=s.p,t=clock*.001;
    c.save();c.globalAlpha=.35+.65*p;
    rotor(s,.607,.479,.023,.046,.00015);
    const points=[[.245,.417],[.248,.365],[.540,.357],[.552,.472],[.583,.486]].map(([x,y])=>coords(s,x,y));
    c.globalCompositeOperation='screen';c.lineCap='round';c.lineWidth=1;c.strokeStyle='#ffce7333';c.beginPath();points.forEach((q,i)=>i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.stroke();
    for(let i=0;i<6;i++){const q=fract(t*.065+i/6+p*.6);const a=polyPoint(points,q);glow(c,a.x,a.y,12,.20+.20*p);}
    [[.248,.552],[.175,.829],[.198,.818],[.220,.801]].forEach(([x,y],i)=>{
      const q=coords(s,x,y), pulse=.16+.1*Math.sin(t*1.4+i*.8);glow(c,q.x,q.y,q.scale*.034,pulse*(.45+.55*p));});
    const banks=[[.622,.764,.064,.207,11,9],[.694,.759,.045,.180,10,6],[.770,.706,.027,.110,8,5]];
    banks.forEach(([x,y,w,h,rows,cols],bank)=>{for(let row=0;row<rows;row++){const a=Math.pow(.5+.5*Math.sin(t*1.25-row*.6-bank),5)*.23;for(let col=0;col<cols;col++){if(seed(row*cols+col+bank*30)<.32)continue;const q=coords(s,x+w*(col+.5)/cols,y+h*(row+.5)/rows);c.fillStyle=`rgba(255,214,117,${a})`;c.fillRect(q.x-1,q.y-2,2,4);}}});
    c.restore();dust(s);
    // Faint feed markers move along the drawn conveyor, at the same tempo as the relays.
    const path=[[.18,.61],[.28,.64],[.36,.69],[.43,.73]].map(([x,y])=>coords(s,x,y));
    c.save();c.globalCompositeOperation='screen';for(let i=0;i<4;i++){const q=fract(t*.055+i*.25);const a=bezier(path,q),b=bezier(path,Math.min(1,q+.006));c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(b.y-a.y,b.x-a.x));c.fillStyle='#ffe3a2';c.globalAlpha=.18*Math.sin(q*Math.PI);c.fillRect(-10,-1,20,2);c.restore();}c.restore();
  }
  function drawOptics(s) {
    const c=s.ctx,p=s.p,t=clock*.001,center=coords(s,.311,.438),R=center.scale*.218;
    const opening=smooth(clamp((p-.035)/.77)), r=R*(.045+.955*opening);
    c.save();c.translate(center.x,center.y);c.rotate((1-p)*.25);
    for(let j=0;j<8&&opening<.999;j++){
      const a=j*Math.PI/4,b=(j+1)*Math.PI/4;
      c.save();c.beginPath();c.arc(0,0,R,a,b);c.lineTo(Math.cos(b+.28)*r,Math.sin(b+.28)*r);c.arc(0,0,r,b+.28,a+.28,true);c.closePath();c.clip();
      const g=c.createLinearGradient(Math.cos(a)*R,Math.sin(a)*R,Math.cos(b)*r,Math.sin(b)*r);
      g.addColorStop(0,'#202a31');g.addColorStop(.22,'#697078');g.addColorStop(.34,'#acada4');g.addColorStop(.44,'#4b555a');g.addColorStop(.78,'#19252c');g.addColorStop(1,'#ad9769');c.fillStyle=g;c.fillRect(-R,-R,R*2,R*2);
      c.strokeStyle='#f6e5be16';c.lineWidth=.5;for(let k=0;k<17;k++){c.beginPath();c.arc(0,0,R*(.25+k*.045),a-.15,b+.3);c.stroke();}
      c.restore();c.strokeStyle='#d0b98955';c.lineWidth=.65;c.beginPath();c.arc(0,0,R,a,b);c.lineTo(Math.cos(b+.28)*r,Math.sin(b+.28)*r);c.stroke();
    }c.restore();
    // A soft repeating inspection reflection traverses the real lens, without changing its geometry.
    if(!reduced){const q=fract(t*.075+p*.52), y=center.y-R+R*2*q;c.save();c.beginPath();c.arc(center.x,center.y,Math.max(r*.98,1),0,TAU);c.clip();
      const g=c.createLinearGradient(0,y-65,0,y+8);g.addColorStop(0,'#a3d2e400');g.addColorStop(.8,'#b3e7f024');g.addColorStop(.98,'#e6f7f575');g.addColorStop(1,'#a3d2e400');c.fillStyle=g;c.fillRect(center.x-R,y-65,R*2,73);c.restore();}
    const source=coords(s,.681,.415);c.save();c.globalCompositeOperation='screen';glow(c,source.x,source.y,source.scale*.045,.16+.06*Math.sin(t*1.1));
    c.strokeStyle=`rgba(255,205,100,${.10+.06*Math.sin(t*1.4)})`;c.lineWidth=2;c.beginPath();c.moveTo(coords(s,.729,.416).x,coords(s,.729,.416).y);c.lineTo(s.w,coords(s,1,.416).y);c.stroke();c.restore();
    const q=coords(s,.04,.325);glow(c,q.x,q.y,q.scale*.06,.11+.045*Math.sin(t*1.6));
    c.save();c.strokeStyle='#ffdf9a66';c.lineWidth=.75;c.beginPath();c.arc(center.x,center.y,R*1.045,-Math.PI/2,-Math.PI/2+p*TAU);c.stroke();c.restore();
  }
  function drawCity(s) {
    const c=s.ctx,p=s.p,t=clock*.001,horizon=coords(s,.661,.255);
    c.save();c.globalCompositeOperation='screen';glow(c,horizon.x,horizon.y,horizon.scale*.32,.09+.04*p+.015*Math.sin(t*.32));
    const windows=[[.346,.383],[.403,.595],[.715,.687],[.751,.602],[.797,.501],[.931,.619],[.516,.366],[.574,.423]];
    windows.forEach(([x,y],i)=>{const q=coords(s,x,y);glow(c,q.x,q.y,q.scale*.012,(.13+.12*clamp(p*2-i*.05))*(.75+.25*Math.sin(t*.75+i*1.8)));});c.restore();
    steam(s,.296,.057,.6,.06,.08);steam(s,.309,.072,.65,.06,.085);steam(s,.321,.095,.7,.06,.09);steam(s,.925,.190,.65,.04,.07);steam(s,.589,.410,.45,.025,.05);
    const first=[[1.03,.548],[.84,.475],[.65,.399],[.691,.369]].map(([x,y])=>coords(s,x,y));
    const second=[[.691,.369],[.708,.337],[.757,.329],[.823,.320]].map(([x,y])=>coords(s,x,y));
    const trainPoint=q=>q<.72?bezier(first,q/.72):bezier(second,(q-.72)/.28);
    // A single train passes every 21 seconds; the pause is intentional, not constant traffic.
    const journey=fract(t/21+p*.31)*1.28;
    for(let i=0;i<7;i++) {const q=journey-i*.012;if(q<=0||q>=1)continue;const a=trainPoint(q),b=trainPoint(Math.min(1,q+.003));const scale=mix(1.05,.38,q)*(s.w<700?1:1.25);
      c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(b.y-a.y,b.x-a.x));c.scale(scale,scale);c.fillStyle='#09212b';c.fillRect(-9,-4,18,8);c.fillStyle='#e9bc70';c.fillRect(-7,-3,3,3);c.fillRect(-2,-3,3,3);c.fillRect(3,-3,3,3);c.strokeStyle='#dac08d88';c.lineWidth=.6;c.beginPath();c.moveTo(-9,-4);c.lineTo(9,-4);c.stroke();if(i===0){glow(c,8,0,18,.36);}c.restore();
    }
    // Slow drifting haze lies in the distant skyline, never over the headline or foreground cards.
    if(!reduced){c.save();c.globalCompositeOperation='screen';for(let i=0;i<3;i++){const q=coords(s,.58+i*.13+Math.sin(t*.08+i)*.025,.285+i*.018);c.globalAlpha=.04;c.drawImage(mist,q.x-q.scale*.18,q.y-q.scale*.018,q.scale*.36,q.scale*.036);}c.restore();}
  }

  function render(time) {
    raf=0;if(document.hidden)return;
    const dt=Math.min(50,time-last||16);last=time;if(!paused&&!reduced)clock+=dt;
    let settling=false;
    scenes.forEach(s=>{const gap=s.target-s.p;s.p=reduced?s.target:s.p+gap*(1-Math.exp(-dt/85));if(Math.abs(s.target-s.p)<.0002)s.p=s.target;else settling=true;});
    // Render ambient animation at 30 fps; interactive scroll settling stays at display cadence.
    if(!settling&&time-lastPaint<32&&!paused&&!reduced){raf=requestAnimationFrame(render);return;}
    lastPaint=time;
    scenes.forEach(s=>{
      if(!s.visible)return;const p=s.p,mobile=mobileMedia.matches,t=clock*.001;s.tx=0;s.ty=0;s.zoom=1;
      if(s.i===0){s.zoom=1.03+p*.16;s.tx=-p*s.w*.035;s.ty=p*s.h*.015;}
      if(s.i===1){s.zoom=1.15-p*.12;s.tx=(.5-p)*s.w*.035;}
      if(s.i===2){s.zoom=1.03+p*.10;s.tx=p*s.w*.015;s.ty=mobile?75:0;}
      if(s.i===3){s.zoom=1.16-p*.16;s.ty=(1-p)*s.h*.025;}
      if(!reduced){s.zoom+=.0035*(1+Math.sin(t*.17+s.i));s.tx+=Math.sin(t*.18+s.i)*2+pointer.x*2;s.ty+=Math.cos(t*.14+s.i)*1.3+pointer.y*1.2;}
      else {s.zoom=1;s.tx=0;s.ty=s.i===2&&mobile?75:0;}
      s.world.style.transform=`translate(${s.tx}px,${s.ty}px) scale(${s.zoom})`;
      
      if(s.i===1){if(s.blueprint)s.blueprint.style.clipPath=`inset(0 0 0 ${clamp(p*1.3)*100}%)`;if(s.light){s.light.style.left=`${clamp(p*1.3)*100}%`;s.light.style.opacity=p>.02&&p<.77?.6:0;}s.steps.forEach((e,i)=>{const on=p>(i+1)*.22;if(e.__cinemaOn!==on){e.classList.toggle('active',on);e.__cinemaOn=on;}});}
      if(s.i===2){s.checks.forEach((item,i)=>{const pass=p>(i+1)*.26;if(item.passed!==pass){item.el.classList.toggle('passed',pass);if(item.mark)item.mark.textContent=pass?'✓':'·';item.passed=pass;}});}
      storyFocus(s);
      if(s.ctx){s.ctx.clearRect(0,0,s.w,s.h);[drawAtelier,drawEngine,drawOptics,drawCity][s.i](s);}
    });
    if(progressBar)progressBar.style.transform=`scaleX(${(active+scenes[active].p)/4})`;
    if((!paused&&!reduced&&scenes.some(s=>s.visible))||settling)raf=requestAnimationFrame(render);
  }
  function wake(){if(!raf&&!document.hidden){last=0;raf=requestAnimationFrame(render);}}
  function motion(){body.classList.toggle('paused',paused);body.classList.toggle('reduced',reduced);toggle.setAttribute('aria-pressed',String(paused));toggle.setAttribute('aria-label',paused?'Включить фоновое движение':'Приостановить фоновое движение');toggle.textContent=paused?'Движение':'Пауза';resize();}
  toggle.addEventListener('click',()=>{if(reduced){reduced=false;paused=false;body.classList.add('motion-opt-in');}else paused=!paused;motion();});
  const motionPreferenceChanged=e=>{reduced=e.matches;paused=reduced;body.classList.remove('motion-opt-in');motion();};
  if(media.addEventListener)media.addEventListener('change',motionPreferenceChanged);
  else if(media.addListener)media.addListener(motionPreferenceChanged);
  function reveal(hash){let el;try{el=document.querySelector(hash);}catch{return;}if(!el)return;for(let n=el;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;return el;}
  document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(a)reveal(a.getAttribute('href'));},true);
  addEventListener('hashchange',()=>{if(location.hash)reveal(location.hash);});
  if(location.hash){const el=reveal(location.hash);if(el)requestAnimationFrame(()=>el.scrollIntoView());}
  scenes.forEach(s=>s.img.addEventListener('load',()=>{s.sprites.clear();resize();}));
  addEventListener('resize',resize,{passive:true});addEventListener('scroll',measure,{passive:true});
  // Browsers can restore a saved scroll position after deferred scripts have run.
  // Re-read geometry after that restoration, including back/forward cache returns.
  const restoreGeometry=()=>requestAnimationFrame(()=>requestAnimationFrame(resize));
  addEventListener('pageshow',restoreGeometry);
  addEventListener('load',restoreGeometry,{once:true});
  document.querySelectorAll('details').forEach(el=>el.addEventListener('toggle',restoreGeometry));
  // Limited pointer depth is ambient, never required for navigating the story.
  addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!paused&&!reduced){pointer.x=(e.clientX/innerWidth-.5);pointer.y=(e.clientY/innerHeight-.5);}},{passive:true});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)measure();});
  const textObserver = new IntersectionObserver(entries => { entries.forEach(({target, isIntersecting}) => { if(isIntersecting && !reduced && !paused) { target.classList.add('text-arrived'); textObserver.unobserve(target); } }); }, {threshold: .4});
  document.querySelectorAll('.cinema-after h2, .cinema-after h3').forEach(el => textObserver.observe(el));
  motion();window.__cinemaInfo=()=>({active,progress:scenes.map(s=>+s.p.toFixed(3)),reduced,paused,chapters:scenes.length,ambientClock:Math.round(clock),version:'typography-1'});
})();
