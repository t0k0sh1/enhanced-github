// URL parsing utilities for GitHub pages

export function parseGitHubUrl(url) {
  try {
    const urlObj = new URL(url);
    const pathParts = urlObj.pathname.split('/').filter(Boolean);

    if (pathParts.length >= 4 && pathParts[2] === 'pull') {
      return {
        type: 'pr-detail',
        owner: pathParts[0],
        repo: pathParts[1],
        pullNumber: parseInt(pathParts[3], 10),
      };
    }

    if (pathParts.length >= 3 && pathParts[2] === 'pulls') {
      return {
        type: 'pr-list',
        owner: pathParts[0],
        repo: pathParts[1],
      };
    }

    if (pathParts.length >= 4 && pathParts[2] === 'issues') {
      return {
        type: 'issue-detail',
        owner: pathParts[0],
        repo: pathParts[1],
        issueNumber: parseInt(pathParts[3], 10),
      };
    }

    if (pathParts.length >= 3 && pathParts[2] === 'issues') {
      return {
        type: 'issue-list',
        owner: pathParts[0],
        repo: pathParts[1],
      };
    }

    return null;
  } catch {
    return null;
  }
}

export function isPRDetailPage(urlInfo) {
  return urlInfo?.type === 'pr-detail';
}

export function isPRListPage(urlInfo) {
  return urlInfo?.type === 'pr-list';
}

export function isIssueDetailPage(urlInfo) {
  return urlInfo?.type === 'issue-detail';
}

export function isIssueListPage(urlInfo) {
  return urlInfo?.type === 'issue-list';
}

export function isDetailPage(urlInfo) {
  return urlInfo?.type === 'pr-detail' || urlInfo?.type === 'issue-detail';
}

export function isConversationTab() {
  const pathname = window.location.pathname;
  return (
    !pathname.includes('/files') &&
    !pathname.includes('/commits') &&
    !pathname.includes('/checks')
  );
}
