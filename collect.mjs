import {catalog,check,formatID,repoOf,pkgName,volume,cleanRelease} from './core.mjs'
const origin='https://api.agentapigate.ai'
const plans=[
  ['registry.npm.package','/v1/registry/npm/package'],
  ['registry.npm.downloads','/v1/registry/npm/downloads'],
  ['github.repo.releases','/v1/github/repo/releases']
]
export function micros(amount){
  const x=String(amount)
  check(/^(?:0|[1-9]\d{0,4})(?:\.\d{1,6})?$/.test(x),'Expected USD with at most 6 decimals.')
  const [w,d='']=x.split('.')
  return Number(w)*1e6+Number(d.padEnd(6,'0'))
}
export const dollars=n=>'$'+(n/1e6).toFixed(6)
export function setOf(list){
  check(Array.isArray(list)&&list.length>0&&list.length<=16,'List 1 to 16 public npm packages.')
  const items=list.map(pkgName)
  check(new Set(items).size===items.length,'List each package once.')
  return items
}
export function buildClient({key='',transport=fetch,note=()=>{},wait=ms=>new Promise(r=>setTimeout(r,ms))}={}){
  let next=0
  const pause=async()=>{if(next>Date.now())await wait(next-Date.now())}
  async function read(path,params={},auth=false){
    const u=new URL(path,origin)
    u.search=new URLSearchParams(params)
    const headers={Accept:'application/json','User-Agent':'VersionDesk/1.0'}
    if(auth){
      check(/^aag_(?:live|agent)_[A-Za-z0-9_-]{12,225}$/.test(key),'Set AAG_KEY in the local environment before collecting.')
      headers.Authorization='Bearer '+key
    }
    await pause()
    let r
    try{r=await transport(u,{headers,redirect:'error',signal:AbortSignal.timeout(20000)})}
    catch{throw new Error('Connection failed at '+path+'. No retry attempted.')}
    check(r.status===200,'HTTP '+r.status+' at '+path+(r.status===429?' (rate limit, pause before trying again)':'')+'. Stopped without retrying.')
    let x
    try{x=await r.json()}catch{throw new Error('Unreadable JSON at '+path+'.')}
    check(x?.ok===true,'Gateway refused '+path+'.')
    return x
  }
  async function quote(count){
    check(Number.isInteger(count)&&count>0&&count<=16,'Invalid plan size.')
    const estimates=[]
    for(const [id,path] of plans){
      const request=await read('/v1/quote',{task:id,calls:count})
      const d=request.data,p=d?.primary
      check(d?.currency==='USD'&&d.calls_requested===count&&p?.endpoint_id===id&&p.route_path===path&&p.method==='GET','Quote does not match '+id+'.')
      const fee=micros(p.price_per_call_usd)
      check(fee===p.price_micros&&micros(p.cost_for_n_calls_usd)===fee*count,'Unexpected price breakdown for '+id+'.')
      check(p.bonus_eligible===true,'The quoted endpoint cannot use promotional credit.')
      estimates.push({id,path,fee})
    }
    const ceiling=estimates.reduce((n,e)=>n+e.fee*count,0)
    return {estimates,ceiling}
  }
  async function collect(names,cap){
    const list=setOf(names)
    check(Number.isSafeInteger(cap)&&cap>0&&cap<=100000,'Use a positive collection limit no higher than $0.10.')
    const {estimates,ceiling}=await quote(list.length)
    note('Upper estimate for '+list.length+' packages is '+dollars(ceiling)+'.')
    check(ceiling<=cap,'Quote exceeds your limit. No data calls made.')
    const a=await read('/v1/balance',{},true)
    check(a.currency==='USD'&&a.paid_usd===0&&micros(a.bonus_usd)>=ceiling&&micros(a.total_spendable_usd)>=ceiling,'Use an account with enough promotional credit and no deposited balance.')
    check(Number.isInteger(a.rpm_limit)&&a.rpm_limit>0,'Unable to determine the request rate.')
    const delay=Math.max(1150,Math.ceil(60000/a.rpm_limit)+100)
    let billed=0,n=0
    const rows=[]
    async function call(i,params){
      const {path,fee,id}=estimates[i]
      check(billed+fee<=cap&&n<3*list.length,'Local budget reached.')
      const response=await read(path,params,true)
      next=Date.now()+delay
      const m=response.meta
      check(m?.endpoint===id&&!m.sandbox,'Unexpected origin, endpoint or fixture.')
      const cost=micros(m.cost_usd)
      n++
      billed+=cost
      note('HTTP 200  '+id+'  '+dollars(cost))
      check(cost<=fee,'Price changed. Stopping before more calls.')
      return response.data
    }
    for(const name of list){
      const p=await call(0,{package_name:name})
      check(p?.name===name,'Registry returned a different package.')
      const repo=repoOf(p.repository_url)
      const u=await call(1,{package_name:name,period:'last-month'})
      check(u?.package===name&&u.period==='last-month','Unexpected download window or package.')
      const usage=volume(u)
      let releases=[]
      if(repo){
        const g=await call(2,{repo,limit:12})
        check(g?.repo?.toLowerCase()===repo.toLowerCase()&&Array.isArray(g.releases)&&g.releases.length<=12,'Unexpected release response.')
        releases=g.releases.map(r=>cleanRelease({tag:r.tag,updated:r.updated_at}))
      }
      rows.push({name,version:p.version,repo,usage,releases})
      catalog({format:formatID,collected:new Date().toISOString(),rows})
    }
    const report=catalog({format:formatID,collected:new Date().toISOString(),rows})
    return {report,calls:n,billed}
  }
  return {quote,collect}
}

