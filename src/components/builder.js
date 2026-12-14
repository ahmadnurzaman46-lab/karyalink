import { UI_ICONS } from '../data/assets.js';
import { ASSET_TYPE_META, formatPrice, HTML_WIDGET_PRESETS, store } from '../state/store.js';
import { copyText, detectAssetTypeFromFile, escapeHtml, formatBytes, showToast } from '../utils/dom.js';
import { exportOrdersCsv, exportPublicConfigJson } from '../utils/exporter.js';
import { derivePasswordHash, generateLicenseKey, generateRandomHex } from '../utils/security.js';
import {
  dbDeleteFile,
  dbEstimateQuota,
  dbGetFileBlob,
  dbGetSnapshot,
  dbListFiles,
  dbListSnapshots,
  dbSaveFileBlob
} from '../services/db.js';
import {
  FREE_STORAGE_PROVIDERS,
  GOOGLE_SHEETS_APPS_SCRIPT,
  notifyExternalApps,
  pullStateFromSupabase,
  signInSupabaseAdmin,
  syncStateToSupabase,
  uploadFileToSupabaseStorage
} from '../services/cloudSync.js';
import { downloadBlob } from '../utils/pdf.js';

const BANNER_PRESETS = [
  { name: 'Terracotta', css: 'linear-gradient(125deg, #24373B 0%, #5B3529 56%, #C4532E 100%)' },
  { name: 'Forest', css: 'linear-gradient(125deg, #162B22 0%, #236B48 62%, #6FA582 100%)' },
  { name: 'Nordic', css: 'linear-gradient(125deg, #0F172A 0%, #1D4ED8 65%, #38BDF8 100%)' },
  { name: 'Warm Sand', css: 'linear-gradient(125deg, #3C322A 0%, #8C6D53 58%, #D8C3A5 100%)' }
];

const THEME_PALETTES = [
  { id: 'atelier', name: 'Atelier Warm', dots: ['#FAF8F5', '#1A1715', '#C4532E'] },
  { id: 'nordic', name: 'Nordic Slate', dots: ['#F7F9FC', '#0F172A', '#1D4ED8'] },
  { id: 'botanical', name: 'Botanical Ink', dots: ['#F4F7F3', '#14221A', '#1E6B45'] },
  { id: 'obsidian', name: 'Obsidian Dark', dots: ['#141413', '#F5F2EB', '#E29233'] }
];

function renderDemoLockCard(title, detail) {
  return `
    <div class="builder-section" style="border-color:var(--accent);text-align:center;padding:24px 16px;gap:10px">
      <div style="font-size:26px">🔒</div>
      <strong style="font-size:13.5px">${escapeHtml(title)}</strong>
      <p style="margin:0;font-size:12px;color:var(--text-secondary)">${escapeHtml(detail)}</p>
      <span class="badge badge-accent" style="margin:0 auto">Mode Demo Sandbox · Akses Pemilik Diperlukan</span>
    </div>
  `;
}

