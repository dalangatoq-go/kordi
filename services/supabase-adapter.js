import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.120.0';

const URL = 'https://wkldfxdehvqkxoyvwuzp.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_dYT4fb39aZTiJQ1dC1IuPw_v6yfAluz';
let pendingActivation = null;
const PENDING_KEY = 'jw_coordinator_pending_activation_v1';
function readPendingActivation() {
  if (pendingActivation) return pendingActivation;
  try { const saved = JSON.parse(localStorage.getItem(PENDING_KEY) || 'null'); pendingActivation = saved && saved.expiresAt > Date.now() ? saved.payload : null; if (!pendingActivation) localStorage.removeItem(PENDING_KEY); } catch { pendingActivation = null; }
  return pendingActivation;
}
function savePendingActivation(value) {
  pendingActivation = value;
  try { localStorage.setItem(PENDING_KEY, JSON.stringify({ payload: value, expiresAt: Date.now() + 30 * 60 * 1000 })); } catch {}
}
function clearPendingActivation() {
  pendingActivation = null;
  try { localStorage.removeItem(PENDING_KEY); } catch {}
}
const supabase = createClient(URL, PUBLISHABLE_KEY, {
  auth: {
    storageKey: 'jw_coordinator_supabase_auth',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce'
  },
  global: { headers: { 'X-Client-Info': 'jumantik-coordinator-pwa/1.0.0' } }
});

const rpc = async (name, args = {}) => {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(normalizeError(error));
  return data;
};
function normalizeError(error) {
  const msg = error?.message || 'Permintaan ke server gagal.';
  if (/Invalid login credentials|invalid_credentials/i.test(msg)) return 'Email atau password tidak sesuai.';
  if (/JWT expired|session.*expired/i.test(msg)) return 'Sesi telah berakhir. Silakan masuk kembali.';
  if (/NIK sudah terdaftar/i.test(msg)) return 'NIK sudah terdaftar.';
  if (/rate limit|over_email_send_rate_limit|too many/i.test(msg)) return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.';
  if (/already registered|already been registered/i.test(msg)) return 'Email ini sudah terdaftar. Gunakan email lain atau masuk.';
  if (/Tidak berwenang|permission denied/i.test(msg)) return 'Akses ditolak. Pastikan akun dan wilayah Anda aktif.';
  return msg;
}

