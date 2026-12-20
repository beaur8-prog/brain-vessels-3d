'use strict';
// From the site root run node scripts/fit-vessels.cjs [--check].
// Rebuild the original paths from the trusted local atlas. Work on their
// shared samples as a graph; labels, forks and tributaries use the same fit.
const fs=require('node:fs'),vm=require('node:vm');
const filename='atlas/index.html',html=fs.readFileSync(filename,'utf8');
const data=html.match(/<script id="anatomy" type="application\/json">([\s\S]+?)<\/script>/)[1];
const marker=/\/\*baked25\*\/[\s\S]*?\/\*end25\*\//;
const shell=html.slice(html.indexOf("'use strict';"),html.indexOf('function canSee(')).replace(/const main=document\.querySelector[\s\S]*?(?=let englishOnly=false;)/,'').replace(marker,"[],''");
const makeElement=()=>({getContext(){},append(){},remove(){},textContent:data});
const document={getElementById:makeElement,createElement:makeElement};
const {ps,A}=vm.runInNewContext(shell+"\nmakeMesh();fitDiagram();({ps:paths.map(p=>({...p,v:!!D[p.id].v})),A:codes.map(k=>[k,D[k].anchors])})",{document,atob});
const {sqrt,abs,max,min,hypot,floor,ceil,round}=Math,unit=t=>min(1,max(0,t));
const pts=[],sgs=[],points=new Map(),joints=new Map(),adj=new Map();
const key=(v,q)=>(v?1:0)+'/'+q.slice(0,3).map(x=>Math.round(x*1e5)).join();
function pt(p,q){
 let k=key(p.v,q),x=points.get(k);
 if(!x){
  x={i:pts.length,x:q[0],y:q[1],z:q[2],ox:q[0],oy:q[1],oz:q[2],side:p.side,rad:q[3],p,nei:[],parents:[],dx:0,dy:0,dz:0,count:0};
  points.set(k,x);pts.push(x);
 }
 x.rad=max(q[3],x.rad);x.parents.push(p);return x
}
for(let p of ps){
 p.nodes=p.pts.map(q=>pt(p,q));p.len=0;p.lens=[0];
 for(let j=1;j<p.nodes.length;j++){
  let a=p.nodes[j-1],b=p.nodes[j];let l=hypot(b.x-a.x,b.y-a.y,b.z-a.z);
  let r=p.pts[j-1][3],s=p.pts[j][3];
  a.nei.push([b,l]);b.nei.push([a,l]);
  sgs.push({a,b,r,t:s-r,R:max(r,s),p,j,idx:sgs.length});
  p.len+=l;p.lens.push(p.len)
 }
}
const pair=(a,b)=>a<b?a*16384+b:b*16384+a;
for(let x of pts)if(x.parents.length>1){
 for(let p of x.parents)for(let q of x.parents)if(q.key>p.key){
  let k=pair(p.key,q.key);let list=joints.get(k)||[];
  list.push([p.lens[p.nodes.indexOf(x)],q.lens[q.nodes.indexOf(x)],x.rad]);joints.set(k,list)
 }
}
const connected=new Map();
// A shared junction includes its immediate neighbourhood, not just a zero-length point.
function nearJoin(a,b){
 let limit=1.48*(a.R+b.R)+.36;
 if(a.p.v!==b.p.v)return false;
 const id=max(a.idx,b.idx)*100000+min(a.idx,b.idx);
 let r=connected.get(id);if(r!==undefined)return r;
 let steps=0;
 function explore(x,back,len){
  if(x===b.a||x===b.b)return true;
  if(++steps>260)return false;
  for(let [n,l] of x.nei)if(back!==n&&len+l<limit&&explore(n,x,len+l))return true;
  return false
 }
 r=explore(a.a,a.b,0)||explore(a.b,a.a,0);connected.set(id,r);return r
}
function permitted(a,b){
 let p=a.p,q=b.p;if(p===q)return true;
 if(p.v!==q.v)return false;
 const info=joints.get(pair(p.key,q.key));
 if(!info)return nearJoin(a,b);
 let u=p.lens[a.j],v=q.lens[b.j];
 for(let [x,y,r] of info){
  let limit=max(1.55,1.95*r+.4);
  if(p.key>q.key){let t=x;x=y;y=t}
  if(min(abs(u-x),abs(p.lens[a.j-1]-x))<limit&&min(abs(v-y),abs(q.lens[b.j-1]-y))<limit)return true
 }
 return false
}
// Minimize squared distance minus squared sum of affine radii.
// Check all four edges and the interior stationary point on [0,1]^2.
let U,V,D,X,Y,Z,RR;
function test(s,t,margin=0){
 let a=s.a,b=t.a,wx=a.x-b.x,wy=a.y-b.y,wz=a.z-b.z;
 let ux=s.b.x-a.x,uy=s.b.y-a.y,uz=s.b.z-a.z;
 let vx=b.x-t.b.x,vy=b.y-t.b.y,vz=b.z-t.b.z;
 let h=s.r+t.r+margin,i=s.t,j=t.t;
 let A=ux*ux+uy*uy+uz*uz-i*i,B=ux*vx+uy*vy+uz*vz-i*j,C=vx*vx+vy*vy+vz*vz-j*j;
 let E=wx*ux+wy*uy+wz*uz-h*i,F=wx*vx+wy*vy+wz*vz-h*j;
 let best=Infinity;
 function evalUV(x,y){
  let v=x*(A*x+2*E)+y*(2*B*x+C*y+2*F);
  if(v<best){U=x;V=y;best=v}
 }
 evalUV(A>1e-15?unit(-E/A):+(A+2*E<0),0);
 evalUV(A>1e-15?unit(-(E+B)/A):+(A+2*(E+B)<0),1);
 evalUV(0,C>1e-15?unit(-F/C):+(C+2*F<0));
 evalUV(1,C>1e-15?unit(-(F+B)/C):+(C+2*(F+B)<0));
 let det=A*C-B*B;
 if(det>1e-15&&A>0){
  let x=(B*F-E*C)/det,y=(B*E-F*A)/det;
  if(x>0&&x<1&&y>0&&y<1)evalUV(x,y)
 }
 X=wx+U*ux+V*vx;Y=wy+U*uy+V*vy;Z=wz+U*uz+V*vz;
 D=sqrt(X*X+Y*Y+Z*Z);RR=h+U*i+V*j;return RR-D
}
const grid=2.4,seen=new Int32Array(sgs.length);
function scan(pad,cb){
 let index=new Map();seen.fill(-1);
 for(let s of sgs){
  let {a,b,R}=s,r=R+pad/2;
  let x1=min(a.x,b.x)-r,x2=max(a.x,b.x)+r,y1=min(a.y,b.y)-r,y2=max(a.y,b.y)+r,z1=min(a.z,b.z)-r,z2=max(a.z,b.z)+r;
  s.x1=x1;s.x2=x2;s.y1=y1;s.y2=y2;s.z1=z1;s.z2=z2;
  for(let x=floor(x1/grid);x<=floor(x2/grid);x++)for(let y=floor(y1/grid);y<=floor(y2/grid);y++)for(let z=floor(z1/grid);z<=floor(z2/grid);z++){
   let k=(x*128+y)*128+z,arr=index.get(k);
   if(!arr){index.set(k,[s]);continue}
   for(let t of arr){
    if(seen[t.idx]===s.idx)continue;seen[t.idx]=s.idx;
    if(x1>t.x2||x2<t.x1||y1>t.y2||y2<t.y1||z1>t.z2||z2<t.z1||permitted(s,t))continue;
    cb(s,t)
   }
   arr.push(s)
  }
 }
}
function report(details=false){
 let collisions=new Map(),groups={},tot=0;
 scan(0,(s,t)=>{
  let d=test(s,t);
  if(d<=.0000001)return;
  let k=pair(s.p.key,t.p.key),pr=collisions.get(k);
  if(!pr||d>pr.d){
   let a=s.p,b=t.p;if(a.v&&!b.v)[a,b]=[b,a];
   let type=a.id==='ICA'&&b.id==='CS'?'CS':(a.v!==b.v?'AV':a.v?'VV':'AA')+(s.p.fine||t.p.fine?'+':'');
   collisions.set(k,{d,a:a.key,b:b.key,ids:a.id+'-'+b.id,type,point:[s.a.x,s.a.y,s.a.z].map(round),depth:round(d*100)/100,dist:+D.toFixed(3)})
  }tot++
 });
 let c=[...collisions.values()].sort((a,b)=>b.d-a.d);
 for(let a of c)groups[a.type]=(groups[a.type]||0)+1;
 console.log('node/segments',pts.length,sgs.length,'collisions',groups,'total',tot,'max',c[0]?.d);
 for(let type of ['AV','VV','AA','AV+','AA+','VV+']){
  let u=c.filter(a=>a.type===type);
  console.log(type,u.slice(0,details?75:7).map(t=>t.ids+'@'+t.point.join(',')+':'+t.depth).join(' '))
 }
 return c
}

