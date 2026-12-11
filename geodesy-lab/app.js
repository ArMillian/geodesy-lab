(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const slides = window.GeoContent;
  const deck = byId('deck'), scene = byId('scene'), stage = byId('stage'), panel = byId('panel');
  const dialog = byId('dialog');
  const glyph = {
    grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    motion:'<path d="m2 15 4-5 4 4 5-9M13 18l4-6 3 2 2-4"/>',
    expand:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
    arrow:'<path d="M3 12h17m-6-6 6 6-6 6"/>', left:'<path d="m14 5-7 7 7 7"/>',right:'<path d="m9 5 7 7-7 7"/>',
    book:'<path d="M12 5c-3-2-6-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V4c-4-1-7-1-10 1v14"/>',
    notes:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h5"/>',
    close:'<path d="m5 5 14 14M19 5 5 19"/>'
  };
  document.querySelectorAll('i[data-i]').forEach(icon => {
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+glyph[icon.dataset.i]+'</svg>';
    icon.setAttribute('aria-hidden','true');
  });
  let active = 0, cleanup, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  try { const saved=localStorage.getItem('geodesy-motion'); if(saved!==null) reduced=saved==='reduced'; } catch {}
  const ordinal = n => String(n).padStart(2,'0');
  let entrances=[];
  function motionState(){
    document.body.classList.toggle('motion-off',reduced);
    byId('motion').setAttribute('aria-pressed',String(reduced));
    byId('motion').title = reduced ? 'Միացնել շարժումները' : 'Նվազեցնել շարժումը';
    byId('motion').setAttribute('aria-label',byId('motion').title);
  }
  function present(num, force=false) {
    if(num<1||num>9||(num===active&&!force)) return;
    entrances.forEach(animation=>animation.cancel());
    entrances=[];
    const prev=active;
    if(cleanup) cleanup();
    cleanup=null;
    stage.replaceChildren(); panel.replaceChildren();
    stage.className=''; panel.className=''; scene.className='';
    stage.removeAttribute('style'); panel.removeAttribute('style');
    panel.scrollTop=0; deck.dataset.slide=num; active=num;
    const data=slides[num-1];
    byId('chapter').textContent=data.section;
    byId('slide-title').textContent=data.title;
    if(num===1) byId('slide-title').innerHTML='<span>Ժամանակակից </span><span>գեոդեզիա</span>';
    byId('summary').textContent=data.summary;
    byId('current').textContent=ordinal(num);
    byId('prev').disabled=num===1; byId('next').disabled=num===9;
    Array.from(byId('progress').children).forEach((b,i)=>{
      b.classList.toggle('done',i+1<num);
      if(i+1===num)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
    });
    try {
      cleanup=window.GeoSlides[num]({scene,stage,panel,get reduced(){return reduced;}});
    } catch(e) {
      console.error(e);
      stage.replaceChildren();
      const fallback=document.createElement('div');fallback.className='fallback';
      fallback.textContent='Տեսարանը բեռնել չհաջողվեց։ '+data.notes;
      stage.append(fallback);
    }
    if(!reduced && (num!==prev)) {
      const direction=num<prev?-1:1;
      const enter=(node,from,duration,delay=0)=>{
        entrances.push(node.animate([from,{opacity:1,translate:'0 0'}],
          {duration,delay,easing:'cubic-bezier(.2,.72,.2,1)',fill:'backwards'}));
      };
      enter(byId('slide-title'),{opacity:.08,translate:'0 6px'},num===1?700:360);
      enter(byId('summary'),{opacity:.18,translate:'0 4px'},310,35);
      if(prev&&num!==1){
        enter(stage,{opacity:.32},310);
        enter(panel,{opacity:.35,translate:direction*5+'px 0'},300,35);
      }
    }
    if(matchMedia('(max-width:700px) and (orientation:portrait)').matches)window.scrollTo(0,0);
    if(location.hash!=='#'+num){try{history.replaceState(null,'','#'+num);}catch{}}
  }
  function openDialog(kind){
    const data=slides[active-1], body=byId('dialog-content');
    body.replaceChildren();
    byId('dialog-title').textContent={contents:'Բովանդակություն',sources:'Օգտագործված գրականություն',notes:'Ներկայացնողի նշումներ'}[kind];
    if(kind==='contents'){
      const list=document.createElement('div');list.className='index-list';
      slides.forEach((item,i)=>{
        const b=document.createElement('button'), n=document.createElement('b');
        n.textContent=ordinal(i+1);b.append(n,document.createTextNode(item.title));
        if(i+1===active)b.setAttribute('aria-current','step');
        b.onclick=()=>{dialog.close();present(i+1)};list.append(b);
      });body.append(list);
    }else if(kind==='notes'){
      const label=document.createElement('strong'); label.textContent=ordinal(active)+' · '+data.title;
      const note=document.createElement('p');note.textContent=data.notes;body.append(label,note);
    }else{
      const list=document.createElement('ul'), course=document.createElement('li');
      course.textContent='«Ինժեներական գեոդեզիա» առարկայի դասախոսություններ։ '+data.lecture;list.append(course);
      data.refs.forEach(([label,url])=>{
        const li=document.createElement('li'),a=document.createElement('a');a.href=url;a.textContent=label;a.target='_blank';a.rel='noopener noreferrer';li.append(a);list.append(li);
      });body.append(list);
      const pagination=document.createElement('small');
      pagination.textContent='Էջերը նշված են ըստ դասախոսությունների տեղական PDF պատճենի (59 էջ)։';
      body.append(pagination);
    }
    dialog.showModal();
  }
  slides.forEach((s,i)=>{
    const b=document.createElement('button');b.setAttribute('aria-label',ordinal(i+1)+' · '+s.title);b.title=b.getAttribute('aria-label');
    b.onclick=()=>present(i+1);byId('progress').append(b);
  });
  ['contents','notes','sources'].forEach(key=>byId(key).onclick=()=>openDialog(key));
  byId('close').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}};
  byId('prev').onclick=()=>present(active-1);byId('next').onclick=()=>present(active+1);
  byId('start').onclick=()=>present(2);byId('home').onclick=()=>present(1);
  byId('motion').onclick=()=>{reduced=!reduced;try{localStorage.setItem('geodesy-motion',reduced?'reduced':'full')}catch{}motionState();present(active,true);};
  byId('fullscreen').onclick=async()=>{try{if(document.fullscreenElement) await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{byId('fullscreen').title='Օգտագործեք դիտարկչի լիաէկրան ռեժիմը (F11)';}};
  document.addEventListener('fullscreenchange',()=>{const t=document.fullscreenElement?'Դուրս գալ լիաէկրան ռեժիմից':'Լիաէկրան դիտում';byId('fullscreen').title=t;byId('fullscreen').setAttribute('aria-label',t);});
  document.addEventListener('keydown',e=>{
    if(dialog.open||e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.target.closest('input,select,textarea,[contenteditable=true]'))return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();present(active+(e.key==='ArrowRight'?1:-1));}
    else if(e.code==='KeyN')openDialog('notes');else if(e.code==='KeyM')openDialog('contents');
  });
  let wheelSum=0,lastWheel=0,wheelLocked=false;
  window.addEventListener('wheel',e=>{
    if(e.ctrlKey||dialog.open||e.target.closest('#stage,#panel,dialog')||matchMedia('(pointer:coarse)').matches)return;
    e.preventDefault();const now=performance.now();if(now-lastWheel>220){wheelSum=0;wheelLocked=false;}lastWheel=now;
    if(wheelLocked)return;wheelSum+=e.deltaY*(e.deltaMode===1?16:1);
    if(Math.abs(wheelSum)>45){wheelLocked=true;present(active+Math.sign(wheelSum));}
  },{passive:false});
  let touch=null;
  scene.addEventListener('touchstart',e=>{touch=null;if(e.touches.length!==1||e.target.closest('#stage,#panel,button'))return;touch=[e.touches[0].clientX,e.touches[0].clientY];},{passive:true});
  scene.addEventListener('touchend',e=>{if(!touch||!e.changedTouches.length)return;const dx=e.changedTouches[0].clientX-touch[0],dy=e.changedTouches[0].clientY-touch[1];if(Math.abs(dx)>65&&Math.abs(dx)>2*Math.abs(dy))present(active-Math.sign(dx));touch=null;},{passive:true});
  function initial(){const n=Number(location.hash.slice(1));return Number.isInteger(n)&&n>=1&&n<=9?n:1;}
  window.addEventListener('hashchange',()=>present(initial()));
  motionState();present(initial());
})();
