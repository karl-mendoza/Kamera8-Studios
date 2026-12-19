import{r as e}from"./rolldown-runtime-BLXQ4ufn.js";import{n as t,r as n,t as r}from"./react-three-7rpyTiyl.js";import{a as i,t as a}from"./react-CxjVg_M2.js";import{G as o,Gn as s,Hn as c,M as l,O as u,R as d,U as f,Un as p,Vn as m,a as h,b as g,ft as _,h as v,ht as y,i as b,it as x,p as S,pt as C,r as w,rt as T,st as E,xn as D}from"./three-core-Pod4hqHw.js";import{C as O,D as k,O as A,S as j,a as ee,b as te,c as ne,i as M,n as N,o as re,r as ie,w as P}from"./plantShapes-C4SA3S1u.js";import{n as ae,r as F}from"./palette-Ce1jKeO_.js";import{C as I,D as L,E as oe,O as se,S as ce,T as le,_ as ue,a as de,b as fe,c as pe,d as me,f as R,g as he,h as ge,i as _e,l as z,m as B,n as ve,o as ye,p as be,r as xe,s as Se,u as Ce,v as we,w as V,x as Te,y as Ee}from"./Contact-CXxON9F2.js";import{H as De}from"./banffSketch-DLCm3Q5I.js";var H=e(i(),1),U=`#222c32`,Oe=`#3e2a24`,W=`#292f32`,G=`#f2e3cb`,ke=`#c48646`,Ae=[`#e5a54a`,`#cf5031`,`#e67945`],je=[`#ae6d49`,`#e6b793`,`#cf9165`],Me=[new y(new c(0,1,0),.008)];function Ne(e){let t=e?I:le,n=[],r=[],i=[],a=new S(e?`#318587`:`#bf4e28`),o=new S(e?G:`#f2914d`),s=new S(e?`#e1ab62`:G);for(let[c,{x:l,width:u,deck:d,rail:f,keel:p}]of t.entries())for(let t=0;t<20;t++){let m=Math.PI*2*t/20,h=Math.cos(m),g=Math.sin(m),_=f+Math.sign(h)*Math.abs(h)**(e?.45:.85)*(h>0?d-f:f-p);n.push(l,_,u*Math.sign(g)*Math.abs(g)**.72);let v=h>.4?o:h>.2?s:a;if(r.push(v.r,v.g,v.b),c===0)continue;let y=(c-1)*20,b=y+t,x=y+(t+1)%20;i.push(b,x,b+20,x,x+20,b+20)}if(e)for(let e=1;e<19;e++)i.push(0,e+1,e);let c=new h;return c.setAttribute(`position`,new l(n,3)),c.setAttribute(`color`,new l(r,3)),c.setIndex(i),c.computeVertexNormals(),new T(c,new E({vertexColors:!0,roughness:.4,clippingPlanes:Me}))}function Pe(e){return new o(e.map(([e,t])=>new m(e,t)),12)}function Fe(e,t=!1){let n=new d,r=Ne(e);if(r.castShadow=r.receiveShadow=!0,n.add(r),t){r.scale.set(.91,2.1,.54),r.position.z=-.55;let e=r.clone();e.position.z=.55,n.add(e)}let i=new E({roughness:.75,clippingPlanes:Me}),a=[],o=new _,s=new S,l=new c(0,1,0),p=new c,m=new c,h=(e,t)=>{let r=new f(e,i,t);return r.setColorAt(0,s.set(`#ffffff`)),r.frustumCulled=!1,r.castShadow=r.receiveShadow=!0,r.instanceMatrix.setUsage(u),a.push(r),n.add(r),e=>{o.updateMatrix(),r.setMatrixAt(r.count,o.matrix),r.setColorAt(r.count++,s.set(e))}},v=h(new D(1,12,9),64),y=h(new g(1,1,1,9).translate(0,.5,0),t?24:20),b=h(Pe([[0,-.13],[.72,-.09],[1,.12],[.97,.38],[.7,.8],[.66,1],[0,1.1]]),18),x=h(Pe([[0,0],[.78,0],[.94,.18],[1,.69],[.91,.93],[.56,1.04],[0,1.05]]),4),C=h(Pe([[0,0],[.22,.03],[.83,.4],[1,.76],[.93,.94],[.64,1],[0,1.015]]),4);function w(e,t,n,r,i,a=0){o.position.fromArray(e),o.scale.set(t,n,r),o.rotation.set(0,-a,0),v(i)}function T(e,t,n,r,i,a=r,s=0){p.fromArray(n).sub(m.fromArray(t)),o.position.fromArray(t),o.scale.set(r,p.length(),a),o.quaternion.setFromUnitVectors(l,p.normalize()),s&&o.rotateY(s),e(i)}function O({hips:t,chest:n,head:r,look:i,twist:a,legs:o,arms:s,ends:c,index:l}){let u=je[e?2:l],d=Ae[e?2:l],f=(e,t,n=0)=>L(r,[e*Math.cos(i)-n*Math.sin(i),t,e*Math.sin(i)+n*Math.cos(i)]);for(let{hip:e,knee:t,ankle:n}of o)T(b,e,t,.088,U),T(b,t,n,.062,U),w(L(n,[.063,-.017,0]),.134,.051,.057,W);w(t,.128,.13,.176,U),T(x,t,n,.117,U,.183,a),T(x,se(t,n,.23),n,.145,d,.202,a);for(let e of[.33,.55])T(y,se(t,n,e),se(t,n,e+.054),.149,W,.204,a);T(y,n,r,.062,u),w(r,.099,.128,.086,u,i),w(f(-.039,.025),.087,.116,.096,Oe,i),w(f(.093,-.008),.026,.029,.021,u,i),(e||l===1)&&w(f(-.132,.002),.069,.077,.066,Oe),w(f(0,.076),.115,.071,.103,l?U:G,i),w(f(.086,.042),.098,.011,.092,l?U:G,i);for(let e of[-1,1])w(f(.084,.011,e*.04),.012,.009,.009,Oe),w(f(0,-.011,e*.084),.019,.026,.017,u);for(let{shoulder:e,elbow:t,hand:n}of s)T(b,e,t,.066,U),T(b,t,n,.047,u),w(e,.073,.073,.074,U),w(n,.051,.047,.043,u);if(c){T(y,c[0],c[1],.018,U);for(let t of e?[0]:[0,1])T(C,se(c[t],c[1-t],.21),c[t],.022,ke,e?.103:.086,.4);e&&T(y,L(c[1],[0,0,-.065]),L(c[1],[0,0,.065]),.022,U)}}function k(r){n.position.set(r.x,r.y,r.z),n.rotation.set(r.roll,-r.yaw,r.pitch,`YZX`);for(let e of a)e.count=0;if(t){w([0,.21,0],1.28,.09,.6,G),w([-.4,.34,0],.33,.09,.29,U),T(x,[-.65,.29,0],[-.75,.78,0],.07,`#318587`,.29);for(let e of[-1,1]){let t=e*.55;T(y,[.12,.32,e*.21],[-.02,.7,e*.21],.023,U);for(let e=0;e<4;e++){let n=r.pedalPhase+e*Math.PI/2,i=[-.98+.27*Math.cos(n),.22+.27*Math.sin(n),t];T(y,[-.98,.22,t],i,.019,U),T(y,L(i,[0,0,-.1]),L(i,[0,0,.1]),.049,`#48656a`)}w([-.98,.35,t],.31,.17,.15,`#318587`)}}else if(e){w([-.24,.106,0],.97,.014,.352,U);for(let e of[.92,1.05])T(y,[e,.119,-.27],[e,.119,.27],.013,W)}else{for(let{hips:e}of r.people){let t=e[0]+.12;w([t,.21,0],.46,.044,.267,U),w([t,.246,0],.426,.024,.233,W),w([t-.33,.286,0],.065,.115,.199,U)}for(let e of[-1.66,1.81])w([e,.211+e*.014,0],.174,.038,.142,U)}r.people.forEach(O);for(let e of a)e.instanceMatrix.needsUpdate=!0,e.instanceColor&&(e.instanceColor.needsUpdate=!0)}return{group:n,pose:k}}function Ie(e=!1){let t=new d,n=[Fe(!1),Fe(!0,e)];return t.add(...n.map(e=>e.group)),{group:t,frame:null,pose(e){this.frame=e,n.forEach((t,n)=>t.pose(e.boats[n]))},dispose(){let e=new Set;t.traverse(t=>{t.isMesh&&(t.geometry.dispose(),t.isInstancedMesh&&t.dispose(),e.add(t.material))}),e.forEach(e=>e.dispose())}}}var K=a(),Le={name:`ContactLake`,uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},time:{value:0},night:{value:0},vessels:{value:[new p,new p]}},vertexShader:`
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
    ${re}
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
  `};function Re(){let e=[],t=[],n=[],{scale:r,slope:i}=V;for(let a=0;a<=160;a++){let o=V.width*a/160,s=R(o),c=B(o);for(let t of[s,s+8,c-8,c])e.push((o-V.x)/r,(V.y-t)/(i*r),0),n.push(Math.min(t-s,c-t));if(a!==0)for(let e=4*(a-1);e<4*a-1;e++)t.push(e,e+1,e+4,e+4,e+1,e+5)}let a=new h;a.setAttribute(`position`,new l(e,3)),a.setAttribute(`depth`,new l(n,1)),a.setIndex(t);let o=new F(a,{shader:Le,multisample:0});return o.rotation.x=-Math.PI/2,o.material.transparent=!0,o.material.depthWrite=!1,{mirror:o,update(e,t){let{uniforms:n}=o.material;n.time.value=e.t,n.night.value=t,e.boats.forEach(({x:e,z:t,yaw:r},i)=>{n.vessels.value[i].set(e,t,Math.cos(r),Math.sin(r))})}}}function ze(){let e=new h,t=new b(new Float32Array(12288),3).setUsage(u),n=new b(new Float32Array(16384),4).setUsage(u);e.setAttribute(`position`,t),e.setAttribute(`color`,n);let r=new T(e,new x({vertexColors:!0,depthWrite:!1,transparent:!0,side:2}));r.renderOrder=2,r.frustumCulled=!1;let i=(e,[r,i,a],o,s)=>{t.setXYZ(e,r,i,a),n.setXYZW(e,o.r,o.g,o.b,s)},a;function o(e,t,n,r,o){let s=t[0]-e[0],c=t[2]-e[2],l=n/(Math.hypot(s,c)||1),u=(e,t)=>i(a++,[e[0]-c*l*t,.014,e[2]+s*l*t],r,o);u(e,-1),u(e,1),u(t,-1),u(t,-1),u(e,1),u(t,1)}function s({boats:r,rings:i},s){a=0;for(let{wake:e}of r)for(let t of e)for(let e=1;e<t.length;e++){let n=1-e/t.length;o(t[e-1],t[e],.062*n,s.gleam,.62*n)}for(let{x:e,z:t,radius:n,strength:r}of i)for(let i of[1,.64]){let a=i*n,c=[e+a,0,t];for(let n=1;n<=24;n++){let l=n*Math.PI/12,u=[e+a*Math.cos(l),0,t+a*Math.sin(l)];o(c,u,.028,i===1?s.ripple:s.gleam,r*.9),c=u}}e.setDrawRange(0,a),t.needsUpdate=n.needsUpdate=!0}return{mesh:r,draw:s}}function Be({fleet:e,air:r,reflectionScale:i}){let{viewport:{dpr:a},size:o}=n(),{mirror:s,update:c}=(0,H.useMemo)(()=>Re(),[]),l=(0,H.useMemo)(()=>ze(),[]),u=(0,H.useMemo)(()=>new _,[]),d=(0,H.useRef)(null);return(0,H.useEffect)(()=>{let e=a*i;s.getRenderTarget().setSize(Math.max(128,Math.round(o.width*e)),Math.max(48,Math.round(o.height*e)))},[a,s,i,o]),(0,H.useEffect)(()=>()=>{s.geometry.dispose(),s.dispose(),l.mesh.geometry.dispose(),l.mesh.material.dispose()},[s,l]),t(()=>{let t=e.frame;c(t,r.live.night),l.draw(t,r.live),d.current.count=t.spray.length,t.spray.forEach((e,t)=>{u.position.fromArray(e),u.updateMatrix(),d.current.setMatrixAt(t,u.matrix)}),d.current.instanceMatrix.needsUpdate=!0}),(0,K.jsxs)(K.Fragment,{children:[(0,K.jsx)(`primitive`,{object:s}),(0,K.jsx)(`primitive`,{object:l.mesh}),(0,K.jsxs)(`instancedMesh`,{ref:d,args:[null,null,48],frustumCulled:!1,children:[(0,K.jsx)(`sphereGeometry`,{args:[.024,6,4]}),(0,K.jsx)(`meshStandardMaterial`,{color:`#d3ebef`,roughness:.14})]})]})}var Ve=`
uniform vec3 rangeIcefall[ICEFALL_ROWS];
uniform float rangeGlow;
uniform vec4 rangeLight;
uniform vec3 rangeAir;
uniform float rangeBounce;
uniform vec3 rangeWarm;
varying vec2 vSketch;
varying vec4 vRange;
varying vec4 vShade;
${ee}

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
  float bedding = y - 0.12 * (x - ${pe[0].toFixed(1)}) + 10.0 * rangeNoise(vec2(x / 160.0, 3.0));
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
`,He=[528,548,570,594,620,648],q={light:new p(2.6,3.2,.22,1),warm:new c(1,.5,.36),bounce:1.2,air:new c(1.98,2.02,2.07)},J={light:new p(.8,10,.2,.5),warm:new c(.62,.72,.95),bounce:.3,air:new c(.075,.09,.115)};function Ue(){let e={rangeIcefall:{value:He.map(e=>{let[t,n]=we(Se,e);return new c(e,(t+n)/2,(n-t)/2)})},rangeGlow:{value:1},rangeLight:{value:q.light.clone()},rangeWarm:{value:q.warm.clone()},rangeAir:{value:q.air.clone()},rangeBounce:{value:q.bounce}},t=new E({roughness:.92,metalness:0});t.defines={ICEFALL_ROWS:He.length},t.onBeforeCompile=t=>{Object.assign(t.uniforms,e),t.vertexShader=t.vertexShader.replace(`#include <common>`,`#include <common>
attribute vec2 sketch;
attribute vec4 range;
attribute vec4 shade;
varying vec2 vSketch;
varying vec4 vRange;
varying vec4 vShade;`).replace(`#include <begin_vertex>`,`#include <begin_vertex>
vSketch = sketch;
vRange = range;
vShade = shade;`),t.fragmentShader=t.fragmentShader.replace(`#include <common>`,`#include <common>\n${Ve}`).replace(`#include <color_fragment>`,`#include <color_fragment>
Rock rock = rockAt(vSketch, vRange, vShade.x, vShade.w);
diffuseColor.rgb = rock.colour;`).replace(`#include <roughnessmap_fragment>`,`#include <roughnessmap_fragment>
roughnessFactor = rock.roughness;`).replace(`#include <normal_fragment_begin>`,`#include <normal_fragment_begin>
normal = rockRelief(-vViewPosition, normal, rock.relief);`).replace(`#include <aomap_fragment>`,`reflectedLight.directDiffuse *= vShade.z * rangeLight.x * rock.warmth;
reflectedLight.directSpecular *= vShade.z * rangeLight.x;
reflectedLight.indirectDiffuse *= rangeLight.y * vShade.y * rock.bounce;
#include <aomap_fragment>`).replace(`#include <opaque_fragment>`,`outgoingLight = mix(outgoingLight, rangeAir, rock.haze);
#include <opaque_fragment>`)};let n=new E({vertexColors:!0,roughness:.94,metalness:0});return n.onBeforeCompile=t=>{Object.assign(t.uniforms,e),t.fragmentShader=t.fragmentShader.replace(`#include <common>`,`#include <common>
uniform vec4 rangeLight;
uniform vec3 rangeAir;`).replace(`#include <aomap_fragment>`,`reflectedLight.directDiffuse *= rangeLight.x;
reflectedLight.directSpecular *= rangeLight.x;
reflectedLight.indirectDiffuse *= rangeLight.y;
#include <aomap_fragment>`).replace(`#include <opaque_fragment>`,`outgoingLight = mix(outgoingLight, rangeAir, min(1.0, 1.9 * rangeLight.z));
#include <opaque_fragment>`)},{material:t,far:n,light(t,n){e.rangeGlow.value=n,e.rangeLight.value.lerpVectors(q.light,J.light,t),e.rangeWarm.value.lerpVectors(q.warm,J.warm,t),e.rangeAir.value.lerpVectors(q.air,J.air,t),e.rangeBounce.value=q.bounce+(J.bounce-q.bounce)*t}}}var{scale:Y,slope:X}=V,Z=e=>(e-V.y)/(X*Y),Q=(e,t)=>Z(t)+(t-B(e))*.03,$=(e,t,n)=>[(e-V.x)/Y,((V.y-t)/Y+X*n)/oe,n];function We(e,t=V.width/V.bottom){let{x:n,y:r,width:i,bottom:a}=V,o=Math.max(0,i/t-a);e.setViewOffset(i,a,i/2-n,a/2-r-o,i,a+o)}function Ge(){let{width:e,bottom:t}=V,n=new C(-e/(2*Y),e/(2*Y),t/(2*Y),-t/(2*Y),.1,210);return We(n),n.manual=!0,n.position.set(0,X*105,oe*105),n.lookAt(0,0,0),n}function Ke(e,t,n,r=new E({vertexColors:!0,side:2,roughness:.94})){let i=[],a=[],o=[];for(let r=0;r<=t;r++)for(let s=0;s<=e;s++){let[c,l]=n(s/e,r/t);if(i.push(...c),a.push(l.r,l.g,l.b),!s||!r)continue;let u=r*(e+1)+s;o.push(u-e-2,u-1,u,u,u-e-1,u-e-2)}let s=new h;s.setAttribute(`position`,new l(i,3)),s.setAttribute(`color`,new l(a,3)),s.setIndex(o),s.computeVertexNormals();let c=new T(s,r);return c.receiveShadow=!0,c}var qe=[-38,47,36],Je=new c(...qe).normalize();function Ye(e,t,n,r){let i=t+1,a=(e,t)=>{let a=new Float32Array(e.length),o=t?i:n+1,s=t?n+1:i;for(let n=0;n<s;n++){let s=e=>t?n*i+e:e*i+n,c=0,l=0;for(let t=0;t<=Math.min(r,o-1);t++)c+=e[s(t)],l++;for(let t=0;t<o;t++){a[s(t)]=c/l;let n=t+r+1,i=t-r;n<o&&(c+=e[s(n)],l++),i>=0&&(c-=e[s(i)],l--)}}return a};return a(a(e,!0),!1)}var Xe=6,Ze=.3,Qe=5,$e=[-.7,1,.2,-.9,.1,1.25,-1,.9,-.2];function et(e,t,n){let r=De(e),i=e[0][0],a=e.at(-1)[0],o=Math.round(520*t),s=Math.round(200*t),c=o+1,l=c*(s+1),u=O(51),d=te(102),f=new Float32Array(720*z.length);for(let e=0;e<720;e++)for(let t=0;t<z.length;t++)f[e*z.length+t]=ge(t,150+e);let p=(e,t)=>{let n=Math.min(718,Math.max(0,t-150)),r=Math.floor(n),i=n-r,a=r*z.length+e;return f[a]+(f[a+z.length]-f[a])*i},m=new Float32Array(c),g=new Float32Array(c),_=new Float32Array(c),v=new Float32Array(l*2),y=new Float32Array(l*4),x=new Float32Array(l*4),S=new Float32Array(l),C=new Float32Array(l),w=new Float32Array(l);for(let e=0;e<=o;e++){let t=i+(a-i)*e/o;m[e]=r(t),g[e]=R(t)+1,_[e]=ue(t,Math.max(Ee(t),m[e]+4))}for(let e=0;e<=s;e++)for(let t=0;t<=o;t++){let n=e*c+t,r=i+(a-i)*t/o,l=m[t]+(g[t]-m[t])*(e/s),f=l-m[t],h=0;for(;h<z.length&&p(h,l)<=r;)h++;let b=h===0?i:p(h-1,l),T=h===z.length?a:p(h,l),E=Math.min(1,Math.max(0,(r-b)/(T-b||1))),D=1-.6*Math.max(P(200,420,f),P(540,700,l)),O=r-p(2,l);w[n]=P(-6,18,l-_[t]);let k=(1-P(0,34+.07*f,Math.abs(O)))*P(0,30,f)*(1-.8*w[n]),A=(u((r+l*.19)/110,l/240)-.45)*.5+(d(r/70,l/40)-.5)*.3;S[n]=Z(R(r))-Xe-Ze*(g[t]-l)/Y+Qe*D*($e[h]+($e[h+1]-$e[h])*E)-1.1*k+A*D;let j=r>1930&&r<2290?be(r,l):-100;C[n]=+(f>5&&j>0),x[4*n+3]=j,v[2*n]=r,v[2*n+1]=l,y.set([f,O,l-_[t],_e[h].fall],4*n),x[4*n]=+!!_e[h].lit}let E=Ye(S,o,s,7),D=Ye(C,o,s,3);for(let e=0;e<l;e++)S[e]+=(E[e]-S[e])*Math.max(D[e],.6*w[e]);let k=Ye(S,o,s,9),A=new Float32Array(l*3);for(let e=0;e<l;e++)x[4*e+1]=Math.min(1,Math.max(.62,1-.3*(k[e]-S[e]))),A.set($(v[2*e],v[2*e+1],S[e]),3*e);let j=Je.x*Y,ee=-Y*(Je.y*oe-X*Je.z),ne=(e,t)=>{let n=(e-i)/(a-i)*o,r=Math.floor(n);if(r<0||r>=o)return-1/0;let l=0;for(let[e,i]of[[r,1-(n-r)],[r+1,n-r]]){let n=(t-m[e])/(g[e]-m[e]);if(n<0||n>1)return-1/0;let r=Math.min(s-1,Math.floor(n*s)),a=n*s-r;l+=i*(S[r*c+e]+(S[(r+1)*c+e]-S[r*c+e])*a)}return l},M=Math.ceil(o/3),N=Math.ceil(s/3),re=new Float32Array((M+1)*(N+1)).fill(1);for(let e=0;e<=N;e++)for(let t=0;t<=M;t++){let n=Math.min(s,e*3)*c+Math.min(o,t*3),r=1;for(let e=.35;e<40;e+=.35){let t=v[2*n]+j*e,a=v[2*n+1]+ee*e;if(t<i||a<190)break;let o=ne(t,a);if(r=Math.min(r,1-P(0,.6,o-S[n]-Je.z*e)),!r)break}re[e*(M+1)+t]=r}for(let e=0;e<=s;e++)for(let t=0;t<=o;t++){let n=Math.min(M-1,Math.floor(t/3)),r=Math.min(N-1,Math.floor(e/3)),i=Math.min(1,t/3-n),a=Math.min(1,e/3-r),o=(e,t)=>re[(r+t)*(M+1)+n+e];x[4*(e*c+t)+2]=(o(0,0)*(1-i)+o(1,0)*i)*(1-a)+(o(0,1)*(1-i)+o(1,1)*i)*a}let ie=new Uint32Array(o*s*6),ae=0;for(let e=1;e<=s;e++)for(let t=1;t<=o;t++){let n=e*c+t;ie.set([n-c-1,n-1,n,n,n-c,n-c-1],ae),ae+=6}let F=new h;F.setAttribute(`position`,new b(A,3)),F.setAttribute(`sketch`,new b(v,2)),F.setAttribute(`range`,new b(y,4)),F.setAttribute(`shade`,new b(x,4)),F.setIndex(new b(ie,1)),F.computeVertexNormals();let I=new T(F,n);return I.name=`near range`,I.receiveShadow=!0,I}var tt=12,nt=3;function rt(e,t,n){let r=De(e),i=[[e[0][0],-.4]];for(let[e,t]of de.entries()){if(e){let n=de[e-1];for(let e=n;e<=t;e++)r(e)>r(n)&&(n=e);i.push([n,-1])}i.push([t,1])}i.push([e.at(-1)[0],-.4]);let a=e=>{let t=1;for(;t<i.length-1&&i[t][0]<e;)t++;let[n,r]=i[t-1],[a,o]=i[t];return r+(o-r)*Math.min(1,Math.max(0,(e-n)/(a-n||1)))},o=te(28),s=new S(`#a2aebb`),c=new S(`#eef3f6`),l=new S(`#ffe1cc`),u=new S(`#bac7c8`),d=new S,f=Ke(Math.round(480*t),Math.round(90*t),(t,n)=>{let i=e[0][0]+t*(e.at(-1)[0]-e[0][0]),f=r(i),p=f+(R(i)+1-f)*n,m=o(i/22,p/11),h=Z(R(i))-tt-44*(1-n)+nt*a(i)*Math.sqrt(1-n)+(m-.5)*.8,g=1-P(436,452,p+90*(o(i/98,p/30)-.5)+40*m);return d.copy(s).lerp(c,g*.8).lerp(l,.3*(1-P(380,480,p))),d.multiplyScalar(.94+m*.18),d.lerp(u,.2),[$(i,p,h),d]},n);return f.name=`far range`,f}function it({detail:e,plants:t}){let n=new d,r=j(177),i=te(17,3),a=new S(`#9c9a68`),o=new S(`#928475`),s=new S(`#3c5244`),c=new S,l=De(ye),u=he(),p=Ue();p.material.side=2,p.far.side=2,n.add(rt(u.far,e,p.far),et(u.range,e,p.material));let m=e=>R(e)-(e<990?l(e):Ee(e)),h=Ke(310,16,(e,t)=>{let n=-60+2530*e,r=R(n),a=(m(n)+8*i(n/33,0))*(1-t);return c.copy(s).multiplyScalar(1.2-.52*t+i(n/12,a/27)*.55),[$(n,r-a,Z(r)-.034*a),c]});h.name=`forest slope`,n.add(h),n.add(Ke(160,32,(e,t)=>{let n=1150+e*1320,r=B(n),s=r+(1160-r)*t,l=i(n/24,s/15);return c.copy(o).lerp(a,P(1,14,s-r+l*6)).multiplyScalar(.89+.24*l),[$(n,s,Q(n,s)+l*.17*t),c]}));let g=new _;function y(e,t,i,a=!0){let o=new E({vertexColors:a,side:2,roughness:1}),s=new f(e,o,t);for(let e=0;e<t;e++){let[t,n,a,o,l,u,d]=i(e);g.position.set(...$(t,n,a)),g.scale.set(o/Y,l/Y,u/Y),g.rotation.y=r()*6.28,g.updateMatrix(),s.setMatrixAt(e,g.matrix),s.setColorAt(e,c.set(d??`#ffffff`).multiplyScalar(.76+r()*.48))}return s.receiveShadow=!0,n.add(s),s}y(N(),Math.round(3200*t),()=>{let e=r()*2480-40,t=R(e),n=Math.max(0,m(e)-14)*r()**1.6,i=9+r()*20;return[e,t-n,Z(t)-n*.025,i*.43,i,i*.43]});let b=y(ie({tiers:21,sides:14}),me.length,e=>{let{x:t,height:n,width:r,base:i}=me[e];return[t,i,Q(t,i),r,n,r]}),x=me.map((e,t)=>{let n=new _;return b.getMatrixAt(t,n.matrix),n.matrix.decompose(n.position,n.quaternion,n.scale),n}),C=[[1906,910,158,43],[2012,910,50,22],[1804,912,41,16],[1386,958,52,34],[2320,920,63,34]];return y(M(),C.length,e=>{let[t,n,r,i]=C[e];return[t,n,Q(t,n),r,i,r]}),y(new v(.5,1,4).translate(0,.5,0),Math.round(2400*t),e=>{let t=1210+r()*1250,n=B(t),i=n+(1130-n)*r(),a=2+r()**2*12,o=[`#bd678d`,`#e8a961`,`#8589c5`][e%3];return[t,i,Q(t,i),1.65,a,1.65,e%13?`#74753f`:o]},!1),{group:n,light:p.light,sway(e){for(let[t,n]of x.entries())n.rotation.z=.009*Math.sin(e*2*Math.PI/(5.5+t*.8)+t),n.updateMatrix(),b.setMatrixAt(t,n.matrix);b.instanceMatrix.needsUpdate=!0},dispose(){for(let e of n.children)e.geometry.dispose(),e.material.dispose(),e.isInstancedMesh&&e.dispose()}}}var at={"bride-skin":`#f5d7c7`,"bride-hair":`#bf9663`,"groom-skin":`#ebc3ac`,"groom-hair":`#765037`,"photographer-skin":`#be896b`,"photographer-hair":`#201e1d`,eye:`#38261b`,"jacket-light":`#54626a`,jacket:`#354148`,suit:`#2c3038`,trousers:`#4f453d`,gear:`#151b20`,"gear-light":`#535e63`,glass:`#8bd6e9`,glint:`#ffffff`,gown:`#fff9ed`,strap:`#a74637`,fireweed:`#da778c`};function ot(e){let t=ve[e],n=[[t[0][0],0],...t,[t.at(-1)[0],0]],r=new o(n.map(([e,t])=>new m(t,e)),24);if(e===`gown`){let e=r.attributes.position;for(let t=0;t<e.count;t++){let n=e.getX(t),r=e.getZ(t),i=1+.075*Math.sin(Math.atan2(n,r)*9)*(1-e.getY(t));e.setXYZ(t,n*i,e.getY(t),r*i)}r.computeVertexNormals()}return r}function st(){let e=new d,t={},n=new _,r=new c,i=new c(0,1,0),a=new S,o=(n,r,i,o)=>{let s=new E({roughness:.68,...o}),c=new f(r,s,i);c.setColorAt(0,a.set(`#ffffff`)),c.instanceMatrix.setUsage(u),c.frustumCulled=!1,c.castShadow=c.receiveShadow=!0,e.add(c),t[n]=c};o(`oval`,new D(1,12,9).scale(1,.5,1).translate(0,.5,0),64),o(`bar`,new g(1,1,1,10).translate(0,.5,0),48),o(`box`,new w(2,1,2).translate(0,.5,0),12),o(`cloth`,ot(`cloth`),36),o(`coat`,ot(`coat`),4),o(`gown`,ot(`gown`),1),o(`veil`,ot(`veil`),1,{transparent:!0,opacity:.59,depthWrite:!1});let s=Object.fromEntries(Object.entries(Ce).map(([e,{x:t,y:n}])=>[e,Q(t,n)+.23]));function l(e,o,c,l,u,d,f){let p=t[e],m=([e,t,n])=>$(e,t,s[f]+n/V.scale);n.position.fromArray(m(o)),r.fromArray(m(c)).sub(n.position),n.scale.set(l/V.scale,r.length(),u/V.scale),n.quaternion.setFromUnitVectors(i,r.normalize()),n.updateMatrix(),p.setMatrixAt(p.count,n.matrix),p.setColorAt(p.count++,a.set(at[d]))}return{group:e,pose(t,n){for(let t of e.children)t.count=0;xe(t,l,n);for(let t of e.children)t.instanceMatrix.needsUpdate=!0,t.instanceColor.needsUpdate=!0},dispose(){for(let t of e.children)t.geometry.dispose(),t.material.dispose(),t.dispose()}}}function ct(){let e=n(e=>e.camera),t=n(e=>e.size),r=n(e=>e.invalidate);return(0,H.useLayoutEffect)(()=>{t.width<=0||t.height<=0||(We(e,t.width/t.height),r())},[e,t,r]),null}function lt(e,t,n){let r=[],i=t=>{for(let n of t){let t=e.properties.get(n).currentProgram;t&&r.push(t)}},a=new s(1,1),o=e.getRenderTarget();return e.setRenderTarget(a),i(e.compile(t,n)),e.setRenderTarget(o),i(e.compile(t,n)),a.dispose(),new Promise(e=>{let t=()=>{r.every(e=>e.isReady())?e():setTimeout(t,16)};t()})}function ut({clock:e,active:r,still:i,theme:a,onReady:o,quality:s,compiled:c,onCompiled:l}){let[u]=(0,H.useState)(()=>ae(a)),d=(0,H.useMemo)(()=>Ie(!0),[]),f=(0,H.useMemo)(()=>st(),[]),p=(0,H.useMemo)(()=>it(s),[s]),m=(0,H.useRef)(null),h=(0,H.useRef)(null),g=(0,H.useRef)(!1),_=(0,H.useRef)({time:0,frames:0}),v=n(e=>e.invalidate),y=n(e=>e.gl),b=n(e=>e.scene),x=n(e=>e.camera);return(0,H.useEffect)(()=>{let e=!0;return lt(y,b,x).then(()=>{e&&l()}),()=>{e=!1}},[y,b,x,l]),(0,H.useEffect)(()=>{c&&r&&i&&v()},[c,r,i,a,v]),(0,H.useEffect)(()=>()=>d.dispose(),[d]),(0,H.useEffect)(()=>()=>p.dispose(),[p]),(0,H.useEffect)(()=>()=>f.dispose(),[f]),t(({gl:t,viewport:n,setDpr:r},s)=>{i?u.set(a):(u.ease(a,1-Math.exp(-s*3.5)),k(_.current,s,n,r)),m.current.color.copy(u.live.sun),m.current.intensity=u.live.sunStrength+.55,h.current.color.copy(u.live.sky),h.current.groundColor.copy(u.live.ground),h.current.intensity=u.live.ambient+.68,t.toneMappingExposure=u.live.exposure;let c=e.current.sample();d.pose(c),f.pose(c.t,c.direction),p.sway(c.t),p.light(u.live.night,i?1:.86+.14*Math.sin(c.t*Math.PI/19)),g.current||(g.current=!0,v(),o())},-1),(0,K.jsxs)(K.Fragment,{children:[(0,K.jsx)(`hemisphereLight`,{ref:h}),(0,K.jsx)(`directionalLight`,{ref:m,position:qe,castShadow:!0,"shadow-mapSize-width":s.shadows,"shadow-mapSize-height":1024,"shadow-camera-left":-17,"shadow-camera-right":45,"shadow-camera-top":14,"shadow-camera-bottom":-29,"shadow-camera-near":1,"shadow-camera-far":145,"shadow-normalBias":.018,"shadow-bias":-2e-4}),(0,K.jsx)(`primitive`,{object:p.group}),(0,K.jsx)(`primitive`,{object:f.group}),(0,K.jsx)(`primitive`,{object:d.group}),(0,K.jsx)(Be,{fleet:d,air:u,reflectionScale:s.reflectionScale})]})}function dt({active:e,onError:t,navigation:n,...i}){let a=(0,H.useMemo)(()=>Ge(),[]),[o]=(0,H.useState)(A),[s,c]=(0,H.useState)(!1),l=(0,H.useCallback)(()=>c(!0),[]),u=(0,H.useRef)(!1);return(0,H.useLayoutEffect)(()=>(u.current=!1,()=>{u.current=!0}),[]),(0,K.jsxs)(r,{camera:a,frameloop:e&&s?i.still?`demand`:`always`:`never`,dpr:o.dpr,shadows:`percentage`,gl:{antialias:!0,alpha:!0,stencil:!1},onCreated:({gl:e})=>{e.toneMapping=6,e.localClippingEnabled=!0,e.domElement.addEventListener(`webglcontextlost`,e=>{u.current||(e.preventDefault(),t(e))})},children:[(0,K.jsx)(ct,{}),(0,K.jsx)(ne,{...n,views:Te,limits:fe,groundHeight:ce,fixedLens:!0,still:i.still}),(0,K.jsx)(ut,{...i,active:e,quality:o,compiled:s,onCompiled:l})]})}export{dt as default};