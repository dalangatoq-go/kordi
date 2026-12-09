/* Beranda sosial Koordinator — feed tim wilayah bergaya media sosial.
   Fitur: komposer (teks + foto), kartu postingan, suka, komentar & balasan, bagikan, ubah/hapus/laporkan,
   gulir tanpa batas, pembaruan realtime tanpa menghapus draf/komentar yang sedang dibuka, dan notifikasi interaksi. */

const I = {
  like: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11v9H4.5A1.5 1.5 0 0 1 3 18.5v-6A1.5 1.5 0 0 1 4.5 11zM7 11l3.4-6.2A1.8 1.8 0 0 1 12 4c1.2 0 2 1 1.8 2.2L13.2 9H19a2 2 0 0 1 2 2.4l-1.3 6.6a2.5 2.5 0 0 1-2.5 2H7"/></svg>',
  comment: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 4.5h13A2.5 2.5 0 0 1 21 7v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.4 3.2a.6.6 0 0 1-.95-.5v-2.7H5.5A2.5 2.5 0 0 1 3 15V7a2.5 2.5 0 0 1 2.5-2.5z"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4l6.5 6.5L14 17M20.5 10.5H10a6 6 0 0 0-6 6V19"/></svg>',
  more: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18.5" cy="12" r="1.4"/></svg>',
  image: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5"/></svg>',
  send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/></svg>',
  edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17zM14.5 7.5l3 3"/></svg>',
  trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5"/></svg>',
  flag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 21V4M5.5 5h11l-2 4 2 4h-11"/></svg>',
  link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.700l1-1"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V6M6.5 11.500 12 6l5.500 5.500"/></svg>',
  people: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.500" r="3.200"/><path d="M3 19.500c.5-3.400 2.700-5.200 6-5.200s5.500 1.800 6 5.200M16.500 5.600a3.200 3.200 0 0 1 0 5.800M18.500 14.600c1.600.6 2.500 2 2.800 4.400"/></svg>'
};

const ROLE_LABEL = { koordinator: 'Koordinator', kader: 'Kader', admin: 'Admin', developer: 'Developer' };
const REPORT_REASONS = [['spam', 'Spam atau promosi'], ['inappropriate', 'Tidak pantas atau menyinggung'], ['misinformation', 'Informasi keliru'], ['other', 'Alasan lain']];
const NOTIF_TEXT = { like: 'menyukai postingan Anda', comment: 'mengomentari postingan Anda', reply: 'membalas komentar Anda' };
const CLAMP_AT = 320;

