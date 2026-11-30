let logsData = [];
let currentSearchTerm = '';

// 샘플 데이터
const initialSamples = [
  {
    id: 1,
    timestamp: "2026-11-28 14:20",
    topic: "카탈레이스 효소 반응 속도 실험",
    expected: "온도가 증가함에 따라 효소 반응 속도가 빠르게 증가하다가 40도 이상에서는 변성되어 급격히 감소할 것이다.",
    result: "37도 근처에서 가장 빠른 기포 발생 속도를 보였으며, 60도 이상에서는 반응이 거의 일어나지 않았다.",
    regrets: "온도 유지 장치가 정밀하지 못해 반응 온도를 일정하게 제어하는 데 오차가 발생함.",
    memorable: "생체 촉매의 온도 민감성을 눈으로 직접 확인하여 흥미로웠음."
  }
];

document.addEventListener('DOMContentLoaded', () => {
  loadLogs();
  const savedUrl = localStorage.getItem('google_sheet_api_url');
  if (savedUrl) {
    document.getElementById('api-url-input').value = savedUrl;
    document.getElementById('stat-sync').textContent = 'Sheet DB';
  }
});

function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));

  document.getElementById(`tab-${tabName}`).classList.add('active');
  const activeBtn = Array.from(document.querySelectorAll('.tab-btn')).find(btn => btn.getAttribute('onclick').includes(tabName));
  if (activeBtn) activeBtn.classList.add('active');
}

function loadLogs() {
  const apiUrl = localStorage.getItem('google_sheet_api_url');

  if (apiUrl) {
    fetch(apiUrl)
      .then(res => res.json())
      .then(data => {
        logsData = data;
        renderLogs();
      })
      .catch(() => {
        useLocalData();
      });
  } else {
    useLocalData();
  }
}

function useLocalData() {
  const stored = localStorage.getItem('exp_logs');
  logsData = stored ? JSON.parse(stored) : initialSamples;
  renderLogs();
}

function renderLogs() {
  const container = document.getElementById('logs-container');
  container.innerHTML = '';

  const filtered = logsData.filter(log => {
    if (!currentSearchTerm) return true;
    return log.topic.toLowerCase().includes(currentSearchTerm.toLowerCase());
  });

  document.getElementById('stat-total').textContent = logsData.length;

  if (filtered.length === 0) {
    container.innerHTML = '<p style="text-align:center; color:#64748b; padding:20px;">등록된 실험일지가 없거나 검색 결과가 없습니다.</p>';
    return;
  }

  filtered.forEach(log => {
    const card = document.createElement('div');
    card.className = 'log-card';
    card.innerHTML = `
      <div class="log-header">
        <span class="log-title">${escapeHtml(log.topic)}</span>
        <span class="log-date">${log.timestamp || ''}</span>
      </div>
      <div class="log-preview"><strong>결과:</strong> ${escapeHtml(log.result.substring(0, 60))}...</div>
      <button class="btn secondary-btn" style="width:100%; font-size:0.8rem;" onclick="viewDetail(${log.id})">상세보기</button>
    `;
    container.appendChild(card);
  });
}

function executeSearch() {
  const val = document.getElementById('search-input').value.trim();
  currentSearchTerm = val;
  renderLogs();
}

function resetSearch() {
  document.getElementById('search-input').value = '';
  currentSearchTerm = '';
  renderLogs();
}

function handleFormSubmit(event) {
  event.preventDefault();

  const newLog = {
    id: Date.now(),
    timestamp: new Date().toLocaleString('ko-KR'),
    topic: document.getElementById('exp-topic').value,
    expected: document.getElementById('exp-expected').value,
    result: document.getElementById('exp-result').value,
    regrets: document.getElementById('exp-regrets').value,
    memorable: document.getElementById('exp-memorable').value
  };

  const apiUrl = localStorage.getItem('google_sheet_api_url');
  const btn = document.getElementById('btn-submit');
  btn.disabled = true;
  btn.textContent = '저장 중...';

  if (apiUrl) {
    fetch(apiUrl, {
      method: 'POST',
      body: JSON.stringify(newLog)
    })
    .then(res => res.json())
    .then(() => {
      alert('구글 시트 DB에 성공적으로 저장되었습니다!');
      completeFormSave(newLog);
    })
    .catch(() => {
      alert('시트 연동 실패로 로컬에 저장되었습니다.');
      completeFormSave(newLog);
    });
  } else {
    completeFormSave(newLog);
  }
}

