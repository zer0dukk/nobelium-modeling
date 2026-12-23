import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
// per-material toon look: s=shadow tint, th=threshold, so=softness, sp=[strength,size], rim, ol=[outline colour,width]
const D={s:'#aaa6c6',th:.5,so:.05,sp:[0,0],rim:.25,ol:['#2a2233',1]};
const LOOK={
 face:{s:'#f2d0c8',th:.33,so:.025,rim:.0,ol:['#8a4a3e',.85],cast:0,skin:1},skin:{s:'#efc7bf',th:.44,so:.03,rim:.08,ol:['#7a4a48',.9],skin:1},
 leg:{s:'#f3dcd9',th:.43,so:.03,rim:.06,ol:['#7a4a48',.9],skin:1,cast:0},skinln:{unlit:1,ol:0},foldln:{unlit:1,ol:0},
 lid:{unlit:1,ol:0},sclera:{unlit:1,ol:0},iris_p:{unlit:1,ol:0},iris_r:{unlit:1,ol:0},eyehi:{unlit:1,ol:0},lash:{unlit:1,ol:0},lashlow:{unlit:1,ol:0},brow:{unlit:1,ol:0},
 hair:{s:'#f4e3cf',th:.45,so:.03,rim:.22,ol:['#8a5a3a',.8],hair:1},
 cap:{s:'#f4e3cf',th:.45,so:.03,rim:0,ol:0,hair:1},
 foldsh:{s:'#efe3dc',th:.42,so:.05,rim:0,ol:0},
 knit:{s:'#efe3dc',th:.42,so:.05,rim:.12,ol:['#6b4630',.95]},krib:{s:'#efe3dc',th:.42,so:.05,rim:.12,ol:['#6b4630',.95]},
 skirt:{s:'#c3bfca',th:.40,so:.05,rim:.08,ol:['#2b2830',.95],cast:0},skirt_in:{s:'#a9a3b6',ol:0},shorts:{s:'#a9a3b6',ol:0},
 shoe:{s:'#c9c5d2',th:.46,rim:.1,ol:['#5b555e',.8]},shoe2:{s:'#c9c5d2',ol:['#6b656e',.55]},sole:{s:'#c9c5d2',ol:['#5b555e',.8]},lace:{s:'#cfcbd6',ol:['#6b656e',.5]},shoein:{s:'#b5b0be',ol:0}};
const VS=`
#include <common>
#include <morphtarget_pars_vertex>
#include <shadowmap_pars_vertex>
varying vec2 vU; varying vec3 vN,vV,vC,vW; varying float vS; 
void main(){ vU=uv; vC=vec3(1.); vS=.5;
#if defined(USE_COLOR_ALPHA)||defined(USE_COLOR)
 vC=color.rgb;
#endif
#ifdef USE_COLOR_ALPHA
 vS=color.a;
#endif
 #include <beginnormal_vertex>
 #include <defaultnormal_vertex>
 #include <begin_vertex>
 #include <morphtarget_vertex>
 #include <project_vertex>
 #include <worldpos_vertex>
 #include <shadowmap_vertex>
 vN=normalize(transformedNormal); vV=-mvPosition.xyz; vW=(modelMatrix*vec4(transformed,1.)).xyz; }`;
