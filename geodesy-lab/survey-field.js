// Local survey coordinates: north = scene Z, east = scene X, height = scene Y.
(() => {
  const T=window.THREE;
  function surface(n,e){
    const hill=(x,y,width,depth)=>Math.exp(-(((n-x)/width)**2+((e-y)/depth)**2));
    const relief=5.2*hill(17,-12,8,9)+3.9*hill(22,16,7,9)
      +2.5*hill(-8,18,6,8)-2.9*hill(8,10,7,6)+.75*Math.sin(n/5+e/10);
    return 100+.035*n+.016*e+relief*(1-Math.exp(-(n*n+e*e)/32));
  }
  function fieldHeight(n,e){
    const x=Math.floor(n), y=Math.floor(e), u=n-x, v=e-y;
    const a=surface(x,y), d=surface(x+1,y+1);
    if(u>=v)return a*(1-u)+surface(x+1,y)*(u-v)+d*v;
    return a*(1-v)+surface(x,y+1)*(v-u)+d*u;
  }
  window.GeoFieldHeight=fieldHeight;
  // Trace the same one-metre terrain triangles for the plan and the 3D view.
  let contours;
  window.GeoFieldContours=function(){
    if(contours)return contours;
    contours=[];
    function trace(a,b,c){
      const points=[a,b,c],heights=points.map(p=>p[1]);
      for(let level=Math.ceil(Math.min(...heights)*2)/2;level<=Math.max(...heights);level+=.5){
        const hits=[];
        points.forEach((p,i)=>{
          const q=points[(i+1)%3];if((p[1]<level)===(q[1]<level))return;
          const t=(level-p[1])/(q[1]-p[1]);
          hits.push(p[0]+(q[0]-p[0])*t,level,p[2]+(q[2]-p[2])*t);
        });
        if(hits.length===6)contours.push(...hits);
      }
    }
    for(let n=-12;n<28;n++)for(let e=-25;e<25;e++){
      const a=[e,surface(n,e),n],b=[e,surface(n+1,e),n+1];
      const c=[e+1,surface(n+1,e+1),n+1],d=[e+1,surface(n,e+1),n];
      trace(a,b,c);trace(a,c,d);
    }
    return contours;
  };
  window.GeoSurveyField=function(view,station,select){
    if(!view.renderer)return null;
    const group=new T.Group(), positions=[], colors=[], indices=[], contour=[];
    const lo=new T.Color(0x173e41),hi=new T.Color(0x719383),c=new T.Color();
    for(let n=-12;n<=28;n++)for(let e=-25;e<=25;e++){
      const y=fieldHeight(n,e)-station.h;
      positions.push(e,y,n);c.copy(lo).lerp(hi,Math.min(1,Math.max(0,(y+2.7)/8.5)));colors.push(c.r,c.g,c.b);
      if(n<28&&e<25){const i=positions.length/3-1;indices.push(i,i+51,i+52,i,i+52,i+1);}
    }
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));geom.setIndex(indices);geom.computeVertexNormals();
    const land=new T.Mesh(geom,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.93}));group.add(land);
    const levels=window.GeoFieldContours();
    for(let i=0;i<levels.length;i+=3)contour.push(levels[i],levels[i+1]-station.h+.021,levels[i+2]);
    function lines(data,color,opacity=1){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data,3));
      const o=new T.LineSegments(g,new T.LineBasicMaterial({color,transparent:opacity<1,opacity}));group.add(o);return o;
    }
    lines(contour,0x9bc6a9,.55);
    const prism=new T.Group();group.add(prism);
    const pole=new T.Mesh(new T.CylinderGeometry(.055,.055,station.hr,12), new T.MeshStandardMaterial({color:0xdce4df}));pole.position.y=station.hr/2;prism.add(pole);
    for(let i=0;i<3;i++){const band=new T.Mesh(new T.CylinderGeometry(.057,.057,.23,12),new T.MeshStandardMaterial({color:0xc46142}));band.position.y=.22+i*.48;prism.add(band);}
    const head=new T.Mesh(new T.OctahedronGeometry(.23),new T.MeshStandardMaterial({color:0xf1bd67,metalness:.47,roughness:.14}));head.position.y=station.hr;prism.add(head);
    const beam=lines([0,station.hi,0,0,station.hi,0],0xffd078);
    const plumb=lines([0,station.hi,0,0,station.hi,0,0,station.hi,0,0,station.hi,0],0x77d8d0,.72);
    view.scene.add(group);group.visible=false;
    let framingTarget=[14,11],down=null,drag=null;
    const ray=new T.Raycaster(),pointer=new T.Vector2();
    function pick(x,y,height=0){
      const r=view.canvas.getBoundingClientRect();
      pointer.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);
      ray.setFromCamera(pointer,view.camera);ray.ray.origin.y-=height;
      const hit=ray.intersectObject(land,false)[0];if(hit)select(hit.point.z,hit.point.x);
    }
    function screenPoint(height,r){
      const p=prism.position.clone();p.y+=height;p.project(view.camera);
      return new T.Vector2(r.left+(p.x+1)*r.width/2,r.top+(1-p.y)*r.height/2);
    }
    function start(e){
      if(!group.visible||e.button!==0)return;
      if(drag){e.stopImmediatePropagation();return;}
      if(!e.isPrimary||view.down.size){down=null;return;}
      const r=view.canvas.getBoundingClientRect(),a=screenPoint(0,r),b=screenPoint(station.hr,r);
      const delta=b.clone().sub(a),cursor=new T.Vector2(e.clientX,e.clientY);
      const t=Math.max(0,Math.min(1,cursor.clone().sub(a).dot(delta)/(delta.lengthSq()||1)));
      const nearest=a.clone().addScaledVector(delta,t);
      down={id:e.pointerId,x:e.clientX,y:e.clientY};
      if(nearest.distanceTo(cursor)>(e.pointerType==='touch'?22:13))return;
      // Preserve the exact grab point along the pole, including its projected height.
      const eyeDepth=h=>prism.position.clone().add(new T.Vector3(0,h,0)).applyMatrix4(view.camera.matrixWorldInverse).z;
      const height=station.hr*t*eyeDepth(0)/((1-t)*eyeDepth(station.hr)+t*eyeDepth(0));
      drag={id:e.pointerId,height,dx:nearest.x-cursor.x,dy:nearest.y-cursor.y};
      down=null;view.wrap.setPointerCapture(e.pointerId);e.stopImmediatePropagation();
    }
    function move(e){
      if(drag?.id!==e.pointerId)return;
      pick(e.clientX+drag.dx,e.clientY+drag.dy,drag.height);e.stopImmediatePropagation();
    }
    function finish(e){
      if(drag?.id===e.pointerId){
        if(e.type==='pointerup')move(e);
        drag=null;down=null;return;
      }
      if(down?.id!==e.pointerId)return;
      if(e.type==='pointerup'&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<=5)pick(e.clientX,e.clientY);
      down=null;
    }
    const handlers={pointerdown:start,pointermove:move,pointerup:finish,pointercancel:finish,lostpointercapture:finish};
    for(const [type,fn] of Object.entries(handlers))view.wrap.addEventListener(type,fn,true);
    return {
      get active(){return group.visible;},
      set(active){
        down=drag=null;
        group.visible=active;const scale=active?station.hi/(2.32+.39):1;
        view.model.scale.setScalar(scale);view.model.position.y=active?.39*scale:0;
        // The inspection turntable sits below the tripod and has no field counterpart.
        view.model.userData.rig.groups[0].children.forEach(o=>{if(o.userData.turntable)o.visible=!active;});
        view.dirty=true;
      },
      aim(n,e){
        if(!drag)framingTarget=[n,e];
        const h=fieldHeight(n,e)-station.h;prism.position.set(e,h,n);
        beam.geometry.attributes.position.setXYZ(1,e,h+station.hr,n);
        const p=plumb.geometry.attributes.position;p.setXYZ(1,e,station.hi,n);p.setXYZ(2,e,station.hi,n);p.setXYZ(3,e,h+station.hr,n);
        for(const obj of [beam,plumb]){obj.geometry.attributes.position.needsUpdate=true;obj.geometry.computeBoundingSphere();}
        view.dirty=true;
      },
      camera(w,h){
        const [n,e]=framingTarget,ground=fieldHeight(n,e)-station.h;
        const mid=new T.Vector3(e*.5,(ground+station.hr)*.5,n*.5);
        const {yaw,tilt,zoom}=view.cameraPose;
        const a=yaw+.90,pitch=Math.min(1.4,Math.max(.28,tilt+.55));
        const direction=new T.Vector3(Math.sin(a)*Math.cos(pitch),Math.sin(pitch),Math.cos(a)*Math.cos(pitch));
        const right=new T.Vector3(Math.cos(a),0,-Math.sin(a)),up=direction.clone().cross(right);
        const halfHeight=Math.tan(view.camera.fov*Math.PI/360)*.78;
        let range=Math.max(12,Math.hypot(n,e))*1.45+8;
        for(const point of [[0,0,0],[0,station.hi+.25,0],[e,ground,n],[e,ground+station.hr+.25,n]]){
          const offset=new T.Vector3(...point).sub(mid);
          range=Math.max(range,offset.dot(direction)+Math.max(Math.abs(offset.dot(up)),Math.abs(offset.dot(right))*h/w)/halfHeight);
        }
        view.camera.position.copy(mid).addScaledVector(direction,range/zoom);
        view.camera.lookAt(mid);
      },
      dispose(){for(const [type,fn] of Object.entries(handlers))view.wrap.removeEventListener(type,fn,true);group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});view.scene.remove(group);}
    };
  };
})();
