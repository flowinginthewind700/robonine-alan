// Qianlong D01 folding interactive viewer — procedural raw-WebGL renderer.
// Extracted from the delivered single-file page (reference/qianlong-d01-v2.html);
// UI strings live in strings.js, picked from <html lang>.
import { STRINGS } from './strings.js';
const pageLang = document.documentElement.lang.slice(0, 2);
const T = STRINGS[pageLang === 'ru' ? 'ru' : pageLang === 'zh' ? 'zh' : 'en'];

const PI=Math.PI, rad=PI/180, S=Math.sin,C=Math.cos,sign=Math.sign, pow=(a,p)=>sign(a)*Math.abs(a)**p;
const white='#f1eee8', porcelain='#dfded9', metal='#545961', dark='#292c33', black='#15171c', glass='#101520', gold='#dd7929', led='#ffb042', silver='#8a8c8e';
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,n)=>a.map(v=>v*n),cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d],unit=a=>mul(a,1/(Math.hypot(...a)||1));
let pieces=[],part,stack=[],pose=p=>p,lights=[];
function group(x,y,z,rx,ry,rz,fn){
 let prev=pose, a=C(rx),b=S(rx),c=C(ry),d=S(ry),e=C(rz),f=S(rz);
 pose=([u,v,w])=>{let i=u*e-v*f,j=u*f+v*e,k=w*a+j*b;return prev([x+i*c+k*d,y+j*a-w*b,z+k*c-i*d])};
 fn();pose=prev
}
function loft(col,profile,p=.55,n=40){
 if(fast)return;let rings=profile.map(([y,w,d,x=0,z=0])=>Array.from({length:n},(_,i)=>{let t=2*PI*i/n;return pose([x+w*.5*pow(C(t),p),y,z+d*.5*pow(S(t),p)])}));
 let vs=[],ns=[],idx=[];
 for(let j=0;j<rings.length;j++)for(let i=0;i<n;i++){
  let line=rings[j],v=line[i],v0=line[(i+n-1)%n],v1=line[(i+1)%n];
  let dt=add(unit(sub(v,v0)),unit(sub(v1,v)));
  let dy=[0,0,0];
  if(j)dy=add(dy,unit(sub(v,rings[j-1][i])));
  if(j+1<rings.length)dy=add(dy,unit(sub(rings[j+1][i],v)));
  vs.push(...v);ns.push(...unit(cross(dy,dt)));
  if(j){let k=j*n+i,l=j*n+(i+1)%n;idx.push(k-n,k,l,l,l-n,k-n)}
 }
 for(let j of [0,rings.length-1]){
  let start=vs.length/3,normal=unit(sub(pose([0,j?1:-1,0]),pose([0,0,0])));
  for(let v of rings[j]){vs.push(...v);ns.push(...normal)}
  for(let i=1;i<n-1;i++)idx.push(start,start+i+(j?1:0),start+i+(j?0:1))
 }
 pieces.push({part,key,col,vs,ns,idx})
}
function shell(col,x,y,z,w,h,d,r=3,p=.4,n=40){
 r=Math.min(r,h*.48,d*.45,w*.45);
 group(x,y,z,0,0,0,()=>loft(col,[[-h/2,w-2*r,d-2*r],[-h/2+.28*r,w-.56*r,d-.56*r],[-h/2+r,w,d],[h/2-r,w,d],[h/2-.28*r,w-.56*r,d-.56*r],[h/2,w-2*r,d-2*r]],p,n))
}
function disc(col,x,y,z,d,h,axis='y',r=2){group(x,y,z,axis==='z'?PI/2:0,0,axis==='x'?PI/2:0,()=>shell(col,0,0,0,d,h,d,r,1,d<20?12:36))}
function bolt(x,y,z,axis='x'){disc(dark,x,y,z,7,2,axis,.5)}
function bearing(x,y,z,w,d){
 disc(dark,x,y,z,d,w,'x',6)
 for(let s of [-1,1]){
  disc(black,x+s*w/2,y,z,d*.90,9,'x',3)
  disc(gold,x+s*(w/2+5),y,z,d*.78,4,'x',1)
  disc('#36383c',x+s*(w/2+9),y,z,d*.737,7,'x',3)
  disc(dark,x+s*(w/2+12),y,z,d*.64,2,'x',1)
 }
}
let frames={},key='',fast=false;
function rigid(id,x,y,z,rx,ry,rz,fn){
 group(x,y,z,rx,ry,rz,()=>{
  let parent=key,save=pose;key=id;
  let t=pose([0,0,0]),R=[[1,0,0],[0,1,0],[0,0,1]].flatMap(e=>sub(pose(e),t));
  if(parent){
   let f=frames[parent],v=f.R;
   let turn=([a,b,c])=>[0,1,2].map(i=>v[i]*a+v[3+i]*b+v[6+i]*c);
   t=add(f.t,turn(t));R=[0,3,6].flatMap(i=>turn(R.slice(i,i+3)))
  }
  frames[id]={t,R,part};pose=p=>p;fn();pose=save;key=parent
 })
}
function ring(col,x,y,z,ri,ro,width){
 if(fast)return;
 let vs=[],ns=[],idx=[],n=48;
 let profile=[[ri,-width/2],[ro,-width/2],[ro,width/2],[ri,width/2]];
 for(let j=0;j<4;j++){
  let start=vs.length/3;
  for(let i=0;i<n;i++){
   let a=2*PI*i/n;
   for(let [r,h] of [profile[j],profile[(j+1)%4]]){
    let v=pose([x+h,y+r*C(a),z+r*S(a)]);
    let normal=[[-1,0,0],[0,C(a),S(a)],[1,0,0],[0,-C(a),-S(a)]][j];
    vs.push(...v);ns.push(...sub(pose(normal),pose([0,0,0])))
   }
   let b=start+i*2,c=start+((i+1)%n)*2;
   idx.push(b,c,b+1,b+1,c,c+1)
  }
 }
 pieces.push({part,key,col,vs,ns,idx})
}
function pin(width,y){
 ring(metal,0,y,0,15,22,width)
 for(let s of [-1,1]){
  ring(gold,s*(width/2-3),y,0,15,31,6)
  ring(black,s*(width/2+1.5),y,0,15,24,3)
 }
}
function eye(x,y,w,R){
 ring(dark,x,y,0,24,R,w);
 let s=sign(x);
 if(s){
  ring(black,x+s*(w/2+1),y,0,24,R-4,2)
  ring(gold,x+s*(w/2+2.5),y,0,R-9,R-5,1.5)
  for(let a of [0,PI/2,PI,1.5*PI])disc(metal,x+s*(w/2+2.5),y+(R-14)*C(a),(R-14)*S(a),5,1.5,'x',.2)
 }
}
function minArm(h){return Math.max(0,Math.min(54,(1437-h)/5))}
function model(height=1600,reach=14,split=0,tool=0,travel=0,preview=false){
 fast=preview;frames={};if(!fast)pieces=[];let gap=split/100;
 reach=Math.max(reach,minArm(height));
 part=0;
 for(let s of [-1,1])for(let t of [-1,1])rigid('Wheel '+s+' '+t,s*274,70,t*221,travel/70,0,0,()=>{
  disc(black,0,0,0,140,75,'x',10)
  disc(metal,37*s,0,0,108,8,'x',3)
  disc(dark,42*s,0,0,95,6,'x',2)
  disc(black,46*s,0,0,54,3,'x',1)
  for(let i=0;i<6;i++)bolt(48*s,36*S(i*PI/3),36*C(i*PI/3))
  shell(gold,48*s,0,39,3,10,21,1)
  for(let i=0;i<20;i++)group(0,0,0,i*PI/10,0,0,()=>shell('#323337',0,67.8,0,56,4,7,1,.45,12))
 })
 part=1
 rigid('Chassis',0,gap*120,0,0,0,0,()=>{
  shell(black,0,95,0,446,120,646,14,.31)
  for(let s of [-1,1]){
   shell(dark,0,115,s*324,580,94,52,10,.34)
   shell(metal,0,82,s*324,584,19,55,5,.32)
   for(let t of [-1,1])disc(metal,230*s,70,t*221,40,15,'x')
  }
  shell(dark,0,106,0,594,104,264,10,.3);
  shell(black,0,151,0,602,10,694,4,.34)
  loft(white,[[155,593,697],[161,610,710],[195,610,710],[208,598,698],[231,555,648],[239,530,625],[241,510,610]],.33,72)
  shell(metal,0,241,0,409,4,492,1,.35)
  shell(porcelain,0,244,0,405,5,488,1,.35)
  shell(black,0,183,354,265,38,14,5,.42)
  shell(glass,0,183,362,202,29,6,2,.42)
  shell(dark,0,183,365,78,24,5,2)
  disc(glass,0,183,369,20,5,'z')
  for(let s of [-1,1]){
   group(s*202,183,348,0,s*.18,0,()=>{
    shell(dark,0,0,0,102,14,8,3);shell(led,0,0,4,96,7,5,2)
   })
   for(let t of [-1,1])bolt(s*166,247,t*197,'y')
   for(let i=-4;i<=4;i++)shell(metal,297*s,110,i*17,4,43,6,1)
   shell(dark,s*183,178,-348,87,14,10,3)
  }
  disc(dark,0,253,-70,310,14);disc(gold,0,261,-70,281,3);disc(metal,0,268,-70,265,11)
  shell(dark,0,301,-70,144,62,96,6)
  ring(metal,0,364,-70,24,53,156)
 })
 let hub=364+gap*265,L=352,theta=Math.acos((height-364-659)/(2*L)),rise=L*C(theta),push=L*S(theta),mid=hub+rise,top=mid+rise+gap*135;
 part=2
 for(let s of [-1,1])rigid('Fork '+s,s*(115+gap*85),hub,-70,theta,0,0,()=>{
  for(let y of [0,L]){
   ring(dark,0,y,0,24,55,50)
   ring(black,s*26,y,0,24,50,2)
   ring(gold,s*27.5,y,0,44,48,1.5)
   for(let j=0;j<6;j++)disc(silver,s*28,y+38*C(j*PI/3),38*S(j*PI/3),5,2,'x',.5)
  }
  shell('#454b52',0,L/2,0,48,L-74,80,6,.46)
  shell(porcelain,s*23,L/2,0,6,L-119,63,2.8,.4)
  shell(metal,s*26,L/2,0,3,L-152,15,1)
  for(let y of [75,L-75])bolt(s*27,y,0)
 })
 part=3
 rigid('Tongue',0,mid+135*gap,push-70,-theta,0,0,()=>{
  for(let y of [0,L])ring(metal,0,y,0,24,49,136)
  shell(white,0,L/2,0,126,L-68,82,9,.44)
  for(let s of [-1,1]){
   shell(porcelain,0,L/2,s*41,90,L-111,6,2)
   shell(dark,0,L/2,s*45,28,L-145,4,1)
   shell(gold,0,L/2,s*47,6,L-168,2,1)
   for(let y of [69,L-69])bolt(s*63,y,0)
  }
 })
 part=8
 rigid('Base axle',-gap*325,hub,-70,0,0,0,()=>pin(302,0))
 rigid('Elbow axle',gap*325,mid,push-70,0,0,0,()=>pin(302,0))
 rigid('Upper axle',-gap*325,top,-70,0,0,0,()=>pin(260,0))
 let body=top+145*gap;
 part=4
 rigid('Cabin',0,body,-70,0,0,0,()=>{
  for(let s of [-1,1]){
   eye(97*s,0,38,50);
   shell(dark,97*s,55,0,38,53,80,4)
  }
  shell(metal,0,81,0,230,18,101,5)
  loft(white,[[78,191,148],[86,215,169],[123,248,197],[265,401,243],[323,432,253],[359,414,237],[386,347,209],[397,270,190],[400,220,169]],.62,56)
  loft(dark,[[105,30,9,0,92],[121,43,17,0,97],[264,60,21,0,118],[321,69,21,0,124],[359,85,23,0,113],[386,98,23,0,99],[398,100,23,0,85]],.4)
  group(0,242,125,.155,0,0,()=>shell(led,0,0,0,7,98,7,3))
  for(let s of [-1,1]){
   for(let j=0;j<3;j++)group(s*(116+j*23),141+j*42,0,0,0,-s*.5,()=>shell(gold,0,0,0,12,54,63,5))
   bolt(s*76,140,94,'z')
  }
  for(let j=0;j<5;j++)shell(j===4?gold:metal,0,216+22*j,-116-j*2,148,11,16,4)
  disc(black,0,403,0,152,30);disc(metal,0,429,0,108,36);disc(dark,0,454,0,98,22)
 })
 part=5
 rigid("Sensors",0,body+460+gap*160,-70,0,0,0,()=>{
  loft(white,[[0,149,143],[8,215,198],[25,284,218],[34,284,206],[45,280,193],[90,282,189],[115,286,189],[124,227,153]],.68,56)
  loft(glass,[[24,281,214,0,14],[32,303,234,0,12],[86,313,239,0,12],[99,307,233,0,12]],.61,56)
  loft(white,[[96,308,239,0,12],[106,302,231,0,12],[124,255,186,0,15],[133,192,149,0,10]],.67)
  for(let s of [-1,1]){
   group(63*s,58,127,0,s*.13,0,()=>{
    disc(black,0,0,0,45,15,'z');disc(metal,0,0,8,34,5,'z')
    disc(black,0,0,12,29,5,'z');disc('#1d3549',0,0,15,20,4,'z');disc(silver,-4,4,18,5,1,'z')
    group(s*14,26,3,0,s*.043,s*.20,()=>shell(led,0,0,0,70,6,9,2))
   })
   group(s*77,115,0,0,0,0,()=>{
    loft(white,[[0,46,120],[18,38,96,5*s,-13],[47,29,76,15*s,-49],[72,24,73,24*s,-110],[83,13,44,31*s,-160],[84,6,10,33*s,-175]],.7,24)
    loft(gold,[[9,39,17,3*s,-61],[41,29,18,14*s,-84],[67,23,16,24*s,-142],[80,9,7,31*s,-179]],.8,20)
   })
  }
  for(let j=0;j<3;j++)group(0,21+j*31,-106,-.22,0,0,()=>shell(porcelain,0,0,0,175+j*23,23,98,10,.7))
 })
 for(let s of [-1,1]){
  part=s===1?6:7
  rigid("Shoulder "+s,s*(264+gap*215),body+304,-70,0,0,0,()=>{
   bearing(0,0,0,125,139)
   loft(white,[[34,124,123],[46,129,119],[63,121,96],[75,98,68],[80,64,35]],.71)
   disc(dark,-s*62,0,0,112,41,'x',5)
   disc(black,0,0,35,110,68,'z',7);disc(gold,0,0,71,96,6,'z');disc(dark,0,0,76,91,9,'z',4)
   rigid("Bicep "+s,0,0,0,(13-reach*.42)*rad,0,s*.095,()=>{
    loft(white,[[-244,80,86],[-217,98,104],[-91,118,110],[-64,110,98],[-53,81,73]],.63)
    disc(black,0,-226,0,97,30)
    for(let j of [-98,-201])bolt(s*(j===-98?58:50),j,0)
    rigid("Forearm "+s,0,-266,0,-(33+reach*.59)*rad,0,-s*.19,()=>{
     bearing(0,0,0,111,105)
     loft(white,[[-238,73,73],[-228,87,84],[-169,92,89],[-83,115,105],[-52,107,95],[-35,89,81]],.74)
     disc(metal,0,-238,0,83,17);disc(gold,0,-249,0,76,6);disc(black,0,-259,0,74,15)
     rigid("End "+s,0,-266-gap*70,0,.1,0,0,()=>{
      if(tool===1){
       shell(dark,0,-31,0,67,61,119,8)
       for(let k of [-1,1]){shell(metal,0,-94,k*47,43,82,19,4);shell(black,0,-112,k*35,37,42,8,2)}
      }else{
       shell(dark,0,-40,0,46,85,91,15,.63);shell(white,s*19,-36,0,33,77,92,12,.63)
       for(let j=0;j<4;j++)group(0,-77,(j-1.5)*21,0,0,-s*.08,()=>{
        for(let f=0;f<3;f++){
         let len=[22,28,29,25][j]-f*4,a=-s*(f*.4+.1);
         let y=0,x=0;for(let k=0;k<f;k++){let d=len+(f-k)*4;x+=d*S(-s*(k*.4+.1));y-=d*C(k*.4+.1)}
         group(x,y,0,0,0,a,()=>{disc(black,0,0,0,16,17,'z');shell(f===2?black:metal,0,-len/2,0,17,len,16,4,.7,12)})
        }
       })
       group(-s*19,-30,33,-.68,0,-s*.5,()=>{shell(metal,0,-20,0,25,50,25,8);group(0,-39,0,1,0,0,()=>shell(black,0,-19,0,24,45,23,8))})
      }
     })
    })
   })
  })
 }
 return fast?frames:pieces
}
const $=id=>document.getElementById(id),cv=$('stage'),ctx=cv.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});
$('photo').onclick=()=>$('gallery').showModal();$('gallery').onclick=()=>$('gallery').close();
const labels=T.parts;
$('parts').innerHTML=labels.map((s,i)=>'<label><input type="checkbox" checked id="p'+i+'">'+s+'</label>').join('');
if(!ctx){let pic=$('render').cloneNode();pic.id='cover';cv.after(pic);$('reset').parentElement.textContent=T.noWebgl;document.querySelectorAll('article,nav,#spin').forEach(x=>x.style.display='none')}
else {try{init(ctx)}catch(err){let pic=$('render').cloneNode();pic.id='cover';cv.after(pic);document.querySelectorAll('article,nav,#spin').forEach(x=>x.style.display='none');$('reset').parentElement.textContent=T.initFail;}}
function init(g){
const prog=g.createProgram();
function shader(type,src){let sh=g.createShader(type);g.shaderSource(sh,src);g.compileShader(sh);if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh));g.attachShader(prog,sh)}
shader(g.VERTEX_SHADER,`attribute vec3 pos,nor,tint;
uniform vec3 right,up,eye,offset;
uniform vec2 scale;uniform mat3 rot;uniform vec3 base;
varying vec3 n,c,world;
void main(){world=rot*pos+base;vec3 v=world-offset;n=rot*nor;c=tint;gl_Position=vec4(dot(right,v)*scale.x,dot(up,v)*scale.y,-dot(eye,v)/5000.,1.);}`);
shader(g.FRAGMENT_SHADER,`precision highp float;
varying vec3 n,c,world;
uniform vec3 eye,right,up;
uniform float road;
void main(){
 if(c.r<0.){
  vec2 w=vec2(world.x,world.z-road)/vec2(406.,465.);
  float a=0.32*exp(-dot(w,w)*1.28)+0.40*(1.-smoothstep(.59,.92,length(w)));
  float stripe=1.-smoothstep(2.,5.,abs(mod(world.z+125.,250.)-125.));
  a+=.13*stripe*(1.-smoothstep(400.,650.,abs(world.x)))*(1.-smoothstep(680.,1000.,abs(world.z)));
  gl_FragColor=vec4(.15,.15,.15,a*smoothstep(0.,.16,eye.y));return;
 }
 vec3 N=normalize(n),V=normalize(eye),L=normalize(vec3(-.46,.81,.56));
 float nl=dot(N,L), nv=clamp(dot(N,V),0.,1.);
 float m=1.-smoothstep(.52,.84,c.r);
 vec3 R=reflect(-V,N);
 float rim=pow(1.-nv,3.);
 float soft=pow(max(dot(R,normalize(vec3(.38,.88,-.24))),0.),10.);
 float strip=pow(max(dot(R,normalize(-right+.4*up+.2*V)),0.),17.);
 float spec=pow(max(dot(R,L),0.),28.);
 float ao=mix(.67,1.,smoothstep(0.,150.,world.y));
 float f=.73+.14*N.y+.24*max(nl,0.)+.07*max(dot(N,vec3(.9,.3,-.3)),0.);
 vec3 rgb=c*f*ao+vec3(.91,.96,1.)*((.09+.18*m)*soft+(.07+.13*m)*strip+(.13+.12*m)*spec+(.13+.14*m)*rim);
 if(c.r>.99&&c.b<.35)rgb=vec3(1.,.68,.19)+vec3(.06);
 gl_FragColor=vec4(rgb,1.);
}`);
g.linkProgram(prog);if(!g.getProgramParameter(prog,g.LINK_STATUS))throw Error(g.getProgramInfoLog(prog));g.useProgram(prog);
let buf=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,buf);
['pos','nor','tint'].forEach((s,i)=>{let a=g.getAttribLocation(prog,s);g.enableVertexAttribArray(a);g.vertexAttribPointer(a,3,g.FLOAT,false,36,i*12)});
let U=s=>g.getUniformLocation(prog,s),u=['right','up','eye','offset','scale'].map(U);
g.enable(g.DEPTH_TEST);g.clearColor(0,0,0,0);g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);
let count=0,zoom=1,yaw=-.61,pitch=.195,ox=0,oy=0,tool=0,spinning=false,dirty=true,redo=true,prev=0;
let spans=[],rot=U('rot'),base=U('base'),road=U('road'),cut=0,goal=null,moving=false,elapsed=0,travel=0,installed=-1;
function upload(){
 let list=pieces;spans=[];
 let ar=new Float32Array(54+list.reduce((t,p)=>t+p.idx.length*9,0)),k=0;
 for(let [x,z] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){ar.set([x*1050,-1,z*1050,0,1,0,-1,0,0],k);k+=9}
 for(let p of list){
  if(!spans.length||spans[spans.length-1].key!==p.key)spans.push({key:p.key,part:p.part,start:k/9,size:0});
  spans[spans.length-1].size+=p.idx.length;
  let [r,b,c]=p.col.slice(1).match(/../g).map(t=>parseInt(t,16)/255),v=p.vs,n=p.ns;
  for(let j of p.idx){let i=3*j;ar[k++]=v[i];ar[k++]=v[i+1];ar[k++]=v[i+2];ar[k++]=n[i];ar[k++]=n[i+1];ar[k++]=n[i+2];ar[k++]=r;ar[k++]=b;ar[k++]=c}
 }
 g.bufferData(g.ARRAY_BUFFER,ar,g.DYNAMIC_DRAW);count=k/9
}
function select(id,j){Array.from($(id).children).forEach((el,i)=>el.classList.toggle('sel',i===j))}
function frame(now){
 let dt=Math.min(60,now-prev);prev=now;
 if(goal){
  goal.t+=dt;
  let f=Math.min(1,goal.t/goal.duration);
  $('lift').value=Math.round(goal.from+(goal.to-goal.from)*(.5-.5*C(f*PI)));
  if(f>=1)stopFold();dirty=true
 }
 if(moving){
  elapsed+=dt;travel=430*(.5-.5*C(2*PI*Math.min(1,elapsed/4000)));dirty=true;
  if(elapsed>=4000)stopDrive()
 }
 if(spinning){yaw+=dt*.0004;dirty=true}
 if(dirty){
  let H=+$('lift').value,A=+$('arm').value,E=+$('explode').value;
  if(installed!==tool){model(1600,14,0,tool);upload();installed=tool}
  let F=model(H,A,E,tool,travel,true);
  let armMin=minArm(H);
  $('h').value=H+' mm';$('a').value=(armMin>0?T.linked:'')+Math.round(Math.max(A,armMin)/68*100)+'%';$('e').value=E+'%';
  $('angle').textContent=T.angle+(2*Math.asin((H-1023)/704)/rad).toFixed(1)+'°';
  select('assembly',E===0?0:E===100?1:-1);
  $('caption').textContent=moving?T.captionDrive.replace('{n}',Math.round(travel)):E?T.captionExplode:cut===2?T.captionCut:T.captionDefault;
  let w=cv.clientWidth,h=cv.clientHeight,ratio=Math.min(2,devicePixelRatio);
  if(cv.width!==Math.round(w*ratio)||cv.height!==Math.round(h*ratio)){cv.width=Math.round(w*ratio);cv.height=Math.round(h*ratio)}
  let right=[C(yaw),0,-S(yaw)],up=[-S(yaw)*S(pitch),C(pitch),-C(yaw)*S(pitch)],eye=[S(yaw)*C(pitch),S(pitch),C(yaw)*C(pitch)];
  let height=H+E*7.05,s=zoom*Math.min((h-(w<620?117:108))/(height+160),(w-26)/(1090+E*3.8));
  let center=[0,height*.5,25];if(pitch>1.45)center[2]=90;
  if(cut){
   center=[0,364+(H-1023)/2+E*3.1,78];s=zoom*Math.min((h-126)/(H-1023+290+E*4),(w-32)/(775+E*4))
  }
  if(moving){s*=.9;center[2]=215}
  let offset=add(center,add(mul(right,-ox/s),mul(up,(oy+(w<620?8:-12))/s)));
  g.viewport(0,0,cv.width,cv.height);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
  [right,up,eye,offset].forEach((v,i)=>g.uniform3fv(u[i],v));g.uniform2f(u[4],2*s/w,2*s/h);
  g.uniform1f(road,travel);
  g.uniformMatrix3fv(rot,false,[1,0,0,0,1,0,0,0,1]);g.uniform3fv(base,[0,0,0]);
  g.depthMask(false);if($('p0').checked&&!cut)g.drawArrays(g.TRIANGLES,0,6);g.depthMask(true);
  for(let b of spans){
   if(!$('p'+b.part).checked || (cut&&[0,5,6,7].includes(b.part)) || (cut===2&&b.key==='Fork '+(S(yaw)>0?1:-1)))continue;
   let f=F[b.key];g.uniformMatrix3fv(rot,false,f.R);g.uniform3fv(base,[f.t[0],f.t[1],f.t[2]+travel]);g.drawArrays(g.TRIANGLES,b.start,b.size)
  }
  dirty=false
 }
 requestAnimationFrame(frame)
}
function spin(on){spinning=on;$('spin').classList.toggle('sel',on);$('spin').textContent=on?T.spinStop:T.spinStart;if(on)select('views',-1)}
function view(i){spin(false);select('views',i);yaw=[-.61,0,-PI/2,0,PI][i];pitch=[.195,0,0,PI/2,0][i];zoom=i===3?1.15:1;ox=oy=0;dirty=true}
function pair(id,fn){Array.from($(id).children).forEach((b,i)=>b.onclick=()=>{select(id,i);fn(i);dirty=redo=true})}
function stopFold(){goal=null;select('motion',-1)}
function stopDrive(){moving=false;elapsed=travel=0;$('drive').textContent=T.drive;select('motion',-1);dirty=true}
function sectionMode(i){cut=i;select('cut',i);view(i===2?2:0);if(i===1){yaw=-.81;pitch=.24}dirty=true}
function foldTo(to){
 if(goal&&goal.to===to){stopFold();return}
 stopDrive();$('explode').value=0;
 let from=+$('lift').value;
 goal={t:0,from,to,duration:Math.max(400,Math.abs(to-from)*5.55)};
 select('motion',to===1167?0:1);select('poses',-1);dirty=true
}
$('fold').onclick=()=>foldTo(1167);$('rise').onclick=()=>foldTo(1600);
$('drive').onclick=()=>{
 if(moving){stopDrive();return}
 stopFold();sectionMode(0);$('show').click();$('explode').value=0;moving=true;elapsed=0;travel=0;yaw=-1.18;pitch=.21;
 select('motion',2);$('drive').textContent=T.stop
};
pair('cut',i=>{stopDrive();sectionMode(i)});
function poseSet(i){stopDrive();stopFold();$('explode').value=0;$('arm').min=0;$('lift').value=[1600,1550,1167][i];$('arm').value=[14,68,54][i];select('poses',i)}
pair('views',view);pair('poses',poseSet);pair('tools',i=>tool=i);pair('assembly',i=>{stopFold();stopDrive();$('explode').value=i*100});
$('spin').onclick=()=>spin(!spinning);
$('show').onclick=()=>{labels.forEach((_,i)=>$('p'+i).checked=true);dirty=redo=true};
$('reset').onclick=()=>{sectionMode(0);poseSet(0);tool=0;select('tools',0);$('explode').value=0;$('show').click()};
document.querySelectorAll('input').forEach(x=>x.oninput=()=>{if(['lift','explode'].includes(x.id)){stopFold();stopDrive()}if(['lift','arm'].includes(x.id))select('poses',-1);dirty=redo=true});
let pts=new Map(),dist=()=>{let [a,b]=[...pts.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
cv.oncontextmenu=e=>e.preventDefault();
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,e);spin(false)};
cv.onlostpointercapture=cv.onpointercancel=cv.onpointerup=e=>pts.delete(e.pointerId);
cv.onpointermove=e=>{let p=pts.get(e.pointerId);if(!p)return;let dx=e.x-p.x,dy=e.y-p.y;
 if(pts.size===2){let before=dist();pts.set(e.pointerId,e);zoom=Math.max(.45,Math.min(5,zoom*dist()/Math.max(1,before)));ox+=dx/2;oy+=dy/2}
 else if(e.buttons===2||e.shiftKey){ox+=dx;oy+=dy}
 else{yaw-=dx*.009;pitch=Math.min(PI/2,Math.max(-1.4,pitch+dy*.009));select('views',-1)}
 pts.set(e.pointerId,e);dirty=true};
cv.onwheel=e=>{e.preventDefault();zoom=Math.max(.45,Math.min(5,zoom*Math.exp(-e.deltaY*.0015)));dirty=true};
cv.ondblclick=()=>view(0);new ResizeObserver(()=>dirty=true).observe(cv);requestAnimationFrame(frame)
}
