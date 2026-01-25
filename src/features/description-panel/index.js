// Description Panel feature
// Shows PR description in a floating panel accessible from the Conversation tab

import { ELEMENT_IDS, CSS_CLASSES } from '../../shared/constants.js';
import { ICON_PATHS } from '../../shared/icons.js';
import { parseGitHubUrl } from '../../shared/url-parser.js';
import { htmlToMarkdown } from '../../shared/html-to-markdown.js';
import { waitForElement } from '../../shared/dom-ready.js';

let currentPRBody = null;

function removeDescriptionButton() {
  const existing = document.getElementById(ELEMENT_IDS.DESCRIPTION_BTN);
  if (existing) {
    existing.remove();
  }
}

function removeFloatingBox() {
  const existing = document.getElementById(ELEMENT_IDS.FLOATING_BOX);
  if (existing) {
    existing.remove();
  }
}

function isPlaceholderText(text) {
  if (!text) return true;
  const trimmed = text.trim().toLowerCase();

  const exactPlaceholders = [
    'nothing to preview',
    'no description provided',
    'no description provided.',
    'leave a comment',
    'write',
    '',
  ];

  if (exactPlaceholders.includes(trimmed)) {
    return true;
  }

  if (trimmed.includes('nothing to preview')) {
    return true;
  }

  return false;
}

function extractPRDescriptionFromDOM() {
  const selectors = [
    '.js-quote-selection-container .comment-body',
    '.js-issue-body .comment-body',
    '.timeline-comment.comment .comment-body',
    '#discussion_bucket .comment-body',
    '.markdown-body.comment-body',
    '[data-testid="issue-body"] .markdown-body',
    '.edit-comment-hide .markdown-body',
  ];

  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element) {
      const text = element.textContent?.trim();
      if (text && text.length > 0) {
        const markdown = htmlToMarkdown(element);
        if (markdown && markdown.trim() && !isPlaceholderText(markdown)) {
          return markdown;
        }
      }
    }
  }

  const firstComment = document.querySelector('.timeline-comment');
  if (firstComment) {
    const body = firstComment.querySelector('.comment-body, .markdown-body');
    if (body && body.textContent?.trim()) {
      const markdown = htmlToMarkdown(body);
      if (markdown && !isPlaceholderText(markdown)) {
        return markdown;
      }
    }
  }

  return null;
}

async function fetchDescriptionFromPage(owner, repo, number, pageType) {
  const pathSegment = pageType === 'issue-detail' ? 'issues' : 'pull';
  const conversationUrl = `https://github.com/${owner}/${repo}/${pathSegment}/${number}`;

  try {
    const response = await fetch(conversationUrl, {
      credentials: 'same-origin',
      headers: {
        'Accept': 'text/html',
      },
    });

    if (!response.ok) {
      return null;
    }

    const html = await response.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    const selectors = [
      '.js-quote-selection-container .comment-body',
      '.js-issue-body .comment-body',
      '.timeline-comment.comment .comment-body',
      '#discussion_bucket .comment-body',
      '.markdown-body.comment-body',
    ];

    for (const selector of selectors) {
      const element = doc.querySelector(selector);
      if (element) {
        const text = element.textContent?.trim();
        if (text && text.length > 0) {
          const markdown = htmlToMarkdown(element);
          if (markdown && markdown.trim() && !isPlaceholderText(markdown)) {
            return markdown;
          }
        }
      }
    }

    return null;
  } catch {
    return null;
  }
}

