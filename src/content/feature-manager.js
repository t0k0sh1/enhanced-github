// Feature Manager
// Manages the lifecycle of all features (init, cleanup, settings-based toggling)

import * as stickyNav from '../features/sticky-nav/index.js';
import * as descriptionPanel from '../features/description-panel/index.js';
import * as copyReviews from '../features/copy-reviews/index.js';
import * as listIndent from '../features/list-indent/index.js';

const features = [
  { name: 'stickyNav', module: stickyNav },
  { name: 'descriptionPanel', module: descriptionPanel },
  { name: 'copyReviews', module: copyReviews },
  { name: 'listIndent', module: listIndent },
];

const activeFeatures = new Set();

// AbortController for cancelling ongoing initializations
let currentAbortController = null;

export async function applySettings(settings, signal) {
  for (const feature of features) {
    // Check if aborted before each feature
    if (signal?.aborted) {
      return;
    }

    const shouldBeEnabled = feature.module.isEnabled(settings);
    const isCurrentlyActive = activeFeatures.has(feature.name);

    if (shouldBeEnabled && !isCurrentlyActive) {
      try {
        const result = feature.module.init(signal);
        // Await if init returns a Promise
        if (result instanceof Promise) {
          await result;
        }
        // Only mark as active if not aborted
        if (!signal?.aborted) {
          activeFeatures.add(feature.name);
        }
      } catch (error) {
        // Ignore AbortError, log others
        if (error.name !== 'AbortError') {
          console.warn(`[Enhanced GitHub] Failed to init ${feature.name}:`, error);
        }
      }
    } else if (!shouldBeEnabled && isCurrentlyActive) {
      feature.module.cleanup();
      activeFeatures.delete(feature.name);
    }
  }
}

export function cleanupAllFeatures() {
  // Cancel any ongoing initialization
  if (currentAbortController) {
    currentAbortController.abort();
    currentAbortController = null;
  }

  for (const feature of features) {
    if (activeFeatures.has(feature.name)) {
      try {
        feature.module.cleanup();
      } catch (error) {
        console.warn(`[Enhanced GitHub] Failed to cleanup ${feature.name}:`, error);
      }
      activeFeatures.delete(feature.name);
    }
  }
}

export async function reinitializeFeatures(settings) {
  // Abort previous initialization if still running
  if (currentAbortController) {
    currentAbortController.abort();
  }

  // Create new abort controller for this initialization
  currentAbortController = new AbortController();
  const signal = currentAbortController.signal;

  cleanupAllFeatures();

  // Re-create abort controller after cleanup (cleanup aborts the previous one)
  currentAbortController = new AbortController();
  const newSignal = currentAbortController.signal;

  await applySettings(settings, newSignal);
}

export function getAbortSignal() {
  return currentAbortController?.signal;
}
