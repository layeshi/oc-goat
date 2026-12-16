// AUTO-GENERATED from 3d.html (Sections 6, 6A, 6B) by scripts/sync-miniprogram.mjs
'use strict';

module.exports = function createScene3D(deps) {
  const {
    THREE,
    glCanvas,
    window,
    document,
    Image,
    requestAnimationFrame,
    cancelAnimationFrame,
    physics,
    state,
    dom,
    $,
    callbacks,
    EARTH_DAY_TEXTURE_URL,
    PLANET_TEXTURES,
  } = deps;

  const {
    ATM_ALT_KM,
    DEFAULT_BODY,
    DEG2RAD,
    EARTH_RATE,
    G0,
    LUNA_G,
    MOON_D,
    MOON_MU,
    MOON_R,
    MOON_RATE,
    MU,
    RAD2DEG,
    RE,
    SCENARIO_META,
    SCENE_SCALE,
    SOLAR_BODIES,
    SOLAR_BODY_LIST,
    TWO_PI,
    applyImpulseRTN3D,
    ascendingDirection,
    buildMissionConstraintsView,
    buildPrincipleGuide,
    buildReferenceHohmannBurns,
    canSimplify,
    classifyOutcome,
    coastLunar,
    compareEncounters,
    computeDebrisProfile,
    computeRTN3D,
    conicTimeFromPeriapsis,
    conicTimeToPeriapsis,
    conicTimeToRadius,
    correction,
    createLesson1Scenario,
    diagnosePrinciple,
    dockCoast,
    dockTarget,
    elementsToState3D,
    extendedTypes,
    fallTime,
    findDownwardAltitudeCrossing,
    formatTimeMMSS,
    fuelFailureText,
    generateDockScenario,
    generateLunarScenario,
    generateMission,
    generatePlanetaryScenario,
    generateReturnScenario,
    generateVerifiedScenario,
    gradeMission,
    hashSeedString,
    initialPlan,
    l1Model,
    longitudeError,
    lunarApproach,
    lunarDeparture,
    lunarSample,
    lunarStep,
    missionCheck,
    missionFields,
    moonAt,
    moonRelative,
    mulberry32,
    planeCommand,
    planeRotation,
    planetaryApproach,
    planetaryCaptureBrake,
    planetaryHazardInfo,
    planetarySafeAlt,
    propagateTwoBody3D,
    referenceAnswer,
    resolveAndSimulate,
    returnAir,
    returnStep,
    scoreFuel,
    segmentAltitudeRange,
    signedValue,
    simulateAsteroid,
    simulateDescent,
    simulateDock,
    simulateFlyby,
    simulateL1,
    simulateLunar,
    simulatePhasing,
    simulatePlanetary,
    simulateReturn,
    solvePerilune,
    solvePlanetaryAim,
    standardAir,
    stateToElements3D,
    stumpffC,
    stumpffS,
    targetPlaneNormal,
    timeToNode3D,
    timeToTrueAnomaly3D,
    v3Cross,
    v3Dot,
    v3Norm,
    v3Scale,
    v3Sub,
    v3Unit
  } = physics;

  const {
    firstStep, stepReady,
    playbackAdvance, playbackEnd, pauseSimulation, finishSimulation,
    updateHUD, showToast,
  } = callbacks;

  const matchMedia = (window && window.matchMedia) || (() => ({ matches: false }));

      const SUN_DIR = new THREE.Vector3(-0.52, 0.84, -0.22).normalize();

      const threeCtx = {
        renderer: null,
        scene: null,
        camera: null,
        earthMesh: null,
        cloudMesh: null,
        moonMesh: null,
        satGroup: null,
        plumeGroup: null,
        debrisMesh: null,
        debrisLinkLine: null,
        rtnArrows: { R: null, T: null, N: null },
        dynamicGroup: null,
        trailLine: null,
        camYaw: 0.72,
        camPitch: 0.52,
        camDist: 3.15,
        targetYaw: 0.72,
        targetPitch: 0.52,
        targetDist: 3.15,
        lookTarget: new THREE.Vector3(0, 0, 0),
        isDragging: false,
        dragStart: { x: 0, y: 0 },
        projectedLabels: []
      };

      const isDock=()=>state.scenario?.type==='docking';
      const isReturn=()=>state.scenario?.type==='reentry';
      const isLunar=()=>['lunar','freeReturn'].includes(state.scenario?.type);
      const isLanding=()=>state.scenario?.type==='landing';
      const isGeo=()=>state.scenario?.type==='geo';
      const isPhasing=()=>isGeo()||state.scenario?.type==='constellation';
      const isMission=()=>extendedTypes.includes(state.scenario?.type);
      const isDeep=()=>['l1','asteroid'].includes(state.scenario?.type);
      const isPlanetary=()=>['planet','moon'].includes(state.scenario?.type);
      const longClock=()=>isLunar()||isPhasing()||isDeep()||isPlanetary();
      let exaggerated=true;
      const lunarOverview=()=>isLunar()&&!state.moonView;
      const zoomLimit=()=>isPlanetary()?140:isGeo()?50:isDock()?3:lunarOverview()?300:state.moonView?150:10;
      const zoomMin=()=>isDock() ? .35 : isPlanetary() ? (state.cameraMode==='follow' ? .28 : 1.55) : state.cameraMode==='follow'||state.moonView ? .4 : 1.3;
      const heightFactor=()=>!isPlanetary()&&!isDeep()&&!isGeo()&&!isLanding()&&!isLunar()&&exaggerated?Math.min(6,Math.max(2,Math.floor(4000/Math.max(state.scenario.initHa,state.scenario.targetAltKm||0)))):1;
      const displayRadius=h=>1+h*heightFactor()/RE;
      function eciToThree(v){
        const r=v3Norm(v);
        return new THREE.Vector3(v[0],v[2],-v[1]).multiplyScalar(Math.max(.1,displayRadius(r-RE))/r);
      }
      function eciDirToThree(u) {
        return new THREE.Vector3(u[0], u[2], -u[1]).normalize();
      }

      function makeNoise2D(seed) {
        const rng = mulberry32(seed);
        const perm = new Uint8Array(512);
        const p = new Uint8Array(256);
        for (let i = 0; i < 256; i++) p[i] = i;
        for (let i = 255; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          const tmp = p[i]; p[i] = p[j]; p[j] = tmp;
        }
        for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
        const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
        const lerp = (a, b, t) => a + t * (b - a);
        const grad = (hash, x, y) => {
          const h = hash & 7;
          const u = h < 4 ? x : y;
          const v = h < 4 ? y : x;
          return ((h & 1) ? -u : u) + ((h & 2) ? -2 * v : 2 * v);
        };
        return function noise(x, y) {
          const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
          const xf = x - Math.floor(x), yf = y - Math.floor(y);
          const u = fade(xf), v = fade(yf);
          const aa = perm[perm[X] + Y], ab = perm[perm[X] + Y + 1];
          const ba = perm[perm[X + 1] + Y], bb = perm[perm[X + 1] + Y + 1];
          return lerp(lerp(grad(aa, xf, yf), grad(ba, xf - 1, yf), u), lerp(grad(ab, xf, yf - 1), grad(bb, xf - 1, yf - 1), u), v) * 0.5 + 0.5;
        };
      }

      function createRealisticCloudTexture() {
        const W = 512, H = 256;
        const c = document.createElement('canvas');
        c.width = W; c.height = H;
        const g = c.getContext('2d');
        const img = g.createImageData(W, H);
        const d = img.data;
        const n1 = makeNoise2D(1031), n2 = makeNoise2D(4099);
        for (let y = 0; y < H; y++) {
          const v = y / H;
          const latWeight = Math.sin(v * Math.PI);
          for (let x = 0; x < W; x++) {
            const ang = (x / W) * TWO_PI;
            const nx = Math.cos(ang) * 2.1 + 3.0, nz = Math.sin(ang) * 2.1 + 3.0, ny = v * 4.5;
            let f = 0.52 * n1(nx + ny * 0.35, nz + ny * 0.85) + 0.28 * n2(nx * 2.2 - ny * 0.5, nz * 2.2 + ny * 1.4) + 0.14 * n1(nx * 4.6 + 1.2, nz * 4.6 + ny * 2.6) + 0.06 * n2(nx * 9.0, nz * 9.0 + ny * 5.0);
            let a=0;
            for(let j=0;j<6;j++){
              const k=5*(1<<j);
              a+=(n2(k*(nx+f*.86+ny*.48),k*(nz+ny*1.6+f*.88))-.5)*Math.pow(.76,j);
            }
            const alpha=Math.max(0,Math.min(1,(f*.48+a*.68-.26)*2.1))*(.6+.4*latWeight);
            const idx = (y * W + x) * 4;
            d[idx] = 248; d[idx + 1] = 251; d[idx + 2] = 255; d[idx + 3] = Math.round(alpha * 220);
          }
        }
        g.putImageData(img, 0, 0);
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        return tex;
      }

      function createMilkyWaySkyboxTexture(){
        // A continuous dust lane on the celestial sphere. Noise also breaks up
        // low-light quantisation steps on 8-bit displays.
        const c=document.createElement('canvas'),w=c.width=512,h=c.height=256;
        const g=c.getContext('2d'),img=g.createImageData(w,h);
        const noise=makeNoise2D(182),rng=mulberry32(803);
        for(let x=0;x<w;x++){
          const theta=TWO_PI*x/w,a=Math.sin(theta),b=Math.cos(theta);
          for(let y=0;y<h;y++){
            const v=y/h-.5,lat=v+.16*a-.03*b,dist=Math.abs(lat);
            const X=4*a+7*v+10,Y=4*b-12*v+8;
            let f=noise(X,Y)-.5;
            for(let k=2;k<80;k*=2)f+=(noise(k*X,k*(Y+f*.28))-.5)/Math.sqrt(k);
            const ridge=Math.exp(-Math.abs(lat+.038*f)*23);
            const dust=(.22+Math.max(0,.34+f))*(.55+.45*b)*(.4+rng());
            const blue=4*Math.exp(-dist*7)+26*dust*ridge;
            const warm=38*ridge*dust*Math.max(0,-a+.2);
            const i=4*(x+w*y),d=rng()*2;
            img.data[i]=1+blue*.48+warm+d;
            img.data[i+1]=3+blue*.86+warm*.78+d;
            img.data[i+2]=9+blue*1.6+warm*.49+d;
            img.data[i+3]=255;
          }
        }
        g.putImageData(img,0,0);
        const tex=new THREE.CanvasTexture(c);tex.wrapS=THREE.RepeatWrapping;
        return tex;
      }

      function createSunGlowTexture() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const g = c.getContext('2d');
        const grad = g.createRadialGradient(128, 128, 2, 128, 128, 128);
        grad.addColorStop(0, 'rgba(255, 255, 250, 1.0)');
        grad.addColorStop(0.14, 'rgba(255, 244, 214, 0.92)');
        grad.addColorStop(0.32, 'rgba(253, 210, 130, 0.35)');
        grad.addColorStop(0.65, 'rgba(186, 214, 255, 0.08)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, 256, 256);
        return new THREE.CanvasTexture(c);
      }

      function createMoonTexture() {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 256;
        const g = c.getContext('2d');
        const rng = mulberry32(31415);
        const noise=makeNoise2D(9429);
        const pixels=g.createImageData(c.width,c.height);
        for(let y=0;y<c.height;y++){
          for(let x=0;x<c.width;x++){
            const value=63+noise(x/126,y/126)*65+noise(x/27,y/27)*39+noise(x/5,y/5)*32+36*rng();
            const offset=4*(y*c.width+x);
            pixels.data.set([value,value,value+4,255],offset);
          }
        }
        g.putImageData(pixels,0,0);
        g.scale(1,1);
        for (let i = 0; i < 28; i++) {
          const x = rng() * 512, y = 40 + rng() * 176, r = 16 + rng() * 48;
          const gr = g.createRadialGradient(x, y, 2, x, y, r);
          gr.addColorStop(0, 'rgba(65, 69, 78, 0.45)'); gr.addColorStop(1, 'rgba(65, 69, 78, 0)');
          g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TWO_PI); g.fill();
        }
        for(let i=0;i<4300;i++){
          const x=rng()*512,y=5+rng()*246,r=.18+Math.pow(rng(),10)*5;
          const gr=g.createRadialGradient(x,y,0,x,y,r);
          gr.addColorStop(0,'rgba(10,12,16,.4)');
          gr.addColorStop(.6,'rgba(29,27,36,.42)');
          gr.addColorStop(.78,'rgba(251,252,255,.42)');
          gr.addColorStop(1,'rgba(214,211,215,0)');
          g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r);
        }
        // Equirectangular texels converge at the poles.
        const poles=g.createLinearGradient(0,0,0,256);
        for(const pos of [0,1]){
          poles.addColorStop(pos,'#929294');
          poles.addColorStop(pos===0 ? .14:.86,'rgba(146,146,148,0)');
        }
        g.fillStyle=poles;g.fillRect(0,0,512,256);
        const map=new THREE.CanvasTexture(c);
        map.wrapS=THREE.RepeatWrapping;
        return map;
      }

      function createSolarCellTexture() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 128;
        const g = c.getContext('2d');
        g.fillStyle = '#071b40'; g.fillRect(0, 0, 256, 128);
        const cw = 32, ch = 32;
        for (let r = 0; r < 4; r++) {
          for (let col = 0; col < 8; col++) {
            const x = col * cw + 2, y = r * ch + 2;
            const gr = g.createLinearGradient(x, y, x + cw - 4, y + ch - 4);
            gr.addColorStop(0, '#0c2c66'); gr.addColorStop(0.5, '#123d8a'); gr.addColorStop(1, '#092252');
            g.fillStyle = gr; g.fillRect(x, y, cw - 4, ch - 4);
            g.fillStyle = 'rgba(186, 230, 253, 0.45)';
            g.fillRect(x, y + ch * 0.3, cw - 4, 1); g.fillRect(x, y + ch * 0.65, cw - 4, 1);
          }
        }
        g.strokeStyle = '#94a3b8'; g.lineWidth = 2; g.strokeRect(1, 1, 254, 126);
        return new THREE.CanvasTexture(c);
      }

      function createGoldMLITexture() {
        const c = document.createElement('canvas');
        c.width = 128; c.height = 128;
        const g = c.getContext('2d');
        const rng = mulberry32(90210);
        g.fillStyle = '#c98a1c'; g.fillRect(0, 0, 128, 128);
        for (let i = 0; i < 180; i++) {
          const x = rng() * 128, y = rng() * 128, sz = 4 + rng() * 14;
          g.fillStyle = rng() > 0.5 ? 'rgba(254, 215, 102, 0.38)' : 'rgba(120, 72, 12, 0.35)';
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + sz, y + (rng() - 0.5) * sz); g.lineTo(x + (rng() - 0.5) * sz, y + sz); g.closePath(); g.fill();
        }
        return new THREE.CanvasTexture(c);
      }

      // Batch rigid parts by finish. Keep joints, lamps and animated assemblies separate.
      function batchHardware(root,skip=[]){
        const byFinish=new Map();
        root.updateWorldMatrix(true,true);
        const inverse=root.matrixWorld.clone().invert();
        function collect(node){
          if(skip.includes(node))return;
          if(node.isMesh){
            const group=byFinish.get(node.material)||[];
            group.push(node);
            byFinish.set(node.material,group);
          }
          node.children.forEach(collect);
        }
        collect(root);
        for(const [material,parts] of byFinish){
          if(parts.length<2)continue;
          const arrays={position:[],normal:[],uv:[]},indices=[];
          for(const m of parts){
            const base=arrays.position.length/3;
            const g=m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,m.matrixWorld));
            for(const key in arrays)arrays[key].push(...g.attributes[key].array);
            if(g.index)for(const i of g.index.array)indices.push(base+i);
            else for(let i=0;i<g.attributes.position.count;i++)indices.push(base+i);
            m.parent.remove(m);
          }
          const geometry=new THREE.BufferGeometry();
          for(const key in arrays)geometry.setAttribute(key,new THREE.Float32BufferAttribute(arrays[key],key==='uv'?2:3));
          geometry.setIndex(indices);
          root.add(new THREE.Mesh(geometry,material));
        }
      }

      let glowMap;
      function beacon(parent,color,size,x,y,z){
        glowMap??=createSunGlowTexture();
        const light=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color,blending:THREE.AdditiveBlending,
          transparent:true,depthWrite:false,toneMapped:false}));
        light.position.set(x,y,z);light.scale.set(size,size,1);parent.add(light);
        return light;
      }

      function hullMark(text){
        const c=document.createElement('canvas');c.width=512;c.height=128;
        const g=c.getContext('2d');
        g.fillStyle='#c2cbd3';g.fillRect(0,0,512,128);
        g.fillStyle='#152135';g.font='bold 80px monospace';g.fillText(text,112,94);
        g.fillStyle='#e35d12';g.fillRect(14,12,70,104);
        g.fillStyle='#fdfbff';g.fillRect(14,64,70,13);
        return new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(c)});
      }

      function createRealisticSpacecraft(){
        const sat=new THREE.Group(),body=new THREE.Group();
        sat.add(body);body.scale.setScalar(.001);
        const metal=(color,metalness=.4,roughness=.39)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
        const ceramic=metal(0xe2e5e4,.16),titanium=metal(0x8996a6,.55),carbon=metal(0x172030),black=metal(0x050914);
        const foil=metal(0xffb946,.42);foil.map=createGoldMLITexture();
        const glass=metal(0x072955,.68,.14);
        const solar=metal(0x688bc7,.29,.46);solar.map=createSolarCellTexture();solar.map.anisotropy=4;
        const strip=new THREE.MeshBasicMaterial({color:0xb1faff,toneMapped:false});
        const mark=hullMark('KEPLER 7');
        function part(geo,mat,x,y,z,parent=body){
          const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;
        }
        const box=(mat,x,y,z,w,h,d,parent)=>part(new THREE.BoxGeometry(w,h,d),mat,x,y,z,parent);
        function drum(mat,z,h,r,top=r,x=0,y=0,n=32){
          const m=part(new THREE.CylinderGeometry(top,r,h,n),mat,x,y,z);
          m.rotation.x=Math.PI/2;return m;
        }
        // Pressure hull, segmented shields and exposed bands of thermal insulation.
        drum(carbon,0,62,22,22,0,0,12);
        drum(foil,-12,21,23,23,0,0,16);
        drum(titanium,30,9,22,16);
        for(const z of [-30,-24,-3,24,29])drum(titanium,z,1.4,23.5);
        for(let i=0;i<12;i++){
          const panel=new THREE.Group();
          panel.rotation.z=i*Math.PI/6;body.add(panel);
          box(ceramic,0,22,11,11.6,2.4,23,panel);
          box(carbon,0,23.3,18,9,.6,4,panel);
          for(let j=0;j<4;j++)box(titanium,0,23.7,16.6+j,8,.34,.36,panel);
          for(const s of [-1,1])box(titanium,s*4.5,23.4,4,.7,.5,7,panel);
          box(i%3?carbon:strip,0,23.3,1,6,.3,1,panel);
          box(titanium,0,23,-14,1,1,19,panel);
          if(i%3===0)box(foil,0,22,-26,9,3,5,panel);
        }
        for(const side of [-1,1]){
          box(ceramic,side*22,0,5,5,12,37);
          part(new THREE.PlaneGeometry(32,8),mark,side*24.6,0,5).rotation.y=side*Math.PI/2;
          for(const y of [-17,17]){
            const x=side*17;
            drum(titanium,-15,21,5,5,x,y);
            drum(ceramic,-14,14,5.4,5.4,x,y);
            drum(foil,-4,6,5,2,x,y);
            drum(carbon,-28,6,4.3,3,x,y);
            drum(black,-31.2,.5,3.5,3.5,x,y);
          }
          // Two framed wings on independent-looking drive shafts.
          const wing=new THREE.Group();wing.rotation.x=-.38;body.add(wing);
          box(titanium,side*37,0,0,28,3,5,wing);
          for(const x of [28,35,44])box(x===35?foil:carbon,side*x,0,0,4,6,8,wing);
          for(let i=0;i<3;i++){
            const x=side*(66+i*41);
            box(titanium,x,0,0,40,1.2,46,wing);
            for(const s of [-1,1]){
              box(solar,x,0,s*11.35,38.6,1.5,21.6,wing);
              box(foil,x-side*20,0,s*16,3,2.6,5,wing);
              box(titanium,x,0,s*22.7,40,2,.75,wing);
            }
          }
          box(strip,side*168,0,0,1.4,2,4,wing);
          beacon(wing,side>0?0xff522f:0x5bfcff,12,side*169,0,0);
        }
        // Recessed optics, baffle rings, high-gain antenna and tripod feed.
        for(const [z,r,m] of [[35,15,carbon],[37,14,ceramic],[39,13,titanium],[41,12,black],[42,10,glass],[42.3,6,carbon],[42.6,5,glass]])drum(m,z,1.8,r);
        beacon(body,0x55adff,17,0,0,44);
        const dish=new THREE.Group();body.add(dish);dish.position.set(0,29,6);dish.rotation.x=.38;
        box(titanium,0,26,5,6,9,6);
        ceramic.side=THREE.DoubleSide;
        part(new THREE.LatheGeometry([[.2,0],[6,.4],[12,2],[18,5]].map(p=>new THREE.Vector2(...p)),40),ceramic,0,0,0,dish);
        part(new THREE.TorusGeometry(18,.5,6,48),titanium,0,5,0,dish).rotation.x=1.57;
        for(let i=0;i<3;i++){
          const tripod=new THREE.Group();tripod.rotation.y=i*TWO_PI/3;dish.add(tripod);
          box(titanium,7,9,0,.55,17,.55,tripod).rotation.z=1;
        }
        box(foil,0,13,0,4,4,4,dish);
        // Bell, heat shield, regenerative cooling ribs.
        drum(foil,-33,5,18,21);
        drum(black,-38,7,12,10);
        drum(titanium,-47,14,17,11);
        for(let j=0;j<6;j++)drum(carbon,-42-j*2.2,.7,12.6+j*.95);
        drum(black,-54.2,.6,16);
        drum(carbon,-54.6,.5,12);
        drum(black,-54.9,.4,11);
        batchHardware(body);

        const plumeGroup=new THREE.Group();
        plumeGroup.position.z=-.055;plumeGroup.visible=false;sat.add(plumeGroup);
        // Nested transparent shells fade along the exhaust axis.
        for(const core of [false,true]){
          const length=core ? .085:.156;
          const shell=new THREE.Mesh(new THREE.CylinderGeometry(core ? .009:.015,core ? .004:.032,length,32,1,true),
            new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
              uniforms:{tint:{value:new THREE.Color(core?0xa2faff:0x248aff)}},
              vertexShader:`varying float v;varying vec3 n,p;void main(){v=uv.y;n=normalMatrix*normal;p=(modelViewMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
              fragmentShader:`uniform vec3 tint;varying float v;varying vec3 n,p;void main(){
                float a=pow(v,1.7)*(.70+.30*pow(cos(14.*v),2.));
                float soft=smoothstep(.0,.69,abs(dot(normalize(n),normalize(p))));
                gl_FragColor=vec4(tint+vec3(.65)*pow(v,5.),a*soft);
              }`}));
          shell.rotation.x=Math.PI/2;shell.position.z=-length/2;plumeGroup.add(shell);
        }
        beacon(plumeGroup,0x42baff,.155,0,0,-.016);
        beacon(plumeGroup,0xffffff,.075,0,0,-.007);
        const spill=new THREE.PointLight(0x49caff,1.26,.109);spill.position.z=-.037;plumeGroup.add(spill);
        return {satGroup:sat,plumeGroup};
      }

      // Canvas projection for browsers without WebGL. Reuse the orbital geometry and camera.
      function createCanvasRenderer(){
        const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
        const stars=mulberry32(818),points=Array.from({length:850},()=>[stars(),stars(),stars()]);
        const earth=new Image();
        earth.onload=()=>threeCtx.dirty=true;
        earth.src=EARTH_DAY_TEXTURE_URL;
        $('viewport3d').classList.add('compat');
        return {domElement:canvas,capabilities:{getMaxAnisotropy:()=>1},setPixelRatio(){},setClearColor(){},
          setSize(w,h){canvas.width=w;canvas.height=h},
          render(scene,camera){
            const w=canvas.width,h=canvas.height;
            camera.updateMatrixWorld();
            const project=pos=>{
              const p=pos.clone().project(camera);
              return [(1+p.x)*w/2,(1-p.y)*h/2,p.z];
            };
            const dot=(p,r,color)=>{
              if(p[2]>1||p[2]<-1)return;
              ctx.fillStyle=color;ctx.beginPath();ctx.arc(p[0],p[1],r,0,TWO_PI);ctx.fill();
            };
            ctx.fillStyle='#020711';ctx.fillRect(0,0,w,h);
            for(const [x,y,z] of points)dot([w*x,h*y,0],z*.9,'#859bb9');
            const finishCanvas=()=>{if(settlement.active)paintSettlementCanvas(ctx,project,w,h)};
            if(isPlanetary()){paintPlanetaryCanvas(ctx,project,dot);return finishCanvas()}
            if(isDeep()){paintDeep(ctx,project,dot);return finishCanvas()}
            if(isLanding()){paintDescent(ctx,project);return finishCanvas()}
            if(isDock()){paintDockCanvas(ctx,project);return finishCanvas()}
            if(isReturn()&&scene===threeCtx.landingScene?.scene){paintReturnCanvas(ctx,0,0,true);return finishCanvas()}
            const origin=new THREE.Vector3(),center=project(origin);
            const radius=h/(2*Math.tan(camera.fov*DEG2RAD/2)*Math.sqrt(Math.max(.1,camera.position.lengthSq()-1)));
            const [x,y]=center;
            ctx.save();ctx.shadowColor='#228aff';ctx.shadowBlur=20;dot(center,radius,'#124180');
            ctx.shadowBlur=0;ctx.clip();
            if(earth.naturalWidth){
              const dx=radius*4*((threeCtx.camYaw/TWO_PI+.76+state.simTime/86164)%1);
              for(let k=-1;k<=1;k++)ctx.drawImage(earth,x+dx+(4*k-2)*radius,y-radius,4*radius,2*radius);
            }
            const shade=ctx.createRadialGradient(x-.55*radius,y-.6*radius,0,x-.55*radius,y-.6*radius,radius*1.64);
            shade.addColorStop(0,'#5588cc22');shade.addColorStop(.82,'#020a1bf0');shade.addColorStop(1,'#122540');
            ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);ctx.restore();
            if(!threeCtx.detail)for(const obj of [...threeCtx.dynamicGroup.children,threeCtx.trailLine]){
              if(!obj.visible)continue;
              const geo=obj.geometry;
              if(geo.type==='SphereGeometry'){dot(project(obj.position),4,obj.material.color.getStyle());continue}
              if(!obj.isLine&&geo.type!=='TubeGeometry')continue;
              const a=geo.attributes.position;
              if(!a)continue;
              if(obj===threeCtx.geoRay)obj.updateMatrix();
              ctx.beginPath();ctx.strokeStyle=obj.material.color.getStyle();ctx.lineWidth=obj.isLine?1.35:2;
              ctx.setLineDash(obj.material.isLineDashedMaterial?[5,5]:[]);let pen=false;
              for(let i=0;i<a.count;i+=obj.isLine?1:7){
                const position=new THREE.Vector3().fromBufferAttribute(a,i);
                if(obj===threeCtx.geoRay)position.applyMatrix4(obj.matrix);
                const pt=project(position);
                if(Math.abs(pt[2])>1){pen=false;continue}
                ctx[pen?'lineTo':'moveTo'](pt[0],pt[1]);pen=true;
              }
              ctx.stroke();
            }
            ctx.setLineDash([]);
            if(isLunar()){
              const moon=threeCtx.moonMesh.position;
              const pixels=h/(2*Math.tan(camera.fov*DEG2RAD/2)*camera.position.distanceTo(moon));
              const point=project(moon);
              const size=Math.max(3,pixels*MOON_R/RE*threeCtx.moonMesh.scale.x);
              const light=ctx.createRadialGradient(point[0]-.4*size,point[1]-.5*size,0,point[0],point[1],size*1.25);
              light.addColorStop(0,'#e4e8ee');
              light.addColorStop(1,'#36475b');
              dot(point,size,light);
            }
            if(threeCtx.debrisMesh.visible)dot(project(threeCtx.debrisMesh.position),5,'#ff7080');
            const sat=project(threeCtx.satGroup.position);
            if(isReturn()){
              if(Math.abs(sat[2])<=1)paintReturnCanvas(ctx,sat[0],sat[1],false);
              return finishCanvas();
            }
            if(sat[2]<1&&threeCtx.satGroup.visible){
              ctx.save();ctx.translate(sat[0],sat[1]);ctx.rotate(-.6);ctx.fillStyle='#4d9cdf';ctx.fillRect(-21,-4,42,8);ctx.fillStyle='#ffbd63';ctx.fillRect(-6,-7,12,14);ctx.restore();
            }
            finishCanvas();
          }};
      }

      // Restrict the shadow frustum to the hardware, independent of orbital scale.
      function shadowRig(light,models,span,focus){
        for(const root of models)root.traverse(m=>{
          if(m.isMesh&&!m.material.transparent)m.castShadow=m.receiveShadow=true;
        });
        light.castShadow=true;
        const s=light.shadow;
        s.mapSize.set(1024,1024);
        s.bias=-.00022;s.normalBias=span*.0018;
        Object.assign(s.camera,{left:-span,right:span,top:span,bottom:-span,near:.01,far:span*10});
        s.camera.updateProjectionMatrix();
        if(focus)light.target=focus;
      }

      function initThreeScene() {
        const container = dom.viewport3d;
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);

        const canvas = glCanvas;
        const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: false });
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        renderer.setClearColor(0x02040a, 1);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(42, w / h, 0.015, 400);

        const sunLight = new THREE.DirectionalLight(0xffeed5, 2.36);
        sunLight.position.copy(SUN_DIR).multiplyScalar(45);
        scene.add(sunLight);
        scene.add(new THREE.HemisphereLight(0x38bdf8, 0x0b162c, 0.28));

        // Skybox + Pinpoint Spectral Starfield
        const sky=new THREE.Group();
        scene.add(sky);
        sky.add(new THREE.Mesh(
          new THREE.SphereGeometry(68, 48, 32),
          new THREE.MeshBasicMaterial({ toneMapped:false,map: createMilkyWaySkyboxTexture(), side: THREE.BackSide, depthWrite: false })
        ));
        const starGeo = new THREE.BufferGeometry();
        const starCount = 6000;
        const starPos = new Float32Array(starCount * 3);
        const starCol = new Float32Array(starCount * 3);
        const sRng = mulberry32(88421);
        const palette = [[0.75, 0.87, 1], [0.98, 0.99, 1], [1, 0.96, 0.84], [1, 0.85, 0.68], [0.85, 0.92, 1]];
        for (let i = 0; i < starCount; i++) {
          const theta = sRng() * TWO_PI, phi = Math.acos(2 * sRng() - 1), rad = 42 + sRng() * 22;
          starPos[i*3] = rad * Math.sin(phi) * Math.cos(theta);
          starPos[i*3+1] = rad * Math.cos(phi);
          starPos[i*3+2] = rad * Math.sin(phi) * Math.sin(theta);
          const c = palette[Math.floor(sRng() * palette.length)];
          const bri = 0.21 + Math.pow(sRng(), 3) * 0.79;
          starCol[i*3] = c[0]*bri; starCol[i*3+1] = c[1]*bri; starCol[i*3+2] = c[2]*bri;
        }
        starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
        starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
        sky.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.083, vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false })));

        // Sun Sprite & Moon
        const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: createSunGlowTexture(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
        sunSprite.position.copy(SUN_DIR).multiplyScalar(48); sunSprite.scale.set(11, 11, 1);
        sky.add(sunSprite);
        const streak=beacon(sky,0xffe6b9,1,...sunSprite.position.toArray());
        streak.scale.set(30,.18,1);streak.material.opacity=.45;
        const rimLight=new THREE.DirectionalLight(0x81caff,1.12);
        rimLight.position.copy(SUN_DIR).negate().add(new THREE.Vector3(0,.25,-.35));
        scene.add(rimLight);

        const relief=createMoonTexture();
        const moonMesh = new THREE.Mesh(
          new THREE.SphereGeometry(MOON_R/RE, 80, 48),
          new THREE.MeshStandardMaterial({map:relief,bumpMap:relief,bumpScale:.0028,color:0x888783,roughness:1})
        );
        moonMesh.rotation.x=-1.02;
        moonMesh.position.set(-13.5, 4.2, -16.0);
        scene.add(moonMesh);

        // Photorealistic Earth Shader
        const dayTexture = new THREE.TextureLoader().load(EARTH_DAY_TEXTURE_URL,()=>threeCtx.dirty=true);
        dayTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
        const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(1.0, 96, 64), new THREE.ShaderMaterial({
          uniforms: { uDayMap: { value: dayTexture }, uSunDir: { value: SUN_DIR.clone() } },
          vertexShader: `
            varying vec2 vUv; varying vec3 vNormalWorld; varying vec3 vPosWorld;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vPosWorld = wp.xyz;
              vNormalWorld = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: `
            uniform sampler2D uDayMap; uniform vec3 uSunDir;
            varying vec2 vUv; varying vec3 vNormalWorld; varying vec3 vPosWorld;
            float hash21(vec2 p) { p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
            void main() {
              vec3 N = normalize(vNormalWorld); vec3 V = normalize(cameraPosition - vPosWorld); vec3 L = normalize(uSunDir);
              vec3 dayCol = texture2D(uDayMap, vUv).rgb;
              float ndotl = dot(N, L);
              float dayFactor = smoothstep(-0.14, 0.18, ndotl);
              float oceanMask = smoothstep(0.015, 0.12, dayCol.b - max(dayCol.r, dayCol.g) * 0.90);
              float diff = pow(max(ndotl, 0.0),0.68);
              vec3 H = normalize(L + V);
              float spec = pow(max(dot(N, H), 0.0), 90.0) * oceanMask * 0.18 * smoothstep(0.0, 0.25, ndotl);
              float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
              vec3 limbHaze = vec3(0.36, 0.82, 1.51) * fresnel * (0.93 * dayFactor + 0.12);
              float terminator = exp(-ndotl*ndotl*56.25);
              vec3 twilight = mix(vec3(.03,.08,.16),vec3(1.,.37,.08),fresnel)*terminator*.45;
              float landMask = (1.0 - oceanMask) * smoothstep(0.08, 0.22, vUv.y) * (1.0-smoothstep(0.72, 0.92, vUv.y));
              vec2 cityUV=vUv*vec2(1900.,950.);
              float density=.65*hash21(floor(cityUV/38.))+.35*hash21(floor(cityUV/9.));
              float cityLight=landMask*smoothstep(.45,.84,density)*smoothstep(.72,.97,hash21(floor(cityUV)));
              cityLight*=.25+1.55*exp(-8.*dot(fract(cityUV)-.5,fract(cityUV)-.5));
              vec3 nightCol = dayCol * vec3(0.028, 0.064, 0.148)+vec3(0.004,0.014,0.043) + vec3(1.0, 0.69, 0.31) * cityLight * .84;
              vec3 litDay = (dayCol*vec3(0.72,0.91,1.06)+vec3(0.005,0.068,0.16)) * (0.12 + 1.02 * diff) + vec3(1.0, 0.96, 0.88) * spec;
              gl_FragColor = vec4(mix(nightCol, litDay, dayFactor) + limbHaze + twilight, 1.0);
            }
          `
        }));
        scene.add(earthMesh);

        // Volumetric Rotating Cloud Layer
        const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(1.004, 128, 80), new THREE.ShaderMaterial({
          uniforms: { uCloudMap: { value: createRealisticCloudTexture() }, uSunDir: { value: SUN_DIR.clone() } },
          transparent: true, depthWrite: false,
          vertexShader: `varying vec2 vUv; varying vec3 vNormalWorld; void main() { vUv = uv; vNormalWorld = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `uniform sampler2D uCloudMap; uniform vec3 uSunDir; varying vec2 vUv; varying vec3 vNormalWorld; void main() { vec4 c = texture2D(uCloudMap, vUv); float light = 0.08 + 0.92 * smoothstep(-0.18, 0.28, dot(normalize(vNormalWorld), normalize(uSunDir))); gl_FragColor = vec4(mix(vec3(0.18, 0.28, 0.45), vec3(1.0, 0.99, 0.97), light), c.a * 0.88 * light); }`
        }));
        scene.add(cloudMesh);

        // Outer Atmospheric Rayleigh Glow Halo
        const atmosphere=new THREE.Mesh(new THREE.SphereGeometry(1.125, 160, 96), new THREE.ShaderMaterial({
          uniforms: { uSunDir: { value: SUN_DIR.clone() } },
          transparent: true, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false,
          vertexShader: `varying vec3 vObserver; varying vec3 vNormalWorld; varying vec3 vPosWorld; void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vObserver=cameraPosition-modelMatrix[3].xyz; vPosWorld = wp.xyz; vNormalWorld = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }`,
          fragmentShader: `
            uniform vec3 uSunDir;
            varying vec3 vObserver; varying vec3 vNormalWorld; varying vec3 vPosWorld;
            void main(){
              vec3 n=normalize(vNormalWorld),v=normalize(cameraPosition-vPosWorld);
              // Inside the shell, rays looking away from Earth have no limb.
              if(dot(vObserver,v)<=0.)discard;
              vec3 tangent=n-v*dot(n,v);
              float height=max(0.,length(tangent)*1.125-1.);
              float day=smoothstep(-.32,.55,dot(normalize(tangent),uSunDir));
              vec3 air=vec3(.11,.49,1.)*exp(-height*47.)+vec3(.65,.83,1.)*exp(-height*220.);
              air+=vec3(.06,.22,.8)*exp(-height*23.);
              gl_FragColor=vec4(air,(.105+day*.88)*(1.-smoothstep(.08,.125,height)));
            }`
        }));
        scene.add(atmosphere);

        // Realistic 3D Spacecraft
        const { satGroup, plumeGroup } = createRealisticSpacecraft();
        scene.add(satGroup);
        shadowRig(sunLight,[satGroup],.18,satGroup);

        // 3D Space Debris Mesh (hidden unless debris scenario)
        const debrisCore = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.026, 0),
          new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xbe123c, emissiveIntensity: 0.7, roughness: 0.4, metalness: 0.6 })
        );
        const debrisMesh=new THREE.Group();
        debrisMesh.add(debrisCore);
        const alloy=new THREE.MeshStandardMaterial({color:0x758194,metalness:.55,roughness:.58});
        for(let j=0;j<5;j++){
          const plate=new THREE.Mesh(new THREE.BoxGeometry(.041,.004,.022),alloy);
          plate.rotation.set(.74*j,.2*j,j*1.85);
          plate.position.set(Math.cos(j*1.85)*.022,Math.sin(j*1.85)*.022,.012);
          debrisMesh.add(plate);
        }
        beacon(debrisMesh,0xff2244,.135,0,0,0);
        debrisMesh.visible = false;
        scene.add(debrisMesh);

        const debrisLinkLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
          new THREE.LineBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.85 })
        );
        debrisLinkLine.visible = false;
        scene.add(debrisLinkLine);

        // RTN Arrows
        const arrowLen = 0.24;
        const rArrow = new THREE.ArrowHelper(new THREE.Vector3(1,0,0), new THREE.Vector3(), arrowLen, 0xfb7185, 0.052, 0.028);
        const tArrow = new THREE.ArrowHelper(new THREE.Vector3(0,0,-1), new THREE.Vector3(), arrowLen, 0x22d3ee, 0.052, 0.028);
        const nArrow = new THREE.ArrowHelper(new THREE.Vector3(0,1,0), new THREE.Vector3(), arrowLen, 0xa78bfa, 0.052, 0.028);
        scene.add(rArrow, tArrow, nArrow);scene.add(new THREE.AmbientLight(0xc1d7ff,0.32));

        const dynamicGroup = new THREE.Group();
        scene.add(dynamicGroup);
        const trailLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x7dd3fc }));
        scene.add(trailLine);

        Object.assign(threeCtx, { renderer, scene, sky, camera, sunLight, atmosphere, earthMesh, cloudMesh, moonMesh, satGroup, plumeGroup, debrisMesh, debrisLinkLine, rtnArrows: { R: rArrow, T: tArrow, N: nArrow }, dynamicGroup, trailLine });

        const el = renderer.domElement;
        const startDrag = (x, y) => {
          threeCtx.isDragging = true; threeCtx.dragStart = { x, y };
        };
        const moveDrag = (x, y) => {
          if (!threeCtx.isDragging) return;
          const dx = x - threeCtx.dragStart.x, dy = y - threeCtx.dragStart.y;
          if(Math.abs(dx)+Math.abs(dy)<2)return;
          if(settlement.active&&settlement.cameraLock)releaseSettlementCamera();
          else if(!settlement.active&&state.cameraMode!=='3d')setCameraMode('3d',state.cameraMode==='follow');
          threeCtx.dragStart = { x, y };
          threeCtx.targetYaw -= dx * 0.007;
          threeCtx.targetPitch = Math.max(-1.45, Math.min(1.48, threeCtx.targetPitch + dy * 0.007));
        };
        let pinch=0;
        const span=e=>Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
        const settleZoomMin=()=>settlement.active?0.06:zoomMin();
        const settleZoomMax=()=>settlement.active?Math.max(120,zoomLimit()):zoomLimit();
        el.addEventListener('touchstart',e=>{if(e.touches.length===2){takeControl();pinch=span(e);threeCtx.isDragging=false}},{passive:true});
        el.addEventListener('touchmove',e=>{if(e.touches.length===2&&pinch){const d=span(e);threeCtx.targetDist=Math.min(settleZoomMax(),Math.max(settleZoomMin(),threeCtx.targetDist*pinch/d));pinch=d}},{passive:true});
        const endDrag = () => { threeCtx.isDragging = false; };
        el.addEventListener('mousedown', e => startDrag(e.clientX, e.clientY));
        window.addEventListener('mousemove', e => moveDrag(e.clientX, e.clientY));
        window.addEventListener('mouseup', endDrag);
        el.addEventListener('touchstart', e => { if (e.touches.length === 1) startDrag(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
        el.addEventListener('touchmove', e => { if (e.touches.length === 1) moveDrag(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
        el.addEventListener('touchend', endDrag);
        el.addEventListener('wheel', e => {
          e.preventDefault();
          takeControl();
          threeCtx.targetDist = Math.max(settleZoomMin(), Math.min(settleZoomMax(), threeCtx.targetDist * (e.deltaY > 0 ? 1.1 : 0.9)));
        }, { passive: false });
      }

      function clearGroup(group) {
        while (group.children.length > 0) {
          const obj = group.children.pop();
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
            else obj.material.dispose();
          }
        }
      }

      function buildOrbitLine3D(r0, v0, colorHex, opacity = 1.0, dashed = false, duration = null) {
        const el = stateToElements3D(r0, v0);
        const pts = [];
        if(duration!==null){
          // A reentry arc ends at the interface. Never draw the underground continuation.
          for(let i=0;i<=180;i++)pts.push(eciToThree(propagateTwoBody3D(r0,v0,duration*i/180).r));
        }else if (el.isElliptical && el.e < 0.96) {
          const steps = 180;
          const p = el.a * (1 - el.e * el.e);
          for (let i = 0; i <= steps; i++) {
            const nu = (i / steps) * TWO_PI;
            const rMag = p / (1 + el.e * Math.cos(nu));
            const cosN = Math.cos(nu), sinN = Math.sin(nu);
            pts.push(eciToThree([
              rMag * (cosN * el.pHat[0] + sinN * el.qHat[0]),
              rMag * (cosN * el.pHat[1] + sinN * el.qHat[1]),
              rMag * (cosN * el.pHat[2] + sinN * el.qHat[2])
            ]));
          }
        } else {
          for (let i = 0; i <= 110; i++) {
            pts.push(eciToThree(propagateTwoBody3D(r0, v0, i * 60).r));
          }
        }
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = dashed
          ? new THREE.LineDashedMaterial({ color: colorHex, dashSize: 0.05, gapSize: 0.035, transparent: opacity < 1, opacity })
          : new THREE.LineBasicMaterial({ color: colorHex, transparent: opacity < 1, opacity });
        mat.toneMapped=false;
        if(!dashed&&opacity>.85){
          geo.dispose();mat.dispose();
          const path=new THREE.CatmullRomCurve3(pts);
          return new THREE.Mesh(new THREE.TubeGeometry(path,256,.0045,6,false), new THREE.MeshBasicMaterial({color:colorHex,toneMapped:false}));
        }
        const line = new THREE.Line(geo, mat);
        if (dashed) line.computeLineDistances();
        return line;
      }

      // Tileable, seeded noise shared by the atmosphere, wake and terrain.
      function returnNoiseMap(){
        const size=256, data=new Uint8Array(size*size*4),noise=makeNoise2D(361);
        for(let i=0;i<size*size;i++){
          const u=(i%size)/size,v=Math.floor(i/size)/size;
          let f=0;
          for(let k=0;k<6;k++){
            const period=8<<k,x=u*period,y=v*period;
            const value=(1-v)*((1-u)*noise(x,y)+u*noise(x-period,y))+
              v*((1-u)*noise(x,y-period)+u*noise(x-period,y-period));
            f+=(value-.5)*.64**k;
            if(k===0)data[4*i+1]=Math.round(255*THREE.MathUtils.clamp(value,0,1));
            if(k===4)data[4*i+2]=Math.round(255*THREE.MathUtils.clamp(value,0,1));
          }
          data[4*i]=Math.round(255*THREE.MathUtils.clamp(.5+f*.64,0,1));
          data[4*i+3]=255;
        }
        const tex=new THREE.DataTexture(data,size,size);
        tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
        tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;
        tex.generateMipmaps=true;tex.needsUpdate=true;
        return tex;
      }

      function thermalSkin(){
        const c=document.createElement('canvas'),g=c.getContext('2d'),rng=mulberry32(514);
        c.width=512;c.height=256;
        g.fillStyle='#383939';g.fillRect(0,0,c.width,c.height);
        for(let y=0;y<10;y++)for(let x=-1;x<32;x++){
          const l=191+Math.floor(40*rng());
          g.fillStyle='rgb('+l+','+(l-2)+','+(l-8)+')';
          g.fillRect(x*32+(y%2)*16,y*32,31,31);
        }
        for(let i=0;i<900;i++){
          const h=rng()**3*290;
          g.fillStyle='rgba(42,27,22,'+(.02+rng()*.09)+')';
          g.fillRect(rng()*1024,320-h,rng()*10,h);
        }
        for(let i=0;i<12;i++){
          const x=i*1024/12;
          g.fillStyle='#77766f';g.fillRect(x,0,3,320);
          g.fillStyle='#ece9de';g.fillRect(x,0,1,320);
          g.fillStyle='#353a3d';
          for(let j=0;j<18;j++)g.fillRect(x-1,j*18,4,3);
        }
        const tex=new THREE.CanvasTexture(c);
        tex.wrapS=THREE.RepeatWrapping;
        tex.anisotropy=Math.min(4,threeCtx.renderer.capabilities.getMaxAnisotropy());
        return tex;
      }

      function createPlasma(root,noise){
        // Nested curved shells around the blunt face. Brightness peaks at
        // grazing angles, with a cooler, turbulent wake streaming downwind.
        const uniforms={field:{value:noise},heat:{value:0},time:{value:0}};
        const group=new THREE.Group();root.add(group);
        for(const outer of [0,1]){
          const profile=[];
          for(let j=0;j<=96;j++){
            const t=j/96;
            const y=-.98-.075*outer+9*t*t;
            const r=(1.19+.115*outer)*Math.sqrt(1-Math.exp(-t*t*80))+t*t*(.32+1.05*outer);
            profile.push(new THREE.Vector2(r,y));
          }
          const shell=new THREE.Mesh(new THREE.LatheGeometry(profile,80),
            new THREE.ShaderMaterial({uniforms:{...uniforms,outer:{value:outer}},transparent:true,
              blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,
              vertexShader:`uniform float time,outer;uniform sampler2D field;
                varying vec2 st;varying vec3 norm,view;
                void main(){
                  st=vec2(uv.x,uv.y*uv.y);
                  vec3 p=position;
                  float wobble=texture2D(field,vec2(st.x,st.y-time*.08)).g-.5;
                  p.xz*=1.+wobble*st.y*(.32+outer*.25);
                  vec4 eye=modelViewMatrix*vec4(p,1.);
                  view=-eye.xyz;norm=normalMatrix*normal;
                  gl_Position=projectionMatrix*eye;
                }`,
              fragmentShader:`uniform float heat,time,outer;uniform sampler2D field;
                varying vec2 st;varying vec3 norm,view;
                void main(){
                  float u=st.x,v=st.y;
                  vec2 flow=vec2(u*3.,v*.64-time*.053);
                  float curl=texture2D(field,flow*vec2(1.,1.4)+vec2(.12,time*.013)).r;
                  float gas=texture2D(field,flow+vec2((curl-.5)*(.07+.28*v),.1*outer)).r;
                  float threads=texture2D(field,vec2(u*12.+.15*curl,v*1.6-time*.12)).r;
                  float rim=pow(max(0.,1.-abs(dot(normalize(norm),normalize(view)))),1.4);
                  float bow=exp(-v*17.);
                  float turbulent=smoothstep(.28,.75,.54*gas+.46*threads);
                  float tail=pow(max(0.,1.-v),2.1)*(.18+1.91*turbulent);
                  float thickness=.26+1.24*rim*(1.-smoothstep(.76,1.,rim));
                  float alpha=heat*(bow*.5+tail*thickness)*(.92-outer*.48);
                  vec3 tint=mix(vec3(1.,.043,.005),vec3(1.,.51,.084),bow+turbulent*.22);
                  tint+=vec3(.37,.54,.69)*bow*heat;
                  gl_FragColor=vec4(tint,alpha);
                }`}));
          group.add(shell);
        }
        return {group,uniforms};
      }

      function createCanopy(chute){
        // Each gore billows between two load tapes and meets a vent at the crown.
        const cloth=[0xffefd4,0xe62806].map(color=>new THREE.MeshStandardMaterial({
          color,side:THREE.DoubleSide,roughness:.92}));
        const cords=[],seams=[];
        const point=(i,u,v)=>{
          const a=(i+u)*TWO_PI/24,t=.088+v*1.48;
          const fill=Math.sin(Math.PI*u)*Math.sin(v*2.8);
          const r=4*Math.sin(t)*(1+.046*fill);
          return new THREE.Vector3(r*Math.cos(a),8+2.65*Math.cos(t)+.13*fill,r*Math.sin(a));
        };
        for(let i=0;i<24;i++){
          const panel=new THREE.PlaneGeometry(1,1,8,24);
          const p=panel.attributes.position;
          for(let j=0;j<p.count;j++){
            const a=point(i,(j%9)/8,Math.floor(j/9)/24);
            p.setXYZ(j,a.x,a.y,a.z);
          }
          panel.computeVertexNormals();
          chute.add(new THREE.Mesh(panel,cloth[Math.floor(i/2)%2]));
          const a=(i+.5)*TWO_PI/24;
          const bridle=new THREE.Vector3(.25*Math.cos(a),1.38,.25*Math.sin(a));
          cords.push(new THREE.Vector3(.22*Math.cos(a),0,.22*Math.sin(a)),bridle,bridle,point(i,0,1));
          for(let j=0;j<24;j++)seams.push(point(i,0,j/24),point(i,0,(j+1)/24));
          for(const v of [0,.46,.94,1])for(let j=0;j<8;j++)seams.push(point(i,j/8,v),point(i,(j+1)/8,v));
        }
        for(const points of [cords,seams])chute.add(new THREE.LineSegments(
          new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({
            color:points===cords?0x40372d:0x75422a,transparent:true,opacity:points===cords ? .66 : .35})));
      }

      function createReturnVehicle(){
        // Local +Y runs from the ablative shield to the parachute risers.
        const root=new THREE.Group(),chute=new THREE.Group(),service=new THREE.Group();
        root.add(chute,service);
        const finish=color=>new THREE.MeshStandardMaterial({color,roughness:.54,metalness:.2});
        const white=finish(0xe4ebf0),dark=finish(0x22252a),red=finish(0xad3214),shield=finish(0x241815);
        const drum=(top,base,h,y,mat,parent=root)=>{
          const m=new THREE.Mesh(new THREE.CylinderGeometry(top,base,h,48),mat);
          m.position.y=y;parent.add(m);return m;
        };
        const skin=finish(0xffffff);
        skin.map=skin.bumpMap=thermalSkin();skin.bumpScale=.003;
        drum(.48,1,1.25,0,skin);
        drum(.46,.49,.12,.68,dark);
        drum(.34,.37,.07,.77,white);
        drum(.27,.28,.04,.82,dark);
        drum(.2,.2,.022,.85,white);
        drum(.57,.60,.057,.455,red);
        drum(.606,.612,.014,.37,dark);
        drum(.99,1.02,.11,-.57,dark);
        drum(1.04,1.025,.06,-.65,shield);
        const bowl=new THREE.Mesh(new THREE.SphereGeometry(1.036,64,20,0,TWO_PI,Math.PI/2,Math.PI/2),shield);
        bowl.scale.y=.22;bowl.position.y=-.67;root.add(bowl);
        const alloy=finish(0x817772),glass=finish(0x081831);
        glass.roughness=.14;glass.metalness=.68;
        for(let i=0;i<4;i++){
          const port=new THREE.Group();
          port.rotation.y=i*Math.PI/2;
          root.add(port);
          const mount=new THREE.Group();
          mount.position.set(0,.06,.718);mount.rotation.x=1.18;port.add(mount);
          for(const [radius,y,mat] of [[.164,0,dark],[.143,.018,alloy],[.113,.035,glass]]){
            drum(radius,radius,.026,y,mat,mount);
          }
          for(let j=0;j<12;j++){
            const bolt=drum(.008,.008,.01,.035,white,mount);
            bolt.position.x=.129*Math.sin(j*Math.PI/6);bolt.position.z=.129*Math.cos(j*Math.PI/6);
          }
        }
        batchHardware(root,[service,chute]);
        drum(.86,.86,1.12,-1.4,white,service);
        drum(.89,.89,.32,-1.75,finish(0xdca446),service);
        drum(.29,.49,.46,-2.12,dark,service);
        const jet=threeCtx.plumeGroup.clone();
        jet.position.set(0,-2.32,0);jet.rotation.x=-Math.PI/2;service.add(jet);
        const glow=beacon(root,0xff682a,6.2,0,-1.12,0);
        const noise=returnNoiseMap(),wake=createPlasma(root,noise);
        chute.position.y=.84;
        createCanopy(chute);
        return {root,chute,service,jet,glow,shield,skin,wake,noise};
      }

      // Use the same displacement for coincident fabric, seam and line vertices.
      // Local ground is below both the capsule centre and the riser attachment.
      function landingCanopy(chute){
        const ground = -(.898 + .84);
        const parts = chute.children.map(({geometry}) => {
          const p = geometry.attributes.position;
          const open = p.array.slice(), flat = open.slice();
          const delay = new Float32Array(p.count);
          for(let i=0;i<p.count;i++){
            const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
            if(y===0) continue;
            if(y<2){
              flat.set([1.35+.3*x, -.12, z],3*i);
              continue;
            }
            const crown=(y-8)/2.7;
            const fold=Math.sin(4*z+1.6*x)+.55*Math.sin(7*x-2*z);
            flat.set([4.75+.61*x+.28*crown+.12*fold,
              ground+.02+.21*crown+.075*(fold+1.55),
              .69*z+.15*Math.sin(3*x)],3*i);
            delay[i]=.32*crown+.025*(x+4);
          }
          return {geometry,p,open,flat,delay};
        });
        let last=0;
        return progress=>{
          if(last===progress)return;
          last=progress;
          const drift=easeShot(progress*1.45);
          for(const {geometry,p,open,flat,delay} of parts){
            for(let i=0;i<p.count;i++){
              const k=3*i, fall=easeShot((progress-delay[i])/(1-delay[i]));
              p.setXYZ(i,THREE.MathUtils.lerp(open[k],flat[k],drift),
                THREE.MathUtils.lerp(open[k+1],flat[k+1],fall),
                THREE.MathUtils.lerp(open[k+2],flat[k+2],progress));
            }
            p.needsUpdate=true;
            if(geometry.attributes.normal)geometry.computeVertexNormals();
            geometry.computeBoundingSphere();
          }
        };
      }

      function positionReturn(live,active){
        if(settlement.active && settlement.outcome?.scene==='return_ground')return;
        const {root,chute,service,jet,glow,shield,skin,wake}=threeCtx.capsule;
        const heat=Math.min(1,live.heat/5);
        service.visible=!state.simResult.entryEvent||live.t<state.simResult.entryEvent.time-60;
        jet.visible=!!active&&state.simStatus!=='planning';
        jet.scale.setScalar(22);
        shield.emissive.setRGB(heat*3,heat*.35,heat*.03);
        const burn=state.simResult.peakHeat>1?easeShot((live.t-state.simResult.heatTime+28)/108):0;
        skin.color.setRGB(1-burn*.55,1-burn*.62,1-burn*.67);
        skin.emissive.setRGB(.42*heat,.061*heat,.009*heat);
        glow.material.opacity=heat*.84;
        wake.group.visible=heat>.012;
        wake.uniforms.heat.value=heat;
        // Slower visual clock keeps the wake coherent at high playback rates.
        wake.uniforms.time.value=live.t*.16;
        chute.visible=live.inflation>0;
        chute.scale.set(live.inflation,easeShot(live.inflation*2.1),live.inflation);
        if(localReturnView())return;
        if(root.parent!==threeCtx.scene)threeCtx.scene.add(root);
        root.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),eciDirToThree(live.airVelocity).negate());
      }

      // A close-up uses an oversized capsule. Scale its distance and dimensions
      // together along the camera ray so the silhouette stays fixed on screen.
      function frameReturnVehicle(){
        const {camera,satGroup,live,detail,capsule:{root,service}}=threeCtx;
        const scale=satGroup.scale.x*.05/(1+2.4*live.inflation);
        const pos=satGroup.position;
        let factor=1;
        if(detail){
          // Enclose the hull in a sphere and keep it above the cloud tangent
          // plane. The service section extends farther than the heat shield.
          const radius=(service.visible?2.4:1.35)*scale;
          const distance=pos.length();
          const altitude=distance-1.004;
          const rise=camera.position.dot(pos)/distance-distance;
          if(altitude<radius && altitude+rise>0){
            factor=(altitude+rise)/(radius+rise);
          }
        }
        root.position.copy(camera.position).lerp(pos,factor);
        root.scale.setScalar(scale*factor);
      }

      function drawReturnOrbits(sc,r){
        const group=threeCtx.dynamicGroup;
        function segment(result,start,end,color,ref=false){
          const pts=[];
          for(let i=0;i<=240;i++)pts.push(eciToThree(result.stateAt(start+(end-start)*i/240).r));
          const mat=ref?new THREE.LineDashedMaterial({color,dashSize:.04,gapSize:.026,toneMapped:false}):
            new THREE.LineBasicMaterial({color,toneMapped:false});
          const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),mat);
          if(ref)line.computeLineDistances();
          group.add(line);
        }
        segment(r,0,r.entryEvent?.time??r.endTime,0x69cdff);
        if(r.entryEvent)segment(r,r.entryEvent.time,r.endTime,0xff9354);
        if(state.showReference)segment(sc.refResult,0,sc.refResult.endTime,0xffdc62,true);
        for(const [name,time] of [['B1',r.resolvedBurns[0]?.time],['入界 120 km',r.entryEvent?.time],['触地',r.landing?.time]]){
          if(time==null)continue;
          const pos=eciToThree(r.stateAt(time).r);
          const dot=new THREE.Mesh(new THREE.SphereGeometry(.014,16,12),new THREE.MeshBasicMaterial({color:0xffb060}));
          dot.position.copy(pos);group.add(dot);
          threeCtx.projectedLabels.push({pos,text:name,color:'#ffd598',border:'#955f39',dy:name==='触地'?28:-26});
        }
        updateSatellite3D();
      }

      // Local tangent frame. The distant sky and cloud layer use kilometres,
      // independent of the exaggerated orbit scale and the close-up camera.
      function createReturnSky(field){
        const uniforms={field:{value:field},heightKm:{value:0},travel:{value:0}};
        const sky=new THREE.Mesh(new THREE.SphereGeometry(340,48,24),new THREE.ShaderMaterial({
          side:THREE.BackSide,depthWrite:false,uniforms,
          vertexShader:`varying vec3 ray;
            void main(){
              ray=position;
              gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            }`,
          fragmentShader:`uniform float heightKm,travel;
            uniform sampler2D field;
            varying vec3 ray;
            float noise(vec2 p){return texture2D(field,p).r;}
            float cloud(vec2 p){
              float band=noise(p*.41);
              vec2 q=p+vec2(.09,.16)*band;
              return .48*noise(q)+.28*noise(q*3.2)+.14*noise(q*11.)+.10*band;
            }
            void main(){
              vec3 d=normalize(ray);
              float h=heightKm;
              float dip=sqrt(1.-pow(6378./(6378.+h),2.));
              float edge=d.y+dip;
              float daylight=exp(-h*.056);
              float low=1.-smoothstep(0.,36.,h);
              float haze=exp(-abs(edge)/(.025+.17*daylight));
              vec3 air=mix(vec3(.008,.019,.055),vec3(.135,.385,.708),sqrt(daylight));
              air+=vec3(.13,.28,.47)*exp(-abs(edge)/(.071+.16*low));
              air+=vec3(.51,.35,.17)*haze;
              vec3 sun=normalize(vec3(-.76,.33,-.59));
              air+=vec3(.82,.64,.41)*pow(max(0.,dot(d,sun)),9.)*(.1+.68*daylight);
              float veil=exp(-abs(edge)*118.)*(1.-low);
              air+=vec3(.28,.39,.48)*veil;
              // Ray intersection with the spherical surface. Fade detail in
              // the long slant path at the horizon.
              float down=max(-d.y,dip);
              float range=(6378.+h)*(down-sqrt(max(0.,down*down-dip*dip)));
              vec2 ground=vec2(travel,0.)+range*d.xz;
              vec2 p=ground/170.;
              float ridge=noise(p*.74+noise(p*1.91)*.16);
              float detail=noise(p*4.6)+.43*noise(p*15.);
              vec2 farm=ground*mat2(.89,.46,-.46,.89)*vec2(1.1,1.9);
              vec2 grid=smoothstep(.46,.5,abs(fract(farm)-.5));
              float plots=noise(floor(farm)*.094);
              detail+=low*(.52*(plots-.5)+.12*max(grid.x,grid.y))*(1.-smoothstep(8.,28.,range));
              vec3 land=mix(vec3(.21,.31,.18),vec3(.65,.55,.32),smoothstep(.27,.79,ridge));
              land*=.56+.53*detail;
              vec3 base=mix(land,vec3(.11,.27,.46),.15+.48*(1.-low));
              vec2 uv=(ground-d.xz*min(range,3./max(.02,down)))/vec2(242.,138.);
              float mass=cloud(uv);
              float slope=mass-cloud(uv+vec2(-.004,.003));
              float cover=smoothstep(.44,.69,mass)*smoothstep(2.,5.,h);
              vec3 clouds=mix(vec3(.30,.43,.59),vec3(1.,.978,.934),clamp(.4+4.*slope+2.8*(mass-.5),0.,1.));
              vec3 earth=mix(base,clouds,cover);
              earth=mix(earth,vec3(.46,.65,.83),1.-exp(-range*.0032));
              earth*=.62+.38*low;
              vec3 col=mix(earth,air,smoothstep(-.125-.16*low,.007,edge));
              // High cirrus seen from below the cloud deck.
              vec2 cirrus=d.xz/max(.04,d.y+.035)*.065+vec2(travel*.003,.4);
              float mist=smoothstep(.48,.72,cloud(cirrus))*smoothstep(.0,.16,d.y)*(1.-smoothstep(2.,8.,h));
              col=mix(col,vec3(.98,.966,.94),mist*.74);
              gl_FragColor=vec4(col,1.);
            }`
        }));
        sky.renderOrder=-10;
        return sky;
      }

      function createLandingScene(){
        const scene=new THREE.Scene(),field=threeCtx.capsule.noise;
        const sky=createReturnSky(field);
        const sun=new THREE.DirectionalLight(0xffead1,1.82);
        sun.position.set(-8,10,4);
        const fill=new THREE.HemisphereLight(0xcfe6ff,0xb89874,1.22);
        const bounce=new THREE.PointLight(0xff661d,0,4);
        scene.add(sky,sun,fill,bounce);
        const terrain=new THREE.PlaneGeometry(440,440,176,176);
        terrain.rotateX(-Math.PI/2);
        const pos=terrain.attributes.position,noise=makeNoise2D(814);
        for(let i=0;i<pos.count;i++){
          const x=pos.getX(i),z=pos.getZ(i);
          const k=easeShot((Math.hypot(x,z)-10)/125);
          pos.setY(i,k*(21*noise(x*.018,z*.017)+8*noise(x*.042,z*.04)+3*noise(x*.15,z*.14)));
        }
        terrain.computeVertexNormals();
        const ground=new THREE.Mesh(terrain,new THREE.ShaderMaterial({
          uniforms:{field:{value:field},alt:{value:0}},transparent:true,
          vertexShader:`varying vec3 p,n;void main(){
            p=position;n=normal;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
          }`,
          fragmentShader:`uniform sampler2D field;uniform float alt;varying vec3 p,n;
            void main(){
              float dist=distance(p,cameraPosition);
              vec3 a=texture2D(field,p.xz*.023).rgb;
              vec3 b=texture2D(field,p.xz*.22).rgb;
              vec3 c=texture2D(field,p.xz*1.65).rgb;
              float f=.47*a.g+.22*a.r+.21*b.r+.1*c.r;
              vec3 soil=mix(vec3(.24,.253,.146),vec3(.84,.674,.433),smoothstep(.26,.69,f));
              soil*=.61+.31*b.b+.27*c.r+.28*c.b;
              soil*=.69+.45*dot(normalize(n),normalize(vec3(-.8,1.,.4)));
              float shade=length((p.xz-vec2(.66,-.32)*alt)*vec2(.8,1.));
              soil*=1.-.62*(1.-smoothstep(.72,1.18+alt*.27,shade))*exp(-alt*.16);
              soil*=1.-.68*exp(-1.35*dot(p.xz,p.xz)-alt);
              vec3 col=mix(soil,vec3(.81,.855,.89),1.-exp(-dist*.0067));
              gl_FragColor=vec4(col,(1.-smoothstep(114.,220.,dist))*(1.-smoothstep(48.,118.,alt)));
            }`
        }));
        // Dry tufts break up the contact plane and give a scale cue at touchdown.
        const blades=[],colors=[],rng=mulberry32(1308);
        for(let i=0;i<1800;i++){
          const x=(rng()-.5)*30,z=(rng()-.5)*30;
          if(x*x+z*z<1.4||noise(x*.31,z*.31)<.41)continue;
          const h=.043+rng()*.18,c=.18+rng()*.23;
          for(let j=0;j<4;j++){
            const dx=(rng()-.5)*.24,dz=(rng()-.5)*.24;
            blades.push(x+dx,0,z+dz,x+dx+.027,0,z+dz,x+dx*1.6,h*rng(),z+dz*1.6);
            colors.push(c,c*.75,c*.33,c,c*.75,c*.33,.76,.62,.32);
          }
        }
        const grass=new THREE.BufferGeometry();
        grass.setAttribute('position',new THREE.Float32BufferAttribute(blades,3));
        grass.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
        const tufts=new THREE.Mesh(grass,new THREE.MeshBasicMaterial({
          side:THREE.DoubleSide,vertexColors:true,transparent:true,depthWrite:false}));
        tufts.renderOrder=1;
        ground.add(tufts);
        scene.add(ground);
        return {scene,sky,ground,fill,bounce,tufts};
      }

      function localReturnView(){
        const entry=state.simResult?.entryEvent;
        return isReturn()&&!!entry&&threeCtx.live.t>=entry.time&&threeCtx.live.elements.alt<=ATM_ALT_KM+1e-6&&
          (state.cameraMode==='follow'||!!currentShot());
      }

      function renderLanding(){
        const {camera,live,capsule:{root}}=threeCtx;
        const {scene,sky,ground,fill,bounce,tufts}=threeCtx.landingScene??=createLandingScene();
        if(root.parent!==scene)scene.add(root);
        const h=live.elements.alt,height=h*1000,low=easeShot(1-h/35);
        const clearance=32*Math.log1p(height/32);
        const spread=threeCtx.capsule.chute.scale.y;
        root.scale.setScalar(1);
        root.position.set(0,.898+clearance,0);
        // Resolve air-relative velocity in the local horizontal/vertical plane.
        const down=-v3Dot(live.rtn.R,live.airVelocity);
        const forward=v3Dot(live.rtn.T,live.airVelocity);
        const sway=.055*Math.sin(live.t*.34)*spread*easeShot(height/10);
        root.rotation.set(.06*spread*Math.cos(live.t*.27)*easeShot(height/10),0,
          -Math.atan2(forward,down)+sway,'ZXY');
        root.rotateY(.34+.21*Math.sin(live.t*.019));
        ground.material.uniforms.alt.value=clearance;
        ground.visible=clearance<118;
        tufts.material.opacity=1-easeShot(clearance/25);
        fill.intensity=.48+low*.88;
        bounce.position.copy(root.position).add(new THREE.Vector3(-1.15,-.55,1.1));
        bounce.intensity=Math.min(1,live.heat/5)*2.3;
        const entry=state.simResult.entryEvent;
        // Flight is toward local -X, so the ground passes toward +X.
        const longitude=Math.atan2(live.r[1],live.r[0])-Math.atan2(entry.r[1],entry.r[0]);
        sky.material.uniforms.heightKm.value=h;
        sky.material.uniforms.travel.value=-RE*(longitude-EARTH_RATE*(live.t-entry.time));
        const center=root.position.clone();
        const hot=easeShot(live.heat/3);
        center.x+=.85*hot;
        center.y+=spread*5.34;
        const zoom=autoCamera()?1:THREE.MathUtils.clamp(threeCtx.camDist/.72,.6,3);
        const distance=(8.2+spread*17.6+hot*1.4)*Math.max(1,1.12/camera.aspect)*zoom;
        const azimuth=autoCamera()?-.40+.71*low+.15*Math.sin(live.t*.013):.65;
        const pitch=.105+.13*easeShot(h/42)+.054*hot+.21*spread*easeShot(height/140);
        const view=new THREE.Vector3(Math.sin(azimuth),pitch,Math.cos(azimuth));
        pointCamera(center,view.setLength(distance),new THREE.Vector3(0,1,0),-.11*(1-low),39);
        sky.position.copy(camera.position);
        threeCtx.renderer.render(scene,camera);
        dom.labelsOverlay.childElementCount=0;threeCtx.labelHTML='';if(callbacks.onLabels)callbacks.onLabels([]);
      }

      function paintReturnCanvas(ctx,x,y,local){
        const {live}=threeCtx;
        const w=ctx.canvas.width,h=ctx.canvas.height;
        const spread=threeCtx.capsule.chute.scale.y;
        const size=local?Math.min(w,h)/(6.4+12*spread):threeCtx.detail?h*.1:14;
        const heat=Math.min(1,live.heat/5);
        ctx.save();
        if(local){
          const low=easeShot(1-live.elements.alt/42);
          const sky=ctx.createLinearGradient(0,0,0,h);
          sky.addColorStop(0,`rgb(${10+54*low},${20+117*low},${44+160*low})`);
          sky.addColorStop(.37,'#488dc6');sky.addColorStop(.43,'#d5eef7');
          sky.addColorStop(.53,low>.9?'#9daea6':'#678eb0');
          sky.addColorStop(1,low>.9?'#9e905e':'#244568');
          ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
          x=w/2-size*.8*heat;y=h/2+size*5.3*spread;
          const floor=y+size*.83+Math.min(h,live.elements.alt*1000*size);
          ctx.fillStyle='#9c8756';ctx.fillRect(0,floor,w,h);
        }
        ctx.translate(x,y);
        ctx.scale(size,size);
        if(local)ctx.rotate(Math.atan2(v3Dot(live.rtn.T,live.airVelocity),-v3Dot(live.rtn.R,live.airVelocity)));
        if(live.inflation){
          ctx.save();ctx.translate(0,-.72);ctx.scale(live.inflation,spread);
          ctx.strokeStyle='#423728';ctx.lineWidth=.025;
          for(let i=-4;i<=4;i++){
            ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(i,-8);ctx.stroke();
          }
          for(let i=0;i<8;i++){
            ctx.beginPath();ctx.moveTo(0,-8);
            ctx.ellipse(0,-8,4,2.65,0,Math.PI+i*Math.PI/8,Math.PI+(i+1)*Math.PI/8);
            ctx.fillStyle=i%2?'#fa5821':'#fff';ctx.fill();
          }
          ctx.restore();
        }
        if(heat>.01){
          const flame=ctx.createLinearGradient(0,1,0,-6);
          flame.addColorStop(0,'#fff4b3');flame.addColorStop(.16,'#ff8023');flame.addColorStop(1,'#f23f0800');
          ctx.save();ctx.globalAlpha=heat;ctx.fillStyle=flame;
          ctx.beginPath();ctx.moveTo(-1.9,-6);ctx.lineTo(-1.24,.55);
          ctx.bezierCurveTo(-1.18,1.23,1.18,1.23,1.24,.55);ctx.lineTo(1.9,-6);ctx.fill();ctx.restore();
        }
        ctx.shadowColor='#ff641d';ctx.shadowBlur=heat*38;
        const skin=ctx.createLinearGradient(-1,0,1,0);
        skin.addColorStop(0,'#464341');skin.addColorStop(.42,'#eee6da');skin.addColorStop(1,'#66625a');
        ctx.fillStyle=skin;ctx.beginPath();ctx.moveTo(-1,.62);ctx.lineTo(-.45,-.7);
        ctx.lineTo(.45,-.7);ctx.lineTo(1,.62);ctx.fill();
        ctx.fillStyle='#b04a25';ctx.fillRect(-.55,-.51,1.1,.07);
        ctx.fillStyle='#172332';ctx.beginPath();ctx.arc(0,-.05,.15,0,TWO_PI);ctx.fill();
        ctx.fillStyle=heat>.2?'#ffb041':'#342825';ctx.beginPath();
        ctx.ellipse(0,.59,1,.25,0,0,Math.PI);ctx.fill();
        ctx.restore();
      }

      // Local rendezvous scene. Along-track points right, radial up.
      function createDockScene(){
        const scene=new THREE.Scene(), sky=threeCtx.sky.clone();
        sky.scale.setScalar(4);
        scene.add(sky,new THREE.HemisphereLight(0xb3dbff,0x345c96,.72));
        const sun=new THREE.DirectionalLight(0xfff3db,2.6);
        sun.position.set(-6,9,1);
        scene.add(sun);
        const earth=threeCtx.earthMesh.clone();
        earth.scale.setScalar(135);
        earth.position.y=-147;
        const clouds=threeCtx.cloudMesh.clone(),air=threeCtx.atmosphere.clone();
        clouds.scale.copy(earth.scale);air.scale.copy(earth.scale);
        scene.add(earth,clouds,air);
        const ship=new THREE.Group(),station=new THREE.Group(),collar=new THREE.Group();
        scene.add(ship,station);
        station.add(collar);
        const metal=(color,metalness=.32,roughness=.54)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
        const white=metal(0xdde3e8),silver=metal(0x899bad,.68),dark=metal(0x233145),gold=metal(0xe4a443,.48);
        const solar=metal(0x6084bf,.32);
        solar.map=createSolarCellTexture();
        const lamp=color=>new THREE.MeshBasicMaterial({color,toneMapped:false});
        const teal=lamp(0x52ffe0),amber=lamp(0xffbc56),windowMat=metal(0x08264a,.37,.2);
        function mesh(parent,geo,material,x,y=0,z=0){
          const m=new THREE.Mesh(geo,material);
          m.position.set(x,y,z);parent.add(m);return m;
        }
        function tube(parent,x,length,r0,r1,material){
          const m=mesh(parent,new THREE.CylinderGeometry(r1,r0,length,36),material,x);
          m.rotation.z=-Math.PI/2;
          return m;
        }
        function box(parent,x,y,z,w,h,d,material){
          return mesh(parent,new THREE.BoxGeometry(w,h,d),material,x,y,z);
        }
        function wings(parent,x,size,count){
          for(const side of [-1,1]){
            const arm=new THREE.Group();
            parent.add(arm);arm.position.x=x;arm.rotation.x=-.34;
            box(arm,0,side*size*.5,0,.13,size,.13,silver);
            for(let k=0;k<count;k++){
              const length=(size-1.65)/count,y=side*(1.65+(k+.5)*length);
              box(arm,0,y,0,2.52,length,.07,silver);
              box(arm,0,y,0,2.43,length-.09,.09,solar);
            }
          }
        }
        // Visiting vehicle, service module, thrusters and tapered cabin.
        tube(ship,-3.75,2.4,1.27,1.27,silver);
        tube(ship,-3.83,1.78,1.29,1.29,gold);
        tube(ship,-5.21,.55,.62,.36,dark);
        tube(ship,-5.5,.06,.63,.63,silver);
        tube(ship,-5.54,.04,.56,.56,dark);
        tube(ship,-5.57,.03,.34,.34,windowMat);
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;
          const nozzle=tube(ship,-5.12,.42,.19,.12,dark);
          nozzle.position.y=Math.sin(a)*.92;nozzle.position.z=Math.cos(a)*.92;
        }
        tube(ship,-1.60,2.10,1.38,.80,white);
        tube(ship,-2.57,.18,1.42,1.42,dark);
        tube(ship,-2.26,.12,1.30,1.27,teal);
        tube(ship,-.35,.53,.77,.66,silver);
        tube(ship,-.075,.15,.72,.72,dark);
        tube(ship,-.025,.05,.73,.73,amber);
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;
          box(ship,-1.62,1.09*Math.sin(a),1.09*Math.cos(a),.46,.35,.07,windowMat).rotation.set(-a,.26,0);
          box(ship,-4.86,1.2*Math.sin(a),1.2*Math.cos(a),.36,.32,.32,dark);
        }
        wings(ship,-3.67,5.4,2);
        // Station with a retracting target ring, rails, hatches and solar arrays.
        tube(station,1.24,1.72,.94,1.46,white);
        tube(station,4.92,5.8,1.58,1.58,white);
        tube(station,8.77,2.1,1.62,1.22,silver);
        tube(station,10.72,2,1.3,1.3,white);
        for(const x of [2.12,2.42,4.55,6.6,7.77,8.04,9.84])tube(station,x,.1,1.64,1.64,x===2.42?teal:dark);
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;
          box(station,4.96,1.58*Math.sin(a),1.58*Math.cos(a),4.98,.08,.08,silver);
          box(station,3.5,1.61*Math.sin(a),1.61*Math.cos(a),1.3,.49,.06,windowMat).rotation.x=-a;
        }
        wings(station,6.15,8,3);
        wings(station,10.3,8,3);
        tube(station,.42,.26,.96,.96,dark);
        tube(collar,.20,.38,.74,.74,silver);
        tube(collar,.05,.10,.84,.84,white);
        tube(collar,.015,.03,.75,.75,teal);
        tube(collar,.006,.026,.61,.61,dark);
        const hooks=[];
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4,y=Math.sin(a),z=Math.cos(a);
          box(station,.63,1.02*y,1.02*z,.31,.12,.12,teal);
          const hook=box(collar,.16,.88*y,.88*z,.33,.14,.14,gold);
          hooks.push({hook,y,z});
        }
        // Aft utility truss with diagonal braces, radiator banks and a relay mast.
        const enamel=hullMark('AURORA');
        const copper=metal(0xff9749,.38);
        for(const side of [-1,1]){
          const rack=new THREE.Group();station.add(rack);rack.rotation.x=side>0?0:Math.PI;
          for(const y of [-.43,.43])for(const x of [11.9,12.8])box(rack,x,y,5.2,.10,.10,10.4,silver);
          for(let k=0;k<10;k++){
            const z=k+1;
            box(rack,12.35,0,z,1,.95,.09,k%3?white:gold);
            for(const x of [11.9,12.8])box(rack,x,0,z-.5,.07,.07,1.33,silver).rotation.x=k%2 ? .73:-.73;
          }
          for(let k=0;k<4;k++){
            box(rack,14.35,0,3.1+k*1.56,3,.13,1.5,white);
            for(let j=0;j<6;j++)box(rack,14.4,.08,2.5+k*1.56+j*.24,2.85,.02,.035,silver);
          }
          box(rack,12.35,0,10.35,.95,.97,.53,copper);
          beacon(rack,0xff6524,2.8,12.35,0,10.75);
          mesh(rack,new THREE.PlaneGeometry(1.55,.38),enamel,5.53,0,1.66);
          for(let j=0;j<3;j++){
            const x=3+j*1.52;
            box(rack,x,1.23,1.21,1.43,.13,.58,white).rotation.x=.8;
            box(rack,x,1.34,1.3,1.22,.09,.14,gold).rotation.x=.8;
          }
        }
        tube(station,12.15,1.3,1.45,1.45,gold);
        tube(station,13.1,.65,1.42,.9,white);
        for(let j=0;j<16;j++){
          const a=j*TWO_PI/16,y=Math.sin(a),z=Math.cos(a);
          const ring=(parent,x,r,w,h,d,m)=>{const part=box(parent,x,r*y,r*z,w,h,d,m);part.rotation.x=-a;return part};
          ring(station,1.5,1.33,.92,.43,.12,white).rotation.y=-.28;
          ring(station,1.9,1.52,.13,.34,.1,j%4?dark:copper);
          ring(station,.82,1.08,.63,.10,.12,silver).rotation.y=-.29;
          ring(station,.36,.96,.12,.29,.13,j%2?gold:white);
          ring(ship,-3.86,1.29,1.69,.075,.1,silver);
          ring(ship,-.72,.87,.19,.26,.09,j%4?white:copper);
          ring(ship,-.24,.73,.31,.13,.065,white);
          ring(collar,.09,.818,.13,.12,.078,silver);
          if(j%4===0){
            beacon(station,0x20ffed,.81,.54,1.1*y,1.1*z);
            beacon(ship,0xff932b,.56,-.062,.756*y,.756*z);
          }
        }
        for(const x of [-4.65,-4.46,-3.04,-2.92])tube(ship,x,.055,1.32,1.32,white);
        for(const x of [-.41,-.18])tube(ship,x,.046,.79,.79,dark);
        for(const x of [.29,.5,.96,1.12])tube(station,x,.042,.97+.4*(x-.29),.97+.4*(x-.29),silver);
        const rim=new THREE.DirectionalLight(0x87cfff,1.46);rim.position.set(5,-1,-6);scene.add(rim);
        batchHardware(station,[collar]);
        batchHardware(ship);
        batchHardware(collar,hooks.map(item=>item.hook));
        shadowRig(sun,[station,ship],13);
        sun.position.setLength(55);
        const track=new THREE.Group();scene.add(track);
        return {scene,sky,earth,clouds,air,station,ship,collar,hooks,track};
      }

      function rebuildDockScene(){
        const d=threeCtx.dock??=createDockScene();
        clearGroup(d.track);
        function path(result,color,reference){
          const points=[];
          for(const p of result.phases){
            for(let j=0;j<=80;j++){
              const s=p.sample(j/80);
              points.push(new THREE.Vector3(s.y,s.x,0));
            }
          }
          const mat=reference?new THREE.LineDashedMaterial({color,dashSize:95,gapSize:65,toneMapped:false}):
            new THREE.LineBasicMaterial({color,toneMapped:false});
          const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),mat);
          if(reference)l.computeLineDistances();
          d.track.add(l);
        }
        path(state.simResult,0x63c7ff,false);
        if(state.showReference)path(state.scenario.refResult,0xffda66,true);
        updateSatellite3D();
      }

      function positionDockScene(live){
        const d=threeCtx.dock;
        // Compress long ranges smoothly, restoring metre scale inside 30 m.
        const range=Math.max(30,live.distance);
        const scale=(30+6*Math.log(range/30))/range;
        const bodyScale=Math.max(.65,scale);
        const elapsed=live.t-live.stage.t0;
        const pullback=live.lock===1?Math.min(1,elapsed/18):0;
        d.pullback=pullback*pullback*(3-2*pullback);
        d.track.scale.setScalar(scale);
        d.ship.position.set(live.y*scale,live.x*scale,0);
        d.ship.rotation.z=live.angle*DEG2RAD;
        d.ship.scale.setScalar(bodyScale);
        d.station.scale.setScalar(bodyScale);
        d.collar.position.x=Math.max(0,live.y);
        for(const {hook,y,z} of d.hooks){
          hook.position.set(.16-.22*live.lock,y*(.88-.13*live.lock),z*(.88-.13*live.lock));
        }
        d.earth.rotation.y=-3.24+state.simTime*.0011;
        threeCtx.projectedLabels=[];
        if(live.distance>8){
          for(const [obj,text,color] of [[d.station,'目标站','#63ffdc'],[d.ship,'追踪船','#ffce75']]){
            const pos=obj.position.clone();
            pos.x+=(obj===d.ship?-1.6:2)*bodyScale;
            threeCtx.projectedLabels.push({pos,text,color,border:color+'66',dy:-38});
          }
        }
      }

      function renderDockCamera(){
        const {camera,dock:d,camYaw:yaw,camPitch:pitch,camDist:zoom}=threeCtx;
        const center=d.ship.position.clone().multiplyScalar(.5);
        const gap=d.ship.position.length();
        center.x+=2.6*d.pullback;
        const range=gap+Math.min(18,6+gap*.6);
        const framing=Math.max(range*1.62/camera.aspect,Math.min(58,8+gap*1.45));
        const dist=zoom*(framing+d.pullback*(Math.max(32,30/camera.aspect)-framing));
        const direction=new THREE.Vector3(Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch),Math.cos(pitch)*Math.cos(yaw));
        if(state.cameraMode==='follow'){
          center.copy(d.ship.position).multiplyScalar(.77);
          direction.set(-.74,.32,.58).normalize();
        }
        camera.position.copy(center).addScaledVector(direction,dist);
        camera.lookAt(center);
        d.track.visible=!threeCtx.detail;
        if(autoCamera()&&threeCtx.detail)dockShot(d,threeCtx.live);
        // Keep the horizon behind the local vehicle models when orbiting the camera.
        d.earth.position.set(camera.position.x,camera.position.y-150,camera.position.z);
        d.clouds.position.copy(d.earth.position);d.air.position.copy(d.earth.position);
        d.clouds.rotation.y=state.simTime*.00115;
        d.sky.position.copy(camera.position);
        threeCtx.renderer.render(d.scene,camera);
        updateProjectedLabels();
      }

      // Canvas fallback for environments without a WebGL context.
      function paintDockCanvas(ctx,project){
        const d=threeCtx.dock;
        if(d.track.visible)for(const line of d.track.children){
          const points=line.geometry.attributes.position;
          ctx.strokeStyle=line.material.color.getStyle();
          ctx.setLineDash(line.material.isLineDashedMaterial?[5,4]:[]);
          ctx.beginPath();
          for(let i=0;i<points.count;i++){
            const [x,y]=project(new THREE.Vector3().fromBufferAttribute(points,i).multiplyScalar(d.track.scale.x));
            ctx[i?'lineTo':'moveTo'](x,y);
          }
          ctx.stroke();
        }
        ctx.setLineDash([]);
        // The docking rings, cabin and array frames overlap in projection.
        // Resolve visibility per pixel, since sorting whole faces loses thin parts.
        const {width:w,height:h}=ctx.canvas;
        const image=ctx.getImageData(0,0,w,h);
        if(d.depth?.length!==w*h)d.depth=new Float32Array(w*h);
        const depth=d.depth.fill(Infinity);
        function triangle(a,b,c,color){
          const bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1];
          const det=bx*cy-by*cx;
          if(det>=-1e-7)return;
          const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));
          const x1=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],c[0])));
          const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));
          const y1=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],c[1])));
          for(let y=y0;y<=y1;y++){
            const dy=y+.5-a[1];
            for(let x=x0;x<=x1;x++){
              const dx=x+.5-a[0];
              const u=(dx*cy-dy*cx)/det,v=(dy*bx-dx*by)/det;
              if(u<0||v<0||u+v>1)continue;
              const z=a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]),i=y*w+x;
              if(z>=depth[i]||z< -1||z>1)continue;
              depth[i]=z;
              image.data[4*i]=color>>16;
              image.data[4*i+1]=(color>>8)&255;
              image.data[4*i+2]=color&255;
            }
          }
        }
        for(const body of [d.station,d.ship]){
          body.updateMatrixWorld(true);
          body.traverse(m=>{
            if(!m.isMesh)return;
            const {index,attributes}=m.geometry;
            const pts=Array.from({length:attributes.position.count},(_,i)=>project(new THREE.Vector3().fromBufferAttribute(attributes.position,i).applyMatrix4(m.matrixWorld)));
            const color=m.material.map?0x285698:m.material.color.getHex();
            for(let k=0;k<index.count;k+=3){
              triangle(pts[index.getX(k)],pts[index.getX(k+1)],pts[index.getX(k+2)],color);
            }
          });
        }
        ctx.putImageData(image,0,0);
      }

      // In the close-up, translate each sample to the Moon's position at
      // encounter. The axes remain inertial, so both curves use the same frame.
      function missionLine(group,points,color,dash=0){
        const material=dash?new THREE.LineDashedMaterial({color,dashSize:dash,gapSize:dash*.6,toneMapped:false}):
          new THREE.LineBasicMaterial({color,toneMapped:false});
        const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),material);
        if(dash)line.computeLineDistances();
        group.add(line);
        return line;
      }
      // Local coordinates keep the markers and camera independent of Earth radii.
      function createDeepView(){
        const scene=new THREE.Scene(),tracks=new THREE.Group();
        const sun=new THREE.DirectionalLight(0xffedcd,3);
        sun.position.set(-5,4,2);
        const craft=threeCtx.satGroup.clone();
        craft.visible=true;craft.children.at(-1).visible=false;
        const rock=new THREE.Mesh(new THREE.IcosahedronGeometry(1,6),threeCtx.moonMesh.material.clone());
        const vertices=rock.geometry.attributes.position;
        for(let i=0;i<vertices.count;i++){
          const p=new THREE.Vector3().fromBufferAttribute(vertices,i);
          p.multiplyScalar(.96+.04*Math.sin(8*p.x+3*p.z)*Math.cos(7*p.y));
          vertices.setXYZ(i,p.x,p.y,p.z);
        }
        rock.geometry.computeVertexNormals();
        rock.material.color.setHex(0xe6c9b4);rock.material.flatShading=true;
        scene.add(threeCtx.sky.children[0].clone(),threeCtx.sky.children[1].clone(),sun,
          new THREE.HemisphereLight(0xddeeff,0x406090,.65),tracks,craft,rock);
        return {scene,tracks,craft,rock};
      }
      function drawDeep(sc,r){
        const d=threeCtx.deep??=createDeepView(),l1=sc.type==='l1';
        clearGroup(d.tracks);
        d.rock.visible=!l1;
        d.unit=l1?Math.max(10000,Math.hypot(r.final.x,r.final.y)):600;
        d.rock.scale.setScalar(l1?1:sc.radius/d.unit);
        const pos=d.pos=({x,y})=>new THREE.Vector3(x/d.unit,0,-y/d.unit);
        const mark=(p,color,text,dy)=>{
          const m=new THREE.Mesh(new THREE.SphereGeometry(.012,16,12),new THREE.MeshBasicMaterial({color,toneMapped:false}));
          m.position.copy(p);d.tracks.add(m);
          threeCtx.projectedLabels.push({pos:p,text,color:'#e2f3ff',border:'#46647e',dy});
        };
        dom.legendTargetItem.lastChild.textContent=l1?'标称轨道':'目标高度';
        $('legendBar').children[0].lastChild.textContent='规划轨迹';
        const circle=Array.from({length:241},(_,i)=>{
          const a=TWO_PI*i/240,rad=sc.radius+sc.targetAlt;
          return pos(l1?l1Model.orbit(a):{x:rad*Math.cos(a),y:rad*Math.sin(a)});
        });
        missionLine(d.tracks,circle,0x57f6c1,l1 ? .03 : .012);
        if(l1){
          mark(new THREE.Vector3(),0xffe299,'日地 L1',22);
          missionLine(d.tracks,[pos(r.final),pos(r.final.nominal)],0xff937c,.012);
          mark(pos(r.final),0x85cfff,'第 30 天',-26);
        }else{
          threeCtx.projectedLabels.push({pos:new THREE.Vector3(),text:'小行星',color:'#ffdead',border:'#935c40',dy:30});
          if(r.photo){
            missionLine(d.tracks,[pos(r.photo),new THREE.Vector3()],0xffb786,.009);
            mark(pos(r.photo),0xffb786,'拍摄',-26);
          }
        }
        function plot(result,color,dash){
          const points=Array.from({length:181},(_,i)=>pos(result.stateAt(result.endTime*i/180)));
          missionLine(d.tracks,points,color,dash);
        }
        plot(r,0x59c5ff,0);
        if(state.showReference)plot(sc.refResult,0xffdb68,.016);
        for(const b of r.resolvedBurns)mark(pos(r.stateAt(b.time)),0xffb447,'B1',-28);
        updateSatellite3D();
      }
      function renderDeep(){
        const {deep:d,live:s,camYaw,camPitch,camDist,camera}=threeCtx;
        const follow=state.cameraMode==='follow',l1=state.scenario.type==='l1';
        const p=d.pos(s),center=new THREE.Vector3();
        let dist=camDist;
        if(follow){center.copy(p);dist*=.48}
        else if(autoCamera()&&!l1&&state.simStatus!=='planning'){
          // Keep the encounter and the camera exposure in the same frame.
          dist*=.16+.84*Math.min(1,p.length());
          center.copy(p).multiplyScalar(.4*(1-Math.min(1,p.length())));
        }
        const dir=new THREE.Vector3(Math.sin(camYaw)*Math.cos(camPitch),Math.sin(camPitch),Math.cos(camYaw)*Math.cos(camPitch));
        pointCamera(center,dir.multiplyScalar(dist),new THREE.Vector3(0,1,0),0,42);
        // Keep event markers small during the automatic close-up.
        for(const marker of d.tracks.children)if(marker.isMesh)marker.scale.setScalar(Math.min(1,dist*.23));
        d.craft.position.copy(p);
        d.craft.scale.setScalar(follow ? .55 : dist*.23);
        d.craft.up.set(0,1,0);
        if(l1)d.craft.lookAt(-3,0,p.z);
        else d.craft.lookAt(0,0,0);
        threeCtx.renderer.render(d.scene,camera);
        updateProjectedLabels();
      }
      function paintDeep(ctx,project,dot){
        const d=threeCtx.deep,p=new THREE.Vector3();
        for(const obj of d.tracks.children){
          const color=obj.material.color.getStyle();
          if(!obj.isLine){dot(project(obj.position),3,color);continue}
          const a=obj.geometry.attributes.position;
          ctx.beginPath();ctx.strokeStyle=color;ctx.setLineDash(obj.material.isLineDashedMaterial?[5,4]:[]);
          for(let i=0;i<a.count;i++){
            const [x,y,z]=project(p.fromBufferAttribute(a,i));
            if(Math.abs(z)<=1)ctx.lineTo(x,y);else ctx.moveTo(x,y);
          }
          ctx.stroke();ctx.setLineDash([]);
        }
        if(d.rock.visible){
          const radius=d.rock.scale.x*ctx.canvas.height/(2*threeCtx.camera.position.length()*Math.tan(21*DEG2RAD));
          dot(project(d.rock.position),Math.max(3,radius),'#c8af99');
        }
        const craft=project(d.craft.position);
        dot(craft,6,'#5bc8ff');dot(craft,3,'#fff');
      }

      // =========================================================================
      // 6A. PHOTOREALISTIC 3D SOLAR SYSTEM PLANET & MOON ENGINE (24 BODIES)
      // =========================================================================
      const PLANET_SUN_DIR = new THREE.Vector3(-0.62, 0.34, 0.71).normalize();
      const planetTexCache = new Map();
      const planetImgCache = new Map();
      const ringTexCache = new Map();

      function getPlanetTextureUrl(id) {
        const key = id && PLANET_TEXTURES[id] ? id : 'earth';
        return PLANET_TEXTURES[key] || EARTH_DAY_TEXTURE_URL;
      }

      function getPlanetTexture(id) {
        if (planetTexCache.has(id)) return planetTexCache.get(id);
        const tex = new THREE.TextureLoader().load(getPlanetTextureUrl(id), () => { threeCtx.dirty = true; });
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        if (threeCtx.renderer) tex.anisotropy = Math.min(8, threeCtx.renderer.capabilities.getMaxAnisotropy());
        planetTexCache.set(id, tex);
        return tex;
      }

      function getPlanetImage(id) {
        if (planetImgCache.has(id)) return planetImgCache.get(id);
        const img = new Image();
        img.onload = () => { threeCtx.dirty = true; };
        img.src = getPlanetTextureUrl(id);
        planetImgCache.set(id, img);
        return img;
      }

      function createRingTexture(style) {
        if (ringTexCache.has(style)) return ringTexCache.get(style);
        const W = 1024, H = 4;
        const c = document.createElement('canvas');
        c.width = W; c.height = H;
        const g = c.getContext('2d');
        const img = g.createImageData(W, H);
        const rng = mulberry32(style === 'saturn' ? 7711 : style === 'uranus' ? 7722 : 7733);
        const fine = new Float32Array(W);
        for (let i = 0; i < W; i++) fine[i] = rng();
        for (let x = 0; x < W; x++) {
          const u = x / (W - 1);
          const n1 = Math.sin(u * 290) * 0.5 + 0.5;
          const n2 = Math.sin(u * 780 + 1.3) * 0.5 + 0.5;
          const n3 = fine[x];
          let r = 220, gr = 205, b = 175, a = 0;
          if (style === 'saturn') {
            // u=0 -> 1.24R (C-ring inner), u=1 -> 2.27R (A-ring outer)
            const rad = 1.24 + u * (2.27 - 1.24);
            if (rad < 1.525) {
              // Translucent smoky C-ring
              const t = (rad - 1.24) / (1.525 - 1.24);
              r = 165 + t * 28; gr = 152 + t * 24; b = 136 + t * 18;
              a = (0.14 + 0.24 * t) * (0.72 + 0.28 * n1) * (0.85 + 0.15 * n3);
              if (Math.abs(rad - 1.45) < 0.008) a *= 0.25; // Colombo / Maxwell gap
            } else if (rad < 1.95) {
              // Dense luminous creamy-gold B-ring with rich ringlets
              const t = (rad - 1.525) / (1.95 - 1.525);
              const wave = 0.78 + 0.14 * n1 + 0.08 * n2;
              r = (224 + 22 * Math.sin(t * 7)) * wave;
              gr = (206 + 18 * Math.sin(t * 7)) * wave;
              b = (170 + 14 * Math.sin(t * 5)) * wave;
              a = Math.min(0.98, (0.72 + 0.24 * Math.sin(t * Math.PI * 0.85)) * (0.82 + 0.18 * n2));
            } else if (rad < 2.025) {
              // Iconic Cassini Division dark gap with faint Huygens ringlet
              r = 138; gr = 132; b = 124;
              a = Math.abs(rad - 1.965) < 0.006 ? 0.22 : 0.05;
            } else if (rad < 2.255) {
              // Silvery-beige A-ring with sharp Encke Gap at 2.215R
              const t = (rad - 2.025) / (2.255 - 2.025);
              const wave = 0.85 + 0.10 * n1 + 0.05 * n2;
              r = (208 - 10 * t) * wave; gr = (196 - 10 * t) * wave; b = (176 - 8 * t) * wave;
              a = (0.58 + 0.14 * Math.sin(t * 4)) * (0.84 + 0.16 * n3);
              if (Math.abs(rad - 2.215) < 0.007) a = 0.03; // Encke Gap
              if (Math.abs(rad - 2.248) < 0.0025) a = 0.04; // Keeler Gap
            } else {
              // Outer tenuous F-ring wisp
              r = 215; gr = 204; b = 186;
              a = Math.abs(rad - 2.266) < 0.003 ? 0.36 : 0.0;
            }
          } else if (style === 'uranus') {
            // Sharp dark icy-slate narrow Uranian rings (6,5,4,alpha,beta,eta,gamma,delta,epsilon)
            const peaks = [0.06, 0.14, 0.25, 0.36, 0.48, 0.62, 0.74, 0.94];
            let band = 0.03;
            for (let k = 0; k < peaks.length; k++) {
              const w = k === peaks.length - 1 ? 0.022 : 0.008;
              band = Math.max(band, Math.exp(-Math.pow((u - peaks[k]) / w, 2)) * (k === peaks.length - 1 ? 0.82 : 0.42));
            }
            r = 165; gr = 205; b = 224; a = band * (0.82 + 0.18 * n1);
          } else {
            // Ethereal gossamer/dusty ring (Jupiter / Neptune)
            r = style === 'faint' ? 195 : 175; gr = 188; b = 178;
            const env = Math.sin(u * Math.PI);
            a = Math.pow(env, 1.4) * (0.35 + 0.35 * n1) * 0.42;
          }
          for (let y = 0; y < H; y++) {
            const idx = (y * W + x) * 4;
            img.data[idx] = Math.min(255, Math.max(0, Math.round(r)));
            img.data[idx + 1] = Math.min(255, Math.max(0, Math.round(gr)));
            img.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
            img.data[idx + 3] = Math.min(255, Math.max(0, Math.round(a * 255)));
          }
        }
        g.putImageData(img, 0, 0);
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        ringTexCache.set(style, tex);
        return tex;
      }

      function createPlanetaryMaterial(body, mapTex, ringTex, sunDir, parentInfo = null, isBackground = false) {
        if (body.shaderType === 'earth') {
          return new THREE.ShaderMaterial({
            uniforms: { uDayMap: { value: mapTex }, uSunDir: { value: sunDir.clone() } },
            vertexShader: `
              varying vec2 vUv; varying vec3 vNormalWorld; varying vec3 vPosWorld;
              void main() {
                vUv = uv;
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vPosWorld = wp.xyz;
                vNormalWorld = normalize(mat3(modelMatrix) * normal);
                gl_Position = projectionMatrix * viewMatrix * wp;
              }`,
            fragmentShader: `
              uniform sampler2D uDayMap; uniform vec3 uSunDir;
              varying vec2 vUv; varying vec3 vNormalWorld; varying vec3 vPosWorld;
              float hash21(vec2 p) { p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
              void main() {
                vec3 N = normalize(vNormalWorld); vec3 V = normalize(cameraPosition - vPosWorld); vec3 L = normalize(uSunDir);
                vec3 dayCol = texture2D(uDayMap, vUv).rgb;
                float ndotl = dot(N, L);
                float dayFactor = smoothstep(-0.14, 0.18, ndotl);
                float oceanMask = smoothstep(0.015, 0.12, dayCol.b - max(dayCol.r, dayCol.g) * 0.90);
                float diff = pow(max(ndotl, 0.0), 0.68);
                vec3 H = normalize(L + V);
                float spec = pow(max(dot(N, H), 0.0), 90.0) * oceanMask * 0.18 * smoothstep(0.0, 0.25, ndotl);
                float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
                vec3 limbHaze = vec3(0.36, 0.82, 1.51) * fresnel * (0.93 * dayFactor + 0.12);
                float terminator = exp(-ndotl * ndotl * 56.25);
                vec3 twilight = mix(vec3(.03,.08,.16), vec3(1.,.37,.08), fresnel) * terminator * .45;
                float landMask = (1.0 - oceanMask) * smoothstep(0.08, 0.22, vUv.y) * (1.0 - smoothstep(0.72, 0.92, vUv.y));
                vec2 cityUV = vUv * vec2(1900., 950.);
                float density = .65 * hash21(floor(cityUV / 38.)) + .35 * hash21(floor(cityUV / 9.));
                float cityLight = landMask * smoothstep(.45, .84, density) * smoothstep(.72, .97, hash21(floor(cityUV)));
                cityLight *= .25 + 1.55 * exp(-8. * dot(fract(cityUV) - .5, fract(cityUV) - .5));
                vec3 nightCol = dayCol * vec3(0.028, 0.064, 0.148) + vec3(0.004, 0.014, 0.043) + vec3(1.0, 0.69, 0.31) * cityLight * .84;
                vec3 litDay = (dayCol * vec3(0.72, 0.91, 1.06) + vec3(0.005, 0.068, 0.16)) * (0.12 + 1.02 * diff) + vec3(1.0, 0.96, 0.88) * spec;
                gl_FragColor = vec4(mix(nightCol, litDay, dayFactor) + limbHaze + twilight, 1.0);
              }`
          });
        }
        const bumpMap = { rocky: 1.95, volcanic: 1.55, icy: 1.45, atm: body.id === 'mars' ? 1.55 : body.id === 'pluto' ? 1.35 : 0.32, gas: 0.28 };
        const diffPowMap = { gas: 0.56, atm: 0.68, icy: 0.78, rocky: 0.86, volcanic: 0.82 };
        const specStr = body.shaderType === 'icy' ? 0.14 : body.id === 'mars' ? 0.04 : 0.0;
        const atmC = body.atmColor || [0.5, 0.7, 1.0];
        const topC = body.hazeTopColor || atmC;
        const pCol = parentInfo ? new THREE.Color(parentInfo.accent) : new THREE.Color(0x000000);
        const pDir = parentInfo ? new THREE.Vector3(...parentInfo.dir).normalize() : new THREE.Vector3(0, 1, 0);
        const dummyRing = ringTex || createRingTexture('faint');
        return new THREE.ShaderMaterial({
          uniforms: {
            uMap: { value: mapTex },
            uRingMap: { value: dummyRing },
            uHasRingShadow: { value: (!isBackground && body.ring && body.ring.opacity > 0.35) ? 1.0 : 0.0 },
            uRingInner: { value: body.ring ? body.ring.innerR : 1.5 },
            uRingOuter: { value: body.ring ? body.ring.outerR : 2.0 },
            uRingOp: { value: body.ring ? body.ring.opacity : 0.0 },
            uSunDir: { value: sunDir.clone() },
            uBump: { value: bumpMap[body.shaderType] ?? 1.2 },
            uDiffPow: { value: diffPowMap[body.shaderType] ?? 0.78 },
            uSpec: { value: specStr },
            uAtmColor: { value: new THREE.Vector3(...atmC) },
            uAtmStrength: { value: body.atmStrength || 0.0 },
            uTopColor: { value: new THREE.Vector3(...topC) },
            uHasTopHaze: { value: body.hazeTopColor ? 1.0 : 0.0 },
            uVolcanic: { value: body.shaderType === 'volcanic' ? 1.0 : 0.0 },
            uParentDir: { value: pDir },
            uParentColor: { value: new THREE.Vector3(pCol.r, pCol.g, pCol.b) },
            uParentStrength: { value: parentInfo ? 0.13 : 0.0 }
          },
          vertexShader: `
            varying vec2 vUv;
            varying vec3 vNormalWorld;
            varying vec3 vTangentWorld;
            varying vec3 vBitangentWorld;
            varying vec3 vPosWorld;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vPosWorld = wp.xyz;
              vec3 nLoc = normalize(normal);
              vec3 tLoc = normalize(vec3(-position.z, 0.0, position.x + 1e-5));
              vec3 bLoc = normalize(cross(nLoc, tLoc));
              mat3 m3 = mat3(modelMatrix);
              vNormalWorld = normalize(m3 * nLoc);
              vTangentWorld = normalize(m3 * tLoc);
              vBitangentWorld = normalize(m3 * bLoc);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }`,
          fragmentShader: `
            uniform sampler2D uMap;
            uniform sampler2D uRingMap;
            uniform float uHasRingShadow, uRingInner, uRingOuter, uRingOp;
            uniform vec3 uSunDir;
            uniform float uBump, uDiffPow, uSpec;
            uniform vec3 uAtmColor, uTopColor;
            uniform float uAtmStrength, uHasTopHaze, uVolcanic;
            uniform vec3 uParentDir, uParentColor;
            uniform float uParentStrength;
            varying vec2 vUv;
            varying vec3 vNormalWorld, vTangentWorld, vBitangentWorld, vPosWorld;
            void main() {
              vec3 albedo = texture2D(uMap, vUv).rgb;
              vec3 L = normalize(uSunDir);
              vec3 V = normalize(cameraPosition - vPosWorld);
              vec3 Ngeom = normalize(vNormalWorld);

              // Analytical tangent-space micro-relief bump perturbation (100% WebGL1/2 compatible)
              vec2 texel = vec2(1.0 / 1024.0, 1.0 / 512.0);
              float hL = dot(texture2D(uMap, vUv - vec2(texel.x, 0.0)).rgb, vec3(0.299, 0.587, 0.114));
              float hR = dot(texture2D(uMap, vUv + vec2(texel.x, 0.0)).rgb, vec3(0.299, 0.587, 0.114));
              float hD = dot(texture2D(uMap, vUv - vec2(0.0, texel.y)).rgb, vec3(0.299, 0.587, 0.114));
              float hU = dot(texture2D(uMap, vUv + vec2(0.0, texel.y)).rgb, vec3(0.299, 0.587, 0.114));
              vec3 Tw = normalize(vTangentWorld);
              vec3 Bw = normalize(vBitangentWorld);
              float poleFade = smoothstep(0.04, 0.16, 0.5 - abs(vUv.y - 0.5));
              vec3 N = normalize(Ngeom + ((hL - hR) * Tw + (hD - hU) * Bw) * uBump * poleFade);

              // Real-time analytical ring shadow cast onto Saturn / Uranus globe
              float ringShadow = 1.0;
              if (uHasRingShadow > 0.5 && abs(L.y) > 0.01) {
                float tHit = -vPosWorld.y / L.y;
                if (tHit > 0.0) {
                  vec3 hit = vPosWorld + L * tHit;
                  float rHit = length(hit.xz);
                  if (rHit >= uRingInner && rHit <= uRingOuter) {
                    float ru = (rHit - uRingInner) / (uRingOuter - uRingInner);
                    float ra = texture2D(uRingMap, vec2(ru, 0.5)).a * uRingOp;
                    ringShadow = 1.0 - ra * 0.78;
                  }
                }
              }

              float ndotlGeom = dot(Ngeom, L);
              float ndotl = dot(N, L);
              float dayMask = smoothstep(-0.10, 0.16, ndotlGeom);
              // Self-shadowing guard along terminator so bumped craters don't glow on night side
              float diff = pow(max(ndotl, 0.0), uDiffPow) * smoothstep(-0.14, 0.08, ndotlGeom) * ringShadow;
              vec3 H = normalize(L + V);
              float spec = pow(max(dot(N, H), 0.0), 32.0) * uSpec * smoothstep(0.0, 0.25, ndotlGeom) * ringShadow;

              // Atmospheric limb Rayleigh scattering & twilight terminator tint
              float fresnel = pow(1.0 - max(dot(Ngeom, V), 0.0), 2.9);
              vec3 limb = uAtmColor * fresnel * uAtmStrength * (0.72 * dayMask + 0.06);
              if (uHasTopHaze > 0.5) {
                // Titan detached blue upper atmospheric haze layer at extreme limb
                float rimBlue = pow(1.0 - max(dot(Ngeom, V), 0.0), 6.5);
                limb += uTopColor * rimBlue * 0.85 * (0.65 * dayMask + 0.10);
              }
              float termBand = exp(-ndotlGeom * ndotlGeom * 42.0) * uAtmStrength;
              vec3 twilight = uAtmColor * vec3(1.15, 0.72, 0.45) * termBand * 0.22 * (0.35 + 0.65 * fresnel);

              // Subtle parent-planet shine illuminating moons' night hemisphere
              float pBounce = max(dot(Ngeom, normalize(uParentDir)), 0.0) * uParentStrength * (1.0 - dayMask * 0.7);
              vec3 ambient = albedo * (0.048 + pBounce * uParentColor);

              // Io active volcanic lava calderas glowing faintly on the night side!
              vec3 lava = vec3(0.0);
              if (uVolcanic > 0.5) {
                float lum = dot(albedo, vec3(0.299, 0.587, 0.114));
                float caldera = smoothstep(0.20, 0.08, lum);
                lava = vec3(1.0, 0.34, 0.06) * caldera * (1.0 - dayMask * 0.85) * 0.88;
              }

              vec3 col = ambient + albedo * (1.12 * diff) + vec3(1.0, 0.98, 0.94) * spec + limb + twilight + lava;
              gl_FragColor = vec4(col, 1.0);
            }`
        });
      }

      function createPlanetaryRingMesh(body, ringTex, sunDir) {
        const { innerR, outerR, opacity } = body.ring;
        const geo = new THREE.RingGeometry(innerR, outerR, 192, 4);
        const pos = geo.attributes.position, uv = geo.attributes.uv;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i);
          const r = Math.hypot(x, y);
          uv.setXY(i, (r - innerR) / (outerR - innerR), 0.5);
        }
        geo.rotateX(-Math.PI / 2);
        const mat = new THREE.ShaderMaterial({
          uniforms: {
            uRingMap: { value: ringTex },
            uSunDir: { value: sunDir.clone() },
            uOpacity: { value: opacity }
          },
          transparent: true, depthWrite: false, side: THREE.DoubleSide,
          vertexShader: `
            varying vec2 vUv; varying vec3 vRelPos; varying vec3 vPosWorld;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vPosWorld = wp.xyz;
              float sc = max(1e-4, length(modelMatrix[0].xyz));
              vRelPos = (wp.xyz - modelMatrix[3].xyz) / sc;
              gl_Position = projectionMatrix * viewMatrix * wp;
            }`,
          fragmentShader: `
            uniform sampler2D uRingMap; uniform vec3 uSunDir; uniform float uOpacity;
            varying vec2 vUv; varying vec3 vRelPos; varying vec3 vPosWorld;
            void main() {
              vec4 tex = texture2D(uRingMap, vUv);
              float alpha = tex.a * uOpacity;
              if (alpha < 0.01) discard;
              // Analytical ray-sphere shadow cast by the planet (unit sphere at host center) onto rings!
              vec3 L = normalize(uSunDir);
              float b = dot(vRelPos, L);
              float shadow = 1.0;
              if (b < 0.0) {
                float d = length(vRelPos - L * b);
                shadow = smoothstep(0.985, 1.02, d);
              }
              vec3 V = normalize(cameraPosition - vPosWorld);
              float phase = 0.82 + 0.24 * pow(max(0.0, dot(V, -L)), 2.0) + 0.14 * max(0.0, dot(V, L));
              vec3 lit = tex.rgb * phase * (0.09 + 0.96 * shadow);
              gl_FragColor = vec4(lit, alpha);
            }`
        });
        return new THREE.Mesh(geo, mat);
      }

      function createPlanetaryAtmoMesh(body, sunDir) {
        if (!body.atmStrength || body.atmStrength < 0.15) return null;
        const c = body.hazeTopColor || body.atmColor || [0.4, 0.75, 1.0];
        const scale = body.id === 'titan' ? 1.135 : body.id === 'venus' ? 1.115 : 1.095;
        return new THREE.Mesh(
          new THREE.SphereGeometry(scale, 96, 64),
          new THREE.ShaderMaterial({
            uniforms: {
              uSunDir: { value: sunDir.clone() },
              uColor: { value: new THREE.Vector3(...c) },
              uStrength: { value: body.atmStrength },
              uScale: { value: scale }
            },
            transparent: true, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false,
            vertexShader: `
              varying vec3 vObserver; varying vec3 vNormalWorld; varying vec3 vPosWorld;
              void main() {
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vObserver = cameraPosition - modelMatrix[3].xyz;
                vPosWorld = wp.xyz;
                vNormalWorld = normalize(mat3(modelMatrix) * normal);
                gl_Position = projectionMatrix * viewMatrix * wp;
              }`,
            fragmentShader: `
              uniform vec3 uSunDir, uColor; uniform float uStrength, uScale;
              varying vec3 vObserver, vNormalWorld, vPosWorld;
              void main() {
                vec3 n = normalize(vNormalWorld), v = normalize(cameraPosition - vPosWorld);
                if (dot(vObserver, v) <= 0.0) discard;
                vec3 tangent = n - v * dot(n, v);
                float height = max(0.0, length(tangent) * uScale - 1.0);
                float day = smoothstep(-0.32, 0.52, dot(normalize(tangent), normalize(uSunDir)));
                vec3 air = uColor * exp(-height * 42.0) + mix(uColor, vec3(1.0), 0.45) * exp(-height * 190.0) * 0.55;
                float edge = 1.0 - smoothstep(0.055, uScale - 1.0, height);
                gl_FragColor = vec4(air * uStrength, (0.09 + day * 0.78) * edge);
              }`
          })
        );
      }

      function createBodyAssembly(body, sunDir, isBackground = false) {
        const group = new THREE.Group();
        const segW = isBackground ? 64 : 112, segH = isBackground ? 40 : 72;
        const geo = new THREE.SphereGeometry(1.0, segW, segH);
        if (body.irregular && !isBackground) {
          // Authentic triaxial irregular shape for Phobos (13.0 x 11.4 x 9.1 km ratio!)
          const p = geo.attributes.position;
          for (let i = 0; i < p.count; i++) {
            let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
            const lump = 1 + 0.038 * Math.sin(3.4 * x + 1.9 * z) * Math.cos(3.1 * y) - 0.028 * Math.cos(5.2 * z - 2.1 * x);
            p.setXYZ(i, x * 1.14 * lump, y * 0.84 * lump, z * 1.02 * lump);
          }
          geo.computeVertexNormals();
        }
        const mapTex = getPlanetTexture(body.id);
        const ringTex = body.ring ? createRingTexture(body.ring.style) : null;
        const parentInfo = (!isBackground && body.parentSky) ? {
          accent: SOLAR_BODIES[body.parentSky.id]?.accent || '#88aacc',
          dir: body.parentSky.dir
        } : null;
        const mat = createPlanetaryMaterial(body, mapTex, ringTex, sunDir, parentInfo, isBackground);
        const sphere = new THREE.Mesh(geo, mat);
        group.add(sphere);

        let clouds = null;
        if (body.clouds && !isBackground) {
          const cloudTex = threeCtx.cloudMesh?.material?.uniforms?.uCloudMap?.value || createRealisticCloudTexture();
          const cTint = body.id === 'venus' ? new THREE.Vector3(0.98, 0.88, 0.62) : new THREE.Vector3(1.0, 0.99, 0.97);
          const cOp = body.id === 'venus' ? 0.34 : 0.86;
          clouds = new THREE.Mesh(new THREE.SphereGeometry(1.006, 96, 64), new THREE.ShaderMaterial({
            uniforms: { uCloudMap: { value: cloudTex }, uSunDir: { value: sunDir.clone() }, uTint: { value: cTint }, uOp: { value: cOp } },
            transparent: true, depthWrite: false,
            vertexShader: `varying vec2 vUv; varying vec3 vNormalWorld; void main() { vUv = uv; vNormalWorld = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
            fragmentShader: `uniform sampler2D uCloudMap; uniform vec3 uSunDir, uTint; uniform float uOp; varying vec2 vUv; varying vec3 vNormalWorld; void main() { vec4 c = texture2D(uCloudMap, vUv); float light = 0.08 + 0.92 * smoothstep(-0.18, 0.28, dot(normalize(vNormalWorld), normalize(uSunDir))); gl_FragColor = vec4(mix(uTint * 0.26, uTint, light), c.a * uOp * light); }`
          }));
          group.add(clouds);
        }

        const atmo = createPlanetaryAtmoMesh(body, sunDir);
        if (atmo) group.add(atmo);

        let ringMesh = null;
        if (body.ring) {
          ringMesh = createPlanetaryRingMesh(body, ringTex, sunDir);
          group.add(ringMesh);
        }

        // Enceladus south polar cryovolcanic ice plumes (soft volumetric feathered jets)
        let plumes = null;
        if (body.plumes && !isBackground) {
          plumes = new THREE.Group();
          const glow = createSunGlowTexture();
          const plumeMat = new THREE.ShaderMaterial({
            transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
            uniforms: { uColor: { value: new THREE.Vector3(0.76, 0.93, 1.0) } },
            vertexShader: `varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
            fragmentShader: `uniform vec3 uColor; varying vec2 vUv; varying vec3 vN, vV;
              void main() {
                float t = 1.0 - vUv.y;
                float axial = smoothstep(0.0, 0.14, t) * pow(1.0 - t, 2.1);
                float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
                float streak = 0.65 + 0.35 * sin(vUv.x * 37.699 + t * 5.0);
                float a = axial * edge * streak * 0.42;
                gl_FragColor = vec4(uColor, a);
              }`
          });
          for (let j = 0; j < 5; j++) {
            const a = j * 1.256 + 0.35;
            const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.21, 0.56, 20, 1, true), plumeMat);
            cone.rotation.x = Math.sin(a) * 0.18;
            cone.rotation.z = Math.cos(a) * 0.18;
            cone.position.set(Math.cos(a) * 0.11, -1.24, Math.sin(a) * 0.11);
            plumes.add(cone);
          }
          const mist = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xaee6ff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false }));
          mist.position.set(0, -1.12, 0); mist.scale.set(0.88, 0.62, 1);
          plumes.add(mist);
          group.add(plumes);
        }

        return { group, sphere, clouds, atmo, ringMesh, plumes };
      }

      function createPlanetaryView() {
        const scene = new THREE.Scene();
        const sky = new THREE.Group();
        sky.add(threeCtx.sky.children[0].clone(), threeCtx.sky.children[1].clone());
        // Sun glow & subtle flare aligned with PLANET_SUN_DIR
        const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: createSunGlowTexture(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
        sunSprite.position.copy(PLANET_SUN_DIR).multiplyScalar(55);
        sunSprite.scale.set(10, 10, 1);
        sky.add(sunSprite);
        scene.add(sky);

        const sunLight = new THREE.DirectionalLight(0xfff1dc, 2.55);
        sunLight.position.copy(PLANET_SUN_DIR).multiplyScalar(45);
        const rimLight = new THREE.DirectionalLight(0x7ac4ff, 0.82);
        rimLight.position.copy(PLANET_SUN_DIR).negate().add(new THREE.Vector3(0, 0.28, -0.35));
        scene.add(sunLight, rimLight, new THREE.AmbientLight(0xc2d8ff, 0.24));

        const bodyHost = new THREE.Group();
        const parentHost = new THREE.Group();
        const tracks = new THREE.Group();
        const { satGroup: craft, plumeGroup: plume } = createRealisticSpacecraft();
        craft.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(craft);
        const sph = new THREE.Sphere();
        box.getBoundingSphere(sph);
        craft.userData.boundRadius = Number.isFinite(sph.radius) && sph.radius > 0.05 ? sph.radius : 0.2;
        scene.add(parentHost, bodyHost, tracks, craft);

        const arrowLen = 0.24;
        const rArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), arrowLen, 0xfb7185, 0.052, 0.028);
        const tArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, -1), new THREE.Vector3(), arrowLen, 0x22d3ee, 0.052, 0.028);
        const nArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), arrowLen, 0xa78bfa, 0.052, 0.028);
        scene.add(rArrow, tArrow, nArrow);

        return {
          scene, sky, sunLight, sunSprite, bodyHost, parentHost, tracks, craft, plume,
          rtnArrows: { R: rArrow, T: tArrow, N: nArrow },
          bodyId: null, assembly: null, parentAssembly: null, sunDir: PLANET_SUN_DIR.clone()
        };
      }

      function syncPlanetaryBody(body) {
        const p = threeCtx.planetary ??= createPlanetaryView();
        if (p.bodyId === body.id) return p;
        while (p.bodyHost.children.length) disposeGroupDeep(p.bodyHost.children[0]);
        while (p.parentHost.children.length) disposeGroupDeep(p.parentHost.children[0]);
        p.bodyId = body.id;

        // Slight solar elevation adjustment for Uranus so polar-lit bands shine vividly
        const sunDir = body.id === 'uranus'
          ? new THREE.Vector3(-0.52, 0.54, 0.66).normalize()
          : PLANET_SUN_DIR.clone();
        p.sunDir.copy(sunDir);
        p.sunLight.position.copy(sunDir).multiplyScalar(45);
        p.sunSprite.position.copy(sunDir).multiplyScalar(55);

        p.assembly = createBodyAssembly(body, sunDir, false);
        p.bodyHost.add(p.assembly.group);

        // If this is a moon, place its majestic parent planet in the sky!
        p.parentAssembly = null;
        if (body.parentSky && SOLAR_BODIES[body.parentSky.id]) {
          const parentBody = SOLAR_BODIES[body.parentSky.id];
          const pAsm = createBodyAssembly(parentBody, sunDir, true);
          pAsm.group.scale.setScalar(body.parentSky.scale);
          // Give background ringed Saturn / Uranus an artistic tilt so its rings show in full glory!
          if (parentBody.id === 'saturn') pAsm.group.rotation.set(0.36, 0.4, 0.24);
          else if (parentBody.id === 'uranus') pAsm.group.rotation.set(0.25, 0.3, 1.35);
          else pAsm.group.rotation.set(0.18, 0.5, 0.14);
          pAsm.group.position.set(...body.parentSky.dir).normalize().multiplyScalar(body.parentSky.dist);
          p.parentHost.add(pAsm.group);
          p.parentAssembly = pAsm;
        }
        return p;
      }

      function planetToThree(v, body) {
        const invR = 1 / body.radius;
        return new THREE.Vector3(v[0] * invR, v[2] * invR, -v[1] * invR);
      }

      function drawPlanetary(sc, r) {
        const body = sc.body;
        const p = syncPlanetaryBody(body);
        clearGroup(p.tracks);
        threeCtx.projectedLabels = [];
        const pt = v => planetToThree(v, body);
        const label = (pos, text, color, dy) => threeCtx.projectedLabels.push({ pos, text, color, dy, border: color + '80' });

        $('legendBar').children[0].lastChild.textContent = '规划轨道';
        dom.legendTargetItem.lastChild.textContent = sc.isCircular ? '目标圆轨' : '目标捕获轨';
        $('legendBar').children[2].lastChild.textContent = '点火点';

        // 1. Target Capture Orbit (emerald dashed)
        const rpTgt = body.radius + sc.targetHp;
        const raTgt = body.radius + sc.targetHa;
        const aTgt = (rpTgt + raTgt) * 0.5;
        const vTgt = Math.sqrt(body.mu * (2 / rpTgt - 1 / aTgt));
        const tgtPts = Array.from({ length: 181 }, (_, i) =>
          pt(propagateTwoBody3D([rpTgt, 0, 0], [0, vTgt, 0], sc.targetPeriod * i / 180, body.mu).r)
        );
        missionLine(p.tracks, tgtPts, 0x50ffca, Math.max(0.08, rpTgt / body.radius * 0.045));
        if (sc.isCircular) {
          const rIn = (body.radius + sc.targetHp - sc.tolHp) / body.radius;
          const rOut = (body.radius + sc.targetHp + sc.tolHp) / body.radius;
          const band = new THREE.RingGeometry(Math.max(1.01, rIn), rOut, 128);
          band.rotateX(-Math.PI / 2);
          p.tracks.add(new THREE.Mesh(band, new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })));
        }

        // 2. Hazard Boundary Ring (Atmosphere or Ring Outer Margin)
        if (sc.hazard.alt > 0) {
          const rHaz = sc.hazard.radius / body.radius;
          const hazPts = Array.from({ length: 129 }, (_, i) => {
            const a = TWO_PI * i / 128;
            return new THREE.Vector3(rHaz * Math.cos(a), 0.002, -rHaz * Math.sin(a));
          });
          missionLine(p.tracks, hazPts, 0xf43f5e, Math.max(0.06, rHaz * 0.03));
          label(new THREE.Vector3(-rHaz, 0, 0), sc.hazard.kind === 'ring' ? '主环外缘' : `大气界限 ${Math.round(sc.hazard.alt)}km`, '#fda4af', 22);
        }

        // 3. Optional Expert Reference Trajectory
        const plotResult = (resObj, color, dash) => {
          const pts = [];
          for (const seg of resObj.segments) {
            const dt = seg.t1 - seg.t0;
            const n = seg.phase === 'orbit' ? 160 : 96;
            for (let i = 0; i <= n; i++) {
              pts.push(pt(propagateTwoBody3D(seg.r0, seg.v0, dt * i / n, body.mu).r));
            }
          }
          if (pts.length > 1) missionLine(p.tracks, pts, color, dash);
        };
        if (state.showReference && sc.refResult) plotResult(sc.refResult, 0xffdf65, 0.14);
        plotResult(r, r.crashed ? 0xff6b7d : 0x59c5ff, 0);

        // 4. Burn Node Markers (B1 TCM & B2 OI)
        const dotScale = Math.max(0.06, Math.min(0.22, (sc.rStart / body.radius) * 0.011));
        r.resolvedBurns.forEach((rb, i) => {
          const pos = pt(rb.r);
          const isSel = rb.id === state.selectedBurnId;
          const dot = new THREE.Mesh(
            new THREE.SphereGeometry(isSel ? dotScale * 1.25 : dotScale, 16, 12),
            new THREE.MeshBasicMaterial({ color: 0xffb44a, toneMapped: false })
          );
          dot.userData.burn = true;
          dot.position.copy(pos);
          p.tracks.add(dot);
          label(pos, i ? `B2 ${body.code}捕获制动` : 'B1 途中修正', '#ffd287', -26);
        });
        if (r.crashed && r.hazardEvent) {
          const hp = pt(r.hazardEvent.r);
          const m = new THREE.Mesh(new THREE.SphereGeometry(dotScale * 1.1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff4d6d, toneMapped: false }));
          m.position.copy(hp); p.tracks.add(m);
          label(hp, r.status, '#ff8899', -26);
        }
        label(new THREE.Vector3(0, 0, 0), body.name, '#e2f3ff', 28);
        updatePlanetaryCraft();
      }

      function updatePlanetaryCraft() {
        if (!isPlanetary() || !state.simResult || !threeCtx.planetary) return;
        const sc = state.scenario, res = state.simResult, body = sc.body;
        const p = threeCtx.planetary;
        const live = res.stateAt(state.simTime);
        threeCtx.live = live;
        threeCtx.frame = live;
        const pos = planetToThree(live.r, body);
        p.craft.position.copy(pos);
        p.craft.visible = true;

        const shot = currentShot();
        const dist = threeCtx.camera ? threeCtx.camera.position.distanceTo(pos) : 6;
        let cScale = Math.max(0.32, Math.min(3.8, dist * 0.14));
        if (state.cameraMode === 'follow') cScale = 0.72;
        if (shot) cScale = shot.kind === 'planet_orbit' ? Math.max(0.32, Math.min(2.2, dist * 0.14)) : 0.62;
        p.craft.scale.setScalar(cScale);

        const rDir = eciDirToThree(live.rtn.R);
        const vDir = eciDirToThree(live.v);
        const fireDur = b => Math.max(20, Math.min(360, sc.approachTime * 0.045));
        const active = res.resolvedBurns.findLast(b => b.dvMagMs > 0.001 && live.t >= b.time && live.t - b.time < fireDur(b));
        const burn = active || shot?.burn;
        if (burn?.dvMagMs > 0.001) vDir.copy(eciDirToThree(burn.deltaV));
        p.craft.up.copy(Math.abs(rDir.dot(vDir)) > 0.99 ? eciDirToThree(live.rtn.N) : rDir);
        p.craft.lookAt(pos.clone().add(vDir));

        p.plume.visible = !!active && state.simStatus !== 'planning' && state.simStatus !== 'finished';
        if (p.plume.visible) {
          const age = (live.t - active.time) / fireDur(active);
          const gain = 1 - easeShot((age - 0.5) / 0.5);
          p.plume.scale.set(gain, gain, gain * (0.93 + 0.065 * Math.sin(live.t * 1.7)));
        }

        const showAxes = !$('axisKey').hidden;
        p.rtnArrows.R.position.copy(pos); p.rtnArrows.R.setDirection(rDir);
        p.rtnArrows.T.position.copy(pos); p.rtnArrows.T.setDirection(eciDirToThree(live.rtn.T));
        p.rtnArrows.N.position.copy(pos); p.rtnArrows.N.setDirection(eciDirToThree(live.rtn.N));
        for (const a of Object.values(p.rtnArrows)) { a.visible = showAxes; a.scale.setScalar(cScale); }
        for (const node of p.tracks.children) if (node.userData.burn) node.visible = node.position.distanceTo(pos) > 0.09 * cScale;
      }

      function planetaryShot(shot) {
        const p = threeCtx.planetary, sc = state.scenario, body = sc.body;
        const { kind, start, stop, burn } = shot;
        const u = easeShot((state.simTime - start) / Math.max(1e-5, stop - start));
        const aspect = threeCtx.camera.aspect;
        const live = threeCtx.live;
        const pos = p.craft.position.clone();
        const R = eciDirToThree(live.rtn.R), T = eciDirToThree(live.rtn.T), N = eciDirToThree(live.rtn.N);
        const offset = new THREE.Vector3();
        if (kind === 'planet_orbit') {
          const rOrbit = Math.max(1.5, (body.radius + sc.targetHp) / body.radius);
          const rCap = Math.min(rOrbit * 3.8, (body.radius + sc.targetHa) / body.radius);
          const dist = Math.max(3.6, rCap * 2.1) * Math.max(1, 1.15 / aspect);
          const yaw = -0.55 + 0.95 * u;
          const pitch = 0.42 + 0.25 * u;
          offset.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist);
          pointCamera(new THREE.Vector3(), offset, new THREE.Vector3(0, 1, 0), -0.08 + 0.08 * u, 40);
        } else {
          // Dramatic over-the-spacecraft burn / approach framing with the textured planet looming ahead!
          const reverse = (burn?.dvT || 0) < 0;
          const cScale = 0.62;
          p.craft.scale.setScalar(cScale);
          const pDist = Math.max(1.05, pos.length());
          const horizon = Math.acos(Math.min(1, 1 / pDist));
          const pitch = Math.max(0.14, horizon - 0.12 + 0.08 * u);
          const az = (reverse ? -1 : 1) * (kind === 'planet_brake' ? 0.52 + 0.55 * u : 0.78 + 0.46 * u);
          offset.copy(T).multiplyScalar(-Math.cos(az)).addScaledVector(N, -Math.sin(az));
          offset.multiplyScalar(Math.cos(pitch)).addScaledVector(R, Math.sin(pitch));
          const fovDeg = 36;
          const desiredDist = (kind === 'planet_brake' ? 0.58 + 0.16 * u : 0.68 + 0.16 * u) * cScale;
          const safe = computeSafeShotDistance({
            craftRadius: p.craft.userData.boundRadius || 0.2,
            cScale,
            posLen: pDist,
            fovDeg,
            aspect,
            desiredDist,
            offsetFactor: kind === 'planet_brake' ? 0.42 : 0.34
          });
          offset.setLength(safe.dist);
          const toBody = pos.clone().negate().normalize();
          const center = pos.clone().addScaledVector(toBody, safe.offsetLimit);
          pointCamera(center, offset, R, (reverse ? -1 : 1) * (-0.18 + 0.22 * u), fovDeg);
        }
      }

      function renderPlanetary(lerpK) {
        const p = threeCtx.planetary;
        if (!p || !state.scenario) return;
        const sc = state.scenario, body = sc.body;
        // Spin planet smoothly around its axis
        const rotRate = TWO_PI / (Math.max(6, Math.abs(body.rotHours)) * 3600) * (body.rotHours < 0 ? -1 : 1);
        if (p.assembly?.sphere) p.assembly.sphere.rotation.y = -2.2 + state.simTime * rotRate;
        if (p.assembly?.clouds) p.assembly.clouds.rotation.y = state.simTime * rotRate * 1.16;
        if (p.parentAssembly?.sphere) p.parentAssembly.sphere.rotation.y = -1.6 + state.simTime * 0.00004;

        const shot = currentShot();
        const detail = !!shot || state.cameraMode === 'follow';
        threeCtx.detail = detail;
        dom.viewport3d.classList.toggle('detail', detail);
        p.tracks.visible = !detail;

        if (shot) {
          planetaryShot(shot);
        } else if (state.cameraMode === 'follow' && threeCtx.live) {
          const pos = p.craft.position;
          const rDir = eciDirToThree(threeCtx.live.rtn.R);
          const chase = rDir.clone().multiplyScalar(0.42)
            .addScaledVector(eciDirToThree(threeCtx.live.rtn.T), -0.74)
            .addScaledVector(eciDirToThree(threeCtx.live.rtn.N), -0.36);
          pointCamera(pos, chase.multiplyScalar(threeCtx.camDist * p.craft.scale.x), rDir, 0, 42);
        } else {
          const center = new THREE.Vector3();
          threeCtx.lookTarget.lerp(center, lerpK);
          const cosP = Math.cos(threeCtx.camPitch);
          const arc = autoCamera() && state.simStatus !== 'planning' ? 0.18 * Math.sin(TWO_PI * state.simTime / Math.max(1, playbackEnd())) : 0;
          const yaw = threeCtx.camYaw + arc;
          threeCtx.camera.position.set(
            threeCtx.camDist * cosP * Math.sin(yaw),
            threeCtx.camDist * Math.sin(threeCtx.camPitch),
            threeCtx.camDist * cosP * Math.cos(yaw)
          ).add(threeCtx.lookTarget);
          threeCtx.camera.lookAt(threeCtx.lookTarget);
        }
        p.sky.position.copy(threeCtx.camera.position);
        updatePlanetaryCraft();
        threeCtx.renderer.render(p.scene, threeCtx.camera);
        updateProjectedLabels();
      }

      function paintPlanetaryCanvas(ctx, project, dot) {
        const p = threeCtx.planetary, sc = state.scenario;
        if (!p || !sc) return;
        const body = sc.body, w = ctx.canvas.width, h = ctx.canvas.height;
        const cam = threeCtx.camera;
        const center = project(new THREE.Vector3());
        const camDist = cam.position.length();
        const radius = h / (2 * Math.tan(cam.fov * DEG2RAD / 2) * Math.sqrt(Math.max(0.08, camDist * camDist - 1)));
        const [cx, cy] = center;

        // Draw parent planet in sky if moon
        if (p.parentAssembly) {
          const pp = project(p.parentAssembly.group.position);
          if (Math.abs(pp[2]) <= 1) {
            const pDist = cam.position.distanceTo(p.parentAssembly.group.position);
            const pr = Math.max(6, h * body.parentSky.scale / (2 * Math.tan(cam.fov * DEG2RAD / 2) * Math.max(1, pDist)));
            dot(pp, pr, SOLAR_BODIES[body.parentSky.id]?.accent || '#88aacc');
          }
        }
        // Draw main planet/moon with its photorealistic image!
        const img = getPlanetImage(body.id);
        ctx.save();
        if (body.atmColor) {
          ctx.shadowColor = `rgb(${body.atmColor.map(v => Math.round(v * 255)).join(',')})`;
          ctx.shadowBlur = Math.min(28, radius * 0.25);
        }
        dot(center, radius, body.accent || '#64748b');
        ctx.shadowBlur = 0; ctx.clip();
        if (img.naturalWidth) {
          const dx = radius * 4 * ((threeCtx.camYaw / TWO_PI + 0.5) % 1);
          for (let k = -1; k <= 1; k++) ctx.drawImage(img, cx + dx + (4 * k - 2) * radius, cy - radius, 4 * radius, 2 * radius);
        }
        const shade = ctx.createRadialGradient(cx - 0.5 * radius, cy - 0.4 * radius, 0, cx - 0.5 * radius, cy - 0.4 * radius, radius * 1.62);
        shade.addColorStop(0, 'rgba(255,255,255,0.08)');
        shade.addColorStop(0.78, 'rgba(2,8,20,0.88)');
        shade.addColorStop(1, 'rgba(6,14,28,0.96)');
        ctx.fillStyle = shade; ctx.fillRect(cx - radius - 2, cy - radius - 2, radius * 2 + 4, radius * 2 + 4);
        ctx.restore();

        // Draw rings if ringed planet
        if (body.ring) {
          ctx.save();
          ctx.strokeStyle = body.ring.style === 'saturn' ? 'rgba(229,198,135,0.68)' : 'rgba(125,226,232,0.42)';
          ctx.lineWidth = Math.max(2, radius * (body.ring.outerR - body.ring.innerR) * 0.45);
          const rMid = radius * (body.ring.innerR + body.ring.outerR) * 0.5;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rMid, Math.max(2, rMid * Math.abs(Math.sin(threeCtx.camPitch))), 0, 0, TWO_PI);
          ctx.stroke();
          ctx.restore();
        }
        // Draw orbital tracks & burn markers
        const v3 = new THREE.Vector3();
        if (!threeCtx.detail) for (const obj of p.tracks.children) {
          if (!obj.visible) continue;
          if (!obj.isLine) {
            if (obj.geometry?.type === 'SphereGeometry') dot(project(obj.position), 4, obj.material.color.getStyle());
            continue;
          }
          const a = obj.geometry.attributes.position;
          ctx.beginPath(); ctx.strokeStyle = obj.material.color.getStyle(); ctx.lineWidth = 1.6;
          ctx.setLineDash(obj.material.isLineDashedMaterial ? [5, 4] : []);
          let pen = false;
          for (let i = 0; i < a.count; i++) {
            const pt2 = project(v3.fromBufferAttribute(a, i));
            if (Math.abs(pt2[2]) > 1) { pen = false; continue; }
            ctx[pen ? 'lineTo' : 'moveTo'](pt2[0], pt2[1]); pen = true;
          }
          ctx.stroke(); ctx.setLineDash([]);
        }
        const craft = project(p.craft.position);
        dot(craft, 6, '#5bc8ff'); dot(craft, 3, '#fff');
      }

      function drawPhasing(sc,res){
        const g=threeCtx.dynamicGroup,geo=isGeo(),scale=geo?5:1;
        const marker=(size,color,label)=>{
          const mesh=new THREE.Mesh(new THREE.SphereGeometry(size*scale,20,12),
            new THREE.MeshBasicMaterial({color,toneMapped:false}));
          g.add(mesh);
          if(label)threeCtx.projectedLabels.push({pos:mesh.position,text:label,color:'#afffe6',border:'#417f81',dy:23,marker:mesh});
          return mesh;
        };
        const points=(v,period)=>Array.from({length:241},(_,i)=>
          eciToThree(propagateTwoBody3D([sc.radius,0,0],v,period*i/240).r));
        const draw=(r,color,dash)=>missionLine(g,points(r.stateAt(0).v,r.orbit.period),color,dash);
        missionLine(g,points([0,Math.sqrt(MU/sc.radius),0],sc.period),0x57f6c1,.045*scale);
        draw(res,0x4fc3ff,0);
        if(state.showReference)draw(sc.refResult,0xffcf64,.025*scale);
        marker(.017,0xffb340).position.copy(eciToThree([sc.radius,0,0]));
        if(geo){
          threeCtx.geoTarget=marker(.024,0x59efbc,(sc.startLon+sc.shift)+'° E');
          threeCtx.geoRay=missionLine(g,[new THREE.Vector3(),eciToThree([sc.radius,0,0])],0x60eacc,.16);
        }else{
          threeCtx.fleet=Array.from({length:sc.count},(_,i)=>marker(.023,0x70ffda,'S'+(i+1)));
        }
        updateSatellite3D();
      }
      function positionPhasing(sc,s){
        if(isGeo()){
          const theta=TWO_PI*s.t/sc.period+sc.shift*DEG2RAD;
          threeCtx.geoTarget.position.copy(eciToThree([sc.radius*Math.cos(theta),sc.radius*Math.sin(theta),0]));
          threeCtx.geoRay.rotation.y=theta;
        }else{
          threeCtx.fleet.forEach((m,i)=>{
            m.visible=i<s.positions.length;
            if(m.visible)m.position.copy(eciToThree(s.positions[i]));
          });
        }
      }

      // The local lunar scene uses metres scaled by 1/20 for the shared camera.
      function createMoonSite(){
        const scene=new THREE.Scene(),lander=new THREE.Group(),tracks=new THREE.Group();
        const site=new THREE.Group();
        site.scale.setScalar(.05);scene.add(site);
        site.add(lander,tracks);
        const rand=mulberry32(723);
        const sun=new THREE.DirectionalLight(0xffeed8,3.6);
        sun.position.set(-8,4,5);
        scene.add(sun,new THREE.HemisphereLight(0xb0c8ec,0x85808c,1.1));
        const positions=[];
        for(let i=0;i<2400;i++){
          const a=rand()*TWO_PI,z=rand(),r=Math.sqrt(1-z*z);
          positions.push(165*Math.cos(a)*r,165*z,165*Math.sin(a)*r);
        }
        const space=new THREE.BufferGeometry();
        space.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
        scene.add(new THREE.Points(space,new THREE.PointsMaterial({color:0x93a9c7,size:.24})));
        const ground=new THREE.PlaneGeometry(4800,4800,240,240);
        ground.rotateX(-Math.PI/2);
        const points=ground.attributes.position,noise=makeNoise2D(81);
        for(let i=0;i<points.count;i++){
          const x=points.getX(i),z=points.getZ(i);
          const h=105*noise(x/360,z/360)+28*noise(x/100,z/100)+rand()*6-25;
          points.setY(i,h*easeShot((Math.abs(z)-60)/500));
        }
        ground.computeVertexNormals();
        const stone=new THREE.MeshStandardMaterial({map:createMoonTexture(),color:0x868894,roughness:1});
        stone.map.wrapS=stone.map.wrapT=THREE.RepeatWrapping;
        stone.map.repeat.set(4,4);
        site.add(new THREE.Mesh(ground,stone));
        const rock=new THREE.DodecahedronGeometry(1);
        const rocks=new THREE.InstancedMesh(rock,new THREE.MeshStandardMaterial({color:0x62646b,flatShading:true}),800);
        const transform=new THREE.Object3D();
        for(let i=0;i<800;i++){
          const r=.2+rand()**3*4;
          transform.position.set(rand()*1000-500,0,(rand()<.5?-1:1)*(5+rand()*128));
          transform.rotation.set(rand(),rand(),rand());transform.scale.set(r,r*.6,r*.8);transform.updateMatrix();
          rocks.setMatrixAt(i,transform.matrix);
        }
        site.add(rocks);
        const target=new THREE.Mesh(new THREE.RingGeometry(.90,1,96),new THREE.MeshBasicMaterial({color:0x5fffd7,side:THREE.DoubleSide,toneMapped:false}));
        target.rotation.x=-Math.PI/2;
        site.add(target);
        const shadow=new THREE.Mesh(new THREE.CircleGeometry(1,32),new THREE.MeshBasicMaterial({transparent:true,color:0x020306}));
        shadow.rotation.x=-Math.PI/2;site.add(shadow);
        const gold=new THREE.MeshStandardMaterial({color:0xffb649,metalness:.35,roughness:.47,flatShading:true});
        const white=new THREE.MeshStandardMaterial({color:0xe9f2ff,roughness:.4});
        const dark=new THREE.MeshStandardMaterial({color:0x192838,metalness:.4});
        function cylinder(material,top,bottom,h,x,y,z,segments=12){
          const part=new THREE.Mesh(new THREE.CylinderGeometry(top,bottom,h,segments),material);
          part.position.set(x,y,z);lander.add(part);return part;
        }
        cylinder(gold,1.35,1.48,1.25,0,2,0,8);
        cylinder(white,.8,1.24,1,0,3.1,0,8);
        cylinder(dark,.87,.98,.28,0,3.38,0,8);
        cylinder(white,.7,.78,.13,0,3.66,0);
        cylinder(dark,.28,.62,.85,0,1.02,0);
        for(let i=0;i<4;i++){
          const a=(i+.5)*Math.PI/2,x=Math.cos(a),z=Math.sin(a);
          const leg=cylinder(white,.08,.1,2.75,x*1.83,1.27,z*1.83);
          leg.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(-1.3*x,2.42,-1.3*z).normalize());
          cylinder(gold,.22,.38,.15,x*2.48,.075,z*2.48);
          cylinder(white,.27,.27,.91,x*1.44,2.1,z*1.44);
        }
        const flame=cylinder(new THREE.MeshBasicMaterial({color:0x8cdcff,transparent:true,opacity:.8,toneMapped:false}),.44,.04,1,0,0,0);
        return {scene,tracks,lander,target,flame,shadow};
      }
      function drawDescent(sc,r){
        const d=threeCtx.site??=createMoonSite();
        clearGroup(d.tracks);
        d.target.position.set(sc.targetX,.08,0);
        d.target.scale.setScalar(sc.radius);
        const plot=(result,color,dash)=>missionLine(d.tracks,Array.from({length:141},(_,i)=>{
          const s=result.stateAt(i*result.endTime/140);
          return new THREE.Vector3(s.x,s.h+.12,0);
        }),color,dash);
        plot(r,0x52c4ff,0);
        if(state.showReference)plot(sc.refResult,0xffd571,6);
        updateSatellite3D();
      }
      function renderDescent(){
        const {live:s,site:d,camera,camYaw,camPitch,camDist}=threeCtx;
        const follow=state.cameraMode==='follow',automatic=autoCamera()&&state.simStatus!=='planning';
        const dist=(follow?14:Math.max(15,s.h*(camera.aspect<1.3?2.55:2.16)+13))*Math.max(1,.95/camera.aspect)*(follow?camDist/.72:camDist/3.83);
        const scale=Math.max(1,dist*.032);
        d.lander.scale.setScalar(scale);
        d.lander.position.set(s.x,s.h,0);
        d.flame.visible=s.up>0&&s.h>0;
        d.flame.scale.y=Math.min(1.35*s.up,s.h/scale+.55);
        d.flame.position.y=.61-d.flame.scale.y/2;
        d.shadow.position.set(s.x+s.h*.78,.06,-s.h*.45);
        d.shadow.scale.set(3*scale,1.65*scale,1);
        d.shadow.material.opacity=.74/(1+s.h/35);
        const pitch=follow ? .28 : Math.max(.06,camPitch);
        const yaw=camYaw+(automatic ? .38*Math.sin(s.t*.11) : 0);
        const center=new THREE.Vector3(s.x,follow?s.h+1.4:s.h*.54+1.5*scale,0).multiplyScalar(.05);
        const dir=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
        pointCamera(center,dir.multiplyScalar(dist*.05),new THREE.Vector3(0,1,0),0,42);
        threeCtx.renderer.render(d.scene,camera);
        if(dom.labelsOverlay.childElementCount){dom.labelsOverlay.childElementCount=0;threeCtx.labelHTML='';if(callbacks.onLabels)callbacks.onLabels([])}
      }
      function paintDescent(ctx,project){
        const d=threeCtx.site,s=threeCtx.live;
        const xy=(x,h)=>project(new THREE.Vector3(x*.05,h*.05,0));
        const floor=xy(s.x,0)[1];
        ctx.fillStyle='#676b74';ctx.fillRect(0,floor,ctx.canvas.width,ctx.canvas.height);
        for(const line of d.tracks.children){
          const p=line.geometry.attributes.position;
          ctx.beginPath();ctx.strokeStyle=line.material.color.getStyle();
          for(let i=0;i<p.count;i++)ctx.lineTo(...xy(p.getX(i),p.getY(i)).slice(0,2));
          ctx.stroke();
        }
        const [tx,ty]=xy(state.scenario.targetX,0);
        ctx.strokeStyle='#6dffda';ctx.beginPath();ctx.ellipse(tx,ty,18,5,0,0,TWO_PI);ctx.stroke();
        const [x,y]=xy(s.x,s.h);
        ctx.fillStyle='#ffbd51';ctx.fillRect(x-12,y-18,24,11);ctx.fillStyle='#d8e9ff';ctx.fillRect(x-8,y-27,16,9);
        ctx.strokeStyle='#fff';ctx.beginPath();ctx.moveTo(x-17,y);ctx.lineTo(x,y-17);ctx.lineTo(x+17,y);ctx.stroke();
        if(d.flame.visible){ctx.fillStyle='#5cd9ff';ctx.fillRect(x-2,y-7,4,16)}
      }

      function lunarPosition(s) {
        if(!state.moonView)return eciToThree(s.r);
        return eciToThree(v3Sub(s.r,moonAt(state.scenario,s.t).r)).add(threeCtx.moonMesh.position);
      }

      function drawLunarOrbits(sc,res) {
        const detail=state.moonView;
        const moon=threeCtx.moonMesh.position;
        moon.copy(eciToThree(moonAt(sc,detail?res.encounter.t:state.simTime).r));
        const line=(points,color,dashed=false)=>missionLine(threeCtx.dynamicGroup,points,color,dashed?(detail ? .018 : .8):0);
        const label=(pos,text,color,dy)=>threeCtx.projectedLabels.push({pos,text,color,dy,border:color+'80'});
        if(detail){
          const radius=(MOON_R+sc.lunarAlt)/RE;
          if(res.freeReturn)label(lunarPosition(res.encounter),res.arrived?'近月飞越':res.status,'#82f4db',-25);
          else line(Array.from({length:257},(_,i)=>{
            const a=i*TWO_PI/256;
            return new THREE.Vector3(radius*Math.cos(a),0,-radius*Math.sin(a)).add(moon);
          }),0x50ffca,true);
        }else{
          line(Array.from({length:241},(_,i)=>eciToThree(moonAt(sc,res.endTime*i/240).r)),0x50ffca,true);
          label(new THREE.Vector3(),'地球','#93c5fd',32);
          label(moon,'月球','#86efcc',26);
        }
        line(res.path.map(lunarPosition),res.crashed?0xff7588:0x59c5ff);
        if(state.showReference)line(sc.refResult.path.map(lunarPosition),0xffdf65,true);
        res.resolvedBurns.forEach((b,i)=>{
          if(detail&&!i)return;
          const pos=lunarPosition({t:b.time,r:b.r});
          const dot=new THREE.Mesh(new THREE.SphereGeometry(detail ? .009:.43,16,12),new THREE.MeshBasicMaterial({color:0xffb44a,toneMapped:false}));
          dot.userData.burn=true;
          dot.position.copy(pos);
          threeCtx.dynamicGroup.add(dot);
          label(pos,i?'B2 近月制动':'B1 转移注入','#ffd287',-28);
        });
        if(res.crashed)label(lunarPosition(res.path.at(-1)),res.status,'#ff8899',-28);
        updateSatellite3D();
      }

      function rebuild3DOrbits() {
        if (!threeCtx.dynamicGroup || !state.scenario || !state.simResult) return;
        $('scale').title=isPlanetary()?'切换进近全景与近心特写':isLunar()?'切换地心全景与月心轨迹':'切换示意高度和真实比例，计算结果不变';
        $('scale').textContent=isPlanetary()?(state.planetCloseView?'返回进近全景':'近心特写'):isLunar()?(state.moonView?'返回地月全景':'近月特写'):exaggerated?'高度示意 ×'+heightFactor():'真实比例 ×1';
        $('scale').disabled=(isLunar()&&!state.simResult.arrived&&!state.simResult.crashed);
        if($('scale').disabled)$('scale').textContent='未接近月球';
        clearGroup(threeCtx.dynamicGroup);
        threeCtx.projectedLabels = [];

        const sc = state.scenario;
        const res = state.simResult;
        const g = threeCtx.dynamicGroup;

        $('legendBar').children[2].lastChild.textContent=isReturn()?'再入段':'点火点';
        dom.legendTargetItem.lastChild.textContent=lunarOverview()?'月球路径':'目标轨道';
        threeCtx.moonMesh.scale.setScalar(lunarOverview()?2.5:1);
        if(isReturn())threeCtx.capsule??=createReturnVehicle();
        if(threeCtx.capsule)threeCtx.capsule.root.visible=isReturn();
        threeCtx.satGroup.visible=!isReturn();
        $('legendBar').children[0].lastChild.textContent=isLanding()?'下降轨迹':'规划轨道';
        if(isPlanetary())return drawPlanetary(sc,res);
        if(isLanding()){
          dom.legendTargetItem.lastChild.textContent='着陆区';
          return drawDescent(sc,res);
        }
        if(isDeep())return drawDeep(sc,res);
        if(isGeo())dom.legendTargetItem.lastChild.textContent='目标经度';
        if(sc.type==='freeReturn'&&state.moonView)dom.legendTargetItem.lastChild.textContent='近月点';
        if(isDock())return rebuildDockScene();
        if(isLunar())return drawLunarOrbits(sc,res);
        threeCtx.moonMesh.position.set(-13.5,4.2,-16);

        if(isPhasing())return drawPhasing(sc,res);
        if(isReturn())return drawReturnOrbits(sc,res);

        // 1. Scenario-specific target visuals
        if (sc.type === 'transfer') {
          const rIn = displayRadius(sc.targetAltKm - sc.tolKm);
          const rOut = displayRadius(sc.targetAltKm + sc.tolKm);
          const rMid = displayRadius(sc.targetAltKm);
          const ringGeo = new THREE.RingGeometry(rIn, rOut, 128);
          ringGeo.rotateX(-Math.PI / 2);
          g.add(new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false })));
          const midPts = [];
          for (let i = 0; i <= 128; i++) { const th = (i / 128) * TWO_PI; midPts.push(new THREE.Vector3(rMid * Math.cos(th), 0.001, -rMid * Math.sin(th))); }
          const midLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(midPts), new THREE.LineDashedMaterial({ color: 0x50ffca, toneMapped:false,dashSize: 0.055, gapSize: 0.035, transparent: true, opacity: 1 }));
          midLine.computeLineDistances(); g.add(midLine);
        } else if (sc.type === 'plane') {
          // Draw tilted Target Orbital Plane Ring + Line of Nodes
          const tgtSt = elementsToState3D(sc.keepAltKm, sc.keepAltKm, 0, 0, sc.targetIncDeg, sc.targetRaanDeg || 0);
          g.add(buildOrbitLine3D(tgtSt.r, tgtSt.v, 0x10b981, 0.9, false));
          const rBand = displayRadius(sc.keepAltKm);
          // Use the selected leg's pre-burn plane, including after a previous plane change.
          const node=res.timingInfo.find(b=>b.id===state.selectedBurnId)?.ascending;
          if(node){
            const along=k=>eciDirToThree(node).multiplyScalar(rBand*k);
            const nodeLine=new THREE.Line(
              new THREE.BufferGeometry().setFromPoints([along(-1.18),along(1.18)]),
              new THREE.LineDashedMaterial({color:0xa78bfa,dashSize:.04,gapSize:.03,transparent:true,opacity:.85}));
            nodeLine.computeLineDistances();
            g.add(nodeLine);
            for(const [k,text] of [[1.08,'相对升交点 AN'],[-1.08,'相对降交点 DN']]){
              threeCtx.projectedLabels.push({pos:along(k),text,color:'#c4b5fd',border:'rgba(167,139,250,0.6)'});
            }
          }
        } else if (sc.type === 'debris') {
          // Draw Red Debris Orbit + Predicted / Current Closest Approach Markers
          g.add(buildOrbitLine3D(sc.debrisR0, sc.debrisV0, 0xf43f5e, 0.72, true));
          const base = res.entryEvent
            ? computeDebrisProfile(sc.noBurnStateAt, sc.debrisR0, sc.debrisV0, res.endTime)
            : sc.debrisBaseline;
          const curProf = res.debrisProfile;
          const colDeb = propagateTwoBody3D(sc.debrisR0, sc.debrisV0, sc.predictedTcaSec);
          const colPos = eciToThree(colDeb.r);
          const curDeb = propagateTwoBody3D(sc.debrisR0, sc.debrisV0, curProf.tcaSec);
          const curPos = eciToThree(curDeb.r);
          const cmp = base ? compareEncounters(base, curProf) : { old: 0, current: 0 };
          const safeNow = !res.entryEvent && curProf.dcaKm >= sc.safeDistKm;
          const sameSpot = cmp.old === cmp.current && colPos.distanceTo(curPos) < 0.12;
          const warnSphere = new THREE.Mesh(
            new THREE.SphereGeometry(Math.max(0.03, sc.safeDistKm * SCENE_SCALE * 3.5), 20, 16),
            new THREE.MeshBasicMaterial({ color: safeNow ? 0x10b981 : 0xf43f5e, transparent: true, opacity: safeNow ? 0.18 : 0.24, wireframe: true })
          );
          warnSphere.position.copy(curPos);
          g.add(warnSphere);
          if (sameSpot) {
            threeCtx.projectedLabels.push({
              pos: curPos.clone().add(new THREE.Vector3(0, 0.075, 0)),
              text: `最近接近 T+${formatTimeMMSS(curProf.tcaSec)} · ${curProf.dcaKm.toFixed(1)} km`,
              color: safeNow ? '#6ee7b7' : '#fda4af',
              border: safeNow ? 'rgba(16,185,129,0.7)' : 'rgba(244,63,94,0.75)'
            });
          } else {
            threeCtx.projectedLabels.push({
              pos: colPos.clone().add(new THREE.Vector3(0, 0.06, 0)),
              text: `原预警点 T+${formatTimeMMSS(sc.predictedTcaSec)} (${base ? base.dcaKm.toFixed(1) : '0.0'} km)`,
              color: '#cbd5e1',
              border: 'rgba(148,163,184,0.6)'
            });
            threeCtx.projectedLabels.push({
              pos: curPos.clone().add(new THREE.Vector3(0, 0.085, 0)),
              text: `当前最小距离 T+${formatTimeMMSS(curProf.tcaSec)} (${curProf.dcaKm.toFixed(1)} km)`,
              color: safeNow ? '#6ee7b7' : '#fda4af',
              border: safeNow ? 'rgba(16,185,129,0.75)' : 'rgba(244,63,94,0.78)'
            });
          }
        }

        // 2. 120 km Atmosphere Safety / Entry Ring
        const rAtm = displayRadius(ATM_ALT_KM);
        const atmPts = [];
        for (let i = 0; i <= 96; i++) { const th = (i / 96) * TWO_PI; atmPts.push(new THREE.Vector3(rAtm * Math.cos(th), 0.001, -rAtm * Math.sin(th))); }
        const atmLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(atmPts),
          new THREE.LineDashedMaterial({ color: 0xf43f5e, dashSize: 0.03, gapSize: 0.03, transparent: true, opacity: sc.type === 'deorbit' ? 0.85 : 0.42 })
        );
        if(sc.type==='deorbit'){atmLine.computeLineDistances();g.add(atmLine)}else{atmLine.geometry.dispose();atmLine.material.dispose()}

        // Deorbit entry crossing marker
        if (sc.type === 'deorbit' && res.entryEvent) {
          const ePos = eciToThree(res.entryEvent.r);
          const eMesh = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 16), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
          eMesh.position.copy(ePos); g.add(eMesh);
          threeCtx.projectedLabels.push({ pos: ePos.clone().add(new THREE.Vector3(0, 0.06, 0)), text: `穿越120km T+${formatTimeMMSS(res.entryEvent.time)}`, color: '#fdba74', border: 'rgba(249,115,22,0.75)' });
        }

        // 3. Initial Orbit
        const initState = elementsToState3D(sc.initHp, sc.initHa, sc.initNu, sc.initOmega, sc.initIncDeg || 0, sc.initRaanDeg || 0);
        g.add(buildOrbitLine3D(initState.r, initState.v, 0x94a3b8, 0.38, true));

        // 4. Optional Expert Reference Overlay
        if (state.showReference && sc.refResult) {
          sc.refResult.segments.forEach((seg, idx) => {
            if (idx === 0 && seg.t1 - seg.t0 < 1) return;
            g.add(buildOrbitLine3D(seg.r0, seg.v0, 0xfde047, 0.88, true, seg.elements.hp<=ATM_ALT_KM ? seg.t1-seg.t0 : null));
          });
        }

        // 5. Planned Segments
        res.segments.forEach((seg, idx) => {
          const isFinal = idx === res.segments.length - 1;
          if (idx === 0 && seg.t1 - seg.t0 < 1 && res.segments.length > 1) return;
          const color = isFinal ? (res.crashed ? 0xf43f5e : 0x59c5ff) : 0x59c5ff;
          g.add(buildOrbitLine3D(seg.r0, seg.v0, color, isFinal ? 0.98 : 0.45, !isFinal, seg.elements.hp<=ATM_ALT_KM ? seg.t1-seg.t0 : null));
        });

        // 6. Apsis Markers
        const lastSeg = res.segments[res.segments.length - 1];
        if (lastSeg) {
          const el = stateToElements3D(lastSeg.r0, lastSeg.v0);
          if (el.isElliptical && el.e >= 0.002 && el.hp>ATM_ALT_KM) {
            const pPos = eciToThree(v3Scale(el.pHat, el.rp));
            const aPos = eciToThree(v3Scale(el.pHat, -el.ra));
            const mGeo = new THREE.SphereGeometry(0.02, 16, 16);
            const pMesh = new THREE.Mesh(mGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8 })); pMesh.position.copy(pPos);
            const aMesh = new THREE.Mesh(mGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8 })); aMesh.position.copy(aPos);
            g.add(pMesh, aMesh);
            threeCtx.projectedLabels.push({ pos: pPos, text: `P ${el.hp.toFixed(0)} km`, color: '#7dd3fc', border: 'rgba(56,189,248,0.55)' });
            threeCtx.projectedLabels.push({ pos: aPos, text: `A ${el.ha.toFixed(0)} km`, color: '#7dd3fc', border: 'rgba(56,189,248,0.55)' });
          }
        }

        // 7. Burn Node 3D Markers
        res.resolvedBurns.forEach((rb, idx) => {
          const pos = eciToThree(rb.r);
          const isSel = rb.id === state.selectedBurnId;
          const sphere = new THREE.Mesh(new THREE.SphereGeometry(isSel ? 0.021 : 0.016, 16, 16), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
          sphere.position.copy(pos);g.add(sphere);sphere.userData.burn=true;
          if (isSel) {
            const halo = new THREE.Mesh(new THREE.RingGeometry(0.059, 0.068, 24), new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.78 }));
            halo.position.copy(pos); halo.onBeforeRender=()=>halo.quaternion.copy(threeCtx.camera.quaternion); g.add(halo);
          }
          threeCtx.projectedLabels.push({ pos: pos.clone().add(new THREE.Vector3(0, 0.055, 0)), text: `B${idx + 1}`, color: '#fde68a', border: 'rgba(245,158,11,0.65)' });
        });

        updateSatellite3D();
      }

      function updateSatellite3D() {
        threeCtx.dirty=true;
        if (!threeCtx.satGroup || !state.simResult) return;
        const sc = state.scenario;
        const res = state.simResult;
        const live = res.stateAt(state.simTime);
        threeCtx.live=live;
        if(isPlanetary())return updatePlanetaryCraft();
        if(isLanding()||isDeep())return;
        if(isPhasing())positionPhasing(sc,live);
        if(isDock())return positionDockScene(live);
        const shot=currentShot();
        const lunarFollow=isLunar()&&state.cameraMode==='follow'&&moonRelative(sc,live).altitude<10000;
        const nearMoon=lunarFollow||shot?.kind==='brake'||shot?.kind==='moon';
        threeCtx.moonMesh.scale.setScalar(lunarOverview()&&!nearMoon?2.5:1);
        if(lunarOverview())threeCtx.moonMesh.position.copy(eciToThree(moonAt(sc,live.t).r));
        const pos = isLunar()?lunarPosition(live):eciToThree(live.r);
        threeCtx.satGroup.position.copy(pos);
        threeCtx.sunLight.position.copy(pos).addScaledVector(SUN_DIR,.9);
        threeCtx.sunLight.castShadow=!!shot||state.cameraMode==='follow';
        let satScale=isGeo()?5:lunarOverview()?14:state.moonView ? .38:1.1;
        if(state.cameraMode==='follow')satScale=.86;
        if(shot)satScale=.68;
        if(nearMoon)satScale=shot?.kind==='moon' ? .36:.15;
        if(shot?.kind==='pass')satScale=passScale(res);
        for(const node of threeCtx.dynamicGroup.children)if(node.userData.burn)node.visible=node.position.distanceTo(pos)>(isLunar() ? .025*satScale : .045);
        threeCtx.satGroup.scale.setScalar(satScale);
        for(const a of Object.values(threeCtx.rtnArrows))a.scale.setScalar(isLunar()||shot?satScale:1);

        const frame=nearMoon||state.moonView?moonRelative(sc,live):live;
        const rtn=nearMoon||state.moonView?computeRTN3D(frame.r,frame.v):live.rtn;
        threeCtx.frame={...frame,rtn};
        const vDir=eciDirToThree(frame.v),rDir=eciDirToThree(rtn.R);
        const firingTime=b=>isLunar()&&b===state.simResult.resolvedBurns[1]?330:140;
        const active=res.resolvedBurns.findLast(b=>b.dvMagMs>.01&&live.t>=b.time&&live.t-b.time<firingTime(b));
        const burn=active || shot?.burn;
        if(burn?.dvMagMs>0)vDir.copy(eciDirToThree(burn.deltaV));
        threeCtx.satGroup.up.copy(Math.abs(rDir.dot(vDir))>.99?eciDirToThree(rtn.N):rDir);
        threeCtx.satGroup.lookAt(pos.clone().add(vDir));

        threeCtx.rtnArrows.R.position.copy(pos); threeCtx.rtnArrows.R.setDirection(rDir);
        threeCtx.rtnArrows.T.position.copy(pos); threeCtx.rtnArrows.T.setDirection(eciDirToThree(rtn.T));
        threeCtx.rtnArrows.N.position.copy(pos); threeCtx.rtnArrows.N.setDirection(eciDirToThree(rtn.N));

        Object.values(threeCtx.rtnArrows).forEach(a=>a.visible=!$('axisKey').hidden);
        const plume=threeCtx.plumeGroup;
        plume.visible=!!active&&state.simStatus!=='planning'&&state.simStatus!=='finished';
        if(plume.visible){
          const age=(live.t-active.time)/firingTime(active);
          const gain=1-easeShot((age-.52)/.48);
          plume.scale.set(gain,gain,gain*(.93+.065*Math.sin(live.t*1.76)));
        }

        if(isReturn())positionReturn(live,active);

        // Live Space Debris Position
        if (sc.type === 'debris') {
          const debSt = propagateTwoBody3D(sc.debrisR0, sc.debrisV0, state.simTime);
          const debPos = eciToThree(debSt.r);
          threeCtx.debrisMesh.visible = true;
          threeCtx.debrisMesh.position.copy(debPos);
          threeCtx.debrisMesh.rotation.set(live.t*.023,live.t*.031,0);
          threeCtx.debrisMesh.scale.setScalar(shot?.kind==='pass'?satScale*.93:1);
          const relDist = v3Norm(v3Sub(live.r, debSt.r));
          if (relDist < 600) {
            threeCtx.debrisLinkLine.visible = true;
            threeCtx.debrisLinkLine.geometry.setFromPoints([pos, debPos]);
          } else {
            threeCtx.debrisLinkLine.visible = false;
          }
        } else {
          threeCtx.debrisMesh.visible = false;
          threeCtx.debrisLinkLine.visible = false;
        }

        if (!shot && state.cameraMode!=='follow' && !isLunar() && !isPhasing() && state.simTime > 0) {
          const pts = [];
          for (let i = 0; i <= 120; i++) pts.push(eciToThree(res.stateAt((i / 120) * state.simTime).r));
          threeCtx.trailLine.geometry.dispose();
          threeCtx.trailLine.geometry = new THREE.BufferGeometry().setFromPoints(pts);
          threeCtx.trailLine.visible = true;
        } else {
          threeCtx.trailLine.visible = false;
        }
      }

      function updateProjectedLabels() {
        if (!threeCtx.camera || !dom.labelsOverlay) return;
        const w = dom.viewport3d.clientWidth, h = dom.viewport3d.clientHeight;
        if (w <= 0 || h <= 0) return;

        const all = threeCtx.detail?[]:[...threeCtx.projectedLabels].reverse();
        if (!isDock()&&!isDeep()&&state.simResult&&!$('axisKey').hidden) {
          const live = state.simResult.stateAt(state.simTime);
          const pos = isPlanetary() ? threeCtx.planetary.craft.position : threeCtx.satGroup.position;
          const tip = 0.29*(isPlanetary() ? threeCtx.planetary.rtnArrows.R.scale.x : threeCtx.rtnArrows.R.scale.x);
          live.rtn=threeCtx.frame.rtn;
          all.push({ pos: pos.clone().add(eciDirToThree(live.rtn.R).multiplyScalar(tip)), text: 'R', color: '#fb7185', minimal: true });
          all.push({ pos: pos.clone().add(eciDirToThree(live.rtn.T).multiplyScalar(tip)), text: 'T', color: '#22d3ee', minimal: true });
          all.push({ pos: pos.clone().add(eciDirToThree(live.rtn.N).multiplyScalar(tip)), text: 'N', color: '#a78bfa', minimal: true });
        }

        const outLabels = [];
        const used = [];
        for (const item of all) {
          if(item.marker&&!item.marker.visible)continue;
          const p = item.pos.clone().project(threeCtx.camera);
          if (p.z > 1) continue;
          let sx = (p.x * 0.5 + 0.5) * w, sy = (-p.y * 0.5 + 0.5) * h;
          if (sx < -60 || sx > w + 60 || sy < -30 || sy > h + 30) continue;
          const burn=item.text.startsWith('B');
          const extent=item.dy?52:burn?18:item.minimal?9:Math.min(110,item.text.length*4+16);
          if(sx<0||sx>w||sy<0||sy>h||p.z< -1)continue;
          sx=Math.min(w-extent-4,Math.max(extent+4,sx));
          if(item.dy)sy+=item.dy;
          else if(burn)sy-=28;
          else if(item.text.includes('交点'))sy+=28;
          if(used.some(([x,y,r])=>Math.abs(x-sx)<r+extent&&Math.abs(y-sy)<24))sy+=46;
          if(sy<36||sy>h-36)continue;
          used.push([sx,sy,extent]);
          outLabels.push({
            text: item.text,
            x: Math.round(sx),
            y: Math.round(sy),
            color: item.color || '#e2e8f0',
            border: item.border || 'rgba(148,163,184,0.4)',
            minimal: !!item.minimal,
            fire: !!burn
          });
        }
        const sig = outLabels.map(l => l.text + ':' + (l.x >> 1) + ',' + (l.y >> 1)).join('|');
        if (threeCtx.labelHTML !== sig) {
          threeCtx.labelHTML = sig;
          dom.labelsOverlay.childElementCount = outLabels.length;
          if (callbacks.onLabels) callbacks.onLabels(outLabels);
        }
      }

      // Cut points live in simulation seconds, so scrubbing, pausing and replay
      // land on the same frame. Nothing in the shot list mutates the solver.
      function makeShotList(result,lunar,end){
        const shots=[];
        const add=(kind,start,stop,rate,burn=null)=>{
          if(start<end&&stop>0)shots.push({kind,start:Math.max(0,start),stop,rate,burn});
        };
        if(result.planetary){
          const app=Math.max(60,result.approachTime||end*0.45);
          const b1=result.resolvedBurns[0], b2=result.resolvedBurns[1];
          if(b1&&b1.dvMagMs>0.001&&b1.time<end){
            const span=Math.max(40,Math.min(1800,app*0.09));
            add('planet_tcm',b1.time-span*0.4,b1.time+span*1.2,Math.max(10,span/4.5),b1);
          }
          if((result.arrived||result.crashed)&&result.encounter){
            const t=result.encounter.t;
            const span=Math.max(60,Math.min(3600,app*0.18));
            add('planet_brake',t-span,Math.min(t+span*0.65,end+1),Math.max(15,span/5.5),b2||null);
            if(result.orbit?.isElliptical&&!result.crashed){
              add('planet_orbit',t+span*0.65,end+1,Math.max(30,(end-(t+span*0.65))/7.5));
            }
          }
          return shots;
        }
        if(result.isReturn&&result.entryEvent){
          const t=result.entryEvent.time,open=result.openAttempt?.time;
          if(result.landing)add('touch',end-12,end+1,3);
          if(open!=null)add('chute',open-6,open+18,5);
          if(open!=null)add('descent',open+18,end+1,60);
          if(result.peakHeat>1){
            const approach=result.heatTime-95;
            add('plasma',approach,open!=null?open-6:result.peakTime+85,26);
            add('entry',t-85,approach,Math.max(55,(approach-t+85)/5));
          }else add('entry',t-85,t+75,55);
        }else if(result.entryEvent)add('entry',end-480,end+1,120);
        if(result.debrisProfile){
          const t=result.debrisProfile.tcaSec;
          const span=Math.max(14,Math.min(90,result.debrisProfile.dcaKm*.65));
          add('pass',t-span,t+span,span/2.5);
        }
        if(result.freeReturn&&result.arrived){
          const t=result.encounter.t;
          add('moon',t-2400,t+2400,650);
        }
        if(lunar&&(result.resolvedBurns[1]||result.status==='撞月')){
          const t=result.encounter.t;
          add('brake',t-1300,Math.min(t+670,end+1),350,result.resolvedBurns[1]);
          add('moon',t+670,end+1,1100);
        }
        for(const burn of result.resolvedBurns){
          if(burn.dvMagMs<=.01||lunar&&burn===result.resolvedBurns[1]||burn.time>=end)continue;
          add('burn',burn.time-220,burn.time+(burn.time<220?620:410),145,burn);
        }
        if(!shots.some(s=>s.start<900))add('depart',0,620,150);
        // Leave breathing room either side of the optional coast shot.
        for(const segment of result.segments||[]){
          const {elements,t0,t1,r0,v0}=segment;
          if(!elements.isElliptical)continue;
          const dt=elements.e<1e-5?elements.period/2:timeToTrueAnomaly3D(r0,v0,Math.PI);
          const t=t0+dt;
          if(t+540>Math.min(end,t1)||t-t0<1050)continue;
          if(!shots.some(s=>s.start<t+1250&&s.stop>t-1250))add('coast',t-520,t+540,245);
        }
        return shots;
      }

      const autoCamera=()=>state.cameraMode==='auto';
      const easeShot=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
      function currentShot(){
        if(!autoCamera()||isDock()||state.simStatus==='planning'||state.moonView)return null;
        const t=state.simTime;
        return threeCtx.shots.find(s=>s.start<=t&&s.stop>t);
      }
      function directorAdvance(seconds){
        const t=state.simTime;
        const allowSlow=state.directorSlowmo!==false;
        const shotRate=currentShot()?.rate;
        const speed=allowSlow?Math.min(state.playbackSpeed,shotRate??Infinity):state.playbackSpeed;
        const label=(!allowSlow||speed===state.playbackSpeed)
          ?`仿真中 · ${Number(speed.toFixed(1))}×`
          :`特写 · 设定 ${state.playbackSpeed}× → 当前 ${Number(speed.toFixed(1))}×`;
        if(dom.simStateBadge.textContent!==label)dom.simStateBadge.textContent=label;
        // A large time step must not skip a whole shot during high-speed transfers.
        let advance=seconds*speed;
        if(autoCamera()&&!state.moonView)for(const s of threeCtx.shots){
          if(s.start>t)advance=Math.min(advance,s.start-t);
        }
        return advance;
      }

      function pointCamera(center,offset,up,roll,fov){
        const c=threeCtx.camera;
        if(c.fov!==fov){c.fov=fov;c.updateProjectionMatrix()}
        c.position.copy(center).add(offset);
        c.up.copy(up);c.lookAt(center);c.rotateZ(roll);
      }

      // Keep the projected size of the models below the miss distance when
      // possible. At collision scale the centre positions still coincide.
      function passScale(result){
        return THREE.MathUtils.clamp(result.debrisProfile.dcaKm/RE*4,.042,.29);
      }

      function orbitShot(shot){
        const {satGroup:sat,camera,moonMesh:moon,debrisMesh:debris,frame}=threeCtx;
        const {kind,start,stop,burn}=shot;
        const u=easeShot((state.simTime-start)/(stop-start));
        const aspect=camera.aspect;
        const R=eciDirToThree(frame.rtn.R),T=eciDirToThree(frame.rtn.T),N=eciDirToThree(frame.rtn.N);
        const center=sat.position.clone();
        const offset=new THREE.Vector3();
        if(kind==='moon'){
          // Keep the planet fixed in the composition while the vehicle orbits.
          const radius=MOON_R/RE;
          const distance=Math.max(radius*4.45,center.distanceTo(moon.position)*3.65);
          offset.set(-.44+.56*u,1,.44).setLength(distance*Math.max(1,1.23/aspect));
          pointCamera(moon.position,offset,new THREE.Vector3(0,1,0),-.15+.1*u,39);
        }else if(kind==='coast'){
          // Pass ahead of the spacecraft, revealing the day side beyond the limb.
          const radius=Math.max(1,center.length());
          const elevation=Math.acos(1/radius)+.09-.27*u;
          offset.copy(T).multiplyScalar(.83).addScaledVector(N,.55-.86*u).normalize()
            .multiplyScalar(Math.cos(elevation)).addScaledVector(R,Math.sin(elevation));
          offset.setLength((.55-.185*u)*Math.max(1,1.5/aspect));
          pointCamera(center,offset,R,.29-.44*u,33);
        }else if(kind==='pass'){
          center.lerp(debris.position,.5);
          offset.copy(N).addScaledVector(R,.62).addScaledVector(T,-.28+.46*u);
          const separation=sat.position.distanceTo(debris.position);
          offset.setLength(Math.hypot(sat.scale.x*1.38,separation*2.2)*Math.max(1,1.16/aspect));
          pointCamera(center,offset,R,.16-.23*u,38);
        }else{
          const lunar=kind==='brake',reverse=(burn?.dvT||0)<0;
          const scale=sat.scale.x;
          const p=center.distanceTo(lunar?moon.position:new THREE.Vector3());
          const ratio=Math.min(1,(lunar?MOON_R/RE:1)/p);
          // Track the apparent limb even when the altitude display scale changes.
          const horizon=Math.acos(ratio);
          const pitch=horizon-(kind==='entry' ? .02:.105)+.11*u;
          const azimuth=(reverse?-1:1)*(kind==='depart'?1.9+.76*u:.52+.64*u);
          offset.copy(T).multiplyScalar(-Math.cos(azimuth)).addScaledVector(N,-Math.sin(azimuth));
          offset.multiplyScalar(Math.cos(pitch)).addScaledVector(R,Math.sin(pitch));
          const distance=kind==='entry' ? .69-.24*u:kind==='depart' ? .52+.17*u:.43+.14*u;
          offset.setLength(distance*scale*Math.max(1,1.56/aspect)*(Math.abs(burn?.dvN||0)>1?1.26:1));
          center.addScaledVector(T,(reverse?-1:1)*(-.046+.03*u)*scale);
          pointCamera(center,offset,R,(reverse?-1:1)*(-.26+.33*u),36);
        }
      }

      function dockShot(d,live){
        const {stage,t}=live;
        const i=state.simResult.phases.indexOf(stage);
        const u=easeShot((t-stage.t0)/(stage.t1-stage.t0));
        const ship=d.ship.position,gap=ship.length(),aspect=threeCtx.camera.aspect;
        const look=ship.clone().multiplyScalar(.5);
        const shot=(yaw,pitch,radius,roll=0,fov=36)=>{
          const dir=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
          pointCamera(look,dir.multiplyScalar(radius),new THREE.Vector3(0,1,0),roll,fov);
        };
        const fit=Math.max(1,1.28/aspect);
        if(i===0||i===2||i===4||i===10||(!state.simResult.go&&i>=7)){
          // Wide two-shot. Keep the station on the right throughout the sequence.
          look.x+=2.3;
          const dist=Math.max(34,(gap+23)*1.92/aspect,30+gap*.62);
          shot(i===10?-.53+.54*u:-.27+.23*u,.24+.13*u,dist*(i===10?1.03+.24*u:1.04),-.135+.08*u,40);
        }else if(i===1||i===3){
          // Pursuit camera over the service module, aimed along the approach corridor.
          const axis=ship.clone().normalize();
          const span=i===1?7:5;
          look.copy(ship).addScaledVector(axis,-span);
          const eye=axis.clone();
          eye.z=(i===1 ? .31+.12*u:.43+.14*u)/fit;
          eye.y+=.15+.1*u;
          eye.setLength((i===1?22+4*u:25-2*u)*fit);
          pointCamera(look,eye,new THREE.Vector3(0,1,0),-.15+.19*u,42);
        }else if(i===5){
          shot(-.42+.24*u,.21+.12*u,(gap+6)*1.74*fit,.09-.14*u);
        }else if(i===6||i===7){
          shot(i===6?-.42+.14*u:-.28+.4*u,.17,(9.4+gap*1.6-(i===7?u*4:0))*fit,-.045);
        }else{
          // Match cut on contact, then dolly back once the latches close.
          const pull=i===9?u:0;
          shot(i===8 ? .12-.18*u:-.06-.27*u,.17+.14*pull,(4.1+pull*6)*fit,.04*pull);
        }
      }

      function resetScenarioCamera(){
        setCameraMode(autoCamera()?'auto':state.scenario.type==='plane'?'side':'3d');
      }
      function takeControl(){
        if(settlement.active&&settlement.cameraLock){releaseSettlementCamera();return}
        if(autoCamera())setCameraMode('3d');
      }
      function setCameraMode(mode, updateTargets = true) {
        const cut=mode==='auto'||autoCamera();
        state.cameraMode = mode;
        dom.cameraPresetBar.querySelectorAll('.cam-btn').forEach(btn => {
          btn.setAttribute('aria-pressed',btn.dataset.cam===mode);
          btn.className = btn.dataset.cam === mode
            ? 'cam-btn px-2.5 py-1 text-xs font-semibold rounded-lg bg-sky-500 text-slate-950 transition'
            : 'cam-btn px-2.5 py-1 text-xs font-medium rounded-lg text-slate-300 hover:text-white transition';
        });
        const slowBtn=$('btnDirectorSlowmo');
        if(slowBtn)slowBtn.hidden=mode!=='auto'||isDock();
        if((mode==='follow'||mode==='auto')&&state.moonView){
          state.moonView=false;
          rebuild3DOrbits();
        }
        if (!updateTargets&&!cut) return;
        if(mode==='auto')mode=state.scenario.type==='plane'?'side':'3d';
        const maxR=displayRadius(Math.max(state.scenario.initHa||0,state.scenario.targetAltKm||0));
        const aspect=dom.viewport3d.clientWidth/dom.viewport3d.clientHeight;
        const fitDist=Math.max(3.83,maxR*(mode==='top'?3.55:2.42),maxR*3.34/aspect);
        if (mode === '3d') { threeCtx.targetYaw = .30; threeCtx.targetPitch = .42; threeCtx.targetDist = fitDist; }
        else if (mode === 'top') { threeCtx.targetYaw = 0; threeCtx.targetPitch = 1.52; threeCtx.targetDist = fitDist * 1.05; }
        else if (mode === 'side') { threeCtx.targetYaw = 0.08; threeCtx.targetPitch = 0.04; threeCtx.targetDist = fitDist; }
        else if (mode === 'follow') { threeCtx.targetDist = 0.72; }
        if(isDock()){
          threeCtx.targetDist=1;
          threeCtx.targetYaw=mode==='3d'?-.28:0;
          threeCtx.targetPitch=mode==='top'?1.52:mode==='side'?0:.20;
          if(threeCtx.camDist>3)threeCtx.camDist=1;
        }
        if(isDeep()&&mode!=='follow'){
          threeCtx.targetDist=Math.max(3.8,3.5/aspect);
          if(mode==='3d'){threeCtx.targetPitch=1.02;threeCtx.targetYaw=state.scenario.type==='l1'?1.15:.18}
        }
        if(isLanding()&&mode!=='follow'){
          threeCtx.targetDist=3.83;
          if(mode==='3d')threeCtx.targetPitch=.34;
        }
        if(isPhasing()&&mode==='3d'){
          threeCtx.targetPitch=.91;
          threeCtx.targetDist=Math.max(3.95,maxR*3.12,maxR*3.48/aspect);
        }
        if(isPlanetary()&&mode!=='follow'){
          const sc=state.scenario, body=sc.body;
          const closeR=Math.max(1.5, (body.radius+sc.targetHp)/body.radius, body.ring?body.ring.outerR*1.1:1.5);
          const spanR=state.planetCloseView ? closeR*1.35 : Math.min(26, Math.max(closeR*2.2, (sc.rStart/body.radius)*0.72));
          threeCtx.targetDist=Math.max(3.6, spanR*2.15, spanR*2.35/aspect);
          if(mode==='3d'){
            threeCtx.targetYaw=body.parentSky ? 0.58 : 0.42;
            threeCtx.targetPitch=state.planetCloseView ? 0.36 : 0.56;
          }
        }
        if(isLunar()&&mode!=='follow'){
          const detail=state.moonView;
          threeCtx.targetYaw=detail?0:-.42;
          if(mode==='3d')threeCtx.targetPitch=detail?1.15:.96;
          const closeRadius=Math.max(MOON_R+state.scenario.lunarAlt,MOON_R+state.simResult.approachAlt)/RE;
          threeCtx.targetDist=detail?closeRadius*Math.max(4.5,4/aspect):Math.max(90,118/aspect);
        }
        if(cut){
          threeCtx.camYaw=threeCtx.targetYaw;threeCtx.camPitch=threeCtx.targetPitch;threeCtx.camDist=threeCtx.targetDist;
          threeCtx.lookTarget.copy(state.moonView?threeCtx.moonMesh.position:lunarOverview()?new THREE.Vector3(-29,0,-20):new THREE.Vector3());
          threeCtx.roll=!isLunar()&&mode==='3d'?-.36:0;
        }
        updateSatellite3D();
      }

      // =========================================================================
      // 6B. REALISTIC OUTCOME / SETTLEMENT ANIMATION ENGINE (全科目结算动画引擎)
      // =========================================================================
      const settlement = {
        active: false,
        outcome: null,
        elapsed: 0,
        cameraLock: true,
        muted: false,
        group: null,
        hostScene: null,
        renderScene: null,
        ticker: null,
        restore: null,
        canvasFocus: null,
        flashLevel: 0,
        phaseText: '',
        audioCtx: null,
        cuesFired: new Set(),
        tex: null
      };

      function getSettlementTextures() {
        if (settlement.tex) return settlement.tex;
        // 1. Soft radial glow for sparks, plasma embers, beacons & flashes
        const gc = document.createElement('canvas');
        gc.width = gc.height = 128;
        const gg = gc.getContext('2d');
        const gGrad = gg.createRadialGradient(64, 64, 1, 64, 64, 64);
        gGrad.addColorStop(0, 'rgba(255,255,255,1)');
        gGrad.addColorStop(0.24, 'rgba(255,250,235,0.85)');
        gGrad.addColorStop(0.55, 'rgba(255,220,170,0.28)');
        gGrad.addColorStop(1, 'rgba(0,0,0,0)');
        gg.fillStyle = gGrad;
        gg.fillRect(0, 0, 128, 128);
        const softGlow = new THREE.CanvasTexture(gc);

        // 2. Soft billowing puff for steppe dust, smoke plumes, docking vent vapor & lunar regolith
        const dc = document.createElement('canvas');
        dc.width = dc.height = 128;
        const dg = dc.getContext('2d');
        const rng = mulberry32(4471);
        for (let i = 0; i < 24; i++) {
          const a = rng() * TWO_PI, r = rng() * 24;
          const cx = 64 + Math.cos(a) * r, cy = 64 + Math.sin(a) * r;
          const rad = 22 + rng() * 26;
          const gr = dg.createRadialGradient(cx, cy, 2, cx, cy, rad);
          gr.addColorStop(0, 'rgba(255,255,255,0.28)');
          gr.addColorStop(0.6, 'rgba(235,235,235,0.11)');
          gr.addColorStop(1, 'rgba(200,200,200,0)');
          dg.fillStyle = gr;
          dg.beginPath(); dg.arc(cx, cy, rad, 0, TWO_PI); dg.fill();
        }
        const dustPuff = new THREE.CanvasTexture(dc);

        // 3. Procedural crater & radial ejecta rays decal
        const cc = document.createElement('canvas');
        cc.width = cc.height = 256;
        const cg = cc.getContext('2d');
        const cGrad = cg.createRadialGradient(128, 128, 4, 128, 128, 124);
        cGrad.addColorStop(0, 'rgba(20,14,12,0.96)');
        cGrad.addColorStop(0.28, 'rgba(42,26,20,0.88)');
        cGrad.addColorStop(0.46, 'rgba(130,96,76,0.52)');
        cGrad.addColorStop(0.75, 'rgba(165,152,140,0.18)');
        cGrad.addColorStop(1, 'rgba(0,0,0,0)');
        cg.fillStyle = cGrad;
        cg.fillRect(0, 0, 256, 256);
        const crng = mulberry32(9917);
        for (let i = 0; i < 36; i++) {
          const ang = crng() * TWO_PI, len = 54 + crng() * 68;
          cg.save();
          cg.translate(128, 128);
          cg.rotate(ang);
          const ray = cg.createLinearGradient(18, 0, len, 0);
          ray.addColorStop(0, 'rgba(230,220,208,0.42)');
          ray.addColorStop(1, 'rgba(230,220,208,0)');
          cg.fillStyle = ray;
          cg.beginPath();
          cg.moveTo(18, -2.5); cg.lineTo(len, -(1 + crng() * 4));
          cg.lineTo(len, 1 + crng() * 4); cg.lineTo(18, 2.5);
          cg.closePath(); cg.fill();
          cg.restore();
        }
        const craterTex = new THREE.CanvasTexture(cc);
        settlement.tex = { softGlow, dustPuff, craterTex };
        return settlement.tex;
      }

      // Subtle, tasteful procedural aerospace WebAudio feedback (zero external files)
      function playSettleCue(cueId, type) {
        if (settlement.muted || settlement.cuesFired.has(cueId)) return;
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        settlement.cuesFired.add(cueId);
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          if (!settlement.audioCtx) settlement.audioCtx = new AC();
          const ctx = settlement.audioCtx;
          if (ctx.state === 'suspended') ctx.resume().catch(() => {});
          const now = ctx.currentTime;
          const gainMaster = ctx.createGain();
          gainMaster.gain.value = 0.16;
          gainMaster.connect(ctx.destination);

          const tone = (freq, start, dur, vol = 0.4, wave = 'sine', endFreq = freq) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = wave;
            osc.frequency.setValueAtTime(freq, now + start);
            if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + start + dur);
            g.gain.setValueAtTime(0.0001, now + start);
            g.gain.linearRampToValueAtTime(vol, now + start + Math.min(0.02, dur * 0.2));
            g.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
            osc.connect(g); g.connect(gainMaster);
            osc.start(now + start); osc.stop(now + start + dur + 0.02);
          };
          const noiseBurst = (start, dur, cutoff, vol = 0.55) => {
            const len = Math.floor(ctx.sampleRate * dur);
            const buf = ctx.createBuffer(1, len, ctx.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.38));
            const src = ctx.createBufferSource();
            src.buffer = buf;
            const flt = ctx.createBiquadFilter();
            flt.type = 'lowpass'; flt.frequency.setValueAtTime(cutoff, now + start);
            flt.frequency.exponentialRampToValueAtTime(140, now + start + dur);
            const g = ctx.createGain();
            g.gain.setValueAtTime(vol, now + start);
            g.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
            src.connect(flt); flt.connect(g); g.connect(gainMaster);
            src.start(now + start);
          };

          if (type === 'success') {
            // Crisp Quindar-inspired harmonic lock confirmation
            tone(587.33, 0.0, 0.24, 0.32, 'sine');
            tone(880.0, 0.14, 0.42, 0.36, 'sine');
            tone(1174.66, 0.28, 0.55, 0.22, 'triangle');
          } else if (type === 'dock_lock') {
            // Mechanical latch thump + soft equalization hiss + confirmation chirp
            tone(125, 0.0, 0.16, 0.7, 'triangle', 48);
            noiseBurst(0.06, 0.45, 2800, 0.22);
            tone(659.25, 0.32, 0.22, 0.28, 'sine');
            tone(987.77, 0.46, 0.48, 0.32, 'sine');
          } else if (type === 'impact') {
            // Deep sub-bass kinetic thud + crater rumble
            tone(110, 0.0, 0.65, 0.95, 'sine', 26);
            tone(72, 0.02, 0.85, 0.7, 'triangle', 22);
            noiseBurst(0.0, 1.15, 1600, 0.75);
          } else if (type === 'burnup') {
            // Atmospheric roar + incandescent crackle
            noiseBurst(0.0, 1.8, 1200, 0.52);
            tone(160, 0.0, 1.2, 0.35, 'sawtooth', 55);
          } else if (type === 'warning') {
            // Dual-pulse aerospace caution tone
            tone(520, 0.0, 0.16, 0.32, 'triangle');
            tone(415, 0.20, 0.28, 0.30, 'triangle');
          } else if (type === 'drift') {
            // Descending lost-carrier tone
            tone(490, 0.0, 0.55, 0.26, 'sine', 260);
            tone(310, 0.45, 0.65, 0.18, 'sine', 195);
          } else if (type === 'shutter') {
            // Optical shutter click + telemetry chirp
            noiseBurst(0.0, 0.06, 5200, 0.35);
            tone(1320, 0.06, 0.12, 0.25, 'sine');
            tone(1760, 0.15, 0.22, 0.22, 'sine');
          } else if (type === 'touchdown') {
            // Soft contact thump + dust settle + nominal lock
            tone(92, 0.0, 0.22, 0.55, 'sine', 42);
            noiseBurst(0.02, 0.55, 900, 0.26);
            tone(660, 0.42, 0.26, 0.26, 'sine');
            tone(990, 0.56, 0.46, 0.28, 'sine');
          }
        } catch { /* audio optional */ }
      }

      function disposeGroupDeep(group) {
        if (!group) return;
        const shared = settlement.tex ? Object.values(settlement.tex) : [];
        const keepMaps = new Set([...shared, glowMap, ...planetTexCache.values(), ...ringTexCache.values()]);
        group.traverse(obj => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              if (m.map && !keepMaps.has(m.map)) m.map.dispose();
              m.dispose();
            }
          }
        });
        group.parent?.remove(group);
      }

      // Reusable 3D particle system (zero per-frame allocations)
      function makeParticles(parent, count, cfg) {
        const pos = new Float32Array(count * 3);
        const col = new Float32Array(count * 3);
        const vel = new Float32Array(count * 3);
        const basePos = new Float32Array(count * 3);
        const baseCol = new Float32Array(count * 3);
        const life = new Float32Array(count);
        const delay = new Float32Array(count);
        const rng = mulberry32(cfg.seed || 7731);
        const grav = cfg.gravity || new THREE.Vector3();
        const origin = cfg.origin || new THREE.Vector3();
        const normal = (cfg.normal || new THREE.Vector3(0, 1, 0)).clone().normalize();
        const upRef = Math.abs(normal.y) > 0.92 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
        const t1 = new THREE.Vector3().crossVectors(upRef, normal).normalize();
        const t2 = new THREE.Vector3().crossVectors(normal, t1).normalize();
        const cStart = new THREE.Color(cfg.colorStart ?? 0xfff0c8);
        const cEnd = new THREE.Color(cfg.colorEnd ?? 0xff5a22);
        const tmpC = new THREE.Color();

        for (let i = 0; i < count; i++) {
          const i3 = i * 3;
          const spread = cfg.originSpread || 0;
          const a0 = rng() * TWO_PI, r0 = Math.sqrt(rng()) * spread;
          basePos[i3] = origin.x + (t1.x * Math.cos(a0) + t2.x * Math.sin(a0)) * r0;
          basePos[i3 + 1] = origin.y + (t1.y * Math.cos(a0) + t2.y * Math.sin(a0)) * r0;
          basePos[i3 + 2] = origin.z + (t1.z * Math.cos(a0) + t2.z * Math.sin(a0)) * r0;

          const az = rng() * TWO_PI;
          const elevMin = cfg.elevMin ?? 0.15, elevMax = cfg.elevMax ?? 1.25;
          const elev = elevMin + Math.pow(rng(), cfg.elevPow ?? 1) * (elevMax - elevMin);
          const spd = (cfg.speedMin ?? 0.2) + rng() * ((cfg.speedMax ?? 1.0) - (cfg.speedMin ?? 0.2));
          const cE = Math.cos(elev), sE = Math.sin(elev);
          const dirX = normal.x * sE + (t1.x * Math.cos(az) + t2.x * Math.sin(az)) * cE;
          const dirY = normal.y * sE + (t1.y * Math.cos(az) + t2.y * Math.sin(az)) * cE;
          const dirZ = normal.z * sE + (t1.z * Math.cos(az) + t2.z * Math.sin(az)) * cE;
          vel[i3] = dirX * spd + (cfg.biasVel?.x || 0);
          vel[i3 + 1] = dirY * spd + (cfg.biasVel?.y || 0);
          vel[i3 + 2] = dirZ * spd + (cfg.biasVel?.z || 0);

          life[i] = (cfg.lifeMin ?? 1.0) + rng() * ((cfg.lifeMax ?? 2.6) - (cfg.lifeMin ?? 1.0));
          delay[i] = rng() * (cfg.spawnWindow ?? 0.12);
          tmpC.copy(cStart).lerp(cEnd, rng() * 0.45);
          baseCol[i3] = tmpC.r; baseCol[i3 + 1] = tmpC.g; baseCol[i3 + 2] = tmpC.b;
          pos[i3] = basePos[i3]; pos[i3 + 1] = basePos[i3 + 1]; pos[i3 + 2] = basePos[i3 + 2];
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        const tex = getSettlementTextures();
        const mat = new THREE.PointsMaterial({
          size: (cfg.size ?? 0.05) * (cfg.worldScale ?? 1),
          map: cfg.dust ? tex.dustPuff : tex.softGlow,
          vertexColors: true,
          transparent: true,
          opacity: cfg.opacity ?? 0.95,
          depthWrite: false,
          blending: cfg.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending,
          toneMapped: false
        });
        const points = new THREE.Points(geo, mat);
        points.frustumCulled = false;
        parent.add(points);

        const drag = cfg.drag ?? 0;
        const loop = !!cfg.loop;
        const floorPlane = cfg.floorPlane; // optional { point, normal }
        function update(age) {
          if (age < 0) { points.visible = false; return; }
          points.visible = true;
          let alive = 0;
          for (let i = 0; i < count; i++) {
            const i3 = i * 3;
            let t = age - delay[i];
            if (loop && t > 0) t = t % life[i];
            if (t < 0 || t > life[i]) {
              pos[i3] = 1e6; pos[i3 + 1] = 1e6; pos[i3 + 2] = 1e6;
              col[i3] = col[i3 + 1] = col[i3 + 2] = 0;
              continue;
            }
            alive++;
            const u = t / life[i];
            const k = drag > 0 ? (1 - Math.exp(-drag * t)) / drag : t;
            let px = basePos[i3] + vel[i3] * k + 0.5 * grav.x * t * t;
            let py = basePos[i3 + 1] + vel[i3 + 1] * k + 0.5 * grav.y * t * t;
            let pz = basePos[i3 + 2] + vel[i3 + 2] * k + 0.5 * grav.z * t * t;
            if (floorPlane) {
              const d = (px - floorPlane.point.x) * floorPlane.normal.x +
                        (py - floorPlane.point.y) * floorPlane.normal.y +
                        (pz - floorPlane.point.z) * floorPlane.normal.z;
              if (d < 0) {
                px -= floorPlane.normal.x * d;
                py -= floorPlane.normal.y * d;
                pz -= floorPlane.normal.z * d;
              }
            }
            pos[i3] = px; pos[i3 + 1] = py; pos[i3 + 2] = pz;
            const fade = Math.sin(Math.min(1, u * 5) * Math.PI * 0.5) * Math.pow(1 - u, cfg.fadePow ?? 1.35);
            const r = THREE.MathUtils.lerp(baseCol[i3], cEnd.r, u);
            const g = THREE.MathUtils.lerp(baseCol[i3 + 1], cEnd.g, u);
            const b = THREE.MathUtils.lerp(baseCol[i3 + 2], cEnd.b, u);
            col[i3] = r * fade; col[i3 + 1] = g * fade; col[i3 + 2] = b * fade;
          }
          geo.attributes.position.needsUpdate = true;
          geo.attributes.color.needsUpdate = true;
          if (!loop && alive === 0) points.visible = false;
        }
        return { points, update, mat };
      }

      // Physical 3D tumbling debris fragments (solar panels, gold foil, titanium plates, rocks)
      function makeShards(parent, count, origin, normal, scale, cfg = {}) {
        const group = new THREE.Group();
        parent.add(group);
        const rng = mulberry32(cfg.seed || 3319);
        const n = normal.clone().normalize();
        const ref = Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
        const t1 = new THREE.Vector3().crossVectors(ref, n).normalize();
        const t2 = new THREE.Vector3().crossVectors(n, t1).normalize();
        const palette = cfg.palette || [0x1b4d9e, 0xe8a738, 0x9aa6b5, 0x3a2e2a, 0xff7c38];
        const grav = cfg.gravity || new THREE.Vector3();
        const items = [];
        for (let i = 0; i < count; i++) {
          const isSolar = !cfg.rocky && i % 4 === 0;
          const isFoil = !cfg.rocky && i % 4 === 1;
          const geo = cfg.rocky
            ? new THREE.DodecahedronGeometry(scale * (0.24 + rng() * 0.38), 0)
            : isSolar
              ? new THREE.BoxGeometry(scale * (1.15 + rng() * 0.85), scale * 0.055, scale * (0.55 + rng() * 0.45))
              : isFoil
                ? new THREE.BoxGeometry(scale * (0.55 + rng() * 0.55), scale * 0.04, scale * (0.45 + rng() * 0.45))
                : new THREE.BoxGeometry(scale * (0.75 + rng() * 0.65), scale * 0.09, scale * (0.14 + rng() * 0.16));
          const c = palette[i % palette.length];
          const hot = i % 3 === 0;
          const mat = new THREE.MeshStandardMaterial({
            color: c,
            metalness: cfg.rocky ? 0.1 : isFoil ? 0.65 : 0.45,
            roughness: cfg.rocky ? 0.9 : 0.38,
            emissive: hot ? new THREE.Color(0xff5a1f) : new THREE.Color(0x000000),
            emissiveIntensity: hot ? 1.4 : 0
          });
          const mesh = new THREE.Mesh(geo, mat);
          group.add(mesh);
          const az = rng() * TWO_PI;
          const elev = (cfg.elevMin ?? -0.1) + rng() * ((cfg.elevMax ?? 1.2) - (cfg.elevMin ?? -0.1));
          const spd = (cfg.speedMin ?? 0.4) + rng() * ((cfg.speedMax ?? 1.8) - (cfg.speedMin ?? 0.4));
          const dir = new THREE.Vector3()
            .addScaledVector(n, Math.sin(elev))
            .addScaledVector(t1, Math.cos(elev) * Math.cos(az))
            .addScaledVector(t2, Math.cos(elev) * Math.sin(az));
          items.push({
            mesh, mat, hot,
            vel: dir.multiplyScalar(spd).add(cfg.biasVel || new THREE.Vector3()),
            spin: new THREE.Vector3((rng() - 0.5) * 9, (rng() - 0.5) * 9, (rng() - 0.5) * 9),
            rot0: new THREE.Vector3(rng() * 6, rng() * 6, rng() * 6)
          });
        }
        group.visible = false;
        function update(age) {
          if (age < 0) { group.visible = false; return; }
          group.visible = true;
          const cool = Math.exp(-age * 0.9);
          for (const it of items) {
            const p = origin.clone().addScaledVector(it.vel, age).addScaledVector(grav, 0.5 * age * age);
            if (cfg.floorY != null && p.y < cfg.floorY) p.y = cfg.floorY;
            it.mesh.position.copy(p);
            it.mesh.rotation.set(it.rot0.x + it.spin.x * age, it.rot0.y + it.spin.y * age, it.rot0.z + it.spin.z * age);
            if (it.hot) it.mat.emissiveIntensity = 1.6 * cool;
          }
        }
        return { group, update };
      }

      // Complete hypervelocity impact & crater bundle (flash + shockwave + molten crater + ejecta + shards)
      function makeImpactBundle(parent, origin, normal, scale, opts = {}) {
        const g = new THREE.Group();
        parent.add(g);
        const n = normal.clone().normalize();
        const qAlign = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
        const tex = getSettlementTextures();

        // Blinding white-gold plasma core + outer orange fireball
        const core = new THREE.Mesh(
          new THREE.SphereGeometry(scale * 0.45, 24, 16),
          new THREE.MeshBasicMaterial({ color: 0xfff8dc, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
        );
        core.position.copy(origin);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
          map: tex.softGlow, color: 0xff8a30, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
        }));
        halo.position.copy(origin).addScaledVector(n, scale * 0.15);
        g.add(core, halo);

        // Expanding radial shockwave ring tangent to impact surface
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(scale * 0.52, scale * 0.72, 64),
          new THREE.MeshBasicMaterial({ color: 0xffd28a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
        );
        ring.position.copy(origin).addScaledVector(n, scale * 0.04);
        ring.quaternion.copy(qAlign);
        g.add(ring);

        // Dynamic impact point light
        const ws = opts.worldScale ?? 1;
        const light = new THREE.PointLight(0xff9b40, 0, scale * 18 * ws);
        light.position.copy(origin).addScaledVector(n, scale * 0.6);
        g.add(light);

        // Surface crater & cooling molten glow (for Moon, Asteroid, Lunar surface, Steppe ground)
        let crater = null, molten = null;
        if (opts.crater !== false) {
          crater = new THREE.Mesh(
            new THREE.PlaneGeometry(scale * 3.4, scale * 3.4),
            new THREE.MeshBasicMaterial({ map: tex.craterTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
          );
          crater.position.copy(origin).addScaledVector(n, scale * 0.025);
          crater.quaternion.copy(qAlign);
          molten = new THREE.Mesh(
            new THREE.PlaneGeometry(scale * 1.85, scale * 1.85),
            new THREE.MeshBasicMaterial({ map: tex.softGlow, color: 0xff621a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
          );
          molten.position.copy(origin).addScaledVector(n, scale * 0.038);
          molten.quaternion.copy(qAlign);
          g.add(crater, molten);
        }

        const grav = opts.gravity || new THREE.Vector3();
        // Incandescent sparks / plasma spray
        const sparks = makeParticles(g, opts.sparkCount ?? 150, {
          origin, normal: n, gravity: grav, worldScale: ws,
          speedMin: scale * (opts.speedMul ?? 2.4), speedMax: scale * (opts.speedMul ?? 2.4) * 3.8,
          elevMin: opts.vacuum ? 0.25 : 0.1, elevMax: opts.space ? Math.PI : 1.45,
          size: scale * (opts.sparkSize ?? 0.55),
          colorStart: 0xfff5cc, colorEnd: 0xff4512,
          lifeMin: 0.9, lifeMax: 2.8, drag: opts.drag ?? 0,
          floorPlane: opts.floorPlane
        });
        // Dust / smoke / regolith ejecta cone
        const ejecta = makeParticles(g, opts.dustCount ?? 130, {
          origin, normal: n, gravity: opts.smokeUp ? n.clone().multiplyScalar(scale * 0.35) : grav, worldScale: ws,
          speedMin: scale * (opts.dustSpeed ?? 1.1), speedMax: scale * (opts.dustSpeed ?? 1.1) * 3.2,
          elevMin: opts.vacuum ? 0.38 : 0.15, elevMax: opts.vacuum ? 1.12 : 1.35,
          size: scale * (opts.dustSize ?? 1.65),
          colorStart: opts.dustColorStart ?? 0xc8c0b4, colorEnd: opts.dustColorEnd ?? 0x524c47,
          lifeMin: 1.6, lifeMax: 4.5, drag: opts.smokeUp ? 0.65 : (opts.drag ?? 0),
          dust: true, additive: false, opacity: opts.dustOpacity ?? 0.68,
          floorPlane: opts.floorPlane, seed: 5123
        });
        // Physical tumbling hardware & rock shards
        const shards = makeShards(g, opts.shardCount ?? 14, origin, n, scale * 0.32, {
          gravity: grav,
          speedMin: scale * 1.4, speedMax: scale * 4.4,
          elevMin: opts.space ? -1.4 : 0.32, elevMax: 1.4,
          rocky: !!opts.rocky, palette: opts.shardPalette,
          floorY: opts.floorY
        });

        g.visible = false;
        function update(age) {
          if (age < 0) { g.visible = false; return; }
          g.visible = true;
          const flash = Math.exp(-age * 4.2);
          core.scale.setScalar(1 + easeShot(Math.min(1, age / 0.35)) * 3.8);
          core.material.opacity = flash;
          core.visible = flash > 0.015;
          const hScale = scale * (2.6 + easeShot(Math.min(1, age / 0.55)) * 6.5);
          halo.scale.set(hScale, hScale, 1);
          halo.material.opacity = Math.exp(-age * 2.1) * 0.95;
          halo.visible = halo.material.opacity > 0.015;
          light.intensity = Math.exp(-age * 2.6) * (opts.lightPower ?? 8);

          const sw = Math.min(1, age / 0.95);
          ring.scale.setScalar(0.4 + Math.pow(sw, 0.55) * 8.2);
          ring.material.opacity = Math.max(0, (1 - sw) * 0.85);
          ring.visible = sw < 1;

          if (crater) {
            crater.material.opacity = easeShot(age / 0.3) * 0.92;
            const cool = Math.exp(-age * 0.42);
            molten.material.opacity = easeShot(age / 0.12) * (0.22 + 0.78 * cool);
            molten.material.color.setRGB(1.0, 0.22 + 0.58 * cool, 0.04 + 0.25 * cool * cool);
          }
          sparks.update(age);
          ejecta.update(age);
          shards.update(age);
        }
        return { group: g, update };
      }

      // Glowing bow-shock plasma & ablation streak for orbital reentry / burnup / skip-out
      function makeOrbitalPlasma(parent, scale, intense = true) {
        const g = new THREE.Group();
        parent.add(g);
        const tex = getSettlementTextures();
        // Oriented so +Z is forward velocity; nose glow at +Z, plasma tail streaming toward -Z
        const shellMat = new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
          uniforms: { uTime: { value: 0 }, uInt: { value: 0 }, uHot: { value: intense ? 1.0 : 0.65 } },
          vertexShader: `varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv=uv; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
          fragmentShader: `uniform float uTime, uInt, uHot; varying vec2 vUv; varying vec3 vN, vV;
            void main(){
              float edge = pow(1.0 - abs(dot(vN, vV)), 1.35);
              float flicker = 0.78 + 0.22 * sin(vUv.y * 26.0 - uTime * 18.0) * cos(vUv.x * 14.0 + uTime * 9.0);
              float nose = smoothstep(0.0, 0.72, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
              vec3 cCore = mix(vec3(1.0, 0.36, 0.08), vec3(1.0, 0.93, 0.72), pow(smoothstep(0.15, 0.92, vUv.y), 1.8) * uHot);
              vec3 col = mix(vec3(0.95, 0.18, 0.05), cCore, smoothstep(0.0, 0.85, vUv.y));
              float a = nose * (0.28 + 0.72 * edge) * flicker * uInt;
              gl_FragColor = vec4(col * (1.2 + 0.8 * uHot), a);
            }`
        });
        const cone = new THREE.Mesh(new THREE.CylinderGeometry(scale * 0.48, scale * 1.48, scale * 6.5, 32, 1, true), shellMat);
        cone.rotation.x = Math.PI / 2;
        cone.position.z = -scale * 2.6;
        const cap = new THREE.Mesh(new THREE.SphereGeometry(scale * 0.48, 24, 16, 0, TWO_PI, 0, Math.PI * 0.5), shellMat);
        cap.rotation.x = Math.PI / 2;
        cap.position.z = scale * 0.65;
        const flare = new THREE.Sprite(new THREE.SpriteMaterial({
          map: tex.softGlow, color: intense ? 0xffae4a : 0xff8b38, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
        }));
        flare.position.z = scale * 0.75;
        flare.scale.set(scale * 3.8, scale * 3.8, 1);
        const light = new THREE.PointLight(0xff7828, 0, scale * 12);
        light.position.z = scale * 0.8;
        g.add(cone, cap, flare, light);

        const sparks = makeParticles(g, 140, {
          origin: new THREE.Vector3(0, 0, scale * 0.35),
          normal: new THREE.Vector3(0, 0, -1),
          originSpread: scale * 0.42,
          speedMin: scale * 3.5, speedMax: scale * 9.5,
          elevMin: 1.25, elevMax: 1.56,
          size: scale * 0.52,
          colorStart: 0xfff3c4, colorEnd: 0xff3b12,
          lifeMin: 0.45, lifeMax: 1.25, spawnWindow: 1.1, loop: true
        });
        function update(t, intensity) {
          g.visible = intensity > 0.01;
          shellMat.uniforms.uTime.value = t;
          shellMat.uniforms.uInt.value = intensity;
          flare.material.opacity = intensity * 0.92;
          light.intensity = intensity * 4.5;
          sparks.mat.opacity = intensity;
          sparks.update(t);
        }
        return { group: g, update };
      }

      // Luminous traveling comet-pulse racing along any 3D curve of Vector3 points
      function makeCometPulse(parent, points, colorHex, headSize = 0.06) {
        const g = new THREE.Group();
        parent.add(g);
        const tex = getSettlementTextures();
        const trailN = 48;
        const pos = new Float32Array(trailN * 3);
        const col = new Float32Array(trailN * 3);
        const baseC = new THREE.Color(colorHex);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        const mat = new THREE.PointsMaterial({
          size: headSize * 1.15, map: tex.softGlow, vertexColors: true,
          transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
        });
        const trail = new THREE.Points(geo, mat);
        trail.frustumCulled = false;
        const head = new THREE.Sprite(new THREE.SpriteMaterial({
          map: tex.softGlow, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
        }));
        head.scale.set(headSize * 2.8, headSize * 2.8, 1);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
          map: tex.softGlow, color: colorHex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
        }));
        halo.scale.set(headSize * 5.2, headSize * 5.2, 1);
        g.add(trail, halo, head);

        function samplePoint(u) {
          const idx = ((u % 1) + 1) % 1 * (points.length - 1);
          const i = Math.floor(idx), f = idx - i;
          const a = points[i], b = points[Math.min(points.length - 1, i + 1)];
          return new THREE.Vector3().lerpVectors(a, b, f);
        }
        function update(u, opacity = 1) {
          g.visible = opacity > 0.01 && points.length > 1;
          if (!g.visible) return;
          const pHead = samplePoint(u);
          head.position.copy(pHead);
          halo.position.copy(pHead);
          head.material.opacity = opacity;
          halo.material.opacity = opacity * 0.72;
          for (let i = 0; i < trailN; i++) {
            const k = i / (trailN - 1);
            const pt = samplePoint(u - k * 0.24);
            pos[i * 3] = pt.x; pos[i * 3 + 1] = pt.y; pos[i * 3 + 2] = pt.z;
            const fade = Math.pow(1 - k, 1.9) * opacity;
            col[i * 3] = baseC.r * fade; col[i * 3 + 1] = baseC.g * fade; col[i * 3 + 2] = baseC.b * fade;
          }
          geo.attributes.position.needsUpdate = true;
          geo.attributes.color.needsUpdate = true;
        }
        return { group: g, update };
      }

      // Soft-faded volumetric RF / LIDAR / Communications cone
      function makeBeamCone(parent, topR, botR, height, colorHex, maxOpacity = 0.34) {
        const geo = new THREE.CylinderGeometry(topR, botR, height, 40, 1, true);
        geo.translate(0, -height / 2, 0);
        const mat = new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
          uniforms: { uColor: { value: new THREE.Color(colorHex) }, uOpacity: { value: maxOpacity }, uTime: { value: 0 } },
          vertexShader: `varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv=uv; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
          fragmentShader: `uniform vec3 uColor; uniform float uOpacity, uTime; varying vec2 vUv; varying vec3 vN, vV;
            void main(){
              float rim = 0.35 + 0.65 * pow(abs(dot(vN, vV)), 0.75);
              float wave = 0.72 + 0.28 * sin(vUv.y * 28.0 + uTime * 7.0);
              float grad = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.15, vUv.y * 0.85);
              gl_FragColor = vec4(uColor, uOpacity * rim * wave * (0.28 + 0.72 * grad));
            }`
        });
        const mesh = new THREE.Mesh(geo, mat);
        parent.add(mesh);
        return { mesh, mat };
      }

      // Expanding signal / radar / lock-on ring
      function makeRingPulse(parent, innerR, outerR, colorHex) {
        const mesh = new THREE.Mesh(
          new THREE.RingGeometry(innerR, outerR, 64),
          new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
        );
        parent.add(mesh);
        return mesh;
      }

      function applyShake(vec, age, amp, decay = 4.6) {
        if (age < 0 || age > 1.8) return;
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const e = Math.exp(-age * decay) * amp;
        vec.x += Math.sin(age * 67) * e;
        vec.y += Math.cos(age * 53) * e * 0.85;
        vec.z += Math.sin(age * 83 + 1.3) * e * 0.7;
      }

      function setSettlePhase(text) {
        if (settlement.phaseText === text) return;
        settlement.phaseText = text;
        const el = $('settlePhase');
        if (el) el.textContent = text;
      }

      function setSettleFlash(val, toneOverride) {
        const fx = $('settlementFX');
        if (!fx) return;
        settlement.flashLevel = val;
        fx.style.setProperty('--sfx-flash', Math.max(0, Math.min(1, val)).toFixed(3));
        if (toneOverride) fx.dataset.tone = toneOverride;
      }

      function releaseSettlementCamera() {
        if (!settlement.active || !settlement.cameraLock) return;
        settlement.cameraLock = false;
        const f = settlement.canvasFocus || new THREE.Vector3();
        const rel = threeCtx.camera.position.clone().sub(f);
        const dist = Math.max(0.08, rel.length());
        threeCtx.camYaw = threeCtx.targetYaw = Math.atan2(rel.x, rel.z);
        threeCtx.camPitch = threeCtx.targetPitch = Math.asin(THREE.MathUtils.clamp(rel.y / dist, -0.96, 0.96));
        threeCtx.camDist = threeCtx.targetDist = dist;
        const btn = $('btnSettleFree');
        if (btn) btn.hidden = true;
        setSettlePhase('自由视角 · 拖动旋转 / 滚轮缩放');
      }

      function stopSettlement(restoreNow = true) {
        if (!settlement.active && !settlement.group) return;
        settlement.active = false;
        settlement.cameraLock = false;
        settlement.ticker = null;
        settlement.canvasFocus = null;
        settlement.phaseText = '';
        settlement.cuesFired.clear();
        if (settlement.group) {
          disposeGroupDeep(settlement.group);
          settlement.group = null;
        }
        if (settlement.restore) {
          try { settlement.restore(); } catch {}
          settlement.restore = null;
        }
        const hud = $('settlementHUD'), fx = $('settlementFX');
        if (hud) { hud.classList.remove('on'); hud.hidden = true; }
        if (fx) { fx.classList.remove('on'); fx.style.setProperty('--sfx-flash', '0'); }
        dom.viewport3d?.classList.remove('landing');
        if (restoreNow && state.simResult && state.scenario) {
          threeCtx.dirty = true;
          updateSatellite3D();
        }
      }

      function startSettlement() {
        if (!state.scenario || !state.simResult || !threeCtx.renderer) return;
        stopSettlement(false);

        const sc = state.scenario, res = state.simResult;
        const outcome = classifyOutcome(sc, res, state.burns, { mode: state.mode, lessonStage: state.lessonStage });
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        settlement.active = true;
        settlement.outcome = outcome;
        settlement.elapsed = reduced ? (outcome.kind==='reentry_success' ? outcome.duration : Math.min(outcome.duration * 0.78, 3.6)) : 0;
        settlement.cameraLock = true;
        settlement.cuesFired.clear();
        settlement.phaseText = '';

        // Configure HUD banner & atmospheric vignette
        const hud = $('settlementHUD'), fx = $('settlementFX');
        if (hud) {
          hud.dataset.tone = outcome.tone;
          $('settleCode').textContent = outcome.code;
          $('settleTitle').textContent = outcome.title;
          $('settleSub').textContent = outcome.subtitle;
          const timeMeta = $('settleTimeMeta');
          if (timeMeta) {
            const longClk = isLunar() || isPlanetary() || sc.type === 'freeReturn' || isGeo() || isPhasing() || sc.type === 'l1';
            const endStr = 'T+' + formatTimeMMSS(res.endTime ?? playbackEnd(), longClk);
            let metaText = `关键事件回放 · 结算时刻 ${endStr}`;
            if (sc.type === 'debris' && res.debrisProfile) {
              metaText = `关键事件回放 · 最近接近 T+${formatTimeMMSS(res.debrisProfile.tcaSec)}（任务总时长 ${endStr}）`;
            } else if (isDock()) {
              metaText = `关键事件回放 · ${outcome.kind === 'dock_success' ? '机械锁紧' : '停泊决策'} ${endStr}（任务总时长 ${endStr}）`;
            } else if ((isPlanetary() || isLunar()) && res.encounter) {
              metaText = `关键事件回放 · 近心捕获段 T+${formatTimeMMSS(res.encounter.t, true)}（跟踪至 ${endStr}）`;
            } else if (isReturn()) {
              metaText = `关键事件回放 · 末段着陆 ${endStr}`;
            }
            timeMeta.textContent = metaText;
          }
          $('settleBar').style.width = '0%';
          const freeBtn = $('btnSettleFree');
          if (freeBtn) freeBtn.hidden = false;
          hud.hidden = false;
          requestAnimationFrame(() => hud.classList.add('on'));
        }
        if (fx) {
          fx.dataset.tone = outcome.tone;
          fx.style.setProperty('--sfx-flash', '0');
          fx.classList.add('on');
        }

        // Determine active 3D scene host & create disposable VFX group
        const group = new THREE.Group();
        settlement.group = group;
        const kind = outcome.kind;

        // Helper: save & restore key orbital scene states cleanly
        const restoreOrbital = () => {
          threeCtx.satGroup.visible = !isReturn();
          threeCtx.satGroup.rotation.set(0, 0, 0);
          threeCtx.plumeGroup.visible = false;
          threeCtx.dynamicGroup.visible = true;
          threeCtx.debrisMesh.visible = sc.type === 'debris';
          threeCtx.debrisLinkLine.visible = false;
          threeCtx.moonMesh.scale.setScalar(lunarOverview() ? 2.5 : 1);
          if (threeCtx.capsule) {
            threeCtx.capsule.root.visible = isReturn();
            threeCtx.capsule.chute.rotation.set(0, 0, 0);
            threeCtx.capsule.chute.position.set(0, 0.84, 0);
            threeCtx.capsule.wake.group.visible = false;
            threeCtx.capsule.glow.material.opacity = 0;
            threeCtx.capsule.shield.emissive.setRGB(0, 0, 0);
            threeCtx.capsule.skin.emissive.setRGB(0, 0, 0);
          }
          dom.viewport3d.classList.remove('landing', 'detail');
        };

        // -----------------------------------------------------------------------
        // SCENE A: LUNAR SOFT LANDING (threeCtx.site — local metre coordinates × 0.05)
        // -----------------------------------------------------------------------
        if (outcome.scene === 'landing') {
          const d = threeCtx.site ??= createMoonSite();
          settlement.hostScene = d.scene;
          settlement.renderScene = d.scene;
          // Attach inside d.lander.parent (site group scaled 0.05 -> coordinates in metres!)
          const siteGroup = d.lander.parent;
          siteGroup.add(group);
          const sFinal = res.final;
          const xTouch = sFinal.x;
          const saved = { rot: d.lander.rotation.clone(), vis: d.lander.visible, tracksVis: d.tracks.visible };
          settlement.restore = () => {
            d.lander.rotation.copy(saved.rot);
            d.lander.visible = saved.vis;
            d.tracks.visible = saved.tracksVis;
            d.flame.visible = false;
          };
          d.tracks.visible = false;

          if (kind === 'landing_success' || kind === 'landing_off_target') {
            const touchT = 1.15;
            // Vacuum Apollo-style ballistic regolith dust spray (low flat radial sheet)
            const dust = makeParticles(group, 220, {
              origin: new THREE.Vector3(xTouch, 0.25, 0),
              normal: new THREE.Vector3(0, 1, 0),
              originSpread: 1.6, worldScale: 0.05,
              gravity: new THREE.Vector3(0, -1.62 * 2.2, 0),
              speedMin: 8.5, speedMax: 24,
              elevMin: 0.04, elevMax: 0.22,
              size: 1.45, colorStart: 0xd8d3cc, colorEnd: 0x6f7077,
              lifeMin: 0.8, lifeMax: 2.1, spawnWindow: 1.15,
              dust: true, additive: false, opacity: 0.65,
              floorPlane: { point: new THREE.Vector3(0, 0.05, 0), normal: new THREE.Vector3(0, 1, 0) }
            });
            const topLamp = beacon(group, kind === 'landing_success' ? 0x38ffbc : 0xffbe4a, 2.8, xTouch, 4.15, 0);
            const surveyRing = makeRingPulse(group, 2.26, 2.48, kind === 'landing_success' ? 0x4bffce : 0xffbe4a);
            surveyRing.rotation.x = -Math.PI / 2;
            surveyRing.position.set(xTouch, 0.14, 0);

            // For off-target landing: glowing amber distance vector to target circle
            let missLine = null, targetPulse = null;
            if (kind === 'landing_off_target') {
              const pts = [new THREE.Vector3(xTouch, 0.35, 0), new THREE.Vector3(sc.targetX, 0.35, 0)];
              missLine = missionLine(group, pts, 0xffae3d, 2.2);
              targetPulse = makeRingPulse(group, sc.radius * 0.92, sc.radius * 1.14, 0x4bffce);
              targetPulse.rotation.x = -Math.PI / 2;
              targetPulse.position.set(sc.targetX, 0.15, 0);
            }

            settlement.ticker = (t) => {
              const downU = Math.min(1, t / touchT);
              const h = (1 - easeShot(downU)) * 6.5;
              const post = t - touchT;
              const bounce = post > 0 ? Math.exp(-post * 6.5) * Math.abs(Math.sin(post * 12)) * 0.18 : 0;
              d.lander.scale.setScalar(1);
              d.lander.position.set(xTouch, h + bounce, 0);
              d.lander.rotation.set(0, 0, post > 0 ? Math.exp(-post * 4) * Math.sin(post * 9) * 0.04 : 0);
              d.flame.visible = downU < 0.98;
              d.flame.scale.y = Math.max(0.4, (1 - downU) * 4.5 + 0.9);
              d.flame.position.y = 0.61 - d.flame.scale.y / 2;
              d.shadow.position.set(xTouch + h * 0.78, 0.06, -h * 0.45);
              d.shadow.scale.set(3.2, 1.75, 1);
              d.shadow.material.opacity = 0.76 / (1 + h / 35);
              dust.update(t);

              if (post >= 0) {
                playSettleCue('land_ok', kind === 'landing_success' ? 'touchdown' : 'warning');
                const pulseU = (post % 2.2) / 2.2;
                surveyRing.visible = true;
                surveyRing.scale.setScalar(0.8 + pulseU * (kind === 'landing_success' ? 4.2 : 2.6));
                surveyRing.material.opacity = (1 - pulseU) * 0.72;
                topLamp.visible = true;
                topLamp.material.opacity = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(post * 6));
              } else {
                surveyRing.visible = false;
                topLamp.visible = false;
              }
              if (targetPulse) {
                const p2 = ((t * 0.7) % 1);
                targetPulse.scale.setScalar(1 + p2 * 0.32);
                targetPulse.material.opacity = (1 - p2) * 0.85;
              }
              setSettlePhase(post < 0 ? '最终悬停触月' : kind === 'landing_success' ? '软着陆成功 · 引擎关机' : `安全触地 · 偏离靶心 ${Math.abs(res.miss).toFixed(1)} m`);
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                if (kind === 'landing_off_target' && post > 0.6) {
                  const pan = easeShot((post - 0.6) / 2.4);
                  const midX = THREE.MathUtils.lerp(xTouch, (xTouch + sc.targetX) * 0.5, pan);
                  const span = Math.max(22, Math.abs(sc.targetX - xTouch) * 1.35 + sc.radius * 2.2);
                  const dist = THREE.MathUtils.lerp(18, span, pan) * Math.max(1, 1.05 / aspect);
                  const yaw = 0.35 + 0.25 * pan + 0.12 * Math.sin(t * 0.25);
                  const pitch = THREE.MathUtils.lerp(0.24, 0.52, pan);
                  const center = new THREE.Vector3(midX, 2.2, 0).multiplyScalar(0.05);
                  const offset = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist * 0.05);
                  pointCamera(center, offset, new THREE.Vector3(0, 1, 0), 0, 40);
                } else {
                  const arc = Math.min(1, t / outcome.duration);
                  const yaw = -0.55 + arc * 1.45 + Math.max(0, t - outcome.duration) * 0.14;
                  const pitch = 0.16 + 0.14 * easeShot(arc);
                  const dist = (15 + 7 * easeShot(arc)) * Math.max(1, 1.05 / aspect);
                  const center = new THREE.Vector3(xTouch, 1.8 + h * 0.4, 0).multiplyScalar(0.05);
                  const offset = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist * 0.05);
                  pointCamera(center, offset, new THREE.Vector3(0, 1, 0), 0, 38);
                }
              }
              settlement.canvasFocus = new THREE.Vector3(xTouch, 2, 0).multiplyScalar(0.05);
            };
          } else if (kind === 'landing_crash') {
            const hitT = 0.65;
            const impact = makeImpactBundle(group, new THREE.Vector3(xTouch, 0.12, 0), new THREE.Vector3(0, 1, 0), 3.4, {
              vacuum: true, worldScale: 0.05, gravity: new THREE.Vector3(0, -1.62 * 3.5, 0),
              sparkCount: 190, dustCount: 160, shardCount: 16,
              dustColorStart: 0xe2ded6, dustColorEnd: 0x868890, dustOpacity: 0.56,
              floorY: 0.12, floorPlane: { point: new THREE.Vector3(0, 0.08, 0), normal: new THREE.Vector3(0, 1, 0) },
              lightPower: 18
            });
            const vent = makeParticles(group, 65, {
              origin: new THREE.Vector3(xTouch + 0.9, 0.9, 0.2),
              normal: new THREE.Vector3(0.4, 0.9, 0.1), worldScale: 0.05,
              speedMin: 1.8, speedMax: 4.5, elevMin: 1.0, elevMax: 1.5,
              size: 1.2, colorStart: 0xff9b4a, colorEnd: 0x555860,
              lifeMin: 0.9, lifeMax: 2.0, spawnWindow: 1.6, loop: true, dust: true, additive: false, opacity: 0.45
            });
            const distress = beacon(group, 0xff3048, 3.2, xTouch + 1.4, 1.4, 0.3);
            settlement.ticker = (t) => {
              const pre = t < hitT;
              const age = t - hitT;
              d.lander.scale.setScalar(1);
              if (pre) {
                const u = t / hitT;
                const h = (1 - u * u) * 26;
                d.lander.position.set(xTouch, h, 0);
                d.lander.rotation.set(0, 0, -0.08 * u);
                d.flame.visible = !res.fuelFailure;
                d.flame.scale.y = 2.4;
                d.flame.position.y = 0.61 - 1.2;
                d.shadow.position.set(xTouch + h * 0.78, 0.06, -h * 0.45);
                d.shadow.scale.set(3.2, 1.75, 1);
                d.shadow.material.opacity = 0.75 / (1 + h / 35);
                setSettlePhase(res.fuelFailure ? '推进剂耗尽 · 自由坠落' : '下降速率失控 · 撞击预警');
              } else {
                playSettleCue('land_crash', 'impact');
                setSettleFlash(Math.exp(-age * 7.5) * 0.92);
                d.flame.visible = false;
                // Crumpled/tilted wreckage embedded in crater
                const settle = easeShot(Math.min(1, age / 0.45));
                d.lander.position.set(xTouch + settle * 1.1, 0.85 - settle * 0.25, settle * 0.35);
                d.lander.rotation.set(0.32 * settle, 0.24 * settle, -1.18 * settle);
                d.shadow.position.set(xTouch + 1.1, 0.06, 0.35);
                d.shadow.scale.set(4.5, 2.4, 1);
                d.shadow.material.opacity = 0.78;
                distress.visible = Math.sin(age * 9) > 0;
                setSettlePhase(age < 1.8 ? '撞击月面！着陆器损毁' : '月面残骸 · 通信中断');
              }
              impact.update(age);
              vent.update(age - 0.3);
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const yaw = 0.38 + Math.min(1.1, t * 0.22);
                const pitch = pre ? 0.22 : 0.26 + 0.12 * easeShot(age / 3);
                const dist = (pre ? 26 : 22 + 9 * easeShot(age / 3.5)) * Math.max(1, 1.05 / aspect);
                const center = new THREE.Vector3(xTouch, pre ? d.lander.position.y * 0.55 + 2 : 2.1, 0).multiplyScalar(0.05);
                const offset = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist * 0.05);
                applyShake(center, age, 0.095, 5.2);
                pointCamera(center, offset, new THREE.Vector3(0, 1, 0), 0, 40);
              }
              settlement.canvasFocus = new THREE.Vector3(xTouch, 1.5, 0).multiplyScalar(0.05);
            };
          } else if (kind === 'landing_tip_over') {
            const hitT = 0.72;
            const dirX = Math.sign(sFinal.vx || 1);
            const skidDust = makeParticles(group, 190, {
              origin: new THREE.Vector3(xTouch, 0.25, 0),
              normal: new THREE.Vector3(dirX * 0.85, 0.52, 0), worldScale: 0.05,
              gravity: new THREE.Vector3(0, -1.62 * 2.6, 0),
              speedMin: 6, speedMax: 18, elevMin: 0.3, elevMax: 1.05,
              size: 1.5, colorStart: 0xd0cbc4, colorEnd: 0x6a6b72,
              lifeMin: 0.9, lifeMax: 2.3, spawnWindow: 0.8, dust: true, additive: false, opacity: 0.72,
              floorPlane: { point: new THREE.Vector3(0, 0.05, 0), normal: new THREE.Vector3(0, 1, 0) }
            });
            const sparks = makeParticles(group, 90, {
              origin: new THREE.Vector3(xTouch + dirX * 1.8, 0.3, 0),
              normal: new THREE.Vector3(dirX * 0.6, 0.8, 0), worldScale: 0.05,
              gravity: new THREE.Vector3(0, -3.5, 0),
              speedMin: 4, speedMax: 13, size: 0.65,
              colorStart: 0xfff0b2, colorEnd: 0xff5a22, lifeMin: 0.4, lifeMax: 1.3, spawnWindow: 0.65
            });
            const distress = beacon(group, 0xff3b52, 3.0, xTouch + dirX * 3.8, 1.8, 0);
            settlement.ticker = (t) => {
              const age = t - hitT;
              d.lander.scale.setScalar(1);
              if (age < 0) {
                const u = t / hitT;
                const h = (1 - u) * 5.2;
                const x = xTouch - dirX * (1 - u) * Math.min(12, Math.abs(sFinal.vx) * 2.6);
                d.lander.position.set(x, h, 0);
                d.lander.rotation.set(0, 0, -dirX * 0.14);
                d.flame.visible = true;
                d.flame.scale.y = 2.6;
                d.flame.position.y = 0.61 - 1.3;
                d.shadow.position.set(x + h * 0.78, 0.06, -h * 0.45);
                d.shadow.scale.set(3.2, 1.75, 1);
                distress.visible = false;
                setSettlePhase('末段水平滑移未消除');
              } else {
                playSettleCue('tip_hit', 'warning');
                if (age > 0.95) playSettleCue('tip_slam', 'impact');
                d.flame.visible = false;
                const slip = easeShot(Math.min(1, age / 1.35));
                const tipU = easeShot(Math.min(1, age / 1.15));
                const slamBounce = age > 1.05 ? Math.exp(-(age - 1.05) * 6) * Math.abs(Math.sin((age - 1.05) * 14)) * 0.18 : 0;
                const angle = -dirX * (0.14 + tipU * 1.32 - slamBounce);
                const x = xTouch + dirX * slip * 3.4;
                const y = Math.max(1.22, 1.22 + (1 - tipU) * 0.45 + slamBounce * 0.5);
                d.lander.position.set(x, y * tipU, 0);
                d.lander.rotation.set(0, 0, angle);
                d.shadow.position.set(x, 0.06, 0);
                d.shadow.scale.set(4.6, 2.2, 1);
                distress.position.set(x + dirX * 2.9, 1.5, 0);
                distress.visible = Math.sin(age * 8) > 0;
                setSettlePhase(age < 1.15 ? '足垫剐蹭月面 · 着陆器倾覆！' : '着陆器侧翻倒地 · 无法起飞');
              }
              skidDust.update(age);
              sparks.update(age);
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const yaw = 0.25 + Math.min(0.95, t * 0.22);
                const pitch = 0.21;
                const dist = 20 * Math.max(1, 1.05 / aspect);
                const center = new THREE.Vector3(d.lander.position.x, 1.8, 0).multiplyScalar(0.05);
                const offset = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist * 0.05);
                applyShake(center, age - 1.0, 0.055, 6);
                pointCamera(center, offset, new THREE.Vector3(0, 1, 0), 0, 40);
              }
              settlement.canvasFocus = d.lander.position.clone().multiplyScalar(0.05);
            };
          } else {
            // landing_timeout: suspended above lunar ground, engine cuts out
            const warnLamp = beacon(group, 0xffae3d, 3.6, xTouch, sFinal.h + 4.2, 0);
            const dropLine = missionLine(group, [new THREE.Vector3(xTouch, sFinal.h, 0), new THREE.Vector3(xTouch, 0.1, 0)], 0xffae3d, 2.5);
            settlement.ticker = (t) => {
              playSettleCue('land_to', 'warning');
              const sputter = t < 1.1 && Math.sin(t * 28) > 0.25;
              d.lander.scale.setScalar(1);
              d.lander.position.set(xTouch, sFinal.h, 0);
              d.lander.rotation.set(0, 0, Math.sin(t * 1.4) * 0.05);
              d.flame.visible = sputter;
              d.flame.scale.y = 1.4;
              d.flame.position.y = 0.61 - 0.7;
              d.shadow.position.set(xTouch + sFinal.h * 0.78, 0.06, -sFinal.h * 0.45);
              d.shadow.scale.set(3.2, 1.75, 1);
              d.shadow.material.opacity = 0.74 / (1 + sFinal.h / 35);
              warnLamp.visible = Math.sin(t * 7) > 0;
              dropLine.visible = true;
              setSettlePhase(`到达 90 s 时限 · 距月面尚余 ${sFinal.h.toFixed(1)} m`);
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const yaw = 0.35 + t * 0.18;
                const dist = Math.max(24, sFinal.h * 1.85 + 16) * Math.max(1, 1.05 / aspect);
                const center = new THREE.Vector3(xTouch, sFinal.h * 0.55, 0).multiplyScalar(0.05);
                const offset = new THREE.Vector3(Math.sin(yaw) * 0.92, 0.36, Math.cos(yaw) * 0.92).multiplyScalar(dist * 0.05);
                pointCamera(center, offset, new THREE.Vector3(0, 1, 0), 0, 42);
              }
              settlement.canvasFocus = new THREE.Vector3(xTouch, sFinal.h, 0).multiplyScalar(0.05);
            };
          }

        // -----------------------------------------------------------------------
        // SCENE B: RENDEZVOUS & DOCKING (threeCtx.dock — local metres)
        // -----------------------------------------------------------------------
        } else if (outcome.scene === 'dock') {
          const d = threeCtx.dock ??= createDockScene();
          settlement.hostScene = d.scene;
          settlement.renderScene = d.scene;
          d.scene.add(group);
          const savedTrack = d.track.visible;
          const savedShipRot = d.ship.rotation.clone();
          settlement.restore = () => {
            d.track.visible = savedTrack;
            d.ship.rotation.copy(savedShipRot);
            d.ship.scale.setScalar(1);
            d.station.scale.setScalar(1);
          };
          d.track.visible = false;

          if (kind === 'docking_success' || kind === 'docking_timeout') {
            const lockT = 1.35;
            const isOk = kind === 'docking_success';
            // 8 radial docking lock indicator beacons around the collar seam
            const lockLamps = [];
            for (let i = 0; i < 8; i++) {
              const a = i * Math.PI / 4;
              const lamp = beacon(group, isOk ? 0x3affc8 : 0xffbe4a, 0.95, 0.22, 0.86 * Math.sin(a), 0.86 * Math.cos(a));
              lamp.visible = false;
              lockLamps.push(lamp);
            }
            // Sunlit vacuum equalization/vent mist puffing radially out from the docking seam!
            const ventMist = makeParticles(group, 110, {
              origin: new THREE.Vector3(0.22, 0, 0),
              normal: new THREE.Vector3(1, 0, 0),
              originSpread: 0.72,
              speedMin: 1.2, speedMax: 4.0,
              elevMin: -0.22, elevMax: 0.22,
              size: 0.92, colorStart: 0xe6fbff, colorEnd: 0x72c8f0,
              lifeMin: 1.2, lifeMax: 2.8, spawnWindow: 0.55,
              dust: true, additive: true, opacity: 0.42
            });
            const sealRing = makeRingPulse(group, 0.76, 0.90, isOk ? 0x3effcf : 0xffbe4a);
            sealRing.rotation.y = Math.PI / 2;
            sealRing.position.set(0.22, 0, 0);

            settlement.ticker = (t) => {
              const pullU = easeShot(Math.min(1, t / lockT));
              const lockVal = 0.52 + 0.48 * pullU;
              const post = t - lockT;
              d.ship.scale.setScalar(1);
              d.station.scale.setScalar(1);
              d.ship.position.set(0.08 + 0.14 * pullU, 0, 0);
              d.ship.rotation.set(0, 0, 0);
              d.collar.position.x = 0.08 + 0.14 * pullU;
              for (const { hook, y, z } of d.hooks) {
                hook.position.set(0.16 - 0.22 * lockVal, y * (0.88 - 0.13 * lockVal), z * (0.88 - 0.13 * lockVal));
              }
              if (post >= 0) {
                playSettleCue('dock_latch', isOk ? 'dock_lock' : 'warning');
                setSettleFlash(Math.exp(-post * 10) * (isOk ? 0.32 : 0.22), isOk ? 'shutter' : 'warning');
                for (const lamp of lockLamps) {
                  lamp.visible = true;
                  lamp.material.opacity = isOk ? (0.72 + 0.28 * Math.sin(post * 4)) : (0.35 + 0.65 * (Math.sin(post * 7) > 0 ? 1 : 0));
                }
                const rU = Math.min(1, post / 1.4);
                sealRing.visible = rU < 1;
                sealRing.scale.setScalar(1 + rU * 2.6);
                sealRing.material.opacity = (1 - rU) * 0.85;
              } else {
                sealRing.visible = false;
              }
              ventMist.update(post - 0.15);
              d.earth.rotation.y = -3.24 + (state.simTime + t * 8) * 0.0011;
              d.clouds.rotation.y = (state.simTime + t * 8) * 0.00115;
              setSettlePhase(post < 0 ? '对接机构拉紧中' : post < 1.3 ? '8 组锁钩刚性锁定 · 通道气密检漏' : isOk ? '组合体稳定在轨飞行' : '机械锁紧完成 · 超出任务时限');

              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const fit = Math.max(1, 1.25 / aspect);
                const pullback = easeShot(Math.max(0, post - 0.35) / 3.2);
                const center = new THREE.Vector3(THREE.MathUtils.lerp(0.2, 2.8, pullback), 0, 0);
                const yaw = THREE.MathUtils.lerp(0.24, -0.45, pullback) + Math.max(0, t - outcome.duration) * 0.1;
                const pitch = THREE.MathUtils.lerp(0.14, 0.29, pullback);
                const dist = THREE.MathUtils.lerp(3.6, 25.5, pullback) * fit;
                const off = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist);
                applyShake(center, post, 0.065, 11);
                pointCamera(center, off, new THREE.Vector3(0, 1, 0), -0.06 + 0.12 * pullback, THREE.MathUtils.lerp(34, 40, pullback));
              }
              d.earth.position.set(threeCtx.camera.position.x, threeCtx.camera.position.y - 150, threeCtx.camera.position.z);
              d.clouds.position.copy(d.earth.position); d.air.position.copy(d.earth.position);
              d.sky.position.copy(threeCtx.camera.position);
              settlement.canvasFocus = new THREE.Vector3(0.22, 0, 0);
            };
          } else if (kind === 'docking_retreat') {
            // Retro RCS nitrogen plumes firing forward (+X) as visiting vehicle backs cleanly away!
            const rcsGroup = new THREE.Group();
            group.add(rcsGroup);
            const rcsCones = [];
            for (const [y, z] of [[0.92, 0.7], [-0.92, 0.7], [0.92, -0.7], [-0.92, -0.7]]) {
              const cone = makeBeamCone(rcsGroup, 0.05, 0.42, 2.8, 0xb8f3ff, 0.65);
              cone.mesh.rotation.z = Math.PI / 2;
              cone.mesh.position.set(-0.75, y, z);
              rcsCones.push(cone);
            }
            const warnStrobe = beacon(rcsGroup, 0xffaa2b, 1.8, -0.2, 1.15, 0);
            const stationStrobe = beacon(group, 0xffaa2b, 1.9, 0.2, 1.2, 0);
            // Alignment mismatch laser if safety auto-abort
            let alignGuide = null;
            if (!outcome.detail.manual) {
              alignGuide = missionLine(group, [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-26, 0, 0)], 0xff5a6e, 0.8);
            }
            const startY = res.offset, startAng = res.yaw * DEG2RAD;
            settlement.ticker = (t) => {
              playSettleCue('dock_retreat', 'warning');
              const u = easeShot(Math.min(1, t / 4.2));
              const xShip = THREE.MathUtils.lerp(-5.0, -24.0, u);
              const yShip = THREE.MathUtils.lerp(startY, 0, Math.min(1, u * 1.4));
              const ang = THREE.MathUtils.lerp(startAng, 0, Math.min(1, u * 1.4));
              d.ship.scale.setScalar(1); d.station.scale.setScalar(1);
              d.ship.position.set(xShip, yShip, 0);
              d.ship.rotation.set(0, 0, ang);
              d.collar.position.x = 0;
              for (const { hook, y, z } of d.hooks) hook.position.set(0.16, y * 0.88, z * 0.88);
              rcsGroup.position.copy(d.ship.position);
              rcsGroup.rotation.copy(d.ship.rotation);
              const firing = t < 2.2;
              for (const c of rcsCones) {
                c.mesh.visible = firing;
                c.mat.uniforms.uTime.value = t * 4;
                c.mat.uniforms.uOpacity.value = firing ? (0.45 + 0.25 * Math.sin(t * 24)) * (1 - t / 2.4) : 0;
              }
              const blink = Math.sin(t * 7.5) > 0;
              warnStrobe.visible = blink;
              stationStrobe.visible = !blink;
              d.earth.rotation.y = -3.24 + (state.simTime + t * 8) * 0.0011;
              d.clouds.rotation.y = (state.simTime + t * 8) * 0.00115;
              setSettlePhase(firing ? '前向姿控反推点火 · 中止靠拢' : '已撤离至 30 m 安全停泊位');

              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const center = new THREE.Vector3(xShip * 0.48 + 1.5, 0, 0);
                const yaw = -0.35 + 0.35 * u;
                const pitch = 0.22 + 0.08 * u;
                const dist = Math.max(20, Math.abs(xShip) * 1.45 + 10) * Math.max(1, 1.2 / aspect);
                const off = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist);
                pointCamera(center, off, new THREE.Vector3(0, 1, 0), -0.05, 40);
              }
              d.earth.position.set(threeCtx.camera.position.x, threeCtx.camera.position.y - 150, threeCtx.camera.position.z);
              d.clouds.position.copy(d.earth.position); d.air.position.copy(d.earth.position);
              d.sky.position.copy(threeCtx.camera.position);
              settlement.canvasFocus = d.ship.position.clone();
            };
          } else {
            // docking_fuel_abort: sputtering thruster dies, vehicle tumbles powerlessly past station
            const live0 = res.stateAt(res.endTime);
            const startPos = new THREE.Vector3(Math.max(-24, Math.min(-6, live0.y)), Math.max(-5, Math.min(5, live0.x)), 0);
            const cough = makeParticles(group, 45, {
              origin: startPos.clone().add(new THREE.Vector3(-5.2, 0, 0)),
              normal: new THREE.Vector3(-1, 0, 0),
              speedMin: 1.5, speedMax: 5.5, elevMin: 1.1, elevMax: 1.55,
              size: 0.85, colorStart: 0xaadfff, colorEnd: 0x3b6891,
              lifeMin: 0.4, lifeMax: 1.0, spawnWindow: 0.7, dust: true, additive: true, opacity: 0.5
            });
            const deadLamp = beacon(group, 0xff2b48, 2.0, 0, 0, 0);
            settlement.ticker = (t) => {
              playSettleCue('dock_fuel', 'drift');
              d.ship.scale.setScalar(1); d.station.scale.setScalar(1);
              d.ship.position.set(startPos.x - t * 1.45, startPos.y + t * 0.58, t * 0.42);
              d.ship.rotation.set(t * 0.19, -t * 0.14, t * 0.24);
              d.collar.position.x = 0;
              cough.update(t);
              deadLamp.position.copy(d.ship.position).add(new THREE.Vector3(0, 1.3, 0));
              deadLamp.visible = Math.sin(t * 8) > 0.2;
              setSettlePhase(t < 1.1 ? '推进剂耗尽 · 姿控熄火' : '飞船失稳翻滚 · 漂离目标站');
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const center = d.ship.position.clone().lerp(new THREE.Vector3(2, 0, 0), 0.35);
                const dist = (22 + t * 2.2) * Math.max(1, 1.2 / aspect);
                pointCamera(center, new THREE.Vector3(-0.35, 0.26, 0.9).normalize().multiplyScalar(dist), new THREE.Vector3(0, 1, 0), 0.04, 41);
              }
              d.earth.position.set(threeCtx.camera.position.x, threeCtx.camera.position.y - 150, threeCtx.camera.position.z);
              d.clouds.position.copy(d.earth.position); d.air.position.copy(d.earth.position);
              d.sky.position.copy(threeCtx.camera.position);
              settlement.canvasFocus = d.ship.position.clone();
            };
          }

        // -----------------------------------------------------------------------
        // SCENE C: REENTRY GROUND TOUCHDOWN / CRASH / OVERLOAD (threeCtx.landingScene)
        // -----------------------------------------------------------------------
        } else if (outcome.scene === 'return_ground') {
          threeCtx.capsule ??= createReturnVehicle();
          const ls = threeCtx.landingScene ??= createLandingScene();
          settlement.hostScene = ls.scene;
          settlement.renderScene = ls.scene;
          ls.scene.add(group);
          const cap = threeCtx.capsule;
          const settleCloth = landingCanopy(cap.chute);
          if (cap.root.parent !== ls.scene) ls.scene.add(cap.root);
          dom.viewport3d.classList.add('landing');
          settlement.restore = () => {
            settleCloth(0);
            cap.chute.rotation.set(0, 0, 0);
            cap.chute.position.set(0, 0.84, 0);
            cap.chute.scale.set(1, 1, 1);
            cap.root.rotation.set(0, 0, 0);
            cap.shield.emissive.setRGB(0, 0, 0);
            cap.skin.emissive.setRGB(0, 0, 0);
            cap.glow.material.opacity = 0;
            cap.wake.group.visible = false;
            dom.viewport3d.classList.remove('landing');
          };

          const entry = res.entryEvent;
          const liveEnd = res.stateAt(res.endTime);
          const lonEnd = entry ? Math.atan2(liveEnd.r[1], liveEnd.r[0]) - Math.atan2(entry.r[1], entry.r[0]) : 0;
          const baseTravel = entry ? -RE * (lonEnd - EARTH_RATE * (liveEnd.t - entry.time)) : 0;
          cap.root.visible = true;
          cap.root.scale.setScalar(1);
          cap.service.visible = false;
          cap.jet.visible = false;
          cap.wake.group.visible = false;
          cap.glow.material.opacity = 0;
          cap.skin.color.setRGB(0.45, 0.38, 0.33); // charred post-reentry skin

          if (kind === 'reentry_success') {
            const touchT = 1.4, ignition = .42;
            const jets = new THREE.Group();
            group.add(jets);
            for(let i=0;i<4;i++){
              const a=i*Math.PI/2+.55;
              const nozzle=new THREE.Group();
              nozzle.position.set(.78*Math.cos(a),0,.78*Math.sin(a));
              nozzle.rotation.set(-.28*Math.sin(a),0,.28*Math.cos(a));
              jets.add(nozzle);
              makeBeamCone(nozzle,.11,.32,1,0xff761b,1);
              makeBeamCone(nozzle,.08,.14,.85,0xfff7cf,1);
            }
            cap.chute.scale.setScalar(1);
            const steppeDust = makeParticles(group, 150, {
              origin: new THREE.Vector3(0, 0.25, 0),
              normal: new THREE.Vector3(0, 1, 0),
              originSpread: 0.9,
              gravity: new THREE.Vector3(0.45, -0.35, 0.15), // gentle steppe breeze + settling
              speedMin: 1.6, speedMax: 5.2, elevMin: 0.08, elevMax: 0.42,
              size: 2.0, colorStart: 0xf5e5c8, colorEnd: 0xcab38b,
              lifeMin: 1.8, lifeMax: 3.8, spawnWindow: 0.55, drag: 0.72,
              dust: true, additive: false, opacity: 0.44,
              floorPlane: { point: new THREE.Vector3(0, 0.12, 0), normal: new THREE.Vector3(0, 1, 0) }
            });
            const recBeacon = beacon(group, 0x3dffbe, 2.2, 0, 2.0, 0);
            const recRing = makeRingPulse(group, 1.72, 1.88, 0x4bffce);
            recRing.rotation.x = -Math.PI / 2;
            recRing.position.set(0, 0.09, 0);
            settlement.ticker = (t) => {
              const post = t - touchT;
              // Constant descent until ignition, then brake to a gentle contact.
              const burn = Math.max(0, Math.min(1, 1+post/ignition));
              const clearance = Math.max(0, 4.4 - 3.6*t + .64*burn*burn);
              const rock = post > 0 ? Math.exp(-post*3.2)*Math.sin(post*8.5)*.07 : Math.sin(t*2.2)*.04*(1-burn);
              cap.root.position.set(0, .898 + clearance, 0);
              cap.root.rotation.set(0, .35, rock, 'ZXY');
              jets.visible = post<0 && burn>0;
              jets.position.y = clearance+.09;
              jets.scale.y = Math.min(1.45, jets.position.y);
              cap.chute.visible = true;
              const collapse = Math.min(1,Math.max(0,post/2.8));
              settleCloth(collapse);
              cap.shield.emissive.setRGB(0.18 * Math.exp(-t * 0.3), 0.03 * Math.exp(-t * 0.3), 0);
              ls.ground.material.uniforms.alt.value = clearance;
              ls.ground.visible = true;
              ls.tufts.material.opacity = 1;
              ls.fill.intensity = 1.35;
              ls.bounce.position.set(0,.35,0);
              ls.bounce.intensity = jets.visible ? 5 : 0;
              ls.sky.material.uniforms.heightKm.value = clearance * 0.001;
              ls.sky.material.uniforms.travel.value = baseTravel;

              steppeDust.update(post + ignition*.75);
              if (post >= 0) {
                playSettleCue('reentry_ok', 'touchdown');
                recBeacon.visible = Math.sin(post * 7) > -0.2;
                const pU = (post % 2.1) / 2.1;
                recRing.visible = true;
                recRing.scale.setScalar(0.8 + pU * 3.8);
                recRing.material.opacity = (1 - pU) * 0.72;
              } else {
                recBeacon.visible = false; recRing.visible = false;
              }
              setSettlePhase(post < -ignition ? '伞降末段 · 即将触地' : post < 0 ? '反推火箭点火 · 缓冲减速' : post < 2.8 ? '平稳触地 · 主伞随风放气倒伏' : '着陆安全 · 回收信标已开启');
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const pull = easeShot(Math.max(0, post) / 3.4);
                const yaw = -.35 + .55 * easeShot(t / outcome.duration);
                const pitch = THREE.MathUtils.lerp(.18, .34, pull);
                const dist = THREE.MathUtils.lerp(18.5, 10.8, pull) * Math.max(1, 1.32 / aspect);
                const center = new THREE.Vector3(pull*2.85, .85 + clearance + (1-easeShot(collapse))*3.4, -pull);
                const off = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist);
                applyShake(center, post, 0.12, 7.5);
                pointCamera(center, off, new THREE.Vector3(0, 1, 0), 0, 39);
              }
              ls.sky.position.copy(threeCtx.camera.position);
              settlement.canvasFocus = cap.root.position.clone();
            };
          } else if (kind === 'reentry_crash') {
            const hitT = 0.58;
            const impact = makeImpactBundle(group, new THREE.Vector3(0, 0.15, 0), new THREE.Vector3(0, 1, 0), 2.4, {
              gravity: new THREE.Vector3(0, -9.8, 0), smokeUp: true,
              sparkCount: 160, dustCount: 190, shardCount: 16,
              dustColorStart: 0x8a6d4b, dustColorEnd: 0x262220, dustOpacity: 0.78, dustSize: 2.3,
              shardPalette: [0x2a1f1c, 0x8f8880, 0xb83a1b, 0x3b3532],
              floorY: 0.12, floorPlane: { point: new THREE.Vector3(0, 0.08, 0), normal: new THREE.Vector3(0, 1, 0) },
              lightPower: 16
            });
            const smoke = makeParticles(group, 110, {
              origin: new THREE.Vector3(0, 0.4, 0),
              normal: new THREE.Vector3(0.18, 1, 0.08),
              originSpread: 1.2,
              gravity: new THREE.Vector3(0.4, 0.7, 0.1),
              speedMin: 1.1, speedMax: 3.4, elevMin: 0.75, elevMax: 1.52,
              size: 2.8, colorStart: 0x3d3531, colorEnd: 0x161414,
              lifeMin: 1.8, lifeMax: 3.6, spawnWindow: 2.5, loop: true, drag: 0.45,
              dust: true, additive: false, opacity: 0.62
            });
            settlement.ticker = (t) => {
              const age = t - hitT;
              cap.chute.visible = !outcome.detail.locked && age < 0;
              if (cap.chute.visible) cap.chute.scale.set(0.35, 0.25, 0.35);
              if (age < 0) {
                const u = t / hitT;
                const h = (1 - u * u) * 38;
                cap.root.position.set(-h * 0.22, 0.898 + h, 0);
                cap.root.rotation.set(0, 0.3, -0.24, 'ZXY');
                ls.ground.material.uniforms.alt.value = h;
                setSettlePhase(outcome.detail.locked ? '开伞锁止 · 无伞高速俯冲！' : '开伞过晚 · 减速不足坠落！');
              } else {
                playSettleCue('ret_crash', 'impact');
                setSettleFlash(Math.exp(-age * 7) * 0.95);
                const k = easeShot(Math.min(1, age / 0.25));
                cap.root.position.set(0.25, 0.46, 0);
                cap.root.rotation.set(0.22 * k, 0.4, 0.74 * k, 'ZXY');
                cap.shield.emissive.setRGB(1.4 * Math.exp(-age * 0.5), 0.24 * Math.exp(-age * 0.5), 0.02);
                ls.ground.material.uniforms.alt.value = 0;
                setSettlePhase(age < 1.8 ? `猛烈撞地！触地速率 ${outcome.detail.speed.toFixed(0)} m/s` : '返回舱坠毁 · 地面起烟损毁');
              }
              ls.ground.visible = true; ls.tufts.material.opacity = 1; ls.fill.intensity = 1.2;
              ls.bounce.position.set(0, 1.5, 0);
              ls.bounce.intensity = age >= 0 ? Math.exp(-age * 2.4) * 5 : 0;
              ls.sky.material.uniforms.heightKm.value = Math.max(0, cap.root.position.y - 0.9) * 0.001;
              ls.sky.material.uniforms.travel.value = baseTravel;
              impact.update(age);
              smoke.update(age - 0.25);
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const yaw = -0.3 + Math.min(1.1, t * 0.22);
                const dist = (age < 0 ? 15 : 11.5 + 4.5 * easeShot(age / 3.5)) * Math.max(1, 1.08 / aspect);
                const center = new THREE.Vector3(0, age < 0 ? Math.min(18, cap.root.position.y * 0.75) : 1.8, 0);
                const off = new THREE.Vector3(Math.sin(yaw) * 0.94, 0.28, Math.cos(yaw) * 0.94).multiplyScalar(dist);
                applyShake(center, age, 0.42, 4.8);
                pointCamera(center, off, new THREE.Vector3(0, 1, 0), 0, 42);
              }
              ls.sky.position.copy(threeCtx.camera.position);
              settlement.canvasFocus = cap.root.position.clone();
            };
          } else if (kind === 'reentry_overload') {
            const scorchSmoke = makeParticles(group, 95, {
              origin: new THREE.Vector3(0, 0.35, 0),
              normal: new THREE.Vector3(0.15, 1, 0),
              originSpread: 0.95,
              gravity: new THREE.Vector3(0.35, 0.5, 0.08),
              speedMin: 0.8, speedMax: 2.2, elevMin: 0.85, elevMax: 1.5,
              size: 1.9, colorStart: 0x453935, colorEnd: 0x1a1718,
              lifeMin: 1.6, lifeMax: 3.2, spawnWindow: 2.2, loop: true, drag: 0.4,
              dust: true, additive: false, opacity: 0.52
            });
            const warnLamp = beacon(group, 0xff3a48, 2.4, 0, 1.9, 0);
            settlement.ticker = (t) => {
              playSettleCue('ret_over', 'warning');
              cap.root.position.set(0, 0.898, 0);
              cap.root.rotation.set(0, .3, 0);
              cap.chute.visible = true;
              cap.chute.scale.setScalar(1);
              settleCloth(1);
              cap.skin.color.setRGB(0.25, 0.20, 0.18); // heavily charred!
              const glow = 0.65 + 0.35 * Math.sin(t * 4.5);
              cap.shield.emissive.setRGB(2.2 * glow, 0.34 * glow, 0.04);
              warnLamp.visible = Math.sin(t * 7.5) > 0;
              ls.ground.material.uniforms.alt.value = 0; ls.ground.visible = true; ls.tufts.material.opacity = 1;
              ls.fill.intensity = 1.25; ls.bounce.position.set(0, 0.6, 0.8); ls.bounce.intensity = 1.8 * glow;
              ls.sky.material.uniforms.heightKm.value = 0; ls.sky.material.uniforms.travel.value = baseTravel;
              scorchSmoke.update(t);
              setSettlePhase(`峰值过载达 ${outcome.detail.peakG.toFixed(1)} g · 防热盾严重烧蚀`);
              if (settlement.cameraLock) {
                const yaw = -0.5 + t * 0.32;
                const dist = 7.4 * Math.max(1, 1.08 / threeCtx.camera.aspect);
                pointCamera(new THREE.Vector3(0, 1.05, 0), new THREE.Vector3(Math.sin(yaw) * 0.96, 0.22, Math.cos(yaw) * 0.96).multiplyScalar(dist), new THREE.Vector3(0, 1, 0), 0, 38);
              }
              ls.sky.position.copy(threeCtx.camera.position);
              settlement.canvasFocus = cap.root.position.clone();
            };
          } else {
            // reentry_timeout: suspended aloft when clock expired
            const hKm = liveEnd.elements.alt;
            const clearance = 32 * Math.log1p(hKm * 1000 / 32);
            const warnLamp = beacon(group, 0xffbe4a, 2.6, 0, 0.9 + clearance + 1.2, 0);
            settlement.ticker = (t) => {
              playSettleCue('ret_to', 'warning');
              cap.root.position.set(0, 0.898 + clearance, 0);
              cap.root.rotation.set(0.05 * Math.cos(t), 0.3, 0.06 * Math.sin(t * 1.2), 'ZXY');
              cap.chute.visible = liveEnd.inflation > 0;
              cap.chute.scale.set(liveEnd.inflation, easeShot(liveEnd.inflation * 2.1), liveEnd.inflation);
              warnLamp.visible = Math.sin(t * 7) > 0;
              ls.ground.material.uniforms.alt.value = clearance;
              ls.ground.visible = clearance < 118;
              ls.tufts.material.opacity = 1 - easeShot(clearance / 25);
              ls.fill.intensity = 0.95; ls.bounce.intensity = 0;
              ls.sky.material.uniforms.heightKm.value = hKm; ls.sky.material.uniforms.travel.value = baseTravel;
              setSettlePhase(`到达时限 · 仍滞空于 ${(hKm * 1000).toFixed(0)} m`);
              if (settlement.cameraLock) {
                const yaw = -0.3 + t * 0.25;
                const dist = (14 + liveEnd.inflation * 12) * Math.max(1, 1.08 / threeCtx.camera.aspect);
                pointCamera(new THREE.Vector3(0, clearance + 3.5 * liveEnd.inflation, 0),
                  new THREE.Vector3(Math.sin(yaw) * 0.92, 0.34, Math.cos(yaw) * 0.92).multiplyScalar(dist), new THREE.Vector3(0, 1, 0), 0, 40);
              }
              ls.sky.position.copy(threeCtx.camera.position);
              settlement.canvasFocus = cap.root.position.clone();
            };
          }

        // -----------------------------------------------------------------------
        // SCENE D: DEEP SPACE — L1 HALO & ASTEROID FLYBY (threeCtx.deep)
        // -----------------------------------------------------------------------
        } else if (outcome.scene === 'deep') {
          const d = threeCtx.deep ??= createDeepView();
          settlement.hostScene = d.scene;
          settlement.renderScene = d.scene;
          d.scene.add(group);
          const savedCraftVis = d.craft.visible;
          const savedCraftRot = d.craft.rotation.clone();
          const hiddenMarkers = [];
          for (const ch of d.tracks.children) {
            if (ch.isMesh && ch.visible) { ch.visible = false; hiddenMarkers.push(ch); }
          }
          settlement.restore = () => {
            d.craft.visible = savedCraftVis;
            d.craft.rotation.copy(savedCraftRot);
            for (const ch of hiddenMarkers) ch.visible = true;
          };

          if (kind === 'l1_success') {
            const pts = Array.from({ length: 181 }, (_, i) => d.pos(l1Model.orbit(TWO_PI * i / 180)));
            const comet = makeCometPulse(group, pts, 0x45ffce, 0.045);
            const lockRing = makeRingPulse(group, 0.04, 0.055, 0x45ffce);
            lockRing.rotation.x = -Math.PI / 2;
            const dlRing = makeRingPulse(group, 0.015, 0.025, 0x62d9ff);
            dlRing.rotation.y = Math.PI / 2;
            settlement.ticker = (t) => {
              playSettleCue('l1_ok', 'success');
              const s = res.stateAt(res.endTime);
              const p = d.pos(s);
              d.craft.visible = true;
              d.craft.position.copy(p);
              d.craft.scale.setScalar(0.45);
              d.craft.up.set(0, 1, 0);
              d.craft.lookAt(-3, 0, p.z);
              comet.update((t * 0.22) % 1, 0.95);
              const lU = (t * 0.55) % 1;
              lockRing.position.copy(p);
              lockRing.scale.setScalar(0.6 + lU * 2.5);
              lockRing.material.opacity = (1 - lU) * 0.85;
              const dU = (t * 0.7) % 1;
              dlRing.position.set(p.x + dU * 0.45, 0, p.z);
              dlRing.scale.setScalar(0.8 + dU * 4.0);
              dlRing.material.opacity = (1 - dU) * 0.75;
              setSettlePhase(t < 2.2 ? '30 天日地 L1 标称环锁定' : '微弱平衡态稳定保持 · 遥测回传');
              if (settlement.cameraLock) {
                const yaw = 1.05 + t * 0.22;
                const pitch = 0.82 - 0.22 * easeShot(t / outcome.duration);
                const dist = THREE.MathUtils.lerp(2.6, 1.55, easeShot(t / outcome.duration)) * Math.max(1, 1.1 / threeCtx.camera.aspect);
                const center = p.clone().multiplyScalar(0.45);
                const off = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist);
                pointCamera(center, off, new THREE.Vector3(0, 1, 0), 0, 42);
              }
              settlement.canvasFocus = p;
            };
          } else if (kind === 'l1_diverge') {
            const sEnd = res.stateAt(res.endTime);
            const p0 = d.pos(sEnd);
            const pNom = d.pos(sEnd.nominal);
            const driftDir = p0.clone().sub(pNom);
            if (driftDir.lengthSq() < 1e-6) driftDir.set(1, 0, 0.4);
            driftDir.normalize();
            const divLine = new THREE.Line(
              new THREE.BufferGeometry().setFromPoints([pNom.clone(), p0.clone()]),
              new THREE.LineBasicMaterial({ color: 0xff5a6e, toneMapped: false })
            );
            group.add(divLine);
            const distress = beacon(group, 0xff4560, 0.14, p0.x, p0.y, p0.z);
            settlement.ticker = (t) => {
              playSettleCue('l1_div', 'drift');
              const p = p0.clone().addScaledVector(driftDir, t * 0.18);
              d.craft.visible = true;
              d.craft.position.copy(p);
              d.craft.scale.setScalar(0.42);
              d.craft.rotation.set(t * 0.45, t * 0.62, t * 0.31);
              divLine.geometry.setFromPoints([pNom, p]);
              distress.position.copy(p);
              distress.visible = Math.sin(t * 7) > 0;
              setSettlePhase(t < 2.0 ? '残差沿不稳定流形指数放大' : '脱离 L1 鞍点 · 飘向深空失联');
              if (settlement.cameraLock) {
                const yaw = 1.1 + t * 0.12;
                const dist = (2.2 + t * 0.25) * Math.max(1, 1.1 / threeCtx.camera.aspect);
                const center = p.clone().lerp(new THREE.Vector3(), 0.4);
                pointCamera(center, new THREE.Vector3(Math.sin(yaw) * 0.65, 0.72, Math.cos(yaw) * 0.65).multiplyScalar(dist), new THREE.Vector3(0, 1, 0), 0, 42);
              }
              settlement.canvasFocus = p;
            };
          } else if (kind === 'asteroid_impact') {
            const hitT = 0.78;
            const sHit = res.encounter;
            const hitPos = d.pos(sHit);
            const rockR = sc.radius / d.unit;
            const n = hitPos.clone().normalize();
            const surfPos = n.clone().multiplyScalar(rockR);
            const vPre = d.pos(res.stateAt(Math.max(0, sHit.t - 120)));
            const appDir = surfPos.clone().sub(vPre).normalize();
            const impact = makeImpactBundle(group, surfPos, n, rockR * 0.65, {
              space: true, vacuum: true, rocky: true,
              sparkCount: 190, dustCount: 140, shardCount: 18,
              dustColorStart: 0xd9c2ae, dustColorEnd: 0x5c4e46,
              speedMul: 3.2, lightPower: 14
            });
            settlement.ticker = (t) => {
              const age = t - hitT;
              if (age < 0) {
                const u = t / hitT;
                const p = surfPos.clone().addScaledVector(appDir, -(1 - u) * rockR * 5.2);
                d.craft.visible = true;
                d.craft.position.copy(p);
                d.craft.scale.setScalar(rockR * 3.8);
                d.craft.up.set(0, 1, 0);
                d.craft.lookAt(surfPos);
                setSettlePhase('末段高速迫近小行星表面！');
              } else {
                playSettleCue('ast_hit', 'impact');
                setSettleFlash(Math.exp(-age * 7) * 0.92);
                d.craft.visible = false;
                setSettlePhase(age < 1.8 ? '剧烈撞击小行星！探测器解体' : '表面新撞击坑 · 碎屑向深空扩散');
              }
              impact.update(age);
              if (settlement.cameraLock) {
                const side = new THREE.Vector3(-n.z, 0.45, n.x).normalize();
                const dist = rockR * (age < 0 ? 7.8 : 6.4 + 3.2 * easeShot(age / 3.5)) * Math.max(1, 1.1 / threeCtx.camera.aspect);
                const center = surfPos.clone().multiplyScalar(0.72);
                const off = n.clone().multiplyScalar(0.55).addScaledVector(side, 0.85).normalize().multiplyScalar(dist);
                applyShake(center, age, rockR * 0.35, 5.2);
                pointCamera(center, off, new THREE.Vector3(0, 1, 0), 0, 38);
              }
              settlement.canvasFocus = surfPos;
            };
          } else if (kind === 'asteroid_success' || kind === 'asteroid_miss_photo') {
            const isOk = kind === 'asteroid_success';
            const tClose = res.encounter.t;
            const tPhoto = res.photo?.t ?? tClose;
            const tStart = Math.max(0, Math.min(tClose, tPhoto) - 210);
            const tEnd = Math.min(res.endTime, Math.max(tClose, tPhoto) + 220);
            const spanT = Math.max(120, tEnd - tStart);
            const photoRealT = Math.max(0.6, Math.min(3.4, ((tPhoto - tStart) / spanT) * 3.8));
            const rockR = sc.radius / d.unit;
            const coneDist = d.pos(res.stateAt(tPhoto)).length();
            const lidar = makeBeamCone(group, rockR * 0.14, rockR * 1.55, Math.max(0.05, coneDist), isOk ? 0x52ffe0 : 0xffaa38, isOk ? 0.44 : 0.34);
            const shutterFlare = beacon(group, isOk ? 0xd0ffff : 0xffcf70, rockR * 2.4, 0, 0, 0);
            const scanRing = makeRingPulse(group, rockR * 1.04, rockR * 1.18, isOk ? 0x52ffe0 : 0xff6262);
            const dlRing = makeRingPulse(group, rockR * 0.4, rockR * 0.6, 0x62d9ff);

            settlement.ticker = (t) => {
              const flyU = Math.min(1, t / 4.2);
              const simT = tStart + flyU * spanT;
              const p = d.pos(res.stateAt(simT));
              d.craft.visible = true;
              d.craft.position.copy(p);
              d.craft.scale.setScalar(Math.max(0.08, p.length() * 0.45));
              d.craft.up.set(0, 1, 0);
              // On success, optics point straight at asteroid; on miss_photo, camera fires sideways along -Y into empty space!
              if (isOk) {
                d.craft.lookAt(0, 0, 0);
              } else {
                d.craft.lookAt(p.x, 0, 0);
              }
              const photoAge = t - photoRealT;
              if (photoAge >= 0) {
                playSettleCue('ast_shutter', isOk ? 'shutter' : 'warning');
                if (isOk) setSettleFlash(Math.exp(-photoAge * 11) * 0.55, 'shutter');
                const coneFade = Math.exp(-photoAge * 1.15);
                lidar.mesh.visible = coneFade > 0.02;
                lidar.mat.uniforms.uTime.value = photoAge * 3;
                lidar.mat.uniforms.uOpacity.value = (isOk ? 0.52 : 0.40) * coneFade;
                const targetPt = isOk ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(p.x, 0, 0);
                const dirToTgt = targetPt.clone().sub(p);
                const len = Math.max(0.04, dirToTgt.length());
                lidar.mesh.position.copy(p);
                lidar.mesh.scale.set(1, len / Math.max(0.05, coneDist), 1);
                lidar.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dirToTgt.normalize());

                shutterFlare.position.copy(p);
                shutterFlare.visible = photoAge < 0.35;
                shutterFlare.material.opacity = Math.exp(-photoAge * 9);

                scanRing.visible = isOk && photoAge < 2.2;
                scanRing.position.set(0, 0, 0);
                scanRing.lookAt(threeCtx.camera.position);
                scanRing.scale.setScalar(1 + photoAge * 0.65);
                scanRing.material.opacity = Math.max(0, 1 - photoAge / 2.2) * 0.85;

                const dU = Math.max(0, photoAge - 0.8);
                dlRing.visible = isOk && dU > 0;
                const dLoop = (dU * 0.8) % 1;
                dlRing.position.copy(p).add(new THREE.Vector3(0, dLoop * 0.14, 0));
                dlRing.rotation.x = Math.PI / 2;
                dlRing.scale.setScalar(0.5 + dLoop * 3.5);
                dlRing.material.opacity = (1 - dLoop) * 0.8;
              } else {
                lidar.mesh.visible = false; shutterFlare.visible = false; scanRing.visible = false; dlRing.visible = false;
              }
              setSettlePhase(photoAge < 0 ? '接近最近飞越点 · 光学相机预备'
                : isOk ? (photoAge < 1.5 ? '快门曝光！小行星地形扫描中' : '高清图像获取完成 · 深空回传')
                : '快门触发 · 视场偏离小行星对空曝光！');
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const center = p.clone().multiplyScalar(0.45);
                const dist = Math.max(rockR * 10, p.length() * 2.45) * Math.max(1, 1.15 / aspect);
                const yaw = 0.25 + flyU * 0.55;
                const off = new THREE.Vector3(Math.sin(yaw) * 0.65, 0.72, Math.cos(yaw) * 0.65).multiplyScalar(dist);
                pointCamera(center, off, new THREE.Vector3(0, 1, 0), 0, 40);
              }
              settlement.canvasFocus = p;
            };
          } else {
            // asteroid_unsafe_graze or asteroid_far_miss
            const isGraze = kind === 'asteroid_unsafe_graze';
            const rockR = sc.radius / d.unit;
            const dangerR = (sc.radius + 20) / d.unit;
            const dangerSphere = new THREE.Mesh(
              new THREE.SphereGeometry(dangerR, 28, 18),
              new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: isGraze ? 0.22 : 0.08, wireframe: true, toneMapped: false })
            );
            group.add(dangerSphere);
            const tClose = res.encounter.t;
            const pClose = d.pos(res.encounter);
            const gaugeLine = missionLine(group, [new THREE.Vector3(), pClose], isGraze ? 0xff4560 : 0xffbe4a, 0.008);
            const warnHalo = makeRingPulse(group, rockR * 0.6, rockR * 0.8, isGraze ? 0xff3b52 : 0xffbe4a);
            settlement.ticker = (t) => {
              playSettleCue('ast_miss', isGraze ? 'warning' : 'drift');
              const u = Math.min(1, t / 4.2);
              const simT = Math.max(0, Math.min(res.endTime, tClose - 180 + u * 360));
              const p = d.pos(res.stateAt(simT));
              d.craft.visible = true;
              d.craft.position.copy(p);
              d.craft.scale.setScalar(Math.max(0.08, p.length() * 0.42));
              d.craft.up.set(0, 1, 0);
              d.craft.lookAt(0, 0, 0);
              const wU = (t * 1.1) % 1;
              warnHalo.position.copy(p);
              warnHalo.lookAt(threeCtx.camera.position);
              warnHalo.scale.setScalar(0.5 + wU * 2.8);
              warnHalo.material.opacity = (1 - wU) * 0.85;
              gaugeLine.visible = true;
              setSettlePhase(isGraze ? `极近擦掠！距星体表面仅 ${res.encounter.alt.toFixed(1)} km` : `掠过高度 ${res.encounter.alt.toFixed(1)} km · 偏离预定探测走廊`);
              if (settlement.cameraLock) {
                const center = p.clone().multiplyScalar(0.45);
                const dist = Math.max(dangerR * 3.8, p.length() * 2.55) * Math.max(1, 1.15 / threeCtx.camera.aspect);
                const off = new THREE.Vector3(0.45 + 0.35 * u, 0.78, 0.72).normalize().multiplyScalar(dist);
                if (isGraze && Math.abs(u - 0.5) < 0.12) applyShake(center, Math.abs(u - 0.5) * 4, rockR * 0.2, 5);
                pointCamera(center, off, new THREE.Vector3(0, 1, 0), 0, 40);
              }
              settlement.canvasFocus = p;
            };
          }

        // -----------------------------------------------------------------------
        // SCENE D2: PLANETARY & MAJOR MOON ORBITAL CAPTURE (threeCtx.planetary)
        // -----------------------------------------------------------------------
        } else if (outcome.scene === 'planetary') {
          const body = sc.body;
          const p = syncPlanetaryBody(body);
          settlement.hostScene = p.scene;
          settlement.renderScene = p.scene;
          p.scene.add(group);
          const saved = {
            tracksVis: p.tracks.visible,
            craftVis: p.craft.visible,
            craftRot: p.craft.rotation.clone(),
            craftScale: p.craft.scale.clone()
          };
          settlement.restore = () => {
            p.tracks.visible = saved.tracksVis;
            p.craft.visible = saved.craftVis;
            p.craft.rotation.copy(saved.craftRot);
            p.craft.scale.copy(saved.craftScale);
            p.plume.visible = false;
            for (const a of Object.values(p.rtnArrows)) a.visible = false;
            dom.viewport3d.classList.remove('landing', 'detail');
          };
          for (const a of Object.values(p.rtnArrows)) a.visible = false;
          p.plume.visible = false;
          const craft = p.craft;
          const pt = v => planetToThree(v, body);
          const liveEnd = res.stateAt(res.endTime);
          const rotRate = TWO_PI / (Math.max(6, Math.abs(body.rotHours)) * 3600) * (body.rotHours < 0 ? -1 : 1);
          const spinBody = t => {
            if (p.assembly?.sphere) p.assembly.sphere.rotation.y = -2.2 + (state.simTime + t * 180) * rotRate;
            if (p.assembly?.clouds) p.assembly.clouds.rotation.y = (state.simTime + t * 180) * rotRate * 1.16;
            if (p.parentAssembly?.sphere) p.parentAssembly.sphere.rotation.y = -1.6 + (state.simTime + t * 180) * 0.00004;
          };

          // ---- P1. PLANETARY / MOON ORBIT CAPTURE SUCCESS ----
          if (kind === 'planet_capture_success') {
            p.tracks.visible = false;
            const orbPeriod = Math.max(60, res.orbit?.period || sc.targetPeriod);
            const capPts = Array.from({ length: 181 }, (_, i) =>
              pt(propagateTwoBody3D(liveEnd.r, liveEnd.v, orbPeriod * i / 180, body.mu).r)
            );
            const capRing = missionLine(group, capPts, 0x4bffce, 0);
            const rMaxVis = Math.max(1.8, (body.radius + (res.orbit?.ha || sc.targetHa)) / body.radius);
            const comet = makeCometPulse(group, capPts, 0x52ffe0, Math.max(0.055, Math.min(0.18, rMaxVis * 0.028)));
            const dlDir = p.sunDir.clone().normalize();
            const dlRings = [0, 1, 2].map(() => {
              const r = makeRingPulse(group, 0.048, 0.054, 0x62d9ff);
              r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dlDir);
              return r;
            });
            const timeRate = orbPeriod * 0.42 / Math.max(4, outcome.duration);
            settlement.ticker = (t) => {
              playSettleCue('planet_cap', 'success');
              spinBody(t);
              const adv = propagateTwoBody3D(liveEnd.r, liveEnd.v, t * timeRate, body.mu);
              const pos = pt(adv.r);
              const rDir = pos.clone().normalize();
              const vDir = eciDirToThree(adv.v);
              craft.visible = true;
              craft.position.copy(pos);
              craft.scale.setScalar(Math.max(0.45, Math.min(1.4, rMaxVis * 0.22)));
              craft.up.copy(rDir);
              craft.lookAt(pos.clone().add(vDir));
              capRing.material.opacity = 0.86;
              comet.update((t * 0.25) % 1, 0.95);
              dlRings.forEach((r, idx) => {
                const u = ((t * 0.65 + idx / 3) % 1);
                r.position.copy(pos).addScaledVector(dlDir, 0.14 + u * 0.85);
                r.scale.setScalar(0.75 + u * 3.4);
                r.material.opacity = (1 - u) * 0.46;
              });
              setSettlePhase(t < 2.2 ? `${body.code} 捕获制动完成 · ${body.short}引力锁定` : `稳定环绕${body.name}运行 · 深空遥测回传中`);
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const arc = easeShot(Math.min(1, t / outcome.duration));
                const center = pos.clone().lerp(new THREE.Vector3(), 0.35 + 0.55 * arc);
                const wideDist = Math.max(3.6, Math.min(14, rMaxVis * 2.15), body.ring ? body.ring.outerR * 2.5 : 3.6);
                const dist = THREE.MathUtils.lerp(Math.max(1.25, craft.scale.x * 1.45), wideDist, arc) * Math.max(1, 1.15 / aspect);
                const baseYaw = body.parentSky ? 0.62 : Math.atan2(pos.x, pos.z) + 0.55;
                const yaw = baseYaw - 0.85 * arc + Math.max(0, t - outcome.duration) * 0.12;
                const pitch = THREE.MathUtils.lerp(0.22, 0.52, arc);
                const off = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist);
                pointCamera(center, off, new THREE.Vector3(0, 1, 0), 0, 39);
              }
              p.sky.position.copy(threeCtx.camera.position);
              settlement.canvasFocus = pos;
            };

          // ---- P2. AIRLESS SURFACE IMPACT (Mercury, Luna, Phobos, Europa, Io, etc.) ----
          } else if (kind === 'planet_impact') {
            p.tracks.visible = false;
            const hitT = 0.72;
            const hz = res.hazardEvent || liveEnd;
            const outN = eciDirToThree(hz.r);
            const surfR = body.id === 'phobos'
              ? Math.hypot(outN.x * 1.18, outN.y * 0.92, outN.z * 0.98)
              : 1.002;
            const surfPos = outN.clone().multiplyScalar(surfR);
            const vInDir = eciDirToThree(hz.v);
            const impact = makeImpactBundle(group, surfPos, outN, 0.16, {
              vacuum: true,
              gravity: outN.clone().multiplyScalar(-0.22),
              sparkCount: 220, dustCount: 160, shardCount: 18,
              dustColorStart: 0xded8cf, dustColorEnd: 0x5c606a, dustOpacity: 0.78,
              lightPower: 18
            });
            settlement.ticker = (t) => {
              const age = t - hitT;
              spinBody(t);
              if (age < 0) {
                const u = t / hitT;
                const pos = surfPos.clone().addScaledVector(vInDir, -(1 - u) * 0.55);
                craft.visible = true;
                craft.position.copy(pos);
                craft.scale.setScalar(0.36);
                craft.up.copy(outN);
                craft.lookAt(surfPos);
                setSettlePhase(`高度失控 · 冲向${body.name}表面！`);
              } else {
                playSettleCue('planet_hit', 'impact');
                setSettleFlash(Math.exp(-age * 6.8) * 0.95);
                craft.visible = false;
                const spdTxt = body.id === 'phobos' ? `${(outcome.detail.speed * 1000).toFixed(1)} m/s` : `${outcome.detail.speed.toFixed(2)} km/s`;
                setSettlePhase(age < 2.1 ? `剧烈撞击${body.short}表面！速率 ${spdTxt}` : `${body.short}表面新撞击坑 · 抛射物弹道沉降`);
              }
              impact.update(age);
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const side = new THREE.Vector3(-outN.z, 0.35, outN.x).normalize();
                const up = new THREE.Vector3().crossVectors(side, outN).normalize();
                const zoomOut = easeShot(Math.max(0, age) / 3.8);
                const center = surfPos.clone().lerp(new THREE.Vector3(), 0.14 + 0.24 * zoomOut);
                const dist = THREE.MathUtils.lerp(0.85, 2.35, zoomOut) * Math.max(1, 1.15 / aspect);
                const off = outN.clone().multiplyScalar(0.48 + 0.25 * zoomOut)
                  .addScaledVector(side, 0.72 * Math.cos(t * 0.22))
                  .addScaledVector(up, 0.52 * Math.sin(t * 0.22) + 0.22).normalize().multiplyScalar(dist);
                applyShake(center, age, 0.045, 5.0);
                pointCamera(center, off, new THREE.Vector3(0, 1, 0), 0, 38);
              }
              p.sky.position.copy(threeCtx.camera.position);
              settlement.canvasFocus = surfPos;
            };

          // ---- P3. ATMOSPHERIC ENTRY BURNUP (Venus, Earth, Mars, Gas Giants, Titan, Pluto) ----
          } else if (kind === 'planet_atm_burnup') {
            p.tracks.visible = false;
            const hz = res.hazardEvent || liveEnd;
            const rAtm = Math.max(1.015, sc.hazard.radius / body.radius);
            const rHat = eciDirToThree(hz.r);
            const entryPos = rHat.clone().multiplyScalar(rAtm);
            const vHat = eciDirToThree(hz.v);
            const tHat = vHat.clone().addScaledVector(rHat, -vHat.dot(rHat)).normalize();
            const sideHat = new THREE.Vector3().crossVectors(rHat, tHat).normalize();

            const plasmaHolder = new THREE.Group();
            group.add(plasmaHolder);
            const plasma = makeOrbitalPlasma(plasmaHolder, 0.22, true);
            const breakupT = 1.65;
            const breakupFlash = beacon(group, 0xff6b2e, 1.25, entryPos.x, entryPos.y, entryPos.z);
            breakupFlash.visible = false;
            const bOrigin = entryPos.clone().addScaledVector(tHat, 0.42).addScaledVector(rHat, -0.04);
            if (bOrigin.length() < 1.012) bOrigin.setLength(1.012);
            const breakupSparks = makeParticles(group, 210, {
              origin: bOrigin, normal: tHat,
              originSpread: 0.055, speedMin: 0.32, speedMax: 1.35,
              elevMin: 0.95, elevMax: 1.55, size: 0.075,
              colorStart: 0xfff4cf, colorEnd: 0xff4018,
              lifeMin: 0.85, lifeMax: 2.6, spawnWindow: 0.6
            });
            const breakupShards = makeShards(group, 18, bOrigin, tHat, 0.065, {
              speedMin: 0.22, speedMax: 0.72, glow: true,
              gravity: rHat.clone().multiplyScalar(-0.08)
            });

            settlement.ticker = (t) => {
              spinBody(t);
              const pre = t < breakupT;
              const u = Math.min(1, t / breakupT);
              const curPos = entryPos.clone().addScaledVector(tHat, t * 0.255).addScaledVector(rHat, -t * 0.025);
              if (curPos.length() < 1.012) curPos.setLength(1.012);
              const curR = curPos.clone().normalize();
              if (pre) {
                playSettleCue('planet_atm', 'reentry');
                craft.visible = true;
                craft.position.copy(curPos);
                craft.scale.setScalar(0.36);
                craft.up.copy(curR);
                craft.lookAt(curPos.clone().add(tHat));
                craft.rotation.z += Math.sin(t * 28) * 0.14 * u;
                plasmaHolder.visible = true;
                plasmaHolder.position.copy(curPos);
                plasmaHolder.up.copy(curR);
                plasmaHolder.lookAt(curPos.clone().add(tHat));
                plasma.update(t, 0.35 + 0.95 * easeShot(u));
                setSettlePhase(`闯入${body.short} ${sc.hazard.alt} km 大气界面 · 气动热剧烈攀升！`);
              } else {
                const bAge = t - breakupT;
                playSettleCue('planet_burnup', 'explosion');
                setSettleFlash(Math.exp(-bAge * 6.5) * 0.88);
                craft.visible = false;
                plasmaHolder.visible = bAge < 0.75;
                if (plasmaHolder.visible) plasma.update(t, Math.max(0, 1 - bAge / 0.75));
                breakupFlash.visible = bAge < 0.95;
                breakupFlash.position.copy(bOrigin);
                breakupFlash.scale.setScalar(0.8 + bAge * 2.2);
                breakupFlash.material.opacity = Math.max(0, 1 - bAge / 0.95);
                setSettlePhase(bAge < 2.0 ? `${body.short}稠密大气气动烧蚀解体！` : '流星体残骸化作火球消散于高空');
              }
              breakupSparks.update(t - breakupT);
              breakupShards.update(t - breakupT);
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const focus = pre ? curPos : bOrigin.clone().addScaledVector(tHat, Math.min(0.95, (t - breakupT) * 0.32));
                const off = sideHat.clone().multiplyScalar(0.82)
                  .addScaledVector(rHat, 0.42)
                  .addScaledVector(tHat, pre ? 0.35 : -0.25).normalize()
                  .multiplyScalar(THREE.MathUtils.lerp(0.95, 1.95, easeShot(t / outcome.duration)) * Math.max(1, 1.15 / aspect));
                applyShake(focus, t - breakupT, 0.04, 5.2);
                pointCamera(focus, off, curR, 0.06, 40);
              }
              p.sky.position.copy(threeCtx.camera.position);
              settlement.canvasFocus = pre ? curPos : bOrigin;
            };

          // ---- P4. PLANETARY RING PLANE COLLISION (Saturn & Uranus) ----
          } else if (kind === 'planet_ring_impact') {
            p.tracks.visible = false;
            const hitT = 0.75;
            const hz = res.hazardEvent || liveEnd;
            const hitPos = pt(hz.r);
            const vInDir = eciDirToThree(hz.v);
            const upN = new THREE.Vector3(0, 1, 0);
            const flashSprite = beacon(group, 0xb8f3ff, 1.45, hitPos.x, hitPos.y, hitPos.z);
            flashSprite.visible = false;
            const ringWave = makeRingPulse(group, 0.08, 0.14, 0x9beeff);
            ringWave.rotation.x = -Math.PI / 2;
            ringWave.position.copy(hitPos);
            ringWave.visible = false;
            const iceSpray = makeParticles(group, 240, {
              origin: hitPos, normal: vInDir,
              originSpread: 0.08, speedMin: 0.35, speedMax: 1.55,
              elevMin: 0.25, elevMax: 1.4, size: 0.085,
              colorStart: 0xe6fbff, colorEnd: 0x60a5fa,
              lifeMin: 1.0, lifeMax: 3.2, spawnWindow: 0.65, dust: true, additive: true, opacity: 0.85
            });
            const sparks = makeParticles(group, 180, {
              origin: hitPos, normal: upN,
              originSpread: 0.06, speedMin: 0.3, speedMax: 1.45,
              elevMin: -0.6, elevMax: 0.8, size: 0.065,
              colorStart: 0xfff5c4, colorEnd: 0xff5a22,
              lifeMin: 0.65, lifeMax: 2.2, spawnWindow: 0.45
            });
            const shards = makeShards(group, 18, hitPos, vInDir, 0.085, {
              speedMin: 0.25, speedMax: 0.85, glow: true
            });
            settlement.ticker = (t) => {
              const age = t - hitT;
              spinBody(t);
              if (age < 0) {
                const u = t / hitT;
                const pos = hitPos.clone().addScaledVector(vInDir, -(1 - u) * 0.95);
                craft.visible = true;
                craft.position.copy(pos);
                craft.scale.setScalar(0.45);
                craft.up.copy(upN);
                craft.lookAt(hitPos);
                setSettlePhase(`近心高度低于主环外缘 · 冲入${body.short}光环带！`);
              } else {
                playSettleCue('ring_hit', 'impact');
                setSettleFlash(Math.exp(-age * 6.5) * 0.92);
                craft.visible = false;
                flashSprite.visible = age < 0.85;
                flashSprite.scale.setScalar(0.9 + age * 2.4);
                flashSprite.material.opacity = Math.max(0, 1 - age / 0.85);
                ringWave.visible = age < 2.2;
                const wU = Math.min(1, age / 2.2);
                ringWave.scale.setScalar(0.8 + wU * 8.5);
                ringWave.material.opacity = (1 - wU) * 0.82;
                setSettlePhase(age < 2.2 ? `以 ${outcome.detail.speed.toFixed(2)} km/s 撞击环带冰岩碎块！` : `航天器在${body.short}星环平面内彻底解体`);
              }
              iceSpray.update(age);
              sparks.update(age);
              shards.update(age);
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const pull = easeShot(Math.max(0, age) / 3.8);
                const toPlanet = hitPos.clone().negate().normalize();
                const side = new THREE.Vector3(-toPlanet.z, 0, toPlanet.x).normalize();
                const center = hitPos.clone().lerp(new THREE.Vector3(), 0.22 + 0.35 * pull);
                const dist = THREE.MathUtils.lerp(1.15, Math.max(3.6, hitPos.length() * 1.45), pull) * Math.max(1, 1.15 / aspect);
                const off = toPlanet.clone().multiplyScalar(-0.75)
                  .addScaledVector(side, 0.65 * Math.cos(t * 0.2))
                  .add(new THREE.Vector3(0, 0.55 + 0.25 * pull, 0)).normalize().multiplyScalar(dist);
                applyShake(center, age, 0.055, 5.2);
                pointCamera(center, off, upN, 0.04, 40);
              }
              p.sky.position.copy(threeCtx.camera.position);
              settlement.canvasFocus = hitPos;
            };

          // ---- P5. CAPTURED BUT ORBIT OUT OF TOLERANCE ----
          } else if (kind === 'planet_orbit_off') {
            p.tracks.visible = false;
            const rpTgt = body.radius + sc.targetHp, raTgt = body.radius + sc.targetHa;
            const aTgt = (rpTgt + raTgt) * 0.5;
            const vTgt = Math.sqrt(body.mu * (2 / rpTgt - 1 / aTgt));
            const tgtPts = Array.from({ length: 181 }, (_, i) =>
              pt(propagateTwoBody3D([rpTgt, 0, 0], [0, vTgt, 0], sc.targetPeriod * i / 180, body.mu).r)
            );
            missionLine(group, tgtPts, 0x45ffce, 0.12);
            const orbPeriod = Math.max(60, res.orbit?.period || sc.targetPeriod);
            const actPts = Array.from({ length: 181 }, (_, i) =>
              pt(propagateTwoBody3D(liveEnd.r, liveEnd.v, orbPeriod * i / 180, body.mu).r)
            );
            missionLine(group, actPts, 0xffb44a, 0);
            const rMaxVis = Math.max(2.0, Math.min(18, Math.max(raTgt, res.orbit?.ra || raTgt) / body.radius));
            const warnRing = makeRingPulse(group, 0.08, 0.11, 0xffaa38);
            const timeRate = orbPeriod * 0.35 / Math.max(4, outcome.duration);
            settlement.ticker = (t) => {
              playSettleCue('planet_off', 'warning');
              spinBody(t);
              const adv = propagateTwoBody3D(liveEnd.r, liveEnd.v, t * timeRate, body.mu);
              const pos = pt(adv.r);
              const rDir = pos.clone().normalize();
              craft.visible = true;
              craft.position.copy(pos);
              craft.scale.setScalar(Math.max(0.42, Math.min(1.3, rMaxVis * 0.2)));
              craft.up.copy(rDir);
              craft.lookAt(pos.clone().add(eciDirToThree(adv.v)));
              const lU = (t * 0.7) % 1;
              warnRing.position.copy(pos);
              warnRing.lookAt(threeCtx.camera.position);
              warnRing.scale.setScalar(0.8 + lU * 3.8);
              warnRing.material.opacity = (1 - lU) * 0.85;
              setSettlePhase(`已进入${body.short}环绕轨 · 对比绿虚线目标轨修正 B1/B2`);
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const pull = easeShot(Math.min(1, t / outcome.duration));
                const center = pos.clone().lerp(new THREE.Vector3(), 0.3 + 0.7 * pull);
                const dist = THREE.MathUtils.lerp(1.6, Math.max(4.0, rMaxVis * 2.2), pull) * Math.max(1, 1.15 / aspect);
                const yaw = 0.45 + 0.65 * pull + Math.max(0, t - outcome.duration) * 0.1;
                const pitch = THREE.MathUtils.lerp(0.32, 0.78, pull);
                const off = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist);
                pointCamera(center, off, new THREE.Vector3(0, 1, 0), 0, 41);
              }
              p.sky.position.copy(threeCtx.camera.position);
              settlement.canvasFocus = pos;
            };

          // ---- P6. FLYBY ESCAPE / MISSED WINDOW / FUEL EXHAUSTED ----
          } else {
            p.tracks.visible = true;
            const rawP0 = pt(res.arrived && res.encounter && kind === 'planet_flyby_escape' ? res.encounter.r : liveEnd.r);
            const startPos = rawP0.length() > 12 ? rawP0.clone().setLength(12) : rawP0.clone();
            const escDir = eciDirToThree(res.arrived && res.encounter && kind === 'planet_flyby_escape' ? res.encounter.v : liveEnd.v);
            const driftPts = [];
            const driftLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xff6b7d, transparent: true, opacity: 0.82, toneMapped: false }));
            group.add(driftLine);
            const distress = beacon(group, kind === 'planet_fuel_exhausted' ? 0xffaa38 : 0xff5a6e, 0.28, startPos.x, startPos.y, startPos.z);
            const sigRing = makeRingPulse(group, 0.08, 0.11, kind === 'planet_fuel_exhausted' ? 0xffbe4a : 0xff7b88);
            const sputter = kind === 'planet_fuel_exhausted' ? makeParticles(group, 75, {
              origin: new THREE.Vector3(0, 0, -0.06), normal: new THREE.Vector3(0, 0, -1),
              speedMin: 0.22, speedMax: 0.65, elevMin: 1.2, elevMax: 1.55,
              size: 0.08, colorStart: 0xa2eaff, colorEnd: 0x3b6891,
              lifeMin: 0.35, lifeMax: 0.95, spawnWindow: 1.35, dust: true, additive: true, opacity: 0.6
            }) : null;
            const sputterHost = new THREE.Group();
            group.add(sputterHost);
            if (sputter) sputterHost.add(sputter.points);
            settlement.ticker = (t) => {
              playSettleCue('planet_esc', kind === 'planet_fuel_exhausted' ? 'warning' : 'drift');
              spinBody(t);
              const pos = startPos.clone().addScaledVector(escDir, t * 0.58);
              craft.visible = true;
              craft.position.copy(pos);
              craft.scale.setScalar(0.55);
              craft.rotation.set(t * 0.45, t * 0.62, t * 0.32);
              if (driftPts.length < 120) {
                driftPts.push(pos.clone());
                driftLine.geometry.dispose();
                driftLine.geometry = new THREE.BufferGeometry().setFromPoints(driftPts);
              }
              if (sputter) {
                sputterHost.position.copy(pos);
                sputterHost.rotation.copy(craft.rotation);
                sputter.update(t);
              }
              distress.position.copy(pos);
              distress.visible = Math.sin(t * 7) > 0.1;
              const sU = (t * 0.58) % 1;
              sigRing.position.copy(pos);
              sigRing.lookAt(threeCtx.camera.position);
              sigRing.scale.setScalar(1 + sU * 4.2);
              sigRing.material.opacity = (1 - sU) * 0.72;
              setSettlePhase(kind === 'planet_fuel_exhausted' ? (t < 1.8 ? '推进剂耗尽 · 捕获发动机喘振熄火' : `无动力漂离${body.short}引力区`)
                : kind === 'planet_miss' ? `错失${body.short}捕获窗 · 飘入行星际深空`
                : `近心制动不足 · 沿双曲线飞掠逃逸${body.short}`);
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const center = pos.clone().lerp(new THREE.Vector3(), 0.42);
                const sep = Math.max(2.2, pos.length());
                const side = new THREE.Vector3(-escDir.z, 0.48, escDir.x).normalize();
                const dist = Math.max(2.8, sep * 1.45) * Math.max(1, 1.15 / aspect);
                pointCamera(center, side.multiplyScalar(dist), new THREE.Vector3(0, 1, 0), 0.04, 41);
              }
              p.sky.position.copy(threeCtx.camera.position);
              settlement.canvasFocus = pos;
            };
          }

        // -----------------------------------------------------------------------
        // SCENE E: MAIN ORBITAL SCENE (threeCtx.scene — Earth, Moon, Spacecraft, Debris)
        // Covers: transfer, lesson1, deorbit, plane, debris, lunar, freeReturn, geo, constellation, return_orbit
        // -----------------------------------------------------------------------
        } else {
          settlement.hostScene = threeCtx.scene;
          settlement.renderScene = threeCtx.scene;
          threeCtx.scene.add(group);
          settlement.restore = restoreOrbital;

          const sat = threeCtx.satGroup;
          const moon = threeCtx.moonMesh;
          const liveEnd = res.stateAt(res.endTime);

          // ---- E1. LUNAR SURFACE IMPACT (lunar & freeReturn) ----
          if (kind === 'lunar_impact') {
            const hitT = 0.72;
            const endPt = res.path.at(-1);
            const moonPos = eciToThree(moonAt(sc, endPt.t).r);
            const rel = moonRelative(sc, endPt);
            const outN = eciDirToThree(rel.r);
            const moonRad = MOON_R / RE;
            const surfPos = moonPos.clone().addScaledVector(outN, moonRad);
            const vInDir = eciDirToThree(rel.v);
            const impact = makeImpactBundle(group, surfPos, outN, 0.048, {
              vacuum: true,
              gravity: outN.clone().multiplyScalar(-0.085),
              sparkCount: 200, dustCount: 160, shardCount: 16,
              dustColorStart: 0xd4d0ca, dustColorEnd: 0x585a62, dustOpacity: 0.78,
              lightPower: 14
            });
            threeCtx.dynamicGroup.visible = false;
            threeCtx.trailLine.visible = false;
            settlement.ticker = (t) => {
              const age = t - hitT;
              moon.scale.setScalar(1);
              moon.position.copy(moonPos);
              threeCtx.sunLight.position.copy(surfPos).addScaledVector(SUN_DIR, 10);
              threeCtx.sunLight.castShadow = false;
              if (age < 0) {
                const u = t / hitT;
                const p = surfPos.clone().addScaledVector(vInDir, -(1 - u) * 0.14);
                sat.visible = true;
                sat.position.copy(p);
                sat.scale.setScalar(0.11);
                sat.up.copy(outN);
                sat.lookAt(surfPos);
                threeCtx.plumeGroup.visible = false;
                setSettlePhase('高度失控 · 冲向月球表面！');
              } else {
                playSettleCue('moon_hit', 'impact');
                setSettleFlash(Math.exp(-age * 6.8) * 0.96);
                sat.visible = false;
                setSettlePhase(age < 2.0 ? `剧烈撞击月面！速率 ${outcome.detail.speed.toFixed(2)} km/s` : '月面新撞击坑 · 抛射物沿弹道沉降');
              }
              impact.update(age);
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const side = new THREE.Vector3(-outN.z, 0.35, outN.x).normalize();
                const up = new THREE.Vector3().crossVectors(side, outN).normalize();
                const zoomOut = easeShot(Math.max(0, age) / 3.8);
                const center = surfPos.clone().lerp(moonPos, 0.18 + 0.24 * zoomOut);
                const dist = THREE.MathUtils.lerp(0.24, 0.62, zoomOut) * Math.max(1, 1.15 / aspect);
                const off = outN.clone().multiplyScalar(0.45 + 0.25 * zoomOut)
                  .addScaledVector(side, 0.75 * Math.cos(t * 0.22))
                  .addScaledVector(up, 0.55 * Math.sin(t * 0.22) + 0.22).normalize().multiplyScalar(dist);
                applyShake(center, age, 0.016, 4.8);
                pointCamera(center, off, new THREE.Vector3(0, 1, 0), 0, 38);
              }
              threeCtx.sky.position.copy(threeCtx.camera.position);
              settlement.canvasFocus = surfPos;
            };

          // ---- E2. LUNAR ORBIT CAPTURE SUCCESS ----
          } else if (kind === 'lunar_capture_success') {
            const endPt = res.path.at(-1);
            const moonPos = eciToThree(moonAt(sc, endPt.t).r);
            const rel0 = moonRelative(sc, endPt);
            const moonRad = MOON_R / RE;
            const orbitR = (MOON_R + sc.lunarAlt) / RE;
            // Emerald captured ring around Moon + comet lock pulse
            const ringPts = Array.from({ length: 181 }, (_, i) => {
              const a = TWO_PI * i / 180;
              return new THREE.Vector3(orbitR * Math.cos(a), 0, -orbitR * Math.sin(a)).add(moonPos);
            });
            const capRing = missionLine(group, ringPts, 0x4bffce, 0);
            const comet = makeCometPulse(group, ringPts, 0x52ffe0, 0.022);
            const earthDir = moonPos.clone().negate().normalize();
            const dlRings = [0, 1, 2].map(() => {
              const r = makeRingPulse(group, 0.008, 0.012, 0x62d9ff);
              r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), earthDir);
              return r;
            });
            const theta0 = Math.atan2(rel0.r[1], rel0.r[0]);
            const angSign = (rel0.r[0] * rel0.v[1] - rel0.r[1] * rel0.v[0]) >= 0 ? 1 : -1;
            threeCtx.dynamicGroup.visible = false;
            threeCtx.trailLine.visible = false;
            settlement.ticker = (t) => {
              playSettleCue('moon_cap', 'success');
              moon.scale.setScalar(1);
              moon.position.copy(moonPos);
              const th = theta0 + angSign * t * 0.42;
              const p = new THREE.Vector3(orbitR * Math.cos(th), 0, -orbitR * Math.sin(th)).add(moonPos);
              const vDir = new THREE.Vector3(-angSign * Math.sin(th), 0, -angSign * Math.cos(th)).normalize();
              const rDir = p.clone().sub(moonPos).normalize();
              sat.visible = true;
              sat.position.copy(p);
              sat.scale.setScalar(0.105);
              sat.up.copy(rDir);
              sat.lookAt(p.clone().add(vDir));
              threeCtx.plumeGroup.visible = false;
              threeCtx.sunLight.position.copy(p).addScaledVector(SUN_DIR, 10);
              threeCtx.sunLight.castShadow = false;
              capRing.material.opacity = 0.85;
              comet.update((t * 0.26) % 1, 0.95);
              dlRings.forEach((r, idx) => {
                const u = ((t * 0.65 + idx / 3) % 1);
                r.position.copy(p).addScaledVector(earthDir, 0.025 + u * 0.22);
                r.scale.setScalar(0.6 + u * 4.5);
                r.material.opacity = (1 - u) * 0.78;
              });
              setSettlePhase(t < 2.2 ? '近月制动完成 · 月球引力捕获锁定' : '稳定环月运行 · 对地遥测链路畅通');
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const arc = easeShot(Math.min(1, t / outcome.duration));
                const center = p.clone().lerp(moonPos, 0.35 + 0.45 * arc);
                const dist = THREE.MathUtils.lerp(0.24, Math.max(moonRad * 3.8, orbitR * 3.2), arc) * Math.max(1, 1.15 / aspect);
                const yaw = th + 0.55 - 0.75 * arc + Math.max(0, t - outcome.duration) * 0.14;
                const pitch = 0.22 + 0.42 * arc;
                const off = new THREE.Vector3(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.sin(yaw) * Math.cos(pitch)).multiplyScalar(dist);
                pointCamera(center, off, new THREE.Vector3(0, 1, 0), 0, 38);
              }
              threeCtx.sky.position.copy(threeCtx.camera.position);
              settlement.canvasFocus = p;
            };

          // ---- E3. LUNAR FLYBY ESCAPE / LUNAR MISS / FREE-RETURN LOST ----
          } else if (kind === 'lunar_flyby_escape' || kind === 'lunar_miss' || kind === 'freereturn_lost') {
            const isFlyby = kind === 'lunar_flyby_escape';
            const refPt = isFlyby ? res.encounter : res.path.at(-1);
            const moonPos = eciToThree(moonAt(sc, refPt.t).r);
            const rel = moonRelative(sc, refPt);
            const moonRad = MOON_R / RE;
            // Position spacecraft near Moon for flyby escape, or in cislunar void with distant Moon for miss/lost
            const startPos = isFlyby
              ? moonPos.clone().addScaledVector(eciDirToThree(rel.r), Math.min(0.85, Math.max(moonRad + 0.08, v3Norm(rel.r) / RE)))
              : eciToThree(refPt.r);
            const escDir = isFlyby ? eciDirToThree(rel.v) : eciDirToThree(refPt.v);
            const driftTrailPts = [];
            const driftTrail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xff6b7d, transparent: true, opacity: 0.78, toneMapped: false }));
            group.add(driftTrail);
            const distress = beacon(group, 0xff5a6e, isFlyby ? 0.065 : 0.45, startPos.x, startPos.y, startPos.z);
            const sigRing = makeRingPulse(group, isFlyby ? 0.014 : 0.12, isFlyby ? 0.020 : 0.16, 0xff7b88);
            // Miss vector to distant Moon/Earth
            let missLine = null;
            if (!isFlyby) {
              const targetBody = kind === 'freereturn_lost' && res.arrived ? new THREE.Vector3() : moonPos;
              missLine = missionLine(group, [startPos.clone(), targetBody], 0xff6b7d, 0.8);
            }
            threeCtx.dynamicGroup.visible = false;
            threeCtx.trailLine.visible = false;
            settlement.ticker = (t) => {
              playSettleCue('moon_esc', 'drift');
              moon.scale.setScalar(isFlyby ? 1 : 2.2);
              moon.position.copy(moonPos);
              const speedVis = isFlyby ? 0.13 : 0.65;
              const p = startPos.clone().addScaledVector(escDir, t * speedVis);
              sat.visible = true;
              sat.position.copy(p);
              sat.scale.setScalar(isFlyby ? 0.11 : 1.1);
              sat.rotation.set(t * 0.48, t * 0.65, t * 0.34);
              threeCtx.plumeGroup.visible = false;
              threeCtx.sunLight.position.copy(p).addScaledVector(SUN_DIR, 10);
              threeCtx.sunLight.castShadow = false;

              if (driftTrailPts.length < 120) {
                driftTrailPts.push(p.clone());
                driftTrail.geometry.dispose();
                driftTrail.geometry = new THREE.BufferGeometry().setFromPoints(driftTrailPts);
              }
              distress.position.copy(p);
              const blink = Math.sin(t * 6.5) > 0.15;
              distress.visible = blink;
              distress.material.opacity = Math.max(0.25, 1 - t * 0.1);
              const sU = (t * 0.55) % 1;
              sigRing.position.copy(p);
              sigRing.lookAt(threeCtx.camera.position);
              sigRing.scale.setScalar(1 + sU * 4.5);
              sigRing.material.opacity = (1 - sU) * Math.max(0.18, 0.72 - t * 0.08);
              if (missLine) {
                const targetBody = kind === 'freereturn_lost' && res.arrived ? new THREE.Vector3() : moonPos;
                missLine.geometry.setFromPoints([p, targetBody]);
                missLine.computeLineDistances();
              }
              setSettlePhase(isFlyby ? (t < 2.2 ? '近月制动不足 · 未能减速捕获' : '双曲线掠月逃逸 · 飘向深空')
                : (t < 2.2 ? '错失目标引力交会窗' : '航天器飘入深空 · 载波信号衰减'));
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                if (isFlyby) {
                  // Frame both receding Moon and drifting spacecraft!
                  const center = p.clone().lerp(moonPos, 0.38);
                  const sep = p.distanceTo(moonPos);
                  const side = new THREE.Vector3(-escDir.z, 0.45, escDir.x).normalize();
                  const dist = Math.max(0.42, sep * 1.45) * Math.max(1, 1.15 / aspect);
                  pointCamera(center, side.multiplyScalar(dist), new THREE.Vector3(0, 1, 0), 0.04, 40);
                } else {
                  const targetBody = kind === 'freereturn_lost' && res.arrived ? new THREE.Vector3() : moonPos;
                  const toTarget = targetBody.clone().sub(p).normalize();
                  const side = new THREE.Vector3(-toTarget.z, 0.38, toTarget.x).normalize();
                  const off = toTarget.clone().multiplyScalar(-1.6).addScaledVector(side, 1.25).normalize().multiplyScalar((1.6 + t * 0.18) * Math.max(1, 1.1 / aspect));
                  pointCamera(p.clone().addScaledVector(toTarget, 0.45), off, new THREE.Vector3(0, 1, 0), 0.05, 42);
                }
              }
              threeCtx.sky.position.copy(threeCtx.camera.position);
              settlement.canvasFocus = p;
            };

          // ---- E4. LUNAR ORBIT OFF-SPEC (captured, wrong altitude or unverified) ----
          } else if (kind === 'lunar_orbit_off') {
            const endPt = res.path.at(-1);
            const moonPos = eciToThree(moonAt(sc, res.encounter.t).r);
            const tgtR = (MOON_R + sc.lunarAlt) / RE;
            const tgtPts = Array.from({ length: 181 }, (_, i) => {
              const a = TWO_PI * i / 180;
              return new THREE.Vector3(tgtR * Math.cos(a), 0, -tgtR * Math.sin(a)).add(moonPos);
            });
            missionLine(group, tgtPts, 0x4bffce, 0.016);
            // Plot actual post-encounter lunar-relative orbit in amber-coral!
            const postPts = res.path.filter(pt => pt.t >= res.encounter.t).map(pt =>
              eciToThree(v3Sub(pt.r, moonAt(sc, pt.t).r)).add(moonPos)
            );
            if (postPts.length > 2) missionLine(group, postPts, 0xff9b42, 0);
            const maxSpan = postPts.reduce((m, pt) => Math.max(m, pt.distanceTo(moonPos)), tgtR);
            const warnRing = makeRingPulse(group, 0.015, 0.022, 0xffaa38);
            threeCtx.dynamicGroup.visible = false;
            threeCtx.trailLine.visible = false;
            settlement.ticker = (t) => {
              playSettleCue('moon_off', 'warning');
              moon.scale.setScalar(1);
              moon.position.copy(moonPos);
              const idx = postPts.length > 1 ? Math.floor(((t * 0.25) % 1) * (postPts.length - 1)) : 0;
              const p = postPts[idx] || tgtPts[0];
              const pNext = postPts[(idx + 1) % postPts.length] || p;
              sat.visible = true;
              sat.position.copy(p);
              sat.scale.setScalar(Math.max(0.11, maxSpan * 0.14));
              sat.up.set(0, 1, 0);
              if (pNext.distanceToSquared(p) > 1e-8) sat.lookAt(pNext);
              threeCtx.plumeGroup.visible = false;
              const wU = (t * 0.8) % 1;
              warnRing.position.copy(p);
              warnRing.lookAt(threeCtx.camera.position);
              warnRing.scale.setScalar(0.8 + wU * 3.2);
              warnRing.material.opacity = (1 - wU) * 0.85;
              setSettlePhase('环月椭圆偏离目标圆轨容差');
              if (settlement.cameraLock) {
                const yaw = 0.4 + t * 0.22;
                const dist = Math.max(MOON_R / RE * 4.5, maxSpan * 3.1) * Math.max(1, 1.15 / threeCtx.camera.aspect);
                pointCamera(moonPos, new THREE.Vector3(Math.sin(yaw) * 0.58, 0.82, Math.cos(yaw) * 0.58).multiplyScalar(dist), new THREE.Vector3(0, 1, 0), 0, 40);
              }
              threeCtx.sky.position.copy(threeCtx.camera.position);
              settlement.canvasFocus = p;
            };

          // ---- E5. ATMOSPHERIC ENTRY / DEORBIT / BURNUP / FREE-RETURN ENTRY / SKIP-OUT ----
          } else if (['deorbit_success', 'atm_burnup', 'freereturn_success', 'freereturn_steep_burnup', 'freereturn_shallow_skip', 'reentry_skip_out', 'freereturn_flyby_alt_miss'].includes(kind)) {
            const isSkip = kind === 'freereturn_shallow_skip' || kind === 'reentry_skip_out';
            const isNominal = kind === 'freereturn_success' || kind === 'freereturn_flyby_alt_miss';
            const isBreakup = kind === 'deorbit_success' || kind === 'atm_burnup' || kind === 'freereturn_steep_burnup';
            const useCapsule = isReturn();
            const tEntry = res.entryEvent?.time ?? res.endTime;
            const sEntry = res.stateAt(tEntry);
            const entryPos = eciToThree(sEntry.r);
            const rHat = entryPos.clone().normalize();
            const vHat = eciDirToThree(sEntry.v);
            // Tangent along atmospheric limb (horizontal)
            const tHat = vHat.clone().addScaledVector(rHat, -vHat.dot(rHat)).normalize();
            const sideHat = new THREE.Vector3().crossVectors(rHat, tHat).normalize();
            const vScale = isLunar() ? 0.085 : 0.44;
            const clampAboveEarth = (vec, minR = 1.009) => {
              const len = vec.length();
              if (len < minR) vec.multiplyScalar(minR / Math.max(1e-6, len));
              return vec;
            };

            // Optional 3D Entry Corridor Gate Ring for Free Return
            let gateRing = null;
            if (sc.type === 'freeReturn') {
              const gateColor = kind === 'freereturn_success' ? 0x45ffce : kind === 'freereturn_steep_burnup' ? 0xff4560 : 0xffbe4a;
              gateRing = makeRingPulse(group, vScale * 0.24, vScale * 0.30, gateColor);
              gateRing.position.copy(entryPos);
              gateRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), vHat);
            }

            // Custom bow-shock plasma envelope attached to spacecraft/capsule!
            const plasmaHolder = new THREE.Group();
            group.add(plasmaHolder);
            const plasma = makeOrbitalPlasma(plasmaHolder, vScale * 0.18, !isNominal);

            // Meteoric breakup embers & tumbling burning fragments (for deorbit_success, atm_burnup, freereturn_steep_burnup)
            const breakupT = kind === 'deorbit_success' ? 1.85 : 1.55;
            let breakupSparks = null, breakupShards = null, breakupFlash = null;
            if (isBreakup) {
              breakupFlash = beacon(group, kind === 'deorbit_success' ? 0xffb85c : 0xff6228, vScale * 1.4, entryPos.x, entryPos.y, entryPos.z);
              breakupFlash.visible = false;
              const bOrigin = clampAboveEarth(entryPos.clone().addScaledVector(tHat, vScale * 0.55).addScaledVector(rHat, -vScale * 0.06), 1.011);
              breakupSparks = makeParticles(group, 190, {
                origin: bOrigin, normal: tHat,
                originSpread: vScale * 0.06,
                speedMin: vScale * 0.35, speedMax: vScale * 1.35,
                elevMin: 1.0, elevMax: 1.56,
                size: vScale * 0.11,
                colorStart: 0xfff8dc, colorEnd: 0xff3b10,
                lifeMin: 1.1, lifeMax: 2.8, spawnWindow: 0.9
              });
              breakupShards = makeShards(group, 16, bOrigin, tHat, vScale * 0.045, {
                speedMin: vScale * 0.22, speedMax: vScale * 0.95,
                elevMin: 0.7, elevMax: 1.55,
                biasVel: tHat.clone().multiplyScalar(vScale * 0.45)
              });
            }
            const skipStrobe = isSkip ? beacon(group, 0xffaa38, vScale * 0.45, entryPos.x, entryPos.y, entryPos.z) : null;

            threeCtx.dynamicGroup.visible = false;
            threeCtx.trailLine.visible = false;
            if (useCapsule) {
              threeCtx.capsule ??= createReturnVehicle();
              if (threeCtx.capsule.root.parent !== threeCtx.scene) threeCtx.scene.add(threeCtx.capsule.root);
              threeCtx.capsule.root.visible = true;
              threeCtx.capsule.service.visible = false;
              threeCtx.capsule.chute.visible = false;
              threeCtx.capsule.wake.group.visible = false;
              sat.visible = false;
            }
            settlement.ticker = (t) => {
              let p, dir, heatInt = 0;
              if (isSkip) {
                // Approach atmospheric limb, graze with intense orange spark flash, then RICHOCHET upward into cold dark space!
                const u = t / 4.8;
                const graze = t - 1.5;
                const altOff = (0.045 + 0.042 * graze * graze) * vScale * 2.2;
                p = clampAboveEarth(entryPos.clone().addScaledVector(tHat, (u - 0.32) * vScale * 2.6).addScaledVector(rHat, altOff), 1.012);
                dir = tHat.clone().addScaledVector(rHat, Math.max(-0.22, graze * 0.24)).normalize();
                heatInt = Math.exp(-Math.pow((t - 1.55) / 0.65, 2));
                if (t > 1.2) playSettleCue('skip_graze', 'drift');
                if (skipStrobe) {
                  skipStrobe.position.copy(p);
                  skipStrobe.visible = t > 2.3 && Math.sin(t * 7) > 0;
                }
                setSettlePhase(t < 1.2 ? '浅角接近 120 km 大气界限' : t < 2.2 ? '擦过高层大气 · 产生气动闪燃' : '弹跳滑出大气层 · 飘回深空失控！');
              } else if (isNominal) {
                // Clean glorious passage through the emerald 120 km corridor ring into glowing plasma!
                const u = Math.min(1.4, t / 3.8);
                p = clampAboveEarth(entryPos.clone().addScaledVector(tHat, (u - 0.36) * vScale * 2.1).addScaledVector(rHat, -(u - 0.36) * vScale * 0.14), 1.010);
                dir = vHat.clone();
                heatInt = easeShot((t - 1.1) / 1.4) * (0.78 + 0.14 * Math.sin(t * 9));
                if (t > 1.35) {
                  playSettleCue('fr_ok', kind === 'freereturn_success' ? 'success' : 'warning');
                  if (gateRing) {
                    const gU = Math.min(1, (t - 1.35) / 1.2);
                    gateRing.scale.setScalar(1 + gU * 1.9);
                    gateRing.material.opacity = (1 - gU) * 0.9;
                  }
                }
                setSettlePhase(t < 1.35 ? '返航冲刺 · 对准 120 km 再入走廊' : kind === 'freereturn_success' ? '精准切入走廊！气动减速建立' : '已切入地球走廊 · 近月高度超出规范');
              } else {
                // Controlled disposal (deorbit_success) or Catastrophic Burnup (atm_burnup / freereturn_steep_burnup)
                const pre = t < breakupT;
                const age = t - breakupT;
                const steepMul = kind === 'freereturn_steep_burnup' ? 0.58 : 0.26;
                p = clampAboveEarth(entryPos.clone()
                  .addScaledVector(tHat, (Math.min(t, breakupT) / breakupT) * vScale * 0.55)
                  .addScaledVector(rHat, -(Math.min(t, breakupT) / breakupT) * vScale * 0.06 * (steepMul / 0.26)), 1.010);
                dir = tHat.clone().addScaledVector(rHat, -steepMul).normalize();
                if (pre) {
                  heatInt = easeShot(t / (breakupT * 0.85));
                  if (t > 0.35) playSettleCue('entry_roar', 'burnup');
                  setSettlePhase(kind === 'deorbit_success' ? '受控穿越 120 km · 气动烧蚀启动' : kind === 'freereturn_steep_burnup' ? '入界角过陡！气动热流急剧飙升' : '跌破 120 km · 剧烈气动加热！');
                } else {
                  playSettleCue('entry_break', kind === 'deorbit_success' ? 'success' : 'impact');
                  setSettleFlash(Math.exp(-age * 6.5) * (kind === 'deorbit_success' ? 0.55 : 0.92));
                  heatInt = Math.exp(-age * 1.6);
                  if (breakupFlash) {
                    breakupFlash.position.copy(p);
                    breakupFlash.visible = age < 0.7;
                    breakupFlash.material.opacity = Math.exp(-age * 5.2);
                  }
                  breakupSparks?.update(age);
                  breakupShards?.update(age);
                  setSettlePhase(kind === 'deorbit_success' ? '大气层受控解体销毁 · 离轨任务完成' : '超温过载解体 · 化作流星坠毁！');
                }
              }

              const aliveVehicle = !isBreakup || t < breakupT;
              if (useCapsule) {
                const cap = threeCtx.capsule;
                cap.root.visible = aliveVehicle;
                cap.root.position.copy(p);
                cap.root.scale.setScalar(vScale * 0.075);
                cap.root.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
                cap.shield.emissive.setRGB(heatInt * 3.2, heatInt * 0.45, heatInt * 0.05);
              } else {
                sat.visible = aliveVehicle;
                sat.position.copy(p);
                sat.scale.setScalar(vScale * 0.65);
                sat.up.copy(rHat);
                sat.lookAt(p.clone().add(dir));
                threeCtx.plumeGroup.visible = false;
              }
              plasmaHolder.position.copy(p);
              plasmaHolder.up.copy(rHat);
              plasmaHolder.lookAt(p.clone().add(dir));
              plasma.update(t, heatInt);

              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const center = p.clone();
                const yawShift = easeShot(Math.min(1, t / outcome.duration));
                const off = sideHat.clone().multiplyScalar(0.76 - 0.3 * yawShift)
                  .addScaledVector(tHat, 0.32 - 0.65 * yawShift)
                  .addScaledVector(rHat, 0.34).normalize().multiplyScalar(vScale * (1.28 + 0.35 * yawShift) * Math.max(1, 1.25 / aspect));
                if (isBreakup) applyShake(center, t - breakupT, vScale * 0.045, 5.0);
                pointCamera(center, off, rHat, 0.06, 38);
                if (threeCtx.camera.position.length() < 1.025) {
                  threeCtx.camera.position.setLength(1.025);
                  threeCtx.camera.lookAt(center);
                }
              }
              settlement.canvasFocus = p;
            };

          // ---- E6. SPACE DEBRIS — KINETIC IMPACT / NEAR MISS / CLEAN AVOIDANCE / BAND VIOLATION ----
          } else if (['debris_impact', 'debris_near_miss', 'debris_success', 'debris_band_violation'].includes(kind)) {
            const tca = res.debrisProfile.tcaSec;
            const dca = res.debrisProfile.dcaKm;
            const satAtTca = res.stateAt(tca);
            const debAtTca = propagateTwoBody3D(sc.debrisR0, sc.debrisV0, tca);
            const satPosTca = eciToThree(satAtTca.r);
            const debPosTca = eciToThree(debAtTca.r);
            const rHat = satPosTca.clone().normalize();
            const tHat = eciDirToThree(satAtTca.v);
            const nHat = new THREE.Vector3().crossVectors(rHat, tHat).normalize();

            if (kind === 'debris_band_violation') {
              // Pull back to orbital overview showing upper & lower altitude corridor shells breached!
              const mkBand = (altKm, color) => {
                const rB = displayRadius(altKm);
                const pts = Array.from({ length: 129 }, (_, i) => {
                  const a = TWO_PI * i / 128;
                  return new THREE.Vector3(rB * Math.cos(a), 0.002, -rB * Math.sin(a));
                });
                return missionLine(group, pts, color, 0.035);
              };
              mkBand(sc.keepAltKm + sc.keepTolKm, 0xffaa38);
              mkBand(sc.keepAltKm - sc.keepTolKm, 0xffaa38);
              threeCtx.dynamicGroup.visible = true;
              const pEnd = eciToThree(liveEnd.r);
              const warnHalo = makeRingPulse(group, 0.04, 0.055, 0xffaa38);
              settlement.ticker = (t) => {
                playSettleCue('deb_band', 'warning');
                sat.visible = true;
                sat.position.copy(pEnd);
                sat.scale.setScalar(1.0);
                threeCtx.debrisMesh.visible = true;
                const dSt = propagateTwoBody3D(sc.debrisR0, sc.debrisV0, res.endTime);
                threeCtx.debrisMesh.position.copy(eciToThree(dSt.r));
                const wU = (t * 0.85) % 1;
                warnHalo.position.copy(pEnd);
                warnHalo.lookAt(threeCtx.camera.position);
                warnHalo.scale.setScalar(0.8 + wU * 3.4);
                warnHalo.material.opacity = (1 - wU) * 0.85;
                setSettlePhase(`成功避撞 (DCA ${dca.toFixed(1)} km) · 但突破允许轨带`);
                if (settlement.cameraLock) {
                  const yaw = 0.35 + t * 0.25;
                  const dist = Math.max(3.6, displayRadius(res.maxAltAll) * 2.55) * Math.max(1, 1.15 / threeCtx.camera.aspect);
                  pointCamera(new THREE.Vector3(), new THREE.Vector3(Math.sin(yaw) * 0.72, 0.7, Math.cos(yaw) * 0.72).multiplyScalar(dist), new THREE.Vector3(0, 1, 0), 0, 42);
                }
                settlement.canvasFocus = pEnd;
              };
            } else {
              // Dramatic real-time replay right through Closest Approach (tca)!
              const isImpact = kind === 'debris_impact';
              const isNear = kind === 'debris_near_miss';
              const hitT = 1.45;
              const visScale = isImpact ? 0.32 : THREE.MathUtils.clamp(dca / RE * 4.5, 0.14, 0.34);
              const relVelDir = eciDirToThree(v3Sub(debAtTca.v, satAtTca.v));
              const impact = isImpact ? makeImpactBundle(group, satPosTca, relVelDir.clone().negate(), visScale * 0.42, {
                space: true, crater: false, sparkCount: 220, dustCount: 95, shardCount: 20,
                dustColorStart: 0xffc680, dustColorEnd: 0x3b4859, dustOpacity: 0.55,
                speedMul: 3.4, lightPower: 18
              }) : null;
              // Protective/Danger safety envelope sphere around spacecraft
              const safeVisR = isImpact ? 0.001 : Math.max(visScale * 0.35, sc.safeDistKm * heightFactor() / RE * 0.95);
              const envSphere = !isImpact ? new THREE.Mesh(
                new THREE.SphereGeometry(safeVisR, 28, 18),
                new THREE.MeshBasicMaterial({
                  color: isNear ? 0xf43f5e : 0x34d399, transparent: true, opacity: isNear ? 0.24 : 0.16, wireframe: true, toneMapped: false
                })
              ) : null;
              if (envSphere) group.add(envSphere);
              const okRing = !isImpact ? makeRingPulse(group, visScale * 0.28, visScale * 0.35, isNear ? 0xff4560 : 0x45ffce) : null;

              threeCtx.dynamicGroup.visible = false;
              threeCtx.trailLine.visible = false;
              settlement.ticker = (t) => {
                const age = t - hitT;
                // Map real time to simulation time around TCA (14 sec window before/after TCA)
                const simT = Math.max(0, Math.min(res.endTime, tca + age * (isImpact ? 7.5 : 10.5)));
                const sCur = res.stateAt(simT);
                const dCur = propagateTwoBody3D(sc.debrisR0, sc.debrisV0, simT);
                const pSat = eciToThree(sCur.r);
                const pDeb = eciToThree(dCur.r);

                threeCtx.debrisMesh.visible = !isImpact || age < 0.04;
                threeCtx.debrisMesh.position.copy(isImpact && age >= 0 ? satPosTca : pDeb);
                threeCtx.debrisMesh.rotation.set(t * 5.2, t * 6.8, t * 3.1);
                threeCtx.debrisMesh.scale.setScalar(visScale * 1.15);

                if (isImpact) {
                  if (age < 0) {
                    sat.visible = true;
                    sat.position.copy(pSat);
                    sat.scale.setScalar(visScale);
                    sat.up.copy(rHat);
                    sat.lookAt(pSat.clone().add(tHat));
                    threeCtx.debrisLinkLine.visible = true;
                    threeCtx.debrisLinkLine.geometry.setFromPoints([pSat, pDeb]);
                    setSettlePhase('碰撞倒计时！高速碎片迎面袭来');
                  } else {
                    playSettleCue('deb_hit', 'impact');
                    setSettleFlash(Math.exp(-age * 6.8) * 0.98);
                    sat.visible = false;
                    threeCtx.debrisLinkLine.visible = false;
                    setSettlePhase(age < 1.8 ? `高速动能撞击！相对速率 ${outcome.detail.speed.toFixed(1)} km/s` : '卫星解体 · 残骸碎片云沿轨扩散');
                  }
                  impact.update(age);
                } else {
                  sat.visible = true;
                  sat.position.copy(pSat);
                  sat.scale.setScalar(visScale);
                  sat.up.copy(rHat);
                  sat.lookAt(pSat.clone().add(tHat));
                  threeCtx.debrisLinkLine.visible = true;
                  threeCtx.debrisLinkLine.geometry.setFromPoints([pSat, pDeb]);
                  envSphere.position.copy(pSat);
                  envSphere.material.opacity = isNear ? (0.16 + 0.14 * Math.abs(Math.sin(t * 9))) : 0.14;
                  if (age >= 0) {
                    playSettleCue('deb_pass', isNear ? 'warning' : 'success');
                    if (isNear) setSettleFlash(Math.exp(-age * 8) * 0.35);
                    const rU = (age % 1.8) / 1.8;
                    okRing.visible = true;
                    okRing.position.copy(pSat);
                    okRing.lookAt(threeCtx.camera.position);
                    okRing.scale.setScalar(0.8 + rU * 3.5);
                    okRing.material.opacity = (1 - rU) * 0.85;
                  } else okRing.visible = false;
                  setSettlePhase(age < 0 ? '碎片逼近交汇窗口'
                    : isNear ? `侵入安全红区！最近仅 ${dca.toFixed(1)} km 险撞`
                    : `碎片安全掠过！保持 ${dca.toFixed(1)} km 安全净空`);
                }

                if (settlement.cameraLock) {
                  const aspect = threeCtx.camera.aspect;
                  const focus = isImpact && age >= 0 ? satPosTca.clone() : pSat.clone().lerp(pDeb, isImpact ? 0.3 : 0.25);
                  const sep = isImpact && age >= 0 ? visScale * (1.25 + easeShot(age / 3.5) * 1.15) : Math.max(visScale * 0.85, pSat.distanceTo(pDeb) * 1.45);
                  const yawS = Math.min(1, t / outcome.duration);
                  const off = nHat.clone().multiplyScalar(0.75)
                    .addScaledVector(rHat, 0.55)
                    .addScaledVector(tHat, -0.35 + 0.72 * yawS).normalize()
                    .multiplyScalar(sep * 1.65 * Math.max(1, 1.18 / aspect));
                  if (isImpact) applyShake(focus, age, visScale * 0.14, 4.6);
                  else if (isNear) applyShake(focus, age, visScale * 0.045, 7.5);
                  pointCamera(focus, off, rHat, 0.08 - 0.14 * yawS, 38);
                }
                settlement.canvasFocus = isImpact ? satPosTca : pSat;
              };
            }

          // ---- E7. GEO STATION-KEEPING SUCCESS & DRIFT ----
          } else if (kind === 'geo_success' || kind === 'geo_drift_miss') {
            const isOk = kind === 'geo_success';
            const rGeo = displayRadius(sc.radius - RE);
            const sEnd = res.stateAt(res.endTime);
            const theta0 = Math.atan2(sEnd.r[1], sEnd.r[0]);
            const tgtTheta0 = TWO_PI * res.endTime / sc.period + sc.shift * DEG2RAD;
            // RF Communications footprint beam cone reaching down from GEO satellite onto Earth's surface!
            const beamLen = rGeo - 0.98;
            const beam = makeBeamCone(group, 0.08, isOk ? 0.52 : 0.36, beamLen, isOk ? 0x38ffcf : 0xff8a3d, isOk ? 0.42 : 0.30);
            const surfRipples = [0, 1, 2].map(() => makeRingPulse(group, 0.08, 0.11, isOk ? 0x4bffce : 0xff5a6e));
            const driftArc = !isOk ? new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xff5a6e, toneMapped: false })) : null;
            if (driftArc) group.add(driftArc);

            threeCtx.dynamicGroup.visible = true;
            settlement.ticker = (t) => {
              playSettleCue('geo_cue', isOk ? 'success' : 'drift');
              const spin = t * 0.24;
              const thTgt = tgtTheta0 + spin;
              const slip = isOk ? 0 : (Math.sign(sEnd.delta || 1) * 0.12 * t);
              const thSat = theta0 + spin + slip;
              const pSat = new THREE.Vector3(rGeo * Math.cos(thSat), 0, -rGeo * Math.sin(thSat));
              const pTgt = new THREE.Vector3(rGeo * Math.cos(thTgt), 0, -rGeo * Math.sin(thTgt));
              if (threeCtx.geoTarget) threeCtx.geoTarget.position.copy(pTgt);
              if (threeCtx.geoRay) threeCtx.geoRay.rotation.y = thTgt;
              if (threeCtx.earthMesh) threeCtx.earthMesh.rotation.y = TWO_PI * res.endTime / sc.period - sc.startLon * DEG2RAD + spin;

              sat.visible = true;
              sat.position.copy(pSat);
              sat.scale.setScalar(3.4);
              sat.up.set(0, 1, 0);
              sat.lookAt(0, 0, 0);
              threeCtx.plumeGroup.visible = false;

              const toEarth = pSat.clone().negate().normalize();
              beam.mesh.position.copy(pSat);
              beam.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), toEarth);
              beam.mat.uniforms.uTime.value = t * 2.5;
              beam.mat.uniforms.uOpacity.value = isOk ? (0.36 + 0.12 * Math.sin(t * 3.5)) : (0.18 + 0.14 * (Math.sin(t * 7) > 0 ? 1 : 0));

              const subSat = pSat.clone().normalize().multiplyScalar(1.018);
              surfRipples.forEach((rp, idx) => {
                const u = (t * 0.65 + idx / 3) % 1;
                rp.position.copy(subSat);
                rp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), subSat.clone().normalize());
                rp.scale.setScalar(0.5 + u * (isOk ? 3.8 : 2.2));
                rp.material.opacity = (1 - u) * 0.78;
              });
              if (driftArc) {
                const arcPts = [];
                for (let i = 0; i <= 32; i++) {
                  const a = THREE.MathUtils.lerp(thTgt, thSat, i / 32);
                  arcPts.push(new THREE.Vector3(rGeo * Math.cos(a), 0.04, -rGeo * Math.sin(a)));
                }
                driftArc.geometry.dispose();
                driftArc.geometry = new THREE.BufferGeometry().setFromPoints(arcPts);
              }
              setSettlePhase(isOk ? `锁定东经 ${(sc.startLon + sc.shift).toFixed(1)}° · 波束覆盖地面` : '星下点偏离目标经度槽位 · 持续漂移');
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const arc = easeShot(Math.min(1, t / outcome.duration));
                const center = pSat.clone().multiplyScalar(0.45);
                const camAng = thSat + 0.65 + 0.45 * arc;
                const dist = rGeo * THREE.MathUtils.lerp(1.45, 2.1, arc) * Math.max(1, 1.15 / aspect);
                const off = new THREE.Vector3(Math.cos(camAng) * 0.78, 0.52, -Math.sin(camAng) * 0.78).multiplyScalar(dist);
                pointCamera(center, off, new THREE.Vector3(0, 1, 0), 0, 40);
              }
              settlement.canvasFocus = pSat;
            };

          // ---- E8. CONSTELLATION MESH ONLINE & COVERAGE GAP ----
          } else if (kind === 'constellation_success' || kind === 'constellation_gap') {
            const isOk = kind === 'constellation_success';
            const rOrb = displayRadius(sc.radius - RE);
            const rawAngles = res.final.positions.map(p => Math.atan2(p[1], p[0])).sort((a, b) => a - b);
            const nSats = rawAngles.length;
            const nodeRings = rawAngles.map(() => {
              const r = makeRingPulse(group, 0.032, 0.046, isOk ? 0x4bffce : 0x62d9ff);
              r.rotation.x = -Math.PI / 2;
              return r;
            });
            // Inter-Satellite Laser Link (ISL) beams connecting adjacent satellites!
            const links = [];
            const idealGap = TWO_PI / sc.count;
            for (let i = 0; i < nSats; i++) {
              const j = (i + 1) % nSats;
              let gap = rawAngles[j] - rawAngles[i];
              if (gap <= 0) gap += TWO_PI;
              const badGap = !isOk && (Math.abs(gap - idealGap) > sc.tol * DEG2RAD || nSats < sc.count);
              const line = new THREE.Line(
                new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
                new THREE.LineBasicMaterial({ color: badGap ? 0xff4d64 : 0x45ffce, transparent: true, opacity: 0, toneMapped: false })
              );
              group.add(line);
              links.push({ i, j, badGap, line, gap });
            }
            threeCtx.dynamicGroup.visible = true;
            settlement.ticker = (t) => {
              playSettleCue('const_cue', isOk ? 'success' : 'warning');
              const rot = t * 0.22;
              const pts = rawAngles.map(a => new THREE.Vector3(rOrb * Math.cos(a + rot), 0, -rOrb * Math.sin(a + rot)));
              if (threeCtx.fleet) {
                threeCtx.fleet.forEach((m, idx) => {
                  m.visible = idx < pts.length;
                  if (m.visible) m.position.copy(pts[idx]);
                });
              }
              sat.visible = true;
              sat.position.copy(pts[0] || new THREE.Vector3(rOrb, 0, 0));
              sat.scale.setScalar(0.82);
              threeCtx.plumeGroup.visible = false;

              // Sequentially fire laser links around the orbital shell!
              links.forEach((lk, idx) => {
                const startT = 0.35 + idx * 0.32;
                const u = Math.max(0, Math.min(1, (t - startT) / 0.45));
                const a = pts[lk.i], b = pts[lk.j];
                if (a && b && u > 0) {
                  const mid = a.clone().lerp(b, u);
                  lk.line.geometry.setFromPoints([a, mid]);
                  lk.line.material.opacity = lk.badGap ? (0.35 + 0.65 * Math.abs(Math.sin(t * 7))) * u : (0.85 + 0.15 * Math.sin(t * 4 - idx)) * u;
                }
              });
              nodeRings.forEach((nr, idx) => {
                const startT = 0.25 + idx * 0.32;
                const age = t - startT;
                if (age > 0 && pts[idx]) {
                  nr.visible = true;
                  nr.position.copy(pts[idx]);
                  const pU = (age % 1.8) / 1.8;
                  nr.scale.setScalar(0.7 + pU * 2.4);
                  nr.material.opacity = (1 - pU) * 0.85;
                } else nr.visible = false;
              });
              const allDone = t > 0.35 + nSats * 0.32 + 0.4;
              setSettlePhase(!allDone ? '逐星建立星间激光链路...' : isOk ? `${sc.count} 星闭环组网成功 · 全球覆盖上线` : '轨道壳层未闭合 · 存在明显覆盖盲区');
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const yaw = 0.2 + t * 0.22;
                const pitch = THREE.MathUtils.lerp(0.65, 1.05, easeShot(t / outcome.duration));
                const dist = Math.max(3.8, rOrb * 3.05) * Math.max(1, 1.15 / aspect);
                pointCamera(new THREE.Vector3(), new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist), new THREE.Vector3(0, 1, 0), 0, 42);
              }
              settlement.canvasFocus = new THREE.Vector3();
            };

          // ---- E9. PLANE ALIGNMENT SUCCESS & MISALIGNMENT ----
          } else if (kind === 'plane_success' || kind === 'plane_misaligned') {
            const isOk = kind === 'plane_success';
            const tgtSt = elementsToState3D(sc.keepAltKm, sc.keepAltKm, 0, 0, sc.targetIncDeg, sc.targetRaanDeg || 0);
            const tgtEl = stateToElements3D(tgtSt.r, tgtSt.v);
            const rDisp = displayRadius(sc.keepAltKm);
            const tgtPts = Array.from({ length: 181 }, (_, i) => {
              const nu = TWO_PI * i / 180;
              return eciToThree([
                (RE + sc.keepAltKm) * (Math.cos(nu) * tgtEl.pHat[0] + Math.sin(nu) * tgtEl.qHat[0]),
                (RE + sc.keepAltKm) * (Math.cos(nu) * tgtEl.pHat[1] + Math.sin(nu) * tgtEl.qHat[1]),
                (RE + sc.keepAltKm) * (Math.cos(nu) * tgtEl.pHat[2] + Math.sin(nu) * tgtEl.qHat[2])
              ]);
            });
            const comet = isOk ? makeCometPulse(group, tgtPts, 0x45ffce, 0.075) : null;
            // Translucent orbital plane shimmer band (target plane + on fail, actual tilted plane!)
            const mkDisc = (hHat, color, opacity) => {
              const mesh = new THREE.Mesh(
                new THREE.RingGeometry(rDisp * 0.86, rDisp * 1.03, 96),
                new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
              );
              mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), eciDirToThree(hHat));
              group.add(mesh);
              return mesh;
            };
            const tgtDisc = mkDisc(tgtEl.hHat, 0x34d399, isOk ? 0.24 : 0.20);
            const actDisc = !isOk ? mkDisc(res.finalElements.hHat, 0xff5a6e, 0.22) : null;
            threeCtx.dynamicGroup.visible = true;
            const nodeDir = ascendingDirection(res.finalElements.hHat, tgtEl.hHat);
            const sideDir = nodeDir ? eciDirToThree(nodeDir) : new THREE.Vector3(1, 0, 0);
            settlement.ticker = (t) => {
              playSettleCue('pln_cue', isOk ? 'success' : 'warning');
              const sNow = res.stateAt(res.endTime);
              const adv = propagateTwoBody3D(sNow.r, sNow.v, t * 240);
              const p = eciToThree(adv.r);
              sat.visible = true;
              sat.position.copy(p);
              sat.scale.setScalar(0.95);
              sat.up.copy(p.clone().normalize());
              sat.lookAt(p.clone().add(eciDirToThree(adv.v)));
              threeCtx.plumeGroup.visible = false;
              tgtDisc.material.opacity = isOk ? (0.14 + 0.14 * Math.sin(t * 3.5)) : 0.18;
              if (actDisc) actDisc.material.opacity = 0.14 + 0.14 * Math.abs(Math.sin(t * 6.5));
              if (comet) comet.update((t * 0.28) % 1, 0.95);
              setSettlePhase(isOk ? '轨道面法向重合 · 倾角校准锁定' : `轨道面夹角偏差 ${res.planeAngleDeg.toFixed(2)}°`);
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const arc = easeShot(Math.min(1, t / outcome.duration));
                const dist = Math.max(3.4, rDisp * 2.55) * Math.max(1, 1.15 / aspect);
                // Side-on line-of-nodes view so inclination alignment / tilt mismatch is crystal clear!
                const off = sideDir.clone().multiplyScalar(Math.cos(0.35 * arc))
                  .addScaledVector(new THREE.Vector3(-sideDir.z, 0, sideDir.x), Math.sin(0.35 * arc))
                  .add(new THREE.Vector3(0, isOk ? 0.25 + 0.35 * arc : 0.14, 0)).normalize().multiplyScalar(dist);
                pointCamera(new THREE.Vector3(), off, new THREE.Vector3(0, 1, 0), 0, 40);
              }
              settlement.canvasFocus = p;
            };

          // ---- E10. HYPERBOLIC EARTH ESCAPE ----
          } else if (kind === 'earth_escape') {
            const p0 = eciToThree(liveEnd.r);
            const vDir = eciDirToThree(liveEnd.v);
            const escPts = [];
            const escLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xff5e72, transparent: true, opacity: 0.85, toneMapped: false }));
            group.add(escLine);
            const distress = beacon(group, 0xff5a6e, 0.38, p0.x, p0.y, p0.z);
            threeCtx.dynamicGroup.visible = true;
            settlement.ticker = (t) => {
              playSettleCue('esc_cue', 'drift');
              const p = p0.clone().addScaledVector(vDir, t * 0.65);
              sat.visible = true;
              sat.position.copy(p);
              sat.scale.setScalar(0.88);
              sat.rotation.set(t * 0.55, t * 0.72, t * 0.38);
              threeCtx.plumeGroup.visible = false;
              if (escPts.length < 120) {
                escPts.push(p.clone());
                escLine.geometry.dispose();
                escLine.geometry = new THREE.BufferGeometry().setFromPoints(escPts);
              }
              distress.position.copy(p);
              distress.visible = Math.sin(t * 7) > 0;
              setSettlePhase(t < 2.2 ? '速度超越第二宇宙速度' : '脱离地球引力束缚 · 飘向深空');
              if (settlement.cameraLock) {
                const toEarth = p.clone().negate().normalize();
                const side = new THREE.Vector3(-toEarth.z, 0.32, toEarth.x).normalize();
                const off = toEarth.clone().multiplyScalar(-1.35).addScaledVector(side, 0.95).normalize().multiplyScalar((1.3 + t * 0.14) * Math.max(1, 1.15 / threeCtx.camera.aspect));
                pointCamera(p.clone().lerp(new THREE.Vector3(), 0.25), off, new THREE.Vector3(0, 1, 0), 0.05, 42);
              }
              settlement.canvasFocus = p;
            };

          // ---- E11. FUEL EXHAUSTED / STRANDED IN ORBIT / REENTRY NO-ENTRY ----
          } else if (kind === 'fuel_exhausted' || kind === 'deorbit_stranded' || kind === 'reentry_no_entry') {
            const useCapsule = kind === 'reentry_no_entry';
            const p0 = eciToThree(liveEnd.r);
            const rHat = p0.clone().normalize();
            const vHat = eciDirToThree(liveEnd.v);
            const sideHat = new THREE.Vector3().crossVectors(rHat, vHat).normalize();
            const sputter = kind === 'fuel_exhausted' ? makeParticles(group, 70, {
              origin: new THREE.Vector3(0, 0, -0.05), normal: new THREE.Vector3(0, 0, -1),
              speedMin: 0.14, speedMax: 0.45, elevMin: 1.2, elevMax: 1.55,
              size: 0.06, colorStart: 0xa2eaff, colorEnd: 0x3b6891,
              lifeMin: 0.35, lifeMax: 0.95, spawnWindow: 1.35, dust: true, additive: true, opacity: 0.55
            }) : null;
            const sputterHost = new THREE.Group();
            group.add(sputterHost);
            if (sputter) sputterHost.add(sputter.points);
            const warnBeacon = beacon(group, 0xffaa38, 0.22, p0.x, p0.y, p0.z);
            threeCtx.dynamicGroup.visible = true;
            if (useCapsule) {
              threeCtx.capsule ??= createReturnVehicle();
              if (threeCtx.capsule.root.parent !== threeCtx.scene) threeCtx.scene.add(threeCtx.capsule.root);
              threeCtx.capsule.root.visible = true;
              threeCtx.capsule.service.visible = true;
              threeCtx.capsule.chute.visible = false;
              sat.visible = false;
            }
            settlement.ticker = (t) => {
              playSettleCue('stall_cue', kind === 'fuel_exhausted' ? 'warning' : 'drift');
              const adv = propagateTwoBody3D(liveEnd.r, liveEnd.v, t * 140);
              const p = eciToThree(adv.r);
              const curR = p.clone().normalize();
              const curV = eciDirToThree(adv.v);
              if (useCapsule) {
                const cap = threeCtx.capsule;
                cap.root.position.copy(p);
                cap.root.scale.setScalar(0.055);
                cap.root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), curV);
                cap.jet.visible = false;
              } else {
                sat.visible = true;
                sat.position.copy(p);
                sat.scale.setScalar(0.75);
                sat.up.copy(curR);
                sat.lookAt(p.clone().add(curV));
                threeCtx.plumeGroup.visible = false;
              }
              if (sputter) {
                sputterHost.position.copy(p);
                sputterHost.up.copy(curR);
                sputterHost.lookAt(p.clone().add(curV));
                sputter.update(t);
              }
              warnBeacon.position.copy(p);
              warnBeacon.visible = Math.sin(t * 7.5) > 0;
              setSettlePhase(kind === 'fuel_exhausted' ? (t < 1.5 ? '储箱见底 · 发动机喘振熄火' : '推进剂耗尽 · 惯性滞留轨道')
                : '轨道高度仍高于 120 km · 未能离轨再入');
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const pull = easeShot(Math.min(1, t / outcome.duration));
                const center = p.clone().lerp(new THREE.Vector3(), 0.45 * pull);
                const off = sideHat.clone().multiplyScalar(0.72)
                  .addScaledVector(curR, 0.55)
                  .addScaledVector(curV, -0.45 + 0.5 * pull).normalize()
                  .multiplyScalar(THREE.MathUtils.lerp(0.65, 2.75, pull) * Math.max(1, 1.15 / aspect));
                pointCamera(center, off, new THREE.Vector3(0, 1, 0), 0, 40);
              }
              settlement.canvasFocus = p;
            };

          // ---- E12. TRANSFER SUCCESS / LESSON 1 STEP 1 / ORBIT MISS ----
          } else {
            const isOk = outcome.passed;
            const rTgt = displayRadius(sc.targetAltKm || 600);
            const tgtPts = Array.from({ length: 181 }, (_, i) => {
              const a = TWO_PI * i / 180;
              return new THREE.Vector3(rTgt * Math.cos(a), 0.004, -rTgt * Math.sin(a));
            });
            const comet = isOk ? makeCometPulse(group, tgtPts, 0x45ffce, 0.075) : null;
            const lockRing = makeRingPulse(group, 0.045, 0.062, isOk ? 0x45ffce : 0xffaa38);
            // For orbit_miss / lesson1_step1_fail: glowing deviation bar from final apsis to target ring!
            let errBar = null;
            if (!isOk && res.finalElements.isElliptical) {
              const el = res.finalElements;
              const checkR = Math.abs(el.ha - (sc.targetAltKm || 600)) >= Math.abs(el.hp - (sc.targetAltKm || 600)) ? -el.ra : el.rp;
              const pAct = eciToThree(v3Scale(el.pHat, checkR));
              const pOnTgt = pAct.clone().normalize().multiplyScalar(rTgt);
              errBar = missionLine(group, [pAct, pOnTgt], 0xff5a6e, 0.025);
            }
            threeCtx.dynamicGroup.visible = true;
            settlement.ticker = (t) => {
              playSettleCue('trf_cue', isOk ? 'success' : (kind === 'lesson1_step1_fail' ? 'warning' : 'drift'));
              const adv = propagateTwoBody3D(liveEnd.r, liveEnd.v, t * 240);
              const p = eciToThree(adv.r);
              const rHat = p.clone().normalize();
              const vHat = eciDirToThree(adv.v);
              sat.visible = true;
              sat.position.copy(p);
              sat.scale.setScalar(0.88);
              sat.up.copy(rHat);
              sat.lookAt(p.clone().add(vHat));
              threeCtx.plumeGroup.visible = false;
              if (comet) comet.update((t * 0.28) % 1, 0.95);
              const lU = (t * 0.65) % 1;
              lockRing.position.copy(p);
              lockRing.lookAt(threeCtx.camera.position);
              lockRing.scale.setScalar(0.75 + lU * 3.2);
              lockRing.material.opacity = (1 - lU) * 0.85;
              if (errBar) errBar.visible = Math.sin(t * 7) > -0.35;
              setSettlePhase(kind === 'lesson1_step1_pass' ? '远地点精准触及 600 km 目标环'
                : isOk ? '目标圆轨锁定 · 太阳翼受照巡航'
                : '轨道近/远地点偏离目标容差带');
              if (settlement.cameraLock) {
                const aspect = threeCtx.camera.aspect;
                const pull = easeShot(Math.min(1, t / outcome.duration));
                const center = p.clone().lerp(new THREE.Vector3(), 0.25 + 0.75 * pull);
                const maxR = Math.max(rTgt, p.length());
                const dist = THREE.MathUtils.lerp(0.58, Math.max(3.6, maxR * 2.55), pull) * Math.max(1, 1.15 / aspect);
                const yaw = Math.atan2(p.x, p.z) + 0.55 + 0.55 * pull + Math.max(0, t - outcome.duration) * 0.12;
                const pitch = THREE.MathUtils.lerp(0.28, 0.72, pull);
                const off = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist);
                pointCamera(center, off, new THREE.Vector3(0, 1, 0), 0, THREE.MathUtils.lerp(36, 42, pull));
              }
              settlement.canvasFocus = p;
            };
          }
        }

        // Prime first frame immediately
        if (settlement.ticker) settlement.ticker(settlement.elapsed, 0.016);
      }

      function tickSettlement(dtReal) {
        if (!settlement.active || !settlement.outcome) return;
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!reduced) settlement.elapsed += dtReal;
        const t = settlement.elapsed;
        const dur = settlement.outcome.duration || 5.4;
        const pct = Math.min(100, (t / dur) * 100);
        const bar = $('settleBar');
        if (bar) bar.style.width = pct.toFixed(1) + '%';
        if (settlement.ticker) settlement.ticker(t, dtReal);
      }

      // 2D Canvas fallback visual effects overlay (when WebGL is unavailable)
      function paintSettlementCanvas(ctx, project, w, h) {
        const out = settlement.outcome;
        if (!out) return;
        const t = settlement.elapsed;
        const focus = settlement.canvasFocus ? project(settlement.canvasFocus) : [w / 2, h / 2, 0];
        const cx = Math.abs(focus[2]) <= 1 ? focus[0] : w / 2;
        const cy = Math.abs(focus[2]) <= 1 ? focus[1] : h / 2;
        ctx.save();
        if (out.tone === 'catastrophe') {
          const hitAge = Math.max(0, t - 0.65);
          if (hitAge > 0) {
            const r = Math.min(w, h) * (0.04 + 0.24 * easeShot(Math.min(1, hitAge / 0.9)));
            const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
            grad.addColorStop(0, `rgba(255,248,220,${Math.exp(-hitAge * 2.4).toFixed(2)})`);
            grad.addColorStop(0.45, `rgba(255,112,42,${(Math.exp(-hitAge * 1.4) * 0.72).toFixed(2)})`);
            grad.addColorStop(1, 'rgba(255,48,24,0)');
            ctx.fillStyle = grad;
            ctx.beginPath(); ctx.arc(cx, cy, r, 0, TWO_PI); ctx.fill();
            ctx.strokeStyle = `rgba(255,205,130,${Math.max(0, 1 - hitAge / 1.1).toFixed(2)})`;
            ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(cx, cy, r * 1.35, 0, TWO_PI); ctx.stroke();
          }
        } else if (out.tone === 'success') {
          const pU = (t * 0.65) % 1;
          const r = 18 + pU * 76;
          ctx.strokeStyle = `rgba(69,255,206,${((1 - pU) * 0.85).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, TWO_PI); ctx.stroke();
        } else {
          const pU = (t * 0.75) % 1;
          const r = 14 + pU * 54;
          ctx.strokeStyle = out.tone === 'warning'
            ? `rgba(251,191,36,${((1 - pU) * 0.8).toFixed(2)})`
            : `rgba(125,211,252,${((1 - pU) * 0.75).toFixed(2)})`;
          ctx.setLineDash([6, 4]);
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, TWO_PI); ctx.stroke();
        }
        ctx.restore();
      }

      function startMainRenderLoop() {
        function frame(now) {
          const dtReal = threeCtx._lastNow ? Math.min(0.25, (now - threeCtx._lastNow) / 1000) : 0.016;
          threeCtx._lastNow=now;
          const pose=[threeCtx.targetYaw,threeCtx.targetPitch,threeCtx.targetDist,state.cameraMode].join();
          if(threeCtx.dirty||pose!==threeCtx.pose){
            threeCtx.dirty=false;threeCtx.pose=pose;threeCtx.until=now+1550;
          }
          if(state.simStatus!=='running'&&!settlement.active&&now>threeCtx.until){
            state.rafId=requestAnimationFrame(frame);return;
          }
          if (state.simStatus === 'running' && state.scenario) {
            const advance=playbackAdvance(dtReal);
            if(isDock()&&state.holdAtGates){
              const gate=getNextUnconfirmedDockGate(state.simResult,true,state.confirmedDockGateCount);
              if(gate&&gate.t0>state.simTime-1e-6&&gate.t0<=state.simTime+advance+1e-6){
                state.simTime=gate.t0;
                pauseSimulation();
                showToast(`${gate.label}，请点击「确认并继续」放行`);
              }else{
                const clamped=clampDockTime(state.simTime+advance,state.simResult,true,state.confirmedDockGateCount);
                if(clamped.clamped){
                  state.simTime=clamped.time;
                  pauseSimulation();
                  showToast(`${clamped.gate.label}，请点击「确认并继续」放行`);
                }else state.simTime+=advance;
              }
            }else state.simTime+=advance;
            if (state.simTime >= playbackEnd()) {
              state.simTime = state.scenario.deadlineSec;
              finishSimulation();
            } else {
              updateSatellite3D();
              updateHUD();
            }
          }

          if (settlement.active && settlement.renderScene) {
            if (threeCtx.earthMesh && !isGeo()) threeCtx.earthMesh.rotation.y = -3.24 + (state.simTime + settlement.elapsed * 20) * 0.000072921;
            if (threeCtx.cloudMesh) threeCtx.cloudMesh.rotation.y = (state.simTime + settlement.elapsed * 20) * 0.000079;
            tickSettlement(dtReal);
            if (!settlement.cameraLock) {
              const lerpK = 1 - Math.exp(-8 * dtReal);
              threeCtx.camYaw += (threeCtx.targetYaw - threeCtx.camYaw) * lerpK;
              threeCtx.camPitch += (threeCtx.targetPitch - threeCtx.camPitch) * lerpK;
              threeCtx.camDist += (threeCtx.targetDist - threeCtx.camDist) * lerpK;
              const focus = settlement.canvasFocus || new THREE.Vector3();
              const cosP = Math.cos(threeCtx.camPitch);
              const off = new THREE.Vector3(
                threeCtx.camDist * cosP * Math.sin(threeCtx.camYaw),
                threeCtx.camDist * Math.sin(threeCtx.camPitch),
                threeCtx.camDist * cosP * Math.cos(threeCtx.camYaw)
              );
              pointCamera(focus, off, new THREE.Vector3(0, 1, 0), 0, 40);
              if (settlement.outcome.scene === 'return_ground' && threeCtx.landingScene) {
                threeCtx.landingScene.sky.position.copy(threeCtx.camera.position);
              } else if (settlement.outcome.scene === 'dock' && threeCtx.dock) {
                const dk = threeCtx.dock;
                dk.earth.position.set(threeCtx.camera.position.x, threeCtx.camera.position.y - 150, threeCtx.camera.position.z);
                dk.clouds.position.copy(dk.earth.position); dk.air.position.copy(dk.earth.position);
                dk.sky.position.copy(threeCtx.camera.position);
              } else if (settlement.outcome.scene === 'planetary' && threeCtx.planetary) {
                threeCtx.planetary.sky.position.copy(threeCtx.camera.position);
              } else if (isLunar()) {
                threeCtx.sky.position.copy(threeCtx.camera.position);
              }
            }
            if (dom.labelsOverlay.childElementCount) { dom.labelsOverlay.childElementCount=0;threeCtx.labelHTML='';if(callbacks.onLabels)callbacks.onLabels([]); }
            threeCtx.renderer.render(settlement.renderScene, threeCtx.camera);
            state.rafId = requestAnimationFrame(frame);
            return;
          }
          
          if(threeCtx.earthMesh)threeCtx.earthMesh.rotation.y=isGeo()?
            TWO_PI*state.simTime/state.scenario.period-state.scenario.startLon*DEG2RAD:
            -3.24+state.simTime*.000072921;
          if (threeCtx.cloudMesh) threeCtx.cloudMesh.rotation.y = state.simTime*.000079;

          const lerpK = 1 - Math.exp(-8 * dtReal);
          threeCtx.camYaw += (threeCtx.targetYaw - threeCtx.camYaw) * lerpK;
          threeCtx.camPitch += (threeCtx.targetPitch - threeCtx.camPitch) * lerpK;
          threeCtx.camDist += (threeCtx.targetDist - threeCtx.camDist) * lerpK;

          const shot=currentShot();
          const detail=!!shot||state.cameraMode==='follow'||(isDock()&&autoCamera()&&state.simStatus!=='planning');
          threeCtx.detail=detail;dom.viewport3d.classList.toggle('detail',detail);
          threeCtx.dynamicGroup.visible=!detail;
          threeCtx.trailLine.visible=!detail&&!isLunar()&&!isDock()&&!isMission()&&state.simTime>0;
          const camera=threeCtx.camera;
          if(!shot){
            camera.up.set(0,1,0);
            if(camera.fov!==42){camera.fov=42;camera.updateProjectionMatrix()}
          }
          if(isDock()){
            renderDockCamera();
            state.rafId=requestAnimationFrame(frame);
            return;
          }
          if(isPlanetary()){
            dom.viewport3d.classList.remove('landing');
            renderPlanetary(lerpK);
            state.rafId=requestAnimationFrame(frame);
            return;
          }
          if(isLanding()||isDeep()){
            dom.viewport3d.classList.remove('landing');
            if(isDeep())renderDeep();else renderDescent();
            state.rafId=requestAnimationFrame(frame);
            return;
          }
          const local=localReturnView();
          dom.viewport3d.classList.toggle('landing',local);
          if(local){
            renderLanding();
            state.rafId=requestAnimationFrame(frame);
            return;
          }
          if(shot){
            orbitShot(shot);
          }else if (state.cameraMode === 'follow' && state.simResult) {
            const {satGroup,frame}=threeCtx;
            const rDir=eciDirToThree(frame.rtn.R);
            const chase=rDir.clone().multiplyScalar(.45)
              .addScaledVector(eciDirToThree(frame.rtn.T),-.72)
              .addScaledVector(eciDirToThree(frame.rtn.N),-.38);
            threeCtx.lookTarget.copy(satGroup.position);
            pointCamera(satGroup.position,chase.multiplyScalar(threeCtx.camDist*satGroup.scale.x),rDir,0,42);
          } else {
            const center=state.moonView?threeCtx.moonMesh.position:lunarOverview()?new THREE.Vector3(-29,0,-20):new THREE.Vector3();
            threeCtx.lookTarget.lerp(center, lerpK);
            const cosP = Math.cos(threeCtx.camPitch);
            const arc=autoCamera()&&state.simStatus!=='planning' ? .22*Math.sin(TWO_PI*state.simTime/playbackEnd()):0;
            const yaw=threeCtx.camYaw+arc;
            threeCtx.camera.position.set(threeCtx.camDist*cosP*Math.sin(yaw),threeCtx.camDist*Math.sin(threeCtx.camPitch),threeCtx.camDist*cosP*Math.cos(yaw));
            threeCtx.camera.position.add(threeCtx.lookTarget);
            threeCtx.camera.lookAt(threeCtx.lookTarget);
          }
          if(isLunar())threeCtx.sky.position.copy(threeCtx.camera.position);
          else threeCtx.sky.position.set(0,0,0);
          threeCtx.roll=threeCtx.roll||0;
          threeCtx.roll+=((!isLunar()&&(state.cameraMode==='3d'||autoCamera()&&state.scenario.type!=='plane')?-.36:0)-threeCtx.roll)*lerpK;
          if(!shot&&state.cameraMode!=='follow')threeCtx.camera.rotateZ(threeCtx.roll);
          if (threeCtx.renderer) {
            if(isReturn())frameReturnVehicle();
            threeCtx.renderer.render(threeCtx.scene, threeCtx.camera);
            updateProjectedLabels();
          }
          state.rafId = requestAnimationFrame(frame);
        }
        if (state.rafId === null) state.rafId = requestAnimationFrame(frame);
      }

      function resize3D() {
        if (!threeCtx.renderer || !threeCtx.camera) return;
        const w = Math.max(1, dom.viewport3d.clientWidth), h = Math.max(1, dom.viewport3d.clientHeight);
        threeCtx.camera.aspect = w / h; threeCtx.camera.updateProjectionMatrix();
        threeCtx.renderer.setSize(w, h, false);
        threeCtx.dirty=true;if(state.scenario&&state.cameraMode!=='follow')setCameraMode(state.cameraMode);
      }

      // 6B. PURE UX & CAMERA HELPERS
      // =========================================================================
      function formatPlanetaryTargetHtml(sc) {
        if (!sc) return '';
        const head = sc.isCircular
          ? `环${sc.body.short} ${sc.targetHp} km 圆轨`
          : `${sc.targetHp} × ${sc.targetHa} km`;
        const tolLine = `近心 ±${sc.tolHp} km · 远心 ±${sc.tolHa} km`;
        return `${head}<div class="text-xs font-normal mt-0.5">${tolLine}</div>`;
      }

      function isTextInputActive(el) {
        if (!el) return false;
        if (el.isContentEditable) return true;
        const tag = el.tagName;
        if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
        if (tag === 'INPUT') {
          const type = String(el.type || 'text').toLowerCase();
          return !['range', 'checkbox', 'radio', 'button', 'submit', 'reset'].includes(type);
        }
        return false;
      }

      const DOCK_GATE_META = [
        { phaseIdx: 2, label: '400 m 停泊', short: '400 m' },
        { phaseIdx: 4, label: '30 m 停泊', short: '30 m' },
        { phaseIdx: 6, label: '5 m 放行', short: '5 m' }
      ];

      function getDockGates(res) {
        if (!res || !Array.isArray(res.phases)) return [];
        const endT = res.endTime ?? 0;
        const gates = [];
        for (const meta of DOCK_GATE_META) {
          const ph = res.phases[meta.phaseIdx];
          if (ph && ph.t0 < endT - 1e-6) {
            gates.push({ ...meta, gateIndex: gates.length, t0: ph.t0, phaseName: ph.name });
          }
        }
        return gates;
      }

      function getNextUnconfirmedDockGate(res, holdAtGates, confirmedCount = 0) {
        if (!holdAtGates) return null;
        const gates = getDockGates(res);
        const idx = Math.max(0, confirmedCount | 0);
        return idx < gates.length ? gates[idx] : null;
      }

      function clampDockTime(targetTime, res, holdAtGates, confirmedCount = 0) {
        const gate = getNextUnconfirmedDockGate(res, holdAtGates, confirmedCount);
        if (gate && targetTime > gate.t0 + 1e-6) {
          return { time: gate.t0, clamped: true, gate };
        }
        return { time: targetTime, clamped: false, gate: null };
      }

      function invalidateDockConfirmationsOnEdit(key, prevCount = 0) {
        const c = Math.max(0, prevCount | 0);
        if (key === 'minutes' || key === 'approachSec') return 0;
        if (key === 'trim' || key === 'angle' || key === 'alignSec') return Math.min(c, 1);
        if (key === 'speed' || key === 'retreat') return Math.min(c, 2);
        return c;
      }

      function computeSafeShotDistance({ craftRadius = 0.2, cScale = 0.62, posLen = 12, fovDeg = 36, aspect = 1.6, desiredDist = 0.6, offsetFactor = 0.35 }) {
        const craftR = Math.max(0.05, craftRadius * cScale);
        const halfV = (fovDeg * 0.5) * Math.PI / 180;
        const safeAspect = Math.max(0.45, aspect || 1.6);
        const halfH = Math.atan(Math.tan(halfV) * safeAspect);
        const halfSafe = Math.max(0.08, Math.min(halfV, halfH));
        const offsetLimit = Math.min(offsetFactor * craftR, 0.06 * Math.max(0.5, posLen));
        const safeDist = ((craftR + offsetLimit) / Math.sin(halfSafe)) * 1.25;
        return {
          craftR,
          offsetLimit,
          safeDist,
          dist: Math.max(desiredDist, safeDist)
        };
      }

      function formatTimeExact(seconds, longClock = false) {
        const s = Math.max(0, Number(seconds) || 0);
        const tenths = Math.round(s * 10);
        const wholeSec = Math.floor(tenths / 10);
        const frac = tenths % 10;
        const hrs = Math.floor(wholeSec / 3600);
        const mins = Math.floor((wholeSec % 3600) / 60);
        const secs = wholeSec % 60;
        const pad = n => String(n).padStart(2, '0');
        const base = longClock
          ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}`
          : `${pad(Math.floor(wholeSec / 60))}:${pad(secs)}`;
        return `${base}.${frac}`;
      }

      function formatTimelineClock(seconds, { running = false, longClock = false } = {}) {
        const s = Math.max(0, Number(seconds) || 0);
        const subSec = !running && Math.abs(s - Math.round(s)) > 0.04;
        return `T+${subSec ? formatTimeExact(s, longClock) : formatTimeMMSS(s, longClock)}`;
      }

      function deriveDynamicTeachingHint({ mode, lessonStage, simStatus, simTime, sc, res, live, stepReady, control }) {
        if (!sc || !res) return '';
        const isLesson = mode === 'lesson';
        if (isLesson) {
          const el = res.finalElements || {};
          const hp = Number.isFinite(el.hp) ? el.hp.toFixed(1) : '—';
          const ha = Number.isFinite(el.ha) ? el.ha.toFixed(1) : '逃逸';
          const rb0 = res.resolvedBurns && res.resolvedBurns[0];
          if (simStatus === 'planning') {
            if (lessonStage === 1) {
              if (!rb0 || !rb0.dvT) {
                return '向右拖动「沿飞行方向加速」滑块（速度增量 ΔvT），把<strong>远地点</strong>抬到 <strong>600 ± 10 km</strong>。先调到 50 m/s，再用下方按钮微调。';
              }
              if (stepReady) {
                return `远地点已到 <strong>${ha} km</strong>。点击右下角「开始仿真」，观察卫星经过最高点后会回到哪里。`;
              }
              return `远地点为 <strong>${ha} km</strong>，${el.ha > 610 ? '减小' : '增大'}「沿飞行方向加速」，向 <strong>600 km</strong> 靠近。每次可微调 0.1 m/s。`;
            }
            if (res.passed) {
              return lessonStage === 3
                ? '已完成霍曼转移！可查看「简报与复盘」，或进入「自由实训」选择其他任务。'
                : '两端高度均已达标。点击「开始仿真」，验证规划的 600 km 圆轨道。';
            }
            if (!rb0 || Math.abs(rb0.postElements.ha - 600) > 10) {
              return '先选 B1，将第一次点火后的远地点调至 590–610 km，再调 B2。';
            }
            return el.ha > 610
              ? '第二次加速过大，减小 B2 速度增量，让两端都在 590–610 km 内。'
              : '选择 B2，在远地点再次加速，将<strong>近地点</strong>也抬到 <strong>600 ± 10 km</strong>。';
          }
          if (simStatus === 'running' || simStatus === 'paused') {
            const prefix = simStatus === 'paused' ? '<strong>[已暂停]</strong> ' : '';
            const vr = live?.r && live?.v ? (live.r[0] * live.v[0] + live.r[1] * live.v[1] + live.r[2] * live.v[2]) / Math.max(1, Math.hypot(live.r[0], live.r[1], live.r[2])) : 0;
            if (lessonStage === 1) {
              const postT = rb0 ? (rb0.time ?? 0) : 0;
              const period = rb0?.postElements?.period || 5600;
              if (simTime < postT) return prefix + '准备在近地点点火，沿飞行方向加速抬升远地点。';
              if (simTime > postT + period * 0.42 && simTime < postT + period * 0.58) {
                return prefix + `卫星正经过远地点（最高约 ${ha} km），此时速率最低；若不再次加速，将滑回 400 km。`;
              }
              if (vr < -0.02 || simTime >= postT + period * 0.58) {
                return prefix + '卫星正在回落向 <strong>400 km</strong> 原近地点：一次加速无法固定高轨。';
              }
              return prefix + '已点火加速！卫星正在向远地点爬升，高度升高、速率逐渐降低。';
            }
            const rb1 = res.resolvedBurns && res.resolvedBurns[1];
            if (rb1 && rb1.dvMagMs >= 0.05 && simTime < rb1.time) {
              return prefix + '卫星沿转移椭圆滑行前往远地点，准备在最高点执行 B2 圆化点火。';
            }
            if (!rb1 || rb1.dvMagMs < 0.05) {
              return prefix + '尚未设置有效的 B2 远地点加速，卫星将继续沿椭圆轨道回落至原近地点。';
            }
            if (res.passed) {
              return prefix + `B2 远地点圆化已执行，轨道已稳定在 <strong>${hp} × ${ha} km</strong>。`;
            }
            return prefix + `B2 远地点加速已执行，终态轨道为 <strong>${hp} × ${ha} km</strong>，可观察与 600 km 圆轨的偏差。`;
          }
          if (simStatus === 'finished') {
            if (lessonStage === 1) {
              return stepReady
                ? '第一步完成！卫星经过远地点后又回到了 <strong>400 km</strong>。点击右下角「继续第二次点火」在远地点圆化轨道。'
                : '仿真结束，远地点尚未进入 590–610 km 范围。请点击「返回调整」后继续微调。';
            }
            return res.passed
              ? '霍曼转移验证通过！可展开下方「简报与复盘」查看详情，或进入「自由实训」探索其他科目。'
              : '仿真结束（未完全达标）。请展开「简报与复盘」核对近/远地点高度差并回到规划微调。';
          }
        }

        // Non-lesson playback / finished dynamic hints
        if (simStatus === 'running' || simStatus === 'paused') {
          const paused = simStatus === 'paused';
          const tag = paused ? '<strong>[已暂停]</strong> ' : '';
          if (sc.type === 'planet' || sc.type === 'moon') {
            const pMap = { approach: '进近飞行中', orbit: '环绕捕获段', escape: '双曲飞掠中', miss: '偏离目标', post: '捕获后轨跟踪' };
            return tag + `${sc.body.name} · ${pMap[live?.phase] || res.status}，${paused ? '可拖动时间轴或切换视角观察' : '观察近心点捕获与轨迹演进'}。`;
          }
          if (sc.type === 'lunar') {
            return tag + `地月转移飞行中，${paused ? '可拖动时间轴或切换近月特写' : '观察月球运动与近月制动时机'}。`;
          }
          if (sc.type === 'debris') {
            return tag + `碎片规避仿真${paused ? '已暂停' : '进行中'}，对比实时距离与安全阈值 ≥ ${sc.safeDistKm} km。`;
          }
          if (sc.type === 'docking') {
            const stName = live?.stage?.name || '交会进行中';
            return tag + `当前阶段：<strong>${stName}</strong>。${paused ? '可调整允许参数或点击阶段查看过程' : '观察相对位置与接近速度变化'}。`;
          }
          if (sc.type === 'reentry') {
            return tag + `${live?.stage || '返回再入'}，观察减速与开伞时机。`;
          }
          return tag + `仿真${paused ? '已暂停' : '运行中'}，可随时拖动时间轴或切换镜头观察轨道变化。`;
        }
        if (simStatus === 'finished') {
          return res.passed
            ? '仿真完成，任务已达标！可展开下方「简报与复盘」查看评分，或开启「叠加参考轨」对比最优解。'
            : '仿真结束（未达标）。请展开「简报与复盘」核对未通过项，返回规划调整后重试。';
        }
        return '';
      }



  function zoomBy(factor) {
    takeControl();
    const minD = settlement.active ? 0.06 : zoomMin();
    const maxD = settlement.active ? Math.max(120, zoomLimit()) : zoomLimit();
    threeCtx.targetDist = Math.max(minD, Math.min(maxD, threeCtx.targetDist * factor));
    threeCtx.dirty = true;
  }

  function toggleAltitudeScale() {
    if (isPlanetary()) {
      state.planetCloseView = !state.planetCloseView;
      if (state.planetCloseView) state.cameraMode = '3d';
      rebuild3DOrbits();
      setCameraMode(state.cameraMode, true);
      threeCtx.dirty = true;
      return;
    }
    if (isLunar()) {
      state.moonView = !state.moonView;
      if (state.moonView) state.cameraMode = '3d';
      rebuild3DOrbits();
      setCameraMode(state.cameraMode, true);
      threeCtx.dirty = true;
      return;
    }
    threeCtx.altitudeScale = threeCtx.altitudeScale === 1 ? 3 : 1;
    rebuild3DOrbits();
    updateSatellite3D();
    setCameraMode(state.cameraMode, true);
    threeCtx.dirty = true;
  }

  function toggleSettleMute() {
    settlement.muted = !settlement.muted;
    return settlement.muted;
  }

  function dispose() {
    if (state.rafId !== null) {
      try { cancelAnimationFrame(state.rafId); } catch (e) {}
      state.rafId = null;
    }
    try { stopSettlement(false); } catch (e) {}
    if (threeCtx.renderer) {
      try { threeCtx.renderer.dispose(); } catch (e) {}
      threeCtx.renderer = null;
    }
  }

  return {
    threeCtx,
    settlement,
    initThreeScene,
    startMainRenderLoop,
    rebuild3DOrbits,
    updateSatellite3D,
    setCameraMode,
    resetScenarioCamera,
    takeControl,
    resize3D,
    startSettlement,
    stopSettlement,
    releaseSettlementCamera,
    toggleSettleMute,
    zoomBy,
    toggleAltitudeScale,
    autoCamera,
    currentShot,
    makeShotList,
    dispose,
  };
};
