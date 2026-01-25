// Copy Reviews feature
// Adds copy buttons to review comments that copy content as Markdown

import { CSS_CLASSES } from '../../shared/constants.js';
import { createIcon } from '../../shared/icons.js';
import { parseGitHubUrl } from '../../shared/url-parser.js';
import { htmlToMarkdown } from '../../shared/html-to-markdown.js';
import { waitForElement } from '../../shared/dom-ready.js';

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

function injectCopyButtonsToComments() {
  const urlInfo = parseGitHubUrl(window.location.href);
  if (!urlInfo || !['pr-detail', 'issue-detail'].includes(urlInfo.type)) {
    return false;
  }

  let foundAny = false;

  // 新しいGitHub UI (React): [data-wrapper-timeline-id] でコメントを取得
  const newUIComments = document.querySelectorAll('[data-wrapper-timeline-id]');
  newUIComments.forEach((commentEl) => {
    if (commentEl.querySelector(`.${CSS_CLASSES.COPY_BTN}`)) {
      foundAny = true;
      return;
    }

    // ヘッダー部分を探す
    const header = commentEl.querySelector('[data-testid="comment-header"]');
    if (header) {
      // メニューボタンの前に配置
      const menuBtn = header.querySelector('[data-testid="comment-header-hamburger"]');
      if (menuBtn?.parentElement) {
        const btn = createInlineCopyButton(commentEl);
        btn.style.marginRight = '4px';
        menuBtn.parentElement.insertBefore(btn, menuBtn);
        foundAny = true;
        return;
      }
      // フォールバック: ヘッダーの末尾に追加
      const btn = createInlineCopyButton(commentEl);
      btn.style.marginLeft = '8px';
      header.appendChild(btn);
      foundAny = true;
    }
  });

  if (foundAny) return true;

  // 従来のGitHub UI（フォールバック）
  const commentSelectors = [
    '.review-comment',
    '.timeline-comment',
    '.js-comment',
    '.discussion-timeline-item .comment',
  ];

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

  return foundAny;
}

function removeInlineCopyButtons() {
  document.querySelectorAll(`.${CSS_CLASSES.COPY_BTN}`).forEach((btn) => btn.remove());
}

function setupCommentObserver() {
  if (commentObserver) {
    commentObserver.disconnect();
  }

  const urlInfo = parseGitHubUrl(window.location.href);
  if (!urlInfo || !['pr-detail', 'issue-detail'].includes(urlInfo.type)) {
    return;
  }

  commentObserver = new MutationObserver((mutations) => {
    let hasNewComments = false;

    for (const mutation of mutations) {
      if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            // 新しいUI: [data-wrapper-timeline-id]
            if (node.hasAttribute?.('data-wrapper-timeline-id') ||
                node.querySelector?.('[data-wrapper-timeline-id]') ||
                // 従来のUI
                node.classList?.contains('review-comment') ||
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

export async function init(signal) {
  const urlInfo = parseGitHubUrl(window.location.href);
  if (!urlInfo || !['pr-detail', 'issue-detail'].includes(urlInfo.type)) {
    return;
  }

  // Check abort before starting
  if (signal?.aborted) {
    return;
  }

  // Wait for page content to be ready first (timeline container)
  // This ensures the page has finished its SPA transition
  try {
    // 新しいUI + 従来のUI両方のセレクタ
    await waitForElement('#issue-timeline, [data-testid="issue-timeline-container"], .js-discussion, #discussion_bucket, .pull-discussion-timeline', {
      timeout: 5000,
      signal,
    });

    if (signal?.aborted) return;

    // Then wait for comments to appear (shorter timeout - might not have comments)
    // 新しいUI: [data-wrapper-timeline-id], 従来: .review-comment, .timeline-comment
    await waitForElement('[data-wrapper-timeline-id], .review-comment, .timeline-comment, .js-comment', {
      timeout: 3000,
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      return;
    }
    // Timeout - proceed anyway, observer will catch later additions
  }

  if (signal?.aborted) {
    return;
  }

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
