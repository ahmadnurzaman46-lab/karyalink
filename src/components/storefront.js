import { UI_ICONS } from '../data/assets.js';
import { renderAnimatedAssetArt } from '../data/animatedIcons.js';
import { ASSET_TYPE_META, formatPrice } from '../state/store.js';
import { escapeHtml, formatBytes } from '../utils/dom.js';

function renderVisitorBar(state, extraClass = '') {
  const vb = state.visitorBar;
  if (!vb.enabled) return '';
  return `
    <section class="visitor-bar ${extraClass}" aria-label="Statistik Pengunjung">
      <div class="visitor-metrics">
        <span class="visitor-metric"><span class="live-dot" aria-hidden="true"></span><span>Online:</span><strong>${vb.onlineNow}</strong></span>
        <span class="visitor-metric"><span>Pengunjung:</span><strong>${Number(vb.totalVisitors).toLocaleString('id-ID')}</strong></span>
        <span class="visitor-metric"><span>Dimainkan:</span><strong>${Number(vb.totalPlays).toLocaleString('id-ID')}</strong></span>
        <span class="visitor-metric"><span>Unduhan &amp; Terjual:</span><strong>${Number(vb.totalDownloads).toLocaleString('id-ID')}</strong></span>
      </div>
      <span class="visitor-bar-note">${escapeHtml(vb.externalCounterNote)}</span>
    </section>
  `;
}

function renderCustomHtmlSlots(state, position) {
  const blocks = (state.customHtmlBlocks || []).filter(b => b.enabled && b.position === position);
  if (!blocks.length) return '';
  return `
    <section class="custom-html-slot" aria-label="Konten HTML Kustom">
      ${blocks.map(b => `
        <div class="custom-html-wrap">
          <iframe class="custom-html-frame" data-custom-html-id="${escapeHtml(b.id)}" title="${escapeHtml(b.title)}" style="height:${Number(b.height) || 120}px" sandbox="allow-scripts allow-forms allow-popups"></iframe>
        </div>
      `).join('')}
    </section>
  `;
}

function renderCommunitySection(state) {
  const com = state.community;
  if (!com || !com.enabled || !com.channels?.length) return '';
  return `
    <section class="community-section" id="komunitas" aria-label="Komunitas Sosial">
      <div class="section-head">
        <div>
          <h2 class="section-title">${escapeHtml(com.heading)}</h2>
          <p class="section-sub">${escapeHtml(com.subtitle)}</p>
        </div>
        <span class="badge badge-accent">Komunitas Aktif</span>
      </div>
      <div class="community-grid">
        ${com.channels.map(ch => `
          <a class="community-card" href="${escapeHtml(ch.url)}" target="_blank" rel="noopener noreferrer">
            <div class="community-card-top">
              <span class="community-pill" style="background:${escapeHtml(ch.color || '#1A1715')}">${escapeHtml(ch.platform)}</span>
              <span class="badge">${escapeHtml(ch.members)}</span>
            </div>
            <strong class="community-name">${escapeHtml(ch.name)}</strong>
            <p class="community-desc">${escapeHtml(ch.desc)}</p>
            <span class="community-join">Gabung Sekarang ${UI_ICONS.external}</span>
          </a>
        `).join('')}
      </div>
    </section>
  `;
}

