/**
 * Open-Source Exporter:
 * - Export standalone index.html ready for GitHub Pages deployment
 * - Export / Import karyalink-config.json
 * - Export seller orders as CSV
 */

import { downloadBlob } from './pdf.js';
import { escapeHtml, showToast } from './dom.js';
import { buildPublicConfigPayload } from '../services/cloudSync.js';

export function exportPublicConfigJson(state) {
  const payload = buildPublicConfigPayload(state);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  downloadBlob(blob, 'public-config.json');
  showToast('public-config.json diunduh! Upload ke root repo GitHub agar semua pengunjung langsung melihat perubahan.');
}

export function exportConfigJson(state) {
  const payload = {
    version: '2.0',
    generator: 'KaryaLink Open Source (MIT)',
    exportedAt: new Date().toISOString(),
    theme: state.theme,
    header: state.header,
    visitorBar: state.visitorBar,
    categories: state.categories,
    blocks: state.blocks,
    assets: state.assets,
    community: state.community,
    customHtmlBlocks: state.customHtmlBlocks,
    footer: state.footer,
    payments: state.payments
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  downloadBlob(blob, 'karyalink-config.json');
  showToast('Konfigurasi karyalink-config.json berhasil diunduh!');
}

export function exportOrdersCsv(orders) {
  const header = ['Order ID', 'Tanggal', 'Pembeli', 'Email', 'Metode', 'Item', 'Total (IDR)', 'Status'];
  const rows = orders.map(o => [
    o.id,
    o.date,
    `"${String(o.buyerName).replace(/"/g, '""')}"`,
    o.buyerEmail,
    o.method,
    `"${(o.items || []).join('; ').replace(/"/g, '""')}"`,
    o.totalIdr,
    o.status
  ]);
  const csv = [header.join(','), ...rows.map(r => r.join(','))].join('\n');
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'karyalink-penjualan.csv');
  showToast('Laporan penjualan CSV diunduh!');
}

/**
 * Generates a self-contained static HTML storefront file that can be uploaded
 * directly to any GitHub repository and served via GitHub Pages.
 */
