const DB="farmfusion_secure_v3",OLD="farmfusion_state_v1";
const roles={Admin:{icon:"◆",label:"Administrator"},Staff:{icon:"▣",label:"Staff"},Veterinary:{icon:"✚",label:"Veterinarian"}};
const nav=[["overview","⌂","Overview"],["health","♥","Animal Health"],["inventory","▦","Inventory"],["products","◉","Dairy Products"],["wholesale","⇄","Wholeselling"],["crops","♧","Crop Harvesting"],["sales","৳","Sales, Billing & Expense Tracking"],["weather","☼","Weather Data"],["chat","💬","Common Chat"]];
let db=JSON.parse(localStorage.getItem(DB)||"null")||{users:[],active:null,theme:"light",failed:0,blockedUntil:0,shared:{animals:[],inventory:[],products:[],sales:[],expenses:[],crops:[],chat:[]}};
localStorage.removeItem(OLD);
let page="overview",mode="login",selectedRole="Admin";
let weatherState={loading:true,error:"",lat:null,lon:null,city:"Current location",current:null,forecast:[]};

const animalTypes={
  "Cow":["Holstein Friesian","Jersey","Sahiwal","Red Sindhi","Ayrshire","Guernsey","Local/Deshi"],
  "Buffalo":["Murrah","Nili-Ravi","Surti","Jaffarabadi","Mehsana","Local/Deshi"],
  "Goat":["Black Bengal","Jamunapari","Boer","Saanen","Anglo-Nubian","Beetal","Toggenburg"],
  "Sheep":["Garole","Jal","Merino","Dorper","Suffolk","Local/Deshi"],
  "Chicken":["Sonali","Broiler","Layer","Rhode Island Red","Fayoumi","Cobb","Ross"],
  "Duck":["Khaki Campbell","Indian Runner","Muscovy","Pekin","Jinding","Local/Deshi"],
  "Horse":["Arabian","Thoroughbred","Quarter Horse","Morgan","Local/Deshi"],
  "Rabbit":["New Zealand White","Californian","Flemish Giant","Dutch","Rex"],
  "Pig":["Large White","Landrace","Duroc","Hampshire"],
  "Camel":["Dromedary","Bactrian","Local"],
  "Donkey":["Standard","Miniature","Local"],
  "Turkey":["Broad Breasted White","Bourbon Red","Narragansett","Local"],
  "Pigeon":["Homing","King","Fantail","Local"]
};
const dairyProductCategories=["Milk","Cream","Butter","Ghee","Cheese","Yogurt","Curd","Paneer","Buttermilk","Condensed Milk","Milk Powder","Flavored Milk","Ice Cream","Whey","Khoya/Mawa"];
const inventoryItems=["Veterinary Medicine","Vaccine","Disinfectant","Cleaning Supplies","Milking Equipment","Packaging Materials","Fertilizer","Seeds","Pesticide","Poultry Equipment","Farm Tools","Fuel","Quality Material","Other"];
const inventoryCategories=["Medicine","Vaccines","Veterinary Supplies","Cleaning Supplies","Milking Equipment","Farm Equipment","Packaging","Seeds","Fertilizer","Pesticides","Fuel","Tools","Other"];
const inventoryQualityOptions=["Premium","High","Standard","Low"];
const cropCategories=["Rice","Wheat","Maize/Corn","Jute","Potato","Sugarcane","Mustard","Lentil","Chickpea","Mung Bean","Pulses","Vegetables","Tomato","Potato","Onion","Garlic","Chili","Brinjal/Eggplant","Okra","Cucumber","Pumpkin","Cabbage","Cauliflower","Carrot","Radish","Spinach","Mango","Banana","Papaya","Guava","Pineapple","Other"];
const allFarmTypes=Object.keys(animalTypes);
function ensureShared(){
  if(!db.shared) db.shared={animals:[],inventory:[],products:[],sales:[],expenses:[],crops:[],chat:[]};
  if(!Array.isArray(db.shared.animals))db.shared.animals=[];
  if(!Array.isArray(db.shared.inventory))db.shared.inventory=[];
  if(!Array.isArray(db.shared.products))db.shared.products=[];
  if(!Array.isArray(db.shared.sales))db.shared.sales=[];
  if(!Array.isArray(db.shared.expenses))db.shared.expenses=[];
  if(!Array.isArray(db.shared.crops))db.shared.crops=[];
  if(!Array.isArray(db.shared.chat))db.shared.chat=[];
  // Remove unwanted legacy feed entries from inventory; keep the Quality category.
  db.shared.inventory=db.shared.inventory.filter(x=>{
    const v=((x.name||"")+" "+(x.category||"")).toLowerCase();
    return !/(^|\s)(feed|cattle feed|animal feed|poultry feed|goat feed|dairy feed|fish feed)(\s|$)/.test(v);
  });
  // Migrate legacy per-profile records once.
  if(!db.migratedShared){
    (db.users||[]).forEach(u=>{
      let d=u.data||{};
      ["animals","inventory","products","sales","expenses","crops"].forEach(k=>{
        (d[k]||[]).forEach(x=>{
          if(!db.shared[k].some(y=>JSON.stringify(y)===JSON.stringify(x))){
            db.shared[k].push({...x,ownerId:u.id,ownerName:u.name,ownerRole:u.role});
          }
        });
      });
    });
    db.migratedShared=true;save();
  }
}
function activeUser(){return db.users.find(x=>x.id===db.active)}
function ownData(){
  ensureShared();let u=activeUser();
  let o={};
  ["animals","inventory","products","sales","expenses","crops"].forEach(k=>o[k]=db.shared[k].filter(x=>x.ownerId===u.id));
  return o;
}
function visibleData(){
  ensureShared();let u=activeUser();
  if(u.role==="Admin")return db.shared;
  let d=ownData();
  if(u.role==="Staff"||u.role==="Veterinary")d.animals=db.shared.animals;
  return d;
}
function addShared(k,item){
  ensureShared();let u=activeUser();
  db.shared[k].push({...item,ownerId:u.id,ownerName:u.name,ownerRole:u.role});
  save();
}
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
function save(){localStorage.setItem(DB,JSON.stringify(db))}
function theme(){document.documentElement.dataset.theme=db.theme==="dark"?"dark":""}
function toast(t){let e=document.createElement("div");e.className="toast";e.textContent=t;$("toast").append(e);setTimeout(()=>e.remove(),2500)}
function init(){theme();db.active?app():auth();if(db.pendingToast){let t=db.pendingToast;db.pendingToast="";save();setTimeout(()=>toast(t),150)}}
function auth(){
 document.body.innerHTML=`<div class="auth"><section class="auth-art">
 <div class="auth-brand"><div class="logo">F</div><div><b>FarmFusion</b><span>Smart Agro Dairy Ecosystem</span></div></div>
 <div class="art-copy"><span class="tag">Intelligent farm operations</span><h1>One ecosystem.<br>Every farm decision.</h1><p>Smart dairy, livestock and crop operations in one connected workspace.</p></div>
 <div class="ecosystem"><div class="eco"><b>🐄</b><span>Animal Health</span></div><div class="eco"><b>🥛</b><span>Dairy Operations</span></div><div class="eco"><b>🌾</b><span>Crop Harvesting</span></div><div class="eco"><b>☼</b><span>Live Weather</span></div></div>
 <div class="farm-scene"><div class="farm-sky"></div><div class="farm-hill"></div><div class="farm-hill two"></div><div class="farm-house"><div class="farm-roof"></div><div class="farm-door"></div></div><div class="farm-tree tree1"></div><div class="farm-tree tree2"></div><div class="farm-cow">🐄</div><div class="farm-cow two">🐄</div><div class="farm-bird">🕊️</div><div class="farm-live-label"><i class="farm-live-dot"></i>Farm ecosystem live animation</div></div>
 </section><section class="auth-panel"><div class="auth-controls"><button class="theme-toggle" onclick="toggleTheme()" title="Theme">${db.theme==="dark"?"☀":"☾"}</button></div><div class="auth-box">
 <div class="auth-switch"><button class="${mode==="login"?"active":""}" onclick="setMode('login')">SIGN IN</button><button class="${mode==="register"?"active":""}" onclick="setMode('register')">CREATE PROFILE</button></div>
 <h2>${mode==="login"?"Welcome back":"Create your FarmFusion profile"}</h2><p class="lead">${mode==="login"?"Sign in to your registered actor profile.":"Register your personal actor profile to access FarmFusion."}</p>
 ${mode==="login"?loginForm():registerForm()}</div></section></div>`;
 
}
function rolePicker(){return `<div class="role-select">${Object.entries(roles).map(([r,v])=>`<button type="button" class="role-option ${selectedRole===r?"active":""}" onclick="selectRole('${r}')"><strong>${v.icon}</strong>${v.label}</button>`).join("")}</div>`}
function pass(id,placeholder){return `<div class="password-wrap"><input id="${id}" type="password" placeholder="${placeholder}" required><button type="button" class="eye" onclick="eye('${id}',this)">◉</button></div>`}
function loginForm(){
 let locked=db.blockedUntil>Date.now(), left=locked?Math.ceil((db.blockedUntil-Date.now())/1000):0;
 return `${rolePicker()}${locked?`<div class="lock-note">Please wait <b>${left}s</b> before trying again.</div>`:""}<form onsubmit="login(event)"><div class="field"><label>Username</label><input id="username" autocomplete="username" placeholder="Enter your username" required ${locked?"disabled":""}></div><div class="field"><label>Password</label>${pass("password","Enter your password")}</div><button class="primary-btn" ${locked?"disabled":""}>Secure Sign In</button></form><div class="help-row"><span>FarmFusion account</span><span>Private workspace</span></div>`;
}
function registerForm(){
 return `${rolePicker()}<form onsubmit="register(event)"><div class="form-grid"><div class="field"><label>Full Name</label><input id="rName" required placeholder="Your full name"></div><div class="field"><label>Username</label><input id="rUser" required minlength="4" placeholder="Choose a unique username"></div><div class="field"><label>Contact Number</label><input id="rPhone" required inputmode="tel" placeholder="+880 1XXXXXXXXX"></div><div class="field"><label>Password</label>${pass("rPass","Minimum 6 characters")}</div><div class="field full"><label>Confirm Password</label>${pass("rConfirm","Repeat your password")}</div></div><div id="authError"></div><button class="primary-btn">Create Profile</button></form><div class="help-row"><span>Independent actor profile</span><span>FarmFusion</span></div>`;
}
function setMode(m){mode=m;auth()}
function selectRole(r){selectedRole=r;auth()}
function eye(id,b){let x=$(id);x.type=x.type==="password"?"text":"password";b.textContent=x.type==="password"?"◉":"◎"}
function register(e){
 e.preventDefault();let name=$("rName").value.trim(),u=$("rUser").value.trim(),phone=$("rPhone").value.trim(),p=$("rPass").value,c=$("rConfirm").value;
 let err="";if(!/^\+?[0-9\s-]{8,18}$/.test(phone))err="Enter a valid contact number.";else if(p.length<6)err="Password must contain at least 6 characters.";else if(p!==c)err="Passwords do not match.";else if(db.users.some(x=>x.username.toLowerCase()===u.toLowerCase()))err="This username is already registered.";
 if(err){$("authError").className="error";$("authError").textContent=err;return}
 db.users.push({id:crypto.randomUUID?crypto.randomUUID():Date.now()+u,name,username:u,password:p,phone,role:selectedRole,created:new Date().toISOString(),data:{animals:[],inventory:[],products:[],sales:[],expenses:[],crops:[]}});save();mode="login";toast("Profile created. Please sign in with the same role.");auth()
}
function login(e){
 e.preventDefault();if(db.blockedUntil>Date.now()){auth();return}
 let u=$("username").value.trim(),p=$("password").value,user=db.users.find(x=>x.username===u&&x.role===selectedRole);
 if(!user||user.password!==p){db.failed++;if(db.failed>=8){db.blockedUntil=Date.now()+30000;db.failed=0;save();auth();return}save();$("authError")?.remove();let f=document.createElement("div");f.className="error";f.textContent=`Invalid credentials or role. ${8-db.failed} attempt(s) remaining.`;$("username").parentElement.after(f);return}
 db.failed=0;db.blockedUntil=0;db.active=user.id;db.pendingToast=`Welcome back, ${user.name}!`;save();location.reload()
}
function toggleTheme(){db.theme=db.theme==="dark"?"light":"dark";save();theme();if(!db.active)auth();else app()}
function logout(){let u=activeUser();db.pendingToast=`${u?.name||"User"} logged out successfully.`;db.active=null;save();location.reload()}
function app(){
 let user=db.users.find(x=>x.id===db.active);if(!user){db.active=null;save();return init()}document.body.innerHTML=`<div class="app-shell"><aside class="sidebar" id="side"><div class="brand"><div class="logo">F</div><div><strong>FarmFusion</strong><span>Smart Agro Dairy</span></div></div><div class="profile-card"><div class="avatar">${esc(user.name[0].toUpperCase())}</div><div><b>${esc(user.name)}</b><span>${roles[user.role].label}</span></div><button class="logout" onclick="logout()">↪</button></div><button class="profile-edit" onclick="profileForm()">Edit Profile</button><nav>${allowed(user).map(x=>`<button class="${page===x[0]?"active":""}" onclick="render('${x[0]}')"><span class="nav-icon">${x[1]}</span>${x[2]}</button>`).join("")}</nav><div class="side-foot"><i class="online"></i> Secure farm session active</div></aside><main class="main"><header class="topbar"><div style="display:flex;align-items:center;gap:9px"><button class="mobile" onclick="$('side').classList.toggle('open')">☰</button><div class="crumb"><span>FarmFusion</span><b>/</b><strong id="title">Overview</strong></div></div><div class="top-actions"><button class="top-btn" onclick="render('chat')">💬</button><button class="top-btn" onclick="toggleTheme()">${db.theme==="dark"?"☀":"☾"}</button><span class="date">${new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"})}</span></div></header><section class="content" id="content"></section></main></div><div id="toast"></div><div class="modal" id="modal"><div class="modal-card"><button class="modal-close" onclick="closeModal()">×</button><div id="modalBody"></div></div></div>`;render(page)
}
function allowed(u){
  if(u.role==="Veterinary")return nav.filter(x=>["overview","health","chat"].includes(x[0]));
  if(u.role==="Admin")return nav.filter(x=>x[0]!=="wholesale");
  return nav.filter(x=>!["wholesale","sales"].includes(x[0]));
}
function data(){return visibleData()}
function hero(t,p,a=""){return `<div class="hero"><div><div class="eyebrow">FarmFusion · ${roles[db.users.find(x=>x.id===db.active).role].label}</div><h1>${t}</h1><p>${p}</p></div>${a}</div>`}
function stat(i,l,v,t){return `<div class="stat"><div class="stat-top">${l}<span class="stat-icon">${i}</span></div><h2>${v}</h2><span class="trend">${t}</span></div>`}
function empty(title,text,button){return `<div class="empty"><strong>${title}</strong>${text}${button?`<div style="margin-top:13px">${button}</div>`:""}</div>`}
function render(p){page=p;let u=db.users.find(x=>x.id===db.active),views={overview:viewOverview,health:viewHealth,inventory:viewInventory,products:viewProducts,wholesale:viewWholesale,crops:viewCrops,sales:viewSales,weather:viewWeather,chat:viewChat};if(!allowed(u).some(x=>x[0]===p))page="overview";$("title").textContent=nav.find(x=>x[0]===page)[2];$("content").innerHTML=page==="weather"?viewWeather():views[page]();$("side")?.classList.remove("open");if(page==="weather"&&weatherState.current)$("weatherBox").innerHTML=weatherBox();if(page==="weather"&&!weatherState.current)loadWeather();startAdminLive();startActorLive()}
function viewOverview(){
 let d=data(),u=activeUser(),sales=d.sales||[],rev=sales.reduce((a,x)=>a+(+x.total||0),0),expenses=(d.expenses||[]).reduce((a,x)=>a+(+x.amount||0),0),profit=rev-expenses;
 if(u.role==="Staff")return staffOverview(d,u,rev);
 if(u.role==="Veterinary")return veterinaryOverview(d,u);
 return adminOverview(d,u,rev,expenses,profit);
}
function staffOverview(d,u,rev){
 const products=d.products||[], inventory=d.inventory||[], animals=d.animals||[], crops=d.crops||[];
 const stock=inventory.reduce((n,x)=>n+(+x.stock||0),0), low=inventory.filter(x=>(+x.stock||0)<=(+x.threshold||0)).length;
 return `<section class="actor-hero staff-hero">
   <div class="actor-sky"></div><div class="actor-grid"></div><div class="actor-sun"></div><div class="actor-cloud ac1"></div><div class="actor-cloud ac2"></div>
   <div class="staff-hill h1"></div><div class="staff-hill h2"></div><div class="staff-barn"><i></i><b></b><em></em></div><div class="staff-silo"></div><div class="staff-windmill"><i></i><i></i><i></i><i></i></div>
   <div class="staff-cow sc1">🐄</div><div class="staff-cow sc2">🐄</div><div class="staff-crate">🥛</div><div class="staff-particle sp1"></div><div class="staff-particle sp2"></div><div class="staff-particle sp3"></div><div class="staff-particle sp4"></div>
   <div class="actor-copy"><div class="actor-kicker"><span></span> DAIRY OPERATIONS · LIVE</div><h1>Welcome back,<br><strong>${esc(u.name.split(" ")[0])}</strong></h1><p>Keep dairy production, inventory and farm operations moving with a live operational view.</p><div class="actor-actions"><button class="hero-cta" onclick="quick()">Open Work Center <span>↗</span></button><button class="hero-chat" onclick="render('chat')">Common Chat <span>●</span></button></div><div class="actor-clock"><span>◷</span><b id="actorClock">--:--:--</b><em id="actorDate">--</em></div></div>
   <div class="actor-orbit ao1"></div><div class="actor-orbit ao2"></div><div class="actor-node an-products"><b>🥛</b><span>Dairy Products</span><strong data-actor-count="products">${products.length}</strong></div><div class="actor-node an-stock"><b>▦</b><span>Stock Units</span><strong data-actor-count="stock">${stock}</strong></div><div class="actor-node an-low"><b>⚠</b><span>Low Stock</span><strong data-actor-count="low">${low}</strong></div>
   <div class="actor-signal"><i></i><i></i><i></i><i></i></div>
   <div class="actor-bottom"><div class="actor-kpi"><span class="ak-icon">🥛</span><div><small>Products</small><b data-actor-count="products">${products.length}</b><em>Staff managed</em></div></div><div class="actor-divider"></div><div class="actor-kpi"><span class="ak-icon blue">▦</span><div><small>Inventory</small><b data-actor-count="inventory">${inventory.length}</b><em>${stock} total units</em></div></div><div class="actor-divider"></div><div class="actor-kpi"><span class="ak-icon gold">🌾</span><div><small>Crop Plans</small><b data-actor-count="crops">${crops.length}</b><em>Live workspace</em></div></div><div class="actor-divider"></div><div class="actor-kpi"><span class="ak-icon violet">🐄</span><div><small>Animals</small><b data-actor-count="animals">${animals.length}</b><em>Shared records</em></div></div></div>
 </section><div class="grid actor-panels"><div class="card"><div class="card-head"><h3>Operational pulse</h3><span class="live-chip"><i></i> Live</span></div><div class="pulse-track"><span style="--p:86%"><b>Inventory readiness</b><em>${low?Math.max(35,100-low*12):100}%</em></span><span style="--p:72%"><b>Dairy catalogue</b><em>${products.length?"Active":"Ready"}</em></span><span style="--p:91%"><b>Farm activity</b><em>${animals.length+crops.length} records</em></span></div></div><div class="card"><div class="card-head"><h3>Staff command deck</h3><span>Fast actions</span></div><div class="grid mini-command"><button class="card module" onclick="inventoryForm()"><div class="module-icon">▦</div><h3>Add Stock</h3><p>Update inventory</p></button><button class="card module" onclick="productForm()"><div class="module-icon">🥛</div><h3>Dairy Product</h3><p>Add product</p></button><button class="card module" onclick="cropForm()"><div class="module-icon">🌾</div><h3>Crop Plan</h3><p>Add harvest plan</p></button><button class="card module" onclick="render('chat')"><div class="module-icon">💬</div><h3>Common Chat</h3><p>Talk to the team</p></button></div></div></div>`;
}
function veterinaryOverview(d,u){
 const animals=d.animals||[], healthy=animals.filter(a=>(+a.health||0)>=80).length, watch=animals.filter(a=>(+a.health||0)<80).length, avg=animals.length?Math.round(animals.reduce((n,a)=>n+(+a.health||0),0)/animals.length):0;
 return `<section class="actor-hero vet-hero">
   <div class="vet-sky"></div><div class="vet-grid"></div><div class="vet-moon"></div><div class="vet-cloud vc1"></div><div class="vet-cloud vc2"></div><div class="vet-field"></div><div class="vet-clinic"><span></span><b>＋</b></div><div class="vet-tree vt1"></div><div class="vet-tree vt2"></div><div class="vet-cow vcow1">🐄</div><div class="vet-cow vcow2">🐐</div><div class="vet-pulse-ring vr1"></div><div class="vet-pulse-ring vr2"></div><div class="vet-heart">♥</div><div class="vet-particle vp1"></div><div class="vet-particle vp2"></div><div class="vet-particle vp3"></div>
   <div class="actor-copy"><div class="actor-kicker"><span></span> ANIMAL HEALTH · LIVE</div><h1>Welcome back,<br><strong>${esc(u.name.split(" ")[0])}</strong></h1><p>Monitor the farm's shared animal health records and update health conditions with a focused clinical workspace.</p><div class="actor-actions"><button class="hero-cta" onclick="render('health')">Open Animal Health <span>↗</span></button><button class="hero-chat" onclick="render('chat')">Common Chat <span>●</span></button></div><div class="actor-clock"><span>◷</span><b id="actorClock">--:--:--</b><em id="actorDate">--</em></div></div>
   <div class="vet-monitor"><div class="monitor-head"><span>LIVE HEALTH SIGNAL</span><b>${avg}%</b></div><div class="ecg"><i></i></div><div class="monitor-foot"><span>Healthy ${healthy}</span><span>Review ${watch}</span></div></div>
   <div class="actor-node vn-animals"><b>🐄</b><span>Animals</span><strong data-actor-count="animals">${animals.length}</strong></div><div class="actor-node vn-healthy"><b>♥</b><span>Healthy</span><strong data-actor-count="healthy">${healthy}</strong></div><div class="actor-node vn-review"><b>!</b><span>Review</span><strong data-actor-count="watch">${watch}</strong></div>
   <div class="actor-bottom"><div class="actor-kpi"><span class="ak-icon">🐄</span><div><small>Animals Monitored</small><b data-actor-count="animals">${animals.length}</b><em>Shared records</em></div></div><div class="actor-divider"></div><div class="actor-kpi"><span class="ak-icon blue">♥</span><div><small>Healthy</small><b data-actor-count="healthy">${healthy}</b><em>Health ≥ 80%</em></div></div><div class="actor-divider"></div><div class="actor-kpi"><span class="ak-icon gold">!</span><div><small>Needs Review</small><b data-actor-count="watch">${watch}</b><em>Check conditions</em></div></div><div class="actor-divider"></div><div class="actor-kpi"><span class="ak-icon violet">◉</span><div><small>Average Score</small><b>${avg}%</b><em>Live health pulse</em></div></div></div>
 </section><div class="grid actor-panels"><div class="card health-pulse-card"><div class="card-head"><h3>Clinical pulse</h3><span class="live-chip"><i></i> Monitoring</span></div><div class="clinical-bars"><span><b>Healthy range</b><i style="--w:${animals.length?Math.round(healthy/animals.length*100):0}%"></i><em>${animals.length?Math.round(healthy/animals.length*100):0}%</em></span><span><b>Review queue</b><i style="--w:${animals.length?Math.round(watch/animals.length*100):0}%"></i><em>${animals.length?Math.round(watch/animals.length*100):0}%</em></span></div></div><div class="card"><div class="card-head"><h3>Veterinary command deck</h3><span>Focused tools</span></div><div class="grid mini-command"><button class="card module" onclick="render('health')"><div class="module-icon">♥</div><h3>Animal Health</h3><p>Update condition</p></button><button class="card module" onclick="render('chat')"><div class="module-icon">💬</div><h3>Common Chat</h3><p>Coordinate with team</p></button></div></div></div>`;
}
function adminOverview(d,u,rev,expenses,profit){
 const animals=d.animals.length, products=d.products.length, inventory=d.inventory.length, staff=(db.users||[]).filter(x=>x.role!=="Admin").length;
 return `<section class="admin-hero">
   <div class="hero-glow glow-a"></div><div class="hero-glow glow-b"></div><div class="hero-grid"></div>
   <div class="hero-sun"></div><div class="hero-moon"></div>
   <div class="mountain m-back"></div><div class="mountain m-mid"></div><div class="mountain m-front"></div>
   <div class="hero-cloud c1"></div><div class="hero-cloud c2"></div>
   <div class="hero-barn"><span class="barn-roof"></span><span class="barn-body"></span><span class="barn-door"></span><span class="barn-window w1"></span><span class="barn-window w2"></span></div>
   <div class="hero-windmill"><span class="tower"></span><i></i><i></i><i></i><i></i></div>
   <div class="hero-cow cow-a">🐄</div><div class="hero-cow cow-b">🐄</div>
   <div class="hero-bird bird-a">⌁</div><div class="hero-bird bird-b">⌁</div>
   <div class="hero-firefly f1"></div><div class="hero-firefly f2"></div><div class="hero-firefly f3"></div><div class="hero-firefly f4"></div><div class="hero-firefly f5"></div><div class="hero-firefly f6"></div>
   <div class="crop-row row1"></div><div class="crop-row row2"></div><div class="crop-row row3"></div>
   <div class="hero-copy">
     <div class="hero-kicker"><span class="live-pulse"></span> FARM ECOSYSTEM · LIVE</div>
     <h1>Welcome back,<br><strong>${esc(u.name.split(" ")[0])}</strong></h1>
     <p>Monitor your farm, manage operations and grow your business efficiently.</p>
     <div class="hero-actions"><button class="hero-cta" onclick="quick()">View Farm Overview <span>↗</span></button><button class="hero-chat" onclick="render('chat')">Common Chat <span>●</span></button></div>
     <div class="hero-clock"><span>◷</span><b id="liveClock">--:--:--</b><em id="liveDate">--</em></div>
   </div>
   <div class="hero-orbit orbit-one"></div><div class="hero-orbit orbit-two"></div>
   <div class="metric-node node-animal"><b>🐄</b><span>Animals</span><strong data-live-count="animals">${animals}</strong></div>
   <div class="metric-node node-milk"><b>🥛</b><span>Milk Production</span><strong data-live-value="milk">${Math.max(0,products*18+animals*2)} L</strong></div>
   <div class="metric-node node-crop"><b>🌾</b><span>Crops Grown</span><strong data-live-count="crops">${d.crops.length}</strong></div>
   <div class="signal-line"><i></i><i></i><i></i><i></i><i></i></div>
   <div class="hero-bottom">
     <div class="hero-kpi"><span class="kpi-icon rev">◈</span><div><small>Total Revenue</small><b data-live-money="revenue">${money(rev)}</b><em>↑ 12.5% this month</em></div></div>
     <div class="hero-divider"></div>
     <div class="hero-kpi"><span class="kpi-icon exp">↗</span><div><small>Total Expenses</small><b data-live-money="expenses">${money(expenses)}</b><em class="down">↓ 4.3% this month</em></div></div>
     <div class="hero-divider"></div>
     <div class="hero-kpi"><span class="kpi-icon profit">✦</span><div><small>Net Profit</small><b data-live-money="profit">${money(profit)}</b><em>↑ 18.7% this month</em></div></div>
     <div class="hero-divider"></div>
     <div class="hero-kpi"><span class="kpi-icon staff">♟</span><div><small>Active Staff</small><b data-live-count="staff">${staff}</b><em class="amber">View all staff</em></div></div>
   </div>
 </section>
 <div class="admin-below">
   <div class="card admin-command"><div class="card-head"><div><h3>Command Center</h3><span>Real-time farm operations</span></div><span class="status-chip"><i></i> Live</span></div><div class="command-grid"><button onclick="render('health')"><b>♥</b><strong>Animal Health</strong><small>${animals} records monitored</small></button><button onclick="render('products')"><b>🥛</b><strong>Dairy Operations</strong><small>${products} products active</small></button><button onclick="render('inventory')"><b>▦</b><strong>Inventory</strong><small>${inventory} stock records</small></button><button onclick="render('crops')"><b>🌾</b><strong>Crop Harvesting</strong><small>${d.crops.length} crop plans</small></button></div></div>
   <div class="card admin-feed"><div class="card-head"><div><h3>Live Activity</h3><span>Latest farm entries</span></div><button class="mini" onclick="render('chat')">Open Chat</button></div>${adminActivityPulse()}</div>
 </div>
 <div class="admin-strip"><span>✦ Smart Agro Intelligence</span><i></i><span>Connected ecosystem</span><i></i><span>Data sync active</span></div>`;
}
function adminActivityPulse(){
 let all=[];["animals","inventory","products","sales","expenses","crops"].forEach(k=>(db.shared[k]||[]).slice(-3).forEach(x=>all.push({t:x.time||x.date||Date.now(),label:x.name||x.id||x.item||x.product||x.crop||x.title||"Farm record",owner:x.ownerName||"System",role:x.ownerRole||"Admin"})));
 all.sort((a,b)=>new Date(b.t)-new Date(a.t));all=all.slice(0,4);
 return all.length?`<div class="live-feed">${all.map((x,i)=>`<div class="feed-item"><span class="feed-dot ${i===0?"hot":""}"></span><div><b>${esc(x.label)}</b><small>${esc(x.owner)} · ${esc(x.role)}</small></div><em>${i===0?"just now":"recent"}</em></div>`).join("")}</div>`:`<div class="live-empty"><span>✦</span><b>Waiting for farm activity</b><small>New submissions will appear here in real time.</small></div>`;
}
function startAdminLive(){
 clearInterval(window.__ffAdminLive);if(activeUser()?.role!=="Admin")return;
 const tick=()=>{let n=new Date(),clock=document.getElementById("liveClock"),date=document.getElementById("liveDate");if(clock)clock.textContent=n.toLocaleTimeString("en-GB");if(date)date.textContent=n.toLocaleDateString("en-GB",{weekday:"long",day:"2-digit",month:"short",year:"numeric"});let d=data(),vals={animals:d.animals.length,crops:d.crops.length,staff:(db.users||[]).filter(x=>x.role!=="Admin").length,revenue:(d.sales||[]).reduce((a,x)=>a+(+x.total||0),0),expenses:(d.expenses||[]).reduce((a,x)=>a+(+x.amount||0),0)};vals.profit=vals.revenue-vals.expenses;document.querySelectorAll("[data-live-count]").forEach(e=>{let k=e.dataset.liveCount;if(vals[k]!=null)e.textContent=vals[k]});document.querySelectorAll("[data-live-money]").forEach(e=>{let k=e.dataset.liveMoney;if(vals[k]!=null)e.textContent=money(vals[k])});let milk=document.querySelector("[data-live-value=milk]");if(milk)milk.textContent=Math.max(0,d.products.length*18+d.animals.length*2)+" L";};tick();window.__ffAdminLive=setInterval(tick,1000);
}
function startActorLive(){
 clearInterval(window.__ffActorLive);
 const u=activeUser();
 if(!u||u.role==="Admin")return;
 const tick=()=>{
   const n=new Date(),clock=$("actorClock"),date=$("actorDate");
   if(clock)clock.textContent=n.toLocaleTimeString("en-GB");
   if(date)date.textContent=n.toLocaleDateString("en-GB",{weekday:"long",day:"2-digit",month:"short",year:"numeric"});
   const d=data(),animals=d.animals||[],vals={animals:animals.length,products:(d.products||[]).length,inventory:(d.inventory||[]).length,crops:(d.crops||[]).length,stock:(d.inventory||[]).reduce((n,x)=>n+(+x.stock||0),0),low:(d.inventory||[]).filter(x=>(+x.stock||0)<=(+x.threshold||0)).length,healthy:animals.filter(a=>(+a.health||0)>=80).length,watch:animals.filter(a=>(+a.health||0)<80).length};
   document.querySelectorAll("[data-actor-count]").forEach(e=>{const k=e.dataset.actorCount;if(vals[k]!=null)e.textContent=vals[k]});
 };
 tick();window.__ffActorLive=setInterval(tick,1000);
}
function adminSubmissionSummary(){
 let users=db.users||[],shared=db.shared;
 return `<div class="activity">${users.map(u=>{let count=["animals","inventory","products","sales","expenses","crops"].reduce((n,k)=>n+shared[k].filter(x=>x.ownerId===u.id).length,0);return `<div class="activity-item"><div class="activity-dot">${roles[u.role].icon}</div><div><b>${esc(u.name)} · ${roles[u.role].label}</b><span>${count} submitted record(s)</span></div></div>`}).join("")}</div>`;
}
function adminLatestEntries(){
 let all=[];["animals","inventory","products","sales","expenses","crops"].forEach(k=>db.shared[k].forEach(x=>all.push({type:k,owner:x.ownerName||"Unknown",role:x.ownerRole||"",label:x.name||x.id||x.product||x.item||x.crop||x.title||"Record"})));
 all=all.slice(-8).reverse();
 return all.length?`<div class="table-wrap"><table class="table"><thead><tr><th>Module</th><th>Entry</th><th>Submitted by</th><th>Actor</th></tr></thead><tbody>${all.map(x=>`<tr><td>${esc(x.type)}</td><td><b>${esc(x.label)}</b></td><td>${esc(x.owner)}</td><td><span class="badge blue">${esc(x.role)}</span></td></tr>`).join("")}</tbody></table></div>`:empty("No entries yet","Staff and Veterinary submissions will appear here automatically.");
}
function money(n){return "৳"+Number(n||0).toLocaleString("en-BD")}
function viewHealth(){
 let d=data(),u=activeUser();
 let action=u.role==="Admin"?`<button class="btn" onclick="animalForm()">＋ Add Animal</button>`:"";
 return hero("Animal Health Monitoring",u.role==="Admin"?"Add or remove animal records across the farm.":u.role==="Staff"?"View the latest animal health updates submitted by Veterinary users.":"Update health condition only. Animal identity and details cannot be changed.",action)
 +`<div class="grid health">${d.animals.length?d.animals.map((a,i)=>{let edit=u.role==="Veterinary"?`<button class="mini" onclick="editHealth(${i})">Edit Health</button>`:"";let del=u.role==="Admin"?`<button class="mini danger-mini" onclick="removeAnimal(${i})">Remove</button>`:"";return `<div class="card animal"><div class="animal-head"><div class="animal-info"><div class="animal-avatar">${animalEmoji(a.type)}</div><div><b>${esc(a.id)}</b><span>${esc(a.breed)} · ${esc(a.type)}</span></div></div><span class="badge ${a.health>=80?"green":a.health>=60?"yellow":"red"}">${esc(a.status)}</span></div><div class="meter"><i style="width:${a.health}%"></i></div><div class="meta"><span>Health score</span><b>${a.health}%</b></div><div class="meta" style="margin-top:5px"><span>Last update</span><span>${esc(a.last)}</span></div>${u.role==="Admin"?`<div class="meta" style="margin-top:5px"><span>Added by</span><span>${esc(a.ownerName||"Admin")}</span></div>`:""}<div style="margin-top:12px;display:flex;gap:7px"><button class="mini" onclick="healthDetail(${i})">View record</button>${edit}${del}</div></div>`}).join(""):empty("No animal records yet",u.role==="Admin"?"Add an animal record to begin.":"Animal records will appear here when an Admin adds them.",u.role==="Admin"?"<button class='btn' onclick='animalForm()'>Register Animal</button>":"")}</div>`;
}
function animalEmoji(t){return {Cow:"🐄",Buffalo:"🐃",Goat:"🐐",Sheep:"🐑",Chicken:"🐔",Duck:"🦆",Horse:"🐎",Rabbit:"🐇",Pig:"🐖",Camel:"🐪",Donkey:"🫏",Turkey:"🦃",Pigeon:"🕊️"}[t]||"🐾"}
function breedOptions(type,selected=""){return (animalTypes[type]||[]).map(b=>`<option ${b===selected?"selected":""}>${esc(b)}</option>`).join("")}
function viewInventory(){let d=data();return hero("Automated Inventory Management","Manage only the stock entries created inside your profile.",`<button class="btn" onclick="inventoryForm()">＋ Add Stock</button>`)+`<div class="card">${d.inventory.length?`<div class="card-head"><h3>My Inventory</h3><span>${d.inventory.length} record(s)</span></div><div class="table-wrap"><table class="table"><thead><tr><th>Item</th><th>Category</th><th>Quality</th><th>Quantity</th><th>Status</th><th></th></tr></thead><tbody>${d.inventory.map((x,i)=>`<tr><td><b>${esc(x.name)}</b></td><td>${esc(x.category)}</td><td><span class="badge blue">${esc(x.quality||"Standard")}</span></td><td>${x.stock} ${esc(x.unit)}</td><td><span class="badge ${x.stock<=x.threshold?"yellow":"green"}">${x.stock<=x.threshold?"Low Stock":"In Stock"}</span></td><td><button class="mini" onclick="restock(${i})">Restock</button></td></tr>`).join("")}</tbody></table></div>`:empty("Inventory is empty","No preloaded stock is shown.","<button class='btn' onclick='inventoryForm()'>Add First Item</button>")}</div>`}
function viewProducts(){let d=data(),u=activeUser(),canManage=u.role==="Staff";return hero("Dairy Product Management",canManage?"Only Staff can add or remove dairy products.":"Dairy products are managed by Staff.",canManage?`<button class="btn" onclick="productForm()">＋ New Product</button>`:"")+`<div class="grid section-grid">${d.products.length?d.products.map((p,i)=>`<div class="card module"><div class="module-icon">🥛</div><h3>${esc(p.name)}</h3><p>${esc(p.unit)} · ${money(p.price)} per unit · Stock ${p.stock}</p><div style="margin-top:12px"><span class="badge ${p.stock>p.threshold?"green":"yellow"}">${p.stock>p.threshold?"Available":"Low Stock"}</span></div>${canManage?`<div style="margin-top:12px;display:flex;gap:7px"><button class="mini danger-mini" onclick="removeProduct(${i})">Remove</button></div>`:""}</div>`).join(""):empty("No dairy products","Staff can add dairy products from this page.",canManage?"<button class='btn' onclick='productForm()'>Add Product</button>":"")}</div>`}
function viewWholesale(){let d=data();return hero("Dairy Product Wholeselling","Create wholesale orders using products in your own catalogue.",`<button class="btn" onclick="wholesaleForm()">＋ New Order</button>`)+`<div class="card">${d.sales.length?`<div class="card-head"><h3>My Wholesale Orders</h3><span>${d.sales.length} order(s)</span></div><div class="table-wrap"><table class="table"><thead><tr><th>Order</th><th>Retailer</th><th>Product</th><th>Qty</th><th>Total</th><th>Status</th></tr></thead><tbody>${d.sales.map(x=>`<tr><td>${esc(x.invoice)}</td><td>${esc(x.customer)}</td><td>${esc(x.item)}</td><td>${x.qty}</td><td>${money(x.total)}</td><td><span class="badge green">${esc(x.status)}</span></td></tr>`).join("")}</tbody></table></div>`:empty("No wholesale orders","Orders you create will appear here.")}</div>`}
function viewCrops(){let d=data();return hero("Crop Harvesting Management","Plan and track only the crops entered into your profile.",`<button class="btn" onclick="cropForm()">＋ Add Crop</button>`)+`<div class="grid section-grid">${d.crops.length?d.crops.map(c=>`<div class="card module"><div class="module-icon">🌾</div><h3>${esc(c.crop)}</h3><p>${esc(c.area)} · ${esc(c.stage)}</p><div style="margin-top:12px"><span class="badge blue">${esc(c.date)}</span></div></div>`).join(""):empty("No crop records","Add your first crop harvesting plan.","<button class='btn' onclick='cropForm()'>Add Crop</button>")}</div>`}
function viewSales(){if(activeUser()?.role!=="Admin")return empty("Access restricted","Only Admin can access Sales, Billing & Expense Tracking.");let d=data(),rev=d.sales.reduce((a,x)=>a+x.total,0),exp=d.expenses.reduce((a,x)=>a+x.amount,0);return hero("Sales, Billing & Expense Tracking","Track only the transactions and expenses you create.",`<button class="btn" onclick="saleForm()">＋ Create Invoice</button>`)+`<div class="grid stats">${stat("৳","Sales",money(rev),"Recorded")}${stat("✓","Invoices",d.sales.length,"Your records")}${stat("◌","Expenses",money(exp),"Recorded")}${stat("↗","Net",money(rev-exp),"Current position")}</div><div class="card" style="margin-top:14px">${d.sales.length?`<div class="card-head"><h3>Transactions</h3><button class="mini" onclick="expenseForm()">＋ Expense</button></div><div class="table-wrap"><table class="table"><thead><tr><th>Invoice</th><th>Customer</th><th>Product</th><th>Qty</th><th>Total</th><th>Status</th></tr></thead><tbody>${d.sales.map(x=>`<tr><td>${esc(x.invoice)}</td><td>${esc(x.customer)}</td><td>${esc(x.item)}</td><td>${x.qty}</td><td>${money(x.total)}</td><td><span class="badge green">${esc(x.status)}</span></td></tr>`).join("")}</tbody></table></div>`:`${empty("No transactions yet","Create an invoice to start tracking sales.","<button class='btn' onclick='saleForm()'>Create Invoice</button>")}`}</div>`}
function viewWeather(){
 return hero("Real-Time & Forecasted Weather","Live conditions for your current location.",`<button class="btn secondary" onclick="loadWeather(true)">↻ Refresh</button>`)
 +`<div id="weatherBox"><div class="card"><div class="notice">Loading live weather…</div></div></div>`;
}
async function loadWeather(force=false){
 let box=document.getElementById("weatherBox");if(!box)return;
 box.innerHTML=`<div class="card"><div class="notice">Fetching live weather data…</div></div>`;
 try{
   let pos=await new Promise((resolve,reject)=>{
     if(!navigator.geolocation)return reject(new Error("Location permission unavailable"));
     navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:8000,maximumAge:300000});
   });
   weatherState.lat=pos.coords.latitude;weatherState.lon=pos.coords.longitude;
 }catch(e){
   if(weatherState.lat==null){weatherState.lat=23.8103;weatherState.lon=90.4125;weatherState.city="Dhaka, Bangladesh";}
 }
 try{
   let url=`https://api.open-meteo.com/v1/forecast?latitude=${weatherState.lat}&longitude=${weatherState.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,precipitation&hourly=temperature_2m,precipitation_probability,weather_code,wind_speed_10m&forecast_days=3&timezone=auto`;
   let r=await fetch(url);if(!r.ok)throw new Error("Weather API unavailable");let j=await r.json();
   weatherState.current=j.current;weatherState.forecast=j.hourly;
   try{
     let g=await fetch(`https://geocoding-api.open-meteo.com/v1/reverse?latitude=${weatherState.lat}&longitude=${weatherState.lon}&count=1&language=en&format=json`);
     if(g.ok){let gj=await g.json();if(gj.results?.[0])weatherState.city=[gj.results[0].name,gj.results[0].country].filter(Boolean).join(", ");}
   }catch(_){}
   render("weather");
 }catch(e){
   weatherState.error="Live weather could not be loaded right now.";box.innerHTML=`<div class="card"><div class="notice" style="color:var(--danger)">${weatherState.error}</div><button class="btn" onclick="loadWeather(true)">Try Again</button></div>`;
 }
}
function weatherCode(code){
 if(code===0)return["☀️","Clear sky"];if([1,2,3].includes(code))return["⛅","Partly cloudy"];if([45,48].includes(code))return["🌫️","Fog"];if([51,53,55,56,57].includes(code))return["🌦️","Drizzle"];if([61,63,65,66,67].includes(code))return["🌧️","Rain"];if([71,73,75,77].includes(code))return["🌨️","Snow"];if([80,81,82].includes(code))return["🌦️","Rain showers"];if([95,96,99].includes(code))return["⛈️","Thunderstorm"];return["☁️","Cloudy"]}
