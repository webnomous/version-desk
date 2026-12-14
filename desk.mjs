#!/usr/bin/env node
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {buildClient,micros,dollars,setOf} from './collect.mjs'
import {check,catalog,evidence,markdown} from './core.mjs'
function usage(){
  console.log([
    'Version Desk    •    Node 22 or later',
    '  node desk.mjs quote prettier vite',
    '  node desk.mjs collect my.json --max-usd 0.003 prettier vite',
    '  node desk.mjs open my.json desk.html',
    '  node desk.mjs brief my.json notes.md',
    '',
    'Only collect uses AAG_KEY and can spend promotional credit. Files must be new.',
    'Open index.html for the included example. Read README.md for pricing and scope.'
  ].join('\n'))
}
function write(name,text){writeFileSync(name,text,{flag:'wx',mode:0o600})}
function fresh(p,ext){
  check(p&&p.endsWith(ext)&&!existsSync(p),'Choose a new '+ext+' output path before running.')
}
async function run([mode,...args]){
  if(!mode||['-h','--help'].includes(mode))return usage()
  if(mode==='quote'){
    const count=setOf(args).length
    const {estimates,ceiling}=await buildClient().quote(count)
    for(const row of estimates)console.log(row.id+'  '+dollars(row.fee)+' × '+count)
    console.log('Upper estimate '+dollars(ceiling)+' USD. No data calls made.')
    return
  }
  if(mode==='collect'){
    const [file,opt,max,...names]=args
    fresh(file,'.json')
    check(opt==='--max-usd'&&max,'Set --max-usd explicitly.')
    const client=buildClient({key:process.env.AAG_KEY,note:s=>console.error(s)})
    const {report,calls,billed}=await client.collect(names,micros(max))
    write(file,JSON.stringify(report,null,2)+'\n')
    console.log(calls+' HTTP data responses • '+dollars(billed)+' reported • '+report.rows.filter(r=>evidence(r).hit).length+'/'+report.rows.length+' tag matches')
    return
  }
  if(mode==='brief'||mode==='open'){
    const [file,out]=args
    check(args.length===2,'Expected an input and an output path.')
    fresh(out,mode==='brief'?'.md':'.html')
    const source=readFileSync(file,'utf8')
    check(source.length<256000,'Use a smaller snapshot.')
    const data=catalog(JSON.parse(source))
    if(mode==='brief')write(out,markdown(data))
    else {
      const {render}=await import('./render.mjs')
      write(out,render(data))
    }
    return
  }
  usage()
  process.exitCode=1
}
run(process.argv.slice(2)).catch(err=>{console.error('Stopped. '+err.message);process.exitCode=1})

