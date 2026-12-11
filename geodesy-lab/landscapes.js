/* Landscape, geodetic surface and construction-site laboratories. World up is +Y. */
(() => {
  'use strict';
  const T = window.THREE;
  const slides = window.GeoSlides = window.GeoSlides || {};
  const rad = Math.PI / 180;
  const vec = (x,y,z) => new T.Vector3(x,y,z);
  const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
  function element(tag, cls, parent, text) {
    const el = document.createElement(tag);
    el.className = cls;
    if (text !== undefined) el.textContent = text;
    parent.append(el);
    return el;
  }
  function button(parent, text, click, cls = 'ls-button') {
    const b = element('button',cls,parent,text);
    b.type = 'button';
    b.onclick = click;
    return b;
  }
  function choice(parent, labels, selected, change, cls = 'ls-choices') {
    const row = element('div',cls,parent);
    const bs = labels.map((l,i) => button(row,l,() => {
      bs.forEach((b,k) => b.setAttribute('aria-pressed',String(i===k)));
      change(i);
    }));
    bs.forEach((b,i) => b.setAttribute('aria-pressed',String(i===selected)));
    return row;
  }
  function dispose(obj) {
    const geometries = new Set(), materials = new Set(), maps = new Set();
    obj.traverse(a => {
      if (a.geometry) geometries.add(a.geometry);
      for (const m of [].concat(a.material || [])) {
        materials.add(m);
        for (const val of Object.values(m)) if (val && val.isTexture) maps.add(val);
      }
    });
    for (const x of [...geometries,...materials,...maps]) x.dispose();
  }
  function view(stage, reduced, spec) {
    const root=element('div','ls-viewport',stage);
    const cv=element('canvas','ls-canvas',root);
    let renderer;
    try {
      const gl = cv.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'}) ||
        cv.getContext('webgl',{alpha:true,antialias:true});
      if(gl) renderer=new T.WebGLRenderer({canvas:cv,context:gl,alpha:true,antialias:true});
    } catch (_) { /* The diagrams and explanations also support software-only browsers. */ }
    const fallback=element('div','ls-fallback',root);
    fallback.hidden=!!renderer;
    if (!renderer) cv.hidden=true;
    if(!T || !renderer) {
      element('span','soft-mode',root,'Պարզեցված պատկերում');
      return {root, fallback, noGL:true, cleanup() {root.remove();}};
    }
    const world = new T.Scene(), camera = new T.PerspectiveCamera(spec.fov||35,1,.05,250);
    const target = vec(...(spec.target || [0,0,0]));
    const orbit={az:spec.az||0,el:spec.el||0,dist:spec.dist||6};
    const goal={...orbit};
    const base={...orbit};
    const v = {root,cv,renderer,world,camera,orbit,goal,base,target,reduced,fallback,aspect:1,frame:null,resize:null};
    renderer.setClearColor(0,0);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.13;
    const hemi=new T.HemisphereLight(0xe6f4f8,0x41534f,1.95);
    const key = new T.DirectionalLight(0xffe3bf,3.2);
    key.position.set(-3,7,5);
    const rim = new T.DirectionalLight(0xa1dce4,2.2);
    rim.position.set(5,3,-4);
    world.add(hemi,key,rim);
    let ratio=Math.min(window.devicePixelRatio||1,1.65), animation, last=0, average=16, count=0;
    function resize() {
      const w=Math.max(1,root.clientWidth),h=Math.max(1,root.clientHeight);
      v.aspect=camera.aspect=w/h;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w,h,false);
      camera.updateProjectionMatrix();
      if(v.resize)v.resize(w,h);
    }
    const ro = new ResizeObserver(resize); ro.observe(root); resize();
    function update(time) {
      animation=requestAnimationFrame(update);
      if(document.hidden) {last=0;return;}
      const delta=last?Math.min(80,time-last):16;
      last=time;
      if(++count<200 && count>18) {
        average=average*.94+delta*.06;
        if(count%45===0 && average>32 && ratio>.8) {ratio=Math.max(.8,ratio*.78);resize();}
      }
      const alpha=reduced?1:1-Math.exp(-delta/64);
      for(const k of ['az','el','dist']) orbit[k]+=(goal[k]-orbit[k])*alpha;
      const flat=Math.cos(orbit.el)*orbit.dist;
      camera.position.set(target.x+Math.sin(orbit.az)*flat,target.y+Math.sin(orbit.el)*orbit.dist,target.z+Math.cos(orbit.az)*flat);
      camera.lookAt(target);
      if(v.frame)v.frame(time,delta);
      renderer.render(world,camera);
    }
    const points=new Map(); let pinch=0;
    function spread() {const [a,b]=[...points.values()];return Math.hypot(a.x-b.x,a.y-b.y);}
    if(spec.interactive) {
      cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);points.set(e.pointerId,{x:e.clientX,y:e.clientY});if(points.size===2)pinch=spread();};
      cv.onpointermove=e=>{
        if(!points.has(e.pointerId))return;
        const before=points.get(e.pointerId);
        points.set(e.pointerId,{x:e.clientX,y:e.clientY});
        if(points.size>1) {
          const d=spread();if(d>0&&pinch>0)goal.dist=clamp(goal.dist*pinch/d,base.dist*.55,base.dist*1.6);
          pinch=d;
        } else {
          goal.az-=(e.clientX-before.x)*.008;
          goal.el=clamp(goal.el+(e.clientY-before.y)*.007,spec.minEl??-1.35,1.35);
        }
      };
      cv.onlostpointercapture=e=>{points.delete(e.pointerId);};
      cv.onpointerup=cv.onpointercancel=e=>{points.delete(e.pointerId);};
      cv.addEventListener('wheel',e=>{
        e.preventDefault();e.stopPropagation();
        goal.dist=clamp(goal.dist*Math.exp(clamp(e.deltaY,-200,200)*.0016),base.dist*.55,base.dist*1.6);
      },{passive:false});
      const tools=element('div','ls-view-tools',root);
      const settings=[['−','Հեռացնել',()=>goal.dist=clamp(goal.dist*1.2,base.dist*.55,base.dist*1.6)],
        ['+','Մոտեցնել',()=>goal.dist=clamp(goal.dist/1.2,base.dist*.55,base.dist*1.6)],
        ['↺','Վերականգնել սկզբնական տեսքը',()=>Object.assign(goal,base)]];
      for(const [icon,label,fn] of settings){const b=button(tools,icon,fn,'ls-tool');b.title=label;b.setAttribute('aria-label',label);}
    }
    v.cleanup=()=>{cancelAnimationFrame(animation);ro.disconnect();dispose(world);renderer.dispose();renderer.forceContextLoss();root.remove();};
    animation=requestAnimationFrame(update);
    return v;
  }
  function material(color,opts={}) {return new T.MeshStandardMaterial({color,roughness:.7,metalness:.13,...opts});}
  function mesh(group,geometry,mat,x=0,y=0,z=0) {
    const result=new T.Mesh(geometry,mat);result.position.set(x,y,z);group.add(result);return result;
  }
  function box(group,x,y,z,w,h,d,mat) {return mesh(group,new T.BoxGeometry(w,h,d),mat,x,y,z);}
  function line(group,points,color,alpha=1) {
    const m=new T.LineBasicMaterial({color,transparent:alpha<1,opacity:alpha,depthWrite:false});
    const l=new T.Line(new T.BufferGeometry().setFromPoints(points),m);group.add(l);return l;
  }
  function segments(group,points,color,alpha=1) {
    const m=new T.LineBasicMaterial({color,transparent:alpha<1,opacity:alpha,depthWrite:false});
    const obj=new T.LineSegments(new T.BufferGeometry().setFromPoints(points),m);group.add(obj);return obj;
  }
  function marker(group,p,color,r=.065) {return mesh(group,new T.SphereGeometry(r,12,8),new T.MeshBasicMaterial({color}),p.x,p.y,p.z);}
  function label(group,text,p,size=.38,color='#d8efe5') {
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=72;
    const c=canvas.getContext('2d');c.font='500 32px "Segoe UI", Arial, sans-serif';
    const w=c.measureText(text).width+24;
    c.fillStyle='rgba(4,17,23,.88)';c.fillRect((512-w)/2,0,w,60);
    c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(text,256,30);
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
    const s=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
    s.position.copy(p);s.scale.set(size*512/72,size,1);group.add(s);return s;
  }
  function instrument(group,type,pos,height,angle=0) {
    if(!window.GeoInstrumentModel)return;
    const obj=window.GeoInstrumentModel(type);
    if(!obj)return;
    const bounds=new T.Box3().setFromObject(obj),sz=bounds.getSize(vec(0,0,0)),center=bounds.getCenter(vec(0,0,0));
    const scale=height/Math.max(.1,sz.y);
    obj.scale.multiplyScalar(scale);
    const base=new T.Group();base.add(obj);
    obj.position.sub(vec(center.x,bounds.min.y,center.z).multiplyScalar(scale));
    base.position.copy(pos);base.rotation.y=angle;group.add(base);return base;
  }
  function ground(x,z) {
    return .72*Math.sin(x*.38+z*.12)+.48*Math.cos(z*.49-x*.18)+.20*Math.sin(x*.82+z*.62);
  }
  function terrain(group,width,depth,n,height,opts={}) {
    const geo=new T.PlaneGeometry(width,depth,n,n);geo.rotateX(-Math.PI/2);
    const pos=geo.attributes.position, colors=[],color=new T.Color();
    for(let i=0;i<pos.count;i++) {
      const x=pos.getX(i),z=pos.getZ(i),h=height(x,z);pos.setY(i,h);
      const shade=clamp(.50+h*.14+.045*Math.sin(x*39+z*81),.12,.85);
      color.set(opts.low||0x1e4545).lerp(new T.Color(opts.high||0xa4b6a1),shade);
      colors.push(color.r,color.g,color.b);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
    const surface=mesh(group,geo,material(0xffffff,{vertexColors:true,flatShading:opts.flat||false,
      transparent:!!opts.translucent,opacity:opts.translucent||1,depthWrite:!opts.translucent,side:T.DoubleSide}));
    const idx=geo.index.array,lines=[];
    const step=opts.step||.25;
    for(let i=0;i<idx.length;i+=3){
      const a=[idx[i],idx[i+1],idx[i+2]], y=a.map(j=>pos.getY(j));
      for(let v=Math.ceil(Math.min(...y)/step)*step;v<=Math.max(...y);v+=step){
        const hits=[];
        for(let k=0;k<3;k++){const q=(k+1)%3;if((y[k]<v)===(y[q]<v))continue;
          const t=(v-y[k])/(y[q]-y[k]);
          hits.push(vec(pos.getX(a[k])+(pos.getX(a[q])-pos.getX(a[k]))*t,v+.012,pos.getZ(a[k])+(pos.getZ(a[q])-pos.getZ(a[k]))*t));}
        if(hits.length===2)lines.push(...hits);
      }
    }
    segments(group,lines,opts.line||0x85c9c1,opts.alpha||.48);
    return surface;
  }
  slides[1]=({stage,panel,reduced})=>{
    stage.classList.add('ls-hero');
    const v=view(stage,reduced,{dist:10.6,el:.03,fov:32});
    const t0=performance.now();let skip=reduced;
    const skipButton=button(panel,'Բաց թողնել ներածությունը',()=>{skip=true;skipButton.hidden=true;},'ls-skip');
    skipButton.hidden=!!reduced;
    if(v.noGL){v.fallback.textContent='Լեռնային տեղանքի ուսումնական պատկեր';skipButton.hidden=true;return ()=>{v.cleanup();stage.classList.remove('ls-hero');};}
    const survey=new T.Group();v.world.add(survey);
    instrument(survey,'station',vec(0,-3.65,.35),5.65,-.57);
    const relief=new T.Group();v.world.add(relief);
    relief.position.set(0,-3.05,-3.5);
    const h=(x,z)=>.58*ground(x,z)+.7*Math.exp(-Math.pow((x+z*.25-4)/3.7,2))+.14*Math.sin(z*1.4+x*.53);
    const surface=terrain(relief,29,12,72,h,{low:0x0b2228,high:0x2c4845,line:0x81ccc1,alpha:.53,step:.09,translucent:.54});
    const p=surface.geometry.attributes.position, clouds=[];
    for(let i=0;i<p.count;i+=3)clouds.push(p.getX(i),p.getY(i)+.03,p.getZ(i));
    const particleGeo=new T.BufferGeometry();particleGeo.setAttribute('position',new T.Float32BufferAttribute(clouds,3));
    const dots=new T.Points(particleGeo,new T.PointsMaterial({color:0x94d5c4,size:.02,transparent:true,opacity:.64,depthWrite:false}));
    relief.add(dots);
    const ray=line(v.world,[vec(0,0,0),vec(1,1,1)],0xacede3,.65);
    const spot=marker(v.world,vec(0,0,0),0xaef5dc,.038);
    const grid=new T.GridHelper(30,36,0x5b928b,0x436764);grid.position.y=-3.5;
    grid.material.transparent=true;grid.material.opacity=.2;v.world.add(grid);
    v.frame=(time)=>{
      const phase=skip?1:clamp((time-t0)/5100,0,1);
      if(phase===1)skipButton.hidden=true;
      const ease=1-(1-phase)**3, offset=Math.tan(v.camera.fov*rad/2)*v.orbit.dist*v.aspect;
      survey.position.x=offset*(v.aspect>1.3?.52:.39)+.65*(1-ease);
      survey.rotation.y=-.13*(1-ease);
      relief.rotation.y=-.04+.045*ease;
      particleGeo.setDrawRange(0,Math.floor(clouds.length/3*(.16+.84*ease)));
      const z=-2.1, x=offset*(-.37+.77*ease);
      const end=vec(x,h(x,z),z).applyMatrix4(relief.matrixWorld);
      spot.position.copy(end);
      const start=vec(survey.position.x-.22,1.13,.5);
      const pts=ray.geometry.attributes.position;
      pts.setXYZ(0,start.x,start.y,start.z);pts.setXYZ(1,end.x,end.y,end.z);pts.needsUpdate=true;ray.frustumCulled=false;
      ray.material.opacity=.25+.38*(1-phase);
      v.camera.position.z+=.78*(1-ease);v.camera.lookAt(v.target);
    };
    return ()=>{v.cleanup();stage.classList.remove('ls-hero');};
  };
  const earthSurfaces=[
    ['Երկրի ֆիզիկական մակերևույթ','Լեռները, հովիտներն ու հարթավայրերը կազմում են Երկրի ցամաքային մակերևույթը։ Հանույթի ժամանակ որոշում ենք այդ մակերևույթի կետերի դիրքը։'],
    ['Գեոիդ','Գեոիդը Երկրի ծանրության դաշտի հավասարապոտենցիալ մակերևույթ է, որն առավել մոտ է ծովի միջին մակարդակին և մտովի շարունակվում է մայրցամաքների տակ։'],
    ['Ռեֆերենց էլիպսոիդ','Հաշվարկների համար ընդունված պտտման էլիպսոիդի նկատմամբ որոշում ենք գեոդեզիական լայնությունը, երկայնությունը և էլիպսոիդային բարձրությունը։']
  ];
  const measureNames=['Հեռավորություն','Անկյուն','Բարձրություն','Կոորդինատներ'];
  const earthCopies=['Տեղանքի ձևերը ներկայացված են պայմանական խոշորացմամբ։','Գեոիդի ալիքավորությունը պայմանական է և խոշորացված։','Բևեռային սեղմվածությունը փոքր է․ էլիպսոիդը հարթ մաթեմատիկական մակերևույթ է։'];
  const aEarth=6378137, e2=6.6943799901413165e-3;
  function geodetic(phi,lambda,h) {
    const p=phi*rad,l=lambda*rad,n=aEarth/Math.sqrt(1-e2*Math.sin(p)**2);
    return [(n+h)*Math.cos(p)*Math.cos(l),(n+h)*Math.cos(p)*Math.sin(l),(n*(1-e2)+h)*Math.sin(p)];
  }
  function earthUnit(phi,lambda,mode=2,extra=0) {
    const p=phi*rad,l=lambda*rad,xyz=geodetic(phi,lambda,0);
    const ripple=mode===1?.066*(Math.cos(p)**2*Math.sin(3*l+p)+.51*Math.cos(3*p+l)*Math.cos(p)+.28*Math.sin(5*p)):
      mode===0?.0065*Math.cos(p)**2*(.6*Math.sin(10*l+8*p)+.4*Math.cos(29*l-21*p)):0;
    const q=2/aEarth, r=ripple+extra;
    return vec(xyz[0]*q+r*Math.cos(p)*Math.cos(l),xyz[2]*q+r*Math.sin(p),-xyz[1]*q-r*Math.cos(p)*Math.sin(l));
  }
  function earthModel(mode,texture) {
    const group=new T.Group(),geom=new T.SphereGeometry(2,112,72);
    const pos=geom.attributes.position, uv=geom.attributes.uv,colors=[];
    const c=new T.Color(),low=new T.Color(0x285761),high=new T.Color(0xc0a675);
    for(let i=0;i<pos.count;i++) {
      const phi=uv.getY(i)*180-90,lam=uv.getX(i)*360-180,pt=earthUnit(phi,lam,mode);
      pos.setXYZ(i,pt.x,pt.y,pt.z);
      c.copy(low).lerp(high,clamp((pt.length()-1.89)/.2,0,1));colors.push(c.r,c.g,c.b);
    }
    geom.computeVertexNormals();
    if(mode===1)geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const m=material(mode===2?0x338294:0xffffff,{roughness:mode===2?.4:.88,metalness:mode===2?.31:.02,vertexColors:mode===1});
    if(mode===0&&texture)m.map=texture;
    mesh(group,geom,m);
    const grid=[];
    function arc(f,start,end,steps) {const pts=[];for(let i=0;i<=steps;i++)pts.push(f(start+(end-start)*i/steps));return pts;}
    function addGrid(pts) {for(let i=1;i<pts.length;i++)grid.push(pts[i-1],pts[i]);}
    for(let lat=-75;lat<=75;lat+=15)addGrid(arc(l=>earthUnit(lat,l,mode,.008),-180,180,160));
    for(let lon=0;lon<360;lon+=15)addGrid(arc(p=>earthUnit(p,lon,mode,.008),-90,90,100));
    segments(group,grid,mode===0?0xa3ddd1:0x98d7c7,mode===0?.25:.42);
    line(group,arc(l=>earthUnit(0,l,mode,.015),-180,180,180),0xb9cbbc,.7);
    line(group,arc(p=>earthUnit(p,0,mode,.015),-90,90,100),0xb9cbbc,.7);
    const phi=40.18,lambda=44.51;
    line(group,arc(l=>earthUnit(0,l,mode,.022),0,lambda,50),0xf4be75);
    line(group,arc(p=>earthUnit(p,lambda,mode,.022),0,phi,50),0xf4be75);
    const surface=earthUnit(phi,lambda,mode,.018),top=earthUnit(phi,lambda,mode,.17);
    line(group,[surface,top],0xffda9b);marker(group,surface,0xffce8a,.035);marker(group,top,0xffce8a,.025);
    label(group,'P',earthUnit(phi+3,lambda+2,mode,.22),.13);
    label(group,'φ',earthUnit(phi*.52,lambda+3,mode,.075),.14,'#ffda9b');
    label(group,'λ',earthUnit(-3,lambda*.5,mode,.06),.14,'#ffda9b');
    return group;
  }
  const sampleSites=[[-3,2],[2.5,-1.8],[3.5,2.4],[-1.2,-2.8]];
  function areaModel(mode,idx) {
    const group=new T.Group(),flat=new T.Group();group.add(flat);
    terrain(flat,10,7,56,(x,z)=>ground(x,z)*.55,{step:.12,low:0x204e50,high:0x8c9f77,alpha:.7});
    const pos=sampleSites.map(([x,z])=>vec(x,ground(x,z)*.55+.045,z));
    const [a,b,c]=[pos[0],pos[idx],pos[idx===3?2:3]];
    const golden=0xf5c67d, teal=0x89e4d9;
    for(const [i,p] of pos.entries()) {marker(group,p,i===idx?golden:teal,.11);label(group,String.fromCharCode(65+i),p.clone().add(vec(0,.38,0)),.37);}
    const meters=10,dh=(b.y-a.y)*meters,horiz=Math.hypot(b.x-a.x,b.z-a.z)*meters;
    const foot=vec(b.x,a.y,b.z),north=-b.z*meters,east=b.x*meters;
    let value='',explain='';
    if(mode===0){
      line(group,[a,b],golden);line(group,[a,foot,b],teal,.72);
      value=a.distanceTo(b)*meters;value=value.toFixed(2)+' մ';
      explain='Թեք հեռավորությունը միացնում է կետերը տարածության մեջ։ Հորիզոնական պրոյեկցիայի երկարությունը '+horiz.toFixed(2)+' մ է։';
    } else if(mode===1){
      const cflat=vec(c.x,a.y,c.z);line(group,[foot,a,cflat],golden);
      const ang1=Math.atan2(foot.z-a.z,foot.x-a.x),ang2=Math.atan2(cflat.z-a.z,cflat.x-a.x);
      const arcAngle=Math.atan2(Math.sin(ang2-ang1),Math.cos(ang2-ang1)),pts=[];
      for(let i=0;i<=40;i++){const t=ang1+arcAngle*i/40;pts.push(vec(a.x+Math.cos(t)*1.35,a.y+.03,a.z+Math.sin(t)*1.35));}
      line(group,pts,teal);value=(Math.abs(arcAngle)/rad).toFixed(2)+'°';explain='Չափում ենք A կետում կազմված երկու ուղղությունների հորիզոնական պրոյեկցիաների միջև անկյունը։';
    } else if(mode===2){
      line(group,[a,foot],teal);line(group,[foot,b],golden);
      label(group,'ΔH',b.clone().lerp(foot,.5).add(vec(.55,.22,0)),.35);
      value=(dh>=0?'+':'')+dh.toFixed(2)+' մ';explain='Վերազանցումը վերջնակետի և սկզբնակետի բարձրությունների տարբերությունն է․ ΔH = H₂ − H₁։';
    } else {
      const org=vec(0,-.85,0);
      line(group,[org,vec(b.x,org.y,0),vec(b.x,org.y,b.z),b],golden);
      line(group,[org,vec(0,-.85,-3.5)],teal);line(group,[org,vec(4,-.85,0)],teal);
      value='X '+north.toFixed(1)+' · Y '+east.toFixed(1)+' մ';explain='Տեղային համակարգում X առանցքն ուղղված է հյուսիս, Y-ը՝ արևելք։ Ընտրված կետի պայմանական բարձրությունը '+(100+(b.y-.045)*meters).toFixed(2)+' մ է։';
    }
    return {group,value,explain};
  }
  slides[2]=({stage,panel,reduced})=>{
    const v=view(stage,reduced,{az:2.02,el:.36,dist:7.2,fov:39,interactive:true});
    const controls=element('div','ls-panel',panel);
    const tabs=element('div','ls-tabs',controls);
    const body=element('div','ls-body',controls);
    const stamp=element('div','ls-caption',v.root);
    let tab=0,mode=0,areaMode=0,point=1,obj=null,texture=null;
    // Use data URI texture to support opening index.html directly with file://.
    if(!v.noGL && window.GeoEarthTexture){
      texture=new T.TextureLoader().load(window.GeoEarthTexture);
      texture.colorSpace=T.SRGBColorSpace;
    }
    function removeModel(){
      if(!obj)return;
      obj.traverse(o=>{if(o.material&&o.material.map===texture)o.material.map=null;});
      v.world.remove(obj);dispose(obj);obj=null;
    }
    function reset() {
      if(v.noGL)return;
      const o=tab?{az:.57,el:.52,dist:15}:{az:2.02,el:.36,dist:7.2};
      Object.assign(v.goal,o);Object.assign(v.base,o);
      const reset=v.root.querySelector('.ls-view-tools button:last-child');
      if(reset)reset.onclick=()=>Object.assign(v.goal,o);
    }
    function render(){
      removeModel();body.replaceChildren();
      if(tab===0){
        choice(body,earthSurfaces.map(x=>x[0]),mode,i=>{mode=i;render();},'ls-surfaces');
        element('p','ls-copy',body,earthSurfaces[mode][1]);
        const card=element('div','ls-readout',body);
        element('small','',card,'Ուսումնական կետ · WGS 84');
        element('strong','',card,'φ 40.18°   λ 44.51°');
        const detail=element('details','ls-details',body);
        element('summary','',detail,'Կետի տարածական կոորդինատները');
        const xyz=geodetic(40.18,44.51,1000);
        element('p','',detail,'Լայնություն՝ φ, երկայնություն՝ λ, էլիպսոիդային բարձրություն՝ h = 1 000 մ։ Երկրակենտրոն համակարգում՝ '+xyz.map((a,i)=>['X','Y','Z'][i]+' = '+(a/1000).toFixed(3)).join(' · ')+' կմ։');
        stamp.textContent=earthCopies[mode];
        if(!v.noGL){obj=earthModel(mode,texture);v.world.add(obj);}
        else v.fallback.textContent=earthSurfaces[mode][0]+'  ·  φ, λ, h';
      } else {
        choice(body,measureNames,areaMode,i=>{areaMode=i;render();});
        const row=element('label','ls-select',body,'Չափվող կետ');
        const sel=element('select','',row);
        for(let i=1;i<4;i++){const op=element('option','',sel,String.fromCharCode(65+i));op.value=i;}
        sel.value=point;sel.onchange=()=>{point=Number(sel.value);render();};
        const result=areaModel(areaMode,point);
        const read=element('div','ls-readout',body);element('small','',read,measureNames[areaMode]);element('strong','',read,result.value);
        element('p','ls-copy',body,result.explain);
        stamp.textContent='Ուսումնական տեղամաս · տեղային կոորդինատային համակարգ';
        if(!v.noGL){obj=result.group;v.world.add(obj);}else{dispose(result.group);v.fallback.textContent=result.value;}
      }
    }
    choice(tabs,['Երկրի մոդել','Տեղանքի չափումներ'],0,i=>{tab=i;reset();render();},'ls-tab-list');
    render();
    return ()=>{removeModel();texture?.dispose();v.cleanup();controls.remove();};
  };
  const phases=[
    ['Տեղագրական հանույթ','Չափում ենք տեղանքի կետերը, նկարագրում ռելիեֆն ու գոյություն ունեցող կառույցները։ Տեղագրական հատակագիծը հիմք է նախագծման համար։','GNSS ընդունիչ','Ելակետային նիշ՝ 100.00 մ'],
    ['Նախագծում','Հանույթի կետերից Civil 3D-ում ստանում ենք ռելիեֆի թվային մոդել։ Հատակագիծը մշակում ենք AutoCAD-ում և համաձայնեցնում BIM մոդելի հետ։','Ռելիեֆի թվային մոդել','Նախագծային նիշ՝ ±0.00 մ'],
    ['Գեոդեզիական նշահարում','Նախագծային կոորդինատներով շինհրապարակ ենք տեղափոխում շենքի առանցքներն ու ամրացնում դրանց հատման կետերը։','Էլեկտրոնային տախեոմետր','Առանցքների քայլ՝ 4.00 մ'],
    ['Հիմքերի կառուցում','Նիվելիրով ստուգում ենք հիմքերի բարձրությունները։ Տախեոմետրով համեմատում ենք կառուցված տարրերի դիրքը նախագծային առանցքների հետ։','Թվային նիվելիր','Հիմքի ներբան՝ −1.20 մ'],
    ['Շինարարական աշխատանքների վերահսկում','Ստուգում ենք սյուների ուղղաձգությունը, հարկերի նիշերն ու առանցքների համընկնումը։ Չափումները համեմատում ենք նախագծի թույլատրելի շեղումների հետ։','Էլեկտրոնային տախեոմետր','Հարկերի քայլ՝ 3.00 մ'],
    ['Կատարողական հանույթ','Չափված եզրագծերով կազմում ենք կատարողական գծագիրը և փաստացի մոդելը։ GIS-ում կապում ենք արդյունքը տեղամասի տարածական տվյալների հետ։','Էլեկտրոնային տախեոմետր','Տանիքի նիշ՝ +12.00 մ'],
    ['Դեֆորմացիաների մշտադիտարկում','Կայուն հենակետերի նկատմամբ պարբերաբար չափում ենք նույն նշանների դիրքերը։ Ժամանակի ընթացքում կուտակված տվյալներով գնահատում ենք նստվածքն ու տեղաշարժերը։','Ռոբոտացված տախեոմետր','Դիտարկման նշաններ՝ M1–M4']
  ];
  function trussCrane(group,x,z) {
    const steel=material(0xd3a15a),dark=material(0x35424a); const g=new T.Group();g.position.set(x,0,z);group.add(g);
    const frame=[];const width=.29, height=5.5;
    for(const sx of [-1,1])for(const sz of [-1,1])box(g,sx*width,height/2,sz*width,.045,height,.045,steel);
    for(let k=0;k<11;k++){
      const bottom=k*.5,top=bottom+.5;
      for(const s of [-1,1]){
        frame.push(vec(-width,bottom,s*width),vec(width,top,s*width),vec(-width,top,s*width),vec(width,bottom,s*width));
        frame.push(vec(s*width,bottom,-width),vec(s*width,top,width));
      }
    }
    const y=height+.15;
    frame.push(vec(-1.4,y,0),vec(4.8,y,0),vec(-1.4,y+.35,0),vec(4.8,y+.35,0));
    for(let k=0;k<14;k++){
      const xx=-1.4+k*.44;frame.push(vec(xx,y,0),vec(xx+.22,y+.35,0),vec(xx+.22,y+.35,0),vec(xx+.44,y,0));
    }
    frame.push(vec(-1.35,y+.3,0),vec(0,y+1.0,0),vec(0,y+1.0,0),vec(3.8,y+.3,0));
    segments(g,frame,0xe6bb79);box(g,-1.0,y,0,.8,.4,.45,dark);box(g,.47,y-.24,0,.55,.47,.55,steel);
    line(g,[vec(2.8,y,0),vec(2.8,y-1.8,0)],0xe6d3aa);box(g,2.8,y-1.85,0,.16,.13,.14,dark);
    g.rotation.y=.52;
  }
  function siteModel(phase,twin=false) {
    const g=new T.Group(),gold=0xf4bd70,mint=0x7cd4c5;
    const soil=material(0x58665c),clay=material(0x526473),road=material(0x3a4a4c),concrete=material(0xabb6ad);
    const glass=material(twin?0x2e8791:0x496e77,{roughness:.22,metalness:.45,transparent:true,opacity:twin?.36:.78});
    const wood=material(0xb09c78),deck=material(0x899792),metal=material(0x525e60),leaf=material(0x4b6b64);
    const pad=material(twin?0x20535a:0x777e76),baseY=.18;
    function topography(x,z){
      const natural=-.31+.13*Math.sin(x*.49+z*.25)+.07*z+.037*Math.sin(x*1.9-z*1.2);
      // Grade the roadbed and blend its shoulders back into the surrounding ground.
      const t=clamp((Math.abs(z-3.95)-.70)/.55,0,1);
      return .018+(natural-.018)*t*t*(3-2*t);
    }
    const terrainGroup=new T.Group();g.add(terrainGroup);
    terrain(terrainGroup,15,11,64,topography,{step:.08,low:0x344e51,high:0x819081,alpha:phase===0?.65:.26,line:mint});
    const skirtBottom=-1.04;
    box(g,0,skirtBottom-.185,0,15,.37,11,soil);
    // Sectioned edges connect the terrain skin to the plinth.
    for(const z of [-5.5,5.5]){
      const vs=[];
      for(let j=0;j<64;j++){const x=-7.5+15*j/64,x2=-7.5+15*(j+1)/64;
        vs.push(x,skirtBottom,z,x2,skirtBottom,z,x,topography(x,z),z,x,topography(x,z),z,x2,skirtBottom,z,x2,topography(x2,z),z);}
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vs,3));geo.computeVertexNormals();
      mesh(g,geo,material(0x4b5e58,{side:T.DoubleSide}));
    }
    for(const x of [-7.5,7.5]){
      const vs=[];
      for(let j=0;j<64;j++){const z=-5.5+11*j/64,z2=-5.5+11*(j+1)/64;vs.push(x,skirtBottom,z,x,skirtBottom,z2,x,topography(x,z),z,x,topography(x,z),z,x,skirtBottom,z2,x,topography(x,z2),z2);}
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vs,3));geo.computeVertexNormals();
      mesh(g,geo,material(0x4b5e58,{side:T.DoubleSide}));
    }
    box(g,0,-.04,3.95,15,.22,1.16,road);
    const paint=material(0xc2b487);
    for(let i=0;i<=12;i++){
      const x=-7+i*1.2,left=x-.325,right=Math.min(7.5,x+.325);
      box(g,(left+right)/2,.075,3.95,right-left,.01,.037,paint);
    }
    for(let n=0;n<11;n++){
      const x=-6.4+n*1.17,z=-4.24+.52*Math.sin(n*1.77),y=topography(x,z);
      const hh=.57+.24*Math.sin(n*2.5);
      box(g,x,y+.23,z,.07,.52,.07,wood);
      const crown=mesh(g,new T.IcosahedronGeometry(hh*.55,1),leaf,x,y+.65,z);crown.scale.y=1.28;
    }
    // Low adjoining workshop provides scale before the proposed building is staked out.
    box(g,-5.47,-.44,-.85,1.63,.62,3.06,concrete);
    box(g,-5.47,.38,-.85,1.63,1.04,3.06,clay);
    box(g,-5.47,.95,-.85,1.81,.12,3.25,concrete);
    for(let j=0;j<7;j++)box(g,-4.645,.48,-2.04+j*.395,.035,.48,.24,glass);
    const structure=new T.Group();g.add(structure);
    const X=[-2,0,2,4],Z=[-2,0,2],floorH=1.5;
    const points=[];for(const x of X)for(const z of Z)points.push(vec(x,topography(x,z)+.045,z));
    if(phase===0) {
      for(let j=0;j<points.length;j++){const p=points[j];marker(g,p,mint,.065);
        if(j%4===0)label(g,['A','B','C'][j/4]+'  '+(100+topography(p.x,p.z)*2).toFixed(2)+' մ',p.clone().add(vec(0,.31,0)),.32);}
    } else {
      for(const x of X)line(g,[vec(x,baseY,-3.45),vec(x,baseY,2.85)],phase===2?gold:mint,.66);
      for(const z of Z)line(g,[vec(-2.85,baseY,z),vec(4.75,baseY,z)],phase===2?gold:mint,.66);
      if(phase<=4)for(const [i,x] of X.entries())label(g,String(i+1),vec(x,.25,2.93),.30,'#f3c98f');
    }
    if(phase===1){
      const plan=new T.Group();g.add(plan);
      const model=material(0x58c0be,{transparent:true,opacity:.095,depthWrite:false});
      const wire=[];
      for(let i=0;i<=4;i++){const y=baseY+i*floorH;for(const z of [-2,2])wire.push(vec(-2,y,z),vec(4,y,z));
        for(const x of [-2,4])wire.push(vec(x,y,-2),vec(x,y,2));}
      for(const x of X)for(const z of Z)wire.push(vec(x,baseY,z),vec(x,baseY+6,z));
      segments(plan,wire,mint,.8);box(plan,1,baseY+3,0,6,6,4,model);
    }
    if(phase===2)for(const p of points){
      const bottom=topography(p.x,p.z)-.035,top=baseY+.38;
      box(g,p.x,(bottom+top)/2,p.z,.075,top-bottom,.075,wood);marker(g,vec(p.x,top,p.z),gold,.035);
    }
    if(phase>=3){
      box(g,1,-.18,0,6.9,.48,4.65,pad);
      for(const x of X)for(const z of Z){
        box(structure,x,.12,z,.76,.29,.76,concrete);
        if(phase===3){
          for(const d of [-.1,.1])box(structure,x+d,.56,z,.025,.64,.025,metal);
        }
      }
      for(const z of Z)box(structure,1,.16,z,6,.22,.25,concrete);
      for(const x of X)box(structure,x,.16,0,.25,.22,4,concrete);
    }
    if(phase>=4){
      const levels=phase===4?3:4,buildingTop=baseY+levels*floorH;
      for(let i=0;i<=levels;i++){
        const y=baseY+i*floorH;
        box(structure,1,y,0,6.38,.14,4.34,i===levels?deck:concrete);
        if(i===levels)continue;
        for(const x of X)for(const z of Z)box(structure,x,y+floorH*.5,z,.20,floorH,.20,concrete);
        box(structure,-1.31,y+floorH*.5,-1.16,.86,floorH,1.15,clay);
        if(phase>=5){
          for(const z of [-1.96,1.96]){
            box(structure,1,y+floorH*.51,z,5.96,floorH*.88,.055,glass);
            for(let k=0;k<=18;k++)box(structure,-2+k/3,y+floorH*.49,z*1.018,.028,floorH*.87,.05,metal);
          }
          for(const x of [-1.96,3.96]){
            box(structure,x,y+floorH*.51,0,.055,floorH*.88,3.86,glass);
            for(let k=0;k<15;k++)box(structure,x*1.019,y+floorH*.50,-1.88+k*.27,.11,floorH*.87,.045,wood);
          }
          box(structure,-.6,y+floorH*.98,2.18,3.1,.11,.6,concrete);
        }
      }
      if(phase>=5){box(structure,-.62,buildingTop+.19,-.66,1.49,.36,1.35,metal);
        for(let k=0;k<6;k++)box(structure,1.05+(k%3)*.69,buildingTop+.14,-.8+Math.floor(k/3)*.8,.57,.07,.63,glass);}
    }
    if(phase===3||phase===4)trussCrane(g,-3.2,-2.4);
    const type=phase===0?'gnss':phase===3?'level':'station';
    const pos=vec(-3.05,topography(-3.05,2.08),2.08);
    if(phase!==1)instrument(g,type,pos,1.49,.7);
    const source=pos.clone().add(vec(0,1.18,0));
    let targets=[];
    if(phase===0)targets=[points[2],points[7]];
    if(phase===2||phase===3)targets=[vec(2,.38,2),vec(-2,.38,-2)];
    if(phase===4)targets=[vec(2,baseY+floorH*3,2)];
    if(phase>=5)targets=[vec(-2,baseY+floorH*2,2),vec(4,baseY+floorH*3,2),vec(-2,baseY+floorH*4,-2),vec(4,baseY+floorH*4,-2)];
    for(const [i,p] of targets.entries()){
      const sight=line(g,[source,p],i%2?gold:mint,.8);
      sight.userData.sightTarget=p;marker(g,p,gold,.068);
      if(phase===6)label(g,'M'+(i+1),p.clone().add(vec(.18,.22,.09)),.31);
    }
    if(phase>=4)label(g,'+'+(phase===4?'9.00':'12.00')+' մ',vec(4.2,baseY+floorH*(phase===4?3:4)+.4,2),.42);
    if(twin){
      const edges=[];structure.traverse(obj=>{if(obj.isMesh&&obj.geometry.parameters?.height>.10 && obj.geometry.parameters?.width>.15){
        const geo=new T.EdgesGeometry(obj.geometry);const a=geo.attributes.position;
        for(let i=0;i<a.count;i++)edges.push(vec(a.getX(i),a.getY(i),a.getZ(i)).add(obj.position));
        geo.dispose();
      }});g.userData.outline=segments(g,edges,0x83f4e0,.9);
    }
    return g;
  }
  slides[9]=({stage,panel,reduced})=>{
    const v=view(stage,reduced,{az:.68,el:.56,dist:23,fov:37,target:[0,1.2,0],minEl:.15,interactive:true});
    const control=element('div','ls-panel ls-site-panel',panel);
    const select=element('select','ls-site-select',control);select.setAttribute('aria-label','Շինարարության փուլ');
    phases.forEach((p,i)=>{const o=element('option','',select,String(i+1).padStart(2,'0')+'  '+p[0]);o.value=i;});
    const body=element('div','ls-body',control),playback=element('div','ls-playback',control);
    const caption=element('div','ls-caption',v.root);
    const finale=element('div','ls-finale',v.root);
    element('strong','',finale,'Ժամանակակից գեոդեզիան ճշգրիտ, անվտանգ և արդյունավետ շինարարության հիմքն է');
    element('p','',finale,'Շնորհակալություն ուշադրության համար');
    let step=0,elapsed=0,auto=false,twin=false,model=null,last=performance.now(),timer=0;
    let shownStep=-1,shownTwin=false;
    const play=button(playback,'Սկսել ցուցադրումը',()=>{if(twin){step=0;twin=false;}auto=!auto;elapsed=0;draw();});
    const next=button(playback,'Հաջորդ փուլը',()=>{step===6?twin=true:step++;elapsed=0;draw();});
    const skip=button(playback,'Անցնել ավարտին',()=>{step=6;twin=true;elapsed=0;draw();},'ls-link');
    button(finale,'Վերադառնալ մոդելին',()=>{twin=false;auto=false;draw();},'ls-link');
    function draw(){
      select.value=step;body.replaceChildren();
      element('small','ls-stage-no',body,'Փուլ '+String(step+1).padStart(2,'0')+' / 07');
      element('h3','ls-phase-name',body,phases[step][0]);
      element('p','ls-copy',body,phases[step][1]);
      const data=element('div','ls-readout ls-site-readout',body);element('small','',data,phases[step][2]);element('strong','',data,phases[step][3]);
      const more=element('details','ls-details',body);element('summary','',more,'Զարգացման ուղղություններ');
      element('p','',more,'Ռոբոտացված տախեոմետրերը կրկնում են դիտարկումները։ Շարժական լազերային սկանավորումը լրացնում է կետերի ամպը, իսկ արհեստական բանականությունը օգնում է դասակարգել այն։ Դիտարկումներով թարմացվող թվային երկվորյակը կապում է կառույցի մոդելն ու իրական վիճակը։');
      caption.textContent='Պայմանական շինհրապարակ · '+phases[step][2];
      if(twin)auto=false;
      play.textContent=twin?'Կրկնել ցուցադրումը':auto?'Դադարեցնել':step?'Շարունակել ցուցադրումը':'Սկսել ցուցադրումը';
      next.textContent=step===6?'Դիտել թվային մոդելը':'Հաջորդ փուլը';
      next.disabled=twin;skip.hidden=twin;finale.hidden=!twin;
      if(!v.noGL&&(step!==shownStep||twin!==shownTwin)){
        if(model){v.world.remove(model);dispose(model);}
        model=siteModel(step,twin);v.world.add(model);
        if(!reduced&&shownStep>=0){
          const sights=model.children.filter(line=>line.userData.sightTarget);
          const outline=model.userData.outline;
          let age=0;
          v.frame=(_time,delta)=>{
            age+=delta;
            sights.forEach((sight,i)=>{
              const t=clamp((age-i*65)/320,0,1),pos=sight.geometry.attributes.position;
              const end=sight.userData.sightTarget;
              pos.setXYZ(1,pos.getX(0)+(end.x-pos.getX(0))*t,pos.getY(0)+(end.y-pos.getY(0))*t,pos.getZ(0)+(end.z-pos.getZ(0))*t);
              pos.needsUpdate=true;sight.frustumCulled=false;
            });
            if(outline){
              const pairs=outline.geometry.attributes.position.count/2;
              outline.geometry.setDrawRange(0,2*Math.floor(pairs*Math.min(1,age/750)));
            }
            if(age>=750)v.frame=null;
          };
        }
        shownStep=step;shownTwin=twin;
      }else if(v.noGL)v.fallback.textContent=phases[step][0]+' · '+phases[step][3];
    }
    select.onchange=()=>{step=Number(select.value);auto=false;twin=false;elapsed=0;draw();};
    function tick(){
      const now=performance.now(),dt=now-last;last=now;
      if(!document.hidden&&auto){elapsed+=Math.min(dt,250);if(elapsed>=5000){elapsed=0;if(step<6)step++;else twin=true;draw();}}
    }
    timer=window.setInterval(tick,120);
    draw();
    return ()=>{clearInterval(timer);v.cleanup();control.remove();};
  };
})();
