(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const mix = (a, b, t) => a + (b-a)*t;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,n) => a.map(v=>v*n);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/(Math.hypot(...a)||1));
  const colors = {};
  function rgb(s) {
    if (!colors[s]) colors[s] = [0,2,4].map(i=>parseInt(s.slice(i,i+2),16)/255);
    return colors[s];
  }
  const pal = {rubber:'242e34', dark:'38474f', silver:'b2c1c4', light:'dce6e0', gold:'e4aa4c', aqua:'54c8c4', glass:'174963', brass:'a18f62', black:'182228'};
  class Geometry {
    constructor(){this.data=[];this.part=0;this.group=0;this.anchors=[];}
    tri(a,b,c,col,ns){
      const n=ns||unit(cross(sub(b,a),sub(c,a)));
      const color=rgb(col);
      [a,b,c].forEach((p,i)=>this.data.push(...p,...(Array.isArray(n[0])?n[i]:n),...color,this.part,this.group));
    }
    quad(a,b,c,d,col,n){this.tri(a,b,c,col,n);this.tri(a,c,d,col,n);}
    at(part,group,fn){const old=[this.part,this.group];this.part=part;this.group=group;fn();[this.part,this.group]=old;}
    anchor(id,group,p){this.anchors.push({id,group,p});}
    // A bevelled extrusion drawn from a traced housing profile.
    housing(outline,z0,z1,col,edge=.034){
      const cx=outline.reduce((v,p)=>v+p[0],0)/outline.length, cy=outline.reduce((v,p)=>v+p[1],0)/outline.length;
      const layers=[[z0,edge],[z0+edge,0],[z1-edge,0],[z1,edge]].map(([z,e])=>outline.map(([x,y])=>[x+(cx-x)*e*2.2,y+(cy-y)*e*2.2,z]));
      for(let k=0;k<3;k++)for(let i=0;i<outline.length;i++){
        const j=(i+1)%outline.length;this.quad(layers[k][i],layers[k][j],layers[k+1][j],layers[k+1][i],col);
      }
      for(let i=1;i<outline.length-1;i++){
        this.tri(layers[0][0],layers[0][i+1],layers[0][i],col);
        this.tri(layers[3][0],layers[3][i],layers[3][i+1],col);
      }
    }
    box(x,y,z,w,h,d,col,bevel=.02){
      const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,k=Math.min(bevel,w*.2,h*.2,d*.25);
      this.housing([[l+k,b],[r-k,b],[r,b+k],[r,t-k],[r-k,t],[l+k,t],[l,t-k],[l,b+k]],z-d/2,z+d/2,col,k);
    }
    tube(a,b,r1,r2,col,n=24){
      const axis=unit(sub(b,a)),u=unit(cross(Math.abs(axis[1])>.9?[1,0,0]:[0,1,0],axis)),v=cross(axis,u);
      for(let i=0;i<n;i++){
        const radial=j=>add(mul(u,Math.cos(j*TAU/n)),mul(v,Math.sin(j*TAU/n)));
        const r=radial(i),s=radial(i+1),p=add(a,mul(r,r1)),q=add(a,mul(s,r1)),t=add(b,mul(r,r2)),z=add(b,mul(s,r2));
        const normal=dir=>unit(add(dir,mul(axis,(r1-r2)/(Math.hypot(...sub(b,a))||1))));
        const nr=normal(r),ns=normal(s);
        this.tri(p,q,z,col,[nr,ns,ns]);this.tri(p,z,t,col,[nr,ns,nr]);
        this.tri(a,q,p,col,mul(axis,-1));this.tri(b,t,z,col,axis);
      }
    }
    profile(x,z,rings,col,n=40){
      for(let i=1;i<rings.length;i++){const [y0,r0]=rings[i-1],[y1,r1]=rings[i];this.tube([x,y0,z],[x,y1,z],r0,r1,col,n);}
    }
    rail(a,b,w,col){this.tube(a,b,w,w,col,8);}
  }
  function buildTripod(g,type){
    g.at(9,0,()=>{
      for(let i=0;i<3;i++){
        const f=i*TAU/3+.1, pos=(r,y,s=0)=>[Math.sin(f)*r+Math.cos(f)*s,y,Math.cos(f)*r-Math.sin(f)*s];
        for(const side of [-1,1]){
          g.rail(pos(.20,1.40,side*.062),pos(.62,.12,side*.061),.034,pal.silver);
          g.rail(pos(.22,1.37,side*.061),pos(.51,.38,side*.061),.027,type===0?'9c7951':'e9ad4d');
        }
        g.rail(pos(.44,.68),pos(.84,-.32),.035,pal.silver);
        g.tube(pos(.55,.38),pos(.595,.22),.081,.072,pal.dark,8);
        g.tube(pos(.77,-.17),pos(.87,-.39),.055,.013,pal.dark,12);
        g.tube(pos(.20,1.40,-.095),pos(.20,1.40,.095),.06,.06,pal.dark);
      }
      g.profile(0,0,[[1.36,.25],[1.39,.30],[1.46,.29],[1.48,.25]],pal.gold);
    });
    g.at(8,0,()=>{
      for(let i=0;i<3;i++){
        const f=i*TAU/3+.2,x=Math.sin(f)*.235,z=Math.cos(f)*.235;
        g.profile(x,z,[[1.47,.035],[1.51,.055],[1.52,.081],[1.56,.081],[1.58,.042],[1.61,.039]],pal.dark,20);
        for(let j=0;j<12;j++){const d=j*TAU/12;g.tube([x+.078*Math.sin(d),1.52,z+.078*Math.cos(d)],[x+.078*Math.sin(d),1.56,z+.078*Math.cos(d)],.005,.005,pal.silver,5);}
      }
    });
    g.at(7,0,()=>{
      g.profile(0,0,[[1.59,.27],[1.61,.34],[1.66,.34],[1.69,.30],[1.70,.24]],type===0?'64786f':pal.light);
      g.profile(0,0,[[1.684,.282],[1.70,.29],[1.727,.28],[1.735,.25]],pal.dark);
      g.profile(.23,.1,[[1.68,.05],[1.70,.05]],pal.aqua,16);
    });
  }
  function makeLens(g,y,z,r,group=2){
    g.lens={y,z:z+.046,r:r*.78,group};
    g.at(3,group,()=>{
      const ring=(z1,z2,r1,r2,c)=>g.tube([0,y,z1],[0,y,z2],r1,r2,c,40);
      ring(z-.12,z-.04,r*.92,r*1.07,pal.rubber);ring(z-.04,z+.01,r*1.07,r*1.07,pal.dark);
      ring(z+.01,z+.02,r*.94,r*.94,'76939b');ring(z+.02,z+.03,r*.89,r*.89,pal.black);
      ring(z+.03,z+.036,r*.76,r*.76,pal.glass);ring(z+.036,z+.039,r*.54,r*.54,'245c73');
      ring(z+.039,z+.041,r*.29,r*.29,'193c57');
      g.tube([-.27*r,y+.32*r,z+.042],[-.27*r,y+.32*r,z+.044],.12*r,.12*r,'92c0c3',16);
    });
  }
  function makeOcular(g,y,z,r,group=2){
    g.at(4,group,()=>{
      g.tube([0,y,z+.12],[0,y,z],r*.71,r*.8,pal.dark);
      for(let i=0;i<6;i++)g.tube([0,y,z-i*.012],[0,y,z-i*.012-.008],r*.85,r*.85,pal.rubber);
      g.tube([0,y,z-.07],[0,y,z-.085],r,r,pal.black);
      g.tube([0,y,z-.087],[0,y,z-.090],r*.58,r*.58,pal.glass);
    });
  }
  function makeConsole(g,x,y,z,w){
    g.at(5,1,()=>{
      g.box(x,y,z,w,.225,.09,pal.rubber,.025);
      g.box(x-w*.13,y,z+.048,w*.60,.166,.012,'a8caca',.006);
      g.box(x-w*.13,y+.055,z+.056,w*.53,.018,.005,'53838a',.002);
      for(let i=0;i<3;i++)g.box(x-w*.17,y+.019-i*.029,z+.057,w*(.26+i*.07),.008,.005,'3d636a',.001);
    });
    g.at(6,1,()=>{
      for(let j=0;j<4;j++)for(let i=0;i<3;i++){
        const px=x+w*.235+i*w*.077, py=y+.070-j*.046;
        g.box(px,py,z+.055,w*.061,.029,.021,j===3&&i===2?pal.gold:'8c9b9c',.006);
        g.box(px,py,z+.068,w*.023,.005,.002,pal.light,.001);
      }
    });
  }
  function buildTheodolite(g,type){
    const antique=type===0, digital=type!==0, total=type===4;
    const shell=antique?'748d80':total?'edb24d':'8ea7ae',front=antique?'8a9b8d':pal.light;
    const y=2.32;
    g.at(1,1,()=>{
      g.profile(0,0,[[1.72,.24],[1.75,.31],[1.82,.31],[1.855,.27]],pal.dark);
      g.profile(0,0,[[1.75,.311],[1.764,.313]],antique?pal.brass:pal.gold);
      g.box(0,1.90,0,.82,.20,.38,front,.075);
      for(const s of [-1,1]){
        const outline=[[.22,1.87],[.46,1.87],[.50,2.10],[.44,2.40],[.37,2.52],[.26,2.52],[.19,2.42],[.21,2.18]].map(([x,y])=>[x*s,y]);
        if(s<0)outline.reverse();g.housing(outline,-.17,.18,shell,.043);
        g.box(s*.365,2.095,.187,.170,.29,.024,front,.027);
        g.tube([s*.38,y,0],[s*.476,y,0],.136,.122,pal.dark,32);
        g.tube([s*.476,y,0],[s*.486,y,0],.091,.090,antique?pal.brass:front);
        for(const yy of [2.003,2.184])g.tube([s*.36,yy,.195],[s*.36,yy,.208],.012,.012,pal.dark,8);
        const p=[s*.475,2.02,-.04];g.tube(p,[s*.54,2.02,-.04],.061,.065,pal.rubber,20);
        if(digital)g.box(s*.36,2.37,-.16,.124,.22,.06,pal.dark,.02);
      }
      if(digital){
        for(const s of [-1,1]){
          g.housing([[.305*s,2.46],[.418*s,2.46],[.405*s,2.68],[.32*s,2.77],[.255*s,2.71],[.30*s,2.66]].map(p=>p),-.078,.07,pal.dark,.025);
        }
        g.box(0,2.731,0,.663,.096,.156,pal.dark,.043);
        g.box(0,2.786,0,.41,.018,.108,pal.rubber,.007);
      } else {
        g.profile(.13,.20,[[1.91,.026],[2.09,.026],[2.14,.036]],pal.brass,18);
      }
    });
    g.at(2,2,()=>{
      if(total){
        g.housing([[-.184,y-.117],[-.13,y-.16],[.13,y-.16],[.184,y-.105],[.184,y+.115],[.115,y+.185],[-.113,y+.185],[-.184,y+.12]],-.255,.212,front,.038);
        g.box(0,y+.187,-.01,.12,.038,.23,pal.dark,.012);
      }else{
        g.tube([0,y,-.25],[0,y,.235],.090,.142,antique?pal.dark:front,32);
        for(const z of [-.155,-.115])g.tube([0,y,z],[0,y,z+.018],.128,.128,antique?pal.brass:pal.rubber);
        g.tube([-.245,y,0],[.245,y,0],.085,.085,pal.dark);
      }
    });
    makeLens(g,y,total?.337:.294,total?.157:.136);
    makeOcular(g,y,-.281,.103);
    if(digital)makeConsole(g,0,1.956,.223,.73);
    [[1,1,[.46,2.18,.13]],[2,2,[-.12,y+.14,-.13]],[3,2,[0,y,.38]],[4,2,[0,y,-.38]],[7,0,[-.22,1.64,.15]],[8,0,[.054,1.54,.23]],[9,0,[.10,.82,.4]]].forEach(a=>g.anchor(...a));
    if(digital){g.anchor(5,1,[-.15,1.96,.29]);g.anchor(6,1,[.25,1.96,.29]);}
  }
  function buildLevel(g,type){
    const digital=type===3, y=2.077;
    g.at(1,1,()=>{
      g.profile(0,0,[[1.725,.22],[1.75,.255],[1.81,.25],[1.835,.17]],pal.dark);
      g.box(0,1.90,-.02,digital?.52:.40,.225,.63,digital?'42525b':'647970',.074);
      g.housing([[-.27,1.94],[-.215,1.89],[.22,1.89],[.275,1.965],[.265,2.12],[.17,2.225],[-.16,2.225],[-.26,2.14]],-.34,.275,digital?pal.gold:'81998a',.064);
      g.box(.25,2.004,-.075,.067,.15,.26,pal.rubber,.025);
      g.tube([.24,2.07,-.17],[.332,2.07,-.17],.092,.075,pal.rubber);
      for(const x of [.284,.298,.31])g.tube([x,2.07,-.17],[x+.005,2.07,-.17],.08,.08,pal.silver);
      if(digital){
        for(const z of [-.21,.17])g.box(0,2.24,z,.13,.16,.084,pal.dark,.02);
        g.box(0,2.316,-.019,.14,.072,.45,pal.dark,.026);
      }
    });
    g.at(2,1,()=>g.tube([0,y,-.3],[0,y,.32],.11,.137,pal.dark));
    makeLens(g,y,.37,.13,1);makeOcular(g,y,-.36,.093,1);
    if(digital)makeConsole(g,0,1.936,.298,.44);
    [[1,1,[.276,2.06,-.15]],[3,1,[0,y,.39]],[7,0,[-.22,1.64,.15]],[8,0,[.054,1.54,.23]],[9,0,[.10,.82,.4]]].forEach(a=>g.anchor(...a));
    if(digital)g.anchor(5,1,[-.12,1.936,.355]);
  }
  function buildReceiver(g){
    g.at(1,0,()=>{
      g.tube([0,-.39,0],[0,1.96,0],.037,.037,pal.dark,24);
      for(const yy of [.15,.57,.99,1.41])g.tube([0,yy,0],[0,yy+.21,0],.038,.038,pal.silver,24);
      g.profile(0,0,[[1.84,.042],[1.89,.085],[1.98,.10],[2.02,.275],[2.09,.332],[2.15,.338]],pal.dark);
      g.profile(0,0,[[2.142,.337],[2.177,.346],[2.224,.32],[2.257,.262],[2.275,.185],[2.281,.034]],pal.light,56);
      g.profile(0,0,[[2.123,.339],[2.142,.339]],pal.gold);
      g.box(.13,1.31,0,.29,.065,.085,pal.dark);
      g.box(.266,1.32,.02,.259,.387,.07,pal.rubber,.032);
      g.box(.266,1.37,.06,.207,.192,.015,'73b7bb',.009);
      for(let j=0;j<2;j++)for(let i=0;i<4;i++)g.box(.194+i*.048,1.236-j*.047,.065,.03,.026,.012,pal.silver,.004);
    });
  }
  function drawBase(g){
    g.at(0,0,()=>{
      g.profile(0,0,[[-.47,1.35],[-.445,1.405],[-.425,1.405],[-.406,1.39],[-.398,1.37]],'26383e',80);
      for(const radius of [1.27,1.32])for(let i=0;i<96;i++){
        const f=i*TAU/96,h=(i+1)*TAU/96;
        g.quad([radius*Math.cos(f),-.396,radius*Math.sin(f)],[(radius+.005)*Math.cos(f),-.396,(radius+.005)*Math.sin(f)],[(radius+.005)*Math.cos(h),-.396,(radius+.005)*Math.sin(h)],[radius*Math.cos(h),-.396,radius*Math.sin(h)],'607a7e',[0,1,0]);
      }
      for(let i=0;i<72;i++){
        const a=i*TAU/72,c=Math.cos(a),s=Math.sin(a),r=i%6===0?1.19:1.24;
        g.quad([1.27*c-.003*s,-.395,1.27*s+.003*c],[r*c-.003*s,-.395,r*s+.003*c],[r*c+.003*s,-.395,r*s-.003*c],[1.27*c+.003*s,-.395,1.27*s-.003*c],i%6===0?'b5a47e':'668286',[0,1,0]);
      }
    });
  }
  function buildStaff(g,x,bottom,group){
    g.at(10,group,()=>{
      g.box(x,bottom+1.325,0,.129,2.65,.057,pal.light,.01);
      for(let j=0;j<77;j++){
        const y=bottom+.04+j*.033;
        g.box(x,y,.032,j%7===0?.11:.088,j%4===0?.021:.009,.006,pal.black,.001);
      }
      g.box(x,bottom+.022,0,.15,.045,.093,pal.rubber,.008);
      g.tube([x,bottom-.25,0],[x,bottom-.06,0],.50,.47,'435750',32);
      g.tube([x,bottom-.06,0],[x,bottom,0],.47,.45,'6a7967',32);
    });
  }
  function buildModel(type,withStaff,base=true){
    const g=new Geometry();if(base)drawBase(g);
    if(type===5)buildReceiver(g);
    else {buildTripod(g,type);if(type===2||type===3)buildLevel(g,type);else buildTheodolite(g,type);}
    if(withStaff){
      buildStaff(g,-2.02,.577,0);buildStaff(g,2.02,.577,3);
      g.at(11,0,()=>g.rail([-2.02,2.077,.05],[2.02,2.077,.05],.009,'64e7d2'));
    }
    return g;
  }
  function levellingGround(view){
    if(!view.model)return;
    const T=window.THREE,geo=new T.PlaneGeometry(5.75,2.95,68,34);
    geo.rotateX(-Math.PI/2);
    const pos=geo.attributes.position,colors=[],tone=new T.Color();
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i);
      tone.setHSL(.36+.012*Math.cos(2*z),.13,.20+.07*(.5+.5*Math.sin(x*7.8+z*5.6)));
      colors.push(tone.r,tone.g,tone.b);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const earth=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}));
    view.model.add(earth);
    view.model.userData.rig.groups[0].children.forEach(o=>{if(o.userData.turntable)o.visible=false;});
    for(const [x,letter,group] of [[-2.02,'A',view.model],[2.02,'B',view.model.userData.rig.staff]]){
      const cv=document.createElement('canvas');cv.width=cv.height=80;const pen=cv.getContext('2d');
      pen.fillStyle='#142e31';pen.beginPath();pen.arc(40,40,34,0,TAU);pen.fill();pen.lineWidth=2;pen.strokeStyle='#c8dab6';pen.stroke();
      pen.textAlign='center';pen.textBaseline='middle';pen.fillStyle='#e8f1df';pen.font='bold 39px Arial';pen.fillText(letter,40,41);
      const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
      const flag=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));flag.position.set(x,.69,.34);flag.scale.set(.28,.28,1);group.add(flag);
    }
    view.updateGround=delta=>{
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),z=pos.getZ(i);
        const pad=cx=>Math.exp(-((x-cx)**2/.9+z*z/.78));
        pos.setY(i,-.417+.78*pad(-2.02)+(.78+delta)*pad(2.02)+.035*Math.sin(x*3+z*4)*Math.min(1,Math.abs(z)));
      }
      pos.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();view.dirty=true;
    };
  }
  const typeIds={station:4,level:3,gnss:5};
  function makeThree(g){
    const T=window.THREE,root=new T.Group(),head=new T.Group(),scope=new T.Group(),staff=new T.Group();
    root.add(head,staff);head.add(scope);scope.position.y=2.32;
    const groups=[root,head,scope,staff],batches=new Map(),colorsByPart=new Map();
    const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
    for(let i=0;i<g.data.length;i+=11){
      const a=g.data, part=a[i+9], group=a[i+10],key=part*4+group;
      if(!batches.has(key))batches.set(key,{p:[],n:[],c:[],part,group});
      const b=batches.get(key);b.p.push(a[i],a[i+1]-(group===2?2.32:0),a[i+2]);
      b.n.push(a[i+3],a[i+4],a[i+5]);b.c.push(linear(a[i+6]),linear(a[i+7]),linear(a[i+8]));
    }
    batches.forEach(({p,n,c,part,group})=>{
      const geo=new T.BufferGeometry();
      for(const [name,attr] of [['position',p],['normal',n],['color',c]])geo.setAttribute(name,new T.Float32BufferAttribute(attr,3));
      const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:part===3?.19:part===9?.39:.51,metalness:part===3?.27:part===9?.32:.12,side:T.DoubleSide});
      if(!colorsByPart.has(part))colorsByPart.set(part,[]);colorsByPart.get(part).push(mat);
      const component=new T.Mesh(geo,mat);
      component.userData.turntable=part===0;
      groups[group].add(component);
    });
    if(g.lens){
      const {y,z,r,group}=g.lens, cv=document.createElement('canvas');cv.width=cv.height=192;
      const pen=cv.getContext('2d'),coating=pen.createRadialGradient(90,96,8,94,94,96);
      [[0,'#050e19'],[.40,'#07202a'],[.64,'#174957'],[.76,'#102c40'],[.89,'#214849'],[1,'#080e17']].forEach(([t,s])=>coating.addColorStop(t,s));
      pen.fillStyle=coating;pen.fillRect(0,0,192,192);
      const sky=pen.createLinearGradient(0,15,125,141);sky.addColorStop(0,'#b6dad899');sky.addColorStop(.65,'#7eabc031');sky.addColorStop(1,'#7491a100');
      pen.fillStyle=sky;pen.beginPath();pen.moveTo(-10,18);pen.bezierCurveTo(46,12,92,83,170,68);pen.lineTo(150,91);pen.bezierCurveTo(78,92,42,32,-5,25);pen.fill();
      pen.strokeStyle='#749bab70';pen.lineWidth=1.5;pen.beginPath();pen.arc(97,100,82,.2,2.8);pen.stroke();
      const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
      const face=new T.Mesh(new T.CircleGeometry(r,56),new T.MeshBasicMaterial({map:tex}));
      face.position.set(0,group===2?0:y,z);groups[group].add(face);
    }
    root.userData.rig={head,scope,staff,groups,colorsByPart};
    return root;
  }
  window.GeoInstrumentModel=type=>makeThree(buildModel(typeIds[type]??4,false,false));
  const parts={
    1:['Իրանի պատյան','Պատյանը պաշտպանում է չափիչ հանգույցները և պահում դիտակն իր պտտման առանցքի վրա։'],
    2:['Դիտակ','Դիտակը պտտվում է հորիզոնական առանցքի շուրջը՝ թույլ տալով նշանառել տարբեր բարձրությունների վրա գտնվող կետեր։'],
    3:['Օբյեկտիվ','Օբյեկտիվը հավաքում է թիրախից եկող լույսը և կազմում դրա պատկերը դիտակի ներսում։'],
    4:['Ակնապակի','Ակնապակու միջոցով դիտորդը տեսնում է թիրախն ու թելացանցը։ Դրա կարգավորմամբ հստակեցնում է թելացանցի պատկերը։'],
    5:['Էկրան','Էկրանին երևում են դիտարկումների արդյունքներն ու չափման ընտրված կարգավորումները։'],
    6:['Ստեղնաշար','Ստեղներով ներմուծում են կայանի տվյալները, ընտրում չափման եղանակը և պահպանում արդյունքը։'],
    7:['Հիմնակ','Հիմնակը միացնում է գործիքը եռոտանուն և հնարավորություն տալիս կարգավորել նրա դիրքը։'],
    8:['Ամբարձիչ պտուտակներ','Երեք պտուտակների օգնությամբ ուղղաձիգ առանցքը բերում են ուղղալար դիրքի։'],
    9:['Եռոտանի','Եռոտանին ապահովում է գործիքի կայուն դիրքը չափման կետի նկատմամբ։']
  };
  const catalog=[
    ['Օպտիկական թեոդոլիտ','Անկյունների չափում','Հորիզոնական և ուղղաձիգ անկյուններ','Դիտորդը բաժանմունքների հաշվառքը կատարում է օպտիկական համակարգով և գրառում մատյանում։','Օպտիկական ընթերցում'],
    ['Էլեկտրոնային թեոդոլիտ','Անկյունների թվային հաշվառում','Հորիզոնական և ուղղաձիգ անկյուններ','Անկյունային տվիչների արդյունքը թվային տեսքով երևում է էկրանին։ Սա հեշտացնում է ընթերցումը։','Թվային հաշվառում'],
    ['Օպտիկական նիվելիր','Բարձրությունների փոխանցում','Հաշվարկաձողի ընթերցումներ և դրանց տարբերություն','Հորիզոնական նշանառման գծով դիտորդը կարդում է սանդղակը։ Պարզ և հուսալի միջոց է շինհրապարակի համար։','Տեսողական ընթերցում'],
    ['Թվային նիվելիր','Բարձրությունների թվային որոշում','Կոդային ձողի ընթերցումներ և վերազանցում','Գործիքը ճանաչում է ձողի կոդային պատկերը։ Ավտոմատ ընթերցումը կրճատում է գրանցման վրիպումները։','Կոդի ընթերցում'],
    ['Էլեկտրոնային տախեոմետր','Հանույթ և նշահարում','Երկու անկյուն և թեք հեռավորություն','Էլեկտրոնային հեռաչափի և անկյունային տվիչների տվյալներով գործիքը հաշվում և պահպանում է կետի կոորդինատները։','Կոորդինատների հաշվարկ'],
    ['GNSS ընդունիչ','Արբանյակային դիրքորոշում','Ազդանշանի անցման ժամանակի և կրող ալիքի փուլի դիտարկումներ','Մի քանի արբանյակների ազդանշաններից որոշվում է դիրքը։ Չափման համար անհրաժեշտ է բավարար երկնատեսություն։','Տարածական դիրքորոշում']
  ];
  function el(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;}
  function btn(parent,label,fn,cls=''){const b=el('button',cls,label);b.type='button';b.addEventListener('click',fn);parent.append(b);return b;}
  function dispose(model){if(model)model.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){o.material.map?.dispose();o.material.dispose();}});}
  class Viewer {
    constructor(ctx,type,staff=false,spots=false){
      this.ctx=ctx;this.type=type;this.staff=staff;this.spots=spots;this.yaw=.59;this.tilt=.18;this.zoom=1;
      this.cameraPose={};
      this.heading=0;this.pitch=0;this.aimHeading=0;this.aimPitch=0;this.selected=0;this.shift=.39;
      this.wrap=el('div','gi-view');ctx.stage.append(this.wrap);
      this.canvas=el('canvas','gi-canvas');this.canvas.setAttribute('aria-label','Գործիքի պտտվող եռաչափ մոդել');this.wrap.append(this.canvas);
      this.pins=el('div','gi-pins');this.wrap.append(this.pins);
      this.tools=el('div','gi-tools');ctx.stage.append(this.tools);
      this.fallback=false;this.dirty=true;
      const T=window.THREE;
      try{
        if(!T)throw Error();
        const gl=this.canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:false})||this.canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});
        if(!gl)throw Error();
        this.renderer=new T.WebGLRenderer({canvas:this.canvas,context:gl,alpha:true,antialias:true});
        this.renderer.setClearColor(0,0);
        this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(30,1,.02,100);
        this.scene.add(new T.HemisphereLight(0xfff4e5,0x809d9f,1.84));
        for(const [col,int,x,y,z] of [[0xffecc9,3.0,-3,6,5],[0xadf5ff,2.3,4,2,-4],[0xe3f1f4,.5,1,2,5]]){
          const l=new T.DirectionalLight(col,int);l.position.set(x,y,z);this.scene.add(l);
        }
      }catch(e){
        this.fallback=true;this.canvas.remove();this.canvas=el('canvas','gi-canvas');this.wrap.prepend(this.canvas);
        this.c2=this.canvas.getContext('2d');this.wrap.append(el('span','soft-mode','Պարզեցված պատկերում'));
      }
      this.setModel(type);
      this.navBtn('−','Փոքրացնել',()=>this.setZoom(this.zoom/1.15));
      this.navBtn('+','Խոշորացնել',()=>this.setZoom(this.zoom*1.15));
      this.navBtn('↺','Վերականգնել սկզբնական դիտանկյունը',()=>{this.yaw=.59;this.tilt=.18;this.setZoom(1);});
      this.navBtn('⛶','Դիտել ամբողջ էկրանով',async()=>{
        try{if(document.fullscreenElement===ctx.stage)await document.exitFullscreen();else await ctx.stage.requestFullscreen();}catch(e){ctx.stage.classList.toggle('gi-expanded');}this.dirty=true;
      });
      this.down=new Map();let pinch=0;
      this.wrap.addEventListener('pointerdown',e=>{
        if(e.target.closest('button'))return;
        this.wrap.setPointerCapture(e.pointerId);this.down.set(e.pointerId,[e.clientX,e.clientY]);pinch=0;
      });
      this.wrap.addEventListener('pointermove',e=>{
        const prev=this.down.get(e.pointerId);if(!prev)return;
        this.down.set(e.pointerId,[e.clientX,e.clientY]);
        if(this.down.size===2){const [p,q]=[...this.down.values()],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(pinch>0)this.setZoom(this.zoom*d/pinch);pinch=d;}
        else {this.yaw-=(e.clientX-prev[0])*.009;this.tilt=clamp(this.tilt+(e.clientY-prev[1])*.007,-.25,1.20);}
        this.dirty=true;
      });
      for(const ev of ['pointerup','pointercancel','lostpointercapture'])this.wrap.addEventListener(ev,e=>{this.down.delete(e.pointerId);pinch=0;});
      this.wrap.addEventListener('wheel',e=>{e.stopPropagation();e.preventDefault();this.setZoom(this.zoom*Math.exp(-clamp(e.deltaY,-150,150)*.0018));},{passive:false});
      this.ro=new ResizeObserver(()=>this.dirty=true);this.ro.observe(this.wrap);
      const frame=now=>{
        if(this.dead)return;
        const elapsed=clamp((now-(this.time||now))/1000,0,.10);this.time=now;
        const df=(this.aimHeading-this.heading+Math.PI*3)%TAU-Math.PI, dp=this.aimPitch-this.pitch;
        if(Math.abs(df)+Math.abs(dp)>.0003){
          const t=(this.ctx.reduced||this.fallback)?1:1-Math.exp(-elapsed*7);
          this.heading=(this.heading+df*t+TAU)%TAU;this.pitch+=dp*t;this.dirty=true;
        }
        if(GeoMotion.follow(this.cameraPose,{yaw:this.yaw,tilt:this.tilt,zoom:this.zoom},elapsed,this.ctx.reduced||this.fallback))this.dirty=true;
        if(this.dirty){this.draw();this.dirty=false;}this.raf=requestAnimationFrame(frame);
      };this.raf=requestAnimationFrame(frame);
    }
    navBtn(icon,label,cb){const b=btn(this.tools,icon,cb);b.title=label;b.setAttribute('aria-label',label);}
    setZoom(z){this.zoom=clamp(z,.72,3.8);this.dirty=true;}
    setModel(type){
      this.type=type;this.g=buildModel(type,this.staff);
      if(this.model){this.scene.remove(this.model);dispose(this.model);}
      if(!this.fallback){this.model=makeThree(this.g);this.scene.add(this.model);}
      this.pins.replaceChildren();this.markers=[];
      if(this.spots)this.g.anchors.forEach(a=>{
        const b=btn(this.pins,'',()=>this.select(a.id));b.title=parts[a.id][0];b.setAttribute('aria-label',parts[a.id][0]);
        b.dataset.id=a.id;this.markers.push([a,b]);
      });this.dirty=true;
    }
    select(id){
      this.selected=id;
      if(this.model)this.model.userData.rig.colorsByPart.forEach((mats,part)=>mats.forEach(m=>m.emissive.setHex(part===id?0x306451:0)));
      this.markers.forEach(([a,b])=>b.classList.toggle('active',id===a.id));this.onSelect?.(id);this.dirty=true;
    }
    transform(p,group){
      let [x,y,z]=p;
      if(group===2){const s=Math.sin(this.pitch),c=Math.cos(this.pitch),h=y-2.32;y=2.32+h*c+z*s;z=z*c-h*s;}
      if(group===1||group===2){const s=Math.sin(this.heading),c=Math.cos(this.heading);[x,z]=[x*c+z*s,-x*s+z*c];}
      if(group===3)y+=this.shift;
      return [x,y,z];
    }
    draw(){
      const w=this.wrap.clientWidth,h=this.wrap.clientHeight;if(!w||!h)return;
      const {yaw,tilt,zoom}=this.cameraPose;
      const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(tilt),cp=Math.cos(tilt);
      const targetY=this.staff?1.58+.12*this.shift:1.22+(zoom>1?Math.min(.82,(zoom-1)*.48):0);
      const distance=Math.max(this.staff?9.25:6.95,(this.staff?10.2:5.55)*h/w)/zoom;
      const right=[cy,0,-sy],up=[-sy*sp,cp,-cy*sp],fwd=[sy*cp,sp,cy*cp];
      const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
      const proj=p=>{const rel=[p[0],p[1]-targetY,p[2]],d=dot(rel,fwd),k=h/(2*Math.tan(Math.PI/12)*(distance-d));return [w/2+dot(rel,right)*k,h/2-dot(rel,up)*k,d];};
      const dpr=Math.min(window.devicePixelRatio||1,this.fallback?1:1.6);
      if(this.renderer){
        if(this.renderer.getPixelRatio()!==dpr)this.renderer.setPixelRatio(dpr);
        if(w!==this.lastW||h!==this.lastH)this.renderer.setSize(w,h,false);
        this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
        this.camera.position.set(sy*cp*distance,targetY+sp*distance,cy*cp*distance);this.camera.lookAt(0,targetY,0);
        if(this.field?.active)this.field.camera(w,h);
        const rig=this.model.userData.rig;rig.head.rotation.y=this.heading;rig.scope.rotation.x=-this.pitch;rig.staff.position.y=this.shift;
        this.renderer.render(this.scene,this.camera);
      } else if(this.c2){
        const c=this.c2,a=this.g.data;
        if(w!==this.lastW||h!==this.lastH){this.canvas.width=w;this.canvas.height=h;}
        c.clearRect(0,0,w,h);const faces=[];
        for(let i=0;i<a.length;i+=33){
          const vs=[0,11,22].map(j=>proj(this.transform([a[i+j],a[i+j+1],a[i+j+2]],a[i+10])));
          const area=(vs[1][0]-vs[0][0])*(vs[2][1]-vs[0][1])-(vs[1][1]-vs[0][1])*(vs[2][0]-vs[0][0]);
          if(Math.abs(area)<.19)continue;
          const n=sub(this.transform([a[i+3],a[i+4],a[i+5]],a[i+10]),this.transform([0,0,0],a[i+10]));
          const lit=.63+.36*Math.max(0,dot(n,[-.45,.74,.49]));
          const color=[6,7,8].map((j,k)=>clamp(Math.round(255*a[i+j]*lit+(this.selected&&a[i+9]===this.selected?[4,42,30][k]:0)),0,255));
          faces.push([vs[0][2]+vs[1][2]+vs[2][2],vs,'rgb('+color.join(',')+')']);
        }
        faces.sort((a,b)=>a[0]-b[0]);for(const [,v,color] of faces){c.fillStyle=color;c.beginPath();c.moveTo(v[0][0],v[0][1]);c.lineTo(v[1][0],v[1][1]);c.lineTo(v[2][0],v[2][1]);c.fill();}
      }
      this.lastW=w;this.lastH=h;
      const placed=[];
      for(const [a,b] of this.markers){
        const [x,y]=proj(this.transform(a.p,a.group));const near=placed.some(p=>Math.hypot(p[0]-x,p[1]-y)<(w<500?18:23));
        b.hidden=near||x<8||x>w-8||y<8||y>h-8;if(!b.hidden)placed.push([x,y]);
        b.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)';
      }
    }
    destroy(){this.dead=true;cancelAnimationFrame(this.raf);this.ro?.disconnect();dispose(this.model);if(this.renderer){this.renderer.dispose();this.renderer.forceContextLoss();}this.ctx.stage.classList.remove('gi-expanded');}
  }
  function label(parent,txt){parent.append(el('div','gi-label',txt));}
  function tabs(parent,items,fn,active=0){
    const bar=el('div','gi-tabs');parent.append(bar);
    const buttons=items.map((s,i)=>btn(bar,s,()=>choose(i)));
    function choose(i){buttons.forEach((b,j)=>b.setAttribute('aria-pressed',j===i));fn(i);}
    choose(active);return choose;
  }
  function note(parent,txt){const n=el('p','gi-copy',txt);parent.append(n);return n;}
  function values(parent,fields){
    const dl=el('dl','gi-values');parent.append(dl);
    return fields.map(([k,v])=>{const row=el('div');row.append(el('dt','',k));const d=el('dd','',v);row.append(d);dl.append(row);return d;});
  }
  function partPicker(parent,viewer){
    const line=el('div','gi-picker'),s=el('select');s.setAttribute('aria-label','Ընտրել գործիքի բաղադրիչը');
    const ids=viewer.g.anchors.map(a=>a.id).sort((a,b)=>a-b);ids.forEach(id=>{const o=el('option','',parts[id][0]);o.value=id;s.append(o);});
    s.addEventListener('change',()=>viewer.select(+s.value));line.append(s);parent.append(line);
    const detail=note(parent,'');
    viewer.onSelect=id=>{s.value=id;detail.textContent=parts[id][1];};
    viewer.select(ids.includes(3)?3:ids[0]);
  }
  function sequence(parent,labelText,steps,onStep,reduced){
    const bar=el('div','gi-sequence');parent.append(bar);
    const display=el('div','gi-step');parent.append(display);display.hidden=true;
    let i=-1,timer=0,paused=false;
    const start=btn(bar,labelText,()=>run(0),'gi-primary');
    const pause=btn(bar,'Դադարեցնել',()=>{paused=!paused;clearTimeout(timer);pause.textContent=paused?'Շարունակել':'Դադարեցնել';if(!paused)queue();},'gi-small');
    const skip=btn(bar,'Ավարտին',()=>run(steps.length-1),'gi-small');pause.hidden=skip.hidden=true;
    function queue(){clearTimeout(timer);if(i<steps.length-1&&!paused)timer=setTimeout(()=>run(i+1),reduced?1250:2050);}
    function run(k){
      clearTimeout(timer);i=k;paused=false;pause.textContent='Դադարեցնել';pause.hidden=skip.hidden=k===steps.length-1;
      display.hidden=false;display.replaceChildren(el('b','',String(k+1).padStart(2,'0')+' / '+String(steps.length).padStart(2,'0')),el('span','',steps[k]));
      onStep(k);queue();
    }
    return {destroy:()=>clearTimeout(timer),run};
  }
  function scaleCaption(v,txt){const cap=el('div','gi-caption',txt);v.ctx.stage.append(cap);return cap;}
  function compare(ctx){
    const v=new Viewer(ctx,0),p=el('div','gi-panel');ctx.panel.append(p);
    const chips=el('div','gi-catalog');p.append(chips);
    const section=el('div','gi-description');p.append(section);
    const main=el('h3'),hint=el('p','gi-copy'),val=el('p','gi-read');
    label(section,'Նշանակություն');section.append(main,val,hint);
    const cap=scaleCaption(v,'');let current=-1;
    const choose=i=>{
      const [name,use,measure,text,method]=catalog[i];
      if(current!==i){v.setModel(i);v.yaw=.59;v.zoom=1;v.aimHeading=0;v.aimPitch=0;v.dirty=true;
        if(!ctx.reduced)v.wrap.animate([{opacity:.35,transform:'scale(.91) rotateY(-8deg)'},{opacity:1,transform:'scale(1) rotateY(0)'}],{duration:480,easing:'ease-out'});
      }
      current=i;main.textContent=use;val.textContent=measure;hint.textContent=text;cap.textContent=name+'  ·  '+method;
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
    };
    const buttons=catalog.map(([name],i)=>btn(chips,name,()=>choose(i)));
    choose(0);
    const s=sequence(p,'Դիտել զարգացումը',['Անկյունների ձեռքով ընթերցում և գրառում','Անկյունների թվային ընթերցում','Հեռավորության չափում և կոորդինատների ավտոմատ հաշվարկ'],i=>choose([0,1,4][i]),ctx.reduced);
    return ()=>{s.destroy();v.destroy();};
  }
  const station={x:1000,y:500,h:100,hi:1.54,hr:1.8};
  const groundHeight=window.GeoFieldHeight;
  function observation(n,e){
    const d=Math.hypot(n,e),h=groundHeight(n,e),dz=h+station.hr-station.h-station.hi;
    const az=(Math.atan2(e,n)+TAU)%TAU,v=Math.atan2(dz,d),s=Math.hypot(d,dz);
    return {az,v,s,d,x:station.x+s*Math.cos(v)*Math.cos(az),y:station.y+s*Math.cos(v)*Math.sin(az),h:station.h+station.hi+s*Math.sin(v)-station.hr};
  }
  function surveyMap(parent,fn){
    const wrap=el('div','gi-map'),canvas=el('canvas');canvas.setAttribute('aria-label','Չափման կետի ընտրություն տեղանքի հատակագծում');
    wrap.append(canvas);parent.append(wrap);let N=14,E=11;
    const dpr=1.5,W=420,H=268,c=canvas.getContext('2d');canvas.width=W*dpr;canvas.height=H*dpr;c.scale(dpr,dpr);
    const mx=e=>25+(e+25)/50*(W-50),my=n=>H-25-(n+12)/40*(H-46);
    const background=document.createElement('canvas');background.width=canvas.width;background.height=canvas.height;
    {
      const c=background.getContext('2d');c.scale(dpr,dpr);c.fillStyle='#13282c';c.fillRect(0,0,W,H);
      const lines=window.GeoFieldContours();
      c.strokeStyle='rgba(174,192,145,.55)';c.lineWidth=.8;c.beginPath();
      for(let i=0;i<lines.length;i+=6){c.moveTo(mx(lines[i]),my(lines[i+2]));c.lineTo(mx(lines[i+3]),my(lines[i+5]));}
      c.stroke();
      c.strokeStyle='#365158';c.lineWidth=.7;
      for(let e=-25;e<=25;e+=5){c.beginPath();c.moveTo(mx(e),18);c.lineTo(mx(e),H-17);c.stroke();}
      for(let n=-10;n<=28;n+=5){c.beginPath();c.moveTo(15,my(n));c.lineTo(W-15,my(n));c.stroke();}
    }
    function render(){
      c.drawImage(background,0,0,W,H);
      const sx=mx(0),sy=my(0),tx=mx(E),ty=my(N);
      c.strokeStyle='#8bcbbb';c.setLineDash([4,4]);c.beginPath();c.moveTo(sx,22);c.lineTo(sx,sy);c.stroke();c.setLineDash([]);
      c.strokeStyle='#f0bd6e';c.lineWidth=1.8;c.beginPath();c.moveTo(sx,sy);c.lineTo(tx,ty);c.stroke();
      for(const [x,y,col] of [[sx,sy,'#a0ded4'],[tx,ty,'#f4c476']]){c.fillStyle=col;c.beginPath();c.arc(x,y,4,0,TAU);c.fill();c.lineWidth=1;c.strokeStyle=col;c.beginPath();c.arc(x,y,9,0,TAU);c.stroke();}
      c.fillStyle='#c9e6df';c.font='12px "Segoe UI", sans-serif';c.fillText('X · Հս',sx+6,21);c.fillText('O',sx+12,sy+15);c.fillText('P',tx+12,ty-7);
      c.font='11px "Segoe UI", sans-serif';c.fillStyle='#8dacac';c.fillText('Y · Արլ',W-54,H-7);
    }
    function choose(n,e){
      n=clamp(n,-12,28);e=clamp(e,-25,25);if(Math.hypot(n,e)<.25)return;
      N=n;E=e;render();fn(n,e);
    }
    let pointerId=null,offsetX=0,offsetY=0;
    function position(e){
      const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height];
    }
    function move(e){
      if(e.pointerId!==pointerId)return;
      const [x,y]=position(e);choose((H-25-y-offsetY)*40/(H-46)-12,(x+offsetX-25)*50/(W-50)-25);
    }
    canvas.addEventListener('pointerdown',e=>{
      if(pointerId!==null||e.button!==0||!e.isPrimary)return;
      const [x,y]=position(e),near=Math.hypot(x-mx(E),y-my(N))<=12;
      offsetX=near?mx(E)-x:0;offsetY=near?my(N)-y:0;
      pointerId=e.pointerId;canvas.setPointerCapture(pointerId);canvas.classList.add('dragging');
      if(!near)move(e);
    });
    canvas.addEventListener('pointermove',move);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
      if(pointerId!==e.pointerId)return;
      if(type==='pointerup')move(e);
      pointerId=null;canvas.classList.remove('dragging');
    });
    render();return {choose};
  }
  const measurementSteps=['Ամրացնում ենք գործիքը եռոտանու վրա։','Կենտրոնադրում ենք գործիքը և հորիզոնականացնում բարձրացնող պտուտակներով։','Հորիզոնական շրջանի զրոն ուղղում ենք դեպի հյուսիս։','Դիտակը նշանառում ենք ընտրված կետի անդրադարձիչին։','Հեռաչափը չափում է թեք հեռավորությունը։','Կարդում ենք հորիզոնական և ուղղաձիգ անկյունները։','Հաշվում ենք գետնի կետի կոորդինատներն ու բարձրությունը։'];
  function totalStation(ctx){
    const v=new Viewer(ctx,4,false,true),p=el('div','gi-panel');ctx.panel.append(p);
    const tabslot=el('div'),info=el('div'),lab=el('div');p.append(tabslot,info,lab);
    note(info,'Տախեոմետրով կատարում են տեղագրական հանույթ և նախագծային կետերի նշահարում շինհրապարակում։');
    partPicker(info,v);
    let target=[14,11],read=[];
    let screen=null;
    if(v.model){
      const T=window.THREE, cv=document.createElement('canvas');cv.width=480;cv.height=260;
      const pen=cv.getContext('2d'),tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
      const display=new T.Mesh(new T.PlaneGeometry(.43,.164),new T.MeshBasicMaterial({map:tex}));
      display.position.set(-.095,1.956,.284);v.model.userData.rig.head.add(display);
      screen=m=>{
        pen.fillStyle='#b3d1c3';pen.fillRect(0,0,480,260);pen.fillStyle='#163d39';pen.font='bold 33px Consolas, monospace';
        ['α '+(m.az*180/Math.PI).toFixed(2)+'°   v '+(m.v*180/Math.PI).toFixed(2)+'°',
         'S '+m.s.toFixed(3)+'   D '+m.d.toFixed(3),'X '+m.x.toFixed(3),'Y '+m.y.toFixed(3),'H '+m.h.toFixed(3)].forEach((s,i)=>pen.fillText(s,12,41+i*49));
        tex.needsUpdate=true;
      };
    }
    function measure(n,e){target=[n,e];const m=observation(n,e);v.aimHeading=m.az;v.aimPitch=m.v;
      v.field?.aim(n,e);screen?.(m);v.dirty=true;
      const deg=x=>(x*180/Math.PI).toFixed(2)+'°',met=x=>x.toFixed(3)+' մ';
      [deg(m.az),deg(m.v),met(m.s),met(m.d),met(m.x),met(m.y),met(m.h)].forEach((s,i)=>{if(read[i])read[i].textContent=s;});
    }
    const map=surveyMap(lab,measure);
    v.field=window.GeoSurveyField(v,station,(n,e)=>map.choose(n,e));
    measure(...target);
    const bar=el('div','gi-targets');lab.append(bar);[[14,11],[9,-16],[-8,17]].forEach(([n,e],i)=>btn(bar,'P'+(i+1),()=>map.choose(n,e)));
    read=values(lab,[['Հորիզոնական անկյուն',''],['Ուղղաձիգ անկյուն',''],['Թեք հեռավորություն',''],['Հորիզոնական հեռավորություն',''],['X · հյուսիս',''],['Y · արևելք',''],['H · կետի բարձրություն','']]);
    const details=el('details','gi-details'),sum=el('summary','','Կայանի տվյալներ');details.append(sum);lab.append(details);
    note(details,'Տեղային համակարգ՝ X դեպի հյուսիս, Y դեպի արևելք, H դեպի վեր։ O = (1000, 500, 100) մ։ Գործիքի բարձրությունը՝ 1,54 մ, անդրադարձիչինը՝ 1,80 մ։ Ուղղաձիգ անկյունը հաշվվում է հորիզոնից։');
    note(details,'D = S cos v · X = X₀ + D cos α · Y = Y₀ + D sin α · H = H₀ + i + S sin v − r։');
    const cap=scaleCaption(v,'');let which=0;
    const choose=tabs(tabslot,['Կառուցվածք','Չափել կետը'],i=>{which=i;info.hidden=i!==0;lab.hidden=i!==1;v.pins.hidden=i===1;
      v.field?.set(i===1);v.setZoom(1);
      cap.textContent=i?(v.field?'Քաշեք P կետը հատակագծում կամ անդրադարձիչը՝ տեղանքում։':'Քաշեք P կետը հատակագծում։'):'Ընտրեք նշված բաղադրիչներից մեկը';if(i)measure(...target);else{v.aimHeading=0;v.aimPitch=0;}});
    const seq=sequence(info,'Ցուցադրել աշխատանքի սկզբունքը',measurementSteps,i=>{
      if(i<3){v.select([9,8,2][i]);v.aimHeading=i===2?0:.12*i;v.aimPitch=0;}
      else if(i<6){measure(...target);v.select([3,3,2][i-3]);}
      else {choose(1);map.choose(...target);}
    },ctx.reduced);
    return ()=>{seq.destroy();v.field?.dispose();v.destroy();};
  }
  function digitalLevel(ctx){
    const v=new Viewer(ctx,3,true,true),p=el('div','gi-panel');ctx.panel.append(p);v.yaw=.35;v.tilt=.12;
    levellingGround(v);
    const tabslot=el('div'),lab=el('div'),info=el('div');p.append(tabslot,lab,info);
    const formula=el('div','gi-equation','h = a − b');lab.append(formula);
    note(lab,'a՝ հետին չափաձողի ընթերցում, b՝ առջևի չափաձողի ընթերցում, h՝ B կետի վերազանցումը A կետի նկատմամբ։');
    const line=el('label','gi-slider'),out=el('output'),slider=el('input');slider.type='range';slider.min='-.65';slider.max='.95';slider.step='.01';slider.value='.39';
    const title=el('span','','B կետի բարձրություն');line.append(title,out,slider);lab.append(line);
    const fields=values(lab,[['a · հետին ձող',''],['b · առջևի ձող',''],['h · վերազանցում','']]);
    const cap=scaleCaption(v,'A և B · Կոդային չափաձողեր');
    function update(){
      const delta=+slider.value,HA=100,HI=101.5,HB=HA+delta,a=HI-HA,b=HI-HB;v.shift=delta;v.updateGround?.(delta);v.dirty=true;
      out.textContent=HB.toFixed(2)+' մ';[a,b,a-b].forEach((x,i)=>fields[i].textContent=(i===2&&x>0?'+':'')+x.toFixed(2)+' մ');
    }
    slider.addEventListener('input',update);update();
    const seq=sequence(lab,'Կատարել նիվելիրացում',['Նշանառում ենք հետին չափաձողին՝ A կետում։','Կարդում ենք հետին չափաձողի կոդը՝ a։','Նշանառում ենք առջևի չափաձողին՝ B կետում։','Առջևի ընթերցումը հանում ենք հետինից և ստանում վերազանցումը։'],i=>{
      v.aimHeading=i<2?3*Math.PI/2:Math.PI/2;v.select(i===0||i===2?3:5);
    },ctx.reduced);
    const details=el('details','gi-details');details.append(el('summary','','Ինչպե՞ս կարդալ արդյունքը'));lab.append(details);
    note(details,'A կետի բարձրությունը 100,00 մ է, նշանառման գծինը՝ 101,50 մ։ Եթե B կետն իջեցնում ենք, ձողի զրոն հեռանում է հորիզոնական գծից, և b ընթերցումը մեծանում է։');
    note(info,'Գործիքը ճանաչում է ձողի գծակոդը և ավտոմատ որոշում ընթերցումը։ Նիվելիրացմամբ վերահսկում են հիմքերի, հատակների և ճանապարհների բարձրությունները։');
    partPicker(info,v);
    const chooseMode=tabs(tabslot,['Նիվելիրացում','Կառուցվածք'],i=>{lab.hidden=i!==0;info.hidden=i!==1;v.pins.hidden=i!==1;cap.textContent=i?'Ընտրեք նշված բաղադրիչներից մեկը':'Ձող A՝ ձախից · Ձող B՝ աջից (սկզբնական տեսք)';});
    const select=v.onSelect;v.onSelect=id=>{select(id);};
    return ()=>{seq.destroy();v.destroy();};
  }
  window.GeoSlides=window.GeoSlides||{};
  window.GeoSlides[3]=compare;window.GeoSlides[4]=totalStation;window.GeoSlides[5]=digitalLevel;
})();