export function renderBuilderPanel(container, { onLiveUpdate, onFullRender }) {
  const state = store.getState();
  const isDemo = store.isDemoMode();
  const isOwner = store.isOwnerAuthorized();
  const tab = state.ui.builderTab;
  const pendingCount = state.orders.filter(o => o.status === 'Menunggu Verifikasi').length;

  const tabs = [
    { id: 'header', label: 'Header' },
    { id: 'content', label: 'Isi & Aset' },
    { id: 'html', label: 'HTML' },
    { id: 'community', label: 'Komunitas' },
    { id: 'database', label: 'DB & Cloud' },
    { id: 'theme', label: 'Tema' },
    { id: 'security', label: pendingCount && isOwner ? `Aman (${pendingCount})` : 'Keamanan' },
    { id: 'analytics', label: 'Statistik' }
  ];

  const demoNotice = isDemo
    ? `<div style="padding:9px 12px;background:var(--accent-soft);border-bottom:1px solid var(--border-subtle);font-size:11.5px;color:var(--accent);font-weight:700">
        🧪 Mode Demo Sandbox — Perubahan sementara saja (tidak mengubah Database &amp; E-Wallet asli).
      </div>`
    : `<div style="padding:7px 12px;background:var(--accent-secondary-soft);border-bottom:1px solid var(--border-subtle);font-size:11px;color:var(--accent-secondary);font-weight:700;display:flex;justify-content:space-between;align-items:center">
        <span>🛡 Sesi Pemilik Terenkripsi</span>
        <span id="dbStatusIndicator">${escapeHtml(store.getDbStatus())}</span>
      </div>`;

  let bodyHtml = '';

  if (tab === 'header') {
    bodyHtml = `
      <div class="builder-section" style="border-color:var(--accent)">
        <h4 class="builder-section-title">🖼 Editor Header Banner</h4>
        <div class="field"><label for="inpBannerTitle">Judul Banner (Overlay)</label><input type="text" id="inpBannerTitle" value="${escapeHtml(state.header.bannerTitle || '')}" /></div>
        <div class="field"><label for="inpBannerSub">Subjudul Banner</label><input type="text" id="inpBannerSub" value="${escapeHtml(state.header.bannerSubtitle || '')}" /></div>
        <div class="field-row">
          <div class="field"><label for="inpBannerCta">Teks Tombol</label><input type="text" id="inpBannerCta" value="${escapeHtml(state.header.bannerCtaLabel || '')}" /></div>
          <div class="field"><label for="inpBannerCtaUrl">Link Tombol</label><input type="text" id="inpBannerCtaUrl" value="${escapeHtml(state.header.bannerCtaUrl || '#katalog')}" /></div>
        </div>
        <div class="field-row">
          <div class="field"><label for="inpBannerH">Tinggi (${state.header.bannerHeight || 168}px)</label><input type="range" id="inpBannerH" min="90" max="280" value="${state.header.bannerHeight || 168}" /></div>
          <div class="field"><label for="inpBannerOv">Overlay (${Math.round((state.header.bannerOverlay ?? 0.35) * 100)}%)</label><input type="range" id="inpBannerOv" min="0" max="80" value="${Math.round((state.header.bannerOverlay ?? 0.35) * 100)}" /></div>
        </div>
        <div class="field">
          <label>Gambar Banner (Upload / URL)</label>
          <input type="url" id="inpBannerImg" value="${escapeHtml(state.header.bannerImageUrl || '')}" placeholder="https://..." />
          <label class="file-drop" style="margin-top:4px;padding:7px">Upload Gambar Banner (.jpg/.png/.webp)<input type="file" id="fileBannerUpload" accept="image/*" hidden /></label>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
          ${BANNER_PRESETS.map(p => `<button type="button" class="btn btn-sm" data-set-banner="${escapeHtml(p.css)}" style="justify-content:flex-start"><span style="width:13px;height:13px;border-radius:4px;background:${p.css};flex-shrink:0"></span><span>${p.name}</span></button>`).join('')}
        </div>
      </div>

      <div class="builder-section">
        <h4 class="builder-section-title">Identitas &amp; Footer</h4>
        <div class="segmented" style="width:100%">
          ${['centered', 'split', 'minimal'].map(l => `<button type="button" class="segmented-btn ${state.header.layout === l ? 'is-active' : ''}" style="flex:1;justify-content:center" data-set-header-layout="${l}">${l === 'centered' ? 'Tengah' : l === 'split' ? 'Split' : 'Minimal'}</button>`).join('')}
        </div>
        <div class="field"><label for="inpCreatorName">Nama Toko</label><input type="text" id="inpCreatorName" value="${escapeHtml(state.header.creatorName)}" /></div>
        <div class="field"><label for="inpTagline">Bio / Deskripsi</label><textarea id="inpTagline">${escapeHtml(state.header.tagline)}</textarea></div>
        <div class="toggle-row"><span>Bar Pengumuman Atas</span><label class="switch"><input type="checkbox" id="chkAnnouncement" ${state.header.showAnnouncement ? 'checked' : ''} /><span class="switch-slider"></span></label></div>
        <div class="field"><label for="inpAnnouncementText">Teks Pengumuman</label><input type="text" id="inpAnnouncementText" value="${escapeHtml(state.header.announcementText)}" /></div>
        <div class="toggle-row"><span>Tampilkan Bar Pengunjung</span><label class="switch"><input type="checkbox" id="chkVisitorBar" ${state.visitorBar.enabled ? 'checked' : ''} /><span class="switch-slider"></span></label></div>
        <div class="field"><label for="inpFooterCopyright">Hak Cipta Footer</label><input type="text" id="inpFooterCopyright" value="${escapeHtml(state.footer.copyright)}" /></div>
      </div>
    `;
  } else if (tab === 'content') {
    const editingAsset = state.ui.editingAssetId ? state.assets.find(a => a.id === state.ui.editingAssetId) : null;
    bodyHtml = `
      <div class="builder-section">
        <h4 class="builder-section-title">Kelola Kategori</h4>
        <div style="display:flex;flex-wrap:wrap;gap:6px">
          ${state.categories.map(c => `<span class="badge" style="gap:6px;padding:4px 10px">${escapeHtml(c)}<button type="button" data-del-cat="${escapeHtml(c)}" style="border:none;background:none;padding:0;color:var(--danger);font-weight:800">×</button></span>`).join('')}
        </div>
        <form id="addCatForm" style="display:flex;gap:6px">
          <input type="text" id="newCatInput" placeholder="Kategori baru..." required style="flex:1;padding:7px 10px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-surface);font-size:12.5px" />
          <button type="submit" class="btn btn-sm btn-primary">Tambah</button>
        </form>
      </div>

      ${editingAsset ? `
        <div class="builder-section" style="border-color:var(--accent)">
          <div class="builder-section-head"><h4 class="builder-section-title">Edit: ${escapeHtml(editingAsset.title)}</h4><button type="button" class="btn btn-sm btn-ghost" id="closeEditAssetBtn">Selesai</button></div>
          <div class="field"><label>Judul</label><input type="text" id="editAssetTitle" value="${escapeHtml(editingAsset.title)}" /></div>
          <div class="field-row">
            <div class="field"><label>Harga (IDR)</label><input type="number" id="editAssetPrice" value="${editingAsset.priceIdr}" min="0" step="1000" /></div>
            <div class="field"><label>Kategori</label><select id="editAssetCat">${state.categories.map(c => `<option value="${escapeHtml(c)}" ${editingAsset.category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}</select></div>
          </div>
          <div class="field-row">
            <div class="field"><label>Format</label><select id="editAssetType">${Object.entries(ASSET_TYPE_META).map(([k, m]) => `<option value="${k}" ${editingAsset.type === k ? 'selected' : ''}>${escapeHtml(m.label)}</option>`).join('')}</select></div>
            <div class="field"><label>Label Format</label><input type="text" id="editAssetFormat" value="${escapeHtml(editingAsset.formatLabel || '')}" /></div>
          </div>
          <div class="field">
            <label>🌐 URL Live Preview / Embed (Otomatis Tampil Langsung)</label>
            <input type="url" id="editAssetUrl" value="${escapeHtml(editingAsset.embedUrl || editingAsset.externalUrl || '')}" placeholder="https://...arena.site/ atau URL web/app" />
          </div>
          <div class="toggle-row">
            <span>Aktifkan Live Preview Otomatis di Kartu</span>
            <label class="switch"><input type="checkbox" id="editAssetLivePreview" ${editingAsset.livePreview !== false ? 'checked' : ''} /><span class="switch-slider"></span></label>
          </div>
          ${/^https?:\/\//i.test(editingAsset.embedUrl || editingAsset.externalUrl || '') ? `
            <div class="admin-live-preview-box">
              <iframe class="live-preview-iframe" src="${escapeHtml(editingAsset.embedUrl || editingAsset.externalUrl)}" loading="lazy" tabindex="-1" sandbox="allow-scripts allow-same-origin"></iframe>
            </div>
          ` : ''}
          <div class="field"><label>Deskripsi</label><textarea id="editAssetDesc">${escapeHtml(editingAsset.description)}</textarea></div>
        </div>
      ` : ''}

      <div class="builder-section">
        <div class="builder-section-head">
          <h4 class="builder-section-title">Aset Digital (${state.assets.length})</h4>
          <button type="button" class="btn btn-sm btn-primary" id="toggleAddAssetFormBtn">${UI_ICONS.plus} Aset / Live URL</button>
        </div>

        <form id="addAssetForm" style="display:none;flex-direction:column;gap:9px;padding:11px;background:var(--bg-surface);border:1px solid var(--border-subtle);border-radius:10px">
          <div class="field"><label>Judul Aset *</label><input type="text" id="newAssetTitle" required placeholder="Contoh: Arena Web App / Canva Kit / Game APK" /></div>
          <div class="field-row">
            <div class="field"><label>Format</label><select id="newAssetType">${Object.entries(ASSET_TYPE_META).map(([k, m]) => `<option value="${k}" ${k === 'web' ? 'selected' : ''}>${escapeHtml(m.label)}</option>`).join('')}</select></div>
            <div class="field"><label>Kategori</label><select id="newAssetCat">${state.categories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')}</select></div>
          </div>
          <div class="field-row">
            <div class="field"><label>Harga (IDR)</label><input type="number" id="newAssetPrice" min="0" step="1000" value="0" /></div>
            <div class="field"><label>Label Format</label><input type="text" id="newAssetFormat" value="Live Web · Auto Preview" /></div>
          </div>
          <div class="field">
            <label>🌐 URL Live Preview / Link Aset (GitHub Pages / Netlify / Vercel / lainnya)</label>
            <input type="url" id="newAssetUrl" placeholder="https://username.github.io/proyekmu/" />
            <span style="font-size:10.5px;color:var(--text-muted)">Catatan: Beberapa domain (seperti <code>arena.site</code>) mengirim header <code>frame-ancestors 'self'</code> yang memblokir iframe lintas domain. Untuk 100% Live Preview anti-blokir, host HTML di GitHub Pages atau tempel kodenya di bawah.</span>
          </div>
          <div class="field">
            <label>🧩 Atau Tempel Kode HTML5 Langsung (100% Live Preview Anti-Blokir)</label>
            <textarea id="newAssetHtml" placeholder="<!DOCTYPE html>..." style="font-family:var(--font-mono);font-size:11px;min-height:54px"></textarea>
          </div>
          <div class="toggle-row">
            <span>Live Preview Otomatis di Kartu &amp; Modal</span>
            <label class="switch"><input type="checkbox" id="newAssetLivePreview" checked /><span class="switch-slider"></span></label>
          </div>
          <div id="newAssetMiniPreview" style="display:none"></div>
          <div class="field"><label>Deskripsi *</label><textarea id="newAssetDesc" required placeholder="Jelaskan keunggulan aset digital ini..."></textarea></div>
          <div class="field">
            <label>Unggah Multi-File Opsional (Masuk Storage DB)</label>
            <label class="file-drop">Pilih 1 atau Beberapa File Sekaligus<input type="file" id="newAssetFilesMulti" multiple hidden /></label>
            <div id="newAssetFileStatus" style="font-size:11px;color:var(--accent-secondary)"></div>
          </div>
          <div style="display:flex;gap:8px;justify-content:flex-end">
            <button type="button" class="btn btn-sm" id="cancelAddAssetBtn">Batal</button>
            <button type="submit" class="btn btn-sm btn-primary">Simpan ke DB</button>
          </div>
        </form>

        <div class="builder-list">
          ${state.assets.map((a, idx) => `
            <div class="builder-item">
              <div class="builder-item-info">
                <div class="builder-item-title">${a.embedUrl ? '🌐 ' : ''}${escapeHtml(a.title)}</div>
                <div class="builder-item-sub">${escapeHtml(ASSET_TYPE_META[a.type]?.badge || a.type)} · ${formatPrice(a.priceIdr, state.ui.currency, state.payments.usdRate)}</div>
              </div>
              <div class="builder-item-actions">
                <button type="button" class="btn btn-sm" data-edit-asset="${escapeHtml(a.id)}">${UI_ICONS.edit}</button>
                <button type="button" class="btn btn-sm btn-ghost" data-move-asset="${idx}" data-dir="-1">↑</button>
                <button type="button" class="btn btn-sm btn-ghost" data-move-asset="${idx}" data-dir="1">↓</button>
                <button type="button" class="btn btn-sm btn-danger" data-del-asset="${escapeHtml(a.id)}">${UI_ICONS.trash}</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  } else if (tab === 'html') {
    bodyHtml = `
      <div class="builder-section">
        <h4 class="builder-section-title">Blok HTML / CSS / JS Otomatis (Sandboxed)</h4>
        <p style="margin:0;font-size:11.5px;color:var(--text-muted)">Berjalan di iframe terisolasi tanpa akses ke sesi Admin atau Database (Anti-XSS).</p>
        <div style="display:flex;flex-wrap:wrap;gap:6px">
          ${HTML_WIDGET_PRESETS.map((p, idx) => `<button type="button" class="btn btn-sm" data-add-preset="${idx}">+ ${escapeHtml(p.name)}</button>`).join('')}
        </div>
        <form id="addCustomHtmlForm" style="display:grid;gap:8px;padding-top:6px;border-top:1px solid var(--border-subtle)">
          <input type="text" id="newHtmlTitle" required placeholder="Judul blok HTML..." style="padding:7px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-surface);font-size:12px" />
          <div class="field-row">
            <select id="newHtmlPos" style="padding:7px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-surface);font-size:12px"><option value="after_header">Setelah Header</option><option value="before_catalog">Sebelum Katalog</option><option value="before_footer">Sebelum Footer</option></select>
            <input type="number" id="newHtmlHeight" value="120" min="60" max="540" style="padding:7px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-surface);font-size:12px" />
          </div>
          <textarea id="newHtmlCode" required style="font-family:var(--font-mono);font-size:11px;min-height:95px" placeholder="<div style='padding:14px;background:#fff;border-radius:12px'>Halo!</div>"></textarea>
          <button type="submit" class="btn btn-primary btn-sm">▶ Simpan &amp; Jalankan</button>
        </form>
      </div>
      <div class="builder-section">
        <h4 class="builder-section-title">Blok Aktif (${(state.customHtmlBlocks || []).length})</h4>
        ${(state.customHtmlBlocks || []).map(b => `
          <div style="background:var(--bg-surface);border:1px solid var(--border-subtle);border-radius:9px;padding:9px;display:grid;gap:6px">
            <div style="display:flex;justify-content:space-between;align-items:center"><strong style="font-size:12px">${escapeHtml(b.title)}</strong><div style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-toggle-html="${escapeHtml(b.id)}" ${b.enabled ? 'checked' : ''} /><button type="button" class="btn btn-sm btn-danger" data-del-html="${escapeHtml(b.id)}">${UI_ICONS.trash}</button></div></div>
            <textarea data-code-html="${escapeHtml(b.id)}" style="font-family:var(--font-mono);font-size:10.5px;min-height:74px;padding:6px;border-radius:7px;border:1px solid var(--border-subtle);background:var(--bg-page)">${escapeHtml(b.html)}</textarea>
          </div>
        `).join('')}
      </div>
    `;
  } else if (tab === 'community') {
    bodyHtml = `
      <div class="builder-section">
        <h4 class="builder-section-title">👥 Social &amp; Komunitas</h4>
        <div class="toggle-row"><span>Tampilkan Komunitas</span><label class="switch"><input type="checkbox" id="chkCommunityEnabled" ${state.community.enabled ? 'checked' : ''} /><span class="switch-slider"></span></label></div>
        <div class="builder-list">
          ${state.community.channels.map(ch => `<div class="builder-item"><div class="builder-item-info"><div class="builder-item-title">${escapeHtml(ch.platform)} · ${escapeHtml(ch.name)}</div><div class="builder-item-sub">${escapeHtml(ch.members)}</div></div><button type="button" class="btn btn-sm btn-danger" data-del-com="${escapeHtml(ch.id)}">${UI_ICONS.trash}</button></div>`).join('')}
        </div>
        <form id="addComForm" style="display:grid;gap:7px">
          <div class="field-row">
            <select id="newComPlatform" style="padding:6px;border-radius:7px;border:1px solid var(--border-subtle);background:var(--bg-surface);font-size:12px"><option value="Discord|#5865F2">Discord</option><option value="Telegram|#229ED9">Telegram</option><option value="WhatsApp|#1E8E4E">WhatsApp</option><option value="GitHub|#24292F">GitHub</option></select>
            <input type="text" id="newComMembers" placeholder="500+ Anggota" style="padding:6px;border-radius:7px;border:1px solid var(--border-subtle);background:var(--bg-surface);font-size:12px" />
          </div>
          <input type="text" id="newComName" required placeholder="Nama komunitas *" style="padding:6px;border-radius:7px;border:1px solid var(--border-subtle);background:var(--bg-surface);font-size:12px" />
          <input type="url" id="newComUrl" required placeholder="https://..." style="padding:6px;border-radius:7px;border:1px solid var(--border-subtle);background:var(--bg-surface);font-size:12px" />
          <button type="submit" class="btn btn-sm btn-primary">+ Tambah Komunitas</button>
        </form>
      </div>
      <div class="builder-section">
        <h4 class="builder-section-title">📤 Tool Unggah Multi-File Pengunjung</h4>
        <div class="toggle-row"><span>Aktifkan Tool Unggah User</span><label class="switch"><input type="checkbox" id="chkUploadToolEnabled" ${state.userUploadTool.enabled ? 'checked' : ''} /><span class="switch-slider"></span></label></div>
        <div style="font-size:11.5px;color:var(--text-muted)">Kiriman Masuk: <strong>${(state.userUploadTool.submissions || []).length}</strong> (File biner tersimpan di IndexedDB File Storage).</div>
      </div>
    `;
  } else if (tab === 'database') {
    if (isDemo) {
      bodyHtml = renderDemoLockCard(
        'Database, Storage & Integrasi Terkunci',
        'Koneksi Database Cloud (Supabase), File Storage, Snapshot Rollback, dan Webhook (Discord/Telegram/Google Sheets) hanya dapat dikelola oleh Pemilik Website asli.'
      );
    } else {
      const integ = state.integrations;
      bodyHtml = `
        <div class="builder-section" style="border-color:var(--accent)">
          <h4 class="builder-section-title">🌐 Publikasikan ke Semua Pengunjung (Tanpa Login)</h4>
          <p style="margin:0;font-size:11.5px;color:var(--text-secondary)">
            Perubahan aset yang Anda simpan langsung masuk ke <strong>IndexedDB</strong> di browser ini. Agar <strong>semua pengunjung di perangkat lain tanpa login</strong> langsung melihat perubahan terbaru di GitHub Pages, gunakan salah satu dari 2 cara ini:
          </p>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn btn-sm btn-secondary" id="btnPublishPublicJson">⬇ Publikasikan public-config.json (GitHub)</button>
          </div>
          <div style="font-size:11px;color:var(--text-muted)">
            Sumber data pengunjung saat ini: <strong>${escapeHtml(state.meta?.publishedSource || 'IndexedDB Lokal')}</strong>${state.meta?.updatedAt ? ` · Diperbarui ${escapeHtml(state.meta.updatedAt.slice(0, 16).replace('T', ' '))}` : ''}
          </div>
        </div>

        <div class="builder-section" style="border-color:var(--accent-secondary)">
          <h4 class="builder-section-title">🗄 Database Lokal Otomatis (IndexedDB)</h4>
          <div style="font-size:12px;color:var(--text-secondary)" id="idbQuotaBox">Memuat status IndexedDB...</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn btn-sm btn-secondary" id="createSnapshotBtn">💾 Buat Snapshot Anti-Bug</button>
          </div>
          <div id="snapshotsListBox" class="builder-list"></div>
        </div>

        <div class="builder-section">
          <h4 class="builder-section-title">☁️ Cloud Database &amp; Auto-Sync Publik (Supabase)</h4>
          <p style="margin:0;font-size:11.5px;color:var(--text-muted)">Jika terhubung, <strong>setiap pengunjung tanpa login otomatis menarik katalog terbaru dari Supabase</strong>. Jalankan <code>database/supabase_schema.sql</code> di SQL Editor Supabase.</p>
          <div class="field"><label>Supabase Project URL</label><input type="url" id="sbUrl" value="${escapeHtml(integ.supabase.url)}" placeholder="https://xxxx.supabase.co" /></div>
          <div class="field"><label>Supabase Anon Public Key</label><input type="password" id="sbKey" value="${escapeHtml(integ.supabase.anonKey)}" placeholder="eyJhbGci..." /></div>
          <div class="field-row">
            <div class="field"><label>Store ID</label><input type="text" id="sbSiteId" value="${escapeHtml(integ.supabase.siteId || 'default-store')}" /></div>
            <div class="field"><label>Bucket Storage</label><input type="text" id="sbBucket" value="${escapeHtml(integ.supabase.storageBucket || 'karyalink-assets')}" /></div>
          </div>

          <div style="padding:9px;border-radius:9px;background:var(--bg-surface);border:1px solid var(--border-subtle);display:grid;gap:7px">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="font-size:11.5px">🔐 Login Supabase Auth (Izin Tulis RLS)</strong>
              <span class="badge ${integ.supabase.accessToken ? 'badge-success' : ''}" style="font-size:10px">${integ.supabase.accessToken ? 'Token Aktif ✓' : 'Belum Login'}</span>
            </div>
            <div class="field-row">
              <input type="email" id="sbAuthEmail" value="${escapeHtml(integ.supabase.authEmail || '')}" placeholder="Email admin Supabase" style="padding:6px 8px;border-radius:7px;border:1px solid var(--border-subtle);background:var(--bg-page);font-size:11.5px" />
              <input type="password" id="sbAuthPass" placeholder="Sandi Supabase Auth" style="padding:6px 8px;border-radius:7px;border:1px solid var(--border-subtle);background:var(--bg-page);font-size:11.5px" />
            </div>
            <button type="button" class="btn btn-sm" id="btnSbAuthLogin">🔑 Masuk Supabase Auth</button>
          </div>

          <div class="toggle-row">
            <span>Auto-Sync Publik Setiap Edit Aset</span>
            <label class="switch"><input type="checkbox" id="sbAutoSync" ${integ.supabase.autoSync ? 'checked' : ''} /><span class="switch-slider"></span></label>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn btn-sm btn-primary" id="btnSyncUp">↑ Publikasikan ke Supabase</button>
            <button type="button" class="btn btn-sm" id="btnSyncDown">↓ Tarik dari Supabase</button>
          </div>
          ${integ.supabase.lastSyncedAt ? `<div style="font-size:11px;color:var(--accent-secondary)">Terakhir sinkron: ${escapeHtml(integ.supabase.lastSyncedAt)}</div>` : ''}
        </div>

        <div class="builder-section">
          <h4 class="builder-section-title">📦 Rekomendasi Storage Gratis Berkapasitas Besar</h4>
          <div class="builder-list">
            ${FREE_STORAGE_PROVIDERS.map(p => `
              <div class="builder-item" style="flex-direction:column;align-items:flex-start;gap:4px">
                <div style="display:flex;justify-content:space-between;width:100%;align-items:center;gap:6px">
                  <strong style="font-size:12px">${escapeHtml(p.name)}</strong>
                  <span class="badge badge-success" style="font-size:10px">${escapeHtml(p.cost)}</span>
                </div>
                <div style="font-size:11px;font-weight:700;color:var(--accent)">${escapeHtml(p.quota)}</div>
                <div style="font-size:11px;color:var(--text-secondary)">${escapeHtml(p.bestFor)}</div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="builder-section">
          <h4 class="builder-section-title">📁 File Unggahan di Storage DB (IndexedDB)</h4>
          <div id="storedFilesBox" class="builder-list"><span style="font-size:11.5px;color:var(--text-muted)">Memuat daftar file...</span></div>
        </div>

        <div class="builder-section">
          <h4 class="builder-section-title">🔗 Hubungkan ke Aplikasi Lain (Webhooks)</h4>
          <div class="field"><label>Discord Webhook URL (Notifikasi Pesanan/Upload)</label><input type="url" id="whDiscord" value="${escapeHtml(integ.discordWebhook)}" placeholder="https://discord.com/api/webhooks/..." /></div>
          <div class="field-row">
            <div class="field"><label>Telegram Bot Token</label><input type="password" id="whTgToken" value="${escapeHtml(integ.telegramBotToken)}" placeholder="123456:ABC..." /></div>
            <div class="field"><label>Telegram Chat ID</label><input type="text" id="whTgChat" value="${escapeHtml(integ.telegramChatId)}" placeholder="-1001234567" /></div>
          </div>
          <div class="field"><label>Google Sheets Apps Script URL</label><input type="url" id="whSheets" value="${escapeHtml(integ.googleSheetsWebhook)}" placeholder="https://script.google.com/macros/s/..." /></div>
          <div class="field"><label>WhatsApp Konfirmasi Pesanan (628...)</label><input type="text" id="whWa" value="${escapeHtml(integ.whatsappOrderNumber)}" placeholder="6281234567890" /></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn btn-sm btn-primary" id="btnTestWebhook">▶ Tes Kirim Webhook</button>
            <button type="button" class="btn btn-sm" id="btnCopyGasScript">${UI_ICONS.copy} Salin Skrip Google Sheets</button>
          </div>
        </div>
      `;
    }
  } else if (tab === 'theme') {
    bodyHtml = `
      <div class="builder-section">
        <h4 class="builder-section-title">Palet Warna Default</h4>
        <div class="theme-grid">
          ${THEME_PALETTES.map(p => `<button type="button" class="theme-swatch ${state.theme.palette === p.id ? 'is-active' : ''}" data-set-palette="${p.id}"><div class="theme-dots">${p.dots.map(d => `<span class="theme-dot" style="background:${d}"></span>`).join('')}</div><span class="theme-name">${p.name}</span></button>`).join('')}
        </div>
      </div>
      <div class="builder-section">
        <h4 class="builder-section-title">Tampilan Katalog</h4>
        <div class="segmented" style="width:100%">
          <button type="button" class="segmented-btn ${state.theme.cardLayout === 'grid' ? 'is-active' : ''}" style="flex:1;justify-content:center" data-set-card-layout="grid">⊞ Kotak</button>
          <button type="button" class="segmented-btn ${state.theme.cardLayout === 'list' ? 'is-active' : ''}" style="flex:1;justify-content:center" data-set-card-layout="list">☰ List</button>
        </div>
      </div>
    `;
  } else if (tab === 'security') {
    if (isDemo) {
      bodyHtml = renderDemoLockCard(
        'E-Wallet & Pengamanan Admin Terkunci',
        'Demi keamanan anti-pembajakan, nomor DANA, GoPay, ShopeePay, PayPal, antrean verifikasi pesanan, dan kata sandi Pemilik tidak dapat dilihat atau diubah pada Mode Demo.'
      );
    } else {
      const sec = state.payments.security;
      const wallets = state.payments.wallets;
      const pendingOrders = state.orders.filter(o => o.status === 'Menunggu Verifikasi');
      bodyHtml = `
        <div class="builder-section" style="border-color:var(--accent-secondary)">
          <h4 class="builder-section-title">💳 Dompet Digital Penerima (Tersimpan Otomatis di DB)</h4>
          ${Object.entries(wallets).map(([key, w]) => `
            <div style="padding:9px;background:var(--bg-surface);border:1px solid var(--border-subtle);border-radius:10px;display:grid;gap:7px">
              <div class="toggle-row"><strong>${escapeHtml(w.label)}</strong><label class="switch"><input type="checkbox" data-wallet-toggle="${key}" ${w.enabled ? 'checked' : ''} /><span class="switch-slider"></span></label></div>
              <div class="field-row">
                <input type="text" data-wallet-account="${key}" value="${escapeHtml(w.account)}" placeholder="Nomor / Akun" style="padding:6px 8px;border-radius:7px;border:1px solid var(--border-subtle);background:var(--bg-page);font-size:12px" />
                <input type="text" data-wallet-holder="${key}" value="${escapeHtml(w.holder)}" placeholder="Atas Nama" style="padding:6px 8px;border-radius:7px;border:1px solid var(--border-subtle);background:var(--bg-page);font-size:12px" />
              </div>
            </div>
          `).join('')}
        </div>

        <div class="builder-section">
          <h4 class="builder-section-title">🛡 Pengamanan Pembelian</h4>
          <div class="field">
            <label>Mode Verifikasi</label>
            <select id="selVerifMode">
              <option value="instant" ${sec.verificationMode === 'instant' ? 'selected' : ''}>Verifikasi Instan (Kode Unik + Ref + Anti-Bot)</option>
              <option value="manual_approval" ${sec.verificationMode === 'manual_approval' ? 'selected' : ''}>Persetujuan Manual Pemilik / Escrow</option>
            </select>
          </div>
          <div class="toggle-row"><span>Kode Unik 3-Digit</span><label class="switch"><input type="checkbox" id="chkUniqueCode" ${sec.enableUniqueCode ? 'checked' : ''} /><span class="switch-slider"></span></label></div>
          <div class="toggle-row"><span>Wajib No. Referensi</span><label class="switch"><input type="checkbox" id="chkRefId" ${sec.requireRefId ? 'checked' : ''} /><span class="switch-slider"></span></label></div>
          <div class="toggle-row"><span>Tantangan Anti-Bot</span><label class="switch"><input type="checkbox" id="chkHumanChallenge" ${sec.requireHumanChallenge ? 'checked' : ''} /><span class="switch-slider"></span></label></div>
        </div>

        <div class="builder-section">
          <h4 class="builder-section-title">Antrean Verifikasi (${pendingOrders.length})</h4>
          ${pendingOrders.length === 0 ? `<p style="margin:0;font-size:12px;color:var(--text-muted)">Tidak ada pesanan tertunda.</p>` : `
            <div class="builder-list">
              ${pendingOrders.map(o => `
                <div style="background:var(--bg-surface);border:1px solid var(--border-subtle);border-radius:10px;padding:10px;display:grid;gap:7px">
                  <div style="display:flex;justify-content:space-between"><strong>${escapeHtml(o.buyerName)} (${escapeHtml(o.method)})</strong><strong style="font-family:var(--font-mono);color:var(--accent)">Rp ${Number(o.totalIdr).toLocaleString('id-ID')}</strong></div>
                  <div style="font-size:11px;color:var(--text-muted)">#${escapeHtml(o.id)} · Ref: ${escapeHtml(o.refId || '-')}</div>
                  <div style="display:flex;gap:6px">
                    <button type="button" class="btn btn-sm btn-secondary" data-approve-order="${escapeHtml(o.id)}" style="flex:1">✓ Setujui</button>
                    <button type="button" class="btn btn-sm btn-danger" data-reject-order="${escapeHtml(o.id)}">Tolak</button>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>

        <div class="builder-section">
          <h4 class="builder-section-title">🔐 Ubah Kata Sandi Pemilik (PBKDF2)</h4>
          <form id="updateOwnerPwForm" autocomplete="off" style="display:grid;gap:8px">
            <div class="field"><label>Kata Sandi Saat Ini *</label><input type="password" id="curOwnerPw" required placeholder="••••••••" /></div>
            <div class="field"><label>Kata Sandi Baru (Min. 8 karakter) *</label><input type="password" id="newOwnerPw" minlength="8" required placeholder="••••••••" /></div>
            <button type="submit" class="btn btn-sm btn-primary">Perbarui Kata Sandi Terenkripsi</button>
          </form>
        </div>
      `;
    }
  } else if (tab === 'analytics') {
    const paidOrders = state.orders.filter(o => o.status === 'Lunas');
    const totalRevenue = paidOrders.reduce((s, o) => s + (Number(o.totalIdr) || 0), 0);
    bodyHtml = `
      <div class="builder-section">
        <h4 class="builder-section-title">Ringkasan Pengunjung &amp; Penjualan</h4>
        <div class="stats-summary-grid">
          <div class="stat-tile"><div class="stat-tile-label">Pengunjung</div><div class="stat-tile-val">${state.visitorBar.totalVisitors.toLocaleString('id-ID')}</div></div>
          <div class="stat-tile"><div class="stat-tile-label">Omzet Lunas</div><div class="stat-tile-val" style="color:var(--accent-secondary)">Rp ${(totalRevenue / 1000).toFixed(0)}k</div></div>
          <div class="stat-tile"><div class="stat-tile-label">Total Aset</div><div class="stat-tile-val">${state.assets.length}</div></div>
          <div class="stat-tile"><div class="stat-tile-label">Pesanan</div><div class="stat-tile-val">${state.orders.length}</div></div>
        </div>
        ${isOwner ? `<button type="button" class="btn btn-sm" id="exportCsvBtn">${UI_ICONS.download} Ekspor Penjualan (.CSV)</button>` : ''}
      </div>
      <div class="builder-section">
        <h4 class="builder-section-title">Log Audit Keamanan</h4>
        <div class="builder-list">
          ${(state.auditLogs || []).slice(0, 7).map(l => `<div class="builder-item" style="flex-direction:column;align-items:flex-start;gap:2px"><div style="font-size:11.5px;font-weight:700">${escapeHtml(l.action)}</div><div style="font-size:10.5px;color:var(--text-muted)">${escapeHtml(l.time)} · ${escapeHtml(l.actor)}</div></div>`).join('')}
        </div>
      </div>
      ${isOwner ? `<div class="builder-section"><button type="button" class="btn btn-danger btn-sm" id="resetDemoBtn">Reset Konten ke Template Awal</button></div>` : ''}
    `;
  }

  container.innerHTML = `
    ${demoNotice}
    <div class="builder-tabs builder-tabs-scroll" role="tablist">
      ${tabs.map(t => `<button type="button" class="builder-tab ${tab === t.id ? 'is-active' : ''}" data-builder-tab="${t.id}"><span>${t.label}</span></button>`).join('')}
    </div>
    <div class="builder-scroll">${bodyHtml}</div>
  `;

  container.querySelectorAll('[data-builder-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      store.mutate(s => { s.ui.builderTab = btn.dataset.builderTab; }, { silent: true });
      onFullRender();
    });
  });

  // Wire HEADER
  if (tab === 'header') {
    const bind = (id, fn) => container.querySelector('#' + id)?.addEventListener('input', e => { store.mutate(s => fn(s, e.target.value), { silent: true }); onLiveUpdate(); });
    bind('inpBannerTitle', (s, v) => { s.header.bannerTitle = v; });
    bind('inpBannerSub', (s, v) => { s.header.bannerSubtitle = v; });
    bind('inpBannerCta', (s, v) => { s.header.bannerCtaLabel = v; });
    bind('inpBannerCtaUrl', (s, v) => { s.header.bannerCtaUrl = v; });
    bind('inpBannerImg', (s, v) => { s.header.bannerImageUrl = v; });
    bind('inpCreatorName', (s, v) => { s.header.creatorName = v; });
    bind('inpTagline', (s, v) => { s.header.tagline = v; });
    bind('inpAnnouncementText', (s, v) => { s.header.announcementText = v; });
    bind('inpFooterCopyright', (s, v) => { s.footer.copyright = v; });
    container.querySelector('#inpBannerH')?.addEventListener('input', e => { store.mutate(s => { s.header.bannerHeight = Number(e.target.value); }, { silent: true }); onLiveUpdate(); });
    container.querySelector('#inpBannerOv')?.addEventListener('input', e => { store.mutate(s => { s.header.bannerOverlay = Number(e.target.value) / 100; }, { silent: true }); onLiveUpdate(); });
    container.querySelector('#fileBannerUpload')?.addEventListener('change', e => {
      const f = e.target.files?.[0]; if (!f) return;
      const r = new FileReader(); r.onload = () => { store.mutate(s => { s.header.bannerImageUrl = r.result; }); showToast('Header Banner diperbarui!'); }; r.readAsDataURL(f);
    });
    container.querySelector('#chkAnnouncement')?.addEventListener('change', e => { store.mutate(s => { s.header.showAnnouncement = e.target.checked; }, { silent: true }); onLiveUpdate(); });
    container.querySelector('#chkVisitorBar')?.addEventListener('change', e => { store.mutate(s => { s.visitorBar.enabled = e.target.checked; }, { silent: true }); onLiveUpdate(); });
    container.querySelectorAll('[data-set-header-layout]').forEach(btn => btn.addEventListener('click', () => store.mutate(s => { s.header.layout = btn.dataset.setHeaderLayout; })));
    container.querySelectorAll('[data-set-banner]').forEach(btn => btn.addEventListener('click', () => store.mutate(s => { s.header.bannerColor = btn.dataset.setBanner; s.header.bannerImageUrl = ''; })));
  }

  // Wire CONTENT
  if (tab === 'content') {
    container.querySelectorAll('[data-del-cat]').forEach(btn => btn.addEventListener('click', () => store.mutate(s => { s.categories = s.categories.filter(c => c !== btn.dataset.delCat); })));
    container.querySelector('#addCatForm')?.addEventListener('submit', e => { e.preventDefault(); const v = container.querySelector('#newCatInput').value.trim(); if (v) store.mutate(s => { if (!s.categories.includes(v)) s.categories.push(v); }); });
    container.querySelectorAll('[data-edit-asset]').forEach(btn => btn.addEventListener('click', () => store.mutate(s => { s.ui.editingAssetId = btn.dataset.editAsset; })));
    container.querySelector('#closeEditAssetBtn')?.addEventListener('click', () => store.mutate(s => { s.ui.editingAssetId = null; }));
    const bindE = (id, fn) => container.querySelector('#' + id)?.addEventListener('input', e => { store.mutate(s => { const a = s.assets.find(x => x.id === s.ui.editingAssetId); if (a) fn(a, e.target.value); }, { silent: true }); onLiveUpdate(); });
    bindE('editAssetTitle', (a, v) => { a.title = v; });
    bindE('editAssetPrice', (a, v) => { a.priceIdr = Number(v) || 0; });
    bindE('editAssetFormat', (a, v) => { a.formatLabel = v; });
    bindE('editAssetDesc', (a, v) => { a.description = v; });
    bindE('editAssetUrl', (a, v) => {
      const clean = v.trim();
      a.externalUrl = clean;
      a.embedUrl = /^https?:\/\//i.test(clean) ? clean : '';
      if (a.embedUrl && a.livePreview === undefined) a.livePreview = true;
    });
    container.querySelector('#editAssetCat')?.addEventListener('change', e => store.mutate(s => { const a = s.assets.find(x => x.id === s.ui.editingAssetId); if (a) a.category = e.target.value; }));
    container.querySelector('#editAssetType')?.addEventListener('change', e => store.mutate(s => { const a = s.assets.find(x => x.id === s.ui.editingAssetId); if (a) a.type = e.target.value; }));
    container.querySelector('#editAssetLivePreview')?.addEventListener('change', e => store.mutate(s => { const a = s.assets.find(x => x.id === s.ui.editingAssetId); if (a) a.livePreview = e.target.checked; }));

    const form = container.querySelector('#addAssetForm');
    container.querySelector('#toggleAddAssetFormBtn')?.addEventListener('click', () => { form.style.display = form.style.display === 'none' ? 'flex' : 'none'; });
    container.querySelector('#cancelAddAssetBtn')?.addEventListener('click', () => { form.style.display = 'none'; });

    // Instant live miniature preview when Admin pastes a URL (e.g., https://...arena.site/)
    const urlInput = container.querySelector('#newAssetUrl');
    const miniBox = container.querySelector('#newAssetMiniPreview');
    const liveChk = container.querySelector('#newAssetLivePreview');
    const updateMiniPreview = () => {
      const u = (urlInput?.value || '').trim();
      if (/^https?:\/\//i.test(u) && liveChk?.checked) {
        miniBox.style.display = 'block';
        miniBox.innerHTML = `<div style="font-size:11px;font-weight:700;color:var(--accent-secondary);margin-bottom:4px">● Live Preview Otomatis Terdeteksi</div><div class="admin-live-preview-box"><iframe class="live-preview-iframe" src="${escapeHtml(u)}" loading="lazy" tabindex="-1" sandbox="allow-scripts allow-same-origin"></iframe></div>`;
      } else {
        miniBox.style.display = 'none';
        miniBox.innerHTML = '';
      }
    };
    urlInput?.addEventListener('input', updateMiniPreview);
    liveChk?.addEventListener('change', updateMiniPreview);

    let pickedFiles = [];
    container.querySelector('#newAssetFilesMulti')?.addEventListener('change', async e => {
      const files = Array.from(e.target.files || []);
      pickedFiles = [];
      for (const f of files) {
        const det = detectAssetTypeFromFile(f.name);
        let savedMeta = { name: f.name, size: f.size, type: det.type, formatLabel: det.formatLabel };
        if (isOwner) {
          const rec = await dbSaveFileBlob(savedMeta, f);
          savedMeta.dbFileId = rec.id;
          // Also auto-upload to Supabase Storage if configured
          const sb = store.getState().integrations?.supabase;
          if (sb?.autoSync && sb?.url && sb?.anonKey) {
            const up = await uploadFileToSupabaseStorage(sb, f);
            if (up.ok) savedMeta.cloudUrl = up.publicUrl;
          }
        }
        pickedFiles.push(savedMeta);
      }
      if (pickedFiles.length) {
        container.querySelector('#newAssetFileStatus').textContent = `✓ ${pickedFiles.length} file tersimpan di Storage DB`;
        container.querySelector('#newAssetType').value = pickedFiles[0].type;
        container.querySelector('#newAssetFormat').value = pickedFiles[0].formatLabel;
      }
    });

    form?.addEventListener('submit', e => {
      e.preventDefault();
      const title = container.querySelector('#newAssetTitle').value.trim();
      const type = container.querySelector('#newAssetType').value;
      const category = container.querySelector('#newAssetCat').value;
      const priceIdr = Number(container.querySelector('#newAssetPrice').value) || 0;
      const formatLabel = container.querySelector('#newAssetFormat').value.trim() || (ASSET_TYPE_META[type]?.badge || 'Aset');
      const rawUrl = container.querySelector('#newAssetUrl').value.trim() || pickedFiles[0]?.cloudUrl || '';
      const rawHtml = (container.querySelector('#newAssetHtml')?.value || '').trim();
      const isHttpUrl = /^https?:\/\//i.test(rawUrl);
      const livePreview = Boolean(container.querySelector('#newAssetLivePreview')?.checked);
      const description = container.querySelector('#newAssetDesc').value.trim();
      store.mutate(s => {
        s.assets.unshift({
          id: 'ast-' + Date.now(),
          title,
          description,
          category,
          type,
          formatLabel,
          priceIdr,
          externalUrl: rawUrl,
          embedUrl: isHttpUrl && livePreview ? rawUrl : '',
          webHtml: rawHtml || undefined,
          livePreview: (isHttpUrl || rawHtml) ? livePreview : false,
          featured: false,
          plays: 0,
          downloads: 0,
          rating: 5.0,
          reviewCount: 1,
          uploadedFiles: pickedFiles.length ? pickedFiles : undefined
        });
      });
      showToast((isHttpUrl || rawHtml) && livePreview ? `Aset "${title}" tersimpan dengan Live Preview otomatis!` : `Aset "${title}" disimpan ke DB!`);
    });

    container.querySelectorAll('[data-del-asset]').forEach(btn => btn.addEventListener('click', () => store.mutate(s => { s.assets = s.assets.filter(a => a.id !== btn.dataset.delAsset); })));
    container.querySelectorAll('[data-move-asset]').forEach(btn => btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.moveAsset), dir = Number(btn.dataset.dir);
      store.mutate(s => { const t = idx + dir; if (t >= 0 && t < s.assets.length) [s.assets[idx], s.assets[t]] = [s.assets[t], s.assets[idx]]; });
    }));
  }

  // Wire HTML
  if (tab === 'html') {
    container.querySelectorAll('[data-add-preset]').forEach(btn => btn.addEventListener('click', () => {
      const p = HTML_WIDGET_PRESETS[Number(btn.dataset.addPreset)];
      if (p) store.mutate(s => { s.customHtmlBlocks.push({ id: 'html-' + Date.now(), title: p.name, position: p.position, height: p.height, enabled: true, html: p.html }); });
      showToast('Blok HTML dijalankan!');
    }));
    container.querySelector('#addCustomHtmlForm')?.addEventListener('submit', e => {
      e.preventDefault();
      store.mutate(s => {
        s.customHtmlBlocks.push({
          id: 'html-' + Date.now(),
          title: container.querySelector('#newHtmlTitle').value.trim(),
          position: container.querySelector('#newHtmlPos').value,
          height: Number(container.querySelector('#newHtmlHeight').value) || 120,
          enabled: true,
          html: container.querySelector('#newHtmlCode').value.trim()
        });
      });
      showToast('Blok HTML tersimpan!');
    });
    container.querySelectorAll('[data-toggle-html]').forEach(c => c.addEventListener('change', () => store.mutate(s => { const b = s.customHtmlBlocks.find(x => x.id === c.dataset.toggleHtml); if (b) b.enabled = c.checked; })));
    container.querySelectorAll('[data-del-html]').forEach(b => b.addEventListener('click', () => store.mutate(s => { s.customHtmlBlocks = s.customHtmlBlocks.filter(x => x.id !== b.dataset.delHtml); })));
    container.querySelectorAll('[data-code-html]').forEach(ta => ta.addEventListener('input', () => { store.mutate(s => { const b = s.customHtmlBlocks.find(x => x.id === ta.dataset.codeHtml); if (b) b.html = ta.value; }, { silent: true }); onLiveUpdate(); }));
  }

  // Wire COMMUNITY
  if (tab === 'community') {
    container.querySelector('#chkCommunityEnabled')?.addEventListener('change', e => { store.mutate(s => { s.community.enabled = e.target.checked; }, { silent: true }); onLiveUpdate(); });
    container.querySelectorAll('[data-del-com]').forEach(b => b.addEventListener('click', () => store.mutate(s => { s.community.channels = s.community.channels.filter(x => x.id !== b.dataset.delCom); })));
    container.querySelector('#addComForm')?.addEventListener('submit', e => {
      e.preventDefault();
      const [platform, color] = container.querySelector('#newComPlatform').value.split('|');
      store.mutate(s => {
        s.community.channels.push({
          id: 'com-' + Date.now(), platform, color,
          name: container.querySelector('#newComName').value.trim(),
          members: container.querySelector('#newComMembers').value.trim() || 'Terbuka',
          desc: 'Komunitas kreator',
          url: container.querySelector('#newComUrl').value.trim()
        });
      });
    });
    container.querySelector('#chkUploadToolEnabled')?.addEventListener('change', e => { store.mutate(s => { s.userUploadTool.enabled = e.target.checked; }, { silent: true }); onLiveUpdate(); });
  }

  // Wire DATABASE & CLOUD (Owner Only!)
  if (tab === 'database' && isOwner) {
    // Hydrate IndexedDB quota, snapshots, and stored files asynchronously
    (async () => {
      const q = await dbEstimateQuota();
      const qBox = container.querySelector('#idbQuotaBox');
      if (qBox) {
        qBox.innerHTML = `Engine: <strong>IndexedDB (KaryaLinkDB_v5)</strong> · Terpakai: <strong>${formatBytes(q.used)}</strong>${q.quota ? ` dari ${formatBytes(q.quota)}` : ''}`;
      }

      const snaps = await dbListSnapshots();
      const sBox = container.querySelector('#snapshotsListBox');
      if (sBox) {
        sBox.innerHTML = snaps.length
          ? snaps.map(sn => `<div class="builder-item"><div class="builder-item-info"><div class="builder-item-title">${escapeHtml(sn.label)}</div><div class="builder-item-sub">${escapeHtml(sn.createdAt)}</div></div><button type="button" class="btn btn-sm" data-restore-snap="${escapeHtml(sn.id)}">↺ Pulihkan</button></div>`).join('')
          : `<span style="font-size:11.5px;color:var(--text-muted)">Belum ada snapshot. Klik tombol di atas sebelum perubahan besar.</span>`;
        sBox.querySelectorAll('[data-restore-snap]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const full = await dbGetSnapshot(btn.dataset.restoreSnap);
            if (full && store.restoreFromSnapshot(full.data)) {
              showToast('Database berhasil dipulihkan dari snapshot!');
            }
          });
        });
      }

      const files = await dbListFiles();
      const fBox = container.querySelector('#storedFilesBox');
      if (fBox) {
        fBox.innerHTML = files.length
          ? files.map(f => `<div class="builder-item"><div class="builder-item-info"><div class="builder-item-title" style="font-family:var(--font-mono);font-size:11.5px">${escapeHtml(f.name)}</div><div class="builder-item-sub">${formatBytes(f.size)} · ${escapeHtml(f.uploadedAt)}</div></div><div style="display:flex;gap:4px"><button type="button" class="btn btn-sm" data-dl-dbfile="${escapeHtml(f.id)}">↓</button><button type="button" class="btn btn-sm btn-danger" data-del-dbfile="${escapeHtml(f.id)}">×</button></div></div>`).join('')
          : `<span style="font-size:11.5px;color:var(--text-muted)">Belum ada file biner di IndexedDB. Unggah file di Tool User atau Tambah Aset.</span>`;
        fBox.querySelectorAll('[data-dl-dbfile]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const rec = await dbGetFileBlob(btn.dataset.dlDbfile);
            if (rec?.blob) downloadBlob(rec.blob, rec.name);
          });
        });
        fBox.querySelectorAll('[data-del-dbfile]').forEach(btn => {
          btn.addEventListener('click', async () => {
            await dbDeleteFile(btn.dataset.delDbfile);
            showToast('File dihapus dari Storage DB.');
            onFullRender();
          });
        });
      }
    })();

    container.querySelector('#btnPublishPublicJson')?.addEventListener('click', () => {
      exportPublicConfigJson(store.getState());
    });

    container.querySelector('#createSnapshotBtn')?.addEventListener('click', async () => {
      await store.createSafeBackup('Backup Aman Pemilik');
      showToast('Snapshot Rollback tersimpan di IndexedDB!');
      onFullRender();
    });

    const bindInteg = (id, fn) => container.querySelector('#' + id)?.addEventListener('input', e => store.mutate(s => fn(s.integrations, e.target.value), { silent: true, ownerOnly: true }));
    bindInteg('sbUrl', (i, v) => { i.supabase.url = v.trim(); });
    bindInteg('sbKey', (i, v) => { i.supabase.anonKey = v.trim(); });
    bindInteg('sbSiteId', (i, v) => { i.supabase.siteId = v.trim(); });
    bindInteg('sbBucket', (i, v) => { i.supabase.storageBucket = v.trim(); });
    bindInteg('whDiscord', (i, v) => { i.discordWebhook = v.trim(); });
    bindInteg('whTgToken', (i, v) => { i.telegramBotToken = v.trim(); });
    bindInteg('whTgChat', (i, v) => { i.telegramChatId = v.trim(); });
    bindInteg('whSheets', (i, v) => { i.googleSheetsWebhook = v.trim(); });
    bindInteg('whWa', (i, v) => { i.whatsappOrderNumber = v.trim(); });

    container.querySelector('#btnSbAuthLogin')?.addEventListener('click', async () => {
      const sb = store.getState().integrations.supabase;
      const email = (container.querySelector('#sbAuthEmail')?.value || '').trim();
      const pass = container.querySelector('#sbAuthPass')?.value || '';
      const res = await signInSupabaseAdmin(sb.url, sb.anonKey, email, pass);
      showToast(res.message);
      if (res.ok) {
        store.mutate(s => {
          s.integrations.supabase.accessToken = res.accessToken;
          s.integrations.supabase.authEmail = res.userEmail;
          store.logAudit(s.auth.session?.identity || 'Owner', `Login Supabase Auth (${res.userEmail})`);
        }, { ownerOnly: true });
      }
    });

    container.querySelector('#sbAutoSync')?.addEventListener('change', e => store.mutate(s => { s.integrations.supabase.autoSync = e.target.checked; }, { ownerOnly: true }));

    container.querySelector('#btnSyncUp')?.addEventListener('click', async () => {
      const res = await syncStateToSupabase(store.getState().integrations.supabase, store.getState());
      showToast(res.message);
      if (res.ok) {
        store.mutate(s => {
          s.integrations.supabase.lastSyncedAt = new Date().toISOString().slice(0, 16).replace('T', ' ');
          s.meta.publishedSource = 'Supabase Cloud';
        }, { ownerOnly: true });
      }
    });

    container.querySelector('#btnSyncDown')?.addEventListener('click', async () => {
      const res = await pullStateFromSupabase(store.getState().integrations.supabase);
      if (!res.ok) return showToast(res.message);
      store.mutate(s => {
        store.applyPublicCatalog(res.data, 'Supabase Cloud', res.data.updated_at);
        store.logAudit(s.auth.session?.identity || 'Owner', 'Menarik data terbaru dari Supabase Cloud');
      }, { ownerOnly: true });
      showToast('Data terbaru berhasil ditarik dari Supabase!');
    });

    container.querySelector('#btnTestWebhook')?.addEventListener('click', async () => {
      const results = await notifyExternalApps(store.getState().integrations, 'TEST_KONEKSI', {
        orderId: 'TEST-001',
        buyer: store.getState().header.creatorName,
        method: 'System Check',
        total: 0,
        text: `Tes koneksi webhook dari ${store.getState().header.creatorName} berhasil!`
      });
      if (!results.length) showToast('Isi minimal 1 URL Webhook (Discord / Telegram / Google Sheets).');
      else showToast(results.map(r => `${r.app}: ${r.ok ? 'OK' : 'Gagal'}`).join(' · '));
    });

    container.querySelector('#btnCopyGasScript')?.addEventListener('click', () => {
      copyText(GOOGLE_SHEETS_APPS_SCRIPT, 'Skrip Google Sheets Apps Script disalin!');
    });
  }

  // Wire THEME
  if (tab === 'theme') {
    container.querySelectorAll('[data-set-palette]').forEach(b => b.addEventListener('click', () => store.mutate(s => { s.theme.palette = b.dataset.setPalette; })));
    container.querySelectorAll('[data-set-card-layout]').forEach(b => b.addEventListener('click', () => store.mutate(s => { s.theme.cardLayout = b.dataset.setCardLayout; })));
  }

  // Wire SECURITY (Owner Only!)
  if (tab === 'security' && isOwner) {
    container.querySelector('#selVerifMode')?.addEventListener('change', e => store.mutate(s => { s.payments.security.verificationMode = e.target.value; }, { ownerOnly: true }));
    container.querySelector('#chkUniqueCode')?.addEventListener('change', e => store.mutate(s => { s.payments.security.enableUniqueCode = e.target.checked; }, { ownerOnly: true }));
    container.querySelector('#chkRefId')?.addEventListener('change', e => store.mutate(s => { s.payments.security.requireRefId = e.target.checked; }, { ownerOnly: true }));
    container.querySelector('#chkHumanChallenge')?.addEventListener('change', e => store.mutate(s => { s.payments.security.requireHumanChallenge = e.target.checked; }, { ownerOnly: true }));
    container.querySelectorAll('[data-approve-order]').forEach(btn => btn.addEventListener('click', () => {
      const oid = btn.dataset.approveOrder;
      store.mutate(s => {
        const ord = s.orders.find(o => o.id === oid);
        if (ord) { ord.status = 'Lunas'; ord.licenseKey = generateLicenseKey(ord.id, ord.buyerEmail); store.logAudit(s.auth.session?.identity || 'Owner', `Menyetujui #${oid}`); }
      }, { ownerOnly: true });
      showToast(`Pesanan #${oid} disetujui!`);
    }));
    container.querySelectorAll('[data-reject-order]').forEach(btn => btn.addEventListener('click', () => {
      const oid = btn.dataset.rejectOrder;
      store.mutate(s => { const ord = s.orders.find(o => o.id === oid); if (ord) ord.status = 'Ditolak'; }, { ownerOnly: true });
    }));
    container.querySelectorAll('[data-wallet-toggle]').forEach(c => c.addEventListener('change', () => { store.mutate(s => { s.payments.wallets[c.dataset.walletToggle].enabled = c.checked; }, { silent: true, ownerOnly: true }); onLiveUpdate(); }));
    container.querySelectorAll('[data-wallet-account]').forEach(i => i.addEventListener('input', () => store.mutate(s => { s.payments.wallets[i.dataset.walletAccount].account = i.value; }, { silent: true, ownerOnly: true })));
    container.querySelectorAll('[data-wallet-holder]').forEach(i => i.addEventListener('input', () => store.mutate(s => { s.payments.wallets[i.dataset.walletHolder].holder = i.value; }, { silent: true, ownerOnly: true })));

    container.querySelector('#updateOwnerPwForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const cur = container.querySelector('#curOwnerPw').value;
      const nw = container.querySelector('#newOwnerPw').value;
      const curHash = await derivePasswordHash(cur, state.auth.ownerSalt || 'salt');
      if (curHash !== state.auth.ownerPassHash) {
        showToast('Kata sandi saat ini tidak cocok.');
        return;
      }
      const newSalt = generateRandomHex(16);
      const newHash = await derivePasswordHash(nw, newSalt);
      store.mutate(s => {
        s.auth.ownerSalt = newSalt;
        s.auth.ownerPassHash = newHash;
        store.logAudit(s.auth.ownerEmail, 'Kata sandi Pemilik diperbarui (PBKDF2)');
      }, { ownerOnly: true });
      e.target.reset();
      showToast('Kata sandi Pemilik berhasil diperbarui!');
    });
  }

  if (tab === 'analytics') {
    container.querySelector('#exportCsvBtn')?.addEventListener('click', () => exportOrdersCsv(store.getState().orders));
    container.querySelector('#resetDemoBtn')?.addEventListener('click', () => { store.resetDemo(); showToast('Konten dikembalikan ke awal.'); });
  }
}
