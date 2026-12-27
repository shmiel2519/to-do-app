import {db} from './db.mjs'

export async function sharing(user,reply,body){
  if(body===undefined){
    const {rows:[me]}=await db.query('SELECT username,invite_code FROM users WHERE id=$1',[user])
    const {rows}=await db.query(`
      SELECT b.id,b.accepted,b.owner_id=$1 AS outgoing,
             coalesce(u.username,'Google user · '||left(u.invite_code::text,8)) AS name
      FROM board_invites b JOIN users u ON u.id=CASE WHEN b.owner_id=$1 THEN b.guest_id ELSE b.owner_id END
      WHERE b.owner_id=$1 OR b.guest_id=$1 ORDER BY name`,[user])
    return reply(200,{handle:me.username||'#'+me.invite_code,rows})
  }
  const {action,id,target}=body
  if(action==='invite'){
    const handle=String(target||'').trim().toLowerCase()
    if(!handle || handle.length>37)return reply(400,'Enter a username or invite ID.')
    const result=await db.query(`
      INSERT INTO board_invites(owner_id,guest_id)
      SELECT $1,id FROM users WHERE (username=$2 OR '#'||invite_code::text=$2) AND id<>$1
      ON CONFLICT DO NOTHING`,[user,handle])
    if(!result.rowCount)return reply(400,'Check the username or invite ID. You cannot invite yourself or invite someone twice.')
    return reply(200,true)
  }
  if(typeof id!=='string'||!/^([a-f0-9]{8}-)([a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id))return reply(400,'Invalid invitation.')
  if(action==='view'){
    const result=await db.query(`
      SELECT coalesce(json_agg(json_build_object('title',t.title,'notes',t.notes,
        'due',t.due,'category',t.category,'stage',CASE WHEN t.completed THEN 2 WHEN t.active THEN 1 ELSE 0 END)
        ORDER BY t.id) FILTER (WHERE t.id IS NOT NULL),'[]') AS tasks
      FROM board_invites b LEFT JOIN tasks t ON t.user_id=b.owner_id
      WHERE b.id=$1 AND b.guest_id=$2 AND b.accepted GROUP BY b.id`,[id,user])
    return result.rowCount?reply(200,result.rows[0].tasks):reply(403,'This board is unavailable.')
  }
  const queries=new Map([
    ['accept','UPDATE board_invites SET accepted=true WHERE id=$1 AND guest_id=$2 AND NOT accepted'],
    ['leave','DELETE FROM board_invites WHERE id=$1 AND guest_id=$2'],
    ['revoke','DELETE FROM board_invites WHERE id=$1 AND owner_id=$2']
  ])
  if(!queries.has(action))return reply(400,'Invalid action.')
  const result=await db.query(queries.get(action),[id,user])
  return result.rowCount?reply(200,true):reply(403,'This invitation is unavailable.')
}
