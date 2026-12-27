{
 const el=id=>document.getElementById(id)
 const modal=el('sharing'), shared=el('shared'), status=el('shareStatus')
 let viewing=null, busy=false
 async function request(body){
   const r=await fetch('/sharing',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
   if(r.status===401)location.reload()
   const data=await r.json()
   if(!r.ok)throw Error(data||'Could not update sharing.')
   return data
 }
 function element(tag,text){
   const node=document.createElement(tag)
   node.textContent=text
   return node
 }
 function showTasks(tasks){
   shared.replaceChildren()
   if(!tasks.length)shared.append(element('p','No tasks yet.'))
   for(const t of tasks){
     const item=document.createElement('div')
     item.className='sharedTask'
     item.append(element('small',[stages[t.stage],t.category,t.due].filter(Boolean).join(' · ')),element('b',t.title))
     if(t.notes)item.append(element('p',t.notes))
     shared.append(item)
   }
 }
 function display(data){
   const pending=data.rows.filter(r=>!r.outgoing&&!r.accepted).length
   el('invite').textContent=pending?'Invite ('+pending+')':'Invite'
   el('myHandle').textContent=data.handle
   for(const out of [true,false]){
     const list=el(out?'outgoing':'incoming')
     list.replaceChildren()
     for(const r of data.rows.filter(r=>r.outgoing===out)){
       const row=document.createElement('div')
       row.className='row'
       const label=element('span',r.name)
       label.append(element('small',r.accepted?'View only':'Pending'))
       row.append(label)
       function button(text,action){
         const btn=element('button',text)
         btn.onclick=()=>update({action,id:r.id},r.name)
         row.append(btn)
       }
       if(out)button(r.accepted?'Revoke':'Cancel','revoke')
       else{
         if(r.accepted)button('View','view')
         else button('Accept','accept')
         button(r.accepted?'Leave':'Decline','leave')
       }
       list.append(row)
     }
     if(!list.childElementCount)list.append(element('p',out?'Only you have access.':'No shared boards yet.'))
   }
 }
 async function update(body,name){
   if(busy){if(body)setTimeout(()=>update(body,name),150);return}
   busy=true
   try{
     if(body){
       status.textContent=''
       const data=await request(body)
       if(body.action==='view'){
         viewing=body.id
         el('sharedName').textContent=name+' · View only'
         showTasks(data)
         el('viewer').showModal()
         return
       }
       if(body.action==='invite'){
         el('target').value=''
         status.textContent='Invite sent. They can accept it under Invite.'
       }
     }
     const data=await request()
     display(data)
     if(viewing){
       const current=viewing
       const tasks=await request({action:'view',id:current})
       if(current===viewing)showTasks(tasks)
     }
   }catch(error){
     el('viewer').close()
     shared.replaceChildren()
     status.textContent=error.message
   }finally{busy=false}
 }
 el('invite').onclick=()=>{status.textContent='';modal.showModal();update()}
 el('inviteForm').onsubmit=e=>{e.preventDefault();update({action:'invite',target:el('target').value})}
 el('viewer').onclose=()=>{viewing=null;shared.replaceChildren()}
 update()
 setInterval(()=>{if(!document.hidden)update()},10000)
 window.addEventListener('focus',()=>update())
}

