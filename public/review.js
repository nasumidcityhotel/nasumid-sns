import {
  collection,
  getDocs,
  limit,
  orderBy,
  query
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import { db, apiBase } from '/firebase-init.js';

const queueEl = document.getElementById('queue');
const statusFilter = document.getElementById('statusFilter');
const channelFilter = document.getElementById('channelFilter');
const refreshBtn = document.getElementById('refreshBtn');

function escapeHtml(value = '') {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderAsset(asset) {
  if ((asset.type || '').startsWith('video/')) {
    return `<video controls src="${asset.url}"></video>`;
  }
  return `<img src="${asset.url}" alt="uploaded asset" />`;
}

function renderDrafts(drafts = {}) {
  const parts = Object.entries(drafts).map(([channel, body]) => {
    return `<h4>${channel}</h4><pre>${escapeHtml(body?.text || '')}</pre>`;
  });
  return parts.join('');
}

function renderChannelSettings(row) {
  const channels = row.channels || [];
  const settings = row.channelSettings || {};
  const statuses = row.channelStatuses || {};
  const reservationUrl = 'https://www.nasu-midcity.jp/restaurant/';
  const phone = '0287-62-1111';
  
  return channels.map(channel => {
    const setting = settings[channel] || {};
    const status = statuses[channel] || row.status || 'draft';
    const publishAt = setting.publishAt || row.publishAt || '自動提案';
    const assets = setting.assets || [];
    const draftText = row.drafts?.[channel]?.text || '下書きなし';

    const mediaUrl = assets[0]?.url || '';
    const isVideo = (assets[0]?.type || '').startsWith('video/');

    if (channel === 'google_business_profile') {
      return `
        <div style="margin-top: 14px; display: flex; flex-direction: column; gap: 10px;">
          <div style="display: flex; justify-content: space-between; align-items: center; background: #fafaf9; padding: 8px 12px; border-radius: 8px; border: 1px solid var(--line);">
            <div>
              <span style="font-size: 13px;"><strong>Googleビジネスプロフィール 公開予定日時:</strong> ${escapeHtml(publishAt)}</span>
            </div>
            <div>
              <span class="status ${escapeHtml(status)}" style="font-size: 13px;">${escapeHtml(status)}</span>
            </div>
          </div>

          <div class="gbp-preview" style="background: white; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; max-width: 400px; margin: 0 auto; box-shadow: 0 4px 12px rgba(0,0,0,0.05); font-family: Roboto, Arial, sans-serif; text-align: left;">
            <div class="gbp-preview-header" style="display: flex; align-items: center; gap: 12px; padding: 14px 16px;">
              <div class="gbp-avatar" style="width: 36px; height: 36px; border-radius: 50%; background: #4285f4; display: flex; align-items: center; justify-content: center; font-size: 18px; color: white; font-weight: bold; box-shadow: 0 2px 4px rgba(66,133,244,0.3);">G</div>
              <div>
                <div class="gbp-account" style="font-weight: 700; font-size: 14px; color: #202124;">レストラン オールヴォワール</div>
                <div style="font-size: 11px; color: #70757a; margin-top: 2px;">Google マップの投稿 • 最新情報</div>
              </div>
            </div>
            
            <div class="gbp-preview-caption" style="padding: 0 16px 14px; font-size: 13px; line-height: 1.6; color: #3c4043; max-height: 150px; overflow-y: auto; white-space: pre-wrap; border-bottom: 1px solid var(--soft);">${escapeHtml(draftText)}</div>
            
            ${mediaUrl ? `
              <div class="gbp-preview-image" style="width: 100%; aspect-ratio: 1.91; background: #fafaf9; overflow: hidden; display: flex; align-items: center; justify-content: center;">
                ${isVideo ? `<video style="width: 100%; height: 100%; object-fit: cover;" controls src="${mediaUrl}"></video>` : `<img style="width: 100%; height: 100%; object-fit: cover;" src="${mediaUrl}" alt="GBP preview" />`}
              </div>
            ` : ''}
            
            <div style="padding: 12px 16px; display: flex; justify-content: flex-end; background: #f8f9fa; border-top: 1px solid var(--line);">
              <a href="${reservationUrl}" target="_blank" style="display: inline-flex; align-items: center; justify-content: center; background: #1a73e8; color: white; font-size: 13px; font-weight: 700; padding: 8px 16px; border-radius: 999px; text-decoration: none; box-shadow: 0 1px 3px rgba(60,64,67,0.3); transition: background-color 0.2s;">
                🌐 オンライン予約
              </a>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div style="margin-top: 14px; display: flex; flex-direction: column; gap: 10px;">
        <div style="display: flex; justify-content: space-between; align-items: center; background: #fafaf9; padding: 8px 12px; border-radius: 8px; border: 1px solid var(--line);">
          <div>
            <span style="font-size: 13px;"><strong>Instagram 公開予定日時:</strong> ${escapeHtml(publishAt)}</span>
          </div>
          <div>
            <span class="status ${escapeHtml(status)}" style="font-size: 13px;">${escapeHtml(status)}</span>
          </div>
        </div>

        <div class="ig-preview" style="background: white; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; max-width: 400px; margin: 0 auto; box-shadow: 0 4px 12px rgba(0,0,0,0.05); text-align: left;">
          <div class="ig-preview-header" style="display: flex; align-items: center; gap: 10px; padding: 12px; border-bottom: 1px solid var(--soft);">
            <div class="ig-avatar" style="width: 32px; height: 32px; border-radius: 50%; background: linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%); display: flex; align-items: center; justify-content: center; font-size: 14px; color: white; font-weight: bold;">🍽</div>
            <div class="ig-account" style="font-weight: 700; font-size: 14px;">allvoiles_nasu</div>
          </div>
          <div class="ig-preview-image" style="width: 100%; aspect-ratio: 1; background: #fafaf9; display: flex; align-items: center; justify-content: center; overflow: hidden;">
            ${isVideo ? `<video style="width: 100%; height: 100%; object-fit: cover;" controls src="${mediaUrl}"></video>` : (mediaUrl ? `<img style="width: 100%; height: 100%; object-fit: cover;" src="${mediaUrl}" alt="Instagram preview" />` : '<span style="font-size: 14px; color: var(--muted);">メディアなし</span>')}
          </div>
          <div style="padding: 10px 12px; display: flex; gap: 14px; border-bottom: 1px solid var(--soft); font-size: 18px; color: #262626;">
            <span>❤️</span> <span>💬</span> <span>✈️</span>
          </div>
          <div class="ig-preview-caption" style="padding: 12px; font-size: 13.5px; line-height: 1.5; color: #262626; max-height: 180px; overflow-y: auto; white-space: pre-wrap;">
            <strong>allvoiles_nasu</strong> ${escapeHtml(draftText)}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function renderRisk(risk = {}) {
  const flags = risk.flags || [];
  if (!flags.length) return '<span class="pill">自動承認候補</span>';
  return flags.map(flag => `<span class="pill">${escapeHtml(flag)}</span>`).join('');
}

async function updateStatus(id, action) {
  const publishAt = prompt('公開日時を変更する場合は YYYY-MM-DDTHH:mm 形式で入力。変更しない場合は空欄。', '');
  const response = await fetch(`${apiBase}/approve-post`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, action, publishAt: publishAt || null })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || '更新失敗');
  }
  return data;
}

async function loadQueue() {
  queueEl.innerHTML = '<div class="card">読み込み中…</div>';
  const snapshot = await getDocs(query(collection(db, 'submissions'), orderBy('createdAt', 'desc'), limit(50)));
  const rows = [];
  snapshot.forEach(doc => rows.push({ id: doc.id, ...doc.data() }));

  const filtered = rows.filter(row => {
    const matchStatus = statusFilter.value === 'all' || row.status === statusFilter.value;
    const matchChannel = channelFilter.value === 'all' || (row.channels || []).includes(channelFilter.value);
    return matchStatus && matchChannel;
  });

  if (!filtered.length) {
    queueEl.innerHTML = '<div class="card">該当データがありません。</div>';
    return;
  }

  queueEl.innerHTML = filtered.map(row => {
    return `
      <article class="submission">
        <div class="submission-header">
          <div>
            <strong>${escapeHtml(row.id)}</strong>
            <div class="small">${escapeHtml(row.location || '場所未入力')} / ${(row.channels || []).join(', ')}</div>
          </div>
          <div class="status ${escapeHtml(row.status || 'draft')}">${escapeHtml(row.status || 'draft')}</div>
        </div>
        <div class="submission-body">
          <p><strong>オーナーメモ:</strong> ${escapeHtml(row.ownerComment || 'なし')}</p>
          <p><strong>自動カテゴリ:</strong> ${escapeHtml(row.classification?.primary || '未分類')} / ${escapeHtml((row.classification?.secondary || []).join(', '))}</p>
          <p><strong>リスク判定:</strong> ${renderRisk(row.risk)}</p>
          
          <div style="margin-top: 16px;">
            <h4 style="margin: 0 0 8px; font-size: 15px; color: var(--brand);">チャンネル別配信設定</h4>
            ${renderChannelSettings(row)}
          </div>

          <div class="actions" style="margin-top: 18px;">
            <button class="good" data-action="approve" data-id="${row.id}">承認</button>
            <button class="warn" data-action="regenerate" data-id="${row.id}">再生成</button>
            <button class="danger" data-action="reject" data-id="${row.id}">却下</button>
          </div>
        </div>
      </article>
    `;
  }).join('');

  [...queueEl.querySelectorAll('button[data-action]')].forEach(button => {
    button.addEventListener('click', async () => {
      try {
        button.disabled = true;
        await updateStatus(button.dataset.id, button.dataset.action);
        await loadQueue();
      } catch (error) {
        alert(error.message);
        button.disabled = false;
      }
    });
  });
}

refreshBtn.addEventListener('click', loadQueue);
statusFilter.addEventListener('change', loadQueue);
channelFilter.addEventListener('change', loadQueue);
loadQueue();