// Fair the sampled curve within each segment. A displaced attachment carries
// all of its tributaries with it. Named junctions and both ends stay pinned.
function fair(){
 const previous=pts.map(p=>[p.x,p.y,p.z]);
 for(let p of ps){
  let nodes=p.nodes;const a=nodes[0],u=previous[a.i];
  if(p.fine){
   for(let j=1;j<nodes.length;j++){
    let q=nodes[j],t=1-.74*j/(nodes.length-1);
    q.x+=(a.x-u[0])*t;q.y+=(a.y-u[1])*t;q.z+=(a.z-u[2])*t
   }
  }
  for(let i=0;i<(p.fine?2:4);i++){
   for(let j=1;j<nodes.length-1;j++){
    let b=nodes[j];
    if(!p.fine&&b.parents.filter(q=>!q.fine).length>1)continue;
    let a=nodes[j-1],c=nodes[j+1];
    for(let k of ['x','y','z'])b['d'+k]=(.5*(a[k]+c[k])-b[k])*(p.fine?.20:.32)
   }
   for(let j=1;j<nodes.length-1;j++){
    let q=nodes[j];q.x+=q.dx;q.y+=q.dy;q.z+=q.dz;q.dx=q.dy=q.dz=0
   }
  }
 }
 for(let q of pts){q.ox=q.x;q.oy=q.y;q.oz=q.z}
}

