import {t,isEnglish,englishBlessing} from './src/language.js'
import {createJourney} from './src/scene.js'
import {HEROES,waveLabel} from './src/simulation.js'
import {drawSkillIcon} from './src/skill-drawing.js'
import {createInnerAudioContext} from './browser-audio.js'

const $=selector=>document.querySelector(selector)
const stage=$('#game'), field=$('#world'), menu=$('#menu'), loading=$('#loading'), overlay=$('#overlay')
const battle=$('#battle'), pad=$('#pad'), skills=$('#skills'), detail=$('#detail')
const cinemaCard=$('#cinema-card')
const storeKey='wilderlight.local.finishes.v1'
const params=new URLSearchParams(location.search)
const captureMode=params.get('capture')==='1'
let engine,state,modal='',screenKey='',skillKey='',infoSkill='',muted=false,musicReady=false,submitted=false,autoStarted=false

const iconCache=new Map()
function icon(id,tone='dark'){
 const key=id+tone
 if(!iconCache.has(key)){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=160;drawSkillIcon(canvas.getContext('2d'),id,160,tone)
  iconCache.set(key,canvas)
 }
 const copy=document.createElement('canvas');copy.width=copy.height=160
 copy.getContext('2d').drawImage(iconCache.get(key),0,0)
 copy.setAttribute('aria-hidden','true');return copy
}
function el(tag,text='',style=''){
 const node=document.createElement(tag);node.textContent=t(text);if(style)node.className=style;return node
}
function button(label,action,style=''){const node=el('button',label,style);node.dataset.do=action;return node}
function portraits(heroes=HEROES){
 const row=el('div','','party')
 for(const hero of heroes){const img=el('img');img.src='./assets/portraits/'+hero.id+'.svg';img.alt=t(hero.name);row.append(img)}
 return row
}
function time(seconds){return [Math.floor(seconds/60),Math.floor(seconds%60)].map(x=>String(x).padStart(2,'0')).join(':')}
function records(){
 try{const items=JSON.parse(localStorage.getItem(storeKey)||'[]');return Array.isArray(items)?items.filter(i=>i&&Number.isFinite(i.time)&&i.time>0):[]}catch{return []}
}
function finish(seconds){
 if(submitted)return;submitted=true
 try{
  const items=[...records(),{time:seconds,date:new Date().toLocaleDateString()}].sort((a,b)=>a.time-b.time).slice(0,100)
  localStorage.setItem(storeKey,JSON.stringify(items))
 }catch{}
}

function updateTitleCard(s){
 const c=s.cinema
 if(!c||captureMode){cinemaCard.style.opacity='0';return}
 const activeSession=['playing','transition','departing'].includes(s.phase)
 const card=c.titleCard
 if(card&&card.opacity>0.02&&activeSession){
  cinemaCard.style.opacity=card.opacity.toFixed(3)
  cinemaCard.querySelector('.card-title-text').textContent=card.title
 }else{
  cinemaCard.style.opacity='0'
 }
}

function updateOverlay(s){
 const view=modal||(['paused','choice','victory','defeat'].includes(s.phase)?s.phase:'')
 const key=view+(view==='choice'?s.run.offers.map(o=>o.id+o.rank).join('/'):'')
 if(key===screenKey)return
 screenKey=key;overlay.hidden=!view;overlay.replaceChildren();overlay.className='sheet '+view
 delete overlay.dataset.do
 if(!view)return
 if(view==='paused'){
  overlay.className='sheet pause';overlay.dataset.do='resume'
  const resume=button('继 续','resume','primary')
  overlay.append(el('h2','暂 停'),resume,button('返 回','camp'))
  resume.focus({preventScroll:true})
 }else if(view==='choice'){
  for(const offer of s.run.offers){
   const card=button('','choose-boon'),owner=offer.tag.split(' · ')[0]
   card.dataset.boon=offer.id
   const people=portraits(owner==='全队'?HEROES:HEROES.filter(h=>h.name===owner))
   people.className='owner'
   card.append(icon(offer.id,'light'),people,el('b',offer.title),el('small',owner+' · '+offer.rank+' 级'))
   for(const line of (isEnglish()?englishBlessing(offer.id,offer.rank):offer.lines))card.append(el('span',line))
   overlay.append(card)
  }
 }else{
  const won=view==='victory';overlay.className='sheet result'
  if(won)finish(s.run.time)
  overlay.append(el('h2',won?'破 墨':'未 尽'),portraits())
  const stats=el('div','','stats')
  for(const [label,value] of [['波次',s.wave+' / 6'],['击败',s.kills],['用时',time(s.run.time)]]){
   const cell=el('div');cell.append(el('small',label),el('b',value));stats.append(cell)
  }
  overlay.append(stats,button('再 战','start','primary'),button('返 回','camp'))
 }
}

