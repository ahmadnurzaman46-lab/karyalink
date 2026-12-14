import { createSimplePdfBlob, downloadBlob } from './pdf.js';
import { createZipBlob } from './zip.js';
import { createDemoWavBlob } from './audio.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function showToast(message) {
  let container = document.getElementById('toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'all 180ms ease';
    setTimeout(() => el.remove(), 200);
  }, 2800);
}

export async function copyText(text, successMsg = 'Berhasil disalin!') {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast(successMsg);
  }
}

export function slugify(text) {
  return String(text || 'asset')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'asset';
}

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return (bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1) + ' ' + units[i];
}

export function detectAssetTypeFromFile(fileName) {
  const lower = String(fileName || '').toLowerCase();
  if (lower.endsWith('.svg')) return { type: 'svg', formatLabel: 'SVG · Vector' };
  if (lower.endsWith('.pdf')) return { type: 'pdf', formatLabel: 'PDF · Document' };
  if (lower.endsWith('.apk')) return { type: 'apk', formatLabel: 'APK · Android' };
  if (lower.endsWith('.pptx') || lower.endsWith('.ppt')) return { type: 'pptx', formatLabel: 'PPTX · Slide Deck' };
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) return { type: 'sheet', formatLabel: 'Sheet · CSV/XLSX' };
  if (lower.endsWith('.txt') || lower.endsWith('.md')) return { type: 'prompt', formatLabel: 'TXT/MD · Prompt' };
  if (lower.endsWith('.zip') || lower.endsWith('.rar') || lower.endsWith('.7z')) return { type: 'zip', formatLabel: 'ZIP · Archive' };
  if (lower.endsWith('.mp3') || lower.endsWith('.wav') || lower.endsWith('.ogg') || lower.endsWith('.m4a')) return { type: 'audio', formatLabel: 'Audio · WAV/MP3' };
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return { type: 'web', formatLabel: 'HTML · Web Template' };
  return { type: 'zip', formatLabel: 'Digital File' };
}