const major=new Set('ICA ACA MCA PCA PCom ACom A2 M2S M2I BA VA CCA ECA P2'.split(' ')),sinus=new Set('SSS StS TS SigS IJV CS AntICS PostICS SPS IPS Torc ISS'.split(' '));
const exclude=(a,b)=>a.id==='ICA'&&b.id==='CS'||a.id==='CS'&&b.id==='ICA';
const initial=(x)=>{
 let {ox:X,oy:Y,oz:Z,p}=x,side=p.side,s=side||Math.sign(X);
 const bell=(a,b,c,r)=>Math.exp(-((abs(X)-a)**2+(Y-b)**2+(Z-c)**2)/(r*r));
 // Keep the proximal venous tributaries on the deep face of the MCA and
 // the temporal veins above their termination in the transverse sinus.
 function move(u,v,w,k){x.x+=s*u*k;x.y+=v*k;x.z+=w*k}
 if(['SCV','ParV','PreRV','PostRV','RolV','SMCV','TrV','LaV','OccV'].includes(p.id)){
   let u=abs(X)-24,v=Y-28,w=Z+2,dist=hypot(u,v,w)||1;
   move(u,v,w,.88*unit(abs(X)/20)*unit((Y+5)/20)/dist);
 }
 if(p.v){
  move(-.3,3.08,-1.75,bell(18,6,13,8));
  move(.15,1,2.25,bell(12,-5,22,6));
  if(!sinus.has(p.id)){
   move(-.20,6.45,0,bell(53,-8,-44,12)*min(1,Math.abs(Z+61)/8));
   move(-3.25,.5,.5,bell(34,-32,-25,7));
  }
 }else if(!major.has(p.id)){
  if(p.id==='Occ')move(2.9,0,1.8,bell(35,-49,1,8));
  if(!['Occ','MMA','STA','MaxA'].includes(p.id)){
   move(-2.6,3.1,0,bell(53,-9,-43,10));
   move(-1.75,3.15,1.2,bell(43,-6,-67,11));
   move(-3,1.25,2,bell(41,-28,-32,11));
   move(-3.4,1.2,.1,bell(34,-32,-25,9));
  }
 }
};
function init(){ fair();
 for(let x of pts){
  let {p,rad}=x;
  x.mass=p.fine?1.15:major.has(p.id)?.048:sinus.has(p.id)?.052:rad>1.5?.175:rad>1?.29:.46;
  if(p.id==='ICA')x.mass=.015;
  initial(x);
  x.tx=x.x;x.ty=x.y;x.tz=x.z;
 }
}
let rounds=0;
function step(n,limit){
 let phase=n/min(118,limit);
 let smooth=phase<.43?.73:phase<.68?.48:phase<.78?.21:phase<.89?.067:phase<.94?.012:0;
 const push=phase<.13?.72:phase<.7?.82:.96;
 let bad=0,deep=0,active=0;
 function shift(x,h){
  x.dx+=X*h;x.dy+=Y*h;x.dz+=Z*h;x.count++;
 }
 scan(.26,(s,t)=>{
  if(exclude(s.p,t.p))return;
  let margin=(s.p.fine||t.p.fine?.105:.245);
  const delta=test(s,t,margin);if(delta<=.0001)return;
  if(delta>=margin){deep=max(deep,delta-margin);bad++}
  active++;
  let a=s.a,b=s.b,c=t.a,d=t.b;
  let g=1-U,h=1-V;
  if(D<.0000001){X=1;Y=.1;Z=.1;D=1}
  const m=push*min(.59,delta)/((g*g*a.mass+U*U*b.mass+h*h*c.mass+V*V*d.mass)*D);
  shift(a,m*g*a.mass);shift(b,m*U*b.mass);shift(c,-m*h*c.mass);shift(d,-m*V*d.mass);
 });
 for(let x of pts){
  if(x.count){
   let f=1/max(1,x.count*.81);
   x.x+=x.dx*f;x.y+=x.dy*f;x.z+=x.dz*f;
   x.dx=x.dy=x.dz=x.count=0;
  }
 }
 if(smooth)for(let iter=0;iter<(phase<.45?4:2);iter++){
  for(let x of pts){
   let ax=0,ay=0,az=0,sum=0;
   for(let [p,l] of x.nei){
    let w=(p.p.fine&&!x.p.fine?.08:1)/max(.15,l);
    ax+=w*(p.x-p.ox);ay+=w*(p.y-p.oy);az+=w*(p.z-p.oz);sum+=w;
   }
   let rebound=x.p.fine?.014:.007;
   x.dx=smooth*(ax/sum+x.ox-x.x+rebound*(x.tx-x.x));
   x.dy=smooth*(ay/sum+x.oy-x.y+rebound*(x.ty-x.y));
   x.dz=smooth*(az/sum+x.oz-x.z+rebound*(x.tz-x.z));
  }
  for(let x of pts){
   x.x+=x.dx;x.y+=x.dy;x.z+=x.dz;x.dx=x.dy=x.dz=0;
  }
 }
 for(let x of pts){
  if(x.side&&x.ox*x.side>.1&&x.x*x.side<.1)x.x=.1*x.side;
  if(!x.side&&x.ox===0)x.x=x.ox;
 }
 if(!bad&&n>122)return true; if(n%10===0||n===limit-1)console.log(n,bad,deep.toFixed(3),active)
}
// Pack a single, reproducible set of paths for every viewer. The fine branches
// and label anchors are included to avoid rounding-dependent regeneration.
function pack(){
 const labels=[...new Set(ps.filter(p=>p.fine).map(p=>p.layer24))];
 const words=[],byte=x=>{if(!Number.isInteger(x)||x<0||x>255)throw Error('byte '+x);words.push(x)};
 const short=x=>{if(x<-32768||x>32767||!Number.isInteger(x))throw Error('coordinate');byte(x&255);byte((x>>8)&255)};
 const vec=x=>{for(let c of [x.x,x.y,x.z])short(round(c*256))};
 for(let p of ps)for(let n of p.nodes){
   n.x=round(256*n.x)/256;n.y=round(256*n.y)/256;n.z=round(256*n.z)/256;
 }
 const convert=r=>round(4096*r)/4096;
 for(let s of sgs){let end=convert(s.r+s.t);s.r=convert(s.r);s.t=end-s.r;s.R=max(s.r,end)}
 const errors=report(false).filter(x=>x.type!=='CS');
 if(errors.length)throw Error('remaining collisions '+JSON.stringify(errors.slice(0,2)));
 short(ps.length);short(ps.filter(p=>!p.fine).length);
 for(let p of ps){
  if(p.fine){
   short(p.parent24);byte((p.side+1)*8+p.mask24);byte(labels.indexOf(p.layer24));
  }
  byte(p.nodes.length);
  p.nodes.forEach((n,i)=>{vec(n);short(round(p.pts[i][3]*4096))})
 }
 for(let [id,anchors] of A)for(let a of anchors){
  let x=points.get(key(ps.find(p=>p.id===id).v,a.p));
  if(!x||!x.parents.some(q=>q.id===id))throw Error('anchor '+id);
  vec(x)
 }
 return JSON.stringify(labels)+",'"+Buffer.from(words).toString('base64')+"'"
}

// The intracavernous ICA passes through a venous space on each side.
// The viewer carves that corridor from CS at render time; never relocate the
// artery to the far side of the sinus simply to satisfy a tube-vs-tube test.
report(false);init();
for(let i=0;i<220;i++)if(step(i,220))break;
const encoded=pack();
if(!marker.test(html))throw Error('Missing vessel marker');
const result=html.replace(marker,()=> '/*baked25*/'+encoded+'/*end25*/');
if(process.argv.includes('--check')){
 if(html!==result)throw Error('Fitted paths differ, run node scripts/fit-vessels.cjs');
}else if(html!==result)fs.writeFileSync(filename,result)
