/**
 * Reactive Store + Automatic IndexedDB Persistence + Demo Sandbox Isolation (KaryaLink v5, MIT)
 * - Visitor Mode (default): clean storefront only
 * - Demo Sandbox Mode: visitors can preview Studio without modifying real DB or E-Wallet data
 * - Owner Mode: authenticated via salted PBKDF2/SHA-256 hash; auto-persists to IndexedDB & optional Cloud DB
 */

import {
  BUILTIN_SVG_PACK,
  GAME_ASTRO_DODGER_HTML,
  APP_POCKET_SYNTH_HTML,
  GAME_ZEN_2048_HTML
} from '../data/assets.js';
import { isSessionValid } from '../utils/security.js';
import { dbCreateSnapshot, dbLoadState, dbSaveState } from '../services/db.js';
import { fetchPublicConfigFile, pullStateFromSupabase, syncStateToSupabase } from '../services/cloudSync.js';

const FALLBACK_KEY = 'karyalink_meta_v5';
const SYNC_CHANNEL_NAME = 'karyalink_live_sync_v6';

export const ASSET_TYPE_META = {
  game:   { label: 'Game HTML5',      badge: 'Game Playable',   accept: '.html,.htm' },
  app:    { label: 'Web App',         badge: 'Web App',         accept: '.html,.htm' },
  apk:    { label: 'Game / App APK',  badge: 'Android APK',     accept: '.apk' },
  canva:  { label: 'Template Canva',  badge: 'Canva Kit',       accept: '.pdf,.png,.jpg,.txt' },
  sheet:  { label: 'Template Sheet',  badge: 'Spreadsheet',     accept: '.csv,.xlsx,.xls' },
  pptx:   { label: 'Slide PPTX',      badge: 'PPTX Deck',       accept: '.pptx,.ppt' },
  prompt: { label: 'Teks / Prompt',   badge: 'Prompt Pack',     accept: '.txt,.md' },
  svg:    { label: 'Icon Vector SVG', badge: 'Vector SVG',      accept: '.svg' },
  pdf:    { label: 'Dokumen PDF',     badge: 'Dokumen PDF',     accept: '.pdf' },
  audio:  { label: 'Format Suara',    badge: 'Audio WAV/MP3',   accept: '.mp3,.wav,.ogg,.m4a' },
  web:    { label: 'Template Web',    badge: 'Web HTML/CSS',    accept: '.html,.htm,.zip' },
  zip:    { label: 'Arsip ZIP',       badge: 'Bundle ZIP',      accept: '.zip,.rar,.7z' }
};

export const HTML_WIDGET_PRESETS = [
  {
    name: 'Banner Promo + Countdown Otomatis',
    position: 'after_header',
    height: 102,
    html: `<div style="font-family:system-ui,sans-serif;background:linear-gradient(110deg,#1F2E32,#3E2A22);color:#FAF8F5;padding:16px 20px;border-radius:14px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px">
  <div>
    <div style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#F2B84B;font-weight:700">Rilis Spesial Open Source</div>
    <div style="font-size:15.5px;font-weight:700;margin-top:2px">Bundle Lengkap Template, Prompt, Audio &amp; Game — Kode: OPENSOURCE10</div>
  </div>
  <div id="cd" style="font-family:ui-monospace,monospace;font-size:17px;font-weight:800;background:rgba(255,255,255,.12);padding:7px 13px;border-radius:10px">04:59:59</div>
</div>
<script>
  let sec = 5 * 3600 - 1;
  const el = document.getElementById('cd');
  setInterval(() => {
    sec = sec > 0 ? sec - 1 : 5 * 3600;
    el.textContent = String(Math.floor(sec/3600)).padStart(2,'0') + ':' + String(Math.floor((sec%3600)/60)).padStart(2,'0') + ':' + String(sec%60).padStart(2,'0');
  }, 1000);
</script>`
  },
  {
    name: 'Kalkulator Estimasi Komisi Kreator',
    position: 'before_footer',
    height: 158,
    html: `<div style="font-family:system-ui,sans-serif;background:#FFFFFF;color:#1A1715;border:1px solid rgba(26,23,21,.12);border-radius:14px;padding:16px 20px">
  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
    <div><strong style="font-size:14.5px">Estimasi Harga Komisi Aset Custom</strong><div style="font-size:12px;color:#5C554E">Geser jumlah aset untuk estimasi instan</div></div>
    <div id="est" style="font-family:ui-monospace,monospace;font-size:18px;font-weight:800;color:#C4532E">Rp 250.000</div>
  </div>
  <div style="margin-top:12px;display:flex;align-items:center;gap:12px"><input id="qty" type="range" min="5" max="50" value="10" style="flex:1;accent-color:#C4532E"><span id="qlbl" style="font-size:12.5px;font-weight:700;min-width:74px">10 Item</span></div>
</div>
<script>const q=document.getElementById('qty');q.oninput=()=>{const n=+q.value;document.getElementById('qlbl').textContent=n+' Item';document.getElementById('est').textContent='Rp '+(n*25000).toLocaleString('id-ID');};</script>`
  }
];

