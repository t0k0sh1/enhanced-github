# Enhanced GitHub

A Chrome Extension that enhances GitHub Pull Request and Issue pages with productivity features.

![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-green?logo=googlechrome)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-blue)
![pnpm](https://img.shields.io/badge/pnpm-9.15.0-orange?logo=pnpm)
![License](https://img.shields.io/badge/License-MIT-yellow)

## Features

### Sticky Tab Navigation

Keeps the PR/Issue tab navigation bar fixed at the top of the viewport when scrolling. Never lose track of where you are in a long PR.

### Description Panel

Displays the PR/Issue description in a floating panel that stays visible while you review code changes. Perfect for referencing the description without scrolling back to the top.

### Copy Reviews

Copies all review comments from a PR as formatted Markdown with a single click. Useful for documentation, sharing feedback, or archiving discussions.

### List Indent (TAB)

Press TAB in comment textareas to indent list items, and Shift+TAB to unindent. Makes writing structured comments and checklists much easier.

## Installation

### Build from Source

1. Clone the repository:
   ```bash
   git clone https://github.com/your-username/enhanced-github.git
   cd enhanced-github
   ```

2. Install dependencies and build:
   ```bash
   pnpm install
   pnpm run build
   ```

3. Load the extension in Chrome:
   - Open `chrome://extensions`
   - Enable "Developer mode" (toggle in top-right)
   - Click "Load unpacked"
   - Select the project root directory

## Usage

### Enabling/Disabling Features

Click the extension icon in Chrome toolbar to open the settings popup. Toggle each feature on/off as needed. Settings are synced across your Chrome browsers.

### Feature-Specific Usage

- **Sticky Nav**: Automatically activates on PR/Issue pages. The tab bar stays fixed when you scroll down.
- **Description Panel**: Click the panel toggle button that appears on PR/Issue detail pages to show/hide the floating description.
- **Copy Reviews**: A "Copy Reviews" button appears on PR pages with reviews. Click to copy all comments as Markdown.
- **List Indent**: In any comment textarea, use TAB to indent and Shift+TAB to unindent list items (works with `-`, `*`, numbered lists).

## Development

### Commands

```bash
pnpm install        # Install dependencies
pnpm run build      # Build content script with Rollup
pnpm run watch      # Watch mode for development
pnpm run clean      # Remove dist directory
```

### Architecture

- **Content Script**: Main entry at `src/content/main.js`, bundled to `dist/content-script.js`
- **Service Worker**: Handles settings persistence via `chrome.storage.sync`
- **Feature System**: Each feature implements `init()`, `cleanup()`, and `isEnabled()` interfaces
- **SPA Handling**: URL observer detects GitHub's client-side navigation and reinitializes features

## Project Structure

```
enhanced-github/
├── manifest.json              # Chrome extension manifest (V3)
├── package.json
├── rollup.config.js           # Bundler configuration
├── assets/                    # Extension icons
├── dist/                      # Built files (generated)
├── src/
│   ├── background/
│   │   └── service-worker.js  # Settings persistence
│   ├── content/
│   │   ├── main.js            # Content script entry
│   │   ├── feature-manager.js # Feature lifecycle management
│   │   └── url-observer.js    # SPA navigation detection
│   ├── features/
│   │   ├── sticky-nav/        # Sticky tab navigation
│   │   ├── description-panel/ # Floating description panel
│   │   ├── copy-reviews/      # Copy reviews as Markdown
│   │   └── list-indent/       # TAB key list indentation
│   ├── popup/
│   │   ├── popup.html         # Settings UI
│   │   └── popup.js
│   ├── shared/                # Shared utilities
│   │   ├── constants.js       # Settings, message types, CSS classes
│   │   ├── messaging.js       # Chrome runtime messaging
│   │   ├── url-parser.js      # GitHub URL parsing
│   │   ├── html-to-markdown.js
│   │   └── icons.js           # SVG icon helpers
│   └── styles/
│       └── inject.css         # Injected styles
```

## License

MIT License
