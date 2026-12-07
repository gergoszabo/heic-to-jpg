import { initSync, convert } from './wasm/pkg/heic_to_jpg_wasm.js';

const wasmRes = await fetch(new URL('./wasm/pkg/heic_to_jpg_wasm_bg.wasm', import.meta.url));
initSync({ module: new WebAssembly.Module(await wasmRes.arrayBuffer()) });

const dropZone = document.getElementById('drop-zone');
const statusEl = document.getElementById('status');
const toastsEl = document.getElementById('toasts');

function toast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  toastsEl.appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

const HEIC_TYPES = new Set([
  'image/heic',
  'image/heif',
  'image/x-heic',
  'image/x-heif',
]);

function looksLikeHeic(file) {
  if (HEIC_TYPES.has(file.type)) return true;
  const name = file.name.toLowerCase();
  return name.endsWith('.heic') || name.endsWith('.heif');
}

function baseName(name) {
  const i = name.lastIndexOf('.');
  return i > 0 ? name.slice(0, i) : name;
}

async function download(bytes, filename) {
  const blob = new Blob([bytes], { type: 'image/jpeg' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function isHeicBuffer(buf) {
  // HEIF files start with an 'ftyp' box at offset 4.
  return buf.length > 12 && new TextDecoder().decode(buf.subarray(4, 8)) === 'ftyp';
}

async function handleFiles(files) {
  const queue = [...files].filter((f) => {
    if (looksLikeHeic(f)) return true;
    toast(`Skipped ${f.name}: not a HEIC file`);
    return false;
  });

  for (let i = 0; i < queue.length; i++) {
    const file = queue[i];
    statusEl.textContent = `Converting ${i + 1}/${queue.length}: ${file.name}`;
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      if (!isHeicBuffer(buf)) {
        toast(`Skipped ${file.name}: not a HEIC file`);
        continue;
      }
      const jpg = convert(buf);
      await download(jpg, `${baseName(file.name)}.jpg`);
    } catch (err) {
      toast(`Failed ${file.name}: ${err.message ?? err}`);
    }
  }
  statusEl.textContent = queue.length
    ? `Done — ${queue.length} file${queue.length > 1 ? 's' : ''} converted`
    : '';
}

['dragenter', 'dragover'].forEach((evt) =>
  dropZone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropZone.classList.add('dragging');
  })
);
['dragleave', 'drop'].forEach((evt) =>
  dropZone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragging');
  })
);
dropZone.addEventListener('drop', (e) => {
  handleFiles([...e.dataTransfer.files]);
});