const DEMO_WEB_TEMPLATE_HTML = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;font-family:system-ui,sans-serif;background:#FAF8F5;color:#1A1715;padding:28px}.hero{max-width:680px;margin:0 auto;background:#fff;border:1px solid rgba(0,0,0,.1);border-radius:18px;padding:28px}.tag{display:inline-block;background:#F3E5DE;color:#C4532E;font-weight:700;font-size:12px;padding:4px 10px;border-radius:99px}h1{margin:12px 0 8px;font-size:28px}p{color:#5C554E;line-height:1.6}</style></head><body><div class="hero"><span class="tag">Portfolio HTML5 Template</span><h1>Halo, Saya Kreator Digital</h1><p>Template landing page responsif tanpa framework berat, siap deploy ke GitHub Pages.</p></div></body></html>`;

export const DEFAULT_STATE = {
  schemaVersion: 6,
  meta: {
    updatedAt: '',
    publishedSource: 'local'
  },
  auth: {
    session: null,
    ownerInitialized: false,
    ownerEmail: '',
    ownerSalt: '',
    ownerPassHash: '',
    recoveryHash: ''
  },
  integrations: {
    dbEngine: 'indexeddb', // 'indexeddb' | 'supabase'
    storageProvider: 'indexeddb', // 'indexeddb' | 'r2' | 'supabase' | 'b2' | 'gh-releases'
    supabase: {
      url: '',
      anonKey: '',
      accessToken: '',
      authEmail: '',
      siteId: 'default-store',
      storageBucket: 'karyalink-assets',
      autoSync: false,
      lastSyncedAt: ''
    },
    r2PublicUrl: '',
    discordWebhook: '',
    telegramBotToken: '',
    telegramChatId: '',
    googleSheetsWebhook: '',
    whatsappOrderNumber: '6281234567890'
  },
  ui: {
    adminViewMode: 'studio',
    viewport: 'auto',
    builderTab: 'header',
    currency: 'IDR',
    selectedCategory: 'Semua',
    searchQuery: '',
    priceFilter: 'all',
    editingAssetId: null
  },
  theme: {
    palette: 'atelier',
    fontPairing: 'editorial',
    radius: 'balanced',
    cardLayout: 'grid'
  },
  header: {
    showAnnouncement: true,
    announcementText: 'Open Source MIT · Database IndexedDB & Cloud Sync Aktif · Kode promo "OPENSOURCE10" (10%) atau "GRATIS".',
    layout: 'centered',
    creatorName: 'Nusantara Craft Lab',
    tagline: 'Etalase aset digital serba lengkap — Game HTML5 & APK, Template Canva/Sheet/PPTX, Prompt AI, Audio SFX, Web HTML, SVG, PDF & Bundle ZIP.',
    verified: true,
    avatarUrl: './assets/avatar-creator.jpg',
    bannerColor: 'linear-gradient(125deg, #24373B 0%, #5B3529 56%, #C4532E 100%)',
    bannerImageUrl: '',
    bannerHeight: 168,
    bannerTitle: 'Karya Digital Independen & Open Source',
    bannerSubtitle: 'Siap pakai untuk kreator, developer indie, desainer, dan komunitas Indonesia.',
    bannerCtaLabel: 'Jelajahi Katalog',
    bannerCtaUrl: '#katalog',
    bannerOverlay: 0.35,
    socials: [
      { id: 'soc-1', label: 'GitHub', url: 'https://github.com/karyalink-oss' },
      { id: 'soc-2', label: 'Instagram', url: 'https://instagram.com' },
      { id: 'soc-3', label: 'YouTube', url: 'https://youtube.com' },
      { id: 'soc-4', label: 'WhatsApp', url: 'https://wa.me/6281234567890' }
    ]
  },
  community: {
    enabled: true,
    heading: 'Gabung Komunitas Kreator & Open Source',
    subtitle: 'Diskusi aset gratis, request template, berbagi prompt, dan kolaborasi proyek bareng komunitas.',
    channels: [
      { id: 'com-1', platform: 'Discord', name: 'Discord KaryaLink Lab', members: '1.420+ Anggota', desc: 'Channel diskusi game indie, SVG, & showcase karya', url: 'https://discord.com', color: '#5865F2' },
      { id: 'com-2', platform: 'Telegram', name: 'Grup Telegram Aset Gratis', members: '2.850+ Anggota', desc: 'Notifikasi rilis template Canva, Sheet & Prompt baru', url: 'https://t.me', color: '#229ED9' },
      { id: 'com-3', platform: 'WhatsApp', name: 'Komunitas WA Kreator', members: '640+ Anggota', desc: 'Tanya jawab pesanan custom & bantuan instalasi', url: 'https://wa.me/6281234567890', color: '#1E8E4E' },
      { id: 'com-4', platform: 'GitHub', name: 'GitHub Discussions', members: 'Open Source MIT', desc: 'Laporkan bug, kirim PR, & usulkan plugin baru', url: 'https://github.com', color: '#24292F' }
    ]
  },
  userUploadTool: {
    enabled: true,
    heading: 'Tool Unggah Multi-File (Tersimpan Otomatis di Storage DB)',
    subtitle: 'Unggah beberapa file sekaligus (.svg, .pdf, .pptx, .csv, .txt, .apk, .zip, .mp3, .wav, .html). File disimpan otomatis di IndexedDB Storage & siap disinkron ke Cloudflare R2 / Supabase Storage.',
    submissions: [
      {
        id: 'sub-1',
        sender: 'Dina Kusuma',
        note: 'Brief & referensi ikon untuk komisi paket brand',
        date: '2026-12-13 11:20',
        files: [
          { name: 'brand-brief.txt', size: 1840, type: 'prompt' },
          { name: 'logo-sketsa.svg', size: 4210, type: 'svg' }
        ]
      }
    ]
  },
  visitorBar: {
    enabled: true,
    position: 'top',
    totalVisitors: 4286,
    onlineNow: 18,
    totalPlays: 1942,
    totalDownloads: 874,
    weeklyVisits: [310, 425, 390, 560, 640, 720, 815],
    externalCounterNote: 'IndexedDB Auto-Sync · Terlindungi Anti-Hijack'
  },
  categories: ['Game & APK', 'Template Canva & PPTX', 'Sheet & Prompt', 'SVG & PDF', 'Audio & Web', 'Bundle ZIP'],
  blocks: [
    { id: 'blk-1', title: 'Repositori Open Source GitHub', subtitle: 'Fork, modifikasi, dan publish toko digital milikmu gratis di GitHub Pages', url: 'https://github.com', tag: 'MIT License' },
    { id: 'blk-2', title: 'Unggah File Brief / Karya Komunitas', subtitle: 'Kirim beberapa file sekaligus — tersimpan otomatis di File Storage DB', url: '#user-upload-tool', tag: 'Storage DB' }
  ],
  customHtmlBlocks: [
    { id: 'html-1', title: 'Banner Promo + Countdown Otomatis', position: 'after_header', height: 102, enabled: true, html: HTML_WIDGET_PRESETS[0].html }
  ],
  assets: [
    { id: 'ast-live-web', title: 'Interactive SaaS & Portfolio Web App (Live Preview)', description: 'Contoh aset web interaktif dengan Live Preview otomatis langsung di kartu katalog & mode layar penuh. Dukung tempel URL (GitHub Pages/Netlify/Vercel) atau kode HTML5 mandiri (100% anti-blokir iframe).', category: 'Audio & Web', type: 'web', formatLabel: 'Live Web · Auto Preview', priceIdr: 0, featured: true, plays: 312, downloads: 128, rating: 5.0, reviewCount: 18, livePreview: true, webHtml: `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:linear-gradient(135deg,#182428 0%,#2D221D 55%,#4B2A20 100%);color:#FAF8F5;min-height:100vh;padding:34px 28px;display:flex;align-items:center;justify-content:center}.shell{width:100%;max-width:780px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(10px);border-radius:24px;padding:32px}.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:24px}.pill{background:#34D399;color:#0F172A;font-weight:800;font-size:13px;padding:6px 14px;border-radius:99px}h1{margin:0 0 10px;font-size:40px;line-height:1.1;letter-spacing:-.02em}p{margin:0 0 22px;color:#DDD4C9;font-size:18px;line-height:1.5}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.tile{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:18px}.tile strong{display:block;font-size:26px;color:#F5B74F;margin-bottom:4px}.tile span{font-size:14px;color:#D6CCC2}.cta{margin-top:22px;display:inline-flex;gap:10px;align-items:center}.btn{border:none;border-radius:12px;padding:12px 20px;font-size:15px;font-weight:700;cursor:pointer;background:#C4532E;color:#fff}.btn.sec{background:rgba(255,255,255,.14)}</style></head><body><div class="shell"><div class="top"><strong>✦ KaryaLink Live Web App</strong><span class="pill">● LIVE INTERACTIVE</span></div><h1>Pratinjau Website Langsung &amp; Responsif</h1><p>Aset web/game yang Anda tambahkan otomatis tampil hidup di kartu etalase dan bisa diuji coba langsung oleh pengunjung tanpa login.</p><div class="grid"><div class="tile"><strong id="c1">99.9%</strong><span>Performa Cepat</span></div><div class="tile"><strong id="c2">12+</strong><span>Format Aset</span></div><div class="tile"><strong id="c3">0 Rp</strong><span>Open Source MIT</span></div></div><div class="cta"><button class="btn" onclick="document.getElementById('c2').textContent=(parseInt(document.getElementById('c2').textContent)+1)+'+'">Coba Interaksi +1</button><button class="btn sec" onclick="document.body.style.filter=document.body.style.filter?'':'hue-rotate(38deg)'">Ganti Nuansa</button></div></div></body></html>` },
    { id: 'ast-astro', title: 'Astro Dodger — Arcade HTML5', description: 'Mini-game arcade luar angkasa 60fps tanpa engine eksternal. Langsung dimainkan di browser dan bisa diunduh sebagai HTML5 mandiri.', category: 'Game & APK', type: 'game', formatLabel: 'HTML5 · Playable', priceIdr: 0, featured: true, plays: 842, downloads: 318, rating: 4.9, reviewCount: 24, gameHtml: GAME_ASTRO_DODGER_HTML },
    { id: 'ast-synth', title: 'Pocket Beat Synth (OP-Mini)', description: 'Aplikasi web synthesizer & 8-step drum sequencer berbasis Web Audio API murni. Buat beat lo-fi langsung dari browser.', category: 'Audio & Web', type: 'app', formatLabel: 'Web App · Audio', priceIdr: 45000, featured: true, plays: 615, downloads: 164, rating: 4.8, reviewCount: 19, gameHtml: APP_POCKET_SYNTH_HTML },
    { id: 'ast-canva', title: 'Canva Editorial Carousel Kit (40 Slide)', description: 'Template Canva estetik untuk konten Instagram, LinkedIn, dan katalog produk digital. Cukup 1 klik salin ke akun Canva gratis.', category: 'Template Canva & PPTX', type: 'canva', formatLabel: 'Canva · 40 Layout', priceIdr: 39000, featured: true, plays: 0, downloads: 214, rating: 4.9, reviewCount: 28, externalUrl: 'https://www.canva.com/templates/', canvaMeta: { ratio: '1080 × 1350 px (4:5)', slidesCount: 40, license: 'Canva Free & Pro' } },
    { id: 'ast-sheet', title: 'Creator Finance & Sales Tracker Sheet', description: 'Template Google Sheets & Excel (.csv/.xlsx) otomatis untuk mencatat penjualan aset digital, arus kas bulanan, dan target omzet.', category: 'Sheet & Prompt', type: 'sheet', formatLabel: 'Sheet · CSV/XLSX', priceIdr: 29000, featured: false, plays: 0, downloads: 186, rating: 4.9, reviewCount: 21, sheetData: { externalUrl: 'https://docs.google.com/spreadsheets/', rows: [['Bulan','Produk Digital','Terjual','Omzet (IDR)','Status'],['Okt 2026','Canva Carousel Kit','42','Rp 1.638.000','Tercapai'],['Nov 2026','Pocket Beat Synth','35','Rp 1.575.000','Tercapai'],['Des 2026','Full UI Bundle ZIP','28','Rp 2.100.000','Berjalan']] } },
    { id: 'ast-pptx', title: 'Pitch Deck Startup & Portfolio (.pptx)', description: 'Template presentasi PowerPoint & Google Slides bergaya editorial bersih (24 slide siap edit: profil, produk, roadmap, dan finansial).', category: 'Template Canva & PPTX', type: 'pptx', formatLabel: 'PPTX · 24 Slide', priceIdr: 49000, featured: false, plays: 0, downloads: 132, rating: 4.8, reviewCount: 15, slides: [{ title: '01 · Visi & Solusi Produk Digital', bullets: ['Masalah kreator menjual aset tanpa potongan besar', 'Etalase mandiri berbasis open source & IndexedDB'] }, { title: '02 · Keamanan & Database Terpadu', bullets: ['Row Level Security PostgreSQL (Supabase)', 'Storage 10GB gratis via Cloudflare R2'] }] },
    { id: 'ast-apk', title: 'Nusantara Sky Runner (Android APK)', description: 'Game indie Android ringan (18 MB) bertema arcade santai dengan kontrol 1-jari. Dilengkapi verifikasi checksum SHA-256 resmi.', category: 'Game & APK', type: 'apk', formatLabel: 'APK · Android 8+', priceIdr: 0, featured: false, plays: 0, downloads: 294, rating: 4.9, reviewCount: 33, apkMeta: { packageName: 'id.nusantaracraft.skyrunner', version: '1.4.2 (Build 42)', size: '18.4 MB', minSdk: 'Android 8.0+', sha256: 'E4B9-77A1-3C82-9F10-D4A2' } },
    { id: 'ast-prompt', title: '120+ Master Prompt AI Desain & Coding', description: 'Kumpulan format teks prompt siap salin (.txt / .md) untuk UI/UX copywriting, ilustrasi editorial, pembuatan game HTML5, dan audit kode.', category: 'Sheet & Prompt', type: 'prompt', formatLabel: 'TXT/MD · Prompt', priceIdr: 25000, featured: false, plays: 0, downloads: 342, rating: 5.0, reviewCount: 41, prompts: [{ label: 'Prompt Desain Landing Page Editorial', text: 'Rancang struktur landing page bergaya Swiss editorial untuk produk [NAMA_PRODUK] dengan palet warna hangat ivory & terakota.' }, { label: 'Prompt Generator Mini-Game HTML5', text: 'Buatkan mini-game arcade HTML5 Canvas 60fps dalam 1 file mandiri tanpa library eksternal.' }] },
    { id: 'ast-audio', title: 'Lo-Fi Chimes & UI Sound Effects (.wav)', description: 'Paket efek suara antarmuka, notifikasi lembut, dan loop musik ambient 44.1kHz siap pakai untuk game, aplikasi, dan video konten.', category: 'Audio & Web', type: 'audio', formatLabel: 'Audio · WAV/MP3', priceIdr: 30000, featured: false, plays: 274, downloads: 151, rating: 4.9, reviewCount: 16 },
    { id: 'ast-web', title: 'Minimal Portfolio Landing Page (HTML)', description: 'Template website portofolio & link-in-bio dalam format HTML/CSS murni yang ringan, responsif otomatis, dan siap tayang di GitHub Pages.', category: 'Audio & Web', type: 'web', formatLabel: 'Web · HTML/CSS', priceIdr: 0, featured: false, plays: 198, downloads: 229, rating: 4.8, reviewCount: 20, webHtml: DEMO_WEB_TEMPLATE_HTML },
    { id: 'ast-svg-pack', title: 'Atelier Modular Vector Icons (12 SVG)', description: 'Kumpulan 12 ikon vektor garis presisi (24×24px, stroke 1.75px). Bisa ganti warna real-time, salin kode SVG, atau unduh paket ZIP.', category: 'SVG & PDF', type: 'svg', formatLabel: 'SVG · Editable', priceIdr: 35000, featured: false, plays: 0, downloads: 249, rating: 5.0, reviewCount: 31, svgIcons: BUILTIN_SVG_PACK },
    { id: 'ast-pdf-guide', title: 'Swiss Grid & Brand System Handbook', description: 'Dokumen panduan PDF siap cetak & digital berisi sistem tipografi, struktur grid editorial, palet warna hangat, dan checklist peluncuran.', category: 'SVG & PDF', type: 'pdf', formatLabel: 'PDF · Vector Doc', priceIdr: 55000, featured: false, plays: 0, downloads: 143, rating: 4.9, reviewCount: 14, pdfSpec: { subtitle: 'Panduan Sistem Desain Editorial & Toko Aset Digital Open Source', sections: [{ heading: '01. Prinsip Grid & Tipografi', body: 'Gunakan grid 8pt dan padukan judul serif editorial dengan sans-serif geometris.' }] } },
    { id: 'ast-zip', title: 'All-in-One Creator Starter Bundle (.zip)', description: 'Arsip ZIP lengkap berisi design tokens JSON, template lisensi MIT, checklist rilis GitHub Pages, dan contoh prompt kreator.', category: 'Bundle ZIP', type: 'zip', formatLabel: 'ZIP · 4 File', priceIdr: 75000, featured: false, plays: 0, downloads: 118, rating: 5.0, reviewCount: 19, zipContents: [{ name: 'README.txt', content: 'All-in-One Creator Starter Bundle (MIT)' }, { name: 'design-tokens.json', content: '{"primary":"#C4532E","surface":"#FAF8F5"}' }] },
    { id: 'ast-2048', title: '2048 Zen Ceramic Edition', description: 'Game puzzle ubin keramik bernuansa tenang dengan dukungan keyboard dan tombol sentuh mobile.', category: 'Game & APK', type: 'game', formatLabel: 'HTML5 · Puzzle', priceIdr: 0, featured: false, plays: 485, downloads: 192, rating: 4.8, reviewCount: 17, gameHtml: GAME_ZEN_2048_HTML }
  ],
  footer: {
    brandNote: 'Dibangun dengan KaryaLink — Open-Source Storefront & Database Builder.',
    copyright: '© 2026 Nusantara Craft Lab · Lisensi MIT Open Source',
    showNewsletter: true,
    showWalletBadges: true,
    links: [
      { id: 'fl-1', label: 'Dokumentasi GitHub', url: 'https://github.com' },
      { id: 'fl-2', label: 'Lisensi MIT', url: 'https://opensource.org/licenses/MIT' },
      { id: 'fl-3', label: 'Cek Status Pesanan', url: '#orders' }
    ]
  },
  payments: {
    usdRate: 16000,
    security: { verificationMode: 'instant', enableUniqueCode: true, requireRefId: true, requireHumanChallenge: true, maxDownloadsPerOrder: 3 },
    wallets: {
      dana: { enabled: true, label: 'DANA', account: '0812-3456-7890', holder: 'Nusantara Craft Lab' },
      gopay: { enabled: true, label: 'GoPay', account: '0812-3456-7890', holder: 'Nusantara Craft Lab' },
      shopeepay: { enabled: true, label: 'ShopeePay', account: '0812-3456-7890', holder: 'nusantaracraft' },
      paypal: { enabled: true, label: 'PayPal', account: 'paypal.me/nusantaracraft', holder: 'hello@nusantaracraft.id' }
    }
  },
  wishlist: [],
  cart: [],
  orders: [
    { id: 'KL-2612-8041', date: '2026-12-12 19:24', buyerName: 'Raka Pratama', buyerEmail: 'raka@studio.id', method: 'DANA', refId: 'DANA-99210482', uniqueCode: 247, licenseKey: 'KL-8F4A-92C1-E7B0', assetIds: ['ast-synth'], items: ['Pocket Beat Synth (OP-Mini)'], totalIdr: 45247, status: 'Lunas', downloadsLeft: 3 },
    { id: 'KL-2612-8045', date: '2026-12-13 09:15', buyerName: 'Bagas Wijaya', buyerEmail: 'bagas@kreatif.id', method: 'ShopeePay', refId: 'SPAY-44109821', uniqueCode: 318, licenseKey: 'KL-PENDING-8045', assetIds: ['ast-pdf-guide'], items: ['Swiss Grid & Brand System Handbook'], totalIdr: 55318, status: 'Menunggu Verifikasi', downloadsLeft: 3 }
  ],
  auditLogs: [
    { time: '2026-12-13 09:15', actor: 'Sistem Pembayaran', action: 'Pesanan #KL-2612-8045 masuk (Menunggu Verifikasi Admin)' }
  ]
};

