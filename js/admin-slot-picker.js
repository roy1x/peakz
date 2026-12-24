(function () {
  App.shell();
  const root = document.getElementById("root");
  let active;

  App.onUser((user) => {
    if (user?.admin && active?.uid === user.uid) return;
    active?.abort();
    active = null;
    if (!user) {
      root.innerHTML = '<div class="empty"><p>سجّل دخولك بحساب الأدمن على كيك.</p><button class="btn primary" type="button">تسجيل الدخول بكيك</button></div>';
      root.querySelector("button").onclick = () => App.login("admin-slot-picker.html");
    } else if (user.admin !== true) {
      root.innerHTML = '<div class="empty">هذه الصفحة متاحة للإدارة فقط</div>';
    } else {
      const controller = new AbortController();
      active = { uid: user.uid, abort: () => controller.abort() };
      start(controller.signal);
    }
  });

  const paths = {
    refresh: "M20 5v5h-5 M4 19v-5h5 M20 10a8.2 8.2 0 0 0-15-3M4 14a8.2 8.2 0 0 0 15 3",
    reset: "M3 4v6h6M3.5 10a9 9 0 1 1 2 8",
    repeat: "M3 3l18 18M17 3l4 4-3 3M21 7H11M3 10c0-1 .6-2 1-2.4M7 21l-4-4 4-4M3 17h10M20 14v-1",
    search:"M17 17l5 5M19 10.8a8.2 8.2 0 1 1-16.4 0 8.2 8.2 0 1 1 16.4 0",
    layers:"M2 7l10-5 10 5-10 5Z M2 12l10 5 10-5M2 17l10 5 10-5",
    plus:"M5 12h14M12 5v14", check:"M4 12l5 5L20 6",down:"M6 9l6 6 6-6",
    zap:"M13 2L4 14h7l-1 8 10-13h-8z",bookmark:"M6 3h12v18l-6-4-6 4z",
    audio:"M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14",
    external:"M14 3h7v7M21 3L11 13M10 5H5a2 2 0 0 0-2 2v12q0 2 2 2h12q2 0 2-2v-5",
    copy:"M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2M16 5V4q0-1-1-1H4Q3 3 3 4v11q0 1 1 1h1",
    dice:"M4 10h8q2 0 2 2v8q0 2-2 2H4q-2 0-2-2v-8q0-2 2-2ZM7 7l5-5q1.5-1.5 3 0l7 7q1 1 0 2l-5 5M13.5 7h.1M18 10h.1M5.2 13.2h.1M8 16h.1M10.8 18.8h.1",
    close:"M5 5l14 14M5 19L19 5"
  };
  const icon = id => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[id]+'"/></svg>';
  const format = n => n.toLocaleString("en-US");
  const node = (tag,cl,text) => {
    const el=document.createElement(tag);el.className=cl;
    if(text!=null) el.textContent=text;
    return el;
  };
  function random(n) {
    const x=new Uint32Array(1), end=2**32-2**32%n;
    do crypto.getRandomValues(x); while(x[0]>=end);
    return x[0]%n;
  }

  function start(signal) {
    const storageKey = "pk-picker-20:"+active.uid;
    const pref = {};
    try { Object.assign(pref,JSON.parse(localStorage.getItem(storageKey)||"{}")); } catch {}
    const save = () => {try{localStorage.setItem(storageKey,JSON.stringify(pref));return true;}catch{return false;}};
    root.innerHTML=App.adminNav("admin-slot-picker.html");
    root.append(document.getElementById("slot-picker").content.cloneNode(true));
    const $=id=>root.querySelector("#slot-"+id);
    root.querySelectorAll("[data-icon]").forEach(x=>x.innerHTML=icon(x.dataset.icon));
    const draw=$("draw"),stage=$("stage"),refresh=$("refresh"),menu=$("menu"),toggle=$("toggle"),search=$("search");
    let games=[],companies=[],pool=[],available=[],history=[],last=null;
    let drawing=false,busy=false,all=true,used=new Set(),selected=new Set(),timer,poll;
    const sounds=new Audio("slot-pack.mp3");
    sounds.preload="auto";sounds.volume=.55;
    const on=id=>$(id).getAttribute("aria-checked")==="true";
    const timeout=(fn,n)=>setTimeout(()=>{if(!signal.aborted)fn();},n);
    signal.addEventListener("abort",()=>{clearTimeout(timer);clearTimeout(poll);sounds.pause();},{once:true});
    function toast(message) {
      if(signal.aborted)return;
      clearTimeout(timer);$("toast").textContent=message;$("toast").hidden=false;
      timer=timeout(()=>$("toast").hidden=true,2100);
    }
    async function copy(game,btn){
      if(!game)return;
      try{await navigator.clipboard.writeText(game.name);}
      catch{
        const tmp=node("textarea","pk-clipboard");
        tmp.value=game.name;tmp.readOnly=true;root.append(tmp);tmp.focus();tmp.select();
        let ok=false;try{ok=document.execCommand("copy");}catch{}
        tmp.remove();btn.focus({preventScroll:true});
        if(!ok){toast("تعذّر النسخ التلقائي. حدّد الاسم وانسخه يدويًا.");return;}
      }
      btn.classList.add("copied");timeout(()=>btn.classList.remove("copied"),1400);
      toast("تم النسخ");
    }
    $("copy").onclick=()=>copy(last,$("copy"));
    function status(text,err=false){
      $("status").hidden=!text;$("status").textContent=text;$("status").classList.toggle("warn",err);
    }
    function closeMenu(focus=false){
      menu.hidden=true;toggle.setAttribute("aria-expanded","false");if(focus)toggle.focus();
    }
    toggle.onclick=()=>{
      if(!menu.hidden)return closeMenu(true);
      search.value="";providers();menu.hidden=false;toggle.setAttribute("aria-expanded","true");search.focus({preventScroll:true});
    };
    $("apply").onclick=()=>closeMenu(true);
    document.addEventListener("click",e=>{if(!e.target.closest(".pk-choose"))closeMenu();},{signal});
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!menu.hidden)closeMenu(true);},{signal});
    function providers(){
      const list=$("providers"),query=search.value.trim().toLowerCase(),frag=document.createDocumentFragment();
      for(const g of companies.filter(c=>c.name.toLowerCase().includes(query))){
        const label=node("label","pk-choice"),box=node("input",""),name=node("bdi","",g.name);
        name.dir="ltr";box.type="checkbox";box.checked=selected.has(g.id);
        box.onchange=()=>{
          all=false;
          if(box.checked)selected.add(g.id);else selected.delete(g.id);
          if(!selected.size)all=true;
          updatePool(true);
        };
        label.append(box,name,node("small","",format(g.size)));
        frag.append(label);
      }
      if(!frag.childNodes.length)frag.append(node("p","pk-no","لا توجد شركة بهذا الاسم"));
      list.replaceChildren(frag);
    }
    function updatePool(reset){
      pool=games.filter(g=>all||selected.has(g.provider));
      available=on("unique")?pool.filter(g=>!used.has(g.id)):pool;
      const subset=companies.filter(c=>selected.has(c.id));
      $("selected").textContent=all||subset.length===companies.length?"كل الشركات":
        subset.length===1?subset[0].name:subset.length===2?"شركتان":format(subset.length)+" شركات";
      toggle.title=all?"كل الشركات":subset.map(c=>c.name).join(" · ");
      $("filter-count").textContent=format(pool.length)+" سلوت";
      $("progress").hidden=!on("unique")||pool.length===available.length;
      $("remaining").textContent=format(available.length)+" متبقية";
      if(reset&&!drawing)clearResult();
      $("count").textContent=available.length?"السحب من "+format(available.length)+" سلوت على Stake":
        pool.length?"تم سحب كل الألعاب المحددة. أعد ضبط السحب للبدء من جديد.":"اختر شركة واحدة على الأقل";
      $("count").hidden=!!last&&!!available.length;
      controls();
    }
    function controls(){
      draw.disabled=stage.disabled=drawing||!available.length;
      refresh.disabled=drawing||busy;
      toggle.disabled=drawing||!games.length;
      $("save").disabled=drawing||!pool.length;
      for(const id of ["reset","instant","unique"]) $(id).disabled=drawing;
      $("presets").querySelectorAll("button").forEach(b=>b.disabled=drawing);
    }
    for(const id of ["instant","unique","sound"]){
      const item=$(id);
      if(typeof pref[id]==="boolean")item.setAttribute("aria-checked",String(pref[id]));
      item.onclick=()=>{
        pref[id]=!on(id);item.setAttribute("aria-checked",String(pref[id]));save();
        if(id==="sound"&&!pref.sound)sounds.pause();
        if(id==="unique")updatePool();
      };
    }
    search.oninput=providers;
    $("all").onclick=()=>{all=false;selected=new Set(companies.map(c=>c.id));providers();updatePool(true);};
    $("clear").onclick=()=>{all=true;selected.clear();search.value="";providers();updatePool(true);};
    $("reset").onclick=()=>{used.clear();updatePool(true);toast("عادت كل الألعاب إلى السحب");};
    if(!Array.isArray(pref.groups))pref.groups=[];
    function presets(){
      $("presets").replaceChildren(...pref.groups.map((group,i)=>{
        const chip=node("span","pk-chip"),pick=node("button","",group.name),remove=node("button","");
        remove.innerHTML=icon("close");remove.setAttribute("aria-label","حذف مجموعة "+group.name);
        remove.onclick=()=>{pref.groups.splice(i,1);save();presets();};
        pick.onclick=()=>{
          selected=new Set(group.ids.filter(key=>companies.some(c=>c.id===key)));all=!selected.size;
          providers();updatePool(true);toast("تم اختيار "+group.name);
        };
        chip.append(pick,remove);return chip;
      }));
    }
    $("save").onclick=()=>{
      $("summary").textContent=toggle.title;
      $("group-name").value="";$("modal").showModal();
    };
    $("cancel").onclick=()=>$("modal").close();
    $("modal").querySelector("form").onsubmit=e=>{
      e.preventDefault();const name=$("group-name").value.trim();
      if(!name)return;
      pref.groups=pref.groups.filter(g=>g.name!==name);
      pref.groups.push({name,ids:all?[]:[...selected]});
      $("modal").close();presets();toast(save()?"تم حفظ المجموعة":"تم الحفظ لهذه الجلسة فقط");
    };
    function apply(data){
      const counts=new Map();
      games=data.slots;
      for(const g of games){
        if(!counts.has(g.provider))counts.set(g.provider,{id:g.provider,name:g.publisher,size:0});
        counts.get(g.provider).size++;
      }
      companies=[...counts.values()].sort((a,b)=>b.size-a.size||a.name.localeCompare(b.name));
      $("total").textContent=format(games.length);$("companies").textContent=companies.length;
      $("date").textContent=data.fetchedAt?"آخر فحص "+new Intl.DateTimeFormat("ar-EG-u-nu-latn",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}).format(data.fetchedAt):"تحديث يومي";
      $("date").title="موعد الفحص اليومي 05:00 UTC";
      providers();updatePool();presets();controls();
    }
    async function load(method="GET",follow=false){
      if(busy)return;
      clearTimeout(poll);
      closeMenu();busy=true;controls();
      refresh.classList.add("working");refresh.querySelector("span").textContent="جارٍ الفحص…";
      status(method==="POST"?"جارٍ فحص الكتالوج كاملًا…":"");
      try{
        const token=await App.auth.currentUser.getIdToken();
        const res=await fetch(App.C.slotCatalogUrl+"/slots",{method,signal,cache:"no-store",headers:{Authorization:"Bearer "+token}});
        const d=await res.json();
        if(signal.aborted)return;
        if(res.status===403){games=[];available=[];root.innerHTML='<div class="empty">هذه الصفحة متاحة للإدارة فقط</div>';active?.abort();return;}
        if(d.error==="cooldown"&&games.length)return toast("جرّب التحديث بعد دقيقة من آخر فحص");
        if(d.error==="in_progress"||(d.updating&&follow)){status("الفحص يعمل حاليًا…");poll=timeout(()=>load("GET",true),4500);return;}
        if(!res.ok||!Array.isArray(d.slots)||d.total!==d.slots.length||d.total<2133||new Set(d.slots.map(x=>x.provider)).size!==20)throw Error("Incomplete");
        apply(d);
        const report=d.report;
        if(report?.queued){
          status("جارٍ استكمال التحقق من الألعاب الجديدة…");
          clearTimeout(poll);poll=timeout(()=>load("GET",true),20000);
        }else if(report?.outstanding||report?.missing){
          status([report.missing?"تم الاحتفاظ بـ "+format(report.missing)+" لعبة غاب رابطها عن آخر فحص.":"",
            report.outstanding?format(report.outstanding)+" رابطًا بانتظار اكتمال البيانات.":""].filter(Boolean).join(" "),true);
        }else if(method==="POST"||follow)toast(report?.added?"تمت إضافة "+format(report.added)+" ألعاب":"اكتمل الفحص، لا توجد ألعاب جديدة");
      }catch(err){
        if(!signal.aborted)status(games.length?"تعذّر إكمال الفحص. السحب متاح من آخر نسخة محفوظة.":"تعذّر تحميل الكتالوج. اضغط «حدّث الآن» للمحاولة مجددًا.",true);
      }finally{
        if(!signal.aborted){
          busy=false;refresh.classList.remove("working");refresh.querySelector("span").textContent="حدّث الآن";controls();
          if(games.length)$("status").hidden=!$("status").textContent||$("status").textContent==="جارٍ فحص الكتالوج كاملًا…";
        }
      }
    }
    refresh.onclick=()=>load("POST");
    const pack=$("pack"),deck=$("deck"),backdrop=stage.querySelector(".pk-backdrop");
    const sparks=stage.querySelector(".pk-sparks");
    for(let i=0;i<28;i++){
      const fleck=node("i","");
      fleck.style.cssText="--a:"+i*360/28+"deg;--d:"+(105+(i*71)%132)+"px;--t:"+((i*43)%140)+"ms";
      sparks.append(fleck);
    }
    stage.onpointermove=e=>{
      if(!drawing&&!last&&e.pointerType!=="touch"){
        const b=stage.getBoundingClientRect();
        pack.style.setProperty("--yaw",(e.clientX-b.left-b.width/2)*18/b.width+"deg");
        pack.style.setProperty("--tilt",(b.height/2-e.clientY+b.top)*15/b.height+"deg");
      }
    };
    stage.onpointerleave=()=>{pack.style.removeProperty("--yaw");pack.style.removeProperty("--tilt");};
    function clearResult(){
      last=null;$("result").hidden=$("link").hidden=true;
      $("count").hidden=false;deck.replaceChildren();stage.classList.remove("revealed","rolling","tearing","skip");
      stage.setAttribute("aria-label","فتح الباكيت");
      backdrop.replaceChildren();draw.querySelector("span").textContent="اسحب سلوت";
      $("desk").classList.remove("done");
    }
    function addPick(game){
      history.unshift(game);history=history.slice(0,6);
      $("history").hidden=false;
      $("picks").replaceChildren(...history.map(g=>{
        const b=node("button","pk-rec"),pic=node("img",""),txt=node("span","");
        pic.alt="";pic.referrerPolicy="no-referrer";pic.src=g.image;pic.onerror=()=>pic.hidden=true;
        b.type="button";b.title="نسخ "+g.name;b.dir="ltr";
        txt.append(node("strong","",g.name),node("small","",g.publisher));
        b.append(pic,txt);b.insertAdjacentHTML("beforeend",icon("copy"));
        b.onclick=()=>copy(g,b);
        return b;
      }));
    }
    function makeCard(game){
      const card=node("span","pk-card");
      const img=node("img",""),title=node("bdi","pk-fallback",game.name),bg=node("span","pk-blur");
      title.dir="ltr";img.alt="";img.referrerPolicy="no-referrer";
      img.onload=()=>{
        card.classList.add("loaded");
        const ratio=img.naturalWidth/img.naturalHeight;
        if(ratio>1.1)card.classList.add("landscape");
        else if(ratio>.84)card.classList.add("square");
        bg.append(img.cloneNode());
      };
      img.onerror=()=>img.hidden=true;
      img.src=game.image;
      card.append(bg,title,img);
      return card;
    }
    const wait=n=>new Promise(resolve=>setTimeout(resolve,n));
    async function openPack(){
      if(drawing||!available.length||signal.aborted)return;
      drawing=true;closeMenu();controls();
      const winner=available[random(available.length)];
      const instant=on("instant");
      clearResult();
      stage.onpointerleave();
      const face=makeCard(winner);
      if(!instant){
        if(on("sound")){sounds.currentTime=0;sounds.play().catch(()=>{});}
        const rest=available.filter(slot=>slot.id!==winner.id),flips=[];
        while(rest.length&&flips.length<9){
          const [g]=rest.splice(random(rest.length),1);
          flips.push(makeCard(g));
        }
        draw.querySelector("span").textContent="جارٍ السحب…";
        const edge=stage.getBoundingClientRect();
        if(edge.top<52||edge.bottom>innerHeight-52)stage.scrollIntoView({block:"center",behavior:"smooth"});
        stage.classList.add("tearing");
        await wait(680);if(signal.aborted)return;
        stage.classList.add("rolling");
        const stack=node("span","pk-stack");
        deck.append(stack);
        const steps=[138,140,148,167,193,220,277,352,501].slice(9-flips.length);
        for(let i=0;i<flips.length;i++){
          const card=flips[i];
          deck.append(card);
          const dir=i%2===0?-1:1;
          const anim=card.animate([
            {transform:'translateY(10px) rotate('+dir*4+'deg) scale(.91)',opacity:0},
            {transform:'translateY(0px) rotate('+dir*2.8+'deg) scale(.995)',opacity:1,offset:.22},
            {transform:'translateY(0) rotate('+dir*2+'deg)',opacity:1,offset:.55},
            {transform:'translate('+dir*96+'%,-19%) rotate('+dir*23+'deg) scale(.97)',opacity:0}
          ],{duration:steps[i]+110,easing:"ease-in-out",fill:"both"});
          anim.onfinish=()=>card.remove();
          await wait(steps[i]);if(signal.aborted)return;
        }
        await wait(80);if(signal.aborted)return;
      }
      stage.classList.remove("tearing","rolling");
      deck.replaceChildren(face);
      const showBG=()=>{if(deck.contains(face))backdrop.replaceChildren(face.querySelector(":scope > img").cloneNode());};
      const image=face.querySelector(":scope > img");
      if(image.complete&&image.naturalWidth)showBG();else image.addEventListener("load",showBG,{once:true});
      stage.classList.toggle("skip",instant);stage.classList.add("revealed");
      $("desk").classList.add("done");
      last=winner;used.add(winner.id);addPick(winner);
      $("name").textContent=winner.name;$("company").textContent=winner.publisher;
      $("link").href="https://stake.com/casino/games/"+encodeURIComponent(winner.id);
      $("result").hidden=$("link").hidden=false;
      stage.setAttribute("aria-label","سحب مرة أخرى");
      draw.querySelector("span").textContent="سحب مرة أخرى";
      drawing=false;updatePool(false);
      requestAnimationFrame(()=>{
        if(signal.aborted||last!==winner||drawing)return;
        const card=stage.getBoundingClientRect();
        if(card.bottom<=0||card.top>=innerHeight)return;
        const bottom=$("desk").getBoundingClientRect().bottom;
        const margin=matchMedia("(max-width:820px)").matches?103:12;
        const delta=bottom+margin-innerHeight;
        if(delta>0)window.scrollBy({top:delta,behavior:instant?"instant":"smooth"});
      });
    }
    draw.onclick=stage.onclick=openPack;
    load();
  }
})();
