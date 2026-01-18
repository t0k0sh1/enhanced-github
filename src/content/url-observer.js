// URL Observer
// Detects URL changes in GitHub's SPA navigation

let currentUrl = window.location.href;
let urlChangeCallback = null;
let mutationObserver = null;

export function getCurrentUrl() {
  return currentUrl;
}

export function setupUrlChangeDetection(onUrlChange) {
  urlChangeCallback = onUrlChange;

  // Handle browser back/forward
  window.addEventListener('popstate', handleUrlChange);

  // Handle history.pushState and replaceState
  const originalPushState = history.pushState;
  const originalReplaceState = history.replaceState;

  history.pushState = function (...args) {
    originalPushState.apply(this, args);
    handleUrlChange();
  };

  history.replaceState = function (...args) {
    originalReplaceState.apply(this, args);
    handleUrlChange();
  };

  // Fallback: observe DOM changes that might indicate navigation
  mutationObserver = new MutationObserver(() => {
    if (window.location.href !== currentUrl) {
      handleUrlChange();
    }
  });

  mutationObserver.observe(document.body, {
    childList: true,
    subtree: true,
  });
}

function handleUrlChange() {
  const newUrl = window.location.href;
  if (newUrl === currentUrl) return;

  currentUrl = newUrl;

  if (urlChangeCallback) {
    urlChangeCallback(newUrl);
  }
}

export function cleanup() {
  window.removeEventListener('popstate', handleUrlChange);
  if (mutationObserver) {
    mutationObserver.disconnect();
    mutationObserver = null;
  }
}
