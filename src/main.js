import { UI_ICONS } from './data/assets.js';
import { store } from './state/store.js';
import { hydrateCustomHtmlFrames, renderStorefrontHtml } from './components/storefront.js';
import { renderBuilderPanel } from './components/builder.js';
import { openAssetPlayerModal } from './components/playerModal.js';
import { openCartDrawer, openCheckoutModal } from './components/checkoutModal.js';
import { openAdminAuthModal, openOrderLookupModal } from './components/authModal.js';
import { detectAssetTypeFromFile, downloadAssetPackage, escapeHtml, showToast } from './utils/dom.js';
import { exportConfigJson, exportPublicConfigJson, exportStandaloneGitHubHtml } from './utils/exporter.js';
import { dbSaveFileBlob } from './services/db.js';
import { notifyExternalApps } from './services/cloudSync.js';

const appShell = document.getElementById('appShell');
const topbarEl = document.getElementById('studioTopbar');
const builderSidebarEl = document.getElementById('builderSidebar');
const viewportFrameEl = document.getElementById('viewportFrame');
const mainModal = document.getElementById('mainModal');
const mainModalDialog = document.getElementById('mainModalDialog');
const cartDrawer = document.getElementById('cartDrawer');

const VISITOR_THEMES = [
  { id: 'atelier', label: 'Warm', dot: '#C4532E' },
  { id: 'nordic', label: 'Nordic', dot: '#1D4ED8' },
  { id: 'botanical', label: 'Forest', dot: '#1E6B45' },
  { id: 'obsidian', label: 'Gelap', dot: '#1D1C1A' }
];

let stagedUserFiles = [];

