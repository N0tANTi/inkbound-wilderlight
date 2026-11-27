// Crimson Blood Moon, silver-crimson volumetric shafts, and rising cinema embers.
export function createNightAtmosphere(T,camera,heightAt){
 const group=new T.Group(),time={value:2},night={value:1}
 const rayMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
  uniforms:{uTime:time,uNight:night},
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`varying vec2 vUv;uniform float uTime;uniform float uNight;void main(){
   float edge=pow(max(0.0,sin(vUv.x*3.141593)),1.5);
   float fade=smoothstep(0.0,0.14,vUv.y)*(1.0-smoothstep(0.65,1.0,vUv.y));
   float grain=0.86+0.14*sin(vUv.y*32.0+vUv.x*12.0+uTime*0.35);
   vec3 beam=mix(vec3(0.86,0.22,0.18),vec3(0.75,0.82,0.92),smoothstep(0.2,0.9,vUv.y));
   gl_FragColor=vec4(beam,edge*fade*grain*0.26*uNight);
  }`})
 const vertices=[],uv=[]
 for(let i=0;i<5;i++){
  const start=new T.Vector3(-1.5+i*3.8,19,-21+i*1.1),end=start.clone().add(new T.Vector3(-13,-19,17))
  const axis=end.clone().sub(start),view=camera.position.clone().sub(start.clone().lerp(end,.5))
  const side=new T.Vector3().crossVectors(axis,view).normalize(),top=.65+i*.1,bottom=1.65+i*.22
  const a=start.clone().addScaledVector(side,-top),b=start.clone().addScaledVector(side,top)
  const c=end.clone().addScaledVector(side,-bottom),d=end.clone().addScaledVector(side,bottom)
  for(const p of [a,b,c,c,b,d])vertices.push(p.x,p.y,p.z)
  uv.push(0,0,1,0,0,1,0,1,1,0,1,1)
 }
 const rays=new T.BufferGeometry();rays.setAttribute('position',new T.Float32BufferAttribute(vertices,3));rays.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const rayMesh=new T.Mesh(rays,rayMaterial);rayMesh.renderOrder=4;group.add(rayMesh)

 // Giant hazy Blood Moon hanging low behind the ink birch canopy (visible in low-angle cinema shots)
 const moonGeo=new T.PlaneGeometry(34,34)
 const moonMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{uNight:night,uTime:time},
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`varying vec2 vUv;uniform float uNight;uniform float uTime;void main(){
   vec2 p=vUv*2.0-1.0;float r=length(p);if(r>1.0)discard;
   float disc=1.0-smoothstep(0.32,0.38,r);
   float crater=0.88+0.12*sin(p.x*14.0+p.y*9.0)*cos(p.y*12.0-p.x*6.0);
   float halo=exp(-r*r*3.8)*0.55+exp(-r*r*12.0)*0.45;
   vec3 col=mix(vec3(0.76,0.10,0.09),vec3(1.0,0.42,0.24),disc*crater);
   float alpha=clamp(disc*0.92+halo*0.65,0.0,1.0)*uNight;
   gl_FragColor=vec4(col,alpha);
  }`})
 const moon=new T.Mesh(moonGeo,moonMat)
 moon.position.set(-28,20,-68);moon.renderOrder=1;group.add(moon)

 // 110 rising glowing crimson & gold cinema embers drifting upward through the dark forest
 const positions=[],seeds=[]
 const random=i=>{const n=Math.sin(i*127.1+73.2)*43758.5453;return n-Math.floor(n)}
 for(let i=0;i<110;i++){
  const x=(random(i*3)-.5)*38,z=(random(i*3+1)-.52)*42
  positions.push(x,heightAt(x,z)+.2+random(i*3+2)*7.5,z);seeds.push(random(i+130))
 }
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('aSeed',new T.Float32BufferAttribute(seeds,1))
 const embers=new T.Points(geometry,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{uTime:time,uNight:night},
  vertexShader:`attribute float aSeed;uniform float uTime;varying float vGlow;varying float vSeed;void main(){
   vec3 p=position;
   float cycle=fract(aSeed+uTime*(0.06+aSeed*0.07));
   p.y=0.2+cycle*8.5;
   p.x+=sin(uTime*0.85+aSeed*28.0)*0.85+cycle*1.4;
   p.z+=cos(uTime*0.72+aSeed*19.0)*0.65;
   vec4 eye=modelViewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*eye;
   float fade=sin(cycle*3.141593);
   vGlow=(0.68+0.32*sin(uTime*3.6+aSeed*50.0))*fade;
   vSeed=aSeed;
   gl_PointSize=clamp((280.0+aSeed*260.0)/max(-eye.z,1.0),5.0,22.0);
  }`,
  fragmentShader:`varying float vGlow;varying float vSeed;uniform float uNight;void main(){
   float radius=length(gl_PointCoord-0.5);if(radius>0.5)discard;
   float core=1.0-smoothstep(0.05,0.18,radius),halo=exp(-radius*radius*16.0)*0.62;
   vec3 outer=vSeed>0.45?vec3(0.95,0.18,0.09):vec3(1.0,0.48,0.14);
   vec3 col=mix(outer,vec3(1.0,0.94,0.72),core);
   gl_FragColor=vec4(col,min(1.0,core+halo)*vGlow*uNight);
  }`}))
 embers.renderOrder=5;group.add(embers)
 group.userData.update=(amount,clock)=>{group.visible=amount>.001;night.value=amount;time.value=clock;moon.lookAt(camera.position)}
 return group
}
