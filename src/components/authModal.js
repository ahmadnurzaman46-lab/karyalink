import { UI_ICONS } from '../data/assets.js';
import { store } from '../state/store.js';
import { copyText, downloadAssetPackage, escapeHtml, showToast } from '../utils/dom.js';
import { downloadBlob } from '../utils/pdf.js';
import {
  clearFailedLogins,
  createSessionToken,
  derivePasswordHash,
  generateRandomHex,
  generateRecoveryCode,
  getLockoutStatus,
  recordFailedLogin
} from '../utils/security.js';

function getPasswordStrength(pw) {
  if (!pw) return { label: '', color: 'var(--text-muted)' };
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/[0-9]/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { label: 'Kekuatan: Lemah (minimal 8 karakter + angka/simbol)', color: 'var(--danger)' };
  if (score <= 2) return { label: 'Kekuatan: Sedang', color: '#B45309' };
  return { label: 'Kekuatan: Kuat ✓', color: 'var(--accent-secondary)' };
}

export function openAdminAuthModal() {
  const backdrop = document.getElementById('mainModal');
  const dialog = document.getElementById('mainModalDialog');
  dialog.className = 'modal-dialog modal-md';

  // Default to Visitor Demo tab so visitors see Demo Sandbox first — NEVER reveal any password!
  let activeTab = 'demo'; // 'demo' | 'owner' | 'recover'

  function render() {
    const state = store.getState();
    const isOwnerSet = !!state.auth.ownerInitialized;
    const lock = getLockoutStatus();

    dialog.innerHTML = `
      <div class="modal-header">
        <div>
          <h3 class="modal-title">Akses Studio &amp; Otorisasi Pemilik</h3>
          <span style="font-size:12px;color:var(--text-muted)">Pengunjung hanya dapat menggunakan Mode Demo Sandbox yang terisolasi</span>
        </div>
        <button type="button" class="btn btn-icon btn-ghost" data-close-modal aria-label="Tutup">${UI_ICONS.close}</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:14px">
        <div class="segmented" style="width:100%">
          <button type="button" class="segmented-btn ${activeTab === 'demo' ? 'is-active' : ''}" style="flex:1;justify-content:center" data-auth-tab="demo">Mode Demo Pengunjung</button>
          <button type="button" class="segmented-btn ${activeTab === 'owner' ? 'is-active' : ''}" style="flex:1;justify-content:center" data-auth-tab="owner">🔒 Login Pemilik</button>
          ${isOwnerSet ? `<button type="button" class="segmented-btn ${activeTab === 'recover' ? 'is-active' : ''}" style="flex:1;justify-content:center" data-auth-tab="recover">Pemulihan</button>` : ''}
        </div>

        ${activeTab === 'demo' ? `
          <div class="builder-section" style="gap:10px;border-color:var(--accent-secondary)">
            <div style="font-size:13px;font-weight:800;color:var(--accent-secondary)">🧪 Mode Demo Sandbox (Aman untuk Pengunjung)</div>
            <p style="margin:0;font-size:12.5px;color:var(--text-secondary)">
              Ingin mencoba cara kerja Studio Pembuat Website? Masuk ke <strong>Mode Demo</strong> untuk menguji editor Header, Banner, HTML, dan Tema secara langsung tanpa risiko merusak situs asli:
            </p>
            <ul style="margin:0;padding-left:18px;font-size:12px;color:var(--text-secondary);display:grid;gap:4px">
              <li>Perubahan hanya berjalan di memori sementara (tidak tersimpan ke Database asli).</li>
              <li>Nomor <strong>E-Wallet (DANA/GoPay/ShopeePay/PayPal)</strong>, Database Cloud, &amp; Pengaturan Keamanan <strong>terkunci otomatis</strong>.</li>
              <li>Saat keluar, website kembali utuh seperti semula.</li>
            </ul>
            <button type="button" class="btn btn-secondary btn-lg" id="enterDemoSandboxBtn">▶ Masuk Mode Demo Studio (Sandbox)</button>
          </div>
        ` : activeTab === 'owner' ? (
          !isOwnerSet ? `
            <div class="builder-section" style="gap:8px;border-color:var(--accent)">
              <strong style="font-size:12.5px">🛡 Aktivasi Pemilik Website Pertama Kali</strong>
              <p style="margin:0;font-size:12px;color:var(--text-secondary)">
                Belum ada akun Pemilik yang terdaftar di database ini. Buat Email &amp; Kata Sandi rahasia kamu sendiri. Setelah aktif, halaman aktivasi ini akan <strong>terkunci permanen</strong> agar pengunjung tidak dapat membajak akun Admin.
              </p>
            </div>
            <form id="ownerSetupForm" autocomplete="off" style="display:flex;flex-direction:column;gap:10px">
              <div class="field">
                <label for="setupOwnerEmail">Email Pemilik *</label>
                <input type="email" id="setupOwnerEmail" placeholder="owner@domainmu.id" required />
              </div>
              <div class="field">
                <label for="setupOwnerPass">Kata Sandi Rahasia Pemilik (Min. 8 karakter) *</label>
                <input type="password" id="setupOwnerPass" autocomplete="new-password" minlength="8" placeholder="••••••••" required />
                <span id="ownerPwStrength" style="font-size:11.5px;font-weight:600"></span>
              </div>
              <div class="field">
                <label for="setupOwnerConfirm">Konfirmasi Kata Sandi *</label>
                <input type="password" id="setupOwnerConfirm" autocomplete="new-password" minlength="8" placeholder="••••••••" required />
              </div>
              <div id="ownerSetupErr" style="font-size:12px;color:var(--danger);font-weight:600;display:none"></div>
              <button type="submit" class="btn btn-primary btn-lg">🔒 Aktifkan Akun Pemilik &amp; Simpan Terenkripsi</button>
            </form>
          ` : `
            ${lock.locked ? `
              <div class="builder-section" style="border-color:var(--danger);color:var(--danger);font-size:12.5px;font-weight:600">
                ⛔ Terlalu banyak percobaan gagal (Anti-Brute-Force). Login dikunci sementara selama <strong>${lock.remainingSec} detik</strong>.
              </div>
            ` : ''}
            <form id="ownerLoginForm" autocomplete="off" style="display:flex;flex-direction:column;gap:11px">
              <div class="field">
                <label for="loginOwnerEmail">Email Pemilik</label>
                <input type="email" id="loginOwnerEmail" placeholder="Masukkan email pemilik..." required ${lock.locked ? 'disabled' : ''} />
              </div>
              <div class="field">
                <label for="loginOwnerPass">Kata Sandi Pemilik</label>
                <input type="password" id="loginOwnerPass" autocomplete="current-password" placeholder="••••••••" required ${lock.locked ? 'disabled' : ''} />
              </div>
              <div id="ownerLoginErr" style="font-size:12px;color:var(--danger);font-weight:600;display:none"></div>
              <button type="submit" class="btn btn-primary btn-lg" ${lock.locked ? 'disabled style="opacity:.5"' : ''}>🔒 Verifikasi &amp; Masuk Pemilik</button>
            </form>
            <p style="margin:0;font-size:11.5px;color:var(--text-muted)">
              Dilindungi PBKDF2-SHA256 (100.000 iterasi) &amp; penguncian otomatis 5x salah. Kata sandi tidak pernah ditampilkan di antarmuka.
            </p>
          `
        ) : `
          <form id="ownerRecoverForm" autocomplete="off" style="display:flex;flex-direction:column;gap:10px">
            <p style="margin:0;font-size:12px;color:var(--text-secondary)">
              Lupa kata sandi? Masukkan <strong>Kode Pemulihan (Recovery Code)</strong> yang kamu unduh saat aktivasi pertama untuk mengatur ulang kata sandi Pemilik.
            </p>
            <div class="field">
              <label for="recCodeInp">Kode Pemulihan (REC-XXXX-XXXX-XXXX) *</label>
              <input type="password" id="recCodeInp" placeholder="••••••••••••" required />
            </div>
            <div class="field">
              <label for="recNewPass">Kata Sandi Baru (Min. 8 karakter) *</label>
              <input type="password" id="recNewPass" minlength="8" placeholder="••••••••" required />
            </div>
            <div id="recErr" style="font-size:12px;color:var(--danger);font-weight:600;display:none"></div>
            <button type="submit" class="btn btn-primary">Reset Kata Sandi Pemilik</button>
          </form>
        `}
      </div>
    `;

    backdrop.classList.add('is-open');

    dialog.querySelectorAll('[data-auth-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.authTab;
        render();
      });
    });

    // Visitor Demo Sandbox Entry
    document.getElementById('enterDemoSandboxBtn')?.addEventListener('click', () => {
      const demoSession = createSessionToken('Pengunjung (Demo Sandbox)', 'demo');
      store.enterDemoSandbox(demoSession);
      backdrop.classList.remove('is-open');
      showToast('Mode Demo Sandbox aktif — Perubahan tidak mengubah Database asli.');
    });

    // First-time Owner Provisioning
    document.getElementById('setupOwnerPass')?.addEventListener('input', e => {
      const st = getPasswordStrength(e.target.value);
      const lbl = document.getElementById('ownerPwStrength');
      lbl.textContent = st.label;
      lbl.style.color = st.color;
    });

    document.getElementById('ownerSetupForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const email = document.getElementById('setupOwnerEmail').value.trim().toLowerCase();
      const pw = document.getElementById('setupOwnerPass').value;
      const cf = document.getElementById('setupOwnerConfirm').value;
      const errEl = document.getElementById('ownerSetupErr');

      if (pw.length < 8) {
        errEl.textContent = 'Kata sandi minimal 8 karakter demi keamanan.';
        errEl.style.display = 'block';
        return;
      }
      if (pw !== cf) {
        errEl.textContent = 'Konfirmasi kata sandi tidak cocok.';
        errEl.style.display = 'block';
        return;
      }

      const salt = generateRandomHex(16);
      const passHash = await derivePasswordHash(pw, salt);
      const recoveryCode = generateRecoveryCode();
      const recoveryHash = await derivePasswordHash(recoveryCode, salt);
      const session = createSessionToken(email, 'owner');

      store.mutate(s => {
        s.auth.ownerInitialized = true;
        s.auth.ownerEmail = email;
        s.auth.ownerSalt = salt;
        s.auth.ownerPassHash = passHash;
        s.auth.recoveryHash = recoveryHash;
        s.auth.session = session;
        s.ui.adminViewMode = 'studio';
        store.logAudit(email, 'Akun Pemilik diaktifkan (PBKDF2-SHA256) — Pendaftaran publik dikunci');
      });

      // Show one-time recovery code download card (never shown again!)
      dialog.innerHTML = `
        <div class="modal-header">
          <h3 class="modal-title">✓ Akun Pemilik Aktif &amp; Terlindungi</h3>
          <button type="button" class="btn btn-icon btn-ghost" data-close-modal aria-label="Tutup">${UI_ICONS.close}</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:12px">
          <div class="builder-section" style="border-color:var(--accent-secondary)">
            <strong style="font-size:13px;color:var(--accent-secondary)">Simpan Kode Pemulihan (Tampil 1x Saja)</strong>
            <p style="margin:0;font-size:12px;color:var(--text-secondary)">
              Unduh atau catat kode pemulihan ini di tempat aman. Kode ini hanya digunakan jika kamu lupa kata sandi Pemilik:
            </p>
            <div class="code-block" style="text-align:center;font-size:15px;font-weight:800;letter-spacing:.06em">${escapeHtml(recoveryCode)}</div>
            <button type="button" class="btn btn-sm btn-secondary" id="dlRecBtn" style="width:fit-content">${UI_ICONS.download} Unduh karyalink-recovery-code.txt</button>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-primary" data-close-modal>Lanjut ke Studio Pemilik</button>
        </div>
      `;
      document.getElementById('dlRecBtn')?.addEventListener('click', () => {
        downloadBlob(new Blob([`KaryaLink Owner Recovery Code\nEmail: ${email}\nRecovery Code: ${recoveryCode}\nSimpan file ini secara rahasia!\n`], { type: 'text/plain' }), 'karyalink-recovery-code.txt');
        showToast('Kode pemulihan diunduh!');
      });
      showToast('Akun Pemilik aktif & tersimpan aman di IndexedDB!');
    });

    // Strict Owner Login (Never hints or reveals password!)
    document.getElementById('ownerLoginForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const errEl = document.getElementById('ownerLoginErr');
      const curLock = getLockoutStatus();
      if (curLock.locked) { render(); return; }

      const email = document.getElementById('loginOwnerEmail').value.trim().toLowerCase();
      const pw = document.getElementById('loginOwnerPass').value;
      const computed = await derivePasswordHash(pw, state.auth.ownerSalt || 'salt');

      if (email !== (state.auth.ownerEmail || '').toLowerCase() || computed !== state.auth.ownerPassHash) {
        const fail = recordFailedLogin();
        store.mutate(s => {
          store.logAudit(email || 'Anonim', `Percobaan login Owner gagal (${fail.attempts}/5)`);
        }, { silent: true });
        if (fail.locked) {
          render();
        } else {
          errEl.textContent = `Kredensial ditolak. Sisa percobaan sebelum kunci sementara: ${5 - fail.attempts}.`;
          errEl.style.display = 'block';
        }
        return;
      }

      clearFailedLogins();
      const session = createSessionToken(email, 'owner');
      store.mutate(s => {
        s.auth.session = session;
        s.ui.adminViewMode = 'studio';
        store.logAudit(email, 'Login Pemilik terverifikasi');
      });
      backdrop.classList.remove('is-open');
      showToast('Otorisasi Pemilik berhasil! Database & Studio terbuka.');
    });

    // Recovery Code Reset
    document.getElementById('ownerRecoverForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const code = document.getElementById('recCodeInp').value.trim().toUpperCase();
      const newPw = document.getElementById('recNewPass').value;
      const errEl = document.getElementById('recErr');
      const hashed = await derivePasswordHash(code, state.auth.ownerSalt || 'salt');
      if (hashed !== state.auth.recoveryHash) {
        errEl.textContent = 'Kode pemulihan tidak valid.';
        errEl.style.display = 'block';
        return;
      }
      const newSalt = generateRandomHex(16);
      const newPassHash = await derivePasswordHash(newPw, newSalt);
      const newRec = generateRecoveryCode();
      const newRecHash = await derivePasswordHash(newRec, newSalt);
      clearFailedLogins();
      store.mutate(s => {
        s.auth.ownerSalt = newSalt;
        s.auth.ownerPassHash = newPassHash;
        s.auth.recoveryHash = newRecHash;
        s.auth.session = createSessionToken(s.auth.ownerEmail, 'owner');
        store.logAudit(s.auth.ownerEmail, 'Reset kata sandi Pemilik via Recovery Code');
      });
      backdrop.classList.remove('is-open');
      showToast('Kata sandi Pemilik berhasil diperbarui!');
    });
  }

  render();
}

