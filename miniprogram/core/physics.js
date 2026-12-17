// AUTO-GENERATED from 3d.html by scripts/sync-miniprogram.mjs — DO NOT EDIT MANUALLY.
'use strict';

      const MU = 398600.4418;
      const RE = 6378.137;
      const G0 = 9.80665;
      const ATM_ALT_KM = 120.0;
      const TWO_PI = Math.PI * 2;
      const DEG2RAD = Math.PI / 180;
      const RAD2DEG = 180 / Math.PI;
      const SCENE_SCALE = 1 / RE;

      const SCENARIO_META = {
        l1:{id:'l1',name:'日地 L1 点轨道维持',short:'L1 轨道维持'},
        asteroid:{id:'asteroid',name:'小行星飞越探测',short:'小行星飞越'},
        landing:{id:'landing',name:'月球软着陆',short:'软着陆'},
        geo:{id:'geo',name:'同步卫星定点',short:'同步定点'},
        constellation:{id:'constellation',name:'星座组网部署',short:'星座组网'},
        freeReturn:{id:'freeReturn',name:'绕月自由返回',short:'自由返回'},
        transfer: { id: 'transfer', name: '轨道升降', short: '升降轨', icon: 'trending-up' },
        deorbit:  { id: 'deorbit',  name: '降低近地点', short: '离轨', icon: 'arrow-down-circle' },
        plane:    { id: 'plane',    name: '轨道面调整', short: '改倾角', icon: 'compass' },
        debris:   { id: 'debris',   name: '碎片规避', short: '避撞', icon: 'shield-alert' },
        lunar:    { id: 'lunar',    name: '地月空间转移', short: '地月转移' },
        planet:   { id: 'planet',   name: '太阳系行星捕获', short: '行星捕获' },
        moon:     { id: 'moon',     name: '主要卫星捕获', short: '卫星捕获' },
        reentry:  { id:'reentry', name:'飞船返回再入', short:'飞船返回再入', icon:'arrow-down-to-line' },
        docking:  { id:'docking', name:'交会对接全过程', short:'交会对接', icon:'target' }
      };

      // Complete 24-body Solar System catalog (8 planets + Pluto + 15 major moons).
      // Physical constants (GM km³/s², mean/equatorial radius km): NASA/JPL Horizons.
      const SOLAR_BODY_LIST = [
        // --- 9 Planets & Dwarf Planet ---
        { id:'mercury', name:'水星', short:'水星', en:'Mercury', kind:'planet', parent:'sun', system:'内太阳系', code:'MOI',
          mu:22031.8, radius:2439.7, atmKm:0, tiltDeg:0.03, rotHours:1407.6, vInf:2.8, startR:12,
          hpRange:[400,800], hpStep:20, capRatio:[1.0,1.0], tolHp:[60,28,10], tolHa:[100,45,16],
          isp:450, dryMassKg:550, dvStep:0.1, b1Step:0.01, speeds:[30,150,600,2400],
          shaderType:'rocky', accent:'#a8a29e', fact:'最靠近太阳的类地行星 · 卡洛里斯盆地与辐射纹陨坑' },
        { id:'venus', name:'金星', short:'金星', en:'Venus', kind:'planet', parent:'sun', system:'内太阳系', code:'VOI',
          mu:324858.6, radius:6051.8, atmKm:180, tiltDeg:177.4, rotHours:-5832.5, vInf:2.7, startR:11,
          hpRange:[420,820], hpStep:20, capRatio:[2.2,2.8], tolHp:[75,35,14], tolHa:[260,120,45],
          isp:450, dryMassKg:650, dvStep:0.5, b1Step:0.01, speeds:[30,150,600,2400],
          shaderType:'atm', atmColor:[0.98,0.82,0.48], atmStrength:1.15, clouds:true, accent:'#f5c774', fact:'浓密硫酸云层与超自转大气 · 须避开 180 km 高层大气' },
        { id:'earth', name:'地球', short:'地球', en:'Earth', kind:'planet', parent:'sun', system:'内太阳系', code:'EOI',
          mu:398600.4418, radius:6378.137, atmKm:120, tiltDeg:23.44, rotHours:23.93, vInf:2.5, startR:11,
          hpRange:[420,840], hpStep:20, capRatio:[2.2,2.8], tolHp:[75,35,14], tolHa:[280,130,50],
          isp:450, dryMassKg:650, dvStep:0.5, b1Step:0.01, speeds:[30,150,600,2400],
          shaderType:'earth', atmColor:[0.30,0.72,1.0], atmStrength:1.05, clouds:true, accent:'#38bdf8', fact:'行星际返航捕获演练 · 须高于 120 km 大气层界限' },
        { id:'mars', name:'火星', short:'火星', en:'Mars', kind:'planet', parent:'sun', system:'内太阳系', code:'MOI',
          mu:42828.37, radius:3396.2, atmKm:100, tiltDeg:25.19, rotHours:24.62, vInf:2.3, startR:12,
          hpRange:[320,680], hpStep:20, capRatio:[1.0,1.0], tolHp:[55,25,10], tolHa:[95,42,16],
          isp:450, dryMassKg:600, dvStep:0.1, b1Step:0.01, speeds:[30,150,600,2400],
          shaderType:'atm', atmColor:[0.95,0.52,0.34], atmStrength:0.72, accent:'#e0724a', fact:'水手峡谷与奥林匹斯山 · 须高于 100 km 稀薄大气界面' },
        { id:'jupiter', name:'木星', short:'木星', en:'Jupiter', kind:'planet', parent:'sun', system:'气态与冰巨星', code:'JOI',
          mu:126686534, radius:71492, atmKm:1500, tiltDeg:3.13, rotHours:9.93, vInf:5.4, startR:12,
          hpRange:[22000,42000], hpStep:1000, capRatio:[7.0,9.0], tolHp:[2400,1100,420], tolHa:[28000,12000,4500],
          isp:450, dryMassKg:900, dvStep:1, b1Step:0.1, speeds:[120,600,3000,15000],
          ring:{ innerR:1.29, outerR:1.81, hazard:false, style:'faint', opacity:0.22 },
          shaderType:'gas', atmColor:[0.92,0.78,0.60], atmStrength:0.55, accent:'#d89c6a', fact:'太阳系最大行星 · 大红斑风暴 · 极深引力井科学椭圆捕获' },
        { id:'saturn', name:'土星', short:'土星', en:'Saturn', kind:'planet', parent:'sun', system:'气态与冰巨星', code:'SOI',
          mu:37931187, radius:60268, atmKm:1200, tiltDeg:26.73, rotHours:10.66, vInf:4.8, startR:12,
          hpRange:[96000,136000], hpStep:2000, capRatio:[3.8,4.8], tolHp:[3600,1600,600], tolHa:[22000,10000,3800],
          isp:450, dryMassKg:850, dvStep:1, b1Step:0.1, speeds:[180,900,4500,18000],
          ring:{ innerR:1.24, outerR:2.27, hazard:true, style:'saturn', opacity:0.96 },
          shaderType:'gas', atmColor:[0.95,0.86,0.62], atmStrength:0.52, accent:'#e5c687', fact:'主星环延伸至 2.27 倍半径 · 须在主环外缘之外安全捕获' },
        { id:'uranus', name:'天王星', short:'天王星', en:'Uranus', kind:'planet', parent:'sun', system:'气态与冰巨星', code:'UOI',
          mu:5793939, radius:25559, atmKm:800, tiltDeg:97.77, rotHours:-17.24, vInf:4.0, startR:12,
          hpRange:[34000,54000], hpStep:1000, capRatio:[3.4,4.4], tolHp:[1600,750,280], tolHa:[9500,4200,1600],
          isp:450, dryMassKg:750, dvStep:1, b1Step:0.05, speeds:[120,600,3000,12000],
          ring:{ innerR:1.64, outerR:2.01, hazard:true, style:'uranus', opacity:0.56 },
          shaderType:'gas', atmColor:[0.58,0.92,0.96], atmStrength:0.82, accent:'#7de2e8', fact:'自转轴倾角 97.8° 侧躺公转 · 须避开 2.01 倍半径暗环区' },
        { id:'neptune', name:'海王星', short:'海王星', en:'Neptune', kind:'planet', parent:'sun', system:'气态与冰巨星', code:'NOI',
          mu:6836529, radius:24764, atmKm:800, tiltDeg:28.32, rotHours:16.11, vInf:4.2, startR:12,
          hpRange:[24000,44000], hpStep:1000, capRatio:[3.6,4.6], tolHp:[1400,650,240], tolHa:[8500,3800,1500],
          isp:450, dryMassKg:750, dvStep:1, b1Step:0.05, speeds:[120,600,3000,12000],
          ring:{ innerR:1.69, outerR:2.54, hazard:false, style:'faint', opacity:0.20 },
          shaderType:'gas', atmColor:[0.28,0.58,1.0], atmStrength:0.95, accent:'#4f86f7', fact:'太阳系最强超声速风暴 · 深蓝甲烷大气与大暗斑' },
        { id:'pluto', name:'冥王星', short:'冥王星', en:'Pluto', kind:'planet', parent:'sun', system:'柯伊伯带', code:'POI',
          mu:869.6, radius:1188.3, atmKm:50, tiltDeg:122.5, rotHours:-153.3, vInf:1.15, startR:12,
          hpRange:[280,620], hpStep:20, capRatio:[1.0,1.0], tolHp:[45,20,8], tolHa:[75,35,14],
          isp:420, dryMassKg:500, dvStep:0.1, b1Step:0.01, speeds:[30,150,600,2400],
          shaderType:'atm', atmColor:[0.62,0.82,0.98], atmStrength:0.46, accent:'#d8bfa8', fact:'汤博区氮冰心形平原 · 稀薄氮霾大气边界 50 km' },

        // --- 15 Major Moons ---
        { id:'luna', name:'月球', short:'月球', en:'Moon', kind:'moon', parent:'earth', system:'地月/火星系', code:'LOI',
          mu:4902.8, radius:1737.4, atmKm:0, tiltDeg:6.68, rotHours:655.7, vInf:0.90, startR:12,
          hpRange:[140,380], hpStep:10, capRatio:[1.0,1.0], tolHp:[35,16,6], tolHa:[60,26,10],
          isp:420, dryMassKg:500, dvStep:0.1, b1Step:0.01, speeds:[20,100,400,1500],
          shaderType:'rocky', accent:'#cbd5e1', parentSky:{ id:'earth', dist:26, scale:2.8, dir:[-0.62,0.28,-0.73] },
          fact:'地球天然卫星 · 玄武岩月海与第谷辐射纹 · 真空低轨捕获' },
        { id:'phobos', name:'火卫一', short:'火卫一', en:'Phobos', kind:'moon', parent:'mars', system:'地月/火星系', code:'PhOI',
          mu:0.000711, radius:11.27, atmKm:0, tiltDeg:1.1, rotHours:7.65, vInf:0.0042, startR:10,
          hpRange:[8,18], hpStep:1, capRatio:[1.0,1.0], tolHp:[2.0,0.9,0.35], tolHa:[3.2,1.5,0.6],
          isp:300, dryMassKg:400, dvStep:0.01, b1Step:0.001, speeds:[30,150,600,2400],
          shaderType:'rocky', irregular:true, accent:'#9c8f86', parentSky:{ id:'mars', dist:19, scale:6.2, dir:[-0.58,0.22,-0.78] },
          fact:'极弱微引力捕获（制动仅 ~3 m/s）· 斯蒂克尼巨坑与火星巨景' },
        { id:'io', name:'木卫一 · 艾奥', short:'木卫一', en:'Io', kind:'moon', parent:'jupiter', system:'木星系', code:'IOI',
          mu:5959.9, radius:1821.6, atmKm:0, tiltDeg:0.05, rotHours:42.46, vInf:1.10, startR:12,
          hpRange:[200,480], hpStep:10, capRatio:[1.0,1.0], tolHp:[40,18,7], tolHa:[70,32,12],
          isp:430, dryMassKg:550, dvStep:0.1, b1Step:0.01, speeds:[20,100,400,1500],
          shaderType:'volcanic', accent:'#eab308', parentSky:{ id:'jupiter', dist:24, scale:5.4, dir:[-0.64,0.20,-0.74] },
          fact:'太阳系火山活动最剧烈的天体 · 硫磺平原与夜面熔岩热点' },
        { id:'europa', name:'木卫二 · 欧罗巴', short:'木卫二', en:'Europa', kind:'moon', parent:'jupiter', system:'木星系', code:'EuOI',
          mu:3202.7, radius:1560.8, atmKm:0, tiltDeg:0.1, rotHours:85.2, vInf:0.95, startR:12,
          hpRange:[180,440], hpStep:10, capRatio:[1.0,1.0], tolHp:[36,16,6], tolHa:[65,28,11],
          isp:430, dryMassKg:550, dvStep:0.1, b1Step:0.01, speeds:[20,100,400,1500],
          shaderType:'icy', accent:'#d6c3a5', parentSky:{ id:'jupiter', dist:26, scale:4.2, dir:[-0.60,0.24,-0.76] },
          fact:'全球水冰外壳与红褐裂隙网络 · 冰下海洋探测重点目标' },
        { id:'ganymede', name:'木卫三 · 盖尼米得', short:'木卫三', en:'Ganymede', kind:'moon', parent:'jupiter', system:'木星系', code:'GOI',
          mu:9887.8, radius:2634.1, atmKm:0, tiltDeg:0.2, rotHours:171.7, vInf:1.25, startR:12,
          hpRange:[280,660], hpStep:20, capRatio:[1.0,1.0], tolHp:[50,24,9], tolHa:[88,40,16],
          isp:430, dryMassKg:600, dvStep:0.1, b1Step:0.01, speeds:[20,100,400,1500],
          shaderType:'icy', accent:'#b4a798', parentSky:{ id:'jupiter', dist:28, scale:3.4, dir:[-0.58,0.26,-0.77] },
          fact:'太阳系最大卫星 · 暗色伽利略区与亮色构造槽 · 固有磁场' },
        { id:'callisto', name:'木卫四 · 卡利斯托', short:'木卫四', en:'Callisto', kind:'moon', parent:'jupiter', system:'木星系', code:'COI',
          mu:7179.3, radius:2410.3, atmKm:0, tiltDeg:0.2, rotHours:400.5, vInf:1.10, startR:12,
          hpRange:[250,600], hpStep:20, capRatio:[1.0,1.0], tolHp:[48,22,8], tolHa:[82,36,14],
          isp:430, dryMassKg:600, dvStep:0.1, b1Step:0.01, speeds:[20,100,400,1500],
          shaderType:'rocky', accent:'#8c7e74', parentSky:{ id:'jupiter', dist:30, scale:2.6, dir:[-0.62,0.22,-0.75] },
          fact:'最古老密布陨坑的冰岩壳层 · 瓦尔哈拉多环撞击盆地' },
        { id:'enceladus', name:'土卫二 · 恩克拉多斯', short:'土卫二', en:'Enceladus', kind:'moon', parent:'saturn', system:'土星系', code:'EnOI',
          mu:7.21, radius:252.1, atmKm:0, tiltDeg:0.02, rotHours:32.9, vInf:0.14, startR:12,
          hpRange:[50,140], hpStep:5, capRatio:[1.0,1.0], tolHp:[12,5.5,2.2], tolHa:[22,10,4],
          isp:360, dryMassKg:450, dvStep:0.05, b1Step:0.005, speeds:[30,150,600,2400],
          shaderType:'icy', plumes:true, accent:'#e0f2fe', parentSky:{ id:'saturn', dist:24, scale:3.8, dir:[-0.58,0.24,-0.78] },
          fact:'高反照率纯净雪白冰壳 · 南极蓝色虎斑裂隙与冰晶羽流' },
        { id:'rhea', name:'土卫五 · 瑞亚', short:'土卫五', en:'Rhea', kind:'moon', parent:'saturn', system:'土星系', code:'RhOI',
          mu:153.9, radius:763.8, atmKm:0, tiltDeg:0.35, rotHours:108.4, vInf:0.36, startR:12,
          hpRange:[120,280], hpStep:10, capRatio:[1.0,1.0], tolHp:[24,11,4.5], tolHa:[42,18,7],
          isp:380, dryMassKg:480, dvStep:0.1, b1Step:0.005, speeds:[30,150,600,2400],
          shaderType:'icy', accent:'#d4dce6', parentSky:{ id:'saturn', dist:26, scale:2.9, dir:[-0.60,0.25,-0.76] },
          fact:'土星第二大卫星 · 密集撞击坑与后半球亮色冰崖峡谷' },
        { id:'titan', name:'土卫六 · 泰坦', short:'土卫六', en:'Titan', kind:'moon', parent:'saturn', system:'土星系', code:'TOI',
          mu:8978.1, radius:2574.7, atmKm:600, tiltDeg:0.3, rotHours:382.7, vInf:1.15, startR:12,
          hpRange:[1000,1550], hpStep:25, capRatio:[1.0,1.0], tolHp:[65,30,12], tolHa:[110,48,18],
          isp:430, dryMassKg:600, dvStep:0.1, b1Step:0.01, speeds:[30,150,600,2400],
          shaderType:'atm', atmColor:[0.95,0.64,0.24], atmStrength:1.35, hazeTopColor:[0.38,0.72,1.0], accent:'#f59e0b',
          parentSky:{ id:'saturn', dist:28, scale:2.4, dir:[-0.62,0.22,-0.75] },
          fact:'太阳系唯一拥有浓密氮甲烷大气的卫星 · 须高于 600 km 大气界限' },
        { id:'iapetus', name:'土卫八 · 伊阿珀托斯', short:'土卫八', en:'Iapetus', kind:'moon', parent:'saturn', system:'土星系', code:'IaOI',
          mu:120.5, radius:734.5, atmKm:0, tiltDeg:15.5, rotHours:1903.7, vInf:0.34, startR:12,
          hpRange:[120,280], hpStep:10, capRatio:[1.0,1.0], tolHp:[24,11,4.5], tolHa:[42,18,7],
          isp:380, dryMassKg:480, dvStep:0.1, b1Step:0.005, speeds:[30,150,600,2400],
          shaderType:'rocky', accent:'#a8998c', parentSky:{ id:'saturn', dist:32, scale:1.9, dir:[-0.60,0.28,-0.75] },
          fact:'卡西尼区极暗/极亮阴阳双面世界 · 20 km 高赤道山脊' },
        { id:'miranda', name:'天卫五 · 米兰达', short:'天卫五', en:'Miranda', kind:'moon', parent:'uranus', system:'天王星系', code:'MiOI',
          mu:4.32, radius:235.8, atmKm:0, tiltDeg:4.3, rotHours:33.9, vInf:0.11, startR:12,
          hpRange:[45,130], hpStep:5, capRatio:[1.0,1.0], tolHp:[12,5,2], tolHa:[20,9,3.5],
          isp:360, dryMassKg:450, dvStep:0.05, b1Step:0.005, speeds:[30,150,600,2400],
          shaderType:'icy', accent:'#a5b4c8', parentSky:{ id:'uranus', dist:23, scale:3.8, dir:[-0.58,0.24,-0.78] },
          fact:'太阳系最高悬崖维罗纳断崖（20 km）· 拼图状日冕构造' },
        { id:'titania', name:'天卫三 · 泰坦妮娅', short:'天卫三', en:'Titania', kind:'moon', parent:'uranus', system:'天王星系', code:'TiOI',
          mu:228.2, radius:788.4, atmKm:0, tiltDeg:0.34, rotHours:208.9, vInf:0.40, startR:12,
          hpRange:[120,300], hpStep:10, capRatio:[1.0,1.0], tolHp:[25,11,4.5], tolHa:[44,20,8],
          isp:380, dryMassKg:480, dvStep:0.1, b1Step:0.005, speeds:[30,150,600,2400],
          shaderType:'icy', accent:'#bfb5ab', parentSky:{ id:'uranus', dist:26, scale:2.7, dir:[-0.60,0.24,-0.76] },
          fact:'天王星最大卫星 · 贯穿半球的墨西拿大裂谷与冰岩撞击盆地' },
        { id:'oberon', name:'天卫四 · 奥伯龙', short:'天卫四', en:'Oberon', kind:'moon', parent:'uranus', system:'天王星系', code:'ObOI',
          mu:205.3, radius:761.4, atmKm:0, tiltDeg:0.06, rotHours:323.1, vInf:0.38, startR:12,
          hpRange:[120,290], hpStep:10, capRatio:[1.0,1.0], tolHp:[24,11,4.5], tolHa:[42,19,7.5],
          isp:380, dryMassKg:480, dvStep:0.1, b1Step:0.005, speeds:[30,150,600,2400],
          shaderType:'rocky', accent:'#9e8e8a', parentSky:{ id:'uranus', dist:29, scale:2.2, dir:[-0.62,0.26,-0.74] },
          fact:'天王星最外侧大卫星 · 暗底哈姆雷特撞击坑与亮色辐射纹' },
        { id:'triton', name:'海卫一 · 特里同', short:'海卫一', en:'Triton', kind:'moon', parent:'neptune', system:'海王/冥王星系', code:'TrOI',
          mu:1427.6, radius:1353.4, atmKm:30, tiltDeg:156.8, rotHours:-141.0, vInf:0.72, startR:12,
          hpRange:[180,440], hpStep:10, capRatio:[1.0,1.0], tolHp:[36,16,6], tolHa:[62,28,11],
          isp:420, dryMassKg:520, dvStep:0.1, b1Step:0.01, speeds:[30,150,600,2400],
          shaderType:'icy', atmColor:[0.68,0.82,0.96], atmStrength:0.35, accent:'#e0beb4',
          parentSky:{ id:'neptune', dist:25, scale:3.2, dir:[-0.58,0.25,-0.77] },
          fact:'逆行公转的柯伊伯带捕获星体 · 哈密瓜地貌与粉白氮冰极冠' },
        { id:'charon', name:'冥卫一 · 卡戎', short:'冥卫一', en:'Charon', kind:'moon', parent:'pluto', system:'海王/冥王星系', code:'ChOI',
          mu:105.9, radius:606.0, atmKm:0, tiltDeg:0.08, rotHours:153.3, vInf:0.28, startR:12,
          hpRange:[100,250], hpStep:10, capRatio:[1.0,1.0], tolHp:[22,10,4], tolHa:[38,17,7],
          isp:380, dryMassKg:460, dvStep:0.1, b1Step:0.005, speeds:[30,150,600,2400],
          shaderType:'rocky', accent:'#a6a0a4', parentSky:{ id:'pluto', dist:18, scale:2.4, dir:[-0.56,0.22,-0.80] },
          fact:'与冥王星构成双星系统 · 暗红魔多斑北极冠与宁静大峡谷' }
      ];
      const SOLAR_BODIES = Object.fromEntries(SOLAR_BODY_LIST.map(b => [b.id, b]));
      const DEFAULT_BODY = { planet: 'mars', moon: 'europa' };

      function hashSeedString(str) {
        let h = 2166136261 >>> 0;
        for (let i = 0; i < str.length; i++) {
          h ^= str.charCodeAt(i);
          h = Math.imul(h, 16777619);
        }
        return h >>> 0;
      }

      function mulberry32(seedInt) {
        let a = seedInt >>> 0;
        return function () {
          a |= 0;
          a = (a + 0x6D2B79F5) | 0;
          let t = Math.imul(a ^ (a >>> 15), 1 | a);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      }

      // =========================================================================
      // 2. FULL 3D DETERMINISTIC TWO-BODY ORBITAL MECHANICS KERNEL
      // =========================================================================
      function v3Norm(v) { return Math.hypot(v[0], v[1], v[2]); }
      function v3Dot(a, b) { return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]; }
      function v3Sub(a, b) { return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; }
      function v3Cross(a, b) {
        return [
          a[1]*b[2] - a[2]*b[1],
          a[2]*b[0] - a[0]*b[2],
          a[0]*b[1] - a[1]*b[0]
        ];
      }
      function v3Scale(v, s) { return [v[0]*s, v[1]*s, v[2]*s]; }
      function v3Unit(v) {
        const n = v3Norm(v);
        return n > 1e-12 ? [v[0]/n, v[1]/n, v[2]/n] : [0, 0, 1];
      }

      function stumpffC(z) {
        if (z > 1e-6) { const sq = Math.sqrt(z); return (1 - Math.cos(sq)) / z; }
        if (z < -1e-6) { const sq = Math.sqrt(-z); return (Math.cosh(sq) - 1) / (-z); }
        return 0.5 - z / 24 + (z * z) / 720;
      }
      function stumpffS(z) {
        if (z > 1e-6) { const sq = Math.sqrt(z); return (sq - Math.sin(sq)) / (sq * sq * sq); }
        if (z < -1e-6) { const sq = Math.sqrt(-z); return (Math.sinh(sq) - sq) / (sq * sq * sq); }
        return 1 / 6 - z / 120 + (z * z) / 5040;
      }

      function propagateTwoBody3D(r0, v0, dt, mu = MU) {
        if (Math.abs(dt) < 1e-9) return { r: [...r0], v: [...v0] };
        const r0Mag = v3Norm(r0);
        const v0Sq = v3Dot(v0, v0);
        const vr0 = v3Dot(r0, v0) / r0Mag;
        const alpha = 2 / r0Mag - v0Sq / mu;
        const sqrtMu = Math.sqrt(mu);

        let chi;
        if (alpha > 1e-12) {
          chi = sqrtMu * dt * alpha;
        } else if (alpha < -1e-12) {
          const a = 1 / alpha;
          const sign = dt >= 0 ? 1 : -1;
          const denom = v3Dot(r0, v0) + sign * Math.sqrt(-mu * a) * (1 - r0Mag * alpha);
          const arg = (-2 * mu * alpha * dt) / (Math.abs(denom) > 1e-12 ? denom : sign * 1e-12);
          chi = sign * Math.sqrt(-a) * Math.log(Math.max(1e-6, Math.abs(arg)));
        } else {
          chi = sqrtMu * dt / r0Mag;
        }

        const maxChi = alpha < -1e-12 ? Math.sqrt(320 / (-alpha)) : Infinity;
        chi = Math.max(-maxChi, Math.min(maxChi, chi));

        for (let iter = 0; iter < 60; iter++) {
          const z = alpha * chi * chi;
          const C = stumpffC(z);
          const S = stumpffS(z);
          const chi2 = chi * chi;
          const chi3 = chi2 * chi;

          const fVal = (r0Mag * vr0 / sqrtMu) * chi2 * C + (1 - alpha * r0Mag) * chi3 * S + r0Mag * chi - sqrtMu * dt;
          const dfVal = (r0Mag * vr0 / sqrtMu) * chi * (1 - z * S) + (1 - alpha * r0Mag) * chi2 * C + r0Mag;
          if (Math.abs(dfVal) < 1e-14) break;
          let delta = fVal / dfVal;
          if (alpha < -1e-12 && Math.abs(delta) > maxChi * 0.4) delta = Math.sign(delta) * maxChi * 0.4;
          chi = Math.max(-maxChi, Math.min(maxChi, chi - delta));
          if (Math.abs(delta) < 1e-10 * (1 + Math.abs(chi))) break;
        }

        const z = alpha * chi * chi;
        const C = stumpffC(z);
        const S = stumpffS(z);
        const chi2 = chi * chi;
        const chi3 = chi2 * chi;
        const f = 1 - (chi2 / r0Mag) * C;
        const g = dt - (chi3 / sqrtMu) * S;

        const r = [f * r0[0] + g * v0[0], f * r0[1] + g * v0[1], f * r0[2] + g * v0[2]];
        const rMag = v3Norm(r);
        const fDot = (sqrtMu / (rMag * r0Mag)) * (z * S - 1) * chi;
        const gDot = 1 - (chi2 / rMag) * C;
        const v = [fDot * r0[0] + gDot * v0[0], fDot * r0[1] + gDot * v0[1], fDot * r0[2] + gDot * v0[2]];
        return { r, v };
      }

      function stateToElements3D(r, v, mu = MU, radius = RE) {
        const rMag = v3Norm(r);
        const vSq = v3Dot(v, v);
        const hVec = v3Cross(r, v);
        const hMag = v3Norm(hVec);
        const hHat = v3Unit(hVec);
        const energy = vSq / 2 - mu / rMag;
        const a = Math.abs(energy) > 1e-12 ? -mu / (2 * energy) : Infinity;

        const rv = v3Dot(r, v);
        const eVec = [
          ((vSq - mu / rMag) * r[0] - rv * v[0]) / mu,
          ((vSq - mu / rMag) * r[1] - rv * v[1]) / mu,
          ((vSq - mu / rMag) * r[2] - rv * v[2]) / mu
        ];
        const e = v3Norm(eVec);
        const pHat = e > 1e-7 ? v3Unit(eVec) : v3Unit(r);
        const qHat = v3Unit(v3Cross(hHat, pHat));

        const cosNu = Math.max(-1, Math.min(1, v3Dot(r, pHat) / rMag));
        const sinNu = v3Dot(r, qHat) / rMag;
        let nu = Math.atan2(sinNu, cosNu);
        if (nu < 0) nu += TWO_PI;

        const incRad = Math.acos(Math.max(-1, Math.min(1, hHat[2])));
        const isElliptical = energy < -1e-12 && e < 0.999999;
        const rp = isElliptical ? a * (1 - e) : (hMag * hMag / mu) / (1 + e);
        const ra = isElliptical ? a * (1 + e) : Infinity;
        const hp = rp - radius;
        const ha = isElliptical ? ra - radius : Infinity;
        const period = isElliptical ? TWO_PI * Math.sqrt((a * a * a) / mu) : Infinity;

        return {
          rMag, vMag: Math.sqrt(vSq), alt: rMag - radius,
          hVec, hMag, hHat, energy, a, e, eVec, pHat, qHat, nu,
          incDeg: incRad * RAD2DEG,
          rp, ra, hp, ha, period, isElliptical
        };
      }

      function elementsToState3D(hp, ha, nu0 = 0, omega = 0, incDeg = 0, raanDeg = 0) {
        const rp = RE + Math.min(hp, ha);
        const ra = RE + Math.max(hp, ha);
        const a = (rp + ra) / 2;
        const e = (ra - rp) / (ra + rp);
        const p = a * (1 - e * e);
        const rMag = p / (1 + e * Math.cos(nu0));

        const rxP = rMag * Math.cos(nu0);
        const ryP = rMag * Math.sin(nu0);
        const fac = Math.sqrt(MU / p);
        const vxP = -fac * Math.sin(nu0);
        const vyP = fac * (e + Math.cos(nu0));

        const cw = Math.cos(omega), sw = Math.sin(omega);
        const ci = Math.cos(incDeg * DEG2RAD), si = Math.sin(incDeg * DEG2RAD);
        const cO = Math.cos(raanDeg * DEG2RAD), sO = Math.sin(raanDeg * DEG2RAD);

        const rotate = (px, py) => {
          const x1 = px * cw - py * sw;
          const y1 = px * sw + py * cw;
          const y2 = y1 * ci;
          const z2 = y1 * si;
          return [
            x1 * cO - y2 * sO,
            x1 * sO + y2 * cO,
            z2
          ];
        };
        return { r: rotate(rxP, ryP), v: rotate(vxP, vyP) };
      }

      function targetPlaneNormal(incDeg, raanDeg = 0) {
        const iR = incDeg * DEG2RAD;
        const oR = raanDeg * DEG2RAD;
        return [Math.sin(oR) * Math.sin(iR), -Math.cos(oR) * Math.sin(iR), Math.cos(iR)];
      }

      function timeToTrueAnomaly3D(r, v, targetNu, minDt = 5) {
        const el = stateToElements3D(r, v);
        if (!el.isElliptical) return null;
        if (el.e <= 1e-7) {
          let dNu = (targetNu - el.nu) % TWO_PI;
          if (dNu < 0) dNu += TWO_PI;
          let dt = (dNu / TWO_PI) * el.period;
          if (dt < minDt) dt += el.period;
          return dt;
        }
        const nuToM = (nu, e) => {
          const sinE = (Math.sqrt(1 - e * e) * Math.sin(nu)) / (1 + e * Math.cos(nu));
          const cosE = (e + Math.cos(nu)) / (1 + e * Math.cos(nu));
          let E = Math.atan2(sinE, cosE);
          if (E < 0) E += TWO_PI;
          return E - e * Math.sin(E);
        };
        const M0 = nuToM(el.nu, el.e);
        const Mt = nuToM(targetNu, el.e);
        const n = TWO_PI / el.period;
        let dM = (Mt - M0) % TWO_PI;
        if (dM < 0) dM += TWO_PI;
        let dt = dM / n;
        if (dt < minDt) dt += el.period;
        return dt;
      }

      // At the ascending crossing, velocity projects positively on targetH.
      function ascendingDirection(h, targetH) {
        const line=v3Cross(targetH,h);
        return v3Norm(line)<1e-10 ? null : v3Unit(line);
      }
      function timeToNode3D(r, v, nodeType, targetH = [0, 0, 1], minDt = 5) {
        const el = stateToElements3D(r, v);
        const ascending=ascendingDirection(el.hHat,targetH);
        if (!el.isElliptical || !ascending) return null;
        const dir = nodeType === 'an' ? ascending : v3Scale(ascending,-1);
        const targetNu = (Math.atan2(v3Dot(dir, el.qHat), v3Dot(dir, el.pHat)) + TWO_PI) % TWO_PI;
        return timeToTrueAnomaly3D(r, v, targetNu, minDt);
      }

      function computeRTN3D(r, v) {
        const R = v3Unit(r);
        const N = v3Unit(v3Cross(r, v));
        const T = v3Unit(v3Cross(N, R));
        return { R, T, N };
      }

      function applyImpulseRTN3D(r, v, massKg, dvR_ms, dvT_ms, dvN_ms, isp, dryMassKg) {
        const { R, T, N } = computeRTN3D(r, v);
        const dvMagMs = Math.hypot(dvR_ms, dvT_ms, dvN_ms);
        const requiredKg = -massKg*Math.expm1(-dvMagMs/(isp*G0));
        const available = Math.max(0,massKg-dryMassKg);
        if (requiredKg > available + 1e-10) return {blocked:true,requiredKg};
        const dm = Math.min(available,requiredKg);
        // Keep the inertial vector from the pre-impulse frame for every camera.
        const deltaV = R.map((x,i)=>x*dvR_ms+T[i]*dvT_ms+N[i]*dvN_ms);
        return {v:v.map((x,i)=>x+deltaV[i]/1000), massKg:massKg-dm, dm, dvMagMs, deltaV};
      }

      function fuelFailureText(f) {
        return 'B'+(f.index+1)+' 需 '+f.requiredKg.toFixed(2)+' kg，余 '+f.availableKg.toFixed(2)+' kg，未执行';
      }

      function segmentAltitudeRange(r0,v0,dt) {
        const el=stateToElements3D(r0,v0);
        const end=propagateTwoBody3D(r0,v0,dt);
        const h=v3Norm(end.r)-RE;
        let minAlt=Math.min(el.alt,h), maxAlt=Math.max(el.alt,h);
        if(el.isElliptical){
          if(timeToTrueAnomaly3D(r0,v0,0,0)<=dt)minAlt=Math.min(minAlt,el.hp);
          if(timeToTrueAnomaly3D(r0,v0,Math.PI,0)<=dt)maxAlt=Math.max(maxAlt,el.ha);
        }else if(v3Dot(r0,v0)<0&&v3Dot(end.r,end.v)>0)minAlt=Math.min(minAlt,el.hp);
        return {minAlt,maxAlt};
      }

      // Exact downward crossing of threshold altitude (e.g. 120 km) within segment [t0, t1]
      function findDownwardAltitudeCrossing(r0, v0, t0, t1, thresholdKm) {
        const dt = t1 - t0;
        if (dt <= 0) return null;
        if (v3Norm(r0) - RE <= thresholdKm) return { time: t0, r: [...r0] };
        const peri=timeToTrueAnomaly3D(r0,v0,0,0);
        const limit=peri!==null&&peri>0?Math.min(peri,dt):dt;
        const steps = 64;
        let prevT = 0;
        let prevAlt = v3Norm(r0) - RE;
        for (let i = 1; i <= steps; i++) {
          const curT = (i / steps) * limit;
          const st = propagateTwoBody3D(r0, v0, curT);
          const curAlt = v3Norm(st.r) - RE;
          if (prevAlt > thresholdKm && curAlt <= thresholdKm) {
            // Bisection for sub-millisecond accuracy
            let lo = prevT, hi = curT;
            for (let b = 0; b < 32; b++) {
              const mid = 0.5 * (lo + hi);
              const mSt = propagateTwoBody3D(r0, v0, mid);
              if (v3Norm(mSt.r) - RE > thresholdKm) lo = mid;
              else hi = mid;
            }
            const exactT = 0.5 * (lo + hi);
            const exactSt = propagateTwoBody3D(r0, v0, exactT);
            return { time: t0 + exactT, r: exactSt.r };
          }
          prevT = curT;
          prevAlt = curAlt;
        }
        return null;
      }

      // Window-wide exact closest approach solver (coarse scan + golden-section refinement)
      function computeDebrisProfile(stateAtFn, debrisR0, debrisV0, deadlineSec) {
        const distAt = (t) => {
          const sat = stateAtFn(t);
          const deb = propagateTwoBody3D(debrisR0, debrisV0, t);
          return v3Norm(v3Sub(sat.r, deb.r));
        };

        const N = 160;
        const samples = [];
        for (let i = 0; i <= N; i++) {
          const t = (i / N) * deadlineSec;
          samples.push({ t, d: distAt(t) });
        }

        // Collect candidate local minima indices
        const candidates = [];
        for (let i = 0; i <= N; i++) {
          const prev = i > 0 ? samples[i - 1].d : Infinity;
          const next = i < N ? samples[i + 1].d : Infinity;
          if (samples[i].d <= prev && samples[i].d <= next) {
            candidates.push(i);
          }
        }
        // Refine every encounter, including truncated-window endpoints.
        const phi = (Math.sqrt(5) - 1) / 2;
        const encounters=[];
        for (const idx of candidates) {
          let a = samples[Math.max(0, idx - 1)].t;
          let b = samples[Math.min(N, idx + 1)].t;
          let c = b - phi * (b - a);
          let d = a + phi * (b - a);
          let fc = distAt(c), fd = distAt(d);
          for (let iter = 0; iter < 28; iter++) {
            if (fc < fd) {
              b = d; d = c; fd = fc;
              c = b - phi * (b - a); fc = distAt(c);
            } else {
              a = c; c = d; fc = fd;
              d = a + phi * (b - a); fd = distAt(d);
            }
          }
          const tMid = 0.5 * (a + b);
          const dMid = distAt(tMid);
          const {t,d:distance}=dMid<samples[idx].d ? {t:tMid,d:dMid} : samples[idx];
          const sat=stateAtFn(t),deb=propagateTwoBody3D(debrisR0,debrisV0,t);
          encounters.push({t,d:distance,speed:v3Norm(v3Sub(sat.v,deb.v)),edge:t===0||t===deadlineSec});
        }
        const best=encounters.reduce((a,b)=>a.d<=b.d?a:b);
        samples.push(...encounters);
        samples.sort((a,b)=>a.t-b.t);
        return {dcaKm:best.d,tcaSec:best.t,samples,encounters,best};
      }

      // A time delta only compares corresponding passes, never two unrelated minima.
      function compareEncounters(base,cur){
        const passes=profile=>profile.encounters.filter(p=>!p.edge||p===profile.best);
        // Generated passes are about half a revolution apart. Leave ambiguous
        // pairs unmatched if time shifts exceed the five-minute association window.
        const pairs=passes(base).map(before=>({before,after:null}));
        for(const after of passes(cur)){
          const options=pairs.filter(p=>p.before&&!p.after&&p.before.edge===after.edge&&Math.abs(p.before.t-after.t)<300);
          if(options.length===1)options[0].after=after;
          else pairs.push({before:null,after});
        }
        pairs.sort((a,b)=>(a.before??a.after).t-(b.before??b.after).t);
        return {pairs,old:pairs.findIndex(p=>p.before===base.best),current:pairs.findIndex(p=>p.after===cur.best)};
      }

      // =========================================================================
      // 3. UNIFIED MULTI-SCENARIO SIMULATOR & TWO-TIER EVALUATOR
      // =========================================================================
      // Planar circular restricted three-body model, Earth-centred non-rotating axes.
      // km, s. Moon GM and mean radius: https://ssd.jpl.nasa.gov/sats/phys_par/
      const MOON_MU = 4902.8, MOON_R = 1737.4, MOON_D = 384400;
      const MOON_RATE = Math.sqrt((MU + MOON_MU) / MOON_D**3);
      function moonAt(sc, t) {
        const theta = sc.phase + MOON_RATE * t;
        const x = MOON_D * Math.cos(theta), y = MOON_D * Math.sin(theta);
        return { r: [x, y, 0], v: [-MOON_RATE*y, MOON_RATE*x, 0] };
      }

      function lunarStep(sc, s, dt) {
        // RK4 including the acceleration of the geocentric origin by the Moon.
        function derivative(t, x, y, vx, vy) {
          const [mx,my] = moonAt(sc,t).r;
          const earth = MU / Math.hypot(x,y)**3;
          const moon = MOON_MU / Math.hypot(mx-x,my-y)**3;
          const indirect = MOON_MU / MOON_D**3;
          return [vx, vy, -earth*x + moon*(mx-x) - indirect*mx, -earth*y + moon*(my-y) - indirect*my];
        }
        const {t, r:[x,y], v:[vx,vy]} = s;
        const stage = (k,h) => derivative(t+h,x+h*k[0],y+h*k[1],vx+h*k[2],vy+h*k[3]);
        const a = derivative(t,x,y,vx,vy), b = stage(a,dt/2), c = stage(b,dt/2), d = stage(c,dt);
        const delta = i => dt*(a[i]+2*b[i]+2*c[i]+d[i])/6;
        return {t:t+dt, r:[x+delta(0),y+delta(1),0], v:[vx+delta(2),vy+delta(3),0]};
      }

      function moonRelative(sc,s) {
        const m = moonAt(sc,s.t);
        const r = v3Sub(s.r,m.r), v = v3Sub(s.v,m.v);
        return { r, v, altitude:v3Norm(r)-MOON_R, radial:v3Dot(r,v) };
      }

      // Stop at first close periapsis, surface contact or time limit. Refine
      // events inside the integration step so a grazing impact cannot pass.
      function coastLunar(sc, path, end, inbound, tracking=null) {
        let s = path.at(-1), rel = moonRelative(sc,s);
        while (s.t < end) {
          const dt = Math.min(end-s.t, 300, 0.0125*Math.sqrt(v3Norm(s.r)**3/MU),
                              0.0125*Math.sqrt((rel.altitude+MOON_R)**3/MOON_MU));
          let next = lunarStep(sc,s,tracking && s.t<tracking.until ? Math.min(dt,tracking.until-s.t) : dt);
          const locate = test => {
            let lo=0, hi=next.t-s.t;
            for(let i=0;i<32;i++){
              const mid=(lo+hi)/2;
              if(test(lunarStep(sc,s,mid)))hi=mid;else lo=mid;
            }
            return lunarStep(sc,s,hi);
          };
          const nr = moonRelative(sc,next);
          const peri = rel.radial < 0 && nr.radial >= 0;
          if(peri) next=locate(p=>moonRelative(sc,p).radial>=0);
          if(moonRelative(sc,next).altitude<=0){
            path.push(locate(p=>moonRelative(sc,p).altitude<=0));
            return 'impact';
          }
          if(v3Norm(next.r)-RE<=ATM_ALT_KM){
            path.push(locate(p=>v3Norm(p.r)-RE<=ATM_ALT_KM));
            return 'entry';
          }
          path.push(next);
          if(inbound && peri && moonRelative(sc,next).altitude < 60000) return 'arrival';
          // Ignore the radial zero at the braking impulse itself.
          if(tracking && peri && next.t>tracking.start+1)tracking.periTime??=next.t;
          if(tracking?.periTime && next.t>=tracking.until)return 'tracked';
          s=next;
          rel=peri?moonRelative(sc,s):nr;
        }
        return 'timeout';
      }

      // Search for the last sample at or before t, including the post-burn
      // state when two samples share a timestamp.
      function lunarSample(sc,path,t){
        let i=0,j=path.length;
        while(i+1<j){
          const k=(i+j)>>1;
          if(path[k].t<=t)i=k;else j=k;
        }
        return lunarStep(sc,path[i],t-path[i].t);
      }

      function lunarDeparture(sc, dvT) {
        const radius = RE + sc.initHp;
        return { t:0, r:[radius,0,0], v:[0,Math.sqrt(MU/radius)+dvT/1000,0] };
      }

      function generateLunarScenario(seed, difficulty, rng) {
        const h = 300 + 10*Math.floor(21*rng());
        const target = 100 + 10*Math.floor(21*rng());
        const tol = {easy:60, medium:25, hard:8}[difficulty];
        const sc = {
          type:'lunar', seed, difficulty, initHp:h, initHa:h, initNu:0, initOmega:0,
          initialOffset:(5+Math.floor(rng()*26))/10,
          lunarAlt:target, tolKm:tol, dryMassKg:500, isp:450, deadlineSec:5*86400,
          description:`从 ${h} km 地球圆轨道加速，在首次近月点沿月心横向减速。5 天内完成捕获，制动后的月心瞬时近、远月点均须落在 ${target} ± ${tol} km 内。制动后至少跟踪一个目标周期及一个预估环月周期，检查下一次近月和碰撞，最多跟踪 5 天。采用共面圆型限制性三体模型，忽略太阳摄动。`
        };
        // Choose an executable injection first, then shoot for the starting
        // phase that yields the requested perilune on this encounter branch.
        const r = RE+h;
        const injection = Math.round(1e4*(Math.sqrt(MU*(2/r-2/(r+450000)))-Math.sqrt(MU/r)))/10;
        let lo=127, hi=130, arrival;
        for(let i=0;i<20;i++){
          const deg=(lo+hi)/2;
          sc.phase=deg*DEG2RAD;
          const path=[lunarDeparture(sc,injection)];
          coastLunar(sc,path,sc.deadlineSec,true);
          arrival=moonRelative(sc,path.at(-1));
          if(arrival.altitude>target)lo=deg;else hi=deg;
        }
        const brake = Math.round(1e4*(Math.sqrt(MOON_MU/v3Norm(arrival.r))-v3Norm(arrival.v)))/10;
        sc.refBurns = [injection,brake].map((dvT,i)=>({
          id:'b-'+(i+1), timingMode:i?'perilune':'now', dvT, dvN:0, dvR:0, enabled:true
        }));
        const margin = {easy:100,medium:45,hard:15}[difficulty];
        sc.fuelBudgetKg=Math.ceil(sc.dryMassKg*Math.expm1((injection-brake+margin)/(G0*sc.isp)));
        sc.refResult=simulateLunar(sc,sc.refBurns);
        if(!sc.refResult.passed)throw new Error('地月转移参考方案未达标');
        return sc;
      }

      function simulateLunar(sc,burns) {
        const initialMass=sc.dryMassKg+sc.fuelBudgetKg;
        const delay=burns[0].delay??0;
        const path=[lunarDeparture(sc,0)];
        if(delay)coastLunar(sc,path,delay,false);
        const start=path.at(-1);
        const first=applyImpulseRTN3D(start.r,start.v,initialMass,0,burns[0].dvT,0,sc.isp,sc.dryMassKg);
        if(!first.blocked)path.push({...start,v:first.v});
        const resolvedBurns=[];
        let fuelFailure=null, orbit=null, tracking=null;
        if(first.blocked)fuelFailure={index:0,requiredKg:first.requiredKg,availableKg:sc.fuelBudgetKg};
        else resolvedBurns.push({...burns[0],time:delay,r:start.r,...first});

        let event=first.blocked?'blocked':coastLunar(sc,path,sc.deadlineSec,true);
        const encounter=path.at(-1), relative=moonRelative(sc,encounter);
        const arrived=event==='arrival';
        if(arrived){
          const second=applyImpulseRTN3D(relative.r,relative.v,first.massKg,0,burns[1].dvT,0,sc.isp,sc.dryMassKg);
          const targetPeriod=TWO_PI*Math.sqrt((MOON_R+sc.lunarAlt)**3/MOON_MU);
          if(second.blocked){
            fuelFailure={index:1,requiredKg:second.requiredKg,availableKg:first.massKg-sc.dryMassKg};
          }else{
            orbit=stateToElements3D(relative.r,second.v,MOON_MU,MOON_R);
            const m=moonAt(sc,encounter.t);
            const after={...encounter,v:second.v.map((v,i)=>v+m.v[i])};
            resolvedBurns.push({...burns[1],time:after.t,r:after.r,...second});
            path.push(after);
            if(orbit.isElliptical){
              tracking={start:after.t,until:after.t+Math.max(targetPeriod,orbit.period)};
            }
          }
          const limit=encounter.t+(tracking ? 5*86400 : targetPeriod);
          event=coastLunar(sc,path,limit,false,tracking);
        }
        const end=path.at(-1);
        const totalFuelUsed=resolvedBurns.reduce((sum,b)=>sum+b.dm,0);
        const totalDvMs=resolvedBurns.reduce((sum,b)=>sum+b.dvMagMs,0);
        function stateAt(t) {
          t=Math.max(0,Math.min(t,end.t));
          const s=lunarSample(sc,path,t);
          const before=t<encounter.t;
          return {...s,elements:stateToElements3D(s.r,s.v),rtn:computeRTN3D(s.r,s.v),
            fuelSoFar:t<delay?0:before?first.dm:totalFuelUsed,dvSoFar:t<delay?0:before?first.dvMagMs:totalDvMs};
        }

        const impact=event==='impact', crashed=impact||event==='entry';
        const finalRelative=moonRelative(sc,end);
        const verified=event==='tracked' && orbit.hp>0 &&
          stateToElements3D(finalRelative.r,finalRelative.v,MOON_MU,MOON_R).isElliptical;
        const status=impact?'撞月':crashed?'进入大气层':fuelFailure?'推进剂不足':!arrived?'错过月球':
          !orbit.isElliptical?'未捕获':verified?'已捕获':'安全未确认';
        const targetText=`${sc.lunarAlt} ± ${sc.tolKm} km`;
        const altitudeCheck=(key,label,alt)=>{
          const valid=Number.isFinite(alt);
          const passed=valid&&Math.abs(alt-sc.lunarAlt)<=sc.tolKm;
          return {key,label,targetText,passed,actualText:valid?alt.toFixed(1)+' km':status,
            diffText:passed?'达标':!valid?'检查注入与制动':alt<sc.lunarAlt?'偏低':'偏高'};
        };
        const fuelOk=!fuelFailure;
        const constraints=[
          {key:'arrival',label:'到达近月点',targetText:'5 天内',passed:arrived,
            actualText:arrived?'T+'+formatTimeMMSS(encounter.t,true):status,diffText:arrived?'已到达近月点':'B2 未执行'},
          altitudeCheck('hp','制动后近月点',orbit?.hp),
          altitudeCheck('ha','制动后远月点',orbit?.ha),
          {key:'safe',label:'环月检查',targetText:'跟踪期无碰撞且末态束缚',passed:verified,
            actualText:status,diffText:!orbit?'未执行制动':('制动后跟踪 '+formatTimeMMSS(end.t-encounter.t,true)+
              (event==='timeout'&&tracking?'，达到上限，后续未验证':verified?'，已过下一近月点':''))},
          {key:'fuel',label:'推进剂消耗',targetText:'≤ '+sc.fuelBudgetKg+' kg',passed:fuelOk,
            actualText:totalFuelUsed.toFixed(2)+' kg',diffText:fuelOk?'预算内':fuelFailureText(fuelFailure)},
          {key:'bound',label:'制动后月心比机械能',targetText:'瞬时束缚',passed:!!orbit?.isElliptical,
            actualText:orbit?orbit.energy.toFixed(4)+' km²/s²':'未制动',
            diffText:!orbit?.isElliptical?'未确认束缚':verified?'制动后瞬时束缚，后续环月跟踪已通过':crashed?'制动后瞬时束缚，但后续跟踪发生撞月':'瞬时束缚，仍需检查撞月'}
        ];
        const passed=constraints.every(c=>c.passed);
        return {path, resolvedBurns, fuelFailure, tracking, stateAt, endTime:end.t, encounter, arrived, orbit, status, crashed,
          approachAlt:relative.altitude, approachSpeed:v3Norm(relative.v), finalElements:stateToElements3D(end.r,end.v),
          totalFuelUsed,totalDvMs,constraints,passed,...scoreFuel(sc,passed,totalFuelUsed)};
      }

      // Relative motion in the target's rotating frame, metres and seconds.
      // x is radial, y is along track. Linear CW propagation for a circular target.
      function dockCoast(n, p, dt) {
        const a=n*dt, c=Math.cos(a), s=Math.sin(a);
        return {
          x:(4-3*c)*p.x + (s*p.vx+2*(1-c)*p.vy)/n,
          y:p.y+6*(s-a)*p.x + (2*(c-1)*p.vx+(4*s-3*a)*p.vy)/n,
          vx:3*n*s*p.x+c*p.vx+2*s*p.vy,
          vy:6*n*(c-1)*p.x-2*s*p.vx+(4*c-3)*p.vy
        };
      }

      // Solve the two end-position equations for the post-burn velocity.
      function dockTarget(n, start, dt) {
        const base=dockCoast(n,{...start,vx:0,vy:0},dt);
        const a=n*dt, b=Math.sin(a)/n, c=2*(1-Math.cos(a))/n, d=4*b-3*dt;
        const det=b*d+c*c;
        return {...start,vx:(-d*base.x+c*(400+base.y))/det,vy:(-c*base.x-b*(400+base.y))/det};
      }

      function generateDockScenario(seed,difficulty,rng) {
        const level=['easy','medium','hard'].indexOf(difficulty);
        const targetAlt=380+Math.floor(rng()*9)*10;
        const lower=1000+Math.floor(rng()*6)*100;
        const lead=8000+Math.floor(rng()*9)*500;
        const signed=m=>(rng()<.5?-1:1)*m;
        const sc={
          type:'docking',seed,difficulty,targetAlt,lead,lower,
          initHp:targetAlt-lower/1000,initHa:targetAlt-lower/1000,
          biasCm:signed(6+Math.floor(rng()*10)),biasDeg:signed(10+Math.floor(rng()*25))/10,
          maxCm:[8,5,2][level],maxDeg:[2,1,.5][level],maxSpeed:[12,9,6][level],
          dryMassKg:3200,isp:310,fuelBudgetKg:50,deadlineSec:12000,
          description:`目标在 ${targetAlt} km 圆轨道，本船落后 ${lead/1000} km、低 ${lower} m。利用低轨追赶，在 400 m 处匹配相对速度，依次停泊于 30 m 和 5 m，检查对准及速度，获准后接触、软捕获并锁紧。限值为本题教学设定。`
        };
        const ref={id:'dock',minutes:28,trim:-sc.biasCm,angle:-sc.biasDeg,speed:5,retreat:false};
        sc.refBurns=[ref];
        const nominal=simulateDock(sc,ref);
        sc.deadlineSec=Math.ceil(nominal.endTime+[900,480,220][level]);
        // Keep a withdrawal from the nominal approach feasible at every level.
        const withdrawal=simulateDock(sc,{...ref,retreat:true});
        const budgetDv=Math.max(nominal.totalDvMs*[1.35,1.15,1.06][level],withdrawal.totalDvMs*1.01);
        sc.fuelBudgetKg=Math.ceil(sc.dryMassKg*Math.expm1(budgetDv/(sc.isp*G0))*10)/10;
        sc.refResult=simulateDock(sc,ref);
        if(!sc.refResult.passed || simulateDock(sc,{...ref,retreat:true}).fuelFailure)throw new Error('对接或撤离参考方案不可执行');
        return sc;
      }

      function simulateDock(sc,plan) {
        const n=Math.sqrt(MU/(RE+sc.targetAlt)**3);
        const offset=(sc.biasCm+plan.trim)/100;
        const yaw=+(sc.biasDeg+plan.angle).toFixed(1);
        const speed=plan.speed/100;
        const centered=Math.abs(offset)*100<=sc.maxCm+1e-8, aligned=Math.abs(yaw)<=sc.maxDeg;
        const speedOk=plan.speed>=3&&plan.speed<=sc.maxSpeed;
        let go=centered&&aligned&&speedOk&&!plan.retreat;
        const phases=[];
        const resolvedBurns=[];
        let time=0,dv=0,fuelFailure=null;
        const fuel=delta=>(sc.dryMassKg+sc.fuelBudgetKg)*(-Math.expm1(-delta/(G0*sc.isp)));
        // Never start a commanded leg unless it can be completed.
        function canExecute(name,nextDv){
          if(fuelFailure)return false;
          const requiredKg=fuel(nextDv);
          if(requiredKg<=sc.fuelBudgetKg)return true;
          fuelFailure={name,requiredKg};
          return false;
        }
        const stationary=(y,x=0,angle=0)=>({x,y,vx:0,vy:0,angle});
        function impulse(name,delta) {
          if(!canExecute(name,dv+delta))return;
          dv+=delta;
          resolvedBurns.push({time,dvMagMs:delta});
        }
        // Close approach follows commanded tracks. Integrate the magnitude
        // of control acceleration from the inverse CW equations for fuel use.
        function phase(name,duration,sample,controlled=false) {
          if(fuelFailure)return;
          const t0=time, dv0=dv, costs=[0];
          let nextDv=dv;
          if(controlled){
            const dt=duration/80;
            for(let i=0;i<80;i++){
              const p=sample((i+.5)/80);
              nextDv+=dt*Math.hypot((p.ax||0)-3*n*n*p.x-2*n*p.vy,(p.ay||0)+2*n*p.vx);
              costs.push(nextDv-dv0);
            }
          }
          if(!canExecute(name,nextDv))return;
          dv=nextDv;
          time+=duration;
          phases.push({name,t0,t1:time,sample,costs,dv0});
        }
        const start={x:-sc.lower,y:-sc.lead,vx:0,vy:1.5*n*sc.lower};
        const drift=(sc.lead-3500)/start.vy;
        phase('调相追赶',drift,u=>dockCoast(n,start,drift*u));
        const before=dockCoast(n,start,drift), duration=60*plan.minutes;
        const transfer=dockTarget(n,before,duration);
        impulse('交会点火',Math.hypot(transfer.vx-before.vx,transfer.vy-before.vy));
        phase('远程交会',duration,u=>dockCoast(n,transfer,duration*u));
        const arrival=dockCoast(n,transfer,duration);
        impulse('400 m 制动',Math.hypot(arrival.vx,arrival.vy));
        phase('400 m 停泊',45,()=>stationary(-400));

        const smooth=u=>u*u*(3-2*u);
        function guided(name,dt,from,to) {
          phase(name,dt,u=>{
            const dx=to.x-from.x,dy=to.y-from.y;
            const f=smooth(u),v=6*u*(1-u)/dt,a=(6-12*u)/(dt*dt);
            return {x:from.x+dx*f,y:from.y+dy*f,angle:from.angle+(to.angle-from.angle)*f,
                    vx:dx*v,vy:dy*v,ax:dx*a,ay:dy*a};
          },true);
        }
        const outer=stationary(-30,sc.biasCm/100,sc.biasDeg);
        const gate=stationary(-5,offset,yaw);
        guided('近距接近',plan.approachSec??740,stationary(-400),outer);
        phase('30 m 停泊',30,()=>outer,true);
        guided('接口对准',plan.alignSec??180,outer,gate);
        phase('5 m 确认',20,()=>gate,true);
        if(go){
          impulse('靠拢点火',speed);
          phase('末段靠拢',5/speed,u=>({...gate,y:-5+5*u,vy:speed}),true);
          // Compliant capture ring absorbs axial motion before mechanical pull-in.
          const damping=.16/speed;
          phase('软捕获',damping,u=>({x:offset*(1-smooth(u)),y:.08*(2*u-u*u),
            vx:-offset*6*u*(1-u)/damping,vy:speed*(1-u),angle:yaw*(1-smooth(u))}));
          phase('拉紧锁定',12,u=>({...stationary(.08+.14*smooth(u)),vy:.14*6*u*(1-u)/12,lock:smooth(u)}));
          phase('组合体飞行',30,()=>({...stationary(.22),lock:1}));
        }else{
          guided('安全撤离',150,gate,stationary(-30));
          phase('撤离停泊',30,()=>stationary(-30));
        }

        if(fuelFailure){
          go=false;
          // An impulse starting a rejected guided leg must not appear at its boundary.
          if(resolvedBurns.at(-1)?.time===time)dv-=resolvedBurns.pop().dvMagMs;
        }
        function stateAt(t) {
          t=Math.max(0,Math.min(t,time));
          const stage=phases.find(p=>p.t1>t)||phases.at(-1);
          const u=(t-stage.t0)/(stage.t1-stage.t0);
          const point=stage.sample(u),k=u*(stage.costs.length-1),i=Math.floor(k);
          const cost=stage.costs[i],next=stage.costs[i+1]??cost;
          const dvSoFar=stage.dv0+cost+(next-cost)*(k-i);
          return {t,stage,angle:0,lock:0,...point,distance:Math.hypot(Math.min(0,point.y),point.x),
            dvSoFar,fuelSoFar:fuel(dvSoFar)};
        }
        const totalFuelUsed=fuel(dv);
        const check=(label,targetText,actualText,passed,advice)=>({label,targetText,actualText,passed,diffText:passed?'达标':advice});
        const reachedGate=phases.some(p=>p.name==='5 m 确认');
        const constraints=[
          check('400 m 交会','相对静止',!resolvedBurns[1]?'未完成制动':`制动 ${resolvedBurns[1].dvMagMs.toFixed(2)} m/s`,!!resolvedBurns[1]&&Math.hypot(arrival.x,arrival.y+400)<.01,'未相对静止'),
          check('径向偏差',`±${sc.maxCm} cm`,(100*offset).toFixed(0)+' cm',centered,'修正径向偏差'),
          check('轴线夹角',`±${sc.maxDeg}°`,yaw.toFixed(1)+'°',aligned,'调整姿态'),
          check('指令速度',`3–${sc.maxSpeed} cm/s`,plan.speed+' cm/s',speedOk,'调整靠拢速度'),
          check('对接机构','捕获并锁紧',fuelFailure?'未锁紧':go?'已锁紧':plan.retreat?'主动撤离':'超限撤离',go,fuelFailure?'任务中止':'退至 30 m'),
          check('任务用时',formatTimeMMSS(sc.deadlineSec),formatTimeMMSS(time),time<=sc.deadlineSec,'缩短交会用时'),
          check('推进剂',`≤ ${sc.fuelBudgetKg} kg`,totalFuelUsed.toFixed(2)+' kg',!fuelFailure,fuelFailure?fuelFailure.name+'未执行，累计需 '+fuelFailure.requiredKg.toFixed(2)+' kg':'预算内')
        ];
        if(!reachedGate){
          for(const item of constraints.slice(1,4)){
            item.passed=false;
            item.actualText='未检查';
            item.diffText='未到 5 m 确认点';
          }
        }
        const passed=constraints.every(c=>c.passed);
        const withdrew=phases.at(-1).name==='撤离停泊';
        const releaseOK=reachedGate&&centered&&aligned&&speedOk;
        return {phases,resolvedBurns,fuelFailure,stateAt,endTime:time,totalDvMs:dv,totalFuelUsed,go,offset,yaw,
          withdrew,releaseOK,reachedGate,
          constraints,passed,...scoreFuel(sc,passed,totalFuelUsed)};
      }

      // Equatorial ballistic return. ECI distances in km, time in s, drag in SI.
      // The atmosphere co-rotates with Earth. No lift, winds or powered landing.
      const EARTH_RATE=7.2921e-5;
      const standardAir=Object.freeze({scaleHeight:7.2,bodyArea:10,chuteArea:850,inflateSec:12});
      function returnAir(s,mass,openTime,model=standardAir){
        const alt=Math.hypot(s.x,s.y)-RE;
        const ux=s.vx+EARTH_RATE*s.y, uy=s.vy-EARTH_RATE*s.x;
        const speed=Math.hypot(ux,uy)*1000;
        const rho=alt>ATM_ALT_KM+1e-7?0:1.225*Math.exp(-Math.max(0,alt)/model.scaleHeight);
        const inflation=openTime==null?0:Math.min(1,Math.max(0,(s.t-openTime)/model.inflateSec));
        // Effective drag area increases quadratically during deployment.
        const drag=.5*rho*speed*speed*(model.bodyArea+model.chuteArea*inflation**2)/mass;
        return {alt,ux,uy,speed,inflation,drag,q:.5*rho*speed*speed,heat:Math.sqrt(rho)*(speed/1000)**3};
      }

      function returnStep(s,dt,mass,openTime,model){
        function slope(p){
          const a=returnAir(p,mass,openTime,model);
          const g=-MU/Math.hypot(p.x,p.y)**3, d=a.drag/Math.max(a.speed,1e-9);
          return [p.vx,p.vy,g*p.x-d*a.ux,g*p.y-d*a.uy];
        }
        const advance=(k,h)=>({t:s.t+h,x:s.x+h*k[0],y:s.y+h*k[1],vx:s.vx+h*k[2],vy:s.vy+h*k[3]});
        const a=slope(s),b=slope(advance(a,dt/2)),c=slope(advance(b,dt/2)),d=slope(advance(c,dt));
        return advance(a.map((v,i)=>(v+2*b[i]+2*c[i]+d[i])/6),dt);
      }

      function generateReturnScenario(seed,difficulty,rng){
        const h=350+10*Math.floor(rng()*11);
        const i=['easy','medium','hard'].indexOf(difficulty);
        const sc={type:'reentry',seed,difficulty,initHp:h,initHa:h,initOmega:-2.45,
          dryMassKg:3200,fuelBudgetKg:180,isp:310,deadlineSec:4200,
          maxG:[10,9,8.5][i],maxOpenSpeed:[150,125,110][i],maxTouchSpeed:9,
          description:'从 '+h+' km 圆轨道逆向制动，在 120 km 以下靠阻力减速，按设定高度开伞并着陆。开伞超速时保护锁止，本次不再开伞。'};
        const plan={id:'b-1',timingMode:'now',dvT:-(100+(h-350)*.3),openKm:4};
        sc.refBurns=[plan];
        sc.refResult=simulateReturn(sc,plan);
        if(!sc.refResult.passed)throw new Error('Invalid return reference');
        return sc;
      }

      function simulateReturn(sc,plan){
        const model=plan.model??standardAir;
        const delay=plan.delay??0;
        const initial=elementsToState3D(sc.initHp,sc.initHa,0,sc.initOmega);
        const init=propagateTwoBody3D(initial.r,initial.v,delay);
        const mass=sc.dryMassKg+sc.fuelBudgetKg;
        const impulse=applyImpulseRTN3D(init.r,init.v,mass,0,plan.dvT,0,sc.isp,sc.dryMassKg);
        const fuelFailure=impulse.blocked?{index:0,requiredKg:impulse.requiredKg,availableKg:sc.fuelBudgetKg}:null;
        const v0=impulse.v||init.v;
        const resolvedBurns=impulse.blocked||!impulse.dvMagMs?[]:[{...plan,...impulse,time:delay,r:init.r}];
        const entryEvent=findDownwardAltitudeCrossing(init.r,v0,delay,sc.deadlineSec,ATM_ALT_KM);
        const coast=t=>{
          const {r,v}=t<delay?propagateTwoBody3D(initial.r,initial.v,t):propagateTwoBody3D(init.r,v0,t-delay);
          return {t,x:r[0],y:r[1],vx:v[0],vy:v[1]};
        };
        const path=[];
        let openTime=null,openAttempt=null,landing=null,peakG=0,peakTime=null,peakHeat=0,heatTime=null;
        const capsuleMass=impulse.massKg??mass;
        if(entryEvent){
          let s=coast(entryEvent.time);
          path.push(s);
          while(s.t<sc.deadlineSec){
            const dt=Math.min(openTime===null ? .5 : .1,sc.deadlineSec-s.t);
            let next=returnStep(s,dt,capsuleMass,openTime,model);
            const boundary=openAttempt?0:plan.openKm;
            if(Math.hypot(next.x,next.y)<=RE+boundary){
              // Split the integration step exactly at deployment or surface contact.
              let lo=0,hi=dt;
              for(let j=0;j<28;j++){
                const mid=(lo+hi)/2,p=returnStep(s,mid,capsuleMass,openTime,model);
                if(Math.hypot(p.x,p.y)>RE+boundary)lo=mid;else hi=mid;
              }
              next=returnStep(s,hi,capsuleMass,openTime,model);
              const speed=returnAir(next,capsuleMass,openTime,model).speed;
              if(!openAttempt){
                openAttempt={time:next.t,speed};
                if(speed<=sc.maxOpenSpeed)openTime=next.t;
              }else landing={time:next.t,speed};
            }
            path.push(next);
            s=next;
            const a=returnAir(s,capsuleMass,openTime,model);
            if(a.drag/G0>peakG){peakG=a.drag/G0;peakTime=s.t}
            if(a.heat>peakHeat){peakHeat=a.heat;heatTime=s.t}
            if(landing)break;
          }
        }
        const endTime=landing?.time??sc.deadlineSec;
        const exited=entryEvent&&Math.hypot(path.at(-1).x,path.at(-1).y)>RE+ATM_ALT_KM+1e-7;
        const totalFuelUsed=impulse.dm??0,totalDvMs=impulse.dvMagMs??0;
        function sample(t){
          if(!entryEvent||t<entryEvent.time)return coast(t);
          let l=0,h=path.length-1;
          while(h-l>1){
            const m=(l+h)>>1;
            if(path[m].t<=t)l=m;else h=m;
          }
          const a=path[l],b=path[h];
          if(a===b)return a;
          const f=(t-a.t)/(b.t-a.t);
          return {t,x:a.x+f*(b.x-a.x),y:a.y+f*(b.y-a.y),vx:a.vx+f*(b.vx-a.vx),vy:a.vy+f*(b.vy-a.vy)};
        }
        function stateAt(time){
          const t=Math.max(0,Math.min(endTime,time)),p=sample(t);
          const r=[p.x,p.y,0],v=[p.vx,p.vy,0],air=returnAir(p,capsuleMass,openTime,model);
          const inside=entryEvent&&t>=entryEvent.time&&air.alt<=ATM_ALT_KM+1e-7;
          const stage=landing&&t>=landing.time?'触地':openAttempt&&t>=openAttempt.time?
            (openTime===null?'开伞锁止':air.inflation<1?'主伞展开':'伞降'):
            inside?(air.speed<1000?'低空减速':'大气再入'):entryEvent&&t>entryEvent.time?'再次出界':t>=delay&&t<delay+140&&totalDvMs?'离轨制动':'惯性飞行';
          return {t,r,v,rtn:computeRTN3D(r,v),elements:{alt:Math.max(0,air.alt),vMag:v3Norm(v)},
            stage,speed:air.speed,airVelocity:[air.ux,air.uy,0],inflation:air.inflation,
            loadG:inside?air.drag/G0:0,heat:inside?air.heat:0,dynamicPressure:inside?air.q:0,
            fuelSoFar:t<delay?0:totalFuelUsed,dvSoFar:t<delay?0:totalDvMs};
        }
        const constraints=[
          {key:'fuel',label:'离轨制动',targetText:'≤ '+sc.fuelBudgetKg+' kg',actualText:(fuelFailure?.requiredKg??totalFuelUsed).toFixed(2)+' kg',passed:!fuelFailure,diffText:fuelFailure?'推进剂不足，未执行':'预算内'},
          {key:'entry',label:'下降穿越 120 km',targetText:'进入大气层',actualText:entryEvent?'T+'+formatTimeMMSS(entryEvent.time):'未入界',passed:!!entryEvent,diffText:entryEvent?'已入界':'增加制动量'},
          {key:'load',label:'峰值过载',targetText:'≤ '+sc.maxG+' g',actualText:entryEvent?peakG.toFixed(2)+' g':'—',passed:!!entryEvent&&peakG<=sc.maxG,diffText:peakG>sc.maxG?'减小制动量':entryEvent?'限值内':'未入界'},
          {key:'chute',label:'开伞时速率',targetText:'≤ '+sc.maxOpenSpeed+' m/s',actualText:openAttempt?openAttempt.speed.toFixed(1)+' m/s':'—',passed:openTime!==null,diffText:!openAttempt?'未到开伞高度':openTime===null?'超速锁止':'允许开伞'},
          {key:'touch',label:'触地速率',targetText:'限时内 ≤ '+sc.maxTouchSpeed+' m/s',actualText:landing?landing.speed.toFixed(2)+' m/s':'未触地',passed:!!landing&&landing.speed<=sc.maxTouchSpeed,diffText:landing?'T+'+formatTimeMMSS(endTime):exited?'入界过浅，再次出界':'到达时限'}
        ];
        const passed=constraints.every(c=>c.passed);
        return {isReturn:true,model,experiment:!!plan.model,entryEvent,openAttempt,openTime,landing,peakG,peakTime,peakHeat,heatTime,endTime,
          fuelFailure,totalFuelUsed,totalDvMs,resolvedBurns,stateAt,constraints,passed,...(plan.model?{grade:'—',score:null}:scoreFuel(sc,passed,totalFuelUsed))};
      }

      // One optional impulse. Reject the entire command if propellant is insufficient.
      function correction(sc,time,dv){
        const dm=(sc.dryMassKg+sc.fuelBudgetKg)*(-Math.expm1(-dv/(sc.isp*G0)));
        const fuelFailure=dm>sc.fuelBudgetKg+1e-9;
        const totalFuelUsed=fuelFailure?0:dm,totalDvMs=fuelFailure?0:dv;
        return {fuelFailure,totalFuelUsed,totalDvMs,
          resolvedBurns:totalDvMs?[{time,dm,dvMagMs:dv}]:[],
          usage:t=>({fuelSoFar:t>=time?totalFuelUsed:0,dvSoFar:t>=time?totalDvMs:0})};
      }

      // Planar linearized Sun–Earth CR3BP at L1, rotating +x toward Earth.
      // Solve for the Earth-to-L1 distance in AU, then the oscillatory mode.
      const l1Model=(()=>{
        const mu=3.00348e-6, n=TWO_PI/(365.256*86400);
        let lo=.005,hi=.015;
        for(let i=0;i<48;i++){
          const d=(lo+hi)/2;
          if(1-mu-d-(1-mu)/(1-d)**2+mu/d**2>0)lo=d;
          else hi=d;
        }
        const c=(1-mu)/(1-lo)**3+mu/lo**3;
        const w=Math.sqrt((2-c+Math.sqrt(9*c*c-8*c))/2);
        const ratio=(w*w+1+2*c)/(2*w);
        const orbit=angle=>({x:3000*Math.cos(angle),y:-3000*ratio*Math.sin(angle)});
        // Deviation from the nominal orbit in km and km/s.
        const rate=([x,y,u,v])=>[u,v,2*n*v+n*n*(1+2*c)*x,-2*n*u+n*n*(1-c)*y];
        const move=(s,k,h)=>s.map((x,i)=>x+h*k[i]);
        function step(s,h){
          const a=rate(s),b=rate(move(s,a,h/2)),c=rate(move(s,b,h/2)),d=rate(move(s,c,h));
          return s.map((x,i)=>x+h*(a[i]+2*b[i]+2*c[i]+d[i])/6);
        }
        return {omega:w*n,orbit,step};
      })();
      function simulateL1(sc,b){
        const burn=b.waitHours*3600,endTime=sc.deadlineSec;
        const impulse=correction(sc,burn,Math.hypot(b.dx,b.dy));
        const history=[];
        let s=[0,0,sc.biasX/1000,sc.biasY/1000],peak=0;
        // Waiting times are whole hours. Store post-impulse states at the
        // hourly grid and integrate the remaining fraction for scrubbing.
        for(let t=0;t<=endTime;t+=3600){
          if(t===burn&&!impulse.fuelFailure){s[2]+=b.dx/1000;s[3]+=b.dy/1000}
          history.push(s);
          peak=Math.max(peak,Math.hypot(s[0],s[1]));
          s=l1Model.step(s,3600);
        }
        function stateAt(time){
          const t=Math.max(0,Math.min(endTime,time)),i=Math.floor(t/3600);
          const [x,y,u,v]=l1Model.step(history[i],t-i*3600);
          const nominal=l1Model.orbit(sc.phase+t*l1Model.omega);
          return {t,x:nominal.x+x,y:nominal.y+y,nominal,error:Math.hypot(x,y),
            drift:1000*Math.hypot(u,v),...impulse.usage(t)};
        }
        const final=stateAt(endTime);
        const constraints=[
          missionCheck('peak','最大位置偏差','≤ '+sc.tol+' km',peak.toFixed(1)+' km',peak<=sc.tol,'提前修正或调整分量'),
          missionCheck('drift','末端速度偏差','≤ '+sc.driftTol+' m/s',final.drift.toFixed(3)+' m/s',
            final.drift<=sc.driftTol,'检查两个方向的残差')
        ];
        return gradeMission(sc,{...impulse,stateAt,peak,final,endTime,constraints,events:[]});
      }

      // Short encounter in an asteroid-centred frame. Straight-line legs
      // allow exact closest approach and first sphere contact between frames.
      function simulateAsteroid(sc,b){
        const burn=b.delay,impulse=correction(sc,burn,Math.abs(b.dvY));
        const vx=sc.speed,vy=impulse.totalDvMs?b.dvY/1000:0;
        const photoTime=sc.crossTime+b.shutter;
        const x0=vx*(burn-sc.crossTime);
        const speed2=vx*vx+vy*vy;
        const dt=-(x0*vx+sc.offset*vy)/speed2;
        const dca=Math.hypot(x0+vx*dt,sc.offset+vy*dt);
        const crashed=dca<=sc.radius;
        const closest=burn+dt-(crashed?Math.sqrt((sc.radius**2-dca**2)/speed2):0);
        const endTime=crashed?closest:sc.deadlineSec;
        function stateAt(time){
          const t=Math.max(0,Math.min(endTime,time));
          const x=vx*(t-sc.crossTime),y=sc.offset+vy*Math.max(0,t-burn);
          return {t,x,y,alt:Math.max(0,Math.hypot(x,y)-sc.radius),
            speed:Math.hypot(vx,t>=burn?vy:0),...impulse.usage(t)};
        }
        const encounter=stateAt(closest),photo=photoTime<=endTime?stateAt(photoTime):null;
        const miss=encounter.alt-sc.targetAlt,lag=photoTime-closest;
        const constraints=[
          missionCheck('safe','安全净空','≥ 20 km',crashed?'撞击':encounter.alt.toFixed(2)+' km',
            encounter.alt>=20,'增大掠过距离'),
          missionCheck('altitude','最近点高度',sc.targetAlt+' ± '+sc.tol+' km',encounter.alt.toFixed(2)+' km',
            Math.abs(miss)<=sc.tol,miss>0?'距表面过远':'距表面过近'),
          missionCheck('photo','拍摄相对最近点','±'+sc.windowSec+' s',photo?signedValue(lag,2)+' s':'未拍摄',
            !!photo&&Math.abs(lag)<=sc.windowSec,photo?(lag>0?'提前拍摄':'推迟拍摄'):'先避开撞击')
        ];
        const events=[[crashed?'撞击':'最近点',closest]];
        if(photo)events.push(['拍摄',photoTime]);
        return gradeMission(sc,{...impulse,stateAt,encounter,photo,lag,crashed,events,endTime,constraints,final:stateAt(endTime)});
      }

      // Extended mission editors use one command record. Each descriptor also
      // supplies the units and precision used by the reference answer.
      const extendedTypes=['l1','asteroid','landing','constellation','geo','freeReturn'];
      function missionFields(sc){
        switch(sc.type){
          case 'l1':return [
            ['dx','X 向修正',-2,2,.01,'m/s'],
            ['dy','Y 向修正',-2,2,.01,'m/s'],
            ['waitHours','修正前等待',0,240,1,'h',true]];
          case 'asteroid':return [
            ['dvY','横向修正',-60,80,.1,'m/s'],
            ['shutter','拍摄偏移',-120,120,1,'s'],
            ['delay','修正前等待',0,300,1,'s',true]];
          case 'landing':return [
            ['ignite','点火高度',5,sc.height,1,'m'],
            ['sink','末段下降速度',.5,6,.1,'m/s'],
            ['power','向上推力加速度',2,6,.1,'m/s²',true],
            ['trim','水平制动量',0,12,.1,'m/s',true]];
          case 'freeReturn':return [
            ['dvT','地月注入 Δv',3095,3106,.001,'m/s'],
            ['delay','注入前等待',0,120,.1,'s',true]];
          default:return [
            ['dvT','切向变速 Δv',sc.type==='geo'?-60:0,sc.type==='geo'?60:150,.01,'m/s'],
            ['loops',sc.type==='geo'?'漂移圈数':'释放间隔',1,12,1,'圈',true]];
        }
      }
      const missionCheck=(key,label,targetText,actualText,passed,tip)=>({
        key,label,targetText,actualText,passed,diffText:passed?'达标':tip
      });
      function gradeMission(sc,result){
        const fuelOk=!result.fuelFailure&&result.totalFuelUsed<=sc.fuelBudgetKg+1e-8;
        result.constraints.push(missionCheck('fuel','推进剂消耗','≤ '+sc.fuelBudgetKg.toFixed(1)+' kg',
          result.totalFuelUsed.toFixed(2)+' kg',fuelOk,'推进剂不足'));
        result.passed=result.constraints.every(c=>c.passed);
        return Object.assign(result,scoreFuel(sc,result.passed,result.totalFuelUsed));
      }
      function generateMission(type,seed,difficulty,rng){
        const level=['easy','medium','hard'].indexOf(difficulty);
        const pick=(n)=>Math.floor(rng()*n);
        const sc={type,seed,difficulty,dryMassKg:400,isp:320};
        const plan={id:'mission'};
        if(type==='l1'){
          const bias=base=>(rng()<.5?-1:1)*(base+pick(41))/100;
          Object.assign(sc,{phase:rng()*TWO_PI,biasX:bias(65),biasY:bias(20),
            deadlineSec:30*86400,tol:[450,200,80][level],driftTol:[.25,.12,.05][level],fuelBudgetKg:.3});
          Object.assign(plan,{dx:-sc.biasX,dy:-sc.biasY,waitHours:0});
          sc.goal=`30 天内偏差 ≤ ${sc.tol} km · 末速差 ≤ ${sc.driftTol} m/s`;
          sc.hint='X 正向指向地球，Y 正向沿地球公转方向。反向抵消速度偏差，观察延迟点火如何增大位置误差。';
          sc.description=`探测器沿日地 L1 点附近的平面周期轨道飞行。初始速度偏差 X ${signedValue(sc.biasX,2)}、Y ${signedValue(sc.biasY,2)} m/s。用一次修正维持轨道，${sc.goal}。采用日地圆型限制性三体问题的局部线性模型，旋转系 X 正向指向地球，Y 正向沿地球公转方向，每小时检查位置。`;
        }else if(type==='asteroid'){
          Object.assign(sc,{radius:10,speed:.5,offset:30+pick(11),crossTime:1200,deadlineSec:2400,
            targetAlt:60+pick(31),tol:[6,2,.5][level],windowSec:[15,5,1][level],fuelBudgetKg:8});
          // The outgoing line is tangent to the desired closest-approach circle.
          const run=sc.speed*sc.crossTime;
          const angle=Math.asin((sc.radius+sc.targetAlt)/Math.hypot(run,sc.offset))-Math.atan2(sc.offset,run);
          plan.dvY=+(sc.speed*1000*Math.tan(angle)).toFixed(1);
          plan.delay=0;
          const vy=plan.dvY/1000;
          const tca=(run*sc.speed-sc.offset*vy)/(sc.speed**2+vy**2);
          plan.shutter=Math.round(tca-sc.crossTime);
          sc.goal=`飞越高度 ${sc.targetAlt} ± ${sc.tol} km · 拍摄 ±${sc.windowSec} s`;
          sc.hint='正向横推会增大飞越高度。先调整高度，再把拍摄偏移设为预计最近点时刻减去 1200 秒。';
          sc.description=`以 0.5 km/s 沿 X 方向飞越半径 10 km 的模拟小行星。初始坐标（−600，${sc.offset}）km。沿 Y 方向修正，距表面至少 20 km，在最近点附近拍摄。${sc.goal}。拍摄偏移以 T+1200 s 为零。采用局部匀速直线近似，忽略引力和自转，按球面判定撞击。`;
        }else if(type==='landing'){
          Object.assign(sc,{height:450+pick(21)*10,down:22+pick(13),cross:4+pick(4),
            speedLimit:[3,2,1.5][level],radius:[22,12,5][level],deadlineSec:90,fuelBudgetKg:[21,18,15][level]});
          // Pick the brake point leaving ~5 m of constant-speed descent.
          const ignite=Math.ceil((sc.down**2+2*LUNA_G*sc.height-1+10*(4-LUNA_G))/8);
          Object.assign(plan,{ignite,sink:1,power:4,trim:sc.cross});
          sc.targetX=Math.round(sc.cross*(fallTime(sc.down,sc.height-ignite)+5));
          sc.goal='落点 ±'+sc.radius+' m · 垂速 ≤ '+sc.speedLimit+' m/s';
          sc.hint='先调点火高度，让主制动在月面上方结束。过早转入慢降会耗尽燃料，过晚则来不及减速。';
          sc.description=`从月面上方 ${sc.height} m 开始末段下降，初始下沉 ${sc.down} m/s、水平 ${sc.cross} m/s。目标在前方 ${sc.targetX} m，${sc.goal}，触地水平速度不超过 1 m/s。采用平坦月面和恒定重力（1.62 m/s²）。点火后水平制动持续 10 秒，垂直方向减速至设定值后匀速下降，须在 90 秒内触地。`;
        }else if(type==='freeReturn'){
          Object.assign(sc,{initHp:400,initHa:400,isp:450,dryMassKg:500,deadlineSec:9*86400,
            fuelBudgetKg:520,angleTol:[2,1,.4][level],lunarAlt:1500});
          Object.assign(plan,{dvT:(3099700+pick(601))/1000,delay:0});
          // Shoot only on the near-side return branch, solving for initial
          // Moon phase. The final plan is verified with the same integrator.
          const center=129.9568+.366*(plan.dvT-3100);
          let lo=center-.015,hi=center+.015;
          for(let i=0;i<14;i++){
            sc.phase=(lo+hi)*.5*DEG2RAD;
            const r=simulateFlyby(sc,plan);
            if(r.angle!=null&&r.angle<-6.5)lo=sc.phase*RAD2DEG;else hi=sc.phase*RAD2DEG;
          }
          sc.goal='入界角 −6.5° ± '+sc.angleTol+'°';
          sc.hint='全程只点火一次。先以 0.01 m/s 微调注入速度，进入返回走廊后再以 0.001 m/s 修正入界角。';
          sc.description=`400 km 圆轨道出发，初始地月相位 ${(sc.phase*RAD2DEG).toFixed(6)}°。5 天内飞越月球，近月高度 100 至 3000 km。途中不再点火，出发后 9 天内下降穿越地球 120 km 界面。${sc.goal}（地心惯性系）。共面圆型限制性三体模型，止于入界，不模拟着陆。`;
        }else{
          const geo=type==='geo';
          const radius=geo?Math.cbrt(MU*(86164.09/TWO_PI)**2):RE+500+pick(21)*10;
          const count=geo?1:4+level*2, loops=geo?3+pick(3):5+pick(3);
          const shift=geo?(rng()<.5?-1:1)*(16+pick(26)):-360/count;
          const period=TWO_PI*Math.sqrt(radius**3/MU);
          const a=radius*(1-shift/(360*loops))**(2/3);
          const dvT=1000*(Math.sqrt(MU*(2/radius-1/a))-Math.sqrt(MU/radius));
          Object.assign(plan,{loops,dvT:+dvT.toFixed(2)});
          Object.assign(sc,{radius,period,count,shift,startLon:75+pick(46),initHp:Math.round(radius-RE),
            tol:geo?[1,.4,.1][level]:[6,3,1][level],deadlineSec:Math.ceil(period*(loops+1.5)*Math.max(1,count-1)),
            fuelBudgetKg:Math.ceil(400*Math.expm1(2*Math.abs(dvT)*[1.6,1.35,1.18][level]/(sc.isp*G0)))});
          sc.initHa=sc.initHp;
          sc.goal=geo?`东经 ${sc.startLon+shift}° ± ${sc.tol}°`:`${count} 星 · 等间隔 ${-shift}° ± ${sc.tol}°`;
          sc.hint=geo?'低于同步轨道向东漂，高于同步轨道向西漂。回到切点时自动反向点火，检查定点经度。':
            '首星留在圆轨道，其余卫星一起升轨。每隔指定圈数让一颗卫星回到圆轨道，观察相邻间隔。';
          sc.description=(geo?`从东经 ${sc.startLon}° 的赤道静止轨道出发，定点至${sc.goal}。以恒星日模拟地球自转，定点后再跟踪一圈。`:
            `在 ${sc.initHp} km 圆轨道部署${sc.goal}，含首尾间隔。忽略分离速度和星间干扰，燃料与质量均按单颗调相星计算。`)+
            '采用二体模型，完整调相圈后自动施加反向等量脉冲圆化。';
        }
        sc.refBurns=[plan];
        sc.refResult=resolveAndSimulate(sc,sc.refBurns);
        if(!sc.refResult.passed)throw new Error(type+' 参考解未通过 '+JSON.stringify(sc.refResult.constraints));
        return sc;
      }

      const LUNA_G=1.62;
      const fallTime=(v,h)=>(Math.sqrt(v*v+2*LUNA_G*h)-v)/LUNA_G;
      function simulateDescent(sc,b){
        // Local x is downrange, h is up. Integrate each constant acceleration
        // segment exactly, cutting it at the first of contact, fuel-out or time.
        const mass=sc.dryMassKg+sc.fuelBudgetKg,ve=sc.isp*G0;
        const budget=ve*Math.log(mass/sc.dryMassKg);
        const phases=[],events=[];
        let s={t:0,x:0,h:sc.height,vx:sc.cross,down:sc.down,dvSoFar:0,fuelSoFar:0};
        function segment(name,duration,up,ax){
          if(duration<=1e-8||s.h<=0||s.t>=sc.deadlineSec)return;
          const start=s,rate=Math.hypot(up,ax),acc=LUNA_G-up;
          let dt=Math.min(duration,sc.deadlineSec-s.t);
          if(rate)dt=Math.min(dt,Math.max(0,(budget-s.dvSoFar)/rate));
          if(dt<1e-8)return;
          const sample=u=>{
            const dvSoFar=start.dvSoFar+rate*u;
            return {t:start.t+u,x:start.x+start.vx*u+ax*u*u/2,h:start.h-start.down*u-acc*u*u/2,
              vx:start.vx+ax*u,down:start.down+acc*u,up,ax,stage:name,dvSoFar,
              fuelSoFar:-mass*Math.expm1(-dvSoFar/ve)};
          };
          const touch=sample(dt).h<=1e-8;
          if(touch)dt=2*s.h/(s.down+Math.sqrt(Math.max(0,s.down**2+2*acc*s.h)));
          s=sample(dt);
          if(touch)s.h=0;
          phases.push({start,sample});
          if(events.at(-1)?.[0]!==name)events.push([name,start.t]);
        }
        segment('自由下降',fallTime(s.down,sc.height-b.ignite),0,0);
        const brakeTime=(s.down-b.sink)/(b.power-LUNA_G);
        // The horizontal and vertical controllers can reach cutoff in either order.
        const early=Math.min(10,brakeTime),late=Math.max(10,brakeTime);
        for(const [a,z] of [[0,early],[early,late],[late,Infinity]]){
          if(s.dvSoFar>=budget-1e-8)break;
          segment(a<brakeTime?'动力制动':'末段慢降',z-a,a<brakeTime?b.power:LUNA_G,a<10?-b.trim/10:0);
        }
        const out=s.h>0&&s.dvSoFar>=budget-1e-8;
        if(out)segment('燃料耗尽',Infinity,0,0);
        const landed=s.h===0,miss=s.x-sc.targetX;
        const stateAt=t=>{
          if(t>=s.t)return s;
          const phase=phases.findLast(p=>p.start.t<=t)||phases[0];
          return phase.sample(Math.max(0,t-phase.start.t));
        };
        const constraints=[
          missionCheck('touch','触地时限','90 s 内',landed?s.t.toFixed(1)+' s':'未触地',landed,'提前结束慢降'),
          missionCheck('speed','触地垂速','≤ '+sc.speedLimit+' m/s',landed?s.down.toFixed(2)+' m/s':'—',landed&&s.down<=sc.speedLimit+1e-8,'检查制动高度'),
          missionCheck('cross','水平速度','≤ 1 m/s',Math.abs(s.vx).toFixed(2)+' m/s',landed&&Math.abs(s.vx)<=1,'调整水平制动'),
          missionCheck('miss','落点偏差','±'+sc.radius+' m',landed?signedValue(miss)+' m':'—',landed&&Math.abs(miss)<=sc.radius,miss>0?'飞越目标':'未到目标')
        ];
        return gradeMission(sc,{stateAt,events,landed,miss,endTime:s.t,final:s,resolvedBurns:[],constraints,
          totalFuelUsed:s.fuelSoFar,totalDvMs:s.dvSoFar,fuelFailure:out,crashed:landed&&s.down>sc.speedLimit});
      }

      function simulateFlyby(sc,b){
        const path=[lunarDeparture(sc,0)];
        if(b.delay)coastLunar(sc,path,b.delay,false);
        const start=path.at(-1);
        const impulse=applyImpulseRTN3D(start.r,start.v,sc.dryMassKg+sc.fuelBudgetKg,0,b.dvT,0,sc.isp,sc.dryMassKg);
        const resolvedBurns=[];
        if(!impulse.blocked){
          path.push({...start,v:impulse.v});
          resolvedBurns.push({...impulse,time:start.t,r:start.r,dvT:b.dvT});
        }
        let event=impulse.blocked?'blocked':coastLunar(sc,path,Math.min(sc.deadlineSec,5*86400),true);
        const encounter=path.at(-1),arrived=event==='arrival',approachAlt=moonRelative(sc,encounter).altitude;
        if(arrived)event=coastLunar(sc,path,sc.deadlineSec,false);
        const end=path.at(-1),entry=arrived&&event==='entry',crashed=event==='impact';
        const angle=entry?Math.atan2(v3Dot(end.r,end.v),v3Norm(v3Cross(end.r,end.v)))*RAD2DEG:null;
        const status=crashed?'撞月':impulse.blocked?'燃料不足':!arrived?'未完成飞越':entry?'返回入界':'未返回地球';
        const totalFuelUsed=impulse.dm||0,totalDvMs=impulse.dvMagMs||0;
        const stateAt=time=>{
          const t=Math.max(0,Math.min(time,end.t));
          const s=lunarSample(sc,path,t);
          return {...s,elements:stateToElements3D(s.r,s.v),rtn:computeRTN3D(s.r,s.v),
            fuelSoFar:t<start.t?0:totalFuelUsed,dvSoFar:t<start.t?0:totalDvMs};
        };
        const constraints=[
          missionCheck('flyby','5 天内近月','100–3000 km',arrived?approachAlt.toFixed(1)+' km':status,
            arrived&&approachAlt>=100&&approachAlt<=3000,'调整注入速度'),
          missionCheck('entry','返回 120 km','9 天内',entry?formatTimeMMSS(end.t,true):status,entry,'检查飞越条件'),
          missionCheck('angle','入界角','−6.5° ± '+sc.angleTol+'°',entry?angle.toFixed(3)+'°':'—',
            entry&&Math.abs(angle+6.5)<=sc.angleTol,entry?(angle<-6.5?'过陡，减小 Δv':'过浅，增大 Δv'):'尚未入界')
        ];
        return gradeMission(sc,{path,encounter,arrived,approachAlt,crashed,status,angle,stateAt,endTime:end.t,
          events:arrived?[['近月飞越',encounter.t]]:[],entryEvent:entry?{time:end.t}:null,freeReturn:true,
          constraints,resolvedBurns,totalFuelUsed,totalDvMs,fuelFailure:!!impulse.blocked});
      }

      const longitudeError=degrees=>((degrees%360+540)%360)-180;
      function simulatePhasing(sc,b){
        const geo=sc.type==='geo',n=TWO_PI/sc.period,r=[sc.radius,0,0],v=[0,n*sc.radius,0];
        const mass=sc.dryMassKg+sc.fuelBudgetKg;
        const first=applyImpulseRTN3D(r,v,mass,0,b.dvT,0,sc.isp,sc.dryMassKg);
        const drift=first.v||v;
        const second=!first.blocked&&applyImpulseRTN3D(r,drift,first.massKg,0,-b.dvT,0,sc.isp,sc.dryMassKg);
        const fuelFailure=first.blocked||second.blocked;
        const orbit=stateToElements3D(r,drift),interval=orbit.period*b.loops;
        const last=interval*Math.max(1,sc.count-1);
        const endTime=Math.min(sc.deadlineSec,last+(geo?sc.period:0));
        const events=[],resolvedBurns=[];
        if(!first.blocked)resolvedBurns.push({...first,r,time:0,dvT:b.dvT});
        for(let i=1;i<=Math.max(1,sc.count-1)&&!fuelFailure&&i*interval<=endTime;i++){
          events.push([geo?'定点圆化':'释放 S'+(i+1),i*interval]);
          resolvedBurns.push({...second,r,time:i*interval,dvT:-b.dvT});
        }
        const complete=!fuelFailure&&last<=endTime;
        const totalFuelUsed=(first.dm||0)+(events.length?second.dm:0);
        const totalDvMs=(first.dvMagMs||0)+(events.length?second.dvMagMs:0);
        function stateAt(time){
          const t=Math.max(0,Math.min(time,endTime));
          const released=events.filter(e=>e[1]<=t).length;
          const done=complete&&t>=last;
          const p=propagateTwoBody3D(r,done?v:drift,done?t-last:t%orbit.period);
          const phase=Math.atan2(p.r[1],p.r[0])-n*t;
          const positions=geo?[]:Array.from({length:released+1},(_,i)=>{
            const u=n*(t-interval*i);
            return [sc.radius*Math.cos(u),sc.radius*Math.sin(u),0];
          });
          return {...p,t,positions,released,longitude:sc.startLon+longitudeError(phase*RAD2DEG),
            delta:longitudeError(phase*RAD2DEG-sc.shift),elements:stateToElements3D(p.r,p.v),rtn:computeRTN3D(p.r,p.v),
            fuelSoFar:released?totalFuelUsed:first.dm||0,dvSoFar:released?totalDvMs:first.dvMagMs||0};
        }
        const final=stateAt(endTime);
        const angles=final.positions.map(p=>Math.atan2(p[1],p[0])*RAD2DEG).sort((a,b)=>a-b);
        const gaps=angles.map((a,i)=>(angles[i+1]??angles[0]+360)-a);
        const error=geo?Math.abs(final.delta):Math.max(...gaps.map(g=>Math.abs(g+sc.shift)));
        const constraints=[
          missionCheck('deploy',geo?'定点圆化':'完成部署',geo?'回到同步轨道':sc.count+' 星',geo?(complete?'已圆化':'未圆化'):angles.length+' 星',
            complete,fuelFailure?'减少变速量':'缩短调相时间'),
          missionCheck('phase',geo?'经度偏差':'最大间隔误差','≤ '+sc.tol+'°',complete?error.toFixed(3)+'°':'—',
            complete&&error<=sc.tol,'调整 Δv 与圈数')
        ];
        if(geo)constraints.push(missionCheck('hold','定点后跟踪','至少 1 圈',
          (complete?(endTime-last)/sc.period:0).toFixed(2)+' 圈',complete&&endTime>=last+sc.period,'缩短漂移时间'));
        return gradeMission(sc,{stateAt,final,events,resolvedBurns,orbit,interval,last,complete,gaps,error,
          endTime,totalFuelUsed,totalDvMs,fuelFailure,constraints});
      }

      // =========================================================================
      // 3B. SOLAR SYSTEM PLANETARY & MOON CAPTURE SIMULATOR (24 BODIES)
      // =========================================================================
      function planetarySafeAlt(body) {
        if (body.ring?.hazard) return Math.ceil((body.ring.outerR - 1) * body.radius);
        return body.atmKm || 0;
      }

      function planetaryHazardInfo(body) {
        if (body.ring?.hazard) {
          const alt = (body.ring.outerR - 1) * body.radius;
          return { kind: 'ring', radius: body.radius * body.ring.outerR, alt, label: '行星主环带外缘' };
        }
        if (body.atmKm > 0) {
          return { kind: 'atm', radius: body.radius + body.atmKm, alt: body.atmKm, label: '大气层界限' };
        }
        return { kind: 'impact', radius: body.radius, alt: 0, label: '天体表面' };
      }

      function conicTimeFromPeriapsis(e, a, p, mu, nuS) {
        if (e > 1 + 1e-6) {
          const th = Math.max(-0.9999999, Math.min(0.9999999, Math.sqrt((e - 1) / (e + 1)) * Math.tan(nuS / 2)));
          const H = 2 * Math.atanh(th);
          const n = Math.sqrt(mu / ((-a) ** 3));
          return (e * Math.sinh(H) - H) / n;
        }
        if (e < 1 - 1e-6) {
          const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nuS / 2), Math.sqrt(1 + e) * Math.cos(nuS / 2));
          const n = Math.sqrt(mu / (a ** 3));
          return (E - e * Math.sin(E)) / n;
        }
        const D = Math.tan(nuS / 2);
        return 0.5 * Math.sqrt((p ** 3) / mu) * (D + (D ** 3) / 3);
      }

      function conicTimeToPeriapsis(r, v, mu) {
        const el = stateToElements3D(r, v, mu, 0);
        const rv = v3Dot(r, v);
        if (el.hMag < 1e-9) return null;
        const p = (el.hMag * el.hMag) / mu;
        const nuS = el.nu > Math.PI ? el.nu - TWO_PI : el.nu;
        if (rv < 0) {
          const tNow = conicTimeFromPeriapsis(el.e, el.a, p, mu, nuS);
          return tNow < 0 ? -tNow : null;
        }
        if (el.isElliptical && el.e > 1e-6) {
          const tNow = conicTimeFromPeriapsis(el.e, el.a, p, mu, nuS);
          return el.period - tNow;
        }
        return null;
      }

      function conicTimeToRadius(r, v, mu, targetR, maxDt, afterPeriapsis = false) {
        const rMag = v3Norm(r);
        if (rMag <= targetR) return 0;
        const el = stateToElements3D(r, v, mu, 0);
        if (el.rp > targetR) return null;
        // Near-radial plunge fallback via bisection
        if (el.hMag < 1e-6 * rMag * el.vMag || el.e < 1e-6) {
          const dtCap = maxDt > 0 ? maxDt : 1e6;
          if (v3Norm(propagateTwoBody3D(r, v, dtCap, mu).r) > targetR) return null;
          let lo = 0, hi = dtCap;
          for (let i = 0; i < 40; i++) {
            const mid = (lo + hi) * 0.5;
            if (v3Norm(propagateTwoBody3D(r, v, mid, mu).r) <= targetR) hi = mid; else lo = mid;
          }
          return hi;
        }
        const p = (el.hMag * el.hMag) / mu;
        const cosNu = Math.max(-1, Math.min(1, (p / targetR - 1) / el.e));
        const absNu = Math.acos(cosNu);
        const nuS = el.nu > Math.PI ? el.nu - TWO_PI : el.nu;
        let dt = null;
        if (!afterPeriapsis) {
          if (v3Dot(r, v) >= 0) return null;
          const tNow = conicTimeFromPeriapsis(el.e, el.a, p, mu, nuS);
          const tHit = conicTimeFromPeriapsis(el.e, el.a, p, mu, -absNu);
          dt = tHit - tNow;
        } else if (el.isElliptical) {
          const tNow = conicTimeFromPeriapsis(el.e, el.a, p, mu, nuS);
          const tPeri = nuS <= 0 ? -tNow : el.period - tNow;
          const tBeforePeri = Math.abs(conicTimeFromPeriapsis(el.e, el.a, p, mu, -absNu));
          dt = tPeri - tBeforePeri;
          if (dt < 0) dt += el.period;
        }
        if (dt === null || !Number.isFinite(dt) || dt < 0 || (maxDt > 0 && dt > maxDt)) return null;
        return dt;
      }

      function generatePlanetaryScenario(type, seed, difficulty, rng, bodyId = null) {
        const pool = SOLAR_BODY_LIST.filter(b => b.kind === type);
        let body = (bodyId && SOLAR_BODIES[bodyId] && SOLAR_BODIES[bodyId].kind === type)
          ? SOLAR_BODIES[bodyId]
          : SOLAR_BODIES[DEFAULT_BODY[type]] || pool[0];
        const level = ['easy', 'medium', 'hard'].indexOf(difficulty);
        const [hpMin, hpMax] = body.hpRange;
        const steps = Math.max(1, Math.floor((hpMax - hpMin) / body.hpStep) + 1);
        const targetHp = hpMin + Math.floor(rng() * steps) * body.hpStep;
        const rpTgt = body.radius + targetHp;
        const [rMin, rMax] = body.capRatio;
        const isCircular = rMax <= 1.001;
        const ratio = isCircular ? 1.0 : (rMin + rng() * (rMax - rMin));
        const raRaw = rpTgt * ratio;
        const targetHa = isCircular ? targetHp : Math.round((raRaw - body.radius) / body.hpStep) * body.hpStep;
        const raTgt = body.radius + targetHa;
        const aTgt = (rpTgt + raTgt) * 0.5;
        const targetPeriod = TWO_PI * Math.sqrt((aTgt ** 3) / body.mu);

        // Build exact nominal inbound hyperbola passing through [rpTgt, 0, 0] with speed vP_ref
        const vInf = body.vInf * (0.94 + rng() * 0.12);
        const vPeriRef = Math.sqrt(vInf * vInf + (2 * body.mu) / rpTgt);
        const rPeriRef = [rpTgt, 0, 0];
        const vPeriVec = [0, vPeriRef, 0];
        const hypEl = stateToElements3D(rPeriRef, vPeriVec, body.mu, body.radius);
        const pHyp = (hypEl.hMag * hypEl.hMag) / body.mu;
        const rStart = Math.max(rpTgt * 3.4, body.radius * body.startR);
        const cosNu0 = Math.max(-0.999, Math.min(0.999, (pHyp / rStart - 1) / hypEl.e));
        const nuStart = -Math.acos(cosNu0);
        const approachTime = Math.abs(conicTimeFromPeriapsis(hypEl.e, hypEl.a, pHyp, body.mu, nuStart));
        const nom0 = propagateTwoBody3D(rPeriRef, vPeriVec, -approachTime, body.mu);

        // Compute transverse aiming sensitivity at t=0 so initial error misses target corridor cleanly
        const rtn0 = computeRTN3D(nom0.r, nom0.v);
        const probeEps = Math.max(body.b1Step * 5, vPeriRef * 0.4); // m/s
        const vPert = nom0.v.map((vi, k) => vi + (probeEps / 1000) * rtn0.T[k]);
        const elPert = stateToElements3D(nom0.r, vPert, body.mu, body.radius);
        const drpPerMs = Math.max(1e-4, Math.abs(elPert.rp - rpTgt) / probeEps);

        // Aim error: 2.8x-5.2x easy tolerance (or into hazard / wide miss!)
        const tolHp = body.tolHp[level];
        const tolHa = body.tolHa[level];
        const hazard = planetaryHazardInfo(body);
        const desiredMissKm = Math.max(body.tolHp[0] * (2.4 + rng() * 2.2), (rpTgt - hazard.radius) * (0.55 + rng() * 0.55));
        const aimSign = rng() < 0.5 ? 1 : -1; // +1 means initial trajectory aims too low (need +T), -1 aims too high (need -T)
        const b1Digits = Math.max(0, Math.round(-Math.log10(body.b1Step)));
        const b2Digits = Math.max(0, Math.round(-Math.log10(body.dvStep)));
        let refDv1 = +(aimSign * (desiredMissKm / drpPerMs)).toFixed(b1Digits);
        const maxDv1 = Math.max(body.b1Step * 200, vInf * 240);
        refDv1 = Math.max(-maxDv1, Math.min(maxDv1, refDv1));
        if (Math.abs(refDv1) < body.b1Step * 8) refDv1 = +(aimSign * body.b1Step * 12).toFixed(b1Digits);

        // Uncorrected initial state: v0 = v_nom - refDv1 * T0
        const r0 = nom0.r;
        const v0 = nom0.v.map((vi, k) => vi - (refDv1 / 1000) * rtn0.T[k]);

        // Reference B2 capture brake at periapsis
        const vTargetPeri = Math.sqrt(body.mu * (2 / rpTgt - 1 / aTgt));
        const refDv2 = +((vTargetPeri - vPeriRef) * 1000).toFixed(b2Digits);
        const totalRefDv = Math.abs(refDv1) + Math.abs(refDv2);
        const fuelMargin = [1.48, 1.26, 1.13][level];
        const refFuelRaw = body.dryMassKg * Math.expm1(totalRefDv / (G0 * body.isp));
        const fuelBudgetKg = Math.max(body.id === 'phobos' ? 0.5 : 4, Math.ceil(refFuelRaw * fuelMargin * 10) / 10);

        const deadlineSec = Math.ceil(approachTime * 1.9);
        const maxPostCoastSec = Math.min(Math.max(targetPeriod * 1.15, approachTime * 1.4), approachTime * 6.5);
        const outboundSec = approachTime * 0.92;
        const captureMaxR = Math.max(rpTgt * 2.8, body.radius * 4.5);
        const b1Range = Math.max(Math.ceil(Math.abs(refDv1) * 3.5), body.b1Step * 300);
        const b2Min = -Math.max(Math.ceil(Math.abs(refDv2) * 1.85), Math.ceil(vPeriRef * 1150));

        const orbitLabel = isCircular
          ? (tolHp === tolHa
              ? `${targetHp} km 环${body.short}圆轨道（容差 ±${tolHp} km）`
              : `${targetHp} km 环${body.short}圆轨道（近心 ±${tolHp} km，远心 ±${tolHa} km）`)
          : `${targetHp} × ${targetHa} km 环${body.short}科学椭圆轨道（近心 ±${tolHp} km，远心 ±${tolHa} km）`;
        const hazardText = hazard.kind === 'ring'
          ? `主星环危险外缘位于 ${Math.round(hazard.alt)} km（${body.ring.outerR} R），严禁穿环。`
          : hazard.kind === 'atm'
            ? `高层大气烧毁界限为 ${hazard.alt} km，须全程保持在大气层以上。`
            : `天体表面半径 ${body.radius} km（真空无大气），严禁低于表面高度。`;

        const sc = {
          type, seed, difficulty, bodyId: body.id, body,
          mode: 'practice',
          r0, v0, vInf, rStart, approachTime,
          targetHp, targetHa, targetPeriod, isCircular,
          tolHp, tolHa, hazard, captureMaxR,
          dryMassKg: body.dryMassKg, isp: body.isp, fuelBudgetKg,
          deadlineSec, maxPostCoastSec, outboundSec,
          b1Range, b2Min, b1Digits, b2Digits,
          // Keep initHp/initHa defined for shared UI fallbacks
          initHp: Math.round(rStart - body.radius), initHa: Math.round(rStart - body.radius),
          goal: isCircular
            ? (tolHp === tolHa ? `环${body.short}圆轨 ${targetHp} ± ${tolHp} km` : `环${body.short}圆轨 ${targetHp} km（近 ±${tolHp} / 远 ±${tolHa} km）`)
            : `环${body.short} ${targetHp} × ${targetHa} km（近 ±${tolHp} / 远 ±${tolHa} km）`,
          description: `探测器沿双曲线接近${body.name}（${body.en}，μ = ${body.mu} km³/s²，R = ${body.radius} km），到达余速 v∞ ≈ ${vInf.toFixed(body.id === 'phobos' ? 4 : 2)} km/s。先通过 B1 途中横向修正瞄准近心点高度，再于首次近心点执行 B2 逆向捕获制动，进入${orbitLabel}。${hazardText}采用目标天体中心二体模型，忽略其他天体摄动。`,
          refBurns: [
            { id: 'b-1', timingMode: 'now', delay: 0, dvT: refDv1, dvR: 0, dvN: 0, enabled: true },
            { id: 'b-2', timingMode: 'periapsis', dvT: refDv2, dvR: 0, dvN: 0, enabled: true }
          ]
        };
        sc.refResult = simulatePlanetary(sc, sc.refBurns);
        if (!sc.refResult.passed) {
          throw new Error(`${body.id} 参考捕获方案未达标: ` + JSON.stringify(sc.refResult.constraints));
        }
        return sc;
      }

      function simulatePlanetary(sc, rawBurns) {
        const body = sc.body, mu = body.mu, R = body.radius, hazard = sc.hazard;
        const b1 = rawBurns[0] || { id: 'b-1', delay: 0, dvT: 0, dvR: 0, dvN: 0 };
        const b2 = rawBurns[1] || { id: 'b-2', dvT: 0, dvR: 0, dvN: 0 };
        const delay = Math.max(0, Math.min(sc.deadlineSec, b1.delay ?? 0));
        const initMass = sc.dryMassKg + sc.fuelBudgetKg;
        const segments = [];
        const resolvedBurns = [];
        let fuelFailure = null;
        let hazardEvent = null; // { kind: 'impact'|'atm'|'ring', time, r, v, postBurn }
        let mass = initMass;
        let curT = 0, curR = [...sc.r0], curV = [...sc.v0];
        let lateBurn = false;

        // 1. Optional coast before B1 (delay)
        if (delay > 1e-6) {
          const hitDt = conicTimeToRadius(curR, curV, mu, hazard.radius, delay, false);
          if (hitDt !== null) {
            const st = propagateTwoBody3D(curR, curV, hitDt, mu);
            segments.push({ t0: 0, t1: hitDt, r0: curR, v0: curV, phase: 'approach' });
            hazardEvent = { kind: hazard.kind, time: hitDt, r: st.r, v: st.v, postBurn: false };
            lateBurn = true;
            curT = hitDt; curR = st.r; curV = st.v;
          } else {
            const st = propagateTwoBody3D(curR, curV, delay, mu);
            segments.push({ t0: 0, t1: delay, r0: curR, v0: curV, phase: 'approach' });
            curT = delay; curR = st.r; curV = st.v;
          }
        }

        // 2. Apply B1 (Mid-course Aiming Correction / TCM)
        if (!hazardEvent) {
          const dvR1 = b1.dvR || 0, dvT1 = b1.dvT || 0, dvN1 = b1.dvN || 0;
          const imp1 = applyImpulseRTN3D(curR, curV, mass, dvR1, dvT1, dvN1, sc.isp, sc.dryMassKg);
          if (imp1.blocked) {
            fuelFailure = { index: 0, requiredKg: imp1.requiredKg, availableKg: mass - sc.dryMassKg };
          } else {
            mass = imp1.massKg;
            curV = imp1.v;
            resolvedBurns.push({ ...b1, id: 'b-1', time: curT, r: [...curR], ...imp1 });
          }
        }

        // 3. Coast inbound toward periapsis (checking hazard collision and arrival window)
        let arrived = false, encounter = null, approachAlt = Infinity, approachSpeed = 0, approachEl = null;
        if (!hazardEvent) {
          const remDeadline = Math.max(0, sc.deadlineSec - curT);
          const dtPeri = conicTimeToPeriapsis(curR, curV, mu);
          const elIn = stateToElements3D(curR, curV, mu, R);
          const hitDt = conicTimeToRadius(curR, curV, mu, hazard.radius, dtPeri !== null ? Math.min(dtPeri, remDeadline) : remDeadline, false);
          if (hitDt !== null) {
            const st = propagateTwoBody3D(curR, curV, hitDt, mu);
            segments.push({ t0: curT, t1: curT + hitDt, r0: curR, v0: curV, phase: 'approach' });
            hazardEvent = { kind: hazard.kind, time: curT + hitDt, r: st.r, v: st.v, postBurn: false };
            curT += hitDt; curR = st.r; curV = st.v;
            encounter = { t: curT, r: curR, v: curV };
            approachAlt = Math.max(0, v3Norm(curR) - R);
            approachSpeed = v3Norm(curV);
          } else if (dtPeri !== null && dtPeri <= remDeadline && elIn.rp <= sc.captureMaxR) {
            const st = propagateTwoBody3D(curR, curV, dtPeri, mu);
            segments.push({ t0: curT, t1: curT + dtPeri, r0: curR, v0: curV, phase: 'approach' });
            curT += dtPeri; curR = st.r; curV = st.v;
            arrived = true;
            encounter = { t: curT, r: [...curR], v: [...curV] };
            approachAlt = v3Norm(curR) - R;
            approachSpeed = v3Norm(curV);
            approachEl = stateToElements3D(curR, curV, mu, R);
          } else {
            // Missed encounter (headed away, rp > captureMaxR, or exceeds deadline)
            const coastDt = dtPeri !== null && dtPeri < remDeadline
              ? Math.min(remDeadline, dtPeri + sc.outboundSec * 0.7)
              : Math.min(remDeadline, sc.approachTime * 1.35);
            const dtClosest = (dtPeri !== null && dtPeri <= coastDt) ? dtPeri : coastDt;
            const stClosest = propagateTwoBody3D(curR, curV, dtClosest, mu);
            const stEnd = propagateTwoBody3D(curR, curV, coastDt, mu);
            segments.push({ t0: curT, t1: curT + coastDt, r0: curR, v0: curV, phase: 'miss' });
            encounter = { t: curT + dtClosest, r: stClosest.r, v: stClosest.v };
            approachAlt = v3Norm(stClosest.r) - R;
            approachSpeed = v3Norm(stClosest.v);
            curT += coastDt; curR = stEnd.r; curV = stEnd.v;
          }
        }

        // 4. Apply B2 (Periapsis Orbit Insertion / Capture Braking Burn)
        let orbit = null;
        if (arrived && !hazardEvent) {
          if (!fuelFailure) {
            const imp2 = applyImpulseRTN3D(curR, curV, mass, 0, b2.dvT || 0, 0, sc.isp, sc.dryMassKg);
            if (imp2.blocked) {
              fuelFailure = { index: 1, requiredKg: imp2.requiredKg, availableKg: mass - sc.dryMassKg };
            } else {
              mass = imp2.massKg;
              curV = imp2.v;
              resolvedBurns.push({ ...b2, id: 'b-2', time: curT, r: [...curR], ...imp2 });
            }
          }
          orbit = stateToElements3D(curR, curV, mu, R);
          // 5. Post-B2 coast: check post-burn over-brake hazard (surface/atm/ring) or full captured revolution / hyperbolic escape!
          const maxCoast = orbit.isElliptical
            ? Math.min(sc.maxPostCoastSec, Math.max(sc.targetPeriod * 1.15, Math.min(orbit.period * 1.08, sc.maxPostCoastSec)))
            : sc.outboundSec;
          const postHitDt = orbit.isElliptical
            ? conicTimeToRadius(curR, curV, mu, hazard.radius, Math.max(maxCoast, orbit.period), true)
            : null;
          if (postHitDt !== null) {
            const st = propagateTwoBody3D(curR, curV, postHitDt, mu);
            segments.push({ t0: curT, t1: curT + postHitDt, r0: curR, v0: curV, phase: 'post' });
            hazardEvent = { kind: hazard.kind, time: curT + postHitDt, r: st.r, v: st.v, postBurn: true };
            curT += postHitDt; curR = st.r; curV = st.v;
          } else {
            const st = propagateTwoBody3D(curR, curV, maxCoast, mu);
            segments.push({ t0: curT, t1: curT + maxCoast, r0: curR, v0: curV, phase: orbit.isElliptical ? 'orbit' : 'escape' });
            curT += maxCoast; curR = st.r; curV = st.v;
          }
        }

        if (!segments.length) {
          segments.push({ t0: 0, t1: 0, r0: sc.r0, v0: sc.v0, phase: 'approach' });
        }
        const endTime = curT;
        const totalFuelUsed = resolvedBurns.reduce((s, b) => s + b.dm, 0);
        const totalDvMs = resolvedBurns.reduce((s, b) => s + b.dvMagMs, 0);

        function stateAt(t) {
          t = Math.max(0, Math.min(t, endTime));
          let seg = segments[segments.length - 1];
          for (let i = 0; i < segments.length; i++) {
            if (t <= segments[i].t1 || i === segments.length - 1) { seg = segments[i]; break; }
          }
          const st = propagateTwoBody3D(seg.r0, seg.v0, t - seg.t0, mu);
          const el = stateToElements3D(st.r, st.v, mu, R);
          const rtn = computeRTN3D(st.r, st.v);
          let fuelSoFar = 0, dvSoFar = 0;
          for (const rb of resolvedBurns) {
            if (t >= rb.time) { fuelSoFar += rb.dm; dvSoFar += rb.dvMagMs; }
          }
          return { t, r: st.r, v: st.v, elements: el, rtn, fuelSoFar, dvSoFar, phase: seg.phase };
        }

        const crashed = !!hazardEvent;
        const captured = arrived && !crashed && !!orbit?.isElliptical && !fuelFailure;
        const safeOk = !crashed && arrived && !!orbit && orbit.hp > hazard.alt;
        const hpOk = captured && Math.abs(orbit.hp - sc.targetHp) <= sc.tolHp;
        const haOk = captured && Math.abs(orbit.ha - sc.targetHa) <= sc.tolHa;
        const fuelOk = !fuelFailure && totalFuelUsed <= sc.fuelBudgetKg + 1e-8;
        const status = hazardEvent?.kind === 'ring' ? '闯入行星环'
          : hazardEvent?.kind === 'atm' ? '坠入大气层'
          : hazardEvent?.kind === 'impact' ? `撞击${body.short}`
          : fuelFailure ? '推进剂不足'
          : !arrived ? `错过${body.short}`
          : !orbit?.isElliptical ? '未捕获（飞掠）'
          : (hpOk && haOk && safeOk) ? '已捕获入轨' : '已捕获（偏轨）';

        const fmtKm = v => body.id === 'phobos' ? v.toFixed(2) + ' km' : v.toFixed(1) + ' km';
        const constraints = [
          { key: 'arrival', label: `到达${body.short}近心点`, targetText: '安全进近', passed: arrived,
            actualText: arrived ? 'T+' + formatTimeMMSS(encounter.t, true) : status,
            diffText: arrived ? `到达高度 ${fmtKm(approachAlt)}` : (hazardEvent ? status : '调节 B1 瞄准近心点') },
          { key: 'bound', label: '捕获后引力束缚', targetText: '比机械能 < 0', passed: !!orbit?.isElliptical,
            actualText: orbit ? `${orbit.energy.toFixed(body.id === 'phobos' ? 6 : 3)} km²/s²` : '未制动',
            diffText: orbit?.isElliptical ? `偏心率 e = ${orbit.e.toFixed(3)}` : '增大 B2 逆向制动' },
          { key: 'hp', label: '捕获后近心点', targetText: `${sc.targetHp} ± ${sc.tolHp} km`, passed: hpOk,
            actualText: orbit && Number.isFinite(orbit.hp) ? fmtKm(orbit.hp) : status,
            diffText: hpOk ? '达标' : !orbit ? '未执行捕获制动' : orbit.hp < sc.targetHp ? '偏低' : '偏高' },
          { key: 'ha', label: '捕获后远心点', targetText: `${sc.targetHa} ± ${sc.tolHa} km`, passed: haOk,
            actualText: orbit && orbit.isElliptical ? fmtKm(orbit.ha) : status,
            diffText: haOk ? '达标' : !orbit?.isElliptical ? '制动不足未闭合' : orbit.ha < sc.targetHa ? '制动过强（偏低）' : '制动偏弱（偏高）' },
          { key: 'safe', label: '安全净空检查', targetText: `> ${Math.round(hazard.alt)} km（${hazard.label}）`, passed: safeOk,
            actualText: crashed ? status : (orbit ? `最低 ${fmtKm(Math.min(approachAlt, orbit.hp))}` : '—'),
            diffText: safeOk ? '全程安全' : crashed ? `违反${hazard.label}` : '检查近心高度与制动' },
          { key: 'fuel', label: '推进剂消耗', targetText: `≤ ${sc.fuelBudgetKg.toFixed(1)} kg`, passed: fuelOk,
            actualText: totalFuelUsed.toFixed(2) + ' kg',
            diffText: fuelOk ? '预算内' : fuelFailureText(fuelFailure) }
        ];
        const passed = constraints.every(c => c.passed);
        const finalState = stateAt(endTime);
        return {
          planetary: true, approachTime: sc.approachTime,
          segments, resolvedBurns, fuelFailure, lateBurn, hazardEvent,
          stateAt, endTime, encounter, arrived, orbit, approachAlt, approachSpeed, approachEl,
          status, crashed, captured,
          finalElements: finalState.elements,
          totalFuelUsed, totalDvMs, constraints, passed,
          ...scoreFuel(sc, passed, totalFuelUsed)
        };
      }

      function planetaryApproach(sc, dvT, delay = 0, dvR = 0) {
        const body = sc.body, mu = body.mu;
        let r = sc.r0, v = sc.v0;
        if (delay > 1e-6) {
          if (conicTimeToRadius(r, v, mu, sc.hazard.radius, delay, false) !== null) return null;
          const st = propagateTwoBody3D(r, v, delay, mu);
          r = st.r; v = st.v;
        }
        const imp = applyImpulseRTN3D(r, v, sc.dryMassKg + sc.fuelBudgetKg, dvR, dvT, 0, sc.isp, sc.dryMassKg);
        if (imp.blocked) return null;
        const el = stateToElements3D(r, imp.v, mu, body.radius);
        const dt = conicTimeToPeriapsis(r, imp.v, mu);
        if (dt === null || dt > sc.deadlineSec - delay || el.rp > sc.captureMaxR) return null;
        return el.rp - body.radius;
      }

      // Exact local Newton-secant shooter for B1 transverse aiming to desired periapsis altitude.
      function solvePlanetaryAim(sc, targetKm) {
        const minKm = sc.hazard.alt + (sc.body.id === 'phobos' ? 0.5 : Math.max(10, sc.body.radius * 0.005));
        const maxKm = sc.captureMaxR - sc.body.radius;
        if (!Number.isFinite(targetKm) || targetKm < minKm || targetKm > maxKm) return null;
        let dv = sc.refBurns[0].dvT;
        let alt = planetaryApproach(sc, dv);
        if (alt === null) return null;
        const eps = Math.max(sc.body.b1Step, 0.001);
        for (let i = 0; i < 12; i++) {
          if (Math.abs(alt - targetKm) < Math.max(0.05, sc.tolHp * 0.015)) return +dv.toFixed(sc.b1Digits);
          const alt2 = planetaryApproach(sc, dv + eps);
          if (alt2 === null || Math.abs(alt2 - alt) < 1e-9) return null;
          const step = (targetKm - alt) * eps / (alt2 - alt);
          dv = Math.max(-sc.b1Range, Math.min(sc.b1Range, dv + step));
          alt = planetaryApproach(sc, dv);
          if (alt === null) return null;
        }
        return Math.abs(alt - targetKm) < Math.max(0.2, sc.tolHp * 0.08) ? +dv.toFixed(sc.b1Digits) : null;
      }

      function planetaryCaptureBrake(sc, res) {
        if (!res.arrived) return null;
        const body = sc.body;
        const rp = body.radius + res.approachAlt;
        const ra = Math.max(rp, body.radius + sc.targetHa);
        const a = (rp + ra) * 0.5;
        const vTgt = Math.sqrt(body.mu * (2 / rp - 1 / a));
        const dv = (vTgt - res.approachSpeed) * 1000;
        if (!Number.isFinite(dv) || dv > 0 || dv < sc.b2Min) return null;
        return +dv.toFixed(sc.b2Digits);
      }

      function scoreFuel(scenario, passed, totalFuelUsed) {
        // Layer 2: Fuel-Economy Score (Only on Pass)
        let score = null, grade = 'F';
        const refFuel = scenario.refResult ? scenario.refResult.totalFuelUsed : null;
        if (passed) {
          if (refFuel && refFuel > 0) {
            if (totalFuelUsed <= refFuel * 1.005) score = 100;
            else score = Math.round(Math.max(60, Math.min(100, 100 * Math.exp(-1.35 * (totalFuelUsed - refFuel) / refFuel))));
          } else {
            score = 95;
          }
          if (score >= 95) grade = 'S';
          else if (score >= 85) grade = 'A';
          else if (score >= 75) grade = 'B';
          else grade = 'C';
        }

        return {score,grade};
      }

      function resolveAndSimulate(scenario, rawBurns) {
        if(scenario.type==='planet'||scenario.type==='moon')return simulatePlanetary(scenario,rawBurns);
        if(scenario.type==='l1')return simulateL1(scenario,rawBurns[0]);
        if(scenario.type==='asteroid')return simulateAsteroid(scenario,rawBurns[0]);
        if(scenario.type==='landing')return simulateDescent(scenario,rawBurns[0]);
        if(scenario.type==='freeReturn')return simulateFlyby(scenario,rawBurns[0]);
        if(scenario.type==='geo'||scenario.type==='constellation')return simulatePhasing(scenario,rawBurns[0]);
        if (scenario.type === 'reentry') return simulateReturn(scenario,rawBurns[0]);
        if (scenario.type === 'docking') return simulateDock(scenario,rawBurns[0]);
        if (scenario.type === 'lunar') return simulateLunar(scenario,rawBurns);
        const startState = elementsToState3D(
          scenario.initHp, scenario.initHa, scenario.initNu,
          scenario.initOmega, scenario.initIncDeg || 0, scenario.initRaanDeg || 0
        );
        const initialMass = scenario.dryMassKg + scenario.fuelBudgetKg;
        const tgtH = scenario.type === 'plane'
          ? targetPlaneNormal(scenario.targetIncDeg, scenario.targetRaanDeg || 0)
          : [0, 0, 1];

        let timingError=false;
        let simT = 0;
        let simR = startState.r;
        let simV = startState.v;
        let simMass = initialMass;
        let totalFuelUsed = 0;
        let totalDvMs = 0;
        let minAltAll = v3Norm(simR) - RE;
        let maxAltAll=minAltAll;
        let entryEvent = null, fuelFailure=null, lateBurn=false, nodeError=false;
        const timingInfo=[];

        const segments = [];
        const resolvedBurns = [];
        const activeBurns = rawBurns.filter(b => b.enabled !== false);

        function coastTo(until) {
          let range=segmentAltitudeRange(simR,simV,until-simT);
          if(range.minAlt<=ATM_ALT_KM){
            entryEvent=findDownwardAltitudeCrossing(simR,simV,simT,until,ATM_ALT_KM);
            if(entryEvent){
              until=entryEvent.time;
              range=segmentAltitudeRange(simR,simV,until-simT);
              range.minAlt=ATM_ALT_KM;
            }
          }
          segments.push({t0:simT,t1:until,r0:simR,v0:simV,elements:stateToElements3D(simR,simV),...range});
          minAltAll=Math.min(minAltAll,range.minAlt);
          maxAltAll=Math.max(maxAltAll,range.maxAlt);
          const end=propagateTwoBody3D(simR,simV,until-simT);
          simT=until;
          simR=end.r;
          simV=end.v;
        }

        for (let i = 0; i < activeBurns.length; i++) {
          const b = activeBurns[i];
          const el=stateToElements3D(simR,simV);
          const info={id:b.id,circular:el.e<=1e-7,ascending:ascendingDirection(el.hHat,tgtH)};
          timingInfo.push(info);
          let burnTime;
          if (b.timingMode === 'now') {
            burnTime = i === 0 ? 0 : simT + 10;
          } else if (['half','full'].includes(b.timingMode)) {
            burnTime=simT+el.period*(b.timingMode==='half' ? 0.5 : 1);
          } else if (['apogee','perigee'].includes(b.timingMode)) {
            const apo=b.timingMode==='apogee';
            const dt=info.circular ? el.period*(apo ? .5 : 1) : timeToTrueAnomaly3D(simR,simV,apo?Math.PI:0,15);
            info.nextOrbit=!info.circular&&dt>=el.period;
            if(dt===null){timingError=true;break}
            burnTime=simT+dt;
          } else if (['an','dn'].includes(b.timingMode)) {
            const dt=timeToNode3D(simR,simV,b.timingMode,tgtH,15);
            info.nextOrbit=dt>=el.period;
            if(dt===null){nodeError=true;break}
            burnTime=simT+dt;
          } else {
            burnTime=Number(b.customTime);
          }

          info.time=burnTime;
          if(!Number.isFinite(burnTime)||burnTime<simT-1e-6||burnTime>scenario.deadlineSec+1e-6){
            timingError=true;
            break;
          }
          if(burnTime>simT)coastTo(Math.min(burnTime,scenario.deadlineSec));
          if(entryEvent){lateBurn=true;break}

          const dvR = Number(b.dvR) || 0;
          const dvT = Number(b.dvT) || 0;
          const dvN = Number(b.dvN) || 0;
          const preMass = simMass;
          const impulse = applyImpulseRTN3D(simR, simV, preMass, dvR, dvT, dvN, scenario.isp, scenario.dryMassKg);
          if(impulse.blocked){
            fuelFailure={index:i,requiredKg:impulse.requiredKg,availableKg:preMass-scenario.dryMassKg};
            break;
          }

          simV = impulse.v;
          simMass = impulse.massKg;
          totalFuelUsed += impulse.dm;
          totalDvMs += impulse.dvMagMs;

          resolvedBurns.push({
            id: b.id, index: i, timingMode: b.timingMode, time: simT,
            r: [...simR], vPost: [...simV], deltaV:impulse.deltaV,
            dvR, dvT, dvN, dvMagMs: impulse.dvMagMs, dm: impulse.dm,
            preMass, postMass: simMass, postElements: stateToElements3D(simR, simV)
          });

        }

        const finalEl = stateToElements3D(simR, simV);
        if(!entryEvent)coastTo(scenario.deadlineSec);
        const endTime=simT;

        const lastBurnTime = resolvedBurns.length > 0 ? resolvedBurns[resolvedBurns.length - 1].time : 0;

        function stateAt(t) {
          const clampedT = Math.max(0, Math.min(endTime, t));
          let seg = segments[segments.length - 1];
          for (let i = 0; i < segments.length; i++) {
            if (clampedT < segments[i].t1 - 1e-6) { seg = segments[i]; break; }
          }
          const st = propagateTwoBody3D(seg.r0, seg.v0, Math.max(0, clampedT - seg.t0));
          let fuelSoFar = 0, dvSoFar = 0;
          for (let i = 0; i < resolvedBurns.length; i++) {
            if (clampedT >= resolvedBurns[i].time - 1e-6) {
              fuelSoFar += resolvedBurns[i].dm;
              dvSoFar += resolvedBurns[i].dvMagMs;
            }
          }
          return { t: clampedT, r: st.r, v: st.v, elements: stateToElements3D(st.r, st.v), rtn: computeRTN3D(st.r, st.v), fuelSoFar, dvSoFar };
        }

        // Scenario-Specific Evaluation (Layer 1: Hard Constraints)
        const fuelOk = !fuelFailure;
        const timeOk = lastBurnTime <= scenario.deadlineSec + 1e-6;
        const safeOk = !entryEvent && minAltAll >= ATM_ALT_KM;
        let crashed = scenario.type !== 'deorbit' && !safeOk;
        const constraints = [];
        let planeAngleDeg = 0;
        let debrisProfile = null;

        const formatRangeDiff = (val, low, high, targetCenter, unit = 'km') => {
          if (!Number.isFinite(val)) return '已逃逸';
          if (val < low) return `低于下限 ${(low - val).toFixed(1)} ${unit}`;
          if (val > high) return `超出上限 +${(val - high).toFixed(1)} ${unit}`;
          const err = val - targetCenter;
          return `达标 (${err >= 0 ? '+' : ''}${err.toFixed(1)} ${unit})`;
        };

        if (scenario.type === 'transfer') {
          const low = scenario.targetAltKm - scenario.tolKm;
          const high = scenario.targetAltKm + scenario.tolKm;
          const haOk = finalEl.isElliptical && finalEl.ha >= low && finalEl.ha <= high;
          const hpOk = finalEl.isElliptical && finalEl.hp >= low && finalEl.hp <= high;
          constraints.push(
            { key: 'ha', label: '远地点高度 h_a', targetText: `${low.toFixed(0)} ~ ${high.toFixed(0)} km`, actualText: Number.isFinite(finalEl.ha) ? `${finalEl.ha.toFixed(1)} km` : '逃逸', diffText: formatRangeDiff(finalEl.ha, low, high, scenario.targetAltKm), passed: haOk },
            { key: 'hp', label: '近地点高度 h_p', targetText: `${low.toFixed(0)} ~ ${high.toFixed(0)} km`, actualText: Number.isFinite(finalEl.hp) ? `${finalEl.hp.toFixed(1)} km` : '逃逸', diffText: formatRangeDiff(finalEl.hp, low, high, scenario.targetAltKm), passed: hpOk },
            { key: 'fuel', label: '推进剂消耗', targetText: `≤ ${scenario.fuelBudgetKg.toFixed(1)} kg`, actualText: `${totalFuelUsed.toFixed(2)} kg`, diffText: fuelOk ? `余量 ${(scenario.fuelBudgetKg - totalFuelUsed).toFixed(2)} kg` : `超支 +${(totalFuelUsed - scenario.fuelBudgetKg).toFixed(2)} kg`, passed: fuelOk },
            { key: 'safe', label: '大气层安全', targetText: `最低 ≥ ${ATM_ALT_KM} km`, actualText: `${minAltAll.toFixed(1)} km`, diffText: safeOk ? '全程安全' : '已穿越再入界限', passed: safeOk }
          );
        } else if (scenario.type === 'deorbit') {
          const hpOk = finalEl.isElliptical && finalEl.hp < ATM_ALT_KM;
          const entryOk = entryEvent !== null && entryEvent.time <= scenario.deadlineSec + 1e-6;
          constraints.push(
            { key: 'hp', label: '理论近地点高度 h_p', targetText: `< ${ATM_ALT_KM} km`, actualText: Number.isFinite(finalEl.hp) ? `${finalEl.hp.toFixed(1)} km` : '逃逸', diffText: hpOk ? `低于阈值 ${(ATM_ALT_KM - finalEl.hp).toFixed(1)} km` : `还需压低 ${(finalEl.hp - ATM_ALT_KM).toFixed(1)} km`, passed: hpOk },
            { key: 'entry', label: '穿越 120 km 时刻', targetText: `≤ ${formatTimeMMSS(scenario.deadlineSec)}`, actualText: entryEvent ? `T+${formatTimeMMSS(entryEvent.time)}` : '未穿越', diffText: entryOk ? `提前 ${formatTimeMMSS(scenario.deadlineSec - entryEvent.time)} 穿越` : '截止前未降至 120 km', passed: entryOk },
            { key: 'fuel', label: '推进剂消耗', targetText: `≤ ${scenario.fuelBudgetKg.toFixed(1)} kg`, actualText: `${totalFuelUsed.toFixed(2)} kg`, diffText: fuelOk ? `余量 ${(scenario.fuelBudgetKg - totalFuelUsed).toFixed(2)} kg` : `超支 +${(totalFuelUsed - scenario.fuelBudgetKg).toFixed(2)} kg`, passed: fuelOk }
          );
        } else if (scenario.type === 'plane') {
          const cosAng = Math.max(-1, Math.min(1, v3Dot(finalEl.hHat, tgtH)));
          planeAngleDeg = Math.acos(cosAng) * RAD2DEG;
          const angleOk = planeAngleDeg <= scenario.angleTolDeg;
          const low = scenario.keepAltKm - scenario.keepTolKm;
          const high = scenario.keepAltKm + scenario.keepTolKm;
          const hpOk = finalEl.isElliptical && finalEl.hp >= low && finalEl.hp <= high;
          const haOk = finalEl.isElliptical && finalEl.ha >= low && finalEl.ha <= high;
          constraints.push(
            { key: 'planeAngle', label: '目标轨道面夹角', targetText: `≤ ${scenario.angleTolDeg.toString()}° (目标倾角 ${scenario.targetIncDeg.toFixed(1)}°)`, actualText: `${planeAngleDeg.toFixed(2)}° (倾角 ${finalEl.incDeg.toFixed(1)}°)`, diffText: angleOk ? '轨道面对齐合格' : `尚差 ${(planeAngleDeg - scenario.angleTolDeg).toFixed(2)}°`, passed: angleOk },
            { key: 'hp', label: '近地点保持 h_p', targetText: `${low.toFixed(0)} ~ ${high.toFixed(0)} km`, actualText: Number.isFinite(finalEl.hp) ? `${finalEl.hp.toFixed(1)} km` : '逃逸', diffText: formatRangeDiff(finalEl.hp, low, high, scenario.keepAltKm), passed: hpOk },
            { key: 'ha', label: '远地点保持 h_a', targetText: `${low.toFixed(0)} ~ ${high.toFixed(0)} km`, actualText: Number.isFinite(finalEl.ha) ? `${finalEl.ha.toFixed(1)} km` : '逃逸', diffText: formatRangeDiff(finalEl.ha, low, high, scenario.keepAltKm), passed: haOk },
            { key: 'fuel', label: '推进剂消耗', targetText: `≤ ${scenario.fuelBudgetKg.toFixed(1)} kg`, actualText: `${totalFuelUsed.toFixed(2)} kg`, diffText: fuelOk ? `余量 ${(scenario.fuelBudgetKg - totalFuelUsed).toFixed(2)} kg` : `超支 +${(totalFuelUsed - scenario.fuelBudgetKg).toFixed(2)} kg`, passed: fuelOk }
          );
        } else if (scenario.type === 'debris') {
          debrisProfile = computeDebrisProfile(stateAt, scenario.debrisR0, scenario.debrisV0, endTime);
          const dcaOk = !entryEvent && debrisProfile.dcaKm >= scenario.safeDistKm;
          const low = scenario.keepAltKm - scenario.keepTolKm;
          const high = scenario.keepAltKm + scenario.keepTolKm;
          const inBand=minAltAll>=low-1e-8 && maxAltAll<=high+1e-8;
          const keepOk=inBand && finalEl.isElliptical && finalEl.hp>=low-1e-8 && finalEl.ha<=high+1e-8;
          constraints.push(
            { key: 'dca', label: '最小交会距离 DCA', targetText: `≥ ${scenario.safeDistKm.toFixed(0)} km`, actualText: `${debrisProfile.dcaKm.toFixed(1)} km`, diffText: entryEvent?'提前入界，未覆盖全窗口':dcaOk ? `安全裕度 +${(debrisProfile.dcaKm - scenario.safeDistKm).toFixed(1)} km` : `危险！还差 ${(scenario.safeDistKm - debrisProfile.dcaKm).toFixed(1)} km`, passed: dcaOk },
            { key:'keep',label:'全程高度及末轨',targetText:low+' ~ '+high+' km',
              actualText:minAltAll.toFixed(2)+' ~ '+maxAltAll.toFixed(2)+' km',
              diffText:!inBand?'途中超出轨带':keepOk?'全程及末轨达标':'末轨近远地点超界',passed:keepOk },
            { key: 'fuel', label: '推进剂消耗', targetText: `≤ ${scenario.fuelBudgetKg.toFixed(1)} kg`, actualText: `${totalFuelUsed.toFixed(2)} kg`, diffText: fuelOk ? `余量 ${(scenario.fuelBudgetKg - totalFuelUsed).toFixed(2)} kg` : `超支 +${(totalFuelUsed - scenario.fuelBudgetKg).toFixed(2)} kg`, passed: fuelOk },
            { key: 'safe', label: '大气层安全', targetText: `最低 ≥ ${ATM_ALT_KM} km`, actualText: `${minAltAll.toFixed(1)} km`, diffText: safeOk ? '全程安全' : '已穿越再入界限', passed: safeOk }
          );
        }

        if(timingError)constraints.push({key:'timing',label:'点火时间',targetText:'依次在截止前执行',actualText:'顺序或时限错误',diffText:'无效及后续指令未执行',passed:false});
        if(scenario.type==='plane'&&!safeOk)constraints.push({key:'safe',label:'最低高度',targetText:'≥ 120 km',actualText:minAltAll.toFixed(1)+' km',diffText:'已进入大气层',passed:false});
        if(fuelFailure){
          const check=constraints.find(c=>c.key==='fuel');
          check.diffText=fuelFailureText(fuelFailure);
        }
        if(nodeError)constraints.push({key:'node',label:'相对交点',targetText:'两轨道面相交',actualText:'无唯一交点',diffText:'请改用定时点火',passed:false});
        if(lateBurn)constraints.push({key:'late',label:'点火时刻',targetText:'穿越前完成',actualText:'入界后指令未执行',diffText:'请提前点火或删除指令',passed:false});
        const passed = constraints.every(c => c.passed) && timeOk;

        return {
          timingError, timingInfo, nodeError, lateBurn, fuelFailure, endTime, maxAltAll, segments, resolvedBurns, finalElements: finalEl,
          totalFuelUsed, totalDvMs, minAltAll, crashed, lastBurnTime,
          entryEvent, planeAngleDeg, debrisProfile,
          constraints, passed, ...scoreFuel(scenario,passed,totalFuelUsed), stateAt
        };
      }

      // =========================================================================
      // 4. GUARANTEED-SOLVABLE MULTI-SCENARIO GENERATORS & LESSON 1
      // =========================================================================
      function buildReferenceHohmannBurns(initHp, initHa, initNu, initOmega, targetAltKm) {
        const rTarget = RE + targetAltKm;
        const initState = elementsToState3D(initHp, initHa, initNu, initOmega, 0, 0);
        const el0 = stateToElements3D(initState.r, initState.v);
        let timing1 = 'now', r1Pos = initState.r, v1Pre = initState.v;
        if (el0.e > 0.002) {
          timing1 = targetAltKm >= (initHp + initHa) / 2 ? 'perigee' : 'apogee';
          const dt1 = timeToTrueAnomaly3D(r1Pos, v1Pre, timing1 === 'perigee' ? 0 : Math.PI, 15);
          const st1 = propagateTwoBody3D(r1Pos, v1Pre, dt1);
          r1Pos = st1.r; v1Pre = st1.v;
        }
        const r1Mag = v3Norm(r1Pos), v1Mag = v3Norm(v1Pre);
        const aTrans = (r1Mag + rTarget) / 2;
        const dv1 = (Math.sqrt(MU * (2 / r1Mag - 1 / aTrans)) - v1Mag) * 1000;
        const dv2 = (Math.sqrt(MU / rTarget) - Math.sqrt(MU * (2 / rTarget - 1 / aTrans))) * 1000;
        return [
          { id: 'ref-1', timingMode: timing1, customTime: 0, dvT: dv1, dvR: 0, dvN: 0, enabled: true },
          { id: 'ref-2', timingMode: rTarget >= r1Mag ? 'apogee' : 'perigee', customTime: 0, dvT: dv2, dvR: 0, dvN: 0, enabled: true }
        ];
      }

      function createLesson1Scenario() {
        const base = {
          id: 'LESSON-01', seed: 'LESSON-01', mode: 'lesson', type: 'transfer',
          title: '第一堂课：400 km → 600 km 圆轨道升轨',
          description: '卫星当前位于 400 km 圆轨道。目标是在截止时间前将其送入 600 km（±10 km）圆轨道，即近地点和远地点高度同时落入 590 ~ 610 km。',
          initHp: 400, initHa: 400, initNu: 0, initOmega: 0, initIncDeg: 0, initRaanDeg: 0,
          targetAltKm: 600, tolKm: 10, dryMassKg: 400, isp: 300,
          fuelBudgetKg: 30.0, deadlineSec: 12000, difficulty: 'easy',
          refBurns: [], refResult: null
        };
        base.refBurns = buildReferenceHohmannBurns(base.initHp, base.initHa, base.initNu, base.initOmega, base.targetAltKm);
        base.refResult = resolveAndSimulate(base, base.refBurns);
        return base;
      }

      function generateVerifiedScenario(type = 'transfer', difficulty = 'easy', customSeedStr = null, bodyId = null) {
        const prefixMap = { planet:'PLT',moon:'SAT',landing:'LND',constellation:'NET',geo:'GEO',freeReturn:'FLY',transfer: 'TRF', deorbit: 'DEO', plane: 'PLN', debris: 'DEB', lunar: 'LUN', docking:'RDV', reentry:'RET' };
        const effectiveBody = (type==='planet'||type==='moon')
          ? ((bodyId && SOLAR_BODIES[bodyId]?.kind === type) ? bodyId : DEFAULT_BODY[type])
          : null;
        const seedPrefix = effectiveBody ? effectiveBody.slice(0,3).toUpperCase() : (prefixMap[type] || 'ORB');
        const seedStr = (customSeedStr && customSeedStr.trim())
          ? customSeedStr.trim().toUpperCase()
          : `${seedPrefix}-${Math.floor(10000 + Math.random() * 90000)}`;
        const rng = mulberry32(hashSeedString(effectiveBody ? `${seedStr}:${type}:${effectiveBody}:${difficulty}` : `${seedStr}:${type}:${difficulty}`));
        if(type==='planet'||type==='moon')return generatePlanetaryScenario(type,seedStr,difficulty,rng,effectiveBody);
        if(extendedTypes.includes(type))return generateMission(type,seedStr,difficulty,rng);
        if(type==='reentry')return generateReturnScenario(seedStr,difficulty,rng);
        if(type==='docking')return generateDockScenario(seedStr,difficulty,rng);
        if(type==='lunar')return generateLunarScenario(seedStr,difficulty,rng);
        const fuelMargin = { easy: 1.55, medium: 1.32, hard: 1.16 }[difficulty] || 1.55;
        const timeMargin = { easy: 2.1, medium: 1.7, hard: 1.4 }[difficulty] || 2.1;

        for (let attempt = 0; attempt < (type==='debris'?48:40); attempt++) {
          const dryMassKg = Math.round((300 + rng() * 300) / 50) * 50;
          const isp = 300;

          if (type === 'transfer') {
            const cfg = {
              easy:   { tolKm: 12, allowEcc: false, minDelta: 180, maxDelta: 550, altMin: 320, altMax: 950 },
              medium: { tolKm: 8,  allowEcc: true,  minDelta: 220, maxDelta: 850, altMin: 300, altMax: 1300 },
              hard:   { tolKm: 5,  allowEcc: true,  minDelta: 300, maxDelta: 1200, altMin: 280, altMax: 1700 }
            }[difficulty];
            const initHp = Math.round((cfg.altMin + rng() * (cfg.altMax - cfg.altMin)) / 10) * 10;
            let initHa = initHp;
            if (cfg.allowEcc && rng() > 0.45) initHa = Math.min(cfg.altMax + 200, initHp + Math.round((60 + rng() * 240) / 10) * 10);
            const goHigher = initHp < 520 ? true : (initHa > 1100 ? false : rng() > 0.45);
            const deltaAlt = Math.round((cfg.minDelta + rng() * (cfg.maxDelta - cfg.minDelta)) / 10) * 10;
            const targetAltKm = goHigher ? Math.round((initHa + deltaAlt) / 10) * 10 : Math.round((initHp - deltaAlt) / 10) * 10;
            if (targetAltKm < 240 || targetAltKm > 2000) continue;

            const draft = {
              id: seedStr, seed: seedStr, mode: 'practice', type: 'transfer', difficulty,
              title: `${goHigher ? '升轨' : '降轨'}任务 · ${seedStr}`,
              description: `将卫星从初始轨道（${initHp} × ${initHa} km）转移至目标 ${targetAltKm} km（±${cfg.tolKm} km）圆轨道，满足推进剂与时间预算。`,
              initHp, initHa, initNu: rng() * TWO_PI, initOmega: rng() * TWO_PI, initIncDeg: 0, initRaanDeg: 0,
              targetAltKm, tolKm: cfg.tolKm, dryMassKg, isp, fuelBudgetKg: 500, deadlineSec: 60000, refBurns: [], refResult: null
            };
            const refBurns = buildReferenceHohmannBurns(initHp, initHa, draft.initNu, draft.initOmega, targetAltKm);
            const refSim = resolveAndSimulate(draft, refBurns);
            if (!refSim.passed || refSim.crashed) continue;

            draft.fuelBudgetKg = Math.max(5, Math.ceil(refSim.totalFuelUsed * fuelMargin * 10) / 10);
            draft.deadlineSec = Math.ceil(Math.max(refSim.lastBurnTime + Math.max(1800, refSim.finalElements.period * 0.5), refSim.lastBurnTime * timeMargin) / 60) * 60;
            draft.refBurns = refBurns;
            const verifiedRef = resolveAndSimulate(draft, refBurns);
            if (!verifiedRef.passed || resolveAndSimulate(draft, []).passed) continue;
            draft.refResult = verifiedRef;
            return draft;

          } else if (type === 'deorbit') {
            const initHp = Math.round((360 + rng() * (difficulty === 'easy' ? 320 : 650)) / 10) * 10;
            const initHa = difficulty === 'easy' ? initHp : initHp + Math.round((rng() > 0.4 ? (40 + rng() * 180) : 0) / 10) * 10;
            const initNu = rng() * TWO_PI, initOmega = rng() * TWO_PI;

            // Reference retrograde burn at apogee (or now if circular) to drop perigee to 95 km
            const st0 = elementsToState3D(initHp, initHa, initNu, initOmega, 0, 0);
            const isCirc = initHa - initHp < 5;
            const timing1 = isCirc ? 'now' : 'apogee';
            let rB = st0.r, vB = st0.v;
            if (!isCirc) {
              const dtA = timeToTrueAnomaly3D(rB, vB, Math.PI, 15);
              const arrived = propagateTwoBody3D(rB, vB, dtA);
              rB = arrived.r; vB = arrived.v;
            }
            const r1 = v3Norm(rB), v1 = v3Norm(vB);
            const rTargetP = RE + 95;
            const aDeo = (r1 + rTargetP) / 2;
            const dvRetro = (Math.sqrt(MU * (2 / r1 - 1 / aDeo)) - v1) * 1000;
            const refBurns = [{ id: 'ref-1', timingMode: timing1, customTime: 0, dvT: dvRetro, dvR: 0, dvN: 0, enabled: true }];

            const draft = {
              id: seedStr, seed: seedStr, mode: 'practice', type: 'deorbit', difficulty,
              title: `降低近地点离轨 · ${seedStr}`,
              description: `卫星位于 ${initHp} × ${initHa} km 轨道，寿命已尽。请施加逆向减速脉冲将近地点降至 120 km 以下，并确保在截止时间前实际向下穿越 120 km 大气层高度。`,
              initHp, initHa, initNu, initOmega, initIncDeg: 0, initRaanDeg: 0,
              dryMassKg, isp, fuelBudgetKg: 500, deadlineSec: 25000, refBurns, refResult: null
            };
            const refSim = resolveAndSimulate(draft, refBurns);
            if (!refSim.passed || !refSim.entryEvent) continue;

            draft.fuelBudgetKg = Math.max(5, Math.ceil(refSim.totalFuelUsed * fuelMargin * 10) / 10);
            draft.deadlineSec = Math.ceil(Math.max(refSim.entryEvent.time + 900, refSim.entryEvent.time * (difficulty === 'hard' ? 1.25 : 1.55)) / 60) * 60;
            const verifiedRef = resolveAndSimulate(draft, refBurns);
            if (!verifiedRef.passed || resolveAndSimulate(draft, []).passed) continue;
            draft.refResult = verifiedRef;
            return draft;

          } else if (type === 'plane') {
            const altKm = Math.round((450 + rng() * 450) / 10) * 10;
            const initIncDeg = difficulty === 'easy' ? 0 : Math.round(rng() * 18);
            const dInc = Math.round((difficulty === 'easy' ? (4 + rng() * 5) : difficulty === 'medium' ? (5 + rng() * 7) : (7 + rng() * 8)) * 2) / 2;
            const sign = (initIncDeg > 10 && rng() > 0.5) ? -1 : 1;
            const targetIncDeg = Math.max(2, initIncDeg + sign * dInc);
            const actualDeltaIncRad = (targetIncDeg - initIncDeg) * DEG2RAD;
            const keepTolKm = { easy: 25, medium: 16, hard: 10 }[difficulty];
            const angleTolDeg = { easy: 0.6, medium: 0.4, hard: 0.25 }[difficulty];

            // Use the +X crossing. Relative to a steeper target this is descending.
            // Preserves circular speed |v| by setting dvT = v*(cos(di)-1), dvN = v*sin(di)
            const vCircMs = Math.sqrt(MU / (RE + altKm)) * 1000;
            const dvT_ref = vCircMs * (Math.cos(actualDeltaIncRad) - 1);
            const dvN_ref = vCircMs * Math.sin(actualDeltaIncRad);
            const refBurns = [{ id: 'ref-1', timingMode: actualDeltaIncRad>0?'dn':'an', customTime: 0, dvT: dvT_ref, dvR: 0, dvN: dvN_ref, enabled: true }];

            const draft = {
              id: seedStr, seed: seedStr, mode: 'practice', type: 'plane', difficulty,
              title: `轨道面调整 (${initIncDeg.toFixed(1)}° → ${targetIncDeg.toFixed(1)}°) · ${seedStr}`,
              description: `将卫星从倾角 ${initIncDeg.toFixed(1)}° 的 ${altKm} km 圆轨道调整至目标倾角 ${targetIncDeg.toFixed(1)}°（轨道面夹角 ≤ ${angleTolDeg}°），同时保持近/远地点在 ${altKm - keepTolKm} ~ ${altKm + keepTolKm} km 容差内。`,
              initHp: altKm, initHa: altKm, initNu: 0.6 + rng() * 3.8, initOmega: 0, initIncDeg, initRaanDeg: 0,
              targetIncDeg, targetRaanDeg: 0, angleTolDeg, keepAltKm: altKm, keepTolKm,
              dryMassKg, isp, fuelBudgetKg: 900, deadlineSec: 20000, refBurns, refResult: null
            };
            const refSim = resolveAndSimulate(draft, refBurns);
            if (!refSim.passed) continue;

            draft.fuelBudgetKg = Math.max(15, Math.ceil(refSim.totalFuelUsed * fuelMargin * 10) / 10);
            draft.deadlineSec = Math.ceil(Math.max(refSim.lastBurnTime + refSim.finalElements.period * 0.6, refSim.lastBurnTime * 1.8) / 60) * 60;
            const verifiedRef = resolveAndSimulate(draft, refBurns);
            if (!verifiedRef.passed || resolveAndSimulate(draft, []).passed) continue;
            draft.refResult = verifiedRef;
            return draft;

          } else if (type === 'debris') {
            const altKm = Math.round((440 + rng() * 380) / 10) * 10;
            const initNu = rng() * TWO_PI;
            const st0 = elementsToState3D(altKm, altKm, initNu, 0, 0, 0);
            const period = stateToElements3D(st0.r, st0.v).period;
            // Preserve existing solvable seeds. A different debris period prevents an
            // unintended second close approach half a revolution before the warning.
            const recovery=attempt>=40;
            const tCol = Math.round((recovery?.72+rng()*.09:.48+rng()*.34)*period); // collision ~0.5-0.8 orbits ahead
            const colState = propagateTwoBody3D(st0.r, st0.v, tCol);

            // Construct a crossing inclined debris orbit passing right through colState.r at tCol
            const { R, T, N } = computeRTN3D(colState.r, colState.v);
            const vMag = v3Norm(colState.v)*(recovery?1.035:1);
            const crossAngle = (recovery?50+rng()*12:55+rng()*70) * DEG2RAD * (rng() > 0.5 ? 1 : -1);
            const debVCol = [
              vMag * (Math.cos(crossAngle) * T[0] + Math.sin(crossAngle) * N[0]),
              vMag * (Math.cos(crossAngle) * T[1] + Math.sin(crossAngle) * N[1]),
              vMag * (Math.cos(crossAngle) * T[2] + Math.sin(crossAngle) * N[2])
            ];
            // Offset debris by 0.8 km at tCol for near-hit baseline
            const debRCol = [colState.r[0] + 0.8 * R[0], colState.r[1] + 0.8 * R[1], colState.r[2] + 0.8 * R[2]];
            const deb0 = propagateTwoBody3D(debRCol, debVCol, -tCol);

            const safeDistKm = { easy: 20, medium: 30, hard: 45 }[difficulty];
            const keepTolKm = { easy: 45, medium: 30, hard: 22 }[difficulty];
            const deadlineSec = Math.ceil((tCol + period * 0.45) / 60) * 60;

            const draft = {
              id: seedStr, seed: seedStr, mode: 'practice', type: 'debris', difficulty,
              title: `空间碎片规避预警 · ${seedStr}`,
              description: `碰撞预警！一枚高速碎片将在 T+${formatTimeMMSS(tCol)} 掠过本星轨道（无机动最近距离 < 2 km）。请提前实施规避机动，使整个窗口内最小距离 DCA ≥ ${safeDistKm} km，且保持在 ${altKm - keepTolKm} ~ ${altKm + keepTolKm} km 轨带内。`,
              initHp: altKm, initHa: altKm, initNu, initOmega: 0, initIncDeg: 0, initRaanDeg: 0,
              debrisR0: deb0.r, debrisV0: deb0.v, predictedTcaSec: tCol,
              safeDistKm, keepAltKm: altKm, keepTolKm,
              dryMassKg, isp, fuelBudgetKg: 100, deadlineSec, refBurns: [], refResult: null, debrisBaseline: null
            };

            // Verify zero-burn baseline actually violates safeDistKm
            const zeroRes = resolveAndSimulate(draft, []);
            if (zeroRes.passed || zeroRes.debrisProfile.dcaKm > 3.5) continue;
            draft.debrisBaseline = zeroRes.debrisProfile;
            draft.noBurnStateAt = zeroRes.stateAt;

            // Find minimal early +T burn at t=0 that achieves safeDistKm * 1.15 cleanly
            let refBurns = null, refSim = null;
            for (const dvTry of (recovery?[2.5,4,5,5.4]:[2.5,4,6,8.5,11,14])) {
              // Tangential impulses above the permitted apogee cannot pass.
              const circularSpeed=Math.sqrt(MU/(RE+altKm));
              if(dvTry>1000*circularSpeed*(Math.sqrt(2*(RE+altKm+keepTolKm)/(2*(RE+altKm)+keepTolKm))-1))break;
              const cand = [{ id: 'ref-1', timingMode: 'now', customTime: 0, dvT: dvTry, dvR: 0, dvN: 0, enabled: true }];
              const simTry = resolveAndSimulate(draft, cand);
              if (simTry.passed && simTry.debrisProfile.dcaKm >= safeDistKm * 1.12) {
                refBurns = cand;
                refSim = simTry;
                break;
              }
            }
            if (!refBurns || !refSim) continue;

            draft.fuelBudgetKg = Math.max(2.0, Math.ceil(refSim.totalFuelUsed * Math.max(1.8, fuelMargin * 1.3) * 10) / 10);
            draft.refBurns = refBurns;
            const verifiedRef = resolveAndSimulate(draft, refBurns);
            if (!verifiedRef.passed) continue;
            draft.refResult = verifiedRef;
            return draft;
          }
        }
        throw new Error('无法生成可解题目');
      }

      // =========================================================================
      // Control adapters produce the same RTN commands as manual planning.
      function planeCommand(sc,degrees){
        const v=1000*Math.sqrt(MU/(RE+sc.initHp));
        const angle=degrees*DEG2RAD;
        return {dvN:v*Math.sin(angle),dvT:v*(Math.cos(angle)-1)};
      }

      function lunarApproach(sc,dvT,delay=0){
        const path=[lunarDeparture(sc,0)];
        if(delay)coastLunar(sc,path,delay,false);
        const start=path.at(-1);
        const impulse=applyImpulseRTN3D(start.r,start.v,sc.dryMassKg+sc.fuelBudgetKg,0,dvT,0,sc.isp,sc.dryMassKg);
        if(impulse.blocked)return null;
        path.push({...start,v:impulse.v});
        if(coastLunar(sc,path,sc.deadlineSec,true)!=='arrival')return null;
        return moonRelative(sc,path.at(-1)).altitude;
      }

      // Local shooting on the generated prograde encounter branch. Do not extrapolate
      // through an impact, a missing encounter or a change in slope.
      function solvePerilune(sc,km){
        if(!Number.isFinite(km)||km<50||km>500)return null;
        const center=sc.refBurns[0].dvT;
        let dv=center,height=sc.refResult.approachAlt;
        for(let i=0;i<6;i++){
          if(Math.abs(height-km)<.65)return dv;
          const above=lunarApproach(sc,dv+.01);
          if(above===null||above<=height)return null;
          dv=+(dv+.01*(km-height)/(above-height)).toFixed(3);
          if(Math.abs(dv-center)>2)return null;
          height=lunarApproach(sc,dv);
          if(height===null)return null;
        }
        return Math.abs(height-km)<.65?dv:null;
      }

      function initialPlan(sc){
        const ref=sc.refBurns[0],hard=sc.difficulty==='hard';
        switch(sc.type){
          case 'l1':return [{...ref,dx:0,dy:0}];
          case 'asteroid':return [{...ref,dvY:0,shutter:30}];
          case 'landing':return [{...ref,ignite:ref.ignite-30,sink:3.5}];
          case 'geo':case 'constellation':return [{...ref,dvT:+(ref.dvT*.75).toFixed(2)}];
          case 'freeReturn':return [{...ref,dvT:+(ref.dvT+.025).toFixed(3)}];
          case 'reentry':return [{...ref,openKm:sc.difficulty==='easy'?12:9,dvT:hard?-165:ref.dvT}];
          case 'docking':return [{...ref,minutes:hard?18:28,speed:sc.maxSpeed+2}];
          case 'lunar':return sc.refBurns.map((b,i)=>({...b,dvT:i?-700:+(b.dvT+sc.initialOffset).toFixed(2)}));
          case 'planet':case 'moon':return [
            {...sc.refBurns[0],delay:0,dvT:0,dvR:0,dvN:0},
            {...sc.refBurns[1],dvT:+(sc.refBurns[1].dvT*0.45).toFixed(sc.b2Digits)}
          ];
          default:return sc.refBurns.map((b,i)=>({...b,id:'b-'+(i+1),dvR:0,dvT:0,dvN:0}));
        }
      }

      function canSimplify(sc,burns){
        const b=burns[0];
        if(extendedTypes.includes(sc.type))return missionFields(sc).every(([key,,,,,,pro])=>!pro||b[key]===sc.refBurns[0][key]);
        if(sc.type==='docking')return b.trim===-sc.biasCm&&b.angle===-sc.biasDeg&&
          (b.approachSec??740)===740&&(b.alignSec??180)===180;
        if(sc.type==='planet'||sc.type==='moon')return !b.delay&&!b.dvR&&!b.dvN;
        if(sc.type==='reentry'||sc.type==='lunar')return !b.delay&&!b.model;
        if(burns.length!==sc.refBurns.length||burns.some((x,i)=>x.timingMode!==sc.refBurns[i].timingMode||x.dvR))return false;
        if(sc.type==='plane'){
          const angle=planeRotation(sc,b);
          const p=planeCommand(sc,angle);
          return Math.abs(angle)<=16&&Math.abs(p.dvN-b.dvN)<1e-6&&Math.abs(p.dvT-b.dvT)<1e-6;
        }
        if(burns.some(x=>x.dvN))return false;
        if(sc.type==='deorbit')return b.dvT<=0;
        return sc.type!=='debris'||Math.abs(b.dvT)<=15;
      }

      function planeRotation(sc,b){
        return Math.atan2(b.dvN,1000*Math.sqrt(MU/(RE+sc.initHp))+b.dvT)*RAD2DEG;
      }

      const signedValue=(n,d=1)=>(n>0?'+':'')+n.toFixed(d);
      function referenceAnswer(sc){
        const [first,second]=sc.refBurns;
        const rows=[];
        let note='';
        if(extendedTypes.includes(sc.type)){
          for(const [key,label,,,,unit] of missionFields(sc))rows.push([label,first[key]+' '+unit]);
          return {rows,note:sc.hint+' 入门模式自动设置进阶参数。'};
        }
        if(sc.type==='docking'){
          rows.push(['远程交会用时',first.minutes+' min'],['接触速度',first.speed+' cm/s'],
            ['径向修正',signedValue(first.trim,0)+' cm'],['轴线角修正',signedValue(first.angle)+'°'],
            ['400 → 30 m',(first.approachSec??740)+' s'],['30 → 5 m',(first.alignSec??180)+' s']);
          note='入门模式自动对准。5 m 检查通过后继续靠拢，保持“主动撤离”未勾选。';
        }else if(sc.type==='reentry'){
          rows.push(['制动前等待',(first.delay??0)+' s'],['制动量 −T',-first.dvT+' m/s'],['开伞高度',first.openKm+' km']);
          note='使用标准大气与阻力模型，制动量填正值。';
        }else if(sc.type==='lunar'){
          rows.push(['期望近月高度',sc.lunarAlt+' km'],['注入前等待',(first.delay??0)+' s'],
            ['B1 · 地心横向',signedValue(first.dvT,3)+' m/s'],['B2 · 近月点制动',signedValue(second.dvT)+' m/s']);
          note='入门模式先反算并应用 B1，再确认圆化 B2。';
        }else if(sc.type==='planet'||sc.type==='moon'){
          rows.push(['目标天体',sc.body.name+' ('+sc.body.en+')'],
            ['期望近心高度',sc.targetHp+' km'],
            ['修正前等待',(first.delay??0)+' s'],
            ['B1 · 途中横向修正',signedValue(first.dvT,sc.b1Digits)+' m/s'],
            ['B2 · 近心点捕获制动',signedValue(second.dvT,sc.b2Digits)+' m/s']);
          note='入门模式先输入期望近心高度并反算应用 B1，再计算并确认捕获制动 B2。';
        }else{
          const times={now:'立即',an:'相对升交点',dn:'相对降交点',perigee:'近地点',apogee:'远地点'};
          const plane=sc.type==='plane';
          if(plane)rows.push(['入门 · 倾角变化',signedValue(sc.targetIncDeg-sc.initIncDeg,2)+'°']);
          if(sc.type==='deorbit')rows.push(['入门 · 制动量 −T',(-first.dvT).toFixed(1)+' m/s']);
          sc.refBurns.forEach((b,i)=>{
            const label='B'+(i+1)+' · '+times[b.timingMode];
            rows.push([label+' · T',signedValue(b.dvT,plane?4:1)+' m/s']);
            if(plane)rows.push([label+' · N',signedValue(b.dvN,4)+' m/s']);
          });
          note=sc.mode==='lesson'?'第一步只设置 B1，仿真完成后进入第二步设置 B2。':'进阶模式下，其余速度分量均设为 0。';
        }
        return {rows,note};
      }

      // Pure deterministic outcome classifier for every training scenario.
      function classifyOutcome(sc, res, burns = [], opts = {}) {
        const mode = opts.mode ?? sc?.mode ?? 'practice';
        const lessonStage = opts.lessonStage ?? 2;
        const t = sc.type;
        const plan = burns[0] || {};
        const fmtAlt = v => Number.isFinite(v) ? v.toFixed(1) + ' km' : '逃逸';
        const make = (kind, passed, tone, code, title, subtitle, scene, duration = 5.4, detail = {}) =>
          ({ kind, passed, tone, code, title, subtitle, scene, duration, detail });

        // Lesson 1 Step 1 (raising apogee only)
        if (mode === 'lesson' && lessonStage === 1) {
          if (res.crashed) {
            return make('atm_burnup', false, 'catastrophe', 'ATMOSPHERIC REENTRY LOSS',
              '坠入大气层烧毁', `轨道最低高度跌破 ${ATM_ALT_KM} km · 航天器气动烧毁`, 'orbit', 5.6);
          }
          if (!res.finalElements.isElliptical) {
            return make('earth_escape', false, 'drift', 'HYPERBOLIC ESCAPE',
              '加速过量逃逸地球', '比机械能转正 · 卫星脱离地球引力飘向深空', 'orbit', 5.6);
          }
          const ha = res.finalElements.ha;
          const haOk = !res.fuelFailure && !!res.constraints.find(c => c.key === 'ha')?.passed;
          if (haOk) {
            return make('lesson1_step1_pass', true, 'success', 'APOGEE ELEVATED · STAGE 1',
              '第一步达标：远地点已抬升至目标高度',
              `远地点 ${ha.toFixed(1)} km · 下一步在远地点二次加速圆化`, 'orbit', 5.0);
          }
          return make('lesson1_step1_fail', false, 'warning', 'APOGEE OFF-TARGET',
            ha > 610 ? '远地点抬升过高' : '远地点尚未到达目标环',
            `当前远地点 ${ha.toFixed(1)} km · 目标 590–610 km`, 'orbit', 4.8);
        }

        if (t === 'transfer') {
          if (res.passed) {
            return make('transfer_success', true, 'success', 'ORBIT INSERTION LOCKED',
              '成功进入预定圆轨道',
              `终态 ${fmtAlt(res.finalElements.hp)} × ${fmtAlt(res.finalElements.ha)} · 目标 ${sc.targetAltKm} ± ${sc.tolKm} km`,
              'orbit', 5.4);
          }
          if (res.crashed) {
            return make('atm_burnup', false, 'catastrophe', 'ATMOSPHERIC REENTRY LOSS',
              '制动过量 · 坠入大气层烧毁',
              res.entryEvent ? `T+${formatTimeMMSS(res.entryEvent.time)} 穿越 120 km 大气界面解体` : `最低高度跌破 120 km 烧毁`,
              'orbit', 5.8);
          }
          if (!res.finalElements.isElliptical) {
            return make('earth_escape', false, 'drift', 'HYPERBOLIC ESCAPE · LOST',
              '加速过量 · 脱离地球飘向深空',
              '速度超越逃逸速度 · 航天器沿双曲线轨道飞离地球', 'orbit', 5.6);
          }
          if (res.fuelFailure) {
            return make('fuel_exhausted', false, 'warning', 'PROPELLANT DEPLETED',
              '推进剂耗尽 · 变轨机动中止', fuelFailureText(res.fuelFailure), 'orbit', 5.0);
          }
          return make('orbit_miss', false, 'drift', 'ORBIT INSERTION MISSED',
            '未能进入预定轨道 · 偏轨漂行',
            `终态 ${fmtAlt(res.finalElements.hp)} × ${fmtAlt(res.finalElements.ha)} · 目标 ${sc.targetAltKm} ± ${sc.tolKm} km`,
            'orbit', 5.2);
        }

        if (t === 'deorbit') {
          if (res.passed) {
            return make('deorbit_success', true, 'success', 'CONTROLLED DEORBIT CONFIRMED',
              '受控离轨 · 成功再入大气层销毁',
              `T+${formatTimeMMSS(res.entryEvent.time)} 穿越 120 km · 近地点 ${res.finalElements.hp.toFixed(1)} km`,
              'orbit', 5.8);
          }
          if (!res.finalElements.isElliptical) {
            return make('earth_escape', false, 'drift', 'PROGRADE ESCAPE · LOST',
              '反推方向错误 · 加速逃逸深空',
              '施加了正向过量脉冲 · 卫星脱离地球引力飞走', 'orbit', 5.6);
          }
          if (res.fuelFailure && !res.entryEvent) {
            return make('fuel_exhausted', false, 'warning', 'DEORBIT BURN ABORTED',
              '推进剂不足 · 滞留在轨未离轨', fuelFailureText(res.fuelFailure), 'orbit', 5.0);
          }
          return make('deorbit_stranded', false, 'drift', 'DEORBIT FAILED · STRANDED',
            '未能按时再入 · 卫星滞留轨道',
            res.entryEvent ? `近地点 ${res.finalElements.hp.toFixed(1)} km · 超出燃料或指令约束`
              : `近地点 ${res.finalElements.hp.toFixed(1)} km 仍高于 120 km 大气界限`,
            'orbit', 5.2);
        }

        if (t === 'plane') {
          if (res.passed) {
            return make('plane_success', true, 'success', 'ORBITAL PLANE ALIGNED',
              '轨道面精准对齐 · 姿态锁定',
              `目标面夹角 ${res.planeAngleDeg.toFixed(2)}° · 倾角 ${res.finalElements.incDeg.toFixed(1)}°`,
              'orbit', 5.4);
          }
          if (res.crashed) {
            return make('atm_burnup', false, 'catastrophe', 'ATMOSPHERIC REENTRY LOSS',
              '轨高失控 · 坠入大气层烧毁', `最低高度跌破 ${ATM_ALT_KM} km 界面`, 'orbit', 5.8);
          }
          if (!res.finalElements.isElliptical) {
            return make('earth_escape', false, 'drift', 'HYPERBOLIC ESCAPE',
              '速度增量过大 · 逃逸地球轨道', '合成速度超出地球束缚 · 漂离预定轨道面', 'orbit', 5.6);
          }
          if (res.fuelFailure) {
            return make('fuel_exhausted', false, 'warning', 'PROPELLANT DEPLETED',
              '推进剂耗尽 · 转面机动中止', fuelFailureText(res.fuelFailure), 'orbit', 5.0);
          }
          const angleBad = res.planeAngleDeg > sc.angleTolDeg;
          return make('plane_misaligned', false, 'warning',
            angleBad ? 'PLANE INCLINATION MISSED' : 'ORBIT ECCENTRICITY BREACH',
            angleBad ? '轨道面未对齐 · 倾角偏离目标面' : '轨道面偏心拉长 · 高度超出容差',
            `面夹角 ${res.planeAngleDeg.toFixed(2)}° · 终态 ${fmtAlt(res.finalElements.hp)} × ${fmtAlt(res.finalElements.ha)}`,
            'orbit', 5.2, { angleBad });
        }

        if (t === 'debris') {
          if (res.passed) {
            return make('debris_success', true, 'success', 'CONJUNCTION SAFELY CLEARED',
              '成功规避高速空间碎片',
              `最近距离 DCA ${res.debrisProfile.dcaKm.toFixed(1)} km ≥ ${sc.safeDistKm} km · 轨带保持良好`,
              'orbit', 5.6, { tca: res.debrisProfile.tcaSec, dca: res.debrisProfile.dcaKm });
          }
          if (res.crashed) {
            return make('atm_burnup', false, 'catastrophe', 'ATMOSPHERIC REENTRY LOSS',
              '规避过度 · 坠入大气层烧毁', '轨道压低穿越 120 km 大气层界限', 'orbit', 5.8);
          }
          const dca = res.debrisProfile.dcaKm;
          const speed = res.debrisProfile.best?.speed ?? 10;
          if (dca < Math.min(5, sc.safeDistKm * 0.25)) {
            return make('debris_impact', false, 'catastrophe', 'KINETIC IMPACT · LOSS OF VEHICLE',
              '遭高速碎片正面撞击解体',
              `DCA 仅 ${dca.toFixed(2)} km · 相对速度 ${speed.toFixed(2)} km/s 发生剧烈碰撞`,
              'orbit', 6.0, { tca: res.debrisProfile.tcaSec, dca, speed });
          }
          if (dca < sc.safeDistKm) {
            return make('debris_near_miss', false, 'catastrophe', 'COLLISION CORRIDOR BREACHED',
              '侵入红区 · 碎片贴身险撞',
              `最小交会距离 ${dca.toFixed(1)} km < 安全门槛 ${sc.safeDistKm} km`,
              'orbit', 5.6, { tca: res.debrisProfile.tcaSec, dca, speed });
          }
          if (res.fuelFailure) {
            return make('fuel_exhausted', false, 'warning', 'PROPELLANT DEPLETED',
              '推进剂不足 · 规避点火未执行', fuelFailureText(res.fuelFailure), 'orbit', 5.0);
          }
          return make('debris_band_violation', false, 'warning', 'ALTITUDE BAND VIOLATED',
            '躲过碎片 · 但冲出允许轨道高度带',
            `全程 ${res.minAltAll.toFixed(0)}–${res.maxAltAll.toFixed(0)} km · 须保持 ${sc.keepAltKm} ± ${sc.keepTolKm} km`,
            'orbit', 5.2, { tca: res.debrisProfile.tcaSec, dca });
        }

        if (t === 'lunar') {
          if (res.passed) {
            return make('lunar_capture_success', true, 'success', 'LUNAR ORBIT INSERTION LOCKED',
              '成功被月球捕获 · 稳定环月运行',
              `环月轨道 ${res.orbit.hp.toFixed(1)} × ${res.orbit.ha.toFixed(1)} km · 捕获验证通过`,
              'lunar', 6.0);
          }
          if (res.status === '撞月') {
            const rel = moonRelative(sc, res.path.at(-1));
            const spd = v3Norm(rel.v);
            return make('lunar_impact', false, 'catastrophe', 'LUNAR SURFACE IMPACT · LOSS',
              '控制量偏差过大 · 高速撞击月球表面',
              `月面撞击速率 ${spd.toFixed(2)} km/s · 制动过强或近月高度过低`,
              'lunar', 6.2, { speed: spd });
          }
          if (res.status === '进入大气层') {
            return make('atm_burnup', false, 'catastrophe', 'EARTH ATMOSPHERIC LOSS',
              '坠回地球大气层烧毁', '轨迹折返穿越地球 120 km 大气界限', 'orbit', 5.8);
          }
          if (res.arrived && (!res.orbit || !res.orbit.isElliptical)) {
            return make('lunar_flyby_escape', false, 'drift', 'LUNAR CAPTURE FAILED · ESCAPE',
              '未能被月球捕获 · 掠月飞入深空',
              res.fuelFailure ? '近月制动推进剂不足 · 双曲线轨迹逃离月球' : '近月制动量不足 · 未能减速束缚而飘走',
              'lunar', 5.8);
          }
          if (!res.arrived) {
            return make('lunar_miss', false, 'drift', 'LUNAR ENCOUNTER MISSED',
              '错过月球交会窗 · 飘入地月深空',
              res.fuelFailure ? '地月转移注入推进剂不足 · 未能启程' : '5 天内未进入月球引力圈 · 偏离目标飘走',
              'lunar', 5.8);
          }
          return make('lunar_orbit_off', false, 'warning',
            res.status === '安全未确认' ? 'WEAK LUNAR CAPTURE UNVERIFIED' : 'LUNAR ORBIT OUT OF TOLERANCE',
            res.status === '安全未确认' ? '弱捕获环月 · 轨道稳定性未确认' : '被月球捕获 · 但轨道高度未达标',
            `制动后 ${res.orbit.hp.toFixed(1)} × ${res.orbit.ha.toFixed(1)} km · 目标 ${sc.lunarAlt} ± ${sc.tolKm} km`,
            'lunar', 5.6);
        }

        if (t === 'freeReturn') {
          if (res.passed) {
            return make('freereturn_success', true, 'success', 'FREE-RETURN ENTRY LOCKED',
              '绕月自由返回 · 精准切入再入走廊',
              `近月飞越 ${res.approachAlt.toFixed(0)} km · 返回入界角 ${res.angle.toFixed(2)}°`,
              'lunar', 6.0, { angle: res.angle });
          }
          if (res.crashed) {
            const rel = moonRelative(sc, res.path.at(-1));
            const spd = v3Norm(rel.v);
            return make('lunar_impact', false, 'catastrophe', 'LUNAR SURFACE IMPACT · LOSS',
              '注入参数失误 · 撞击月球表面',
              `月面撞击速率 ${spd.toFixed(2)} km/s · 飞越高度归零`,
              'lunar', 6.2, { speed: spd });
          }
          if (res.entryEvent && res.angle < -6.5 - sc.angleTol) {
            return make('freereturn_steep_burnup', false, 'catastrophe', 'STEEP ENTRY · THERMAL OVERLOAD',
              '入界角过陡 · 高温过载解体烧毁',
              `入界角 ${res.angle.toFixed(2)}°（要求 −6.5° ± ${sc.angleTol}°）陡降烧毁`,
              'lunar', 5.8, { angle: res.angle });
          }
          if (res.entryEvent && res.angle > -6.5 + sc.angleTol) {
            return make('freereturn_shallow_skip', false, 'drift', 'SHALLOW ENTRY · ATMOSPHERIC SKIP',
              '入界角过浅 · 擦过大气层弹回太空',
              `入界角 ${res.angle.toFixed(2)}° 过浅 · 弹跳滑出大气层飘向深空`,
              'lunar', 5.8, { angle: res.angle });
          }
          if (!res.entryEvent) {
            return make('freereturn_lost', false, 'drift', 'FREE-RETURN FAILED · ADRIFT',
              res.arrived ? '绕月后错失地球 · 飘入深空失联' : '错失月球引力转向 · 漂泊深空',
              res.arrived ? '9 天内未能切回地球 120 km 走廊 · 迷失深空' : res.status,
              'lunar', 5.8);
          }
          return make('freereturn_flyby_alt_miss', false, 'warning', 'LUNAR FLYBY ALTITUDE OFF-SPEC',
            '返回入界成功 · 但近月飞越高度违规',
            `近月高度 ${res.approachAlt.toFixed(1)} km（要求 100–3000 km）`,
            'lunar', 5.4, { angle: res.angle });
        }

        if (t === 'docking') {
          if (res.passed) {
            return make('docking_success', true, 'success', 'HARD DOCK · LATCHES LOCKED',
              '交会对接捕获锁紧 · 组合体建立',
              `对接口密封气密通过 · 8 组对接锁钩刚性锁紧`,
              'dock', 6.0);
          }
          if (res.fuelFailure) {
            return make('docking_fuel_abort', false, 'catastrophe', 'RCS PROPELLANT EXHAUSTED',
              '推进剂耗尽 · 失控漂离空间站',
              `${res.fuelFailure.name}阶段燃料不足 · 姿控推力器熄火失控`,
              'dock', 5.6);
          }
          if (res.withdrew) {
            const manual = !!plan.retreat;
            return make('docking_retreat', false, 'warning',
              manual ? 'MANUAL ABORT · 30m STANDOFF' : 'SAFETY INTERLOCK · AUTO RETREAT',
              manual ? '主动中止靠拢 · 反推撤离至 30 m' : '5 m 接口核查超限 · 触发保护撤离',
              `径向 ${(100*res.offset).toFixed(0)} cm · 夹角 ${res.yaw.toFixed(1)}° · 速度 ${plan.speed ?? '—'} cm/s`,
              'dock', 5.6, { manual });
          }
          return make('docking_timeout', false, 'warning', 'DOCKING WINDOW EXCEEDED',
            '完成机械锁紧 · 但超出任务时限',
            `实际用时 ${formatTimeMMSS(res.endTime)} · 超过截止时间 ${formatTimeMMSS(sc.deadlineSec)}`,
            'dock', 5.4);
        }

        if (t === 'reentry') {
          const endAlt = res.stateAt(res.endTime).elements.alt;
          if (res.passed) {
            return make('reentry_success', true, 'success', 'TOUCHDOWN NOMINAL · RECOVERY',
              '返回舱平稳着陆 · 回收信标激活',
              `触地速率 ${res.landing.speed.toFixed(2)} m/s · 峰值过载 ${res.peakG.toFixed(2)} g`,
              'return_ground', 6.2);
          }
          if (!res.entryEvent) {
            return make('reentry_no_entry', false, 'drift', 'DEORBIT FAILED · ORBIT STRANDED',
              '未能进入大气层 · 返回舱滞留太空',
              res.fuelFailure ? '离轨推进剂不足 · 制动未执行' : '离轨制动量过小 · 无法下降穿越 120 km',
              'return_orbit', 5.4);
          }
          if (!res.landing && endAlt > ATM_ALT_KM) {
            return make('reentry_skip_out', false, 'drift', 'ATMOSPHERIC SKIP-OUT',
              '入界过浅 · 擦过大气层弹回太空',
              `掠过大气层后再次抬升至 ${endAlt.toFixed(0)} km 无法着陆`,
              'return_orbit', 5.8);
          }
          if (res.landing && res.landing.speed > sc.maxTouchSpeed) {
            const locked = res.openTime === null;
            return make('reentry_crash', false, 'catastrophe',
              locked ? 'CHUTE LOCKED · BALLISTIC IMPACT' : 'HARD GROUND IMPACT · LOSS',
              locked ? '开伞超速锁止 · 返回舱高速坠毁' : '开伞过晚减速不足 · 猛烈撞地坠毁',
              `触地速率 ${res.landing.speed.toFixed(1)} m/s（安全上限 ${sc.maxTouchSpeed} m/s）`,
              'return_ground', 6.2, { speed: res.landing.speed, locked });
          }
          if (res.landing && res.peakG > sc.maxG) {
            return make('reentry_overload', false, 'warning', 'PEAK G-LOAD EXCEEDED',
              '再入过载超限 · 舱体过热结构受损',
              `峰值过载 ${res.peakG.toFixed(2)} g > 限值 ${sc.maxG} g · 虽触地但乘员安全未达标`,
              'return_ground', 5.8, { peakG: res.peakG });
          }
          return make('reentry_timeout', false, 'warning', 'DESCENT WINDOW EXPIRED',
            '任务超时 · 返回舱仍滞留高空',
            `到达截止时间时仍位于 ${(endAlt * 1000).toFixed(0)} m 高空`,
            'return_ground', 5.2);
        }

        if (t === 'landing') {
          if (res.passed) {
            return make('landing_success', true, 'success', 'LUNAR TOUCHDOWN NOMINAL',
              '月球精准软着陆成功 · 引擎关机',
              `触地垂速 ${res.final.down.toFixed(2)} m/s · 水平 ${Math.abs(res.final.vx).toFixed(2)} m/s · 偏差 ${signedValue(res.miss)} m`,
              'landing', 6.0);
          }
          if (!res.landed) {
            return make('landing_timeout', false, 'warning',
              res.fuelFailure ? 'FUEL DEPLETED ALOFT' : 'DESCENT TIMEOUT ALOFT',
              '超时未触地 · 着陆器滞空悬停失败',
              `90 s 时限结束时仍距月面 ${res.final.h.toFixed(1)} m`,
              'landing', 5.4);
          }
          if (res.crashed) {
            return make('landing_crash', false, 'catastrophe',
              res.fuelFailure ? 'PROPELLANT EXHAUSTED · CRASH' : 'HARD LUNAR IMPACT · LOSS',
              res.fuelFailure ? '推进剂耗尽 · 自由坠落撞毁月面' : '触地垂速超限 · 硬着陆砸毁月面',
              `触地垂速 ${res.final.down.toFixed(2)} m/s（安全上限 ${sc.speedLimit} m/s）`,
              'landing', 6.2, { speed: res.final.down });
          }
          if (Math.abs(res.final.vx) > 1) {
            return make('landing_tip_over', false, 'catastrophe', 'LATERAL SKID · LANDER TIP-OVER',
              '水平滑移速度过大 · 着陆器失衡侧翻',
              `触地水平速度 ${Math.abs(res.final.vx).toFixed(2)} m/s（限值 ≤ 1.0 m/s）`,
              'landing', 6.0, { vx: res.final.vx });
          }
          return make('landing_off_target', false, 'warning', 'TOUCHDOWN OFF-TARGET ZONE',
            '平稳着陆 · 但偏离预定月面靶区',
            `落点偏差 ${signedValue(res.miss)} m（允许靶区 ±${sc.radius} m）`,
            'landing', 5.8, { miss: res.miss });
        }

        if (t === 'geo') {
          if (res.passed) {
            return make('geo_success', true, 'success', 'GEO LONGITUDE LOCKED',
              '地球同步定点成功 · 通信波束覆盖上线',
              `锁定东经 ${(sc.startLon + sc.shift).toFixed(1)}° · 经度偏差仅 ${res.error.toFixed(3)}°`,
              'orbit', 5.8);
          }
          return make('geo_drift_miss', false, 'drift',
            res.fuelFailure ? 'PROPELLANT DEPLETED' : !res.complete ? 'STATION-KEEPING INCOMPLETE' : 'LONGITUDE DRIFT ERROR',
            !res.complete ? '未能按时圆化定点 · 卫星持续漂移' : '定点经度偏离目标槽位',
            res.complete ? `经度偏差 ${res.error.toFixed(2)}°（要求 ≤ ${sc.tol}°）`
              : res.fuelFailure ? '推进剂不足未能完成同步圆化' : '超出任务时限未能回到同步轨道',
            'orbit', 5.4);
        }

        if (t === 'constellation') {
          if (res.passed) {
            return make('constellation_success', true, 'success', 'CONSTELLATION MESH ONLINE',
              '多星星座组网闭环 · 星间链路全通',
              `${sc.count} 星等距入列 · 最大相位误差 ${res.error.toFixed(2)}°`,
              'orbit', 6.0);
          }
          return make('constellation_gap', false, 'warning',
            !res.complete ? 'DEPLOYMENT INCOMPLETE' : 'CONSTELLATION COVERAGE GAP',
            !res.complete ? '部署未完成 · 轨道壳层残缺' : '星间相位不均 · 星座覆盖出现盲区',
            !res.complete ? `仅完成 ${res.final.positions.length}/${sc.count} 星入列`
              : `最大间隔误差 ${res.error.toFixed(2)}°（要求 ≤ ${sc.tol}°）`,
            'orbit', 5.6);
        }

        if (t === 'l1') {
          if (res.passed) {
            return make('l1_success', true, 'success', 'L1 HALO EQUILIBRIUM LOCKED',
              '日地 L1 点轨道维持稳定',
              `30 天峰值偏差 ${res.peak.toFixed(1)} km · 末速差 ${res.final.drift.toFixed(3)} m/s`,
              'deep', 5.6);
          }
          return make('l1_diverge', false, 'drift',
            res.fuelFailure ? 'CORRECTION ABORTED · DRIFT' : 'SADDLE MANIFOLD DIVERGENCE',
            '滑离日地 L1 平衡区 · 飘向深空',
            `位置发散至 ${res.peak.toFixed(0)} km · 末速漂移 ${res.final.drift.toFixed(2)} m/s`,
            'deep', 5.8);
        }

        if (t === 'asteroid') {
          if (res.passed) {
            return make('asteroid_success', true, 'success', 'FLYBY IMAGING CAPTURED',
              '小行星精准飞越 · 光学成像回传成功',
              `最近点 ${res.encounter.alt.toFixed(2)} km · 拍摄时差 ${signedValue(res.lag, 2)} s`,
              'deep', 6.0, { closest: res.encounter.t, photo: res.photo?.t });
          }
          if (res.crashed) {
            return make('asteroid_impact', false, 'catastrophe', 'ASTEROID SURFACE IMPACT · LOSS',
              '偏航过近 · 高速撞击小行星表面',
              `轨迹与半径 ${sc.radius} km 小行星碰撞损毁`,
              'deep', 6.2, { closest: res.encounter.t });
          }
          if (res.encounter.alt < 20) {
            return make('asteroid_unsafe_graze', false, 'warning', 'UNSAFE PROXIMITY GRAZE',
              '极低空险掠 · 侵入 20 km 安全净空',
              `最近点仅 ${res.encounter.alt.toFixed(2)} km（安全下限 20 km）`,
              'deep', 5.6, { closest: res.encounter.t });
          }
          const altOk = Math.abs(res.encounter.alt - sc.targetAlt) <= sc.tol;
          if (altOk && res.photo && Math.abs(res.lag) > sc.windowSec) {
            return make('asteroid_miss_photo', false, 'warning', 'OPTICAL SHUTTER MISSED WINDOW',
              '飞越高度合格 · 快门对空错过小行星',
              `拍摄时差 ${signedValue(res.lag, 1)} s（允许 ±${sc.windowSec} s）`,
              'deep', 5.8, { closest: res.encounter.t, photo: res.photo.t });
          }
          return make('asteroid_far_miss', false, 'drift',
            res.fuelFailure ? 'CORRECTION ABORTED' : 'FLYBY CORRIDOR MISSED',
            res.encounter.alt > sc.targetAlt ? '掠过距离过远 · 错失近距探测目标' : '飞越高度偏离预定探测带',
            `最近点 ${res.encounter.alt.toFixed(2)} km（目标 ${sc.targetAlt} ± ${sc.tol} km）`,
            'deep', 5.6, { closest: res.encounter.t });
        }

        if (t === 'planet' || t === 'moon') {
          const b = sc.body;
          const fmtK = v => b.id === 'phobos' ? v.toFixed(2) + ' km' : v.toFixed(1) + ' km';
          if (res.passed) {
            return make('planet_capture_success', true, 'success', `${b.code} ORBIT CAPTURE LOCKED`,
              `成功被${b.name}捕获 · 稳定环绕运行`,
              `捕获轨道 ${fmtK(res.orbit.hp)} × ${fmtK(res.orbit.ha)}（e = ${res.orbit.e.toFixed(3)}）`,
              'planetary', 6.0);
          }
          if (res.hazardEvent?.kind === 'ring') {
            const spd = v3Norm(res.hazardEvent.v);
            return make('planet_ring_impact', false, 'catastrophe', `${b.code} RING PLANE COLLISION · LOSS`,
              `闯入${b.short}行星主环带高速撞毁`,
              `以 ${spd.toFixed(2)} km/s 撞入致密环粒区（外缘 ${Math.round(sc.hazard.alt)} km）`,
              'planetary', 6.2, { speed: spd });
          }
          if (res.hazardEvent?.kind === 'atm') {
            const spd = v3Norm(res.hazardEvent.v);
            return make('planet_atm_burnup', false, 'catastrophe', `${b.code} ATMOSPHERIC ENTRY LOSS`,
              `坠入${b.short}大气层气动烧毁`,
              `穿越 ${sc.hazard.alt} km 大气界限（速率 ${spd.toFixed(2)} km/s）解体烧蚀`,
              'planetary', 6.0, { speed: spd });
          }
          if (res.hazardEvent?.kind === 'impact') {
            const spd = v3Norm(res.hazardEvent.v);
            return make('planet_impact', false, 'catastrophe', `${b.code} SURFACE IMPACT · LOSS`,
              `高速撞击${b.short}表面损毁`,
              `撞击速率 ${b.id === 'phobos' ? (spd * 1000).toFixed(1) + ' m/s' : spd.toFixed(2) + ' km/s'} · 高度归零`,
              'planetary', 6.2, { speed: spd });
          }
          if (res.fuelFailure) {
            return make('planet_fuel_exhausted', false, 'warning', `${b.code} PROPELLANT DEPLETED`,
              `推进剂不足 · ${b.short}捕获机动中止`,
              fuelFailureText(res.fuelFailure),
              'planetary', 5.6);
          }
          if (!res.arrived) {
            return make('planet_miss', false, 'drift', `${b.code} CAPTURE WINDOW MISSED`,
              `偏离${b.short}捕获窗 · 掠过深空`,
              `未能安全抵达近心捕获区 · 请调节 B1 途中横向修正`,
              'planetary', 5.8);
          }
          if (!res.orbit || !res.orbit.isElliptical) {
            return make('planet_flyby_escape', false, 'drift', `${b.code} CAPTURE FAILED · ESCAPE`,
              `制动不足未被${b.short}捕获 · 双曲线逃逸`,
              `近心制动后比机械能仍 ≥ 0 · 探测器沿双曲线飞离${b.short}`,
              'planetary', 5.8);
          }
          return make('planet_orbit_off', false, 'warning', `${b.code} ORBIT OUT OF TOLERANCE`,
            `已被${b.short}捕获 · 但轨道高度偏离目标`,
            `当前 ${fmtK(res.orbit.hp)} × ${fmtK(res.orbit.ha)} · 目标 ${sc.targetHp} × ${sc.targetHa} km`,
            'planetary', 5.6);
        }

        return make(res.passed ? 'generic_success' : 'generic_fail', !!res.passed,
          res.passed ? 'success' : 'warning',
          res.passed ? 'MISSION COMPLETE' : 'MISSION INCOMPLETE',
          res.passed ? '实训科目通关' : '未达到科目约束', '', 'orbit', 5.0);
      }

      // =========================================================================
      // 4B. MISSION CONSTRAINTS VIEW, PRINCIPLE DIAGNOSIS & PRINCIPLE GUIDE
      // =========================================================================
      function buildMissionConstraintsView(sc, res, opts = {}) {
        if (!sc || !res) {
          return { goalSummary: '', metaText: '', items: [], passedCount: 0, totalCount: 0, allPassed: false, isLessonStage1: false };
        }
        const mode = opts.mode || sc.mode || 'practice';
        const lessonStage = opts.lessonStage || 2;
        const isLessonStage1 = mode === 'lesson' && lessonStage === 1;
        const rawConstraints = Array.isArray(res.constraints) ? res.constraints : [];
        const activeConstraints = isLessonStage1
          ? rawConstraints.filter(c => c.key === 'ha' || c.key === 'fuel')
          : rawConstraints;

        let goalSummary = sc.goal || '';
        let metaText = '';
        const deadlineMin = Math.round((sc.deadlineSec || 0) / 60);
        const budgetText = Number.isFinite(sc.fuelBudgetKg) ? `预算 ≤ ${sc.fuelBudgetKg.toFixed(1)} kg` : '';

        if (isLessonStage1) {
          goalSummary = '第一步：沿飞行方向加速，将对侧远地点抬升至 600 ± 10 km';
          metaText = `初始 400 × 400 km · ${budgetText}`;
        } else if (sc.type === 'transfer') {
          const dir = sc.targetAltKm > sc.initHa ? '升轨' : sc.targetAltKm < sc.initHp ? '降轨' : '圆化';
          goalSummary = `${dir}至 ${sc.targetAltKm} ± ${sc.tolKm} km 圆轨道（近/远地点同时入围）`;
          metaText = `初始 ${sc.initHp} × ${sc.initHa} km · ${budgetText} · 时限 ${deadlineMin} min`;
        } else if (sc.type === 'plane') {
          goalSummary = `倾角 ${sc.initIncDeg.toFixed(1)}° → ${sc.targetIncDeg.toFixed(1)}°（夹角 ≤ ${sc.angleTolDeg}°），保圆 ${sc.keepAltKm} ± ${sc.keepTolKm} km`;
          metaText = `初始 ${sc.initHp} km 圆轨 · ${budgetText} · 时限 ${deadlineMin} min`;
        } else if (sc.type === 'deorbit') {
          goalSummary = `施加逆向制动将近地点压至 < 120 km，并在截止前向下穿越 120 km 大气界`;
          metaText = `初始 ${sc.initHp} × ${sc.initHa} km · ${budgetText} · 截止 T+${formatTimeMMSS(sc.deadlineSec)}`;
        } else if (sc.type === 'debris') {
          goalSummary = `全预警期与碎片间距 ≥ ${sc.safeDistKm} km，且全程高度保持在 ${sc.keepAltKm} ± ${sc.keepTolKm} km`;
          metaText = `预计交会 T+${formatTimeMMSS(sc.predictedTcaSec)} · ${budgetText}`;
        } else if (sc.type === 'docking') {
          goalSummary = `低轨追赶后依次停泊 400 / 30 / 5 m，满足对准与接触速度并完成锁紧`;
          metaText = `偏差限 ±${sc.maxCm} cm / ±${sc.maxDeg}° · 速度 3–${sc.maxSpeed} cm/s · ${budgetText}`;
        } else if (sc.type === 'reentry') {
          goalSummary = `离轨再入并按时开伞着陆：过载 ≤ ${sc.maxG} g，开伞 ≤ ${sc.maxOpenSpeed} m/s，触地 ≤ ${sc.maxTouchSpeed} m/s`;
          metaText = `初始 ${sc.initHp} km 圆轨 · ${budgetText} · 120 km 界限`;
        } else if (sc.type === 'lunar') {
          goalSummary = `地月转移并在首次近月点捕获制动，进入 ${sc.lunarAlt} ± ${sc.tolKm} km 环月圆轨`;
          metaText = `400 km 近地出发 · ${budgetText} · 5 天内入轨`;
        } else if (sc.type === 'freeReturn') {
          goalSummary = `单次注入绕月转向后无动力返航，9 天内以入界角 −6.5° ± ${sc.angleTol}° 穿越 120 km`;
          metaText = `近月窗口 100–3000 km · ${budgetText}`;
        } else if (sc.type === 'landing') {
          goalSummary = `月面动力下降软着陆：落点 ±${sc.radius} m，垂速 ≤ ${sc.speedLimit} m/s，水平 ≤ 1 m/s`;
          metaText = `初始高度 ${sc.height} m · 前方目标 ${sc.targetX} m · 时限 90 s`;
        } else if (sc.type === 'planet' || sc.type === 'moon') {
          const b = sc.body;
          goalSummary = `避开${sc.hazard ? sc.hazard.label : '危险界限'}，完成${b.short}近心捕获：${sc.goal}`;
          metaText = `v∞ ≈ ${b.id === 'phobos' ? (sc.vInf * 1000).toFixed(1) + ' m/s' : sc.vInf.toFixed(2) + ' km/s'} · ${budgetText}`;
        } else if (sc.type === 'geo') {
          goalSummary = `利用高度差漂移至 ${sc.goal}，圆化后跟踪保持至少 1 圈`;
          metaText = `起点东经 ${sc.startLon}° · ${budgetText}`;
        } else if (sc.type === 'constellation') {
          goalSummary = `分批释放调相部署 ${sc.goal}（含首尾闭合间隔）`;
          metaText = `基准高度 ${sc.initHp} km · ${budgetText}`;
        } else if (sc.type === 'l1') {
          goalSummary = `在日地 L1 旋转系实施轨道维持修正：${sc.goal}`;
          metaText = `初始速偏 X ${signedValue(sc.biasX, 2)} / Y ${signedValue(sc.biasY, 2)} m/s · ${budgetText}`;
        } else if (sc.type === 'asteroid') {
          goalSummary = `横向调整飞越距表面 ${sc.targetAlt} ± ${sc.tol} km（安全 ≥ 20 km），在最近点 ${sc.windowSec} s 内拍摄`;
          metaText = `相对速度 0.5 km/s · ${budgetText}`;
        }

        const items = activeConstraints.map((c, idx) => ({
          key: c.key || ('c-' + idx),
          label: c.label,
          targetText: c.targetText,
          actualText: c.actualText,
          diffText: c.diffText || '',
          passed: !!c.passed
        }));
        const passedCount = items.filter(i => i.passed).length;
        const totalCount = items.length;
        return {
          goalSummary,
          metaText,
          items,
          passedCount,
          totalCount,
          allPassed: totalCount > 0 && passedCount === totalCount,
          isLessonStage1
        };
      }

      function diagnosePrinciple(sc, res, burns = [], opts = {}) {
        if (!sc || !res) {
          return { tone: 'info', code: 'READY', title: '等待规划计算', body: '调节点火或控制参数后，这里会即时给出对应的物理归因。' };
        }
        const mode = opts.mode || sc.mode || 'practice';
        const lessonStage = opts.lessonStage || 2;
        const t = sc.type;

        // Priority 1: Pre-flight / Command / Fuel Failure
        if (res.fuelFailure) {
          return {
            tone: 'danger',
            code: 'FUEL_LIMIT',
            title: '推进剂质量预算不足（火箭方程指数惩罚）',
            body: '由齐奥尔科夫斯基公式 Δv = g₀·Isp·ln(m₀/m₁) 可知，推进剂消耗随所需 Δv 呈非线性增长，且预算不足时当前脉冲及后续指令会被整体拒止。请减少无效抵消或过大的脉冲分量，尽量利用低点奥伯特效应、早期微小相位积累或分步圆化来降低总 Δv。'
          };
        }
        if (res.timingError) {
          return {
            tone: 'danger',
            code: 'TIMING_ORDER',
            title: '点火时刻顺序或任务时限越界',
            body: '轨道机动的每一步都建立在前一步改变后的轨道几何之上。若后续脉冲早于前序脉冲或超出截止时间，后续指令无法按物理时序生效；请保证各次脉冲按时间严格递增排列。'
          };
        }
        if (res.nodeError) {
          return {
            tone: 'warn',
            code: 'NO_UNIQUE_NODE',
            title: '初始与目标轨道面重合，交线不唯一',
            body: '升降交点（AN/DN）是两个不同倾斜轨道面的交线。当两者倾角完全一致时交线消失，此时无法用交点触发脉冲，应改用定时点火或移除多余改面脉冲。'
          };
        }
        if (res.lateBurn) {
          return {
            tone: 'warn',
            code: 'LATE_BURN',
            title: '点火预定时刻晚于大气界限穿越或碰撞事件',
            body: '航天器在预定脉冲尚未到来前已经向下穿越 120 km 大气界或进入危险区，仿真会在该物理边界处终止，后续未执行的脉冲不再发生作用。'
          };
        }

        // Priority 2: Catastrophic Trajectory Anomalies
        if (t === 'planet' || t === 'moon') {
          const b = sc.body;
          if (res.crashed) {
            if (res.hazardEvent && res.hazardEvent.postBurn) {
              return {
                tone: 'danger',
                code: 'POST_CAPTURE_HAZARD',
                title: `捕获后远侧跌入${sc.hazard.label}`,
                body: `虽然在首次近心点制动降低了能量，但逆向制动幅度过大，使新椭圆的对侧高度低于${sc.hazard.label}，探测器绕行半圈后坠入危险区。请适当减小 B2 逆向制动强度。`
              };
            }
            return {
              tone: 'danger',
              code: 'PRE_CAPTURE_HAZARD',
              title: `进近双曲线过低，触及${sc.hazard.label}`,
              body: `当前进近角动量偏小，近心点深陷${b.short}的${sc.hazard.label}之内，尚未等到近心点制动就会发生烧毁、撞环或撞面。需要在远离天体时施加正向横向修正（+T）来增大角动量 h = r × v、抬高近心距。`
            };
          }
          if (!res.arrived) {
            return {
              tone: 'danger',
              code: 'MISSED_ENCOUNTER',
              title: `偏离${b.short}捕获走廊`,
              body: `进近轨迹的近心点过远或未在时限内抵达近心点，无法有效借力近心区的高速区（奥伯特效应）完成捕获。请通过 B1 途中横向修正把近心高度拉回目标走廊。`
            };
          }
          if (!res.orbit || !res.orbit.isElliptical) {
            return {
              tone: 'warn',
              code: 'HYPERBOLIC_ESCAPE',
              title: '比机械能仍 ≥ 0：双曲线飞掠逃逸',
              body: `在近心点施加 B2 逆向制动后，探测器速率仍高于当地逃逸速率 √(2μ/r)，导致轨道比机械能 ε = v²/2 − μ/r ≥ 0。只有把近心速率压到逃逸速率以下，双曲线才会闭合为椭圆环绕轨道。`
            };
          }
        }

        if (t === 'lunar') {
          if (res.crashed) {
            return {
              tone: 'danger',
              code: 'LUNAR_IMPACT',
              title: '近月轨迹过低导致撞击或坠入大气',
              body: '离地注入速度直接决定了到达月球时的近月点位置与交会几何。注入能量过偏使相对月心轨迹穿入月面半径以内，需先微调 B1 使近月高度抬升至安全目标带。'
            };
          }
          if (!res.arrived) {
            return {
              tone: 'danger',
              code: 'LUNAR_MISS',
              title: '未能在 5 天内进入月球捕获窗',
              body: '离地速度不足以把远地点送到月球轨道半径，或相对相位错开，探测器未经过近月点即回落地球。增大 B1 注入量可提升地心半长轴以抵达月球引力范围。'
            };
          }
          if (!res.orbit || !res.orbit.isElliptical) {
            return {
              tone: 'warn',
              code: 'LUNAR_ESCAPE',
              title: '近月制动不足：月心比机械能仍为正',
              body: '探测器虽安全抵达近月点，但相对于月球仍处于双曲线飞掠状态（v > √(2μ_M/r)）。需要在近月点沿月心运动反方向施加更大制动，把相对机械能降为负值才能被月球捕获。'
            };
          }
        }

        if (t === 'freeReturn') {
          if (res.crashed) {
            return {
              tone: 'danger',
              code: 'FREERETURN_IMPACT',
              title: '近月飞掠高度过低导致撞月',
              body: '在无途中修正的自由返回轨道中，离地注入速度的微小改变都会被地月三天两百余千公里的长杠杆放大为近月点偏移。请微调离地注入速度把近月高度拉回安全走廊。'
            };
          }
          if (!res.arrived) {
            return {
              tone: 'warn',
              code: 'FREERETURN_MISS',
              title: '未在 5 天内建立有效的绕月引偏飞掠',
              body: '注入能量偏离了绕月走廊，月球引力未能把探测器折返回地球方向。利用 0.01 m/s 级微调离地注入量，先让探测器顺利掠过月球背面。'
            };
          }
          if (!res.entryEvent) {
            return {
              tone: 'warn',
              code: 'FREERETURN_NO_ENTRY',
              title: '绕月后未能回到地球 120 km 大气界',
              body: '借月球引力弯折后的返航近地点仍高于 120 km 或耗时超出 9 天，探测器在绕月后停留在高椭圆上无法再入。需通过 0.001 m/s 级的精细注入微调改变近月偏转角。'
            };
          }
        }

        if (t === 'reentry') {
          if (!res.entryEvent) {
            return {
              tone: 'warn',
              code: 'NO_ENTRY',
              title: '离轨制动过小，近地点尚未落入大气层',
              body: '若逆向减速 Δv 不足，轨道近地点仍高于 120 km 大气界限，飞船只会在稀薄真空中沿椭圆继续绕飞而无法进入气动减速阶段。需要增大逆向制动量以压低近地点。'
            };
          }
          const loadC = res.constraints.find(c => c.key === 'load');
          const chuteC = res.constraints.find(c => c.key === 'chute');
          const touchC = res.constraints.find(c => c.key === 'touch');
          if (res.entryEvent && touchC && touchC.diffText && touchC.diffText.includes('再次出界')) {
            return {
              tone: 'warn',
              code: 'SKIP_OUT',
              title: '入界角过浅：发生大气“打水漂”弹跳出界',
              body: '由于离轨制动偏弱，飞船擦着 120 km 边缘浅角度切入，高层稀薄空气阻力不足以在一趟穿行内耗散足够的轨道能量，飞船经过最低点后重新弹回太空。适度加大逆向制动可使轨迹更稳健地沉入稠密大气层。'
            };
          }
          if (loadC && !loadC.passed) {
            return {
              tone: 'danger',
              code: 'OVERLOAD',
              title: '入界角过陡导致峰值气动过载超限',
              body: '离轨制动过大压低了近地点并使再入倾角变陡，飞船未及在高层大气充分减速就以高速冲入低空高密度大气（ρ 随高度呈指数级暴增），动压 ρv²/2 急剧攀升引起超标过载。请适度减小逆向制动量。'
            };
          }
          if (chuteC && !chuteC.passed) {
            return {
              tone: 'danger',
              code: 'CHUTE_LOCK',
              title: '开伞瞬间动压/速率超限触发锁止保护',
              body: '在设定高度尝试开伞时，大气阻力尚未把飞船充分减速至开伞安全速度以内，强行开伞会撕裂伞衣，故系统锁止不予展开。适当降低开伞高度让低空稠密大气继续减速，或微调制动使减速曲线更从容。'
            };
          }
          if (touchC && !touchC.passed) {
            return {
              tone: 'danger',
              code: 'HARD_TOUCHDOWN',
              title: '开伞过晚或未到达减速稳态，触地过快',
              body: '主伞完全展开需要充气时间（标准模型 12 s），且有效减速距离取决于开伞高度。若开伞高度过低，主伞来不及充分张开并把下降速度拉低至终端平衡速度即已触地。请在安全速率允许范围内适当提高开伞高度。'
            };
          }
        }

        if (t === 'landing') {
          if (res.crashed) {
            return {
              tone: 'danger',
              code: 'LUNAR_CRASH',
              title: '动力制动过晚或剩余速度过高导致硬着陆',
              body: '月面近乎真空无空气阻力，全靠发动机向上推力抵消 1.62 m/s² 月球重力并消耗下沉动能。若点火高度偏低或转入慢降的垂速目标过大，制动距离不足以把垂直速度降至安全门限。'
            };
          }
          const touchC = res.constraints.find(c => c.key === 'touch');
          if (touchC && !touchC.passed) {
            return {
              tone: 'warn',
              code: 'LANDING_TIMEOUT',
              title: '过早开始慢速下降，重力损耗耗尽时间/燃料',
              body: '在较高位置就提前减速并进入低速匀速下降，意味着发动机需要长时间悬停抵抗重力（即“重力损耗” g·Δt），既浪费燃料又容易在 90 s 时限前无法触地。适当延后主制动点火高度更省燃料。'
            };
          }
        }

        if (t === 'debris') {
          const safeC = res.constraints.find(c => c.key === 'safe');
          const dcaC = res.constraints.find(c => c.key === 'dca');
          const keepC = res.constraints.find(c => c.key === 'keep');
          if (safeC && !safeC.passed) {
            return {
              tone: 'danger',
              code: 'REENTRY_CRASH',
              title: '逆向制动过大导致卫星坠入 120 km 大气层',
              body: '规避碎片只需改变几米每秒的速度以错开到达交汇区的时间，过强的逆向减速会把对侧近地点拉低至再入阈值以下。'
            };
          }
          if (dcaC && !dcaC.passed) {
            return {
              tone: 'warn',
              code: 'DCA_TOO_CLOSE',
              title: '交会错开距离（DCA）不足，仍处于危险近距',
              body: '核心避撞原理是改变轨道周期 T = 2π√(a³/μ)，让卫星提前或推迟抵达两轨交点。切向脉冲越早施加（提前约半圈），速度微变累积出的沿迹相位差越大；当前脉冲量或方向不足以在交会时刻拉开足够间距。'
            };
          }
          if (keepC && !keepC.passed) {
            return {
              tone: 'warn',
              code: 'ALT_BAND_VIOLATION',
              title: '避撞脉冲过大，轨道高度飞出任务安全轨带',
              body: '切向加速会直接抬高对侧远地点（减速则压低对侧近地点）。规避时虽然拉开了与碎片的距离，但速度增量过大导致最高点或最低点越出了允许的高度走廊。应减小单次 Δv，依靠更早施加小脉冲来换取相位差。'
            };
          }
        }

        if (t === 'docking') {
          if (!res.reachedGate) {
            return {
              tone: 'warn',
              code: 'GATE_NOT_REACHED',
              title: '未能按时抵达 5 m 对接检查门限',
              body: '近距导引段或远程交会耗用了过多燃料/时间，飞船在抵达最终检查点前中止。可检查远程交会用时与推进剂余量是否合理。'
            };
          }
          if (res.withdrew) {
            return {
              tone: 'warn',
              code: 'DOCK_RETREAT',
              title: '5 m 检查触发撤离，飞船安全退回 30 m 停泊点',
              body: 'CW 交会最后阶段必须同时满足径向位置余差、轴线姿态角与轴向接触速度三项门限（或取消主动撤离指令），任一超标都会触发自动保护撤离以防止对接机构碰撞损伤。'
            };
          }
        }

        if (t === 'asteroid') {
          if (res.crashed) {
            return {
              tone: 'danger',
              code: 'ASTEROID_IMPACT',
              title: '横向偏移不足导致撞击小行星表面',
              body: '小行星局部近直线飞越中，垂直于来流方向的横向修正决定最小掠过距。当前横向修正未把轨迹推离半径加上安全净空之外，请向远离小行星中心的一侧增大横向修正。'
            };
          }
        }

        if (t === 'deorbit') {
          const hpC = res.constraints.find(c => c.key === 'hp');
          const entryC = res.constraints.find(c => c.key === 'entry');
          if ((hpC && !hpC.passed) || (entryC && !entryC.passed)) {
            const curHp = res.finalElements?.hp;
            return {
              tone: 'warn',
              code: 'DEORBIT_INSUFFICIENT',
              title: Number.isFinite(curHp) && curHp >= ATM_ALT_KM ? '近地点仍在 120 km 大气界以上' : '近地点已达标，但截止前尚未飞抵穿越点',
              body: Number.isFinite(curHp) && curHp >= ATM_ALT_KM
                ? '仅在顺行方向逆向减速才能降低对侧的近地点高度。若为椭圆轨道，在远地点（最高、最慢处）施加逆向制动对压低近地点的能量杠杆最大；请增大逆向 −T 制动量。'
                : '虽然理论椭圆的近地点已低于 120 km，但卫星在任务截止时刻前还没沿轨道滑行到 120 km 界面。继续加大逆向减速可让轨迹更陡地提前穿入大气层（或提前点火时刻）。'
            };
          }
        }

        if (t === 'transfer' && res.crashed) {
          return {
            tone: 'danger',
            code: 'TRANSFER_CRASH',
            title: '降轨或反向点火过猛，近地点跌入 120 km 大气层',
            body: '过大的逆向减速脉冲使对侧近地点高度低于再入界限，卫星进入稠密大气烧毁。请减小逆向减速幅度或确认脉冲方向符合升降轨需求。'
          };
        }

        if ((t === 'transfer' || t === 'plane') && res.finalElements && !res.finalElements.isElliptical) {
          return {
            tone: 'danger',
            code: 'ORBIT_ESCAPE',
            title: '加速过量使速度突破当地逃逸速率，轨道开放逃逸',
            body: '当前比机械能 ε ≥ 0（e ≥ 1），地球引力已无法束缚卫星返回闭合轨道。请大幅减小正向 ΔvT。'
          };
        }

        if (t === 'plane') {
          const angC = res.constraints.find(c => c.key === 'planeAngle');
          const hpC = res.constraints.find(c => c.key === 'hp');
          const haC = res.constraints.find(c => c.key === 'ha');
          if (angC && angC.passed && ((hpC && !hpC.passed) || (haC && !haC.passed))) {
            return {
              tone: 'warn',
              code: 'PLANE_ELLIPSE_COUPLE',
              title: '仅倾角达标但圆轨道被拉成椭圆（速度矢量未等模旋转）',
              body: '当仅施加法向脉冲 ΔvN 时，新速率变为 √(v² + ΔvN²) > v，多余的动能会直接抬高对侧远地点破坏圆轨！必须同步施加微小逆向切向分量 ΔvT = v·(cos Δi − 1)，让合速度矢量只旋转方向而不改变速率大小。'
            };
          }
        }

        // Priority 3: Target Tolerance Misses
        if (mode === 'lesson' && lessonStage === 1) {
          const ha = res.finalElements?.ha ?? 400;
          const rb0 = res.resolvedBurns && res.resolvedBurns[0];
          if (!rb0 || Math.abs(rb0.dvT || 0) < 0.05) {
            return {
              tone: 'info',
              code: 'LESSON_S1_INIT',
              title: '尚未施加升轨加速脉冲',
              body: '当前卫星维持在 400 km 圆轨道。沿着飞行方向（+T）加速会增加轨道总机械能，使卫星向外摆出更高的远地点。'
            };
          }
          if (ha < 590) {
            return {
              tone: 'warn',
              code: 'LESSON_S1_LOW',
              title: '轨道动能增量尚不足，远地点偏低',
              body: '增加沿飞行方向的加速量，可进一步增大半长轴 a，把对侧远地点抬高至目标范围。'
            };
          }
          if (ha > 610) {
            return {
              tone: 'warn',
              code: 'LESSON_S1_HIGH',
              title: '注入加速过大，远地点冲过目标高度',
              body: '正切向加速过高导致椭圆拉得太扁太高，请回调减小加速脉冲幅度。'
            };
          }
          return {
            tone: 'ok',
            code: 'LESSON_S1_OK',
            title: '原理解析已验证：第一脉冲成功抬升远地点',
            body: '正向速度增量增大了轨道半长轴，远地点精准落入目标高度带；注意原点火处（400 km 近地点）高度未变，因此仿真会展示卫星半圈后如何回落原点。'
          };
        }

        if (!res.passed) {
          if (t === 'transfer') {
            const rb0 = res.resolvedBurns?.[0];
            const goHigher = sc.targetAltKm > sc.initHa;
            const firstHalfOk = rb0 && Math.abs((goHigher ? rb0.postElements.ha : rb0.postElements.hp) - sc.targetAltKm) <= sc.tolKm;
            if (!firstHalfOk) {
              return {
                tone: 'warn',
                code: 'TRF_B1_MISS',
                title: `第一脉冲尚未把转移轨${goHigher ? '远' : '近'}地点送达目标高度`,
                body: `霍曼转移遵循“先改对侧、再圆化”：${goHigher ? '升轨须用正 +T 加速抬高远地点' : '降轨须用负 −T 减速压低近地点'}。应先调节 B1 使第一次点火后的${goHigher ? '远' : '近'}地点落入目标圆轨带，再调 B2。`
              };
            }
            return {
              tone: 'warn',
              code: 'TRF_B2_MISS',
              title: '第二脉冲（远/近地点圆化）能量未匹配目标圆轨速率',
              body: `到达转移椭圆的${goHigher ? '最高点（远地点）' : '最低点（近地点）'}后，需要${goHigher ? '再次沿 +T 加速以抬高对侧近地点' : '再次沿 −T 减速以压低对侧远地点'}，使当地速度恰好等于圆轨道速率 √(μ/r)。`
            };
          }
          if (t === 'plane') {
            return {
              tone: 'warn',
              code: 'PLANE_ANGLE_MISS',
              title: '轨道面法向角动量偏转不足或方向相反',
              body: '在轨道交点处，所需法向脉冲方向取决于交点类型（升交点或降交点）及目标倾角增减方向。若夹角缩小反而变大，说明法向符号选反；若夹角仍偏大，请调整 Δi 或法向 ΔvN 幅度。'
            };
          }
          if (t === 'lunar' || t === 'planet' || t === 'moon') {
            return {
              tone: 'warn',
              code: 'CAPTURE_ORBIT_MISS',
              title: '已被天体引力捕获，但近/远心点偏离目标环绕轨道',
              body: '近心点高度主要受 B1 途中修正（角动量微调）控制，而 B2 近心点逆向制动幅度决定被捕获椭圆的半长轴与远心点高度——制动越强，对侧远心点压得越低（圆化时令两者相等）。'
            };
          }
          if (t === 'freeReturn') {
            return {
              tone: 'warn',
              code: 'FREERETURN_CORRIDOR',
              title: '返航入界角偏离安全走廊',
              body: '入界角比 −6.5° 更负（过陡）会加大大气过载，比 −6.5° 更平（过浅）则可能引发大气弹跳。通过 0.001 m/s 级微调离地注入速度可以灵敏地调整绕月偏转后的再入倾角。'
            };
          }
          if (t === 'geo' || t === 'constellation') {
            return {
              tone: 'warn',
              code: 'PHASING_DRIFT_ERR',
              title: t === 'geo' ? '调相漂移角与目标经度存在偏差' : '调相释放周期未形成等角间隔星座',
              body: '由开普勒第三定律 T = 2π√(a³/μ) 可知，轨道越高周期越长（相对地球向西滞后），轨道越低周期越短（向东超前）。单圈累计的相位差乘以调相圈数即为总漂移角，可通过微调 ΔvT 或圈数精准匹配。'
            };
          }
          if (t === 'l1') {
            return {
              tone: 'warn',
              code: 'L1_DRIFT',
              title: '旋转系速度残差引起指数发散漂移',
              body: '日地 L1 点属于动力学鞍点（不稳定平衡点），任何微小速度误差和延迟点火都会沿不稳定流形指数放大。尽早沿着初始偏差的精确反方向抵消速度残差，才能把 30 天位置漂移压在门限内。'
            };
          }
          if (t === 'asteroid') {
            return {
              tone: 'warn',
              code: 'ASTEROID_TIMING_OR_ALT',
              title: '掠过高度或最近点拍摄时机存在偏差',
              body: '横向速度 ΔvY 会同时改变飞越轨迹的垂直高度以及最近点出现时刻（轨迹偏转后，连线垂足位置随之移动）。先调准最近点高度，再把拍摄偏移对齐新的预计最近点时刻。'
            };
          }
          if (t === 'landing') {
            return {
              tone: 'warn',
              code: 'LANDING_PRECISION',
              title: '落点偏差、水平速度或触地垂速尚未全部收敛',
              body: '点火高度决定垂直减速起点与总飞行时间，从而间接改变水平滑行距离；而水平制动与末段慢降速度则共同决定触地瞬间两向残余速度。'
            };
          }
          return {
            tone: 'warn',
            code: 'GENERIC_MISS',
            title: '部分硬性约束尚未进入容差范围',
            body: '请结合下方「因果关系」观察各项约束变化趋势，先调整影响主几何构型的脉冲，再精细微调。'
          };
        }

        // Priority 4: Passed Verification
        const passBodies = {
          transfer: '两脉冲霍曼转移能量匹配成功：第一脉冲改变半长轴并把对侧送到目标高度，第二脉冲在极值点把速度精准调至当地圆轨速率 √(μ/r)。',
          plane: '轨道交点处的法向与微弱逆向耦合脉冲使速度矢量实现了纯旋转，在偏转轨道角动量方向的同时保持了圆轨道速率不变。',
          deorbit: '逆向减速有效降低了轨道总能量并压低近地点至大气层内，卫星在任务时限前顺利向下切入 120 km 再入界面。',
          debris: '提前施加的小幅切向 Δv 改变了轨道周期，经过半圈至一圈积累出足够的沿迹相位差避开碎片，同时保持了轨带安全。',
          docking: '从低轨周期差追赶、CW 相对导引到 5 m 窗口对准与低速接触全部在容差内完成，实现安全软捕获与锁紧。',
          reentry: '离轨制动确立了恰当的再入走廊，既避免了浅角弹跳出界，又控制了动压过载与开伞前气动减速，最终平稳伞降触地。',
          lunar: '离地注入精确瞄准了近月走廊，且近月点逆向制动将月心双曲线比机械能降至负值，使探测器稳定进入环月圆轨。',
          freeReturn: '单次离地注入借月球引力弯折自然折返地球，并在 9 天内以安全入界角切入大气再入走廊。',
          landing: '动力减速起始高度与推力匹配合理，在低重力损耗下同时消除了垂直与水平残余速度并精准落入目标区。',
          planet: `途中修正利用长臂杠杆将双曲线近心点调入安全窗口，随后近心点捕获制动借助高速区奥伯特效应高效把比机械能压入负值环绕态。`,
          moon: `途中修正精准避开表面/环境威胁，近心点逆向捕获脉冲把双曲线能量消减至椭圆束缚轨道。`,
          geo: '通过改变半长轴与周期差实现受控经度漂移，并在回归同步高度时等量反向圆化锁定经度。',
          constellation: '利用调相椭圆与基准圆轨的周期差逐圈错开相位，完成全星座等角间隔部署。',
          l1: '及时抵消不稳定鞍点附近的微小速度扰动，抑制了三体动力学下的指数偏离。',
          asteroid: '横向修正控制了最小安全飞越高度，并将成像快门精确对齐几何最近点窗口。'
        };
        return {
          tone: 'ok',
          code: 'PRINCIPLE_VERIFIED',
          title: '原理验证通过：物理机制与约束完全自洽',
          body: passBodies[t] || '当前控制策略在轨道能量、角动量与时间演化上均满足任务物理约束。'
        };
      }

      // Keep the original plain text for exports. Only strip the grouping
      // parentheses directly following √, preserving all inner operations.
      function principleMathParts(text) {
        const parts = [];
        let start = 0;
        for (let i = 0; i < text.length; i++) {
          if (text[i] !== '√') continue;
          let end = i + 1;
          const grouped = text[end] === '(';
          if (grouped) {
            let depth = 1;
            while (++end < text.length) {
              if (text[end] === '(') depth++;
              if (text[end] === ')' && --depth === 0) break;
            }
            if (depth || end === i + 2) continue;
          } else if (!/[0-9A-Za-zα-ω]/.test(text[end] || '')) continue;
          if (i > start) parts.push({ text: text.slice(start, i) });
          parts.push({ root: true, text: grouped ? text.slice(i + 2, end) : text[end] });
          start = end + 1;
          i = end;
        }
        if (start < text.length) parts.push({ text: text.slice(start) });
        return parts;
      }

      // Geometry shared by the offline SVG and Mini Program Canvas. Distances
      // are exaggerated for readability. Keep the same scale on both axes.
      function buildPrincipleScene({ kind, variant, elliptic, circular, count = 4 }) {
        const items = [];
        const ink = '#f1f5f9', muted = '#b1bed0', blue = '#54d5ff', green = '#53ebbc';
        const gold = '#ffd166', red = '#ff8895', grid = '#58677e', dark = '#081422';
        const pi = Math.PI;
        const line = (points, color, dashed = false, width = 2) =>
          items.push({ type: 'line', points, color, dashed, width });
        const dot = (x, y, r, color) => items.push({ type: 'dot', x, y, r, color });
        const label = (x, y, text, color = ink, align = 'middle', size = 14) =>
          items.push({ type: 'label', x, y, text, color, align, size });
        function sample(fn, from = 0, to = 1, steps = 64) {
          return Array.from({ length: steps + 1 }, (_, i) => fn(from + (to - from) * i / steps));
        }
        function arc(x, y, a, b = a, from = 0, to = 2*pi) {
          return sample(t => [x + a*Math.cos(t), y + b*Math.sin(t)], from, to, 96);
        }
        // Left and right apsis radii measured from the focus, not the centre.
        function orbit(x, y, left, right, from, to) {
          return arc(x + (right-left)/2, y, (left+right)/2, Math.sqrt(left*right), from, to);
        }
        function curve(a, b, c, d) {
          return sample(t => a.map((v, i) =>
            v*(1-t)**3 + 3*b[i]*t*(1-t)**2 + 3*c[i]*t*t*(1-t) + d[i]*t**3));
        }
        function head([x0, y0], [x, y], color) {
          const angle = Math.atan2(y-y0, x-x0);
          const wing = t => [x-7*Math.cos(t), y-7*Math.sin(t)];
          line([wing(angle-.52), [x,y], wing(angle+.52)], color, false, 2.3);
        }
        function track(points, color, fraction = .5, dashed = false) {
          line(points, color, dashed, 2.3);
          const i = Math.max(1, Math.round(fraction*(points.length-1)));
          head(points[i-1], points[i], color);
        }
        const arrow = (x, y, u, v, color) => track([[x,y], [u,v]], color);
        function earth(x, y) {
          dot(x,y,15,'#80ceff');
          dot(x,y,14,'#2059ae');
          label(x,y,'地',ink,'middle',13);
        }
        function step(x, y, number, color = gold) {
          dot(x,y,9,color);
          label(x,y,String(number),dark,'middle',13);
        }
        function key(y, n, text, color = gold) {
          step(193,y,n,color);
          label(210,y,text,ink,'start');
        }
        function legend(y, color, text, dashed = false) {
          line([[184,y],[202,y]],color,dashed);
          label(210,y,text,color,'start');
        }
        function divider(x) {
          line([[x,16],[x,160]],grid,false,1);
        }

        if (kind === 'hohmann') {
          const down = variant === 'down', single = variant === 'stage1';
          const x = 88, y = 88, left = 35, right = 69;
          const initial = down ? orbit(x,y,elliptic ? 52 : right,right)
            : orbit(x,y,left,elliptic ? 51 : left);
          line(initial,muted,true,1.6);
          line(arc(x,y,down ? left : right),green,false,1.6);
          track(orbit(x,y,left,right,down ? 0 : pi,down ? -pi : 0),blue);
          if (single) track(orbit(x,y,left,right,0,-pi),blue);
          earth(x,y);
          step(x+(down ? right : -left),y,1);
          step(x+(down ? -left : right),y,2,single ? blue : gold);
          divider(173);
          legend(26,muted,elliptic ? '初始椭圆轨道' : '初始圆轨道',true);
          legend(53,blue,single ? '整圈椭圆' : '转移半圈');
          legend(80,green,single ? '目标高度' : '目标圆轨道');
          key(118,1,down ? '逆向减速' : '顺向加速');
          key(148,2,single ? '不点火，回落' : down ? '再减速圆化' : '再加速圆化',single ? blue : gold);
        } else if (kind === 'plane') {
          // Velocity space at the +X node. Project the new tip onto the old T axis.
          const sign = variant === 'up' ? -1 : 1;
          const y = sign < 0 ? 130 : 46, x = 24, speed = 132;
          const a = sign*.78, u = x+speed*Math.cos(a), v = y+speed*Math.sin(a);
          line(arc(x,y,speed,speed,0,a),grid,true,1.5);
          line(arc(x,y,36,36,0,a),muted,false,1.4);
          label(76,y+sign*20,'Δi');
          arrow(x,y,x+speed,y,muted);
          arrow(x,y,u,v,green);
          arrow(x+speed,y,u,v,gold);
          line([[x+speed,y],[u,y],[u,v]],blue,true,1.6);
          label((x+speed+u)/2,y-sign*15,'−T',blue);
          label(u-15,(y+v)/2,sign < 0 ? '+N' : '−N',blue);
          dot(x,y,3.5,ink);
          divider(173);
          label(245,24,sign < 0 ? '增大倾角' : '减小倾角',ink);
          legend(57,muted,'原速度');
          legend(83,green,'新速度');
          legend(109,gold,'速度变化');
          legend(135,blue,'两个分量',true);
          label(245,160,'新旧速度等长',ink,'middle',13);
        } else if (kind === 'deorbit') {
          const x = 88, y = 88, ra = 70, rp = 24, boundary = 39;
          line(orbit(x,y,variant === 'ellip' ? 52 : ra,ra),muted,true,1.6);
          line(arc(x,y,boundary),red,true,1.7);
          // r = a + c cos(E) with apogee on the right.
          const entry = -Math.acos((2*boundary-ra-rp)/(ra-rp));
          const inbound = orbit(x,y,rp,ra,0,entry);
          track(inbound,blue);
          line(orbit(x,y,rp,ra,entry,-pi),blue,true);
          earth(x,y);
          step(x+ra,y,1);
          step(...inbound[inbound.length-1],2,red);
          dot(x-rp,y,3.5,blue);
          divider(173);
          legend(25,muted,'初始轨道',true);
          legend(52,red,'120 km 界面',true);
          key(88,1,'逆向减速');
          key(118,2,'向下穿越',red);
          legend(152,blue,'理论延长线',true);
        } else if (kind === 'debris') {
          // Equal local speeds at right angles. The separation at closest
          // approach is perpendicular to the relative velocity.
          for (const x of [80,240]) {
            track([[x-62,91],[x+62,91]],blue,.98);
            track([[x,42],[x,136]],red,.99);
          }
          divider(160);
          label(80,20,'未调整');
          label(240,20,'提前调相后');
          dot(80,91,8,red);
          dot(80,91,4.5,blue);
          line([[274,91],[240,57]],gold,true,2);
          dot(274,91,5,blue);
          dot(240,57,5,red);
          label(208,50,'碎片',red);
          label(274,109,'卫星',blue);
          label(80,155,'同时到达交点',red);
          label(240,155,'最近时仍有间距',gold);
        } else if (kind === 'docking') {
          label(78,25,'从低轨追近',blue);
          label(236,25,'沿对接轴靠近',green);
          line([[16,82],[298,82]],grid,true);
          track(curve([15,133],[72,133],[66,82],[119,82]),blue);
          arrow(119,82,154,82,green);
          line([[154,82],[190,82]],green);
          arrow(190,82,220,82,green);
          line([[220,82],[250,82]],green);
          arrow(250,82,283,82,green);
          line([[288,62],[305,62],[305,102],[288,102],[288,62]],ink);
          label(292,46,'目标');
          for (const [x,text] of [[119,'400 m'],[190,'30 m'],[250,'5 m']]) {
            dot(x,82,4.5,gold);
            label(x,63,text,gold);
          }
          track(curve([250,90],[250,130],[190,130],[190,90]),red,1,true);
          label(220,142,'不合格退回 30 m',red);
          label(72,155,'相对位置示意',muted,'middle',13);
        } else if (kind === 'reentry') {
          line([[14,51],[306,51]],muted,true,1.5);
          label(17,34,'120 km',muted,'start');
          line([[14,148],[306,148]],muted);
          label(33,163,'地面',muted);
          track(curve([69,51],[142,70],[190,60],[213,17]),gold,.73,true);
          track(curve([69,51],[88,79],[96,116],[100,137]),red,.75,true);
          track(curve([69,51],[132,87],[219,102],[253,122]),blue,.52);
          arrow(253,122,253,147,green);
          dot(69,51,4,ink);
          label(262,24,'过浅可飞出',gold);
          label(51,111,'过陡',red);
          label(51,129,'过载大',red);
          label(199,78,'适中入界',blue);
          label(270,102,'低速开伞',green);
          dot(253,148,4,green);
        } else if (kind === 'lunar') {
          earth(42,103);
          line(arc(42,103,26),muted,true,1.5);
          dot(240,87,18,muted);
          label(240,87,'月',dark);
          track(arc(240,87,43,43,-pi/2,1.5*pi),green,.47);
          track(curve([42,129],[114,129],[144,44],[240,44]),blue);
          line(curve([240,44],[268,44],[292,51],[312,62]),muted,true);
          step(42,129,1);
          step(240,44,2);
          label(60,153,'加速出发',gold);
          label(240,16,'近月减速',gold);
          label(157,107,'奔月',blue);
          label(42,58,'地球');
          label(230,159,'进入环月圆轨',green);
        } else if (kind === 'freeReturn') {
          earth(52,88);
          line(arc(52,88,24),muted,true,1.5);
          dot(248,88,15,muted);
          label(248,88,'月',dark);
          // Rotating Earth–Moon frame, departing below Earth and crossing
          // the return branch near Earth. The lunar flyby is clockwise.
          track(curve([49,122],[118,128],[129,31],[227,39]),blue,.60);
          track(curve([227,39],[308,46],[308,130],[227,137]),blue,.5);
          track(curve([227,137],[128,145],[115,47],[52,64]),green,.51);
          step(49,122,1);
          step(287.75,88,2,blue);
          step(52,64,3,green);
          label(63,150,'近地出发',gold);
          label(233,18,'绕过月球背面',blue);
          label(66,34,'返回 120 km',green);
        } else if (kind === 'landing') {
          line([[15,152],[305,152]],muted);
          label(36,136,'月面',muted);
          line([[20,79],[295,79]],grid,true,1.5);
          track(curve([20,16],[57,20],[94,43],[133,79]),blue,.6);
          track(curve([133,79],[159,103],[171,111],[171,130]),gold,.55);
          arrow(171,130,171,151,green);
          dot(133,79,4.5,gold);
          dot(171,152,4,green);
          label(68,62,'自由下落',blue);
          label(218,60,'到指定高度点火',gold);
          label(241,101,'减慢下落和横移',gold);
          label(237,134,'竖直慢降',green);
        } else if (kind === 'capture') {
          const x = 97, y = 88, rp = 43;
          const ring = variant === 'ring', atm = variant === 'atm';
          dot(x,y,17,variant === 'weak' ? muted : '#db994d');
          if (ring || atm) line(arc(x,y,ring ? 31 : 25),red,true,1.8);
          track(orbit(x,y,circular ? rp : 78,rp,0,-2*pi),green,.48);
          // Hyperbola opening left, focus at the body, tangent at periapsis.
          const a = 126, b = Math.sqrt(rp*(2*a+rp));
          const start = Math.asinh(73/b);
          const approach = t => [x+rp-a*(Math.cosh(t)-1),y+b*Math.sinh(t)];
          track(sample(approach,start,0),blue,.45);
          line(sample(approach,0,-start),muted,true,1.6);
          step(...approach(start),1);
          step(x+rp,y,2);
          divider(173);
          key(23,1,'修正来向');
          key(54,2,'近心点减速');
          legend(88,green,circular ? '捕获圆轨' : '捕获椭圆轨');
          legend(115,muted,'不减速飞离',true);
          if (ring || atm) legend(146,red,ring ? '主环外缘' : '大气界面',true);
          else label(244,146,variant === 'weak' ? '弱引力 · 防撞' : '避开天体表面',gold);
        } else if (kind === 'phasing') {
          const east = variant === 'east', group = variant === 'constellation';
          const x = east ? 87 : 108, y = 88, radius = east ? 68 : 43;
          line(arc(x,y,radius),green,false,1.8);
          track(orbit(x,y,east ? 33 : 93,radius,0,-2*pi),blue,.47,true);
          earth(x,y);
          step(x+radius,y,1);
          divider(173);
          if (group) {
            label(243,21,'最终等间隔');
            line(arc(243,88,46),green);
            earth(243,88);
            for (let i = 0; i < count; i++) {
              const a = 2*pi*i/count;
              dot(243+46*Math.cos(a),88+46*Math.sin(a),4.5,gold);
            }
            label(243,157,count+' 星组网',gold);
            label(89,165,'同一切点分批释放',blue);
          } else {
            legend(25,green,'同步圆轨道');
            legend(53,blue,east ? '低调相轨道' : '高调相轨道',true);
            key(88,1,east ? '先减速' : '先加速');
            label(245,120,east ? '周期短，向东漂' : '周期长，向西漂',blue);
            label(245,149,'回原切点圆化',gold);
          }
        } else if (kind === 'l1') {
          // Local rotating frame, not a Sun–Earth distance scale.
          const x = 98, y = 89;
          line([[18,y],[169,y]],grid,true,1.4);
          arrow(x,y,166,y,muted);
          arrow(x,y,x,18,muted);
          label(130,19,'+Y',muted);
          label(154,109,'+X',muted);
          dot(x,y,3.5,gold);
          label(54,y-15,'L1',gold);
          line([[64,y-13],[93,y-2]],gold,false,1);
          track(arc(x,y,24,57),green,.65);
          track(curve([122,89],[123,129],[145,145],[177,154]),red,.86,true);
          divider(187);
          label(253,24,'局部放大');
          label(253,54,'+X 朝地球',muted);
          label(253,78,'+Y 沿公转',muted);
          label(253,115,'计划轨道',green);
          label(253,145,'未修正漂移',red);
        } else if (kind === 'asteroid') {
          const x = 187, y = 118, slope = -.22, start = 69, offset = 69;
          const height = u => offset+slope*(u-start);
          const foot = (x+slope*(y-offset+slope*start))/(1+slope*slope);
          const h = height(foot);
          line([[start,offset],[304,offset]],muted,true,1.6);
          track([[14,offset],[start,offset],[304,height(304)]],blue,1);
          arrow(start,offset,start,32,gold);
          dot(start,offset,4,gold);
          dot(x,y,16,muted);
          line(arc(x,y,34),red,true,1.5);
          line([[x,y],[foot,h]],gold,true,1.6);
          line([[foot+9,h+9*slope],[foot+9-9*slope,h+9+9*slope],[foot-9*slope,h+9]],gold,false,1.5);
          dot(foot,h,4,green);
          dot(x,offset,3.5,muted);
          label(65,17,'向 +Y 推',gold);
          label(173,21,'新最近点',green);
          label(261,55,'原航线',muted);
          label(87,107,'最近时连线垂直',gold);
          label(269,120,'安全界限',red);
          label(187,164,'小行星');
        }
        return { width: 320, height: 176, items };
      }

      function buildPrincipleGuide(sc, res, burns = [], opts = {}) {
        const mode = opts.mode || sc?.mode || 'practice';
        const lessonStage = opts.lessonStage || 2;
        const control = opts.control || 'basic';
        const difficulty = opts.difficulty || sc?.difficulty || 'easy';
        const isProMode = mode === 'practice' && control === 'pro';
        const t = sc ? sc.type : 'transfer';
        const diagnosis = diagnosePrinciple(sc, res, burns, { mode, lessonStage, control });

        const hardDiffNote = difficulty === 'hard'
          ? '当前为「挑战」难度：目标容差与燃料/时间裕度显著收紧，微小 Δv 或时刻偏差会更明显地体现为终端误差，建议结合微调与理论公式推演。'
          : null;

        let guide;

        if (mode === 'lesson') {
          const isS1 = lessonStage === 1;
          guide = {
            id: `lesson-s${lessonStage}`,
            scenarioType: 'transfer',
            title: isS1 ? '霍曼转移（1/2）：抬升远地点' : '霍曼转移（2/2）：远地点圆化轨道',
            subtitle: '引导课程 · 椭圆过渡轨的能量与几何关系',
            badge: `课程第 ${lessonStage} 步`,
            intuition: isS1
              ? '轨道上任意一点的切向加速，不会把整条轨道直接“抬高”，而是会改变轨道“正对面”那一点的高度。'
              : '一次加速只能得到椭圆轨道；要想稳在高处不掉回来，必须在最高最慢的远地点再次顺向加速，把近地点也“拽”上来。',
            mechanism: [
              '由活力公式 v² = μ(2/r − 1/a) 可知，在当前位置沿飞行方向（+T）增加速度，会增大半长轴 a 与总机械能。',
              '由于加速点本身仍在轨迹上，加速点成为新椭圆的近地点（最低点），而半圈后的正对面位置向外甩出成为新的远地点（最高点）。',
              isS1
                ? '本步刻意只做一次点火：请亲眼观察卫星经过最高点后，如何必然在半圈后落回原来的 400 km 起点。'
                : '当卫星滑行到远地点时速度最慢；此时顺向施加第二脉冲，把速率补齐到当地圆轨速率 √(μ/r)，近地点便随之抬升至与远地点等高。'
            ],
            diagram: {
              kind: 'hohmann',
              variant: isS1 ? 'stage1' : 'up',
              caption: isS1
                ? '在 1 处顺着飞行方向加速。到 2 处只碰到目标高度，若不再点火，卫星会沿蓝线回到低处。'
                : '在 1 处加速抬高对面的远地点。飞过半圈到 2 处，再顺向加速，把近地点也抬到同一高度。',
              tags: isS1 ? ['B1 (+T)', '近地点不变', '远地点升高'] : ['B1 (+T)', '转移半圈', 'B2 (+T) 圆化']
            },
            effects: [
              { control: 'B1 沿飞行方向增量 (+T)', increase: '对侧远地点升高、转移半周期变长；过大可能逃逸', decrease: '远地点升高幅度减小；为负值则变为降轨压低对侧' },
              ...(isS1 ? [] : [{ control: 'B2 远地点增量 (+T)', increase: '把原点（近地点）向上拉高；过大则会反超使远/近地点互换', decrease: '近地点偏低、轨道维持椭圆扁平状态' }])
            ],
            proNotes: [
              '本课程采用分步引导控制，帮助你先建立“每次切向点火只直接改对侧高度”的核心直觉。',
              ...(hardDiffNote ? [hardDiffNote] : [])
            ],
            prompts: isS1
              ? [
                  '想一想：在近地点顺向加速后，卫星在到达最高点（远地点）时，速度是比原来 400 km 圆轨更快还是更慢？',
                  '如果只加一次速、不做第二次点火，半圈之后卫星经过最高点会停留在高处，还是重新滑回 400 km？'
                ]
              : [
                  '为什么第二次圆化点火一定要选在“远地点”而不是半途其他位置？',
                  '若第二次加速不慎加得太大，原来固定的那一段高度会发生什么角色反转？'
                ],
            quiz: {
              id: 'lesson-hohmann-q',
              question: '猜一猜：如果只在近地点沿飞行方向加速一次、不在远地点二次点火，卫星到达最高点后会怎样？',
              options: [
                { id: 'stay', label: '停留在高圆轨', correct: false, explain: '仅靠一次加速形成的是椭圆轨道，最高点速率不足以维持高圆轨，卫星必然向下滑落。' },
                { id: 'return', label: '半圈后落回原近地点', correct: true, explain: '正确！闭合开普勒轨道总是经过每一次点火位置，因此不圆化就会每圈都回到原点火高度。' },
                { id: 'escape', label: '直接飞离地球逃逸', correct: false, explain: '温和的升轨增量远小于达到逃逸速度所需的增量（约 √2 倍圆轨速度），轨道依然闭合。' }
              ]
            },
            formulas: [
              { expr: 'v = √(μ · (2/r − 1/a))', desc: '活力公式：半长轴 a = (r_p + r_a)/2 越大，总能量越高' },
              { expr: 'v_circ = √(μ / r)', desc: '半径 r 处的圆轨道速率（需在 B2 后恰好匹配此值）' },
              { expr: 'T = 2π · √(a³ / μ)', desc: '转移椭圆周期：完整转移耗时约为转移椭圆周期的一半' }
            ]
          };
        } else if (t === 'transfer') {
          const goHigher = sc.targetAltKm > sc.initHa;
          const isEllip = Math.abs(sc.initHa - sc.initHp) > 5;
          guide = {
            id: `transfer-${goHigher ? 'up' : 'down'}-${isEllip ? 'ellip' : 'circ'}-${control}`,
            scenarioType: t,
            title: `霍曼转移：${goHigher ? '圆/椭圆升轨' : '圆/椭圆降轨'}原理`,
            subtitle: isEllip ? '初始为椭圆轨道 · 先选准高效率起点拱点' : '切向双脉冲能量阶梯转移',
            badge: goHigher ? '升轨转移' : '降轨转移',
            intuition: goHigher
              ? '升轨像“撑杆跳”：先顺向加速把对面甩到目标高度，等飞到最高点时再顺向补一脚把脚下轨道拉平。'
              : '降轨则完全镜像：先逆向踩一脚“刹车”让对面沉到目标低高度，到达最低点后再逆向刹车把高处拉下来圆化。',
            mechanism: [
              `在圆轨道上或椭圆轨道的近、远地点沿切向点火，径向速度仍为零。图中点火处的高度不变，对侧的高度发生变化。`,
              isEllip
                ? `本题初始是椭圆轨：由奥伯特效应，速度越快（近地点）时做正功越划算，速度越慢（远地点）时换向/降轨越易控制；${goHigher ? '升轨通常从低处的近地点出发更省燃料' : '降轨常利用远地点先行减速'}。`
                : '圆轨道各处速率相等，任意时刻点火后经过半个转移椭圆周期即可到达正对侧极值点完成第二次圆化。',
              `同一艘飞船完成相同任务时，总速度增量 Δv 越小，消耗的推进剂越少。`
            ],
            diagram: {
              kind: 'hohmann',
              variant: goHigher ? 'up' : 'down',
              elliptic: isEllip,
              caption: goHigher
                ? '在 1 处顺向加速，沿蓝线飞半圈。到最高点 2 时再加速，卫星就会沿绿色圆轨道飞行。'
                : '在 1 处逆向减速，沿蓝线飞半圈。到最低点 2 时再减速，把远地点也降到目标高度。',
              tags: goHigher ? ['B1 (+T)', '远地点圆化', 'B2 (+T)'] : ['B1 (−T)', '近地点圆化', 'B2 (−T)']
            },
            effects: [
              { control: 'B1 切向增量 ΔvT', increase: '正值抬高对侧高度（升轨方向）', decrease: '负值压低对侧高度（降轨方向）；过低会坠入 120 km 大气' },
              { control: 'B2 切向增量 ΔvT', increase: '在远地点正值用于抬高近地点完成升轨圆化', decrease: '在近地点负值用于压低远地点完成降轨圆化' }
            ],
            proNotes: isProMode
              ? [
                  '进阶模式开放 RTN 全三轴与定时点火：非切向（R 径向 / N 法向）分量会浪费推进剂并额外倾斜轨道面或旋转拱线。',
                  '若初始为椭圆轨，选择“近地点 / 远地点”触发可精确对齐拱线；用“立即”则以当前真近点角作为切点，未必处于最省能的拱点上。',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ]
              : [
                  '入门模式已把两脉冲分别锁定在最佳极值点并限制在纯切向 T 轴；右下角还提供“按第二次点火位置计算圆化量”辅助对照转移速度差。',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ],
            prompts: [
              goHigher
                ? '升轨的两次点火都是正向加速（+T），为什么不会因为两次加速而飞离地球？'
                : '为什么降轨时虽然最终要进到更低、更快旋转的低圆轨，两次点火却都必须“减速（−T）”？',
              '如果第一脉冲在非拱点（或把远地点打高过头）就去圆化，燃料和时间会发生什么变化？'
            ],
            quiz: {
              id: 'trf-quiz',
              question: '在把低圆轨转移到高圆轨并最终圆化的过程中，卫星最终的速度大小与初始低轨相比如何变化？',
              options: [
                { id: 'faster', label: '最终速率更快（因为加了两次速）', correct: false, explain: '这是最常见的轨道力学悖论！加速后卫星爬升时动能转化为重力势能，到达高圆轨后速率反而更慢。' },
                { id: 'slower', label: '最终速率更慢（势能增幅大于机械能增幅）', correct: true, explain: '正确！由 v = √(μ/r) 可知半径 r 越大圆轨速率越小；两次加速的能量绝大部分都用来克服地球引力爬升高度了。' },
                { id: 'same', label: '速率完全相同', correct: false, explain: '只有同一高度的圆轨速率才相同，高度越高圆轨速率越低。' }
              ]
            },
            formulas: [
              isEllip
                ? { expr: 'Δv₁ = √(μ(2/r₁ − 1/a_t)) − √(μ(2/r₁ − 1/a₀))', desc: '在初始椭圆的拱点改变速率，a₀ 是初始半长轴' }
                : { expr: 'Δv₁ = √(μ(2/r₁ − 1/a_t)) − √(μ/r₁)', desc: '第一脉冲：由初轨速率转为转移椭圆速率' },
              { expr: 'Δv₂ = √(μ/r₂) − √(μ(2/r₂ − 1/a_t))', desc: '第二脉冲：由转移轨极值速率补齐/减至目标圆轨速率' },
              { expr: 'a_t = (r₁ + r₂) / 2', desc: '霍曼转移椭圆半长轴' }
            ]
          };
        } else if (t === 'plane') {
          const incUp = sc.targetIncDeg > sc.initIncDeg;
          guide = {
            id: `plane-${incUp ? 'up' : 'down'}-${control}`,
            scenarioType: t,
            title: `轨道面调整：${incUp ? '增大倾角' : '减小倾角'}与保圆耦合`,
            subtitle: '改变角动量矢量方向 · 等模旋转速度矢量',
            badge: '轨道面机动',
            intuition: '改变倾角本质上是“把速度矢量原地掰偏一个角度 Δi”，只掰方向不改变长度，轨道才会保持原先的圆形高度。',
            mechanism: [
              '轨道面由角动量矢量 h = r × v 的方向唯一决定。要使新旧两轨道面瞬间衔接，点火点必须位于两平面的交线（升交点 AN 或降交点 DN）上。',
              '在交点处，若仅沿法向 N 施加 ΔvN，新速度矢量长度变为 √(v² + ΔvN²) > v，速度变大就会把原本的圆轨拉成远地点更高的椭圆！',
              '因此必须同时施加微小的逆向切向分量 ΔvT = v·(cos Δi − 1) < 0，让合速度三角形构成等腰三角形：速率 |v| 不变、方向偏转 Δi。'
            ],
            diagram: {
              kind: 'plane',
              variant: incUp ? 'up' : 'down',
              caption: `灰、绿箭头表示速度，黄箭头表示所需的速度变化。以相对目标面的${incUp ? '降交点' : '升交点'}为例，沿法向（${incUp ? '+' : '−'}N）转向，同时沿原速度反向（−T）减速。新旧速度等长，夹角就是倾角变化的大小。`,
              tags: ['交点 AN / DN', 'ΔvN 法向偏转', 'ΔvT 负向保圆']
            },
            effects: isProMode
              ? [
                  { control: '法向增量 ΔvN', increase: '朝 +N 偏转角动量平面（随交点类型决定倾角增减）', decrease: '朝 −N 偏转轨道平面' },
                  { control: '切向增量 ΔvT', increase: '补偿不足或正值加速会把对侧拉高成椭圆', decrease: '适量负值（v·(cos Δi − 1)）恰好抵消速率膨胀，保持圆轨' },
                  { control: '点火位置（AN / DN）', increase: '需与目标交点匹配，选错交点会把倾角往反方向拧偏', decrease: '在非交点改面无法完全消除平面夹角（产生升交点赤经偏移）' }
                ]
              : [
                  { control: '转面角度 Δi', increase: '正向增大轨道倾角（入门模式自动在对应交点同步计算 ΔvN 与保圆 ΔvT）', decrease: '负向减小轨道倾角' }
                ],
            proNotes: isProMode
              ? [
                  '进阶模式需手动搭配 ΔvN = v·sin(Δi) 与负值 ΔvT = v·(cos Δi − 1)；记得在相对升交点还是降交点检查法向正负号！',
                  '改面极其消耗燃料（改面 60° 的 Δv 几乎等于整个轨道速率本身），所以卫星往往先升到低速高轨改面再降回。',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ]
              : [
                  '入门模式已为你绑定“交点位置 + 法向/切向矢量保圆耦合”，你可以切到进阶模式观察对应的纯向量分解。',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ],
            prompts: [
              '为什么必须等卫星经过两平面的交点（AN 或 DN）才能用一次瞬时点火完成换面？在远离交点的地方打法向推力会怎样？',
              '哪怕你只想改变倾角、不想改变高度，为什么还必须往“反方向（−T）”稍微减一点速？'
            ],
            quiz: {
              id: 'plane-quiz',
              question: '如果在轨道交点只施加纯法向推力 ΔvN（令 ΔvT = 0），新轨道会变成什么样子？',
              options: [
                { id: 'circle', label: '保持同高度圆轨道，仅倾角改变', correct: false, explain: '垂直于原速度施加推力会增大总速率 √(v² + ΔvN²)，总机械能必定增加。' },
                { id: 'ellipse', label: '倾角改变的同时，被拉成更高远地点的椭圆轨', correct: true, explain: '正确！合成速率大于圆轨速率，点火点变为近地点，对侧远地点会明显升高。' },
                { id: 'drop', label: '轨道高度下降坠入大气', correct: false, explain: '速率增大只会抬高对侧高度，不会降低轨道。' }
              ]
            },
            formulas: [
              { expr: 'Δv = 2 · v · sin(|Δi| / 2)', desc: '等模纯转面所需的理论总速度增量' },
              { expr: 'ΔvN = v · sin(Δi)', desc: '法向速度分量（偏转轨道面）' },
              { expr: 'ΔvT = v · (cos(Δi) − 1) ≤ 0', desc: '逆向切向补偿分量（维持合速度大小 |v′| = |v|）' }
            ]
          };
        } else if (t === 'deorbit') {
          const isEllip = Math.abs(sc.initHa - sc.initHp) > 5;
          guide = {
            id: `deorbit-${isEllip ? 'ellip' : 'circ'}-${control}`,
            scenarioType: t,
            title: '受控离轨：降低近地点并按时再入',
            subtitle: '压低对侧近地点至 120 km 大气层界限以下',
            badge: '受控离轨',
            intuition: '在太空中“往下掉”靠的不是直接向下喷气，而是逆着飞行方向减速，削弱离心趋势让引力把对侧拽进大气层。',
            mechanism: [
              '逆向（−T）减速减少轨道机械能与半长轴 a；当点火位置仍保留为轨道远点时，对侧近地点半径 r_p = 2a − r_1 随之骤降。',
              isEllip
                ? '对于初始椭圆轨道，在远地点（最高、速率最慢处）施加逆向减速最省燃料——因为此处离地心最远，同样的切向减速能带来更大的角动量变化。'
                : '对于初始圆轨道，任何时刻逆向减速都会立即把当前位置变为远地点，半圈后在正对侧达到最低高度。',
              '离轨任务同时考核理论近地点（< 120 km）与“实际向下穿越 120 km 的时刻”：若近地点只刚好擦到 118 km，卫星必须走完近半圈才能切入界面；更充足的制动会让轨迹更陡、更快跨越界限。'
            ],
            diagram: {
              kind: 'deorbit',
              variant: isEllip ? 'ellip' : 'circ',
              caption: '在 1 处逆向减速。沿蓝线飞到 2 处时向下穿过 120 km 界面，必须赶在截止时间前。蓝色虚线表示忽略空气阻力时的后续轨迹。',
              tags: ['−T 逆向制动', '120 km 大气界', '限时向下穿越']
            },
            effects: [
              { control: '逆向制动量 (−T)', increase: '近地点压得更低，向下穿越 120 km 的时间大幅提前；但消耗更多燃料', decrease: '近地点偏高甚至仍留在 120 km 以上，或耗时太久错过截止时间' },
              ...(isProMode ? [{ control: '点火位置', increase: '椭圆轨选在远地点最省燃料；若延后点火则会缩短剩余滑行窗口', decrease: '圆轨上“立即”点火可留出最长滑行时间完成穿越' }] : [])
            ],
            proNotes: isProMode
              ? [
                  '进阶模式下你可以比较“立即”与“远地点”点火的燃耗差距，以及向径向 R 喷气为何反而容易擦着边飞、不如切向 −T 省燃料。',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ]
              : [
                  '入门模式已将制动固定在最省燃料的切向 −T（椭圆轨选在远地点），你只需权衡近地点深度、穿越时限与燃料预算。',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ],
            prompts: [
              '为什么想让卫星掉回地球，是向“正后方（−T）”刹车而不是向“正下方（地心方向 −R）”推？',
              '假设你的制动量正好把理论近地点降到 115 km，为什么有时候仍然会因为“超时未穿越”而失败？'
            ],
            quiz: {
              id: 'deorbit-quiz',
              question: '对于一条 350 × 800 km 的椭圆轨道，在哪里施加逆向制动把近地点降到 120 km 以下最省燃料？',
              options: [
                { id: 'perigee', label: '在 350 km 近地点', correct: false, explain: '近地点速率最快且此时就在 350 km，在这里减速率只能压低远地点，很难直接降低脚下的近地点。' },
                { id: 'apogee', label: '在 800 km 远地点', correct: true, explain: '正确！远地点速率最慢，且它的正对侧就是近地点——在此处轻轻刹车就能用最小的 Δv 把对侧近地点大幅拉低。' },
                { id: 'same', label: '轨道上任意一点耗时耗油都完全一样', correct: false, explain: '距离地心越远速率越慢，角动量杠杆（r_a）越长，因此远地点对改变近地点高度效率最高。' }
              ]
            },
            formulas: [
              { expr: 'Δv = √(μ(2/r_a − 2/(r_a + r_p,tgt))) − v_a', desc: '在远地点将近地点压低至目标半径 r_p,tgt 所需的逆向速度增量' },
              { expr: 'h_p = r_p − R_E < 120 km', desc: '进入大气层强阻力区的理论近地点门槛' }
            ]
          };
        } else if (t === 'debris') {
          guide = {
            id: `debris-${control}`,
            scenarioType: t,
            title: '空间碎片规避：微小周期差积累安全相位',
            subtitle: '早下手、小脉冲，用时间换取几十公里的交会距离',
            badge: 'DCA / TCA 避撞',
            intuition: '两条轨道可以交叉，只要卫星和碎片通过的时间错开，就有机会安全通过。',
            mechanism: [
              '在每个时刻比较卫星和碎片的位置。两者距离最小的时刻叫 TCA，此时的距离叫 DCA。它与两条轨迹的夹角也有关。',
              '由周期公式 T = 2π√(a³/μ)，微小的切向增量 ΔvT 会改变半长轴 a，进而在半圈至一圈的时间内持续累积时间/相位差：越早点火，所需的 Δv 越小！',
              '约束双刃剑：脉冲过小则最小交会距离 DCA 不足；脉冲过大虽能拉开间距，却会把对侧轨道高度推出任务允许的安全轨带（甚至坠入大气）。'
            ],
            diagram: {
              kind: 'debris',
              variant: 'phase',
              caption: '提前沿飞行方向加速或减速，让卫星和碎片错开到达交点的时间。右图定格在两者最近的一刻，黄线表示此时的间距。',
              tags: ['提前 ±T 调相', '最近距离 DCA', '保持在允许轨带内']
            },
            effects: [
              { control: '切向增量 ΔvT（+T 或 −T）', increase: '正向加速：当前半圈后周期变长滞后、对侧高度上升；过大会越出轨带上限', decrease: '负向减速：近半圈对侧高度下降先“抄近路”超前；过低会越出下限' },
              ...(isProMode ? [{ control: '点火时刻延迟', increase: '越临近碰撞才点火，留给相位差积累的时间越短，所需 Δv 暴增', decrease: '立即（t=0）点火拥有最长积累臂长，燃料与高度代价最小' }] : [])
            ],
            proNotes: isProMode
              ? [
                  '进阶模式可自由试验“何时点火”以及是否使用法向 N/径向 R 避撞——你会立刻发现同样 Δv 下切向 +T/−T 提前半圈拉开的 DCA 远大于径向或法向瞬时偏移！',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ]
              : [
                  '入门模式固定为“立即施加切向脉冲”，正值（+T）与负值（−T）都可以错峰避让，注意观察哪一侧在允许高度带内的安全裕度更大。',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ],
            prompts: [
              '为什么在轨道上施加 5 m/s 的速度变化，就能在半圈后拉开几十公里的距离？',
              '如果任务要求同时保持高度在一个窄带内，应该“早点用小 Δv”还是“临撞前用大 Δv”？'
            ],
            quiz: {
              id: 'debris-quiz',
              question: '在距离预计碰撞还有约半圈时，哪种 3 m/s 的微小脉冲最能有效拉开最小交会距离（DCA）？',
              options: [
                { id: 'radial', label: '径向（+R）向太空外侧推一把', correct: false, explain: '径向脉冲主要让轨道旋转一小角度并略微偏心，缺乏随时间持续累积的沿迹相位漂移。' },
                { id: 'normal', label: '法向（+N）向轨道面侧方推一把', correct: false, explain: '法向推力只在交会瞬间产生几个公里的振幅偏移，而且半圈后刚好回到原轨道交线处效果极差。' },
                { id: 'tangential', label: '切向（±T）提前改变半长轴与周期', correct: true, explain: '正确！切向脉冲改变周期，经过半圈把微小的周期差放大为几十公里的沿迹错峰距离。' }
              ]
            },
            formulas: [
              { expr: 'Δs ≈ −6π · (ΔvT / v) · r · N_rev', desc: '近圆轨道小脉冲，经过 N_rev 整圈后切向脉冲累积的沿迹相位位移近似值' },
              { expr: 'Δh_opp ≈ 4 · r · (ΔvT / v)', desc: '小切向增量引起的对侧拱点高度变化（制约轨带上限）' }
            ]
          };
        } else if (t === 'docking') {
          guide = {
            id: `docking-${control}`,
            scenarioType: t,
            title: '交会对接：低轨追赶与 CW 相对运动控制',
            subtitle: '高轨慢、低轨快 · 停泊检查与安全撤离决策',
            badge: 'RVD 交会对接',
            intuition: '在轨道上“追赶前车”不能直接往前加速——反而要留在更低的轨道上靠“低轨周期短”自然超车，再在近距按相对运动方程精准刹车停泊。',
            mechanism: [
              '调相追赶段：本船处于低于目标数百至千余米的圆轨道上，角速度 ω = √(μ/r³) 更大，因此每分钟都在自然缩短后方距离。',
              '远程交会段（CW 相对导引）：由希尔 / CW 线性相对运动方程（包含科里奥利力耦合），飞船并非走直线靠近，而是沿弧线精准抵达目标正后方 400 m 停泊点并把相对速度归零。',
              '近距停泊与放行（400 m → 30 m → 5 m）：5 m 最终检查点必须同时满足径向偏心误差、轴线姿态夹角与轴向接触速度限制，才能获得“软捕获 → 拉紧锁紧”许可；否则必须安全退回 30 m。'
            ],
            diagram: {
              kind: 'docking',
              variant: 'cw',
              caption: '以目标为参照，从左往右读。先在 400 米处刹到相对静止，再依次靠近到 30 米和 5 米。检查通过才对接，红色虚线表示撤回步骤。距离不按比例。',
              tags: ['低轨追赶', '400m / 30m / 5m 停泊', '偏心/夹角/接触速检查']
            },
            effects: [
              { control: '远程交会用时', increase: '放缓交会节奏，通常降低燃料消耗，但可能超出任务总时限', decrease: '快速切入 400 m 停泊点，但科里奥利耦合需要更大的制动 Δv' },
              { control: '末段接触速度', increase: '缩短 5 m 最后碰靠耗时，但超过上限会损坏对接机构或触发保护撤离', decrease: '柔顺接触，但低于下限（3 cm/s）时捕获环难以触发机械锁紧' },
              ...(isProMode ? [
                  { control: '径向修正 / 轴线角修正', increase: '需要抵消初始横向与姿态偏差，使 5 m 处落入容许圆域内', decrease: '未精准归零会导致 5 m 门限不放行而自动撤离' },
                  { control: '近距导引耗时（400→30 / 30→5 m）', increase: '平移更平稳省燃料', decrease: '平移过急会增大加减速推进剂消耗' }
                ] : [])
            ],
            proNotes: isProMode
              ? [
                  '进阶模式需亲自输入「径向修正」和「轴线角修正」来精准抵消题面给定的初始对准偏差，并掌控各停泊段推进剂消耗。',
                  '工作台支持勾选「停泊点暂停」：可在 400 m / 30 m / 5 m 停泊检查点暂停核对，模拟真实航天员手控放行或主动撤离决策。',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ]
              : [
                  '入门模式自动为你补偿了径向和轴线角初始偏差，重点练习远程交会用时、安全接触速度以及异常时的撤离判断。',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ],
            prompts: [
              '为什么在近距（几百米内）直接对着前方的空间站向前开火加速，飞船反而会“飘到上方并且往后落”？',
              '当飞船停在 5 m 门限处发现偏差或速度超标时，为什么工程上优先选择撤回到 30 m 而不是在 5 m 处强行大推力硬掰？'
            ],
            quiz: {
              id: 'docking-quiz',
              question: '飞船与目标空间站在同一轨道平面内，目标在前、飞船在后下方低轨，依靠自然运动轨迹飞船的相对位置会如何变化？',
              options: [
                { id: 'behind', label: '轨道更低速度慢，越落越远', correct: false, explain: '低轨道引力更强，维持圆轨需要更快的速度和更短的轨道周期。' },
                { id: 'catchup', label: '轨道更低周期短、速度更快，自然向前追赶目标', correct: true, explain: '正确！由开普勒定律 v = √(μ/r)，低轨不仅线速度更快而且周长更短，因此角速度明显超前。' },
                { id: 'fall', label: '在引力作用下直接往下掉', correct: false, explain: '低轨圆轨道处于向心力与离心力平衡态，不会自行坠落。' }
              ]
            },
            formulas: [
              { expr: 'Δω ≈ (3/2) · n · (Δr / r)', desc: '低轨高度差 Δr 带来的相对追赶角速度差（n = √(μ/r³)）' },
              { expr: 'ẍ − 2n·ẏ − 3n²·x = a_x', desc: 'CW 相对运动径向方程：径向与沿迹运动存在科里奥利耦合' },
              { expr: 'ÿ + 2n·ẋ = a_y', desc: 'CW 相对运动沿迹方程' }
            ]
          };
        } else if (t === 'reentry') {
          guide = {
            id: `reentry-${control}`,
            scenarioType: t,
            title: '飞船返回再入：再入走廊、峰值过载与伞降',
            subtitle: '指数大气阻力减速 · 过陡烧毁、过浅弹跳的窄走廊博弈',
            badge: '返回再入',
            intuition: '返回再入必须踩进“刚好能靠空气刹车停下来、又不会撞墙式瞬间过载”的窄走廊；降落伞则是不能提前硬拉的最后一道低速刹车。',
            mechanism: [
              '第一段（离轨制动）：减速幅度直接决定切入 120 km 大气界面时的再入角 γ。',
              '第二段（大气再入走廊）：大气密度 ρ = ρ₀·e^(−h/H) 随高度呈指数级急剧增厚，动压 q = ½ρv² 正比于密度与速度平方。制动过浅会导致高层阻力不足以耗能而再次“打水漂”弹出；制动过深（过陡）则会让高速飞船猛砸进低空稠密空气，峰值过载（g 值）爆表。',
              '第三段（主伞展开）：开伞高度高则环境空气稀薄、飞船尚未充分气动减速，容易超过开伞限速触发保护锁止；开伞太低虽速度够慢，但留给主伞展开与平稳减速的高度不足，触地会超速。'
            ],
            diagram: {
              kind: 'reentry',
              variant: 'corridor',
              caption: '三条路径从相同高度以不同角度进入大气。太浅可能重新飞出大气，太陡容易过载。沿蓝线充分减速，在高度和速度都合适时开伞。',
              tags: ['120 km 入界', '再入走廊（防弹跳/防过载）', '开伞安全速率窗口']
            },
            effects: [
              { control: '逆向制动量 (−T)', increase: '入界角变陡：消除弹跳风险且更快抵达低空，但峰值过载（g 值）升高', decrease: '入界角变浅：峰值过载更温和，但过弱会无法入界或发生大气弹跳出界' },
              { control: '开伞高度', increase: '留出更长的伞降减速段，但此时大气减速尚不充分、容易超速锁止', decrease: '让稠密大气多减一会儿速以降低开伞速度，但过低会来不及充气导致触地超速' },
              ...(isProMode ? [
                  { control: '制动前等待 / 大气与伞面参数', increase: '改变落区相位或放大模型空气密度/伞面阻力可实验不同减速曲线', decrease: '降低阻力或缩短充气时间可观察终端速度与热流变化' }
                ] : [])
            ],
            proNotes: isProMode
              ? [
                  '进阶模式额外开放「实验模式」可自定义大气标高、飞船迎风面积、主伞面积与充气时间（此时以标准模型作参考对比，不计分）。',
                  '开伞锁止保护一旦触发，本局后续不会二次开伞——这模拟真实返回舱开伞机构过载拉断后无法挽回的工程约束。',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ]
              : [
                  '入门模式使用标准地球大气指数模型与固定伞面参数，集中体会“离轨制动量”与“开伞高度”两个关键开关的协同。',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ],
            prompts: [
              '为什么不能一进入 120 km 大气层就提前把大降落伞打开慢慢飘下来？',
              '当“峰值过载超限”和“再入弹跳出界”像两堵墙一样夹在左右两侧时，你应该向哪边调离轨制动量？'
            ],
            quiz: {
              id: 'reentry-quiz',
              question: '如果再入返回时，在设定高度触发了“开伞超速锁止”导致无法开伞，下一步应该如何调整？',
              options: [
                { id: 'higher', label: '提高开伞高度，让降落伞早点介入减速', correct: false, explain: '高度越高飞船减速越少、空气越稀薄、当前速率反而更大，会更严重地超出开伞限速！' },
                { id: 'lower', label: '适度降低开伞高度，让飞船借助低空稠密大气继续减速', correct: true, explain: '正确！低空指数级增厚的空气会像无形刹车片一样把高速飞船先拉到亚音速以下，再安全开伞。' },
                { id: 'zero', label: '把离轨制动量调小到几乎不制动', correct: false, explain: '过小的制动会让飞船无法进入大气甚至弹跳回太空。' }
              ]
            },
            formulas: [
              { expr: 'ρ(h) = 1.225 · exp(−h / H_s)', desc: '指数大气模型：高度每下降标高 H_s，空气密度放大 e 倍' },
              { expr: 'a_drag = ½ · ρ · v² · (S_body + S_chute · f²) / m', desc: '气动减速加速度与过载（过载 = a_drag / g₀）' },
              { expr: 'q̇ ∝ √ρ · v³', desc: '驻点气动热流经验尺度（对速度的三次方极为敏感）' }
            ]
          };
        } else if (t === 'lunar') {
          guide = {
            id: `lunar-${control}`,
            scenarioType: t,
            title: '地月转移与近月捕获（限制性三体）',
            subtitle: '高精度的 TLI 奔月注入 + 近月点逆向减速入轨',
            badge: 'TLI 奔月捕获',
            intuition: '地月转移就像横跨 38 万公里的打靶：出发时毫厘级的速度误差会被三天多飞行放大成几百公里的近月高度差；到达月球旁时再反向刹车才能留下来。',
            mechanism: [
              'B1 奔月注入（TLI）：在近地轨道顺向（+T）加速，把远地点抬到月球轨道附近。出发速度会影响到达时刻，月球在这段时间也一直在运动。',
              '近月飞掠：当探测器飞入月球附近时，相对月球的运动几乎是一条绕月飞掠的双曲线——速度依然高于月球局部逃逸速率。',
              'B2 近月点捕获制动（LOI）：在首次抵达最接近月球的“近月点”时逆着飞船相对月球的速度减速（奥伯特效应效率最高），把月心比机械能压为负值并令远月点收敛至目标环月圆轨。'
            ],
            diagram: {
              kind: 'lunar',
              variant: 'capture',
              caption: `从 ${sc.initHp} km 近地轨道在 1 处加速，瞄准飞船抵达时月球所在的位置。在近月点 2 逆向减速，进入绿色环月圆轨。若不减速，就会沿右侧灰虚线飞走。`,
              tags: ['B1 毫米/秒级注入', '引力交会窗', 'B2 近月点捕获制动']
            },
            effects: [
              { control: isProMode ? 'B1 注入速度增量 (+T)' : '期望近月高度 / 反算 B1', increase: '抬高转移远地点并改变到达月球的相对相位与近月高度', decrease: '降低远地点；过小则根本够不到月球引力走廊，过大或过偏可能直接撞月' },
              { control: 'B2 近月点逆向制动 (−T)', increase: '减弱逆向刹车：被捕获后的远月点更高，或制动不足维持双曲线逃逸', decrease: '增强逆向刹车（更负）：把远月点不断拉低直到与近月点等高形成圆轨' }
            ],
            proNotes: isProMode
              ? [
                  '进阶模式开放 B1 的全三轴 RTN 与「注入前等待 delay」：推迟注入会错开出发时预设的地月几何相位，导致飞掠高度整体漂移。',
                  '若在未到达近月点或已撞月的情况下调 B2 是无效的——必须先用 B1 确保“安全到达近月点”。',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ]
              : [
                  '入门模式内置“期望近月高度 → 一键打靶反算 B1”与“近月点一键圆化”，让你先直观理解两阶段分工；再尝试微调 B1 看近月点有多灵敏。',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ],
            prompts: [
              '为什么只是几厘米每秒的 B1 速度误差，飞行 3 天后却能让近月点高度偏差上百公里？',
              '为什么抵达月球后若不踩刹车，月球这么大的引力还是抓不住探测器？'
            ],
            quiz: {
              id: 'lunar-quiz',
              question: '在奔月飞行末段探测器逼近月球，却不执行任何 B2 逆向制动，最终会发生什么？',
              options: [
                { id: 'capture', label: '被月球引力自动拉进绕月圆轨道', correct: false, explain: '保守引力场中没有耗散机制：从无穷远掉进引力井加速多少，冲出引力井时还会剩下多少速度。' },
                { id: 'flyby', label: '绕过近月点后沿双曲线甩出逃逸（除非直接撞月）', correct: true, explain: '正确！相对月球比机械能为正，必须在近月点靠火箭逆向消耗掉多余能量才能闭合为椭圆。' },
                { id: 'hover', label: '悬停在半空中拉格朗日点', correct: false, explain: '高能进近轨迹的速率远超平衡点条件。' }
              ]
            },
            formulas: [
              { expr: 'ε_M = v_rel² / 2 − μ_M / r_rel < 0', desc: '月心捕获判据：制动后月心比机械能必须为负' },
              { expr: 'v_circ,M = √(μ_M / (R_M + h))', desc: '环月圆轨道目标速率（决定 B2 圆化需减至的速率）' }
            ]
          };
        } else if (t === 'freeReturn') {
          guide = {
            id: `freeReturn-${control}`,
            scenarioType: t,
            title: '绕月自由返回：单次注入与引力弹弓折返',
            subtitle: '全程零中途修正 · 靠月球背面引力自然调头返回 120 km',
            badge: '阿波罗自由返回',
            intuition: '这是一条“发出去就会自己拐回来”的保险轨道：只要出发那一脚速度和时机极其精准，绕过月球背面后月球引力就会像弹弓一样把飞船刚好丢回地球大气层。',
            mechanism: [
              '单脉冲长程约束：起飞后发动机全程熄火，注入速度必须同时满足三件事——5 天内掠过月球安全窗（100–3000 km）、绕月后返航回地球、且在 9 天内以约 −6.5° 的窄角切入 120 km 界限。',
              '月球引力使飞船的月心速度转向。选择合适的飞越条件，飞船离开月球后就能沿返航轨迹进入地球大气。',
              '出发速度会影响近月高度和引力偏转角。即便顺利绕月，返航时仍要检查是否能以合适的角度进入大气。'
            ],
            diagram: {
              kind: 'freeReturn',
              variant: 'figure8',
              caption: '视角随地月连线转动，地球和月球附近已放大。只在 1 处加速，沿蓝线绕到月球背面的 2 处，随后沿绿线返回，在 3 处向下穿过地球 120 km 界面。',
              tags: ['单次注入', '月球背面引偏', '−6.5° 再入走廊']
            },
            effects: [
              { control: '地月注入 Δv', increase: '改变飞行时间与到达月球前方/后方的交会位置，从而灵敏偏转返航近地点与入界角', decrease: '向另一侧移动近月高度和返航倾角；过低可能撞月或够不到月球' },
              ...(isProMode ? [{ control: '注入前等待 delay', increase: '延迟出发导致地月相对相位角漂移，整个 8 字走廊随之偏移', decrease: '零等待对应初始校准好的参考地月相位' }] : [])
            ],
            proNotes: isProMode
              ? [
                  '进阶模式可探索「注入前等待」带来的相位敏感性：哪怕等待几十秒，也会因为地球圆轨旋转而使 8 字轨错位。',
                  '调参策略建议由粗到细：先以 0.01 m/s 步长找到能“返回 120 km”的区间，再用 0.001 m/s 微调入界角到 −6.5° 附近。',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ]
              : [
                  '自由返回工程上正是阿波罗登月飞船的生命保险：万一主发动机故障无法近月制动，飞船无需再次点火也能自行回到地球。',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ],
            prompts: [
              '自由返回任务在出发后“一滴燃料都不再烧”，飞船是怎么自己改变方向往地球飞回来的？',
              '为什么必须用 0.001 m/s（毫米每秒）级的精度去调节 3100 m/s 的离地注入速度？'
            ],
            quiz: {
              id: 'freereturn-quiz',
              question: '在阿波罗式“绕月自由返回”轨道中，如果返航入界角比标准 −6.5° 更浅（例如变成 −2°），会发生什么危险？',
              options: [
                { id: 'skip', label: '切入大气太浅，阻尼不够而“打水漂”弹回深空', correct: true, explain: '正确！入界角过浅会导致气动减速不足，无法一次性捕获进地面；反之过陡则会产生致命的过载和烧毁。' },
                { id: 'overload', label: '瞬间过载飙升烧毁', correct: false, explain: '过载飙升是入界角“过陡”（如 −12°）猛砸进低空稠密大气引起的。' },
                { id: 'moon', label: '在地面又飞回月球', correct: false, explain: '弹跳出界后仍留在高离心地球轨道中，很难直接再次精准交会月球。' }
              ]
            },
            formulas: [
              { expr: 'γ_entry = atan2(r · v, |r × v|)', desc: '120 km 界限处的飞行航迹角（入界角负值代表向下穿入）' },
              { expr: '100 km ≤ h_perilune ≤ 3000 km', desc: '安全无撞击且具备足够引偏能力的近月飞越窗口' }
            ]
          };
        } else if (t === 'landing') {
          guide = {
            id: `landing-${control}`,
            scenarioType: t,
            title: '月球软着陆：恒重力下的末段动力下降',
            subtitle: '避免“重力损耗”的悬停陷阱 · 同步消去垂直与水平速度',
            badge: 'LGC 动力着陆',
            intuition: '月面没有空气帮你托底，下落越久重力就会白白给你多加速越多——所以越晚在安全极限高度开启大推力精准“接住”自己，反而越省燃料！',
            mechanism: [
              '全程分三段：高空无动力自由加速下落 → 在设定「点火高度」开启主减速（同时在 10 s 内用水平制动消去横向速度）→ 降到设定「末段下降速度」后转为仅刚好抵消 1.62 m/s² 重力的匀速慢降直至触地。',
              '重力损耗原理：只要引擎还在空中燃烧抵消重力，每秒就白白消耗 1.62 m/s 的有效 Δv（称为重力损耗）。若「点火高度」设得过高，飞船很早就在高空慢速飘落，燃料会被耗尽导致半空熄火坠毁！',
              '水平距离耦合：自由下落时间越长，水平初速度带着着陆器往前滑行越远——因此改变点火高度也会联动改变最终的落点前后位置。'
            ],
            diagram: {
              kind: 'landing',
              variant: 'powered',
              caption: '从左上向右下看。点火前越落越快，点火后同时减小下落速度和横向速度。横移停止后，在月面上方留一小段竖直慢降。',
              tags: ['自由下降', '主制动（消垂直+水平速）', '短距慢降触地']
            },
            effects: [
              { control: '点火高度', increase: '提早开始减速：留出充足高度但显著增加慢降悬停的重力燃料损耗，且水平前飞距离变短（或随慢降时间变化）', decrease: '延迟点火更省燃料：但过低会来不及把下沉速度减到安全门限即撞毁' },
              { control: '末段下降速度', increase: '更早结束高能耗主制动并缩短总飞行时间，但触地垂速上限卡死不能超过安全限值', decrease: '触地更轻柔，但需要更长的主制动与慢降消耗更多燃料' },
              ...(isProMode ? [
                  { control: '向上推力加速度', increase: '重力损耗更小（刹车瞬间极短、接近“自杀式精准点火”最省燃料），要求点火高度更精确', decrease: '减速更平缓但净制动加速度 (a − 1.62) 变小，必须极早点火否则撞地' },
                  { control: '水平制动量', increase: '前 10 秒内快速刹停水平前进速度并缩短前冲落点', decrease: '触地时残留过大的水平侧滑速度会导致着陆器倾覆' }
                ] : [])
            ],
            proNotes: isProMode
              ? [
                  '进阶模式需自己设定「水平制动量」使触地水平速度 ≤ 1 m/s，同时可以调节「向上推力加速度」体验高推重比“晚点火急停”对节省推进剂的惊人效果。',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ]
              : [
                  '入门模式已为你匹配好向上推力和水平制动抵消量，集中探索“点火高度”与“末段下降速度”怎样刚好让主制动在月面上方几米处完成！',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ],
            prompts: [
              '为什么在距离月面很高处早早把速度减到 1 m/s 然后慢慢飘下去，燃料反而会比“多掉一会儿再猛刹车”更容易耗尽？',
              '如果你调整了「点火高度」，除了触地速度之外，着陆器在地面的前后落点位置为什么也会跟着改变？'
            ],
            quiz: {
              id: 'landing-quiz',
              question: '为了把宝贵的推进剂消耗降到最低，同时又安全软着陆，理想的主制动结束高度应该在哪里？',
              options: [
                { id: 'high', label: '在 300 m 高空早早刹停，再以 1 m/s 匀速慢慢飘下去', correct: false, explain: '1 m/s 匀速飘 300 m 需要足足 300 秒，期间抵抗月面重力就要白白烧掉近 500 m/s 等效 Δv！' },
                { id: 'justabove', label: '尽量贴近月面上方几米处刚好减速至安全垂速，几乎不留长距离匀速悬停', correct: true, explain: '正确！这就是航天器著名的“重力转弯/晚点火最短制动”原则——把重力损耗压到最低。' },
                { id: 'below', label: '等触地瞬间再点火', correct: false, explain: '主发动机需要一定的垂直减速距离，零高度点火无法抵消已积累的几十米每秒下落速度。' }
              ]
            },
            formulas: [
              { expr: 'Δv_loss = g_M · t_hover  (g_M = 1.62 m/s²)', desc: '重力损耗：在空中多悬停 1 秒就多浪费 1.62 m/s 的推进剂等效增量' },
              { expr: 'v² − v_sink² = 2 · (a_up − g_M) · Δh_brake', desc: '恒定净减速度下消耗掉下落动能所需的最小垂直制动高度' }
            ]
          };
        } else if (t === 'planet' || t === 'moon') {
          const b = sc.body;
          const hasRing = !!(b.ring && b.ring.opacity > 0.35 && sc.hazard?.kind === 'ring');
          const hasAtm = !hasRing && b.atmKm > 0;
          const isPhobos = b.id === 'phobos';
          const variant = hasRing ? 'ring' : hasAtm ? 'atm' : isPhobos ? 'weak' : 'airless';
          const hazardClause = hasRing
            ? `${b.short}拥有致密的宽阔主星环（外缘延伸至 ${Math.round(sc.hazard.alt)} km），近心点绝不可穿入环带。`
            : hasAtm
              ? `${b.short}存在高层大气（界限 ${sc.hazard.alt} km），轨迹穿入大气会导致气动烧毁，须始终保持在其上方。`
              : isPhobos
                ? `${b.short}（火卫一）引力极其微弱（逃逸速度仅几十 m/s），微小的速率差异就会直接决定被捕获还是永远飞离！`
                : `${b.short}表面真空无大气，安全底线即天体固体表面（高度 > 0 km）。`;
          guide = {
            id: `${t}-${b.id}-${sc.isCircular ? 'circ' : 'ellip'}-${control}`,
            scenarioType: t,
            title: `${b.name}（${b.en}）近心捕获原理`,
            subtitle: `${b.system} · μ=${b.mu} km³/s² · R=${b.radius} km · ${sc.isCircular ? '圆轨捕获' : '椭圆科学轨捕获'}`,
            badge: `${b.short}捕获`,
            intuition: `探测器携带多余的“双曲余速 v∞”高速冲向${b.short}：必须先远距离微调瞄准安全的近心高度，再在引力井最底部的近心点狠踩一脚逆向刹车，才能把双曲线锁进${b.short}怀抱。`,
            mechanism: [
              `途中修正（B1）：利用远距离的横向杠杆调整角动量 h = r × v，把近心距瞄准到目标高度。${hazardClause}`,
              `奥伯特效应与 B2 捕获制动：探测器滑落到${b.short}最近处（近心点）时速率达到巅峰 v_p = √(v∞² + 2μ/r_p)。因为单位质量的动能变化为 v · Δv + |Δv|²/2，在速度最高点施加逆向制动（−T），用同样多的燃料能抽走最多机械能，效率远高于在远处减速。`,
              sc.isCircular
                ? `本题要求进入环${b.short}圆轨道：B2 须一路把近心速度压低至当地圆轨速率 √(μ/r_p)，使对侧远心点恰好缩回与近心点同高。`
                : `本题要求进入大偏心椭圆科学轨道：B2 只需把比机械能压为负值并令远心点落入目标高度带即可，不需要消耗额外燃料强行压圆！`
            ],
            diagram: {
              kind: 'capture',
              variant,
              circular: sc.isCircular,
              caption: `从下方沿蓝线接近${b.short}。在 1 处调整方向，${hasRing ? '从主环外侧通过' : hasAtm ? '保持在大气界面外' : '避开表面'}。到最近的 2 处逆向减速，沿绿色${sc.isCircular ? '圆轨道' : '椭圆轨道'}绕行。`,
              tags: ['双曲线进近', 'B1 瞄准近心点', hasRing ? '避开主环带' : hasAtm ? '避开大气层' : '避开表面', 'B2 逆向捕获']
            },
            effects: [
              { control: isProMode ? 'B1 途中横向修正 (ΔvT)' : '期望近心高度 / 反算 B1', increase: '增大角动量，把进近近心点向外推高（避开撞击/大气/星环）', decrease: '拉低近心点，过低将触发天体碰撞或危险带' },
              { control: 'B2 近心点捕获制动 (−T)', increase: '逆向制动量不足：可能停留在比机械能 ≥ 0 的双曲线飞掠逃逸态，或远心点偏高', decrease: '增大逆向幅度（更负）：降低远心点；但过猛会把对侧远心点拉成新近心点并跌入危险区' },
              ...(isProMode ? [{ control: 'B1 修正前等待 / R 与 N 分量', increase: '越晚修正残余飞行臂越短，需要更大 Δv；非切向分量还会扭曲进近平面', decrease: '尽早（t=0）仅用横向 T 瞄准是最省燃料的方式' }] : [])
            ],
            proNotes: isProMode
              ? [
                  `进阶模式开放 B1 的延迟与全三轴调节：对比 ${b.short} 与其他天体（μ 跨越数个数量级），你会亲手体会到像${isPhobos ? '火卫一这样几乎没有引力的天体需要厘米/秒级精调' : b.mu > 5e6 ? '木星/土星这样巨行星的极深引力井需要几公里每秒量级的强力捕获制动' : '不同质量天体在奥伯特捕获效率上的巨大差异'}。`,
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ]
              : [
                  `入门模式提供“输入目标近心高度 → 反算 B1”和“计算捕获制动 B2”辅助功能，工作台顶部天体条可随时一键切换太阳系 24 颗天体对比引力井深度与危险带差异！`,
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ],
            prompts: [
              `同样要减速被${b.short}捕获，为什么不刚出场就立刻在远处把速度降下来，而要等掉进近心点速度最快的时候才点 B2？`,
              '如果 B2 逆向刹车一不小心踩过头了（远超出圆轨所需减速量），新轨道的对侧会发生什么危险？'
            ],
            quiz: {
              id: `cap-quiz-${b.id}`,
              question: hasRing
                ? `飞向${b.short}时，即使近心高度已高于天体固体表面，为什么仍然可能任务失败？`
                : hasAtm
                  ? `飞向${b.short}时，即使近心高度大于 0 km（没有撞到固体表面），为什么仍可能任务失败？`
                  : `探测器在${b.short}近心点执行 B2 逆向制动时，速度必须降到什么门槛以下才算“被引力捕获”？`,
              options: hasRing
                ? [
                    { id: 'ring', label: '近心点若低于行星主环带外缘，探测器会高速撞碎在环粒中', correct: true, explain: `正确！${b.short}的主环带向外延伸很远，B1 必须把近心高度瞄准在主环安全界限以上。` },
                    { id: 'sun', label: '会被太阳光吹走', correct: false, explain: '短时间近心捕获过程由主天体中心引力主导。' },
                    { id: 'spin', label: '天体自转太快无法靠近', correct: false, explain: '二体轨道捕获不受天体固体自转阻止，危险来自环粒撞击或逃逸能量。' }
                  ]
                : hasAtm
                  ? [
                      { id: 'atm', label: '近心高度若落入高层大气界限内，超高速气动加热会烧毁探测器', correct: true, explain: `正确！${b.short}拥有致密大气层，未装备再入热盾的轨道器必须全程飞在大气界限之上。` },
                      { id: 'moon', label: '会被大卫星撞击', correct: false, explain: '本模型采用目标天体中心二体模型，主要威胁是高层大气烧毁或双曲线逃逸。' },
                      { id: 'mag', label: '磁场会直接弹飞探测器', correct: false, explain: '引力轨道力学中决定能否留在环绕态的是机械能和大气安全界限。' }
                    ]
                  : [
                      { id: 'vesc', label: '当地双曲线逃逸速率 √(2μ/r_p) 以下', correct: true, explain: '正确！只要速度降到逃逸速率以下，比机械能 ε < 0，双曲线就会立刻闭合为椭圆环绕轨道（要成圆轨还需继续减到 √(μ/r_p)）。' },
                      { id: 'vcirc', label: '必须一下子减到 0 m/s 停在空中', correct: false, explain: '减到 0 探测器会失去离心支撑，直接垂直砸向表面！' },
                      { id: 'vinf', label: '只要减到等于进近余速 v∞ 即可', correct: false, explain: '进近速率 √(v∞² + 2μ/r_p) 已经包含了引力井加速的动能，必须剥离 v∞ 并压低于逃逸速率。' }
                    ]
            },
            formulas: [
              { expr: 'v_p = √(v∞² + 2μ / r_p)', desc: '双曲线飞抵近心点 r_p 时的巅峰速率（比无引力时大得多）' },
              { expr: 'v_esc = √(2μ / r_p)', desc: '近心点逃逸边界速率（B2 制动后速率必须严格小于此值）' },
              { expr: 'v_tgt = √(μ · (2/r_p − 1/a_tgt))', desc: '进入目标半长轴 a_tgt 捕获轨道所需的近心点目标速率' }
            ]
          };
        } else if (t === 'geo' || t === 'constellation') {
          const isGeo = t === 'geo';
          const east = isGeo ? sc.shift > 0 : false;
          guide = {
            id: `${t}-${east ? 'east' : 'west'}-${control}`,
            scenarioType: t,
            title: isGeo ? `地球同步定点：向${east ? '东' : '西'}经度漂移` : `星座部署：${sc.count} 星调相等间隔组网`,
            subtitle: isGeo ? '“低轨快向东追、高轨慢向西退”的共面调相原理' : '一次升入调相轨，每间隔数圈依次释放一颗卫星回原圆轨圆化',
            badge: isGeo ? 'GEO 经度漂移' : '多星调相组网',
            intuition: isGeo
              ? '要想在静止轨道上往东挪动位置，得先减速降入更低更快的轨道“跑得比地球自转快”；想往西挪，反而得加速升到更高的轨道“等地球转过去”！'
              : '所有卫星一开始挤在一起，只需让待部署卫星进入一条周期略长的“慢速等待椭圆轨”，每隔固定圈数放下一颗回主圆轨，就能像发牌一样把它们均匀撒满整圈。',
            mechanism: [
              '调相本质：在切点处施加切向脉冲 ΔvT，改变轨道半长轴 a，从而使调相轨周期 T_phase 与目标圆轨周期 T_0 产生精确差值 ΔT = T_phase − T_0。',
              isGeo
                ? `每绕调相椭圆飞行 1 圈，卫星相对地球自转的星下点经度就漂移 Δλ = −360° × (T_phase − T_0)/T_0：减速（−T）入低轨向东漂，加速（+T）入高轨向西漂。`
                : `首星留在原圆轨基准，其余 ${sc.count - 1} 颗星沿更高、周期更长的椭圆调相轨运行；每飞完设定圈数回到切点时放下一颗并反向脉冲圆化，相邻卫星间隔即等于期间累计的相位滞后角。`,
              '自动圆化闭环：经过整圈整数倍（漂移/释放圈数）回到原点火切点时，施加精确等量反向的 −ΔvT 脉冲即可恢复原先圆轨并彻底锁定新相位。'
            ],
            diagram: {
              kind: 'phasing',
              variant: isGeo ? (east ? 'east' : 'west') : 'constellation',
              ...(isGeo ? {} : { count: sc.count }),
              caption: isGeo
                ? `从 1 处${east ? '减速进入内侧椭圆，每圈用时更短，相对地面向东漂' : '加速进入外侧椭圆，每圈用时更长，相对地面向西漂'}。飞完整数圈回到同一切点，再${east ? '加' : '减'}速恢复圆轨道。`
                : '左图中，首星留在绿色圆轨道，其余卫星从 1 处加速进入蓝色虚线椭圆。每飞完规定的圈数，就在同一切点释放一颗并让它减速圆化，最终排成右图的等间隔队形。',
              tags: isGeo ? [east ? '−T 减速东漂' : '+T 加速西漂', '整数圈回切点', '自动反向圆化'] : ['+T 入高调相轨', '周期差滞后错位', '分批圆化入列']
            },
            effects: [
              { control: '切向变速 ΔvT', increase: isGeo ? '正向加速抬高周期（向西漂移更明显，或抵消东漂）' : '增大半长轴与单圈相位滞后角（每圈错开更多角度）', decrease: isGeo ? '负向减速缩短周期（向东漂移更明显）' : '减小单圈相位差，需要更多圈数才能完成分步间隔' },
              ...(isProMode ? [{ control: isGeo ? '漂移圈数' : '释放间隔（圈数）', increase: '每圈只需更小 ΔvT 更省燃料，但总漂移/部署耗时变长（留意任务截止与跟踪 1 圈要求）', decrease: '缩短任务耗时，但需要更大调相 ΔvT 才够一圈错开目标角度' }] : [])
            ],
            proNotes: isProMode
              ? [
                  `进阶模式可同时调控「${isGeo ? '漂移圈数' : '释放间隔圈数'}」与「ΔvT」：圈数越多，同一总角度分摊到每圈的 Δv 就越小，但总任务时间不能挤掉${isGeo ? '定点后跟踪 1 圈所需的 24 小时' : '全部卫星释放后的任务时限'}。`,
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ]
              : [
                  `入门模式已选定合适圈数，只需微调单向 ΔvT 精确控制每圈错开的相位角；注意${isGeo ? '东移与西移正负号相反' : '包含末星与首星之间首尾闭合间隔的均匀性'}。`,
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ],
            prompts: [
              isGeo
                ? '为什么同步卫星想往“东边（地球自转前方）”移动时，反而要先在切向踩刹车（−T）？'
                : '为什么部署 n 颗等间隔星座时，不仅要看第 1 颗到第 2 颗的间隔，还要检查最后一颗与第 1 颗之间的首尾闭合间隔？',
              '在省燃料与赶时间之间，“用更多调相圈数 + 更小 ΔvT”和“用少圈数 + 更大 ΔvT”各自适合什么场景？'
            ],
            quiz: {
              id: isGeo ? 'geo-quiz' : 'const-quiz',
              question: isGeo
                ? '地球同步静止卫星（与地球自转同速）想要从当前经度向“西边”移动 20°，第一步应该向什么方向点火？'
                : '如果在同一条圆轨道部署 4 颗等间隔卫星，只要前 3 颗释放时每次都向后滞后了 90°，第 4 颗与第 1 颗间隔是多少？',
              options: isGeo
                ? [
                    { id: 'pro', label: '沿飞行方向正向加速（+T），进入更高的慢速轨道', correct: true, explain: '正确！更高轨道的周期大于地球自转的恒星日，卫星跑得比地面慢，相对地面星下点就会持续向西倒退。' },
                    { id: 'retro', label: '逆向减速（−T），进入低轨', correct: false, explain: '低轨角速度比地球快，星下点会超前向东漂移。' },
                    { id: 'rad', label: '直接向地心方向推进', correct: false, explain: '纯径向脉冲不改变半长轴与轨道周期，漂移一圈后平均经度不变。' }
                  ]
                : [
                    { id: '90', label: '刚好也是 90°（构成 360° 均匀四等分）', correct: true, explain: '正确！总圆周是 360°，若前 3 个间隔都是精确的 90°，首尾闭合间隔自动也是 90°；但只要每次滞后略有误差（如 88°），第 4 段会积累全部误差变成 96°！' },
                    { id: '270', label: '270°', correct: false, explain: '3×90° 已占 270°，闭合剩余部分是 360° − 270° = 90°。' },
                    { id: '0', label: '0°（和第 1 颗重合）', correct: false, explain: '只有总滞后满 360° 才会与第 1 颗重合。' }
                  ]
            },
            formulas: [
              { expr: 'ΔT / T₀ ≈ (3 / 2) · (Δa / a₀) ≈ 3 · ΔvT / v₀', desc: '小切向 ΔvT 引起的轨道周期相对变化率（开普勒第三定律一阶展开）' },
              { expr: 'Δλ_loop = −360° · (T_phase − T₀) / T₀', desc: '每经过 1 个调相周期累计的星下点经度（或相位）漂移角' }
            ]
          };
        } else if (t === 'l1') {
          guide = {
            id: `l1-${control}`,
            scenarioType: t,
            title: '日地 L1 点轨道维持：鞍点动力学抑制发散',
            subtitle: '旋转系中的不稳定平衡区 · 尽早精确反抵速度扰动',
            badge: 'L1 轨道维持',
            intuition: '日地 L1 点就像把一颗弹珠放在马鞍正中央：沿着日地连线方向只要有一丁点儿偏离速度，引力与离心力失衡就会让偏离呈指数级越滚越大。',
            mechanism: [
              '平动点特性：在日地旋转系（X 指向地球、Y 沿地球公转方向）中，本题用平面周期轨道表示计划路径，偏差中可能包含随时间指数增长的分量。',
              '双分量协同：初始速度偏差同时包含 X 与 Y 分量（并且受旋转系科里奥利力 ±2n·v 相互耦合）。本题起点没有位置偏差，可以立即抵消初始速度偏差。若已经偏离，单靠消除速度偏差无法同时消除位置误差。',
              '时间代价：在指数发散系统中，等待哪怕几十小时再去修正，期间积累的位移误差不仅让修正效果大打折扣，30 天内的峰值位置偏差也会迅速突破容差上限。'
            ],
            diagram: {
              kind: 'l1',
              variant: 'saddle',
              caption: '在随地球公转的坐标系里看，飞船沿绿线绕 L1 运动。红虚线示意速度偏差可能引起的漂移。尽早抵消两个方向的速度偏差，可减少位置偏移。',
              tags: ['L1 不稳定鞍点', 'X/Y 旋转耦合', '尽早修正抑发散']
            },
            effects: [
              { control: 'X 向修正 / Y 向修正', increase: '沿 +X/+Y 补偿（应与题面给出的初始速度偏差符号相反以抵消扰动）', decrease: '沿 −X/−Y 补偿；单轴漏调或符号反了会成倍放大偏移' },
              ...(isProMode ? [{ control: '修正前等待 (h)', increase: '延迟修正让位置偏差在指数发散通道中提前成长，即使后续消掉速度也已留下巨大位置漂移', decrease: '0 小时立即修正能直接从源头掐断发散' }] : [])
            ],
            proNotes: isProMode
              ? [
                  '进阶模式开放「修正前等待（0–240 h）」：亲自把等待拉长再看 30 天位置偏差曲线，你会震撼于三体鞍点“失之毫厘、月后差之千里”的指数特性！',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ]
              : [
                  '入门模式固定立即（0 h）执行修正，只需分别把 X 和 Y 两个方向的速度偏差精准抵消，并观察科里奥利力如何耦合两个坐标轴。',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ],
            prompts: [
              '为什么在普通的低地球圆轨道上迟一分钟点火影响不大，但在日地 L1 点附近哪怕推迟几天修正偏差就会暴涨？',
              'X 方向的初始偏差抵消了，为什么 Y 方向的残差最终也会把探测器推向 X 方向偏离？'
            ],
            quiz: {
              id: 'l1-quiz',
              question: '航天器在日地 L1 点附近（如 DSCOVR）必须每隔几周就做一次微小轨控，根本原因是什么？',
              options: [
                { id: 'drag', label: '那里地球高层大气阻力很大', correct: false, explain: 'L1 距地球约 150 万公里，处于极高真空深空，不存在地球大气阻力。' },
                { id: 'saddle', label: 'L1 在动力学上是不稳定鞍点，微小扰动会呈指数级放大偏离', correct: true, explain: '正确！拉格朗日 L1/L2/L3 都是不稳定共线平动点，没有定期维持控制就会滑离标称周期轨。' },
                { id: 'moon', label: '为了躲避月球频繁碰撞', correct: false, explain: '月球轨道半径约 38 万公里，远不到 150 万公里的 L1 处。' }
              ]
            },
            formulas: [
              { expr: 'ẍ − 2n·ẏ − n²(1 + 2c)·x = 0', desc: 'L1 旋转系径向方程：存在正曲率项导致指数不稳定模式' },
              { expr: 'ÿ + 2n·ẋ − n²(1 − c)·y = 0', desc: 'L1 旋转系切向方程（与 X 轴通过科里奥利力 2n 耦合）' }
            ]
          };
        } else {
          // asteroid flyby
          guide = {
            id: `asteroid-${control}`,
            scenarioType: t,
            title: '小行星高速飞越：横向偏移与最近点快门时机',
            subtitle: '几何垂足移动规律 · 避撞净空与最佳成像窗口协同',
            badge: '深空飞越探测',
            intuition: '横向轻轻推一把不仅改变了“贴得多近”，同时还把整条直线航向掰偏了一个角度——所以“最近点发生的时间”也会跟着一起提前或推后！',
            mechanism: [
              '横向净空控制：小行星局部近直线飞越中（沿 +X 高速掠过），垂直于航向的横向修正 ΔvY 决定最终最小掠过距。注意初始坐标在 +Y 一侧，因此向 +Y 侧横推会增大飞越高度，向 −Y 推则会拉近（过近会触发撞击风险）。',
              '最近点时刻耦合（关键直觉！）：当速度矢量变成 (v_X, v_Y) 斜穿坐标系时，连线垂足（最近点 TCA）满足位置矢量与相对速度矢量正交 r · v = 0。所以改完 ΔvY 后，预计最近点时刻不再是默认的 T+1200 s！',
              '成像时机协同：先调准飞越高度，再读取轨道诊断或预测卡片给出的新“预计最近点”时刻，将拍摄偏移对齐到该时刻附近才能完成高分辨率抓拍。'
            ],
            diagram: {
              kind: 'asteroid',
              variant: 'flyby',
              caption: '从左向右飞。向上（+Y）推后，新航线向上偏。由星心向新航线作垂线，绿点就是新的最近点。按这个时刻拍照，红圈表示距表面 20 km 的安全界限。',
              tags: ['+Y 横推增高', '安全净空 ≥ 20 km', 'TCA 垂足时刻联动']
            },
            effects: [
              { control: '横向修正 ΔvY', increase: '正向（+Y）横推增大飞越高度，并使最近点出现时刻提前（需要把拍摄偏移往负方向调）', decrease: '负向（−Y）横推压低飞越高度（小心撞击或低于 20 km 安全线）' },
              { control: '拍摄偏移 (相对 T+1200s)', increase: '延后拍摄触发时刻', decrease: '提前拍摄触发时刻（以匹配上移偏转后的新最近点时刻）' },
              ...(isProMode ? [{ control: '修正前等待 delay', increase: '缩短从点火到最近点的横向飘移臂长，相同 ΔvY 产生的高度偏移减小', decrease: '0 s 立即修正拥有最长偏转臂，最省燃料' }] : [])
            ],
            proNotes: isProMode
              ? [
                  '进阶模式开放「修正前等待」：晚些才横推会缩小有效偏移距离（ΔY = v_Y · Δt_rem），你需要自行加大 ΔvY 或尽早执行。',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ]
              : [
                  '小技巧：每次调完横向修正 ΔvY 后，记得看一眼左侧/顶部预测给出的“预计最近点”新时刻，再把拍摄偏移（以 T+1200 s 为 0）匹配上去！',
                  ...(hardDiffNote ? [hardDiffNote] : [])
                ],
            prompts: [
              '小行星在原点 (0,0)，飞船从 (−600, +35) 出发向右飞。如果你向上（+Y）推了一把，为什么最接近小行星的时刻会比原先的 1200 秒提前？',
              '如果只调拍摄时刻、忘了先调横向修正，或者调反了横向推力方向，会出现什么后果？'
            ],
            quiz: {
              id: 'asteroid-quiz',
              question: '探测器以 0.5 km/s 沿 +X 飞越位于原点的天体，从 (−600, +35) km 出发。如果在早期施加一个正向（+Y）横向推力，最近点（TCA）的时刻会怎么变化？',
              options: [
                { id: 'early', label: '比原本通过 x=0 的时刻（1200 s）更早发生', correct: true, explain: '正确！轨迹斜向上偏转后，原点到直线轨迹的垂足落在 x < 0 的左侧区域，因此探测器会提前抵达几何最近点。' },
                { id: 'same', label: '永远固定在 1200 s（x=0 处）', correct: false, explain: '只有在纯水平飞行（v_Y = 0）时最近点才刚好在 x = 0 处。' },
                { id: 'late', label: '会推迟到 1200 s 之后', correct: false, explain: '只有向下（−Y）偏转穿过第一象限时，垂足才会落到 x > 0 的右侧（即推迟）。' }
              ]
            },
            formulas: [
              { expr: 'r(t_ca) · v_rel = 0  ⇒  t_ca = t_burn − (r_b · v) / |v|²', desc: '几何最近点条件：位置矢量与相对速度正交' },
              { expr: 'h_min = |r_b × v| / |v| − R_ast', desc: '最小掠过表面高度（受角动量与表面半径共同制约）' }
            ]
          };
        }

        guide.id = `${guide.id}-${diagnosis.code}`;
        guide.diagnosis = diagnosis;
        return guide;
      }

      // =========================================================================
      // 5. APPLICATION STATE & DOM REFERENCES
      // =========================================================================

      function formatTimeMMSS(sec,hours=false) {
        const s = Math.max(0, Math.round(sec));
        if(hours)return [Math.floor(s/3600), Math.floor(s/60)%60, s%60].map(n=>String(n).padStart(2,'0')).join(':');
        return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
      }

      // =========================================================================


module.exports = {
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
  buildPrincipleScene,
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
  principleMathParts,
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
};
