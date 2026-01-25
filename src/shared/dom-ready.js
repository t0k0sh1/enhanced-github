// DOM Ready Utilities
// Provides utilities for waiting for DOM elements to appear

/**
 * Wait for an element matching the selector to appear in the DOM
 * @param {string} selector - CSS selector
 * @param {Object} options - { timeout, signal }
 * @returns {Promise<HTMLElement>}
 */
export function waitForElement(selector, options = {}) {
  const { timeout = 10000, signal } = options;

  return new Promise((resolve, reject) => {
    // Check if already aborted
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    // Check if element already exists
    const existing = document.querySelector(selector);
    if (existing) {
      resolve(existing);
      return;
    }

    let observer = null;
    let timeoutId = null;

    const cleanup = () => {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    };

    // Handle abort signal
    const onAbort = () => {
      cleanup();
      reject(new DOMException('Aborted', 'AbortError'));
    };

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    // Set timeout
    timeoutId = setTimeout(() => {
      cleanup();
      if (signal) {
        signal.removeEventListener('abort', onAbort);
      }
      reject(new Error(`Timeout waiting for element: ${selector}`));
    }, timeout);

    // Observe DOM for the element
    observer = new MutationObserver(() => {
      const element = document.querySelector(selector);
      if (element) {
        cleanup();
        if (signal) {
          signal.removeEventListener('abort', onAbort);
        }
        resolve(element);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  });
}

/**
 * Wait for PR page DOM to be ready
 * Detects when essential PR page elements are present
 * @param {AbortSignal} signal - AbortSignal for cancellation
 * @returns {Promise<void>}
 */
export async function waitForPRPageReady(signal) {
  // Selectors for PR/Issue page elements that indicate the page is ready
  const prPageSelectors = [
    // 新しいGitHub UI (React)
    '#issue-timeline',                   // Issue timeline container
    '[data-testid="issue-timeline-container"]',
    '.markdown-title',                   // Issue/PR title
    '[data-testid="issue-title"]',
    // 従来のUI
    '.tabnav-tabs',                      // Tab navigation
    '#conversation-tab-header',          // Conversation tab
    '.pull-request-tab-content',         // PR content area
    '.js-issues-results',                // Issue/PR list
    '#partial-discussion-header',        // Discussion header
    '.js-issue-body',                    // Issue body
    '#discussion_bucket',                // Discussion container
  ];

  const timeout = 10000;
  const startTime = Date.now();

  // Poll for any of the selectors to match
  while (Date.now() - startTime < timeout) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    for (const selector of prPageSelectors) {
      const element = document.querySelector(selector);
      if (element) {
        // Additional wait for DOM to stabilize
        await delay(50, signal);
        return;
      }
    }

    await delay(100, signal);
  }

  // Timeout reached, but don't throw - allow initialization to proceed
  // The page might have a different structure we don't recognize
}

/**
 * Delay utility with abort support
 * @param {number} ms - Milliseconds to wait
 * @param {AbortSignal} signal - AbortSignal for cancellation
 * @returns {Promise<void>}
 */
function delay(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    const timeoutId = setTimeout(resolve, ms);

    if (signal) {
      const onAbort = () => {
        clearTimeout(timeoutId);
        reject(new DOMException('Aborted', 'AbortError'));
      };
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}
