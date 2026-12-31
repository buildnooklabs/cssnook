// CSSNook Background Service Worker (Manifest V3)
// Minimal permissions: activeTab + scripting + storage only.

async function toggleInspector(tab) {
  if (!tab || !tab.id || !tab.url) return;
  if (
    tab.url.startsWith('chrome://') ||
    tab.url.startsWith('chrome-extension://') ||
    tab.url.startsWith('edge://') ||
    tab.url.startsWith('about:') ||
    tab.url.startsWith('https://chromewebstore.google.com')
  ) {
    return;
  }

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content/inspector.js']
    });
  } catch (err) {
    console.warn('[CSSNook] Could not inject inspector:', err.message);
  }
}

chrome.action.onClicked.addListener((tab) => {
  toggleInspector(tab);
});

// Handle license activation requests from content script (avoids page CORS issues)
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === 'CSSNOOK_ACTIVATE_LICENSE') {
    const key = (msg.licenseKey || '').trim();
    if (!key) {
      sendResponse({ ok: false, error: 'Please enter a valid license key.' });
      return true;
    }

    fetch('https://live.dodopayments.com/licenses/activate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        license_key: key,
        name: 'CSSNook Chrome Extension'
      })
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok && (data.id || data.status === 'active' || data.license_key_id)) {
          await chrome.storage.local.set({
            cssnook_pro: true,
            cssnook_license_key: key
          });
          sendResponse({ ok: true });
        } else {
          sendResponse({
            ok: false,
            error: data.message || data.error || 'Invalid or expired license key.'
          });
        }
      })
      .catch(() => {
        sendResponse({
          ok: false,
          error: 'Network error verifying license. Please check your connection.'
        });
      });

    return true;
  }
});
