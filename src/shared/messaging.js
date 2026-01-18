// Unified messaging utilities for Chrome extension communication

let extensionContextValid = true;
const contextInvalidatedCallbacks = [];

export function sendMessage(message) {
  return new Promise((resolve, reject) => {
    if (!extensionContextValid) {
      reject(new Error('Extension context invalidated'));
      return;
    }

    if (!chrome?.runtime?.sendMessage) {
      extensionContextValid = false;
      notifyContextInvalidated();
      reject(new Error('Chrome runtime not available'));
      return;
    }

    try {
      chrome.runtime.sendMessage(message, (response) => {
        const lastError = chrome.runtime.lastError;
        if (lastError) {
          const errorMessage = lastError.message || '';
          if (
            errorMessage.includes('Extension context invalidated') ||
            errorMessage.includes('context invalidated') ||
            errorMessage.includes('message channel closed') ||
            errorMessage.includes('Receiving end does not exist')
          ) {
            extensionContextValid = false;
            notifyContextInvalidated();
          }
          reject(new Error(errorMessage || 'Unknown chrome runtime error'));
          return;
        }

        if (response?.error) {
          reject(new Error(response.error));
        } else {
          resolve(response);
        }
      });
    } catch (e) {
      const errorMessage = e.message || '';
      if (
        errorMessage.includes('Extension context invalidated') ||
        errorMessage.includes('message channel closed')
      ) {
        extensionContextValid = false;
        notifyContextInvalidated();
      }
      reject(e);
    }
  });
}

export function onContextInvalidated(callback) {
  contextInvalidatedCallbacks.push(callback);
}

export function isContextValid() {
  return extensionContextValid;
}

function notifyContextInvalidated() {
  contextInvalidatedCallbacks.forEach((callback) => {
    try {
      callback();
    } catch {
      // Ignore cleanup errors
    }
  });
}
