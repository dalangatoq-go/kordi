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
function mapProfile(p) {
  const w = p?.wilayah || {};
  return {
    id: p?.profile_id || p?.id || '',
    coordinatorId: p?.id || '',
    nama: p?.nama || 'Koordinator',
    nik: p?.nik || '',
    email: p?.email || '',
    phone: p?.telepon || p?.hp || '',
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
      reports: acts.length, tasks: Number(d?.perlu_tindakan?.tindak_lanjut_tertunda || 0) + Number(d?.perlu_tindakan?.menunggu_aktivasi || 0),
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
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData?.user) throw new Error('Sesi login tidak ditemukan. Silakan masuk kembali.');
    const uid = authData.user.id;
    const [contacts, messageResult] = await Promise.all([
      this.listCadres({ status: 'Aktif' }),
      supabase.from('pesan').select('id,dari,ke,teks,dibuat_at,dibaca_at,pengirim:profiles!pesan_dari_fkey(nama,role),penerima:profiles!pesan_ke_fkey(nama,role)').or(`dari.eq.${uid},ke.eq.${uid}`).order('dibuat_at', { ascending: false }).limit(300)
    ]);
    if (messageResult.error) throw new Error(normalizeError(messageResult.error));
    const byId = new Map(contacts.map(c => [String(c.id), c]));
    const grouped = new Map();
    for (const m of asArray(messageResult.data)) {
      const otherId = String(m.dari === uid ? m.ke : m.dari);
      const fallback = byId.get(otherId);
      const peer = m.dari === uid ? m.penerima : m.pengirim;
      if (!grouped.has(otherId)) grouped.set(otherId, { id: otherId, name: peer?.nama || fallback?.name || 'Pengguna', role: peer?.role || (fallback ? 'kader' : 'pengguna'), last: m.teks, time: m.dibuat_at, unread: 0, messages: [] });
      const chat = grouped.get(otherId);
      chat.messages.push({ id: m.id, from: String(m.dari), to: String(m.ke), text: m.teks, time: m.dibuat_at, readAt: m.dibaca_at });
      if (m.ke === uid && !m.dibaca_at) chat.unread++;
    }
    for (const c of contacts) if (!grouped.has(String(c.id))) grouped.set(String(c.id), { id: String(c.id), name: c.name, role: 'kader', last: 'Mulai percakapan', time: null, unread: 0, messages: [] });
    return [...grouped.values()].sort((a,b) => new Date(b.time || 0) - new Date(a.time || 0));
  },
  async getChatMessages(peerId) {
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData?.user) throw new Error('Sesi login tidak ditemukan.');
    const uid = authData.user.id;
    const { data, error } = await supabase.from('pesan').select('id,dari,ke,teks,dibuat_at,dibaca_at').or(`and(dari.eq.${uid},ke.eq.${peerId}),and(dari.eq.${peerId},ke.eq.${uid})`).order('dibuat_at', { ascending: true }).limit(500);
    if (error) throw new Error(normalizeError(error));
    const unread = asArray(data).filter(m => m.ke === uid && !m.dibaca_at).map(m => m.id);
    if (unread.length) {
      const { error: readError } = await supabase.from('pesan').update({ dibaca_at: new Date().toISOString() }).in('id', unread);
      if (readError) console.warn('Penanda pesan dibaca gagal:', readError.message);
    }
    return asArray(data).map(m => ({ id: m.id, mine: String(m.dari) === uid, text: m.teks, time: m.dibuat_at }));
  },
  async sendChatMessage(peerId, text) {
    const message = String(text || '').trim();
    if (!message) throw new Error('Pesan tidak boleh kosong.');
    if (message.length > 4000) throw new Error('Pesan maksimal 4.000 karakter.');
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData?.user) throw new Error('Sesi login tidak ditemukan.');
    const { error } = await supabase.from('pesan').insert({ dari: authData.user.id, ke: peerId, teks: message });
    if (error) throw new Error(normalizeError(error));
    return true;
  },
  async getProfile() { return currentProfile(); },
  async updateProfile(payload) {
    const phone = String(payload.phone || payload.telepon || '').trim();
    const address = String(payload.alamat || '').trim();
    await rpc('koor_ubah_profil', { p_hp: phone, p_alamat: address });
    return currentProfile();
  },
  async logout() { return this.auth.logout(); }
};
