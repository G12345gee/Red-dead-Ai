'use strict';
const T=THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),$=s=>document.querySelector(s);
const R=(a=1,b=0)=>b+Math.random()*(a-b),clamp=T.MathUtils.clamp,lerp=T.MathUtils.lerp;
const renderer=new T.WebGLRenderer({powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;document.body.prepend(renderer.domElement);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,innerWidth/innerHeight,.3,900);
scene.fog=new T.FogExp2(0xccaa88,.004);

/* ---------- terrain: fbm + droplet erosion ---------- */
const N=193,SIZE=600,H=new Float32Array(N*N),cell=SIZE/(N-1);
const hash=(x,z)=>{const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s)};
function noise(x,z){const i=Math.floor(x),j=Math.floor(z);let u=x-i,v=z-j;u*=u*(3-2*u);v*=v*(3-2*v);
return lerp(lerp(hash(i,j),hash(i+1,j),u),lerp(hash(i,j+1),hash(i+1,j+1),u),v)}
const fbm=(x,z)=>noise(x,z)*.55+noise(x*2.1,z*2.1)*.28+noise(x*4.3,z*4.3)*.17;
const riverX=z=>90+30*Math.sin(z/60);
for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i*cell-300,z=j*cell-300,r=Math.hypot(x,z);
let h=4+(fbm(x/50,z/50)-.5)*10+clamp((r-190)/90,0,1)*fbm(x/35+9,z/35)*75;
h=lerp(4,h,clamp((r-45)/40,0,1));
h=lerp(-1,h,clamp((Math.abs(x-riverX(z))-6)/14,0,1));H[j*N+i]=h}
for(let d=0;d<9000;d++){let x=R(N-2,1),z=R(N-2,1),load=0;
for(let s=0;s<24;s++){const i=x|0,j=z|0,k=j*N+i,gx=H[k+1]-H[k],gz=H[k+N]-H[k],g=Math.hypot(gx,gz);
if(g<.01)break;x-=gx/g;z-=gz/g;if(x<1||z<1||x>N-2||z>N-2)break;
const drop=H[k]-H[(z|0)*N+(x|0)],delta=(Math.max(drop,0)*.5-load)*.2;H[k]-=delta;load+=delta}}
function ground(x,z){const fx=clamp((x+300)/cell,0,N-1.001),fz=clamp((z+300)/cell,0,N-1.001),i=fx|0,j=fz|0,u=fx-i,v=fz-j,k=j*N+i;
return u+v<1?H[k]+(H[k+1]-H[k])*u+(H[k+N]-H[k])*v:H[k+N+1]+(H[k+N]-H[k+N+1])*(1-u)+(H[k+1]-H[k+N+1])*(1-v)}

/* ---------- materials, procedural normal map ---------- */
function normalMap(){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),d=g.createImageData(128,128);
for(let i=0;i<16384;i++){d.data.set([128+R(30,-30),128+R(30,-30),255,255],i*4)}g.putImageData(d,0,0);
const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;return t}
const nm=normalMap(),lin=c=>new T.Color(c).convertSRGBToLinear();
const rm=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
for(let y=0;y<128;y+=2)for(let x=0;x<128;x+=2){const v=185+noise(x/9,y/9)*45+Math.random()*25|0;g.fillStyle=`rgb(${v},${v},${v})`;g.fillRect(x,y,2,2)}
const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(4,4);return t})();
const mat=(c,o={})=>new T.MeshStandardMaterial(Object.assign({color:lin(c),roughness:.95,roughnessMap:rm,normalMap:nm},o));
function mesh(geo,m,x=0,y=0,z=0,parent=scene){const o=new T.Mesh(geo,typeof m=='number'?mat(m):m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o}
const box=(w,h,d,m,x,y,z,p)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p);
const cyl=(a,b,h,m,x,y,z,p)=>mesh(new T.CylinderGeometry(a,b,h,9),m,x,y,z,p);
const ball=(r,m,x,y,z,p)=>mesh(new T.SphereGeometry(r,12,9),m,x,y,z,p);
{const g=new T.PlaneGeometry(SIZE,SIZE,N-1,N-1).rotateX(-Math.PI/2),p=g.attributes.position,col=[];
for(let k=0;k<p.count;k++){const x=p.getX(k),z=p.getZ(k),h=ground(x,z);p.setY(k,h);
const c=lin(h>38?0xe8e4dc:h>20?0x7a6654:h<1.8?0x8a7656:x<-70?0xcf9d62:z<-60?0x56703a:0xa8894f).multiplyScalar(.85+noise(x/3,z/3)*.3);col.push(c.r,c.g,c.b)}
g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();
const n=nm.clone();n.needsUpdate=true;n.repeat.set(150,150);
mesh(g,mat(0xffffff,{vertexColors:true,normalMap:n,roughness:1})).receiveShadow=true}
const WY=1.4,refRT=new T.WebGLRenderTarget(512,512,{type:T.HalfFloatType}),refCam=new T.PerspectiveCamera(),refM=new T.Matrix4(),clip=[new T.Plane(new T.Vector3(0,1,0),-WY+.05)];
const water=mesh(new T.PlaneGeometry(SIZE,SIZE).rotateX(-Math.PI/2),mat(0x5a8a90,{metalness:.9,roughness:.08,transparent:true,opacity:.85}),0,1.4,0);water.castShadow=false;
water.material.onBeforeCompile=h=>{Object.assign(h.uniforms,{refT:{value:refRT.texture},refM:{value:refM}});
h.vertexShader='uniform mat4 refM;varying vec4 rp;\n'+h.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nrp=refM*modelMatrix*vec4(transformed,1.);');
h.fragmentShader='uniform sampler2D refT;varying vec4 rp;\n'+h.fragmentShader.replace('#include <dithering_fragment>','gl_FragColor.rgb=mix(gl_FragColor.rgb,texture2D(refT,rp.xy/rp.w+(normal.xz)*.015).rgb,.55);')};
function reflect(){const d=cam.getWorldDirection(new T.Vector3()).add(cam.position);
refCam.position.set(cam.position.x,2*WY-cam.position.y,cam.position.z);refCam.up.set(0,-1,0);refCam.lookAt(d.x,2*WY-d.y,d.z);
refCam.projectionMatrix.copy(cam.projectionMatrix);refCam.updateMatrixWorld();
refM.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(refCam.projectionMatrix).multiply(refCam.matrixWorldInverse);
water.visible=false;renderer.clippingPlanes=clip;renderer.setRenderTarget(refRT);renderer.render(scene,refCam);renderer.clippingPlanes=[];water.visible=true}