function weatherBox(){
 if(!weatherState.current)return `<div class="card"><div class="notice">Loading live weather…</div></div>`;
 let c=weatherState.current,w=weatherCode(c.weather_code),h=weatherState.forecast||[],hours=[];
 for(let i=0;i<4;i++){let idx=i*6;if(h[idx])hours.push(h[idx])}
 return `<div class="grid dashboard"><div class="card weather"><div class="card-head"><h3>Live Weather · ${esc(weatherState.city)}</h3><span><i class="weather-live"></i> Real time</span></div><div class="weather-main"><div><div class="temp">${Math.round(c.temperature_2m)}°</div><div class="weather-location"><i class="weather-live"></i>${w[1]} · Feels like ${Math.round(c.apparent_temperature)}°</div></div><div style="font-size:45px">${w[0]}</div></div><div class="weather-row"><div class="day"><b>Humidity</b><span>${c.relative_humidity_2m}%</span><small>Relative</small></div><div class="day"><b>Wind</b><span>${Math.round(c.wind_speed_10m)}</span><small>km/h</small></div><div class="day"><b>Rain</b><span>${c.precipitation} mm</span><small>Current</small></div><div class="day"><b>Updated</b><span>Now</span><small>Live feed</small></div></div></div><div class="card"><div class="card-head"><h3>Farm Advisory</h3><span>Current conditions</span></div><div class="activity"><div class="activity-item"><div class="activity-dot">🌡️</div><div><b>${Math.round(c.temperature_2m)}°C currently</b><span>Feels like ${Math.round(c.apparent_temperature)}°C.</span></div></div><div class="activity-item"><div class="activity-dot">💧</div><div><b>Humidity ${c.relative_humidity_2m}%</b><span>Use current readings for livestock planning.</span></div></div><div class="activity-item"><div class="activity-dot">💨</div><div><b>Wind ${Math.round(c.wind_speed_10m)} km/h</b><span>Live local wind measurement.</span></div></div></div></div></div><div class="card" style="margin-top:14px"><div class="card-head"><h3>Upcoming Forecast</h3><span>Open-Meteo live forecast</span></div><div class="table-wrap"><table class="table"><thead><tr><th>Time</th><th>Condition</th><th>Temp.</th><th>Rain chance</th><th>Wind</th></tr></thead><tbody>${hours.map(x=>{let idx=h.time.indexOf(x.time),ww=weatherCode(x.weather_code);return `<tr><td>${new Date(x.time).toLocaleString([], {weekday:"short",hour:"numeric"})}</td><td>${ww[0]} ${ww[1]}</td><td>${Math.round(x.temperature_2m)}°C</td><td>${x.precipitation_probability}%</td><td>${Math.round(x.wind_speed_10m)} km/h</td></tr>`}).join("")}</tbody></table></div></div>`;
}
function openModal(t,s,b){$("modalBody").innerHTML=`<h2>${t}</h2><div class="sub">${s}</div>${b}`;$("modal").classList.add("show")}
function closeModal(){$("modal").classList.remove("show")}
function form(fields,fn){return `<form onsubmit="${fn}(event);return false"><div class="form-grid">${fields}</div><div class="form-actions"><button type="button" class="btn secondary" onclick="closeModal()">Cancel</button><button class="btn">Save</button></div></form>`}
function animalForm(){
 if(activeUser().role!=="Admin"){toast("Only Admin can add animal records");return}
 openModal("Register Animal","Admin can add a complete animal record.",`<form onsubmit="saveAnimal(event);return false"><div class="form-grid"><div class="field"><label>Animal ID</label><input id="aId" required></div><div class="field"><label>Animal Type</label><select id="aType" onchange="updateBreedSelect()" required>${allFarmTypes.map(t=>`<option>${t}</option>`).join("")}</select></div><div class="field"><label>Breed Category</label><select id="aBreed" required>${breedOptions(allFarmTypes[0])}</select></div><div class="field"><label>Initial Health Score</label><input id="aHealth" type="number" min="0" max="100" value="100" required></div></div><div class="form-actions"><button type="button" class="btn secondary" onclick="closeModal()">Cancel</button><button class="btn">Save Animal</button></div></form>`);
}
function updateBreedSelect(){let t=$("aType")?.value;if($("aBreed"))$("aBreed").innerHTML=breedOptions(t)}
function saveAnimal(e){e.preventDefault();if(activeUser().role!=="Admin"){toast("Only Admin can add animal records");return}let h=+$('aHealth').value;addShared("animals",{id:$('aId').value.trim(),type:$('aType').value,breed:$('aBreed').value,health:h,status:h>=80?"Healthy":h>=60?"Monitor":"Attention",last:new Date().toLocaleString()});closeModal();render("health");toast("Animal record added") }
function editHealth(i){let u=activeUser();if(u.role!=="Veterinary"){toast("Only Veterinarian can edit animal health");return}let a=db.shared.animals[i];if(!a)return;openModal("Update Animal Health","Veterinarian can only change the health condition.",`<form onsubmit="saveHealth(event,'${esc(a.id)}')"><div class="notice"><b>${esc(a.id)}</b> · ${esc(a.type)} · ${esc(a.breed)}</div><div class="field"><label>Health Score</label><input id="editHealthScore" type="number" min="0" max="100" value="${a.health}" required></div><div class="field"><label>Health Condition</label><select id="editHealthStatus"><option ${a.status==="Healthy"?"selected":""}>Healthy</option><option ${a.status==="Monitor"?"selected":""}>Monitor</option><option ${a.status==="Attention"?"selected":""}>Attention</option></select></div><div class="form-actions"><button type="button" class="btn secondary" onclick="closeModal()">Cancel</button><button class="btn">Update Health</button></div></form>`)}
function saveHealth(e,id){e.preventDefault();let a=db.shared.animals.find(x=>x.id===id);if(!a||activeUser().role!=="Veterinary"){toast("Only Veterinarian can edit animal health");return}a.health=+$('editHealthScore').value;a.status=$('editHealthStatus').value;a.last=new Date().toLocaleString();a.updatedBy=activeUser().name;save();closeModal();render("health");toast("Animal health updated") }
function removeAnimal(i){if(activeUser().role!=="Admin"){toast("Only Admin can remove animal records");return}let a=db.shared.animals[i];if(!a)return;if(confirm(`Remove animal ${a.id}?`)){db.shared.animals.splice(i,1);save();render("health");toast("Animal record removed")}}
function inventoryForm(){openModal("Add Inventory","Choose an item, category, and quality from the predefined options.",form(`<div class="field"><label>Item</label><select id="iName" required>${inventoryItems.map(x=>`<option>${esc(x)}</option>`).join("")}</select></div><div class="field"><label>Category</label><select id="iCat" required>${inventoryCategories.map(x=>`<option>${esc(x)}</option>`).join("")}</select></div><div class="field"><label>Quality</label><select id="iQuality" required>${inventoryQualityOptions.map(x=>`<option>${esc(x)}</option>`).join("")}</select></div><div class="field"><label>Quantity</label><input id="iStock" type="number" min="0" required></div><div class="field"><label>Unit</label><input id="iUnit" placeholder="kg / pcs / liter" required></div><div class="field"><label>Low-stock threshold</label><input id="iTh" type="number" min="0" value="10" required></div>` ,"saveInventory"))}
function saveInventory(e){e.preventDefault();addShared("inventory",{name:$("iName").value.trim(),category:$("iCat").value.trim(),quality:$("iQuality").value,stock:+$("iStock").value,unit:$("iUnit").value.trim(),threshold:+$("iTh").value});closeModal();render("inventory");toast("Inventory record added")}
function restock(i){let arr=data().inventory,x=arr[i];if(!x)return;let g=db.shared.inventory.find(y=>y.ownerId===x.ownerId&&y.name===x.name&&y===x);if(!g)g=db.shared.inventory.find(y=>y.ownerId===x.ownerId&&y.name===x.name);if(g){g.stock+=1;save()}render("inventory");toast("Stock updated")}
function productForm(){if(activeUser().role!=="Staff"){toast("Only Staff can add dairy products");return}openModal("New Dairy Product","Only Staff can add dairy products.",form(`<div class="field"><label>Product Name</label><select id="pName" required>${dairyProductCategories.map(x=>`<option>${esc(x)}</option>`).join("")}</select></div><div class="field"><label>Unit</label><input id="pUnit" value="Liter" required></div><div class="field"><label>Price (৳)</label><input id="pPrice" type="number" min="0" value="0" required></div><div class="field"><label>Stock</label><input id="pStock" type="number" min="0" value="0" required></div><div class="field"><label>Low-stock threshold</label><input id="pTh" type="number" min="0" value="10" required></div>` ,"saveProduct"))}
function saveProduct(e){e.preventDefault();if(activeUser().role!=="Staff"){toast("Only Staff can add dairy products");return}let p={name:$('pName').value.trim(),unit:$('pUnit').value.trim(),price:+$('pPrice').value,stock:+$('pStock').value,threshold:+$('pTh').value};addShared("products",p);closeModal();render("products");toast("Dairy product added")}
function removeProduct(i){if(activeUser().role!=="Staff"){toast("Only Staff can remove dairy products");return}let arr=data().products,x=arr[i];if(!x)return;let idx=db.shared.products.findIndex(y=>y===x);if(idx<0)idx=db.shared.products.findIndex(y=>y.ownerId===x.ownerId&&y.name===x.name);if(idx>=0&&confirm(`Remove dairy product ${x.name}?`)){db.shared.products.splice(idx,1);save();render("products");toast("Dairy product removed")}}
function wholesaleForm(){let d=data();if(!d.products.length){toast("Add a dairy product first");return}openModal("New Wholesale Order","Select from your own dairy products.",form(`<div class="field"><label>Retailer</label><input id="wCustomer" required></div><div class="field"><label>Product</label><select id="wProduct">${d.products.map(p=>`<option value="${esc(p.name)}">${esc(p.name)}</option>`).join("")}</select></div><div class="field"><label>Quantity</label><input id="wQty" type="number" min="1" value="1" required></div><div class="field"><label>Status</label><select id="wStatus"><option>Paid</option><option>Pending</option></select></div>`,"saveWholesale"))}
function saveWholesale(e){e.preventDefault();let d=data(),p=d.products.find(x=>x.name==$("wProduct").value),q=+$("wQty").value;addShared("sales",{invoice:"INV-"+Date.now().toString().slice(-6),customer:$("wCustomer").value.trim(),item:p.name,qty:q,total:q*p.price,status:$("wStatus").value});let g=db.shared.products.find(x=>x.ownerId===p.ownerId&&x.name===p.name);if(g)g.stock=Math.max(0,g.stock-q);save();closeModal();render("wholesale");toast("Wholesale order created")}
function cropForm(){openModal("Add Crop","Choose a crop from the predefined categories.",form(`<div class="field"><label>Crop</label><select id="cCrop" required>${cropCategories.map(x=>`<option>${esc(x)}</option>`).join("")}</select></div><div class="field"><label>Area</label><input id="cArea" placeholder="e.g. 2 acre" required></div><div class="field"><label>Stage</label><select id="cStage"><option>Planted</option><option>Growing</option><option>Harvest Ready</option></select></div><div class="field"><label>Planned Harvest Date</label><input id="cDate" type="date" required></div>`,"saveCrop"))}
function saveCrop(e){e.preventDefault();addShared("crops",{crop:$("cCrop").value.trim(),area:$("cArea").value.trim(),stage:$("cStage").value,date:new Date($("cDate").value).toLocaleDateString()});closeModal();render("crops");toast("Crop plan added")}
function saleForm(){if(activeUser()?.role!=="Admin"){toast("Only Admin can create invoices");return}let d=data();if(!d.products.length){toast("Add a dairy product first");return}openModal("Create Invoice","Create a sales record from your own product catalogue.",form(`<div class="field"><label>Customer</label><input id="sCustomer" required></div><div class="field"><label>Product</label><select id="sProduct">${d.products.map(p=>`<option value="${esc(p.name)}">${esc(p.name)}</option>`).join("")}</select></div><div class="field"><label>Quantity</label><input id="sQty" type="number" min="1" value="1" required></div><div class="field"><label>Payment</label><select id="sStatus"><option>Paid</option><option>Pending</option></select></div>`,"saveSale"))}
function saveSale(e){e.preventDefault();if(activeUser()?.role!=="Admin"){toast("Only Admin can create invoices");return}let d=data(),p=d.products.find(x=>x.name==$("sProduct").value),q=+$("sQty").value;addShared("sales",{invoice:"INV-"+Date.now().toString().slice(-6),customer:$("sCustomer").value.trim(),item:p.name,qty:q,total:q*p.price,status:$("sStatus").value});let g=db.shared.products.find(x=>x.ownerId===p.ownerId&&x.name===p.name);if(g)g.stock=Math.max(0,g.stock-q);save();closeModal();render("sales");toast("Invoice created")}
function expenseForm(){if(activeUser()?.role!=="Admin"){toast("Only Admin can add expenses");return}openModal("Add Expense","Record an expense for this profile.",form(`<div class="field"><label>Title</label><input id="eTitle" required></div><div class="field"><label>Category</label><input id="eCat" required></div><div class="field full"><label>Amount (৳)</label><input id="eAmount" type="number" min="0" required></div>`,"saveExpense"))}
function saveExpense(e){e.preventDefault();if(activeUser()?.role!=="Admin"){toast("Only Admin can add expenses");return}addShared("expenses",{title:$("eTitle").value.trim(),category:$("eCat").value.trim(),amount:+$("eAmount").value});closeModal();render("sales");toast("Expense recorded")}
function healthDetail(i){let a=data().animals[i];openModal("Animal Record","Health information entered for this profile.",`<div class="notice"><b>${esc(a.id)}</b> · ${esc(a.type)} · ${esc(a.breed)}</div><div class="grid stats"><div class="stat"><div class="stat-top">Health score</div><h2>${a.health}%</h2><span class="trend">${esc(a.status)}</span></div><div class="stat"><div class="stat-top">Last scan</div><h2 style="font-size:15px">${esc(a.last)}</h2><span class="trend">Manual record</span></div></div>`)}
function profileForm(){
 let u=db.users.find(x=>x.id===db.active);
 openModal("Edit Profile","Update your profile information.",`<form onsubmit="saveProfile(event)"><div class="form-grid"><div class="field"><label>Full Name</label><input id="eName" value="${esc(u.name)}" required></div><div class="field"><label>Username</label><input id="eUser" value="${esc(u.username)}" minlength="4" required></div><div class="field"><label>Contact Number</label><input id="ePhone" value="${esc(u.phone||"")}" inputmode="tel" required></div><div class="field"><label>New Password</label>${pass("ePass","Leave blank to keep current")}</div><div class="field full"><label>Confirm New Password</label>${pass("eConfirm","Required only when changing password")}</div></div><div id="profileError"></div><div class="profile-modal-note">Your actor role cannot be changed from the profile editor.</div><div class="form-actions"><button type="button" class="btn secondary" onclick="closeModal()">Cancel</button><button class="btn">Update Profile</button></div></form>`);
}
function saveProfile(e){
 e.preventDefault();let u=db.users.find(x=>x.id===db.active),name=$("eName").value.trim(),nu=$("eUser").value.trim(),phone=$("ePhone").value.trim(),np=$("ePass").value,cp=$("eConfirm").value;
 let err="";if(!/^\\+?[0-9\\s-]{8,18}$/.test(phone))err="Enter a valid contact number.";else if(db.users.some(x=>x.id!==u.id&&x.username.toLowerCase()===nu.toLowerCase()))err="That username is already in use.";else if(np&&np.length<6)err="New password must contain at least 6 characters.";else if(np!==cp)err="New passwords do not match.";
 if(err){$("profileError").className="error";$("profileError").textContent=err;return}
 u.name=name;u.username=nu;u.phone=phone;if(np)u.password=np;save();closeModal();app();toast("Profile updated successfully");
}
function quick(){let u=db.users.find(x=>x.id===db.active),buttons=[];if(u.role==="Veterinary")buttons=[["♥","Update Health","render('health')"]];else if(u.role==="Staff")buttons=[["♥","Animal Health","render('health')"],["▦","Add Stock","inventoryForm()"],["🥛","Product","productForm()"],["🌾","Crop","cropForm()"]];else buttons=[["♥","Animal","animalForm()"],["▦","Inventory","inventoryForm()"],["৳","Sales, Billing & Expense Tracking","saleForm()"]];buttons.push(["💬","Common Chat","render('chat')"]);openModal("Quick Action","Choose what you want to add.",`<div class="grid section-grid">${buttons.map(b=>`<button class="card module" onclick="closeModal();${b[2]}"><div class="module-icon">${b[0]}</div><h3>${b[1]}</h3><p>Add a new record.</p></button>`).join("")}</div>`)}
function viewChat(){
  ensureShared();
  let msgs=(db.shared.chat||[]).slice(-100),u=activeUser();
  return hero("Common Farm Chat","All Admin, Staff and Veterinary users can communicate in one shared chatbox.",`<button class="btn" onclick="focusChat()">＋ Write Message</button>`)+
  `<div class="card chat-card"><div class="chat-list" id="chatList">${msgs.length?msgs.map(m=>`<div class="chat-msg ${m.ownerId===u.id?"mine":""}"><div class="chat-meta"><b>${esc(m.from)}</b><span>${esc(m.role)}</span><small>${new Date(m.time).toLocaleString()}</small></div><div class="chat-bubble">${esc(m.text)}</div></div>`).join(""):empty("No messages yet","Start the common farm conversation.")}</div><form class="chat-form" onsubmit="sendChat(event);return false"><textarea id="chatText" rows="3" maxlength="500" required placeholder="Write a message to Admin, Staff and Veterinary..."></textarea><button class="btn">Send Message</button></form></div>`;
}
function focusChat(){let el=$("chatText");if(el){el.focus();el.scrollIntoView({behavior:"smooth",block:"center"});}}
function sendChat(e){e.preventDefault();let u=activeUser(),text=$("chatText").value.trim();if(!text)return;ensureShared();db.shared.chat.push({id:Date.now()+Math.random(),from:u.name,role:u.role,ownerId:u.id,text,time:new Date().toISOString()});save();render("chat");toast("Message sent to common chat");}
window.addEventListener("storage",e=>{if(e.key!==DB)return;try{let next=JSON.parse(e.newValue||"null");if(next){db=next;ensureShared();if(activeUser()&&page==="chat")render("chat");}}catch(_){} });
ensureShared();init();

