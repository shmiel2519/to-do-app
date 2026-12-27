const $=id=>document.getElementById(id)
const paths={
 check:'M5 12l5 5L20 6',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17v.2',
 board:'M3 4h18v16H3zM9 4v16M15 4v16',list:'M8 5h13M8 12h13M8 19h13M3 5h.4M3 12h.4M3 19h.4',
 filter:'M3 7h5m4 0h9M3 17h10m4 0h4M8 5h4v4H8zM13 15h4v4h-4z',
 plus:'M5 12h14M12 5v14',close:'M5 5l14 14M19 5L5 19',
 date:'M3 5h18v16H3zM7 3v4M17 3v4M3 10h18',more:'M5 12h.1M12 12h.1M19 12h.1'
}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
const cats=['Work','Personal','Health','Learning','Home']
const stages=['To do','In progress','Done']
const form=$('form'), fields=form.elements, filter=$('filter'), root=$('tasks')
cats.forEach(c=>{fields.category.add(new Option(c,c));filter.add(new Option(c,c))})
function date(n=0){
 const d=new Date();d.setDate(d.getDate()+n)
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
$('today').textContent=new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})
const key='daily-tracker-v1'
let local,items=[],editing,dragged
function examples(){
 return [
 ['Plan the week ahead',0,0,'Outline priorities and block out focus time.'],
 ['Pick up groceries',4,0,'',1],
 ['Read 20 pages',3,0,'',1],
 ['Design project presentation',0,1,'Put together the first draft for Friday’s team review.'],
 ['Afternoon walk',2,1],
 ['Morning yoga',2,2],
 ['Water the plants',1,2]
 ].map(([title,c,stage,notes='',n=0],i)=>({title,id:i+1,category:cats[c],stage,notes,due:date(n)}))
}
async function init(){
 const response=await fetch('/tasks')
 if(!response.ok)throw Error()
 items=await response.json()
 local=items===null
 if(local){
  items=JSON.parse(localStorage.getItem(key))||examples()
  localStorage.setItem(key,JSON.stringify(items))
 }
 $('storage').textContent=local?'Saved in this browser':'Saved to SQLite'
 $('details').textContent=local?'This board starts with example tasks. Changes stay in this browser. Connecting a database opens a separate board.':'This board saves to a SQLite database on this computer.'
 render()
}
const escapeText=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function card(t){
 const due=t.due===date()?'Today':t.due===date(1)?'Tomorrow':t.due?new Date(t.due+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric'}):''
 return `<article draggable="true" data-id="${t.id}" class="s${t.stage}">
 <div class="row"><span class="tag c${cats.indexOf(t.category)}">${escapeText(t.category)}</span><button class="more" aria-label="Edit task">${icon('more')}</button></div>
 <div class="title"><button class="tick" aria-label="${t.stage===2?'Reopen':'Complete'} task">${t.stage===2?icon('check'):''}</button><b>${escapeText(t.title)}</b></div>
 ${t.notes?'<p>'+escapeText(t.notes)+'</p>':''}
 ${due?'<small class="'+(t.due<date()&&t.stage!==2?'late':'')+'">'+icon('date')+due+'</small>':''}</article>`
}
function render(){
 const done=items.filter(t=>t.stage===2).length
 const pct=Math.round(done*100/(items.length||1))
 $('count').textContent=done+' of '+items.length+' tasks completed'
 $('percent').textContent=pct+'%'
 document.querySelector('progress').value=pct
 const visible=items.filter(t=>(!filter.value||filter.value===t.category)&&(t.title+' '+t.notes).toLowerCase().includes($('query').value.trim().toLowerCase()))
 root.innerHTML=stages.map((name,i)=>{
  const group=visible.filter(t=>t.stage===i)
  return `<section class="lane" data-stage="${i}"><div class="row"><i></i><h2>${name}</h2><em>${group.length}</em><button aria-label="Add to ${name}">${icon('plus')}</button></div>
  ${group.map(card).join('')}<button class="new">${icon('plus')} Add task</button></section>`
 }).join('')
}
function edit(task,stage=0){
 editing=task
 $('heading').textContent=task?'Edit task':'Add task'
 $('remove').hidden=!task
 const values=task||{title:'',category:filter.value||'Personal',stage,due:date(),notes:''}
 for(const k of ['title','category','stage','due','notes']) fields[k].value=values[k]??''
 $('editor').showModal()
 fields.title.focus()
}
async function save(task){
 try{
  if(!local){
   const res=await fetch('/tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(task)})
   if(!res.ok||!(await res.json()))throw Error()
   await init()
  }else{
   const next=task.remove?items.filter(x=>x.id!==task.id):task.id?items.map(x=>x.id===task.id?task:x):[...items,{...task,id:Date.now()}]
   localStorage.setItem(key,JSON.stringify(next));items=next
  }
  $('editor').close();render()
 }catch{alert('Unable to save the task. Check your connection or browser storage.')}
}
form.onsubmit=e=>{
 e.preventDefault()
 const data=Object.fromEntries(new FormData(form))
 save({...data,title:data.title.trim(),stage:Number(data.stage),id:editing?.id})
}
$('remove').onclick=()=>{if(confirm('Delete this task?'))save({id:editing.id,remove:true})}
const findCard=e=>items.find(t=>t.id===Number(e.target.closest('article')?.dataset.id))
root.onclick=e=>{
 const t=findCard(e)
 if(t&&e.target.closest('.tick'))save({...t,stage:t.stage===2?0:2})
 else if(t)edit(t)
 else if(e.target.closest('button'))edit(null,e.target.closest('.lane').dataset.stage)
}
root.ondragstart=e=>{dragged=findCard(e);e.dataTransfer.setData('text/plain',String(dragged.id))}
root.ondragover=e=>{
 if(!dragged)return
 e.preventDefault()
 root.querySelectorAll('.lane').forEach(l=>l.classList.toggle('over',l.contains(e.target)))
}
root.ondragend=()=>{dragged=null;root.querySelectorAll('.over').forEach(l=>l.classList.remove('over'))}
root.ondrop=e=>{
 e.preventDefault()
 const lane=e.target.closest('.lane')
 if(lane&&dragged)save({...dragged,stage:Number(lane.dataset.stage)})
 root.ondragend()
}
$('add').onclick=()=>edit()
$('help').onclick=()=>$('info').showModal()
$('query').oninput=filter.onchange=render
for(const id of ['list','board'])$(id).onclick=()=>{
 root.classList.toggle('list',id==='list')
 for(const k of ['list','board'])$(k).classList.toggle('selected',id===k)
}
init().catch(()=>{root.textContent='Unable to open your board. Check browser storage and reload.'})
$('logout').onclick=async()=>{
 const r=await fetch('/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})
 if(r.ok){new BroadcastChannel('tracker-session').postMessage('changed');location.reload()}
}
window.onpageshow=e=>{if(e.persisted)location.reload()}

new BroadcastChannel('tracker-session').onmessage=()=>location.reload()