function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }

function mergeSafeState(parsed) {
  if (!parsed || typeof parsed !== 'object') return deepClone(DEFAULT_STATE);
  const merged = {
    ...deepClone(DEFAULT_STATE),
    ...parsed,
    meta: { ...DEFAULT_STATE.meta, ...(parsed.meta || {}) },
    auth: { ...DEFAULT_STATE.auth, ...(parsed.auth || {}) },
    integrations: {
      ...DEFAULT_STATE.integrations,
      ...(parsed.integrations || {}),
      supabase: { ...DEFAULT_STATE.integrations.supabase, ...((parsed.integrations && parsed.integrations.supabase) || {}) }
    },
    ui: { ...DEFAULT_STATE.ui, ...(parsed.ui || {}) },
    theme: { ...DEFAULT_STATE.theme, ...(parsed.theme || {}) },
    header: { ...DEFAULT_STATE.header, ...(parsed.header || {}) },
    community: { ...DEFAULT_STATE.community, ...(parsed.community || {}) },
    userUploadTool: { ...DEFAULT_STATE.userUploadTool, ...(parsed.userUploadTool || {}) },
    visitorBar: { ...DEFAULT_STATE.visitorBar, ...(parsed.visitorBar || {}) },
    footer: { ...DEFAULT_STATE.footer, ...(parsed.footer || {}) },
    payments: {
      ...DEFAULT_STATE.payments,
      ...(parsed.payments || {}),
      security: { ...DEFAULT_STATE.payments.security, ...((parsed.payments && parsed.payments.security) || {}) },
      wallets: { ...DEFAULT_STATE.payments.wallets, ...((parsed.payments && parsed.payments.wallets) || {}) }
    }
  };
  if (!isSessionValid(merged.auth.session) || merged.auth.session?.role === 'demo') {
    merged.auth.session = null;
  }
  return merged;
}

