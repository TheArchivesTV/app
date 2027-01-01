'use strict'
const $=id=>document.getElementById(id), now=()=>Date.now()/1000
const fmt=t=>new Date(t*1000).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})
function read(k,d){try{return JSON.parse(localStorage[k])??d}catch{return d}}
function save(k,v){try{localStorage[k]=JSON.stringify(v)}catch{}}
let all=[],list=[],idx=0,tab=0,zone='grid',action=0,shift=0,span=3600,stars=read('stars',[]),active=null,serial=0,player,deadline=0,loading=0,loadPosition=null,failures=0,notice,digits='',timer,blocked=false
const filters=['All channels','Live TV','★ Favourites']
const categoryTab=filters.length, favouritesTab=filters.indexOf('★ Favourites')
const selected=()=>list[idx], big=()=>$('screen').classList.contains('big')
function toast(s){clearTimeout(notice);$('toast').textContent=s;$('toast').hidden=false;notice=setTimeout(()=>$('toast').hidden=true,3600)}
function button(text,cls,fn){let el=document.createElement('button');el.textContent=text;el.title=text;el.className=cls;el.onclick=fn;return el}
function order(c,day){
 let a=c.items.slice(),seed=(day*7919+c.index*104729+17)>>>0
 for(let i=a.length-1;i;i--){seed=(Math.imul(seed,1103515245)+12345)>>>0;let j=Math.floor(seed/4294967296*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 let out=[],recent=[]
 while(a.length){let j=a.findIndex(r=>!recent.includes(r[4]));let r=a.splice(Math.max(0,j),1)[0];out.push(r);recent.unshift(r[4]);recent.length=Math.min(4,recent.length)}
 return out
}
function slot(c,t){
 if(c.live)return liveSlot(c,t)
 const epoch=1767225600,day=Math.floor((t-epoch-39600)/86400)
 if(!c.seq||c.music&&day!==c.day){
 c.day=day;c.seq=c.music&&!c.fixed?order(c,day):c.items
 c.len=c.seq.reduce((n,r)=>n+r[1],0)
 c.base=c.music?epoch-c.index*977:c.epoch-c.seq.slice(0,c.first).reduce((n,r)=>n+r[1],0)
 }
 let a=c.base+Math.floor((t-c.base)/c.len)*c.len
 for(let r of c.seq){let b=a+r[1];if(t<b)return {a,b:c.music?Math.min(b,epoch+39600+(day+1)*86400):b,r};a=b}
 return slot(c,t+.01)
}
function filter(i,keep){
 if(i!==categoryTab)picked=''
 tab=i===categoryTab?categoryTab:(i+filters.length)%filters.length;list=filteredChannels()
 idx=Math.max(0,list.indexOf(keep));shift=0;render(true)
}
function details(){
 let c=selected(),t=now()
 $('date').textContent=new Date().toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})
 $('clock').textContent=fmt(t)
 $('actions').hidden=!c
 if(!c){$('title').textContent=$('search').value?'No matching channels':tab===favouritesTab?'No saved channels':'No current listings';$('next').textContent=$('search').value?'Try another channel name or number.':tab===favouritesTab?'Choose a channel and press ☆ to save it.':'The live TV guide needs a refresh.';$('source').textContent=$('duration').textContent='';$('progress').style.width='0';return}
 let s=slot(c,t+shift)
 $('source').textContent=(shift?'UPCOMING':'● LIVE')+'   /   '+c.no+'   '+c.name.toUpperCase()+'   /   '+(c.live?c.country.toUpperCase()+'   /   '+c.epg:'SPELUNKR')
 $('title').textContent=s.r[0]
 $('duration').textContent=s.gap?'':fmt(s.a)+' – '+fmt(s.b)+(shift?'':'   ·   '+Math.ceil((s.b-t)/60)+' min left')
 $('progress').style.width=(shift||s.gap?0:100*(t-s.a)/(s.b-s.a))+'%'
 $('next').textContent=s.gap?'':'Up next   ·   '+slot(c,s.b+.01).r[0]
 $('fav').textContent=stars.includes(c.id)?'★':'☆'
 $('watch').textContent=blocked&&active===c?'▶　Resume':active===c?'↻　Go live':'▶　Watch live'
}
function render(scroll=false){
 details()
 $('tabs').replaceChildren(...filters.map((name,i)=>button(name,i===tab?'on'+(zone==='tabs'?' focus':''):'',()=>{zone='grid';filter(i)})))
 const cat=$('categoryButton')
 cat.textContent=(tab===categoryTab?picked:'Categories')+' ▾'
 cat.classList.toggle('on',tab===categoryTab)
 cat.classList.toggle('focus',zone==='tabs'&&tab===categoryTab)
 if(zone==='tabs'&&tab!==categoryTab)$('tabs').children[tab].scrollIntoView({block:'nearest',inline:'nearest'})
 Array.from($('actions').children).forEach((b,i)=>b.classList.toggle('focus',zone==='actions'&&action===i))
 let t=now(),small=innerWidth<760
 span=selected()?.music?(small?480:900):(small?2100:5400)
 let start=t+Math.floor(shift/span)*span
 $('timeline').innerHTML='<span>CHANNEL</span><div class="rail"></div>'
 let count=small?2:3
 for(let j=0;j<count;j++){
 let el=document.createElement('span');el.className='tick'+(!j&&start===t?' now':'');el.style.left=j*100/count+'%';el.textContent=!j&&start===t?'● Now':fmt(start+j*span/count);$('timeline').lastChild.append(el)}
 let frag=document.createDocumentFragment()
 list.forEach((c,i)=>{
 let row=document.createElement('div');row.className='line'
 let ch=button('','channel',()=>{idx=i;tune()})
 ch.innerHTML='<small></small><span></span><i></i>';ch.firstChild.textContent=c.no;ch.children[1].textContent=c.name+(c.live?' · '+c.country.toUpperCase():'');ch.lastChild.textContent=active===c?'▶':stars.includes(c.id)?'★':''
 ch.title=[c.name,...c.tags,c.epg].filter(Boolean).join(' · ');row.append(ch)
 let rail=document.createElement('div');rail.className='rail'
 // Keep the current title readable even when a programme is nearly over.
 let a=start,limit=start+span
 while(a<limit){
 let s=slot(c,a+.001),hit=i===idx&&s.a<=t+shift+.001&&s.b>t+shift+.001
 let el=button(s.r[0],'show'+(hit?' selected'+(zone==='grid'?' focus':''):''),()=>{
 idx=i;zone='grid';if(s.a<=now())tune();else{shift=s.a-now()+.1;render();toast('Upcoming at '+fmt(s.a)+' · OK joins live')}})
 let left=(a-start)/span*100,width=(Math.min(limit,s.b)-a)/span*100
 el.style.left=left+'%';el.style.width=width+'%'
 if(width<6)el.style.padding='0'
 el.disabled=!!s.gap;el.title=fmt(s.a)+'  '+s.r[0];rail.append(el);a=s.b
 }
 row.append(rail);frag.append(row)
 })
 $('rows').replaceChildren(frag)
 if(scroll&&list.length)$('rows').children[idx].scrollIntoView({block:'nearest'})
}
function favourite(){
 let c=selected();if(!c)return
 stars=stars.includes(c.id)?stars.filter(k=>k!==c.id):stars.concat(c.id);save('stars',stars);filter(tab,c)
}
function full(on){
 document.body.classList.toggle('cinema',on)
 $('screen').classList.toggle('big',on)
 if(on){try{document.documentElement.requestFullscreen?.().catch(()=>{})}catch{}}
 else if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
}
let ytReady=false, ytRequest=null
function clearMedia(keepMusic=false){
 serial++;loadPosition=null;loading=deadline=0;blocked=false
 if(hls){hls.destroy();hls=null}
 ytRequest=null
 if(keepMusic&&player)return
 ytReady=false
 if(player){try{player.destroy()}catch{}player=null}
 let v=$('media').querySelector('video');if(v){v.pause();v.removeAttribute('src');v.load()}
 $('media').replaceChildren()
}
function stop(){
 clearMedia();active=null;full(false);$('poster').hidden=false;render()
}
function tune(){
 let c=selected();if(!c)return
 if(active===c&&blocked){
 blocked=false;loading=now()+20
 if(player)player.playVideo();else $('media').querySelector('video')?.play().catch(()=>pausePrompt(serial))
 return}
 active=c;failures=0;shift=0;zone='grid';save('last',c.id);play(now());render(true)
}
function pausePrompt(id){
 if(serial!==id)return
 loading=deadline=0;blocked=true;full(false);toast('Playback paused · Select Resume or press OK');details()
}
function play(at){
 clearMedia(active.music);let id=serial,c=active,s=slot(c,at),offset=s.r[3]+Math.max(0,at-s.a)
 $('poster').hidden=true;loading=now()+30
 function ready(){if(serial!==id)return;loading=0;blocked=false;failures=0;deadline=now()+s.b-at}
 function advance(error){
 if(id!==serial)return
 if(error&&++failures>=3){stop();toast('Channel unavailable · Try another channel');return}
 if(error)toast('Unavailable · Trying next programme')
 play(Math.max(now(),s.b+.01))
 }
 window.nextShow=()=>advance(false);window.skipShow=()=>advance(true)
 if(c.live){playBroadcast(c,id);return}
 if(!c.music){
 let v=document.createElement('video');v.controls=true;v.playsInline=true
 v.onloadedmetadata=()=>{if(id===serial&&offset>0)v.currentTime=offset}
 v.onplaying=ready;v.onended=()=>advance(false);v.onerror=()=>advance(true)
 v.onpause=()=>{if(id===serial&&!v.ended){deadline=0;blocked=true;details()}}
 v.ontimeupdate=()=>{if(v.currentTime>=s.r[3]+s.r[1])advance(false)}
 $('media').append(v);v.src='https://archive.org/download/'+s.r[2]
 v.play().catch(e=>{if(e.name==='NotAllowedError')pausePrompt(id);else if(e.name!=='AbortError')advance(true)})
 }else{
 // Keep the iframe alive. Only the latest request may handle player events.
 const request=ytRequest={
  videoId:s.r[2], startSeconds:Math.floor(offset), playing:false,
  load(){
   if(id!==serial||!ytReady)return
   player.loadVideoById({videoId:this.videoId,startSeconds:this.startSeconds})
  },
  state(code){
   if(id!==serial)return
   if(code===1){
    this.playing=true
    ready()
    if(document.activeElement===player.getIframe())document.activeElement.blur()
   }else if(code===0&&this.playing){
    advance(false)
   }else if(code===2&&this.playing){
    deadline=0;blocked=true;details()
   }
  },
  error:()=>advance(true),
  blocked:()=>pausePrompt(id)
 }
 const init=()=>{
  if(id!==serial)return
  if(player){request.load();return}
  const host=document.createElement('div')
  $('media').append(host)
  player=new YT.Player(host,{
   width:'100%',height:'100%',
   playerVars:{playsinline:1,origin:location.origin},
   events:{
    onReady(e){
     if(e.target!==player)return
     ytReady=true
     ytRequest?.load()
    },
    onError(e){if(e.target===player)ytRequest?.error()},
    onAutoplayBlocked(e){if(e.target===player)ytRequest?.blocked()},
    onStateChange(e){
     if(e.target!==player||!ytRequest)return
     const current=e.target.getVideoData()?.video_id
     if(current&&current!==ytRequest.videoId)return
     ytRequest.state(e.data)
    }
   }
  })
 }
 if(window.YT?.Player)init()
 else{window.onYouTubeIframeAPIReady=init;if(!$('ytapi')){let js=document.createElement('script');js.id='ytapi';js.src='https://www.youtube.com/iframe_api';js.onerror=()=>{js.remove();if(active?.music){stop();toast('YouTube is unavailable')}};document.head.append(js)}}
 }
}
$('watch').onclick=$('poster').onclick=tune;$('fav').onclick=favourite
$('expand').onclick=()=>{if(!active)tune();if(active)full(true)}
window.addEventListener('resize',()=>{if(list.length)render(true)})
function step(n){
 if(!list.length)return
 const prev=idx
 idx=(idx+n+list.length)%list.length
 if(!shift&&zone==='grid'&&!!list[prev]?.music===!!selected()?.music){
  const rows=$('rows').children
  rows[prev]?.querySelector('.show')?.classList.remove('selected','focus')
  rows[idx]?.querySelector('.show')?.classList.add('selected','focus')
  rows[idx]?.scrollIntoView({block:'nearest'})
  details()
 }else{shift=0;zone='grid';render(true)}
}
$('returnGuide').onclick=()=>full(false)
function back(){
 if(big())full(false)
 else if(shift||zone!=='grid'){shift=0;zone='grid';render(true)}
 else if(active)stop()
 else filter(0)
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)full(false)})
$('categoryButton').onclick=openCategories
document.addEventListener('keydown',e=>{
 if(!$('categoryPanel').hidden)return categoryKey(e,({10009:'Backspace',461:'Backspace',4:'Backspace'})[e.keyCode]||e.key)
 if(e.target===$('categoryButton')&&['Enter',' '].includes(e.key)){e.preventDefault();return openCategories()}
 if(e.target===$('search')){
  if(['Escape','Enter','ArrowDown'].includes(e.key)){e.preventDefault();$('search').blur();zone='grid';render(true)}
  return
 }
 if(e.altKey||e.ctrlKey||e.metaKey||!all.length)return
 let k=({10009:'Backspace',461:'Backspace',427:'ChannelUp',428:'ChannelDown',415:'Enter',413:'Stop',4:'Backspace'})[e.keyCode]||e.key
 if(k==='c'||k==='C'){e.preventDefault();return openCategories()}
 if(!/^(ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Enter| |Escape|Backspace|BrowserBack|GoBack|PageUp|PageDown|ChannelUp|ChannelDown|Stop|MediaStop|MediaPlayPause|[fFxX0-9])$/.test(k))return
 e.preventDefault()
 if(/^\d$/.test(k)){digits=(digits+k).slice(-3);toast(digits);clearTimeout(timer);timer=setTimeout(()=>{let c=all.find(c=>c.no===+digits);digits='';if(c){$('search').value='';filter(0,c);tune()}else toast('Unknown channel')},digits.length===3?100:1200);return}
 if(['Escape','Backspace','BrowserBack','GoBack'].includes(k))return back()
 if(k==='Stop'||k==='MediaStop')return stop()
 if(k==='f'||k==='F')return favourite()
 if(k==='x'||k==='X')return big()?full(false):$('expand').click()
 let n=['ArrowDown','ArrowRight','ChannelUp','PageUp'].includes(k)?1:-1
 if(/Channel|Page/.test(k)||big()&&k.startsWith('Arrow')){step(n);return tune()}
 if(['Enter',' ','MediaPlayPause'].includes(k)){
 if(e.repeat)return
 if(big())return full(false)
 if(zone==='tabs'){if(tab===categoryTab)return openCategories();zone='grid';return render(true)}
 if(zone==='actions')return $('actions').children[action].click()
 if(active===selected()&&!blocked&&!shift)return full(true)
 return tune()
 }
 if(k==='ArrowLeft'||k==='ArrowRight'){
 if(zone==='tabs'){
  const count=filters.length+1, next=(tab+n+count)%count
  if(next===categoryTab&&tab!==categoryTab)return openCategories()
  return filter(next)
 }
 if(zone==='actions')action=(action+n+3)%3
 else if(selected()){
 if(n<0 && !shift){zone='tabs';return render(true)}
 let t=now(),s=slot(selected(),t+shift)
 shift=n>0?Math.min(14400,s.b-t+.1):Math.max(0,slot(selected(),s.a-.1).a-t+.1)
 }
 }else if(n<0){
 if(zone==='tabs')zone='actions'
 else if(zone==='grid'&&!idx)zone='tabs'
 else if(zone==='grid')return step(-1)
 }else if(zone==='actions')zone='tabs'
 else if(zone==='tabs')zone='grid'
 else return step(1)
 render(true)
})
async function readArchiveGuide(){
 try{
  const r=await fetch('guide.json',{cache:'no-store'})
  if(!r.ok)throw Error(r.status)
  const rows=Object.entries(await r.json()).filter(([id,c])=>id.startsWith('s')&&c.items?.length)
  if(rows.length)archiveLineup=rows.map(([id,c],i)=>({...c,id,music:false,no:101+i}))
 }catch(error){console.warn('Cannot refresh archive catalogue',error)}
}
async function refreshGuides(){
 await Promise.all([readArchiveGuide(),readLiveGuide()])
}
async function boot(){
 $('search').oninput=()=>{zone='grid';filter(tab)}
 await refreshGuides()
 rebuildLineup()
 if(!all.length)throw Error('No guide data available')
 filter(0,all.find(c=>c.id===read('last','scomputer-chronicles')))
 setInterval(()=>{
  if(deadline&&now()>=deadline)return window.nextShow()
  if(!loading)return
  // YouTube can report UNSTARTED throughout a moving pre-roll.
  if(active?.music&&player?.getCurrentTime){
   const position=player.getCurrentTime()
   if(Number.isFinite(position)&&position!==loadPosition){
    loadPosition=position
    loading=now()+30
   }
  }
  if(now()>loading)window.skipShow()
 },500)
 setInterval(details,10000);setInterval(updateGuide,60000);setInterval(async()=>{await refreshGuides();updateGuide()},3600000)
}
boot().catch(e=>{$('title').textContent='Guide unavailable';$('next').textContent='Open this app through the included web server.';console.error(e)})


if('serviceWorker' in navigator && location.hostname!=='appassets.androidplatform.net') navigator.serviceWorker.register('./sw.js').catch(console.warn)
