// Enhanced GitHub PR - Main Entry Point
// This is the entry point for the content script

import { MESSAGE_TYPES, DEFAULT_SETTINGS } from '../shared/constants.js';
import { sendMessage, onContextInvalidated, isContextValid } from '../shared/messaging.js';
import { waitForPRPageReady } from '../shared/dom-ready.js';
import { applySettings, cleanupAllFeatures, reinitializeFeatures } from './feature-manager.js';
import { setupUrlChangeDetection } from './url-observer.js';

let isInitialized = false;
let currentSettings = null;
let reinitAbortController = null;

const STORAGE_KEY = 'enhancedGithubSettings';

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

    // Wait for PR page DOM to be ready before applying settings
    await waitForPRPageReady();

    if (!isContextValid()) return;

    // Apply settings to enable/disable features
    await applySettings(currentSettings);

    // Setup URL change detection for SPA navigation
    setupUrlChangeDetection(handleUrlChange);

    // Listen for settings changes
    setupSettingsChangeListener();
  } catch {
    // Initialization failed silently
  }
}

function setupSettingsChangeListener() {
  if (chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'sync' && changes[STORAGE_KEY]) {
        // Settings changed, update features
        const newSettings = changes[STORAGE_KEY].newValue || {};
        currentSettings = mergeWithDefaults(newSettings);
        applySettings(currentSettings);
      }
    });
  }
}

function mergeWithDefaults(settings) {
  const result = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  if (settings && settings.ui) {
    Object.assign(result.ui, settings.ui);
  }
  return result;
}

async function handleUrlChange() {
  if (!isContextValid()) return;

  // Abort previous pending reinitialization
  if (reinitAbortController) {
    reinitAbortController.abort();
  }
  reinitAbortController = new AbortController();
  const signal = reinitAbortController.signal;

  try {
    // Wait for the new page content to be ready
    await waitForPRPageReady(signal);

    if (!isContextValid()) return;
    if (signal.aborted) return;

    await reinitializeFeatures(currentSettings);
  } catch (error) {
    // Ignore AbortError (expected when navigating quickly)
    if (error.name !== 'AbortError') {
      console.warn('[Enhanced GitHub] URL change handling failed:', error);
    }
  }
}

// Start initialization
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
