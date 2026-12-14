import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {catalog} from './core.mjs'

function local(name){return read(new URL(name,import.meta.url))}
const text=f=>local(f).toString('utf8')
const inline=(f,mime='font/woff2')=>'data:'+mime+';base64,'+local('fonts/'+f).toString('base64')
const glyph=d=>'<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>'
export function render(d){
  const src=text('core.mjs').replace(/^export /gm,'')
  const data=JSON.stringify(catalog(d)).replace(/</g,'\\u003c')
  const js="(()=>{'use strict';\n"+src+'\nconst initial='+data+';\n'+text('view.js')+'\n})();'
  if(/<\/script/i.test(js))throw new Error('Bad script boundary.')
  const rights=['LICENSE','fonts/Geist.txt','fonts/Newsreader.txt'].map(n=>text(n)).join('\n\n').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const tokens={RIGHTS:rights,
    JS:js,HASH:createHash('sha256').update(js.replace(/\r\n?/g,'\n')).digest('base64'),
    MARK:inline('w.svg','image/svg+xml'),
    STYLE:text('desk.css').replace('%%SANS%%',inline('geist-latin.woff2')).replace('%%SERIF%%',inline('newsreader-latin.woff2')),
    OPEN:glyph('M3 7h6l2-3h8a2 2 0 0 1 2 2v3M3 7v11a2 2 0 0 0 2 2h13l4-10H7L4 19'),
    SAVE:glyph('M12 3v12m-5-5 5 5 5-5M4 15v4a1 1 0 001 1h14a1 1 0 001-1v-4'),
    UP:glyph('M5 19 19 5M7 5h12v12')
  }
  return text('layout.html').replace(/%%([A-Z]+)%%/g,(_,k)=>tokens[k])
}
