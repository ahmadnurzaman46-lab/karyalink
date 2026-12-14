import { UI_ICONS } from '../data/assets.js';
import { formatPrice, store } from '../state/store.js';
import { copyText, downloadAssetPackage, escapeHtml, showToast } from '../utils/dom.js';
import { generateQrSvg } from '../utils/qr.js';
import { createMathChallenge, generateLicenseKey, generateUniqueCode, sha256Hex } from '../utils/security.js';
import { notifyExternalApps } from '../services/cloudSync.js';

const VOUCHERS = {
  OPENSOURCE10: { discountPct: 10, label: 'Diskon Open Source 10%' },
  KARYA20: { discountPct: 20, label: 'Diskon Kreator 20%' },
  GRATIS: { discountPct: 100, label: 'Demo Gratis 100%' }
};

export function openCartDrawer(onProceedCheckout) {
  const state = store.getState();
  const backdrop = document.getElementById('cartDrawer');
  const panel = document.getElementById('cartDrawerPanel');

  const items = state.cart
    .map(id => state.assets.find(a => a.id === id))
    .filter(Boolean);

  const subtotal = items.reduce((sum, a) => sum + (Number(a.priceIdr) || 0), 0);

  panel.innerHTML = `
    <div class="modal-header">
      <h3 class="modal-title">Keranjang Belanja (${items.length})</h3>
      <button type="button" class="btn btn-icon btn-ghost" data-close-drawer aria-label="Tutup">${UI_ICONS.close}</button>
    </div>
    <div class="modal-body">
      ${items.length === 0 ? `
        <div style="text-align:center;padding:42px 16px;color:var(--text-muted)">
          <p style="margin:0 0 8px;font-weight:700;color:var(--text-primary)">Keranjang masih kosong</p>
          <p style="margin:0;font-size:13px">Tambahkan game, ikon SVG, atau paket PDF untuk checkout aman melalui DANA, GoPay, ShopeePay, atau PayPal.</p>
        </div>
      ` : `
        <div class="builder-list">
          ${items.map(item => `
            <div class="builder-item">
              <img src="${escapeHtml(item.coverUrl)}" alt="" style="width:52px;height:40px;border-radius:7px;object-fit:cover;flex-shrink:0" />
              <div class="builder-item-info">
                <div class="builder-item-title">${escapeHtml(item.title)}</div>
                <div class="builder-item-sub">${escapeHtml(item.formatLabel)} · <strong>${formatPrice(item.priceIdr, state.ui.currency, state.payments.usdRate)}</strong></div>
              </div>
              <button type="button" class="btn btn-sm btn-danger" data-remove-cart="${escapeHtml(item.id)}" aria-label="Hapus">${UI_ICONS.trash}</button>
            </div>
          `).join('')}
        </div>
      `}
    </div>
    <div class="modal-footer" style="flex-direction:column;align-items:stretch">
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:14px">
        <span style="color:var(--text-secondary)">Subtotal</span>
        <strong style="font-family:var(--font-mono);font-size:17px">${formatPrice(subtotal, state.ui.currency, state.payments.usdRate)}</strong>
      </div>
      <button type="button" class="btn btn-primary btn-lg" id="proceedCheckoutBtn" ${items.length === 0 ? 'disabled style="opacity:.5;cursor:not-allowed"' : ''}>
        Lanjut ke Pembayaran Aman
      </button>
    </div>
  `;

  backdrop.classList.add('is-open');

  panel.querySelectorAll('[data-remove-cart]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.removeCart;
      store.mutate(s => {
        s.cart = s.cart.filter(x => x !== id);
      });
      openCartDrawer(onProceedCheckout);
    });
  });

  document.getElementById('proceedCheckoutBtn')?.addEventListener('click', () => {
    backdrop.classList.remove('is-open');
    onProceedCheckout(items.map(i => i.id));
  });
}

