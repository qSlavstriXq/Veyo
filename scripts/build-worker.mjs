import {readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const files=readdirSync('dist',{recursive:true,withFileTypes:true}).filter(entry=>entry.isFile()).map(entry=>(entry.parentPath+'/'+entry.name).replaceAll('\\','/').slice(5)).filter(name=>name!=='sw.js'&&!name.startsWith('licenses/')).sort()
const worker=readFileSync('scripts/sw.js','utf8')
const hash=createHash('sha256').update(worker)
for(const file of files) hash.update(file).update(readFileSync('dist/'+file))
writeFileSync('dist/sw.js',worker.replace('__VERSION__',hash.digest('hex').slice(0,16)).replace("['__FILES__']",JSON.stringify(files)))