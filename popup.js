const STORAGE_KEY = 'csb_blur_enabled';

const toggleBtn = document.getElementById('toggle-btn');
const statusBadge = document.getElementById('status-badge');
const dot = document.getElementById('dot');
const mainBody = document.getElementById('main-body');
const notClaude = document.getElementById('not-claude');

let currentEnabled = false;

function updateUI(enabled) {
  currentEnabled = enabled;

  statusBadge.textContent = enabled ? 'On' : 'Off';
  statusBadge.className = `status-badge ${enabled ? 'on' : 'off'}`;
  dot.className = `dot ${enabled ? 'on' : 'off'}`;

  toggleBtn.textContent = enabled ? '👁️ Disable Blur' : '🌫️ Enable Blur';
  toggleBtn.className = `toggle-btn ${enabled ? 'disable' : 'enable'}`;
}

async function getActiveClaudeTab() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs[0];
      if (tab && tab.url && tab.url.includes('claude.ai')) {
        resolve(tab);
      } else {
        resolve(null);
      }
    });
  });
}

async function init() {
  const tab = await getActiveClaudeTab();

  if (!tab) {
    mainBody.style.display = 'none';
    notClaude.style.display = 'block';
    return;
  }

  // Get saved state
  chrome.storage.local.get([STORAGE_KEY], (result) => {
    updateUI(result[STORAGE_KEY] === true);
  });
}

toggleBtn.addEventListener('click', async () => {
  const tab = await getActiveClaudeTab();
  if (!tab) return;

  const newState = !currentEnabled;
  updateUI(newState);

  // Tell content script
  chrome.tabs.sendMessage(tab.id, { type: 'CSB_SET_BLUR', enabled: newState });

  // Persist
  chrome.storage.local.set({ [STORAGE_KEY]: newState });
});

init();
