import './style.css';
import { findEngine, getExt, getOutputOptions, type EngineId } from './conversions';
import type { EngineModule, QueueItem } from './types';

// Vite-friendly lazy loader map (add new engines here as you build them)
const ENGINE_LOADERS: Partial<Record<EngineId, () => Promise<EngineModule>>> = {
  canvas: () => import('./engines/canvas'),
  ffmpegAudio: () => import('./engines/ffmpeg-audio'),
  ffmpegVideo: () => import('./engines/ffmpeg-video'),
};

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <div class="drop-zone" id="drop-zone">
    <span class="drop-zone__prompt">Drop files here, click to upload, or paste (Ctrl+V)</span>
    <input type="file" name="myFile" class="drop-zone__input" id="file-input" multiple hidden>
  </div>
  <div id="file-list"></div>

  <dialog id="preview-dialog">
    <div id="preview-header">
      <strong id="preview-title"></strong>
      <button id="preview-close" type="button">×</button>
    </div>
    <div id="preview-body"></div>
  </dialog>
`;

const dropZone = document.querySelector<HTMLDivElement>('#drop-zone')!;
const fileInput = document.querySelector<HTMLInputElement>('#file-input')!;
const fileList = document.querySelector<HTMLDivElement>('#file-list')!;

const previewDialog = document.querySelector<HTMLDialogElement>('#preview-dialog')!;
const previewTitle = document.querySelector<HTMLElement>('#preview-title')!;
const previewBody = document.querySelector<HTMLDivElement>('#preview-body')!;
const previewClose = document.querySelector<HTMLButtonElement>('#preview-close')!;

let queue: QueueItem[] = [];
let activePreviewUrl: string | null = null;

// --- Upload: Click, Drag & Drop, Paste ---

dropZone.addEventListener('click', (e) => {
  if (e.target !== fileInput) {
    fileInput.click();
  }
});

dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('drop-zone--over');
});

['dragleave', 'dragend'].forEach((type) => {
  dropZone.addEventListener(type, () => {
    dropZone.classList.remove('drop-zone--over');
  });
});

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('drop-zone--over');

  if (e.dataTransfer?.files.length) {
    addFiles(e.dataTransfer.files);
  }
});

fileInput.addEventListener('change', () => {
  if (fileInput.files?.length) {
    addFiles(fileInput.files);
    fileInput.value = '';
  }
});

// Handle pasted files & screenshots (Ctrl+V / Cmd+V)
window.addEventListener('paste', (e: ClipboardEvent) => {
  const files = e.clipboardData?.files;
  if (!files?.length) return;

  e.preventDefault();
  addFiles(files);
});

// --- Preview Modal ---

function openPreview(file: Blob, title: string, autoplay = false) {
  cleanupPreview();
  previewTitle.textContent = title;

  const url = URL.createObjectURL(file);
  activePreviewUrl = url;

  if (file.type.startsWith('image/')) {
    const img = document.createElement('img');
    img.src = url;
    img.style.maxWidth = '80vw';
    img.style.maxHeight = '70vh';
    previewBody.appendChild(img);
  } else if (file.type.startsWith('video/')) {
    const video = document.createElement('video');
    video.src = url;
    video.controls = true;
    video.autoplay = autoplay;
    video.style.maxWidth = '80vw';
    video.style.maxHeight = '70vh';
    previewBody.appendChild(video);
    if (autoplay) video.play().catch(() => {});
  } else if (file.type.startsWith('audio/')) {
    const audio = document.createElement('audio');
    audio.src = url;
    audio.controls = true;
    audio.autoplay = autoplay;
    previewBody.appendChild(audio);
    if (autoplay) audio.play().catch(() => {});
  } else if (file.type === 'application/pdf') {
    const iframe = document.createElement('iframe');
    iframe.src = url;
    iframe.style.width = '75vw';
    iframe.style.height = '70vh';
    previewBody.appendChild(iframe);
  } else if (file.type.startsWith('text/') || file.type === 'application/json') {
    const pre = document.createElement('pre');
    pre.style.maxWidth = '75vw';
    pre.style.maxHeight = '70vh';
    pre.style.overflow = 'auto';
    file.text().then((text) => {
      pre.textContent = text.slice(0, 50_000);
    });
    previewBody.appendChild(pre);
  } else {
    const msg = document.createElement('p');
    msg.textContent = `No browser preview available for ${file.type || 'this file type'}.`;
    previewBody.appendChild(msg);
  }

  previewDialog.showModal();
}

function cleanupPreview() {
  previewBody.innerHTML = '';
  if (activePreviewUrl) {
    URL.revokeObjectURL(activePreviewUrl);
    activePreviewUrl = null;
  }
}

previewClose.addEventListener('click', () => previewDialog.close());
previewDialog.addEventListener('close', cleanupPreview);

previewDialog.addEventListener('click', (e) => {
  if (e.target === previewDialog) previewDialog.close();
});

// --- Queue & Rendering ---

function addFiles(files: FileList | File[]) {
  for (const file of Array.from(files)) {
    const options = getOutputOptions(file.name);
    queue.push({
      id: crypto.randomUUID(),
      file,
      targetFormat: options[0] ?? '',
      status: options.length === 0 ? 'unsupported' : 'idle',
      progress: 0,
    });
  }
  renderFileList();
}

function renderFileList() {
  fileList.innerHTML = '';

  queue.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'file-row';
    row.dataset.id = item.id;

    // 1. Name & size
    const info = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = item.file.name;
    info.append(name, ` (${Math.round(item.file.size / 1024)} KB) `);

    // 2. Preview button
    const previewBtn = document.createElement('button');
    previewBtn.type = 'button';
    previewBtn.textContent = 'Preview';
    previewBtn.addEventListener('click', () => openPreview(item.file, item.file.name));

    // 3. Output format dropdown
    const select = document.createElement('select');
    getOutputOptions(item.file.name).forEach((fmt) => {
      const opt = document.createElement('option');
      opt.value = fmt;
      opt.textContent = fmt.toUpperCase();
      opt.selected = fmt === item.targetFormat;
      select.appendChild(opt);
    });
    select.addEventListener('change', () => {
      item.targetFormat = select.value;
    });

    // 4. Convert button
    const actionBtn = document.createElement('button');
    actionBtn.type = 'button';
    actionBtn.textContent = item.status === 'converting' ? 'Converting...' : 'Convert';
    actionBtn.disabled = item.status === 'converting' || !item.targetFormat;
    actionBtn.addEventListener('click', () => startConversion(item));

    // 5. Remove button
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.textContent = '×';
    removeBtn.addEventListener('click', () => {
      if (item.outputUrl) URL.revokeObjectURL(item.outputUrl);
      queue = queue.filter((q) => q.id !== item.id);
      renderFileList();
    });

    // 6. Progress bar
    const progress = document.createElement('progress');
    progress.max = 100;
    progress.value = item.progress;
    progress.hidden = item.status !== 'converting';

    row.append(info, previewBtn, select, actionBtn, removeBtn, progress);

    // 7. Warning / Error message
    if (item.status === 'unsupported') {
      const warning = document.createElement('span');
      warning.textContent = ' Unsupported file type';
      row.appendChild(warning);
    } else if (item.status === 'error') {
      const err = document.createElement('span');
      err.textContent = ' Conversion failed';
      row.appendChild(err);
    }

    // 8. Download link if finished
    if (item.status === 'done' && item.outputUrl) {
      const link = document.createElement('a');
      link.href = item.outputUrl;
      link.download = `${item.file.name.replace(/\.[^.]+$/, '')}.${item.targetFormat}`;
      link.textContent = ' Download';
      row.appendChild(link);
    }

    fileList.appendChild(row);
  });
}

async function startConversion(item: QueueItem) {
  const engineId = findEngine(getExt(item.file.name), item.targetFormat);
  const loader = engineId ? ENGINE_LOADERS[engineId] : undefined;

  if (!loader) {
    item.status = 'error';
    renderFileList();
    return;
  }

  item.status = 'converting';
  item.progress = 20;
  renderFileList();

  try {
    const engine = await loader();
    const outputBlob = await engine.convert(item.file, item.targetFormat);

    if (item.outputUrl) URL.revokeObjectURL(item.outputUrl);
    item.outputUrl = URL.createObjectURL(outputBlob);
    item.progress = 100;
    item.status = 'done';

    renderFileList();

    const outName = `${item.file.name.replace(/\.[^.]+$/, '')}.${item.targetFormat}`;

    // Trigger download immediately
    const a = document.createElement('a');
    a.href = item.outputUrl;
    a.download = outName;
    a.click();

    // Open preview and start playing
    openPreview(outputBlob, outName, true);
    return;
  } catch (err) {
    console.error(err);
    item.status = 'error';
  }

  renderFileList();
}