// List Indent feature
// Enables TAB/Shift+TAB indentation for bullet list lines in comment textareas

const TEXTAREA_SELECTOR = 'textarea.js-comment-field';
const INDENT = '  '; // 2 spaces

// Regex patterns for bullet/list lines
// Matches:
//   - item     (hyphen + space + content)
//   * item     (asterisk + space + content)
//   + item     (plus + space + content)
//   - [ ] task (checkbox unchecked)
//   - [x] task (checkbox checked)
//   1. item    (number + dot + space + content)
//   > quote    (blockquote)
// Does NOT match:
//   -item      (no space after marker)
//   1.item     (no space after dot)
const BULLET_PATTERN = /^(\s*)([-*+] \[[ x]\] |[-*+] |\d+\. |> )/;
const NUMBERED_PATTERN = /^(\s*)(\d+)\. /;

/**
 * Check if a line is a bullet/list line
 * @param {string} line
 * @returns {boolean}
 */
function isBulletLine(line) {
  return BULLET_PATTERN.test(line);
}

/**
 * Check if a line is a numbered list line and extract info
 * @param {string} line
 * @returns {{ isNumbered: boolean, indent: string, number: number, indentLevel: number } | null}
 */
function getNumberedListInfo(line) {
  const match = line.match(NUMBERED_PATTERN);
  if (match) {
    return {
      isNumbered: true,
      indent: match[1],
      indentLevel: match[1].length,
      number: parseInt(match[2], 10),
    };
  }
  return null;
}

/**
 * Get the indent level (number of leading spaces)
 * @param {string} line
 * @returns {number}
 */
function getIndentLevel(line) {
  const match = line.match(/^(\s*)/);
  return match ? match[1].length : 0;
}

/**
 * Find the last numbered item at the target indent level before the given line index
 * @param {string[]} allLines - All lines in the textarea
 * @param {number} targetLineIndex - Index of the line we're processing (in allLines)
 * @param {number} targetIndent - The target indent level to look for
 * @returns {number} - The last number found, or 0 if none
 */
function findLastNumberAtIndent(allLines, targetLineIndex, targetIndent) {
  let lastNumber = 0;

  for (let i = targetLineIndex - 1; i >= 0; i--) {
    const line = allLines[i];
    const indent = getIndentLevel(line);

    // If we hit a line with less indent, stop searching
    if (indent < targetIndent) {
      break;
    }

    // If same indent level, check if it's a numbered item
    if (indent === targetIndent) {
      const info = getNumberedListInfo(line);
      if (info) {
        lastNumber = info.number;
        break;
      }
    }
  }

  return lastNumber;
}

/**
 * Renumber all numbered list items at a specific indent level starting from a given index
 * @param {string[]} lines - All lines
 * @param {number} startIndex - Index to start renumbering from
 * @param {number} targetIndent - The indent level to renumber
 * @param {number} startNumber - The starting number
 * @returns {string[]} - Modified lines array
 */
function renumberListAtIndent(lines, startIndex, targetIndent, startNumber) {
  const result = [...lines];
  let currentNumber = startNumber;

  for (let i = startIndex; i < result.length; i++) {
    const line = result[i];
    const indent = getIndentLevel(line);

    // If we hit a line with less indent, stop
    if (indent < targetIndent) {
      break;
    }

    // If same indent level and is numbered, renumber it
    if (indent === targetIndent) {
      const info = getNumberedListInfo(line);
      if (info) {
        result[i] = line.replace(NUMBERED_PATTERN, `$1${currentNumber}. `);
        currentNumber++;
      }
    }
    // Lines with more indent are children, skip them but continue
  }

  return result;
}

/**
 * Get lines info for the selection
 * @param {HTMLTextAreaElement} textarea
 * @returns {Object}
 */
function getLinesInSelection(textarea) {
  const value = textarea.value;
  const selStart = textarea.selectionStart;
  const selEnd = textarea.selectionEnd;

  // Find the start of the first line
  let firstLineStart = selStart;
  while (firstLineStart > 0 && value[firstLineStart - 1] !== '\n') {
    firstLineStart--;
  }

  // Find the end of the last line
  let lastLineEnd = selEnd;
  while (lastLineEnd < value.length && value[lastLineEnd] !== '\n') {
    lastLineEnd++;
  }

  // Get all lines for context
  const allLines = value.split('\n');

  // Calculate which line index the selection starts at
  let firstLineIndexInAll = 0;
  let charCount = 0;
  for (let i = 0; i < allLines.length; i++) {
    if (charCount >= firstLineStart) {
      firstLineIndexInAll = i;
      break;
    }
    charCount += allLines[i].length + 1; // +1 for newline
  }

  // Extract and split selected lines
  const text = value.substring(firstLineStart, lastLineEnd);
  const lines = text.split('\n');

  return {
    start: selStart,
    end: selEnd,
    lines,
    firstLineStart,
    lastLineEnd,
    allLines,
    firstLineIndexInAll,
  };
}

/**
 * Process indent for single or multiple lines
 * @param {HTMLTextAreaElement} textarea
 * @param {boolean} isUnindent
 * @returns {boolean} true if handled
 */
