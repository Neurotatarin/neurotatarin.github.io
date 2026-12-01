/* Ambient mechanisms share the illustration's coordinate system, but never its scroll clock. */
(() => {
  'use strict';
  const TAU=Math.PI*2, cache=new WeakMap();
  function texture(s,key,make){let bank=cache.get(s);if(!bank){bank=new Map();cache.set(s,bank);}if(bank.has(key))return bank.get(key);if(!s.img.complete||!s.img.naturalWidth)return null;const value=make();bank.set(key,value);return value;}
  function disc(c,s,coords,x,y,rx,ry,angle,inner=0){
    const tile=texture(s,[x,y,rx,ry,inner].join(':'),()=>{const a=document.createElement('canvas');a.width=a.height=512;const q=a.getContext('2d');q.drawImage(s.img,(x-rx)*s.img.naturalWidth,(y-ry)*s.img.naturalHeight,rx*2*s.img.naturalWidth,ry*2*s.img.naturalHeight,0,0,512,512);q.globalCompositeOperation='destination-in';const g=q.createRadialGradient(256,256,244,256,256,256);g.addColorStop(0,'#fff');g.addColorStop(1,'#fff0');q.fillStyle=g;q.fillRect(0,0,512,512);if(inner){q.globalCompositeOperation='destination-out';q.beginPath();q.arc(256,256,inner*256,0,TAU);q.fill();}return a;});
    if(!tile)return;const p=coords(s,x,y),r=p.scale*ry;c.save();c.translate(p.x,p.y);c.scale(rx*(s.img.naturalWidth/s.img.naturalHeight)/ry,1);c.rotate(angle);c.drawImage(tile,-r,-r,2*r,2*r);c.restore();
  }
  function light(c,p,r,alpha,cool=false){const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);g.addColorStop(0,cool?`rgba(180,232,249,${alpha})`:`rgba(255,229,157,${alpha})`);g.addColorStop(.2,`rgba(255,178,49,${alpha*.6})`);g.addColorStop(1,'#ffae3100');c.fillStyle=g;c.fillRect(p.x-r,p.y-r,2*r,2*r);}
  function signal(c,s,coords,points,t,period,offset=0){const path=points.map(p=>coords(s,...p)),lengths=path.slice(1).map((p,i)=>Math.hypot(p.x-path[i].x,p.y-path[i].y)),total=lengths.reduce((a,b)=>a+b,0);let d=((t/period+offset)%1)*total;for(let i=0;i<lengths.length;i++){if(d>lengths[i]){d-=lengths[i];continue;}const f=d/lengths[i],a=path[i],b=path[i+1],p={x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};c.save();c.globalCompositeOperation='screen';light(c,p,Math.max(6,a.scale*.014),.7);c.fillStyle='#fff0c5';c.beginPath();c.ellipse(p.x,p.y,2.3,1.5,0,0,TAU);c.fill();c.restore();break;}}
  function paperFeed(c,s,coords,t){
    // Fine perforations travel down the sheet while its original edge and rollers stay fixed.
    const corners=[[.762,.211],[.839,.183],[.811,.330],[.737,.354]].map(p=>coords(s,...p));
    const point=(u,v)=>({x:(corners[0].x*(1-u)+corners[1].x*u)*(1-v)+(corners[3].x*(1-u)+corners[2].x*u)*v,y:(corners[0].y*(1-u)+corners[1].y*u)*(1-v)+(corners[3].y*(1-u)+corners[2].y*u)*v});
    c.save();c.beginPath();corners.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();c.clip();
    const g=c.createLinearGradient(corners[0].x,corners[0].y,corners[3].x,corners[3].y);g.addColorStop(0,'#ccb890');g.addColorStop(.44,'#e2cba0');g.addColorStop(1,'#d2b280');c.fillStyle=g;c.fill();
    const phase=(t*.025)%1,unit=coords(s,.78,.26).scale;
    for(let row=0;row<23;row++)for(let col=0;col<17;col++){const v=(row/23+phase)%1;if(v<0||v>1||Math.sin(row*43+col*71)>-.05)continue;const p=point((col+.6)/17.8,v);c.fillStyle='#554229';c.beginPath();c.ellipse(p.x,p.y,unit*.0015,unit*.001, -.35,0,TAU);c.fill();}
    // Engraved paper grain stays quiet below the travelling holes.
    c.globalAlpha=.10;c.strokeStyle='#765a32';c.lineWidth=.35;for(let i=0;i<18;i++){const a=point(0,i/18),b=point(1,i/18);c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();}c.restore();
  }
  function atelier(s,t,coords){const m=s.machineCtx,c=s.ctx;
    // The hubs rotate inside their stationary outer housings.
    disc(m,s,coords,.909,.129,.049,.087,t*.12);
    disc(m,s,coords,.885,.612,.020,.036,-t*.19);
    disc(m,s,coords,.860,.848,.012,.019,t*.34);
    paperFeed(m,s,coords,t);
    const bulbs=[[.771,.585],[.793,.585],[.817,.583],[.914,.520],[.935,.519],[.954,.515]];
    c.save();c.globalCompositeOperation='screen';bulbs.forEach((p,i)=>{const q=coords(s,...p),a=.10+.46*Math.pow(.5+.5*Math.sin(t*1.15-i*.92),4);light(c,q,q.scale*.023,a);});c.restore();
    for(let j=0;j<3;j++)signal(c,s,coords,[[.635,.473],[.676,.469],[.719,.461],[.744,.450],[.755,.414],[.764,.363]],t,6.8,j/3);
    // A small reflected sweep follows the machined cylinders, never over the copy.
    c.save();c.globalCompositeOperation='screen';for(let i=0;i<12;i++){const q=coords(s,.635+i*.016,.499),a=.12*Math.pow(.5+.5*Math.sin(t*2-i*.8),7);light(c,q,q.scale*.016,a);}c.restore();
  }
  function engine(s,t,coords){const m=s.machineCtx,c=s.ctx;
    if(window.WorkshopArms)window.WorkshopArms.draw(m,s,t,coords);
    disc(m,s,coords,.607,.479,.022,.043,t*.17);
    const pulse=.5+.5*Math.sin(t*TAU/10);const q=coords(s,.248,.553);c.save();c.globalCompositeOperation='screen';light(c,q,q.scale*.075,.10+pulse*.16);c.restore();
  }
  function optics(s,t,coords){const m=s.machineCtx,c=s.ctx;
    // A focusing assembly turns gently within the fixed housing. Real engraving stays intact.
    disc(m,s,coords,.303,.435,.179,.318,Math.sin(t*.43)*.025+(s.p-.5)*.055);
    disc(m,s,coords,.272,.978,.020,.037,Math.sin(t*.43)*.13);
    const traces=[[[.235,.407],[.246,.470],[.332,.525],[.350,.522],[.381,.496]],[[.258,.398],[.270,.450],[.338,.501],[.366,.489]],[[.293,.542],[.328,.558],[.356,.545],[.377,.550]]];
    traces.forEach((path,i)=>signal(c,s,coords,path,t,5.8,i*.31));
    const center=coords(s,.311,.438),R=center.scale*.214,q=(t/8)%1,y=center.y-R+R*2*q;
    c.save();c.beginPath();c.arc(center.x,center.y,R,0,TAU);c.clip();const g=c.createLinearGradient(0,y-38,0,y+5);g.addColorStop(0,'#9ed5f000');g.addColorStop(.86,'#c9eafa28');g.addColorStop(1,'#eafaff00');c.fillStyle=g;c.fillRect(center.x-R,y-38,R*2,43);c.restore();
    const source=coords(s,.681,.415);c.save();c.globalCompositeOperation='screen';light(c,source,source.scale*.047,.18+.12*Math.sin(t*.8)**2);c.restore();
  }
  function city(s,t,coords){const c=s.ctx;c.save();c.globalCompositeOperation='screen';
    // Irregular room-by-room lighting, rather than the whole skyline pulsing in unison.
    [[.146,.289],[.157,.325],[.169,.287],[.267,.257],[.278,.238],[.345,.315],[.361,.321],[.462,.341],[.487,.371],[.821,.378],[.858,.404],[.896,.394],[.953,.432]].forEach((p,i)=>{const q=coords(s,...p),cycle=.5+.5*Math.sin(t*(.28+(i%4)*.037)+i*2.399),a=.08+.23*Math.pow(cycle,4);light(c,q,q.scale*.009,a);});c.restore();
  }
  window.WorkshopAtmosphere={draw(s,t,coords){if(!s.machineCtx)return;[atelier,engine,optics,city][s.i](s,t,coords);}};
})();