function isRemoteNewer(remoteIso, localIso) {
  if (!remoteIso) return false;
  if (!localIso) return true;
  const r = Date.parse(remoteIso);
  const l = Date.parse(localIso);
  return !Number.isNaN(r) && (Number.isNaN(l) || r > l);
}

class Store {
  constructor() {
    this.state = deepClone(DEFAULT_STATE);
    this.realStateBackup = null;
    this.dbStatus = 'Menghubungkan DB...';
    this.listeners = new Set();
    this.cloudTimer = null;
    this.bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(SYNC_CHANNEL_NAME) : null;
    if (this.bc) {
      this.bc.onmessage = ev => {
        const msg = ev.data;
        if (!msg || msg.type !== 'STATE_PUBLISHED' || !msg.payload) return;
        // If current tab is a visitor (not actively editing as Owner), apply Owner's latest changes immediately!
        if (!this.isOwnerAuthorized() && !this.isDemoMode()) {
          const keepUi = deepClone(this.state.ui);
          const keepAuth = deepClone(this.state.auth);
          this.state = mergeSafeState(msg.payload);
          this.state.ui = keepUi;
          this.state.auth = keepAuth;
          this.dbStatus = 'Tersinkron Live ✓';
          this.notify();
        }
      };
    }
  }

  applyPublicCatalog(data, sourceLabel, timestampIso) {
    if (!data || typeof data !== 'object') return false;
    if (data.header) this.state.header = { ...this.state.header, ...data.header };
    if (data.theme) this.state.theme = { ...this.state.theme, ...data.theme };
    if (Array.isArray(data.categories)) this.state.categories = data.categories;
    if (Array.isArray(data.blocks)) this.state.blocks = data.blocks;
    if (Array.isArray(data.assets)) this.state.assets = data.assets;
    if (data.community) this.state.community = { ...this.state.community, ...data.community };
    if (data.userUploadTool) this.state.userUploadTool = { ...this.state.userUploadTool, ...data.userUploadTool };
    if (Array.isArray(data.customHtmlBlocks)) this.state.customHtmlBlocks = data.customHtmlBlocks;
    if (Array.isArray(data.custom_html)) this.state.customHtmlBlocks = data.custom_html;
    if (data.footer) this.state.footer = { ...this.state.footer, ...data.footer };
    if (data.payments) {
      this.state.payments = {
        ...this.state.payments,
        ...data.payments,
        security: { ...this.state.payments.security, ...(data.payments.security || {}) },
        wallets: { ...this.state.payments.wallets, ...(data.payments.wallets || {}) }
      };
    }
    this.state.meta = {
      updatedAt: timestampIso || new Date().toISOString(),
      publishedSource: sourceLabel
    };
    return true;
  }