/* ---------- instanced vegetation ---------- */
function scatter(geo,color,n,ok,lift,s0,s1){const m=new T.InstancedMesh(geo,mat(color),n),o=new T.Object3D();let c=0;
for(let t=0;t<n*20&&c<n;t++){const x=R(290,-290),z=R(290,-290),h=ground(x,z);if(h<2||h>30||Math.hypot(x,z)<50||!ok(x,z))continue;
const s=R(s1,s0);o.position.set(x,h+lift*s,z);o.rotation.y=R(6);o.scale.setScalar(s);o.updateMatrix();m.setMatrixAt(c++,o.matrix)}
m.count=c;m.castShadow=n<2000;scene.add(m)}
const forest=(x,z)=>x>-70&&(z<-60||Math.random()<.08),desert=x=>x<-70;
[[new T.CylinderGeometry(.25,.4,2,6),0x5a3d28,1],[new T.ConeGeometry(2,4,8),0x2f5030,3.5],[new T.ConeGeometry(1.4,3,8),0x3b6038,5.3]].forEach(([g,c,y])=>{
let seed=7;const rnd=Math.random;Math.random=()=>(seed=(seed*16807)%2147483647)/2147483647;scatter(g,c,900,forest,y,.8,1.5);Math.random=rnd});
scatter(new T.CylinderGeometry(.35,.4,3.5,8),0x4e7a45,180,desert,1.6,.6,1.3);
scatter(new T.DodecahedronGeometry(1),0x8d7560,350,()=>true,.2,.3,2);
scatter(new T.ConeGeometry(.15,.7,4),0xb59a55,4000,x=>x>-70,.3,.6,1.4);

/* ---------- town ---------- */
const walls=[],lamps=[],doors=[];
const glow=new T.MeshStandardMaterial({color:0x221100,emissive:lin(0xffb04a),emissiveIntensity:0});
function sign(text,w,x,y,z,p){const c=document.createElement('canvas');c.width=256;c.height=64;const g=c.getContext('2d');
g.fillStyle='#3a2314';g.fillRect(0,0,256,64);g.fillStyle='#f0d9a8';g.font='bold 34px Georgia';g.textAlign='center';g.fillText(text,128,44);
mesh(new T.PlaneGeometry(w,w/4),new T.MeshStandardMaterial({map:new T.CanvasTexture(c)}),x,y,z,p)}
function building(name,x,z,face,color){const g=new T.Group();g.position.set(x,4,z);g.rotation.y=face;scene.add(g);
box(10,5,8,color,0,2.5,0,g);box(10.4,2,.4,color,0,6,3.9,g);box(11,.2,3,0x6b4a30,0,3.2,5.4,g);box(11,.2,3,0x6b4a30,0,.1,5.4,g);
for(const s of[-5,5])cyl(.12,.12,3.2,0x4a3020,s,1.6,6.7,g);
box(1.4,2.6,.15,0x3a2314,0,1.3,4.05,g);for(const s of[-3,3])box(1.8,1.4,.1,glow,s,2,4.05,g);
sign(name,6,0,5.8,4.15,g);const side=Math.abs(Math.sin(face))>.5;walls.push({x,z,w:side?4.4:5.4,d:side?5.4:4.4});
const d=V(0,0,5.5).applyAxisAngle(V(0,1,0),face).add(g.position);doors.push({name,p:d})}
building('SALOON',-16,-12,Math.PI/2,0x96603a);building('GENERAL STORE',-16,6,Math.PI/2,0x7d7a58);
building('SHERIFF',16,-12,-Math.PI/2,0x8a4a38);building('BANK',16,6,-Math.PI/2,0x70818a);building('STABLE',0,-32,0,0x7a5434);
for(const x of[-8,8])for(const z of[-20,0,18]){cyl(.08,.1,3,0x222222,x,5.5,z);ball(.25,glow,x,7.1,z);
if(z==0){const l=new T.PointLight(0xffa040,0,28,2);l.position.set(x,7,z);scene.add(l);lamps.push(l)}}

