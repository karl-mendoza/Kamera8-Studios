import{i as e}from"./rolldown-runtime-9C0vUP4u.js";import{i as t,n,t as r}from"./react-three-BjIjjYDz.js";import{a as i,t as a}from"./react-DWoc-Njk.js";import{G as o,Jn as s,Kn as c,M as l,O as u,Tn as d,Xn as f,_t as p,a as m,b as h,dt as g,gt as _,h as v,i as y,ot as b,p as x,q as S,qn as C,r as w,st as T,yt as E,z as D}from"./three-core-BVmMXuHQ.js";import{$ as O,A as k,B as A,G as ee,H as j,I as te,O as ne,Q as M,R as N,Z as re,c as ie,f as ae,h as P,i as F,j as oe,k as se,l as ce,p as le,r as ue,u as de,z as fe}from"./plantShapes-BRFWqIgr.js";import{n as pe,t as me}from"./Reflector-JKsMxPl2.js";import{C as he,D as I,E as ge,O as L,S as _e,T as ve,_ as ye,a as be,b as xe,c as Se,d as Ce,f as R,g as we,h as Te,i as Ee,l as z,m as B,n as De,o as Oe,p as ke,r as Ae,s as je,u as Me,v as Ne,w as V,x as Pe,y as Fe}from"./Contact-BIwPKiud.js";import{H as Ie}from"./banffSketch-B-IgTUlt.js";var H=e(i(),1),U=`#222c32`,Le=`#3e2a24`,W=`#292f32`,G=`#f2e3cb`,Re=`#c48646`,ze=[`#e5a54a`,`#cf5031`,`#e67945`],Be=[`#ae6d49`,`#e6b793`,`#cf9165`],Ve=[new E(new C(0,1,0),.008)];function He(e){let t=e?he:ve,n=[],r=[],i=[],a=new x(e?`#318587`:`#bf4e28`),o=new x(e?G:`#f2914d`),s=new x(e?`#e1ab62`:G);for(let[c,{x:l,width:u,deck:d,rail:f,keel:p}]of t.entries())for(let t=0;t<20;t++){let m=Math.PI*2*t/20,h=Math.cos(m),g=Math.sin(m),_=f+Math.sign(h)*Math.abs(h)**(e?.45:.85)*(h>0?d-f:f-p);n.push(l,_,u*Math.sign(g)*Math.abs(g)**.72);let v=h>.4?o:h>.2?s:a;if(r.push(v.r,v.g,v.b),c===0)continue;let y=(c-1)*20,b=y+t,x=y+(t+1)%20;i.push(b,x,b+20,x,x+20,b+20)}if(e)for(let e=1;e<19;e++)i.push(0,e+1,e);let c=new m;return c.setAttribute(`position`,new l(n,3)),c.setAttribute(`color`,new l(r,3)),c.setIndex(i),c.computeVertexNormals(),new b(c,new g({vertexColors:!0,roughness:.4,clippingPlanes:Ve}))}function Ue(e){return new S(e.map(([e,t])=>new c(e,t)),12)}function We(e,t=!1){let n=new D,r=He(e);if(r.castShadow=r.receiveShadow=!0,n.add(r),t){r.scale.set(.91,2.1,.54),r.position.z=-.55;let e=r.clone();e.position.z=.55,n.add(e)}let i=new g({roughness:.75,clippingPlanes:Ve}),a=[],s=new _,c=new x,l=new C(0,1,0),f=new C,p=new C,m=(e,t)=>{let r=new o(e,i,t);return r.setColorAt(0,c.set(`#ffffff`)),r.frustumCulled=!1,r.castShadow=r.receiveShadow=!0,r.instanceMatrix.setUsage(u),a.push(r),n.add(r),e=>{s.updateMatrix(),r.setMatrixAt(r.count,s.matrix),r.setColorAt(r.count++,c.set(e))}},v=m(new d(1,12,9),64),y=m(new h(1,1,1,9).translate(0,.5,0),t?24:20),b=m(Ue([[0,-.13],[.72,-.09],[1,.12],[.97,.38],[.7,.8],[.66,1],[0,1.1]]),18),S=m(Ue([[0,0],[.78,0],[.94,.18],[1,.69],[.91,.93],[.56,1.04],[0,1.05]]),4),w=m(Ue([[0,0],[.22,.03],[.83,.4],[1,.76],[.93,.94],[.64,1],[0,1.015]]),4);function T(e,t,n,r,i,a=0){s.position.fromArray(e),s.scale.set(t,n,r),s.rotation.set(0,-a,0),v(i)}function E(e,t,n,r,i,a=r,o=0){f.fromArray(n).sub(p.fromArray(t)),s.position.fromArray(t),s.scale.set(r,f.length(),a),s.quaternion.setFromUnitVectors(l,f.normalize()),o&&s.rotateY(o),e(i)}function O({hips:t,chest:n,head:r,look:i,twist:a,legs:o,arms:s,ends:c,index:l}){let u=Be[e?2:l],d=ze[e?2:l],f=(e,t,n=0)=>I(r,[e*Math.cos(i)-n*Math.sin(i),t,e*Math.sin(i)+n*Math.cos(i)]);for(let{hip:e,knee:t,ankle:n}of o)E(b,e,t,.088,U),E(b,t,n,.062,U),T(I(n,[.063,-.017,0]),.134,.051,.057,W);T(t,.128,.13,.176,U),E(S,t,n,.117,U,.183,a),E(S,L(t,n,.23),n,.145,d,.202,a);for(let e of[.33,.55])E(y,L(t,n,e),L(t,n,e+.054),.149,W,.204,a);E(y,n,r,.062,u),T(r,.099,.128,.086,u,i),T(f(-.039,.025),.087,.116,.096,Le,i),T(f(.093,-.008),.026,.029,.021,u,i),(e||l===1)&&T(f(-.132,.002),.069,.077,.066,Le),T(f(0,.076),.115,.071,.103,l?U:G,i),T(f(.086,.042),.098,.011,.092,l?U:G,i);for(let e of[-1,1])T(f(.084,.011,e*.04),.012,.009,.009,Le),T(f(0,-.011,e*.084),.019,.026,.017,u);for(let{shoulder:e,elbow:t,hand:n}of s)E(b,e,t,.066,U),E(b,t,n,.047,u),T(e,.073,.073,.074,U),T(n,.051,.047,.043,u);if(c){E(y,c[0],c[1],.018,U);for(let t of e?[0]:[0,1])E(w,L(c[t],c[1-t],.21),c[t],.022,Re,e?.103:.086,.4);e&&E(y,I(c[1],[0,0,-.065]),I(c[1],[0,0,.065]),.022,U)}}function k(r){n.position.set(r.x,r.y,r.z),n.rotation.set(r.roll,-r.yaw,r.pitch,`YZX`);for(let e of a)e.count=0;if(t){T([0,.21,0],1.28,.09,.6,G),T([-.4,.34,0],.33,.09,.29,U),E(S,[-.65,.29,0],[-.75,.78,0],.07,`#318587`,.29);for(let e of[-1,1]){let t=e*.55;E(y,[.12,.32,e*.21],[-.02,.7,e*.21],.023,U);for(let e=0;e<4;e++){let n=r.pedalPhase+e*Math.PI/2,i=[-.98+.27*Math.cos(n),.22+.27*Math.sin(n),t];E(y,[-.98,.22,t],i,.019,U),E(y,I(i,[0,0,-.1]),I(i,[0,0,.1]),.049,`#48656a`)}T([-.98,.35,t],.31,.17,.15,`#318587`)}}else if(e){T([-.24,.106,0],.97,.014,.352,U);for(let e of[.92,1.05])E(y,[e,.119,-.27],[e,.119,.27],.013,W)}else{for(let{hips:e}of r.people){let t=e[0]+.12;T([t,.21,0],.46,.044,.267,U),T([t,.246,0],.426,.024,.233,W),T([t-.33,.286,0],.065,.115,.199,U)}for(let e of[-1.66,1.81])T([e,.211+e*.014,0],.174,.038,.142,U)}r.people.forEach(O);for(let e of a)e.instanceMatrix.needsUpdate=!0,e.instanceColor&&(e.instanceColor.needsUpdate=!0)}return{group:n,pose:k}}function Ge(e=!1){let t=new D,n=[We(!1),We(!0,e)];return t.add(...n.map(e=>e.group)),{group:t,frame:null,pose(e){this.frame=e,n.forEach((t,n)=>t.pose(e.boats[n]))},dispose(){let e=new Set;t.traverse(t=>{t.isMesh&&(t.geometry.dispose(),t.isInstancedMesh&&t.dispose(),e.add(t.material))}),e.forEach(e=>e.dispose())}}}var K=a(),Ke={name:`ContactLake`,uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},time:{value:0},night:{value:0},vessels:{value:[new s,new s]}},vertexShader:`
    uniform mat4 textureMatrix;
    varying vec4 reflected;
    varying vec2 lake;
    varying float bank;
    attribute float depth;
    void main() {
      reflected = textureMatrix * vec4(position, 1.0);
      lake = (modelMatrix * vec4(position, 1.0)).xz;
      bank = depth;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,fragmentShader:`
    uniform sampler2D tDiffuse;
    uniform float time;
    uniform float night;
    uniform vec4 vessels[2];
    varying vec4 reflected;
    varying vec2 lake;
    varying float bank;
    ${le}
    void main() {
      vec2 p = lake * vec2(1.1, 2.4);
      float train = sin(p.y * 2.4 - 2.1*time + sin(p.x*0.8));
      float ripple = valueNoise(p + vec2(-0.31*time, 0.68*time)) - 0.5;
      vec2 uv = reflected.xy / reflected.w;
      uv += vec2(0.002*ripple, 0.009*train + 0.018*ripple);
      vec4 mirror = texture2D(tDiffuse, uv);
      float shadow = 0.0;
      float foam = 0.0;
      for (int i=0; i<2; i++) {
        vec4 boat = vessels[i];
        vec2 d = lake - boat.xy;
        vec2 q = vec2(dot(d,boat.zw), dot(d,vec2(-boat.w,boat.z)));
        float reach = i == 0 ? 2.6 : 1.69;
        vec2 local = q / vec2(reach,0.58);
        shadow += exp(-1.65*dot(local,local));
        float bow = length(vec2((q.x-reach+0.52)*0.58, q.y));
        foam += (1.0 - smoothstep(0.02,0.18,abs(bow-0.34-0.08*train))) * smoothstep(reach-0.7,reach,q.x);
      }
      vec3 deep = mix(vec3(0.16,0.41,0.43), vec3(0.011,0.034,0.057), night);
      vec3 sky = mix(vec3(0.68,0.79,0.83), vec3(0.075,0.13,0.20), night);
      vec3 water = mix(deep, sky, 0.41 + ripple*0.26 + train*0.06);
      water = mix(water, mirror.rgb, mirror.a*(0.52 + 0.23*exp(-0.06*abs(lake.y)))) * (1.0 - 0.63*shadow);
      float glint = smoothstep(0.37,0.54,ripple + 0.11*train);
      water += (foam*0.55 + glint*0.39) * mix(1.0, 0.24, night);
      gl_FragColor = vec4(water, 0.93 + 0.07*smoothstep(0.0,6.0,bank));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `};function qe(){let e=[],t=[],n=[],{scale:r,slope:i}=V;for(let a=0;a<=160;a++){let o=V.width*a/160,s=R(o),c=B(o);for(let t of[s,s+8,c-8,c])e.push((o-V.x)/r,(V.y-t)/(i*r),0),n.push(Math.min(t-s,c-t));if(a!==0)for(let e=4*(a-1);e<4*a-1;e++)t.push(e,e+1,e+4,e+4,e+1,e+5)}let a=new m;a.setAttribute(`position`,new l(e,3)),a.setAttribute(`depth`,new l(n,1)),a.setIndex(t);let o=new me(a,{shader:Ke,multisample:0});return o.rotation.x=-Math.PI/2,o.material.transparent=!0,o.material.depthWrite=!1,{mirror:o,update(e,t){let{uniforms:n}=o.material;n.time.value=e.t,n.night.value=t,e.boats.forEach(({x:e,z:t,yaw:r},i)=>{n.vessels.value[i].set(e,t,Math.cos(r),Math.sin(r))})}}}function Je(){let e=new m,t=new y(new Float32Array(12288),3).setUsage(u),n=new y(new Float32Array(16384),4).setUsage(u);e.setAttribute(`position`,t),e.setAttribute(`color`,n);let r=new b(e,new T({vertexColors:!0,depthWrite:!1,transparent:!0,side:2}));r.renderOrder=2,r.frustumCulled=!1;let i=(e,[r,i,a],o,s)=>{t.setXYZ(e,r,i,a),n.setXYZW(e,o.r,o.g,o.b,s)},a;function o(e,t,n,r,o){let s=t[0]-e[0],c=t[2]-e[2],l=n/(Math.hypot(s,c)||1),u=(e,t)=>i(a++,[e[0]-c*l*t,.014,e[2]+s*l*t],r,o);u(e,-1),u(e,1),u(t,-1),u(t,-1),u(e,1),u(t,1)}function s({boats:r,rings:i},s){a=0;for(let{wake:e}of r)for(let t of e)for(let e=1;e<t.length;e++){let n=1-e/t.length;o(t[e-1],t[e],.062*n,s.gleam,.62*n)}for(let{x:e,z:t,radius:n,strength:r}of i)for(let i of[1,.64]){let a=i*n,c=[e+a,0,t];for(let n=1;n<=24;n++){let l=n*Math.PI/12,u=[e+a*Math.cos(l),0,t+a*Math.sin(l)];o(c,u,.028,i===1?s.ripple:s.gleam,r*.9),c=u}}e.setDrawRange(0,a),t.needsUpdate=n.needsUpdate=!0}return{mesh:r,draw:s}}function Ye({fleet:e,air:r,reflectionScale:i}){let{viewport:{dpr:a},size:o}=t(),{mirror:s,update:c}=(0,H.useMemo)(()=>qe(),[]),l=(0,H.useMemo)(()=>Je(),[]),u=(0,H.useMemo)(()=>new _,[]),d=(0,H.useRef)(null);return(0,H.useEffect)(()=>{let e=a*i;s.getRenderTarget().setSize(Math.max(128,Math.round(o.width*e)),Math.max(48,Math.round(o.height*e)))},[a,s,i,o]),(0,H.useEffect)(()=>()=>{s.geometry.dispose(),s.dispose(),l.mesh.geometry.dispose(),l.mesh.material.dispose()},[s,l]),n(()=>{let t=e.frame;c(t,r.live.night),l.draw(t,r.live),d.current.count=t.spray.length,t.spray.forEach((e,t)=>{u.position.fromArray(e),u.updateMatrix(),d.current.setMatrixAt(t,u.matrix)}),d.current.instanceMatrix.needsUpdate=!0}),(0,K.jsxs)(K.Fragment,{children:[(0,K.jsx)(`primitive`,{object:s}),(0,K.jsx)(`primitive`,{object:l.mesh}),(0,K.jsxs)(`instancedMesh`,{ref:d,args:[null,null,48],frustumCulled:!1,children:[(0,K.jsx)(`sphereGeometry`,{args:[.024,6,4]}),(0,K.jsx)(`meshStandardMaterial`,{color:`#d3ebef`,roughness:.14})]})]})}var Xe=`
uniform vec3 rangeIcefall[ICEFALL_ROWS];
uniform float rangeGlow;
uniform vec4 rangeLight;
uniform vec3 rangeAir;
uniform float rangeBounce;
uniform vec3 rangeWarm;
varying vec2 vSketch;
varying vec4 vRange;
varying vec4 vShade;
${ae}

float rangeHash(int x, int y) {
  uint h = uint(x) * 374761393u ^ uint(y) * 668265263u ^ 3906014155u; // the last: 23 × 1103515245, as Math.imul has it
  h = (h ^ (h >> 13u)) * 1274126177u;
  return float(h ^ (h >> 16u)) / 4294967296.0;
}
float rangeNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 s = f * f * (3.0 - 2.0 * f);
  int x = int(i.x);
  int y = int(i.y);
  float a = rangeHash(x, y);
  float b = rangeHash(x + 1, y);
  float c = rangeHash(x, y + 1);
  float d = rangeHash(x + 1, y + 1);
  return a + (b - a) * s.x + (c - a) * s.y + (a - b - c + d) * s.x * s.y;
}


