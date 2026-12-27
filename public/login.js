const $=id=>document.getElementById(id)
let register=false
function visibility(show){
 $('password').type=show?'text':'password'
 $('confirmPassword').type=$('password').type
 $('eye').setAttribute('aria-label',(show?'Hide':'Show')+(register?' both passwords':' password'))
 $('slash').style.display=show?'block':'none'
}
$('eye').onclick=()=>visibility($('password').type==='password')
$('mode').onclick=()=>{
 register=!register
 $('confirmation').hidden=!register
 $('confirmPassword').disabled=!register
 $('confirmPassword').value=''
 visibility(false)
 $('password').value=''
 $('password').autocomplete=register?'new-password':'current-password'
 $('password').placeholder=register?'At least 8 characters':'Enter your password'
 $('message').textContent=''
 $('submit').textContent=register?'Create account':'Sign in'
 $('mode').textContent=register?'Sign in':'Create account'
 $('prompt').textContent=register?'Already have an account?':'New here?'
 document.querySelector('h1').textContent=register?'Create account':'Welcome back'
 $('intro').textContent=register?'Choose a username and password.':'Sign in to My Daily Tracker.'
 $('username').focus()
}
async function send(path,data){
 $('message').textContent=''
 $('submit').disabled=true
 try{
  const res=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  if(res.ok){new BroadcastChannel('tracker-session').postMessage('changed');return location.replace('/')}
  $('message').textContent=await res.json()||'Unable to sign in. Please try again.'
 }catch{$('message').textContent='Connection failed. Please try again.'}
 finally{$('submit').disabled=false}
}
document.querySelector('form').onsubmit=e=>{
 e.preventDefault()
 const data={username:$('username').value,password:$('password').value}
 if(register){
  data.confirmPassword=$('confirmPassword').value
  if(data.confirmPassword!==data.password){
   $('message').textContent='Passwords do not match. Please retype your password.'
   $('confirmPassword').select()
   return
  }
 }
 send(register?'/register':'/login',data)
}
$('fallback').onclick=()=>{$('message').textContent='Google sign-in is not configured yet. Use a username and password.'}
fetch('/config').then(r=>r.json()).then(client_id=>{
 if(!client_id)return
 $('fallback').onclick=()=>{$('message').textContent='Google sign-in is unavailable. Check your connection.'}
 const script=document.createElement('script')
 script.src='https://accounts.google.com/gsi/client'
 script.onload=()=>{
  window.google.accounts.id.initialize({client_id,callback:({credential})=>send('/google',{credential})})
  $('googleBox').replaceChildren()
  window.google.accounts.id.renderButton($('googleBox'),{text:'continue_with',size:'large',width:$('googleBox').clientWidth})
 }
 document.head.append(script)
})


