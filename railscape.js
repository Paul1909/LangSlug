// Painted strips along the Limmat valley. Distances are fixed for a journey,
// so holding the train for a fight never teleports a landmark. All textures
// use their own random sequence and have no influence on the combat rolls.
const RailScape = (() => {
  const ink='#090e24', steel='#273556', frost='#a3c9ec', brass='#edaf75';
  let built, g, seed=31;
  const rand=n=>Math.floor(n*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
  const swatch=a=>a[rand(a.length)];
  function paint(w,h,fn,top=0) {
    const tile=document.createElement('canvas');
    tile.width=w*2;tile.height=h*2;
    g=tile.getContext('2d');
    g.scale(2,2);g.translate(0,-top);
    fn();
    g=null;
    return {tile,w,h,top};
  }
  const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  function fade(y,Y,...colors) {
    const f=g.createLinearGradient(0,y,0,Y);
    colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c));
    return f;
  }
  function orb(x,y,rad,c) {
    g.fillStyle=c;g.beginPath();g.arc(x,y,rad,0,Math.PI*2);g.fill();
  }
  function bloom(x,y,size,c,power='70') {
    const f=g.createRadialGradient(x,y,0,x,y,size);
    f.addColorStop(0,c+power);f.addColorStop(.33,c+'28');f.addColorStop(1,c+'00');
    r(x-size,y-size,2*size,2*size,f);
  }
  function path(c,w,...coords) {
    g.beginPath();g.moveTo(coords[0],coords[1]);
    for(let i=2;i<coords.length;i+=2) g.lineTo(coords[i],coords[i+1]);
    if(w) {g.strokeStyle=c;g.lineWidth=w;g.stroke();}
    else {g.fillStyle=c;g.fill();}
  }
  function text(label,x,y,size,color){
    g.fillStyle=color;g.font='bold '+size+'px Arial, sans-serif';g.textAlign='left';g.textBaseline='alphabetic';
    g.fillText(label,x,y);
  }
  function clock(x,y,rad,station) {
    orb(x,y,rad+1.5,ink);orb(x,y,rad+.6,station?'#a5bad1':'#845156');
    orb(x,y,rad,station?'#e5edf8':'#ffda85');
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      path(ink,.7,x+(rad-.5)*Math.cos(a),y+(rad-.5)*Math.sin(a),x+rad*.74*Math.cos(a),y+rad*.74*Math.sin(a));
    }
    path(ink,1.4,x+rad*.51,y-rad*.13,x,y,x-rad*.3,y-rad*.61);
    if(station){
      path('#ec312f',.85,x+1,y+2,x-rad*.57,y+rad*.57);
      orb(x-rad*.58,y+rad*.58,1.35,'#ec312f');
    }
  }
  function sky(early) {
    r(0,0,W,H,early
      ?fade(15,145,'#080d27','#151e47','#4a4589','#d76892')
      :fade(13,140,'#17203f','#564984','#c76f92','#f9ba85'));
    for(let i=0;i<(early?130:30);i++){
      const x=rand(W),y=rand(81)+22;
      r(x,y,.65,.65,'#c2dffeac');
      if(i%21===0){r(x-1,y,3,.5,'#cadcff90');r(x,y-1,.5,3,'#cadcff90');}
    }
  }
  function clouds(){
    for(let i=0;i<42;i++){
      const x=rand(492),y=rand(62)+43, length=15+rand(72);
      r(x,y,length,1,'#e7a1d92c');
      for(let j=0;j<13;j++)r(x+rand(length),y-rand(4),rand(28)+5,1+rand(3),'#39205220');
      r(x+rand(15),y+3,rand(36),.5,'#ff94b340');
    }
  }
  function hills(){
    for(let k=0;k<3;k++) {
      let jitter=0;
      for(let x=0;x<648;x++){
        jitter=Math.max(-3,Math.min(3,jitter+(rand(3)-1)*.5));
        const y=Math.floor(96+k*13+Math.sin(x*.032+k*3)*8+Math.cos(x*.015+1+k)*7
         +Math.sin(x*.093)*3+jitter);
        r(x,y,1,147-y,['#4836669a','#302955ba','#1a2448d4'][k]);
        if(k===0)r(x,y,1,rand(3)+.5,'#ffcbe24a');
        if(k && x%2===0)r(x,y-rand(3),.5,4,'#31244d77');
        if(k && rand(4)===0)r(x,y+4+rand(14),1,.5,'#ffbe71b0');
      }
    }
  }
  const warm=['#fdc081','#dc8567','#ffffb5','#ba6b6b'];
  const cool=['#6b8ac2','#f1ca94','#5575a3','#83cded'];
  function facade(x,base,w,h,ind=false) {
    const y=base-h,c=swatch(['#242548','#1a2543','#242b54','#332949']);
    r(x,y,w,h,fade(y,base,c,'#101731'));
    r(x+w*.72,y,w*.28,h,'#0f132956');
    r(x,y,w,.75,'#9f83b4');
    if(ind){
      r(x,y-1,w,1,'#192044');
      r(x+1,y-4,4+rand(7),3,'#1e2140');
    } else {
      path('#291e3b',0,x-1,y,x+w*.25,y-6,x+w*.8,y-6,x+w+1,y);
      path('#794767',.7,x-1,y,x+w*.25,y-6,x+w*.8,y-6);
      r(x+w-6,y-8,2,7,c);
    }
    for(let j=4;j<h-1;j+=ind?4:5) {
      if(ind)r(x+1,y+j-1,w-2,2.5,'#0d1839');
      for(let k=2;k<w-2;k+=ind?3:4) {
        const lx=x+k,ly=y+j;
        r(lx,ly,1.7,2.5,ink);
        if(rand(3)){
          const tint=swatch(ind?cool:warm);
          r(lx,ly,1.5,rand(2)?2:1,tint);
          if(!ind && !rand(5))bloom(lx+1,ly+1,4,tint,'4a');
        }
      }
    }
  }
  function church(x,base,twin) {
    for(let i=0;i<(twin?2:1);i++){
      const X=x+i*17,y=base-39;
      r(X-6,y,13,41,fade(y,base,'#514264','#2f2947','#241e42'));
      r(X+3,y,4,42,'#221e42');
      for(const b of [0,14,16,28]){
        r(X-7,y+b,15,1,ink);
        r(X-7,y+b,11,.5,'#95718c');
      }
      if(twin){
        for(let j=-4;j<=3;j+=3)r(X+j,y+3,1.5,7,'#f5a065');
        r(X-7,y-2,15,2,'#2d203b');
        path('#222344',0,X-6,y-2,X-4,y-7,X-3,y-12,X+4,y-12,X+5,y-7,X+7,y-2);
        r(X-4,y-12,9,1,'#825173');
        path('#252848',0,X-4,y-12,X+.5,y-18,X+5,y-12);
        r(X,y-22,.75,6,'#151e3b');orb(X+.25,y-22,1,brass);
      } else {
        clock(X,y+7,5,false);bloom(X,y+7,12,'#ffc27b','2a');
        path('#152945',0,X-8,y,X-5,y-6,X,y-35,X+5,y-6,X+8,y);
        path('#295061',0,X-8,y,X-5,y-6,X,y-35,X-1,y-7,X+2,y);
        path('#7384a0',.6,X-8,y,X-5,y-6,X,y-35);
        orb(X,y-35,1,'#efc488');
      }
    }
    path('#302444',0,x-32,base,x-32,base-14,x-3,base-25,x+20,base-15,x+20,base);
    path('#94647a',1,x-32,base-14,x-3,base-25,x+20,base-15);
  }
  function crane(x,y,dir) {
    const tip=x+dir*74;
    r(x,y,4,68,'#36223d');r(x+1,y+1,2,65,'#bc6d55');
    for(let j=0;j<61;j+=4)path('#4b2c43',.7,x,y+j,x+4,y+j+4);
    path('#3a2441',1,x-dir*20,y,x+2,y-11,tip,y);
    path('#844259',3,x-dir*20,y,tip,y);
    path('#ff925e',.8,x-dir*20,y-1,tip,y-1);
    r(x-dir*16-3,y+1,6,6,'#2b2444');r(x-1,y-6,6,4,'#49203f');
    r(x,y-5,4,2,'#ffc683');
    r(tip,y,.6,20,ink);r(tip-.5,y+20,2,2,ink);
    bloom(tip,y,5,'#ff413d');r(tip,y,1,.7,'#ff8877');
  }
  function panorama(){
    for(let x=0;x<1250;){
      const w=10+rand(21);
      facade(x,141,w,10+rand(25),x>505);
      x+=w;
    }
    church(274,137,false);
    church(399,136,true);
    // Faceted green glass of the Prime Tower above Zürich West.
    const x=530;
    facade(x,142,44,75,true);
    r(x,67,44,75,'#0750578a');r(x+29,67,15,75,'#0c1947aa');
    path('#15394b',0,x,67,x+16,63,x+44,67);
    path('#84ded5',.8,x,67,x+16,63,x+44,67,x+44,91);
    for(let j=0;j<72;j+=4)r(x,68+j,44,.65,'#7ac3c9');
    for(let j=1;j<43;j+=3)r(x+j,67,.5,74,'#224159');
    r(x+29,67,.7,75,'#79b4cc');
    crane(655,88,-1);
    crane(765,94,1);
    for(const X of [834,867,881]){
      const y=X===834?71:87;
      r(X,y,6,58,'#432240'); r(X,y,1.5,58,'#bc6459');
      for(let j=0;j<4;j++)r(X,y+4+j*5,6,2.5,'#c2998b');
      r(X-1,y,8,2,'#3b2343');bloom(X+2,y,6,'#ff4337');r(X+2,y-1,1.5,1,'#fc6e79');
    }
    for(let i=0;i<10;i++)facade(925+i*26,142,25,22+rand(24),true);
    r(0,129,1250,21,fade(129,150,'#46287300','#ac58818f'));
    for(let i=0;i<480;i++)r(rand(1250),130+rand(11),1.5,.5,swatch(warm));
  }

  function bridge(x,y){
    // Stone arches over the river.
    for(let i=0;i<8;i++){
      const X=x+i*64;
      for(let j=0;j<64;j++) {
        const z=1-Math.pow((j-32)/27,2);
        const h=z>0 ? 23-18*Math.sqrt(z) : 42;
        r(X+j,y,1,h,'#181536');
        if(z>0)r(X+j,y+h-1,1,1,'#8b596d');
      }
      r(X-3,y+22,6,7,'#271835');
      r(X-2,y+22,1,7,'#8e5975');
      r(X,y-13,1,14,ink);
      r(X-1,y-14,3,2,'#ffdaa1');
      bloom(X,y-13,11,'#ffbb68');
    }
    r(x,y-2,512,2,ink);r(x,y-2,512,.5,brass);r(x,y-6,512,.6,steel);
    for(let i=0;i<512;i+=3)r(x+i,y-6,.5,5,ink);
  }
  function middle(){
    for(let x=0;x<910;){
      const w=10+rand(20);
      facade(x,148,w,11+rand(17));x+=w;
    }
    r(0,145,2096,79,fade(145,172,'#382657','#121b3a','#080b26'));
    for(let i=0;i<114;i++){
      const x=rand(910),c=swatch([...warm,...cool]);
      r(x,143,2,.75,c);
      for(let j=0;j<12;j++)r(x+rand(5)-3,146+rand(22),1+rand(6),.75,c+swatch(['36','78','bf']));
    }
    for(let x=414;x<900;x+=64){
      bloom(x,150,12,'#ffad52','51');
      for(let j=0;j<6;j++)r(x+rand(3)-3,147+j*2,2+rand(5),.65,'#ffd981a1');
    }
    bridge(388,138);
    for(let x=910;x<2096;){
      const w=43+rand(41),y=111+rand(27);
      r(x,y,w,178-y,fade(y,171,'#382443','#111332'));
      for(let j=0;j<w-11;j+=12) {
        path('#252342',0,x+j,y,x+j+12,y-6,x+j+12,y);
        path('#bc7b74',.6,x+j,y,x+j+12,y-6);
        r(x+j+1,y+3,10,5,'#713f4d');
        for(let k=0;k<9;k+=2)r(x+j+2+k,y+4,1.5,3.5,swatch(warm));
      }
      const light=x+w-5;
      r(x,y,w,1.5,ink);r(x,y+10,w,2,steel);r(x+2,y+11,w-4,.5,'#aa5350');
      r(light,y+11,3,1.25,'#ffe9af');
      bloom(light,y+12,21,'#ff812b','9b');
      r(x+6,y+14,20,17,ink);
      for(let j=0;j<5;j++)r(x+7,y+15+2*j,18,1,steel);
      x+=w+2;
    }
    r(0,151,2096,73,fade(151,212,'#080b2300','#0a0d20'));
    for(let i=0;i<6;i++){
      const y=165+10*i;
      r(0,y,2096,4,ink);r(0,y,2096,.65,'#665767');
      for(let j=0;j<256;j++)r(rand(2096),y,rand(8),.5,'#f2945c57');
    }
  }
  // Cast-iron lattice and cut glass in the great train shed.
  function girder(x,y,w,h) {
    r(x,y,w,h,'#10133180');
    for(let i=0;i<w-7;i+=8) {
      path(ink,1.4,x+i,y+h-1,x+i+4,y,x+i+8,y+h-1);
      path('#617799',.5,x+i,y+h-2,x+i+4,y);
      r(x+i+4,y-2,1,h+4,ink);
      r(x+i+4,y+h-2,1,1,frost);
    }
    for(const Y of [y,y+h]) {
      r(x,Y,w,2.5,ink);r(x,Y,w,.6,'#48537a');
    }
  }
  function vault(x,y,span,rise){
    const point=(a,f)=>[x+span*Math.cos(a)*f,y-rise*Math.sin(a)*f];
    // Each glass segment catches a different proportion of skylight.
    const panes=42;
    for(let i=0;i<panes;i++){
      const a=i*Math.PI/panes,b=(i+1)*Math.PI/panes;
      const p=point(a,1),q=point(b,1);
      path(swatch(['#162750e8','#192a5ad6','#253674cc']),0,x,y,...p,...q);
    }
    for(const ring of [.54,.74,.89,.95,1]) {
      const coords=[];
      for(let i=0;i<=panes;i++)coords.push(...point(Math.PI*i/panes,ring));
      path(ink,ring>.8?2:1,...coords);
      path('#7184b1',.5,...coords);
    }
    for(let i=0;i<=panes;i++){
      const a=i*Math.PI/panes,b=(i+1)*Math.PI/panes;
      const p=point(a,1),q=point(a,.54);
      path(ink,i%3===0?2:.85,...q,...p);
      if(i<panes)path('#050f27',1.4,...point(a,.89),...point(b,1));
      if(i%3===0)path('#6980a7',.55,q[0]+1,q[1],p[0]+1,p[1]);
    }
  }
  function column(x,y) {
    r(x-5,y,10,179-y,ink);r(x-3,y,6,179-y,steel);
    r(x-3,y,1.2,179-y,'#6b8099');r(x+1,y,1,179-y,'#111732');
    for(const Y of [y+4,112,158,163]){
      r(x-6,Y,12,4,ink);r(x-5,Y,10,2,'#28345a');r(x-4,Y,8,.55,'#7797ad');
      r(x-2,Y+1,1,1,frost);
    }
    for(const d of [-1,1]){
      path(ink,3,x+d*3,y+27,x+24*d,y+2);
      path('#7492ad',.6,x+d*3,y+26,x+24*d,y+1);
    }
  }
  function tube(x,y,w,sodium=false){
    const glow=sodium?'#ff982e':'#70bfff';
    r(x,y,w,4,ink);r(x+1,y+1,w-2,1.5,sodium?'#ffde9f':'#d5f4ff');
    path(glow+'0f',0,x,y+2,x+w,y+2,x+w+19,y+68,x-19,y+68);
    bloom(x+w/2,y+1,w*.8,glow,'6e');
  }
  function nameboard(x,y,label,w){
    // Suspension rods, enamel, raised trim, cool glow, and a station clock.
    for(const X of [x+8,x+w-9,x+w+21]) {
      r(X,y-23,2,25,ink);r(X,y-23,.65,25,'#90a1b4');
    }
    r(x-1,y,w+3,24,ink);r(x,y,w,22,'#5b75a3');r(x,y,w,.75,'#d9e6fc');
    r(x+1,y+1,w-2,20,fade(y,y+22,'#165aaf','#083b8c','#0b296c'));
    r(x+1,y+21,w-2,.5,'#63abed');
    text(label,x+8,y+15.5,14,'#f5ffff');
    const X=x+w-22;
    r(X,y+2,.55,18,'#639ddd');
    // Direction of travel.
    path('#eff7fe',1.8,X+5,y+11,X+17,y+11);
    path('#eff7fe',1.8,X+11,y+6,X+16,y+11,X+11,y+16);
    bloom(x+w*.6,y-3,42,'#69baff','25');
    clock(x+w+22,y+11,11,true);
  }
  function platform(w){
    // Platform wall, luminous timetables and glazed doors.
    r(0,166,w,58,fade(166,192,'#364063','#171a34','#070d20'));
    r(0,171,w,2,'#bbaa79');
    for(let x=0;x<w;x+=12)r(x,167,.75,4,'#4b4e6c');
    for(let i=0;i<w;i+=4)r(i,174,3,1,'#62708e');
    for(let x=0;x<w;x+=42) {
      r(x,168,25,.5,'#6e6b7a');r(x,172,2,1,'#60505b');
      r(x+2,178,36,4,ink);r(x+3,178,34,.65,'#2c3759');
    }
  }
  function departures(x,y) {
    r(x+2,y-17,3,18,ink);r(x+81,y-17,3,18,ink);
    r(x,y,86,34,ink);r(x+1,y,84,1,'#5580a0');
    r(x+2,y+2,82,7,'#12408c');
    text('Abfahrt',x+5,y+7,5.5,'#bddbff');
    for(let i=0;i<4;i++) {
      const Y=y+11+i*5;
      r(x+2,Y-1,82,4.75,i%2?'#121a31':'#17234a');
      r(x+19,Y,9,3.4,i===0?'#a4314e':'#265188');
      for(const [start,n] of [[4,6],[20,3],[30,i===0?12:8+rand(10)],[76,3]]){
        for(let k=0;k<n;k++)r(x+start+k*2.25,Y+.4,1.25,1+rand(2),i?'#99b3da':'#ffcb73');
      }
    }
    r(x+2,y+10,82,6,'#11192b');
    text('Schlieren',x+5,y+15,6,'#ffce76');
    text('4',x+76,y+15,6,'#ffffff');
    for(let j=0;j<3;j++)r(x+64+j*4,y+4,2,2,'#cedff8');
  }
  function hall() {
    const w=510;
    r(0,0,w,167,fade(20,167,'#171f48','#475799','#7771a2','#202a4e','#10192e'));
    // Far wall of glass, and side galleries in orange lamplight.
    for(let i=0;i<51;i++) {
      const x=i*10;
      r(x,56,1,81,'#26365e');
      r(x,72,10,rand(35),'#8cfbff10');
      if(i%4===0)r(x-1,63,3,83,'#151937');
    }
    for(let y=60;y<128;y+=11)r(0,y,w,.65,'#335082');
    for(let x=0;x<w;x+=26) {
      r(x,121,23,43,'#1b1f38');
      r(x+1,122,21,12,'#66405a');
      for(let i=2;i<20;i+=3)r(x+i,124,2,9,swatch(warm));
      r(x,137,23,25,'#14172a');
      r(x+2,139,19,3,'#a45350');
      r(x+3,146,14,14,'#25324b');
      r(x+5,146,1,14,'#8b5471');
      r(x+2,153,19,1,ink);
    }
    r(0,133,w,34,fade(133,167,'#21326324','#091128c9'));
    r(0,115,w,6,ink);r(0,116,w,1,'#ac7483');r(0,119,w,.65,'#f4a671');
    for(let i=0;i<17;i++){
      const x=i*30;
      r(x,75,4,43,steel);
      path(ink,1.2,x,89,x+30,115,x+30,89,x,115);
      r(x,115,1,51,ink);
      bloom(x,121,18,'#ff9e4c','6d');
    }
    girder(0,88,w,8);
    vault(226,106,211,94);
    r(0,104,w,5,ink);r(0,104,w,.75,'#778baf');
    for(let i=0;i<9;i++){
      const x=27+53*i;
      r(x,82,1,24,ink);r(x-7,87,15,1,ink);
      tube(x-14,108,28,i%3===0);
    }
    // Cut through the roof trusses in the near plane.
    girder(0,39,w,10);
    for(const x of [7,192,364,492]) column(x,49);
    for(const x of [41,119,211,286,381,445])tube(x,51,38);
    departures(239,71);
    for(const x of [52,381]) {
      r(x,133,24,34,ink);r(x+1,135,22,31,steel);
      r(x+4,138,15,13,'#72a7c5');r(x+5,140,13,3,'#284373');
      r(x+5,145,10,2,'#435a8a');r(x+4,155,15,2,ink);
      r(x+1,132,22,4,'#bb3849');r(x+3,132,5,2,'#efdfe5');
    }
    platform(w);
    nameboard(22,65,'Zürich HB',112);
    r(w-9,0,9,168,ink);r(w-3,0,1,168,'#60546c');
  }
  function shelter(label,last) {
    const w=540;
    // The open platform leaves the sky and the hills visible.
    r(0,34,w,18,fade(34,52,'#54749a','#171b37','#283456'));
    r(0,35,w,1,'#abb8ca');r(0,40,w,3,'#0d1228');
    girder(0,52,w,7);
    for(let i=0;i<5;i++)column(i*120+23,60);
    r(0,119,w,48,'#2540645a');r(0,117,w,2,'#24385c');
    for(let x=0;x<w;x+=20){
      r(x,119,1,48,ink);r(x+1,119,.7,47,'#9ab4da');
      path('#c1eeff22',2,x+9,120,x+1,151);
    }
    for(let i=0;i<9;i++)tube(31+i*58,60,39,last&&i%3===0);
    for(let x=35;x<530;x+=120) {
      r(x,147,56,12,ink);r(x,147,56,1,'#7185a2');
      r(x+6,159,3,8,ink);r(x+50,159,3,8,ink);
      r(x,156,56,3,'#382642');r(x,156,56,1,'#ad837b');
    }
    for(let x=18;x<540;x+=120)r(x,166,17,2,'#8ba2c1');
    platform(w);nameboard(last?108:178,69,label,last?106:175);
    if(last) {
      r(360,67,64,16,ink);r(361,68,62,14,'#153574');
      text('Ausgang',365,78,8,'#e9f4ff');
      path('#eefaff',1.4,406,75,418,75,414,71);
      path('#eefaff',1.4,414,79,418,75);
      r(368,58,1,9,ink);r(417,58,1,9,ink);
    }
  }
  function lineSide(){
    // Repeating catenary bay. The support is kept behind the combat layer.
    const x=218;
    path('#0a142bd9',.9,0,56,71,59,142,58,x,53,310,56,360,56,432,56);
    r(0,62,432,.7,'#0d1533cc');
    for(let i=0;i<432;i+=41)r(i,54,.5,8,'#131938a0');
    r(x,43,5,134,ink);r(x,43,1,134,'#39476e');r(x+3,43,.5,134,'#54516e');
    r(x-30,50,36,2,ink);path(ink,1,x-30,50,x,65);
    path(ink,1,x+3,59,x+17,45,x+39,45);
    for(let i=0;i<4;i++)r(x-26+i*2,48,1,5,'#527393');
    r(x-7,91,19,38,ink);r(x-8,91,17,38,'#35415e');r(x-7,92,15,36,'#101628');
    // Reserve red for the overhead hazards that players must dodge.
    for(let i=0;i<3;i++)orb(x+.5,99+i*11,3.4,i?'#272740':'#29b993');
    orb(x+.5,99,1.5,'#ceffe7');bloom(x+.5,99,16,'#19eebb','88');
    r(x-1,130,8,6,'#ad805e');r(x,131,6,2,'#28233c');
    r(82,110,1,59,ink);r(78,109,9,2,'#ffda94');
    bloom(82,111,21,'#ff8829');
    r(0,170,432,4,ink);r(0,170,432,.5,'#5a698c');
  }
  function build(){
    built={
      night:paint(W,H,()=>sky(true)), dawn:paint(W,H,()=>sky(false)),
      moon:paint(96,96,()=>{
        bloom(48,48,48,'#91bcff','90');orb(48,48,10,'#f8e6d0');
        for(let i=0;i<11;i++)orb(43+rand(10),43+rand(10),rand(2)+1,'#cd92b328');
      }),
      clouds:paint(600,85,clouds,32),hills:paint(648,99,hills,57),
      skyline:paint(1250,110,panorama,44),bank:paint(2096,130,middle,94),
      gantry:paint(432,147,lineSide,35),
      hb:paint(510,224,hall),
      altstetten:paint(540,192,()=>shelter('Zürich Altstetten',false),32),
      schlieren:paint(540,192,()=>shelter('Schlieren',true),32)
    };
  }
  function stamp(a,x=0,y=a.top) {
    if(x>=W || x<=-a.w) return;
    ctx.drawImage(a.tile,Math.round(x*2)/2,y,a.w,a.h);
  }
  function draw({distance=0,rolling=distance,t=0,progress=distance/5200}) {
    if(!built) build();
    const d=Math.max(0,Math.min(distance,5200));
    const p=Math.max(0,Math.min(1,(progress-.26)/.74));
    const a=built;
    ctx.save();
    stamp(a.night);
    ctx.globalAlpha=p; stamp(a.dawn);ctx.globalAlpha=1-p*.8;
    stamp(a.moon,213-d*.03,23+Math.round(p*19));
    ctx.globalAlpha=1;
    stamp(a.clouds,-d*.028-Math.min(56,t*.25));
    stamp(a.hills,-d*.046);
    stamp(a.skyline,-d*.16);
    stamp(a.bank,-d*.317);
    const shift=d*.78;
    // Wires keep passing even during an extended ticket check.
    const catenary=-(rolling*.78%432);
    stamp(a.gantry,catenary);stamp(a.gantry,catenary+432);
    stamp(a.hb,-shift);
    stamp(a.altstetten,2500*.78-shift-157);
    stamp(a.schlieren,5200*.78-shift-86);
    ctx.restore();
  }
  return {draw};
})();