/* =========================================================
   FARMFUSION LIVE UX ENGINE
   Adds motion to every page, action, form and interaction.
   ========================================================= */
(function(){
 const oldRender=window.render;
 const oldOpenModal=window.openModal;
 let particleTimer=null;
 function ensureParticles(){
   if(document.getElementById('liveParticles')) return;
   const layer=document.createElement('div');layer.id='liveParticles';layer.setAttribute('aria-hidden','true');document.body.appendChild(layer);
   const count=window.matchMedia('(max-width:700px)').matches?12:22;
   for(let i=0;i<count;i++){
     const p=document.createElement('span');p.className='live-particle';
     p.style.left=(Math.random()*100)+'%';p.style.top=(80+Math.random()*25)+'%';
     p.style.animationDuration=(8+Math.random()*12)+'s';p.style.animationDelay=(-Math.random()*14)+'s';
     p.style.setProperty('--drift',((Math.random()-.5)*180)+'px');
     p.style.opacity=(.2+Math.random()*.45).toFixed(2);layer.appendChild(p);
   }
 }
 function decorate(){
   ensureParticles();
   const c=document.getElementById('content');if(!c)return;
   c.classList.remove('page-live');void c.offsetWidth;c.classList.add('page-live');
   c.dataset.page=window.page||'overview';
   let orb=c.querySelector('.page-orb');if(!orb){orb=document.createElement('div');orb.className='page-orb';c.prepend(orb)}
   const items=c.querySelectorAll('.card,.stat,.module,.notice,.table-wrap,.weather-card,.chat-msg,.activity-item');
   items.forEach((el,i)=>el.style.setProperty('--i',Math.min(i,18)));
   c.querySelectorAll('.table-wrap,.card,.stat').forEach(el=>el.classList.add('live-sweep'));
   animateNumbers(c);
   initTilt(c);
 }
 function animateNumbers(root){
   root.querySelectorAll('h2').forEach(el=>{
     const raw=el.textContent.trim();
     const m=raw.match(/^([^0-9৳]*)([0-9][0-9,]*(?:\.[0-9]+)?)(.*)$/);
     if(!m||el.dataset.counted)return;
     const target=parseFloat(m[2].replace(/,/g,''));if(!Number.isFinite(target)||target>10000000)return;
     el.dataset.counted='1';const prefix=m[1],suffix=m[3];let start=0,st=performance.now(),dur=750;
     function tick(now){const p=Math.min(1,(now-st)/dur),ease=1-Math.pow(1-p,3),v=target*ease;el.textContent=prefix+(Number.isInteger(target)?Math.round(v).toLocaleString():v.toFixed(1))+suffix;if(p<1)requestAnimationFrame(tick)}
     requestAnimationFrame(tick);
   });
 }
 function initTilt(root){
   root.querySelectorAll('.stat,.module,.weather-card').forEach(el=>{
     if(el.dataset.tiltReady)return;el.dataset.tiltReady='1';
     el.addEventListener('pointermove',e=>{
       if(window.matchMedia('(pointer:coarse)').matches)return;
       const r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
       el.style.transform=`perspective(700px) rotateX(${(-y*2.8).toFixed(2)}deg) rotateY(${(x*3.2).toFixed(2)}deg) translateY(-4px)`;
     });
     el.addEventListener('pointerleave',()=>el.style.transform='');
   });
 }
 window.render=function(p){oldRender(p);setTimeout(decorate,20)};
 window.openModal=function(t,s,b){oldOpenModal(t,s,b);setTimeout(()=>{
   const m=document.getElementById('modal');m?.querySelectorAll('.field,.form-actions,.module,.notice').forEach((el,i)=>{el.style.setProperty('--i',i);el.style.animationDelay=(i*45)+'ms';});
   m?.querySelector('input,select,textarea')?.focus();
 },30)};
 document.addEventListener('click',e=>{
   const btn=e.target.closest('button,.btn,.primary-btn,.top-btn,.module,.role-option');if(!btn)return;
   const r=btn.getBoundingClientRect(),size=Math.max(r.width,r.height)*1.1,sp=document.createElement('span');sp.className='ripple';sp.style.width=sp.style.height=size+'px';sp.style.left=(e.clientX-r.left-size/2)+'px';sp.style.top=(e.clientY-r.top-size/2)+'px';btn.appendChild(sp);setTimeout(()=>sp.remove(),650);
 });
 document.addEventListener('submit',e=>{
   const f=e.target;if(!f||f.dataset.liveForm)return;f.dataset.liveForm='1';
   const submit=f.querySelector('button[type=submit],button:not([type])');if(submit){submit.classList.add('is-processing');const original=submit.innerHTML;submit.innerHTML='<span style="display:inline-flex;align-items:center;gap:7px"><span class="live-loader"></span> Processing…</span>';setTimeout(()=>{if(document.body.contains(submit)){submit.innerHTML=original;submit.classList.remove('is-processing')}},700)}
 });
 const style=document.createElement('style');style.textContent=`
 .live-loader{width:12px;height:12px;border:2px solid #ffffff55;border-top-color:#fff;border-radius:50%;animation:spinLive .65s linear infinite}@keyframes spinLive{to{transform:rotate(360deg)}}
 .is-processing{pointer-events:none;filter:saturate(.85)}
 `;document.head.appendChild(style);
 ensureParticles();
 window.addEventListener('resize',()=>{if(particleTimer)clearTimeout(particleTimer);particleTimer=setTimeout(ensureParticles,200)});
 setTimeout(decorate,50);
})();