function renderMarkdownSafely(container, markdown) {
  const lines = markdown.split('\n');
  let currentParagraph = null;
  let inCodeBlock = false;
  let codeBlockContent = [];

  lines.forEach((line) => {
    if (line.startsWith('```')) {
      if (inCodeBlock) {
        const pre = document.createElement('pre');
        const code = document.createElement('code');
        code.textContent = codeBlockContent.join('\n');
        pre.appendChild(code);
        container.appendChild(pre);
        codeBlockContent = [];
        inCodeBlock = false;
      } else {
        if (currentParagraph) {
          container.appendChild(currentParagraph);
          currentParagraph = null;
        }
        inCodeBlock = true;
      }
      return;
    }

    if (inCodeBlock) {
      codeBlockContent.push(line);
      return;
    }

    if (line.startsWith('### ')) {
      if (currentParagraph) {
        container.appendChild(currentParagraph);
        currentParagraph = null;
      }
      const h3 = document.createElement('h3');
      h3.textContent = line.slice(4);
      container.appendChild(h3);
      return;
    }
    if (line.startsWith('## ')) {
      if (currentParagraph) {
        container.appendChild(currentParagraph);
        currentParagraph = null;
      }
      const h2 = document.createElement('h2');
      h2.textContent = line.slice(3);
      container.appendChild(h2);
      return;
    }
    if (line.startsWith('# ')) {
      if (currentParagraph) {
        container.appendChild(currentParagraph);
        currentParagraph = null;
      }
      const h1 = document.createElement('h1');
      h1.textContent = line.slice(2);
      container.appendChild(h1);
      return;
    }

    const listMatch = line.match(/^\s*[-*]\s+(.+)$/);
    if (listMatch) {
      if (currentParagraph) {
        container.appendChild(currentParagraph);
        currentParagraph = null;
      }
      const li = document.createElement('div');
      li.style.paddingLeft = '16px';
      li.textContent = '• ' + listMatch[1];
      container.appendChild(li);
      return;
    }

    if (line.match(/^\s*-\s*\[[ x]\]/)) {
      if (currentParagraph) {
        container.appendChild(currentParagraph);
        currentParagraph = null;
      }
      const checkbox = document.createElement('div');
      checkbox.style.paddingLeft = '16px';
      const checked = line.includes('[x]');
      checkbox.textContent = (checked ? '☑ ' : '☐ ') + line.replace(/^\s*-\s*\[[ x]\]\s*/, '');
      container.appendChild(checkbox);
      return;
    }

    if (line.trim() === '') {
      if (currentParagraph) {
        container.appendChild(currentParagraph);
        currentParagraph = null;
      }
      return;
    }

    if (!currentParagraph) {
      currentParagraph = document.createElement('p');
    } else {
      currentParagraph.appendChild(document.createElement('br'));
    }
    currentParagraph.appendChild(document.createTextNode(line));
  });

  if (currentParagraph) {
    container.appendChild(currentParagraph);
  }
}

function makeDraggable(element, handle) {
  let isDragging = false;
  let offsetX = 0;
  let offsetY = 0;

  handle.addEventListener('mousedown', (e) => {
    isDragging = true;
    offsetX = e.clientX - element.getBoundingClientRect().left;
    offsetY = e.clientY - element.getBoundingClientRect().top;
    element.style.transition = 'none';
  });

  document.addEventListener('mousemove', (e) => {
    if (!isDragging) return;

    const x = e.clientX - offsetX;
    const y = e.clientY - offsetY;

    const maxX = window.innerWidth - element.offsetWidth;
    const maxY = window.innerHeight - element.offsetHeight;

    element.style.left = Math.max(0, Math.min(x, maxX)) + 'px';
    element.style.top = Math.max(0, Math.min(y, maxY)) + 'px';
    element.style.right = 'auto';
  });

  document.addEventListener('mouseup', () => {
    isDragging = false;
    element.style.transition = '';
  });
}

function toggleFloatingBox(btnElement) {
  const existing = document.getElementById(ELEMENT_IDS.FLOATING_BOX);
  const btn = btnElement || document.getElementById(ELEMENT_IDS.DESCRIPTION_BTN);

  if (existing) {
    existing.remove();
    if (btn) btn.classList.remove('active');
  } else {
    createFloatingBox(currentPRBody, btn);
    if (btn) btn.classList.add('active');
  }
}

function createFloatingBox(prBody, btnElement) {
  removeFloatingBox();

  const box = document.createElement('div');
  box.id = ELEMENT_IDS.FLOATING_BOX;
  box.className = CSS_CLASSES.FLOATING_DESCRIPTION;

  if (btnElement) {
    const rect = btnElement.getBoundingClientRect();
    box.style.top = (rect.bottom + 8) + 'px';
    box.style.left = Math.max(16, rect.left - 200) + 'px';
    box.style.right = 'auto';
  }

  const header = document.createElement('div');
  header.className = CSS_CLASSES.FLOATING_HEADER;

  const urlInfo = parseGitHubUrl(window.location.href);
  const isIssue = urlInfo?.type === 'issue-detail';

  const title = document.createElement('span');
  title.className = CSS_CLASSES.FLOATING_TITLE;
  title.textContent = isIssue ? 'Issue Description' : 'PR Description';

  const closeBtn = document.createElement('button');
  closeBtn.className = CSS_CLASSES.FLOATING_CLOSE;
  const closeSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  closeSvg.setAttribute('viewBox', '0 0 16 16');
  closeSvg.setAttribute('width', '16');
  closeSvg.setAttribute('height', '16');
  const closePath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  closePath.setAttribute('fill', 'currentColor');
  closePath.setAttribute('d', ICON_PATHS.x);
  closeSvg.appendChild(closePath);
  closeBtn.appendChild(closeSvg);
  closeBtn.addEventListener('click', () => {
    toggleFloatingBox();
  });

  header.appendChild(title);
  header.appendChild(closeBtn);

  const content = document.createElement('div');
  content.className = CSS_CLASSES.FLOATING_CONTENT;

  if (prBody && prBody.trim()) {
    renderMarkdownSafely(content, prBody);
  } else {
    content.textContent = 'No description provided.';
  }

  box.appendChild(header);
  box.appendChild(content);

  makeDraggable(box, header);

  document.body.appendChild(box);
}

