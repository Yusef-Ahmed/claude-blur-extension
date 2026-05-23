(() => {
  const STORAGE_KEY = 'csb_blur_enabled';
  let blurEnabled = false;

  // ── SVGs ───────────────────────────────────────────────
  const SVG_BLUR_OFF = `<svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="flex-shrink:0;"><path d="M10 4C6 4 2.73 6.11 1 9.5 2.73 12.89 6 15 10 15s7.27-2.11 9-5.5C17.27 6.11 14 4 10 4zm0 9.5A4 4 0 1 1 10 5a4 4 0 0 1 0 8.5zm0-6.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg>`;
  const SVG_BLUR_ON = `
<svg
  width="20"
  height="20"
  viewBox="0 0 20 20"
  fill="none"
  xmlns="http://www.w3.org/2000/svg"
  aria-hidden="true"
  style="flex-shrink:0;"
>
  <path
    d="M1 10C2.73 6.61 6 4.5 10 4.5C14 4.5 17.27 6.61 19 10C17.27 13.39 14 15.5 10 15.5C6 15.5 2.73 13.39 1 10Z"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"
  />

  <circle
    cx="10"
    cy="10"
    r="2.5"
    stroke="currentColor"
    stroke-width="1.5"
  />

  <path
    d="M3 3L17 17"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
  />
</svg>`;

  // ── Blur only the Recents list ─────────────────────────
  function findRecentsSection() {
    for (const el of document.querySelectorAll('nav *')) {
      if (el.children.length === 0 && el.textContent.trim() === 'Recents') {
        let section = el.parentElement;
        for (let i = 0; i < 3; i++) {
          if (section?.nextElementSibling) return section.nextElementSibling;
          section = section?.parentElement;
        }
      }
    }
    return document.querySelector('nav ol') || document.querySelector('nav ul') || null;
  }

  function applyBlur(enabled) {
    blurEnabled = enabled;
    const recents = findRecentsSection();
    if (recents) {
      recents.classList.toggle('csb-recents-blur', enabled);
    }
    updateButton(enabled);
    chrome.storage.local.set({ [STORAGE_KEY]: enabled });
  }

  function updateButton(enabled) {
    const btn = document.getElementById('csb-toggle-btn');
    if (!btn) return;
    btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    btn.setAttribute('aria-label', enabled ? 'Disable recents blur' : 'Blur recents');
    btn.setAttribute('data-enabled', enabled ? 'true' : 'false');
    const iconWrap = btn.querySelector('.csb-icon-wrap');
    if (iconWrap) iconWrap.innerHTML = enabled ? SVG_BLUR_ON : SVG_BLUR_OFF;
  }

  function toggle() {
    applyBlur(!blurEnabled);
  }

  // ── Find the pin-sidebar-toggle button ─────────────────
  function findSidebarToggle() {
    return document.querySelector('[data-testid="pin-sidebar-toggle"]');
  }

  // ── Clone the sidebar button with our SVG ──────────────
  function injectButton() {
    if (document.getElementById('csb-toggle-btn')) return;

    const sidebarToggle = findSidebarToggle();
    if (!sidebarToggle) return;

    // Clone all classes exactly
    const btn = document.createElement('button');
    btn.id = 'csb-toggle-btn';
    btn.type = 'button';
    btn.className = sidebarToggle.className; // exact same classes
    btn.setAttribute('aria-label', 'Blur recents');
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('data-enabled', 'false');

    // Same inner DOM structure as original
    btn.innerHTML = `
      <div class="relative size-4 flex items-center justify-center">
        <div class="transition text-text-400 group-hover:text-text-100" style="width:20px;height:20px;display:flex;align-items:center;justify-content:center;">
          <span class="csb-icon-wrap">${SVG_BLUR_OFF}</span>
        </div>
      </div>
    `;

    btn.addEventListener('click', toggle);

    // Insert before the sidebar toggle
    sidebarToggle.parentElement.insertBefore(btn, sidebarToggle);
  }

  // ── Watch aria-pressed on sidebar toggle ───────────────
  function observeSidebarToggle() {
    const sidebarToggle = findSidebarToggle();
    if (!sidebarToggle) {
      setTimeout(observeSidebarToggle, 500);
      return;
    }

    const attrObserver = new MutationObserver(() => {
      const pressed = sidebarToggle.getAttribute('aria-pressed');
      const btn = document.getElementById('csb-toggle-btn');

      if (pressed === 'false') {
        // Sidebar is closed — remove our button
        btn?.remove();
      } else {
        // Sidebar is open — re-inject if missing
        if (!btn) {
          injectButton();
          updateButton(blurEnabled);
          if (blurEnabled) applyBlur(true);
        }
      }
    });

    attrObserver.observe(sidebarToggle, { attributes: true, attributeFilter: ['aria-pressed'] });
  }

  // ── Re-inject on SPA navigation ────────────────────────
  function observeDOM() {
    const domObserver = new MutationObserver(() => {
      const sidebarToggle = findSidebarToggle();
      if (!sidebarToggle) return;

      const sidebarOpen = sidebarToggle.getAttribute('aria-pressed') !== 'false';
      if (sidebarOpen && !document.getElementById('csb-toggle-btn')) {
        injectButton();
        updateButton(blurEnabled);
        if (blurEnabled) applyBlur(true);
        // Re-attach attribute observer on the new toggle element
        observeSidebarToggle();
      }
    });
    domObserver.observe(document.body, { childList: true, subtree: true });
  }

  // ── Init ───────────────────────────────────────────────
  function tryInject() {
    injectButton();
    if (!document.getElementById('csb-toggle-btn')) {
      setTimeout(tryInject, 400);
    } else {
      chrome.storage.local.get([STORAGE_KEY], (result) => {
        blurEnabled = result[STORAGE_KEY] === true;
        applyBlur(blurEnabled);
      });
      observeSidebarToggle();
    }
  }

  function init() {
    tryInject();
    observeDOM();
  }

  if (document.body) {
    init();
  } else {
    document.addEventListener('DOMContentLoaded', init);
  }

  // Popup messages
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'CSB_SET_BLUR') applyBlur(msg.enabled);
  });
})();