/* ---------- people, horse, animals ---------- */
function person(shirt,pants,hat){const g=new T.Group();scene.add(g);const u=g.userData={legs:[],arms:[],ph:0};
cyl(.3,.24,.7,shirt,0,1.35,0,g);cyl(.26,.26,.12,0x2a1a10,0,1,0,g);
ball(.19,0xc8906a,0,1.9,0,g);box(.07,.07,.08,0xb87a55,0,1.89,.19,g);for(const s of[-.07,.07])ball(.025,0x1a1008,s,1.93,.175,g);
cyl(.38,.38,.04,hat,0,2.04,0,g);cyl(.16,.2,.22,hat,0,2.17,0,g);
for(const s of[-1,1]){const hip=new T.Group();hip.position.set(s*.14,1,0);g.add(hip);cyl(.12,.09,.5,pants,0,-.25,0,hip);
const knee=new T.Group();knee.position.y=-.5;hip.add(knee);cyl(.09,.08,.5,pants,0,-.25,0,knee);box(.17,.14,.32,0x3a2112,0,-.46,.07,knee);u.legs.push({hip,knee,s});
const arm=new T.Group();arm.position.set(s*.38,1.62,0);g.add(arm);cyl(.09,.07,.65,shirt,0,-.32,0,arm);ball(.08,0xc8906a,0,-.68,0,arm);u.arms.push(arm)}
return g}
/* two-bone inverse kinematics: feet plant on the terrain */
function walk(g,speed,dt,riding){const u=g.userData;u.ph+=dt*speed*2;const a=Math.min(speed/5,1),sin=Math.sin(g.rotation.y),cos=Math.cos(g.rotation.y);
u.legs.forEach((l,i)=>{if(riding){l.hip.rotation.set(-1.2,0,l.s*.55);l.knee.rotation.x=1.3;return}
const p=u.ph+i*Math.PI,dz=Math.sin(p)*.38*a,gy=clamp(ground(g.position.x+sin*dz,g.position.z+cos*dz)-ground(g.position.x,g.position.z),-.2,.3);
const dy=-.98+gy+Math.max(0,Math.cos(p))*.22*a,d=clamp(Math.hypot(dz,dy),.3,.999),t=Math.atan2(dz,-dy),b=Math.acos(d);
l.hip.rotation.set(-(t+b),0,0);l.knee.rotation.x=2*b;u.arms[i].rotation.x=Math.sin(p)*.6*a})}
function beast(color,scale,horse){const g=new T.Group();scene.add(g);g.scale.setScalar(scale);const legs=[];
cyl(.45,.5,1.7,color,0,1.35,0,g).rotation.x=Math.PI/2;ball(.5,color,0,1.35,.8,g);ball(.52,color,0,1.35,-.8,g);
cyl(.2,.32,1,color,0,1.9,1.15,g).rotation.x=.6;box(.34,.36,.75,color,0,2.3,1.55,g);
for(const s of[-.12,.12])cyl(0,.07,.22,color,s,2.57,1.3,g);
if(horse){box(.1,.25,.9,0x1a100a,0,2.2,1.05,g).rotation.x=-.9;box(.8,.15,.7,0x5a2a14,0,1.87,0,g)}
cyl(.04,.14,.9,0x1a100a,0,1.2,-1.45,g).rotation.x=.5;
for(const x of[-.28,.28])for(const z of[-.7,.7]){const l=new T.Group();l.position.set(x,1.2,z);g.add(l);cyl(.13,.07,1.2,color,0,-.6,0,l);legs.push(l)}
g.userData={legs,ph:R(6),hp:2};return g}
function gallop(g,speed,dt){const u=g.userData;u.ph+=dt*speed*1.2;u.legs.forEach((l,i)=>l.rotation.x=Math.sin(u.ph+[0,1.6,3.1,4.7][i])*Math.min(speed/10,.8))}
function place(o,x,z){o.position.set(x,Math.max(ground(x,z),.4),z);return o}
const player=place(person(0x7a2e20,0x34425a,0x3b2414),0,14);player.rotation.y=Math.PI;
const npcs=['Sheriff Cole','Ada','Old Pete','Rosa'].map((name,i)=>{const n=place(person([0x2c3a4a,0x7a6a9a,0x6a7a4a,0xb06040][i],0x40342a,[0x111111,0xc8b080,0x70502c,0x8a2a2a][i]),i?R(10,-10):9,i?R(14,-18):-12);n.userData.name=name;n.userData.home=n.position.clone();return n});
const animals=[];for(let i=0;i<10;i++){const wolf=i>6,a=place(beast(wolf?0x55524e:0xa8743e,wolf?.55:.7),wolf?R(100,-40):R(80,-40),wolf?R(-170,-240):R(-70,-150));a.userData.wolf=wolf;animals.push(a)}
const bandits=[0,1,2].map(i=>{const b=place(person(0x222222,0x2a2220,0x8c1c10),-150+i*7,40+i%2*9);b.userData.hp=2;b.userData.cd=R(3,1);return b});
for(const [x,z]of[[-146,48],[125,-60]]){const y=ground(x,z);mesh(new T.ConeGeometry(3,3,4),0xb8a070,x+5,y+1.5,z);for(let i=0;i<3;i++)cyl(.15,.15,1.4,0x3a2112,x,y+.2,z).rotation.set(Math.PI/2,0,i*2)}

/* ---------- cloth and hair: verlet + constraints ---------- */
class Verlet{constructor(){this.p=[];this.o=[];this.c=[]}
add(v){this.p.push(v.clone());this.o.push(v.clone());return this.p.length-1}
link(a,b){this.c.push([a,b,this.p[a].distanceTo(this.p[b])])}
step(dt,pins,wind,body){this.p.forEach((p,i)=>{if(pins[i]){p.copy(pins[i]);this.o[i].copy(p);return}
const v=p.clone().sub(this.o[i]).multiplyScalar(.96);this.o[i].copy(p);p.add(v).addScaledVector(wind,dt*dt);p.y-=9.8*dt*dt});
for(let k=0;k<4;k++)for(const[a,b,l]of this.c){const A=this.p[a],B=this.p[b],d=B.clone().sub(A),L=d.length()||1;d.multiplyScalar((L-l)/L*.5);if(!pins[a])A.add(d);if(!pins[b])B.sub(d)}
this.p.forEach((p,i)=>{if(pins[i])return;const dx=p.x-body.x,dz=p.z-body.z,r=Math.hypot(dx,dz)||.01;if(r<.34){p.x=body.x+dx/r*.34;p.z=body.z+dz/r*.34}})}}
player.updateMatrixWorld();
const W=5,Hh=7,cloth=new Verlet(),capePins=[],cg=new T.PlaneGeometry(1,1,W-1,Hh-1);
for(let j=0;j<Hh;j++)for(let i=0;i<W;i++){const l=V((i/(W-1)-.5)*(.56+j*.04),1.66-j*.15,-.34);if(!j)capePins[i]=l;const k=cloth.add(player.localToWorld(l.clone()));
if(i)cloth.link(k,k-1);if(j)cloth.link(k,k-W);if(i&&j)cloth.link(k,k-W-1)}
const cape=mesh(cg,mat(0x4a3420,{side:T.DoubleSide}));cape.frustumCulled=false;
const hair=new Verlet(),hairPins=[];for(let s=0;s<16;s++){const a=Math.PI*(.55+s/15*.9),root=V(Math.sin(a)*.19,1.93,Math.cos(a)*.19);
for(let j=0;j<4;j++){const l=root.clone().add(V(0,-j*.09,-j*.02)),k=hair.add(player.localToWorld(l.clone()));if(!j)hairPins[k]=root;else hair.link(k,k-1)}}
const hg=new T.BufferGeometry(),hairLines=new T.LineSegments(hg,new T.LineBasicMaterial({color:0x1c0e06}));hairLines.frustumCulled=false;scene.add(hairLines);

