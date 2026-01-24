// Enhanced GitHub PR - Service Worker
// This is a bundled file that includes all background modules

(function () {
  'use strict';

  // ============================================
  // Constants
  // ============================================
  const DEFAULT_SETTINGS = {
    ui: {
      stickyTabNav: true,
      showCopyReviews: true,
      showDescriptionPanel: true,
      showMergeStatus: true,
      showReviewResolution: true,
      enableListIndent: true,
    },
  };

  const MESSAGE_TYPES = {
    GET_SETTINGS: 'GET_SETTINGS',
    SAVE_SETTINGS: 'SAVE_SETTINGS',
  };

  const STORAGE_KEY = 'enhancedGithubSettings';

  // ============================================
  // Storage
  // ============================================
  function getSettings() {
    return new Promise(function (resolve) {
      chrome.storage.sync.get([STORAGE_KEY], function (result) {
        const settings = result[STORAGE_KEY] || {};
        resolve(mergeWithDefaults(settings));
      });
    });
  }

  function saveSettings(settings) {
    return new Promise(function (resolve, reject) {
      chrome.storage.sync.set({ [STORAGE_KEY]: settings }, function () {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve();
        }
      });
    });
  }

  function mergeWithDefaults(settings) {
    return deepMerge(DEFAULT_SETTINGS, settings);
  }

  function deepMerge(target, source) {
    const result = Object.assign({}, target);

    for (const key in source) {
      if (source[key] !== null && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        result[key] = deepMerge(target[key] || {}, source[key]);
      } else {
        result[key] = source[key];
      }
    }

    return result;
  }

  // ============================================
  // Message Handler
  // ============================================
  chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
    handleMessage(message)
      .then(sendResponse)
      .catch(function (error) {
        sendResponse({ error: error.message });
      });

    // Return true to indicate async response
    return true;
  });

  function handleMessage(message) {
    switch (message.type) {
      case MESSAGE_TYPES.GET_SETTINGS:
        return getSettings();

      case MESSAGE_TYPES.SAVE_SETTINGS:
        return saveSettings(message.settings).then(function () {
          return { success: true };
        });

      default:
        return Promise.reject(new Error('Unknown message type: ' + message.type));
    }
  }

  // Log when service worker is installed
  chrome.runtime.onInstalled.addListener(function () {
    console.log('Enhanced GitHub PR extension installed');
  });
})();
