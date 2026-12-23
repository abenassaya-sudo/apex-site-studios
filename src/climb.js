import {Scene,PerspectiveCamera,WebGLRenderer,Color,Fog,BufferGeometry,Float32BufferAttribute,Mesh,MeshLambertMaterial,MeshBasicMaterial,ShaderMaterial,SphereGeometry,BackSide,HemisphereLight,DirectionalLight,PointLight,InstancedMesh,OctahedronGeometry,ConeGeometry,CylinderGeometry,BoxGeometry,IcosahedronGeometry,Object3D,Group,Vector3,Points,PointsMaterial,CanvasTexture,AdditiveBlending,DoubleSide,SRGBColorSpace} from 'three';

const root=document.getElementById('top'),canvas=document.getElementById('scene');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const nav=document.querySelector('nav');
const beats=[...root.querySelectorAll('.beat')];
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t);
let seed=11;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
const hash=(x,z)=>{const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s)};
const noise=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),u=ease(x-i),v=ease(z-j);return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)};

const A0=.35,SWEEP=1.5,H=15,R=15.5;
const vx=Math.sin(A0)*17.2,vz=Math.cos(A0)*17.2;           // the street at the foot of the peak
const far=[];
for(let i=0;i<17;i++){const a=i/17*6.283+rnd()*.2,d=42+rnd()*18,near=a>A0-.5&&a<A0+1.15;if(!near)far.push([Math.sin(a)*d,Math.cos(a)*d,5+rnd()*6,12+rnd()*7])}
function height(x,z){
  const r=Math.hypot(x,z),a=Math.atan2(x,z),k=Math.min(1,r/5);
  const re=r*(1+k*(.15*Math.sin(a*5+.9)+.08*Math.sin(a*9+2.1)));
  let h=H*Math.pow(clamp(1-re/R),1.3);
  h+=(noise(x*.55+9,z*.55)-.5)*2.1*Math.min(1,h/3)*Math.min(1,r/2.5);
  for(const[fx,fz,fh,fr]of far){const d=Math.hypot(x-fx,z-fz);if(d<fr)h=Math.max(h,fh*Math.pow(1-d/fr,1.15)+(noise(x*.4,z*.4)-.5)*1.4*(1-d/fr))}
  h+=noise(x*.16,z*.16)*.7;
  const v=Math.hypot(x-vx,z-vz);
  return mix(.25,h,ease(clamp((v-4.4)/2.6)));
}
const camAngle=t=>A0+SWEEP*t;
const trail=t=>{const r=14.2*Math.pow(1-t,.92)+.12,a=camAngle(t*.8)+.36*Math.sin(t*Math.PI*6)*(1-t*.6);const x=Math.sin(a)*r,z=Math.cos(a)*r;return new Vector3(x,height(x,z)+.2,z)};

