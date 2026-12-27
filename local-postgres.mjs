import {join} from 'node:path'
import {existsSync,mkdirSync,readFileSync,writeFileSync,appendFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import pg from 'pg'

const base=join(process.env.LOCALAPPDATA || '.', 'MyDailyTracker')
const data=join(base,'pg18')
const secret=join(base,'admin.txt')
const bin='C:/Program Files/PostgreSQL/18/bin'
function run(name,args){
 const result=spawnSync(join(bin,name+'.exe'),args,{windowsHide:true,stdio:'inherit'})
 if(result.status!==0)throw result.error || Error(name+' failed')
}
export function startLocal(){
 const status=spawnSync(join(bin,'pg_ctl.exe'),['status','-D',data],{windowsHide:true})
 if(status.status!==0)run('pg_ctl',['start','-D',data,'-l',join(base,'postgres.log'),'-w'])
}
if(import.meta.main){
 const file=new URL('./.env.local',import.meta.url)
 const env=readFileSync(file,'utf8')
 if(!/^PGPASSWORD=\r?$/m.test(env))throw Error('Database already configured')
 mkdirSync(base,{recursive:true})
 const generate=()=>randomBytes(32).toString('hex')
 if(!existsSync(secret))writeFileSync(secret,generate(),{flag:'wx'})
 if(!existsSync(join(data,'PG_VERSION'))){
  run('initdb',['-D',data,'-U','postgres','--auth=scram-sha-256','--encoding=UTF8','--locale=C','--pwfile='+secret])
  appendFileSync(join(data,'postgresql.conf'),"\nlisten_addresses='127.0.0.1'\nport=5433\n")
 }
 startLocal()
 const admin=new pg.Client({host:'127.0.0.1',port:5433,user:'postgres',database:'postgres',password:readFileSync(secret,'utf8').trim()})
 await admin.connect()
 try{
  const pass=generate()
  await admin.query("CREATE ROLE todo_app LOGIN PASSWORD '"+pass+"'")
  await admin.query('CREATE DATABASE todo_app OWNER todo_app')
  writeFileSync(file,env.replace(/^PGHOST=.*$/m,'PGHOST=127.0.0.1').replace(/^PGPORT=.*$/m,'PGPORT=5433').replace(/^PGPASSWORD=$/m,'PGPASSWORD='+pass)+'\nTRACKER_LOCAL=1\n')
 }finally{await admin.end()}
 const check=spawnSync(process.execPath,['db.mjs'],{stdio:'inherit'})
 process.exitCode=check.status ?? 1
}
