const wait = (ms=180) => new Promise(resolve => setTimeout(resolve, ms));
const clone = value => JSON.parse(JSON.stringify(value));
const initial = {
  coordinator:{id:'demo-koor-012',nama:'Dewi Lestari',email:'koordinator@jumantik.demo',nik:'3172014508900008',phone:'0812-3456-7890',region:'RW 012 · Kelurahan Warakas',kelurahan:'Warakas',kecamatan:'Tanjung Priok',kota:'Jakarta Utara',status:'Aktif',avatar:'DL'},
  cadres:[
    {id:'KDR-001',nik:'3172010101900001',name:'Rina Anggraini',rt:'RT 09',rw:'RW 012',status:'Aktif',activation:'Aktif',last:'Hari ini, 09.42',houses:186,positive:4,negative:182,activities:12,joined:'12 Feb 2024',phone:'0812-1111-2201'},
    {id:'KDR-002',nik:'3172010202910002',name:'Budi Santoso',rt:'RT 05',rw:'RW 012',status:'Aktif',activation:'Aktif',last:'Kemarin, 16.10',houses:75,positive:3,negative:72,activities:6,joined:'18 Mar 2024',phone:'0812-1111-2202'},
    {id:'KDR-003',nik:'3172010303920003',name:'Siti Rahmawati',rt:'RT 03',rw:'RW 012',status:'Aktif',activation:'Aktif',last:'2 hari lalu',houses:142,positive:2,negative:140,activities:10,joined:'04 Apr 2024',phone:'0812-1111-2203'},
    {id:'KDR-004',nik:'3172010404930004',name:'Agus Setiawan',rt:'RT 07',rw:'RW 012',status:'Tidak aktif',activation:'Aktif',last:'18 hari lalu',houses:34,positive:5,negative:29,activities:2,joined:'22 Mei 2024',phone:'0812-1111-2204'},
    {id:'KDR-005',nik:'3172010505940005',name:'Nur Aisyah',rt:'RT 02',rw:'RW 012',status:'Aktif',activation:'Aktif',last:'Hari ini, 08.15',houses:205,positive:1,negative:204,activities:14,joined:'01 Jun 2024',phone:'0812-1111-2205'},
    {id:'KDR-006',nik:'3172010606950006',name:'Hendra Wijaya',rt:'RT 11',rw:'RW 012',status:'Menunggu',activation:'Menunggu aktivasi',last:'Belum ada aktivitas',houses:0,positive:0,negative:0,activities:0,joined:'Hari ini',phone:'-'},
    {id:'KDR-007',nik:'3172010707960007',name:'Maya Puspita',rt:'RT 04',rw:'RW 012',status:'Aktif',activation:'Aktif',last:'3 hari lalu',houses:118,positive:2,negative:116,activities:8,joined:'14 Jul 2024',phone:'0812-1111-2207'},
    {id:'KDR-008',nik:'3172010808970008',name:'Tono Prasetyo',rt:'RT 08',rw:'RW 012',status:'Aktif',activation:'Aktif',last:'5 hari lalu',houses:96,positive:6,negative:90,activities:5,joined:'29 Agu 2024',phone:'0812-1111-2208'}
  ],
  activities:[
    {id:'ACT-1028',cadre:'Rina Anggraini',rt:'RT 09',date:'Hari ini · 09.42',houses:18,positive:1,negative:17,status:'Tercatat'},
    {id:'ACT-1027',cadre:'Nur Aisyah',rt:'RT 02',date:'Hari ini · 08.15',houses:22,positive:0,negative:22,status:'Tercatat'},
    {id:'ACT-1026',cadre:'Budi Santoso',rt:'RT 05',date:'Kemarin · 16.10',houses:14,positive:2,negative:12,status:'Perlu tindak lanjut'},
    {id:'ACT-1025',cadre:'Maya Puspita',rt:'RT 04',date:'29 Nov · 10.05',houses:16,positive:0,negative:16,status:'Tercatat'}
  ]
};
let state;
function load(){try{const saved=localStorage.getItem('jw_coordinator_demo_v1');state=saved?JSON.parse(saved):clone(initial)}catch{state=clone(initial)}return state}
function save(){localStorage.setItem('jw_coordinator_demo_v1',JSON.stringify(state))}
load();
export const mockAdapter={
 auth:{
  async login({email,password}){await wait(500);if(String(email).toLowerCase()!=='koordinator@jumantik.demo'||password!=='Jumantik123!')throw new Error('Email atau password demo tidak sesuai.');return {user:clone(state.coordinator),mode:'demo'}},
  async checkNik(nik){await wait(450);if(!/^\d{16}$/.test(String(nik||'')))throw new Error('NIK harus terdiri dari tepat 16 digit angka.');if(nik!=='3172010909980009')return {ok:false,message:'NIK tidak ditemukan pada daftar NIK yang didaftarkan Admin atau sudah pernah diaktivasi.'};return {ok:true,message:'NIK ditemukan pada daftar Admin untuk wilayah RW 012.'}},
  async activate(payload){await wait(450);if(payload.nik!=='3172010909980009')throw new Error('NIK tidak lagi memenuhi syarat aktivasi.');return {user:{...clone(state.coordinator),nama:payload.nama,nik:payload.nik,email:payload.email,phone:payload.hp,alamat:payload.alamat,region:state.coordinator.region},activated:true,mode:'mock'}},
   async completeActivation(){return {user:clone(state.coordinator),activated:true,mode:'mock'}},
 },
 async login({email,password}){await wait(500);if(email.toLowerCase()!=='koordinator@jumantik.demo'||password!=='Jumantik123!')throw new Error('Email atau password demo tidak sesuai.');return {user:clone(state.coordinator),mode:'demo'}},
 async activateInvitation({code,nik}){await wait(400);if(code.trim().toUpperCase()!=='JWK-2026-DEMO')throw new Error('Kode undangan tidak ditemukan atau tidak valid.');if(!/^\d{16}$/.test(nik))throw new Error('NIK harus terdiri dari 16 digit.');return {verified:true,message:'Undangan demo terverifikasi. Aktivasi akun produksi memerlukan validasi backend Admin.'}},
 async getDashboard(){await wait();const c=state.cadres;return {total:c.length,active:c.filter(x=>x.status==='Aktif').length,pending:c.filter(x=>x.activation!=='Aktif').length,inactive:c.filter(x=>x.status==='Tidak aktif').length,activities:c.reduce((n,x)=>n+x.activities,0),houses:c.reduce((n,x)=>n+x.houses,0),positive:c.reduce((n,x)=>n+x.positive,0),reports:state.activities.length,tasks:3,weekly:[{label:'Sen',houses:25,reports:3},{label:'Sel',houses:34,reports:4},{label:'Rab',houses:29,reports:3},{label:'Kam',houses:41,reports:5},{label:'Jum',houses:38,reports:4},{label:'Sab',houses:21,reports:2},{label:'Min',houses:12,reports:1}]};},
 async listCadres({query='',status='Semua'}={}){await wait();let rows=state.cadres;if(status!=='Semua')rows=rows.filter(x=>status==='Menunggu aktivasi'?x.activation==='Menunggu aktivasi':x.status===status);if(query){const q=query.toLowerCase();rows=rows.filter(x=>[x.name,x.nik,x.rt,x.id].some(v=>String(v).toLowerCase().includes(q)))}return clone(rows)},
 async getCadre(id){await wait();const row=state.cadres.find(x=>x.id===id);if(!row)throw new Error('Data kader tidak ditemukan.');return clone(row)},
 async registerCadre({nik}){await wait(350);if(!/^\d{16}$/.test(nik))throw new Error('NIK harus tepat 16 digit.');if(/^0+$/.test(nik))throw new Error('NIK tidak valid.');if(state.cadres.some(x=>x.nik===nik))throw new Error('NIK sudah terdaftar pada wilayah ini.');const row={id:'KDR-'+String(Date.now()).slice(-5),nik,name:'Menunggu aktivasi kader',rt:'Belum ditetapkan',rw:'RW 012',status:'Menunggu',activation:'Menunggu aktivasi',last:'Belum ada aktivitas',houses:0,positive:0,negative:0,activities:0,joined:new Date().toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'}),phone:'-'};state.cadres.unshift(row);save();return clone(row)},
 async getActivities(){await wait();return clone(state.activities)},
 async getPerformance(){await wait();const c=state.cadres.filter(x=>x.activation==='Aktif');return {dari:'1 Des',sampai:'7 Des',ringkasan:{kunjungan:c.reduce((n,x)=>n+x.activities,0),positif:c.reduce((n,x)=>n+x.positive,0),abj:94,tertunda:2,rata_kelengkapan:88},kader:c.map(x=>({nama:x.name,rw:'012',rt:x.rt.replace('RT ',''),kunjungan:x.houses,hari_lapor:x.activities,status:x.status,skor:Math.min(100,40+x.activities*4)}))}},
 async getChats(){await wait();return state.cadres.filter(x=>x.status==='Aktif').slice(0,4).map((x,i)=>({id:x.id,name:x.name,last:i===0?'Baik Bu, besok saya lanjutkan RT 09':'Mulai percakapan',time:i===0?new Date().toISOString():null,unread:i===0?2:0}))},
 async getChatMessages(id){await wait();state.chat=state.chat||{};return clone(state.chat[id]||[{mine:false,text:'Selamat pagi Bu, laporan RT 09 sudah masuk.',time:new Date().toISOString()},{mine:true,text:'Terima kasih. Tolong lanjutkan pemeriksaan besok.',time:new Date().toISOString()}])},
 async sendChatMessage(id,text){await wait(150);state.chat=state.chat||{};const cur=state.chat[id]||[];cur.push({mine:true,text,time:new Date().toISOString()});state.chat[id]=cur;return true},
 async getProfile(){await wait();return clone(state.coordinator)},
 async updateProfile(payload){await wait(300);state.coordinator={...state.coordinator,...payload};save();return clone(state.coordinator)},
 async logout(){await wait(100);return true}
};
