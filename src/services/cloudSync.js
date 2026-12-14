/**
 * KaryaLink v5 — Cloud Database Sync (Supabase Open Source), Free Large Storage Recommendations,
 * and External App Webhook Integrations (Discord, Telegram, Google Sheets, WhatsApp).
 */

export const FREE_STORAGE_PROVIDERS = [
  {
    id: 'indexeddb',
    name: 'IndexedDB Lokal (Aktif Otomatis)',
    quota: 'Ratusan MB – GB (Sesuai Disk)',
    cost: 'Gratis · Built-in',
    bestFor: 'Uji coba langsung, penyimpanan file unggahan lokal & backup otomatis tanpa daftar akun.',
    url: '#'
  },
  {
    id: 'r2',
    name: 'Cloudflare R2 (Rekomendasi Terbaik)',
    quota: '10 GB Storage + 0 Biaya Egress/Unduhan',
    cost: 'Gratis (Free Tier)',
    bestFor: 'File besar seperti Game APK, Arsip ZIP, Audio WAV, PPTX — unduhan tak terbatas tanpa biaya bandwidth.',
    url: 'https://developers.cloudflare.com/r2/'
  },
  {
    id: 'supabase',
    name: 'Supabase (PostgreSQL + Storage + Auth)',
    quota: '500 MB Database + 1 GB File Storage',
    cost: 'Gratis · 100% Open Source',
    bestFor: 'Sinkronisasi otomatis data E-Wallet, katalog aset, pesanan, dan autentikasi Admin berbasis server (RLS).',
    url: 'https://supabase.com/'
  },
  {
    id: 'b2',
    name: 'Backblaze B2 (S3-Compatible)',
    quota: '10 GB Storage Gratis + 3x Daily Egress',
    cost: 'Gratis (Free Tier)',
    bestFor: 'Penyimpanan arsip ZIP, video demo, dan aset desain berukuran besar dengan API S3 terbuka.',
    url: 'https://www.backblaze.com/cloud-storage'
  },
  {
    id: 'gh-releases',
    name: 'GitHub Releases (Publik Open Source)',
    quota: 'Hingga 2 GB per file rilis (Unlimited repo)',
    cost: 'Gratis · Cocok GitHub Pages',
    bestFor: 'Distribusi file Game APK, ZIP, & PDF open source gratis langsung dari repositori GitHub kamu.',
    url: 'https://docs.github.com/en/repositories/releasing-projects-on-github'
  }
];

/**
 * Push storefront config (including E-Wallet settings, assets, banner, etc.) to Supabase REST API.
 */
export async function syncStateToSupabase(cfg, state) {
  if (!cfg || !cfg.url || !cfg.anonKey) {
    return { ok: false, message: 'URL & Anon Key Supabase belum diisi.' };
  }
  const baseUrl = cfg.url.replace(/\/+$/, '');
  const payload = {
    id: cfg.siteId || 'default-store',
    header: state.header,
    theme: state.theme,
    categories: state.categories,
    assets: state.assets,
    payments: state.payments,
    community: state.community,
    custom_html: state.customHtmlBlocks,
    footer: state.footer,
    updated_at: new Date().toISOString()
  };

  try {
    const res = await fetch(`${baseUrl}/rest/v1/site_config?on_conflict=id`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.accessToken || cfg.anonKey}`,
        Prefer: 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const txt = await res.text();
      return { ok: false, message: `Supabase HTTP ${res.status}: ${txt.slice(0, 120)}` };
    }
    return { ok: true, message: 'Tersinkron ke Supabase PostgreSQL!' };
  } catch (err) {
    return { ok: false, message: `Gagal menghubungi Supabase: ${err.message}` };
  }
}

export async function pullStateFromSupabase(cfg) {
  if (!cfg || !cfg.url || !cfg.anonKey) return { ok: false, message: 'Konfigurasi Supabase belum diisi.' };
  const baseUrl = cfg.url.replace(/\/+$/, '');
  const siteId = encodeURIComponent(cfg.siteId || 'default-store');
  try {
    const res = await fetch(`${baseUrl}/rest/v1/site_config?id=eq.${siteId}&select=*`, {
      headers: { apikey: cfg.anonKey, Authorization: `Bearer ${cfg.accessToken || cfg.anonKey}` }
    });
    if (!res.ok) return { ok: false, message: `HTTP ${res.status}` };
    const rows = await res.json();
    if (!rows.length) return { ok: false, message: 'Belum ada data tersimpan di tabel site_config.' };
    return { ok: true, data: rows[0] };
  } catch (err) {
    return { ok: false, message: err.message };
  }
}

/**
 * Upload a binary File to Supabase Storage Bucket (if configured)
 */
export async function uploadFileToSupabaseStorage(cfg, file) {
  if (!cfg || !cfg.url || !cfg.anonKey) return { ok: false, message: 'Supabase belum terhubung.' };
  const baseUrl = cfg.url.replace(/\/+$/, '');
  const bucket = cfg.storageBucket || 'karyalink-assets';
  const safePath = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  try {
    const res = await fetch(`${baseUrl}/storage/v1/object/${bucket}/${safePath}`, {
      method: 'POST',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.accessToken || cfg.anonKey}`,
        'Content-Type': file.type || 'application/octet-stream'
      },
      body: file
    });
    if (!res.ok) return { ok: false, message: `Storage HTTP ${res.status}` };
    const publicUrl = `${baseUrl}/storage/v1/object/public/${bucket}/${safePath}`;
    return { ok: true, publicUrl };
  } catch (err) {
    return { ok: false, message: err.message };
  }
}

/**
 * Dispatch real notifications to connected external apps (Discord, Telegram, Google Sheets)
 */
export async function notifyExternalApps(integrations, eventType, summaryObj) {
  const results = [];

  // 1. Discord Webhook
  if (integrations?.discordWebhook && integrations.discordWebhook.startsWith('https://')) {
    try {
      const res = await fetch(integrations.discordWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: `**[KaryaLink · ${eventType}]**\n${summaryObj.text}`
        })
      });
      results.push({ app: 'Discord', ok: res.ok });
    } catch {
      results.push({ app: 'Discord', ok: false });
    }
  }

  // 2. Telegram Bot API
  if (integrations?.telegramBotToken && integrations?.telegramChatId) {
    try {
      const res = await fetch(`https://api.telegram.org/bot${integrations.telegramBotToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: integrations.telegramChatId,
          text: `[KaryaLink · ${eventType}]\n${summaryObj.text}`
        })
      });
      results.push({ app: 'Telegram', ok: res.ok });
    } catch {
      results.push({ app: 'Telegram', ok: false });
    }
  }

  // 3. Google Sheets Apps Script Webhook
  if (integrations?.googleSheetsWebhook && integrations.googleSheetsWebhook.startsWith('https://')) {
    try {
      await fetch(integrations.googleSheetsWebhook, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: eventType, ...summaryObj })
      });
      results.push({ app: 'Google Sheets', ok: true });
    } catch {
      results.push({ app: 'Google Sheets', ok: false });
    }
  }

  return results;
}

export const GOOGLE_SHEETS_APPS_SCRIPT = `// Tempel di Google Sheets -> Extensions -> Apps Script -> Deploy as Web App (Anyone)
function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var data = JSON.parse(e.postData.contents);
  sheet.appendRow([new Date(), data.event || 'ORDER', data.orderId || '-', data.buyer || '-', data.method || '-', data.total || 0, data.text || '']);
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}`;
