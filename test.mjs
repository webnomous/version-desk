import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog,formatID,repoOf,pkgName,markdown,evidence,links,timeISO,volume} from './core.mjs'
import {render} from './render.mjs'
import {buildClient,setOf,micros} from './collect.mjs'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const load=()=>JSON.parse(read('example.json'))
const updated='2026-01-22T00:00:00.000Z'
const row={name:'@orchard/leaf',version:'1.2.3',repo:'orchard/leaf',usage:null,releases:[]}
const sample=(...tags)=>catalog({format:formatID,collected:updated,rows:[{...row,releases:tags.map(tag=>({tag,updated}))}]})
test('published sample rebuilds byte for byte',()=>{
  const d=catalog(load())
  assert.equal(6,d.rows.filter(r=>evidence(r).hit).length)
  assert.deepEqual(d,load())
  assert.equal(read('index.html'),render(d))
  assert.equal(read('example.md'),markdown(d))
})
test('scoped, short and bare release tags',()=>{
  for(const p of ['@orchard/leaf','leaf'])for(const sep of ['@','/','-'])for(const v of ['v','']){
    const tag=p+sep+v+row.version,r=sample('v1.2.3',tag).rows[0]
    assert.equal(evidence(r).hit.tag,tag)
    assert.equal(evidence(r).kind,'Package tag')
    assert.ok(links(r).github.endsWith(encodeURIComponent(tag)))
  }
  for(const tag of ['1.2.3','v1.2.3'])assert.equal(evidence(sample(tag).rows[0]).kind,'Version tag')
})
test('no substring or partial-version matches',()=>{
  for(const tag of ['v1.2.30','v11.2.3','v1.2.3-rc.2','leaflet@1.2.3','test/leaf@1.2.3','v1.2.3+qa']){
    assert.equal(evidence(sample(tag).rows[0]).hit,null)
  }
  assert.equal(evidence(row).kind,'No releases')
  assert.equal(evidence({...row,repo:null}).kind,'No GitHub link')
})
test('limited repository syntaxes resolve to a canonical pair',()=>{
  for(const pre of ['git+https://github.com/','git@github.com:','github:','git+ssh://git@github.com/','git://github.com/']){
    assert.equal(repoOf(pre+'a/b.git'),'a/b')
  }
  for(const s of [null,'https://example.org/a/b','github:foo','https://github.com/a/b/folder','https://example.org/github.com/a/b'])assert.equal(repoOf(s),null)
  for(const s of ['','@','a/b','--name','Example','https://example.org','@a/b/c'])assert.throws(()=>pkgName(s))
  assert.throws(()=>setOf(['a','a']))
  assert.throws(()=>setOf(Array.from({length:17},(_,i)=>'a'+i)))
})
test('reject bad time windows, duplicates, unsupported tags and negative counts',()=>{
  const r=sample('1.2.3')
  assert.throws(()=>sample('v1','v1'))
  assert.throws(()=>sample('tag?'))
  assert.throws(()=>sample('a/../b'))
  assert.throws(()=>timeISO('2026-02-30T00:00:00Z'))
  assert.throws(()=>volume({start:'2026-01-05',end:'2026-01-01',downloads:0}))
  assert.throws(()=>volume({start:'2026-01-01',end:'2026-01-05',downloads:-1}))
  assert.throws(()=>catalog({...r,rows:[]}))
  assert.throws(()=>catalog({...r,rows:r.rows.concat(r.rows)}))
})
test('portable report includes only selected fields with its matching CSP hash',()=>{
  const r=sample('leaf@1.2.3')
  r.rows[0].maintainers=['should-vanish']
  r.rows[0].url='https://example.org/irrelevant'
  r.rows[0].releases[0].notes='should-vanish'
  const html=render(r)
  assert.doesNotMatch(html,/should-vanish|example.org\/irrelevant|%%[A-Z]+%%/)
  // Check the renderer's fixed template, without trying to parse HTML with a regex.
  const opening='<script>', closing='</script>'
  const lower=html.toLowerCase()
  assert.equal(lower.split('<script').length,2)
  assert.equal(lower.split('</script').length,2)
  const start=html.indexOf(opening), end=html.indexOf(closing)
  assert.ok(start>=0 && end>start+opening.length)
  const script=html.slice(start+opening.length,end)
  const hash=createHash('sha256').update(script).digest('base64')
  assert.ok(html.includes("script-src 'sha256-"+hash+"'"))
  assert.ok(html.includes("connect-src 'none'"))
})
test('price math uses exact microdollars',()=>{
  for(const s of ['1e-5','-0.1','0.1234567','NaN','abc'])assert.throws(()=>micros(s))
  for(let n=0;n<=100000;n+=79)assert.equal(micros((n/1e6).toFixed(6)),n)
})
function fake(patch=()=>{}){
  const log=[]
  const key='aag_'+'agent_'+'a'.repeat(26)
  const transport=async(u,init)=>{
    const id=u.pathname.slice(4).split('/').join('.'),q=u.searchParams
    assert.equal(u.origin,'https://api.agentapigate.ai')
    assert.equal(init.redirect,'error')
    assert.equal(init.headers.Authorization,id==='quote'?undefined:'Bearer '+key)
    log.push(id)
    let obj={ok:true}
    if(id==='quote'){
      const ref=q.get('task'),n=Number(q.get('calls'))
      obj.data={currency:'USD',calls_requested:n,primary:{endpoint_id:ref,route_path:'/v1/'+ref.replaceAll('.','/'),method:'GET',price_per_call_usd:.0005,price_micros:500,cost_for_n_calls_usd:.0005*n,bonus_eligible:true}}
    }else if(id==='balance')Object.assign(obj,{currency:'USD',rpm_limit:60,paid_usd:0,bonus_usd:.1,total_spendable_usd:.1})
    else {
      obj.meta={endpoint:id,cost_usd:.0005}
      if(id==='registry.npm.package')obj.data={name:row.name,version:row.version,repository_url:'git+https://github.com/orchard/leaf.git'}
      else if(id==='registry.npm.downloads')obj.data={package:row.name,period:'last-month',start:'2026-01-01',end:'2026-01-30',downloads:42}
      else {
        assert.equal(q.get('repo'),row.repo)
        obj.data={repo:row.repo,releases:[{tag:'v1.2.3',updated_at:updated,notes:'discarded'}]}
      }
    }
    const status=patch(id,obj)??200
    return {status,json:()=>obj}
  }
  return {log,...buildClient({key,transport,wait:async()=>{}})}
}
test('quote uses three free discovery calls and no key',async()=>{
  const x=fake()
  assert.equal((await x.quote(2)).ceiling,3000)
  assert.deepEqual(x.log,['quote','quote','quote'])
})
test('join only after checking quote, balance, package and repository',async()=>{
  const x=fake(),v=await x.collect([row.name],1500)
  assert.equal(v.billed,1500)
  assert.equal(v.calls,3)
  assert.deepEqual(x.log.slice(-4),['balance','registry.npm.package','registry.npm.downloads','github.repo.releases'])
  assert.equal(evidence(v.report.rows[0]).hit.tag,'v1.2.3')
  assert.equal(v.report.rows[0].usage.downloads,42)
  assert.ok(!JSON.stringify(v.report).includes('discarded'))
})
test('no spending on deposits, depleted credits, pricing mismatch or low limit',async()=>{
  for(const patch of [
    (id,x)=>{if(id==='balance')x.paid_usd=1},
    (id,x)=>{if(id==='balance')x.bonus_usd=0},
    (id,x)=>{if(id==='quote')x.data.primary.bonus_eligible=false},
    (id,x)=>{if(id==='quote')x.data.primary.endpoint_id='other'},
    (id,x)=>{if(id==='quote')x.data.primary.price_micros=1},
    null
  ]){
    const f=fake(patch||undefined)
    await assert.rejects(f.collect([row.name],patch?1500:1499))
    assert.ok(f.log.every(x=>['balance','quote'].includes(x)))
  }
})
test('do not retry on throttling, substitute a fixture, or mix up two packages',async()=>{
  for(const patch of [
    (id)=>id==='registry.npm.package'?429:200,
    (id,x)=>{if(x.meta)x.meta.sandbox=true},
    (id,x)=>{if(x.meta)x.meta.cost_usd=.01},
    (id,x)=>{if(x.meta)x.data.name='something-else'}
  ]){
    const f=fake(patch)
    await assert.rejects(f.collect([row.name],1500))
    assert.equal(f.log.length,5)
  }
})