function detectDeviceType() {
  const w = window.innerWidth;
  if (w < 640) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

function applyThemeAttributes(state) {
  const inStudioRole = store.isAdminAuthorized();
  const showStudio = inStudioRole && state.ui.adminViewMode === 'studio';
  const device = detectDeviceType();
  const effectiveVp = !showStudio ? 'desktop' : (state.ui.viewport === 'auto' ? 'desktop' : state.ui.viewport);

  document.documentElement.setAttribute('data-theme', state.theme.palette);
  document.documentElement.setAttribute('data-font', state.theme.fontPairing);
  document.documentElement.setAttribute('data-radius', state.theme.radius);
  document.documentElement.setAttribute('data-device', device);
  appShell.className = `app-shell ${showStudio ? 'mode-studio' : 'mode-live'}`;
  viewportFrameEl.className = `viewport-frame vp-${effectiveVp}`;
}

function renderTopbar(state) {
  const inStudioRole = store.isAdminAuthorized();
  const isOwner = store.isOwnerAuthorized();
  const isDemo = store.isDemoMode();
  const device = detectDeviceType();

  if (!inStudioRole) {
    topbarEl.innerHTML = `
      <div class="topbar-left">
        <div class="brand-mark">
          <span class="brand-icon">${UI_ICONS.logo}</span>
          <span class="brand-title-text">${escapeHtml(state.header.creatorName)}</span>
        </div>
      </div>

      <div class="topbar-center">
        <div class="segmented visitor-theme-picker" role="group" aria-label="Pilih Tema Tampilan">
          ${VISITOR_THEMES.map(t => `
            <button type="button" class="segmented-btn ${state.theme.palette === t.id ? 'is-active' : ''}" data-visitor-theme="${t.id}">
              <span style="width:10px;height:10px;border-radius:50%;background:${t.dot};display:inline-block"></span>
              <span>${t.label}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="topbar-right">
        <select class="btn btn-sm mobile-theme-select" id="mobileThemeSelect" aria-label="Pilih Tema">
          ${VISITOR_THEMES.map(t => `<option value="${t.id}" ${state.theme.palette === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}
        </select>
        <button type="button" class="btn btn-sm hide-xs" id="toggleCurrencyBtn">${state.ui.currency === 'IDR' ? 'Rp IDR' : '$ USD'}</button>
        <button type="button" class="btn btn-sm" id="openOrderLookupBtn">Pesanan</button>
        <button type="button" class="btn btn-sm btn-primary cart-btn" id="openCartBtn" aria-label="Keranjang Belanja">
          ${UI_ICONS.cart}
          <span class="hide-xs">Keranjang</span>
          ${state.cart.length ? `<span class="cart-count">${state.cart.length}</span>` : ''}
        </button>
        <button type="button" class="btn btn-sm btn-ghost" id="openAdminLoginBtn" title="Mode Demo / Login Pemilik">
          🔒 <span class="hide-xs">Studio</span>
        </button>
      </div>
    `;

    topbarEl.querySelectorAll('[data-visitor-theme]').forEach(btn => btn.addEventListener('click', () => store.mutate(s => { s.theme.palette = btn.dataset.visitorTheme; })));
    document.getElementById('mobileThemeSelect')?.addEventListener('change', e => store.mutate(s => { s.theme.palette = e.target.value; }));
    document.getElementById('openAdminLoginBtn')?.addEventListener('click', openAdminAuthModal);
  } else {
    const pendingCount = state.orders.filter(o => o.status === 'Menunggu Verifikasi').length;
    topbarEl.innerHTML = `
      <div class="topbar-left">
        <button type="button" class="btn btn-icon mobile-builder-toggle" id="mobileBuilderToggle" aria-label="Buka Editor">${UI_ICONS.sliders}</button>
        <div class="brand-mark">
          <span class="brand-icon">${UI_ICONS.logo}</span>
          <span class="hide-xs">KaryaLink</span>
          ${isDemo ? `<span class="badge badge-accent">🧪 Demo Sandbox</span>` : `<span class="badge badge-success">🛡 Pemilik</span>`}
        </div>
      </div>

      <div class="topbar-center">
        <div class="segmented" role="group" aria-label="Mode Studio">
          <button type="button" class="segmented-btn ${state.ui.adminViewMode === 'studio' ? 'is-active' : ''}" data-set-admin-mode="studio">${UI_ICONS.edit} Studio</button>
          <button type="button" class="segmented-btn ${state.ui.adminViewMode === 'visitor_preview' ? 'is-active' : ''}" data-set-admin-mode="visitor_preview">${UI_ICONS.eye} Pengunjung</button>
        </div>

        ${state.ui.adminViewMode === 'studio' ? `
          <div class="segmented vp-switcher" role="group" aria-label="Ukuran Layar">
            <button type="button" class="segmented-btn ${state.ui.viewport === 'auto' ? 'is-active' : ''}" data-set-vp="auto" title="Auto (${device})">Auto</button>
            <button type="button" class="segmented-btn ${state.ui.viewport === 'desktop' ? 'is-active' : ''}" data-set-vp="desktop">${UI_ICONS.desktop}</button>
            <button type="button" class="segmented-btn ${state.ui.viewport === 'tablet' ? 'is-active' : ''}" data-set-vp="tablet">${UI_ICONS.tablet}</button>
            <button type="button" class="segmented-btn ${state.ui.viewport === 'mobile' ? 'is-active' : ''}" data-set-vp="mobile">${UI_ICONS.mobile}</button>
          </div>
        ` : ''}
      </div>

      <div class="topbar-right">
        ${isOwner && pendingCount ? `<button type="button" class="btn btn-sm btn-secondary hide-xs" id="jumpPendingBtn">⏳ ${pendingCount}</button>` : ''}
        ${isOwner ? `<button type="button" class="btn btn-sm hide-xs" id="openGithubExportBtn">${UI_ICONS.github} Export</button>` : ''}
        <button type="button" class="btn btn-sm btn-danger" id="adminLogoutBtn">${isDemo ? 'Keluar Demo' : 'Keluar'}</button>
      </div>
    `;

    topbarEl.querySelectorAll('[data-set-admin-mode]').forEach(btn => btn.addEventListener('click', () => store.mutate(s => { s.ui.adminViewMode = btn.dataset.setAdminMode; })));
    topbarEl.querySelectorAll('[data-set-vp]').forEach(btn => btn.addEventListener('click', () => store.mutate(s => { s.ui.viewport = btn.dataset.setVp; })));
    document.getElementById('mobileBuilderToggle')?.addEventListener('click', () => builderSidebarEl.classList.toggle('is-open'));
    document.getElementById('jumpPendingBtn')?.addEventListener('click', () => store.mutate(s => { s.ui.adminViewMode = 'studio'; s.ui.builderTab = 'security'; }));
    document.getElementById('openGithubExportBtn')?.addEventListener('click', openGithubPublishModal);
    document.getElementById('adminLogoutBtn')?.addEventListener('click', () => {
      if (isDemo) {
        store.exitDemoSandbox();
        showToast('Keluar dari Mode Demo — Data situs asli tetap utuh.');
      } else {
        store.mutate(s => { store.logAudit(s.auth.session?.identity || 'Owner', 'Logout Pemilik'); s.auth.session = null; });
        showToast('Sesi Pemilik ditutup. Kembali ke tampilan Pengunjung.');
      }
    });
  }

  document.getElementById('toggleCurrencyBtn')?.addEventListener('click', () => store.mutate(s => { s.ui.currency = s.ui.currency === 'IDR' ? 'USD' : 'IDR'; }));
  document.getElementById('openOrderLookupBtn')?.addEventListener('click', () => openOrderLookupModal());
  document.getElementById('openCartBtn')?.addEventListener('click', () => openCartDrawer(ids => openCheckoutModal(ids)));
}

function renderStorefrontOnly() {
  const state = store.getState();
  applyThemeAttributes(state);
  viewportFrameEl.innerHTML = renderStorefrontHtml(state, stagedUserFiles);
  hydrateCustomHtmlFrames(viewportFrameEl, state);
  wireStorefrontEvents();
}

function addUserFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  files.forEach(f => {
    const det = detectAssetTypeFromFile(f.name);
    stagedUserFiles.push({ name: f.name, size: f.size, type: det.type, formatLabel: det.formatLabel, rawFile: f });
  });
  showToast(`${files.length} file siap diunggah ke Storage DB.`);
  renderStorefrontOnly();
}

function wireStorefrontEvents() {
  viewportFrameEl.querySelectorAll('[data-action="select-category"]').forEach(btn => btn.addEventListener('click', () => store.mutate(s => { s.ui.selectedCategory = btn.dataset.category; })));
  const searchInp = viewportFrameEl.querySelector('#storefrontSearchInput');
  searchInp?.addEventListener('input', e => {
    const pos = e.target.selectionStart;
    store.mutate(s => { s.ui.searchQuery = e.target.value; }, { silent: true });
    renderStorefrontOnly();
    const nextInp = viewportFrameEl.querySelector('#storefrontSearchInput');
    if (nextInp) { nextInp.focus(); nextInp.setSelectionRange(pos, pos); }
  });
  viewportFrameEl.querySelector('#priceFilterSelect')?.addEventListener('change', e => store.mutate(s => { s.ui.priceFilter = e.target.value; }));
  viewportFrameEl.querySelectorAll('[data-action="set-card-layout"]').forEach(btn => btn.addEventListener('click', () => store.mutate(s => { s.theme.cardLayout = btn.dataset.layout; })));
  viewportFrameEl.querySelectorAll('[data-action="toggle-wish"]').forEach(btn => btn.addEventListener('click', e => {
    e.stopPropagation();
    const id = btn.dataset.id;
    const wished = store.getState().wishlist.includes(id);
    store.mutate(s => { s.wishlist = wished ? s.wishlist.filter(x => x !== id) : [...s.wishlist, id]; });
  }));
  viewportFrameEl.querySelectorAll('[data-action="open-player"]').forEach(el => el.addEventListener('click', () => openAssetPlayerModal(el.dataset.id, ids => openCheckoutModal(ids))));
  viewportFrameEl.querySelectorAll('[data-action="download-free"]').forEach(btn => btn.addEventListener('click', () => {
    const asset = store.getState().assets.find(a => a.id === btn.dataset.id);
    if (!asset) return;
    store.mutate(s => { const t = s.assets.find(a => a.id === btn.dataset.id); if (t) t.downloads = (t.downloads || 0) + 1; s.visitorBar.totalDownloads += 1; });
    downloadAssetPackage(asset, store.getState());
  }));
  viewportFrameEl.querySelectorAll('[data-action="toggle-cart"]').forEach(btn => btn.addEventListener('click', () => {
    const id = btn.dataset.id;
    const exists = store.getState().cart.includes(id);
    store.mutate(s => { s.cart = exists ? s.cart.filter(x => x !== id) : [...s.cart, id]; });
  }));
  viewportFrameEl.querySelectorAll('[data-action="buy-now"]').forEach(btn => btn.addEventListener('click', () => openCheckoutModal([btn.dataset.id])));
  viewportFrameEl.querySelectorAll('[data-action="open-order-lookup"]').forEach(el => el.addEventListener('click', e => { e.preventDefault(); openOrderLookupModal(); }));
  viewportFrameEl.querySelector('[data-action="newsletter-submit"]')?.addEventListener('submit', e => { e.preventDefault(); e.target.reset(); showToast('Email terdaftar!'); });

  // Multi-File Upload -> Saves binary blobs to IndexedDB Storage!
  const multiInput = viewportFrameEl.querySelector('#userMultiFileInput');
  const dropzone = viewportFrameEl.querySelector('#userDropzone');
  multiInput?.addEventListener('change', e => addUserFiles(e.target.files));
  if (dropzone) {
    dropzone.addEventListener('dragover', e => { e.preventDefault(); dropzone.classList.add('is-drag'); });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-drag'));
    dropzone.addEventListener('drop', e => { e.preventDefault(); dropzone.classList.remove('is-drag'); addUserFiles(e.dataTransfer.files); });
  }
  viewportFrameEl.querySelectorAll('[data-remove-staged]').forEach(btn => btn.addEventListener('click', () => { stagedUserFiles.splice(Number(btn.dataset.removeStaged), 1); renderStorefrontOnly(); }));
  viewportFrameEl.querySelector('#userMultiUploadForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const sender = viewportFrameEl.querySelector('#userUploadSender').value.trim();
    const note = viewportFrameEl.querySelector('#userUploadNote').value.trim();
    if (!stagedUserFiles.length) return showToast('Pilih minimal 1 file dulu.');

    const savedMetaList = [];
    for (const sf of stagedUserFiles) {
      let recId = '';
      if (sf.rawFile && !store.isDemoMode()) {
        const rec = await dbSaveFileBlob(sf, sf.rawFile);
        recId = rec.id;
      }
      savedMetaList.push({ name: sf.name, size: sf.size, type: sf.type, dbFileId: recId });
    }
    stagedUserFiles = [];
    store.mutate(s => {
      s.userUploadTool.submissions.unshift({
        id: 'sub-' + Date.now(), sender, note,
        date: new Date().toISOString().slice(0, 16).replace('T', ' '),
        files: savedMetaList
      });
      store.logAudit(sender, `Mengunggah ${savedMetaList.length} file ke IndexedDB Storage`);
    });
    notifyExternalApps(store.getState().integrations, 'UPLOAD_FILE', {
      buyer: sender,
      text: `${sender} mengunggah ${savedMetaList.length} file (${savedMetaList.map(x => x.name).join(', ')}): ${note}`
    });
    showToast(`${savedMetaList.length} file tersimpan di Storage DB!`);
  });
}

function openGithubPublishModal() {
  mainModalDialog.className = 'modal-dialog modal-md';
  mainModalDialog.innerHTML = `
    <div class="modal-header">
      <div><h3 class="modal-title">Publikasikan &amp; Ekspor ke GitHub Pages</h3></div>
      <button type="button" class="btn btn-icon btn-ghost" data-close-modal aria-label="Tutup">${UI_ICONS.close}</button>
    </div>
    <div class="modal-body" style="display:flex;flex-direction:column;gap:14px">
      <div class="builder-section" style="border-color:var(--accent-secondary)">
        <strong style="font-size:13px">🌐 Publikasikan ke Semua Pengunjung (Tanpa Login)</strong>
        <p style="margin:0;font-size:12px;color:var(--text-secondary)">Unduh <code>public-config.json</code> lalu upload ke root repo GitHub Pages Anda. Setiap pengunjung yang membuka website tanpa login akan <strong>otomatis melihat semua aset &amp; perubahan terbaru</strong> (atau hubungkan Supabase di tab <em>DB &amp; Cloud</em> agar sinkron real-time tanpa upload ulang).</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-secondary" id="btnExportPublicJson">${UI_ICONS.download} Publikasikan public-config.json</button>
          <button type="button" class="btn btn-primary" id="btnExportHtml">${UI_ICONS.download} Unduh index.html Mandiri</button>
        </div>
      </div>
      <div class="builder-section">
        <strong style="font-size:12.5px">Backup &amp; Pulihkan Konfigurasi</strong>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn" id="btnExportJson">${UI_ICONS.download} Backup JSON</button>
          <label class="btn" style="cursor:pointer">Impor JSON<input type="file" id="inpImportJson" accept=".json" hidden /></label>
        </div>
      </div>
    </div>
    <div class="modal-footer"><button type="button" class="btn" data-close-modal>Tutup</button></div>
  `;
  mainModal.classList.add('is-open');
  document.getElementById('btnExportPublicJson')?.addEventListener('click', () => exportPublicConfigJson(store.getState()));
  document.getElementById('btnExportHtml')?.addEventListener('click', () => exportStandaloneGitHubHtml(store.getState()));
  document.getElementById('btnExportJson')?.addEventListener('click', () => exportConfigJson(store.getState()));
  document.getElementById('inpImportJson')?.addEventListener('change', e => {
    const f = e.target.files?.[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { try { store.importConfig(JSON.parse(r.result)); mainModal.classList.remove('is-open'); showToast('Backup JSON dimuat!'); } catch (err) { showToast(err.message); } };
    r.readAsText(f);
  });
}

function renderAll() {
  const state = store.getState();
  applyThemeAttributes(state);
  renderTopbar(state);
  if (store.isAdminAuthorized()) {
    renderBuilderPanel(builderSidebarEl, { onLiveUpdate: renderStorefrontOnly, onFullRender: renderAll });
  } else {
    builderSidebarEl.innerHTML = '';
    builderSidebarEl.classList.remove('is-open');
  }
  renderStorefrontOnly();
}

let resizeTimer = null;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => applyThemeAttributes(store.getState()), 120); });

document.addEventListener('click', e => {
  if (e.target.closest('[data-close-modal]') || e.target === mainModal) { mainModal.classList.remove('is-open'); mainModalDialog.innerHTML = ''; }
  if (e.target.closest('[data-close-drawer]') || e.target === cartDrawer) { cartDrawer.classList.remove('is-open'); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { mainModal.classList.remove('is-open'); mainModalDialog.innerHTML = ''; cartDrawer.classList.remove('is-open'); }
});

store.subscribe(renderAll);
// Auto-connect to IndexedDB on boot
store.initDatabase();
