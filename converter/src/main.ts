import './style.css';
import { getOutputOptions, type QueueItem } from './types';

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <div class="drop-zone" id="drop-zone">
    <span class="drop-zone__prompt">Drop files here or click to upload</span>
    <input type="file" name="myFile" class="drop-zone__input" id="file-input" multiple hidden>
  </div>
  <div id="file-list"></div>
`;

const dropZone = document.querySelector<HTMLDivElement>('#drop-zone')!;
const fileInput = document.querySelector<HTMLInputElement>('#file-input')!;
const fileList = document.querySelector<HTMLDivElement>('#file-list')!;

let queue: QueueItem[] = [];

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

function addFiles(files: FileList) {
  for (const file of Array.from(files)) {
    const options = getOutputOptions(file.name);
    queue.push({
      id: crypto.randomUUID(),
      file,
      targetFormat: options[0],
      status: 'idle',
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

    // 2. Output format dropdown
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

    // 3. Convert button
    const actionBtn = document.createElement('button');
    actionBtn.textContent = item.status === 'converting' ? 'Converting...' : 'Convert';
    actionBtn.disabled = item.status === 'converting';
    actionBtn.addEventListener('click', () => startConversion(item));

    // 4. Remove button
    const removeBtn = document.createElement('button');
    removeBtn.textContent = '×';
    removeBtn.addEventListener('click', () => {
      if (item.outputUrl) URL.revokeObjectURL(item.outputUrl);
      queue = queue.filter((q) => q.id !== item.id);
      renderFileList();
    });

    // 5. Progress bar
    const progress = document.createElement('progress');
    progress.max = 100;
    progress.value = item.progress;
    progress.hidden = item.status === 'idle';

    row.append(info, select, actionBtn, removeBtn, progress);

    // 6. Download link if finished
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
  item.status = 'converting';
  item.progress = 10;
  renderFileList();

  // TODO: Plug in your engine router here
  item.progress = 100;
  item.status = 'done';
  item.outputUrl = URL.createObjectURL(item.file);
  renderFileList();
}