function updateSkills(data){
 const columns=data.map(h=>[h,...h.unlocked])
 const key=columns.flat().map(s=>s.id).join('/')
 if(skillKey!==key){
  skillKey=key;skills.replaceChildren()
  for(const group of columns){
   const stack=el('div','','stack')
   for(const s of group){
    const btn=button('','skill','skill');btn.dataset.skill=s.id;btn.setAttribute('aria-label',t(s.name));btn.append(icon(s.id),el('i','','cool'));stack.append(btn)
   }skills.append(stack)
  }
 }
 const nodes=skills.querySelectorAll('.cool')
 columns.flat().forEach((s,i)=>nodes[i].style.setProperty('--cd',(s.disabled?1:s.cooldown)+'turn'))
 const selected=columns.flat().find(s=>s.id===infoSkill)
 detail.hidden=!selected
 if(selected)detail.textContent=t(selected.name)+' · '+t(selected.detail)
}

const dots=Array.from({length:6},()=>el('i'))
$('#waves').append(...dots)
await document.fonts.load('16px WLXianglifang', '闪').catch(()=>{})
$('#dash').append(icon('dash'),el('i','','cool'))

function paint(s){
 const previousPhase=state?.phase
 state=s;const r=s.run
 if(s.phase!==previousPhase && ['playing','transition'].includes(s.phase) && held.size)keys()
 loading.hidden=s.phase!=='loading'&&s.phase!=='error'
 if(!loading.hidden){
  if(s.error){loading.replaceChildren(el('h2','载入失败'),el('p',s.error),button('重 试','reload'));return}
  loading.querySelector('progress').value=s.loadingProgress
 }
 if(s.phase==='ready'&&!musicReady){musicReady=true;engine?.playbackReady()}
 if(s.phase==='ready'&&!autoStarted&&(params.get('film')==='1'||captureMode)){
  autoStarted=true
  engine?.startShowcase()
 }
 menu.hidden=s.phase!=='ready'||Boolean(modal)||captureMode
 const hideGameHud=Boolean(s.cinema?.showcase||s.cinema?.clean||captureMode)
 battle.hidden=!['playing','paused','transition'].includes(s.phase)
 battle.classList.toggle('cinema-hidden',hideGameHud)
 battle.inert=s.phase==='paused'
 if(!battle.hidden&&!hideGameHud){
  dots.forEach((node,i)=>node.classList.toggle('current',i===s.wave-1))
  $('#percent').textContent=Math.round(r.waveProgress*100)+'%'
  $('#meter i').style.transform='scaleX('+r.waveProgress+')'
  $('#dash .cool').style.setProperty('--cd',r.dodgeRatio+'turn')
  const intro=r.introActive||s.phase==='transition', banner=$('#banner')
  const chapter=r.introActive?'素雪墨林':'残枫血月',label=intro?chapter:r.waveTime<2?waveLabel(s.wave):''
  if(banner.dataset.label!==label){banner.dataset.label=label;banner.replaceChildren();if(intro)banner.append(el('small',r.introActive?'卷一':'卷二'));banner.append(label)}
  banner.style.opacity=intro?1:Math.min(1,Math.max(0,(2-r.waveTime)*2))
  updateSkills(r.skills)
 }
 updateTitleCard(s)
 updateOverlay(s)
}

stage.addEventListener('click',event=>{
 const btn=event.target.closest('[data-do]');if(!btn)return
 const action=btn.dataset.do
 if(action==='choose-boon'){engine?.chooseBoon(btn.dataset.boon);return}
 if(action==='reload'){location.reload();return}
 if(action==='skill'){infoSkill=infoSkill===btn.dataset.skill?'':btn.dataset.skill;paint(state);return}
 if(action==='sound'){muted=!muted;engine.sound(muted);btn.textContent=muted?'♩̸':'♫';return}
 if(action==='start'||action==='showcase'){submitted=false;musicReady=false;infoSkill=''}
 if(action==='camp'){musicReady=false;infoSkill=''}
 if(action!=='dash')engine?.action(action)
})

