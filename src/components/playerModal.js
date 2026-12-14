import { UI_ICONS } from '../data/assets.js';
import { renderAnimatedAssetArt } from '../data/animatedIcons.js';
import { ASSET_TYPE_META, formatPrice, store } from '../state/store.js';
import { copyText, downloadAssetPackage, escapeHtml, formatBytes, showToast } from '../utils/dom.js';
import { downloadBlob } from '../utils/pdf.js';
import { createDemoWavBlob } from '../utils/audio.js';

export function openAssetPlayerModal(assetId, onBuyNow) {
  const state = store.getState();
  const asset = state.assets.find(a => a.id === assetId);
  if (!asset) return;

  const rawLiveUrl = (asset.embedUrl || (['web', 'app', 'game'].includes(asset.type) ? asset.externalUrl : '') || '').trim();
  const liveUrl = /^https?:\/\//i.test(rawLiveUrl) ? rawLiveUrl : '';
  const isPlayable = asset.type === 'game' || asset.type === 'app' || asset.type === 'web' || Boolean(liveUrl);
  const isFree = !asset.priceIdr || asset.priceIdr <= 0;

  if (isPlayable || asset.type === 'audio') {
    store.mutate(s => {
      const target = s.assets.find(a => a.id === assetId);
      if (target) target.plays = (target.plays || 0) + 1;
      s.visitorBar.totalPlays = (s.visitorBar.totalPlays || 0) + 1;
    });
  }

  const backdrop = document.getElementById('mainModal');
  const dialog = document.getElementById('mainModalDialog');
  dialog.className = 'modal-dialog';

  let bodyHtml = '';
  let createdAudioUrl = null;

  if (isPlayable) {
    bodyHtml = `
      ${liveUrl ? `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;padding:7px 10px;background:var(--bg-subtle);border-radius:10px;font-size:11.5px">
          <span style="display:inline-flex;align-items:center;gap:6px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--font-mono)">
            <span class="live-pill-dot"></span>
            <span>${escapeHtml(liveUrl)}</span>
          </span>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
            <div class="segmented" role="group" aria-label="Ukuran Pratinjau">
              <button type="button" class="segmented-btn is-active" data-modal-vp="desktop">Desktop</button>
              <button type="button" class="segmented-btn" data-modal-vp="tablet">Tablet</button>
              <button type="button" class="segmented-btn" data-modal-vp="mobile">HP</button>
            </div>
            <a class="btn btn-sm btn-secondary" href="${escapeHtml(liveUrl)}" target="_blank" rel="noopener noreferrer">Buka Situs Asli ${UI_ICONS.external}</a>
          </div>
        </div>
      ` : ''}
      <div class="game-stage-wrap">
        <iframe id="playableFrame" class="game-iframe vp-modal-desktop" title="${escapeHtml(asset.title)}" sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-popups allow-modals" referrerpolicy="no-referrer"></iframe>
      </div>
      ${liveUrl ? `<div style="margin-top:8px;font-size:11.5px;color:var(--text-muted)">💡 Jika pratinjau tidak muncul (situs eksternal memblokir iframe via header <code>frame-ancestors 'self'</code>), klik tombol <strong>Buka Situs Asli ↗</strong> di atas.</div>` : ''}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-top:12px;">
        <span style="font-size:12.5px;color:var(--text-secondary)">${escapeHtml(asset.description)}</span>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn btn-sm" id="reloadGameBtn">↺ Muat Ulang</button>
          <button type="button" class="btn btn-sm" id="fullscreenGameBtn">⛶ Layar Penuh</button>
        </div>
      </div>
    `;
  } else if (asset.type === 'svg') {
    const icons = asset.svgIcons && asset.svgIcons.length
      ? asset.svgIcons
      : [{ name: asset.title, svg: asset.customSvg || '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/></svg>' }];

    bodyHtml = `
      <div class="svg-inspector-layout">
        <div>
          <div class="svg-preview-canvas bg-checker" id="svgPreviewCanvas">
            <div id="svgStageInner" style="width:96px;height:96px;color:#1A1715;transition:all 150ms ease"></div>
          </div>
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-top:12px">
            <div class="segmented">
              <button type="button" class="segmented-btn is-active" data-svg-bg="bg-checker">Transparan</button>
              <button type="button" class="segmented-btn" data-svg-bg="bg-light">Terang</button>
              <button type="button" class="segmented-btn" data-svg-bg="bg-dark">Gelap</button>
            </div>
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600">
              Warna <input type="color" id="svgColorPicker" value="#1A1715" style="width:28px;height:24px;border:none;background:none;cursor:pointer" />
            </label>
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600">
              Zoom <input type="range" id="svgZoomRange" min="48" max="176" value="104" style="width:80px" />
            </label>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <strong id="svgActiveName" style="font-size:14px">${escapeHtml(icons[0].name)}</strong>
            <div style="display:flex;gap:6px">
              <button type="button" class="btn btn-sm" id="copySvgCodeBtn">${UI_ICONS.copy} Salin SVG</button>
              <button type="button" class="btn btn-sm btn-secondary" id="downloadSingleSvgBtn">${UI_ICONS.download} .SVG</button>
            </div>
          </div>
          <pre class="code-block" id="svgCodePreview" style="max-height:175px;overflow:auto;margin:0"></pre>
          <div class="svg-pack-grid" id="svgPackGrid">
            ${icons.map((ic, idx) => `
              <button type="button" class="svg-pack-item ${idx === 0 ? 'is-active' : ''}" data-svg-idx="${idx}">
                <span style="width:24px;height:24px">${ic.svg}</span>
                <span>${escapeHtml(ic.name)}</span>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  } else if (asset.type === 'pdf') {
    if (asset.pdfDataUrl) {
      bodyHtml = `<iframe src="${escapeHtml(asset.pdfDataUrl)}" style="width:100%;height:460px;border:1px solid var(--border-subtle);border-radius:12px" title="${escapeHtml(asset.title)}"></iframe>`;
    } else {
      const sections = asset.pdfSpec?.sections || [{ heading: 'Ringkasan', body: asset.description }];
      bodyHtml = `
        <div class="pdf-preview-sheet">
          <div style="height:4px;background:var(--accent);border-radius:4px;margin-bottom:16px"></div>
          <span class="badge badge-accent">Pratinjau Dokumen PDF 1.4</span>
          <h3 style="margin:8px 0 4px;font-size:22px;font-family:var(--font-display)">${escapeHtml(asset.title)}</h3>
          <p style="margin:0;font-size:13px;color:#5C554E">${escapeHtml(asset.pdfSpec?.subtitle || asset.description)}</p>
          <hr style="border:none;border-top:1px solid rgba(0,0,0,0.09);margin:16px 0" />
          <div style="display:grid;gap:14px">
            ${sections.map(s => `<div><h4 style="margin:0 0 4px;font-size:14px;color:#C4532E">${escapeHtml(s.heading)}</h4><p style="margin:0;font-size:13px;color:#2E2A27;line-height:1.6">${escapeHtml(s.body)}</p></div>`).join('')}
          </div>
        </div>
      `;
    }
  } else if (asset.type === 'canva') {
    const meta = asset.canvaMeta || { ratio: '1080 × 1350 px', slidesCount: 20, license: 'Canva Free & Pro' };
    bodyHtml = `
      <div class="format-preview-card">
        <div style="width:100%;height:190px;border-radius:12px;overflow:hidden;margin-bottom:14px">${renderAnimatedAssetArt('canva')}</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px">
          <span class="badge badge-accent">Canva Template Link</span>
          <span class="badge">${escapeHtml(meta.ratio)}</span>
          <span class="badge">${meta.slidesCount} Halaman</span>
          <span class="badge badge-success">${escapeHtml(meta.license)}</span>
        </div>
        <p style="margin:0 0 14px;font-size:13.5px;color:var(--text-secondary)">${escapeHtml(asset.description)}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <a class="btn btn-secondary" href="${escapeHtml(asset.externalUrl || 'https://www.canva.com/')}" target="_blank" rel="noopener noreferrer">Buka Pratinjau Canva ${UI_ICONS.external}</a>
        </div>
      </div>
    `;
  } else if (asset.type === 'sheet') {
    const rows = asset.sheetData?.rows || [['Kolom A', 'Kolom B', 'Nilai'], ['Contoh Data', 'Kategori', '100.000']];
    bodyHtml = `
      <div class="format-preview-card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px">
          <div>
            <span class="badge badge-success">Spreadsheet · Google Sheets &amp; Excel (.csv/.xlsx)</span>
            <p style="margin:6px 0 0;font-size:13px;color:var(--text-secondary)">${escapeHtml(asset.description)}</p>
          </div>
          ${asset.sheetData?.externalUrl ? `<a class="btn btn-sm" href="${escapeHtml(asset.sheetData.externalUrl)}" target="_blank" rel="noopener noreferrer">Google Sheets ${UI_ICONS.external}</a>` : ''}
        </div>
        <div class="sheet-table-wrap">
          <table class="sheet-table">
            <thead><tr>${rows[0].map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
            <tbody>${rows.slice(1).map(r => `<tr>${r.map(c => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody>
          </table>
        </div>
      </div>
    `;
  } else if (asset.type === 'pptx') {
    const slides = asset.slides || [{ title: asset.title, bullets: [asset.description] }];
    bodyHtml = `
      <div class="format-preview-card">
        <div class="pptx-stage" id="pptxStage"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px">
          <button type="button" class="btn btn-sm" id="pptxPrevBtn">← Slide Sebelumnya</button>
          <span id="pptxCounter" style="font-family:var(--font-mono);font-size:12.5px;font-weight:700">1 / ${slides.length}</span>
          <button type="button" class="btn btn-sm" id="pptxNextBtn">Slide Berikutnya →</button>
        </div>
      </div>
    `;
  } else if (asset.type === 'apk') {
    const meta = asset.apkMeta || { packageName: 'id.karyalink.app', version: '1.0.0', size: '15 MB', minSdk: 'Android 8.0+', sha256: 'E4B9-77A1-3C82-9F10' };
    bodyHtml = `
      <div class="format-preview-card" style="display:grid;gap:12px">
        <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">
          <div style="width:120px;height:80px;border-radius:12px;overflow:hidden;flex-shrink:0">${renderAnimatedAssetArt('apk')}</div>
          <div>
            <span class="badge badge-success">Paket Android (.APK) · Terverifikasi</span>
            <h4 style="margin:6px 0 2px;font-size:16px">${escapeHtml(asset.title)}</h4>
            <div style="font-size:12px;color:var(--text-muted);font-family:var(--font-mono)">${escapeHtml(meta.packageName)}</div>
          </div>
        </div>
        <p style="margin:0;font-size:13px;color:var(--text-secondary)">${escapeHtml(asset.description)}</p>
        <div class="apk-meta-grid">
          <div class="stat-tile"><div class="stat-tile-label">Versi Rilis</div><div class="stat-tile-val" style="font-size:13.5px">${escapeHtml(meta.version)}</div></div>
          <div class="stat-tile"><div class="stat-tile-label">Ukuran File</div><div class="stat-tile-val" style="font-size:13.5px">${escapeHtml(meta.size || '18 MB')}</div></div>
          <div class="stat-tile"><div class="stat-tile-label">Minimum OS</div><div class="stat-tile-val" style="font-size:13.5px">${escapeHtml(meta.minSdk)}</div></div>
          <div class="stat-tile"><div class="stat-tile-label">SHA-256 Checksum</div><div class="stat-tile-val" style="font-size:11.5px;word-break:break-all">${escapeHtml(meta.sha256)}</div></div>
        </div>
      </div>
    `;
  } else if (asset.type === 'prompt') {
    const prompts = asset.prompts || [{ label: asset.title, text: asset.description }];
    bodyHtml = `
      <div style="display:grid;gap:12px">
        <span class="badge badge-accent" style="width:fit-content">Format Teks Prompt (.TXT / .MD) · Siap Salin</span>
        ${prompts.map((p, i) => `
          <div class="builder-section" style="gap:8px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
              <strong style="font-size:13.5px">${i + 1}. ${escapeHtml(p.label)}</strong>
              <button type="button" class="btn btn-sm" data-copy-prompt="${i}">${UI_ICONS.copy} Salin Prompt</button>
            </div>
            <pre class="code-block" style="margin:0;font-size:12px;line-height:1.55">${escapeHtml(p.text)}</pre>
          </div>
        `).join('')}
      </div>
    `;
  } else if (asset.type === 'audio') {
    bodyHtml = `
      <div class="format-preview-card" style="display:grid;gap:14px">
        <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">
          <div style="width:120px;height:80px;border-radius:12px;overflow:hidden;flex-shrink:0">${renderAnimatedAssetArt('audio')}</div>
          <div>
            <span class="badge badge-accent">Format Suara · WAV / MP3 Preview</span>
            <h4 style="margin:6px 0 2px">${escapeHtml(asset.title)}</h4>
            <div style="font-size:12px;color:var(--text-secondary)">${escapeHtml(asset.description)}</div>
          </div>
        </div>
        <div style="padding:14px;background:var(--bg-subtle);border-radius:12px">
          <audio id="assetAudioPlayer" controls style="width:100%"></audio>
          <div style="font-size:11.5px;color:var(--text-muted);margin-top:6px">Putar langsung pratinjau audio 16-bit WAV langsung di browser (tanpa plugin eksternal).</div>
        </div>
      </div>
    `;
  } else {
    // ZIP Archive or Multi-File Bundle
    const filesList = asset.uploadedFiles && asset.uploadedFiles.length
      ? asset.uploadedFiles.map(f => ({ name: f.name, size: formatBytes(f.size) }))
      : (asset.zipContents || [{ name: 'README.txt', content: asset.description }]).map(f => ({ name: f.name, size: formatBytes(String(f.content || '').length) }));
    bodyHtml = `
      <div class="format-preview-card" style="display:grid;gap:12px">
        <div>
          <span class="badge badge-accent">Arsip ZIP / Bundle Multi-File (${filesList.length} File)</span>
          <p style="margin:8px 0 0;font-size:13px;color:var(--text-secondary)">${escapeHtml(asset.description)}</p>
        </div>
        <div class="builder-list">
          ${filesList.map(f => `
            <div class="builder-item">
              <div class="builder-item-info">
                <div class="builder-item-title" style="font-family:var(--font-mono);font-size:12.5px">📦 ${escapeHtml(f.name)}</div>
              </div>
              <span class="badge">${escapeHtml(f.size)}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // If asset also has extra uploaded multi-file attachments, display them clearly
  if (asset.uploadedFiles && asset.uploadedFiles.length && asset.type !== 'zip') {
    bodyHtml += `
      <div class="builder-section" style="margin-top:14px">
        <strong style="font-size:12.5px">Lampiran Multi-File (${asset.uploadedFiles.length} file)</strong>
        <div class="builder-list">
          ${asset.uploadedFiles.map(f => `<div class="builder-item"><span style="font-size:12px;font-family:var(--font-mono)">${escapeHtml(f.name)}</span><span class="badge">${formatBytes(f.size)}</span></div>`).join('')}
        </div>
      </div>
    `;
  }

  const typeMeta = ASSET_TYPE_META[asset.type] || { badge: 'Aset Digital' };

  dialog.innerHTML = `
    <div class="modal-header">
      <div>
        <h3 class="modal-title">${escapeHtml(asset.title)}</h3>
        <span style="font-size:12px;color:var(--text-muted)">${escapeHtml(asset.category)} · ${escapeHtml(typeMeta.badge)} · ${escapeHtml(asset.formatLabel)}</span>
      </div>
      <button type="button" class="btn btn-icon btn-ghost" data-close-modal aria-label="Tutup">${UI_ICONS.close}</button>
    </div>
    <div class="modal-body">${bodyHtml}</div>
    <div class="modal-footer">
      <div>
        <span style="font-size:12px;color:var(--text-muted)">Harga Aset:</span>
        <strong style="font-family:var(--font-mono);font-size:16px;margin-left:6px">${formatPrice(asset.priceIdr, state.ui.currency, state.payments.usdRate)}</strong>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${isFree
          ? `<button type="button" class="btn btn-secondary" id="modalDownloadFreeBtn">${UI_ICONS.download} Unduh Gratis Sekarang</button>`
          : `<button type="button" class="btn btn-primary" id="modalBuyNowBtn">Beli Aman via E-Wallet / PayPal</button>`
        }
      </div>
    </div>
  `;

  backdrop.classList.add('is-open');

  if (isPlayable) {
    const frame = document.getElementById('playableFrame');
    const loadGame = () => {
      if (liveUrl) {
        frame.removeAttribute('srcdoc');
        frame.src = liveUrl;
      } else {
        frame.removeAttribute('src');
        frame.srcdoc = asset.gameHtml || asset.webHtml || '';
      }
    };
    loadGame();
    document.getElementById('reloadGameBtn')?.addEventListener('click', loadGame);
    document.getElementById('fullscreenGameBtn')?.addEventListener('click', () => {
      if (frame.requestFullscreen) frame.requestFullscreen();
    });
    dialog.querySelectorAll('[data-modal-vp]').forEach(btn => {
      btn.addEventListener('click', () => {
        dialog.querySelectorAll('[data-modal-vp]').forEach(b => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        frame.className = `game-iframe vp-modal-${btn.dataset.modalVp}`;
      });
    });
  }

  if (asset.type === 'svg') {
    const icons = asset.svgIcons && asset.svgIcons.length
      ? asset.svgIcons
      : [{ name: asset.title, svg: asset.customSvg || '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></svg>' }];
    let activeIdx = 0;
    const stageInner = document.getElementById('svgStageInner');
    const codePrev = document.getElementById('svgCodePreview');
    const activeName = document.getElementById('svgActiveName');
    const canvas = document.getElementById('svgPreviewCanvas');
    const colorPicker = document.getElementById('svgColorPicker');
    const zoomRange = document.getElementById('svgZoomRange');

    const updateSvgView = () => {
      const item = icons[activeIdx];
      stageInner.innerHTML = item.svg;
      const svgEl = stageInner.querySelector('svg');
      if (svgEl) { svgEl.style.width = '100%'; svgEl.style.height = '100%'; }
      stageInner.style.color = colorPicker.value;
      stageInner.style.width = zoomRange.value + 'px';
      stageInner.style.height = zoomRange.value + 'px';
      activeName.textContent = item.name;
      codePrev.textContent = item.svg;
    };
    updateSvgView();
    document.getElementById('svgPackGrid')?.addEventListener('click', e => {
      const btn = e.target.closest('[data-svg-idx]');
      if (!btn) return;
      activeIdx = Number(btn.dataset.svgIdx);
      document.querySelectorAll('.svg-pack-item').forEach(el => el.classList.remove('is-active'));
      btn.classList.add('is-active');
      updateSvgView();
    });
    dialog.querySelectorAll('[data-svg-bg]').forEach(btn => {
      btn.addEventListener('click', () => {
        dialog.querySelectorAll('[data-svg-bg]').forEach(b => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        canvas.className = 'svg-preview-canvas ' + btn.dataset.svgBg;
      });
    });
    colorPicker?.addEventListener('input', updateSvgView);
    zoomRange?.addEventListener('input', updateSvgView);
    document.getElementById('copySvgCodeBtn')?.addEventListener('click', () => copyText(icons[activeIdx].svg, 'Kode SVG disalin!'));
    document.getElementById('downloadSingleSvgBtn')?.addEventListener('click', () => {
      const tinted = icons[activeIdx].svg.replace(/currentColor/g, colorPicker.value);
      downloadBlob(new Blob([tinted], { type: 'image/svg+xml;charset=utf-8' }), 'icon.svg');
      showToast('Mengunduh file .svg');
    });
  }

  if (asset.type === 'pptx') {
    const slides = asset.slides || [{ title: asset.title, bullets: [asset.description] }];
    let cur = 0;
    const renderSlide = () => {
      const s = slides[cur];
      document.getElementById('pptxStage').innerHTML = `
        <div class="pptx-slide">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:var(--accent)">Slide ${cur + 1} dari ${slides.length} · PPTX Preview</div>
          <h4 style="margin:10px 0 12px;font-family:var(--font-display);font-size:26px;font-weight:400">${escapeHtml(s.title)}</h4>
          <ul style="margin:0;padding-left:20px;display:grid;gap:8px;font-size:14px;color:var(--text-secondary)">
            ${(s.bullets || []).map(b => `<li>${escapeHtml(b)}</li>`).join('')}
          </ul>
        </div>
      `;
      document.getElementById('pptxCounter').textContent = `${cur + 1} / ${slides.length}`;
    };
    renderSlide();
    document.getElementById('pptxPrevBtn')?.addEventListener('click', () => { cur = (cur - 1 + slides.length) % slides.length; renderSlide(); });
    document.getElementById('pptxNextBtn')?.addEventListener('click', () => { cur = (cur + 1) % slides.length; renderSlide(); });
  }

  if (asset.type === 'prompt') {
    const prompts = asset.prompts || [{ label: asset.title, text: asset.description }];
    dialog.querySelectorAll('[data-copy-prompt]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = prompts[Number(btn.dataset.copyPrompt)];
        if (p) copyText(p.text, `Prompt "${p.label}" disalin!`);
      });
    });
  }

  if (asset.type === 'audio') {
    const player = document.getElementById('assetAudioPlayer');
    if (player) {
      if (asset.audioDataUrl) {
        player.src = asset.audioDataUrl;
      } else {
        createdAudioUrl = URL.createObjectURL(createDemoWavBlob(3.4));
        player.src = createdAudioUrl;
      }
    }
  }

  document.getElementById('modalDownloadFreeBtn')?.addEventListener('click', () => {
    store.mutate(s => {
      const t = s.assets.find(a => a.id === assetId);
      if (t) t.downloads = (t.downloads || 0) + 1;
      s.visitorBar.totalDownloads += 1;
    });
    downloadAssetPackage(asset, store.getState());
  });

  document.getElementById('modalBuyNowBtn')?.addEventListener('click', () => {
    if (createdAudioUrl) URL.revokeObjectURL(createdAudioUrl);
    backdrop.classList.remove('is-open');
    if (onBuyNow) onBuyNow([assetId]);
  });
}
