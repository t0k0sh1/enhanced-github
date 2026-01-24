// Enhanced GitHub PR - Popup Settings Script

(function () {
  'use strict';

  const MESSAGE_TYPES = {
    GET_SETTINGS: 'GET_SETTINGS',
    SAVE_SETTINGS: 'SAVE_SETTINGS',
  };

  // DOM Elements
  let elements = {};

  // All toggle IDs (all work without a token)
  const ALL_TOGGLE_IDS = [
    'stickyTabNav',
    'showCopyReviews',
    'showDescriptionPanel',
    'enableListIndent',
  ];

  // Initialize popup
  document.addEventListener('DOMContentLoaded', init);

  function init() {
    elements = {
      stickyTabNav: document.getElementById('stickyTabNav'),
      showCopyReviews: document.getElementById('showCopyReviews'),
      showDescriptionPanel: document.getElementById('showDescriptionPanel'),
      enableListIndent: document.getElementById('enableListIndent'),
    };

    loadSettings();
    setupEventListeners();
  }

  async function loadSettings() {
    const settings = await sendMessage({ type: MESSAGE_TYPES.GET_SETTINGS });

    if (settings) {
      // Set UI toggles
      elements.stickyTabNav.checked = settings.ui.stickyTabNav;
      elements.showCopyReviews.checked = settings.ui.showCopyReviews;
      elements.showDescriptionPanel.checked = settings.ui.showDescriptionPanel;
      elements.enableListIndent.checked = settings.ui.enableListIndent;
    }
  }

  function setupEventListeners() {
    // Toggle changes - listen to all toggles
    ALL_TOGGLE_IDS.forEach(function (id) {
      if (elements[id]) {
        elements[id].addEventListener('change', saveSettings);
      }
    });
  }

  async function saveSettings() {
    const settings = await sendMessage({ type: MESSAGE_TYPES.GET_SETTINGS });

    settings.ui = {
      stickyTabNav: elements.stickyTabNav.checked,
      showCopyReviews: elements.showCopyReviews.checked,
      showDescriptionPanel: elements.showDescriptionPanel.checked,
      enableListIndent: elements.enableListIndent.checked,
    };

    await sendMessage({ type: MESSAGE_TYPES.SAVE_SETTINGS, settings: settings });
  }

  function sendMessage(message) {
    return new Promise(function (resolve, reject) {
      chrome.runtime.sendMessage(message, function (response) {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve(response);
        }
      });
    });
  }
})();