export function downloadAssetPackage(asset, state) {
  const slug = slugify(asset.title);

  // If creator attached real uploaded file(s) with dataUrl
  if (asset.uploadedFiles && asset.uploadedFiles.length === 1 && asset.uploadedFiles[0].dataUrl) {
    const a = document.createElement('a');
    a.href = asset.uploadedFiles[0].dataUrl;
    a.download = asset.uploadedFiles[0].name || slug;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(`Mengunduh ${asset.uploadedFiles[0].name}`);
    return;
  }

  if (asset.uploadedFiles && asset.uploadedFiles.length > 1) {
    const entries = asset.uploadedFiles.map(f => ({
      name: f.name,
      content: f.textContent || `File terlampir: ${f.name} (${formatBytes(f.size)})\nPaket: ${asset.title}`
    }));
    downloadBlob(createZipBlob(entries), `${slug}-bundle.zip`);
    showToast(`Mengunduh ${slug}-bundle.zip (${entries.length} file)`);
    return;
  }

  if (asset.type === 'game' || asset.type === 'app' || asset.type === 'web') {
    const html = asset.gameHtml || asset.webHtml || `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${escapeHtml(asset.title)}</title></head><body><h1>${escapeHtml(asset.title)}</h1><p>${escapeHtml(asset.description)}</p></body></html>`;
    downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), `${slug}.html`);
    showToast(`Mengunduh ${slug}.html`);
    return;
  }

  if (asset.type === 'svg') {
    if (asset.svgIcons && asset.svgIcons.length > 1) {
      const files = asset.svgIcons.map(ic => ({
        name: `${slugify(ic.name)}.svg`,
        content: ic.svg
      }));
      downloadBlob(createZipBlob(files), `${slug}-svg-pack.zip`);
      showToast(`Mengunduh ${slug}-svg-pack.zip (${files.length} SVG)`);
    } else {
      const singleSvg = (asset.svgIcons && asset.svgIcons[0]?.svg) || '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>';
      downloadBlob(new Blob([singleSvg], { type: 'image/svg+xml;charset=utf-8' }), `${slug}.svg`);
      showToast(`Mengunduh ${slug}.svg`);
    }
    return;
  }

  if (asset.type === 'pdf') {
    if (asset.pdfDataUrl && asset.pdfDataUrl.startsWith('data:application/pdf')) {
      const a = document.createElement('a');
      a.href = asset.pdfDataUrl;
      a.download = `${slug}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast(`Mengunduh ${slug}.pdf`);
      return;
    }
    const blob = createSimplePdfBlob({
      title: asset.title,
      subtitle: asset.pdfSpec?.subtitle || asset.description,
      author: state.header.creatorName,
      sections: asset.pdfSpec?.sections || [{ heading: 'Ringkasan', body: asset.description }],
      footerNote: `${state.footer.copyright} | KaryaLink Open-Source`
    });
    downloadBlob(blob, `${slug}.pdf`);
    showToast(`Mengunduh ${slug}.pdf`);
    return;
  }

  if (asset.type === 'canva') {
    const canvaLink = asset.externalUrl || 'https://www.canva.com/';
    const guide = `# ${asset.title}\n\nTautan Template Canva:\n${canvaLink}\n\nCara Menggunakan:\n1. Buka tautan di atas saat login akun Canva.\n2. Klik "Use template" / "Gunakan template".\n3. Ubah teks, warna, dan ekspor sesuai kebutuhan.\n\nDibuat oleh: ${state.header.creatorName}\n`;
    downloadBlob(new Blob([guide], { type: 'text/plain;charset=utf-8' }), `${slug}-canva-access.txt`);
    showToast('Panduan & tautan Template Canva diunduh!');
    return;
  }

  if (asset.type === 'sheet') {
    const rows = asset.sheetData?.rows || [
      ['Tanggal', 'Kategori', 'Deskripsi', 'Pemasukan (IDR)', 'Pengeluaran (IDR)'],
      ['2026-12-01', 'Aset Digital', 'Penjualan Template', '450000', '0'],
      ['2026-12-05', 'Operasional', 'Domain Tahunan', '0', '165000']
    ];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${slug}-template.csv`);
    showToast(`Mengunduh ${slug}-template.csv (Siap Google Sheets / Excel)`);
    return;
  }

  if (asset.type === 'pptx') {
    const slides = asset.slides || [{ title: asset.title, bullets: [asset.description] }];
    const deckFiles = [
      { name: 'README-PPTX.txt', content: `${asset.title}\nPaket Presentasi Slide Deck (${slides.length} slide)\nKreator: ${state.header.creatorName}\n` },
      { name: 'slides-outline.md', content: slides.map((s, i) => `## Slide ${i + 1}: ${s.title}\n${(s.bullets || []).map(b => `- ${b}`).join('\n')}`).join('\n\n') }
    ];
    downloadBlob(createZipBlob(deckFiles), `${slug}-slides-pack.zip`);
    showToast(`Mengunduh paket presentasi ${slug}-slides-pack.zip`);
    return;
  }

  if (asset.type === 'prompt') {
    const prompts = asset.prompts || [{ label: asset.title, text: asset.description }];
    const md = `# ${asset.title}\n\n` + prompts.map((p, i) => `## ${i + 1}. ${p.label}\n\n\`\`\`text\n${p.text}\n\`\`\``).join('\n\n');
    downloadBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), `${slug}-prompts.md`);
    showToast(`Mengunduh ${slug}-prompts.md`);
    return;
  }

  if (asset.type === 'audio') {
    if (asset.audioDataUrl) {
      const a = document.createElement('a');
      a.href = asset.audioDataUrl;
      a.download = `${slug}.wav`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast(`Mengunduh ${slug}.wav`);
      return;
    }
    downloadBlob(createDemoWavBlob(3.4), `${slug}.wav`);
    showToast(`Mengunduh audio ${slug}.wav`);
    return;
  }

  if (asset.type === 'apk') {
    const info = asset.apkMeta || { packageName: 'id.karyalink.game', version: '1.2.0', minSdk: 'Android 8.0+', sha256: 'A9F2...81C4' };
    const files = [
      { name: 'APK-INSTALL-GUIDE.txt', content: `${asset.title}\nPackage: ${info.packageName}\nVersi: ${info.version}\nMin Android: ${info.minSdk}\nSHA-256: ${info.sha256}\n\nTautan APK Resmi: ${asset.externalUrl || 'Unggah file .apk asli di Admin Studio -> Isi'}\n` }
    ];
    downloadBlob(createZipBlob(files), `${slug}-android-release.zip`);
    showToast(`Mengunduh paket rilis Android ${slug}`);
    return;
  }

  // Default ZIP bundle
  const zipEntries = (asset.zipContents || [
    { name: 'README.txt', content: `${asset.title}\n${asset.description}\nLisensi: MIT Open Source` },
    { name: 'tokens.json', content: JSON.stringify({ brand: state.header.creatorName, asset: asset.title }, null, 2) }
  ]);
  downloadBlob(createZipBlob(zipEntries), `${slug}.zip`);
  showToast(`Mengunduh arsip ${slug}.zip`);
}
