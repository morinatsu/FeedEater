# リリース手順（Renovate 更新〜Microsoft Store 限定公開）

FeedEater のリリースビルド作成から Microsoft Store への限定公開（通常申請＋表示設定による限定）までの手順をまとめたドキュメントです。
本文中のコマンド例では、直近のパッチリリース（`0.8.4` → **`0.8.5`**、依存ライブラリ更新中心）を具体例として記載しています。

---

## 1. 前提・構成概要

### 自動化とワークフローの役割分担

| 仕組み | ファイル | 実行環境・タイミング | 検証・処理内容 |
| --- | --- | --- | --- |
| Renovate | `renovate.json` | 毎週土曜（終日 JST / cron: `* * * * 6`） | 通常の依存更新 PR を作成・一部自動マージ（`vulnerabilityAlerts` は無効化） |
| Dependabot security updates | GitHub リポジトリ設定 | 脆弱性検知時（随時） | 脆弱性（間接依存を含む）に対する修正 PR を作成 |
| CI（テスト） | `.github/workflows/test.yml` | `ubuntu-latest`（PR / `main` push） | `npm ci` → `npm run lint` → `npm test` → `npm run build`（スモークテスト含む） |
| リリースビルド | `.github/workflows/release.yml` | `windows-latest`（`v*` タグ push） | `npm ci` → `npm test` → `npm run release` → GitHub Releases に **Draft** 作成 |

> **注意**: `test.yml` は Linux（`ubuntu-latest`）上で実行されるため、`better-sqlite3` の Windows ネイティブバイナリ動作、`@electron/fuses`（`build/afterPack.mjs`）適用後の起動、`.appx` パッケージングは PR 時点では検証されません。リリース前に Windows 実機で確認してください。

### バージョン番号ルール

* `package.json` のバージョン（例: `0.8.5`）は、`electron-builder` により `.appx` マニフェストへ `0.8.5.0` として出力されます。
* **Microsoft Store（Partner Center）では、提出済みバージョン以下は再アップロードできません。**
* Partner Center の最新バージョンが `0.8.4` のため、今回はパッチバージョンを上げて **`0.8.5`**（Git タグ: **`v0.8.5`**）とします。

---

## 2. リリース手順

### Step 1: Renovate 実行結果の確認（土曜の実行完了後）

- [ ] **自動マージされた PR の確認**
  * `weekly non-major updates`（1.x 以上の minor/patch、0.x の patch）が自動マージされているか確認します。
  * `main` ブランチの最新コミットで `Test` ワークフロー（`.github/workflows/test.yml`）が成功していることを確認します。
- [ ] **手動レビュー対象 PR・Dashboard 承認待ちの採否判断**
  * 以下の PR は `automerge: false` のため、Open のまま残ります。
    * `electron`, `electron-builder`, `electron-updater`, `@electron/fuses`, `better-sqlite3`, `node-abi` の minor 更新（`electron and native minor updates`）
    * 0.x パッケージの minor 更新
  * 全パッケージの major 更新は `dependencyDashboardApproval: true` のため自動では PR 化されず、Dependency Dashboard に承認待ちとして一覧表示されます。取り込むタイミングのものをチェックして PR を作成します。
  * 今回取り込むか次回に回すかを判断します（安定性を優先する場合は、ネイティブ依存の更新を今回見送り、別途検証後にマージします）。

---

### Step 2: ローカル同期と Windows 実機での動作確認

PowerShell で `main` の最新を取得し、静的検証・テスト・Windows 実機での起動確認を行います。

```powershell
git checkout main
git pull origin main
npm ci
npm run lint
npm test
npm run build
```

続いて、ローカルでパッケージングを行い、Fuses 適用後の実機動作を確認します。

```powershell
npm run release
```

- [ ] `release/win-unpacked/FeedEater.exe` を起動し、以下を確認する
  - [ ] 正常に起動・終了できる（`better-sqlite3` の読み込みや DB アクセスでエラーが出ない）
  - [ ] フィードの取得・記事一覧表示・本文表示ができる
  - [ ] 未読/既読の切り替え、外部ブラウザでのリンク遷移が動作する
- [ ] （任意・推奨）Electron のバージョンが大きく上がった場合は、Windows SDK の **Windows アプリ認定キット（WACK）** を生成された `.appx` に対して実行し、ストア審査エラーを事前検知する

---

### Step 3: バージョン更新・ドキュメント更新・タグ作成

1. リリース準備用のブランチを作成します。
   ```powershell
   git checkout -b chore/release-v0.8.5
   ```
2. `package.json` と `package-lock.json` のバージョンを `0.8.5` へ更新します。
   ```powershell
   npm version patch --no-git-tag-version
   ```
   ※ `package.json` の `version` が `"0.8.5"` になっていることを確認してください。