function findButtonAnchor() {
  const urlInfo = parseGitHubUrl(window.location.href);
  const isIssue = urlInfo?.type === 'issue-detail';

  if (isIssue) {
    // Issueページ: タイトル横に配置
    // 新しいGitHub UI: .markdown-title または [data-testid="issue-title"]
    const markdownTitle = document.querySelector('.markdown-title, [data-testid="issue-title"]');
    if (markdownTitle?.parentElement) return { element: markdownTitle.parentElement, append: true };

    // h1 bdi（タイトル要素）
    const h1Bdi = document.querySelector('h1 bdi');
    if (h1Bdi?.parentElement) return { element: h1Bdi.parentElement, append: true };

    // フォールバック: 古いセレクタ
    const issueHeader = document.querySelector('.gh-header-title');
    if (issueHeader) return { element: issueHeader, append: true };

    const issueTitle = document.querySelector('.js-issue-title');
    if (issueTitle?.parentElement) return { element: issueTitle.parentElement, append: true };

    return null;
  }

  // PRページ: Conversationタブに配置
  let conversationTab = document.querySelector('#conversation-tab-header');
  if (conversationTab) return { element: conversationTab, append: true };

  conversationTab = document.querySelector('a[href$="/conversation"]');
  if (conversationTab) return { element: conversationTab, append: true };

  const tabs = document.querySelectorAll('.tabnav-tab');
  for (const tab of tabs) {
    if (tab.textContent.includes('Conversation')) {
      return { element: tab, append: true };
    }
  }

  return null;
}

function renderDescriptionButton(prBody) {
  removeDescriptionButton();
  currentPRBody = prBody;

  if (document.getElementById(ELEMENT_IDS.DESCRIPTION_BTN)) {
    return;
  }

  const anchor = findButtonAnchor();
  if (!anchor) {
    return;
  }

  const urlInfo = parseGitHubUrl(window.location.href);
  const isIssue = urlInfo?.type === 'issue-detail';

  const btn = document.createElement('span');
  btn.id = ELEMENT_IDS.DESCRIPTION_BTN;
  btn.className = CSS_CLASSES.CHEVRON_BTN;
  btn.title = isIssue ? 'Show Issue Description' : 'Show PR Description';

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '12');
  svg.setAttribute('height', '12');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('fill', 'currentColor');
  path.setAttribute('d', ICON_PATHS.chevronDown);
  svg.appendChild(path);
  btn.appendChild(svg);

  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleFloatingBox(btn);
  });

  anchor.element.appendChild(btn);
}

async function renderDescriptionPanel(signal) {
  const urlInfo = parseGitHubUrl(window.location.href);
  if (!urlInfo || !['pr-detail', 'issue-detail'].includes(urlInfo.type)) {
    return;
  }

  // Check abort before starting
  if (signal?.aborted) {
    return;
  }

  // Wait for PR content to be ready - need both the tab and the description body
  // These selectors indicate the PR page content is fully loaded
  const prContentSelectors = [
    '.js-quote-selection-container .comment-body',
    '.js-issue-body .comment-body',
    '.timeline-comment.comment .comment-body',
    '#discussion_bucket .comment-body',
    '.markdown-body.comment-body',
  ].join(', ');

  // Selectors for page ready detection
  const isIssue = urlInfo.type === 'issue-detail';
  const pageReadySelectors = isIssue
    ? '.markdown-title, [data-testid="issue-title"], h1 bdi, .gh-header-title, .js-issue-title'
    : '#conversation-tab-header, a[href$="/conversation"], .tabnav-tab';

  try {
    // First wait for the page header/tab to be ready
    await waitForElement(pageReadySelectors, {
      timeout: 5000,
      signal,
    });

    if (signal?.aborted) return;

    // Then wait for PR body content (with shorter timeout - might not exist)
    await waitForElement(prContentSelectors, {
      timeout: 3000,
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      return;
    }
    // Timeout - continue anyway, will try fetch fallback
  }

  if (signal?.aborted) {
    return;
  }

  // Try to extract description from DOM first
  let description = extractPRDescriptionFromDOM();

  if (description) {
    renderDescriptionButton(description);
    return;
  }

  // Fallback: fetch from page
  const number = urlInfo.type === 'issue-detail' ? urlInfo.issueNumber : urlInfo.pullNumber;
  description = await fetchDescriptionFromPage(urlInfo.owner, urlInfo.repo, number, urlInfo.type);

  if (signal?.aborted) {
    return;
  }

  if (description) {
    renderDescriptionButton(description);
  }
}

export async function init(signal) {
  await renderDescriptionPanel(signal);
}

export function cleanup() {
  removeDescriptionButton();
  removeFloatingBox();
  currentPRBody = null;
}

export function isEnabled(settings) {
  return settings?.ui?.showDescriptionPanel === true;
}
