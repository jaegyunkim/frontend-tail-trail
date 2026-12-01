import { errText } from './errors.js?v=0.1.6';
import {api,login} from './auth.js?v=0.1.6';
const form=document.querySelector('#requestForm');
const result=document.querySelector('#result');
const button=document.querySelector('#registerSubmit');
const dialog=document.querySelector('#registrationSuccess');
function showMessage(title,text){document.querySelector('#successTitle').textContent=title;document.querySelector('#successDescription').textContent=text;dialog.showModal();}
const successText='관리자가 확인한 뒤, 신청하신 이메일로 안내해 드릴게요. 조금만 기다려 주세요.'; // 관리자 확인이 필요한 경우(거절 후 재신청·즉시 가입을 끈 경우)
let submitting=false;
// 이메일 중복 확인: 입력을 마치면(칸을 벗어나거나 0.6초 멈추면) 이미 신청·가입했는지 미리 알려 준다
const emailInput=document.querySelector('[name="loginId"]'),dup=document.querySelector('#dupCheck');
let dupBlocked=false,dupTimer=null,dupSeq=0;
function setDup(text,kind){dup.textContent=text;dup.hidden=!text;dup.className='dup-check '+(kind||'');dupBlocked=kind==='block';button.disabled=dupBlocked||submitting;}
async function checkDup(){
 const v=emailInput.value.trim();const seq=++dupSeq;
 if(!v||!emailInput.checkValidity()){setDup('');return;}
 try{
  const r=await api('/v1/auth/register/status?loginId='+encodeURIComponent(v),{noAuth:true});
  if(seq!==dupSeq)return;
  const when=r.requestedDate?r.requestedDate+'에 ':'';
  const reviewed=r.reviewedDate?r.reviewedDate+'에 ':'';
  if(r.status==='pending')setDup('⏳ '+when+'신청하신 이메일이에요. 비밀번호를 정해 가입하면 바로 이용할 수 있어요.','info');
  else if(r.status==='approved')setDup('✅ 승인 완료 · '+(reviewed||when)+'승인된 신청이에요.','block');
  else if(r.status==='registered')setDup('✅ 이미 가입된 이메일이에요.','block');
  else if(r.status==='rejected')setDup('❌ 승인 거부 · '+(reviewed||when)+'신청이 승인되지 않았어요. 내용을 확인하신 뒤 다시 신청하실 수 있어요.','info');
  else if(r.status==='none')setDup('가입할 수 있는 이메일이에요.','ok');
  else setDup('');
 }catch{if(seq===dupSeq)setDup('');} // 확인에 실패해도 신청은 막지 않음(제출 때 서버가 다시 확인)
}
emailInput.addEventListener('input',()=>{clearTimeout(dupTimer);setDup('');dupTimer=setTimeout(checkDup,600);});
emailInput.addEventListener('blur',()=>{clearTimeout(dupTimer);checkDup();});
function feedback(message,error=false){
 result.textContent=message;
 result.hidden=!message;
 result.className='registration-result '+(error?'error':'success');
 result.setAttribute('role',error?'alert':'status');
}
form.addEventListener('submit',async e=>{
 e.preventDefault();
 if(submitting||dupBlocked||!form.reportValidity())return;
 const pw=form.elements.password.value,pw2=form.elements.password2.value;
 if(pw!==pw2){feedback('비밀번호 확인이 같지 않아요. 다시 입력해 주세요.',true);form.elements.password2.focus();return;}
 submitting=true;button.disabled=true;button.textContent='가입하는 중…';form.setAttribute('aria-busy','true');
 feedback('신청 내용을 보내고 있어요. 잠시만 기다려 주세요.');
 try{
  const h=await api('/healthz',{noAuth:true});
  if(h.version==='1.2.1')throw new Error('가입 기능을 준비 중이에요. 관리자가 서버 업데이트를 마치면 신청할 수 있어요.');
  const fields=Object.fromEntries(new FormData(form));fields.consent=fields.consent==='on';delete fields.password2;
  // 이전 서버 호환: 이미 입력한 이메일만 재사용, 별도 연락처 수집 없음.
  if(['1.3.0','1.3.1'].includes(h.version))fields.contact=fields.loginId.slice(0,100);
  const out=await api('/v1/auth/register',{method:'POST',noAuth:true,body:JSON.stringify(fields)});
  if(out.ok!==true)throw new Error(out.message||'접수 결과를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.');
  // 즉시 가입: 방금 정한 비밀번호로 바로 로그인해 앱으로. 로그인만 실패하면(오늘 이용 인원 마감 등) 가입은 됐으니 로그인 화면으로 안내
  if(out.joined){
   feedback('가입이 끝났어요. 로그인하는 중이에요…');
   try{await login(fields.loginId.trim().toLowerCase(),fields.password);location.replace('index.html');return;}
   catch(le){const t='가입은 끝났어요. 로그인은 하지 못했어요: '+errText(le);feedback(t,true);showMessage('가입이 끝났어요',t+'\n로그인 화면에서 다시 로그인해 주세요.');form.reset();return;}
  }
  const date=out.requestedAt?new Date(new Date(out.requestedAt).getTime()+9*3600000).toISOString().slice(0,10).replaceAll('-','.'):null;
  const what=out.reapplied?'다시 신청이 접수됐어요':'이용 신청이 접수됐어요';
  const title=date?date+'에 '+what:what;
  feedback(title+'. '+successText);
  form.reset();
  showMessage(title,successText);
 }catch(e){
  const known={REGISTRATION_PENDING:'이미 신청하셨어요',ALREADY_REGISTERED:'이미 가입된 이메일이에요',REGISTRATION_REVIEWED:'신청 상태를 확인해 주세요',REGISTRATION_RATE:'잠시 후 다시 신청해 주세요'};
  const title=known[e.code]||'신청이 접수되지 않았어요';
  const text=known[e.code]?errText(e):errText(e)+'\n입력하신 내용은 그대로 두었으니 잠시 후 다시 시도해 주세요.';
  feedback(text,true);
  // 어떤 결과든 안내창으로 알려 준다(작은 글씨만으로는 놓치기 쉬움)
  showMessage(title,text);
 }finally{
  submitting=false;button.disabled=dupBlocked;button.textContent='가입하고 바로 시작하기';form.setAttribute('aria-busy','false');
 }
});

// 입력칸 오른쪽 ⓧ: 값이 있을 때만 보이고, 누르면 지운 뒤 그 칸에 다시 포커스(로그인 화면과 같은 방식)
document.querySelectorAll('input[data-clearable]').forEach(inp=>{const btn=inp.parentElement.querySelector('.clear-btn');if(!btn)return;const sync=()=>{btn.hidden=!inp.value;};['input','change','focus'].forEach(ev=>inp.addEventListener(ev,sync));sync();setTimeout(sync,300);btn.addEventListener('mousedown',e=>e.preventDefault());btn.onclick=e=>{e.preventDefault();inp.value='';inp.dispatchEvent(new Event('input',{bubbles:true}));inp.focus();};});
