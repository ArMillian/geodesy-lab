/* Survey scenes. All instruments, architecture, surface samples and terrain are generated locally. */
(() => {
'use strict';
const slides=window.GeoSlides=window.GeoSlides||{};
const T=window.THREE, TAU=Math.PI*2;
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const cap=(v,a,b)=>Math.min(b,Math.max(a,v));
const mix=(a,b,t)=>a+(b-a)*t;
const c={steel:0x708489,black:0x182a30,dark:0x2a3a40,white:0xe0e8df,gold:0xd5ad6c,mint:0x83e2c0,blue:0x50768a};
function group(parent,x=0,y=0,z=0){const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o}
function part(parent,geo,mat,x=0,y=0,z=0){const o=new T.Mesh(geo,mat);o.position.set(x,y,z);parent.add(o);return o}
function box(p,m,x,y,z,w,h,d){return part(p,new T.BoxGeometry(w,h,d),m,x,y,z)}
function cyl(p,m,x,y,z,r1,r2,h,n=32){return part(p,new T.CylinderGeometry(r1,r2,h,n),m,x,y,z)}
function lathe(p,m,x,y,z,profile){return part(p,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),48),m,x,y,z)}
function ball(p,m,x,y,z,rx,ry,rz){const o=part(p,new T.SphereGeometry(1,20,14),m,x,y,z);o.scale.set(rx,ry,rz);return o}
function bar(p,m,a,b,r,r2=r){const d=b.clone().sub(a),s=cyl(p,m,0,0,0,r2,r,d.length(),12);s.position.copy(a).lerp(b,.5);s.quaternion.setFromUnitVectors(vec(0,1,0),d.normalize());return s}
function line(parent,pts,color,opacity=1){const obj=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color,transparent:opacity<1,opacity}));parent.add(obj);return obj}
function ring(p,x,y,z,rx,rz,color,opacity=1){return line(p,Array.from({length:97},(_,i)=>vec(x+Math.cos(TAU*i/96)*rx,y,z+Math.sin(TAU*i/96)*rz)),color,opacity)}
function shape(p,m,outline,depth,x,y,z,bevel=.025){const s=new T.Shape();outline.forEach(([a,b],i)=>i?s.lineTo(a,b):s.moveTo(a,b));s.closePath();const geo=new T.ExtrudeGeometry(s,{depth,bevelEnabled:bevel>0,bevelSegments:2,steps:1,bevelSize:bevel,bevelThickness:bevel,curveSegments:12});return part(p,geo,m,x,y,z)}
function makeButton(label,handler){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=handler;return b}
function buttons(parent,labels,callback){const wrap=document.createElement('div');wrap.className='map-group';parent.append(wrap);const all=labels.map((s,i)=>{const b=makeButton(s,()=>callback(i));wrap.append(b);return b});return i=>all.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))}
function block(parent,cls,text=''){const el=document.createElement('div');el.className=cls;el.textContent=text;parent.append(el);return el}
function info(parent,title,body){const d=document.createElement('details'),s=document.createElement('summary'),p=document.createElement('p');s.textContent=title;p.textContent=body;d.append(s,p);parent.append(d)}
function range(parent,label,min,max,value,change,suffix=''){const row=document.createElement('label');row.className='map-scrub';const a=document.createElement('span'),i=document.createElement('input'),o=document.createElement('output');a.textContent=label;i.type='range';i.min=min;i.max=max;i.value=value;o.textContent=value+suffix;i.oninput=()=>{o.textContent=i.value+suffix;change(+i.value)};row.append(a,i,o);parent.append(row);return i}
function demoButtons(parent,label,start,pause,finish){const area=block(parent,'map-group');const a=makeButton(label,start),b=makeButton('Դադար',pause),d=makeButton('Ավարտել',finish);a.classList.add('map-start');area.append(a,b,d);const progress=document.createElement('progress');progress.max=1;parent.append(progress);return (p,active,stopped)=>{progress.value=p;progress.hidden=!active&&p===0;b.hidden=d.hidden=!active;b.textContent=stopped?'Շարունակել':'Դադար'}}
function fallbackText(container){container.textContent='Եռաչափ պատկերի ցուցադրումն այս սարքում հասանելի չէ։'}
class World{
 constructor(ctx){
 this.cameraPose={};
 this.ctx=ctx;this.host=ctx.stage;this.outer=block(this.host,'map-viz');this.canvas=document.createElement('canvas');this.canvas.tabIndex=0;this.canvas.setAttribute('aria-label','Եռաչափ տեսարան․ շրջելու համար քաշեք պատկերը, խոշորացնելու համար պտտեք մկնիկի անիվը։');this.outer.append(this.canvas);
 this.panel=block(ctx.panel,'map-controls');this.scene=new T.Scene();this.cam=new T.OrthographicCamera(-8,8,6,-6,.01,2500);this.matCache=new Map();this.tags=[];this.now=0;this.last=0;this.dt=0;this.dirty=true;this.alive=true;this.disposables=[];this.items=[];this.owned=new Set();
 try{
 const options={alpha:true,antialias:true,powerPreference:'high-performance'};
 const gl=this.canvas.getContext('webgl2',options)||this.canvas.getContext('webgl',options);
 if(!gl)throw new Error();
 this.renderer=new T.WebGLRenderer({canvas:this.canvas,context:gl,...options});this.renderer.setClearColor(0,0);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.13}catch(e){this.renderer=null;this.canvas.remove();this.canvas=document.createElement('canvas');this.canvas.tabIndex=0;this.outer.prepend(this.canvas);this.pen=this.canvas.getContext('2d');block(this.outer,'soft-mode','Պարզեցված պատկերում')}
 this.scene.add(new T.HemisphereLight(0xf3ffff,0x66777e,1.9));for(const [col,int,x,y,z] of [[0xffe4ba,3.3,-3,8,5],[0x8bebe0,2.4,3,4,-5],[0xcddcff,1.3,5,0,4]]){const l=new T.DirectionalLight(col,int);l.position.set(x,y,z);this.scene.add(l)}
 this.keys=block(this.outer,'map-keys','Քաշեք՝ պտտելու համար · Անիվ՝ խոշորացում');this.tools=block(this.outer,'map-tools');
 const ctl=(label,txt,fn)=>{const b=makeButton(txt,fn);b.title=label;b.setAttribute('aria-label',label);this.tools.append(b)};ctl('Փոքրացնել','−',()=>this.scale(1.16));ctl('Խոշորացնել','+',()=>this.scale(.86));ctl('Սկզբնական դիտակետ','↺',()=>this.reset());ctl('Լիաէկրան դիտում','⛶',()=>{if(document.fullscreenElement===this.outer){document.exitFullscreen().catch(()=>{})}else if(this.outer.requestFullscreen){this.outer.requestFullscreen().catch(()=>{})}});
 this.pointer=new Map();const cv=this.canvas;cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);this.pointer.set(e.pointerId,[e.clientX,e.clientY]);this.pinch=0};
 cv.onpointermove=e=>{if(!this.pointer.has(e.pointerId))return;const old=this.pointer.get(e.pointerId);this.pointer.set(e.pointerId,[e.clientX,e.clientY]);if(this.pointer.size===2){const [a,b]=this.pointer.values(),dist=Math.hypot(a[0]-b[0],a[1]-b[1]);if(this.pinch>5)this.scale(this.pinch/dist);this.pinch=dist}else if(!this.lockTop){this.az-=(e.clientX-old[0])*.009;this.el=cap(this.el+(e.clientY-old[1])*.007,-.04,1.53)}this.dirty=true};cv.onpointerup=cv.onpointercancel=e=>{this.pointer.delete(e.pointerId);this.pinch=0};
 cv.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();this.scale(Math.exp(cap(e.deltaY,-120,120)*.002))},{passive:false});
 cv.onkeydown=e=>{if(e.key==='+'||e.key==='-'){this.scale(e.key==='+'?.86:1.16);e.preventDefault()}};
 this.resize=new ResizeObserver(()=>{this.dirty=true});this.resize.observe(this.outer);
 this.baseDpr=this.renderer?Math.min(1.65,window.devicePixelRatio||1):1;this.ratio=this.baseDpr;
 this.frame=this.frame.bind(this);this.raf=requestAnimationFrame(this.frame);
 }
 m(color,metal=.1,rough=.55){const key=[color,metal,rough].join('/');if(!this.matCache.has(key))this.matCache.set(key,new T.MeshStandardMaterial({color,metalness:metal,roughness:rough,side:T.DoubleSide}));return this.matCache.get(key)}
 layer(x=0,y=0,z=0){return group(this.scene,x,y,z)}
 preset(x,y,z,spread,az=.58,el=.43){this.home=[x,y,z,spread,az,el];this.reset()}
 reset(){if(!this.home)return;const [x,y,z,s,a,b]=this.home;this.center=vec(x,y,z);this.ext=s;this.az=a;this.el=b;this.dirty=true}
 scale(k){this.ext=cap(this.ext*k,this.home[3]*.32,this.home[3]*2.5);this.dirty=true}
 tag(parent,p,text,action){const anchor=group(parent,p.x,p.y,p.z);const t=document.createElement(action?'button':'span');t.className='map-tag';t.textContent=text;if(action){t.dataset.part='1';t.type='button';t.onclick=action}this.outer.append(t);const item={anchor,t};this.tags.push(item);return t}
 updateProjection(){const w=this.outer.clientWidth,h=this.outer.clientHeight;if(w===0||h===0||!this.center)return false;this.w=w;this.h=h;const {yaw,tilt,zoom,x,y,z}=this.cameraPose;const ratio=w/h,span=zoom*Math.max(1,1.35/ratio);this.cam.left=-span*ratio/2;this.cam.right=-this.cam.left;this.cam.top=span/2;this.cam.bottom=-span/2;this.cam.updateProjectionMatrix();const r=zoom*2+20;this.cam.position.set(x+r*Math.cos(tilt)*Math.sin(yaw),y+r*Math.sin(tilt),z+r*Math.cos(tilt)*Math.cos(yaw));this.cam.lookAt(x,y,z);this.cam.updateMatrixWorld();this.scene.updateMatrixWorld();if(this.renderer&&(this.bw!==w||this.bh!==h||this.oldRatio!==this.ratio)){this.renderer.setPixelRatio(this.ratio);this.renderer.setSize(w,h,false);this.oldRatio=this.ratio}else if(!this.renderer&&(this.bw!==w||this.bh!==h)){this.canvas.width=w;this.canvas.height=h}this.bw=w;this.bh=h;return true}
 frame(ms){if(!this.alive)return;this.raf=requestAnimationFrame(this.frame);if(document.hidden){this.last=ms;return}const d=ms-this.last;if(!this.renderer&&d<80)return;this.dt=Math.min(d/1000,.12);this.last=ms;this.now+=this.dt;const anim=this.onTick?.(this.dt);if(!this.center)return;
 const moving=GeoMotion.follow(this.cameraPose,{yaw:this.az,tilt:this.el,zoom:this.ext,x:this.center.x,y:this.center.y,z:this.center.z},this.dt,this.ctx.reduced||!this.renderer);
 if(!this.dirty&&!anim&&!moving)return;if(this.renderer&&this.bw&&d>45&&anim){this.slow=(this.slow||0)+1;if(this.slow>22)this.ratio=Math.max(.85,this.baseDpr*.7)}if(!this.updateProjection())return;this.dirty=false;if(this.renderer)this.renderer.render(this.scene,this.cam);else this.paintFallback();
 for(const {anchor,t} of this.tags){let a=anchor,visible=true;while(a){if(!a.visible){visible=false;break}a=a.parent}const v=anchor.getWorldPosition(vec()).project(this.cam);t.hidden=!visible||Math.abs(v.x)>.92||v.y>1||v.y<-.87;if(!t.hidden){t.style.left=(v.x*50+50)+'%';t.style.top=(50-v.y*50)+'%'}}
 }
 paintFallback(){const pen=this.pen,w=this.w,h=this.h;pen.clearRect(0,0,w,h);const rows=[],v=vec(),matrix=new T.Matrix4(),vp=new T.Matrix4().multiplyMatrices(this.cam.projectionMatrix,this.cam.matrixWorldInverse);this.scene.traverseVisible(o=>{if(!(o.isMesh||o.isPoints||o.isLine)||!o.geometry?.attributes.position)return;matrix.multiplyMatrices(vp,o.matrixWorld);const g=o.geometry,pos=g.attributes.position,idx=g.index,limit=Math.min(g.drawRange.count,idx?idx.count:pos.count),mat=o.material,fc=mat.color?.getStyle()||'#77cba6';const transform=i=>{v.fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(matrix);return [(v.x+1)*w/2,(1-v.y)*h/2,v.z]};if(o.isMesh){for(let i=0;i+2<limit;i+=3){const a=transform(i),b=transform(i+1),c=transform(i+2);rows.push([(a[2]+b[2]+c[2])/3,fc,a,b,c,mat.opacity])}}else if(o.isPoints){for(let i=0;i<limit;i+=Math.max(1,Math.ceil(limit/7000))){const a=transform(i);rows.push([a[2],fc,a,null,null,.85])}}else{for(let i=0;i+1<limit;i+=o.isLineSegments?2:1){const a=transform(i),b=transform(i+1);rows.push([(a[2]+b[2])/2,fc,a,b,null,mat.opacity])}}});rows.sort((a,b)=>b[0]-a[0]);for(const [,col,a,b,d,alpha] of rows){pen.globalAlpha=alpha??1;if(!b){pen.fillStyle=col;pen.fillRect(a[0],a[1],1.4,1.4);continue}pen.beginPath();pen.moveTo(a[0],a[1]);pen.lineTo(b[0],b[1]);if(d){pen.lineTo(d[0],d[1]);pen.closePath();pen.fillStyle=col;pen.fill()}else{pen.strokeStyle=col;pen.stroke()}}pen.globalAlpha=1}
 own(o){this.owned.add(o);return o}
 dispose(){this.alive=false;cancelAnimationFrame(this.raf);this.resize.disconnect();const resources=new Set(this.owned);this.scene.traverse(o=>{if(o.geometry)resources.add(o.geometry);const m=o.material;if(m)for(const a of [].concat(m)){resources.add(a);if(a.map)resources.add(a.map)}});for(const a of this.matCache.values())resources.add(a);for(const a of resources)a.dispose?.();this.renderer?.dispose();this.renderer?.forceContextLoss();this.outer.remove();this.panel.remove()}
}
function disk(w,p,r){cyl(p,w.m(0x24393c),0,-.23,0,r,r-.14,.42,80);ring(p,0,0,0,r-.12,r-.12,0x68918a,.65);for(let i=-Math.floor(r);i<=r;i++){const l=Math.sqrt(r*r-i*i);line(p,[vec(i,.005,-l),vec(i,.005,l)],0x69857d,.22);line(p,[vec(-l,.005,i),vec(l,.005,i)],0x69857d,.22)}}
function instrumentView(w,model,environment,home,modelHome,parts,blurb,onChange){
 const el=block(w.panel,'map-group'),b=makeButton('Զննել սարքը',()=>show(!model.visible));el.append(b);
 const explanation=block(w.panel,'map-stat');explanation.hidden=true;
 const buttons=[];const choose=i=>{buttons.forEach((t,j)=>t.classList.toggle('active',j===i));explanation.textContent=parts[i][0]+' · '+parts[i][2];w.dirty=true};
 parts.forEach(([label,p],i)=>buttons.push(w.tag(model,p,label,()=>choose(i))));
 function show(open){if(model.visible!==open)w.cameraPose={};model.visible=open;environment.visible=!open;explanation.hidden=!open;b.textContent=open?'Վերադառնալ տեսարանին':'Զննել սարքը';w.lockTop=false;w.preset(...(open?modelHome:home));if(open)choose(0);onChange?.(open);w.dirty=true}model.visible=false;w.preset(...home);return show
}
function receiver(w,p){
 const shell=w.m(c.white,.16,.36),rubber=w.m(c.black,.15,.73),metal=w.m(c.steel,.65,.3),accent=w.m(0xdbc184,.38,.33);
 cyl(p,metal,0,1.025,0,.027,.026,2.05);cyl(p,rubber,0,.2,0,.029,.008,.36);cyl(p,accent,0,.91,0,.033,.034,.68);cyl(p,rubber,0,1.29,0,.046,.037,.12);
 lathe(p,rubber,0,2.04,0,[[.025,0],[.06,.02],[.085,.055],[.20,.085],[.237,.12],[.24,.167]]);
 lathe(p,shell,0,2.04,0,[[.239,.163],[.245,.175],[.24,.19],[.215,.22],[.148,.237],[.06,.247],[0,.249]]);
 cyl(p,accent,0,2.20,0,.243,.24,.014);for(let i=0;i<20;i++){const a=i*TAU/20;const vent=box(p,rubber,Math.cos(a)*.217,2.156,Math.sin(a)*.217,.028,.022,.018);vent.rotation.y=-a}
 const mount=box(p,rubber,0,1.2,.065,.095,.09,.12);mount.rotation.x=-.12;
 const screen=group(p,0,1.23,.15);screen.rotation.x=-.27;box(screen,rubber,0,0,0,.163,.245,.035);box(screen,w.m(0x79ac9e,.18,.26),0,.012,.021,.134,.178,.006);for(let i=0;i<3;i++)box(screen,metal,(i-1)*.042,-.094,.023,.02,.01,.006);
}
function tripod(w,p,height=1.55,radius=.73){const bronze=w.m(c.gold,.4,.52),steel=w.m(c.steel,.7,.4),rubber=w.m(c.black);for(let i=0;i<3;i++){const a=i*TAU/3+.35,axis=vec(Math.sin(a),0,Math.cos(a)),side=vec(Math.cos(a),0,-Math.sin(a)),lo=axis.clone().multiplyScalar(radius);lo.y=.03;const hi=axis.clone().multiplyScalar(.14);hi.y=height;const mid=lo.clone().lerp(hi,.48);bar(p,steel,lo,mid,.027);for(const s of [-1,1])bar(p,bronze,mid.clone().addScaledVector(side,.028*s),hi.clone().addScaledVector(side,.04*s),.026);bar(p,rubber,mid.clone().lerp(lo,.07),mid.clone().lerp(hi,.07),.052);bar(p,rubber,lo.clone().add(vec(0,-.01,0)),lo.clone().lerp(mid,.12),.022,.037)}cyl(p,steel,0,height,0,.205,.19,.09,12)}
function scanner(w,p){
 tripod(w,p);const base=group(p,0,1.62,0);lathe(base,w.m(c.dark,.45),0,0,0,[[.15,0],[.18,.015],[.18,.075],[.15,.095],[.15,.12]]);
 const rot=group(base,0,.12,0);const shell=w.m(0xd4dbcf,.23,.33),dark=w.m(c.black,.27,.44),blue=w.m(0x527f85,.31,.39);
 shape(rot,shell,[[-.21,.04],[-.18,0],[.17,0],[.21,.045],[.21,.56],[.155,.64],[-.15,.64],[-.21,.56]],.18,0,0,-.09,.027);
 box(rot,dark,0,.395,.112,.235,.415,.04);ball(rot,w.m(0x303b42,.45,.18),0,.395,.125,.14,.176,.12);
 box(rot,blue,0,.098,.106,.238,.086,.023);for(let i=0;i<5;i++)box(rot,dark,-.158+i*.078,.615,.092,.036,.012,.014);
 const optic=cyl(rot,w.m(0x4a8d95,.55,.12),0,.395,.238,.065,.07,.017);optic.rotation.x=Math.PI/2;
 for(const s of [-1,1]){for(let i=0;i<6;i++)box(rot,dark,s*.215,.18+i*.046,0,.011,.016,.12);bar(rot,dark,vec(s*.128,.61,0),vec(s*.125,.75,0),.032)}bar(rot,dark,vec(-.125,.75,0),vec(.125,.75,0),.036);
 return rot
}
function satellite(w,p){const core=w.m(0xb59967,.48,.43),panel=w.m(0x334e76,.42,.30),trim=w.m(0x93bfc7,.48,.33);box(p,core,0,0,0,.41,.41,.45);for(const s of [-1,1]){bar(p,trim,vec(s*.1,0,0),vec(s*.45,0,0),.029);box(p,panel,s*.74,0,0,.68,.035,.41);for(let i=0;i<=6;i++)box(p,trim,s*(.4+i*.11),.021,0,.009,.009,.41);for(let j=0;j<4;j++)box(p,trim,s*.74,.02,(j-1.5)*.13,.68,.009,.007)}cyl(p,trim,0,-.25,0,.12,.19,.14,20);bar(p,core,vec(0,-.27,0),vec(0,-.49,0),.03,.018)}
slides[6]=ctx=>{
 const w=new World(ctx),env=w.layer(),model=w.layer();let mode=0,sats=6,obstacle=false,inspect=false;disk(w,env,5.5);
 const base=vec(-2.6,0,.3),rover=vec(1.65,0,1.6),p1=group(env,...base.toArray()),p2=group(env,...rover.toArray());receiver(w,p1);tripod(w,p1,1.21,.6);receiver(w,p2);const target=rover.clone().add(vec(0,2.25,0));
 const objects=[],pulses=[],beams=[],baseLines=[];const locations=[[-3.9,4.9,-.4],[3.9,4.25,-1.0],[-2.45,5.7,-3.5],[3.5,6,2.5],[.95,6.7,-3.3],[-3.3,5.25,3.3],[-.25,7.15,2.0],[4.85,4.8,.5]];
 for(let i=0;i<8;i++){const pt=vec(...locations[i]),obj=group(env,...locations[i]);obj.rotation.set(-.28,i*.57,-.19+i%3*.15);satellite(w,obj);objects.push(obj);beams.push(line(env,[pt,target],c.mint,.5));baseLines.push(line(env,[pt,base.clone().add(vec(0,2.25,0))],0x888f9a,.28));pulses.push(ball(env,w.m(0xd9ffdf),0,0,0,.055,.055,.055))}
 const wall=group(env,2.5,0,-.45);box(wall,w.m(0x56605a),0,.94,0,2.1,1.88,1);for(let x=-.75;x<1;x+=.45)box(wall,w.m(0x89b5ad),x,1.1,.51,.26,.33,.025);wall.visible=false;
 const uncertainty=group(env,rover.x,.05,rover.z);for(const [r,alpha] of [[1,.9],[.72,.42],[.44,.2]])ring(uncertainty,0,.013,0,r,r*.69,0xf9c378,alpha);const fill=cyl(uncertainty,new T.MeshBasicMaterial({color:0xe0aa62,transparent:true,opacity:.12,depthWrite:false}),0,0,0,1,1,.004,64);fill.scale.z=.69;
 const link=line(env,[base.clone().add(vec(0,1.65,0)),rover.clone().add(vec(0,1.65,0))],0xffbf68,.9),corr=ball(env,w.m(0xffdc9f),0,0,0,.087,.087,.087);
 w.tag(env,base.clone().add(vec(0,2.52,0)),'Բազային կայան');w.tag(env,rover.clone().add(vec(0,2.52,0)),'Շարժական ընդունիչ');
 receiver(w,model);block(w.panel,'map-intro','Արբանյակների ազդանշաններով ընդունիչը որոշում է իր դիրքը։ RTK եղանակով այն միաժամանակ օգտագործում է նաև հայտնի կոորդինատներով բազային կայանի դիտարկումները։');
 const set=buttons(w.panel,['Սովորական GNSS','RTK ճշգրտում'],i=>{mode=i;refresh()});
 range(w.panel,'Արբանյակների թիվը',3,8,sats,v=>{sats=v;refresh()});const lbl=document.createElement('label'),chk=document.createElement('input');chk.type='checkbox';lbl.className='map-control-label';lbl.append(chk,' Երկնքի մի մասը փակ է');w.panel.append(lbl);chk.onchange=()=>{obstacle=chk.checked;refresh()};
 const status=block(w.panel,'map-stat');block(w.panel,'map-small','Պարզեցված պատկերում․ օղակը ցույց է տալիս դիրքի պայմանական անորոշությունը։');
 const home=[0,2.8,0,9.6,.61,.33];instrumentView(w,model,env,home,[0,1.48,0,2.42,.52,.19],[
 ['Ալեհավաք',vec(.04,2.33,0),'Ընդունում է արբանյակներից եկող ռադիոազդանշանները։'],['Կառավարիչ',vec(-.08,1.31,.17),'Պահպանում է կետերի կոորդինատներն ու դիտարկման տվյալները։'],['Գեոդեզիական ձող',vec(.05,.74,0),'Պահում է ալեհավաքը չափվող կետի վերևում՝ չափված բարձրության վրա։']
 ],'',v=>{inspect=v});
 info(w.panel,'Դիտարկման պայմաններ և կիրառություն','Սովորական տարածական լուծման համար անհրաժեշտ են առնվազն չորս անկախ դիտարկումներ՝ երեք կոորդինատ և ընդունիչի ժամացույցի շեղումը որոշելու համար։ Ճշտությունը կախված է նաև արբանյակների դասավորությունից, ազդանշանի անդրադարձումներից և կապի հուսալիությունից։ RTK-ն կիրառում են հանույթի և նախագծային կետերի տեղանշման ժամանակ։');
 function refresh(){set(mode);const seen=sats-(obstacle?2:0),valid=seen>=4;wall.visible=obstacle;for(let i=0;i<8;i++){const visible=i<sats,usable=i<seen;objects[i].visible=visible;beams[i].visible=pulses[i].visible=usable;baseLines[i].visible=!!mode&&visible}uncertainty.visible=valid;uncertainty.scale.setScalar((mode?.34:1.08)*Math.sqrt(6/Math.max(1,seen))*(obstacle?1.8:1));link.visible=corr.visible=!!mode;status.textContent='Տեսանելի՝ '+seen+' · '+(!valid?'Դիտարկումները բավարար չեն տարածական լուծման համար։':mode?'Բազային և շարժական ընդունիչները համատեղ մշակում են կրող ալիքի փուլի չափումները։':'Դիրքը հաշվարկվում է ազդանշանների անցման ժամանակներից ստացված կեղծ հեռավորություններով։');w.dirty=true}refresh();
 w.onTick=()=>{if(inspect||ctx.reduced)return false;for(let i=0;i<8;i++){pulses[i].position.copy(objects[i].position).lerp(target,(w.now*.35+i*.13)%1)}corr.position.copy(base).lerp(rover,(w.now*.47)%1).y=1.65;return true};return ()=>w.dispose()
};
function stoneTexture(w){const cv=document.createElement('canvas');cv.width=512;cv.height=256;const a=cv.getContext('2d');a.fillStyle='#706557';a.fillRect(0,0,512,256);let seed=314;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);for(let j=0;j<8;j++)for(let i=-1;i<9;i++){const v=Math.round(rand()*25);a.fillStyle='rgb('+(158+v)+','+(130+v)+','+(110+v)+')';const x=i*64+(j%2)*32,y=j*32;a.fillRect(x+1,y+1,62,30);a.fillStyle='rgba(255,243,215,.18)';a.fillRect(x+2,y+1,60,1);for(let n=0;n<60;n++){a.fillStyle=rand()>.5?'rgba(24,31,30,.09)':'rgba(255,241,213,.12)';a.fillRect(x+rand()*63,y+rand()*32,rand()*3,1)}}const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;return tex}
function chapel(w,parent){
 const stone=new T.MeshStandardMaterial({color:0xfff0dc,map:stoneTexture(w),roughness:.9,side:T.DoubleSide}),ridge=w.m(0xad8265,.06,.72),shadow=w.m(0x3b4745,.07,.85),roof=w.m(0x6f6c69,.23,.70),trim=w.m(0xc5a58b,.06,.73);const root=group(parent);
 for(let i=0;i<3;i++)box(root,trim,0,.11+i*.16,0,6.8-i*.32,.18,4.6-i*.32);
 box(root,stone,0,1.32,0,5.65,1.78,3.15);box(root,stone,.1,1.38,0,2.62,1.9,3.89);box(root,trim,0,2.19,0,5.82,.13,3.32);
 function gable(length,width,height,y,x,z,turn=0){const g=group(root,x,y,z);g.rotation.y=turn;shape(g,roof,[[-width/2,0],[0,height],[width/2,0]],length,0,0,-length/2,.02)}
 gable(5.85,3.55,.94,2.22,0,0,Math.PI/2);gable(4.04,2.89,.93,2.34,.1,0);
 const dome=group(root,.1,3.0,0);cyl(dome,trim,0,.08,0,1.26,1.28,.16,12);cyl(dome,stone,0,.47,0,1.11,1.11,.79,12);cyl(dome,trim,0,.89,0,1.26,1.17,.12,12);cyl(dome,roof,0,1.51,0,.07,1.36,1.20,12);cyl(dome,trim,0,2.13,0,.08,.11,.08,12);
 for(let i=0;i<12;i++){const a=(i+.5)*TAU/12,slot=group(dome,Math.sin(a)*1.075,.17,Math.cos(a)*1.075);slot.rotation.y=a;shape(slot,shadow,[[-.092,0],[-.092,.42],[-.065,.49],[0,.53],[.065,.49],[.092,.42],[.092,0]],.014,0,0,.002,.0);const pa=vec(Math.sin(i*TAU/12)*1.347,.93,Math.cos(i*TAU/12)*1.347);bar(dome,roof,pa,vec(0,2.16,0),.021,.012)}
 function arch(p,x,y,z,width,height){const g=group(p,x,y,z),r=width/2;const path=[[-r,0],[-r,height-r]];for(let i=0;i<=18;i++){const a=Math.PI-i*Math.PI/18;path.push([r*Math.cos(a),height-r+r*Math.sin(a)])}path.push([r,0]);shape(g,shadow,path,.03,0,0,0,0);for(const s of [-1,1])box(g,trim,s*(r+.05),(height-r)/2,.038,.08,height-r,.095);for(let i=0;i<11;i++){const a0=Math.PI*i/11+.018,a1=Math.PI*(i+1)/11-.018;const points=[[r*Math.cos(a0),r*Math.sin(a0)],[(r+.1)*Math.cos(a0),(r+.1)*Math.sin(a0)],[(r+.1)*Math.cos(a1),(r+.1)*Math.sin(a1)],[r*Math.cos(a1),r*Math.sin(a1)]];shape(g,trim,points,.083,0,height-r,0,0)}}
 arch(root,.1,.45,1.97,.78,1.58);for(const end of [-1,1]){const face=group(root,end*2.84,.0,0);face.rotation.y=end*Math.PI/2;arch(face,0,1.05,.01,.26,.78);for(let i=0;i<2;i++)arch(root,end*(1.61+i*.77),1.07,1.59,.26,.75)}
 for(const x of [-2.68,-1.43,1.49,2.68])box(root,ridge,x,1.25,1.61,.105,1.62,.102);
 // Raised stone bands, window mullions and standing seams give the scanner
 // real relief to sample around the openings, cornice and roof junctions.
 const joint=w.m(0x5b6262,.38,.57), sill=w.m(0xb99478,.08,.74);
 for(const sign of [-1,1]){
   box(root,sill,0,2.075,sign*1.601,5.67,.059,.082);
   for(const x of [-2.38,-1.61,1.61,2.38]){
     box(root,sill,x,1.047,sign*1.607,.49,.058,.14);
     box(root,joint,x,1.409,sign*1.635,.022,.64,.014);
   }
   for(let k=0;k<17;k++){
     const x=-2.78+k*.347;
     if(Math.abs(x-.1)>1.43)bar(root,joint,vec(x,2.263,sign*1.75),vec(x,3.161,0),.010);
   }
   for(let k=0;k<7;k++){
     const z=sign*(.98+k*.16);
     bar(root,joint,vec(-1.33,2.365,z),vec(.10,3.278,z),.011);
     bar(root,joint,vec(.10,3.278,z),vec(1.53,2.365,z),.011);
   }
   for(let j=0;j<11;j++){
     const x=-2.67+j*.535;
     if(Math.abs(x-.1)>1.36)box(root,trim,x,2.119,sign*1.63,.13,.102,.115);
   }
 }
 const door=w.m(0x574c44,.05,.85);
 for(let j=0;j<9;j++){const x=(j-4)*.074;const height=1.15+Math.sqrt(Math.max(0,.37*.37-x*x));box(root,door,.1+x,.451+height/2,2.004,.066,height,.014);}
 box(root,joint,.1,1.07,2.019,.016,1.21,.012);
 for(const sign of [-1,1])box(root,trim,.1+sign*.09,1.12,2.033,.02,.081,.02);
 return root
}
/* Rasterise the first return of each beam, retaining its supporting facet.
   The source facet is available because this is a synthetic range experiment. */