function renderUserUploadTool(state, stagedFiles = []) {
  const tool = state.userUploadTool;
  if (!tool || !tool.enabled) return '';
  return `
    <section class="upload-tool-section" id="user-upload-tool" aria-label="Tool Unggah Multi-File">
      <div class="section-head">
        <div>
          <h2 class="section-title">${escapeHtml(tool.heading)}</h2>
          <p class="section-sub">${escapeHtml(tool.subtitle)}</p>
        </div>
        <span class="badge badge-success">Multi-File · Auto Deteksi</span>
      </div>

      <form class="upload-tool-form" id="userMultiUploadForm">
        <label class="multi-dropzone" id="userDropzone">
          <strong style="font-size:14px">Klik atau Tarik Beberapa File ke Sini Sekaligus</strong>
          <span style="font-size:12px;color:var(--text-muted)">Mendukung: .svg, .pdf, .pptx, .csv, .xlsx, .txt, .md, .apk, .zip, .mp3, .wav, .html, gambar</span>
          <input type="file" id="userMultiFileInput" multiple hidden />
        </label>

        ${stagedFiles.length ? `
          <div class="builder-list" id="stagedFilesList">
            ${stagedFiles.map((f, idx) => `
              <div class="builder-item">
                <div class="builder-item-info">
                  <div class="builder-item-title" style="font-family:var(--font-mono);font-size:12px">${escapeHtml(f.name)}</div>
                  <div class="builder-item-sub">${escapeHtml(f.formatLabel)} · ${formatBytes(f.size)}</div>
                </div>
                <button type="button" class="btn btn-sm btn-danger" data-remove-staged="${idx}">${UI_ICONS.trash}</button>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div class="upload-tool-inputs">
          <input type="text" id="userUploadSender" placeholder="Nama kamu / handle komunitas *" required />
          <input type="text" id="userUploadNote" placeholder="Catatan singkat (mis: brief komisi atau kontribusi aset)" required />
          <button type="submit" class="btn btn-primary">Kirim ${stagedFiles.length ? `(${stagedFiles.length} File)` : 'Berkas'}</button>
        </div>
      </form>

      ${tool.submissions && tool.submissions.length ? `
        <div style="margin-top:14px">
          <div style="font-size:11.5px;font-weight:700;color:var(--text-muted);margin-bottom:8px">Kiriman Multi-File Terbaru (${tool.submissions.length})</div>
          <div class="submissions-strip">
            ${tool.submissions.slice(0, 3).map(sub => `
              <div class="submission-chip">
                <strong>${escapeHtml(sub.sender)}</strong>
                <span>${escapeHtml(sub.note)}</span>
                <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px">
                  ${(sub.files || []).map(f => `<span class="badge" style="font-family:var(--font-mono);font-size:10px">${escapeHtml(f.name)}</span>`).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}
    </section>
  `;
}

export function renderStorefrontHtml(state, stagedFiles = []) {
  const { header, footer, ui, theme, categories, blocks, assets, payments, wishlist = [] } = state;

  const filteredAssets = assets.filter(asset => {
    const matchCat = ui.selectedCategory === 'Semua' || asset.category === ui.selectedCategory;
    const q = (ui.searchQuery || '').trim().toLowerCase();
    const matchQuery = !q ||
      asset.title.toLowerCase().includes(q) ||
      asset.description.toLowerCase().includes(q) ||
      asset.formatLabel.toLowerCase().includes(q) ||
      asset.type.toLowerCase().includes(q);
    const matchPrice =
      ui.priceFilter === 'all' ||
      (ui.priceFilter === 'free' && (!asset.priceIdr || asset.priceIdr <= 0)) ||
      (ui.priceFilter === 'paid' && asset.priceIdr > 0) ||
      (ui.priceFilter === 'wishlist' && wishlist.includes(asset.id));
    return matchCat && matchQuery && matchPrice;
  });

  const allCategories = ['Semua', ...categories];

  const announcementHtml = header.showAnnouncement
    ? `<div class="sf-announcement"><span>${escapeHtml(header.announcementText)}</span></div>`
    : '';

  const socialsHtml = (header.socials || []).map(s => `
    <a class="sf-social-pill" href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">
      ${escapeHtml(s.label)} ${UI_ICONS.external}
    </a>
  `).join('');

  const bannerH = header.layout === 'minimal' ? 56 : (Number(header.bannerHeight) || 168);
  const hasBannerText = header.layout !== 'minimal' && (header.bannerTitle || header.bannerSubtitle);

  const headerHtml = `
    <header class="sf-header layout-${escapeHtml(header.layout)}" id="top">
      <div class="sf-banner" style="min-height:${bannerH}px;background:${escapeHtml(header.bannerColor)}">
        ${header.bannerImageUrl ? `<img class="sf-banner-img" src="${escapeHtml(header.bannerImageUrl)}" alt="Banner ${escapeHtml(header.creatorName)}" />` : ''}
        <div class="sf-banner-overlay" style="opacity:${header.bannerOverlay ?? 0.35}"></div>
        ${hasBannerText ? `
          <div class="sf-banner-content">
            ${header.bannerTitle ? `<div class="sf-banner-title">${escapeHtml(header.bannerTitle)}</div>` : ''}
            ${header.bannerSubtitle ? `<div class="sf-banner-sub">${escapeHtml(header.bannerSubtitle)}</div>` : ''}
            ${header.bannerCtaLabel ? `<a class="sf-banner-cta" href="${escapeHtml(header.bannerCtaUrl || '#katalog')}">${escapeHtml(header.bannerCtaLabel)}</a>` : ''}
          </div>
        ` : ''}
      </div>
      <div class="sf-header-body">
        <div class="sf-profile-main">
          <div class="sf-avatar-wrap">
            <img src="${escapeHtml(header.avatarUrl)}" alt="Logo ${escapeHtml(header.creatorName)}" />
          </div>
          <div>
            <div class="sf-title-row">
              <h1 class="sf-creator-name">${escapeHtml(header.creatorName)}</h1>
              ${header.verified ? `<span class="verified-badge" title="Kreator Terverifikasi">${UI_ICONS.verified}</span>` : ''}
            </div>
            <p class="sf-tagline">${escapeHtml(header.tagline)}</p>
          </div>
        </div>
        ${socialsHtml ? `<nav class="sf-socials" aria-label="Tautan Sosial">${socialsHtml}</nav>` : ''}
      </div>
    </header>
  `;

  const blocksHtml = blocks.length
    ? `<section class="sf-blocks" aria-label="Tautan Cepat">
        ${blocks.map(b => `
          <a class="sf-link-block" href="${escapeHtml(b.url)}" ${b.url.startsWith('http') ? 'target="_blank" rel="noopener noreferrer"' : ''}>
            <div class="sf-link-block-left">
              <div class="sf-link-block-icon">${UI_ICONS.logo}</div>
              <div>
                <div class="sf-link-block-title">${escapeHtml(b.title)}</div>
                <div class="sf-link-block-sub">${escapeHtml(b.subtitle)}</div>
              </div>
            </div>
            <span class="badge badge-accent">${escapeHtml(b.tag || 'Link')}</span>
          </a>
        `).join('')}
      </section>`
    : '';

  const categoryPillsHtml = allCategories.map(cat => {
    const count = cat === 'Semua' ? assets.length : assets.filter(a => a.category === cat).length;
    return `
      <button type="button" class="cat-pill ${ui.selectedCategory === cat ? 'is-active' : ''}" data-action="select-category" data-category="${escapeHtml(cat)}">
        <span>${escapeHtml(cat)}</span>
        <span class="cat-count">${count}</span>
      </button>
    `;
  }).join('');

  const assetsGridHtml = filteredAssets.length
    ? filteredAssets.map(asset => {
        const rawLiveUrl = (asset.embedUrl || (['web', 'app', 'game'].includes(asset.type) ? asset.externalUrl : '') || '').trim();
        const liveUrl = /^https?:\/\//i.test(rawLiveUrl) ? rawLiveUrl : '';
        const liveHtml = (asset.livePreview && (asset.webHtml || asset.gameHtml)) ? (asset.webHtml || asset.gameHtml) : '';
        const showLiveThumb = Boolean((liveUrl && asset.livePreview !== false) || liveHtml);
        const isPlayable = asset.type === 'game' || asset.type === 'app' || asset.type === 'web' || Boolean(liveUrl);
        const isAudio = asset.type === 'audio';
        const isFree = !asset.priceIdr || asset.priceIdr <= 0;
        const priceLabel = formatPrice(asset.priceIdr, ui.currency, payments.usdRate);
        const inCart = state.cart.includes(asset.id);
        const isWished = wishlist.includes(asset.id);
        const typeMeta = ASSET_TYPE_META[asset.type] || { badge: 'Aset Digital' };

        return `
          <article class="asset-card" data-asset-id="${escapeHtml(asset.id)}">
            <div class="asset-thumb" data-action="open-player" data-id="${escapeHtml(asset.id)}">
              ${renderAnimatedAssetArt(asset.type)}
              ${showLiveThumb ? `
                <div class="live-preview-layer" aria-hidden="true">
                  ${liveUrl
                    ? `<iframe class="live-preview-iframe" src="${escapeHtml(liveUrl)}" loading="lazy" tabindex="-1" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerpolicy="no-referrer" title="Live Preview ${escapeHtml(asset.title)}"></iframe>`
                    : `<iframe class="live-preview-iframe" srcdoc="${escapeHtml(liveHtml)}" loading="lazy" tabindex="-1" sandbox="allow-scripts" title="Live Preview ${escapeHtml(asset.title)}"></iframe>`
                  }
                </div>
              ` : ''}
              <div class="asset-thumb-badges">
                ${showLiveThumb
                  ? `<span class="live-pill-badge"><span class="live-pill-dot"></span> LIVE PREVIEW</span>`
                  : `<span class="type-pill">${(isPlayable || isAudio) ? UI_ICONS.play : UI_ICONS.eye} ${escapeHtml(typeMeta.badge)}</span>`
                }
                <div style="display:flex;gap:6px;align-items:center;pointer-events:auto">
                  ${asset.featured ? `<span class="featured-pill">Unggulan</span>` : ''}
                  <button type="button" class="wish-btn ${isWished ? 'is-active' : ''}" data-action="toggle-wish" data-id="${escapeHtml(asset.id)}" aria-label="Simpan Favorit">${isWished ? '♥' : '♡'}</button>
                </div>
              </div>
              <div class="play-overlay">
                <span class="play-overlay-btn">${showLiveThumb ? `${UI_ICONS.play} Buka Live Preview` : isPlayable ? `${UI_ICONS.play} Mainkan` : isAudio ? `${UI_ICONS.play} Putar Audio` : `${UI_ICONS.eye} Pratinjau`}</span>
              </div>
            </div>
            <div class="asset-body">
              <div class="asset-meta-row">
                <span class="asset-cat-label">${escapeHtml(asset.category)}</span>
                <span class="asset-format-tag">${escapeHtml(asset.formatLabel)}</span>
              </div>
              <h2 class="asset-title">${escapeHtml(asset.title)}</h2>
              <p class="asset-desc">${escapeHtml(asset.description)}</p>
              <div class="asset-stats">
                <span>★ ${asset.rating || '4.9'} (${asset.reviewCount || 12})</span>
                ${(isPlayable || isAudio) ? `<span>▶ ${Number(asset.plays || 0).toLocaleString('id-ID')}</span>` : ''}
                <span>↓ ${Number(asset.downloads || 0).toLocaleString('id-ID')}</span>
              </div>
              <div class="asset-footer">
                <span class="asset-price ${isFree ? 'is-free' : ''}">${priceLabel}</span>
                <div class="asset-actions">
                  <button type="button" class="btn btn-sm" data-action="open-player" data-id="${escapeHtml(asset.id)}">
                    ${liveUrl ? `${UI_ICONS.play} Live` : isPlayable ? `${UI_ICONS.play} Main` : isAudio ? `${UI_ICONS.play} Putar` : `${UI_ICONS.eye} Lihat`}
                  </button>
                  ${isFree
                    ? `<button type="button" class="btn btn-sm btn-secondary" data-action="download-free" data-id="${escapeHtml(asset.id)}">${UI_ICONS.download} Unduh</button>`
                    : `
                      <button type="button" class="btn btn-sm ${inCart ? 'btn-secondary' : ''}" data-action="toggle-cart" data-id="${escapeHtml(asset.id)}">${inCart ? '✓' : '+ Keranjang'}</button>
                      <button type="button" class="btn btn-sm btn-primary" data-action="buy-now" data-id="${escapeHtml(asset.id)}">Beli</button>
                    `
                  }
                </div>
              </div>
            </div>
          </article>
        `;
      }).join('')
    : `<div class="builder-section" style="text-align:center;padding:36px;"><strong>Belum ada aset yang cocok dengan filter ini.</strong></div>`;

  const enabledWallets = Object.values(payments.wallets).filter(w => w.enabled);

  const trustStripHtml = `
    <section class="trust-strip" aria-label="Jaminan Keamanan Pembelian">
      <div class="trust-item"><strong>🛡 Pembelian Terlindungi</strong><span>Kode transfer unik + verifikasi referensi &amp; kunci lisensi digital</span></div>
      <div class="trust-item"><strong>📦 12 Format Aset Digital</strong><span>Game HTML5, APK, Canva, Sheet, PPTX, Prompt, Audio, Web, SVG, PDF &amp; ZIP</span></div>
      <div class="trust-item"><strong>📱 Auto-Responsive</strong><span>Tampilan otomatis menyesuaikan layar HP, Tablet, dan Desktop</span></div>
    </section>
  `;

  const footerHtml = `
    <footer class="sf-footer" id="footer">
      <div class="sf-footer-top">
        <div>
          <strong style="font-size:15px">${escapeHtml(header.creatorName)}</strong>
          <p style="margin:4px 0 0;font-size:13px;color:var(--text-secondary)">${escapeHtml(footer.brandNote)}</p>
        </div>
        ${footer.showNewsletter ? `
          <form class="sf-footer-newsletter" data-action="newsletter-submit">
            <input type="email" required placeholder="Email kamu untuk info aset gratis..." aria-label="Email langganan" />
            <button type="submit" class="btn btn-primary">Langganan</button>
          </form>
        ` : ''}
      </div>
      ${footer.links && footer.links.length ? `
        <nav class="sf-footer-links" aria-label="Tautan Footer">
          ${footer.links.map(l => l.url === '#orders'
            ? `<a href="#orders" data-action="open-order-lookup">${escapeHtml(l.label)}</a>`
            : `<a href="${escapeHtml(l.url)}" ${l.url.startsWith('http') ? 'target="_blank" rel="noopener noreferrer"' : ''}>${escapeHtml(l.label)}</a>`
          ).join('')}
        </nav>
      ` : ''}
      <div class="sf-footer-bottom">
        <span>${escapeHtml(footer.copyright)}</span>
        ${footer.showWalletBadges ? `
          <div class="wallet-badges-row">
            <span>Pembayaran:</span>
            ${enabledWallets.map(w => `<span class="wallet-chip">${escapeHtml(w.label)}</span>`).join('')}
          </div>
        ` : ''}
      </div>
    </footer>
  `;

  return `
    ${announcementHtml}
    <div class="storefront-container">
      ${state.visitorBar.position === 'top' ? renderVisitorBar(state) : ''}
      ${headerHtml}
      ${renderCustomHtmlSlots(state, 'after_header')}
      ${blocksHtml}
      ${renderCustomHtmlSlots(state, 'before_catalog')}

      <section id="katalog" aria-label="Katalog Aset Digital">
        <div class="sf-toolbar">
          <div class="category-pills" role="tablist" aria-label="Kategori Aset">${categoryPillsHtml}</div>
          <div class="sf-search-wrap">
            <div class="sf-search">
              <span class="sf-search-icon">${UI_ICONS.search}</span>
              <input type="text" id="storefrontSearchInput" value="${escapeHtml(ui.searchQuery)}" placeholder="Cari canva, sheet, apk, prompt, audio..." aria-label="Cari aset digital" />
            </div>
            <select id="priceFilterSelect" class="btn btn-sm" aria-label="Filter Harga">
              <option value="all" ${ui.priceFilter === 'all' ? 'selected' : ''}>Semua Harga</option>
              <option value="free" ${ui.priceFilter === 'free' ? 'selected' : ''}>Gratis</option>
              <option value="paid" ${ui.priceFilter === 'paid' ? 'selected' : ''}>Berbayar</option>
              <option value="wishlist" ${ui.priceFilter === 'wishlist' ? 'selected' : ''}>♥ Favorit (${wishlist.length})</option>
            </select>
            <div class="segmented" role="group" aria-label="Mode Tampilan Katalog">
              <button type="button" class="segmented-btn ${theme.cardLayout === 'grid' ? 'is-active' : ''}" data-action="set-card-layout" data-layout="grid" title="Tampilan Kotak">⊞ Kotak</button>
              <button type="button" class="segmented-btn ${theme.cardLayout === 'list' ? 'is-active' : ''}" data-action="set-card-layout" data-layout="list" title="Tampilan List">☰ List</button>
            </div>
          </div>
        </div>
        <div class="asset-grid layout-${escapeHtml(theme.cardLayout)}">${assetsGridHtml}</div>
      </section>

      ${renderUserUploadTool(state, stagedFiles)}
      ${renderCommunitySection(state)}
      ${trustStripHtml}
      ${renderCustomHtmlSlots(state, 'before_footer')}
      ${state.visitorBar.position === 'bottom' ? renderVisitorBar(state, 'is-footer-pos') : ''}
      ${footerHtml}
    </div>
  `;
}

export function hydrateCustomHtmlFrames(rootEl, state) {
  rootEl.querySelectorAll('iframe[data-custom-html-id]').forEach(frame => {
    const block = (state.customHtmlBlocks || []).find(b => b.id === frame.dataset.customHtmlId);
    if (!block) return;
    frame.srcdoc = `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;padding:0;background:transparent;overflow:hidden;font-family:system-ui,-apple-system,sans-serif}</style></head><body>${block.html}</body></html>`;
  });
}
