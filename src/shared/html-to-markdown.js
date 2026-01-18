// HTML to Markdown conversion utility

const SKIP_CLASSES = [
  'dropdown', 'select-menu', 'btn', 'Button',
  'js-resolve', 'js-minimize', 'js-hide',
  'minimized-comment', 'comment-minimized',
  'flash', 'flash-warn', 'flash-error',
  'sr-only', 'visually-hidden',
  'suggester', 'suggestion-header',
  'review-comment-suggestion-button',
];

function shouldSkipElement(node) {
  if (node.nodeType !== Node.ELEMENT_NODE) return false;

  if (node.hidden || node.style?.display === 'none') return true;

  const classList = Array.from(node.classList || []);
  for (const cls of classList) {
    for (const skip of SKIP_CLASSES) {
      if (cls.includes(skip)) return true;
    }
  }

  const tagName = node.tagName.toLowerCase();
  if (['button', 'form', 'details', 'summary', 'select', 'option'].includes(tagName)) {
    return true;
  }

  if (node.getAttribute('aria-hidden') === 'true') return true;

  return false;
}

function processSuggestedChange(node) {
  const lines = [];
  lines.push('\n**Suggested change:**\n');

  const deletions = [];
  const additions = [];

  const diffRows = node.querySelectorAll('tr');
  diffRows.forEach((row) => {
    const codeCell = row.querySelector('.blob-code-inner, .blob-code');
    if (!codeCell) return;

    const code = codeCell.textContent || '';

    if (row.classList?.contains('blob-code-deletion') ||
        row.querySelector('.blob-code-deletion')) {
      deletions.push(code);
    } else if (row.classList?.contains('blob-code-addition') ||
               row.querySelector('.blob-code-addition')) {
      additions.push(code);
    }
  });

  if (deletions.length > 0 || additions.length > 0) {
    lines.push('```diff');
    deletions.forEach((line) => lines.push(`- ${line}`));
    additions.forEach((line) => lines.push(`+ ${line}`));
    lines.push('```');
  }

  return lines.join('\n') + '\n';
}

function processNode(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }

  if (shouldSkipElement(node)) {
    return '';
  }

  const tagName = node.tagName.toLowerCase();

  if (node.classList?.contains('js-suggested-changes-blob') ||
      node.classList?.contains('suggested-changes-blob')) {
    return processSuggestedChange(node);
  }

  const children = Array.from(node.childNodes);
  const childContent = children.map(processNode).join('');

  switch (tagName) {
    case 'pre': {
      const codeEl = node.querySelector('code');
      if (codeEl) {
        const classList = Array.from(codeEl.classList);
        let lang = '';
        for (const cls of classList) {
          if (cls.startsWith('language-')) {
            lang = cls.replace('language-', '');
            break;
          }
          if (cls.startsWith('highlight-source-')) {
            lang = cls.replace('highlight-source-', '');
            break;
          }
        }
        const code = codeEl.textContent;
        return `\n\`\`\`${lang}\n${code}\n\`\`\`\n`;
      }
      return `\n\`\`\`\n${node.textContent}\n\`\`\`\n`;
    }

    case 'code': {
      if (node.parentElement?.tagName.toLowerCase() === 'pre') {
        return node.textContent;
      }
      return `\`${node.textContent}\``;
    }

    case 'strong':
    case 'b':
      return `**${childContent}**`;

    case 'em':
    case 'i':
      return `*${childContent}*`;

    case 'del':
    case 's':
      return `~~${childContent}~~`;

    case 'a': {
      const href = node.getAttribute('href') || '';
      const text = childContent.trim();
      if (!text) return '';
      const fullUrl = href.startsWith('/') ? `https://github.com${href}` : href;
      return `[${text}](${fullUrl})`;
    }

    case 'img': {
      const alt = node.getAttribute('alt') || '';
      const src = node.getAttribute('src') || '';
      return `![${alt}](${src})`;
    }

    case 'h1': return `\n# ${childContent}\n`;
    case 'h2': return `\n## ${childContent}\n`;
    case 'h3': return `\n### ${childContent}\n`;
    case 'h4': return `\n#### ${childContent}\n`;
    case 'h5': return `\n##### ${childContent}\n`;
    case 'h6': return `\n###### ${childContent}\n`;

    case 'p':
      return `\n${childContent}\n`;

    case 'br':
      return '\n';

    case 'blockquote': {
      const lines = childContent.trim().split('\n').filter((l) => l.trim());
      if (lines.length === 0) return '';
      return '\n' + lines.map((line) => `> ${line}`).join('\n') + '\n';
    }

    case 'ul': {
      const items = Array.from(node.children)
        .filter((child) => child.tagName?.toLowerCase() === 'li')
        .map((li) => `- ${processNode(li).trim()}`)
        .filter((item) => item !== '- ');
      if (items.length === 0) return '';
      return '\n' + items.join('\n') + '\n';
    }

    case 'ol': {
      const items = Array.from(node.children)
        .filter((child) => child.tagName?.toLowerCase() === 'li')
        .map((li, index) => `${index + 1}. ${processNode(li).trim()}`)
        .filter((item) => !item.match(/^\d+\.\s*$/));
      if (items.length === 0) return '';
      return '\n' + items.join('\n') + '\n';
    }

    case 'li':
      return childContent;

    case 'input': {
      if (node.getAttribute('type') === 'checkbox') {
        return node.checked ? '[x] ' : '[ ] ';
      }
      return '';
    }

    case 'hr':
      return '\n---\n';

    case 'table': {
      if (node.classList?.contains('diff-table') ||
          node.closest('.js-suggested-changes-blob')) {
        return '';
      }

      const rows = [];
      const thead = node.querySelector('thead');
      const tbody = node.querySelector('tbody') || node;

      if (thead) {
        const headerCells = Array.from(thead.querySelectorAll('th, td'))
          .map((cell) => processNode(cell).trim());
        if (headerCells.length > 0) {
          rows.push('| ' + headerCells.join(' | ') + ' |');
          rows.push('| ' + headerCells.map(() => '---').join(' | ') + ' |');
        }
      }

      const bodyRows = Array.from(tbody.querySelectorAll('tr'));
      bodyRows.forEach((tr) => {
        const cells = Array.from(tr.querySelectorAll('td, th'))
          .map((cell) => processNode(cell).trim());
        if (cells.length > 0 && cells.some((c) => c)) {
          rows.push('| ' + cells.join(' | ') + ' |');
        }
      });

      if (rows.length === 0) return '';
      return '\n' + rows.join('\n') + '\n';
    }

    case 'tbody':
    case 'thead':
    case 'tr':
    case 'td':
    case 'th':
      return childContent;

    case 'div':
    case 'span':
    case 'section':
    case 'article':
      return childContent;

    default:
      return childContent;
  }
}

export function htmlToMarkdown(element) {
  if (!element) return '';

  const result = processNode(element);

  return result
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\s+|\s+$/g, '')
    .trim();
}
