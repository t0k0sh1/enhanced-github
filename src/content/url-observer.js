// URL Observer
// Detects URL changes in GitHub's SPA navigation

let currentUrl = window.location.href;
let urlChangeCallback = null;
let mutationObserver = null;

// Store original functions at module scope for proper restoration
let originalPushState = null;
let originalReplaceState = null;
let isSetup = false;

// Turbo event handler reference for cleanup
let turboLoadHandler = null;
let turboRenderHandler = null;
let popstateHandler = null;

export function getCurrentUrl() {
  return currentUrl;
}

export function setupUrlChangeDetection(onUrlChange) {
  // Prevent multiple setups
  if (isSetup) {
    cleanup();
  }

  urlChangeCallback = onUrlChange;
  isSetup = true;

  // Handle browser back/forward
  popstateHandler = handleUrlChange;
  window.addEventListener('popstate', popstateHandler);

  // Handle history.pushState and replaceState
  // Only hook if we haven't already (prevents stacking hooks)
  if (!originalPushState) {
    originalPushState = history.pushState;
  }
  if (!originalReplaceState) {
    originalReplaceState = history.replaceState;
  }

  history.pushState = function (...args) {
    originalPushState.apply(this, args);
    handleUrlChange();
  };

  history.replaceState = function (...args) {
    originalReplaceState.apply(this, args);
    handleUrlChange();
  };

  // GitHub Turbo events (GitHub uses Turbo for SPA navigation)
  turboLoadHandler = handleUrlChange;
  turboRenderHandler = handleUrlChange;
  document.addEventListener('turbo:load', turboLoadHandler);
  document.addEventListener('turbo:render', turboRenderHandler);

  // Fallback: observe DOM changes that might indicate navigation
  // Use a more targeted approach to reduce overhead
  mutationObserver = new MutationObserver(() => {
    if (window.location.href !== currentUrl) {
      handleUrlChange();
    }
  });

  // Observe only the main content area if possible, otherwise body
  const mainContent = document.querySelector('main, #js-repo-pjax-container, [data-turbo-body]');
  const observeTarget = mainContent || document.body;

  mutationObserver.observe(observeTarget, {
    childList: true,
    subtree: false, // Only immediate children to reduce overhead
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
  // Remove popstate listener
  if (popstateHandler) {
    window.removeEventListener('popstate', popstateHandler);
    popstateHandler = null;
  }

  // Remove Turbo event listeners
  if (turboLoadHandler) {
    document.removeEventListener('turbo:load', turboLoadHandler);
    turboLoadHandler = null;
  }
  if (turboRenderHandler) {
    document.removeEventListener('turbo:render', turboRenderHandler);
    turboRenderHandler = null;
  }

  // Disconnect mutation observer
  if (mutationObserver) {
    mutationObserver.disconnect();
    mutationObserver = null;
  }

  // Restore original pushState/replaceState
  if (originalPushState) {
    history.pushState = originalPushState;
    originalPushState = null;
  }
  if (originalReplaceState) {
    history.replaceState = originalReplaceState;
    originalReplaceState = null;
  }

  urlChangeCallback = null;
  isSetup = false;
}
