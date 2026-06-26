import { ref, uploadBytes, getDownloadURL } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-storage.js';
import { doc, getDoc, setDoc } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import { storage, db, apiBase } from '/firebase-init.js';

// ── フォーム要素 ──────────────────────────────────
const form            = document.getElementById('uploadForm');
const messageEl       = document.getElementById('formMessage');
const categoryCards   = document.querySelectorAll('.category-card');
const categoryRadios  = document.querySelectorAll('input[name="category"]');
const fileInput       = document.getElementById('files-instagram');
const dropZone        = document.getElementById('dropZone');
const filePreview     = document.getElementById('filePreview');
const ownerComment    = document.getElementById('ownerComment');
const locationInput   = document.getElementById('location');
const publishAtInput  = document.getElementById('publishAt-instagram');
const ngMemo          = document.getElementById('ngMemo');
const visibility      = document.getElementById('visibility');

// ── メッセージ表示 ────────────────────────────────
function setMessage(text, type = 'info') {
  messageEl.textContent = text;
  messageEl.className   = 'help';
  if (type === 'error')   { messageEl.style.color = '#b91c1c'; }
  else if (type === 'ok') { messageEl.style.color = '#166534'; }
  else                    { messageEl.style.color = '#6b5c45'; }
}

// ── カテゴリ選択（カード UI） ─────────────────────
categoryCards.forEach(card => {
  card.addEventListener('click', () => {
    categoryCards.forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
    // 内部ラジオボタンを選択
    const radio = card.querySelector('input[type="radio"]');
    if (radio) radio.checked = true;
  });
});

// ── ファイルプレビュー ────────────────────────────
function showFilePreview(files) {
  if (!files.length) {
    filePreview.style.display = 'none';
    filePreview.innerHTML = '';
    return;
  }
  filePreview.style.display = 'grid';
  filePreview.style.gridTemplateColumns = 'repeat(auto-fill, minmax(100px, 1fr))';
  filePreview.style.gap = '8px';
  filePreview.innerHTML = '';

  for (const file of files) {
    const wrapper = document.createElement('div');
    wrapper.style.cssText = 'position:relative;border-radius:10px;overflow:hidden;border:1px solid var(--line);';
    const objectUrl = URL.createObjectURL(file);

    if (file.type.startsWith('video/')) {
      wrapper.innerHTML = `<video src="${objectUrl}" style="width:100%;height:80px;object-fit:cover;display:block;" muted></video>
        <span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:24px;background:rgba(0,0,0,0.25);">🎬</span>`;
    } else {
      wrapper.innerHTML = `<img src="${objectUrl}" alt="${file.name}" style="width:100%;height:80px;object-fit:cover;display:block;" />`;
    }

    const name = document.createElement('p');
    name.textContent = file.name.length > 14 ? file.name.substring(0, 14) + '…' : file.name;
    name.style.cssText = 'margin:0;padding:4px 6px;font-size:10px;color:var(--muted);background:white;text-align:center;';
    wrapper.appendChild(name);
    filePreview.appendChild(wrapper);
  }
}

// ── ドラッグ&ドロップ ─────────────────────────────
dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('dragover');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  if (e.dataTransfer.files.length) {
    const dt = new DataTransfer();
    for (const file of e.dataTransfer.files) dt.items.add(file);
    fileInput.files = dt.files;
    showFilePreview([...fileInput.files]);
  }
});

fileInput.addEventListener('change', () => showFilePreview([...fileInput.files]));

// ── 撮影ガイド タブ切り替え ────────────────────────
document.querySelectorAll('.guide-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.guide-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.guide-panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    const panel = document.getElementById(`guide-${tab.dataset.tab}`);
    if (panel) { panel.classList.add('active'); panel.classList.add('animate-fade'); }
  });
});

// ── Firebase Storage へアップロード ───────────────
async function uploadFiles(files) {
  const results = [];
  for (const file of files) {
    const path = `instagram/${Date.now()}-${crypto.randomUUID()}-${file.name}`;
    const fileRef = ref(storage, path);
    await uploadBytes(fileRef, file, { contentType: file.type });
    const url = await getDownloadURL(fileRef);
    results.push({ name: file.name, type: file.type, size: file.size, storagePath: path, url });
  }
  return results;
}

// ── フォーム送信 ──────────────────────────────────
form.addEventListener('submit', async (event) => {
  event.preventDefault();

  // カテゴリ取得
  const selectedCategory = [...categoryRadios].find(r => r.checked)?.value || 'ランチ';

  // ファイル確認
  const files = fileInput ? [...fileInput.files] : [];
  if (!files.length) {
    setMessage('画像・動画を選択してください。', 'error');
    return;
  }

  try {
    setMessage('Firebase Storage にアップロード中…');

    const assets = await uploadFiles(files);
    setMessage('AIがキャプションを生成中です…しばらくお待ちください ✨');

    const publishAt = publishAtInput?.value
      ? new Date(publishAtInput.value).toISOString()
      : null;

    const checkedChannels = [...document.querySelectorAll('input[name="channels"]:checked')].map(cb => cb.value);
    if (!checkedChannels.length) {
      setMessage('配信先チャネルを少なくとも1つ選択してください。', 'error');
      return;
    }

    const channelSettings = {};
    checkedChannels.forEach(ch => {
      channelSettings[ch] = { assets, publishAt };
    });

    const payload = {
      ownerComment: ownerComment.value.trim(),
      location: locationInput.value.trim(),
      simpleTag: selectedCategory,   // ランチ / ディナー / 宴会
      publishAt,
      visibility: visibility.value,
      ngMemo: ngMemo.value.trim(),
      channels: checkedChannels,
      assets,
      channelSettings
    };

    const response = await fetch(`${apiBase}/submit-metadata`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || '登録に失敗しました');

    setMessage(`✅ 登録完了！ ID: ${data.id} / ステータス: ${data.status}`, 'ok');
    form.reset();
    filePreview.style.display = 'none';
    filePreview.innerHTML = '';
    // カテゴリカードをデフォルトに戻す
    categoryCards.forEach(c => c.classList.remove('selected'));
    document.getElementById('cat-lunch')?.classList.add('selected');

  } catch (error) {
    console.error(error);
    setMessage(error.message || 'エラーが発生しました。', 'error');
  }
});