/* ---------- hero horse: sculpted body, IK legs, mane, tail, cloth ---------- */
const coat=new T.MeshPhysicalMaterial({color:lin(0x6b3216),roughness:.5,clearcoat:.35,clearcoatRoughness:.5,normalMap:nm,normalScale:new T.Vector2(.25,.25)});
coat.onBeforeCompile=h=>{h.uniforms.sss=sss;h.fragmentShader='uniform float sss;\n'+h.fragmentShader.replace('#include <dithering_fragment>','gl_FragColor.rgb+=diffuseColor.rgb*vec3(1.,.4,.25)*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.)*sss;')};
function sculpt(profile,parent,x,y,z,rx=0){const g=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),24),p=g.attributes.position;
for(let i=0;i<p.count;i++){const k=1+(noise(p.getX(i)*5+9,p.getY(i)*4+p.getZ(i)*5)-.5)*.14;p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k)}
g.computeVertexNormals();const o=mesh(g,coat,x,y,z,parent);o.rotation.x=rx;return o}
const horse=new T.Group();scene.add(horse);place(horse,8,18);
sculpt([[0,-1.1],[.36,-1],[.54,-.7],[.48,-.25],[.45,.15],[.52,.6],[.42,.9],[0,1.05]],horse,0,1.4,0,Math.PI/2).scale.x=.85;
sculpt([[.36,0],[.28,.35],[.2,.8],[.17,1.15]],horse,0,1.55,.75,.65);
sculpt([[0,-.14],[.2,0],[.17,.25],[.1,.55],[.11,.7],[0,.78]],horse,0,2.47,1.42,2);
for(const s of[-1,1]){cyl(0,.07,.24,coat,s*.11,2.7,1.38,horse);ball(.035,0x0a0502,s*.165,2.47,1.6,horse);ball(.012,glow,s*.198,2.48,1.61,horse)}
box(.7,.14,.6,0x4a2210,0,1.9,0,horse);box(.2,.2,.1,0x4a2210,0,2,.3,horse);
const hlegs=[[-1,-.72],[-1,.68],[1,-.72],[1,.68]].map(([s,z])=>{const hip=new T.Group();hip.position.set(s*.27,1.25,z);horse.add(hip);
cyl(.17,.08,.64,coat,0,-.31,0,hip);const knee=new T.Group();knee.position.y=-.62;hip.add(knee);ball(.085,coat,0,0,0,knee);
cyl(.075,.06,.56,coat,0,-.28,0,knee);cyl(.08,.11,.13,0x17100a,0,-.57,.02,knee);return{hip,knee,x:s*.27,z}});
const mane=new Verlet(),mpins=[],strands=[],flaps=[];horse.updateMatrixWorld();
function strand(root,n,step){let prev;for(let j=0;j<n;j++){const l=root.clone().addScaledVector(step,j),k=mane.add(horse.localToWorld(l.clone()));
if(!j)mpins[k]=root;else{mane.link(k,prev);strands.push([prev,k])}prev=k}}
for(let i=0;i<70;i++){const t=i/70;strand(V(R(.05,-.05),1.82+t*.92,.55+t*.75),4,V(.045,-.09,-.04))}
for(let i=0;i<50;i++)strand(V(R(.1,-.1),R(1.75,1.55),-1.08),6,V(R(.02,-.02),-.16,-.07));
const mg=new T.BufferGeometry(),ml2=new T.LineSegments(mg,new T.LineBasicMaterial({color:0x120904}));ml2.frustumCulled=false;scene.add(ml2);
for(const s of[-1,1]){const c=new Verlet(),pins=[],g=new T.PlaneGeometry(1,1,4,3);
for(let j=0;j<4;j++)for(let i=0;i<5;i++){const l=V(s*(.47+j*.03),1.86-j*.17,(i/4-.5)*.85);if(!j)pins[i]=l;const k=c.add(horse.localToWorld(l.clone()));if(i)c.link(k,k-1);if(j)c.link(k,k-5);if(i&&j)c.link(k,k-6)}
const m=mesh(g,mat(0x8c1f18,{side:T.DoubleSide}));m.frustumCulled=false;flaps.push({c,pins,g})}
let gait=0;const far=V(1e9,0,0);
function updateHorse(sp,dt,now){const a=Math.min(sp/6,1),sin=Math.sin(horse.rotation.y),cos=Math.cos(horse.rotation.y),o=horse.position;
gait+=dt*(sp>0?3+sp*.6:0);const off=sp>8?[0,3.1,.6,3.7]:[0,4.7,3.14,1.57];
hlegs.forEach((l,i)=>{const ph=gait+off[i],dz=Math.sin(ph)*.5*a,wx=o.x+sin*(l.z+dz)+cos*l.x,wz=o.z+cos*(l.z+dz)-sin*l.x,gy=ground(wx,wz);
const dy=-1.18+clamp(gy-o.y,-.2,.3)+Math.max(0,Math.cos(ph))*.4*a,d=clamp(Math.hypot(dz,dy)/1.24,.3,.999),t=Math.atan2(dz,-dy),b=Math.acos(d),front=l.z>0?1:-1;
l.hip.rotation.x=-(t+front*b);l.knee.rotation.x=2*front*b;
if(dt&&sp>6&&Math.cos(ph)<-.9&&Math.random()<.25)puff(V(wx,gy+.1,wz),0xb89870,2,1,1,1,.55)});
horse.updateMatrixWorld();const wp=l=>horse.localToWorld(l.clone()),wind=V(-sin*sp*1.5+Math.sin(now/700)*2,0,-cos*sp*1.5);
if(dt){mane.step(dt,mpins.map(wp),wind,far);flaps.forEach(f=>f.c.step(dt,f.pins.map(wp),wind,far))}
mg.setFromPoints(strands.flatMap(([i,j])=>[mane.p[i],mane.p[j]]));
flaps.forEach(f=>{f.c.p.forEach((q,i)=>f.g.attributes.position.setXYZ(i,q.x,q.y,q.z));f.g.attributes.position.needsUpdate=true;f.g.computeVertexNormals()})}

/* ---------- sky, lights ---------- */
const sun=new T.DirectionalLight(0xffffff,2),hemi=new T.HemisphereLight(0xaaccff,0x664422,.6);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45,far:300});scene.add(sun,sun.target,hemi);
const skyU={sd:{value:V()},top:{value:new T.Color()},hor:{value:new T.Color()},night:{value:0}};
const sky=new T.Mesh(new T.SphereGeometry(700,32,16),new T.ShaderMaterial({side:T.BackSide,fog:false,depthWrite:false,uniforms:skyU,
vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`uniform vec3 sd,top,hor;uniform float night;varying vec3 d;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float nz(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
void main(){vec3 n=normalize(d);float s=max(dot(n,sd),0.);
vec3 c=mix(hor,top,pow(max(n.y,0.),.5))+vec3(1.,.6,.25)*(pow(s,8.)*.3+smoothstep(.999,.9995,s)*12.)*(1.-night);
c+=step(.998,fract(sin(dot(floor(n*220.),vec3(12.9,78.2,37.7)))*43758.5))*night*step(0.,n.y);vec2 q=n.xz/(n.y+.15)*2.;float cl=smoothstep(.5,.85,nz(q)*.55+nz(q*2.3)*.3+nz(q*5.1)*.15)*smoothstep(0.,.2,n.y);
c=mix(c,hor*1.3+vec3(.15)*(1.-night),cl*.8);gl_FragColor=vec4(c,1.);
#include <encodings_fragment>
}`}));scene.add(sky);

