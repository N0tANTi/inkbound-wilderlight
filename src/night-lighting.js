import {createNightAtmosphere} from './night-atmosphere.js'
// Ink-wash Blood Moon palette transition: keeps cinnabar maples & gold embers vivid in obsidian night.
export function createNightLighting(T,world,camera,heightAt){
 const night={value:0},seen=new WeakSet()
 const patch=src=>src.replace(/vec3 hazed\(vec3 c, vec3 world\) \{[\s\S]*?\n\}/,`vec3 hazed(vec3 c, vec3 world) {
  if(uJourneyNight<.001)return mix(c,airColour(normalize(world-cameraPosition)),mistBetween(world));
  float value=dot(c,vec3(.30,.59,.11));
  float crimson=smoothstep(.08,.30,c.r-max(c.g,c.b)*.90);
  vec3 moon=mix(vec3(.020,.024,.038),vec3(.24,.28,.36),pow(clamp(value,0.,1.),.92));
  moon+=c*vec3(.04,.045,.06);
  // Preserve crimson maples as smoldering vermilion silhouettes in blood moonlight
  vec3 bloodMaple=mix(vec3(.12,.015,.02),vec3(.78,.11,.09),clamp(c.r*1.1,0.,1.));
  moon=mix(moon,bloodMaple,crimson*.86);
  float moonPatch=pow(max(0.0,cos((world.x+world.z*.75)*.40)),7.0);
  moon+=vec3(.18,.085,.095)*moonPatch*value;
  float warm=exp(-length(world.xz-uFocus.xz)*.19)*.32;
  moon=mix(moon,c*.82+vec3(.08,.035,.015),warm);
  c=mix(c,moon,uJourneyNight);
  return mix(c,airColour(normalize(world-cameraPosition)),mistBetween(world));
 }`)
 function style(m){
  if(seen.has(m))return;seen.add(m)
  if(m.isShaderMaterial){m.uniforms.uJourneyNight=night;m.vertexShader='uniform float uJourneyNight;\n'+patch(m.vertexShader);m.fragmentShader='uniform float uJourneyNight;\n'+patch(m.fragmentShader)}
  else{
   const before=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey.bind(m)
   m.onBeforeCompile=shader=>{before(shader);shader.uniforms.uJourneyNight=night;shader.vertexShader='uniform float uJourneyNight;\n'+patch(shader.vertexShader);shader.fragmentShader='uniform float uJourneyNight;\n'+patch(shader.fragmentShader)
    if(shader.fragmentShader.includes('uCelFlash'))shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight=mix(outgoingLight,outgoingLight*vec3(.88,.76,.82)+vec3(.028,.012,.016),uJourneyNight);\n#include <opaque_fragment>')
   };m.customProgramCacheKey=()=>key()+'-ink-bloodmoon-v5'
  }
  m.needsUpdate=true
 }
 const prepareRoot=root=>root.traverse(o=>{if(o.material)for(const m of [].concat(o.material))style(m)})
 const colors={uHaze:[.055,.042,.062],uHazeSun:[.56,.14,.14],uHazeGlow:[.32,.055,.04],uLampCol:[1,.54,.24]}
 const day=Object.fromEntries(Object.keys(colors).map(k=>[k,world.shared[k].value.clone()]))
 const dusk=Object.fromEntries(Object.entries(colors).map(([k,c])=>[k,new T.Color(...c)])),background=world.scene.background.clone(),nightSky=new T.Color(.042,.024,.038)
 prepareRoot(world.scene)
 const atmosphere=createNightAtmosphere(T,camera,heightAt);world.scene.add(atmosphere);atmosphere.visible=false
 return {prepareRoot,update(amount,time){
  night.value=amount
  if(world.shared.uMoodNight)world.shared.uMoodNight.value=amount
  world.scene.background.copy(background).lerp(nightSky,amount)
  for(const key of Object.keys(colors))world.shared[key].value.copy(day[key]).lerp(dusk[key],amount)
  world.shared.uHazeDensity.value=T.MathUtils.lerp(world.shared.uHazeDensity.value,.0145,amount)
  world.shared.uLamp.value.w=T.MathUtils.lerp(world.shared.uLamp.value.w,1.15,amount)
  atmosphere.userData.update(amount,time)
 }}
}