  async initDatabase() {
    let loaded = await dbLoadState();
    if (!loaded) {
      try {
        const raw = localStorage.getItem(FALLBACK_KEY);
        if (raw) loaded = JSON.parse(raw);
      } catch {}
    }
    this.state = mergeSafeState(loaded);

    // 1. Auto-load ./public-config.json (for GitHub Pages / public visitors without login)
    const pubFile = await fetchPublicConfigFile();
    if (pubFile) {
      // Adopt public Supabase read endpoint if configured in repo (never overwrites owner accessToken)
      if (pubFile.supabase && pubFile.supabase.url && pubFile.supabase.anonKey) {
        const existingSb = this.state.integrations.supabase || {};
        this.state.integrations.supabase = {
          ...existingSb,
          url: existingSb.url || pubFile.supabase.url,
          anonKey: existingSb.anonKey || pubFile.supabase.anonKey,
          siteId: existingSb.siteId || pubFile.supabase.siteId || 'default-store',
          storageBucket: existingSb.storageBucket || pubFile.supabase.storageBucket || 'karyalink-assets'
        };
      }
      if (pubFile.publishedAt && isRemoteNewer(pubFile.publishedAt, this.state.meta?.updatedAt)) {
        this.applyPublicCatalog(pubFile, 'public-config.json', pubFile.publishedAt);
      }
    }

    // 2. Auto-pull latest live catalog from Supabase Cloud DB for ALL visitors without login!
    const sb = this.state.integrations?.supabase;
    if (sb && sb.url && sb.anonKey) {
      const cloudRes = await pullStateFromSupabase(sb);
      if (cloudRes.ok && cloudRes.data) {
        const remoteTs = cloudRes.data.updated_at;
        // Visitors always see latest cloud catalog; Owner only overrides if cloud is strictly newer
        if (!this.isOwnerAuthorized() || isRemoteNewer(remoteTs, this.state.meta?.updatedAt)) {
          this.applyPublicCatalog(cloudRes.data, 'Supabase Cloud', remoteTs);
          this.state.integrations.supabase.lastSyncedAt = (remoteTs || new Date().toISOString()).slice(0, 16).replace('T', ' ');
        }
      }
    }

    if (!sessionStorage.getItem('karyalink_counted_v5')) {
      this.state.visitorBar.totalVisitors = (this.state.visitorBar.totalVisitors || 0) + 1;
      sessionStorage.setItem('karyalink_counted_v5', '1');
    }
    this.dbStatus = this.state.meta?.publishedSource === 'Supabase Cloud'
      ? 'Cloud DB Publik Aktif ✓'
      : this.state.meta?.publishedSource === 'public-config.json'
        ? 'Katalog Publik GitHub Aktif ✓'
        : 'DB IndexedDB Aktif ✓';
    await dbSaveState(this.state);
    this.notify();
  }