const pmrem=new T.PMREMGenerator(renderer),envScene=new T.Scene();envScene.add(new T.Mesh(sky.geometry,sky.material));let envRT=null;
const sss={value:0};
/* ---------- particles ---------- */
const parts=[];function puff(p,color,n,spread,up,life,size=.3,add=false){for(let i=0;i<n;i++){
const s=new T.Sprite(new T.SpriteMaterial({color,transparent:true,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending}));
s.position.copy(p);s.scale.setScalar(size*R(1.4,.6));scene.add(s);parts.push({s,life,max:life,v:V(R(spread,-spread),R(up),R(spread,-spread))})}}
const rg=new T.BufferGeometry(),rp=new Float32Array(9000);for(let i=0;i<9000;i+=6){const x=R(30,-30),y=R(25),z=R(30,-30);rp.set([x,y,z,x,y-.6,z],i)}
rg.setAttribute('position',new T.BufferAttribute(rp,3));const rain=new T.LineSegments(rg,new T.LineBasicMaterial({color:0x99aacc,transparent:true,opacity:.5}));rain.frustumCulled=false;scene.add(rain);

/* ---------- post: depth of field, motion blur, light shafts, grade ---------- */
const rt=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType});rt.depthTexture=new T.DepthTexture();rt.depthTexture.type=T.UnsignedIntType;
const pu={tC:{value:rt.texture},tD:{value:rt.depthTexture},px:{value:new T.Vector2()},sp:{value:new T.Vector2()},shaft:{value:0},blur:{value:0},dof:{value:0},focus:{value:8},hurt:{value:0},slow:{value:0}};
const post=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:pu,depthTest:false,
vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
fragmentShader:`uniform sampler2D tC,tD;uniform vec2 px,sp;uniform float shaft,blur,dof,focus,hurt,slow;varying vec2 v;
float dist(vec2 u){float z=texture2D(tD,u).x*2.-1.;return 540./(900.3-z*899.7);}
void main(){float d=dist(v),coc=clamp(abs(d-focus)/60.,0.,1.)*(.6+dof*4.)*step(2.,abs(d-focus));vec3 c=vec3(0.);
for(int i=0;i<8;i++){float a=float(i)*.785;c+=texture2D(tC,v+vec2(cos(a),sin(a))*px*coc*2.-(v-.5)*blur*float(i)/8.).rgb;}c/=8.;
float ao=0.,rad=clamp(90./d,3.,28.);for(int i=0;i<4;i++){float a=float(i)*.785+.3;vec2 o=vec2(cos(a),sin(a))*px*rad;float k=d-(dist(v+o)+dist(v-o))*.5;ao+=smoothstep(.03,.3,k)*(1.-smoothstep(.8,2.,k));}
c*=1.-ao*.14*step(d,90.);
vec2 st=(sp-v)/24.,u=v;float l=0.;for(int i=0;i<24;i++){u+=st;l+=step(.99999,texture2D(tD,u).x)*(1.-float(i)/24.);}
c+=vec3(1.,.7,.4)*l/24.*shaft*max(0.,1.-length(sp-v));
c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
float g=dot(c,vec3(.3,.6,.1));c=mix(vec3(g),c,1.05-slow*.7)*vec3(1.07,1.,.9);
c*=1.-.6*dot(v-.5,v-.5);c=mix(c,vec3(.5,0.,0.),hurt*length(v-.5));
gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.);}`}));
const pscene=new T.Scene();pscene.add(post);const pcam=new T.OrthographicCamera(-1,1,1,-1,0,1);
let qual=1;function resize(){renderer.setPixelRatio(Math.max(.5,Math.min(devicePixelRatio,3840/innerWidth)*qual));renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
const s=renderer.getDrawingBufferSize(new T.Vector2());rt.setSize(s.x,s.y);pu.px.value.set(1/s.x,1/s.y)}addEventListener('resize',resize);resize();

/* ---------- audio ---------- */
let ac,windGain;const buf=()=>{const b=ac.createBuffer(1,ac.sampleRate,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=R(1,-1);return b};
function noiseSound(freq,vol,dur,loop){if(!ac)return;const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=buf();s.loop=loop;f.frequency.value=freq;g.gain.value=vol;
if(!loop)g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+dur);s.connect(f).connect(g).connect(ac.destination);s.start();if(!loop)s.stop(ac.currentTime+dur);return g}

/* ---------- input ---------- */
const keys={},joy={x:0,y:0};let yaw=0,pitch=.25,started=false,aim=false,motion=0;
let hp=100,ammo=24,money=10,riding=false,vy=0,jump=0,slow=false,clock=.3,weather=0,wt=0,stage=0,kills=0,msgT=0,cool=0,hurt=0;
const bullets=[];
function say(t,s=4){$('#msg').textContent=t;msgT=s}
function press(k){if(!started)return;if(k=='KeyF')shoot();if(k=='KeyH')callHorse();if(k=='KeyM')mount();if(k=='KeyE')use();if(k=='KeyQ')slow=!slow;if(k=='KeyV'){weather=(weather+1)%3;wt=0}
if(k=='Space'&&!jump&&!riding)vy=5}
addEventListener('keydown',e=>{if(!e.repeat)press(e.code);keys[e.code]=true;if(e.code=='Space')e.preventDefault()});
addEventListener('keyup',e=>keys[e.code]=false);addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
const cv=renderer.domElement,look=(x,y)=>{yaw-=x*.004;pitch=clamp(pitch+y*.003,-.35,1.1);motion=Math.min(motion+Math.abs(x)*.00015,.04)};
let drag=null;
cv.addEventListener('pointerdown',e=>{if(e.pointerType=='mouse'){if(document.pointerLockElement!=cv){const r=cv.requestPointerLock&&cv.requestPointerLock();if(r&&r.catch)r.catch(()=>{})}if(e.button==2)aim=true;else if(document.pointerLockElement)shoot()}drag={id:e.pointerId,x:e.clientX,y:e.clientY}});
addEventListener('pointerup',e=>{if(e.button==2)aim=false;if(drag&&drag.id==e.pointerId)drag=null});
addEventListener('pointermove',e=>{if(document.pointerLockElement)look(e.movementX,e.movementY);else if(drag&&drag.id==e.pointerId){look(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY}});
addEventListener('contextmenu',e=>e.preventDefault());
const stick=$('#stick'),knob=$('#stick i');
const stickMove=e=>{const r=stick.getBoundingClientRect();let x=(e.clientX-r.x-55)/45,y=(e.clientY-r.y-55)/45,l=Math.max(1,Math.hypot(x,y));joy.x=x/l;joy.y=y/l;knob.style.transform=`translate(${joy.x*35}px,${joy.y*35}px)`};
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stickMove(e)};stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))stickMove(e)};
stick.onpointerup=stick.onpointercancel=()=>{joy.x=joy.y=0;knob.style.transform=''};
for(const b of document.querySelectorAll('[data-k]')){b.onpointerdown=()=>{keys[b.dataset.k]=true;press(b.dataset.k)};b.onpointerup=b.onpointercancel=b.onpointerleave=()=>keys[b.dataset.k]=false}
$('#play').onclick=()=>{started=true;$('#start').remove();ac=new(window.AudioContext||window.webkitAudioContext)();windGain=noiseSound(300,.05,0,true);say('Talk to Sheriff Cole, outside his office.')};

