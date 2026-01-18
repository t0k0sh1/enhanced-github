// Enhanced GitHub PR - Main Entry Point
// This is the entry point for the content script

import { MESSAGE_TYPES, DEFAULT_SETTINGS } from '../shared/constants.js';
import { sendMessage, onContextInvalidated, isContextValid } from '../shared/messaging.js';
import { applySettings, cleanupAllFeatures, reinitializeFeatures } from './feature-manager.js';
import { setupUrlChangeDetection } from './url-observer.js';

let isInitialized = false;
let currentSettings = null;

async function init() {
  if (isInitialized) {
    return;
  }
  isInitialized = true;

  // Register cleanup callback for when extension context is invalidated
  onContextInvalidated(() => {
    cleanupAllFeatures();
  });

  try {
    // Fetch settings from background script
    currentSettings = await sendMessage({ type: MESSAGE_TYPES.GET_SETTINGS }).catch(() => DEFAULT_SETTINGS);

    // Apply settings to enable/disable features
    applySettings(currentSettings);

    // Setup URL change detection for SPA navigation
    setupUrlChangeDetection(handleUrlChange);
  } catch {
    // Initialization failed silently
  }
}

function handleUrlChange() {
  if (!isContextValid()) return;

  // Clean up and reinitialize features after a short delay
  // to allow the new page content to load
  setTimeout(() => {
    try {
      if (!isContextValid()) return;
      reinitializeFeatures(currentSettings);
    } catch {
      // URL change handling failed silently
    }
  }, 500);
}

// Start initialization
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