export function createFeed({ services, state, esc, toast, initials, navigate, modal, closeModal, closeBtn }) {
  const $ = s => document.querySelector(s);
  const S = {
    posts: [], next: null, members: {}, busy: false, loadError: '', unread: 0,
    photo: null, pending: [], comments: {}, openThread: new Set(), replyTo: {}, locks: new Set(),
    stop: null, timer: 0
  };
  const me = () => state.user?.id || '';
  const byId = id => S.posts.find(p => p.id === id);
  const member = id => S.members[id] || { id, nama: id === me() ? (state.user?.nama || 'Anda') : 'Anggota tim', role: '', foto: null };

  /* ---------- Pembantu tampilan ---------- */
  const ago = t => {
    const m = Math.max(0, Math.round((Date.now() - t) / 6e4));
    if (m < 1) return 'Baru saja';
    if (m < 60) return m + ' menit lalu';
    if (m < 1440) return Math.round(m / 60) + ' jam lalu';
    if (m < 10080) return Math.round(m / 1440) + ' hari lalu';
    return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(t));
  };
  const rich = text => esc(text)
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/(^|\s)#([\p{L}\p{N}_]+)/gu, '$1<span class="tag">#$2</span>');
  const avatar = (m, size = '') => {
    const cls = `ava ${size} ${m.role === 'kader' ? 'kader' : 'koor'}`;
    return m.foto ? `<span class="${cls}"><img src="${esc(m.foto)}" alt="" loading="lazy" decoding="async"></span>` : `<span class="${cls}">${esc(initials(m.nama) || '?')}</span>`;
  };
  const roleTag = m => ROLE_LABEL[m.role] ? `<span class="role-tag ${m.role === 'kader' ? 'kader' : 'koor'}">${ROLE_LABEL[m.role]}</span>` : '';

  /* ---------- Komposer ---------- */
  function composerHtml() {
    const m = member(me());
    return `<section class="composer" id="composer" aria-label="Buat postingan">
      <div class="composer-row">${avatar(m)}<textarea id="composeText" rows="1" maxlength="5000" placeholder="Bagikan kabar ke tim…" aria-label="Tulis postingan"></textarea></div>
      <div class="compose-preview" id="composePreview" hidden><img alt="Pratinjau foto"><button type="button" id="composeRemovePhoto" aria-label="Hapus foto">${I.x}</button></div>
      <div class="composer-bar"><button type="button" class="chip-btn" id="composePhotoBtn">${I.image}<span>Foto</span></button><input type="file" id="composeFile" accept="image/*" hidden>
        <span class="composer-count" id="composeCount" aria-live="polite"></span><button type="button" class="primary-btn compact" id="composeSubmit" disabled>Terbitkan</button></div>
      <p class="form-error" id="composeError" role="alert"></p>
    </section>`;
  }

  /* ---------- Kartu postingan ---------- */
  function statsHtml(p) {
    const right = [p.comments ? `${p.comments} komentar` : '', p.shares ? `${p.shares} dibagikan` : ''].filter(Boolean).join(' · ');
    if (!p.reacts && !right) return '';
    return `<div class="fp-stats"><span class="fp-likes">${p.reacts ? `<i>${I.like}</i>${p.reacts}` : ''}</span><button type="button" class="fp-count" data-act="comment">${right}</button></div>`;
  }
  function actionsHtml(p) {
    return `<div class="fp-actions"><button type="button" data-act="like" aria-pressed="${p.reacted}" class="${p.reacted ? 'on' : ''}">${I.like}<span>Suka</span></button>
      <button type="button" data-act="comment" aria-expanded="${S.openThread.has(p.id)}">${I.comment}<span>Komentar</span></button>
      <button type="button" data-act="share">${I.share}<span>Bagikan</span></button></div>`;
  }
  function textHtml(p) {
    if (!p.content) return '';
    const long = p.content.length > CLAMP_AT || (p.content.match(/\n/g) || []).length > 6;
    return `<div class="fp-text${long ? ' clamp' : ''}">${rich(p.content)}</div>${long ? '<button type="button" class="fp-readmore" data-act="more-text">Selengkapnya</button>' : ''}`;
  }
  function postHtml(p) {
    const m = member(p.author);
    return `<article class="fp" data-id="${esc(p.id)}">
      <header class="fp-head">${avatar(m)}<div class="fp-who"><b>${esc(m.nama)}</b><small>${roleTag(m)}<span data-time>${ago(p.created)}${p.edited ? ' · Diedit' : ''}</span></small></div>
        <button type="button" class="fp-more" data-act="menu" aria-label="Menu postingan">${I.more}</button></header>
      <div data-body>${textHtml(p)}</div>
      ${p.media.length ? `<div class="fp-media">${p.media.map(u => `<button type="button" data-act="zoom" data-src="${esc(u)}" aria-label="Perbesar foto"><img src="${esc(u)}" alt="Foto postingan" loading="lazy" decoding="async"></button>`).join('')}</div>` : ''}
      <div data-stats>${statsHtml(p)}</div>
      <div data-actions>${actionsHtml(p)}</div>
      <div class="fp-comments" data-comments ${S.openThread.has(p.id) ? '' : 'hidden'}></div>
    </article>`;
  }
  const skeleton = () => '<div class="fp fp-skel" aria-hidden="true"><i class="s-ava"></i><i class="s-l1"></i><i class="s-l2"></i><i class="s-img"></i></div>'.repeat(2);
  function emptyHtml() {
    return `<section class="feed-empty" id="feedEmpty"><span class="feed-empty-ico">${I.people}</span><h3>Belum ada cerita dari tim</h3>
      <p>Bagikan kegiatan, temuan, atau informasi untuk koordinator dan kader di wilayah Anda. Setiap postingan hanya terlihat oleh tim ini.</p>
      <button type="button" class="secondary-btn" id="feedFirst">Tulis postingan pertama</button></section>`;
  }
  const moreHtml = () => S.loadError
    ? `<div class="feed-more err">${esc(S.loadError)}<button type="button" class="quiet-link" id="feedRetry">Coba lagi</button></div>`
    : S.next != null ? '<div class="feed-more" id="feedSentinel">Memuat postingan lainnya…</div>'
    : S.posts.length ? '<div class="feed-more end">Anda sudah sampai di akhir</div>' : '';

  /* ---------- Halaman ---------- */
  async function page() {
    S.posts = []; S.next = null; S.loadError = ''; S.pending = []; S.photo = null;
    const [members, first] = await Promise.all([
      services.getFeedMembers().catch(() => S.members),
      services.listFeed({ cursor: 0 })
    ]);
    S.members = members; S.posts = first.items; S.next = first.next;
    return `<div class="feed-wrap" id="feedWrap">${composerHtml()}<div id="feedList">${S.posts.length ? S.posts.map(postHtml).join('') : emptyHtml()}</div><div id="feedMoreBox">${moreHtml()}</div></div>
      <button type="button" class="new-pill" id="newPill" hidden>${I.up}<span></span></button>`;
  }
  const loadingHtml = () => `<div class="feed-wrap">${skeleton()}</div>`;

  let observer = null;
  function observe() {
    observer?.disconnect();
    const el = $('#feedSentinel');
    if (!el) return;
    observer = new IntersectionObserver(es => { if (es[0].isIntersecting) loadMore(); }, { rootMargin: '400px' });
    observer.observe(el);
  }
  const paintMore = () => { const b = $('#feedMoreBox'); if (b) { b.innerHTML = moreHtml(); observe(); $('#feedRetry')?.addEventListener('click', loadMore); } };

  async function loadMore() {
    if (S.busy || S.next == null) return;
    S.busy = true; S.loadError = '';
    try {
      const r = await services.listFeed({ cursor: S.next });
      const known = new Set(S.posts.map(p => p.id)), fresh = r.items.filter(p => !known.has(p.id));
      S.posts.push(...fresh); S.next = r.next;
      $('#feedList')?.insertAdjacentHTML('beforeend', fresh.map(postHtml).join(''));
    } catch (e) { S.loadError = e.message || 'Gagal memuat.'; }
    S.busy = false; paintMore();
  }

  /* ---------- Pembaruan sebagian (tanpa merender ulang seluruh daftar) ---------- */
  const el = id => document.querySelector(`.fp[data-id="${CSS.escape(id)}"]`);
  function patchPost(p) {
    const a = el(p.id); if (!a) return;
    a.querySelector('[data-stats]').innerHTML = statsHtml(p);
    a.querySelector('[data-actions]').innerHTML = actionsHtml(p);
  }
  function patchBody(p) {
    const a = el(p.id); if (!a) return;
    a.querySelector('[data-body]').innerHTML = textHtml(p);
    a.querySelector('[data-time]').textContent = `${ago(p.created)}${p.edited ? ' · Diedit' : ''}`;
  }
  function removePost(id) {
    S.posts = S.posts.filter(p => p.id !== id); el(id)?.remove();
    if (!S.posts.length) { const l = $('#feedList'); if (l) l.innerHTML = emptyHtml(); wireEmpty(); }
    paintMore();
  }
  function prepend(posts) {
    const l = $('#feedList'); if (!l || !posts.length) return;
    $('#feedEmpty')?.remove();
    const known = new Set(S.posts.map(p => p.id)); posts = posts.filter(p => !known.has(p.id));
    S.posts.unshift(...posts); l.insertAdjacentHTML('afterbegin', posts.map(postHtml).join('')); paintMore();
  }

  async function refresh() {
    if (state.page !== 'dashboard' || S.busy || !$('#feedList')) return;
    try {
      const [r, members] = await Promise.all([services.listFeed({ cursor: 0 }), services.getFeedMembers().catch(() => null)]);
      if (members) S.members = members;
      const ids = new Set(r.items.map(p => p.id));
      const floor = r.next != null ? Math.min(...r.items.map(p => p.created)) : 0;
      for (const old of [...S.posts]) if (!ids.has(old.id) && old.created >= floor) removePost(old.id);
      const fresh = [];
      for (const np of r.items) {
        const cur = byId(np.id);
        if (!cur) { fresh.push(np); continue; }
        const textChanged = cur.content !== np.content || cur.edited !== np.edited;
        const commentsChanged = cur.comments !== np.comments;
        Object.assign(cur, np); patchPost(cur);
        if (textChanged) patchBody(cur);
        if (commentsChanged && S.openThread.has(cur.id)) openComments(cur.id, true);
      }
      if (fresh.length) {
        if (window.scrollY < 240) prepend(fresh);
        else { const known = new Set(S.pending.map(p => p.id)); S.pending.push(...fresh.filter(p => !known.has(p.id))); showPill(); }
      }
    } catch (e) { console.warn('Pembaruan feed gagal:', e.message); }
  }
  function showPill() {
    const b = $('#newPill'); if (!b) return;
    b.hidden = !S.pending.length;
    b.querySelector('span').textContent = `${S.pending.length} postingan baru`;
  }
  const schedule = () => { clearTimeout(S.timer); S.timer = setTimeout(refresh, 600); };

  /* ---------- Komentar ---------- */
  function commentHtml(c) {
    const m = member(c.author), own = c.author === me();
    return `<div class="cm${c.parent ? ' reply' : ''}" data-cid="${esc(c.id)}">${avatar(m, 'sm')}<div class="cm-main"><div class="cm-bubble"><b>${esc(m.nama)}</b><p>${rich(c.text)}</p></div>
      <div class="cm-meta"><span>${ago(c.created)}</span>${c.parent ? '' : `<button type="button" data-act="reply" data-cid="${esc(c.id)}">Balas</button>`}${own ? `<button type="button" data-act="del-comment" data-cid="${esc(c.id)}">Hapus</button>` : ''}</div></div></div>`;
  }
  function threadHtml(id) {
    const list = S.comments[id] || [], top = list.filter(c => !c.parent), reply = S.replyTo[id];
    const body = top.length ? top.map(c => commentHtml(c) + list.filter(r => r.parent === c.id).map(commentHtml).join('')).join('') : '<p class="cm-empty">Belum ada komentar. Jadilah yang pertama.</p>';
    const target = reply && list.find(c => c.id === reply);
    return `${body}${target ? `<div class="cm-replying">Membalas ${esc(member(target.author).nama)} · <button type="button" data-act="cancel-reply">batal</button></div>` : ''}
      <form class="cm-form" data-cform="${esc(id)}"><input name="text" maxlength="1000" placeholder="${target ? 'Tulis balasan…' : 'Tulis komentar…'}" aria-label="Komentar" autocomplete="off" required><button type="submit" aria-label="Kirim komentar">${I.send}</button></form>`;
  }
  async function openComments(id, silent = false) {
    const a = el(id); if (!a) return;
    const box = a.querySelector('[data-comments]');
    if (!silent && !box.hidden) { box.hidden = true; S.openThread.delete(id); a.querySelector('[data-act="comment"][aria-expanded]')?.setAttribute('aria-expanded', 'false'); return; }
    S.openThread.add(id); box.hidden = false;
    a.querySelector('[data-actions] [data-act="comment"]')?.setAttribute('aria-expanded', 'true');
    if (!S.comments[id]) box.innerHTML = '<p class="cm-empty">Memuat komentar…</p>';
    try {
      S.comments[id] = await services.getFeedComments(id);
      const keep = box.querySelector('input')?.value || '';
      box.innerHTML = threadHtml(id);
      if (keep) box.querySelector('input').value = keep;
      if (!silent) box.querySelector('input')?.focus({ preventScroll: true });
    } catch (e) { box.innerHTML = `<p class="cm-empty">${esc(e.message)}</p>`; }
  }

  /* ---------- Gambar ---------- */
  async function prepareImage(file) {
    if (!/^image\//.test(file.type)) throw new Error('Pilih file gambar (JPG, PNG, atau WEBP).');
    let src;
    try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch {
      src = await new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => no(new Error('Foto tidak dapat dibaca.')); i.src = u; });
    }
    const w0 = src.width || src.naturalWidth, h0 = src.height || src.naturalHeight, k = Math.min(1, 1600 / Math.max(w0, h0));
    const c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
    if (!blob) throw new Error('Foto gagal diproses.');
    return blob;
  }
  function zoom(src) {
    const o = document.createElement('div'); o.className = 'lightbox'; o.innerHTML = `<button type="button" aria-label="Tutup">${I.x}</button><img src="${esc(src)}" alt="Foto postingan">`;
    const close = () => { o.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    o.addEventListener('click', close); document.addEventListener('keydown', onKey); document.body.appendChild(o);
  }

  /* ---------- Sheet aksi ---------- */
  const sheetBtn = (act, icon, label, cls = '') => `<button type="button" class="sheet-item ${cls}" data-sheet="${act}">${icon}<span>${label}</span></button>`;
  function openMenu(p) {
    const own = p.author === me();
    modal(`<div class="modal-head"><div><h3>Postingan</h3></div>${closeBtn}</div><div class="sheet-list">
      ${own ? sheetBtn('edit', I.edit, 'Ubah postingan') : ''}${sheetBtn('copy', I.link, 'Salin tautan')}
      ${own ? sheetBtn('delete', I.trash, 'Hapus postingan', 'danger') : sheetBtn('report', I.flag, 'Laporkan postingan', 'danger')}</div>`);
    document.querySelectorAll('#modalRoot [data-sheet]').forEach(b => b.addEventListener('click', () => ({ edit: () => openEdit(p), copy: () => copyLink(p), delete: () => confirmDelete(p), report: () => openReport(p) })[b.dataset.sheet]()));
  }
  function openEdit(p) {
    modal(`<div class="modal-head"><div><h3>Ubah postingan</h3></div>${closeBtn}</div><form id="editPostForm"><label>Isi postingan<textarea id="editPostText" rows="5" maxlength="5000" required>${esc(p.content)}</textarea></label>
      <p class="form-error" id="editPostError" role="alert" style="margin-top:12px"></p><div class="modal-actions"><button type="button" class="secondary-btn" data-close>Batal</button><button class="primary-btn compact" type="submit">Simpan</button></div></form>`);
    document.querySelectorAll('#modalRoot [data-close]').forEach(b => b.addEventListener('click', closeModal));
    $('#editPostText').focus();
    $('#editPostForm').addEventListener('submit', async e => {
      e.preventDefault(); const btn = e.submitter; btn.disabled = true;
      try { const r = await services.updateFeedPost(p.id, $('#editPostText').value); p.content = r.content; p.edited = true; patchBody(p); closeModal(); toast('Postingan diperbarui.', 'simpan_berhasil'); }
      catch (x) { $('#editPostError').textContent = x.message; btn.disabled = false; }
    });
  }
  function confirmDelete(p) {
    modal(`<div class="modal-head"><div><h3>Hapus postingan?</h3><p>Postingan beserta komentar dan fotonya akan dihapus permanen.</p></div>${closeBtn}</div>
      <div class="modal-actions"><button type="button" class="secondary-btn" data-close>Batal</button><button type="button" class="danger-btn" id="doDelete">Hapus</button></div>`);
    document.querySelectorAll('#modalRoot [data-close]').forEach(b => b.addEventListener('click', closeModal));
    $('#doDelete').addEventListener('click', async e => {
      e.currentTarget.disabled = true;
      try { await services.deleteFeedPost(p.id); closeModal(); removePost(p.id); toast('Postingan dihapus.', 'info', { judul: 'Dihapus' }); }
      catch (x) { toast(x.message, 'error'); e.currentTarget.disabled = false; }
    });
  }
  function openReport(p) {
    modal(`<div class="modal-head"><div><h3>Laporkan postingan</h3><p>Pilih alasan. Admin akan meninjau laporan Anda.</p></div>${closeBtn}</div><div class="sheet-list">${REPORT_REASONS.map(([v, l]) => `<button type="button" class="sheet-item" data-reason="${v}"><span>${l}</span></button>`).join('')}</div>`);
    document.querySelectorAll('#modalRoot [data-reason]').forEach(b => b.addEventListener('click', async () => {
      try { await services.reportFeedPost(p.id, b.dataset.reason); closeModal(); toast('Laporan dikirim. Terima kasih.', 'sukses'); }
      catch (x) { toast(x.message, 'error'); }
    }));
  }
  const linkFor = p => `${location.origin}${location.pathname}?p=beranda&post=${encodeURIComponent(p.id)}`;
  async function copyLink(p) {
    try { await navigator.clipboard.writeText(linkFor(p)); closeModal(); toast('Tautan disalin.', 'sukses'); }
    catch { closeModal(); toast('Tautan tidak dapat disalin di perangkat ini.', 'peringatan'); }
  }
  async function share(p) {
    const url = linkFor(p), m = member(p.author);
    try {
      if (navigator.share) await navigator.share({ title: 'Jumantik Warakas', text: `${m.nama}: ${p.content.slice(0, 100)}`, url });
      else { await navigator.clipboard.writeText(url); toast('Tautan disalin.', 'sukses'); }
    } catch (e) { if (e?.name === 'AbortError') return; toast('Postingan tidak dapat dibagikan.', 'error'); return; }
    try { await services.shareFeedPost(p.id); p.shares += 1; patchPost(p); } catch { /* pencatatan bagikan bersifat sekunder */ }
  }

  /* ---------- Notifikasi ---------- */
  function paintBadge() {
    const b = $('#bellCount'); if (!b) return;
    b.hidden = !S.unread; b.textContent = S.unread > 99 ? '99+' : String(S.unread);
    $('#topBell')?.setAttribute('aria-label', S.unread ? `Notifikasi, ${S.unread} belum dibaca` : 'Notifikasi');
  }
  async function refreshBadge() { try { S.unread = services.inboxUnreadCount ? await services.inboxUnreadCount() : await services.feedUnreadCount(); paintBadge(); } catch { /* badge opsional */ } }
  async function openNotifications() {
    modal(`<div class="modal-head"><div><h3>Pembaruan</h3><p>Postingan baru, aktivitas, dan info sistem terbaru</p></div>${closeBtn}</div><div id="notifPushSetup"></div><div id="notifBox"><p class="cm-empty">Memuat…</p></div>`);
    document.querySelectorAll('#modalRoot [data-close]').forEach(b => b.addEventListener('click', closeModal));
    try {
      const pushSetup = $('#notifPushSetup');
      if (pushSetup && window.JumantikPush) {
        const ps = await window.JumantikPush.status().catch(() => ({ state: 'unsupported', hint: '' }));
        if (ps.state !== 'active') {
          const blocked = ps.state === 'denied', unsupported = ps.state === 'unsupported';
          pushSetup.innerHTML = `<div class="inbox-push-setup"><span>🔔</span><div><b>${blocked ? 'Izin notifikasi diblokir' : unsupported ? 'Push tidak didukung' : 'Aktifkan notifikasi perangkat'}</b><small>${esc(ps.hint || (blocked ? 'Izinkan melalui pengaturan browser/perangkat.' : 'Terima pemberitahuan meski aplikasi ditutup.'))}</small></div>${!blocked && !unsupported ? '<button type="button" id="notifPushEnable">Aktifkan</button>' : ''}</div>`;
          $('#notifPushEnable')?.addEventListener('click', async e => {
            const b = e.currentTarget; b.disabled = true; b.textContent = 'Memproses…';
            const result = await window.JumantikPush.enable();
            if (result.ok) { toast('Notifikasi perangkat berhasil diaktifkan.', 'sukses', { maskot: 'halo' }); pushSetup.innerHTML = ''; }
            else { toast(result.message || (result.reason === 'denied' ? 'Izin notifikasi ditolak.' : 'Notifikasi belum dapat diaktifkan.'), 'peringatan'); b.disabled = false; b.textContent = 'Coba lagi'; }
          });
        }
      }
      const rows = services.listInboxNotifications
        ? await services.listInboxNotifications(60)
        : (await services.listFeedNotifications()).map(n => ({ id: n.id, jenis: 'feed', judul: 'Aktivitas pada postingan', isi: NOTIF_TEXT[n.kind] || 'Ada aktivitas baru.', meta: { post_id: n.postId }, dibuat_at: new Date(n.created).toISOString(), read: n.read }));
      const box = $('#notifBox'); if (!box) return;
      if (!rows.length) { box.innerHTML = '<div class="empty-state"><b>Belum ada pembaruan</b>Notifikasi postingan dan informasi sistem akan muncul di sini.</div>'; return; }
      const unread = rows.some(n => !n.read);
      const iconFor = n => n.jenis === 'feed' ? '📰' : n.tingkat === 'alarm' ? '🚨' : n.jenis === 'pesan' ? '✉️' : '🔔';
      box.innerHTML = (unread && services.markAllInboxRead ? '<button type="button" class="quiet-link notif-all" id="notifAll">Tandai semua dibaca</button>' : '') +
        rows.map(n => `<button type="button" class="notif-row inbox-notif${n.read ? '' : ' unread'}" data-inbox-id="${esc(n.id)}" data-post="${esc(n.meta?.post_id || '')}" data-link="${esc(n.tautan || '')}"><span class="inbox-notif-icon" aria-hidden="true">${iconFor(n)}</span><span class="notif-copy"><b>${esc(n.judul || 'Pembaruan Jumantik')}</b><span>${esc(n.isi || '')}</span><small>${esc(ago(new Date(n.dibuat_at || n.dibuatAt || Date.now()).getTime()))}</small></span>${n.read ? '' : '<i class="notif-dot" aria-hidden="true"></i>'}</button>`).join('');
      $('#notifAll')?.addEventListener('click', async () => { try { await services.markAllInboxRead(); await refreshBadge(); openNotifications(); } catch (e) { toast(e.message, 'error'); } });
      box.querySelectorAll('[data-inbox-id]').forEach(b => b.addEventListener('click', async () => {
        const id = b.dataset.inboxId, link = b.dataset.link || '';
        let post = b.dataset.post;
        const validPost = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!post && link) { try { const u = new URL(link, location.href); post = u.searchParams.get('post') || new URLSearchParams((u.hash.split('?')[1] || '')).get('post') || ''; } catch {} }
        if (services.markInboxRead) services.markInboxRead(id).then(refreshBadge).catch(() => {});
        closeModal();
        if (validPost.test(post || '')) navigate('dashboard', { post });
        else if (link) window.dispatchEvent(new CustomEvent('jumantik:open-url', { detail: link }));
        else navigate('dashboard');
      }));
    } catch (e) { const box = $('#notifBox'); if (box) box.innerHTML = `<div class="empty-state"><b>Notifikasi belum bisa dimuat</b>${esc(e.message)}</div>`; }
  }

  /* ---------- Fokus ke satu postingan (dari tautan/notifikasi) ---------- */
  async function focusPost(id) {
    let a = el(id);
    if (!a) {
      try { const p = await services.getFeedPost(id); if (p) { prepend([p]); a = el(id); } else toast('Postingan sudah tidak tersedia.', 'info', { judul: 'Tidak ditemukan' }); }
      catch (e) { toast(e.message, 'error'); }
    }
    if (a) { a.scrollIntoView({ behavior: 'smooth', block: 'center' }); a.classList.add('flash'); setTimeout(() => a.classList.remove('flash'), 2200); }
  }

  /* ---------- Pemasangan event ---------- */
  function wireEmpty() { $('#feedFirst')?.addEventListener('click', () => { window.scrollTo({ top: 0, behavior: 'smooth' }); $('#composeText')?.focus(); }); }
  function wireComposer() {
    const box = $('#composer'), text = $('#composeText'), submit = $('#composeSubmit'), count = $('#composeCount'), err = $('#composeError');
    const sync = () => {
      text.style.height = 'auto'; text.style.height = Math.min(text.scrollHeight, 180) + 'px';
      const left = 5000 - text.value.length; count.textContent = left < 500 ? String(left) : '';
      submit.disabled = !(text.value.trim() || S.photo);
      box.classList.toggle('open', document.activeElement === text || !!text.value || !!S.photo);
    };
    text.addEventListener('input', () => { err.textContent = ''; sync(); });
    text.addEventListener('focus', sync); text.addEventListener('blur', () => setTimeout(sync, 120));
    $('#composePhotoBtn').addEventListener('click', () => $('#composeFile').click());
    $('#composeFile').addEventListener('change', async e => {
      const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
      err.textContent = '';
      try {
        S.photo = await prepareImage(f);
        const prev = $('#composePreview'), img = prev.querySelector('img'); if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src);
        img.src = URL.createObjectURL(S.photo); prev.hidden = false;
      } catch (x) { err.textContent = x.message; }
      sync();
    });
    $('#composeRemovePhoto').addEventListener('click', () => { S.photo = null; $('#composePreview').hidden = true; sync(); });
    submit.addEventListener('click', async () => {
      err.textContent = ''; submit.disabled = true; submit.textContent = 'Menerbitkan…';
      try {
        const post = await services.createFeedPost({ content: text.value, blob: S.photo });
        text.value = ''; S.photo = null; $('#composePreview').hidden = true;
        prepend([post]); toast('Postingan diterbitkan.', 'sukses', { judul: 'Terbit' });
      } catch (x) { err.textContent = x.message; }
      submit.textContent = 'Terbitkan'; sync(); text.blur();
    });
    sync();
  }

  async function onClick(e) {
    const t = e.target.closest('[data-act]'); if (!t) return;
    const a = t.closest('.fp'), act = t.dataset.act;
    if (act === 'zoom') return zoom(t.dataset.src);
    if (!a) return;
    const p = byId(a.dataset.id); if (!p) return;
    if (act === 'more-text') { a.querySelector('.fp-text')?.classList.remove('clamp'); t.remove(); }
    else if (act === 'menu') openMenu(p);
    else if (act === 'share') share(p);
    else if (act === 'comment') openComments(p.id);
    else if (act === 'like') {
      if (S.locks.has(p.id)) return; S.locks.add(p.id);
      const on = !p.reacted; p.reacted = on; p.reacts = Math.max(0, p.reacts + (on ? 1 : -1)); patchPost(p);
      try { await services.setFeedReaction(p.id, on); }
      catch (x) { p.reacted = !on; p.reacts = Math.max(0, p.reacts + (on ? -1 : 1)); patchPost(p); toast(x.message, 'error'); }
      S.locks.delete(p.id);
    }
    else if (act === 'reply') { S.replyTo[p.id] = t.dataset.cid; a.querySelector('[data-comments]').innerHTML = threadHtml(p.id); a.querySelector('.cm-form input')?.focus(); }
    else if (act === 'cancel-reply') { delete S.replyTo[p.id]; a.querySelector('[data-comments]').innerHTML = threadHtml(p.id); }
    else if (act === 'del-comment') {
      try {
        await services.removeFeedComment(t.dataset.cid);
        const gone = new Set([t.dataset.cid, ...(S.comments[p.id] || []).filter(c => c.parent === t.dataset.cid).map(c => c.id)]);
        S.comments[p.id] = (S.comments[p.id] || []).filter(c => !gone.has(c.id)); p.comments = Math.max(0, p.comments - gone.size);
        a.querySelector('[data-comments]').innerHTML = threadHtml(p.id); patchPost(p);
      } catch (x) { toast(x.message, 'error'); }
    }
  }
  async function onSubmit(e) {
    const f = e.target.closest('[data-cform]'); if (!f) return;
    e.preventDefault();
    const id = f.dataset.cform, p = byId(id), input = f.elements.text, btn = f.querySelector('button'); if (!p) return;
    btn.disabled = true;
    try {
      const c = await services.addFeedComment(id, input.value, S.replyTo[id] || null);
      (S.comments[id] ||= []).push(c); delete S.replyTo[id]; p.comments += 1;
      el(id).querySelector('[data-comments]').innerHTML = threadHtml(id); patchPost(p);
    } catch (x) { toast(x.message, 'error'); btn.disabled = false; }
  }

  function wire() {
    const wrap = $('#feedWrap'); if (!wrap) return;
    wireComposer(); wireEmpty(); observe();
    wrap.addEventListener('click', onClick); wrap.addEventListener('submit', onSubmit);
    $('#newPill')?.addEventListener('click', () => { const fresh = S.pending; S.pending = []; showPill(); window.scrollTo({ top: 0, behavior: 'smooth' }); prepend(fresh); });
    if (state.focusPost) { const id = state.focusPost; state.focusPost = null; focusPost(id); }
  }

  /* ---------- Siklus hidup ---------- */
  function start() {
    stop(); refreshBadge();
    S.stop = services.subscribeFeed?.({ onFeed: schedule, onNotif: refreshBadge }) || null;
  }
  function stop() { S.stop?.(); S.stop = null; S.unread = 0; S.members = {}; S.comments = {}; S.openThread.clear(); S.replyTo = {}; paintBadge(); }

  return { page, loadingHtml, wire, refresh, start, stop, refreshBadge, openNotifications };
}