/* ---------- paddock, stallion, foal (breeding happens off-screen) ---------- */
const pen=V(26,4,28);
for(let i=-6;i<=6;i+=3)for(const[x,z]of[[i,-6],[i,6],[-6,i],[6,i]])if(!(x==-6&&Math.abs(z)<4))cyl(.12,.12,1.3,0x5a3d28,pen.x+x,4.65,pen.z+z);
for(const[x,z,w,d]of[[0,-6,12,.1],[0,6,12,.1],[6,0,.1,12]])box(w,.14,d,0x5a3d28,pen.x+x,5.1,pen.z+z);
const stallion=place(beast(0x17110d,1.2,false),pen.x+1,pen.z);stallion.rotation.y=-Math.PI/2;
box(.12,.3,1,0x050302,0,2.2,1.05,stallion).rotation.x=-.9;
let foal=null;
function breed(){const p=player.position;if(foal||p.distanceTo(pen)>9||horse.position.distanceTo(pen)>10)return false;
riding=false;const f=document.createElement('div');f.style.cssText='position:fixed;inset:0;background:#000;opacity:0;transition:opacity 1s;pointer-events:none';document.body.append(f);
requestAnimationFrame(()=>f.style.opacity=1);say('You leave the mare with the stallion. Eleven months pass...',6);
foal=place(beast(0x3a1f10,.5,false),horse.position.x+2,horse.position.z+1);
setTimeout(()=>{f.style.opacity=0;say('Her foal is born. It will follow her.',5)},3000);setTimeout(()=>f.remove(),4500);return true}
function updateFoal(dt){if(!foal)return;const q=foal.position,h=horse.position,d=Math.hypot(h.x-q.x,h.z-q.z),s=d>3?Math.min(d*1.5,16):0;
if(s){foal.rotation.y=Math.atan2(h.x-q.x,h.z-q.z);place(foal,q.x+Math.sin(foal.rotation.y)*s*dt,q.z+Math.cos(foal.rotation.y)*s*dt)}gallop(foal,s,dt)}

/* ---------- actions, story ---------- */
const goals=['Talk to Sheriff Cole','Hunt 2 deer in the north woods','Ride your horse to the river camp (east)','Clear the 3 bandits from the desert camp (west)','Return to Sheriff Cole','Redwater is safe. Explore freely'];
const marks=[[9,-12],[0,-100],[125,-60],[-146,45],[9,-12],null];
const beacon=cyl(.5,.5,60,new T.MeshBasicMaterial({color:0xffc060,transparent:true,opacity:.18,depthWrite:false}));beacon.castShadow=false;
function advance(text){stage++;money+=20;say(text,6)}
function shoot(){if(cool>0)return;if(!ammo)return say('Out of ammo. Buy more at the General Store.');ammo--;cool=.35;
const from=player.position.clone().add(V(0,1.5,0)),dir=V();cam.getWorldDirection(dir);
const to=cam.position.clone().addScaledVector(dir,45),v=to.sub(from).normalize();player.rotation.y=Math.atan2(v.x,v.z);
fire(from,v,true);noiseSound(1800,.5,.35)}
function fire(from,dir,mine){const m=ball(.07,new T.MeshBasicMaterial({color:0xffdd88}),from.x,from.y,from.z);
bullets.push({m,v:dir.clone().multiplyScalar(mine?90:45),life:3,mine});puff(from.clone().addScaledVector(dir,.8),0xffaa33,4,1,1,.12,.3,true);puff(from,0x999999,4,.5,1,.8,.25)}
let mt=null;const mfrom=V();
function mounting(dt){if(mt===null)return;mt=Math.min(mt+dt/1.2,1);const e=mt*mt*(3-2*mt),arc=Math.sin(mt*Math.PI),h=horse.position;
player.position.lerpVectors(mfrom,V(h.x,Math.max(ground(h.x,h.z),.4)+.95,h.z),e);player.position.y+=arc*.7;player.rotation.y=horse.rotation.y;
player.userData.legs.forEach(l=>{l.hip.rotation.set(-1.2*e,0,l.s*(.55*e+(l.s>0?arc*1.4:0)));l.knee.rotation.x=1.3*e});
player.userData.arms.forEach(a=>a.rotation.x=-1.4*arc);speed=0;jump=vy=0;if(mt==1){mt=null;riding=true}}
function mount(){const p=player.position;if(mt!==null)return;
if(riding){riding=false;p.x+=1.6}else if(p.distanceTo(horse.position)<3.5){mt=0;mfrom.copy(p)}else say('Your mare is too far away. Call her first.',2)}
function callHorse(){if(riding||mt!==null)return say('You are already with your mare.',2);
const p=player.position,r=player.rotation.y,blocked=(x,z)=>walls.some(w=>Math.abs(x-w.x)<w.w&&Math.abs(z-w.z)<w.d);
let x=p.x-Math.cos(r)*2.4,z=p.z+Math.sin(r)*2.4;if(blocked(x,z)){x=p.x+Math.cos(r)*2.4;z=p.z-Math.sin(r)*2.4}
const d=horse.position.clone();place(horse,x,z);horse.rotation.y=r;d.subVectors(horse.position,d);
for(const c of[mane,...flaps.map(f=>f.c)])[...c.p,...c.o].forEach(q=>q.add(d));
puff(horse.position,0xb89870,12,2,2,1,.6);say('Your mare is here.',2)}
function use(){const p=player.position;
if(mt!==null)return;
if(breed())return;
if(riding){riding=false;p.x+=1.6;return}
if(p.distanceTo(horse.position)<3.5){mt=0;mfrom.copy(p);return}
const n=npcs.find(n=>n.position.distanceTo(p)<3.5);
if(n){n.lookAt(p.x,n.position.y,p.z);if(n==npcs[0]){
if(stage==0)advance('Cole: Town is short on meat. Bring down two deer in the woods.');
else if(stage==4)advance('Cole: Those outlaws won\'t trouble us again. Redwater owes you.');
else say('Cole: '+goals[stage]+'.')}else say(n.userData.name+': '+['','Wolves prowl the far north. Keep your horse close.','Bullets drop over distance, son. Aim a mite high.','A night at the saloon patches a body up.'][npcs.indexOf(n)]);return}
const d=doors.find(d=>d.p.distanceTo(p)<3);if(!d)return say('Nothing to use here.',1.5);
if(d.name=='SALOON'){if(money<3)return say('A room costs $3.');money-=3;hp=100;clock=(clock+.3)%1;say('You rest a spell. Health restored.')}
else if(d.name=='GENERAL STORE'){if(money<2)return say('12 rounds cost $2.');money-=2;ammo+=12;say('Bought 12 rounds.')}
else if(d.name=='BANK'){say('Teller: Your account holds $'+money+'. Keep it honest.')}
else if(d.name=='STABLE'){place(horse,p.x+2,p.z+2);say('The stable hand brings your horse around.')}
else say('The office is locked. Cole is out front.')}
function damage(n){hp-=n;hurt=.8;if(hp<=0){hp=100;riding=false;mt=null;place(player,0,14);money=Math.max(0,money-5);say('You were patched up in town. The doctor took $5.')}}

