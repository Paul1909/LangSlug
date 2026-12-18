// Stage costumes. The live characters, their hitboxes and their portrait sheets
// are unchanged. We cache a fabric dye mask per pose and attach the accessories
// to landmarks measured on the original frames, including punches and kicks.
const Wardrobe=(()=>{
  const store='langstrasse.wardrobe.1';
  const closet={
    // Nora's outfits swap her whole sprite sheet (see her looks in crew.js).
    nora:[
      ['Alpaufzug','4 K.O. streak',s=>s.maxCombo>=4],
      ['Après-Ski','Smash 10 props',s=>s.sceneryDestroyed>=10],
      ['Street Parade','Rank A or S',()=>['A','S'].includes(State.missionResult?.rank)]
    ],
    lucky:[
      ['Mozart','4 K.O. streak',s=>s.maxCombo>=4],
      ['Heavy Metal','Smash 10 props',s=>s.sceneryDestroyed>=10],
      ['Organist','Rank A or S',()=>['A','S'].includes(State.missionResult?.rank)]
    ],
    uli:[
      ['Milano','3 bottles',s=>s.drinks>=3],
      ['Südkurve','1× Bordello',s=>s.rages>=1],
      ['Bademantel','3 kebabs',s=>s.kebabs>=3]
    ],
    marco:[
      ['Karate','5 melee K.O.s',s=>s.melee>=5],
      ['Business','20 K.O.s',s=>State.kills-(s.killsStart||0)>=20],
      ['Drache','Win in one life',s=>!!State.missionResult && !s.deaths]
    ],
    bibi:[
      ['Goldküste','5 bottles',s=>s.drinks>=5],
      ['Pyjama','2 perfect dodges',s=>s.perfects>=2],
      ['Dackel','2× Bordello',s=>s.rages>=2]
    ]
  };
  const unlocked={}, worn={};
  const isOpen=(id,n)=>n===0 || !!(unlocked[id] & (1<<n));
  function load(){
    try {
      const data=JSON.parse(localStorage.getItem(store)||'{}');
      for(const id of Object.keys(closet)){
        unlocked[id]=(data?.unlocked?.[id]||0)&14;
        const n=data?.worn?.[id];
        worn[id]=Number.isInteger(n)&&n>=0&&n<4&&isOpen(id,n)?n:0;
      }
    } catch (_) { /* Private windows can still use outfits in this session. */ }
  }
  function save(){
    try {localStorage.setItem(store,JSON.stringify({unlocked,worn}));} catch (_) {}
  }
  load();
  let viewing=null;
  function award(stats,heroes=[State.player?.hero]){
    const names=[];
    if(!stats)return names;
    for(const hero of heroes){
      const id=hero?.id || hero?.hero || hero;
      if(!Object.hasOwnProperty.call(closet,id)) continue;
      closet[id].forEach(([name,task,test],i)=>{
        if(!isOpen(id,i+1)&&test(stats)){
          unlocked[id]=(unlocked[id]||0)|(1<<(i+1));
          names.push(name);
        }
      });
    }
    if(names.length) save();
    viewing=null;
    return names;
  }
  function shown(hero){
    if(viewing?.id!==hero.id) viewing=null;
    return viewing?.n ?? worn[hero.id] ?? 0;
  }
  function cycle(hero,dir=1){
    const id=hero.id,n=(shown(hero)+dir+4)%4;
    viewing={id,n};
    if(isOpen(id,n)){
      worn[id]=n;
      save();
    }
    AudioFX.ui();
    return n;
  }
  function pointer(x,y,hero){
    if(x<5||x>164||y<121||y>149){
      if(y>=194)viewing=null;
      return false;
    }
    cycle(hero,x<84?-1:1);
    return true;
  }
  function input(hero){
    if(tapped('enter')||tapped('escape')||tapped('v')||shootTap())viewing=null;
    if(!tapped('q')&&!tapped('e'))return false;
    cycle(hero,tapped('q')?-1:1);
    return true;
  }

  // Source-pixel anchors: centre of forehead, collar and belt. First five
  // slots follow Crew.frames, followed by Lucky's crouch where available.
  const pins={
    lucky:[[183,36,191,125,190,187],[485,43,501,131,499,184],[813,43,819,131,815,185],
      [1093,39,1110,130,1108,183],[171,362,185,451,183,512],[1280,626,1281,747,1281,827]],
    uli:[[172,672,174,729,169,802],[493,679,485,734,463,799],[790,682,788,734,759,798],
      [1082,675,1074,732,1053,804],[186,983,176,1047,165,1118]],
    marco:[[707,66,694,143,688,199],[708,365,692,435,677,482],[702,630,686,700,673,744],
      [667,906,642,979,639,1024]],
    bibi:[[1273,75,1261,146,1257,188],[1291,367,1268,434,1257,481],
      [1283,632,1261,703,1251,742],[1263,908,1246,973,1243,1019]]
  };
  // Mirrors Cast.drawFighter's crops and logical foot pivots.
  const closePins={
    lucky:[
      [360,326,230,303,28,40,.50,471,362,493,452,483,524],
      [626,330,295,299,37,39,.42,772,363,780,452,760,532],
      [990,326,249,302,32,40,.30,1083,362,1085,445,1081,509]],
    uli:[
      [330,942,242,305,26,35,.50,461,982,463,1046,451,1118],
      [610,942,293,305,36,35,.41,760,982,754,1044,739,1121],
      [986,937,244,310,29,35,.28,1069,980,1074,1043,1065,1101]],
    marco:[
      [35,730,270,350,26,36,.50,200,778,181,862,173,935],
      [342,733,377,344,37,35,.42,551,790,532,873,513,938],
      [752,730,310,354,31,36,.30,862,774,861,855,859,924]],
    bibi:[
      [40,1086,260,354,25,34,.52,203,1153,185,1225,179,1295],
      [335,1092,380,348,37,33,.43,551,1165,526,1243,508,1294],
      [741,1086,311,354,31,34,.32,892,1149,877,1223,878,1280]]
  };
  const images={};
  function atlas(name){
    if(!images[name]){
      images[name]=new Image();
      images[name].src='assets/'+name+'.webp';
    }
    return images[name];
  }

  // Three-value ramps let the original shading, cloth folds, contours and
  // motion survive a palette change. No recolouring of skin or equipment.
  const colours={
    red:['560e2c','c42740','ff7863'],blue:['101945','2058b6','81eaff'],
    violet:['2d174e','752399','d785ff'],snow:['695b85','cebedd','fffff5'],
    black:['100f20','231e32','70627b'],navy:['101327','21345a','6f93be'],
    ice:['257494','58c9d8','e0ffff'],gold:['863926','e4922d','fff2a0'],
    green:['083637','138366','74ffa6'],pink:['453181','985de3','ffd4ff'],
    dog:['411922','914022','ee9752'],cream:['886677','f3cfa1','fffcef']
  };
  for(const ramp of Object.values(colours)){
    for(const i of [0,1,2])ramp[i]=ramp[i].match(/../g).map(s=>parseInt(s,16));
  }
  const cloth={
    // Torso, legs, and (for Lucky) the furry headband.
    lucky:[['red','snow','snow'],['black','black','red'],['violet','violet','violet']],
    uli:[['navy','navy'],['blue','snow'],['ice','ice']],
    marco:[['snow','snow'],['black','black'],['green','green']],
    bibi:[['cream','cream'],['pink','pink'],['dog','dog']]
  };
  const dyes=new Map();
  function makeDye(id,n,art,crop,pin,w,h){
    const [sx,sy,sw,sh]=crop;
    const [,hy,,cy,bx,by]=pin;
    const tile=document.createElement('canvas');
    tile.width=Math.round(w*4);tile.height=Math.round(h*4);
    const g=tile.getContext('2d');
    g.drawImage(art,sx,sy,sw,sh,0,0,tile.width,tile.height);
    let rgba;
    try {rgba=g.getImageData(0,0,tile.width,tile.height);}
    catch (_) { return null; } // file:// may forbid readback. Keep accessories.
    const data=rgba.data, ramps=cloth[id][n-1].map(k=>colours[k]);
    for(let i=0;i<data.length;i+=4){
      const r=data[i],b=data[i+2],a=data[i+3],m=data[i+1];
      const x=sx+sw*((i/4)%tile.width)/tile.width;
      const y=sy+sh*Math.floor(i/4/tile.width)/tile.height;
      data[i+3]=0;
      if(a<90||Math.max(r,b,m)<24) continue;
      const ears=id==='lucky' && y<hy+15 && b>m+10 && b>=r;
      if(!ears && y<cy-.27*(cy-hy))continue;
      // The airborne trouser leg in the third fighting pose reaches
      // the chest line. It must keep the colour of the trousers.
      const legs=y>by || crop.length>6 && crop[6]<.35 &&
        x>bx+19 && y>by-(by-cy)*.64;
      const neutral=(r<=b+12 && m<=b+10 && r<190);
      let value=(r+m+b)/3, ramp=ramps[legs?1:0], max=130;
      if(ears){
        ramp=ramps[2];max=168;
      } else if(id==='lucky'||id==='uli'){
        if(!neutral)continue;
        max=legs?168:94;
        if(id==='lucky'&&y<by+(cy-hy)*.46&&legs&&Math.abs(x-bx)<(cy-hy)*.91)continue;
      }else if(id==='marco'){
        if(!neutral&&!(b>m+15&&r>m+12))continue;
        max=(b>m+19&&r>m+13)?146:91;
      }else {
        if(b>r+10&&b>m)max=173;
        else if(r>m+19&&b>m+10&&b>r*.4)max=157;
        else continue;
      }
      const q=Math.max(0,Math.min(1.99,(value-15)*2/(max-15)));
      const part=Math.floor(q), l=q-part;
      for(let c=0;c<3;c++)data[i+c]=ramp[part][c]*(1-l)+ramp[part+1][c]*l;
      data[i+3]=a;
    }
    g.putImageData(rgba,0,0);
    return tile;
  }
  const ink='#170f25',white='#fffae7',gold='#ffcd4f',red='#e32f51',darkRed='#8f1a41';
  const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
  function shape(col,...xy){
    ctx.beginPath();
    ctx.moveTo(xy[0],xy[1]);
    for(let i=2;i<xy.length;i+=2) ctx.lineTo(xy[i],xy[i+1]);
    ctx.closePath();ctx.fillStyle=col;ctx.fill();
  }
  function round(x,y,r,col){
    ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  }
  function shine(x,y,c=white){
    box(x-2,y,5,1,c);box(x,y-2,1,5,c);
  }
  function shades(x,y,trim){
    for(const a of [x,x+7]){
      box(a,y,6,4,ink);box(a+1,y+4,4,1,ink);
      box(a,y,6,1,trim);box(a+1,y+1,2,1,white);box(a+1,y+2,1,1,'#a6cfea');
    }
    box(x+6,y+1,1,1,trim);box(x-4,y,4,1,trim);
  }
  function suit(colour){
    shape(ink,-8,-2,0,0,5,-1,0,13);
    shape(white,-5,-1,0,1,4,0,0,10);
    shape('#647793',-9,-3,-5,-1,0,13,-7,6,-5,4,-8,4);
    shape('#657496',5,0,0,13,6,6,5,3,7,3);
    shape(colour,-2,1,2,1,1,3,2,7,0,10,-2,6,-1,3);
    box(0,1,1,2,white);
  }
  function lucky(n,x,y){
    if(n===1){
      // Powdered peruke with shaded rows of rolled curls and a lace jabot.
      const curl=(x,y,r)=>{
        round(x,y,r+.7,'#493652');round(x,y,r,'#b9b3da');
        round(x,y-1,r*.8,white);round(x+1,y,1,'#9886bb');
      };
      for(const side of [-1,1]){
        curl(x+side*7,y-3,6);
        curl(x+side*11,y+2,4);
        if(side<0){
          curl(x-11,y+7,3.5);curl(x-11,y+12,3);
          curl(x-14,y+16,3.2);curl(x-17,y+15,2.2);
        }
      }
      curl(x-2,y-4,5);curl(x+2,y-3,4);
      for(let i=0;i<3;i++){
        const w=5-i;
        box(-w,i*3,2*w,3,'#aa9fd6');
        box(-w+1,i*3,2*w-2,2,white);
        for(const side of [-1,1])box(side*6-1,2+i*4,2,2,gold);
      }
      box(-2,0,4,2,gold);box(-1,0,2,1,white);
    }else if(n===2){
      shades(x-3,y+6,'#ff544d');
      // Shoulder studs and a lightning bolt patch.
      for(let i=0;i<4;i++){
        const xx=-20+i*3,yy=6-i;
        shape(ink,xx-2,yy,xx-1,yy-6,xx+2,yy);
        shape('#cad7eb',xx-1,yy-1,xx-1,yy-5,xx+1,yy-1);
        box(xx-1,yy,2,1,white);
      }
      shape(red,-7,0,-1,2,5,0,1,6,-3,5);
      shape(gold,1,3,-5,10,-1,9,-2,15,5,6,1,7,4,3);
      box(-2,7,3,1,white);
    }else{
      shape(ink,x-11,y-2,x-15,y-10,x-6,y-7,x,y-11,x+8,y-7,x+14,y-9,x+9,y);
      box(x-9,y-6,18,6,ink);box(x-7,y-8,14,3,'#463367');
      box(x-8,y-3,16,2,'#8567a2');round(x,y-9,2.5,gold);
      box(-3,0,6,3,white);
      for(const side of [-1,1]){
        box(side*6-2,0,4,13,'#e88d42');box(side*6-1,1,2,12,gold);
      }
      box(-1,5,2,7,gold);box(-3,7,6,2,gold);box(-1,7,1,1,white);
    }
  }
  function uli(n,x,y,waist){
    if(n===1){
      suit('#bd2143');
      shades(x-3,y+3,'#363b61');
      for(const [i,c] of ['#48c477',white,red].entries())box(-9+i*2,7,2,2,c);
    }else if(n===2){
      // A match-day scarf and a striped cap in Zürich blue and white.
      shape(ink,x-10,y+1,x-9,y-7,x-5,y-10,x+5,y-9,x+9,y-5,x+10,y-1);
      shape('#2c83db',x-9,y,x-8,y-6,x-4,y-9,x+4,y-8,x+8,y-5,x+9,y-1);
      box(x-10,y-2,20,2,white);box(x-3,y-7,4,4,white);
      box(-10,0,15,4,'#1c4ed3');
      for(let i=-10;i<5;i+=5)box(i,0,2,4,white);
      for(let i=0;i<6;i++)box(-11-i*2,i-1,3,5,i%2?white:'#2354c4');
      box(-6,5,7,8,'#17489b');
      for(const [i,row] of ['111001','001011','111001','001001','111001'].entries())
        for(let j=0;j<row.length;j++) if(row[j]==='1')box(-5+j,6+i,1,1,white);
    }else{
      // A rolled towel, terrycloth lapels and a knotted dressing gown.
      round(x-7,y-6,6,'#74cede');round(x+3,y-7,7,'#78b8dc');
      box(x-10,y-8,19,7,white);
      box(x-8,y-10,15,4,'#e4fcfa');box(x-5,y-12,8,2,'#b8ecf2');
      shape('#93e5f4',x-10,y-6,x-1,y-6,x+5,y-10,x+2,y-5,x-6,y-4);
      round(x+9,y-12,2,'#b1f2f4');round(x+9,y-13,1,white);
      round(x+5,y-16,1,white);
      shape('#2599b3',-9,-2,0,2,5,0,1,12,-6,7);
      shape(white,-9,-2,-5,-1,1,7,5,0,7,0,0,13);
      box(-9,waist-3,14,3,'#e9fbfd');box(-3,waist-4,4,4,white);
      box(-3,waist,2,4,'#b4ebea');
    }
  }
  function drago(n,x,y,waist){
    if(n===1){
      shape(darkRed,x-9,y+1,x-17,y-3,x-26,y-1,x-17,y+1,x-8,y+5);
      shape(red,x-11,y+1,x-16,y+4,x-23,y+6,x-16,y+7,x-9,y+4);
      box(x-13,y,21,4,darkRed);box(x-13,y,21,3,red);
      box(x-12,y,18,1,'#ff7a71');box(x+2,y,3,3,white);
      shape(ink,-6,-2,0,10,5,0,6,4,0,14,-10,0);
      shape(white,-7,-2,0,7,5,-1,6,2,-2,12,-10,0);
      box(-12,waist-2,19,3,ink);box(-4,waist-3,4,5,'#332841');
      shape(ink,-2,waist,-8,waist+5,-6,waist+6,-2,waist+2,4,waist+6,5,waist+4);
      box(-11,3,3,3,red);
    }else if(n===2){
      suit('#2ec3d1');
      box(x-12,y-13,18,14,ink);box(x-10,y-12,15,9,'#383052');
      box(x-10,y-12,2,8,'#6b6188');box(x-12,y-4,18,3,gold);
      box(x-17,y-1,28,3,ink);box(x-16,y-1,23,1,'#655e78');
      box(-10,6,5,2,'#94eeef');box(-11,8,7,1,ink);
    }else{
      // The helmet's muzzle stops above the eyes to keep the expression.
      shape(ink,x-16,y+4,x-12,y-9,x+2,y-12,x+9,y-4,x+16,y-2,x+15,y+4,x+2,y+2,x-12,y+7);
      shape('#167455',x-15,y+2,x-12,y-7,x+2,y-11,x+8,y-3,x+15,y-1,x+14,y+3,x+1,y+1,x-12,y+6);
      shape('#32d383',x-12,y-5,x+1,y-10,x+6,y-4,x+1,y-7);
      for(const s of [-8,5]){
        shape('#dc6e2c',x+s-3,y-6,x+s-7,y-17,x+s+3,y-6);
        shape(gold,x+s-1,y-7,x+s-6,y-15,x+s+2,y-7);
      }
      round(x+1,y-3,3,ink);round(x+1,y-3,2,gold);box(x+1,y-4,1,3,ink);
      box(x+11,y,2,1,ink);
      for(const xx of [8,12])shape(white,x+xx,y+3,x+xx+3,y+3,x+xx+1,y+6);
      for(let i=0;i<4;i++)box(-5+i*.5,2+i*3,8-i,2,i%2?gold:'#f79a32');
    }
  }
  function bibini(n,x,y,waist){
    if(n===1){
      shades(x-3,y+4,gold);
      shape('#a96727',x-11,y,x-15,y-10,x-8,y-6,x-5,y-13,x-1,y-6,x+6,y-10,x+4,y-1);
      shape(gold,x-10,y-1,x-13,y-8,x-8,y-4,x-5,y-11,x-1,y-4,x+4,y-8,x+3,y-2);
      box(x-6,y-6,3,4,'#fb4483');shine(x-4,y-10);
      for(let i=-5;i<=4;i+=2)round(i,3-i*i/8,1.2,white);
      round(-1,5,1.6,gold);shine(6,8);
    }else if(n===2){
      shape('#52317e',x-11,y,x-6,y-8,x+1,y-11,x+11,y-9,x+16,y+1,x+5,y-4,x+8,y+1);
      shape('#ba8ff7',x-10,y,x-5,y-7,x+1,y-10,x+10,y-8,x+15,y,x+4,y-5,x+6,y);
      round(x+15,y+1,3,white);box(x-10,y-2,17,3,'#f8dffa');
      shine(x+2,y-7,gold);
      box(-6,1,10,10,'#bb95ed');box(-3,2,2,9,white);
      for(const [dx,dy] of [[-10,4],[3,6],[-5,10],[6,waist+2],[-9,waist+3]])shine(dx,dy,gold);
    }else{
      round(x-2,y-3,8,'#56202d');round(x-2,y-3,7,'#ad5528');
      round(x+6,y-2,5,'#c97636');round(x+10,y-3,2.4,ink);
      box(x+10,y-4,1,1,white);round(x-1,y-6,2,ink);
      box(x-1,y-7,1,1,white);round(x-8,y+1,5,'#461a28');
      box(x-13,y,9,11,'#461a28');round(x-9,y+11,4.5,'#461a28');
      box(x-12,y,5,11,'#722b22');round(x-10,y+10,2.5,'#722b22');
      box(x-11,y+1,1,7,'#a45329');
      box(-6,0,11,3,red);round(-1,4,2.5,gold);box(-2,3,2,1,white);
      box(-5,7,8,3,'#e7a466');
    }
  }
  const dress={lucky,uli,marco:drago,bibi:bibini};
  function draw(p,hero,x,feet,height,facing,pose={},n=worn[hero.id]){
    if(!n || hero.looks)return;
    const id=hero.id,close=pose.close, crouch=p.alive!==false&&p.crouch;
    const k=close ? close.frame : crouch&&hero.frames[5]?5:pose.frame||0;
    const frame=close ? closePins[id][k] : hero.frames[k];
    const pin=close ? frame.slice(7) : pins[id][k];
    const [sx,sy,sw,sh,pivot]=frame;
    const art=close ? hero.sheet||atlas('melee') : k===5?atlas('lucky'):hero.sheet||atlas('friends');
    const ratio=height/(k===5?sh:hero.frames[0][3])*(k===5?.72:1);
    const w=close?frame[4]:sw*ratio, h=close?frame[5]:sh*ratio;
    const left=close?-Math.round(frame[6]*w*3)/3:-pivot*ratio;
    const key=id+':'+n+':'+(close?'c':'')+k;
    if(!dyes.has(key)&&art.complete&&art.naturalWidth)
      dyes.set(key,makeDye(id,n,art,frame,pin,w,h));
    const dye=dyes.get(key);
    const [hx,hy,cx,cy,bx,by]=pin;
    const neckX=left+(cx-sx)*w/sw,neckY=(cy-sy)*h/sh;
    const headX=2*(hx-cx)*w/sw,headY=2*(hy-cy)*h/sh;
    const waist=2*(by-cy)*h/sh;
    ctx.save();
    ctx.translate(x,feet);ctx.scale(facing,1);
    if(crouch&&k!==5){
      const top=close?(Math.round((h*3+2)*.58)-1)/3:Math.round(sh*.56)*ratio;
      const legs=close?5.5:6;
      if(dye)ctx.drawImage(dye,0,dye.height*top/h,dye.width,dye.height*(1-top/h),left,-legs,w,legs);
      ctx.translate(0,-legs);ctx.scale(1,close?1:.9);ctx.translate(0,-top);
      if(dye)ctx.drawImage(dye,0,0,dye.width,dye.height*top/h,left,0,w,top);
    }else if(close&&p.onGround&&Math.abs(p.vx)>.05){
      const stride=Math.sin(p.animT*16),joint=Math.round((h*3+2)*(id==='lucky'?.67:.65))/3;
      ctx.translate(0,joint-h);
      if(dye)for(const side of [-1,1]){
        const offset=side<0?0:-left,width=side<0?-left:w+left;
        ctx.save();
        ctx.translate(0,-Math.max(0,side*stride)*h*.035);
        ctx.rotate(side*stride*.19);
        ctx.drawImage(dye,offset*dye.width/w,(joint-1)*dye.height/h,width*dye.width/w,
          (h-joint+1)*dye.height/h,left+offset,-1,width,h-joint+1);
        ctx.restore();
      }
      ctx.rotate(.045*stride);ctx.translate(0,-joint);
      if(dye)ctx.drawImage(dye,0,0,dye.width,(joint+1)*dye.height/h,left,0,w,joint+1);
    }else{
      ctx.translate(0,-h);
      if(dye)ctx.drawImage(dye,left,0,w,h);
    }
    ctx.translate(neckX,neckY);
    ctx.scale(.5,.5);
    if(n===3 && (id==='bibi'||id==='marco')){
      const y=waist-2,tail=id==='bibi'?'#a74d23':'#128766';
      ctx.save();ctx.translate(2*(bx-cx)*w/sw,y);ctx.rotate(.10*Math.sin(State.runTime*8));
      shape(ink,-8,3,-17,5,-24,2,-27,-6,-21,-2,-14,-1,-8,-2);
      shape(tail,-8,2,-17,4,-23,1,-26,-5,-21,-1,-8,0);
      shape(id==='bibi'?'#dd8d48':'#64ffab',-21,0,-10,0,-16,1);
      if(id==='marco')for(let i=0;i<3;i++)shape(gold,-22+4*i,0,-20+4*i,-4,-18+4*i,0);
      ctx.restore();
    }
    dress[id](n,headX,headY,waist);
    ctx.restore();
  }
  function label(str,x,y,size,col,room,align='center'){
    ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=col;
    ctx.font='bold '+size+'px monospace';ctx.fillText(str,x,y,room);
  }
  function select(hero,sprite){
    const id=hero.id,n=shown(hero),color=hero.color,open=isOpen(id,n);
    const [name,task]=n?closet[id][n-1]:['Original',''];
    ctx.save();
    // A first glance keeps the large portrait. Cycling shows a live outfit
    // at about twice its in-game size, including the real attack animation.
    if(n && sprite){
      const foot=111,x=84;
      shape('#120d22e8',0,0,191,0,172,148,0,155);
      const halo=ctx.createRadialGradient(x,70,2,x,70,72);
      halo.addColorStop(0,color+'80');halo.addColorStop(1,color+'00');
      box(0,0,167,123,halo);
      ctx.fillStyle='#110a22';ctx.beginPath();ctx.ellipse(x,foot+1,36,4,0,0,Math.PI*2);ctx.fill();
      box(54,foot+3,60,1,color);
      ctx.save();ctx.translate(x,foot);ctx.scale(2.28,2.28);
      const frame=State.titlePulse%3>2.2?3:0;
      sprite(hero,frame,0,0,hero.height,1);
      draw({},hero,0,0,hero.height,1,{frame},n);
      ctx.restore();
      for(let i=0;i<4;i++)box(12+i*8,28,6,3,i===n?color:isOpen(id,i)?white:'#675b75');
    }
    const top=n?122:130;
    box(6,top,157,147-top,ink);
    box(6,top,157,1,color);
    for(const [x,key] of [[8,'‹ Q'],[135,'E ›']]){
      box(x,top+2,26,143-top,'#342a48');
      label(key,x+13,(top+148)/2,11,color,22);
    }
    label(n?name:'Outfit · Original',84,n?130:139,10,white,96);
    if(!open){
      box(37,139,6,5,gold);box(38,136,4,3,gold);box(39,137,2,2,ink);box(39,140,2,2,ink);
      label(task,88,141,8.6,gold,85);
    }else if(n){
      label('✓ Equipped · '+(n+1)+'/4',84,141,8.5,color,96);
    }
    ctx.restore();
  }
  // Which outfit to draw: the one being browsed on the select screen, otherwise the one worn.
  function look(id){
    return State.mode==='SELECT' && viewing?.id===id ? viewing.n : worn[id]||0;
  }
  return {draw,select,pointer,input,cycle,award,look};
})();
