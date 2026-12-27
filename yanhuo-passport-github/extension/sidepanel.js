const BASE = 'http://127.0.0.1:8787';

const statusEl = document.getElementById('status');
const tabTitleEl = document.getElementById('tab-title');
const tabUrlEl = document.getElementById('tab-url');
const offlineEl = document.getElementById('offline');

function openPath(path) {
  chrome.tabs.create({ url: `${BASE}${path}` });
}

document.getElementById('start').addEventListener('click', () => openPath('/new'));
document.getElementById('demo').addEventListener('click', () => openPath('/p/demo-iphone13'));
document.getElementById('home').addEventListener('click', () => openPath('/'));

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const tab = tabs[0];
  if (!tab) {
    tabTitleEl.textContent = '没有获取到当前页面';
    return;
  }
  tabTitleEl.textContent = tab.title || '未命名页面';
  tabUrlEl.textContent = tab.url || '';
});

fetch(`${BASE}/api/health`, { cache: 'no-store' })
  .then((response) => {
    if (!response.ok) throw new Error('not ok');
    statusEl.className = 'status status-ok';
    statusEl.textContent = '服务在线';
  })
  .catch(() => {
    statusEl.className = 'status status-off';
    statusEl.textContent = '服务离线';
    offlineEl.hidden = false;
  });
