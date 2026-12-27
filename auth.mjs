import {randomBytes, randomUUID, createHash, timingSafeEqual, scrypt} from 'node:crypto'
import {promisify} from 'node:util'
import {OAuth2Client} from 'google-auth-library'
import {db} from './db.mjs'

const google=new OAuth2Client()
const derive=promisify(scrypt)
const random=()=>randomBytes(32).toString('hex')
const digest=value=>createHash('sha256').update(value).digest('hex')
const cookie='; HttpOnly; SameSite=Lax; Path=/'
const attempts=new Map()
export async function session(req){
  const token=req.headers.cookie?.match(/(?:^|; *)tracker=([a-f0-9]{64})(?:;|$)/)?.[1]
  if(!token)return {}
  const hash=digest(token)
  const result=await db.query('SELECT user_id FROM sessions WHERE token_hash=$1 AND expires_at>unixepoch()',[hash])
  return {hash,user:result.rows[0]?.user_id}
}

export async function auth(req,res,reply,body,hash){
  if(req.url==='/logout'){
    if(hash)await db.query('DELETE FROM sessions WHERE token_hash=$1',[hash])
    res.setHeader('Set-Cookie','tracker=; Max-Age=0'+cookie)
    return reply(200,true)
  }
  const ip=req.socket.remoteAddress
  const recent=(attempts.get(ip)||[]).filter(t=>t>Date.now()-60000)
  if(recent.length>=20)return reply(429,'Please wait a minute and try again.')
  attempts.set(ip,[...recent,Date.now()])
  let id
  if(req.url==='/google'){
    const audience=process.env.GOOGLE_CLIENT_ID
    if(!audience || !body.credential)return reply(400,'Google sign-in needs a configured client ID.')
    let sub
    try{
      const ticket=await google.verifyIdToken({idToken:body.credential,audience})
      sub=ticket.getPayload().sub
    }catch{return reply(401,'Could not verify Google sign-in. Please try again.')}
    id=(await db.query('INSERT INTO users(google_id,invite_code) VALUES($1,$2) ON CONFLICT(google_id) DO UPDATE SET google_id=EXCLUDED.google_id RETURNING id',[sub,randomUUID()])).rows[0].id
  }else{
    const name=String(body.username||'').trim().toLowerCase()
    const password=body.password
    if(!/^[a-z0-9_.-]{3,32}$/.test(name))return reply(400,'Use 3–32 letters, numbers, dots, underscores or hyphens.')
    if(typeof password!=='string'||password.length<8||password.length>128)return reply(400,'Use 8–128 characters for your password.')
    const signup=req.url==='/register'
    if(signup&&body.confirmPassword!==password)return reply(400,'Passwords do not match.')
    const row=signup?null:(await db.query('SELECT id,password_hash FROM users WHERE username=$1',[name])).rows[0]
    const [salt,stored]=(row?.password_hash||random()).split(':')
    const key=await derive(password,salt,64,{N:32768,r:8,p:3,maxmem:67108864})
    if(signup){
      id=(await db.query('INSERT INTO users(username,password_hash,invite_code) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id',[name,salt+':'+key.toString('hex'),randomUUID()])).rows[0]?.id
      if(!id)return reply(409,'That username is taken. Try another.')
    }else{
      if(!stored||!timingSafeEqual(key,Buffer.from(stored,'hex')))return reply(401,'Incorrect username or password.')
      id=row.id
    }
  }
  const token=random()
  await db.query('DELETE FROM sessions WHERE expires_at<=unixepoch() OR token_hash=$1',[hash])
  await db.query('INSERT INTO sessions VALUES($1,$2,unixepoch()+604800)',[digest(token),id])
  res.setHeader('Set-Cookie','tracker='+token+'; Max-Age=604800'+cookie)
  reply(200,true)
}