const FS=`
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
uniform sampler2D map; uniform float skinF,hasMap,th,so,rim,metal,unlit,hairF,castK,opacity,isFace; uniform vec3 base,shade; uniform vec2 sp; uniform vec3 key; 
varying vec2 vU; varying vec3 vN,vV,vC,vW; varying float vS;
void main(){
 vec4 t=hasMap>.5?texture2D(map,vU):vec4(1.); vec3 c=t.rgb*base*vC; float a=t.a*opacity;
 if(unlit<.5){
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 V=normalize(vV); vec3 L=normalize(key); vec3 H=normalize(L+V);
  float nl=dot(N,L)*.5+.5; float sh=mix(1.,getShadowMask(),castK);
  float lit=min(smoothstep(th-so,th+so,nl),smoothstep(.25,.75,sh));
  float lum=dot(t.rgb,vec3(.33));
  vec3 col=mix(c*shade,c,lit); 
  if(skinF>.5) col=mix(col,c*vec3(1.,.80,.76),(1.-abs(lit*2.-1.))*.30);
  float up=N.y*.5+.5; if(skinF<.5) col*=mix(vec3(.95,.93,.97),vec3(1.),smoothstep(0.,.6,up));
  if(hairF>.5){ // painted highlight: one patch per clump at a fixed height round the dome, toothed lower edge; crown slightly lighter
   float a=atan(vW.x,vW.z+.08), q=vS*2.-1., bell=1.-q*q, w1=sin(a*3.1+.6), t3=abs(fract(vS*3.5+a*.8)-.5)*2., t4=abs(fract(vS*6.+.3)-.5)*2.;
   float mid=.1000+.0030*w1, hi=mid+.0065*bell-.0015*t4, lo=mid-.0025-.0120*bell*(.55+.45*t3)-.0010*t4; float band=smoothstep(lo-.0030,lo+.0075,vW.y)*(1.-smoothstep(hi-.0016,hi+.0016,vW.y))*smoothstep(.10,.18,vS)*(1.-smoothstep(.82,.90,vS));
   band*=smoothstep(.35,.62,dot(N,V)); col=mix(col,vec3(1.,.985,.92),band*(.22+.40*lit)); col=mix(col,min(col*1.05+.02,vec3(1.)),smoothstep(.09,.19,vW.y)*lit); }
  if(metal>0.){ vec3 R=reflect(-V,N); float g=R.y*.6+R.x*-.25; vec3 m=mix(c*.32,c*1.15,smoothstep(-.55,.35,g)); m=mix(m,c*1.6+.12,smoothstep(.42,.60,g)-smoothstep(.75,.92,g)*.6); m*=mix(.62,1.,lit); col=mix(col,m,metal); col+=vec3(1.,.93,.8)*smoothstep(.93,.97,dot(N,H))*.55*metal*lit; }
  col+=sp.x*smoothstep(sp.y-.06,sp.y+.06,dot(N,H))*lit;
  float f=pow(1.-max(dot(N,V),0.),3.); col+=rim*smoothstep(.35,.7,f)*(c*.6+.25)*(.35+.65*lit);
  c=col; }
 gl_FragColor=vec4(c,a);
 #include <colorspace_fragment>
}`;
const OVS=`
#include <common>
#include <morphtarget_pars_vertex>
uniform float w; uniform vec2 res;
void main(){
 #include <beginnormal_vertex>
 #include <begin_vertex>
 #include <morphtarget_vertex>
 vec4 p=projectionMatrix*modelViewMatrix*vec4(transformed,1.); vec3 n=normalize(normalMatrix*objectNormal); vec2 d=normalize((projectionMatrix*vec4(n,0.)).xy+1e-6);
 float k=clamp(res.y/900.,.7,3.)*clamp(9.5/max(p.w*10.,1.),.35,1.3); p.xy+=d*length(n.xy)*w*k*2.4/res*p.w; p.z+=.00002*p.w; gl_Position=p; }`;