function processIndent(textarea, isUnindent) {
  const info = getLinesInSelection(textarea);
  const { lines, firstLineStart, start, end, allLines, firstLineIndexInAll } = info;

  // Check if any line is a bullet line
  const hasBulletLine = lines.some(line => isBulletLine(line));
  if (!hasBulletLine) {
    return false;
  }

  // Create a working copy of allLines
  let workingLines = [...allLines];
  let totalDelta = 0;
  let firstLineDelta = 0;

  // Track original indent levels for renumbering
  const originalIndentLevels = lines.map(line => getIndentLevel(line));

  // Process each selected line
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineIndexInAll = firstLineIndexInAll + i;

    if (!isBulletLine(line)) {
      continue;
    }

    const originalIndent = getIndentLevel(line);
    let newLine;

    // Apply indent change
    if (isUnindent) {
      if (line.startsWith(INDENT)) {
        newLine = line.substring(INDENT.length);
      } else if (line.startsWith(' ')) {
        newLine = line.substring(1);
      } else {
        newLine = line;
      }
    } else {
      newLine = INDENT + line;
    }

    const newIndent = getIndentLevel(newLine);

    // Adjust number for numbered lists
    const numberedInfo = getNumberedListInfo(newLine);
    if (numberedInfo) {
      let newNumber;
      if (isUnindent) {
        // Find the last number at the new (less indented) level
        newNumber = findLastNumberAtIndent(workingLines, lineIndexInAll, newIndent) + 1;
      } else {
        // Indenting: reset to 1
        newNumber = 1;
      }
      newLine = newLine.replace(NUMBERED_PATTERN, `$1${newNumber}. `);
    }

    // Update working lines
    workingLines[lineIndexInAll] = newLine;

    if (i === 0) {
      firstLineDelta = newLine.length - line.length;
    }

    // Renumber subsequent items
    if (isUnindent) {
      // When unindenting, renumber at the NEW indent level (the level we moved to)
      const numberedInfo = getNumberedListInfo(newLine);
      if (numberedInfo) {
        const currentNumber = numberedInfo.number;
        workingLines = renumberListAtIndent(workingLines, lineIndexInAll + 1, newIndent, currentNumber + 1);
      }
    } else {
      // When indenting, renumber at the ORIGINAL indent level (items left behind)
      const prevNumberAtOriginal = findLastNumberAtIndent(workingLines, lineIndexInAll, originalIndent);
      workingLines = renumberListAtIndent(workingLines, lineIndexInAll + 1, originalIndent, prevNumberAtOriginal + 1);
    }
  }

  // Calculate the new full text
  const newFullText = workingLines.join('\n');

  // Calculate cursor positions
  let newCursorStart = start + firstLineDelta;
  if (newCursorStart < firstLineStart) {
    newCursorStart = firstLineStart;
  }

  let newCursorEnd;
  if (start === end) {
    newCursorEnd = newCursorStart;
  } else {
    // For multi-line selection, calculate total delta
    const oldText = allLines.join('\n');
    const selectionEndDelta = newFullText.length - oldText.length;
    newCursorEnd = Math.min(end + selectionEndDelta, newFullText.length);
  }

  // Apply changes
  textarea.focus();
  textarea.select();

  if (document.execCommand('insertText', false, newFullText)) {
    textarea.setSelectionRange(newCursorStart, newCursorEnd);
  } else {
    textarea.value = newFullText;
    textarea.setSelectionRange(newCursorStart, newCursorEnd);
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  }

  return true;
}

/**
 * Move focus to the next/previous focusable element
 * @param {HTMLElement} current
 * @param {boolean} reverse - true for Shift+TAB (previous element)
 */
function moveFocus(current, reverse) {
  const focusableSelectors = [
    'a[href]',
    'button:not([disabled])',
    'textarea:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(',');

  const focusable = Array.from(document.querySelectorAll(focusableSelectors))
    .filter(el => el.offsetParent !== null);

  const currentIndex = focusable.indexOf(current);
  if (currentIndex === -1) return;

  let nextIndex;
  if (reverse) {
    nextIndex = currentIndex > 0 ? currentIndex - 1 : focusable.length - 1;
  } else {
    nextIndex = currentIndex < focusable.length - 1 ? currentIndex + 1 : 0;
  }

  focusable[nextIndex]?.focus();
}

/**
 * Handle keydown event
 * @param {KeyboardEvent} event
 */
function handleKeyDown(event) {
  if (event.key !== 'Tab') {
    return;
  }

  const textarea = event.target;

  if (!textarea.matches || !textarea.matches(TEXTAREA_SELECTOR)) {
    return;
  }

  const handled = processIndent(textarea, event.shiftKey);

  if (handled) {
    event.preventDefault();
    event.stopPropagation();
  } else {
    event.preventDefault();
    event.stopPropagation();
    moveFocus(textarea, event.shiftKey);
  }
}

export function init() {
  document.addEventListener('keydown', handleKeyDown, true);
  window._enhancedGithubListIndentHandler = handleKeyDown;
}

export function cleanup() {
  if (window._enhancedGithubListIndentHandler) {
    document.removeEventListener('keydown', window._enhancedGithubListIndentHandler, true);
    delete window._enhancedGithubListIndentHandler;
  }
}

export function isEnabled(settings) {
  return settings?.ui?.enableListIndent === true;
}
