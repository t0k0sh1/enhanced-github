// Copy Reviews feature
// Adds copy buttons to review comments that copy content as Markdown

import { CSS_CLASSES } from '../../shared/constants.js';
import { createIcon } from '../../shared/icons.js';
import { parseGitHubUrl } from '../../shared/url-parser.js';
import { htmlToMarkdown } from '../../shared/html-to-markdown.js';

let commentObserver = null;

function extractCommentData(commentEl) {
  const authorEl = commentEl.querySelector('.author, .timeline-comment-header-text .author, a.author');
  const author = authorEl?.textContent?.trim() || 'Unknown';

  const timeEl = commentEl.querySelector('relative-time, time');
  const timestamp = timeEl?.getAttribute('datetime') || '';

  const bodyEl = commentEl.querySelector('.comment-body, .edit-comment-hide, .js-comment-body');
  const body = bodyEl ? htmlToMarkdown(bodyEl) : '';

  const pathEl = commentEl.closest('[data-path]') || commentEl.closest('.file');
  const path = pathEl?.getAttribute('data-path') || pathEl?.querySelector('.file-info a')?.textContent?.trim() || '';

  const lineEl = commentEl.closest('[data-line]');
  const line = lineEl?.getAttribute('data-line') || '';

  const linkEl = commentEl.querySelector('a.timestamp, a[href*="#discussion"], a[href*="#pullrequestreview"]');
  const url = linkEl?.href || window.location.href;

  return { author, timestamp, body, path, line, url };
}

function formatSingleCommentAsMarkdown(data) {
  return data.body;
}

function showInlineCopyFeedback(btn, success) {
  if (!btn) return;

  const originalTitle = btn.title;

  if (success) {
    btn.title = 'Copied!';
    btn.classList.add(CSS_CLASSES.STATUS_SUCCESS);
  } else {
    btn.title = 'Failed';
    btn.classList.add(CSS_CLASSES.STATUS_ERROR);
  }

  setTimeout(() => {
    btn.title = originalTitle;
    btn.classList.remove(CSS_CLASSES.STATUS_SUCCESS, CSS_CLASSES.STATUS_ERROR);
  }, 1500);
}

async function copyCommentToClipboard(commentEl, btn) {
  try {
    const data = extractCommentData(commentEl);
    const markdown = formatSingleCommentAsMarkdown(data);
    await navigator.clipboard.writeText(markdown);

    showInlineCopyFeedback(btn, true);
  } catch {
    showInlineCopyFeedback(btn, false);
  }
}

function createInlineCopyButton(commentEl) {
  const btn = document.createElement('button');
  btn.className = CSS_CLASSES.COPY_BTN;
  btn.title = 'Copy as Markdown';
  btn.type = 'button';

  btn.appendChild(createIcon('copy', 14));

  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    copyCommentToClipboard(commentEl, btn);
  });

  return btn;
}

function injectCopyButtonsToComments(retryCount = 0) {
  const MAX_RETRIES = 10;
  const RETRY_DELAY = 500;

  const urlInfo = parseGitHubUrl(window.location.href);
  if (!urlInfo || urlInfo.type !== 'pr-detail') {
    return;
  }

  const commentSelectors = [
    '.review-comment',
    '.timeline-comment',
    '.js-comment',
    '.discussion-timeline-item .comment',
  ];

  let foundAny = false;

  commentSelectors.forEach((selector) => {
    const comments = document.querySelectorAll(selector);
    comments.forEach((commentEl) => {
      if (commentEl.querySelector(`.${CSS_CLASSES.COPY_BTN}`)) {
        foundAny = true;
        return;
      }

      const headerActions = commentEl.querySelector('.timeline-comment-actions, .comment-actions, .review-comment-header .d-flex');
      if (headerActions) {
        const btn = createInlineCopyButton(commentEl);
        headerActions.insertBefore(btn, headerActions.firstChild);
        foundAny = true;
        return;
      }

      const header = commentEl.querySelector('.timeline-comment-header, .comment-header, .review-comment-header');
      if (header) {
        const btn = createInlineCopyButton(commentEl);
        btn.style.marginLeft = '8px';
        header.appendChild(btn);
        foundAny = true;
      }
    });
  });

  if (!foundAny && retryCount < MAX_RETRIES) {
    setTimeout(() => injectCopyButtonsToComments(retryCount + 1), RETRY_DELAY);
  }
}

function removeInlineCopyButtons() {
  document.querySelectorAll(`.${CSS_CLASSES.COPY_BTN}`).forEach((btn) => btn.remove());
}

function setupCommentObserver() {
  if (commentObserver) {
    commentObserver.disconnect();
  }

  const urlInfo = parseGitHubUrl(window.location.href);
  if (!urlInfo || urlInfo.type !== 'pr-detail') {
    return;
  }

  commentObserver = new MutationObserver((mutations) => {
    let hasNewComments = false;

    for (const mutation of mutations) {
      if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            if (node.classList?.contains('review-comment') ||
                node.classList?.contains('timeline-comment') ||
                node.querySelector?.('.review-comment, .timeline-comment')) {
              hasNewComments = true;
              break;
            }
          }
        }
      }
      if (hasNewComments) break;
    }

    if (hasNewComments) {
      clearTimeout(commentObserver._debounceTimer);
      commentObserver._debounceTimer = setTimeout(() => {
        injectCopyButtonsToComments();
      }, 200);
    }
  });

  commentObserver.observe(document.body, {
    childList: true,
    subtree: true,
  });
}

export function init() {
  injectCopyButtonsToComments();
  setupCommentObserver();
}

export function cleanup() {
  removeInlineCopyButtons();
  if (commentObserver) {
    if (commentObserver._debounceTimer) {
      clearTimeout(commentObserver._debounceTimer);
    }
    commentObserver.disconnect();
    commentObserver = null;
  }
}

export function isEnabled(settings) {
  return settings?.ui?.showCopyReviews === true;
}
