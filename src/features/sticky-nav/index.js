// Sticky Tab Navigation feature
// Keeps the tab navigation bar fixed when scrolling

import { CSS_CLASSES } from '../../shared/constants.js';

// Default top value (GitHub's main header height)
const DEFAULT_STICKY_TOP = 64;

/**
 * Calculate the appropriate top value for sticky tab navigation
 * based on the PR header's sticky behavior
 */
function calculateStickyTop() {
  const prHeader = document.querySelector('#partial-discussion-header');
  if (!prHeader) {
    return DEFAULT_STICKY_TOP;
  }

  const headerStyle = getComputedStyle(prHeader);
  const headerTop = parseFloat(headerStyle.top) || 0;

  // If PR header is sticky at top: 0px (or close to it),
  // tab nav should be positioned below it
  if (headerStyle.position === 'sticky' && headerTop >= -10 && headerTop <= 10) {
    // Use the header's height as the tab nav's top position
    return prHeader.offsetHeight;
  }

  // Otherwise, use default (PR header scrolls away)
  return DEFAULT_STICKY_TOP;
}

/**
 * Update the CSS custom property for sticky nav top position
 */
function updateStickyTopPosition() {
  const topValue = calculateStickyTop();
  document.documentElement.style.setProperty(
    '--enhanced-github-sticky-nav-top',
    `${topValue}px`
  );
}

export function init() {
  document.body.classList.add(CSS_CLASSES.STICKY_TAB);

  // Set initial sticky top position
  updateStickyTopPosition();

  // Update on scroll (PR header height might change)
  // Use a throttled scroll listener
  let scrollTimeout;
  const handleScroll = () => {
    if (scrollTimeout) return;
    scrollTimeout = setTimeout(() => {
      updateStickyTopPosition();
      scrollTimeout = null;
    }, 100);
  };

  window.addEventListener('scroll', handleScroll, { passive: true });

  // Store reference for cleanup
  window._enhancedGithubStickyNavScrollHandler = handleScroll;
}

export function cleanup() {
  document.body.classList.remove(CSS_CLASSES.STICKY_TAB);
  document.documentElement.style.removeProperty('--enhanced-github-sticky-nav-top');

  // Remove scroll listener
  if (window._enhancedGithubStickyNavScrollHandler) {
    window.removeEventListener('scroll', window._enhancedGithubStickyNavScrollHandler);
    delete window._enhancedGithubStickyNavScrollHandler;
  }
}

export function isEnabled(settings) {
  return settings?.ui?.stickyTabNav === true;
}
