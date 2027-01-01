'use strict'
const categories=[
 'SPELUNKR','Music','Australia','News','Sports','Movies','Weather','Entertainment','Documentaries',
 'Kids & Family','Cartoons','Classic Television','Comedy','Crime & Mystery',
 'Science Fiction','Horror','Westerns','Food & Cooking','Travel','Nature & Wildlife',
 'Business & Finance','Science & Technology','Religion','Reality TV','International',
 'Local Channels','24/7 Channels','Other'
]
// Archive themes use the channel's editorial format, independent of today's episode.
const archiveTags={
 'yulelog':['Other'],'holiday-spirit':['Movies','Kids & Family'],'saturday-morning':['Kids & Family','Cartoons','Classic Television'],primetime:['Entertainment','Classic Television','Comedy'],
 syndicate:['Entertainment','Classic Television'],'late-nite-local':['Entertainment','Classic Television','Local Channels'],'happy-trees':['Entertainment','Classic Television'],
 'computer-chronicles':['Documentaries','Classic Television','Science & Technology'],'open-mic':['Music','Entertainment','Local Channels'],'library-card':['Kids & Family','Classic Television'],
 'nature-preserve':['Documentaries','Nature & Wildlife'],omnibus:['Documentaries','Science & Technology'],'unpaid-programming':['Classic Television','Other'],
 'radio-active-tv':['Music','Classic Television'],'orange-soda':['Kids & Family','Classic Television','Comedy'],'latchkey-tv':['Kids & Family','Cartoons','Classic Television'],kersplat:['Kids & Family','Classic Television'],
 'you-can-cook':['Classic Television','Food & Cooking'],'final-frontier':['Classic Television','Science Fiction'],'rocket-punch':['Cartoons','Science Fiction','International'],ovatv:['Cartoons','Science Fiction','International'],
 toonertia:['Cartoons','Science Fiction'],'late-nite-swimclub':['Cartoons','Comedy'],'warp-zone':['Entertainment','Science & Technology'],homeroom:['Documentaries','Classic Television'],
 'mandatory-viewing':['Documentaries','Classic Television'],'fallout-shelter':['Documentaries','Classic Television','Science & Technology'],'dusty-trails':['Movies','Classic Television','Westerns'],
 gumshoe:['Movies','Classic Television','Crime & Mystery'],'it-came-from':['Movies','Science Fiction','Horror'],'daily-dread':['Movies','Horror'],
 'graveyard-shift':['Movies','Classic Television','Horror'],'ray-gun':['Movies','Classic Television','Science Fiction'],signpost:['Classic Television','Science Fiction'],
 'robot-roll-call':['Movies','Comedy','Science Fiction'],'strange-beast':['Movies','Science Fiction','Horror','International'],'waku-waku':['Entertainment','Comedy','International'],
 henshin:['Science Fiction','International'],'come-on-down':['Entertainment','Classic Television'],'rubber-hose':['Cartoons','Classic Television'],'meddling-kids':['Kids & Family','Cartoons','Classic Television'],
 'rainbow-connection':['Kids & Family','Classic Television'],suplex:['Sports','Classic Television'],'crane-kick':['Movies','International'],'vacation-slides':['Travel'],'window-seat':['Travel']
}
const genreTags={
 news:'News',music:'Music',sports:'Sports',movies:'Movies',weather:'Weather',entertainment:'Entertainment',series:'Entertainment',documentary:'Documentaries',
 kids:'Kids & Family',family:'Kids & Family',animation:'Cartoons',classic:'Classic Television',comedy:'Comedy',cooking:'Food & Cooking',travel:'Travel',business:'Business & Finance',
 science:'Science & Technology',religious:'Religion'
}
const channelThemes={
 'News': /news|^cnn|^ms now|livenow|^oan |one america|reuters|bloomberg|real america|^france 24|^wion|^ndtv|india (today|ahead)|mirror now|republic tv|^cna$|al arabiya|trt world|tvp world|northeast live|srf info|vietnam today|^cnbc|^et now|bharat express|^k24$|parliament tv|sansad tv/i,
 'Music': /\bmusic\b|^vevo\b/i,
 'Sports': /\bsport|talksport|tvmSport|espn|golf|racing|hockey|cricket|tennis|draftkings|cornhole|billiard|bowling|big 12|^acc digital|^f1 |flo(racing|hockey)|lacrosse|motogp|nascar|^nba |^nf[l] |^nh[l] |^nhra|pac-12|pbr ride|^pfl$|pga tour|pickleball|poker|racer network|^speedvision|^stadium$|swerve combat|team usa|jim rome|vsin|^willow|^wwe|fight network|^tsn |^fifa|^mutv$|^mma-|^fb tv/i,
 'Movies': /movie|films?\b|film(box|rise western)|cinema|cinevault|cine |horror|thrillers|westerns|^50 cent|afroland (romance|thriller)|amc thrill|asiancrush|hi-yah|midnight pulp|^pluto tv (action|cult|western)|scares by|screambox|^tcm|^the archive|tribeca|universal (action|monsters)|wu tang|bollywood|great! romance|nolly africa|viasat kino/i,
 'Weather': /weather/i,
 'Entertainment': /entertainment|game show|quiz show|buzzr|bravo|^ion\b|^bet\b|^cw |afroland|amg tv|tbs|^tnt|^trutv|^tmz$|deal zone|brat tv|mrbeast|made in hollywood|today all day|nosey|^pbs$|^bbc (one|two|three)|^channel 4|fox soul|revry|shades of black|10 bold|^abc tv |^ntv|^tfx$|^tg4$|^wap tv|^s4c|^sabc |^together tv|^ici montreal|^brit asia tv|^avaz$|^comedy|^laff|johnny carson|^snl |^hollywood/i,
 'Documentaries': /documentary|get.factual|history|magellantv|discovery|real wild|wildlife|national geographic|true crime|new detectives|real crime|love nature|love the planet|wildEarth|world war|knowledge network|belgesel|u&the past|^pbs|^world channel|u&transport|^dmax$|^bbc four/i,
 'Kids & Family': /family$|kids|babyfirst|cartoon network|kartoon|pocket.watch|ryan and friends|hasbro|dove channel|pure flix|nicktoons|disney junior|minimax|ducktv|minika go|^cbbc|cbeebies|^(tiny )?pop$|tg junior/i,
 'Cartoons': /cartoon|animation|adult swim|crunchyroll|anime|toons|kartoon|hasbro|minika go|disney junior|minimax/i,
 'Classic Television': /classic|retro|^metv|^get\.|^nost$|johnny carson|three stooges|cw gold|mission impossible|^tcm|buzzr|^the archive|bob ross|^ace tv/i,
 'Comedy': /comedy|comedia|laughs|failarmy|funny af|^laff|national lampoon|^snl |stooges|mystery science theater|wipeout/i,
 'Crime & Mystery': /crime|mystery|mysteries|^cops$|court tv|^csi$|dateline|judge nosey|justice central|new detectives|giallo/i,
 'Science Fiction': /sci[ -]?fi|^comet$|mystery science theater|unidentified|^electric now$/i,
 'Horror': /horror|haunttv|scares by|screambox|walking dead|universal monsters|midnight pulp|paranormal|ghost hunters/i,
 'Westerns': /western|wild west|grit xtra|^insp$/i,
 'Food & Cooking': /food|kitchen|cooking|bon appetit|recipe\.tv|^tastemade$/i,
 'Travel': /travel|journy|fun roads|mydestination|^rvtv$|^awe\b/i,
 'Nature & Wildlife': /nature|wildlife|real wild|wild tv|wildearth|magellantv wildest|national geographic|pet collective|pets\.tv|bark tv|dogtv|love the planet|waypoint tv|wicked tuna|dinos|horse & country/i,
 'Business & Finance': /business|bloomberg|finance|biz tv|cnbc|ndtv profit|et now|bilyonaryo/i,
 'Science & Technology': /science now|popular science|pluto tv science|techstorm|^ted$|^motorvision|^cars\.tv|^dronetv|discovery turbo/i,
 'Religion': /faith|3abn|cornerstone|^ctn$|ewtn|god tv|impact network|intouch|^jbs$|^nrbtv|positiv tv|pure flix|^sbn tv|scientology|^tbn|^tct$|word network|pai eterno|^enlace$|^firstlight|islam|trinity tv|akaal|^mta1|noor tv/i,
 'Reality TV': /reality|got talent|antiques roadshow|bravo|dr phil|cops|duck dynasty|fear factor|ghost hunters|hell's kitchen|million dollar listing|nosey|housewives|teen mom|the challenge|tiny house nation|wicked tuna|wipeout|hgtv|this old house|u&real heroes/i
}
function classify(c){
 const tags=new Set()
 if(c.live){
  for(const genre of c.genres||[])if(Object.prototype.hasOwnProperty.call(genreTags,genre))tags.add(genreTags[genre])
  for(const [tag,pattern] of Object.entries(channelThemes))if(pattern.test(c.name))tags.add(tag)
  if(/^(fox sports news|the jim rome show)$/i.test(c.name))tags.add('Sports')
  if(!tags.size&&(c.genres||[]).includes('general'))tags.add('Entertainment')
  if(c.country==='au')tags.add('Australia')
  if(c.country!=='us'||/international|france 24|trt world|al arabiya/i.test(c.name))tags.add('International')
  if(/news12|nbc chicago|nbc wkyc|pbs kcet|cbs news (bay area|pittsburgh)|^local now|^can tv|abc tv |adelaide|channel 44|montreal|wairarapa|bbc one london|bbc scotland|cape town|soweto tv|tshwane|dd (assam|meghalaya|mizoram|nagaland)|news18 assam/i.test(c.name))tags.add('Local Channels')
  if(!tags.size||tags.size===1&&tags.has('International'))tags.add('Other')
  if(/\b24(\/|x)7\b/i.test(c.name))tags.add('24/7 Channels')
 }else{
  for(const tag of archiveTags[c.id.slice(1)]||['Other'])tags.add(tag)
  tags.add('24/7 Channels')
  tags.add('SPELUNKR')
 }
 return [...tags]
}
let picked='', categoryCursor=0
function closeCategories(){
 $('categoryPanel').hidden=true
 $('categoryButton').setAttribute('aria-expanded','false')
 $('categoryButton').blur()
}
function openCategories(){
 if(big())full(false)
 const choices=['All channels',...categories,'★ Favourites']
 const menu=$('categoryMenu')
 menu.replaceChildren(...choices.map((name,i)=>{
  const count=all.filter(c=>!i||(i===choices.length-1?stars.includes(c.id):c.tags.includes(name))).length
  const b=button(name,'',()=>{
   closeCategories()
   $('search').value=''
   zone='grid'
   picked=categories.includes(name)?name:''
   filter(!i?0:picked?categoryTab:favouritesTab)
  })
  const badge=document.createElement('small')
  badge.textContent=count
  b.append(badge)
  b.setAttribute('aria-pressed',String(i===(!picked?(tab===favouritesTab?choices.length-1:0):categories.indexOf(picked)+1)))
  b.onfocus=()=>{categoryCursor=i}
  return b
 }))
 $('categoryPanel').hidden=false
 $('categoryButton').setAttribute('aria-expanded','true')
 menu.querySelector('[aria-pressed="true"]').focus()
}
function categoryKey(e,k){
 if(k==='Tab'){
  e.preventDefault()
  const buttons=Array.from($('categoryPanel').querySelectorAll('button'))
  buttons[(buttons.indexOf(document.activeElement)+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus()
  return
 }
 e.preventDefault()
 if(['Backspace','Escape','BrowserBack','GoBack','c','C'].includes(k))return closeCategories()
 const menu=$('categoryMenu')
 if(k==='Enter'||k===' '){if(!e.repeat)document.activeElement.click();return}
 const cols=getComputedStyle(menu).gridTemplateColumns.split(' ').length
 const delta={ArrowUp:-cols,ArrowDown:cols,ArrowLeft:-1,ArrowRight:1}[k]
 if(delta){
  const next=(categoryCursor+delta+menu.children.length)%menu.children.length
  menu.children[next].focus()
 }
}
document.getElementById('categoryClose').onclick=closeCategories
document.getElementById('categoryPanel').onclick=e=>{if(e.target===$('categoryPanel'))closeCategories()}