export function openCheckoutModal(assetIds) {
  const state = store.getState();
  const items = assetIds.map(id => state.assets.find(a => a.id === id)).filter(Boolean);
  if (!items.length) return;

  const sec = state.payments.security;
  const enabledWallets = Object.entries(state.payments.wallets)
    .filter(([, w]) => w.enabled)
    .map(([key, w]) => ({ key, ...w }));

  if (!enabledWallets.length) {
    showToast('Belum ada metode pembayaran aktif.');
    return;
  }

  let selectedWalletKey = enabledWallets[0].key;
  let appliedVoucher = null;
  let buyerName = '';
  let buyerEmail = '';
  let refId = '';
  let challengeInput = '';
  let proofFileName = '';
  let agreedTerms = true;

  const orderId = 'KL-' + String(Date.now()).slice(-6);
  const uniqueCode = sec.enableUniqueCode ? generateUniqueCode() : 0;
  const challenge = createMathChallenge();
  let remainingSec = 15 * 60;
  let countdownTimer = null;

  const backdrop = document.getElementById('mainModal');
  const dialog = document.getElementById('mainModalDialog');
  dialog.className = 'modal-dialog modal-md';

  const walletAccent = {
    dana: '#118EEA',
    gopay: '#00AA13',
    shopeepay: '#EE4D2D',
    paypal: '#003087'
  };

  const walletBadgeText = {
    dana: 'DANA',
    gopay: 'GoPay',
    shopeepay: 'SPay',
    paypal: 'PayPal'
  };

  function calcTotals() {
    const subtotal = items.reduce((s, a) => s + (Number(a.priceIdr) || 0), 0);
    const discount = appliedVoucher ? Math.round(subtotal * (appliedVoucher.discountPct / 100)) : 0;
    const baseIdr = Math.max(0, subtotal - discount);
    const appliedUnique = baseIdr > 0 && sec.enableUniqueCode ? uniqueCode : 0;
    const finalIdr = baseIdr + appliedUnique;
    const finalUsd = (finalIdr / (state.payments.usdRate || 16000)).toFixed(2);
    return { subtotal, discount, appliedUnique, finalIdr, finalUsd };
  }

  function startCountdown() {
    if (countdownTimer) clearInterval(countdownTimer);
    countdownTimer = setInterval(() => {
      const el = document.getElementById('checkoutCountdown');
      if (!el || !backdrop.classList.contains('is-open')) {
        clearInterval(countdownTimer);
        return;
      }
      remainingSec = Math.max(0, remainingSec - 1);
      const mm = String(Math.floor(remainingSec / 60)).padStart(2, '0');
      const ss = String(remainingSec % 60).padStart(2, '0');
      el.textContent = `${mm}:${ss}`;
    }, 1000);
  }

  function renderCheckoutForm() {
    const { discount, appliedUnique, finalIdr, finalUsd } = calcTotals();
    const activeWallet = state.payments.wallets[selectedWalletKey];
    const qrPayload = `${activeWallet.label}|${activeWallet.account}|${orderId}|IDR:${finalIdr}|USD:${finalUsd}`;
    const qrSvg = generateQrSvg(qrPayload, walletAccent[selectedWalletKey] || '#1A1715');
    const isPaypal = selectedWalletKey === 'paypal';
    const mm = String(Math.floor(remainingSec / 60)).padStart(2, '0');
    const ss = String(remainingSec % 60).padStart(2, '0');

    dialog.innerHTML = `
      <div class="modal-header">
        <div>
          <h3 class="modal-title">Checkout Aman · #${orderId}</h3>
          <span style="font-size:12px;color:var(--text-muted)">
            🛡 ${sec.verificationMode === 'manual_approval' ? 'Mode Verifikasi Admin (Escrow)' : 'Verifikasi Referensi &amp; Lisensi Instan'} · Batas bayar <strong id="checkoutCountdown" style="font-family:var(--font-mono);color:var(--accent)">${mm}:${ss}</strong>
          </span>
        </div>
        <button type="button" class="btn btn-icon btn-ghost" data-close-modal aria-label="Tutup">${UI_ICONS.close}</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:14px">
        <div class="builder-section" style="gap:7px">
          <div style="font-size:11.5px;font-weight:700;color:var(--text-muted);text-transform:uppercase">Ringkasan Item (${items.length})</div>
          ${items.map(it => `
            <div style="display:flex;justify-content:space-between;font-size:13px">
              <span>${escapeHtml(it.title)}</span>
              <strong style="font-family:var(--font-mono)">${formatPrice(it.priceIdr, state.ui.currency, state.payments.usdRate)}</strong>
            </div>
          `).join('')}
          ${appliedUnique > 0 ? `
            <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--accent-secondary)">
              <span>Kode Unik Anti-Salah Transfer</span>
              <strong style="font-family:var(--font-mono)">+Rp ${appliedUnique}</strong>
            </div>
          ` : ''}
          <div style="display:flex;gap:8px;margin-top:4px">
            <input type="text" id="voucherInput" placeholder="Kode promo (OPENSOURCE10 / GRATIS)" style="flex:1;padding:7px 10px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-surface);font-size:12.5px" />
            <button type="button" class="btn btn-sm" id="applyVoucherBtn">Pakai</button>
          </div>
          ${appliedVoucher ? `<div style="font-size:12px;color:var(--accent-secondary);font-weight:600">✓ ${escapeHtml(appliedVoucher.label)} (-Rp ${discount.toLocaleString('id-ID')})</div>` : ''}
          <div style="display:flex;justify-content:space-between;align-items:baseline;padding-top:8px;border-top:1px solid var(--border-subtle)">
            <strong>Total Transfer Tepat</strong>
            <div style="text-align:right">
              <div style="font-family:var(--font-mono);font-size:18px;font-weight:800;color:var(--accent)">Rp ${finalIdr.toLocaleString('id-ID')}</div>
              <div style="font-family:var(--font-mono);font-size:11.5px;color:var(--text-muted)">≈ $${finalUsd} USD</div>
            </div>
          </div>
        </div>

        <div class="field-row">
          <div class="field">
            <label for="buyerNameInput">Nama Pembeli *</label>
            <input type="text" id="buyerNameInput" value="${escapeHtml(buyerName)}" placeholder="Contoh: Budi Santoso" required />
          </div>
          <div class="field">
            <label for="buyerEmailInput">Email / WhatsApp *</label>
            <input type="text" id="buyerEmailInput" value="${escapeHtml(buyerEmail)}" placeholder="budi@email.com" required />
          </div>
        </div>

        <div>
          <label style="font-size:12px;font-weight:700;color:var(--text-secondary)">Pilih Dompet Digital / Pembayaran</label>
          <div class="wallet-grid">
            ${enabledWallets.map(w => `
              <button type="button" class="wallet-option ${w.key === selectedWalletKey ? 'is-selected' : ''}" data-select-wallet="${w.key}">
                <span class="wallet-logo-pill wallet-${w.key}">${walletBadgeText[w.key] || w.label}</span>
                <div>
                  <div style="font-weight:700;font-size:13.5px">${escapeHtml(w.label)}</div>
                  <div style="font-size:11.5px;color:var(--text-muted)">${w.key === 'paypal' ? 'USD · Global' : 'IDR · Instan'}</div>
                </div>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="qr-checkout-box">
          <div class="qr-svg-frame">${qrSvg}</div>
          <div style="flex:1;min-width:200px;display:flex;flex-direction:column;gap:7px">
            <div style="display:flex;align-items:center;gap:8px">
              <span class="badge badge-accent">${escapeHtml(activeWallet.label)}</span>
              <span style="font-size:12px;color:var(--text-muted)">${escapeHtml(activeWallet.holder)}</span>
            </div>
            <div style="font-family:var(--font-mono);font-size:14px;font-weight:700">${escapeHtml(activeWallet.account)}</div>
            <div style="font-size:12px;color:var(--text-secondary)">
              ${isPaypal
                ? `Kirim tepat <strong>$${finalUsd} USD</strong> via PayPal.me atau pindai QR.`
                : `Transfer tepat hingga 3 digit terakhir: <strong>Rp ${finalIdr.toLocaleString('id-ID')}</strong>.`
              }
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" class="btn btn-sm" id="copyWalletBtn">${UI_ICONS.copy} Salin Nomor</button>
              ${isPaypal ? `<a class="btn btn-sm btn-secondary" href="https://${escapeHtml(activeWallet.account.replace(/^https?:\/\//, ''))}/${finalUsd}" target="_blank" rel="noopener noreferrer">Buka PayPal.me ${UI_ICONS.external}</a>` : ''}
            </div>
          </div>
        </div>

        <div class="builder-section" style="gap:10px">
          <div style="font-size:12px;font-weight:800;color:var(--accent-secondary)">🛡 Verifikasi Keamanan Pembelian</div>
          <div class="field-row">
            <div class="field">
              <label for="refIdInput">No. Referensi Transaksi ${sec.requireRefId && finalIdr > 0 ? '*' : '(Opsional)'}</label>
              <input type="text" id="refIdInput" value="${escapeHtml(refId)}" placeholder="mis: DANA-8829104" />
            </div>
            <div class="field">
              <label>Bukti Transfer (Opsional)</label>
              <label class="file-drop" style="padding:7px 10px;font-size:11.5px">
                ${proofFileName ? `✓ ${escapeHtml(proofFileName)}` : 'Unggah Screenshot Bukti'}
                <input type="file" id="proofUploadInput" accept="image/*" hidden />
              </label>
            </div>
          </div>
          ${sec.requireHumanChallenge ? `
            <div class="field">
              <label for="challengeInput">Verifikasi Keamanan (Anti-Bot Open Source): Berapa hasil <strong>${challenge.question}</strong>? *</label>
              <input type="number" id="challengeInput" value="${escapeHtml(challengeInput)}" placeholder="Ketik jawaban angka..." style="max-width:200px" />
            </div>
          ` : ''}
          <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text-secondary);cursor:pointer">
            <input type="checkbox" id="chkTerms" ${agreedTerms ? 'checked' : ''} />
            <span>Saya menyetujui lisensi penggunaan aset digital &amp; kuota unduh (${sec.maxDownloadsPerOrder}x per lisensi).</span>
          </label>
          <div id="checkoutErr" style="font-size:12px;color:var(--danger);font-weight:600;display:none"></div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn" data-close-modal>Batal</button>
        <button type="button" class="btn btn-primary btn-lg" id="confirmPaymentBtn">
          ${sec.verificationMode === 'manual_approval' ? '🛡 Kirim Bukti untuk Verifikasi Admin' : '✓ Verifikasi &amp; Terbitkan Lisensi'}
        </button>
      </div>
    `;

    backdrop.classList.add('is-open');

    document.getElementById('buyerNameInput').addEventListener('input', e => { buyerName = e.target.value; });
    document.getElementById('buyerEmailInput').addEventListener('input', e => { buyerEmail = e.target.value; });
    document.getElementById('refIdInput').addEventListener('input', e => { refId = e.target.value; });
    document.getElementById('challengeInput')?.addEventListener('input', e => { challengeInput = e.target.value; });
    document.getElementById('chkTerms').addEventListener('change', e => { agreedTerms = e.target.checked; });
    document.getElementById('proofUploadInput').addEventListener('change', e => {
      const f = e.target.files?.[0];
      if (f) { proofFileName = f.name; renderCheckoutForm(); }
    });

    dialog.querySelectorAll('[data-select-wallet]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedWalletKey = btn.dataset.selectWallet;
        renderCheckoutForm();
      });
    });

    document.getElementById('applyVoucherBtn')?.addEventListener('click', () => {
      const code = (document.getElementById('voucherInput').value || '').trim().toUpperCase();
      if (VOUCHERS[code]) {
        appliedVoucher = VOUCHERS[code];
        showToast(`Kode promo ${code} aktif!`);
        renderCheckoutForm();
      } else {
        showToast('Kode tidak ditemukan. Coba: OPENSOURCE10, KARYA20, atau GRATIS');
      }
    });

    document.getElementById('copyWalletBtn')?.addEventListener('click', () => {
      copyText(activeWallet.account, `Akun ${activeWallet.label} disalin!`);
    });

    document.getElementById('confirmPaymentBtn')?.addEventListener('click', async () => {
      const errEl = document.getElementById('checkoutErr');
      const showErr = msg => { errEl.textContent = msg; errEl.style.display = 'block'; };

      if (!buyerName.trim() || !buyerEmail.trim()) {
        return showErr('Mohon isi Nama Pembeli dan Email/WhatsApp terlebih dahulu.');
      }
      if (sec.requireRefId && finalIdr > 0 && refId.trim().length < 4) {
        return showErr('Mohon masukkan Nomor Referensi transaksi e-wallet (minimal 4 karakter) untuk keamanan pembelian.');
      }
      if (sec.requireHumanChallenge && Number(challengeInput) !== challenge.answer) {
        return showErr(`Jawaban verifikasi keamanan belum tepat (${challenge.question} = ?).`);
      }
      if (!agreedTerms) {
        return showErr('Centang persetujuan lisensi aset digital untuk melanjutkan.');
      }

      const isManual = sec.verificationMode === 'manual_approval' && finalIdr > 0;
      const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const licenseKey = isManual ? `PENDING-${orderId}` : generateLicenseKey(orderId, buyerEmail.trim());
      const integrityHash = (await sha256Hex(`${orderId}|${licenseKey}|${finalIdr}`)).slice(0, 16);

      store.mutate(s => {
        s.orders.unshift({
          id: orderId,
          date: nowStr,
          buyerName: buyerName.trim(),
          buyerEmail: buyerEmail.trim(),
          method: activeWallet.label,
          refId: refId.trim() || 'FREE-DEMO',
          uniqueCode: appliedUnique,
          licenseKey,
          integrityHash,
          proofFileName,
          assetIds: items.map(i => i.id),
          items: items.map(i => i.title),
          totalIdr: finalIdr,
          status: isManual ? 'Menunggu Verifikasi' : 'Lunas',
          downloadsLeft: sec.maxDownloadsPerOrder
        });
        if (!isManual) {
          items.forEach(it => {
            const target = s.assets.find(a => a.id === it.id);
            if (target) target.downloads = (target.downloads || 0) + 1;
          });
          s.visitorBar.totalDownloads = (s.visitorBar.totalDownloads || 0) + items.length;
        }
        s.cart = s.cart.filter(id => !assetIds.includes(id));
        store.logAudit(buyerEmail.trim(), `Order #${orderId} (${activeWallet.label}, Rp ${finalIdr.toLocaleString('id-ID')}) — ${isManual ? 'Menunggu Verifikasi Admin' : 'Terverifikasi'}`);
      });

      notifyExternalApps(store.getState().integrations, 'ORDER_BARU', {
        orderId,
        buyer: buyerName.trim(),
        method: activeWallet.label,
        total: finalIdr,
        text: `Pesanan #${orderId} oleh ${buyerName.trim()} (${activeWallet.label}) — Rp ${finalIdr.toLocaleString('id-ID')} · Ref: ${refId.trim() || '-'}`
      });

      if (countdownTimer) clearInterval(countdownTimer);
      renderReceipt(buyerName.trim(), buyerEmail.trim(), activeWallet.label, finalIdr, finalUsd, licenseKey, integrityHash, isManual);
    });
  }

  function renderReceipt(finalBuyer, finalContact, methodLabel, finalIdr, finalUsd, licenseKey, integrityHash, isManual) {
    const waNum = (store.getState().integrations?.whatsappOrderNumber || '').replace(/[^0-9]/g, '');
    const waText = encodeURIComponent(`Halo, saya sudah transfer pesanan #${orderId} (${methodLabel}, Rp ${finalIdr.toLocaleString('id-ID')}) a.n. ${finalBuyer}. Lisensi: ${licenseKey}`);
    dialog.innerHTML = `
      <div class="modal-header">
        <div>
          <h3 class="modal-title">${isManual ? 'Bukti Pembayaran Diterima' : 'Pembayaran Terverifikasi!'}</h3>
          <span style="font-size:12px;color:${isManual ? 'var(--accent)' : 'var(--accent-secondary)'};font-weight:600">
            ${isManual ? '⏳ Menunggu persetujuan Admin di Panel Keamanan' : '✓ Kunci Lisensi diterbitkan — Aset digital siap diunduh'}
          </span>
        </div>
        <button type="button" class="btn btn-icon btn-ghost" data-close-modal aria-label="Tutup">${UI_ICONS.close}</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:14px">
        <div class="receipt-card" style="display:grid;gap:6px">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <strong style="font-family:var(--font-mono)">#${orderId}</strong>
            <span class="badge ${isManual ? 'badge-accent' : 'badge-success'}">${isManual ? 'MENUNGGU VERIFIKASI' : 'LUNAS'} · ${escapeHtml(methodLabel)}</span>
          </div>
          <div style="font-size:12.5px;color:var(--text-secondary)">Pembeli: <strong style="color:var(--text-primary)">${escapeHtml(finalBuyer)}</strong> (${escapeHtml(finalContact)})</div>
          <div style="font-size:12.5px;color:var(--text-secondary)">Total: <strong style="font-family:var(--font-mono);color:var(--text-primary)">Rp ${finalIdr.toLocaleString('id-ID')} ($${finalUsd})</strong></div>
          <div style="font-size:12.5px;color:var(--text-secondary)">Kunci Lisensi: <code style="font-weight:700;color:var(--accent)">${escapeHtml(licenseKey)}</code></div>
          <div style="font-size:11px;color:var(--text-muted);font-family:var(--font-mono)">SHA-256 Integrity: ${escapeHtml(integrityHash)}</div>
        </div>

        ${isManual ? `
          <div class="builder-section" style="font-size:12.5px;color:var(--text-secondary)">
            Simpan Order ID <strong>#${orderId}</strong>. Setelah Admin menyetujui pembayaranmu di <strong>Admin Studio → Keamanan &amp; Pesanan</strong>, kamu dapat mengunduh file kapan saja lewat tombol <strong>Cek Pesanan</strong> di bilah atas.
          </div>
        ` : `
          <div class="builder-list">
            ${items.map(it => `
              <div class="builder-item">
                <div class="builder-item-info">
                  <div class="builder-item-title">${escapeHtml(it.title)}</div>
                  <div class="builder-item-sub">${escapeHtml(it.formatLabel)}</div>
                </div>
                <button type="button" class="btn btn-sm btn-secondary" data-dl-purchased="${escapeHtml(it.id)}">${UI_ICONS.download} Unduh File</button>
              </div>
            `).join('')}
          </div>
        `}
      </div>
      <div class="modal-footer">
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="btn" id="copyReceiptBtn">${UI_ICONS.copy} Salin Lisensi</button>
          ${waNum ? `<a class="btn btn-secondary" href="https://wa.me/${waNum}?text=${waText}" target="_blank" rel="noopener noreferrer">Konfirmasi WA ${UI_ICONS.external}</a>` : ''}
        </div>
        <button type="button" class="btn btn-primary" data-close-modal>Selesai</button>
      </div>
    `;

    dialog.querySelectorAll('[data-dl-purchased]').forEach(btn => {
      btn.addEventListener('click', () => {
        const asset = store.getState().assets.find(a => a.id === btn.dataset.dlPurchased);
        if (asset) downloadAssetPackage(asset, store.getState());
      });
    });

    document.getElementById('copyReceiptBtn')?.addEventListener('click', () => {
      const text = `Struk KaryaLink #${orderId}\nLisensi: ${licenseKey}\nPembeli: ${finalBuyer}\nMetode: ${methodLabel}\nTotal: Rp ${finalIdr.toLocaleString('id-ID')}`;
      copyText(text, 'Struk & kunci lisensi disalin!');
    });

    showToast(isManual ? 'Pesanan dikirim ke antrean verifikasi Admin!' : 'Lisensi diterbitkan & tercatat di Statistik!');
  }

  renderCheckoutForm();
  startCountdown();
}
