// Sticky Tab Navigation feature
// Keeps the tab navigation bar fixed when scrolling

import { CSS_CLASSES } from '../../shared/constants.js';

export function init() {
  document.body.classList.add(CSS_CLASSES.STICKY_TAB);
}

export function cleanup() {
  document.body.classList.remove(CSS_CLASSES.STICKY_TAB);
}

export function isEnabled(settings) {
  return settings?.ui?.stickyTabNav === true;
}
