import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

import { db } from './db.mjs'
import { auth, session } from './auth.mjs'
import { sharing } from './sharing.mjs'

const files = {'/sharing.js':'sharing.js','/logo.svg':'logo.svg','/login.css':'login.css','/login.js':'login.js','/style.css':'style.css','/app.js':'app.js','/hills.svg':'hills.svg'}
const types = {html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml'}
const port = Number(process.env.PORT || 3000)
createServer(async (req,res)=>{
  function reply(status,data){
    res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
    res.end(JSON.stringify(data))
  }
  try {
    if (![ 'localhost','127.0.0.1' ].includes(req.headers.host?.split(':')[0])) return reply(403,null)
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Frame-Options','DENY')
    if(req.url==='/config')return reply(200,process.env.GOOGLE_CLIENT_ID||'')
    const {user,hash}=await session(req)
    const file=req.url==='/'?(user?'index.html':'login.html'):Object.hasOwn(files,req.url)&&files[req.url]
    if(file){
      const content = await readFile(new URL('./public/'+file,import.meta.url))
      res.setHeader('Content-Type',types[file.split('.')[1]]+'; charset=utf-8')
      return res.end(content)
    }
    const account=['/login','/register','/google','/logout'].includes(req.url)
    if(!account && !['/tasks','/sharing'].includes(req.url))return reply(404,null)
    if(!account && !user)return reply(401,null)
    if(req.method==='GET'){
      if(req.url==='/sharing')return await sharing(user,reply)
      if(account)return reply(405,null)
      return reply(200,(await db.query(`SELECT id,title,category,notes,to_char(due,'YYYY-MM-DD') due,
        CASE WHEN completed THEN 2 WHEN active THEN 1 ELSE 0 END stage FROM tasks WHERE user_id=$1 ORDER BY id`,[user])).rows)
    }
    if(!db || req.method!=='POST' || req.headers['content-type']!=='application/json' ||
      req.headers.origin!=='http://'+req.headers.host) return reply(403,null)
    let body=''
    req.setEncoding('utf8')
    for await(const chunk of req){ body+=chunk; if(body.length>20000)return reply(413,null) }
    if(account)return await auth(req,res,reply,JSON.parse(body),hash)
    if(req.url==='/sharing')return await sharing(user,reply,JSON.parse(body))
    const {id,title,category,notes,due,stage,remove}=JSON.parse(body)
    if(remove) return (await db.query('DELETE FROM tasks WHERE id=$1 AND user_id=$2',[id,user])).rowCount ? reply(200,true) : reply(404,null)
    if(!title?.trim() || title.length>150 || ![0,1,2].includes(stage))return reply(400,null)
    const args=[title,category,notes,due||null,stage===1,stage===2]
    const result=id ? await db.query('UPDATE tasks SET title=$1,category=$2,notes=$3,due=$4,active=$5,completed=$6 WHERE id=$7 AND user_id=$8 RETURNING id',[...args,id,user])
      : await db.query('INSERT INTO tasks(title,category,notes,due,active,completed,user_id) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id',[...args,user])
    if(!result.rowCount)return reply(404,null)
    reply(200,result.rows[0].id)
  } catch(error){ console.error(error.message); reply(500,null) }
}).listen(port,'127.0.0.1',()=>console.log('My Daily Tracker at http://localhost:'+port,db?'PostgreSQL':'Browser storage'))