3. `README.md` の「リリース履歴」に `v0.8.5` の変更内容（依存ライブラリのアップデート等）を追記します。
4. 変更を確認し、コミット・プッシュして PR を作成します。
   ```powershell
   git status
   git diff
   git add package.json package-lock.json README.md
   git commit -m "chore: bump version to v0.8.5 and update release notes"
   git push -u origin chore/release-v0.8.5
   ```
5. PR の CI（`Test` ワークフロー）通過を確認し、`main` へマージします。
6. `main` を最新化し、リリースタグを作成・プッシュします。
   ```powershell
   git checkout main
   git pull origin main
   git tag v0.8.5
   git push origin v0.8.5
   ```

---

### Step 4: GitHub Actions リリースビルドの確認と `.appx` 取得

- [ ] GitHub リポジトリの **Actions** タブで `Release` ワークフロー（`.github/workflows/release.yml`）が `v0.8.5` に対して成功したことを確認します。
- [ ] **Releases** に `v0.8.5` の **Draft（下書き）** が作成され、以下のアセットが添付されていることを確認します。
  * `FeedEater 0.8.5.appx`（Microsoft Store 提出用）
  * `FeedEater Setup 0.8.5.exe` / `.blockmap` / `latest.yml`（NSIS インストーラー・自動更新用）
- [ ] Draft リリースから **`FeedEater 0.8.5.appx`** をローカルへダウンロードします。

> **重要**: `package.json` の `electron-updater` は GitHub Releases を参照します。Draft を「Publish release」すると既存の NSIS 版ユーザーへ自動更新通知が届くため、**Microsoft Store での限定公開・動作確認が完了するまで Draft のままにしておく**ことを推奨します。

---

### Step 5: Microsoft Partner Center での限定公開（通常申請＋表示設定）

通常の申請（Submission）を作成し、表示設定（Visibility）で公開範囲を限定します。

1. [Microsoft Partner Center](https://partner.microsoft.com/) にサインインし、対象アプリ（`FeedEater` / IdentityName: `morinatsu.FeedEater`）を開きます。
2. 新しい申請（**Update** / 新規 **Submission**）を開始します。
3. **価格と提供状況（Pricing and availability）** → **表示設定（Visibility）** を確認・設定します。
   * 想定する限定公開の範囲に合わせて選択します：
     * **非公開対象ユーザー（Private audience）**: 指定したユーザーグループのみに公開
     * **ストアで検出できないようにする（直接リンクを知っているユーザーのみ）**: 検索には表示せず、直接リンクからのみ取得可能にする
4. **パッケージ（Packages）** セクションで、Step 4 でダウンロードした **`FeedEater 0.8.5.appx`** をアップロードします。
   * パッケージバージョンが `0.8.5.0` として認識されていることを確認します。
   * 不要な古いパッケージが残っている場合は必要に応じて整理します。
5. **申請オプション（Submission options）** の「認定のためのメモ（Notes for certification）」や制限付き機能の説明欄が求められた場合、以下のとおり記載します。
   * FeedEater は Electron 製 Win32 デスクトップアプリであり、マニフェストに `EntryPoint="Windows.FullTrustApplication"` および制限付き機能 `runFullTrust` が必須です（削除すると動作・検証に失敗します）。
   * 記載例：
     ```text
     This application is a Win32 desktop RSS reader built with Electron and packaged via Desktop Bridge (electron-builder). The `runFullTrust` capability is required to run the Electron runtime and local SQLite database (`better-sqlite3`) within the user's standard permission context.
     ```
6. **Microsoft Store に提出（Submit to the Store）** をクリックします。

---

### Step 6: 認定後の最終確認と GitHub Releases の公開判断

- [ ] Partner Center で申請ステータスが **認定完了 / 公開済み（In the Store）** になったことを確認します。
- [ ] 限定公開の対象アカウント（または直接リンク）から Microsoft Store 経由で `0.8.5` をインストール／更新し、正常に起動・動作することを確認します。
- [ ] 問題がなければ、必要に応じて GitHub Releases の `v0.8.5` Draft にリリースノートを記載し、公開（Publish release）します。

---

## 3. トラブルシューティング・切り戻し方針

* **Step 2（ローカル検証）で Renovate の自動マージによる不具合が見つかった場合**
  * 原因となった Renovate のマージコミットを `git revert` してからリリース準備（Step 3）に進むか、修正 PR をマージしてからタグを切ります。
* **Step 4（GitHub Actions の `release.yml`）が失敗した場合**
  * 修正 PR を `main` にマージした上で、既存の Draft リリースとローカル／リモートのタグを削除してやり直すか、バージョンを 1 つ進めます。
* **Step 5（Store 提出後）に修正が必要になった場合**
  * Microsoft Store のバージョン単調増加制約を避けるため、パッチバージョンを 1 つ進めて（例: `0.8.6`）再度 Step 3 から実施するのが最も安全です。