function completeFormSave(newLog) {
  logsData.unshift(newLog);
  localStorage.setItem('exp_logs', JSON.stringify(logsData));
  document.getElementById('exp-form').reset();
  document.getElementById('btn-submit').disabled = false;
  document.getElementById('btn-submit').textContent = '실험일지 제출 및 DB 저장';
  switchTab('list');
  renderLogs();
}

function viewDetail(id) {
  const log = logsData.find(item => item.id === id);
  if (!log) return;

  const html = `
    <h2 style="font-size:1.1rem; margin-bottom:12px; color:#2563eb;">${escapeHtml(log.topic)}</h2>
    <p style="font-size:0.8rem; color:#64748b; margin-bottom:12px;">작성일시: ${log.timestamp}</p>
    <div style="display:flex; flex-direction:column; gap:10px; font-size:0.88rem;">
      <div><strong>💡 예상 결과:</strong><p style="margin-top:2px;">${escapeHtml(log.expected)}</p></div>
      <div><strong>🧪 실제 결과:</strong><p style="margin-top:2px;">${escapeHtml(log.result)}</p></div>
      <div><strong>💧 아쉬웠던 점:</strong><p style="margin-top:2px;">${escapeHtml(log.regrets || '-')}</p></div>
      <div><strong>✨ 인상 깊었던 점:</strong><p style="margin-top:2px;">${escapeHtml(log.memorable || '-')}</p></div>
    </div>
  `;
  document.getElementById('modal-body').innerHTML = html;
  document.getElementById('modal-overlay').classList.remove('hidden');
}

function openModal() {
  const codeText = `function doGet() {\n  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();\n  var rows = sheet.getDataRange().getValues();\n  var data = [];\n  for (var i = 1; i < rows.length; i++) {\n    data.push({\n      id: i,\n      timestamp: rows[i][0],\n      topic: rows[i][1],\n      expected: rows[i][2],\n      result: rows[i][3],\n      regrets: rows[i][4],\n      memorable: rows[i][5]\n    });\n  }\n  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);\n}`;

  const html = `
    <h3>Google Apps Script 연동 방법</h3>
    <ol style="font-size:0.85rem; padding-left:18px; margin:10px 0; display:flex; flex-direction:column; gap:6px;">
      <li>구글 시트 생성 ➔ [확장 프로그램] ➔ [Apps Script] 클릭</li>
      <li>아래 코드를 복사하여 붙여넣고 저장</li>
      <li>[배포] ➔ [새 배포] ➔ 유형: 웹 앱</li>
      <li>액세스 권한: <strong>모든 사용자(Anyone)</strong>로 설정 후 배포</li>
      <li>생성된 URL을 설정 페이지에 입력</li>
    </ol>
    <pre><code>${escapeHtml(codeText)}</code></pre>
  `;
  document.getElementById('modal-body').innerHTML = html;
  document.getElementById('modal-overlay').classList.remove('hidden');
}

function closeModal(e) {
  document.getElementById('modal-overlay').classList.add('hidden');
}

function saveApiUrl() {
  const url = document.getElementById('api-url-input').value.trim();
  if (url) {
    localStorage.setItem('google_sheet_api_url', url);
    document.getElementById('stat-sync').textContent = 'Sheet DB';
    alert('구글 시트 API URL이 저장되었습니다!');
    loadLogs();
  } else {
    localStorage.removeItem('google_sheet_api_url');
    document.getElementById('stat-sync').textContent = 'Local';
    alert('구글 시트 연동이 해제되었습니다.');
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
