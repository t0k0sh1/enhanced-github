// Description Panel feature
// Shows PR description in a floating panel accessible from the Conversation tab

import { ELEMENT_IDS, CSS_CLASSES } from '../../shared/constants.js';
import { ICON_PATHS } from '../../shared/icons.js';
import { parseGitHubUrl } from '../../shared/url-parser.js';
import { htmlToMarkdown } from '../../shared/html-to-markdown.js';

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

async function fetchPRDescriptionFromPage(owner, repo, pullNumber) {
  const conversationUrl = `https://github.com/${owner}/${repo}/pull/${pullNumber}`;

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

  const title = document.createElement('span');
  title.className = CSS_CLASSES.FLOATING_TITLE;
  title.textContent = 'PR Description';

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

function renderDescriptionButton(prBody) {
  removeDescriptionButton();
  currentPRBody = prBody;

  if (document.getElementById(ELEMENT_IDS.DESCRIPTION_BTN)) {
    return;
  }

  let conversationTab = document.querySelector('#conversation-tab-header');
  if (!conversationTab) {
    conversationTab = document.querySelector('a[href$="/conversation"]');
  }
  if (!conversationTab) {
    const tabs = document.querySelectorAll('.tabnav-tab');
    for (const tab of tabs) {
      if (tab.textContent.includes('Conversation')) {
        conversationTab = tab;
        break;
      }
    }
  }

  if (!conversationTab) {
    return;
  }

  const btn = document.createElement('span');
  btn.id = ELEMENT_IDS.DESCRIPTION_BTN;
  btn.className = CSS_CLASSES.CHEVRON_BTN;
  btn.title = 'Show PR Description';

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

  conversationTab.appendChild(btn);
}

async function renderDescriptionPanel(retryCount = 0) {
  const MAX_RETRIES = 5;
  const RETRY_DELAY = 300;

  const urlInfo = parseGitHubUrl(window.location.href);
  if (!urlInfo || urlInfo.type !== 'pr-detail') {
    return;
  }

  let description = extractPRDescriptionFromDOM();

  if (description) {
    renderDescriptionButton(description);
    return;
  }

  if (retryCount === 0) {
    description = await fetchPRDescriptionFromPage(urlInfo.owner, urlInfo.repo, urlInfo.pullNumber);

    if (description) {
      renderDescriptionButton(description);
      return;
    }
  }

  if (retryCount < MAX_RETRIES) {
    setTimeout(() => renderDescriptionPanel(retryCount + 1), RETRY_DELAY);
  }
}

export function init() {
  renderDescriptionPanel();
}

export function cleanup() {
  removeDescriptionButton();
  removeFloatingBox();
  currentPRBody = null;
}

export function isEnabled(settings) {
  return settings?.ui?.showDescriptionPanel === true;
}