/* The surface's normal turned by its relief (world units), from how the relief changes across the pixel. */
vec3 rockRelief(vec3 position, vec3 surfaceNormal, float relief) {
  vec3 sigmaX = dFdx(position);
  vec3 sigmaY = dFdy(position);
  vec3 r1 = cross(sigmaY, surfaceNormal);
  vec3 r2 = cross(surfaceNormal, sigmaX);
  float det = dot(sigmaX, r1);
  vec3 gradient = sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2);
  return normalize(abs(det) * surfaceNormal - gradient);
}

/* Each thin bed's own shade (0 … 1), changing to the next bed's within a pixel at their parting. */
float bedShade(float bed) {
  float cell = floor(bed);
  float next = smoothstep(1.0 - fwidth(bed), 1.0, bed - cell);
  return mix(rangeHash(int(cell), 401), rangeHash(int(cell) + 1, 401), next);
}

struct Rock { vec3 colour; float roughness; float relief; vec3 warmth; float haze; float bounce; };

/* A step from 0 to 1 between two edges, widened by how much v changes across the pixel, so it never aliases. */
float filtered(float edge0, float edge1, float v) {
  float w = 0.5 * fwidth(v);
  return smoothstep(edge0 - w, edge1 + w, v);
}

Rock rockAt(vec2 p, vec4 range, float lit, float glacier) {
  float x = p.x;
  float y = p.y;
  float depth = range.x;
  float couloir = abs(range.y);
  // How much of the drawing a pixel covers (units): detail finer than about two pixels fades out, as it would only glitter.
  float footprint = max(length(dFdx(p)), length(dFdy(p)));
  float pixel = 0.5 * footprint;
  float layered = 1.0 - smoothstep(1.0, 2.0, footprint);
  float grained = 1.0 - smoothstep(0.7, 1.4, footprint);

  // The bedding, dipping gently to the east: darker bands, broken here and there, and snow on the ledges, where the
  // drawing has them (bandAt, ledgeAt), but cut clean: a bed of rock begins and ends where it does, not in a smudge.
  float bedding = y - 0.12 * (x - ${Se[0].toFixed(1)}) + 10.0 * rangeNoise(vec2(x / 160.0, 3.0));
  // (Their relief keeps the drawing's softer edges: a step in it as sharp as the colour's would come out in dashes.)
  float bandShape = smoothstep(0.56, 0.7, rangeNoise(vec2(bedding / 10.0, x / 260.0))) * smoothstep(0.25, 0.5, rangeNoise(vec2(x / 120.0 + 11.0, bedding / 50.0)));
  float band = filtered(0.3, 0.42, bandShape);
  float ledgeShape = smoothstep(0.74, 0.82, rangeNoise(vec2(bedding / 5.0 + 50.0, x / 180.0))) * smoothstep(0.35, 0.6, rangeNoise(vec2(x / 90.0 + 31.0, bedding / 30.0)));
  float ledge = filtered(0.3, 0.42, ledgeShape);
  float grain = rangeNoise(vec2(x / 14.0 + 7.0, y / 14.0));
  // Finer than the pencil goes, where the screen can show it: the thin beds within, each its own shade, and the rock's grain.
  float layers = mix(0.5, bedShade(bedding / 4.0), layered);
  float fine = mix(0.5, rangeNoise(vec2(x / 2.6 + 500.0, y / 2.6)), grained);

  // Gullies down the faces turned from the sun, along their fall line, as the pencil hatches them; a few hold snow, broken by the beds.
  float fall = range.w;
  float along = x - depth * cos(fall) / sin(fall);
  float shaded = 1.0 - smoothstep(0.2, 0.6, lit);
  float gully = rangeNoise(vec2(along / 8.0 + 20.0, y / 40.0)) * shaded;
  float groove = filtered(0.62, 0.8, gully);
  float gullySnow = filtered(0.86, 0.92, gully) * smoothstep(40.0, 120.0, depth) * filtered(0.46, 0.56, rangeNoise(vec2(along / 8.0 + 40.0, bedding / 16.0)));

  // The couloir from the col: its walls darker, snow down its middle.
  float wall = (1.0 - smoothstep(8.0 + 0.06 * depth, 44.0 + 0.08 * depth, couloir)) * smoothstep(0.0, 30.0, depth);
  float couloirSnow = (1.0 - filtered(3.5 + 0.045 * depth, 5.0 + 0.055 * depth, couloir)) * smoothstep(0.0, 20.0, depth);

  // Scree below the cliffs, down to the trees: pale stones, the gaps between them darker. The snow ends above it.
  float scree = smoothstep(-6.0, 18.0, range.z);
  float stones = rangeNoise(vec2(x / 6.0 + 70.0, y / 4.5));

  // Pale grey limestone, warm in the sun, its beds darker.
  vec3 rock = mix(linear(vec3(0.74, 0.72, 0.68)), linear(vec3(0.5, 0.49, 0.47)), 0.75 * band);
  rock *= 0.86 + 0.2 * grain + 0.12 * (layers - 0.5) + 0.08 * (fine - 0.5);
  rock *= (1.0 - 0.25 * wall) * (1.0 - 0.22 * groove);
  rock = mix(rock, linear(vec3(0.71, 0.69, 0.65)) * (0.86 + 0.16 * stones + 0.1 * (fine - 0.5)), scree);
  float snow = max(ledge * 0.94, max(gullySnow, couloirSnow * 0.95)) * (1.0 - scree);
  vec3 colour = mix(rock, linear(vec3(0.95, 0.96, 0.98)) * (0.96 + 0.04 * fine), snow);
  float roughness = mix(0.93, 0.78, snow);
  // The beds stand out as low cliffs; the ledges are shelves; the gullies cut in.
  float relief = 0.08 * bandShape - 0.04 * ledgeShape - 0.05 * groove - 0.08 * (1.0 - smoothstep(4.0, 14.0, couloir));
  relief += 0.02 * (fine - 0.5) * (1.0 - 0.7 * snow);
  relief = mix(relief, 0.012 * stones * grained, scree);

  // The glacier in the cirque (how far inside its edge: glacierInside, contactScene.js): ice, bluest in the horn's
  // shadow on its west side and paling into the sun; in its icefall rows of crevasses across the flow, bowed down the
  // middle, where the ice moves fastest. (No derivatives in here: they are not to be had where some pixels skip it.)
  float ice = smoothstep(-0.8 * footprint, 0.8 * footprint, glacier) * smoothstep(4.0, 6.0, depth);
  if (ice > 0.0) {
    float west = 1.0 - smoothstep(1990.0, 2210.0, x - 0.25 * (y - 300.0));
    float swell = rangeNoise(vec2(x / 46.0 + 140.0, y / 22.0));
    vec3 rocks = colour;
    float rockRoughness = roughness;
    float rockRelief = relief;
    colour = mix(linear(vec3(0.93, 0.95, 0.96)), linear(vec3(0.84, 0.9, 0.94)), west) * (0.96 + 0.05 * grain);
    // Its surface swelling and sagging as it flows; under the skyline the crack where it pulls away from the rock above.
    relief = 0.3 * (swell - 0.5) + 0.02 * (grain - 0.5);
    float schrund = (1.0 - smoothstep(0.6 - pixel, 1.8 + pixel, abs(depth - 26.0 - 8.0 * swell))) * smoothstep(0.35, 0.5, rangeNoise(vec2(x / 30.0 + 200.0, 4.0)));
    colour = mix(colour, linear(vec3(0.38, 0.48, 0.58)), 0.75 * schrund);
    relief -= 0.04 * schrund;
    // The rows lie well apart, so only the nearest can crack a point.
    int nearest = 0;
    float gap = 1e6;
    for (int row = 0; row < ICEFALL_ROWS; row++) {
      vec3 level = rangeIcefall[row];
      float across = (x - level.y) / level.z;
      float off = abs(y - level.x - 9.0 * (1.0 - across * across));
      if (off < gap) {
        gap = off;
        nearest = row;
      }
    }
    vec3 level = rangeIcefall[nearest];
    float row = float(nearest);
    float across = (x - level.y) / level.z;
    float bow = level.x + 9.0 * (1.0 - across * across) + 5.0 * (rangeNoise(vec2(x / 26.0, row * 5.1 + 80.0)) - 0.5);
    float crack = (1.0 - smoothstep(0.5 - pixel, 1.6 + pixel, abs(y - bow))) * smoothstep(0.42, 0.5, rangeNoise(vec2(x / 11.0 + row * 7.0, row * 3.0 + 9.0)));
    crack *= 1.0 - smoothstep(0.86, 1.0, abs(across));
    colour = mix(colour, linear(vec3(0.42, 0.55, 0.65)), 0.8 * crack);
    relief -= 0.05 * crack;
    colour = mix(rocks, colour, ice);
    relief = mix(rockRelief, relief, ice);
    roughness = mix(rockRoughness, 0.45, ice);
  }

  // The last of the sun on the summits, as the drawing's wash: warm by day, the moon's by night.
  vec3 warmth = mix(vec3(1.0), rangeWarm, rangeLight.w * rangeGlow * (1.0 - smoothstep(205.0, 520.0, y)));
  // The air between: the range seen through it, paler towards its foot, where the mist lies over the lake.
  float haze = rangeLight.z * (0.35 + 0.65 * smoothstep(420.0, 720.0, y));
  // Snow and ice light one another, and the cirque's walls light the glacier: more light comes back into their shade.
  float bounce = 1.0 + rangeBounce * max(ice, snow);
  return Rock(colour, roughness, relief, warmth, haze, bounce);
}
`,Ze=[528,548,570,594,620,648],q={light:new s(2.6,3.2,.22,1),warm:new C(1,.5,.36),bounce:1.2,air:new C(1.98,2.02,2.07)},J={light:new s(.8,10,.2,.5),warm:new C(.62,.72,.95),bounce:.3,air:new C(.075,.09,.115)};function Qe(){let e={rangeIcefall:{value:Ze.map(e=>{let[t,n]=Ne(je,e);return new C(e,(t+n)/2,(n-t)/2)})},rangeGlow:{value:1},rangeLight:{value:q.light.clone()},rangeWarm:{value:q.warm.clone()},rangeAir:{value:q.air.clone()},rangeBounce:{value:q.bounce}},t=new g({roughness:.92,metalness:0});t.defines={ICEFALL_ROWS:Ze.length},t.onBeforeCompile=t=>{Object.assign(t.uniforms,e),t.vertexShader=t.vertexShader.replace(`#include <common>`,`#include <common>
attribute vec2 sketch;
attribute vec4 range;
attribute vec4 shade;
varying vec2 vSketch;
varying vec4 vRange;
varying vec4 vShade;`).replace(`#include <begin_vertex>`,`#include <begin_vertex>
vSketch = sketch;
vRange = range;
vShade = shade;`),t.fragmentShader=t.fragmentShader.replace(`#include <common>`,`#include <common>\n${Xe}`).replace(`#include <color_fragment>`,`#include <color_fragment>
Rock rock = rockAt(vSketch, vRange, vShade.x, vShade.w);
diffuseColor.rgb = rock.colour;`).replace(`#include <roughnessmap_fragment>`,`#include <roughnessmap_fragment>
roughnessFactor = rock.roughness;`).replace(`#include <normal_fragment_begin>`,`#include <normal_fragment_begin>
normal = rockRelief(-vViewPosition, normal, rock.relief);`).replace(`#include <aomap_fragment>`,`reflectedLight.directDiffuse *= vShade.z * rangeLight.x * rock.warmth;
reflectedLight.directSpecular *= vShade.z * rangeLight.x;
reflectedLight.indirectDiffuse *= rangeLight.y * vShade.y * rock.bounce;
#include <aomap_fragment>`).replace(`#include <opaque_fragment>`,`outgoingLight = mix(outgoingLight, rangeAir, rock.haze);
#include <opaque_fragment>`)};let n=new g({vertexColors:!0,roughness:.94,metalness:0});return n.onBeforeCompile=t=>{Object.assign(t.uniforms,e),t.fragmentShader=t.fragmentShader.replace(`#include <common>`,`#include <common>
uniform vec4 rangeLight;
uniform vec3 rangeAir;`).replace(`#include <aomap_fragment>`,`reflectedLight.directDiffuse *= rangeLight.x;
reflectedLight.directSpecular *= rangeLight.x;
reflectedLight.indirectDiffuse *= rangeLight.y;
#include <aomap_fragment>`).replace(`#include <opaque_fragment>`,`outgoingLight = mix(outgoingLight, rangeAir, min(1.0, 1.9 * rangeLight.z));
#include <opaque_fragment>`)},{material:t,far:n,light(t,n){e.rangeGlow.value=n,e.rangeLight.value.lerpVectors(q.light,J.light,t),e.rangeWarm.value.lerpVectors(q.warm,J.warm,t),e.rangeAir.value.lerpVectors(q.air,J.air,t),e.rangeBounce.value=q.bounce+(J.bounce-q.bounce)*t}}}var{scale:Y,slope:X}=V,Z=e=>(e-V.y)/(X*Y),Q=(e,t)=>Z(t)+(t-B(e))*.03,$=(e,t,n)=>[(e-V.x)/Y,((V.y-t)/Y+X*n)/ge,n];function $e(e,t=V.width/V.bottom){let{x:n,y:r,width:i,bottom:a}=V,o=Math.max(0,i/t-a);e.setViewOffset(i,a,i/2-n,a/2-r-o,i,a+o)}function et(){let{width:e,bottom:t}=V,n=new p(-e/(2*Y),e/(2*Y),t/(2*Y),-t/(2*Y),.1,210);return $e(n),n.manual=!0,n.position.set(0,X*105,ge*105),n.lookAt(0,0,0),n}function tt(e,t,n,r=new g({vertexColors:!0,side:2,roughness:.94})){let i=[],a=[],o=[];for(let r=0;r<=t;r++)for(let s=0;s<=e;s++){let[c,l]=n(s/e,r/t);if(i.push(...c),a.push(l.r,l.g,l.b),!s||!r)continue;let u=r*(e+1)+s;o.push(u-e-2,u-1,u,u,u-e-1,u-e-2)}let s=new m;s.setAttribute(`position`,new l(i,3)),s.setAttribute(`color`,new l(a,3)),s.setIndex(o),s.computeVertexNormals();let c=new b(s,r);return c.receiveShadow=!0,c}var nt=[-38,47,36],rt=new C(...nt).normalize();function it(e,t,n,r){let i=t+1,a=(e,t)=>{let a=new Float32Array(e.length),o=t?i:n+1,s=t?n+1:i;for(let n=0;n<s;n++){let s=e=>t?n*i+e:e*i+n,c=0,l=0;for(let t=0;t<=Math.min(r,o-1);t++)c+=e[s(t)],l++;for(let t=0;t<o;t++){a[s(t)]=c/l;let n=t+r+1,i=t-r;n<o&&(c+=e[s(n)],l++),i>=0&&(c-=e[s(i)],l--)}}return a};return a(a(e,!0),!1)}var at=6,ot=.3,st=5,ct=[-.7,1,.2,-.9,.1,1.25,-1,.9,-.2];function lt(e,t,n){let r=Ie(e),i=e[0][0],a=e.at(-1)[0],o=Math.round(520*t),s=Math.round(200*t),c=o+1,l=c*(s+1),u=fe(51),d=te(102),f=new Float32Array(720*z.length);for(let e=0;e<720;e++)for(let t=0;t<z.length;t++)f[e*z.length+t]=Te(t,150+e);let p=(e,t)=>{let n=Math.min(718,Math.max(0,t-150)),r=Math.floor(n),i=n-r,a=r*z.length+e;return f[a]+(f[a+z.length]-f[a])*i},h=new Float32Array(c),g=new Float32Array(c),_=new Float32Array(c),v=new Float32Array(l*2),x=new Float32Array(l*4),S=new Float32Array(l*4),C=new Float32Array(l),w=new Float32Array(l),T=new Float32Array(l);for(let e=0;e<=o;e++){let t=i+(a-i)*e/o;h[e]=r(t),g[e]=R(t)+1,_[e]=ye(t,Math.max(Fe(t),h[e]+4))}for(let e=0;e<=s;e++)for(let t=0;t<=o;t++){let n=e*c+t,r=i+(a-i)*t/o,l=h[t]+(g[t]-h[t])*(e/s),f=l-h[t],m=0;for(;m<z.length&&p(m,l)<=r;)m++;let y=m===0?i:p(m-1,l),b=m===z.length?a:p(m,l),E=Math.min(1,Math.max(0,(r-y)/(b-y||1))),D=1-.6*Math.max(A(200,420,f),A(540,700,l)),O=r-p(2,l);T[n]=A(-6,18,l-_[t]);let k=(1-A(0,34+.07*f,Math.abs(O)))*A(0,30,f)*(1-.8*T[n]),ee=(u((r+l*.19)/110,l/240)-.45)*.5+(d(r/70,l/40)-.5)*.3;C[n]=Z(R(r))-at-ot*(g[t]-l)/Y+st*D*(ct[m]+(ct[m+1]-ct[m])*E)-1.1*k+ee*D;let j=r>1930&&r<2290?ke(r,l):-100;w[n]=+(f>5&&j>0),S[4*n+3]=j,v[2*n]=r,v[2*n+1]=l,x.set([f,O,l-_[t],Ee[m].fall],4*n),S[4*n]=+!!Ee[m].lit}let E=it(C,o,s,7),D=it(w,o,s,3);for(let e=0;e<l;e++)C[e]+=(E[e]-C[e])*Math.max(D[e],.6*T[e]);let O=it(C,o,s,9),k=new Float32Array(l*3);for(let e=0;e<l;e++)S[4*e+1]=Math.min(1,Math.max(.62,1-.3*(O[e]-C[e]))),k.set($(v[2*e],v[2*e+1],C[e]),3*e);let ee=rt.x*Y,j=-Y*(rt.y*ge-X*rt.z),ne=(e,t)=>{let n=(e-i)/(a-i)*o,r=Math.floor(n);if(r<0||r>=o)return-1/0;let l=0;for(let[e,i]of[[r,1-(n-r)],[r+1,n-r]]){let n=(t-h[e])/(g[e]-h[e]);if(n<0||n>1)return-1/0;let r=Math.min(s-1,Math.floor(n*s)),a=n*s-r;l+=i*(C[r*c+e]+(C[(r+1)*c+e]-C[r*c+e])*a)}return l},M=Math.ceil(o/3),N=Math.ceil(s/3),re=new Float32Array((M+1)*(N+1)).fill(1);for(let e=0;e<=N;e++)for(let t=0;t<=M;t++){let n=Math.min(s,e*3)*c+Math.min(o,t*3),r=1;for(let e=.35;e<40;e+=.35){let t=v[2*n]+ee*e,a=v[2*n+1]+j*e;if(t<i||a<190)break;let o=ne(t,a);if(r=Math.min(r,1-A(0,.6,o-C[n]-rt.z*e)),!r)break}re[e*(M+1)+t]=r}for(let e=0;e<=s;e++)for(let t=0;t<=o;t++){let n=Math.min(M-1,Math.floor(t/3)),r=Math.min(N-1,Math.floor(e/3)),i=Math.min(1,t/3-n),a=Math.min(1,e/3-r),o=(e,t)=>re[(r+t)*(M+1)+n+e];S[4*(e*c+t)+2]=(o(0,0)*(1-i)+o(1,0)*i)*(1-a)+(o(0,1)*(1-i)+o(1,1)*i)*a}let ie=new Uint32Array(o*s*6),ae=0;for(let e=1;e<=s;e++)for(let t=1;t<=o;t++){let n=e*c+t;ie.set([n-c-1,n-1,n,n,n-c,n-c-1],ae),ae+=6}let P=new m;P.setAttribute(`position`,new y(k,3)),P.setAttribute(`sketch`,new y(v,2)),P.setAttribute(`range`,new y(x,4)),P.setAttribute(`shade`,new y(S,4)),P.setIndex(new y(ie,1)),P.computeVertexNormals();let F=new b(P,n);return F.name=`near range`,F.receiveShadow=!0,F}var ut=12,dt=3;function ft(e,t,n){let r=Ie(e),i=[[e[0][0],-.4]];for(let[e,t]of be.entries()){if(e){let n=be[e-1];for(let e=n;e<=t;e++)r(e)>r(n)&&(n=e);i.push([n,-1])}i.push([t,1])}i.push([e.at(-1)[0],-.4]);let a=e=>{let t=1;for(;t<i.length-1&&i[t][0]<e;)t++;let[n,r]=i[t-1],[a,o]=i[t];return r+(o-r)*Math.min(1,Math.max(0,(e-n)/(a-n||1)))},o=te(28),s=new x(`#a2aebb`),c=new x(`#eef3f6`),l=new x(`#ffe1cc`),u=new x(`#bac7c8`),d=new x,f=tt(Math.round(480*t),Math.round(90*t),(t,n)=>{let i=e[0][0]+t*(e.at(-1)[0]-e[0][0]),f=r(i),p=f+(R(i)+1-f)*n,m=o(i/22,p/11),h=Z(R(i))-ut-44*(1-n)+dt*a(i)*Math.sqrt(1-n)+(m-.5)*.8,g=1-A(436,452,p+90*(o(i/98,p/30)-.5)+40*m);return d.copy(s).lerp(c,g*.8).lerp(l,.3*(1-A(380,480,p))),d.multiplyScalar(.94+m*.18),d.lerp(u,.2),[$(i,p,h),d]},n);return f.name=`far range`,f}function pt({detail:e,plants:t,tier:n},r=null){let i=new D,a=N(177),s=te(17,3),c=new x(`#9c9a68`),l=new x(`#928475`),u=new x(`#3c5244`),d=new x,f=Ie(Oe),p=we(),m=Qe();m.material.side=2,m.far.side=2,i.add(ft(p.far,e,m.far),lt(p.range,e,m.material));let h=e=>R(e)-(e<990?f(e):Fe(e)),y=tt(310,16,(e,t)=>{let n=-60+2530*e,r=R(n),i=(h(n)+8*s(n/33,0))*(1-t);return d.copy(u).multiplyScalar(1.2-.52*t+s(n/12,i/27)*.55),[$(n,r-i,Z(r)-.034*i),d]});y.name=`forest slope`,i.add(y),i.add(tt(160,32,(e,t)=>{let n=1150+e*1320,r=B(n),i=r+(1160-r)*t,a=s(n/24,i/15);return d.copy(l).lerp(c,A(1,14,i-r+a*6)).multiplyScalar(.89+.24*a),[$(n,i,Q(n,i)+a*.17*t),d]}));let b=new _;function S(e,t,n,r){let s=new o(e,t,n);for(let e=0;e<n;e++){let[t,n,i,o,c,l,u]=r(e);b.position.set(...$(t,n,i)),b.scale.set(o/Y,c/Y,l/Y),b.rotation.y=a()*6.28,b.updateMatrix(),s.setMatrixAt(e,b.matrix),s.setColorAt(e,d.set(u??`#ffffff`).multiplyScalar(.76+a()*.48))}return s.receiveShadow=!0,i.add(s),s}let C=ce();S(F(3),ie(r),Math.round(3200*t),()=>{let e=a()*2480-40,t=R(e),n=Math.max(0,h(e)-14)*a()**1.6,r=9+a()*20;return[e,t-n,Z(t)-n*.025,r*.43,r,r*.43]});let w=Ce.map(({x:e,base:t,width:r,height:o})=>{let s=de({width:r/Y,height:o/Y,seed:Math.floor(a()*65536),low:n===`low`},C);return s.position.set(...$(e,t,Q(e,t))),s.rotation.y=a()*Math.PI*2,i.add(s),s}),T=[[1906,910,158,43],[2012,910,50,22],[1804,912,41,16],[1386,958,52,34],[2320,920,63,34]];return S(ue(),new g({vertexColors:!0,side:2,roughness:1}),T.length,e=>{let[t,n,r,i]=T[e];return[t,n,Q(t,n),r,i,r]}),S(new v(.5,1,4).translate(0,.5,0),new g({side:2,roughness:1}),Math.round(2400*t),e=>{let t=1210+a()*1250,n=B(t),r=n+(1130-n)*a(),i=2+a()**2*12,o=[`#bd678d`,`#e8a961`,`#8589c5`][e%3];return[t,r,Q(t,r),1.65,i,1.65,e%13?`#74753f`:o]}),{group:i,light:m.light,sway(e){C.time.value=e,w.forEach((t,n)=>{t.rotation.z=.009*oe.value*Math.sin(e*2*Math.PI/(5.5+n*.8)+n)})},dispose(){let e=new Set;i.traverse(t=>{t.geometry?.dispose(),t.material&&e.add(t.material),t.isInstancedMesh&&t.dispose()});for(let t of e)t.dispose();C.dispose()}}}var mt={"bride-skin":`#f5d7c7`,"bride-hair":`#bf9663`,"groom-skin":`#ebc3ac`,"groom-hair":`#765037`,"photographer-skin":`#be896b`,"photographer-hair":`#201e1d`,eye:`#38261b`,"jacket-light":`#54626a`,jacket:`#354148`,suit:`#2c3038`,trousers:`#4f453d`,gear:`#151b20`,"gear-light":`#535e63`,glass:`#8bd6e9`,glint:`#ffffff`,gown:`#fff9ed`,strap:`#a74637`,fireweed:`#da778c`};function ht(e){let t=De[e],n=[[t[0][0],0],...t,[t.at(-1)[0],0]],r=new S(n.map(([e,t])=>new c(t,e)),24);if(e===`gown`){let e=r.attributes.position;for(let t=0;t<e.count;t++){let n=e.getX(t),r=e.getZ(t),i=1+.075*Math.sin(Math.atan2(n,r)*9)*(1-e.getY(t));e.setXYZ(t,n*i,e.getY(t),r*i)}r.computeVertexNormals()}return r}function gt(){let e=new D,t={},n=new _,r=new C,i=new C(0,1,0),a=new x,s=(n,r,i,s)=>{let c=new g({roughness:.68,...s}),l=new o(r,c,i);l.setColorAt(0,a.set(`#ffffff`)),l.instanceMatrix.setUsage(u),l.frustumCulled=!1,l.castShadow=l.receiveShadow=!0,e.add(l),t[n]=l};s(`oval`,new d(1,12,9).scale(1,.5,1).translate(0,.5,0),64),s(`bar`,new h(1,1,1,10).translate(0,.5,0),48),s(`box`,new w(2,1,2).translate(0,.5,0),12),s(`cloth`,ht(`cloth`),36),s(`coat`,ht(`coat`),4),s(`gown`,ht(`gown`),1),s(`veil`,ht(`veil`),1,{transparent:!0,opacity:.59,depthWrite:!1});let c=Object.fromEntries(Object.entries(Me).map(([e,{x:t,y:n}])=>[e,Q(t,n)+.23]));function l(e,o,s,l,u,d,f){let p=t[e],m=([e,t,n])=>$(e,t,c[f]+n/V.scale);n.position.fromArray(m(o)),r.fromArray(m(s)).sub(n.position),n.scale.set(l/V.scale,r.length(),u/V.scale),n.quaternion.setFromUnitVectors(i,r.normalize()),n.updateMatrix(),p.setMatrixAt(p.count,n.matrix),p.setColorAt(p.count++,a.set(mt[d]))}return{group:e,pose(t,n){for(let t of e.children)t.count=0;Ae(t,l,n);for(let t of e.children)t.instanceMatrix.needsUpdate=!0,t.instanceColor.needsUpdate=!0},dispose(){for(let t of e.children)t.geometry.dispose(),t.material.dispose(),t.dispose()}}}function _t(){let e=t(e=>e.camera),n=t(e=>e.size),r=t(e=>e.invalidate);return(0,H.useLayoutEffect)(()=>{n.width<=0||n.height<=0||($e(e,n.width/n.height),r())},[e,n,r]),null}function vt(e,t,n){let r=[],i=t=>{for(let n of t){let t=e.properties.get(n).currentProgram;t&&r.push(t)}},a=new f(1,1),o=e.getRenderTarget();return e.setRenderTarget(a),i(e.compile(t,n)),e.setRenderTarget(o),i(e.compile(t,n)),a.dispose(),new Promise(e=>{let t=()=>{r.every(e=>e.isReady())?e():setTimeout(t,16)};t()})}function yt({clock:e,active:r,still:i,theme:a,onReady:o,quality:s,compiled:c,onCompiled:l}){let[u]=(0,H.useState)(()=>re(a)),[d]=(0,H.useState)(ee),f=k(i),p=(0,H.useMemo)(()=>{let{live:e}=u;return{lit:e.cloud,shaded:e.cloudShade,air:e.fog,get night(){return e.night}}},[u]),m=(0,H.useMemo)(()=>Ge(!0),[]),h=(0,H.useMemo)(()=>gt(),[]),g=pe(),_=(0,H.useMemo)(()=>pt(s,g),[s,g]),v=(0,H.useRef)(null),y=(0,H.useRef)(null),b=(0,H.useRef)(!1),x=(0,H.useRef)({time:0,frames:0}),S=t(e=>e.invalidate),C=t(e=>e.gl),w=t(e=>e.scene),T=t(e=>e.camera);return(0,H.useEffect)(()=>{let e=!0;return vt(C,w,T).then(()=>{e&&l()}),()=>{e=!1}},[C,w,T,l]),(0,H.useEffect)(()=>{c&&r&&i&&S()},[c,r,i,a,S]),(0,H.useEffect)(()=>()=>m.dispose(),[m]),(0,H.useEffect)(()=>()=>_.dispose(),[_]),(0,H.useEffect)(()=>()=>h.dispose(),[h]),n(({gl:t,viewport:n,setDpr:r},s)=>{let c=d.update(a,f.settings.time,f.live,s,i);i?u.set(c):(u.ease(c,1-Math.exp(-s*3.5)),M(x.current,s,n,r)),v.current.color.copy(u.live.sun),v.current.intensity=u.live.sunStrength+.55,y.current.color.copy(u.live.sky),y.current.groundColor.copy(u.live.ground),y.current.intensity=u.live.ambient+.68,t.toneMappingExposure=u.live.exposure;let l=e.current.sample();m.pose(l),h.pose(l.t,l.direction),_.sway(l.t),_.light(u.live.night,i?1:.86+.14*Math.sin(l.t*Math.PI/19)),b.current||(b.current=!0,S(),o())},-1),(0,K.jsxs)(K.Fragment,{children:[(0,K.jsx)(`hemisphereLight`,{ref:y}),(0,K.jsx)(`directionalLight`,{ref:v,position:nt,castShadow:!0,"shadow-mapSize-width":s.shadows,"shadow-mapSize-height":1024,"shadow-camera-left":-17,"shadow-camera-right":45,"shadow-camera-top":14,"shadow-camera-bottom":-29,"shadow-camera-near":1,"shadow-camera-far":145,"shadow-normalBias":.018,"shadow-bias":-2e-4}),(0,K.jsx)(`primitive`,{object:_.group}),(0,K.jsx)(`primitive`,{object:h.group}),(0,K.jsx)(`primitive`,{object:m.group}),(0,K.jsx)(Ye,{fleet:m,air:u,reflectionScale:s.reflectionScale}),(0,K.jsx)(se,{weather:f,colour:u.live.fog,scale:106}),(0,K.jsx)(ne,{weather:f,place:j,quality:s,still:i,tones:p})]})}function bt({active:e,onError:t,navigation:n,...i}){let a=(0,H.useMemo)(()=>et(),[]),[o]=(0,H.useState)(O),[s,c]=(0,H.useState)(!1),l=(0,H.useCallback)(()=>c(!0),[]),u=(0,H.useRef)(!1);return(0,H.useLayoutEffect)(()=>(u.current=!1,()=>{u.current=!0}),[]),(0,K.jsxs)(r,{camera:a,frameloop:e&&s?i.still?`demand`:`always`:`never`,dpr:o.dpr,shadows:`percentage`,gl:{antialias:!0,alpha:!0,stencil:!1},onCreated:({gl:e})=>{e.toneMapping=6,e.localClippingEnabled=!0,e.domElement.addEventListener(`webglcontextlost`,e=>{u.current||(e.preventDefault(),t(e))})},children:[(0,K.jsx)(_t,{}),(0,K.jsx)(P,{...n,views:Pe,limits:xe,groundHeight:_e,fixedLens:!0,still:i.still}),(0,K.jsx)(yt,{...i,active:e,quality:o,compiled:s,onCompiled:l})]})}export{bt as default};