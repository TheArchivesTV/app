'use strict'
// Listings use UTC epoch seconds. Never loop, extend or invent a programme.
function liveSlot(c,t){
 const rows=c.programmes
 let l=0,h=rows.length
 while(l<h){
  const mid=(l+h)>>1
  if(rows[mid][1]<=t)l=mid+1
  else h=mid
 }
 const row=rows[l]
 if(row&&row[0]<=t)return {a:row[0],b:row[1],r:[row[2]]}
 return {gap:true,a:l?rows[l-1][1]:t,b:row?row[0]:t+86400,r:['No listing']}
}

let hls=null
function playBroadcast(channel,id,source=0){
 const valid=()=>serial===id
 const url=channel.urls[source]
 if(!url){stop();toast('No working stream for '+channel.name+' in this browser');return}
 const retry=()=>{
  if(!valid())return
  clearMedia()
  playBroadcast(channel,serial,source+1)
 }
 window.skipShow=retry
 loading=now()+18
 const video=document.createElement('video')
 video.controls=true
 video.playsInline=true
 $('media').append(video)
 video.onplaying=()=>{if(valid()){loading=0;blocked=false;details()}}
 video.onwaiting=()=>{if(valid()&&!loading)loading=now()+25}
 video.onpause=()=>{if(valid()&&!video.ended&&!video.error){loading=0;blocked=true;details()}}
 video.onerror=video.onended=retry
 const start=()=>{
  if(valid())video.play().catch(e=>{
   if(e.name==='NotAllowedError')pausePrompt(id)
   else if(e.name!=='AbortError')retry()
  })
 }
 const preferHls=channel.id.startsWith('live:freeview:')&&window.Hls?.isSupported()
 if(!preferHls&&video.canPlayType('application/vnd.apple.mpegurl')){
  video.src=url
  start()
 }else if(window.Hls?.isSupported()){
  hls=new Hls({backBufferLength:20,maxBufferLength:25})
  hls.on(Hls.Events.ERROR,(_,info)=>{if(info.fatal)retry()})
  hls.on(Hls.Events.MANIFEST_PARSED,start)
  hls.attachMedia(video)
  hls.loadSource(url)
 }else{
  stop()
  toast('This browser cannot play HLS video')
 }
}

let archiveLineup=[],liveLineup=[]
async function readLiveGuide(){
 try{
  const response=await fetch('live.json',{cache:'no-store'})
  if(!response.ok)throw Error(response.status)
  const data=await response.json()
  if(data.updated)$('guideUpdated').textContent='Guide updated '+new Date(data.updated*1000).toLocaleString([],{
   month:'short',day:'numeric',hour:'numeric',minute:'2-digit'
  })
  liveLineup=Object.entries(data.channels).map(([key,c])=>({...c,id:'live:'+key,live:true}))
 }catch(error){console.warn('Cannot refresh live schedule',error)}
}
function rebuildLineup(){
 const t=now()
 all=archiveLineup.concat(liveLineup.filter(c=>!liveSlot(c,t).gap))
 for(const c of all)if(!c.tags)c.tags=classify(c)
}
const byName=new Intl.Collator('en',{numeric:true,sensitivity:'base'})
function filteredChannels(){
 const result=all.filter(matchesFilter)
 if(tab===favouritesTab||tab===categoryTab)result.sort((a,b)=>byName.compare(a.name,b.name)||a.no-b.no)
 return result
}
function matchesFilter(c){
 const term=$('search').value.trim().toLowerCase()
 return (!term||[c.name,c.no,c.country].join(' ').toLowerCase().includes(term))&&
  (tab===0||tab===1&&c.live||tab===favouritesTab&&stars.includes(c.id)||tab===categoryTab&&c.tags.includes(picked))
}
function updateGuide(){
 const keep=selected(),pos=$('rows').scrollTop
 rebuildLineup()
 list=filteredChannels()
 idx=Math.max(0,list.indexOf(keep))
 render(false)
 $('rows').scrollTop=pos
}
