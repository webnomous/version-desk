// This file runs inside the generated report and never calls a network API.
const by=id=>document.getElementById(id), K=['#9cbcf8','#fad069','#8cd7b5','#f9ad90','#aeace8','#fbceaa','#cedfa5','#9ad6e0']
const mini=(value,year=true)=>new Date(value).toLocaleDateString('en-US',{month:'short',day:'numeric',year:year?'numeric':undefined,timeZone:'UTC'})
const compact=n=>new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(n)
function el(tag,style,txt){
  const e=document.createElement(tag)
  if(style)e.className=style
  if(txt!=null)e.textContent=txt
  return e
}
function anchor(href,txt,style=''){
  const a=el('a',style,txt)
  a.href=href
  a.target='_blank'
  a.rel='noreferrer noopener'
  return a
}
function vector(tag,attr){
  const e=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [k,v] of Object.entries(attr))e.setAttribute(k,v)
  return e
}
function motif(idx){
  const svg=vector('svg',{viewBox:'0 0 36 36',width:36,height:36,'aria-hidden':'true',class:'motif'})
  svg.append(vector('rect',{width:36,height:36,rx:10,fill:K[idx%K.length]}))
  const group=vector('g',{transform:'translate(18 18) rotate('+(idx%4)*15+')'})
  const t=idx%4
  for(let i=0;i<[4,3,5,8][t];i++){
    const item=t===0?{x:-10,y:i*5-9,width:i%2?14:20,height:3,rx:1.5}:
      t===1?{x:-10+i*7,y:-8-i*2,width:5,height:17,rx:1.8,transform:'skewX(-16)'}:
      t===2?{x:-2.5,y:-11,width:5,height:12,rx:2.5,transform:'rotate('+(i*72)+')'}:
      {x:-1.4,y:-11,width:2.8,height:6,rx:1.4,transform:'rotate('+(i*45)+')'}
    group.append(vector('rect',{...item,fill:'#162f4c'}))
  }
  svg.append(group)
  return svg
}
function pill(hit,label){return el('span',hit?'pill yes':'pill no',label)}
function releaseGraphic(r,hit){
  const dates=r.releases.map(x=>Date.parse(x.updated))
  const lo=Math.min(...dates),hi=Math.max(...dates)
  const n=dates.length
  const svg=vector('svg',{class:'plot',width:660,height:86,viewBox:'0 0 660 86',preserveAspectRatio:'none','aria-hidden':'true'})
  const line=(x,y,x2,y2,stroke,w)=>svg.append(vector('line',{x1:x,y1:y,x2,y2,stroke,'stroke-width':w,'stroke-linecap':'round'}))
  for(let i=0;i<=40;i++)line(10+i*16,67,10+i*16,(i%5?73:79),'#afc0cf',1.1)
  line(10,64,650,64,'#c4cfd9',1.3)
  const groups=new Map()
  for(let i=0;i<n;i++){
    const pos=lo===hi?20:Math.min(40,Math.floor(41*(dates[i]-lo)/(hi-lo)))
    if(!groups.has(pos))groups.set(pos,[])
    groups.get(pos).push(r.releases[i])
  }
  for(const [pos,arr] of groups){
    const match=hit&&arr.includes(hit), x=10+pos*16
    const max=49-Math.log2(arr.length)*7
    const color=match?'#2059bd':'#819eba'
    line(x,59,x,max,color,8)
    if(match){
      svg.append(vector('circle',{cx:x,cy:max-9,r:5,fill:'#1f54b0',stroke:'#fff','stroke-width':1.6}))
    }
  }
  const f=el('figure','ruler')
  const legs=el('div','ends')
  legs.append(el('span',null,mini(lo)),el('span','legend',hit?'● Match':'Update dates'),el('span',null,mini(hi)))
  f.append(svg,legs,el('figcaption','dim','Release updates grouped into 41 equal time intervals. Taller bars mean more records.'))
  return f
}
let data=catalog(initial),current=data.rows[0],filter=false
const shown=()=>data.rows.filter(r=>!filter||!evidence(r).hit)
function rail(){
  const count=data.rows.filter(r=>!evidence(r).hit).length
  by('score').textContent=(data.rows.length-count)+' of '+data.rows.length+' matched'
  by('review').textContent='Check tags ('+count+')'
  by('review').disabled=count===0
  by('all').setAttribute('aria-pressed',String(!filter))
  by('review').setAttribute('aria-pressed',String(filter))
  by('stamp').textContent=mini(data.collected)+' · '+data.collected.slice(11,16)+' UTC'
  by('stamp').dateTime=data.collected
  by('rail').replaceChildren()
  for(const r of shown()){
    const b=el('button','pkg'),name=el('span','pkg-info')
    name.append(el('strong',null,r.name),el('span','sub',r.version))
    const flag=Boolean(evidence(r).hit)
    b.setAttribute('aria-pressed',String(current===r))
    b.setAttribute('aria-label',r.name+', '+r.version+', '+(flag?'tag matched':'review tags'))
    const status=el('span','state '+(flag?'ok':'inspect'),flag?'✓':'?')
    status.setAttribute('aria-hidden','true')
    b.append(motif(data.rows.indexOf(r)),name,status)
    b.onclick=()=>{
      current=r
      for(const item of by('rail').children)item.setAttribute('aria-pressed',String(item===b))
      detail()
      if(window.matchMedia('(max-width: 740px)').matches){
        by('page').scrollIntoView({block:'start'})
        by('current').focus({preventScroll:true})
      }
    }
    by('rail').append(b)
  }
}
function detail(){
  const page=by('page'),row=current
  const {kind,hit}=evidence(row),href=links(row)
  page.replaceChildren()
  const top=el('div','row title')
  const title=el('h2',null,row.name);title.id='current';title.tabIndex=-1
  top.append(title,pill(hit,hit?'Tag found':'Review tags'))
  const pair=el('div','compare')
  const left=el('div','metric'),right=el('div','metric')
  left.append(el('span','kicker','npm · Latest'),anchor(href.npm,row.version+' ↗','big'))
  right.append(el('span','kicker','GitHub · Matching release'))
  if(hit)right.append(anchor(href.github,hit.tag+' ↗','big'))
  else right.append(el('span','big notfound','No match'))
  pair.append(left,right)
  let desc
  if(hit){
    const n=row.releases.findIndex(t=>t.tag===hit.tag)+1
    desc=kind+' found at position '+n+' of '+row.releases.length+' in the sample. Check the release before updating.'
  }else desc=row.repo?'No matching tag appeared in the sample. A different naming scheme or a package published outside this window can explain the gap.':'The registry metadata did not identify a supported GitHub repository.'
  const bar=el('section','activity')
  const heading=el('div','row');heading.append(el('h3',null,'Release updates'),el('span','sub',row.releases.length+' records'))
  bar.append(heading)
  if(row.releases.length)bar.append(releaseGraphic(row,hit))
  else bar.append(el('p','dim','No GitHub releases in the file.'))
  const counts=el('div','downloads')
  counts.append(el('strong',null,row.usage?compact(row.usage.downloads):'—'))
  const aside=el('div')
  aside.append(el('strong',null,'npm downloads · All versions'),el('span','sub',row.usage?mini(row.usage.start)+' to '+mini(row.usage.end):'No count in file'))
  counts.append(aside)
  if(row.usage)counts.title=row.usage.downloads.toLocaleString('en-US')+' package downloads'
  page.append(top,pair,el('p','explain',desc),bar,counts)
  if(row.repo){
    const list=el('section','log')
    const first=el('div','row')
    first.append(el('h3',null,'Release tags'),anchor('https://github.com/'+row.repo+'/releases',row.repo+' ↗','source'))
    list.append(first)
    const table=el('table'),thead=el('thead'),body=el('tbody')
    const th=el('tr')
    th.append(el('th',null,'Tag'),el('th',null,'Updated · UTC'))
    thead.append(th)
    for(const tag of row.releases){
      const rowTag=el('tr',tag===hit?'match':'')
      const td=el('td')
      td.append(anchor('https://github.com/'+row.repo+'/releases/tag/'+encodeURIComponent(tag.tag),tag.tag))
      if(hit===tag)td.append(el('span','tick','✓'))
      rowTag.append(td,el('td',null,mini(tag.updated)))
      body.append(rowTag)
    }
    table.append(thead,body)
    if(row.releases.length)list.append(table)
    page.append(list)
  }
}
function paint(){rail();detail()}
for(const id of ['all','review'])by(id).onclick=()=>{
  filter=id==='review'
  if(!shown().includes(current))current=shown()[0]
  paint()
}
by('open').onclick=()=>by('picker').click()
by('picker').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  by('open').disabled=true
  try{
    check(file.size<=256000,'Choose a report smaller than 256 KB.')
    let json
    try{json=JSON.parse(await file.text())}catch{throw new Error('Select a JSON report exported by Version Desk.')}
    data=catalog(json)
    current=data.rows[0];filter=false
    paint()
    by('status').hidden=true
  }catch(err){
    const msg=by('status')
    msg.hidden=false
    msg.textContent='Could not open this file. '+err.message
  }finally{
    e.target.value='';by('open').disabled=false
  }
}
by('save').onclick=()=>{
  const u=URL.createObjectURL(new Blob([markdown(data)],{type:'text/markdown;charset=UTF-8'}))
  const a=el('a')
  a.href=u;a.download='Version-Desk-'+data.collected.slice(0,10)+'.md'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(u),15000)
}
paint()