const OFS=`uniform vec3 c; void main(){ gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`;
export async function start(el,data,opt={}){
 const r=new THREE.WebGLRenderer({antialias:true,alpha:true,stencil:true,preserveDrawingBuffer:!!opt.shot}); r.shadowMap.enabled=true; r.shadowMap.type=THREE.PCFShadowMap; el.appendChild(r.domElement);
 const sc=new THREE.Scene(), cam=new THREE.PerspectiveCamera(26,1,.05,30); 
 const L=new THREE.DirectionalLight('#fff',1); L.position.set(-1.0,1.45,2.7); L.target.position.set(0,-.75,-.05); L.castShadow=true; L.shadow.mapSize.set(opt.sm||4096,opt.sm||4096); const S=L.shadow.camera; S.left=-.8;S.right=.8;S.top=1.05;S.bottom=-1.35;S.near=.5;S.far=6; L.shadow.bias=-.0012; L.shadow.normalBias=.004; L.shadow.radius=2.2; sc.add(L,L.target);
 const cib=self.createImageBitmap; self.createImageBitmap=undefined; /* textures via <img>: works under a strict CSP */ const g=await new GLTFLoader().parseAsync(data,''); self.createImageBitmap=cib; const root=g.scene; sc.add(root); { const q=root.getObjectByName('Character'); if(q){q.scale.set(1,1,1); q.position.set(0,0,0)} } // the file is life-size with the feet at 0; the viewer works around the eye line
 const res=new THREE.Vector2(), key={value:new THREE.Vector3()}, ghost={value:.34}, drop={value:new THREE.Vector2(.0012,-.0052)}, U={}, morph=[]; const meshes=[]; root.traverse(o=>{if(o.isMesh)meshes.push(o)});
 for(const o of meshes){ const m=o.material,n=m.name,k={...D,...(LOOK[n]||{})};
  const u=THREE.UniformsUtils.merge([THREE.UniformsLib.lights,{hasMap:{value:m.map?1:0},skinF:{value:k.skin||0},th:{value:k.th},so:{value:k.so},rim:{value:k.rim},metal:{value:k.metal||0},unlit:{value:k.unlit||0},hairF:{value:k.hair||0},castK:{value:k.cast??1},isFace:{value:k.face||0},opacity:{value:m.opacity},base:{value:m.color.clone()},shade:{value:new THREE.Color(k.s)},sp:{value:new THREE.Vector2(...k.sp)}}]);
  u.map={value:m.map}; u.key=key; if(m.map) m.map.anisotropy=8;
  o.material=new THREE.ShaderMaterial({name:n,uniforms:u,vertexShader:VS,fragmentShader:FS,lights:true,side:m.side,transparent:m.transparent,vertexColors:!!o.geometry.attributes.color,depthWrite:!m.transparent}); U[n]=u;
  // front hair marks the stencil, everything else clears it: brows and lashes then show faintly through the bangs
  const ref=n=='hair'||n=='cap'?1:n=='face'?2:0, st=x=>Object.assign(x,{stencilWrite:true,stencilRef:ref,stencilFunc:THREE.AlwaysStencilFunc,stencilZPass:THREE.ReplaceStencilOp}); st(o.material);
  o.castShadow=!k.unlit&&n!='foldsh'; o.receiveShadow=!k.unlit; if(n=='lash') o.castShadow=false; o.frustumCulled=false; if(m.transparent)o.renderOrder=3;
  if(o.morphTargetInfluences) morph.push(o);
  if(k.ol){ const q=new THREE.Mesh(o.geometry,new THREE.ShaderMaterial({uniforms:{c:{value:new THREE.Color(k.ol[0])},w:{value:k.ol[1]},res:{value:res}},vertexShader:OVS,fragmentShader:OFS,side:THREE.BackSide})); q.morphTargetInfluences=o.morphTargetInfluences; q.morphTargetDictionary=o.morphTargetDictionary; q.frustumCulled=false; q.userData.ol=1; st(q.material); o.add(q);}
  // bangs drop a soft rosy shadow on the face: the front hair again, nudged down, painted only where bare face is visible
  if(n=='hair'&&o.parent?.name!='HairLong'&&!/HairLong/.test(o.name)){ const q=new THREE.Mesh(o.geometry,new THREE.ShaderMaterial({uniforms:{d:drop},vertexShader:'uniform vec2 d; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); p.xy+=d; gl_Position=projectionMatrix*p; }',fragmentShader:'void main(){ gl_FragColor=vec4(.965,.845,.815,1.); }',transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,stencilWrite:true,stencilRef:2,stencilFunc:THREE.EqualStencilFunc,stencilZPass:THREE.IncrementStencilOp})); q.frustumCulled=false; q.renderOrder=2; o.add(q);}
  if(n=='lash'||n=='brow'){ const uu={...u,opacity:ghost}, q=new THREE.Mesh(o.geometry,new THREE.ShaderMaterial({uniforms:uu,vertexShader:VS,fragmentShader:FS,lights:true,side:m.side,transparent:true,depthWrite:false,depthFunc:THREE.GreaterDepth,vertexColors:o.material.vertexColors,stencilWrite:true,stencilRef:1,stencilFunc:THREE.EqualStencilFunc,stencilZPass:THREE.ZeroStencilOp})); q.morphTargetInfluences=o.morphTargetInfluences; q.morphTargetDictionary=o.morphTargetDictionary; q.frustumCulled=false; q.renderOrder=5; o.add(q);} }
 const N=n=>root.getObjectByName(n);
 const api={r,sc,cam,root,U,L,N,res,setMorph(n,v){for(const o of morph){const i=o.morphTargetDictionary[n]; if(i!=null)o.morphTargetInfluences[i]=v}},
  size(){const w=el.clientWidth,h=el.clientHeight; r.setPixelRatio(opt.shot?1:Math.min(devicePixelRatio,2)); r.setSize(w,h,false); cam.aspect=w/h; cam.updateProjectionMatrix(); r.getDrawingBufferSize(res)},
  render(){const fy=Math.cos(Math.atan2(cam.position.x,cam.position.z+.05)); ghost.value=.27*Math.max(0,Math.min(1,(fy-.80)/.17)); const cy=Math.atan2(cam.position.x,cam.position.z+.05)*.72-.36; L.position.set(Math.sin(cy)*2.9,1.55,Math.cos(cy)*2.9-.05); L.updateMatrixWorld(); key.value.copy(L.position).sub(L.target.position).normalize().transformDirection(cam.matrixWorldInverse); r.render(sc,cam)},
  view(yaw,pitch,dist,ty,tx=0,tz=-.05){const y=yaw*Math.PI/180,p=pitch*Math.PI/180; cam.position.set(tx+Math.sin(y)*Math.cos(p)*dist,ty+Math.sin(p)*dist,tz+Math.cos(y)*Math.cos(p)*dist); cam.lookAt(tx,ty,tz); cam.updateMatrixWorld()}};
 api.size(); return api;
}
export {THREE,OrbitControls};
