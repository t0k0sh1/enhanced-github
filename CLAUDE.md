# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

GitHub Pull Request機能を拡張するChrome Extension (Manifest V3)。PRページでスティッキータブナビゲーション、説明パネル、レビューコピー機能を提供する。

## Build Commands

```bash
pnpm install        # 依存関係のインストール
pnpm run build      # Rollupでcontent scriptをビルド (dist/content-script.js生成)
pnpm run watch      # 開発時のウォッチモード
pnpm run clean      # distディレクトリ削除
```

## Architecture

### Entry Points
- **Content Script**: `src/content/main.js` → Rollupで `dist/content-script.js` にバンドル (IIFE形式)
- **Service Worker**: `src/background/service-worker.js` (設定の永続化を担当、直接読み込み)
- **Popup**: `src/popup/popup.html` (設定UI)

### Feature System
各機能は `src/features/<feature-name>/index.js` に配置し、以下のインターフェースを実装:
- `init()`: 機能の初期化
- `cleanup()`: クリーンアップ (SPA遷移時・拡張無効化時に呼ばれる)
- `isEnabled(settings)`: 設定に基づく有効/無効判定

`src/content/feature-manager.js` がすべての機能のライフサイクルを管理。新機能追加時はここにインポートを追加。

### Current Features
- **sticky-nav**: PRタブナビゲーションを固定表示
- **description-panel**: PR説明をフローティングパネルで表示
- **copy-reviews**: レビューコメントをMarkdownとしてコピー

### Shared Utilities (`src/shared/`)
- **constants.js**: DEFAULT_SETTINGS, MESSAGE_TYPES, CSS_CLASSES, ELEMENT_IDS
- **messaging.js**: Chrome runtime messaging wrapper (コンテキスト無効化の検出含む)
- **url-parser.js**: GitHub URL解析 (PR詳細/PR一覧の判定)
- **html-to-markdown.js**: HTMLコメントをMarkdownに変換
- **icons.js**: SVGアイコンパス定義と生成ヘルパー

### SPA Navigation Handling
`src/content/url-observer.js` がGitHubのSPA遷移を検知 (pushState/replaceState/MutationObserver)。遷移時はfeature-managerが全機能をcleanup→再初期化。

### Settings Flow
1. Content script → `sendMessage({type: GET_SETTINGS})` → Service worker
2. Service worker → `chrome.storage.sync` から取得、デフォルト値とマージして返却
3. Popup → 設定変更 → `SAVE_SETTINGS` → storage更新

## Extension Loading (Development)
1. `pnpm run build`
2. Chrome → `chrome://extensions` → デベロッパーモードON
3. 「パッケージ化されていない拡張機能を読み込む」でプロジェクトルートを選択

## Key Patterns

### CSS Class Naming
すべてのCSS classは `enhanced-github-` プレフィックスを使用 (GitHubのスタイルとの衝突回避)

### DOM Element IDs
`ELEMENT_IDS` 定数で管理。クリーンアップ時のID検索に使用。

### Error Handling
Chrome拡張コンテキスト無効化 ("Extension context invalidated") を `messaging.js` で検出し、適切にクリーンアップを実行。