/* ---------- loop ---------- */
let last=performance.now(),frame=0,speed=0,ft=0;
function loop(now){requestAnimationFrame(loop);const real=Math.min((now-last)/1000,.05);last=now;
const dt=started?real*(slow?.25:1):0,p=player.position;frame++;cool-=dt;
/* hold 60 fps: lower resolution when slow, restore it when there is headroom */
ft+=real;if(frame%120==0){const avg=ft/120;ft=0;if(avg>.019&&qual>.4){qual*=.85;resize()}else if(avg<.0172&&qual<1){qual=Math.min(1,qual*1.1);resize()}}msgT-=real;if(msgT<0)$('#msg').textContent='';
/* movement */
/* touch stick steers like the PS2 pad: left/right turns, up walks forward */
if(joy.x||joy.y){yaw-=joy.x*dt*2.7;player.rotation.y=yaw+Math.PI}
let mx=(keys.KeyD?1:0)-(keys.KeyA?1:0),mz=(keys.KeyS?1:0)-(keys.KeyW?1:0)+joy.y;const ml=Math.hypot(mx,mz);
const run=keys.ShiftLeft||keys.ShiftRight,target=ml>.1?(riding?(run?18:9):(run?7:3.5))*Math.min(ml,1):0;speed=lerp(speed,target,Math.min(dt*6,1));
if(ml>.1){const a=Math.atan2(mx,mz)+yaw,d=Math.atan2(Math.sin(a-player.rotation.y),Math.cos(a-player.rotation.y));player.rotation.y+=d*Math.min(dt*10,1)}
let nx=clamp(p.x+Math.sin(player.rotation.y)*speed*dt,-285,285),nz=clamp(p.z+Math.cos(player.rotation.y)*speed*dt,-285,285);
for(const w of walls){const dx=nx-w.x,dz=nz-w.z;if(Math.abs(dx)<w.w&&Math.abs(dz)<w.d){if(w.w-Math.abs(dx)<w.d-Math.abs(dz))nx=w.x+Math.sign(dx)*w.w;else nz=w.z+Math.sign(dz)*w.d}}
vy-=14*dt;jump=Math.max(0,jump+vy*dt);if(!jump&&vy<0)vy=0;
const base=Math.max(ground(nx,nz),.4);p.set(nx,base+(riding?.95:jump),nz);
if(riding){horse.position.set(nx,base,nz);horse.rotation.y=player.rotation.y}
updateHorse(riding?speed:0,dt,now);updateFoal(dt);
walk(player,speed,dt,riding);mounting(dt);
if(frame%20==0&&!riding&&mt===null&&msgT<0&&p.distanceTo(horse.position)<3.5)say('Press E (Use) to get on your horse.',1);if(cool>.1){player.userData.arms[0].rotation.x=-1.6}
if(speed>5&&!jump&&frame%4==0)puff(V(nx,base+.2,nz),0xb89870,1,.5,.8,.9,.6);
/* cloth and hair */
player.updateMatrixWorld();
if(dt){const wind=V(Math.sin(now/900)*3+(weather?5:1),0,Math.cos(now/1300)*2),wp=l=>l&&player.localToWorld(l.clone());
cloth.step(dt,capePins.map(wp),wind,p);hair.step(dt,hairPins.map(wp),wind,p)}
cloth.p.forEach((q,i)=>cg.attributes.position.setXYZ(i,q.x,q.y,q.z));cg.attributes.position.needsUpdate=true;cg.computeVertexNormals();
const hp3=[];for(let i=0;i<hair.p.length;i++)if(i%4<3)hp3.push(hair.p[i],hair.p[i+1]);hg.setFromPoints(hp3);
/* NPCs and animals */
npcs.forEach((n,i)=>{if(!i)return;const h=n.userData.home,t=now/6000+i*2,x=h.x+Math.sin(t)*5,z=h.z+Math.cos(t)*5;
if(n.position.distanceTo(p)>4){n.rotation.y=Math.atan2(x-n.position.x,z-n.position.z);place(n,x,z);walk(n,1.2,dt)}else walk(n,0,dt)});
for(const a of animals){const u=a.userData,q=a.position,d=q.distanceTo(p);if(u.hp<=0)continue;let s=1.2;
if(u.wolf&&d<28&&Math.hypot(p.x,p.z)>60){a.rotation.y=Math.atan2(p.x-q.x,p.z-q.z);s=d>2?6:0;if(d<2.5)damage(8*dt)}
else if(!u.wolf&&(d<16||u.fear>0)){u.fear-=dt;a.rotation.y=Math.atan2(q.x-p.x,q.z-p.z);s=8}else a.rotation.y+=Math.sin(now/2000+u.ph/9)*dt;
let x=q.x+Math.sin(a.rotation.y)*s*dt,z=q.z+Math.cos(a.rotation.y)*s*dt;if(Math.abs(x)>270||Math.abs(z)>270||ground(x,z)<2)a.rotation.y+=Math.PI/2;else place(a,x,z);gallop(a,s,dt)}
if(stage==3)for(const b of bandits){const u=b.userData,d=b.position.distanceTo(p);if(u.hp<=0||d>45)continue;b.rotation.y=Math.atan2(p.x-b.position.x,p.z-b.position.z);
u.arms[0].rotation.x=-1.6;if((u.cd-=dt)<0){u.cd=R(3,1.5);const f=b.position.clone().add(V(0,1.5,0));fire(f,p.clone().add(V(R(1.5,-1.5),1.2+d*d*.0025,R(1.5,-1.5))).sub(f).normalize(),false);noiseSound(900,.25,.3)}}
/* ballistics */
for(let i=bullets.length;i--;){const b=bullets[i],from=b.m.position.clone();b.v.y-=9.8*dt;b.v.multiplyScalar(1-.05*dt);b.m.position.addScaledVector(b.v,dt);b.life-=dt;
const seg=new T.Line3(from,b.m.position),near=(o,h,r)=>seg.closestPointToPoint(o.position.clone().add(V(0,h,0)),true,V()).distanceTo(o.position.clone().add(V(0,h,0)))<r;
let hit=b.m.position.y<ground(b.m.position.x,b.m.position.z);
if(b.mine){for(const e of[...animals,...bandits]){const u=e.userData;if(hit||u.hp<=0||!near(e,1.2,.9))continue;hit=true;u.hp--;u.fear=5;puff(b.m.position,0x8a2010,6,2,2,.5,.15);
if(u.hp<=0){if(u.wolf!==undefined){e.rotation.z=1.5;money+=4;if(!u.wolf&&stage==1&&++kills>=2)advance('Fine shooting. Now ride east to the river camp.')}
else{e.rotation.x=-1.5;e.position.y+=.3;money+=8;if(stage==3&&bandits.every(b=>b.userData.hp<=0))advance('Camp cleared. Head back to the sheriff.')}}}}
else if(near(player,1.2,.6)){hit=true;damage(12)}
if(hit||b.life<0){if(hit)puff(b.m.position,0xa89070,5,1,2,.6,.2);scene.remove(b.m);bullets.splice(i,1)}}
if(stage==2&&riding&&Math.hypot(p.x-125,p.z+60)<10)advance('The camp is cold. Tracks lead west to the desert. Clear out the bandits.');
/* particles, fire, rain */
if(frame%5==0&&dt)for(const[x,z]of[[-146,48],[125,-60]]){const f=V(x,ground(x,z)+.5,z);puff(f,0xff7a20,2,.3,2,.6,.5,true);puff(f,0x555555,1,.3,2,2.5,.7)}
for(let i=parts.length;i--;){const q=parts[i];q.life-=dt;q.s.position.addScaledVector(q.v,dt);q.s.material.opacity=Math.max(0,q.life/q.max)*.8;if(q.life<0){scene.remove(q.s);q.s.material.dispose();parts.splice(i,1)}}
rain.visible=weather==1;rain.position.set(p.x,p.y-((now*(slow?.006:.025))%12),p.z);
/* day, night, weather */
clock=(clock+dt/360)%1;if((wt+=dt)>80){wt=0;weather=(Math.random()*3)|0}
const ang=(clock-.25)*Math.PI*2,sd=V(Math.cos(ang),Math.sin(ang),.35).normalize(),day=clamp(sd.y*3+.15,0,1),dusk=clamp(1-Math.abs(sd.y)*3,0,1);
skyU.sd.value.copy(sd);skyU.night.value=1-day;
skyU.top.value.set(0x030615).lerp(lin(weather?0x6a7078:0x3a78c0),day);
skyU.hor.value.set(0x0a0d1c).lerp(lin(weather==1?0x777c80:weather==2?0xbb8a55:0xd8c8a8),day).lerp(lin(0xe8702a),dusk*.6);
scene.fog.color.copy(skyU.hor.value);scene.fog.density=[.0032,.009,.016][weather];
sun.intensity=2.4*day*(weather?.4:1);sun.color.set(0xfff0d8).lerp(lin(0xff8030),dusk);sun.position.copy(p).addScaledVector(sd,100);sun.target.position.copy(p);hemi.intensity=.12+day*.22;
glow.emissiveIntensity=(1-day)*4;lamps.forEach(l=>l.intensity=(1-day)*3);
if(windGain)windGain.gain.value=[.05,.2,.35][weather];
if(weather==2&&dt&&frame%3==0)puff(p.clone().add(V(R(20,-20),R(3),R(20,-20))),0xc09060,1,4,1,1.5,.5);
/* camera */
const mark=marks[stage];beacon.visible=!!mark;if(mark)beacon.position.set(mark[0],ground(...mark)+32,mark[1]);
const dist=aim?3:riding?9:6,head=p.clone().add(V(Math.cos(yaw)*.7,2,-Math.sin(yaw)*.7));
cam.position.lerp(V(head.x+Math.sin(yaw)*Math.cos(pitch)*dist,head.y+Math.sin(pitch)*dist,head.z+Math.cos(yaw)*Math.cos(pitch)*dist),1-Math.exp(-real*18));
cam.position.y=Math.max(cam.position.y,ground(cam.position.x,cam.position.z)+.5);cam.lookAt(head);
cam.fov=lerp(cam.fov,aim?40:slow?52:60,.1);cam.updateProjectionMatrix();sky.position.copy(cam.position);
if(frame%600==1){const old=envRT;envRT=pmrem.fromScene(envScene,0,1,800);scene.environment=envRT.texture;if(old)old.dispose()}
if(frame%2==0)reflect();sss.value=sun.intensity*.18;
const s=cam.position.clone().addScaledVector(sd,500).project(cam),front=cam.getWorldDirection(V()).dot(sd)>0;
pu.sp.value.set(s.x*.5+.5,s.y*.5+.5);pu.shaft.value=front?day*(weather?.25:.8):0;motion*=.85;
pu.blur.value=motion+(speed>10?.025:0);pu.dof.value=aim?1:0;pu.focus.value=aim?30:dist;hurt=Math.max(0,hurt-real);pu.hurt.value=hurt;pu.slow.value=slow?1:0;
renderer.setRenderTarget(rt);renderer.render(scene,cam);renderer.setRenderTarget(null);renderer.render(pscene,pcam);
if(frame%10==0){$('#stats').textContent=`Health ${Math.ceil(hp)}, ammo ${ammo}, $${money}${slow?', slow time':''}`;
$('#goal').textContent=goals[stage]+(mark?` (${Math.round(Math.hypot(p.x-mark[0],p.z-mark[1]))} m)`:'')}}
requestAnimationFrame(loop);
