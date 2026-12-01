/* Articulated cut-paper rig: every visible metal surface comes from the original illustration. */
(() => {
  'use strict';
  const W = 1672, H = 941, TAU = Math.PI * 2;
  const source = new Image();
  source.crossOrigin = 'anonymous';
  source.decoding = 'async';
  source.addEventListener('load',()=>dispatchEvent(new Event('workshop-arms-ready')));
  source.addEventListener('error',()=>{const stage=document.querySelector('.engine');stage?.querySelectorAll('.plate,.blueprint').forEach(img=>{img.removeAttribute('crossorigin');img.src=source.src;});dispatchEvent(new Event('workshop-arms-ready'));});
  source.src = 'https://neurotatarin.github.io/delta-counterparty-demo/portfolio/cinema/assets/assembly.webp';
  const cache = new Map();
  const clamp = n => Math.max(0, Math.min(1, n));
  const ease = n => { const t = clamp(n); return t*t*t*(t*(t*6-15)+10); };
  const lerp = (a,b,t) => a+(b-a)*t;
  const length = (a,b) => Math.hypot(b[0]-a[0],b[1]-a[1]);

  // The narrow polygons exclude the workshop behind each link. Adjacent caps overlap by a few pixels.
  const pieces = {
    mount: [[523,389],[545,389],[547,411],[545,430],[526,435],[520,422]],
    leftUpper: [[529,405],[541,407],[546,420],[538,434],[493,465],[483,472],[475,464],[475,452],[485,445],[518,419]],
    leftLower: [[478,451],[490,450],[496,467],[516,490],[523,500],[519,512],[503,514],[496,505],[487,481],[477,469]],
    leftBody: [[501,495],[522,496],[527,507],[522,525],[526,528],[525,541],[517,547],[503,545],[499,537],[501,525],[504,512]],
    leftFingerA: [[503,540],[509,545],[503,552],[502,567],[501,578],[497,579],[495,570],[493,552],[498,546]],
    leftFingerB: [[517,541],[523,541],[530,549],[534,552],[531,559],[528,573],[524,579],[521,574],[525,554],[517,549]],
    middleUpper: [[531,404],[546,406],[560,417],[604,449],[616,451],[626,457],[628,469],[622,481],[607,486],[592,476],[543,438],[529,432]],
    middleLower: [[595,455],[611,452],[622,459],[623,474],[613,485],[598,513],[592,527],[581,530],[572,524],[573,510],[581,500],[594,474]],
    middleBody: [[578,514],[592,514],[598,527],[598,535],[606,539],[605,550],[595,556],[580,554],[575,549],[574,540],[581,534]],
    middleFingerA: [[580,548],[586,554],[574,564],[565,573],[565,585],[562,602],[559,609],[554,605],[552,578],[553,570],[566,560]],
    middleFingerB: [[590,550],[596,550],[600,562],[599,577],[597,594],[593,601],[589,597],[590,580],[591,568],[587,562]],
    middleFingerC: [[601,546],[611,546],[624,553],[632,555],[635,562],[631,567],[628,584],[624,594],[620,591],[621,577],[623,565],[610,559],[601,554]],
    rightBase: [[827,521],[840,518],[856,523],[870,532],[869,550],[861,568],[850,602],[854,612],[851,623],[859,626],[860,647],[845,651],[824,646],[816,639],[817,624],[823,621],[825,610],[821,599],[827,561]],
    rightUpper: [[760,461],[774,461],[792,474],[841,508],[856,512],[868,523],[870,539],[864,552],[851,559],[834,555],[822,541],[774,506],[753,490],[750,479]],
    rightLower: [[755,468],[770,465],[779,477],[775,493],[760,506],[731,535],[724,548],[713,552],[704,544],[704,530],[714,519],[746,488]],
    rightBody: [[708,534],[721,533],[731,543],[731,552],[739,555],[738,568],[726,577],[710,576],[705,568],[705,555],[711,549]],
    rightFingerA: [[710,571],[717,577],[706,587],[697,597],[697,613],[695,630],[691,635],[686,628],[686,604],[687,594],[701,580]],
    rightFingerB: [[722,572],[729,575],[730,586],[727,601],[723,616],[720,620],[716,616],[717,600],[720,586]],
    rightFingerC: [[733,570],[740,575],[751,584],[754,592],[752,600],[749,616],[744,628],[739,626],[739,613],[743,595],[735,585],[728,579]]
  };
  const rigs = [
    { root:[535,420], elbow:[483,459], wrist:[511,501], side:1, offset:0, travel:-19, lift:33,
      upper:'leftUpper',lower:'leftLower',body:'leftBody',fingers:[['leftFingerA',[503,542],-1],['leftFingerB',[520,543],1]],
      paper:[[453,557],[508,545],[565,568],[506,591]] },
    { root:[535,420], elbow:[603,468], wrist:[582,517], side:-1, offset:.34, travel:22, lift:37,
      upper:'middleUpper',lower:'middleLower',body:'middleBody',fingers:[['middleFingerA',[581,550],-1],['middleFingerB',[592,554],0],['middleFingerC',[605,550],1]],
      paper:[[529,593],[587,578],[659,596],[594,624]] },
    { root:[841,535], elbow:[765,475], wrist:[716,538], side:1, offset:.68, travel:-25, lift:35,
      upper:'rightUpper',lower:'rightLower',body:'rightBody',fingers:[['rightFingerA',[711,575],-1],['rightFingerB',[724,577],0],['rightFingerC',[735,575],1]],
      paper:[[651,627],[716,610],[784,630],[721,655]] }
  ];

  function sprite(key, polygon, img) {
    if (cache.has(key)) return cache.get(key);
    if (!img.complete || !img.naturalWidth) return null;
    const x = Math.floor(Math.min(...polygon.map(p=>p[0])))-1;
    const y = Math.floor(Math.min(...polygon.map(p=>p[1])))-1;
    const width = Math.ceil(Math.max(...polygon.map(p=>p[0])))-x+2;
    const height = Math.ceil(Math.max(...polygon.map(p=>p[1])))-y+2;
    const tile = document.createElement('canvas'); tile.width=width; tile.height=height;
    const c=tile.getContext('2d'); if(!c)return null;
    c.beginPath();polygon.forEach((p,i)=>i?c.lineTo(p[0]-x,p[1]-y):c.moveTo(p[0]-x,p[1]-y));c.closePath();c.clip();
    c.drawImage(img,x*img.naturalWidth/W,y*img.naturalHeight/H,width*img.naturalWidth/W,height*img.naturalHeight/H,0,0,width,height);
    const value={tile,x,y};cache.set(key,value);return value;
  }
  function metal(c,key,a,b,currentA,currentB) {
    const spr=sprite(key,pieces[key],source);if(!spr)return;
    const rotation=Math.atan2(currentB[1]-currentA[1],currentB[0]-currentA[0])-Math.atan2(b[1]-a[1],b[0]-a[0]);
    c.save();c.translate(currentA[0],currentA[1]);c.rotate(rotation);
    c.drawImage(spr.tile,spr.x-a[0],spr.y-a[1]);c.restore();
  }
  function fixed(c,key,dx=0,dy=0) {
    const spr=sprite(key,pieces[key],source);if(spr)c.drawImage(spr.tile,spr.x+dx,spr.y+dy);
  }
  function pose(rig,q) {
    let x=0,y=0;
    if(q<.14) {y=2*ease(q/.14);}
    else if(q<.33) {y=lerp(2,-rig.lift,ease((q-.14)/.19));}
    else if(q<.51) {x=rig.travel*ease((q-.33)/.18);y=-rig.lift;}
    else if(q<.64) {x=rig.travel;y=-rig.lift*(1-ease((q-.51)/.13));}
    else if(q<.77) {x=rig.travel;}
    else {x=rig.travel*(1-ease((q-.77)/.23));y=-10*Math.sin(ease((q-.77)/.23)*Math.PI);}
    const grip=ease((q-.055)/.075)*(1-ease((q-.62)/.09));
    const carry=ease((q-.12)/.055)*(1-ease((q-.615)/.045));
    return {wrist:[rig.wrist[0]+x,rig.wrist[1]+y],grip,carry};
  }
  function elbow(rig,wrist) {
    const a=rig.root,l1=length(a,rig.elbow),l2=length(rig.elbow,rig.wrist);
    const dx=wrist[0]-a[0],dy=wrist[1]-a[1],d=Math.min(l1+l2-.001,Math.max(Math.abs(l1-l2)+.001,Math.hypot(dx,dy)));
    const bend=Math.acos(Math.max(-1,Math.min(1,(l1*l1+d*d-l2*l2)/(2*l1*d))));
    const angle=Math.atan2(dy,dx)+rig.side*bend;
    return [a[0]+Math.cos(angle)*l1,a[1]+Math.sin(angle)*l1];
  }
  function paper(c,s,rig,p,index) {
    if(p.carry<.001)return;
    const spr=sprite('paper-'+index,rig.paper,s.img);if(!spr)return;
    const dx=p.wrist[0]-rig.wrist[0],dy=p.wrist[1]-rig.wrist[1];
    c.save();c.globalAlpha*=p.carry;
    // The copy lifts off the existing stack; its texture and perspective stay native to the drawing.
    c.drawImage(spr.tile,spr.x+dx,spr.y+dy);c.restore();
  }
  function claw(c,rig,p) {
    const dx=p.wrist[0]-rig.wrist[0],dy=p.wrist[1]-rig.wrist[1];
    fixed(c,rig.body,dx,dy);
    rig.fingers.forEach(([key,pivot,side])=>{
      const spr=sprite(key,pieces[key],source);if(!spr)return;
      c.save();c.translate(pivot[0]+dx,pivot[1]+dy);c.rotate(side*p.grip*.155);
      c.drawImage(spr.tile,spr.x-pivot[0],spr.y-pivot[1]);c.restore();
    });
  }
  function draw(c,s,seconds,coords) {
    if(!source.complete||!source.naturalWidth)return;
    const origin=coords(s,0,0),corner=coords(s,1,1);
    const sx=(corner.x-origin.x)/W,sy=(corner.y-origin.y)/H;
    if(!(sx>0&&sy>0))return;
    const still=document.body.classList.contains('reduced');
    c.save();c.translate(origin.x,origin.y);c.scale(sx,sy);
    c.imageSmoothingEnabled=true;
    // The clock is supplied by the scene renderer, so Pause and hidden-tab suspension remain exact.
    const poses=rigs.map(rig=>pose(rig,still?0:((seconds/10.8+rig.offset)%1+1)%1));
    rigs.forEach((rig,i)=>paper(c,s,rig,poses[i],i));
    fixed(c,'rightBase');
    rigs.forEach((rig,i)=>{
      const p=poses[i],joint=elbow(rig,p.wrist);
      metal(c,rig.upper,rig.root,rig.elbow,rig.root,joint);
      metal(c,rig.lower,rig.elbow,rig.wrist,joint,p.wrist);
      claw(c,rig,p);
    });
    fixed(c,'mount');
    c.restore();
  }
  window.WorkshopArms=Object.freeze({draw,status:()=>({ready:source.complete&&source.naturalWidth>0,parts:cache.size})});
})();