function scanFacets(root){
 root.updateWorldMatrix(true,true);
 const faces=[];
 root.traverse(o=>{
   if(!o.isMesh)return;
   const geo=o.geometry,pos=geo.attributes.position,idx=geo.index;
   const vertices=Array.from({length:pos.count},(_,i)=>vec().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld));
   for(let i=0;i<(idx?idx.count:pos.count);i+=3){
     const at=j=>vertices[idx?idx.getX(i+j):i+j];
     faces.push({vertices:[at(0),at(1),at(2)],support:[]});
   }
 });
 return faces;
}
function captureStation(faces,eye,aim,nx,ny,keepCloud){
 const forward=aim.clone().sub(eye).normalize(),right=forward.clone().cross(vec(0,1,0)).normalize(),up=right.clone().cross(forward).normalize();
 const projected=new Map();
 let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
 for(const face of faces)for(const vertex of face.vertices){
   if(projected.has(vertex))continue;
   const relative=vertex.clone().sub(eye),z=relative.dot(forward),x=relative.dot(right)/z,y=relative.dot(up)/z;
   projected.set(vertex,{x,y,inv:1/z});xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);
 }
 const f=.96*Math.min((nx-1)/(xmax-xmin),(ny-1)/(ymax-ymin));
 const ox=(nx-1-f*(xmax+xmin))*.5,oy=(ny-1-f*(ymax+ymin))*.5;
 for(const point of projected.values()){point.x=ox+point.x*f;point.y=oy+point.y*f;}
 const depth=new Float64Array(nx*ny).fill(Infinity),owner=new Int32Array(nx*ny).fill(-1);
 const weightA=new Float32Array(nx*ny),weightB=new Float32Array(nx*ny);
 const triangles=faces.map(face=>face.vertices.map(vertex=>projected.get(vertex)));
 for(let id=0;id<faces.length;id++){
   const [a,b,c]=triangles[id],den=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);
   if(Math.abs(den)<1e-7)continue;
   const x0=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x))),x1=Math.min(nx-1,Math.floor(Math.max(a.x,b.x,c.x)));
   const y0=Math.max(0,Math.ceil(Math.min(a.y,b.y,c.y))),y1=Math.min(ny-1,Math.floor(Math.max(a.y,b.y,c.y)));
   for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){
     const u=((b.y-c.y)*(x-c.x)+(c.x-b.x)*(y-c.y))/den,v=((c.y-a.y)*(x-c.x)+(a.x-c.x)*(y-c.y))/den,w=1-u-v;
     if(Math.min(u,v,w)<0)continue;
     const z=1/(u*a.inv+v*b.inv+w*c.inv),k=x*ny+y;
     if(z<=0||z>=depth[k])continue;
     depth[k]=z;owner[k]=id;weightA[k]=u*a.inv*z;weightB[k]=v*b.inv*z;
   }
 }
 const pts=[],cols=[],ends=[];
 for(let x=0;x<nx;x++){
   for(let y=0;y<ny;y++){
     const k=x*ny+y,id=owner[k];if(id<0)continue;
     const face=faces[id],tri=triangles[id],u=weightA[k],v=weightB[k],w=1-u-v;
     face.support.push([u,v]);
     // A boundary sample may snap to its facet corner within one beam footprint.
     // No support polygon can cross to another face or bridge a depth break.
     for(let j=0;j<3;j++)if(Math.hypot(tri[j].x-x,tri[j].y-y)<=1.42)face.support.push([j===0?1:0,j===1?1:0]);
     const weights=[u,v,w];
     for(let j=0;j<3;j++){
       const b=tri[(j+1)%3],c=tri[(j+2)%3],dx=c.x-b.x,dy=c.y-b.y,len=Math.hypot(dx,dy);
       if(len<1e-6||Math.abs(dx*(b.y-y)-dy*(b.x-x))>len*.72||weights[j]>.5)continue;
       const sum=1-weights[j];face.support.push([j===0?0:u/sum,j===1?0:v/sum]);
     }
     if(keepCloud){
       const z=depth[k],point=eye.clone().addScaledVector(forward,z).addScaledVector(right,(x-ox)*z/f).addScaledVector(up,(y-oy)*z/f);
       pts.push(point.x,point.y,point.z);
       const h=cap(point.y/5,0,1),stripe=.74+.23*Math.sin(point.x*11+point.y*8);
       cols.push((.18+h*.61)*stripe,(.72+h*.13)*stripe,(.76-h*.34)*stripe);
     }
   }
   ends.push(pts.length/3);
 }
 return {pts,cols,ends,nx};
}
function measuredSurface(faces){
 const xyz=[];
 const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 for(const {vertices,support} of faces){
   if(support.length<3)continue;
   support.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
   function chain(sequence){
     const out=[];
     for(const q of sequence){
       while(out.length>=2&&turn(out[out.length-2],out[out.length-1],q)<=1e-8)out.pop();
       out.push(q);
     }
     out.pop();return out;
   }
   const hull=chain(support).concat(chain(support.reverse()));
   const [a,b,c]=vertices;
   const points=hull.map(([u,v])=>a.clone().multiplyScalar(u).addScaledVector(b,v).addScaledVector(c,1-u-v));
   for(let i=1;i<points.length-1;i++)for(const p of [points[0],points[i],points[i+1]])xyz.push(p.x,p.y,p.z);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geometry.computeVertexNormals();
 return geometry;
}
slides[7]=ctx=>{
 const w=new World(ctx),env=w.layer(),model=w.layer(),building=chapel(w,env),ground=group(env);disk(w,ground,5.45);
 // Extend the display base beneath the survey station outside the main disk.
 cyl(ground,w.m(0x24393c),4.2,-.20,4.7,1.25,1.15,.42,48);
 const key=w.scene.children.find(o=>o.isDirectionalLight);
 if(w.renderer&&key){
   w.renderer.shadowMap.enabled=true;w.renderer.shadowMap.type=T.PCFSoftShadowMap;
   w.renderer.shadowMap.autoUpdate=false;w.renderer.shadowMap.needsUpdate=true;
   key.castShadow=true;key.position.set(-4,7.5,5.3);key.shadow.mapSize.set(1024,1024);
   Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.3,far:24});
   key.shadow.bias=-.00035;key.shadow.normalBias=.012;
   building.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
   ground.traverse(o=>{if(o.isMesh)o.receiveShadow=true;});
   w.scene.children.filter(o=>o.isHemisphereLight).forEach(o=>o.intensity=1.30);
 }
 const station=group(env,4.2,0,4.7);station.scale.setScalar(1.02);const rot=scanner(w,station);scanner(w,model);
 const eye=vec(4.2,2.17,4.7),aim=vec(0,2.04,0),nx=w.renderer?430:255,ny=w.renderer?290:170;
 let facets=scanFacets(building),data=captureStation(facets,eye,aim,nx,ny,true);
 let mode=0,p=0,running=false,paused=false,density=70,inspecting=false;
 const pg=new T.BufferGeometry(),recon=group(env);
 function completeSurface(){
   if(!facets)return;
   for(const pos of [[-4.5,2.17,4.7],[-4.5,2.17,-4.7],[4.2,2.17,-4.7],[0,8.2,-5.0]])
     captureStation(facets,vec(...pos),aim,nx,ny,false);
   const geometry=measuredSurface(facets),surface=part(recon,geometry,new T.MeshStandardMaterial({color:0x73a79e,roughness:.47,metalness:.18,side:T.DoubleSide}));
   surface.add(new T.LineSegments(new T.EdgesGeometry(geometry,25),new T.LineBasicMaterial({color:0xb4eed5,transparent:true,opacity:.14})));
   facets=null;
 }
 const cloud=new T.Points(pg,new T.PointsMaterial({size:.018,vertexColors:true,transparent:true,opacity:.95,depthWrite:false}));env.add(cloud);
 const sweepGeometry=new T.BufferGeometry();
 const sweep=new T.Points(sweepGeometry,new T.PointsMaterial({color:0xc4efdb,size:.024,transparent:true,opacity:.78,depthWrite:false}));
 sweep.renderOrder=1;sweep.frustumCulled=false;env.add(sweep);
 const beam=line(env,[eye,aim],0xffdf84);const fanG=new T.BufferGeometry();fanG.setAttribute('position',new T.Float32BufferAttribute(9,3));const fan=part(env,fanG,new T.MeshBasicMaterial({color:0x7df6d5,side:T.DoubleSide,transparent:true,opacity:.11,depthWrite:false}));fan.frustumCulled=beam.frustumCulled=false;
 let endTable=[],count=0;function sample(){const a=[],b=[];endTable=[];let at=0;for(let x=0;x<data.nx;x++){for(;at<data.ends[x];at++){if(((at*73)%100)>=density)continue;a.push(data.pts[at*3],data.pts[at*3+1],data.pts[at*3+2]);b.push(data.cols[at*3],data.cols[at*3+1],data.cols[at*3+2])}endTable.push(a.length/3)}pg.dispose();pg.setAttribute('position',new T.Float32BufferAttribute(a,3));pg.setAttribute('color',new T.Float32BufferAttribute(b,3));pg.computeBoundingSphere();count=a.length/3}
 sample();
 const ghost=new T.Group(), ghostMat=new T.LineBasicMaterial({color:0x9bcabf,transparent:true,opacity:.13,depthWrite:false});
 building.updateWorldMatrix(true,true);
 building.traverse(o=>{if(o.isMesh&&(o.geometry.type==='BoxGeometry'||o.geometry.type==='CylinderGeometry')){const edge=new T.LineSegments(new T.EdgesGeometry(o.geometry,28),ghostMat);edge.applyMatrix4(o.matrixWorld);ghost.add(edge);}});
 env.add(ghost);
 block(w.panel,'map-intro','Սկաները յուրաքանչյուր անդրադարձից որոշում է հեռավորությունն ու ուղղությունը։ Ստացված կետերի ամպը պահպանում է ճակատի չափերն ու մանրամասները։');
 const set=buttons(w.panel,['Իրական տեսք','Կետերի ամպ','Եռաչափ մոդել'],i=>{mode=i;running=false;paused=false;p=i?1:0;update()});
 const launch=()=>{show(false);mode=1;p=0;running=true;paused=false;update()};
 const control=demoButtons(w.panel,'Սկսել սկանավորումը',launch,()=>{paused=!paused;update()},()=>{p=1;running=paused=false;mode=2;update()});
 range(w.panel,'Կետերի խտություն',10,100,density,v=>{density=v;sample();update()},' %');
 const status=block(w.panel,'map-stat');const home=[.34,1.92,.45,7.35,.60,.37];const show=instrumentView(w,model,env,home,[0,1.44,0,2.85,.56,.22],[
 ['Սկանավորող գլխիկ',vec(-.03,2.53,.02),'Պտտվելիս հաջորդաբար փոխում է չափման ուղղությունը։'],['Օպտիկական հանգույց',vec(.02,2.13,.23),'Ուղարկում է լազերային ազդանշանը և գրանցում անդրադարձը։'],['Եռոտանի',vec(.3,.83,.15),'Կայուն է պահում սկանավորման կայանը։']
 ],'',v=>{inspecting=v});
 info(w.panel,'Տեսանելիություն և կիրառություն','Այս ամպը պարունակում է միայն մեկ կայանից տեսանելի մակերևույթների առաջին անդրադարձները։ Եռաչափ մոդելի համար ավելացվում են չորս դիտակետեր, որոնցից մեկը բարձրադիր է։ Ուսումնական ալգորիթմը յուրաքանչյուր չափված կետ վերագրում է շենքի հայտնի նիստին և այդ նիստի վրա միացնում է նույն մակերևույթի չափումները։ Այս եղանակով կատարում են շենքերի չափագրում, շինարարական ստուգում և հուշարձանների վերականգնման փաստագրում։');
 function update(){set(mode);control(p,running,paused);if(building.visible!==(mode===0)&&w.renderer)w.renderer.shadowMap.needsUpdate=true;building.visible=mode===0;ghost.visible=running;cloud.visible=mode===1;recon.visible=mode===2;if(recon.visible)completeSurface();const x=cap(Math.floor(p*(data.nx-1)),0,data.nx-1);const displayed=running?endTable[x]:count;pg.setDrawRange(0,displayed);fan.visible=beam.visible=running;const lo=x?data.ends[x-1]:0,hi=data.ends[x];if(hi>lo){const idx=lo+Math.floor((hi-lo-1)*(.5+.49*Math.sin(p*TAU*29))),pt=i=>vec(data.pts[i*3],data.pts[i*3+1],data.pts[i*3+2]);const dest=pt(idx);beam.geometry.attributes.position.setXYZ(1,...dest.toArray());beam.geometry.attributes.position.needsUpdate=true;[eye,pt(lo),pt(hi-1)].forEach((v,i)=>fanG.attributes.position.setXYZ(i,...v.toArray()));fanG.attributes.position.needsUpdate=true;rot.rotation.y=Math.atan2(dest.x-eye.x,dest.z-eye.z)}else beam.visible=fan.visible=false;
 sweep.visible=running&&!ctx.reduced&&!!w.renderer;
 if(sweep.visible){
   if(sweepGeometry.attributes.position!==pg.attributes.position)sweepGeometry.setAttribute('position',pg.attributes.position);
   const start=x>2?endTable[x-3]:0;sweepGeometry.setDrawRange(start,displayed-start);
 }
 status.textContent=running?'Սկանավորում՝ '+Math.round(p*100)+' % · '+displayed.toLocaleString('hy-AM')+' կետ':mode===1?count.toLocaleString('hy-AM')+' կետ · մեկ կայանից տեսանելի մակերևույթ':mode===2?'Համադրված մակերևույթ · հինգ ուսումնական դիտակետ։':'Տուֆակերտ շինության ուսումնական մոդել · մեկ սկանավորման կայան';w.dirty=true}
 update();w.onTick=dt=>{if(running&&!paused&&!inspecting){p=Math.min(1,p+dt/(ctx.reduced?3:8));if(p===1){running=false;mode=2}update();return true}return false};return ()=>{data=null;key?.shadow?.map?.dispose();w.dispose()}
};
function drone(w,p){
 const pale=w.m(0xd7ded9,.24,.36),char=w.m(0x293a42,.45,.39),steel=w.m(0x75858b,.66,.31),lens=w.m(0x3b687c,.48,.17),trim=w.m(0xc5a66e,.37,.42);
 const hull=group(p,0,.35,0);ball(hull,char,0,-.03,0,.57,.23,.73);const top=ball(hull,pale,0,.072,-.04,.565,.2,.71);
 const hump=box(hull,pale,0,.174,-.17,.47,.135,.67);box(hull,char,0,.247,-.19,.32,.026,.45);for(let i=0;i<6;i++)box(hull,steel,0,.266,-.36+i*.061,.25,.006,.012);
 for(const s of [-1,1]){for(let i=0;i<5;i++)box(hull,char,s*(.47+i*.008),.056,-.38+i*.065,.019,.042,.033);bar(hull,char,vec(s*.325,.095,-.39),vec(s*.36,.4,-.54),.026,.02);cyl(hull,pale,s*.354,.40,-.54,.09,.073,.051,24);const camera=ball(hull,lens,s*.32,.04,.56,.081,.061,.049);camera.rotation.z=s*.15}
 const propellers=[];for(const s of [-1,1])for(const t of [-1,1]){
 const a=vec(s*.38,.075,t*.35),b=vec(s*(t===1?1.12:1.03),.123,t*.96),joint=a.clone().lerp(b,.36);
 bar(hull,char,a,b,.083,.059);bar(hull,pale,a,joint,.111,.096);bar(hull,trim,joint,joint.clone().lerp(b,.12),.088);
 cyl(hull,char,b.x,.17,b.z,.116,.099,.154);cyl(hull,steel,b.x,.253,b.z,.082,.095,.046);const blades=group(hull,b.x,.289,b.z);blades.rotation.y=(s+t)*.45+s*.3;
 for(const sign of [-1,1]){const outline=[[.038,-.032],[.20,-.061],[.48,-.07],[.60,-.022],[.61,.008],[.41,.038],[.14,.049],[.042,.03]].map(([x,y])=>[x*sign,y*sign]);const blade=shape(blades,char,outline,.014,0,0,0,.005);blade.rotation.x=Math.PI/2}cyl(blades,steel,0,.018,0,.039,.053,.036);propellers.push(blades);
 const legA=a.clone();legA.y=-.08;const legB=vec(s*.55,-.54,t*.41);bar(hull,steel,legA,legB,.04);bar(hull,char,legB.clone().add(vec(0,0,-.1)),legB.clone().add(vec(0,0,.1)),.044)
 }
 cyl(hull,char,0,-.237,.26,.11,.13,.15);bar(hull,steel,vec(-.18,-.25,.26),vec(-.18,-.41,.26),.041);bar(hull,steel,vec(-.18,-.39,.26),vec(.13,-.39,.26),.039);
 const gimbal=group(hull,0,-.39,.31);box(gimbal,char,0,0,0,.251,.205,.218);const rim=cyl(gimbal,steel,0,0,.129,.095,.10,.059);rim.rotation.x=Math.PI/2;const glass=cyl(gimbal,lens,0,0,.162,.077,.077,.009);glass.rotation.x=Math.PI/2;
 return propellers
}
const landH=(x,z)=>.19+1.25*Math.exp(-((x+3.5)**2/5+(z+1.8)**2/4.5))+.75*Math.exp(-((x-3.65)**2/6+(z+2.9)**2/2.7))+.28*Math.sin(x*.68-z*.31)+.12*Math.cos(x*.7+z*.94)-.58*Math.exp(-((x-3.3)**2/2.1+(z-2.0)**2/1.1));
const cell=.2,landW=5.4,landD=3.8;
function terrainY(x,z){const u=cap((x+landW)/cell,0,54-1e-6),v=cap((z+landD)/cell,0,38-1e-6),i=Math.floor(u),j=Math.floor(v),a=-landW+i*cell,b=-landD+j*cell,tx=u-i,tz=v-j;const h00=landH(a,b),h10=landH(a+cell,b),h01=landH(a,b+cell),h11=landH(a+cell,b+cell);return tx+tz<1?h00*(1-tx-tz)+h10*tx+h01*tz:h11*(tx+tz-1)+h01*(1-tx)+h10*(1-tz)}
function terrain(w,env){const land=group(env),pos=[],colors=[],heightCols=[],indices=[],cont=[];const color=new T.Color();
 for(let j=0;j<=38;j++)for(let i=0;i<=54;i++){const x=-landW+i*cell,z=-landD+j*cell,h=landH(x,z);pos.push(x,h,z);const n=Math.sin(i*22.1+j*6.71)*.018;const pool=(x-3.45)**2/1.65+(z-2.15)**2/1.0<1&&h<.02;const base=pool?0x548b94:h>.99?0x9b9779:h>.62?0x788768:0x688071;color.setHex(base).multiplyScalar(.98+n);colors.push(color.r,color.g,color.b);color.setHSL(.49-.39*cap((h+.4)/2.15,0,1),.34,.25+.32*cap((h+.4)/2.15,0,1));heightCols.push(color.r,color.g,color.b)}
 const p=i=>vec(pos[i*3],pos[i*3+1],pos[i*3+2]);for(let j=0;j<38;j++)for(let i=0;i<54;i++){const a=i+j*55,b=a+1,c=a+55,d=c+1;for(const tri of [[a,c,b],[b,c,d]]){indices.push(...tri);const vs=tri.map(p);for(let lvl=Math.ceil(Math.min(...vs.map(v=>v.y))/.25)*.25;lvl<=Math.max(...vs.map(v=>v.y));lvl+=.25){const hits=[];for(let k=0;k<3;k++){const q=vs[k],r=vs[(k+1)%3];if((q.y<lvl)===(r.y<lvl))continue;const v=q.clone().lerp(r,(lvl-q.y)/(r.y-q.y));v.y+=.014;hits.push(...v.toArray())}if(hits.length===6)cont.push(...hits)}}}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));const natural=new T.Float32BufferAttribute(colors,3),dem=new T.Float32BufferAttribute(heightCols,3);geo.setAttribute('color',natural);geo.setIndex(indices);geo.computeVertexNormals();const single=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.92});part(land,geo,single);
 const skirt=[];const edge=[...Array.from({length:55},(_,i)=>i),...Array.from({length:38},(_,j)=>(j+1)*55+54),...Array.from({length:54},(_,i)=>38*55+53-i),...Array.from({length:38},(_,j)=>(37-j)*55)];for(let i=1;i<edge.length;i++){const a=p(edge[i-1]),b=p(edge[i]),c=a.clone(),d=b.clone();c.y=d.y=-.65;for(const pt of [a,b,c,c,b,d])skirt.push(...pt.toArray())}const sk=new T.BufferGeometry();sk.setAttribute('position',new T.Float32BufferAttribute(skirt,3));sk.computeVertexNormals();part(land,sk,w.m(0x52625c));
 const contours=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(cont,3)),new T.LineBasicMaterial({color:0xffde9c,transparent:true,opacity:.9}));land.add(contours);
 const landmarks=group(land);
 const rz=x=>.36+Math.sin(x*.61)*.66;
 // Adjacent bands share both edges. Overlaid ribbons fought for the same depth.
 function roadBand(left,right,col){
   const xyz=[];
   for(let i=0;i<100;i++){
     const x0=-5.36+i*.107,x1=x0+.107;
     for(const [x,offset] of [[x0,left],[x0,right],[x1,left],[x1,left],[x0,right],[x1,right]]){
       const z=rz(x)+offset;
       xyz.push(x,terrainY(x,z)+.026,z);
     }
   }
   const geom=new T.BufferGeometry();
   geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geom.computeVertexNormals();
   part(landmarks,geom,w.m(col));
 }
 roadBand(-.195,-.1275,0xaba69a);roadBand(-.1275,.1275,0x677576);roadBand(.1275,.195,0xaba69a);
 function foundation(x,z,width,depth,top){
   let low=top;
   for(let i=0;i<=6;i++)for(let j=0;j<=6;j++)
     low=Math.min(low,terrainY(x+width*(i/6-.5),z+depth*(j/6-.5)));
   box(landmarks,w.m(0x938a79),x,(top+low-.04)/2,z,width,top-low+.04,depth);
 }
 const house=(x,z,s)=>{
   const h=terrainY(x,z),g=group(landmarks,x,h,z);
   g.scale.setScalar(s);foundation(x,z,.67*s,.51*s,h);
   box(g,w.m(0xd0bc9c),0,.23,0,.67,.46,.51);
   const roof=shape(g,w.m(0x927f6f),[[-.31,0],[0,.20],[.31,0]],.74,-.37,.46,0,0);
   roof.rotation.y=Math.PI/2;
   for(const i of [-1,1])box(g,w.m(0x4b6262),i*.17,.26,.262,.12,.14,.012);
 };
 for(const a of [[.4,-1,.9],[1.4,-1.25,1],[-1.95,2.08,.87],[-2.82,2.09,1.12],[-3.45,1.46,.77]])house(...a);
 for(let i=0;i<32;i++){const x=Math.sin(i*34.12)*4.9,z=Math.sin(i*18.17+.4)*3.3;if(Math.abs(z-rz(x))<.45||x>1&&z>-.9||x<-.7&&z>.8||x>-.1&&x<2&&z<0)continue;const g=group(landmarks,x,terrainY(x,z),z);cyl(g,w.m(0x796349),0,.15,0,.037,.047,.30,6);cyl(g,w.m(i%2?0x4a6c5b:0x527860),0,.42,0,.012,.19,.53,7);cyl(g,w.m(0x64806b),0,.59,0,.014,.14,.39,7)}
 const site=group(landmarks,-.28,terrainY(-.28,2.4)+.02,2.4);foundation(-.28,2.4,1.71,1.13,site.position.y);box(site,w.m(0xb59876),0,.032,0,1.71,.065,1.13);for(const x of [-.59,0,.59])for(const z of [-.39,.39])box(site,w.m(0xc2b7a3),x,.33,z,.091,.63,.091);for(const z of [-.39,.39])box(site,w.m(0xa8a394),0,.65,z,1.3,.09,.096);
 const grid=group(land);for(let i=-5;i<=5;i++){line(grid,Array.from({length:39},(_,j)=>{const z=-3.8+j*.2;return vec(i,terrainY(i,z)+.05,z)}),0xd4eece,.48)}for(let j=-3;j<=3;j++)line(grid,Array.from({length:55},(_,i)=>{const x=-5.4+i*.2;return vec(x,terrainY(x,j)+.05,j)}),0xd4eece,.48);
 return {land,landmarks,grid,contours,mode(i){geo.setAttribute('color',i===2||i===3?dem:natural);contours.visible=i===3;grid.visible=i===3;landmarks.visible=i!==2}}
}
slides[8]=ctx=>{
 const w=new World(ctx),env=w.layer(),model=w.layer(),land=terrain(w,env),air=group(env,-2.6,2.76,.8);air.scale.setScalar(.82);const blades=drone(w,air);drone(w,model);
 const flight=group(env),footprints=group(flight),rows=[],frames=[];for(let j=0;j<3;j++){const row=[];for(let i=0;i<6;i++){const x=-3.72+(j%2?5-i:i)*1.49,z=-2+j*1.95;row.push(vec(x,3.45,z));frames.push([x,z])}rows.push(row)}const route=rows.flat();const path=line(flight,route,0xd9c693,.51);
 for(let i=0;i<frames.length;i++){const [x,z]=frames[i],ww=1.28,dd=1.28,g=group(footprints);const corners=[[x-ww,z-dd],[x+ww,z-dd],[x+ww,z+dd],[x-ww,z+dd]],rim=[];for(let j=0;j<4;j++)for(let s=0;s<10;s++){const a=corners[j],b=corners[(j+1)%4],xx=mix(a[0],b[0],s/10),zz=mix(a[1],b[1],s/10);rim.push(vec(xx,terrainY(xx,zz)+.035,zz))}rim.push(rim[0]);line(g,rim,0xabf8d3,.85);
 const vertices=[],N=8;for(let a=0;a<N;a++)for(let b=0;b<N;b++)for(const [ia,ib] of [[a,b],[a,b+1],[a+1,b],[a+1,b],[a,b+1],[a+1,b+1]]){const xx=x-ww+2*ww*ia/N,zz=z-dd+2*dd*ib/N;vertices.push(xx,terrainY(xx,zz)+.03+i*.0005,zz)}const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));part(g,geom,new T.MeshBasicMaterial({color:0x91dabc,transparent:true,opacity:.12,depthWrite:false,side:T.DoubleSide}));g.visible=false}
 const fov=[];for(let i=0;i<4;i++){const obj=line(flight,[vec(),vec()],0xeed19a,.58);obj.frustumCulled=false;fov.push(obj)}
 const topo=group(env);for(const [x,z] of [[-3.6,-2],[2.8,-2],[-.8,1.55]]){const h=terrainY(x,z);w.tag(topo,vec(x,h+.09,z),(800+h*10).toFixed(1)+' մ');cyl(topo,w.m(0xf7e6bf),x,h+.075,z,.039,.039,.055,12)}
 // The two-meter scene segment spans 20 meters in the local plan.
 const sy=1.8,sx=2.4,sz=3.3;line(topo,[vec(sx,sy,sz-.12),vec(sx,sy,sz+.06),vec(sx+2,sy,sz+.06),vec(sx+2,sy,sz-.12)],0xffdeb0);w.tag(topo,vec(sx+1,sy,sz-.05),'20 մ');w.tag(topo,vec(4.85,1.5,-3.2),'↑ Հյուսիս');
 let mode=0,progress=0,running=false,paused=false,inspect=false;
 block(w.panel,'map-intro','Համընկնող օդալուսանկարներում նույն կետը երևում է տարբեր դիտակետերից։ Այդ պատկերներով կարելի է վերականգնել մակերևույթը և կազմել հատակագիծ։');
 const modes=['Տեղանքի իրական տեսք','Օրթոֆոտոհատակագիծ','Ռելիեֆի թվային մոդել','Տեղագրական հատակագիծ'];
 const home=[0,1.29,0,8.4,.49,.54],topHome=[0,0,0,8.55,0,Math.PI/2-.0001];const set=buttons(w.panel,modes,i=>{running=paused=false;progress=0;show(false);applyMode(i,true);update()});
 const play=()=>{show(false);running=true;paused=false;progress=0;applyMode(0,true);update()};
 const control=demoButtons(w.panel,'Սկսել օդալուսանկարահանումը',play,()=>{paused=!paused;update()},()=>{running=paused=false;progress=1;applyMode(3,true);update()});const status=block(w.panel,'map-stat');const legend=block(w.panel,'map-small','Դեղին գծեր՝ հորիզոնականներ՝ 2,5 մ քայլով։ Ցանցի կողմը 10 մ է։ Թվերը բարձրություններն են պայմանական հաշվարկման մակերևույթի նկատմամբ։');
 const show=instrumentView(w,model,env,home,[0,.30,0,3.75,.60,.37],[
 ['Պտուտակ',vec(-1.03,.72,.92),'Ստեղծում է թռիչքի համար անհրաժեշտ վերամբարձ ուժը։'],['Տեսախցիկ',vec(.05,-.04,.52),'Գրանցում է համընկնող պատկերների շարքը։ Կախոցը կայունացնում է դիտման ուղղությունը։'],['Ալեհավաք',vec(.35,.78,-.53),'Ընդունում է նավիգացիոն ազդանշաններ՝ սարքի դիրքը գնահատելու համար։'],['Դիտման տվիչ',vec(.32,.40,.6),'Օգնում է սարքին հայտնաբերել շրջակա խոչընդոտները։']
 ],'',open=>{inspect=open;if(!open)applyMode(mode,true)});
 info(w.panel,'Մշակման ընթացքը','Համանուն կետերի համադրմամբ որոշվում են տեսախցիկների դիրքերը և կետերի տարածական կոորդինատները։ Հենակետերը կապում են արդյունքը տեղական համակարգին։ Օրթոպատկերի համար ուղղում են թեքման և ռելիեֆի ազդեցությունը։ Ռելիեֆի թվային մոդելում առանձնացնում են գետնի մակերևույթը։ Ցուցադրված արդյունքները հաշվարկված են ուսումնական տեղանքից․ իրական լուսանկարների վերակառուցում չի կատարվում։');
 function applyMode(i,reset){mode=i;land.mode(i);set(i);topo.visible=i===3;air.visible=i===0;flight.visible=i===0;legend.hidden=i!==3;w.lockTop=i===1||i===3;if(reset)w.preset(...(w.lockTop?topHome:home));w.dirty=true}
 function update(){control(progress,running,paused);const flightT=cap((progress-.11)/.58,0,1),at=flightT*(route.length-1),n=Math.min(route.length-2,Math.floor(at));const count=running&&progress>=.11?Math.min(18,Math.floor(at)+1):0;
 if(running){const i=progress<.77?0:progress<.85?1:progress<.94?2:3;if(i!==mode)applyMode(i,true);air.position.copy(route[n]).lerp(route[n+1],at-n);if(progress<.11)air.position.y=mix(terrainY(route[0].x,route[0].z)+.24,3.45,progress/.11);air.rotation.y=Math.atan2(route[n+1].x-route[n].x,route[n+1].z-route[n].z);status.textContent=progress<.11?'Անօդաչու սարքը բարձրանում է։':progress<.69?'Օդալուսանկարահանում · '+count+' / 18 կադր':progress<.77?'Համանուն կետերի համադրում և տարածական կապակցում։':progress<.85?'Պատկերների ուղղում և օրթոֆոտոհատակագծի կազմում։':progress<.94?'Գետնի կետերի առանձնացում և բարձրությունների հաշվարկ։':'Հավասար բարձրությամբ կետերից կառուցվում են հորիզոնականները։'}else{air.position.set(-2.6,2.76,.8);air.rotation.y=.25;status.textContent=['Ուսումնական տեղանք · ճանապարհ, ջրային տարածք և կառուցվող շենք։','Ուղղահայաց պրոյեկցիա · միատեսակ մասշտաբով պայմանական օրթոպատկեր։','Գույներով պատկերված է գետնի բարձրությունը՝ առանց շենքերի և ծառերի։','Պայմանական տեղական համակարգ · հատակագծի հյուսիսը վերևում է։'][mode]}
 path.visible=running&&progress<.77;footprints.children.forEach((g,i)=>g.visible=running&&i<count);const dx=air.position.x,dz=air.position.z;for(let i=0;i<4;i++){const q=fov[i];q.visible=mode===0&&(!running||progress>=.11&&progress<.69);const x=dx+(i===0||i===3?-1.28:1.28),z=dz+(i<2?-1.28:1.28);q.geometry.attributes.position.setXYZ(0,dx,air.position.y+.03,dz);q.geometry.attributes.position.setXYZ(1,x,terrainY(x,z)+.046,z);q.geometry.attributes.position.needsUpdate=true}w.dirty=true}
 applyMode(0,true);update();w.onTick=dt=>{if(inspect)return false;if(running&&!paused){progress=Math.min(1,progress+dt/(ctx.reduced?4.5:12));if(progress>=1){running=false;applyMode(3,true)}update()}if(mode===0&&!paused&&!ctx.reduced){blades.forEach((b,i)=>b.rotation.y+=dt*(i%2?-1:1)*12);return true}return running&&!paused};return ()=>w.dispose()
};
})();
