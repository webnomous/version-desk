// Version Desk. This module is shared by the browser and the zero-dependency CLI.
export const formatID = 'version-desk/1'
export const names = [/^(?:@[a-z0-9][a-z0-9._~-]{0,99}\/)?[a-z0-9][a-z0-9._~-]{0,108}$/, /^[\w][\w.-]{0,38}\/[\w][\w.-]{0,99}$/]
export const validVersion = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*)?(?:\+[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*)?$/
export const safeTag = /^[A-Za-z0-9@][A-Za-z0-9+._@\/-]{0,149}$/
export function check(ok,why){if(!ok)throw new Error(why)}
export function pkgName(x){
  check(typeof x==='string'&&names[0].test(x)&&x.length<=214,'Use a public npm package name, for example prettier or @scope/name.')
  return x
}
export function repoName(x){
  check(typeof x==='string'&&names[1].test(x)&&!x.includes('..'),'Expected a GitHub owner and repository.')
  return x
}
export function repoOf(x){
  if(typeof x!=='string'||x.length>320)return null
  const m=x.trim().match(/^(?:(?:git\+)?(?:https?|git|ssh):\/\/(?:git@)?(?:www\.)?github\.com\/|git@github\.com:|github:)([^/#?\s]+\/[^/#?\s]+)\/?(?:#[a-zA-Z0-9._-]+)?$/i)
  if(!m)return null
  try{return repoName(m[1].replace(/\.git$/i,''))}catch{return null}
}
export function timeISO(x){
  check(typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?(?:Z|[+-]\d\d:\d\d)$/.test(x)&&Number.isFinite(Date.parse(x)),'Invalid update time.')
  day(x.slice(0,10))
  return new Date(x).toISOString()
}
function day(x){
  check(typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x,'Invalid reporting date.')
  return x
}
export function pointsFor(name,version){
  const alias=name.split('/').pop()
  const keys=new Map()
  for(const p of [name,alias]){
    for (const join of ['@','-','/']){
      keys.set(p+join+version,'Package tag')
      keys.set(p+join+'v'+version,'Package tag')
    }
  }
  keys.set('v'+version,'Version tag')
  keys.set(version,'Version tag')
  return keys
}
export function cleanRelease(x){
  check(x&&typeof x.tag==='string'&&safeTag.test(x.tag)&&!x.tag.includes('..')&&!x.tag.includes('//')&&!x.tag.endsWith('/'),'Unsupported release tag.')
  return {tag:x.tag,updated:timeISO(x.updated)}
}
export function volume(x){
  if(x===null)return null
  check(x&&Number.isSafeInteger(x.downloads)&&x.downloads>=0,'Invalid download count.')
  const start=day(x.start),end=day(x.end)
  check(end>=start&&(Date.parse(end)-Date.parse(start))<35*86400000,'Invalid download window.')
  return {downloads:x.downloads,start,end}
}
// Rebuild from a strict allowlist. No upstream prose, URLs or maintainer records are carried forward.
export function catalog(snapshot){
  check(snapshot?.format===formatID,'Choose a Version Desk snapshot in JSON format.')
  const collected=timeISO(snapshot.collected)
  const values=snapshot.rows
  check(Array.isArray(values)&&values.length>0&&values.length<=16,'Expected 1 to 16 packages.')
  const seen=new Set()
  const rows=values.map(item=>{
    const name=pkgName(item?.name),v=item.version
    check(!seen.has(name),'Duplicate package.')
    seen.add(name)
    check(typeof v==='string'&&v.length<=90&&validVersion.test(v),'Missing or unsupported version.')
    const repo=item.repo===null?null:repoName(item.repo)
    check(Array.isArray(item.releases)&&item.releases.length<=24,'Expected at most 24 release tags.')
    const releases=item.releases.map(cleanRelease)
    check(repo||!releases.length,'Release tags require a GitHub repository.')
    check(new Set(releases.map(r=>r.tag)).size===releases.length,'Duplicate release tag.')
    const usage=volume(item.usage)
    return {name,version:v,repo,releases,usage}
  })
  return {format:formatID,collected,rows}
}
export function evidence(row){
  const choices=pointsFor(row.name,row.version)
  const hit=row.releases.find(r=>choices.get(r.tag)==='Package tag')||row.releases.find(r=>choices.has(r.tag))
  return {hit:hit??null,kind:hit?choices.get(hit.tag):!row.repo?'No GitHub link':!row.releases.length?'No releases':'Check tags'}
}
export function links(row){
  const url='https://www.npmjs.com/package/'+pkgName(row.name)+'/v/'+encodeURIComponent(row.version)
  const base=row.repo?'https://github.com/'+repoName(row.repo)+'/releases':null
  const {hit}=evidence(row)
  return {npm:url,github:hit?base+'/tag/'+encodeURIComponent(hit.tag):base}
}
export function markdown(snapshot){
  const {collected,rows}=catalog(snapshot)
  const body=['# Release cross-check','', 'Collected '+collected+' via AgentAPIGate.','']
  for(const r of rows){
    const {hit,kind}=evidence(r),urls=links(r)
    body.push('## '+r.name+' '+r.version,'','- [Registry entry]('+urls.npm+')')
    if(!r.repo)body.push('- No GitHub repository identified in the package metadata.')
    else if(hit)body.push('- '+kind+' [\x60'+hit.tag+'\x60]('+urls.github+'), updated '+hit.updated.slice(0,10)+' UTC')
    else body.push('- No matching release in the [sample of '+r.releases.length+']('+urls.github+'). Check the repository and tag format.')
    body.push(r.usage?'- '+r.usage.downloads.toLocaleString('en-US')+' package downloads, '+r.usage.start+' to '+r.usage.end:'- Download count unavailable.','')
  }
  body.push('Matches compare names only. A release record can be edited after publication. Downloads count package requests across versions, including automation.','')
  return body.join('\n')
}