function build(){
  const renderer=new WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:!!window.__shot});
  renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<800?1.75:2));
  const scene=new Scene(),cam=new PerspectiveCamera(38,1,.1,260);
  scene.fog=new Fog(0x1b3a60,26,92);

  // terrain, one flat colour per facet
  const N=150,S=132,c=S/N,P=[];
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
    const x=-S/2+i*c+(hash(i,j)-.5)*c*.62,z=-S/2+j*c+(hash(j+50,i)-.5)*c*.62;P.push([x,height(x,z),z])}
  // pin one vertex to the exact summit
  let bi=0,bd=9;P.forEach((p,i)=>{const d=Math.hypot(p[0],p[2]);if(d<bd){bd=d;bi=i}});P[bi]=[0,H+.5,0];
  const pos=[],col=[],C=new Color(),snow=new Color('#F4F7FA'),shade=new Color('#B9CBE0'),rock=new Color('#4A6488'),rock2=new Color('#2F486B'),low=new Color('#24493F'),low2=new Color('#1D3B3B');
  const face=(a,b,d)=>{
    const mx=(a[0]+b[0]+d[0])/3,my=(a[1]+b[1]+d[1])/3,mz=(a[2]+b[2]+d[2])/3;
    const steep=Math.max(a[1],b[1],d[1])-Math.min(a[1],b[1],d[1]),q=hash(mx*3,mz*3);
    const line=7.1+(noise(mx*.5,mz*.5)-.5)*3.4+steep*.75;
    if(my>line)C.copy(snow).lerp(shade,q*.5);
    else if(my>1.9+noise(mx*.3,mz*.3)*1.3)C.copy(rock).lerp(rock2,q);
    else C.copy(low).lerp(low2,q);
    pos.push(...a,...b,...d);for(let k=0;k<3;k++)col.push(C.r,C.g,C.b)};
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i,b=a+1,d=a+N+1,e=d+1;
    if((i+j)%2){face(P[a],P[d],P[b]);face(P[b],P[d],P[e])}else{face(P[a],P[d],P[e]);face(P[a],P[e],P[b])}}
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(pos,3));g.setAttribute('color',new Float32BufferAttribute(col,3));g.computeVertexNormals();
  scene.add(new Mesh(g,new MeshLambertMaterial({vertexColors:true,flatShading:true})));

  // sky
  const U={top:{value:new Color()},mid:{value:new Color()},hor:{value:new Color()},sun:{value:new Vector3()},star:{value:1}};
  const sky=new Mesh(new SphereGeometry(200,32,20),new ShaderMaterial({side:BackSide,depthWrite:false,fog:false,uniforms:U,
    vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 d;uniform vec3 top,mid,hor,sun;uniform float star;
      float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.54);}
      void main(){vec3 n=normalize(d);float y=n.y;vec3 c=mix(hor,mid,smoothstep(-.04,.2,y));c=mix(c,top,smoothstep(.14,.62,y));
      float s=max(dot(n,normalize(sun)),0.);c+=vec3(1.,.55,.25)*(pow(s,9.)*.28+pow(s,90.)*.5);
      vec3 q=floor(n*95.);float r=h(q);vec3 f=fract(n*95.)-.5;c+=star*step(.988,r)*smoothstep(.34,.0,length(f))*smoothstep(.08,.3,y);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`}));
  sky.renderOrder=-1;scene.add(sky);

  const hemi=new HemisphereLight(0x8fb4e6,0x1a2740,1),sun=new DirectionalLight(0xffffff,1),lead=new PointLight(0xff8a3c,9,8,1.5);
  scene.add(hemi,sun,lead);

  const o=new Object3D(),place=(m,i,x,y,z,s,ry=0,sy=s)=>{o.position.set(x,y,z);o.rotation.set(0,ry,0);o.scale.set(s,sy,s);o.updateMatrix();m.setMatrixAt(i,o.matrix)};

  // pines
  const path=[];for(let i=0;i<=120;i++)path.push(trail(i/120));
  const spots=[];let guard=0;
  while(spots.length<420&&guard++<9000){const a=rnd()*6.283,r=9+rnd()*27,x=Math.sin(a)*r,z=Math.cos(a)*r,y=height(x,z);
    if(y>3.4||Math.hypot(x-vx,z-vz)<5.2||path.some(p=>Math.hypot(p.x-x,p.z-z)<.8))continue;
    const da=Math.abs(a-A0);if(r>19&&da<.42)continue;spots.push([x,y,z,.7+rnd()*.7,rnd()*6])}
  const pm=new MeshLambertMaterial({color:'#2C5A4B',flatShading:true}),pm2=new MeshLambertMaterial({color:'#38705A',flatShading:true});
  const t1=new InstancedMesh(new ConeGeometry(.5,1.1,6),pm,spots.length),t2=new InstancedMesh(new ConeGeometry(.36,.95,6),pm2,spots.length);
  spots.forEach(([x,y,z,s,r],i)=>{place(t1,i,x,y+.5*s,z,s,r);place(t2,i,x,y+1.12*s,z,s,r+.5)});scene.add(t1,t2);

  // the street: five little shops with lit windows
  const street=new Group();street.position.set(vx,.25,vz);street.rotation.y=A0;scene.add(street);
  const lam=(c)=>new MeshLambertMaterial({color:c,flatShading:true});
  const glow=new MeshBasicMaterial({color:'#FFC77D'}),dark=lam('#10243E');
  const box=(w,h,d,m,x,y,z,p)=>{const b=new Mesh(new BoxGeometry(w,h,d),m);b.position.set(x,y,z);p.add(b);return b};
  [['#E9EEF2','#F26A1B',1.1],['#8FB1D6','#10243E',.9],['#F26A1B','#F3F5F4',1.3],['#C9D7EA','#F26A1B',.95],['#F3D9BF','#24508A',1.15]].forEach(([wall,awn,h],i)=>{
    const s=new Group();s.position.set((i-2)*1.32,0,Math.abs(i-2)*.16);s.rotation.y=-(i-2)*.07;street.add(s);
    box(1.12,h,1,lam(wall),0,h/2,0,s);
    if(i%2){const roof=new Mesh(new CylinderGeometry(.0,.86,.5,4),lam('#1B3657'));roof.rotation.y=Math.PI/4;roof.position.y=h+.25;s.add(roof)}
    else{box(1.22,.12,1.1,lam('#1B3657'),0,h+.06,0,s);box(.5,.2,.06,lam(awn),0,h+.2,.5,s)}
    box(.52,.36,.04,glow,-.2,.4,.5,s);box(.24,.56,.04,dark,.34,.28,.5,s);
    const a=box(1.12,.05,.42,lam(awn),0,.72,.66,s);a.rotation.x=.42;
  });
  const warm=new PointLight(0xffa95c,14,7,1.6);warm.position.set(vx*1.12,1.5,vz*1.12);scene.add(warm);

  // trail lamps
  const L=54,lamps=new InstancedMesh(new OctahedronGeometry(.1,0),new MeshBasicMaterial(),L),lp=[];
  for(let i=0;i<L;i++){const p=trail(i/(L-1)*.975);lp.push(p);place(lamps,i,p.x,p.y+.05,p.z,1)}
  scene.add(lamps);
  const tc=document.createElement('canvas');tc.width=tc.height=64;const x2=tc.getContext('2d'),gr=x2.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,'rgba(255,190,120,1)');gr.addColorStop(.25,'rgba(242,106,27,.55)');gr.addColorStop(1,'rgba(242,106,27,0)');x2.fillStyle=gr;x2.fillRect(0,0,64,64);
  const tex=new CanvasTexture(tc);tex.colorSpace=SRGBColorSpace;
  const hg=new BufferGeometry();hg.setAttribute('position',new Float32BufferAttribute(lp.flatMap(p=>[p.x,p.y+.08,p.z]),3));
  const halo=new Points(hg,new PointsMaterial({map:tex,size:1.05,transparent:true,depthWrite:false,blending:AdditiveBlending,fog:false}));scene.add(halo);
  const headG=new BufferGeometry();headG.setAttribute('position',new Float32BufferAttribute([0,0,0],3));
  const head=new Points(headG,new PointsMaterial({map:tex,size:2.6,transparent:true,depthWrite:false,blending:AdditiveBlending,fog:false}));scene.add(head);

  // flag
  const flag=new Group();flag.position.set(0,H+.4,0);const pole=new Mesh(new CylinderGeometry(.03,.03,1.7,5),lam('#F3F5F4'));pole.position.y=.8;flag.add(pole);
  const fg=new BufferGeometry(),fv=new Float32Array(6*2*3*3);fg.setAttribute('position',new Float32BufferAttribute(fv,3));
  const cloth=new Mesh(fg,new MeshLambertMaterial({color:'#F26A1B',emissive:'#F26A1B',emissiveIntensity:.35,side:DoubleSide,flatShading:true}));flag.add(cloth);scene.add(flag);
  const wave=t=>{const a=fg.attributes.position,p=(i,j)=>{const u=i/6,w=.72*(1-u*.35);return[u*1.25,1.62-(j?w:0)-u*.1,Math.sin(u*5-t*3.2)*.13*u]};let k=0;
    for(let i=0;i<6;i++)for(const q of[p(i,0),p(i,1),p(i+1,0),p(i+1,0),p(i,1),p(i+1,1)])a.setXYZ(k++,...q);a.needsUpdate=true;fg.computeVertexNormals()};

  // clouds: low sea of faceted puffs you rise through
  const cm=new MeshLambertMaterial({color:'#ffffff',flatShading:true}),clouds=new Group();scene.add(clouds);
  const puff=new IcosahedronGeometry(1,1);
  for(let i=0;i<34;i++){const a=i/34*6.283+rnd()*.2,d=20+rnd()*26,cl=new Group(),n=3+Math.floor(rnd()*3);
    for(let k=0;k<n;k++){const m=new Mesh(puff,cm),s=1.1+rnd()*1.5;m.scale.set(s*1.5,s*.62,s);m.position.set((k-n/2)*1.8,rnd()*.4,rnd()*1.2);m.rotation.y=rnd()*6;cl.add(m)}
    cl.position.set(Math.sin(a)*d,5.2+rnd()*2.2,Math.cos(a)*d);cl.rotation.y=a;cl.userData={a,y:cl.position.y,k:rnd()*6};clouds.add(cl)}

  const keys=[
    {top:'#081629',mid:'#17345A',hor:'#D9632A',fog:'#3A3F5C',hemi:.95,sun:1.0,sc:'#8FB4F0'},
    {top:'#15345C',mid:'#5D7296',hor:'#FF9A57',fog:'#8A7C8C',hemi:1.25,sun:2.2,sc:'#FFB27A'},
    {top:'#3C78B8',mid:'#A6C9EA',hor:'#FFE3C2',fog:'#D5DEE8',hemi:1.75,sun:2.0,sc:'#FFE6C8'}];
  for(const k of keys)for(const n of['top','mid','hor','fog','sc'])k[n]=new Color(k[n]);
  const on=new Color('#FFB873'),off=new Color('#5B6F8C'),look=new Vector3();
  let W=0,HH=0;
  function size(){W=canvas.clientWidth;HH=canvas.clientHeight;renderer.setSize(W,HH,false);cam.aspect=W/HH;cam.updateProjectionMatrix()}
  function draw(p,time,mx,my){
    const k=p<.5?0:1,f=ease(clamp(p*2-k)),a=keys[k],b=keys[k+1];
    U.top.value.lerpColors(a.top,b.top,f);U.mid.value.lerpColors(a.mid,b.mid,f);U.hor.value.lerpColors(a.hor,b.hor,f);
    scene.fog.color.lerpColors(a.fog,b.fog,f);hemi.intensity=mix(a.hemi,b.hemi,f);sun.intensity=mix(a.sun,b.sun,f);sun.color.lerpColors(a.sc,b.sc,f);
    lead.intensity=mix(11,2.5,p);U.star.value=clamp(1-p*2.2);warm.intensity=mix(16,3,p);
    const e=ease(p),ang=camAngle(e)+mx*.07,tall=W/HH<.8;
    const dist=mix(tall?70:36.5,tall?15.5:12.5,Math.pow(e,tall?.7:1)),y=mix(3.4,16.6,Math.pow(e,.85))+my*.5;
    if(tall){scene.fog.near=mix(62,26,e);scene.fog.far=mix(125,92,e)}else{scene.fog.near=26;scene.fog.far=92}
    cam.position.set(Math.sin(ang)*dist,y,Math.cos(ang)*dist);
    look.set(0,mix(tall?9.2:7.3,14.8,e)+(tall?0:Math.sin(Math.PI*e)*1.9),0);cam.lookAt(look);
    const ox=tall?0:-.2*W,oy=tall?mix(-.165,-.17,e)*HH:0;cam.setViewOffset(W,HH,ox,oy,W,HH);
    const sa=ang+2.2;U.sun.value.set(Math.sin(ang+Math.PI-.55),mix(-.03,.16,p),Math.cos(ang+Math.PI-.55));
    sun.position.set(Math.sin(sa-3.3)*20,mix(9,15,p),Math.cos(sa-3.3)*20);
    const reach=mix(.1,1,clamp(p/.86));
    for(let i=0;i<L;i++)lamps.setColorAt(i,i/(L-1)<=reach?on:off);lamps.instanceColor.needsUpdate=true;
    hg.setDrawRange(0,Math.floor(reach*(L-1))+1);halo.material.opacity=mix(1,.55,p);
    const h=trail(reach*.975);head.position.copy(h);head.position.y+=.1;head.material.size=2.5+Math.sin(time*2.4)*.25;lead.position.set(h.x*1.05,h.y+.8,h.z*1.05);
    const puffed=ease(clamp((p-.3)*2.4));clouds.visible=puffed>.01;
    // solid clouds only, and never on the camera's side of the peak
    if(clouds.visible)for(const c of clouds.children){const u=c.userData,s=puffed*(1-ease(clamp((Math.cos(u.a-ang)+.15)/.4)));c.visible=s>.02;c.scale.setScalar(Math.max(s,.02));c.position.y=u.y-(1-s)*2+Math.sin(time*.35+u.k)*.12}
    flag.rotation.y=ang+.15;wave(time);sky.position.copy(cam.position);
    renderer.render(scene,cam)}
  size();return{draw,size};
}

let world;try{world=build()}catch(e){world=null}
if(!world||reduce){root.classList.add('flat');if(world){world.size();world.draw(.1,0,0,0);root.classList.add('ready');addEventListener('resize',()=>{world.size();world.draw(.1,0,0,0)})}}
else{
  root.classList.add('live');world.size();
  const spans=[[-1,.17],[.25,.44],[.5,.69],[.8,2]];
  let cur=0,mx=0,my=0,tx=0,ty=0,run=false,first=true;
  const stage=root.querySelector('.stage'),range=()=>root.offsetHeight-stage.offsetHeight,target=()=>clamp(-root.getBoundingClientRect().top/range());let last=0;
  const overlay=p=>{beats.forEach((b,i)=>{const[s,e]=spans[i],o=clamp(Math.min((p-s)/.05+1,(e-p)/.05+1));b.style.opacity=o;b.style.transform=`translateY(${(p<s?1:-1)*(1-o)*26}px)`;b.classList.toggle('on',o>.5)});
    root.style.setProperty('--dusk',clamp((.74-p)/.06)*(.35+.65*clamp(p*3)));root.style.setProperty('--dawn',clamp((p-.74)/.06));nav.classList.toggle('day',p>.72)};
  const paint=(p,t)=>{overlay(p);world.draw(p,t,mx,my)};
  window.__climb=paint;
  const tick=t=>{if(!run)return;const g=target();const dt=Math.min(.05,(t-last)/1000);last=t;cur=first?g:cur+(g-cur)*(1-Math.exp(-dt*8));first=false;const e=1-Math.exp(-dt*3);mx+=(tx-mx)*e;my+=(ty-my)*e;paint(cur,t/1000);if(!root.classList.contains('ready')){root.classList.add('ready');setTimeout(()=>root.classList.add('shown'),900)}requestAnimationFrame(tick)};
  new IntersectionObserver(([e])=>{const was=run;run=e.isIntersecting&&!window.__shot;if(run&&!was)requestAnimationFrame(tick)}).observe(root);
  if(matchMedia('(pointer:fine)').matches)addEventListener('pointermove',e=>{tx=e.clientX/innerWidth*2-1;ty=1-e.clientY/innerHeight*2},{passive:true});
  let sw=canvas.clientWidth,sh=canvas.clientHeight;addEventListener('resize',()=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(w===sw&&h===sh)return;sw=w;sh=h;world.size();paint(cur,last/1000)});
  beats[3].querySelector('a').addEventListener('focus',()=>{if(target()<.8)scrollTo(0,root.offsetTop+range()*.95)});
}