export function exportStandaloneGitHubHtml(state) {
  const safeConfig = JSON.stringify({
    theme: state.theme,
    header: state.header,
    visitorBar: state.visitorBar,
    categories: state.categories,
    blocks: state.blocks,
    assets: state.assets,
    footer: state.footer,
    payments: state.payments
  }).replace(/<\/script/gi, '<\\/script');

  const html = `<!DOCTYPE html>
<html lang="id" data-theme="${escapeHtml(state.theme.palette)}" data-font="${escapeHtml(state.theme.fontPairing)}" data-radius="${escapeHtml(state.theme.radius)}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(state.header.creatorName)} — Digital Assets &amp; Live Preview Storefront</title>
  <meta name="description" content="${escapeHtml(state.header.tagline)}" />
  <style>
    :root{--font-sans:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;--font-display:Georgia,serif;--font-mono:ui-monospace,monospace;--bg-page:#FAF8F5;--bg-surface:#FFF;--bg-subtle:#F2EDE6;--text-primary:#1A1715;--text-secondary:#5C554E;--text-muted:#8A8178;--border:rgba(26,23,21,.10);--accent:#C4532E;--accent-soft:rgba(196,83,46,.10);--ok:#236B48;--radius:16px}
    [data-theme="nordic"]{--bg-page:#F7F9FC;--bg-subtle:#EDF2F7;--text-primary:#0F172A;--text-secondary:#475569;--accent:#1D4ED8;--accent-soft:rgba(29,78,216,.10);--ok:#0F766E}
    [data-theme="botanical"]{--bg-page:#F4F7F3;--bg-subtle:#E8EFE6;--text-primary:#14221A;--text-secondary:#465B4D;--accent:#1E6B45;--accent-soft:rgba(30,107,69,.10);--ok:#B45309}
    [data-theme="obsidian"]{--bg-page:#141413;--bg-surface:#1D1C1A;--bg-subtle:#262522;--text-primary:#F5F2EB;--text-secondary:#B3ABA0;--text-muted:#827B72;--border:rgba(245,242,235,.10);--accent:#E29233;--accent-soft:rgba(226,146,51,.14);--ok:#34A874}
    *{box-sizing:border-box}body{margin:0;background:var(--bg-page);color:var(--text-primary);font-family:var(--font-sans);line-height:1.5}
    .wrap{max-width:960px;margin:0 auto;padding:24px 18px 56px}
    .vbar{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;padding:10px 16px;background:var(--bg-surface);border:1px solid var(--border);border-radius:14px;margin-bottom:20px;font-size:12.5px}
    .vbar strong{font-family:var(--font-mono)}
    .hero{background:var(--bg-surface);border:1px solid var(--border);border-radius:20px;overflow:hidden;margin-bottom:22px;text-align:center}
    .banner{min-height:132px;background:${state.header.bannerColor};display:flex;align-items:center;justify-content:center;padding:20px;color:#FAF8F5}
    .hero-in{padding:0 24px 24px}
    h1{margin:14px 0 0;font-family:var(--font-display);font-size:34px;font-weight:400}
    .tag{color:var(--text-secondary);max-width:580px;margin:8px auto 14px;font-size:14.5px}
    .pills{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
    .pill{padding:6px 13px;border-radius:99px;border:1px solid var(--border);background:var(--bg-page);color:var(--text-secondary);text-decoration:none;font-size:12.5px;font-weight:600;cursor:pointer}
    .pill.active{background:var(--text-primary);color:var(--bg-page);border-color:var(--text-primary)}
    .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(275px,1fr));gap:18px;margin-top:18px}
    .card{background:var(--bg-surface);border:1px solid var(--border);border-radius:var(--radius);overflow:hidden;display:flex;flex-direction:column}
    .thumb{position:relative;aspect-ratio:16/10;background:linear-gradient(135deg,#1F2E32,#3E2A22);overflow:hidden;cursor:pointer;display:grid;place-items:center;color:#fff;font-weight:700}
    .thumb iframe{position:absolute;top:0;left:0;width:400%;height:400%;border:0;transform:scale(.25);transform-origin:top left;pointer-events:none;background:#fff}
    .live-tag{position:absolute;top:9px;left:9px;z-index:2;background:rgba(15,23,20,.85);color:#fff;padding:3px 9px;border-radius:99px;font-size:11px;font-weight:700}
    .cbody{padding:16px;display:flex;flex-direction:column;flex:1}
    .cbody h3{margin:4px 0 6px;font-size:16px}
    .cbody p{margin:0 0 14px;font-size:13px;color:var(--text-secondary);flex:1}
    .cfoot{display:flex;justify-content:space-between;align-items:center;padding-top:12px;border-top:1px solid var(--border)}
    .price{font-family:var(--font-mono);font-weight:700}
    .btn{border:1px solid var(--border);background:var(--bg-surface);color:var(--text-primary);padding:7px 12px;border-radius:8px;font-size:12.5px;font-weight:600;cursor:pointer;text-decoration:none}
    .btn.pri{background:var(--accent);border-color:var(--accent);color:#fff}
    .modal{position:fixed;inset:0;background:rgba(0,0,0,.6);display:none;align-items:center;justify-content:center;padding:16px;z-index:50}
    .modal.open{display:flex}
    .dialog{background:var(--bg-surface);border-radius:18px;max-width:860px;width:100%;max-height:92vh;overflow:auto;padding:20px}
    .dialog iframe{width:100%;height:480px;border:none;border-radius:12px;background:#fff}
    footer{margin-top:36px;padding:22px;background:var(--bg-surface);border:1px solid var(--border);border-radius:16px;font-size:12.5px;color:var(--text-muted);display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px}
  </style>
</head>
<body>
  <div class="wrap" id="app"></div>
  <div class="modal" id="modal"><div class="dialog" id="dialog"></div></div>
  <script>
    const CFG = ${safeConfig};
    let cat = 'Semua';
    let visits = Number(localStorage.getItem('kl_pub_visits') || CFG.visitorBar.totalVisitors) + 1;
    localStorage.setItem('kl_pub_visits', visits);
    const esc = s => String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    const fmt = p => !p ? 'Gratis' : 'Rp ' + Number(p).toLocaleString('id-ID');
    const liveUrlOf = a => { const u = (a.embedUrl || (['web','app','game'].includes(a.type) ? a.externalUrl : '') || '').trim(); return /^https?:\\/\\//i.test(u) ? u : ''; };
    function openModal(html){ document.getElementById('dialog').innerHTML = html; document.getElementById('modal').classList.add('open'); }
    function closeModal(){ document.getElementById('modal').classList.remove('open'); document.getElementById('dialog').innerHTML = ''; }
    document.getElementById('modal').onclick = e => { if(e.target.id==='modal') closeModal(); };
    window.playAsset = id => {
      const a = CFG.assets.find(x => x.id === id); if(!a) return;
      const lu = liveUrlOf(a);
      if(lu){
        openModal('<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px"><strong>'+esc(a.title)+'</strong><div style="display:flex;gap:6px"><a class="btn" href="'+esc(lu)+'" target="_blank" rel="noopener">Buka Situs Asli ↗</a><button class="btn" onclick="closeModal()">Tutup</button></div></div><iframe src="'+esc(lu)+'" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"></iframe>');
      } else if(a.type === 'game' || a.type === 'app' || a.type === 'web'){
        openModal('<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><strong>'+esc(a.title)+'</strong><button class="btn" onclick="closeModal()">Tutup</button></div><iframe id="gf" sandbox="allow-scripts allow-same-origin"></iframe>');
        document.getElementById('gf').srcdoc = a.gameHtml || a.webHtml || '';
      } else {
        openModal('<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><strong>'+esc(a.title)+'</strong><button class="btn" onclick="closeModal()">Tutup</button></div><p>'+esc(a.description)+'</p>');
      }
    };
    window.buyAsset = id => {
      const a = CFG.assets.find(x => x.id === id); if(!a) return;
      const w = CFG.payments.wallets;
      const lines = Object.values(w).filter(x=>x.enabled).map(x => '<li><strong>'+esc(x.label)+'</strong>: '+esc(x.account)+' ('+esc(x.holder)+')</li>').join('');
      openModal('<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><strong>Checkout: '+esc(a.title)+'</strong><button class="btn" onclick="closeModal()">Tutup</button></div><p>Total: <strong>'+fmt(a.priceIdr)+'</strong></p><ul>'+lines+'</ul>');
    };
    function render(){
      const cats = ['Semua', ...CFG.categories];
      const list = CFG.assets.filter(a => cat === 'Semua' || a.category === cat);
      document.getElementById('app').innerHTML =
        (CFG.visitorBar.enabled ? '<div class="vbar"><span>Pengunjung: <strong>'+visits.toLocaleString('id-ID')+'</strong> · Dimainkan: <strong>'+CFG.visitorBar.totalPlays+'</strong> · Unduhan: <strong>'+CFG.visitorBar.totalDownloads+'</strong></span><span>Open-Source GitHub Pages</span></div>' : '') +
        '<header class="hero"><div class="banner"><div><strong>'+esc(CFG.header.bannerTitle||CFG.header.creatorName)+'</strong></div></div><div class="hero-in"><h1>'+esc(CFG.header.creatorName)+'</h1><p class="tag">'+esc(CFG.header.tagline)+'</p><div class="pills">'+CFG.header.socials.map(s=>'<a class="pill" target="_blank" href="'+esc(s.url)+'">'+esc(s.label)+'</a>').join('')+'</div></div></header>' +
        '<div class="pills" style="justify-content:flex-start">'+cats.map(c=>'<button class="pill '+(c===cat?'active':'')+'" onclick="setCat(\\''+esc(c)+'\\')">'+esc(c)+'</button>').join('')+'</div>' +
        '<div class="grid">'+list.map(a=>{ const lu = liveUrlOf(a); return '<article class="card"><div class="thumb" onclick="playAsset(\\''+esc(a.id)+'\\')">'+(lu && a.livePreview!==false ? '<span class="live-tag">● LIVE PREVIEW</span><iframe src="'+esc(lu)+'" loading="lazy" tabindex="-1" sandbox="allow-scripts allow-same-origin"></iframe>' : '<span>'+esc(a.formatLabel||a.type)+'</span>')+'</div><div class="cbody"><small style="color:var(--accent);font-weight:700">'+esc(a.category)+' · '+esc(a.formatLabel)+'</small><h3>'+esc(a.title)+'</h3><p>'+esc(a.description)+'</p><div class="cfoot"><span class="price">'+fmt(a.priceIdr)+'</span><div style="display:flex;gap:6px"><button class="btn" onclick="playAsset(\\''+esc(a.id)+'\\')">'+(lu?'Live':'Lihat')+'</button><button class="btn pri" onclick="buyAsset(\\''+esc(a.id)+'\\')">'+(a.priceIdr>0?'Beli':'Unduh')+'</button></div></div></div></article>'; }).join('')+'</div>' +
        '<footer><span>'+esc(CFG.footer.copyright)+'</span><span>Pembayaran: DANA · GoPay · ShopeePay · PayPal</span></footer>';
    }
    window.setCat = c => { cat = c; render(); };
    render();
  </script>
</body>
</html>`;

  downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), 'index.html');
  showToast('File index.html mandiri siap untuk GitHub Pages telah diunduh!');
}
