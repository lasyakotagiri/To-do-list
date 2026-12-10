const $ = (id) => document.getElementById(id);
const state = { user: null, date: todayISO(), tasks: [], editingId: null, calendarMonth: new Date(), weekTasks: [], completedOpen: true };
const API = "/api";
const quotes = [
  ['"Great things are done by a series of small things brought together."','Vincent van Gogh'],
  ['"It always seems impossible until it is done."','Nelson Mandela'],
  ['"Start where you are. Use what you have. Do what you can."','Arthur Ashe'],
  ['"How we spend our days is, of course, how we spend our lives."','Annie Dillard']
];
function todayISO(d = new Date()) { const x = new Date(d.getTime() - d.getTimezoneOffset()*60000); return x.toISOString().slice(0,10); }
function dateObj(s) { return new Date(`${s}T12:00:00`); }
function niceDate(s, opts={weekday:"long",month:"long",day:"numeric",year:"numeric"}) { return dateObj(s).toLocaleDateString(undefined, opts); }
function escapeHTML(value="") { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
async function api(path, options={}) {
  const res = await fetch(API+path, { credentials:"same-origin", headers:{ "Content-Type":"application/json", ...(options.headers||{}) }, ...options });
  const data = await res.json().catch(()=>({error:"Unexpected server response."}));
  if (!res.ok) { if (res.status===401) showAuth("login"); throw new Error(data.error || "Something went wrong."); }
  return data;
}
function toast(message, error=false) {
  const el=document.createElement("div"); el.className="toast"+(error?" error":""); el.textContent=message; $("toastRegion").append(el);
  setTimeout(()=>el.remove(),3000);
}
function showAuth(mode="login", message="") {
  $("appView").classList.add("hidden"); $("authView").classList.remove("hidden");
  $("authContent").innerHTML = mode==="signup" ? `
    <h2>Create your Bloom</h2><p class="subtle">A lovely little space to plan your days.</p>
    ${message?`<div class="auth-message">${escapeHTML(message)}</div>`:""}
    <form id="authForm" class="auth-form"><label>Full name<input name="name" required minlength="2" maxlength="60" placeholder="Your name"></label><label>Email address<input name="email" type="email" required placeholder="you@example.com"></label><label>Password<input name="password" type="password" required minlength="8" placeholder="At least 8 characters"></label><label>Confirm password<input name="confirm" type="password" required minlength="8" placeholder="Enter your password again"></label><p id="authError" class="form-error"></p><button class="primary-button" type="submit">Create account</button></form>
    <p class="auth-switch">Already have an account? <a href="#" id="switchAuth">Log in</a></p>` : `
    <h2>Welcome back</h2><p class="subtle">Your next beautiful step is waiting.</p>
    ${message?`<div class="auth-message">${escapeHTML(message)}</div>`:""}
    <form id="authForm" class="auth-form"><label>Email address<input name="email" type="email" required placeholder="you@example.com"></label><label>Password<input name="password" type="password" required placeholder="Your password"></label><p id="authError" class="form-error"></p><button class="primary-button" type="submit">Log in to Bloom</button></form>
    <p class="auth-switch">New to Bloom? <a href="#" id="switchAuth">Create an account</a></p>`;
  $("authForm").addEventListener("submit", handleAuth);
  $("switchAuth").addEventListener("click", e=>{e.preventDefault();showAuth(mode==="signup"?"login":"signup");});
}
async function handleAuth(e) {
  e.preventDefault(); const form=new FormData(e.currentTarget), mode=form.has("name")?"signup":"login";
  const body={email:form.get("email"),password:form.get("password")};
  if(mode==="signup"){body.name=form.get("name");if(body.password!==form.get("confirm")){$("authError").textContent="Your passwords do not match.";return;}}
  const button=e.currentTarget.querySelector("button");button.disabled=true;button.textContent="Please wait…";
  try { const data=await api(`/auth/${mode}`,{method:"POST",body:JSON.stringify(body)});state.user=data.user;await enterApp(); }
  catch(err){$("authError").textContent=err.message;button.disabled=false;button.textContent=mode==="signup"?"Create account":"Log in to Bloom";}
}
async function boot() {
  try { const data=await api("/auth/me");state.user=data.user;await enterApp(); }
  catch(_){showAuth("login");}
}
async function enterApp() {
  $("authView").classList.add("hidden");$("appView").classList.remove("hidden");
  const first=(state.user.name||"Bloom").trim().split(/\s+/)[0];
  $("sideName").textContent=state.user.name;$("avatar").textContent=first[0].toUpperCase();$("profileAvatar").textContent=first[0].toUpperCase();$("profileName").textContent=state.user.name;$("profileEmail").textContent=state.user.email;
  const hour=new Date().getHours();$("greeting").textContent=hour<12?"A FRESH START":hour<17?"A LOVELY AFTERNOON":"WINDING DOWN";
  $("welcomeTitle").textContent=`Good ${hour<12?"morning":hour<17?"afternoon":"evening"}, ${first}!`;
  $("topDate").textContent=niceDate(todayISO(),{weekday:"short",month:"short",day:"numeric",year:"numeric"});
  $("datePill").textContent=niceDate(todayISO(),{month:"short",day:"numeric",year:"numeric"});
  const q=quotes[new Date().getDate()%quotes.length];$("quoteText").textContent=q[0];$("quoteText").nextElementSibling.textContent="— "+q[1];
  bindEvents();await loadTasks();showView("today");
}
function bindEvents() {
  document.querySelectorAll(".nav-link").forEach(b=>b.onclick=()=>showView(b.dataset.view));
  $("addTaskBtn").onclick=()=>openTaskModal();
  $("closeModal").onclick=closeTaskModal;$("cancelTask").onclick=closeTaskModal;
  $("taskModal").onclick=e=>{if(e.target===$("taskModal"))closeTaskModal();};
  $("taskForm").onsubmit=saveTask;
  $("prevDay").onclick=()=>shiftDate(-1);$("nextDay").onclick=()=>shiftDate(1);
  $("todayShortcut").onclick=()=>selectDate(todayISO());
  $("selectedDate").onchange=e=>selectDate(e.target.value);
  ["searchInput","statusFilter","priorityFilter","categoryFilter","sortFilter"].forEach(id=>$(id).addEventListener(id==="searchInput"?"input":"change",renderTasks));
  $("completedToggle").onclick=()=>{state.completedOpen=!state.completedOpen;$("completedTasks").classList.toggle("collapsed",!state.completedOpen);$("completedToggle").querySelector("span").textContent=state.completedOpen?"⌄":"›";};
  $("logoutBtn").onclick=logout;$("profileLogout").onclick=logout;$("profileBtn").onclick=()=>showView("profile");
  $("menuBtn").onclick=()=>$("sidebar").classList.toggle("open");
  $("calPrev").onclick=()=>{state.calendarMonth.setMonth(state.calendarMonth.getMonth()-1);renderCalendar();};
  $("calNext").onclick=()=>{state.calendarMonth.setMonth(state.calendarMonth.getMonth()+1);renderCalendar();};
}
async function logout(){try{await api("/auth/logout",{method:"POST"});}catch(_){}state.user=null;showAuth("login","You have been logged out.");}
function showView(name) {
  ["today","calendar","weekly","profile"].forEach(v=>$(v+"View").classList.toggle("hidden",v!==name));
  document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
  $("sidebar").classList.remove("open");
  if(name==="calendar")renderCalendar();
  if(name==="weekly")loadWeekly();
}
function shiftDate(amount){const d=dateObj(state.date);d.setDate(d.getDate()+amount);selectDate(todayISO(d));}
async function selectDate(date){if(!date)return;state.date=date;$("selectedDate").value=date;$("datePill").textContent=niceDate(date,{month:"short",day:"numeric",year:"numeric"});$("todayShortcut").textContent=date===todayISO()?"Today":niceDate(date,{month:"short",day:"numeric"});$("focus-section");await loadTasks();}
async function loadTasks(){try{const data=await api(`/tasks?date=${state.date}`);state.tasks=data.tasks;renderTasks();renderStats();}catch(e){toast(e.message,true);}}
function filteredTasks() {
  let list=[...state.tasks],q=$("searchInput").value.trim().toLowerCase(),status=$("statusFilter").value,priority=$("priorityFilter").value,category=$("categoryFilter").value,sort=$("sortFilter").value;
  if(q)list=list.filter(t=>(t.title+" "+t.description).toLowerCase().includes(q));
  if(status!=="all")list=list.filter(t=>status==="completed"?t.is_completed:!t.is_completed);
  if(priority!=="all")list=list.filter(t=>t.priority===priority);
  if(category!=="all")list=list.filter(t=>t.category===category);
  if(sort==="priority")list.sort((a,b)=>({High:0,Medium:1,Low:2}[a.priority]-({High:0,Medium:1,Low:2}[b.priority])));
  if(sort==="time")list.sort((a,b)=>(a.due_time||"99:99").localeCompare(b.due_time||"99:99"));
  return list;
}
function taskHTML(t) {
  const done=!!t.is_completed;
  return `<article class="task-card ${done?"completed":""}" data-id="${t.id}">
    <input class="task-check" type="checkbox" aria-label="Mark ${escapeHTML(t.title)} complete" ${done?"checked":""}>
    <div class="task-copy"><p class="task-title">${escapeHTML(t.title)}</p>${t.description?`<div class="task-description">${escapeHTML(t.description)}</div>`:""}
    <div class="task-meta"><span class="chip priority-${t.priority.toLowerCase()}">${t.priority} priority</span><span class="chip">${escapeHTML(t.category)}</span>${t.due_time?`<span class="task-time">◷ ${t.due_time}</span>`:""}</div></div>
    <div class="task-actions"><button data-action="edit" title="Edit task" aria-label="Edit task">✎</button><button data-action="delete" title="Delete task" aria-label="Delete task">×</button></div></article>`;
}
function renderTasks() {
  const list=filteredTasks(),pending=list.filter(t=>!t.is_completed),done=list.filter(t=>t.is_completed);
  $("pendingTasks").innerHTML=pending.length?pending.map(taskHTML).join(""):emptyHTML("Your slate is beautifully clear","Add a task when you're ready for your next little win.");
  $("completedTasks").innerHTML=done.length?done.map(taskHTML).join(""):emptyHTML("No completed tasks just yet","Your finished tasks will bloom here.");
  $("completedSectionCount").textContent=state.tasks.filter(t=>t.is_completed).length;
  $("completedTasks").classList.toggle("collapsed",!state.completedOpen);
  $("pendingTasks").querySelectorAll(".task-card").forEach(bindTaskCard);
  $("completedTasks").querySelectorAll(".task-card").forEach(bindTaskCard);
}
function emptyHTML(title,desc){return `<div class="empty-state"><div class="empty-flower">✿</div><strong>${title}</strong><p>${desc}</p></div>`;}
function bindTaskCard(card) {
  const id=Number(card.dataset.id);
  card.querySelector(".task-check").onchange=async()=>{try{await api(`/tasks/${id}/toggle`,{method:"PATCH"});card.classList.add("just-completed");await loadTasks();}catch(e){toast(e.message,true);}};
  card.querySelectorAll("[data-action]").forEach(btn=>btn.onclick=()=>btn.dataset.action==="edit"?editTask(id):deleteTask(id));
}
function renderStats() {
  const completed=state.tasks.filter(t=>t.is_completed).length,total=state.tasks.length,pending=total-completed,pct=total?Math.round(completed/total*100):0;
  $("totalCount").textContent=total;$("completedCount").textContent=completed;$("pendingCount").textContent=pending;$("progressCount").textContent=pct+"%";$("miniProgress").style.width=pct+"%";
}
function openTaskModal(task=null) {
  state.editingId=task?task.id:null;$("modalTitle").textContent=task?"Edit task":"Add a task";$("saveTaskBtn").textContent=task?"Save changes":"Save task";$("formError").textContent="";
  $("taskTitle").value=task?.title||"";$("taskDescription").value=task?.description||"";$("taskDate").value=task?.task_date||state.date;$("taskTime").value=task?.due_time||"";$("taskPriority").value=task?.priority||"Medium";$("taskCategory").value=task?.category||"Personal";
  $("taskModal").classList.remove("hidden");setTimeout(()=>$("taskTitle").focus(),50);
}
function closeTaskModal(){$("taskModal").classList.add("hidden");state.editingId=null;}
function editTask(id){const task=state.tasks.find(t=>t.id===id);if(task)openTaskModal(task);}
async function saveTask(e) {
  e.preventDefault();const body={title:$("taskTitle").value.trim(),description:$("taskDescription").value.trim(),task_date:$("taskDate").value,due_time:$("taskTime").value,priority:$("taskPriority").value,category:$("taskCategory").value};
  if(!body.title){$("formError").textContent="Please add a task title.";return;}
  const button=$("saveTaskBtn");button.disabled=true;button.textContent="Saving…";
  try{await api(state.editingId?`/tasks/${state.editingId}`:"/tasks",{method:state.editingId?"PUT":"POST",body:JSON.stringify(body)});const newDate=body.task_date;closeTaskModal();await selectDate(newDate);toast(state.editingId?"Task updated":"A new task has been added ✿");}
  catch(err){$("formError").textContent=err.message;}finally{button.disabled=false;button.textContent=state.editingId?"Save changes":"Save task";}
}
async function deleteTask(id){if(!confirm("Delete this task? This cannot be undone."))return;try{await api(`/tasks/${id}`,{method:"DELETE"});await loadTasks();toast("Task deleted.");}catch(e){toast(e.message,true);}}
async function loadRange(start,end){const d=await api(`/tasks/range?start=${start}&end=${end}`);return d.tasks;}
async function renderCalendar() {
  const y=state.calendarMonth.getFullYear(),m=state.calendarMonth.getMonth(),first=new Date(y,m,1),last=new Date(y,m+1,0);
  $("calendarMonth").textContent=first.toLocaleDateString(undefined,{month:"long",year:"numeric"});
  const grid=$("calendarGrid"),names=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];grid.innerHTML=names.map(n=>`<div class="calendar-day-name">${n}</div>`).join("");
  const start=new Date(y,m,1-first.getDay());const end=new Date(y,m,last.getDate()+(6-last.getDay()));
  let tasks=[];try{tasks=await loadRange(todayISO(start),todayISO(end));}catch(e){toast(e.message,true);}
  const byDate={};tasks.forEach(t=>(byDate[t.task_date]??=[]).push(t));
  for(let i=0;i<42;i++){const d=new Date(start);d.setDate(start.getDate()+i);const iso=todayISO(d),dayTasks=byDate[iso]||[],allDone=dayTasks.length&&dayTasks.every(t=>t.is_completed);
    const btn=document.createElement("button");btn.className="calendar-day"+(d.getMonth()!==m?" muted":"")+(iso===state.date?" selected":"")+(iso===todayISO()?" today":"");btn.innerHTML=`${d.getDate()}${dayTasks.length?`<i class="dot ${allDone?"done":""}"></i>`:""}`;btn.onclick=()=>{selectDate(iso);showView("today");};grid.append(btn);}
  const weekStart=new Date();weekStart.setDate(weekStart.getDate()-weekStart.getDay());const weekEnd=new Date(weekStart);weekEnd.setDate(weekEnd.getDate()+6);
  const week=await loadRange(todayISO(weekStart),todayISO(weekEnd));$("weekStrip").innerHTML="";
  for(let i=0;i<7;i++){const d=new Date(weekStart);d.setDate(d.getDate()+i);const iso=todayISO(d),day=week.filter(t=>t.task_date===iso),el=document.createElement("button");el.className="week-day"+(iso===state.date?" selected":"");el.innerHTML=`<small>${d.toLocaleDateString(undefined,{weekday:"short"})}</small><strong>${d.getDate()}</strong><small>${day.filter(t=>t.is_completed).length}/${day.length} done</small>${day.length?'<i class="week-dot"></i>':""}`;el.onclick=()=>{selectDate(iso);showView("today");};$("weekStrip").append(el);}
}
async function loadWeekly() {
  const now=new Date(),start=new Date(now);start.setDate(now.getDate()-now.getDay());const end=new Date(start);end.setDate(start.getDate()+6);
  try{const data=await api(`/stats/weekly?start=${todayISO(start)}&end=${todayISO(end)}`);$("weeklySummary").innerHTML=`<div class="insight-box"><small>Tasks this week</small><strong>${data.total}</strong></div><div class="insight-box"><small>Completed</small><strong>${data.completed}</strong></div><div class="insight-box"><small>Still pending</small><strong>${data.pending}</strong></div><div class="insight-box"><small>Completion rate</small><strong>${data.percentage}%</strong></div>`;
    const map={};data.days.forEach(d=>map[d.task_date]=d);$("weeklyChart").innerHTML="";
    for(let i=0;i<7;i++){const d=new Date(start);d.setDate(start.getDate()+i);const key=todayISO(d),row=map[key],count=row?.completed||0,total=row?.total||0,pct=total?count/Math.max(1,...data.days.map(x=>x.total))*100:0;const col=document.createElement("div");col.className="bar-column";col.innerHTML=`<div class="bar-track"><div class="bar-fill" style="height:${pct}%"></div></div><strong>${count}</strong><small>${d.toLocaleDateString(undefined,{weekday:"short"})}</small>`;$("weeklyChart").append(col);}
  }catch(e){toast(e.message,true);}
}
boot();