export function openOrderLookupModal(prefillQuery = '') {
  const backdrop = document.getElementById('mainModal');
  const dialog = document.getElementById('mainModalDialog');
  dialog.className = 'modal-dialog modal-md';
  let query = prefillQuery;

  function render() {
    const state = store.getState();
    const q = query.trim().toUpperCase();
    const found = q ? state.orders.find(o => o.id.toUpperCase() === q || (o.licenseKey && o.licenseKey.toUpperCase() === q)) : null;

    dialog.innerHTML = `
      <div class="modal-header">
        <div>
          <h3 class="modal-title">Cek Status Pesanan &amp; Unduh Ulang</h3>
          <span style="font-size:12px;color:var(--text-muted)">Masukkan Order ID atau Kunci Lisensi untuk memverifikasi pembelianmu</span>
        </div>
        <button type="button" class="btn btn-icon btn-ghost" data-close-modal aria-label="Tutup">${UI_ICONS.close}</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:14px">
        <form id="lookupOrderForm" style="display:flex;gap:8px">
          <input type="text" id="lookupOrderInput" value="${escapeHtml(query)}" placeholder="Order ID atau Kunci Lisensi..." required style="flex:1;padding:9px 12px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-page);font-family:var(--font-mono);font-size:13px" />
          <button type="submit" class="btn btn-primary">Cek</button>
        </form>
        <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:11.5px;color:var(--text-muted);align-items:center">
          <span>Contoh:</span>
          ${state.orders.slice(0, 3).map(o => `<button type="button" class="badge" style="border:none;cursor:pointer" data-try-oid="${escapeHtml(o.id)}">${escapeHtml(o.id)}</button>`).join('')}
        </div>
        ${q && !found ? `<div class="builder-section" style="text-align:center;color:var(--danger)">Pesanan <code>${escapeHtml(q)}</code> tidak ditemukan.</div>` : ''}
        ${found ? `
          <div class="receipt-card" style="display:flex;flex-direction:column;gap:10px">
            <div style="display:flex;justify-content:space-between;align-items:center"><strong style="font-family:var(--font-mono)">#${escapeHtml(found.id)}</strong><span class="badge ${found.status === 'Lunas' ? 'badge-success' : 'badge-accent'}">${escapeHtml(found.status)}</span></div>
            <div style="font-size:12.5px">Pembeli: <strong>${escapeHtml(found.buyerName)}</strong> (${escapeHtml(found.method)}) · Total: <strong style="font-family:var(--font-mono)">Rp ${Number(found.totalIdr).toLocaleString('id-ID')}</strong></div>
            <div style="font-size:12.5px">Kunci Lisensi: <code style="font-weight:700;color:var(--accent)">${escapeHtml(found.licenseKey || '-')}</code></div>
            ${found.status === 'Lunas' ? `
              <div class="builder-list">${(found.assetIds || []).map(aid => { const asset = state.assets.find(a => a.id === aid); return asset ? `<div class="builder-item"><strong>${escapeHtml(asset.title)}</strong><button type="button" class="btn btn-sm btn-secondary" data-secure-dl="${escapeHtml(asset.id)}">${UI_ICONS.download} Unduh</button></div>` : ''; }).join('')}</div>
              <button type="button" class="btn btn-sm" id="copyLicKeyBtn" style="width:fit-content">${UI_ICONS.copy} Salin Lisensi</button>
            ` : `<div style="font-size:12px;color:var(--text-secondary)">Menunggu verifikasi Pemilik di Panel Keamanan.</div>`}
          </div>
        ` : ''}
      </div>
      <div class="modal-footer"><button type="button" class="btn" data-close-modal>Tutup</button></div>
    `;
    backdrop.classList.add('is-open');
    document.getElementById('lookupOrderForm')?.addEventListener('submit', e => { e.preventDefault(); query = document.getElementById('lookupOrderInput').value; render(); });
    dialog.querySelectorAll('[data-try-oid]').forEach(btn => btn.addEventListener('click', () => { query = btn.dataset.tryOid; render(); }));
    document.getElementById('copyLicKeyBtn')?.addEventListener('click', () => { if (found?.licenseKey) copyText(found.licenseKey, 'Lisensi disalin!'); });
    dialog.querySelectorAll('[data-secure-dl]').forEach(btn => btn.addEventListener('click', () => { const a = store.getState().assets.find(x => x.id === btn.dataset.secureDl); if (a) downloadAssetPackage(a, store.getState()); }));
  }
  render();
}