  getState() { return this.state; }
  getDbStatus() { return this.isDemoMode() ? 'Mode Demo (Sandbox · Tidak Disimpan)' : this.dbStatus; }

  getRole() {
    if (!isSessionValid(this.state.auth.session)) return 'visitor';
    return this.state.auth.session.role; // 'owner' | 'demo'
  }
  isOwnerAuthorized() { return this.getRole() === 'owner'; }
  isDemoMode() { return this.getRole() === 'demo'; }
  isAdminAuthorized() { return this.isOwnerAuthorized() || this.isDemoMode(); }

  enterDemoSandbox(demoSession) {
    if (this.isDemoMode()) return;
    // Backup real state cleanly before entering isolated sandbox — Demo sees LATEST real DB assets!
    this.realStateBackup = deepClone(this.state);
    this.state = deepClone(this.state);
    this.state.auth.session = demoSession;
    this.state.ui.adminViewMode = 'studio';
    this.state.ui.builderTab = 'header';
    this.notify();
  }

  exitDemoSandbox() {
    if (this.realStateBackup) {
      this.state = this.realStateBackup;
      this.realStateBackup = null;
    }
    this.state.auth.session = null;
    this.notify();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    this.listeners.forEach(fn => fn(this.state));
  }

  persist({ broadcast = true } = {}) {
    // CRITICAL SECURITY GUARD: Demo Sandbox NEVER writes to real IndexedDB or Cloud DB!
    if (this.isDemoMode()) return;

    this.dbStatus = 'Menyimpan ke DB...';
    const snapshot = deepClone(this.state);
    dbSaveState(snapshot).then(ok => {
      this.dbStatus = ok ? 'Tersimpan di IndexedDB ✓' : 'Tersimpan Lokal ✓';
      const el = document.getElementById('dbStatusIndicator');
      if (el) el.textContent = this.getDbStatus();
    });
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(snapshot));
    } catch {}

    // Broadcast live updates to any other open Visitor tabs in the same browser
    if (broadcast && this.bc && this.isOwnerAuthorized()) {
      try {
        const publicCopy = deepClone(snapshot);
        publicCopy.auth.session = null;
        this.bc.postMessage({ type: 'STATE_PUBLISHED', payload: publicCopy });
      } catch {}
    }

    // Optional Auto-Sync to Supabase Cloud Database (so ALL remote visitors see changes automatically!)
    const sb = this.state.integrations?.supabase;
    if (sb && sb.autoSync && sb.url && sb.anonKey && this.isOwnerAuthorized()) {
      clearTimeout(this.cloudTimer);
      this.cloudTimer = setTimeout(async () => {
        const res = await syncStateToSupabase(sb, this.state);
        if (res.ok) {
          this.state.integrations.supabase.lastSyncedAt = new Date().toISOString().slice(0, 16).replace('T', ' ');
          this.state.meta.publishedSource = 'Supabase Cloud';
          this.dbStatus = 'Tersinkron ke Publik (Supabase) ✓';
          const el = document.getElementById('dbStatusIndicator');
          if (el) el.textContent = this.getDbStatus();
        }
      }, 800);
    }
  }

  logAudit(actor, action) {
    const time = new Date().toISOString().slice(0, 16).replace('T', ' ');
    this.state.auditLogs.unshift({ time, actor, action });
    if (this.state.auditLogs.length > 40) this.state.auditLogs.length = 40;
  }

  mutate(updater, { silent = false, ownerOnly = false } = {}) {
    if (ownerOnly && !this.isOwnerAuthorized()) {
      return false;
    }
    updater(this.state);
    if (this.isOwnerAuthorized()) {
      this.state.meta = {
        ...(this.state.meta || {}),
        updatedAt: new Date().toISOString()
      };
    }
    this.persist();
    if (!silent) this.notify();
    return true;
  }

  async createSafeBackup(label = 'Snapshot Manual') {
    if (this.isDemoMode()) return null;
    return dbCreateSnapshot(label, this.state);
  }

  restoreFromSnapshot(snapshotData) {
    if (!this.isOwnerAuthorized() || !snapshotData) return false;
    const currentSession = this.state.auth.session;
    this.state = mergeSafeState(snapshotData);
    this.state.auth.session = currentSession;
    this.logAudit(currentSession.identity, 'Memulihkan database dari Snapshot Rollback');
    this.persist();
    this.notify();
    return true;
  }

  resetDemo() {
    if (this.isDemoMode()) {
      this.exitDemoSandbox();
      return;
    }
    const authKeep = deepClone(this.state.auth);
    this.state = deepClone(DEFAULT_STATE);
    this.state.auth = authKeep;
    this.persist();
    this.notify();
  }

  importConfig(jsonObj) {
    if (!this.isOwnerAuthorized()) throw new Error('Hanya Owner yang dapat mengimpor database.');
    if (!jsonObj || !jsonObj.header || !Array.isArray(jsonObj.assets)) {
      throw new Error('Skema JSON tidak valid — impor dibatalkan demi keamanan sistem.');
    }
    const authKeep = deepClone(this.state.auth);
    this.state = mergeSafeState(jsonObj);
    this.state.auth = authKeep;
    this.logAudit(authKeep.session?.identity || 'Owner', 'Mengimpor backup konfigurasi JSON');
    this.persist();
    this.notify();
  }
}

export const store = new Store();

export function formatPrice(priceIdr, currency = 'IDR', usdRate = 16000) {
  if (!priceIdr || priceIdr <= 0) return 'Gratis';
  if (currency === 'USD') {
    const usd = Math.max(0.5, priceIdr / usdRate);
    return '$' + usd.toFixed(2);
  }
  return 'Rp ' + Number(priceIdr).toLocaleString('id-ID');
}
