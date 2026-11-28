/* Shared dashboard helpers. Page files only define PAGES and call start(). */
const $=s=>document.querySelector(s);
const esc=x=>String(x??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const sb=(typeof SUPABASE_URL!=='undefined'&&SUPABASE_URL)?supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY):null;
const fmt=d=>d?new Date(d).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'}):'-';
const dur=s=>Math.floor((s||0)/60)+':'+String((s||0)%60).padStart(2,'0');
const stat=(n,l)=>`<div class="stat"><b>${n}</b><span>${l}</span></div>`;
const tag=s=>`<span class="tag ${esc(s)}">${esc(s)}</span>`;
function toast(t,bad){const e=document.createElement('div');e.className='toast'+(bad?' bad':'');e.textContent=t;document.body.appendChild(e);setTimeout(()=>e.remove(),3200)}
function modal(h){let d=$('#dlg');if(!d){d=document.createElement('dialog');d.id='dlg';document.body.appendChild(d)}d.innerHTML=h+'<button class="btn dark" onclick="this.closest(\'dialog\').close()">Close</button>';d.showModal()}
let CALLS=[];
function callsTable(rows,biz){CALLS=rows;if(!rows.length)return '<div class="box empty"><b>No calls yet</b>Calls will appear here with a transcript and a short summary.</div>';
 return `<div class="box"><table><thead><tr><th>When</th>${biz?'<th>Business</th>':''}<th>Caller</th><th>Status</th><th>Length</th><th>Summary</th></tr></thead><tbody>${rows.map((r,i)=>`<tr class="clk" data-call="${i}"><td class="nw">${fmt(r.created_at)}</td>${biz?`<td>${esc(r.clients?.business_name)}</td>`:''}<td>${esc(r.caller_number||'-')}</td><td>${tag(r.call_status||'-')}</td><td class="nw">${dur(r.duration_sec)}</td><td>${esc((r.summary||'').slice(0,70))}</td></tr>`).join('')}</tbody></table></div>`}
document.addEventListener('click',e=>{const r=e.target.closest('[data-call]');if(!r)return;const c=CALLS[r.dataset.call];
 modal(`<h2>Call details</h2><p class="sub">${fmt(c.created_at)} · ${esc(c.caller_number||'unknown')} · ${dur(c.duration_sec)}${c.is_demo?' · demo':''}</p><h3>Summary</h3><p>${esc(c.summary||'No summary')}</p><h3>Transcript</h3><pre>${esc(c.transcript||'No transcript')}</pre>`)});
let refresh=()=>{};
async function start({role,PAGES}){
 if(!sb){document.body.innerHTML='<p style="padding:40px">Supabase is not connected. Add your keys in config.js.</p>';return}
 const bounce=()=>location.replace('login.html#'+(role==='admin'?'admin':'login'));
 const {data:{session}}=await sb.auth.getSession();if(!session)return bounce();
 if(role==='admin'){const {data:p}=await sb.from('profiles').select('role').eq('id',session.user.id).maybeSingle();if(!p||p.role!=='admin'){await sb.auth.signOut();return bounce()}}
 else{const {data:c}=await sb.from('clients').select('*').maybeSingle();if(!c||c.status!=='approved'){await sb.auth.signOut();return bounce()}window.ME=c}
 $('#nav').innerHTML=Object.entries(PAGES).map(([k,p])=>`<a href="#${k}" data-k="${k}">${p.label}</a>`).join('');
 $('#who').textContent=session.user.email;
 $('#out').onclick=async()=>{await sb.auth.signOut();bounce()};
 const go=async()=>{const h=location.hash.slice(1),k=PAGES[h]?h:Object.keys(PAGES)[0];
  document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.k===k));
  try{$('#main').innerHTML=await PAGES[k].fn();PAGES[k].after&&PAGES[k].after()}catch(e){$('#main').innerHTML='<p class="sub">'+esc(e.message)+'</p>'}};
 refresh=go;addEventListener('hashchange',go);go();
}