const asArray = value => Array.isArray(value) ? value : [];
const maskedNik = value => String(value || '');
const stamp = value => {
  if (!value) return 'Belum ada aktivitas';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(d);
};
function regionText(value) {
  if (!value) return 'Wilayah belum tersedia';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.join(' · ');
  const parts = [];
  if (value.kelurahan) parts.push(value.kelurahan);
  if (value.rw_dari !== undefined) parts.push(`RW ${String(value.rw_dari).padStart(3, '0')}–${String(value.rw_sampai ?? value.rw_dari).padStart(3, '0')}`);
  if (value.kecamatan) parts.push(value.kecamatan);
  if (value.kota) parts.push(value.kota);
  return parts.join(' · ') || JSON.stringify(value);
}
function publicProfilePhoto(value) { return value ? (String(value).startsWith('http') ? value : supabase.storage.from('foto-profil').getPublicUrl(value).data.publicUrl) : null; }
function mapProfile(p) {
  const w = p?.wilayah || {};
  return {
    id: p?.profile_id || p?.id || '',
    coordinatorId: p?.id || '',
    nama: p?.nama || 'Koordinator',
    nik: p?.nik || '',
    email: p?.email || '',
    phone: p?.telepon || p?.hp || '',
    foto: publicProfilePhoto(p?.foto_url),
    alamat: p?.alamat || '',
    status: p?.status || 'Tidak diketahui',
    region: regionText(w),
    kelurahan: w.kelurahan || w.nama_kelurahan || '',
    kecamatan: w.kecamatan || '',
    kota: w.kota || '',
    wilayah: w,
    jumlah: p?.jumlah || {}
  };
}
function mapCadre(row) {
  const pending = row?.tipe === 'pendaftaran';
  return {
    id: pending ? `pending:${row.id}` : String(row.id),
    name: pending ? 'Menunggu aktivasi kader' : (row.nama || 'Nama belum tersedia'),
    nik: maskedNik(row.nik),
    rt: pending ? 'Belum ditetapkan' : `RT ${String(row.rt ?? '-').padStart(2, '0')}`,
    rw: pending ? '-' : `RW ${String(row.rw ?? '-').padStart(3, '0')}`,
    status: pending ? 'Menunggu' : (row.status || 'Aktif'),
    activation: pending ? 'Menunggu aktivasi' : 'Aktif',
    last: pending ? 'Belum aktivasi' : stamp(row.terakhir_masuk_at || row.laporan_terakhir),
    houses: Number(row.kunjungan_minggu || 0),
    positive: 0,
    negative: 0,
    activities: Number(row.kunjungan_minggu || 0),
    joined: stamp(row.dibuat_at),
    phone: row.hp || '-',
    type: pending ? 'pendaftaran' : 'kader'
  };
}
function flattenTasks(data) {
  const groups = [
    ['tindak_lanjut', 'Perlu tindak lanjut'], ['demam', 'Pemantauan demam'],
    ['kasus', 'Laporan kasus'], ['kendala', 'Kendala lapangan'], ['titik_umum', 'Laporan umum']
  ];
  const rows = [];
  for (const [key, label] of groups) {
    for (const item of asArray(data?.[key])) {
      rows.push({
        id: String(item.id || `${key}-${rows.length}`),
        cadre: item.kader || 'Kader',
        rt: `RT ${String(item.rt ?? '-').padStart(2, '0')} · RW ${String(item.rw ?? '-').padStart(3, '0')}`,
        date: item.tanggal || 'Tanggal tidak tersedia',
        houses: Number(item.kunjungan || 0),
        positive: Number(item.jml_positif || 0),
        status: key === 'tindak_lanjut' ? 'Perlu tindak lanjut' : label,
        summary: key === 'tindak_lanjut'
          ? `${item.nama || 'Rumah positif'} · ${item.alamat || 'Alamat tidak tersedia'} · ${Number(item.jml_positif || 0)} temuan · ${Number(item.hari_tertunda || 0)} hari belum ditindaklanjuti`
          : key === 'demam'
            ? `${item.nama || 'Warga'} · ${item.alamat || 'Alamat tidak tersedia'} · pemantauan demam`
            : key === 'kasus'
              ? `Dugaan kasus · ${item.jml || 'Jumlah belum dicantumkan'} warga · ${item.tanggal || ''}`
              : key === 'kendala'
                ? `Kendala: ${Array.isArray(item.jenis) ? item.jenis.join(', ') : (item.jenis || 'Perlu ditinjau')} ${item.catatan || ''}`
                : `Genangan: ${item.genang ?? '—'} · Hasil jentik: ${item.jentik ?? '—'}`,
        kind: key,
        detail: item
      });
    }
  }
  return rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

async function currentProfile() {
  const p = await rpc('koor_saya');
  if (!p || !p.profile_id) throw new Error('Akun ini belum terdaftar sebagai koordinator aktif.');
  return mapProfile(p);
}
async function getTasks() { return rpc('koor_tugas'); }
async function getPerformance(period = 'bulan_ini') { return rpc('koor_kinerja', { p_periode: period }); }

/* ---------- Pembantu feed ---------- */
const FEED_COLS = 'id,author_id,content,media_urls,created_at,edited_at,feed_reactions(user_id),feed_comments(count),feed_shares(count)';
async function sessionUid() {
  const { data } = await supabase.auth.getSession();
  return data?.session?.user?.id || null;
}
async function feedMap(rows) {
  const me = await sessionUid();
  const paths = [...new Set(rows.flatMap(r => asArray(r.media_urls)).filter(Boolean))];
  const signed = {};
  if (paths.length) {
    const { data, error } = await supabase.storage.from('feed-media').createSignedUrls(paths, 86400);
    if (error) console.warn('Foto feed tidak dapat ditandatangani:', error.message);
    for (const item of asArray(data)) if (item?.signedUrl) signed[item.path] = item.signedUrl;
  }
  return rows.map(r => {
    const reactions = asArray(r.feed_reactions);
    return {
      id: r.id, author: r.author_id, content: r.content || '',
      created: new Date(r.created_at).getTime(), edited: !!r.edited_at,
      media: asArray(r.media_urls).map(p => signed[p]).filter(Boolean),
      reacts: reactions.length, reacted: reactions.some(x => x.user_id === me),
      comments: Number(r.feed_comments?.[0]?.count || 0), shares: Number(r.feed_shares?.[0]?.count || 0)
    };
  });
}

export const supabaseAdapter = {
  auth: {
    async checkNik(nik) {
      const value = String(nik || '').trim();
      if (!/^\d{16}$/.test(value)) throw new Error('NIK harus terdiri dari tepat 16 digit angka.');
      const eligible = await rpc('koordinator_cek_nik', { p_nik: value });
      return { ok: !!eligible?.ok, message: eligible?.message || (eligible?.ok ? 'NIK terdaftar.' : 'NIK tidak terdaftar atau sudah diaktivasi.') };
    },
    async login({ email, password }) {
      const identity = String(email || '').trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(identity)) throw new Error('Masukkan email yang digunakan saat aktivasi.');
      const { data, error } = await supabase.auth.signInWithPassword({ email: identity, password });
      if (error || !data?.session) throw new Error(normalizeError(error || {}));
      try {
        const user = await currentProfile();
        return { user, session: data.session, mode: 'supabase' };
      } catch (e) {
        await supabase.auth.signOut();
        throw e;
      }
    },
    async activate(payload) {
      const nik = String(payload.nik || '').trim();
      const nama = String(payload.nama || '').trim();
      const email = String(payload.email || '').trim().toLowerCase();
      const hp = String(payload.hp || '').trim();
      const alamat = String(payload.alamat || '').trim();
      const password = String(payload.password || '');
      if (!/^\d{16}$/.test(nik)) throw new Error('NIK harus 16 digit angka.');
      if (nama.length < 3 || nama.length > 100) throw new Error('Nama minimal 3 karakter.');
      if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Email tidak valid.');
      if (!/^(0|\+?62)8[0-9]{7,11}$/.test(hp)) throw new Error('Nomor HP tidak valid.');
      if (alamat.length < 5 || alamat.length > 300) throw new Error('Alamat minimal 5 karakter.');
      if (password.length < 8 || password.length > 72) throw new Error('Password harus 8-72 karakter.');
      const eligible = await this.checkNik(nik);
      if (!eligible?.ok) throw new Error(eligible.message || 'NIK tidak terdaftar atau sudah diaktivasi. Hubungi administrator.');
      await supabase.auth.signOut();
      savePendingActivation({ nik, nama, hp, alamat, email });
      let { data, error } = await supabase.auth.signUp({ email, password, options: { data: { nik } } });
      if (error && /already registered|already been registered/i.test(error.message || '')) {
        // Aktivasi sebelumnya terputus di tengah jalan: email sudah dibuat, coba lanjutkan dengan password yang sama.
        const login = await supabase.auth.signInWithPassword({ email, password });
        if (login.error) { clearPendingActivation(); throw new Error('Email ini sudah terdaftar. Gunakan email lain atau masuk.'); }
        data = login.data; error = null;
      }
      if (error) { clearPendingActivation(); throw new Error(normalizeError(error)); }
      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) { clearPendingActivation(); throw new Error('Email ini sudah terdaftar. Gunakan email lain atau masuk.'); }
      if (!data?.session) {
        // "Confirm email" masih aktif di Supabase sehingga sesi tidak langsung dibuat.
        clearPendingActivation();
        console.warn('Aktivasi dihentikan: matikan "Confirm email" di Supabase Auth > Sign In / Providers > Email.');
        throw new Error('Aktivasi belum bisa diselesaikan. Hubungi Admin.');
      }
      return this.completeActivation();
    },
    async completeActivation() {
      const p = readPendingActivation();
      if (!p) throw new Error('Data aktivasi tidak ditemukan. Silakan ulangi proses aktivasi.');
      const { data } = await supabase.auth.getSession();
      if (!data?.session) throw new Error('Sesi tidak ditemukan. Silakan ulangi aktivasi.');
      const result = await rpc('koordinator_aktivasi', { p_nik: p.nik, p_nama: p.nama, p_alamat: p.alamat, p_hp: p.hp });
      clearPendingActivation();
      const user = await currentProfile();
      return { ...result, user, activated: true };
    },
    async restore() {
      const { data, error } = await supabase.auth.getSession();
      if (error || !data?.session) return null;
      try {
        if (readPendingActivation()) {
          const result = await this.completeActivation();
          return result.user;
        }
        return await currentProfile();
      } catch (e) {
        console.warn('Koordinator belum dapat dipulihkan:', e.message);
        await supabase.auth.signOut().catch(() => {});
        return null;
      }
    },
    async logout() { const { error } = await supabase.auth.signOut(); if (error) throw error; return true; }
  },
  async getDashboard() {
    const [d, p, tasks, weeklyPerf] = await Promise.all([rpc('koor_dashboard'), currentProfile(), getTasks(), getPerformance('minggu_ini')]);
    const k = d?.kader || {}, wk = d?.minggu_ini || {}, month = d?.bulan_ini || {};
    const acts = flattenTasks(tasks);
    const weeklyReports = asArray(weeklyPerf?.kader).reduce((n, item) => n + Number(item.hari_lapor || 0), 0);
    const total = Number(k.aktif || 0) + Number(k.cuti || 0) + Number(p.jumlah.nonaktif || 0) + Number(k.menunggu || 0);
    return {
      total, active: Number(k.aktif || 0), pending: Number(k.menunggu || 0), inactive: Number(p.jumlah.nonaktif || 0),
      activities: acts.length, houses: Number(wk.kunjungan || 0), positive: Number(wk.positif || 0),
      reports: acts.length, tertunda: Number(d?.perlu_tindakan?.tindak_lanjut_tertunda || 0), tasks: Number(d?.perlu_tindakan?.tindak_lanjut_tertunda || 0) + Number(d?.perlu_tindakan?.menunggu_aktivasi || 0),
      weekly: [{ label: 'Minggu ini', houses: Number(wk.kunjungan || 0), reports: weeklyReports }],
      abj: wk.abj ?? null, month, attention: asArray(d?.perlu_perhatian), region: regionText(d?.wilayah)
    };
  },
  async listCadres({ query = '', status = 'Semua' } = {}) {
    const statusValue = status === 'Semua' ? null : status === 'Tidak aktif' ? 'Nonaktif' : status === 'Menunggu aktivasi' ? 'Menunggu Aktivasi' : status;
    const result = await rpc('koor_kader_list', { p_q: query || null, p_status: statusValue });
    return asArray(result?.kader).map(mapCadre);
  },
  async getCadre(id) {
    if (String(id).startsWith('pending:')) {
      const rows = await this.listCadres({ status: 'Menunggu aktivasi' });
      const found = rows.find(x => x.id === String(id));
      if (!found) throw new Error('Pendaftaran kader tidak ditemukan.');
      return found;
    }
    const p = await rpc('koor_kader_detail', { p_profile_id: id });
    const w = p?.wilayah || {}, perf = p?.kinerja || {};
    return {
      id: String(p.id), name: p.nama, nik: p.nik, status: p.status, activation: 'Aktif',
      rt: `RT ${String(w.rt ?? '-').padStart(2, '0')}`, rw: `RW ${String(w.rw ?? '-').padStart(3, '0')}`,
      last: stamp(p.terakhir_masuk_at || perf.laporan_terakhir), joined: stamp(p.didaftarkan_at),
      phone: p.hp || '-', address: p.alamat || '', email: p.email || '', bio: p.bio || '', note: p.catatan || '',
      houses: Number(perf.kunjungan || 0), positive: Number(perf.positif || 0), negative: Math.max(0, Number(perf.kunjungan || 0) - Number(perf.positif || 0)),
      activities: Number(perf.hari_lapor || 0), performance: perf, daily: asArray(p.harian), region: w
    };
  },
  async registerCadre({ nik }) {
    if (!/^\d{16}$/.test(String(nik || ''))) throw new Error('NIK harus tepat 16 digit angka.');
    const result = await rpc('koor_kader_daftar', { p_nik: nik });
    return { id: `pending:${result.id}`, nik: result.nik, name: 'Menunggu aktivasi kader', status: 'Menunggu', activation: 'Menunggu aktivasi', rt: 'Belum ditetapkan', rw: '-' };
  },
  async updateCadreStatus({ id, status }) { return rpc('koor_kader_status', { p_profile_id: id, p_status: status }); },
  async updateCadreNote({ id, note }) { return rpc('koor_kader_catatan', { p_profile_id: id, p_catatan: note || null }); },
  async correctCadreRegistration({ id, nik }) {
    const raw = String(id).replace(/^pending:/, '');
    if (!/^\d+$/.test(raw)) throw new Error('ID pendaftaran tidak valid.');
    if (!/^\d{16}$/.test(String(nik || ''))) throw new Error('NIK harus 16 digit angka.');
    return rpc('koor_kader_koreksi_nik', { p_id: Number(raw), p_nik: String(nik) });
  },
  async cancelCadreRegistration(id) {
    const raw = String(id).replace(/^pending:/, '');
    if (!/^\d+$/.test(raw)) throw new Error('ID pendaftaran tidak valid.');
    return rpc('koor_kader_batal', { p_id: Number(raw) });
  },
  async getActivities() { return flattenTasks(await getTasks()); },
  async getPerformance(period = 'bulan_ini') { return getPerformance(period); },
  async getChats() {
    const rows = await rpc('pesan_kontak');
    return asArray(rows).map(p => ({
      id:String(p.id), name:p.nama||'Pengguna', role:p.peran||'Anggota Jumantik', foto:publicProfilePhoto(p.foto_url),
      last:p.terakhir||'Mulai percakapan', time:p.terakhir_at||null,
      unread:Number(p.belum||0), status:p.terakhir_status||null, mine:!!p.terakhir_dari_saya
    }));
  },
  async getChatMessages(peerId,beforeId=null,limit=60) {
    const data=await rpc('pesan_riwayat',{p_id:peerId,p_sebelum:beforeId,p_batas:limit});
    const c=data?.kontak||{};
    return {
      contact:{id:String(c.id||peerId),name:c.nama||'Pengguna',role:c.peran||'Anggota Jumantik',foto:publicProfilePhoto(c.foto_url),lastSeen:c.terakhir_dilihat||null},
      hasMore:!!data?.ada_lagi,
      messages:asArray(data?.pesan).map(m=>({id:String(m.id),mine:!!m.dari_saya,text:m.teks,time:m.at,status:m.status||null}))
    };
  },
  async markChatRead(peerId) { return rpc('pesan_baca',{p_dari:peerId}); },
  async sendChatMessage(peerId,text) {
    const message=String(text||'').trim();
    if(!message) throw new Error('Pesan tidak boleh kosong.');
    if(message.length>1000) throw new Error('Pesan maksimal 1.000 karakter.');
    const clientId=crypto.randomUUID();
    return rpc('pesan_kirim',{p_ke:peerId,p_teks:message,p_client_id:clientId});
  },
  subscribeChatMessages(onChange) {
    const channel=supabase.channel(`jw-chat-${crypto.randomUUID()}`)
      .on('postgres_changes',{event:'*',schema:'public',table:'pesan'},payload=>onChange?.(payload))
      .subscribe();
    return () => { supabase.removeChannel(channel).catch(()=>{}); };
  },
  async getAssignments() { return asArray(await rpc('tugas_penugasan_saya')); },
  async createAssignment(payload) {
    return rpc('koor_tugas_buat',{p_kader:payload.kaderId,p_judul:payload.judul,p_deskripsi:payload.deskripsi||'',p_tenggat:payload.tenggat||null});
  },
  async updateAssignment(id,status) { return rpc('tugas_penugasan_status',{p_id:id,p_status:status}); },
  async getUnifiedReports(date=new Date().toISOString().slice(0,10)) { return rpc('laporan_terpadu',{p_tanggal:date}); },
  /* ---------- Beranda sosial (feed tim wilayah) ----------
     Akses dibatasi RLS ke satu tim (koordinator + kader binaannya). author_id/team_id diisi trigger database. */
  async getFeedMembers() {
    const map = {};
    for (const p of asArray(await rpc('profil_daftar_anggota'))) map[p.id] = { id: p.id, nama: p.nama || 'Anggota tim', role: p.role, foto: p.foto_url || null };
    return map;
  },
  async listFeed({ cursor = 0, size = 10 } = {}) {
    const from = Math.max(0, Number(cursor) || 0);
    const { data, error } = await supabase.from('feed_posts').select(FEED_COLS)
      .order('created_at', { ascending: false }).order('id', { ascending: false }).range(from, from + size - 1);
    if (error) throw new Error(normalizeError(error));
    const items = await feedMap(asArray(data));
    return { items, next: items.length === size ? from + size : null };
  },
  async getFeedPost(id) {
    const { data, error } = await supabase.from('feed_posts').select(FEED_COLS).eq('id', id).maybeSingle();
    if (error) throw new Error(normalizeError(error));
    return data ? (await feedMap([data]))[0] : null;
  },
  async createFeedPost({ content = '', blob = null } = {}) {
    const text = String(content || '').trim();
    if (text.length > 5000) throw new Error('Postingan maksimal 5.000 karakter.');
    if (!text && !blob) throw new Error('Tulis sesuatu atau tambahkan foto.');
    const me = await sessionUid(); if (!me) throw new Error('Sesi login tidak ditemukan.');
    const id = crypto.randomUUID();
    let paths = [];
    if (blob) {
      if (!/^image\/(jpeg|png|webp)$/i.test(blob.type)) throw new Error('Gunakan foto JPG, PNG, atau WEBP.');
      if (blob.size > 8 * 1024 * 1024) throw new Error('Ukuran foto maksimal 8 MB.');
      const path = `${me}/${id}-${Date.now()}.jpg`;
      const up = await supabase.storage.from('feed-media').upload(path, blob, { contentType: blob.type, upsert: false, cacheControl: '3600' });
      if (up.error) throw new Error(normalizeError(up.error));
      paths = [path];
    }
    const { data, error } = await supabase.from('feed_posts').insert({ id, content: text, media_urls: paths })
      .select('id,author_id,content,media_urls,created_at,edited_at').single();
    if (error) {
      if (paths.length) await supabase.storage.from('feed-media').remove(paths).catch(() => {});
      throw new Error(normalizeError(error));
    }
    return (await feedMap([{ ...data, feed_reactions: [], feed_comments: [{ count: 0 }], feed_shares: [{ count: 0 }] }]))[0];
  },
  async updateFeedPost(id, content) {
    const text = String(content || '').trim();
    if (!text || text.length > 5000) throw new Error('Isi postingan harus 1–5.000 karakter.');
    const { data, error } = await supabase.from('feed_posts').update({ content: text }).eq('id', id).select('id,content,edited_at').single();
    if (error) throw new Error(normalizeError(error));
    return data;
  },
  async deleteFeedPost(id) {
    const { data: row } = await supabase.from('feed_posts').select('media_urls').eq('id', id).maybeSingle();
    const { error } = await supabase.from('feed_posts').delete().eq('id', id);
    if (error) throw new Error(normalizeError(error));
    const paths = asArray(row?.media_urls).filter(Boolean);
    if (paths.length) await supabase.storage.from('feed-media').remove(paths).catch(() => {});
    return true;
  },
  async setFeedReaction(postId, on) {
    if (on) {
      const { error } = await supabase.from('feed_reactions').insert({ post_id: postId, reaction: 'like' });
      if (error && !/duplicate key|unique constraint/i.test(error.message || '')) throw new Error(normalizeError(error));
    } else {
      const me = await sessionUid();
      const { error } = await supabase.from('feed_reactions').delete().eq('post_id', postId).eq('user_id', me);
      if (error) throw new Error(normalizeError(error));
    }
    return on;
  },
  async reactFeedPost(postId) {
    const me = await sessionUid();
    const { data: existing, error: readError } = await supabase.from('feed_reactions').select('post_id').eq('post_id', postId).eq('user_id', me).maybeSingle();
    if (readError) throw new Error(normalizeError(readError));
    await this.setFeedReaction(postId, !existing);
    return !existing;
  },
  async shareFeedPost(postId) {
    const { error } = await supabase.from('feed_shares').insert({ post_id: postId });
    if (error) throw new Error(normalizeError(error));
    return true;
  },
  async reportFeedPost(postId, reason = 'other') {
    const { error } = await supabase.from('feed_reports').insert({ post_id: postId, reason });
    if (error) throw new Error(normalizeError(error));
    return true;
  },
  async getFeedComments(postId) {
    const { data, error } = await supabase.from('feed_comments').select('id,post_id,author_id,parent_id,content,created_at')
      .eq('post_id', postId).order('created_at', { ascending: true }).limit(300);
    if (error) throw new Error(normalizeError(error));
    return asArray(data).map(c => ({ id: c.id, postId: c.post_id, author: c.author_id, parent: c.parent_id || null, text: c.content, created: new Date(c.created_at).getTime() }));
  },
  async addFeedComment(postId, content, parentId = null) {
    const text = String(content || '').trim();
    if (!text || text.length > 1000) throw new Error('Komentar harus 1–1.000 karakter.');
    const { data, error } = await supabase.from('feed_comments').insert({ post_id: postId, content: text, parent_id: parentId || null })
      .select('id,post_id,author_id,parent_id,content,created_at').single();
    if (error) throw new Error(normalizeError(error));
    return { id: data.id, postId: data.post_id, author: data.author_id, parent: data.parent_id || null, text: data.content, created: new Date(data.created_at).getTime() };
  },
  async removeFeedComment(id) {
    const { error } = await supabase.from('feed_comments').delete().eq('id', id);
    if (error) throw new Error(normalizeError(error));
    return true;
  },
  async listFeedNotifications() {
    const { data, error } = await supabase.from('feed_notifications').select('id,actor_id,post_id,kind,created_at,read_at')
      .order('created_at', { ascending: false }).limit(40);
    if (error) throw new Error(normalizeError(error));
    return asArray(data).map(n => ({ id: n.id, actor: n.actor_id, postId: n.post_id, kind: n.kind, created: new Date(n.created_at).getTime(), read: !!n.read_at }));
  },
  async feedUnreadCount() {
    const { count, error } = await supabase.from('feed_notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
    if (error) throw new Error(normalizeError(error));
    return Number(count || 0);
  },
  async markFeedNotificationsRead(id = null) {
    let q = supabase.from('feed_notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
    if (id) q = q.eq('id', id);
    const { error } = await q;
    if (error) throw new Error(normalizeError(error));
    return true;
  },
  async listInboxNotifications(limit = 60) {
    const data = await rpc('inbox_saya', { p_batas: Math.min(100, Math.max(1, Number(limit) || 60)), p_sebelum: null });
    return asArray(data?.item).map(n => ({
      id: String(n.id), jenis: n.jenis || 'sistem', tingkat: n.tingkat || 'info',
      judul: n.judul || 'Pembaruan Jumantik', isi: n.isi || '', tautan: n.tautan || '',
      kunci: n.kunci || '', meta: n.meta || {}, dibuat_at: n.dibuat_at,
      dibaca_at: n.dibaca_at || null, read: !!n.dibaca_at
    }));
  },
  async inboxUnreadCount() {
    const data = await rpc('inbox_hitung');
    return Number(data?.belum || 0);
  },
  async markInboxRead(id) {
    await rpc('inbox_baca', { p_id: id, p_kunci: null });
    return true;
  },
  async markAllInboxRead() {
    await rpc('inbox_baca_semua');
    return true;
  },
  /** Berlangganan perubahan feed secara realtime. Mengembalikan fungsi untuk berhenti. */
  subscribeFeed({ onFeed, onNotif } = {}) {
    let channel = null, stopped = false;
    (async () => {
      const me = await sessionUid();
      if (!me || stopped) return;
      channel = supabase.channel('jw-coordinator-feed-' + me);
      for (const table of ['feed_posts', 'feed_comments', 'feed_reactions', 'feed_shares'])
        channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => onFeed?.());
      channel.on('postgres_changes', { event: '*', schema: 'public', table: 'feed_notifications', filter: 'recipient_id=eq.' + me }, () => onNotif?.());
      channel.on('postgres_changes', { event: '*', schema: 'public', table: 'inbox', filter: 'user_id=eq.' + me }, () => onNotif?.());
      channel.subscribe();
    })().catch(e => console.warn('Realtime feed belum tersedia:', e.message));
    return () => { stopped = true; if (channel) supabase.removeChannel(channel); };
  },
  async getProfile() { return currentProfile(); },
  async updateProfile(payload) {
    const phone = String(payload.phone || payload.telepon || '').trim();
    const address = String(payload.alamat || '').trim();
    await rpc('koor_ubah_profil', { p_hp: phone, p_alamat: address });
    return currentProfile();
  },
  async updateProfilePhoto(file) {
    if (!file || !/^image\/(jpeg|png|webp)$/i.test(file.type)) throw new Error('Pilih foto JPG, PNG, atau WEBP.');
    if (file.size > 5 * 1024 * 1024) throw new Error('Ukuran foto maksimal 5 MB.');
    const profile = await currentProfile();
    if (!profile.id) throw new Error('Identitas akun tidak ditemukan. Silakan masuk ulang.');
    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${profile.id}/${crypto.randomUUID()}.${ext}`;
    const { data, error } = await supabase.storage.from('foto-profil').upload(path, file, { contentType: file.type, upsert: false, cacheControl: '3600' });
    if (error) throw new Error(normalizeError(error));
    try { await rpc('koor_ubah_foto_profil', { p_foto_path: data.path }); }
    catch (error) { await supabase.storage.from('foto-profil').remove([data.path]).catch(() => {}); throw error; }
    return currentProfile();
  },
  async logout() { return this.auth.logout(); }
};
