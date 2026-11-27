import {createAdvancedEffects, createArcRibbonGeometry, createBrushArcMaterial} from './advanced-effects.js';
import {createCelFlame} from './cel-flame.js';
import {createEffectPool} from './effect-pool.js';
import {createBurnEffects} from './burn-effects.js';

export function createEffects(THREE, scene, assets, {heightAt=()=>0,displaySpace=false}={}) {
const MAX=720;
class Effects{
 constructor(scene,shared,assets){
  this.scene=scene;this.assets=assets;this.particles=[];this.projectiles=new Map();this.rings=new Map();this.pickups=new Map();this.warnings=new Map();this.transients=[];this.popups=[];
  this.clock={value:0};
  this.advanced=createAdvancedEffects(THREE,scene,{heightAt,displaySpace});
  this.burning=createBurnEffects(THREE,scene,{heightAt,displaySpace});

  // Calligraphic crescent blade geometry & ink-ember shader for swordwaves & slashes
  this.swordGeo=createArcRibbonGeometry(THREE,{inner:.52,outer:1.0,span:Math.PI*.72,segs:32,lift:.10});
  this.swordGeo.rotateY(-Math.PI*.36);
  this.swordMat=createBrushArcMaterial(THREE,{inkColor:0x0b0e14,rimColor:0xf23822,coreColor:0xfff5e0,clock:this.clock,opacity:.96,boss:false});

  this.slashGeoHero=createArcRibbonGeometry(THREE,{inner:.48,outer:1.02,span:Math.PI*.92,segs:36,lift:.16});
  this.slashGeoHero.rotateY(-Math.PI*.46);
  this.slashGeoWide=createArcRibbonGeometry(THREE,{inner:.50,outer:1.02,span:Math.PI*1.35,segs:48,lift:.18});
  this.slashGeoWide.rotateY(-Math.PI*.675);

  this.pool=createEffectPool();this.arrowAxis=new THREE.Vector3(0,-1,0);this.arrowDirection=new THREE.Vector3();
  this.time=0;this.flameBursts=[];this.fireTemplate=createCelFlame(THREE,{displaySpace,animated:true});
  this.sparkMatrix=new THREE.Matrix4();this.sparkPosition=new THREE.Vector3();this.sparkScale=new THREE.Vector3();this.sparkRotation=new THREE.Quaternion();this.sparkUp=new THREE.Vector3(0,1,0);this.sparkVel=new THREE.Vector3();
  this.dabs=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1,0),new THREE.MeshBasicMaterial({color:0xffffff,depthWrite:false}),MAX);
  this.dabs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.dabs.frustumCulled=false;this.dabs.count=0;scene.add(this.dabs);
  this.sparkColor=new THREE.Color();this.fireDirection=new THREE.Vector3();
  this.arrowGeo=null;this.arrowMat=new THREE.MeshBasicMaterial({color:0xfff6ea});
  this.orbGeo=new THREE.IcosahedronGeometry(.14,1);this.fireMat=new THREE.MeshBasicMaterial({color:0xff4426});this.shadowMat=new THREE.MeshBasicMaterial({color:0x9e161d});

  // Soft ink-ripple shader ring for dash/impact shockwaves (no harsh hard-edged geometric ring)
  this.ringPlane=new THREE.PlaneGeometry(2,2);this.ringPlane.rotateX(-Math.PI/2);
  this.pickupGeo=new THREE.IcosahedronGeometry(.12,1);this.pickupMat=new THREE.MeshBasicMaterial({color:0xff7548});
  this.warningGeo=new THREE.RingGeometry(.55,1,28,1,-.78,1.56);this.warningGeo.rotateX(-Math.PI/2);
 }
 makeRippleMat(hex){
  return new THREE.ShaderMaterial({
   transparent:true,depthWrite:false,side:THREE.DoubleSide,
   uniforms:{uColor:{value:new THREE.Color(hex)},uAlpha:{value:.85}},
   vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
   fragmentShader:`varying vec2 vUv;uniform vec3 uColor;uniform float uAlpha;void main(){
    vec2 p=vUv*2.0-1.0;float r=length(p);if(r>1.0)discard;
    float a=atan(p.y,p.x);
    float wobble=0.86+0.05*sin(a*5.0)+0.03*cos(a*11.0);
    float band=1.0-smoothstep(0.015,0.14,abs(r-wobble));
    float innerMist=(1.0-smoothstep(0.2,wobble,r))*0.12;
    gl_FragColor=vec4(uColor,(band*0.85+innerMist)*uAlpha);
   }`
  });
 }
 burst(x,z,color,n=12,size=.08){
  for(let i=0;i<n;i++){
   const a=Math.random()*6.28,s=1.4+Math.random()*4.2;
   this.particles.push({x,y:heightAt(x,z)+.85+Math.random()*.4,z,vx:Math.cos(a)*s,vy:1.2+Math.random()*3.4,vz:Math.sin(a)*s,life:.42+Math.random()*.42,total:.84,size:size*(.6+Math.random()*.8),color,seed:Math.random()*999});
  }
  if(this.particles.length>MAX)this.particles.splice(0,this.particles.length-MAX);
 }
 prewarm(draw){this.burning.prewarm(draw)}
 ring(x,z,r,color,life=.48){
  const m=this.pool.acquire('ripple',()=>new THREE.Mesh(this.ringPlane,this.makeRippleMat(color)),m=>m.material.dispose());
  m.material.uniforms.uColor.value.setHex(color);m.material.uniforms.uAlpha.value=.82;
  m.position.set(x,heightAt(x,z)+.13,z);m.scale.setScalar(r);
  this.scene.add(m);this.transients.push({m,life,total:life,expand:true,shaderAlpha:true});
 }
 onEvent(e){
  if(e.type==='hit'){this.burst(e.x,e.z,[.04,.05,.07],4,.055);this.burst(e.x,e.z,[1,.32,.16],3,.042);this.popups.push({x:e.x,z:e.z,y:2,life:.7,amount:Math.round(e.amount),color:'#fff0bf'});}
  if(e.type==='hurt'){this.burst(e.x,e.z,[.88,.14,.10],8,.07);this.popups.push({x:e.x,z:e.z,y:2,life:.7,amount:'−'+Math.round(e.amount),color:'#ffb7a1'});}
  if(e.type==='kill'){this.burst(e.x,e.z,[.03,.04,.06],16,.11);this.burst(e.x,e.z,[.98,.26,.14],10,.065);}
  if(e.type==='burst'){
   if(e.kind==='fire'){
    const root=this.pool.acquire('fire-burst',()=>{const root=new THREE.Group();for(let i=0;i<5;i++){const flame=this.fireTemplate.clone();flame.userData.phase=i*1.3;root.add(flame)}return root});root.position.set(e.x,heightAt(e.x,e.z)+.15,e.z);
    this.scene.add(root);this.flameBursts.push({root,life:.68,total:.68,radius:e.radius});
    if(this.flameBursts.length>12){this.pool.release(this.flameBursts.shift().root);}
    this.burst(e.x,e.z,[1,.36,.16],22,.065);this.burst(e.x,e.z,[.04,.05,.07],12,.09);this.ring(e.x,e.z,e.radius,0xf24424,.38);
   }else{this.burst(e.x,e.z,[.04,.04,.06],18,.12);this.burst(e.x,e.z,[.92,.16,.12],16,.08);this.ring(e.x,e.z,e.radius,0xb81d1a,.52);}
  }
  if(e.type==='slash'||e.type==='enemy-slash'||e.type==='officer-sweep'){
   const wide=(e.spread||1.6)>2.2,hero=e.type==='slash';
   const poolKey=(hero?'h':'e')+(wide?'w':'n');
   const m=this.pool.acquire('brush-slash-'+poolKey,()=>new THREE.Mesh(
    wide?this.slashGeoWide:this.slashGeoHero,
    createBrushArcMaterial(THREE,{
     inkColor:hero?0x080b10:0x140608,
     rimColor:hero?0xf23822:0xd41c18,
     coreColor:hero?0xfff6e5:0xff9c7a,
     clock:this.clock,opacity:.94,boss:!hero
    })
   ),m=>m.material.dispose());
   m.material.uniforms.uOpacity.value=.95;
   m.scale.set(e.radius,1,e.radius);
   m.position.set(e.x,heightAt(e.x,e.z)+.76,e.z);
   m.rotation.set((Math.random()-.5)*.16,e.angle-Math.PI/2,0);
   this.scene.add(m);
   this.transients.push({m,life:.24,total:.24,shaderOpacity:true,spin:hero?-1.4:1.1});
  }
  if(['boss-summon','boss-phase','boss-enrage'].includes(e.type)){this.ring(e.x,e.z,e.type==='boss-summon'?1.5:3.8,e.type==='boss-enrage'?0xe61e18:0x9e161c,.88);this.burst(e.x,e.z,[.03,.04,.06],20,.12);this.burst(e.x,e.z,[1,.22,.12],24,.08);}
  if(['dash','heal','shrine','counter'].includes(e.type)){this.ring(e.x,e.z,e.type==='shrine'?2.6:1.7,e.type==='dash'?0x161b22:0xf04826,.52);this.burst(e.x,e.z,e.type==='dash'?[.05,.06,.08]:[1,.36,.18],14,.07);}
  if(e.type==='chain'||e.type==='ricochet'){
   const m=this.pool.acquire('chain',()=>{const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(9),3).setUsage(THREE.DynamicDrawUsage));const line=new THREE.Line(geo,new THREE.LineBasicMaterial({color:0xff6b42,transparent:true}));line.frustumCulled=false;return line},m=>{m.geometry.dispose();m.material.dispose()});
   const ay=heightAt(e.x,e.z)+1.2,by=heightAt(e.targetX,e.targetZ)+1.2,a=m.geometry.attributes.position;
   a.setXYZ(0,e.x,ay,e.z);a.setXYZ(1,e.x+(e.targetX-e.x)*.45+.2,ay+(by-ay)*.45+.35,e.z+(e.targetZ-e.z)*.45+.1);a.setXYZ(2,e.targetX,by,e.targetZ);
   a.needsUpdate=true;m.material.opacity=.88;this.scene.add(m);this.transients.push({m,life:.22,total:.22});
  }
 }
 update(dt,game,camera){
  this.time+=dt;this.clock.value=this.time;
  this.advanced.update(dt,game,camera);
  this.burning.update(game,camera);
  this.fireTemplate.userData.flameClock.value=this.time;
  for(const p of this.particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=5.2*dt;p.vx*=.98;p.vz*=.98;}
  this.particles=this.particles.filter(p=>p.life>0);
  const count=Math.min(MAX,this.particles.length);this.dabs.count=count;
  for(let i=0;i<count;i++){
   const p=this.particles[i],fade=Math.min(1,p.life/p.total*2.2);
   this.sparkPosition.set(p.x,p.y,p.z);
   this.sparkVel.set(p.vx,p.vy,p.vz);
   const spd=this.sparkVel.length();
   if(spd>.05)this.sparkRotation.setFromUnitVectors(this.sparkUp,this.sparkVel.divideScalar(spd));
   else this.sparkRotation.identity();
   this.sparkScale.set(p.size*.36*fade,p.size*(1.4+spd*.42)*fade,p.size*.36*fade);
   this.sparkMatrix.compose(this.sparkPosition,this.sparkRotation,this.sparkScale);
   this.dabs.setMatrixAt(i,this.sparkMatrix);
   this.dabs.setColorAt(i,this.sparkColor.setRGB(...p.color));
  }
  this.dabs.instanceMatrix.needsUpdate=true;if(this.dabs.instanceColor)this.dabs.instanceColor.needsUpdate=true;
  for(const f of this.flameBursts){f.life-=dt;const t=1-f.life/f.total;
   f.root.children.forEach((m,i)=>{const a=i/5*Math.PI*2,spread=f.radius*.5*Math.sin(t*Math.PI*.65);m.position.set(Math.cos(a)*spread,t*.25,Math.sin(a)*spread);m.quaternion.copy(camera.quaternion);m.rotation.z+=(i-2)*.15;
    const swell=Math.sin(Math.min(1,t*1.8)*Math.PI*.5)*Math.pow(Math.max(0,1-t),.65);m.scale.setScalar((i===0?.9:.56)*Math.min(1.35,f.radius*.52)*swell);});
  }
  this.flameBursts=this.flameBursts.filter(f=>{if(f.life<=0){this.pool.release(f.root);return false;}return true;});
  const ids=new Set();
  for(const p of game.projectiles){ids.add(p.id);let m=this.projectiles.get(p.id);if(!m){
   if(p.kind==='bolt'||p.kind==='enemy-arrow'){m=this.pool.acquire('arrow',()=>{const root=this.assets.arrow.scene.clone(true);root.scale.setScalar(1.25);root.traverse(o=>{if(o.isMesh)o.material=this.arrowMat;});return root});}
   else if(p.kind==='swordwave'){m=this.pool.acquire('swordwave',()=>new THREE.Mesh(this.swordGeo,this.swordMat));m.scale.set(1.85,1,1.85);}
   else if(p.kind==='fire'){m=this.pool.acquire('fire',()=>this.fireTemplate.clone());m.scale.set(.44,.58,.44);m.userData.emit=0;}
   else m=this.pool.acquire('shadow',()=>new THREE.Mesh(this.orbGeo,this.shadowMat));
   this.scene.add(m);this.projectiles.set(p.id,m);
  }
   m.position.set(p.x,heightAt(p.x,p.z)+1.15,p.z);
   if(p.kind==='bolt'||p.kind==='enemy-arrow')m.quaternion.setFromUnitVectors(this.arrowAxis,this.arrowDirection.set(p.vx,0,p.vz).normalize());
   if(p.kind==='swordwave'){
    m.rotation.set(0,Math.atan2(p.vx,p.vz)-Math.PI/2,0);
    if(Math.random()<.45)this.particles.push({x:p.x,y:m.position.y,z:p.z,vx:-p.vx*.06,vy:.5,vz:-p.vz*.06,life:.24,total:.24,size:.055,color:Math.random()<.5?[.04,.05,.07]:[1,.36,.18],seed:p.id});
   }
   if(p.kind==='fire'){
    m.quaternion.copy(camera.quaternion);this.fireDirection.set(p.vx,0,p.vz).transformDirection(camera.matrixWorldInverse);
    m.rotateZ(Math.atan2(this.fireDirection.y,this.fireDirection.x)+Math.PI/2);
    m.userData.emit+=dt;
    if(m.userData.emit>=.022){m.userData.emit%=.022;this.particles.push({x:p.x-p.vx*.016,y:m.position.y,z:p.z-p.vz*.016,vx:-p.vx*.05,vy:.55,vz:-p.vz*.05,life:.3,total:.3,size:.075,color:[1,.42,.18],seed:p.id});}
   }
  }
  for(const [id,m]of this.projectiles)if(!ids.has(id)){this.pool.release(m);this.projectiles.delete(id);}
  const hids=new Set();
  for(const h of game.hazards){hids.add(h.id);let m=this.rings.get(h.id);if(!m){m=this.pool.acquire('hazard',()=>new THREE.Mesh(this.ringPlane,this.makeRippleMat(0xb81e1c)),m=>m.material.dispose());this.scene.add(m);this.rings.set(h.id,m);}m.position.set(h.x,heightAt(h.x,h.z)+.13,h.z);m.scale.setScalar(h.r);m.material.uniforms.uAlpha.value=.35+.35*Math.sin((1-h.left)*10)**2;}
  for(const [id,m]of this.rings)if(!hids.has(id)){this.pool.release(m);this.rings.delete(id);}
  const pids=new Set();
  for(const p of game.pickups){pids.add(p.id);let m=this.pickups.get(p.id);if(!m){m=this.pool.acquire('pickup',()=>new THREE.Mesh(this.pickupGeo,this.pickupMat));this.pickups.set(p.id,m);this.scene.add(m);}m.position.set(p.x,heightAt(p.x,p.z)+.45+Math.sin(game.time*3+p.id)*.08,p.z);m.rotation.y=game.time;const s=p.life<3?.65+.35*Math.sin(game.time*10):1;m.scale.setScalar(s);}
  for(const [id,m] of this.pickups)if(!pids.has(id)){this.pool.release(m);this.pickups.delete(id);}
  const wids=new Set();
  for(const e of game.enemies){if(!e.attack||e.hp<=0||e.kind==='mage'||e.kind==='boss')continue;wids.add(e.id);let m=this.warnings.get(e.id);if(!m){m=this.pool.acquire('warning',()=>new THREE.Mesh(this.warningGeo,new THREE.MeshBasicMaterial({color:0x1b1e24,transparent:true,opacity:.14,depthWrite:false,side:THREE.DoubleSide})),m=>m.material.dispose());this.scene.add(m);this.warnings.set(e.id,m);}m.position.set(e.x,heightAt(e.x,e.z)+.08,e.z);m.rotation.y=e.face-Math.PI/2;m.scale.setScalar(e.kind==='warrior'?2.3:1.8);m.material.opacity=.10+(1-e.attack.left/(e.kind==='warrior'?.9:.62))*.18;}
  for(const [id,m] of this.warnings)if(!wids.has(id)){this.pool.release(m);this.warnings.delete(id);}
  for(const fx of this.transients){
   fx.life-=dt;
   const ratio=Math.max(0,fx.life/fx.total);
   if(fx.shaderAlpha)fx.m.material.uniforms.uAlpha.value=ratio*.82;
   else if(fx.shaderOpacity)fx.m.material.uniforms.uOpacity.value=Math.pow(ratio,.65)*.95;
   else fx.m.material.opacity=ratio*.85;
   if(fx.expand)fx.m.scale.multiplyScalar(1+dt*.95);
   if(fx.spin)fx.m.rotation.y+=fx.spin*dt;
  }
  this.transients=this.transients.filter(fx=>{if(fx.life<=0){this.pool.release(fx.m);return false;}return true;});
  for(const p of this.popups){p.life-=dt;p.y+=dt*.7;}this.popups=this.popups.filter(p=>p.life>0).slice(-28);
 }
 clear(){this.advanced.clear();this.burning.clear();for(const f of this.flameBursts)this.pool.release(f.root);this.flameBursts=[];this.dabs.count=0;this.particles=[];this.popups=[];for(const m of this.pickups.values())this.pool.release(m);this.pickups.clear();for(const m of this.warnings.values())this.pool.release(m);this.warnings.clear();for(const m of this.projectiles.values())this.pool.release(m);this.projectiles.clear();for(const m of this.rings.values())this.pool.release(m);this.rings.clear();for(const f of this.transients)this.pool.release(f.m);this.transients=[];}
 dispose(){
  this.clear();this.pool.dispose();this.advanced.dispose();this.burning.dispose();
  this.swordGeo.dispose();this.swordMat.dispose();this.slashGeoHero.dispose();this.slashGeoWide.dispose();this.ringPlane.dispose();
  this.scene.remove(this.dabs);this.dabs.geometry.dispose();this.dabs.material.dispose();this.fireTemplate.userData.dispose();
  for(const resource of [this.arrowMat,this.orbGeo,this.fireMat,this.shadowMat,this.pickupGeo,this.pickupMat,this.warningGeo])resource.dispose();
 }
}
return new Effects(scene, null, assets);
}
