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

export function applySettings(settings) {
  for (const feature of features) {
    const shouldBeEnabled = feature.module.isEnabled(settings);
    const isCurrentlyActive = activeFeatures.has(feature.name);

    if (shouldBeEnabled && !isCurrentlyActive) {
      feature.module.init();
      activeFeatures.add(feature.name);
    } else if (!shouldBeEnabled && isCurrentlyActive) {
      feature.module.cleanup();
      activeFeatures.delete(feature.name);
    }
  }
}

export function cleanupAllFeatures() {
  for (const feature of features) {
    if (activeFeatures.has(feature.name)) {
      feature.module.cleanup();
      activeFeatures.delete(feature.name);
    }
  }
}

export function reinitializeFeatures(settings) {
  cleanupAllFeatures();
  applySettings(settings);
}