$('#dash').addEventListener('pointerdown',e=>{e.preventDefault();engine?.action('dash')})
let pointer=null
const held=new Set()
function keys(){
 if(pointer!==null)return
 const axis=(plus,minus)=>Number(plus.some(k=>held.has(k)))-Number(minus.some(k=>held.has(k)))
 const x=axis(['KeyD','ArrowRight'],['KeyA','ArrowLeft']), y=axis(['KeyS','ArrowDown'],['KeyW','ArrowUp'])
 const len=Math.max(1,Math.hypot(x,y));engine?.steer(x/len,y/len)
}
function move(e){
 if(e.pointerId!==pointer)return
 const r=pad.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width*.35),y=(e.clientY-r.top-r.height/2)/(r.width*.35)
 const len=Math.max(1,Math.hypot(x,y))
 pad.firstElementChild.style.transform='translate('+(-50+97*x/len)+'%,'+(-50+97*y/len)+'%)'
 engine?.steer(x/len,y/len)
}
function release(){pointer=null;pad.firstElementChild.style.transform='';keys()}
pad.addEventListener('pointerdown',e=>{if(pointer===null){pointer=e.pointerId;pad.setPointerCapture(pointer);move(e)}})
pad.addEventListener('pointermove',move)
pad.addEventListener('lostpointercapture',e=>{if(e.pointerId===pointer)release()})
field.addEventListener('pointerdown',e=>{if(pointer!==null||!['playing','transition'].includes(state?.phase)||state?.cinema?.showcase)return;const r=field.getBoundingClientRect();engine.lead((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)})

const directions=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowRight','ArrowDown','ArrowLeft']
window.addEventListener('keydown',e=>{
 if(modal||!state)return
 if(directions.includes(e.code) && ['departing','playing','transition','choice','paused'].includes(state.phase)){
  e.preventDefault();held.add(e.code)
  if(state.phase==='playing'||state.phase==='transition')keys()
  return
 }
 if(!['playing','paused','transition'].includes(state.phase))return
 if(state.phase==='paused'&&e.code==='Space'&&e.target.closest?.('#overlay button'))return
 if(['Space','Escape'].includes(e.code)){e.preventDefault();if(!e.repeat)engine.action(state.phase==='paused'?'resume':e.code==='Space'?'dash':'pause')}
})
window.addEventListener('keyup',e=>{if(held.delete(e.code))keys()})
window.addEventListener('blur',()=>{held.clear();release()})
document.addEventListener('visibilitychange',()=>{if(!captureMode)engine?.show(!document.hidden)})
for(const type of ['pointerdown','keydown'])document.addEventListener(type,()=>engine?.unlockAudio(),{once:true,capture:true})
field.addEventListener('webglcontextlost',e=>{e.preventDefault();engine?.show(false);loading.hidden=false;loading.replaceChildren(el('p','图形设备连接已中断'),button('重 试','reload'))})
try{
 engine=createJourney({createInnerAudioContext},{node:field,width:stage.clientWidth,height:stage.clientHeight},paint,{captureMode})
 window.__film=engine.filmApi
 new ResizeObserver(()=>engine.resize(stage.clientWidth,stage.clientHeight)).observe(stage)
 if(captureMode&&params.get('autorun_capture')==='1'){
  ;(async()=>{
   const postBin=(url,blob)=>fetch(url,{method:'POST',body:blob})
   const postJson=(url,obj)=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(obj)})
   const snapBlob=(canvas,type='image/jpeg',q=0.95)=>new Promise(r=>canvas.toBlob(r,type,q))

   // Render ultra-crisp 1080p transparent calligraphy title overlays on HTML5 Canvas
   async function renderTitlePng(name,{text,seal,sub='',bg=null}){
    const c=document.createElement('canvas');c.width=1920;c.height=1080
    const ctx=c.getContext('2d')
    if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,1920,1080)}
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.shadowColor='rgba(0,0,0,0.72)';ctx.shadowBlur=32;ctx.shadowOffsetY=6
    ctx.fillStyle='rgba(246,243,236,0.95)'
    ctx.font='400 112px "Songti SC","STSong","SimSun","FangSong",serif'
    const chars=[...text], gap=156, startX=960-((chars.length-1)*gap)/2
    const cy=sub?505:540
    chars.forEach((ch,i)=>ctx.fillText(ch,startX+i*gap,cy))
    // Vermilion calligraphy seal
    const sx=startX+(chars.length-1)*gap+108, sy=cy-46
    ctx.shadowColor='rgba(190,22,18,0.5)';ctx.shadowBlur=18;ctx.shadowOffsetY=2
    ctx.fillStyle='#b81d18';ctx.fillRect(sx,sy,46,46)
    ctx.strokeStyle='rgba(255,226,214,0.52)';ctx.lineWidth=2;ctx.strokeRect(sx+1,sy+1,44,44)
    ctx.shadowBlur=0;ctx.fillStyle='#f8f1ea';ctx.font='700 26px "Songti SC","STSong","SimSun",serif'
    ctx.fillText(seal,sx+23,sy+24)
    if(sub){
     ctx.fillStyle='rgba(240,236,225,0.58)';ctx.font='600 22px "Barlow Condensed",system-ui,sans-serif'
     const subChars=[...sub], sg=16, sx0=960-((subChars.length-1)*sg)/2
     subChars.forEach((ch,i)=>ctx.fillText(ch,sx0+i*sg,cy+118))
    }
    const blob=await snapBlob(c,'image/png')
    await postBin('/asset/'+name,blob)
   }

   try{
    while(!window.__film.ready()){
     if(window.__film.error())throw new Error(window.__film.error())
     await new Promise(r=>setTimeout(r,80))
    }
    window.__film.pauseLoop()
    await renderTitlePng('title_open.png',{text:'墨林',seal:'影'})
    await renderTitlePng('title_end.png',{text:'墨林残枫',seal:'影',sub:'INKBOUND',bg:'#060709'})

    const shots=[
     {name:'shot1_mist', frames:150, warmup:18, setup:()=>{window.__film.startShowcase();window.__film.setMood('snow');window.__film.setCamMode('director');window.__film.setSlowMo(false);window.__film.setBars(true);window.__film.setNight(0);window.__film.setKurosawa(0)}},
     {name:'shot2_blade', frames:165, warmup:48, setup:()=>{window.__film.jumpAct(2);window.__film.setMood('snow');window.__film.setCamMode('director');window.__film.setSlowMo(false);window.__film.setBars(true);window.__film.setNight(0);window.__film.setKurosawa(0)}},
     {name:'shot3_slowmo', frames:135, warmup:36, setup:()=>{window.__film.jumpAct(3);window.__film.setMood('snow');window.__film.setCamMode('hero');window.__film.setSlowMo(true);window.__film.setBars(true);window.__film.setNight(0);window.__film.setKurosawa(0)}},
     {name:'shot4_eclipse', frames:150, warmup:15, setup:()=>{window.__film.jumpAct(4);window.__film.setReelTime(24.0);window.__film.setNight(0.05);window.__film.setMood('auto');window.__film.setCamMode('director');window.__film.setSlowMo(false);window.__film.setBars(true);window.__film.setKurosawa(0)}},
     {name:'shot5_warlord', frames:180, warmup:45, setup:()=>{window.__film.jumpAct(5);window.__film.setMood('bloodmoon');window.__film.setCamMode('director');window.__film.setSlowMo(false);window.__film.setBars(true);window.__film.setNight(1);window.__film.setKurosawa(0)}},
     {name:'shot6_shadow', frames:135, warmup:35, setup:()=>{window.__film.jumpAct(5);window.__film.setMood('shadow');window.__film.setCamMode('orbit');window.__film.setSlowMo(true);window.__film.setBars(true);window.__film.setNight(0.16);window.__film.setKurosawa(1)}}
    ]
    for(const shot of shots){
     shot.setup()
     for(let w=0;w<shot.warmup;w++)window.__film.stepFrame(33.3333)
     for(let f=0;f<shot.frames;f++){
      window.__film.stepFrame(33.3333)
      const blob=await snapBlob(field,'image/jpeg',0.95)
      await postBin(`/frame/${shot.name}/${String(f).padStart(5,'0')}.jpg`,blob)
     }
    }
    await postJson('/done',{ok:true})
   }catch(err){
    await postJson('/done',{ok:false,error:String(err)})
   }
  })()
 }
}catch(error){
 loading.replaceChildren(el('h2','无法打开'),el('p','请启用支持 WebGL 2 的浏览器。'),button('重 试','reload'))
 console.error(error)
}
