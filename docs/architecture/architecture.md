# アーキテクチャ概要

## 0. Overview（全体像）

CreateChordScoreは以下の主要サブシステムから構成される。

```
音声・コード解析
  ChordMini API → analysisLoader.js → project.analysis
        │
        ▼
Chart Mode（表示・演奏用グリッド）
  chartmode.js が GridViewModel を生成・描画
  projection renderer（app.js経由でnormalizedを注入される）
        │
        ▼
Analysis Editor（解析結果の手動編集・§12）
  Editor Session（buffer/selection/search）
        │
        ▼
  Editing Commands（単一編集・複数編集・位置編集・検索置換）
        │
        ▼
  UI Projection（deriveEditorMode等）
        │
        ▼
  Decorator Layer（Selection Highlight / Boundary Handle / EditPoint Marker）
        │
        ▼
Project Repository（保存・復元・§11）
  IndexedDB "projects" store が正本
```

### 設計の背骨（このプロジェクト全体を貫く考え方）

```
Authority（正本） → Projection（導出） → Rendering（描画）
```

状態は必ずどこか1箇所が正本（Authority）を持ち、それ以外は正本から
都度導出される一時値（Projection）として扱う。Projectionを直接
書き換えることはしない。この考え方はTiming Pipeline・Analysis Editor・
Search Engineを含む、本プロジェクト全体で一貫して採用している。

### 用語定義

| 用語 | 意味 |
|---|---|
| Authority | 唯一の正本。ある状態について、書き込み権限を持つ唯一の場所 |
| Single Writer | Authorityへの唯一の更新窓口となる関数（例: `moveBoundary()`） |
| Projection | Authorityから導出される表示・UI状態。直接書き換えない |
| Derived Cache | Authorityから一意に再計算できるキャッシュ（Projectionの一種。例: `selection.boundaryIndex`） |
| Runtime Cache | 実行時のみ保持するキャッシュ全般（永続化しない。Derived Cacheを含むより広い概念。例: `project.analysis.normalized`） |

Derived Cache と Runtime Cache の違い：Derived Cacheは「元になる値から一意に
再計算できる」という導出の明確さを指す狭い概念。Runtime Cacheは「永続化しない
実行時データ」という保存範囲を指す広い概念で、Derived Cacheを包含する。

### 読む順番の目安

| 知りたいこと | 参照先 |
|---|---|
| 今何ができるか（機能一覧・モジュール構成） | §1〜3 |
| 状態はどこに集約されているか | §4 |
| Chart Modeのタイミング処理の仕組み | §9 |
| Analysis Editorの内部構造 | §12 |
| どの状態が正本（Authority）か | §13 |
| 検索・置換の仕組み | §14 |

### 開発フェーズについて

現在の開発状況・直近の変更点は `phase-status.md` を参照。
本ドキュメント（architecture.md）は「現在確定している設計」のみを記載し、
「Phase◯◯時点」のような進行中の経過は書かない（読んだ時点で古びるため）。

---

## 1. ツール概要

ブラウザベースのギターコード譜エディター。
音声ファイルの再生・コード進行の編集・ダイアグラム表示・プロジェクト保存を行う。
フレームワーク非依存（Vanilla JS）。

---

## 2. ディレクトリ構造

```
CreateChordScore/
├─ index.html
├─ server.py
├─ css/
│   ├─ base.css
│   ├─ theme.css
│   ├─ layout.css
│   ├─ components.css    ← 複数モジュール共有／所有権未確定の残置分
│   ├─ modal.css         ← Phase86で分離（modals.js所有）
│   ├─ chord-entry.css   ← Phase86で分離（chordEntry.js所有）
│   ├─ library.css       ← Phase86で分離（app.js Library UI所有）
│   ├─ analysis-editor.css ← Phase86で分離（app.js Footer UI所有）
│   ├─ tapmode.css       ← Phase86で分離（tapmode.js所有）
│   ├─ chart.css         ← Phase86で分離（chartmode.js所有）
│   ├─ state.css
│   └─ perform.css
├─ js/
│   ├─ app.js            ← オーケストレーター
│   ├─ audio.js
│   ├─ editor.js
│   ├─ chords.js
│   ├─ project.js
│   ├─ csvImporter.js
│   ├─ perform.js
│   ├─ tapmode.js        ← Phase12で分離
│   ├─ replace.js        ← Phase12で分離
│   ├─ modals.js         ← Phase33で新設
│   ├─ chordEntry.js     ← Phase39-1で新設
│   ├─ tokens.js         ← Phase39-0で新設
│   ├─ idb.js
│   ├─ analysisLoader.js ← Phase41で新設
│   ├─ timing.js         ← Phase41で新設（外部依存ゼロ）
│   ├─ chartmode.js      ← Phase41で新設
│   ├─ analysisSession.js  ← Phase86-2で新設（Analysis Editor Session Layer）
│   └─ analysisCommands.js ← Phase87で新設（Analysis Editor Command Layer）
├─ resource/
│   ├─ audio/    ← .gitignore対象（*.mp3等）
│   ├─ chords/   ← .gitignore対象（著作権保護）
│   ├─ icons/    ← Git管理
│   ├─ lyrics/   ← .gitignore対象（著作権保護）
│   ├─ projects/ ← .gitignore対象（個人データ）
│   ├─ analysis/ ← .gitignore対象 / replacementMap.jsonのみGit管理
│   └─ sample/   ← .gitignore対象（個人素材）
├─ docs/
├─ tools/                ← chordmini_fetch.py 等の外部ツール
├─ scripts/              ← バックアップ・起動バッチ
└─ docs/
```

---

### CSS ownership（Phase86で確立）

```
CSSファイルの分割単位は「見た目の種類（editor系/modal系等）」ではなく、
「そのDOMを生成するJSモジュールの所有権」で決める。
```

Phase86の棚卸しで、components.cssの全セレクタが既にモジュール固有namespace
（`chart-*` → chartmode.js、`aep-*` → app.js Footer UI、`library-*` → app.js
Library UI、`mac-*`/`insert-cursor*` → chordEntry.js、`modal-*`/`copy-list*`/
`diagram-string*` → modals.js、`tov-*`/`tap-ov-*` → tapmode.js）を持っており、
JSモジュール境界とCSS責務がほぼ一致していることが判明した。この事実に基づき、
「UI機能」ではなく「DOM生成元のモジュール」を分割基準として採用した。

複数モジュールから共有されるコンポーネント（`.speed-cluster`等）や、
所有権がまだ確定していないもの（`.scope-selector`等）はcomponents.cssに
残置する。この判断基準は今後 replace.css や diag-lock.css を切り出す際にも適用する。

---

## 3. JSモジュール構成

| モジュール | 責務 | 導入 |
|---|---|---|
| app.js | アプリ起動・状態管理・モジュール間調整（オーケストレーター） | 初期 |
| audio.js | 音声再生管理 | 初期 |
| editor.js | コード譜編集・譜面UI描画 | 初期 |
| chords.js | コード情報・ダイアグラム描画・lookup。検索マッチング専用のenharmonic正規化（`normalizeEnharmonic()`・Phase97） | 初期 |
| project.js | プロジェクトデータの管理・シリアライズ・保存関連処理・Project Repository API（Phase73） | 初期 |
| csvImporter.js | CSV / JSON インポート・パース | 初期 |
| perform.js | 演奏モード状態管理・描画・スクロール同期 | Phase12 |
| tapmode.js | TAP Mode オーバーレイの状態・描画・入力制御 | Phase12 |
| replace.js | 置換機能（replace bar）の状態・UI・ロジック | Phase12 |
| modals.js | 軽量modal群（time / repeat / copy / diagram / chordEdit） | Phase33 |
| chordEntry.js | コード入力サブシステム（openAddChord / insertAt state管理 / transient preview） | Phase39-1 |
| tokens.js | musical token stream の分類・変換ユーティリティ（isChordToken / isSepToken / isNoChordToken / tokenToText） | Phase39-0 |
| idb.js | IndexedDB操作層（audio / chord_source / projects のローカル保存） | Phase32・Phase73で"projects" store追加 |
| analysisLoader.js | analysis.raw の validate / sanitize / normalize → project.analysis 生成。buildNormalizedTimingAnalysis() の呼び出し元（Phase64〜）。normalized の rebuild responsibility を集約。repairRule（Phase72）・sanitizeChords export（Phase74-C）を含む | Phase41 |
| timing.js | TimingModel（beat / measure grid 構築・quantize）。外部依存ゼロ。Phase59で diagnostics / repair / normalized pipeline 追加。Phase72-Bで applyAnchorRepair() 追加 | Phase41 |
| chartmode.js | Chart Mode UI・GridViewModel 生成・playback sync（projection renderer）。rAF playback loop ownership（Phase63〜）。解析編集モードの選択・境界移動UI（Phase74）。Collision Indicator projection（Phase92）。Boundary Handle Drag Editing（Phase93）・Hover + Direct Drag（Phase95-A2）・Decorator Inventory整理／Visual Hierarchy確立（Phase96）・Selection Hit-Test統一（Phase97） | Phase41 |
| analysisSession.js | Analysis Editor Session Layer。state primitiveの計算のみを担う（history push/pop・selection計算・editPoint確定等）。DOM/audio/Chart runtimeには一切触れない（§12参照）。Section Session（validateSectionInvariants / reconcile / getSections。Phase100-A）を含む。History snapshotは`{ buffer, sections }`形状（Phase104でbuffer単体から拡張） | Phase86-2 |
| analysisCommands.js | Analysis Editor Command Layer。「ユーザー操作1回」単位のbuffer mutation（copy/cut/delete/paste/merge/update/split/moveBoundary/addChord）を担う。DOM/Chart runtime/toastには触れない（[BOUNDARY INVARIANT]参照・§12）。Section Commands（create/rename/updateBoundary/deleteSectionCommand。Phase100-A）と`reorderSectionCommand`（Section表示順のみ変更。Phase140）を含む | Phase87〜89 |
| sectionBoundaryDetection.js | Section境界候補の検出（純関数）。コード列と小節の時間区間を入力に、候補の小節番号を返すだけで、Sectionデータ・Editor Session・I/Oには触れない。結果は必ずユーザーが確認する前提の「提案」であり、アルゴリズムの版は `SECTION_BOUNDARY_ALGORITHM_VERSION` で管理する | Section自動生成MVP（2026-11） |
| sectionAutoGeneration.js | 境界小節→コードID範囲の対応付け（`mapBoundariesToChordRanges()`）・Draft生成（`createDraftFromBoundaries()`）・Section変換（`buildSectionsFromDraft()`）。純関数（DOM・I/O・Editor Session変更なし）。集合の検証は `sectionSetValidation.js` へ委譲し、再exportする | Section自動生成MVP（2026-11） |
| sectionSetValidation.js | 一括設定・再設定で使う「Section集合」の検証 `validateSectionSet()`（先頭がバッファ先頭／時系列順／重複なし／隙間なし／末尾がバッファ末尾／type・name必須。個別Sectionは `validateSectionInvariants()` で検査）。連続・非重複はこの一括設定フロー側の要件であり、Section Model全体の不変条件ではない。`validateGeneratedSectionSet` は旧名の互換エイリアス | Phase150 |
| sectionCodeBuffer.js | `hasSectionCodeEdits()`。Section再設定の開始時に、コードbufferが保存済みコードと異なる（未保存のコード編集がある）かを判定する。Editorのdirtyフラグとは独立 | Phase150 |
| sectionReconfiguration.js | Section再設定Draft（作業コピー）の管理。生成・正規化・診断、既存Sectionのカバー率と再設定方法の推奨、境界調整・分割・結合・削除、Draft専用のUndo/Redo、採用前検証 `prepareDraftForAdopt()`、再設定Runtime（`createReconfigRuntime()` / `teardownReconfigRuntime()`）を持つ。採用までanalysisEditorから独立している | Phase150 |
| sectionReconfigurationModal.js | Stage1（コード進行を見ながら境界を決めるUI）。UIのみ。採用（onAdopt）が成功するまでanalysisEditorのSectionを変更しない | Phase150 |
| sectionOverview.js | Stage2（全Section確認）の投影。Draftとタイミングモデルから、小節数・拍数・開始位置などの表示値を作る純関数（読み取り専用）。実値と表示用の値を分けて持つ。結合可否 `canMergeWithPrevious()` はStage1とStage2で共用する | Phase150 |
| sectionOverviewModal.js | Stage2のモーダル。UIのみ。すべての編集は共有Draftへ適用し、保存済みSectionには触れない | Phase150 |
| sectionBoundaryAdjustModal.js | Stage2から開く、隣り合う2つのSectionの共有境界を調整する専用モーダル。Draftのみが対象で、更新は呼び出し側が隣接ペアに対して1回で適用する | Phase150 |

### サーバー側（Python）のSection保存モジュール

| モジュール | 責務 | 導入 |
|---|---|---|
| section_save.py | Section単独保存のための検証・直列化の純粋ヘルパ（W1）。ファイルI/Oや正本の更新は行わない | Phase B（2026-10） |
| section_txn.py | Section保存のトランザクション層（W2）。ファイル操作のみでHTTPは扱わない。`_txn/` 配下に一時ファイル・journal・backupを置き、`section_save.py` のヘルパを利用する | Phase B（2026-10） |

これら2つは部品としてリポジトリにあるが、現時点では `server.py` からもクライアントからも呼ばれていない（専用保存APIへの接続は未実施。`section-save-technical-design.md` §2.4）。現行の保存経路は従来どおり `/save-analysis`（`saveAnalysisFile()`）である。

### 依存関係ルール

- `app.js` がオーケストレーター。モジュール間の連携は `app.js` 経由を原則とする
- モジュール間の直接操作禁止（例: `editor.js` → `audio.js` の直接呼び出しは禁止）
- `project.js` はデータ管理・変換に限定（UI操作を含まない）
- `modals.js` はUI lifecycle と callback通知のみ。state mutationは app.js が担当
- `tokens.js` は domain-level utility。どのモジュールからも参照可（app.js 経由不要）
- `analysisLoader.js` は analysis data の ingestion 専用。UI / DOM / project.lines に触らない。normalized の rebuild responsibility を持つ
- `timing.js` は外部依存ゼロ。pure functions のみ・DOM / global state に触らない。chartmode.js と analysisLoader.js が import する
- `chartmode.js` は projection renderer。app.js 経由で normalized を注入される。project tree から直接読み取り禁止
- `tapmode.js` / `replace.js` は app.js 経由で初期化される（initTapMode / initReplace）
- `audio.js` / `tapmode.js` は `isEditingAnalysis` のようなコールバックを app.js から注入され、
  自身の判断でショートカットの発火可否を決める（依存の向きを逆転させない・Phase74-E）
- `analysisSession.js` / `analysisCommands.js` は DOM / Chart Mode runtime / audio runtime / toast を
  直接操作してはならない（[BOUNDARY INVARIANT]・§12参照）。state mutationとResult返却のみを責務とし、
  副作用の実行権限は app.js が持つ
- `utils.js` / `helpers.js` は作らない

### modals.js 依存注入パターン

`modals.js` は `initModals({...})` で依存を注入される。

```javascript
initModals({
  // 共通土台
  openModal, closeModal, mkMBtn, toast, getAudioTime,
  // diagram modal用
  getPreviewSvg, getCapo, generateId,
  onAddDiagram, onUpdateDiagram, getDiagCallbacks,
  // chord edit modal用
  onPreviewChord,
})
```

### chordEntry.js 依存注入パターン

`chordEntry.js` は `initChordEntry({...})` で依存を注入される（Phase39-5で接続完成）。

```javascript
initChordEntry({
  getLines,            // () => project.lines（アクセサ渡し・値コピー禁止）
  getPalette,          // () => palette
  getPaletteTranspose, // () => paletteTranspose
  addToPaletteIfNew,
  refreshEditor,
  openModal,
  closeModal,
  mkMBtn,
  toast,
  unlockDiag,          // AddChord open時にlock解除（B案・Phase39-2で確立）
  onPreviewChord,      // (chord) => void（input変更時の右パネル更新）
  transposeChord,
})
```

注入ルール：
- 「何をしたいか」を表す抽象callbackを渡す
- 広域stateの丸渡し禁止
- `project.lines` は直接渡さずアクセサ経由

---

## 4. 状態管理

状態は `app.js` に集中管理される。

### project
```javascript
project = {
  id,        // UUID（IndexedDB参照キー・system-wide authority key）
  title,
  artist,
  beats,
  audioFile,
  lines[],
  palette[],
  capo,      // UI state兼serialize互換
  hasAnalysis // フラグのみ（analysis本体は外部ファイル）
}
```

### uiState
```javascript
uiState = {
  focLine,   // フォーカス行インデックス（-1: 未選択）
  tapIdx,    // TAPモードインデックス
  rbHits,    // 置換回数
}

// 独立let変数（将来 uiState 統合予定）
let diagLocked        // ダイアグラム固定フラグ
let diagLockedChord   // ロック中のコード
let currentDiagChord  // 右パネル現在表示コード（source of truth）
let leftCollapsedManual  // <<ボタン操作（localStorage永続）
let leftCollapsedAuto    // resize自動（runtime only）
let leftExpandedOverride // narrow時の一時展開（runtime only）
let rightHidden          // 右パネル非表示フラグ（localStorage永続・body.right-hidden同期・Phase49追加）
```

### audioState
```javascript
audioState = {
  currentTime,
  duration,
  playing
}
```

### diagLock API（app.js内・Phase36で確立）

```javascript
// updateDiagRight(chord, capo) — 右パネル更新の正式API（currentDiagChordを常に同期）
// lockDiag(chord)              — diagLock有効化
// unlockDiag()                 — diagLock解除
// canUpdateDiagFromHover()     — hover更新guard（diagLocked時はfalse）
// updateDiagLockUI()           — ロック状態のUI反映（.phdr クラス切替）
// forcePreviewChord(chord)     — diagLocked中でも右パネルを一時更新（currentDiagChord書き換えなし）
//                                現在未使用・将来の preview layer 多層化向けに予約（Phase39-5）
```

AddChord open時のlock解除方針（Phase39-2で確立）：
- B案採用: `openAddChord()` 冒頭で `unlockDiag()` を呼ぶ
- A案（restore方式）は不採用 → `forcePreviewChord` のコメントに設計意図を記載

### project identity semantics（Phase62で確立）

```
操作                       project.id    用途
─────────────────────────────────────────────────────────
上書き保存                 維持          同一project継続
別名保存                   維持          同一projectの別ファイル
新規プロジェクトとして保存   新UUID        別project lineage開始
─────────────────────────────────────────────────────────

UUID は system-wide authority key（analyses / IndexedDB assets / autosave / 将来の workspace）。
filename ≠ project identity。
```

### assetState（Phase65で確立・Phase66で実適用）

```javascript
assetState = {
  audioLoaded:    false,   // audio が使える状態か
  chordLoaded:    false,   // chord データが使える状態か
  restoreSettled: true,    // asset restore transaction 完了フラグ
}
```

```
[ASSET AUTHORITY INVARIANT]
assetState は runtime における asset loaded 状態の唯一の authority（single source of truth）。

DOM state や derived runtime state
  (button.classList / aEl.src / palette.length 等)
を authority source として参照してはいけない。
これらは assetState を「反映する（projection）」だけ。
```

API（app.js）：
- `setAudioLoaded(loaded, filename, opts)` / `setChordLoaded(loaded, filename, opts)`
  state更新 → UI同期 → banner評価 を1箇所に集約。`{silent:true}` で評価抑制可。
- `_evaluateBannerState()`
  assetState + project metadataの純粋なUI projection。
  `restoreSettled=false` の間（loadProj()のasync restore transaction中）は評価をスキップし、
  transient phaseでのbanner誤表示・flickerを防ぐ。
- `loadChordData` は ingest 専用。asset authority確立（`setChordLoaded`呼び出し）は呼び出し側の責務。

---

## 5. 起動フロー

```
DOMContentLoaded（async化・Phase73-C）
↓
setupEventHandlers()
↓
initAudioEngine()
↓
initPerformMode()
↓
initTapMode()
↓
initReplace()
↓
initModals()         ← Phase33で追加
↓
initChordEntry()     ← Phase39-5で追加（chordEntry subsystem接続完成）
↓
initChartMode()      ← Phase41で追加
↓
loadCustomDiagrams()
↓
initLibrary()         ← Phase73-Cで追加
↓
restoreLastProjectOnStartup()  ← Phase73-C・73-Eでlistプロジェクト/lastOpenedProjectId経由に変更
```

---

## 5.5 debug observability layer（Phase66で確立）

`window.__CS_DEBUG__` は runtime state の getter projection layer。
DevTools から runtime state を観測するための唯一の窓口。

```javascript
window.__CS_DEBUG__ = {
  get timing()  { /* project.analysis から直接読む */ },
  get project() { /* project + assetState shallow clone */ },
  get chart()   { /* chartState + chartMeasuresPerRow */ },
  perf: { ... }, // getter projection（Phase70-Aで確立）
  analysisEditor: { ... }, // 観測専用projection（Phase116で確立。下記参照）
  dumpInvariants() { /* snapshot生成 + console出力 + return snapshot */ },
};
```

```
[DEBUG LAYER INVARIANT]
  debug layer は state を所有しない。
  runtime state → getter projection → DevTools

  禁止パターン:
    window.__CS_DEBUG__.perf.lastRAFDelta = dt;  // ← 書き込み禁止

  これは assetState/DOM の「authority ではなく projection」（Phase65）と同じ思想。
```

- `assetState` は shallow clone で返す（DevToolsからのmutation防止）
- `dumpInvariants()` はsnapshotをreturnする（二次解析のため）
- timing objectはreplace禁止（object自体の再代入はgetter構造を破壊する）
- `window.__TIMING_DEBUG__`（Phase59〜65）は廃止。timing診断は `__CS_DEBUG__.timing` getterに統合（Phase66）
- Phase55〜65のTEMP REPAIRブロック（`__CS_TRANSPOSE__` 等）はPhase66で削除済み

### perf instrumentation（Phase70-Aで確立）

chartmode.js が `_perfState`（lastRAFDelta / maxRAFDelta / longFrames / longFrameLog）を所有し、
`getPerfState()` をexportする。app.js側の `__CS_DEBUG__.perf` はこの戻り値をそのまま返す
getter projectionであり、他のgetter（timing/project/chart）と設計原則が統一されている。
計測スコープはChart Mode open中のみ（`_rafLoop`と同じ）。openのたびにリセットする
（タブ非アクティブ→open直後の巨大dtがstall判定に混入するのを防ぐため）。

### analysisEditor observability（Phase116で確立）

```javascript
window.__CS_DEBUG__.analysisEditor = {
  get state()      { /* analysisEditor を直接返す（live reference・cloneしない） */ },
  get editorMode()  { /* deriveEditorMode(selection) の結果 */ },
};
```

Analysis EditorのCommand Layer関数（updateChord/deleteSelection/undoEdit等）を
DevToolsから直接呼び出せる公開インターフェース（旧`window.__analysisEditorDebug`）は
Phase116で撤去した。DevTools経由でCommand Layerを直接操作する経路は存在せず、
編集は通常のUI経路のみを通る。

`state`は他のgetter（timing/project/chart）とは異なりshallow cloneしない
（analysisEditorはbuffer/history/futureを含む比較的大きいobjectであり、
アクセスの都度cloneするコストが見合わないため。Debug用途としては「今のbufferそのもの」を
参照できる利便性を優先した判断）。[DEBUG LAYER INVARIANT]が定めるのは
「debug layerがstateを所有しない」ことであり、「返り値経由の間接mutationを防ぐ」ことまでは
保証しない。この前提は崩していない。

### Debug Session Recorder / Diagnostic Timeline（Phase121〜123で確立）

ユーザー操作を起点とした内部イベント・状態遷移を時系列で記録し、
バグ発生時の因果関係追跡を支援するサブシステム。既存の`__CS_DEBUG__`
（観測専用のgetter projection layer）とは別Authorityであり、
`debugSessionRecorder.js`がイベント履歴を保持する。詳細設計は
`debug-recorder-design.md`（[DOCUMENT AUTHORITY]・Recorderの設計判断を
集約する設計ドキュメント）を参照する。

**実装の対応関係**

| 段階 | 内容 | Phase | 実装箇所 |
|---|---|---|---|
| Mutation Recording基盤 | Command Layer起点21種イベント記録・Alt+R Global shortcut | 121 | debugSessionRecorder.js / app.js |
| Diagnostic Timeline設計固定 | Design Freeze（コード変更なし） | 122 | debug-recorder-design.md |
| Mutation Attempt Recording | 拒否・キャンセルも記録対象に拡張 | 123-A | app.js |
| State Transition記録 | historyLength/futureLengthの共通フィールド化 | 123-B | debugSessionRecorder.js |
| reconcile診断情報 | Section変化（removed/remapped）の記録 | 123-C1 | app.js / debugSessionRecorder.js |
| Render Event記録 | Mutation-triggered render範囲のpath/source/trigger記録 | 123-C2 | app.js / debugSessionRecorder.js |

**[Diagnostic Timeline v1 Freeze]** Phase123-C2をもって一区切りとし、
残りのスコープ（render経路識別の残スコープ・repairRule/capo変更の記録・
セッションlifecycle記録）は実運用で必要性が確認されるまで着手しない
（current-issues.md §1.5参照）。

**Named Invariants**（詳細は`debug-recorder-design.md`参照）

`[DEBUG SESSION RECORDER AUTHORITY]` `[RECORDER PRIVACY BOUNDARY]`
`[RECORDER CALL SITE RULES]` `[RECORDER GLOBAL ACCESSIBILITY]`
（以上Phase121）／`[DIAGNOSTIC TIMELINE AUTHORITY]` `[TIMELINE NOT REPLAY]`
`[STATE TRANSITION OVER STATE VALUE]` `[MUTATION ATTEMPT RECORDING]`
`[RENDER PATH VISIBILITY]` `[RECORDING ADOPTION CRITERIA]`（以上Phase122）

---

## 6. token stream 設計

### token 種別

| token | 内部表現 | 状態 |
|---|---|---|
| chord | `{ chord: 'Am7' }` | 現行 |
| barline | `{ type: 'barline' }` | canonical（Phase39-4以降） |
| barline legacy | `{ type: 'sep' }` | deprecated（storage互換維持） |
| barline legacy | `{ chord: '/' }` | deprecated（storage互換維持） |
| simile | `{ type: 'simile', bars: 1\|2 }` | 設計済み・未実装 |
| no_chord | `{ type: 'no_chord' }` | canonical（Phase44-Step2以降） |

### token access layer（tokens.js）

```javascript
isSepToken(token)     // barline / sep / '/' の全形式を吸収
isChordToken(token)   // chord token 判定（プロパティ存在判定）
isSimileToken(token)  // simile token 判定
isNoChordToken(token) // no_chord token 判定（Phase44-Step2追加）
tokenToText(token)    // DOM表示用変換（lookup key には使わない）
```

### 責務分離ルール（Phase44-Step3 確定）

| 用途 | 使用値 | 理由 |
|---|---|---|
| display（DOM表示） | `tokenToText(c)` | no_chord / simile も安全に変換できる |
| lookup（DB検索） | `c.chord`（raw） | CHORD_DB のキーは raw 文字列 |
| transpose（移調） | `isChordToken(c)` 判定後に `c.chord` | no_chord / barline を誤って移調しない |
| serialize（保存） | token object そのまま | 変換しない。復元時の互換性を保つ |

**禁止事項:**
- `tokenToText()` を lookup key / compare / storage に使うこと
- `tokenToText()` の出力から token semantic を逆引きすること（非可逆）

### display projection は非可逆（Phase44-Step3 確定）

`tokenToText()` は「表示用の投影（projection）」であり、
元の token semantic を復元できない一方向変換である。

**display projection ≠ persisted semantic**

### renderer の projection 責務（Phase44-Step4 確定）

| renderer | projection | 方式 |
|---|---|---|
| chartmode.js | あり | render 時に `transposeChord(chord, -capo)` で変換 |
| perform.js | なし（mutated state renderer） | app.js の destructive model で変換済みの `c.chord` をそのまま render |
| editor.js | なし（mutated state renderer） | 同上 |

---

## 7. 将来予定

### chordEntry.js 拡張（Phase39以降）

現在の実装範囲：
- `openAddChord(idx)`
- `insertAt` state管理
- `addChord` / `addSep`（addSep は barline canonical 生成）
- キーボードハンドリング（Enter / Escape / IME guard）
- `isChordLikeInput` domain validation

将来の拡張予定：
- keyboard-first chord entry（insertion model 再設計）
- simile token 挿入UI
- token shorthand（`/`→barline、`ss`→sim. 等）

### Issue #26 — barline → bars[] 移行パス

- `isSepToken()` が access layer として確立（Phase39-3/4）
- 新規生成は `{ type: 'barline' }` canonical（Phase39-4）
- storage migration は Issue #26 設計フェーズで判断

### その他将来予定
- moveChordAcrossLines: Chart 関連作業後に実装予定
- 機能追加・既知課題は `current-issues.md` を参照

---

## 8. カポ設計の移行状態（Phase43 audit 確認）

現在プロジェクト内でカポの扱いが2つの方式で混在している。

### 旧方式（editor / palette / importUndo）

capo change → `c.chord` を直接書き換える（destructive mutation model）

### 新方式（chartmode.js / Phase43以降、Analysis Editor / Phase82以降）

capo change → 表示時のみ変換（display projection model）
`analysis.raw` は実音canonical として不変

Analysis EditorはPhase82でChord Projection API（`toDisplayChord()` / `toCanonicalChord()`、chords.js）へ移行した。
Analysis Editor内部のAuthority（`analysisEditor.buffer`）は引き続きCanonical Chord（raw）のままであり、
Footer表示・Rename dialog・AddChord・Search・Replaceの各UI境界でのみProjectionを行う。
Editor UIはCanonical Chordを直接扱ってはならず、変換は上記2関数のみを経由する
（詳細は`docs/handover/handover_phase82.md`参照）。

### 既知の制約

- `importUndoStack` はフォーム音スナップショットを保存するため、
  capo変更後にUndoすると chord と capo の整合性が保証されない
- `analysis.raw` の実音canonical は全経路で保護されている（✅ 確認済み）

### 移行方針

この混在は意図的な移行途中の状態（editor / palette / importUndoの旧方式のみ残存）。
Analysis EditorはPhase82でdisplay projection modelへ統一済み。
残る旧方式の全面的なprojection化は将来のsemantic / projection redesignフェーズで統合を検討する。

---

## 9. Chart Mode timing pipeline（Phase59〜Phase64で確立）

### 4層 architecture contract（Phase64で確立）

```
Layer 1: Persistence Domain
  analysis/{id}.json:
    raw                persisted canonical source（timing persistence の唯一の canonical source）
      raw.sections      Section構造（user-authored structural metadata。Phase103）。
                        ChordMini由来ではないが、既存の永続化スキーマとの一貫性を
                        優先しrawに保持する（[PERSISTENCE OWNERSHIP PRINCIPLE]・§12参照）
    repairRule         null または { version, type:'anchorDownbeat', beatTime }（Phase72）
  project.json:
    project.lines      コード譜本体
    project.id         UUID（system-wide authority key）
    capo / key / tempo UI state
    hasAnalysis        フラグのみ

Layer 2: Runtime Cache（project.analysis）
  NEVER persist / NEVER serialize / NEVER treat as source of truth
  analysis = {
    raw,               runtime-loaded canonical timing data（Persistence Layer からロードした canonical source）
    repairRule,        Phase72で追加。raw同様、独立フィールドとしてロードされる
    normalized,        timing専用補助データ（RUNTIME CACHE）
      ├─ beats          repair済み timing source
      ├─ downbeats      repair済み timing source
      ├─ diagnostics    analyzeTiming() 結果
      └─ repair         repairDownbeats() 結果
    bpm, timeSignature, chords, meta   runtime参照用（normalized とは別物・rebuild 責務なし）
  }

Layer 3: Chart Mode Runtime Domain（chartmode.js ownership）
  timingModel          createTimingModel() から生成（repairRule適用後）
  measures[]           startTime / endTime / slots 保証済み
  cursor / playback    rAF loop（Phase63〜）

Layer 4: UI Projection（capo依存はここだけ）
  chord label = transposeChord(chord, -capo)
  将来の Nashville / movable key / transpose preview もここに閉じ込める
```

### normalized の責務（Phase64で確定）

```
normalized = timing layer 専用の disposable derived cache
  analysis.raw から rebuild 可能であることを前提とする。
  rebuild 可能であることが、serialize 禁止・migration source 禁止の根拠。

含むもの:
  beats / downbeats（repair済み）
  diagnostics（analyzeTiming 結果）
  repair（repairDownbeats 結果）

含まないもの（analysis から直接取得する）:
  chords / timeSignature / bpm / meta
  ※ normalized を analysis 全体の代用品として使わない
    （musical/project layer と timing layer の境界が崩れる）

rebuild entry point:
  通常の rebuild entry point は loadAnalysis()（analysisLoader.js）。
  rebuild orchestration authority は app.js が持つ。
  将来 manual timing edit 等が入ると、loadAnalysis() を経由しない
  rebuild パスが必要になる可能性がある。その場合は app.js が
  直接 buildNormalizedTimingAnalysis() を呼び出す設計で対応する。

rebuild が必要なケース（主なもの）:
  - analysis 再読込（通常は loadAnalysis() 経由）
  - repair policy 変更
  - 将来の manual timing edit / timing semantics change

rebuild 不要:
  - capo 変更（capo は Layer 4 のみに影響）
  - Chart Mode open / close / UI 変更全般
```

### normalized timing pipeline

```
raw analysis
    ↓
analysisLoader.js: loadAnalysis()          ← normalized の rebuild 責務を集約
    └─ buildNormalizedTimingAnalysis()
        ├─ analyzeTiming()    診断（常に実行・副作用なし）
        └─ repairDownbeats()  補正（repair: true 時のみ・default OFF）
    ↓
project.analysis = { raw, normalized, bpm, timeSignature, chords, meta }
    ↓
app.js: getNormalized() 経由で chartmode.js に注入
    ↓
chartmode.js: buildGridViewModel(analysis)
    ↓
createTimingModel()                        ← 消費者のまま（シグネチャ変更なし）
```

### restore ordering contract（loadProj の実行順序）

```
① deserializeProject()        lines / title / capo 復元
② analysis/{id}.json 読込      raw / repairRule を取得
③ loadAnalysis({ raw, repairRule })  normalized 生成（capo 非依存）
   project.analysis = { raw, repairRule, normalized, ... }
④ capo UI 復元（_prevCapo）    ← ③の後でよい（capo 非依存）
⑤ audio / chord 自動復元      isRestore=true で capo reset スキップ・
                              analysis関連処理は完全スキップ（Phase72-B hotfix）
⑥ refreshEditor()              全 runtime state が揃った後

[TIMING INVARIANT]
  normalized は capo 非依存。capo は Layer 4（UI Projection）のみに影響する。
  capo 変更では normalized rebuild 不要。

[OWNERSHIP INVARIANT]
  chartmode.js は persistence ownership を持たない。
  normalized timing data と projection inputs のみを受け取る。
  project.analysis の直接参照は app.js の責務（chartmode.js に持たせない）。

[PERSIST INVARIANT]
  normalized は disposable derived cache。
  serializeProject() は hasAnalysis フラグのみを保存する。
  normalized を serialize / migration source として扱わない。

[ANALYSIS AUTHORITY INVARIANT]（Phase72-Bで確立）
  analysis（raw / repairRule）の唯一の正本は analysis/{id}.json。
  IndexedDB復元経路（isRestore=true）はanalysisに一切触れない
  （コード進行データ復元のみを責務とする）。
```

[ANALYSIS FILE RESOLUTION]（Phase139 / Issue #118で確立）
  projectId がAnalysisの唯一の論理キーであり、ファイル名は人間向けの
  Projection（導出表示）であってAuthority（正本）ではない。
  Analysis実体の特定はserverの resolve_analysis_file()（server.py）を
  唯一の窓口とし、projectId に対して複数の実ファイルが存在する場合は
  推測せずConflictとして扱う（GETは409・保存は409 reason:"duplicate"）。
  load / save / baseVersion の比較は、同じ1つの実ファイルを対象とする。
  artist/title はファイル名生成（build_analysis_filename()）にのみ使用し、
  Analysis JSONには保存しない。
  ・新規作成時は `{artist}-{title}_{projectId}.json`（UUID形式のIDのみ。
    両方空なら `{projectId}.json`）。保存処理（/save-analysis）は既存
    ファイルを改名しない。
  ・曲名・アーティストの入力確定時（change）に、/rename-analysis で
    現在の値に合わせて改名する（入力順序に依存しない）。改名は
    os.replace による名前の変更のみで、JSONの中身・generatedAtは不変
    （baseVersionに影響しない）。同名・改名先が既存・両方空・該当なしは
    何もしない。複数一致はConflict（409）。
  ・[DRY-RUN INVARIANT] /rename-analysis の dryRun=true は、判定のみを行い
    ファイルを一切変更しない（改名する場合の結果 'renamed' だけを返す）。
    dryRunの結果は実行の許可証にしない。実行時も毎回 resolve_analysis_file()
    から再判定する。
  ・既存ファイルの一度限りの移行（Phase139）は、tools/migrate-analysis-filenames.js
    （開発者がConsoleから import して実行。アプリ本体にUIは持たない）で行う。
    対象はLibrary（IndexedDB）の hasAnalysis===true の曲のみで、analysis/ は
    走査しない（Projectに属さない孤児ファイルは触らない）。
  ・clientは論理URL `/analysis/{id}.json` を使い続け、実ファイル名を知らない。
  ・loadAnalysisFile() はJSON内projectIdが要求IDと一致しない場合 null を返す。

### isRestore semantics（Phase63設計・Phase64で実コード確定）

```
loadChordData(data, filename, isRestore = false)

isRestore = false（default）: manual ingest 経路
  - _prevCapo 分を逆算して lines を canonical に戻す
  - capo を 0 にリセット（project.capo / UI / _prevCapo の3点セット）

isRestore = true: IndexedDB 自動復元経路
  - capo reset をスキップ
  - loadProj() が uiState.capo で設定済みの _prevCapo を保持する
```

### Chart Mode Correction Authority（Phase72で確立）

```
repairRule = 「結果」ではなく「意図」を保存する。
  良い例: { type: "anchorDownbeat", beatTime: 2.37 }
  悪い例: { measureStarts: [1.25, 3.75, ...] }（normalizedの先取り保存）

raw.beatsは絶対に変更しない。
pickup detection（既存）とanchor repair（新規）は別層として分離する。

[FINAL MEASURES PERSISTENCE PROHIBITION]
repair適用後のfinal measuresはderived runtime projectionであり、
analysis.json（persistence layer）へ保存してはならない。

[SINGULAR SHAPE]
repairRuleは単数（配列ではない）。複数repairの相互作用は意図的に対象外。
```

### playback authority 3層分離（Phase63で確立）

```
authority layer:
  audio engine (aEl.currentTime) = source of truth
  chartmode.js は aEl に直接触らない（seekTo 経由のみ）

notification layer:
  timeupdate → line highlight / perform sync / tapmode
  visual playback rendering の responsibility は持たない

visual update layer（Chart Mode open 中のみ）:
  requestAnimationFrame ループ（_rafLoop）
    └→ 毎フレーム _getAudioEl().currentTime を読んで updateChartPlayback()
    └→ interpolation なし（authority = audio engine のまま）

単発更新:
  pause / seeked / ended → app.js が updateChartPlayback() を1回呼ぶ

rAF lifecycle:
  openChartMode()  → _startRafLoop()
  closeChartMode() → _stopRafLoop()
```

### seek authority（Phase60で確立）

```
seek authority = createTimingModel() が生成した normalized measure model の startTime
raw downbeats の直接参照は禁止。

seekTo = transport mutation boundary（chartmode.js は transport state を持たない）。
aEl.currentTime の書き換えは app.js のみが行う。
```

### pickup-aware measure numbering（Phase61で確立）

```
measure identity（mi）と display numbering semantics は分離する。

mi:      GridViewModel の 0-based index（data layer identity）
表示番号: getDisplayMeasureNumber(mi, isPickup) が決める（render phase）

detectPickupMeasure() の判定条件:
  条件A: measures[0] の長さ < normalized median measure length × 0.75
  条件B: measures[1〜N] の長さが中央値の ±30% 以内（正常範囲の確認）
  → 2条件 AND で pickup と判定

表示: pickup 小節0 → "0"、以降 1, 2, 3 ...（通常は 1, 2, 3 ...）
```

### repair の設計思想

```
音楽的な「演奏の揺れ」（タメ・シンコペ・グルーヴ）は直さない。
madmom が明らかに道を踏み外した時だけそっと補助する。
「自信がないなら触るな」を基本方針とする。

repair default OFF: heuristic の誤補正リスクが未評価なため。
```

### Issue #45 failure taxonomy（Phase59で確立）

| Type | 原因 | 自動補正可否 |
|---|---|---|
| Type A | beat tracking collapse（beats = downbeats） | 不可 |
| Type B | pickup measure（弱起小節）| 番号補正: 完了（Phase61）/ alignment: 将来候補 |
| Type C | beat resolution mismatch（半テンポ検出等） | 不可 |
| Type D | 局所 drift → 全体伝播 | B案（repairDownbeats）で対応可 |

Type A/C は A案（手動修正UI）のみで根治可能。
Type D は今回調査した4曲では未発生（発生ケース収集中）。

### DevTools 診断

```javascript
// Phase66以降: window.__CS_DEBUG__.timing getter で取得（§5.5参照）
window.__CS_DEBUG__.timing = {
  raw:         { beats, downbeats },
  diagnostics: analyzeTiming() の結果,
  repair:      repairDownbeats() の結果（repair:false なら null）,
  normalized:  { beats, downbeats },
}

// window.__TIMING_DEBUG__（Phase59〜65）は Phase66 で廃止済み
```

### Chart Mode slot DOM invariant（Phase57で確立・Phase68でcanonical/visual分離）

```
semantic slot:  常に固定（expandToSlots の結果）
slot DOM:       全 slot（onset / carry / empty / projectionEmpty）を常に生成する
active lookup:  data-visual-slot-index 属性経由（逆引き不要・Phase68でdata-slot-indexからrename）

timing / layout / presentation の3層分離:
  semantic slot  → timing unit
  slot DOM       → fixed grid
  chord label    → visual presentation（--duration-slots CSS変数で幅制御）
  playhead       → measure直下 continuous overlay
```

---

## 9.5 Chart Mode projection layer（Phase68〜69で確立）

### canonical timing space ≠ visual projection space

```
canonical timing space（timing.js / quantize / beats）— authority・変更なし
  measure.slots[].slotIndex   : actual slot index
  model.quantize(time)        : { measure, slot }（actual）
  model.getBeatPosition(time) : 0.0〜1.0（actual空間の比率）

        │ projection adapter（chartmode.js限定）
        ▼

visual projection space — 表示・interaction・highlight層
  data-visual-slot-index
  expandToSlots()の onset/carry/empty/projectionEmpty配置
  updateChartPlaybackのslot highlight対象
  hover ownership（Phase67）/ active ownership（Phase69）/ seek target exclusion を含む
```

```
[PROJECTION INVARIANT]
  canonical timing（measure.startTime/endTime, beats, quantize結果）は一切変更しない。
  projection は measure 0（pickup measure）の表示位置調整に限定される。
  playhead position（continuous）はremap対象外（discrete slot highlightingのみremap）。
```

### 単一変換源: projectPickupSlotIndex()

actual slot index → visual slot index の変換は `projectPickupSlotIndex()`（export）に集約する。
`expandToSlots()`（rendering）と `updateChartPlayback()`（highlight）の両方がこれを使うことで、
表示と再生位置のズレを防ぐ。右詰め基準（末尾slotが安定するよう ceil を使用）。

### projection authorityの集約

```
_renderChartGrid() で leadingOffset を一度だけ計算
    ↓
chartState.pickupLeadingOffset ─┬→ updateChartPlayback()
pickupCtx.leadingOffset ────────┴→ expandToSlots()
```

### carry regeneration invariant

canonical carry（actual slot space）は直接remapしない。
canonical carry durationはactual slot spaceに基づくため、そのままvisual slot spaceへ
持ち込むと圧縮後にdurationの重複・伸長が発生する。
onset ownershipのみがprojection対象であり、carry ownershipはvisual slot spaceで再生成する。

### projectionEmpty slot

```
projectionEmpty slot は visual slot authority を持たない（data-visual-slot-index 不在）。
これにより hover / playback highlight / seek の対象外であることが
DOM invariant として保証される（runtime conditionalによる除外ではない）。

データ表現: { type:'empty', projectionEmpty:true, measureIndex }
  - beatIndex を持たない（timing authorityを持たないことをデータレベルで保証）
  - data-visual-slot-index を付与しない（DOM属性レベルで保証）
  - chart-slot--beat（区切り線）も付与しない
```

projectionEmpty exclusionのownershipはrender DOM生成側（expandToSlots / _renderChartGrid）にあり、
playback側（updateChartPlayback）はこのDOM contractを前提として動作する（Phase69 audit済み）。

将来この不可侵性を緩める変更（projectionEmptyへのdata属性追加等）は慎重にレビューすること。

### スコープ境界

Phase68のpickup projectionは `mode==='full'`（downbeats検出成功）限定。
`mode==='beat-only'` でのpickup対応は別issue
（canonical measure grouping自体がpickupを考慮していないため、visual projectionだけでは解決できない）。

### .chart-slot--active（Phase69）

outline主体・低alpha（背景alpha .06）。`.chart-slot[data-visual-slot-index="N"]` セレクタを使用し、
visual slot spaceを対象とするprojection-aware playback highlightingを実現する。

視覚的レイヤー構造（役割分離）：
```
1. playhead（continuous motion）       — canonical timing space のまま（measure内 left%）
2. slot active（離散的 beat focus）    — visual slot space（Phase69で追加）
3. measure active（broad context）     — .chart-measure--active（背景・border）
```

### Chart Mode hover chord diagram（Phase67で確立）

```
ephemeral UI: tooltip は chartState に authority を持たない。
hover event → render だけで完結。state 化しない。

hover event → _showTooltip(chord, anchorRect)
            → findChord() → drawDiagram() → innerHTML
            → position 計算（実サイズで overflow 判定）
```

- single tooltip instance（body直下・`openChartMode`/`closeChartMode`とlifecycle連動）
- `data-chord` には `transposeChord(rawChord, -capo)` 済みの表示用chord名を格納
  （tooltip側はcapoを再適用しない・二重projection防止）
- event delegation（pointerover/out + relatedTarget guard）でchart-grid rootから委譲
- hover hitboxはscrollWidthベースのinteraction heuristic（暫定。正式なhitbox authorityは
  将来のhover hitbox分離フェーズで確立予定）
- 表示メニュー・`Shift+D`でON/OFF切替（localStorage: `cs.chartDiagHover`、デフォルトON）

### Chart Mode Collision Indicator（Phase92で確立・P1 v1）

```
GridViewModelの各slotが量子化（quantizeTime、最近傍slot方式）により
複数onsetを持つ場合、resolveCollision()が以下の優先順位で1件を選ぶ
（Phase91で実測確定した既存仕様）:
  1. confidence（高い方）
  2. duration（長い方）
  3. time（遅い方＝後発優先）

敗れたonsetはデータ（analysisEditor.buffer）としては消えず、
Chart Mode描画（Rendering層）のみから脱落する。この脱落を可視化するのが
Collision Indicatorの目的である。
```

**スコープ（P1 v1・normal pathのみ）**

```
onsetMap: slotIndex → { chosen, hiddenCount }
  chosen        resolveCollision()が選んだonset
  hiddenCount   同一slotで衝突し敗れたonsetの数（slot.onsets.length - 1）

hiddenIdsは持たせない（[Command Layer原則]と同様、ViewModelの責務を
「描画に必要な情報」に限定するため。将来「隠れたコードをクリックで
選択」する機能が必要になった時点で初めてID配列を追加する）。
```

[PICKUP COLLISION SCOPE INVARIANT]
Collision Indicator（P1 v1）はnormal path（`expandToSlots()`の通常経路）
のみを対象とする。pickup measure（`mode==='full'`かつ小節0）では
`remapPickupOnsetMap()`が視覚圧縮による**別種の衝突**（Stage2 collision：
同一quantized slotでの衝突ではなく、複数actual slotが同一visual slotへ
合流する際の衝突）を内部で解決しており、意味論が異なるためhiddenCountを
合算しない。pickup measureでのCollision Indicatorは将来のP1 v2として
別途スコープ化する（現状は表示されない＝既知の制約）。

**UI**

```
.chart-slot-collision（chart.css）
  Amber系ドット（--color-amber-rgb流用・新token追加なし。
  [DECORATOR VISUAL LANGUAGE PRINCIPLE]準拠）
  hover表示はtitle属性のみ（"+N hidden chord(s)"）。
  専用tooltip機構（Chart Mode hover chord diagram）は流用しない
  （診断インジケータとして必要十分なため、hitbox/lifecycle等の
  文脈を持ち込まない）。
```

### renderChartMode() 呼び出し規約（Phase106で確立）

```
[RENDER CONTEXT INVARIANT]

renderChartMode({ measuresPerRow, editing } = {}) は両方のプロパティに
デフォルト値（measuresPerRow=3, editing=false）を持つが、このデフォルト値が
「ユーザーの現在の選択状態」と一致する保証はない。

renderChartMode() を新規に呼び出す全ての箇所は、必ず以下を明示的に渡す。

  renderChartMode({
    measuresPerRow: chartMeasuresPerRow,
    editing: isAnalysisEditing(),
  })

引数を省略すると、その回の描画だけ強制的にmeasuresPerRow=3（3列表示）で
再構築される。3列と4列ではコンテンツの総高さ（scrollHeight）が大きく異なる
ため、直後の別経路の再描画（正しい引数で呼ばれる）との間でレイアウトが
一瞬入れ替わり、「画面が意図せず動く」ように見える不具合を引き起こす
（scrollTop自体は不変のまま、表示内容だけがscrollHeightの変化に応じて
入れ替わるため、スクロール位置の診断だけでは発見できない）。
```

[発見の経緯] Phase106のSection境界編集UI追加時、この不具合が実機検証で
発見された。原因箇所は新規追加コード（`_previewSection()`）だけでなく、
Phase102由来の既存コード（`_syncSectionPreviewVisibility()` /
`_clearSectionPreview()`）にも同じ欠陥があった。scrollTop・
getBoundingClientRect()・CSSのscroll-behavior・rAFループ内の自動スクロール
等、スクロール関連の値を横断的に計測しても一切変化が見られず、最終的に
scrollHeightの変化を計測したことで発見に至った（詳細はhandover_phase106.md
参照）。

---

## 10. PICKER_IDS による用途別ファイル管理（Phase60.5で確立・Phase64で実装）

```javascript
// project.js で export
export const PICKER_IDS = {
  audio:       'ccs-audio',
  chord:       'ccs-chord',
  projectOpen: 'ccs-project-open',
  projectSave: 'ccs-project-save',
};
```

Chrome は showOpenFilePicker / showSaveFilePicker の id ごとに「最後に使ったフォルダ」を記憶する。
用途別に id を分けることで、音声・コード・プロジェクトそれぞれのフォルダが独立して記憶される。

**AbortError ガード必須:**
```javascript
try { ... } catch (err) {
  if (err.name === 'AbortError') return;  // キャンセルは正常
  // ...
}
```

**Chrome audio MIME タイプ注意:**
`'audio/*'` は Chrome で受け付けられない。個別 MIME タイプを明示する必要がある。
```javascript
// ✅ 正しい
'audio/mpeg': ['.mp3'], 'audio/wav': ['.wav'], 'audio/ogg': ['.ogg'], ...
// ✗ 誤り（Chrome で動作しない）
'audio/*': ['.mp3', '.wav', ...]
```

---

## 11. Project Repository Architecture

```
Project Repository
（現在の実装は IndexedDB "projects" store）
    │
    ├─ Repository API（project.js）
    │    listProjects() / getProject() / saveProjectToDB() / deleteProject()
    │
    ├─ Restore Authority
    │    lastOpenedProjectId（localStorage）が「次回起動時に開く曲」の正本。
    │    updatedAt はライブラリの並び順にのみ使う（復元対象の判定には使わない）。
    │
    └─ Generation Counter
         非同期のプロジェクト読み込み中に、後から来た読み込みリクエストのみが
         project state への書き込み権限を持つ。古いリクエストの結果は破棄する。
```

### データの対象範囲

| 対象 | 保存場所 |
|---|---|
| project core data（id/title/lines/capo等） | Project Repository（IndexedDB "projects"） |
| audio / chord_source 実体 | idb.js assets store（既存・Phase32〜） |
| analysis実体（raw/repairRule） | analysis/{id}.json（既存・Phase42, 72） |
| customDiagrams | localStorage（project非依存） |

### Project Repository Invariants

1. **[PR-1]** Project core dataのcanonical sourceはIndexedDB "projects" store
2. **[PR-2]** レコード形状はserializeProject(project, uiState)の出力と同一
3. **[PR-3]** createdAt/updatedAt/schemaVersionはRepository層のみで管理し、serializeProject()の出力には混入しない

---

## 12. Analysis Editor Architecture

Analysis Editorは、Editor Session（状態）・Session Layer（state primitive）・
Command Layer（編集コマンド群）・UI Projection（表示モード導出）・
Decorator Layer（装飾描画）を主要コンポーネントとする編集サブシステムである。

Phase86-2〜89で、元々app.js内に集約されていた実装は以下の2層へ分離された。

```
Session Layer（analysisSession.js）      Command Layer（analysisCommands.js）
  = state primitiveの計算のみ              = 「ユーザー操作1回」= pushHistory()を伴う
  historyを積まない                        historyを積む（[AE-6]のUndo単位1操作ルール）
  例: refreshSelection / selectRange /      例: deleteSelectionCommand /
      setEditPointFields /                      copySelectionCommand / pasteSelectionCommand /
      activateSearchIndex（Phase90）             mergeSelectionCommand / updateChordCommand /
                                                  splitChordCommand / moveBoundaryCommand /
                                                  addChordCommand
```

両層とも共通の境界を持つ：state mutationとResult返却のみを行い、DOM操作・
Chart Mode runtime同期（setSelectedChordIds等）・toast・audio/focus/scrollといった
副作用は一切呼ばない（[BOUNDARY INVARIANT]参照）。副作用の実行はすべて app.js 側の
薄いラッパーが担う。

```
Analysis Editor
  Editor Session（app.js内 analysisEditor・createAnalysisSession()で生成）
    ├─ buffer            編集中の作業コピー（structuredCloneでraw.chordsから生成）
    ├─ history / future   Undo/Redo用スナップショット（structuredClone・past/futureスタック方式）
    ├─ selection (Derived Cache)
    │    ├─ chordIds        選択中のコードの_id（配列。単一〜複数選択に対応）
    │    ├─ boundaryIndex   chordIdsからbufferを検索して導いた派生値（左境界）
    │    ├─ anchorChordId   Shift+クリック範囲選択の起点
    │    └─ editPoint       挿入位置 { ownerId, measureIndex, slotIndex }（chordIdsと排他）
    ├─ search
    │    └─ { open, query, replaceText, matches, activeIndex, focusRequested }
    ├─ clipboard          編集セッションをまたいで永続化される（意図的仕様か検討の余地あり・Phase87 Findings）
    └─ dirty              未保存フラグ

  Session Layer（analysisSession.js・historyを積まないstate primitive）
      ├─ refreshSelection(session, chordIds?, anchorChordId?)   選択状態の唯一の同期窓口
      ├─ selectRange(session, anchorId, targetId)               Shift+クリック範囲選択のstate計算
      ├─ setEditPointFields() / clearEditPointField()           editPointの確定・解除
      ├─ pushHistory() / undoBuffer() / redoBuffer()            history/future⇄buffer入替
      └─ activateSearchIndex()（Phase90）                       検索結果のwrap-around index計算

  Command Layer（analysisCommands.js・pushHistory()を1回だけ呼ぶ「ユーザー操作1回」単位）
    単一編集
      ├─ splitChordCommand() / updateChordCommand()   コード追加・情報更新の実体（Phase88）
      ├─ deleteChordCommand()                          コードを削除（隣接吸収・自動選択。Phase87）
      └─ moveBoundaryCommand(boundaryIndex, newTime)   境界を書き換える唯一の窓口（Result Protocol対象外・§下記）

    複数編集
      ├─ deleteSelectionCommand()                     複数削除（単一選択時はdeleteChordCommandへ委譲）
      ├─ copySelectionCommand() / cutSelectionCommand()  コピー・切り取り
      ├─ pasteSelectionCommand()                       範囲に合わせて貼り付け（比率ベース）
      └─ mergeSelectionCommand()                       選択範囲を1コードへ結合

    位置編集
      ├─ addChordCommand()                             Add Here / aep-add の分割+リネームを
      │                                                 1トランザクションで実行（[UNDO TRANSACTION INVARIANT]・Phase89）
      ├─ buildPastePlan() / commitPastePlan()           そのまま貼り付け（絶対位置保持・Planning/Applying分離）
      └─ shiftSelectionRange(deltaSec)                  範囲シフト（Forward Wall Model・app.js残置）

    検索・置換（詳細は §14 参照）
      ├─ searchChords(buffer, query)                   pure function・matchIds配列を返す
      ├─ replaceCurrentMatch() / replaceAllMatches()    既存のupdateChordCommand等を利用
      └─ _activateSearchMatch()                         選択+シーク（UI層・app.js残置。
                                                          index計算のみactivateSearchIndex()へ委譲）

  UI Projection
    └─ deriveEditorMode(selection)   selectionから'idle'/'single'/'multi'/'edit-point'を導出する
                                      純粋関数。business logicの分岐条件に使わない。

  Decorator Layer（chartmode.js）
    ├─ Selection Highlight    chartState内、_renderChartGrid()のslotループ内でその場判定
    ├─ Boundary Handle        hover駆動のみ（Phase96で選択駆動版を廃止・統合。
    │                         `.chart-slot--boundary-hover`・app.js `_boundaryDragState`
    │                         がselection非依存でchordId起点にboundaryIndexを導出）
    ├─ EditPoint Marker       setEditPointMarker() / editPointMarker
    │                         （post-hoc DOM patch方式は廃止済み）
    ├─ Collision Indicator    GridViewModelのonsetMap経由（Projection・§9.5参照。Phase92）
    └─ Decorator Inventory    全Decoratorの棚卸し・Intent軸整理（Phase96・下記参照）
```

Derived Cache = 正本から常に再計算できるキャッシュ。正本（chordIds等）が変われば、
このキャッシュ（boundaryIndex等）も必ず再計算するか破棄する（保持したまま放置しない）。

Derived Cacheの例:
  - `selection.boundaryIndex` — `selection.chordIds`から導出
  - `analysisEditor.search.matches` — `search.query`とbufferから導出

### [BOUNDARY INVARIANT]（Phase87で確立）

```
analysisSession.js / analysisCommands.js は DOM / Chart Mode runtime /
audio runtime / toast を直接操作してはならない。
Session/Commandは state mutation と Result返却のみを責務とし、
副作用の実行権限は app.js が持つ。

例外を作らない（1行の副作用呼び出しであってもapp.js側に残す）。
```

### Result Protocol（Phase87で確立）

```
Command Layerの関数は共通のResult形状 { ok, reason?, selectedChordIds?, count? }
を返す。app.js側はr.okとr.reasonを見てtoast可否を判断し、
「エラー文言の所有権はapp.js」という原則が実装レベルでも一貫する。

例外:
  - moveBoundaryCommand(): ドラッグ操作等で1操作中に連続呼び出しされる
    可能性がある低レベルprimitiveのため、number|nullを返す（Result Protocol対象外）
  - buildPastePlan(): pure planning helperのため専用形状
    { ok, reason?, buffer?, newIds? } を維持する
    （commitPastePlan()がこれを受け取り統一shapeへ変換する）
```

### [UNDO TRANSACTION INVARIANT]（Phase89で確立）

```
ユーザーから「1回の操作」と認識される編集は、内部的に複数のbuffer mutation
を伴っても pushHistory() は1回でなければならない。

Phase79のcommitPastePlan（Paste系）で確立した原則を、addChordCommand
（Add Here / aep-add系のコード追加操作）にも適用したもの。
将来「分割+α」のような複合操作を追加する際も、この原則を踏襲する。
```

### getPasteOrigin() の依存方向（Phase87で確立）

```
getPasteOrigin() は内部で getTimeForGridPosition()（chartmode.js）を呼ぶため、
Command Layerへは移さずapp.js残置とした。副作用を持たない問い合わせ関数だが、
「状態操作層がUI描画モジュールに依存する」形は既存のモジュール依存ルール
（§3・chartmode.jsはapp.js経由のみ参照可能）に反するため。
```

### Analysis Editor Invariants

1. **[AE-1]** buffer が編集操作の唯一の対象。project.analysis.raw への直接書き込みは行わない
2. **[AE-2]** project（正本）への反映は保存（saveAnalysisEdit）時のみ行う
3. **[AE-3]** selection.boundaryIndex は _refreshSelection() 経由でのみ更新する（直接書き換えない）
4. **[AE-4]** buffer が丸ごと入れ替わる操作（reset/begin/delete/undo/redo）はすべて _refreshSelection() を呼ぶ
5. **[AE-5]** Undo/Redo は buffer 単位のスナップショット（structuredClone）
6. **[AE-6]** 一括操作（deleteSelection / replaceAllMatches / pasteAbsolute等）は
   内部で複数の変更を行っても _pushHistory() を1回だけ呼ぶ（Undo単位を1操作に保つ）
7. **[AE-7]** selection.chordIds と selection.editPoint は排他。
   editPoint は永続化されない一時的なUI状態であり、選択変化・project切替・
   Chart Mode再構築のいずれかで必ずクリアされる
8. **[AE-8]** Decoratorはselectionから導出されるProjectionであり、
   selection / editPointを変更してはならない（描画専用）
9. **[AE-9]**（Phase82）Editor UIはCanonical Chord（raw）を直接扱ってはならない。
   Canonicalとの変換は`toDisplayChord()` / `toCanonicalChord()`（chords.js）の
   2関数のみを経由する。対象はコード名（chord文字列）のProjectionのみで、
   id/duration/timing等を含むChordオブジェクト全体の変換は行わない

### [BOUNDARY EDIT AUTHORITY]

```
moveBoundary(boundaryIndex, newTime) が境界更新の唯一の窓口。
Invariant: left.end と right.start は常に同じ値になるよう更新する。

個別移動（単一選択）: selection.boundaryIndexが指す境界をmoveBoundary()で動かす。
範囲シフト（複数選択）: shiftSelectionRange()が「選択範囲の直前コードのend」と
  「選択範囲末尾コードのstart」の2箇所のみを可変とする（Forward Wall Model）。
  この2箇所以外は方向に関わらず一切変更しない設計のため、追加の状態管理
  （snapshot/totalDelta等）なしに往復操作の可逆性が保証される。
```

### [DECORATOR ADDITION RULE]

Chart Mode上に新しい装飾（Decorator）を追加する場合、以下のパターンに従う。

```
1. 対象を表すローカル状態をchartStateに追加する（例: editPointMarker）
2. その状態を更新する専用setter関数を新設する（例: setEditPointMarker）
3. 判定は_renderChartGrid()のslotループ内で行う（post-render DOM patchは導入しない）
4. 正本（selectionやeditPoint等）からの導出ロジックはapp.js側に置き、
   chartmode.js側は「渡された値を表示するだけ」の責務に留める

[Phase96での適用例] Boundary Handleは当初この例（boundaryHandleChordId /
setBoundaryHandleTarget）で実装されたが、hover駆動版（Phase95-A2）導入後に
選択駆動版の存在意義が薄れ、Phase96のDecorator Inventory整理で選択駆動版を
廃止した。ドラッグ確定時に渡すchordIdは、selection経由ではなくbuffer
から直接boundaryIndexを導出する方式（app.js `_boundaryDragState`）へ
差し替えている。ローカル状態・専用setterというルール自体は変わらないが、
「どこから正本を導出するか」は実装過程で見直されうる、という実例。
```

### [DECORATOR VISUAL LANGUAGE PRINCIPLE]

```
Decoratorは新しい機能ごとに新しい色を追加しない。
まず既存の視覚言語（色相・濃淡・線幅・形状・表示条件）で区別できないかを検討する。
同一概念（編集対象の階層等）は同系色で階層化し、異なる概念
（Playback=時間軸／EditPoint=挿入位置等）のみ別色を使う。

現在のDecorator視覚言語一覧:
| 要素 | 色 | 形 | 意味 |
|---|---|---|---|
| Playback | 青 | 面（進行） | 再生状態 |
| Selection | 緑（濃） | 面 | 編集対象 |
| Search候補 | 緑（薄・同一トークン流用） | 面（薄い） | 候補 |
| Boundary Handle | Amber | 左線 | 動かせる境界 |
| EditPoint | 紫 | 縦カーソル（点滅） | 挿入位置 |
```

### Decorator Inventory（Phase96で確立）

Chart Mode上に同時に存在しうる視覚装飾（Decorator）の一覧。
新規Decorator追加時は、まずこの表と照合し、既存Intentとの重複が無いか確認すること。

| Decorator | Intent（何を伝えたいか） | Layer | Primary/Secondary | 表示条件 | Exclusive（排他） |
|---|---|---|---|---|---|
| Playhead | 今どこを演奏しているか | Overlay | Primary | 再生中 | 共存可 |
| Active Slot | 今の拍を把握する（Playheadの補助） | Overlay | Secondary | 再生中 かつ 対象slot | 共存可 |
| Active Measure | 小節を見失わない（Playheadの補助） | Background | Secondary | 再生中 かつ 対象小節 | 共存可 |
| 拍線／拍頭 | 拍・小節の区切りを常に示す | Background | Primary | 常時 | 共存可 |
| Selection | 編集対象を示す | Background | Primary | 選択中 | **EditPointと排他** |
| Boundary Handle | 編集可能な境界を示す | Overlay | Primary | 編集中 AND hover AND 左境界あり（曲頭でない） | Selectionと共存可 |
| EditPoint | 挿入位置を示す | Overlay | Primary | selection.editPoint確定時 | **Selectionと排他** |
| Search候補（未アクティブ） | 検索結果の存在を示す | Background | Secondary | 検索中のみ | Selectionが視覚的に勝つ（共存可） |
| Search候補（現在の検索位置） | 今どの検索結果を見ているかを示す | Background | Primary（検索中のみ） | 検索中 かつ 現在地 | Selectionと事実上同一表現（共存可） |
| Collision Indicator | 隠れているコードの存在を警告する | Overlay | Secondary | 衝突時のみ | 共存可 |
| Correction Badge | 解析タイミング補正の状態を示す | Overlay | Secondary（開発者寄り） | 補正時のみ | 共存可 |
| Section Preview | 曲構造（Section）の範囲を示す | Background | Primary（Sectionという独自Intent） | チップクリックでPreview中のみ | Selection/Searchと共存可（selectionとは独立したstate） |
| Mutation Feedback | Undo/Redoでどこへ着地したかを一時的に示す | Background | Primary（着地点という独自Intent） | Undo/Redo直後、短時間のフェード表示後に自動解除 | Undo/Redo直後の開始時点ではSelectionを明示解除するため重ならない（表示中に別操作で新たにSelectionされた場合は共存しうる） |

**[運用ルール] Decorator Usability Audit**
新規Decoratorを追加・変更する際は、Decorator Inventory表への追加に加えて
以下を確認する（Phase96のUIレビューで最も価値があったのは「表示を減らす」
ことではなく「ユーザーが意味を理解できないDecoratorを減らす」ことだった、
という教訓に基づく。表を作った後も形骸化させないための継続運用ルール）:
  ・目的（Intent）は何か
  ・対象ユーザーは誰か（演奏者向け／編集者向け／開発者向け）
  ・初見のユーザーが5秒以内に意味を理解できるか

### [ONE INTENT, ONE PRIMARY DECORATOR]（Phase96で確立）

```
同じIntent（伝えたい意味）を持つDecoratorが複数存在する場合、
そのうち1つだけをPrimaryとし、視覚強度を最大にする。
残りはSecondaryとして、Primaryより明確に弱い表現に留める。

[注記] Primaryは「Chart Mode全体で1つ」ではなく「Intent単位で1つ」。
Intentが異なれば、それぞれが独立してPrimaryを持ってよい
（例: Playhead=「再生位置」のPrimary、Selection=「編集対象」のPrimary、
EditPoint=「挿入位置」のPrimaryは、互いに競合しない別々のIntent）。

新規Decorator追加時は、Decorator Inventoryの「Intent」列を確認し、
既存Decoratorと同じIntentを持っていないか必ず評価すること。
同じIntentが既にPrimaryとして存在する場合、新規Decoratorは
Secondary（弱い表現）として追加するか、既存Decoratorへ統合することを検討する。

例（現在の再生位置という1つのIntentに対して）:
  Playhead       — Primary（唯一の強い表現）
  Active Slot    — Secondary（拍の把握を助けるだけ）
  Active Measure — Secondary（小節を見失わない程度）
```

背景（経緯）: Chart Modeの視覚装飾は個々には正しい役割を持っていたが、
「今どこを演奏しているか」という1つの意味を複数のDecorator（Playhead・
Active Slot・Active Measure）が同時に、かつ同程度の視覚強度で表現していたため、
実際に使う側からは「意味は複数あるはずなのに、知覚上は1種類にしか見えない」
という状態になっていた（Semantic は複数でも Visual が近すぎる、という
UI設計上よくある問題）。個々のDecoratorの実装は誤っていなかったが、
「主役が決まっていない」ことが根本原因だった。

### [VISUAL HIERARCHY]（Phase96で確立）

```
Decoratorは実装上の重要度ではなく、ユーザーが最初に知覚してほしい順番で
視覚強度を決める。視覚強度は Primary > Secondary を維持すること。

architecture.mdには視覚強度の設計意図（Primary/Secondaryの区分）のみを書き、
具体的な実装値（outline alpha値・border-width等）はchart.css側の
コメントに留める（WHAT/HOWの分離。THEME LAYER RESPONSIBILITYと同じ考え方）。

[Search Highlightの事例（Phase97〜98の試行錯誤を経て確立）]
候補が多数同時に表示されるDecorator（Search候補等）では、VSCodeの検索
ウィジェットと同じ「候補は同じ形のまま低い強度・現在地は同じ形のまま
高い強度」という設計に倣う。試行錯誤の過程で、一度は形状（ドット等の
追加装飾）による区別を試みたが、装飾が増えることでかえって画面が
うるさくなり効果も薄かった。最終的には形状を増やさず、候補の強度を
大きく下げることと、その強度値をテーマごとに調整すること
（THEME LAYER RESPONSIBILITY参照）の組み合わせで解決した。
教訓: 強弱だけの区別が機能しない場合、まず装飾を足す前に「弱い方の
強度が本当に十分弱いか」「テーマごとの基準色に対して強度が適切か」を
先に見直すこと。
```

### [THEME LAYER RESPONSIBILITY]（Phase97で確立）

```
theme.cssは色トークン（color / border-color等の値。alphaを含む
rgba()形式の色トークンも対象）を持つ。
Decoratorの状態表現そのもの（あるDecoratorにbackground/outline/
box-shadowを適用するかどうかという判断）はchart.css（Decoratorの
実装側）が責務を持つ。theme.cssで「chart.css側が定義していない
状態表現を追加する」形の上書きは行わない。

[明確化] これは「theme.cssにbackgroundプロパティの値を一切書けない」
という意味ではない。例えば--color-search-candidate-bgのように、
「この色トークンの強さ（alpha）をテーマごとに変える」ことは色
トークンの定義そのものであり許容される。禁止しているのは、
chart.css側の対象Decoratorに存在しない状態表現をtheme.css側だけで
独自に追加・復活させることである。
```

背景（経緯）: chart.css側でActive Measureの背景塗りを廃止したにも関わらず、
theme.cssのsilverテーマ専用オーバーライド（`body[data-theme="silver"] .chart-measure--active`）
に古い`background`定義が独立して残っており、シルバーテーマだけ旧デザインが
復活して見える不具合が発生した（実機検証で発見・修正済み）。原則として、
chart.cssを直せば全テーマへ反映される、という前提を保つための原則。

### [DECORATOR LEGIBILITY PRINCIPLE]（Phase102-Bで採用）

```
CreateChordScoreは鑑賞アプリではなく編集ツールである。Decoratorは
意味の伝達を最優先し、必要であればテーマとの調和より視認性を優先してよい。

運用ルール:
・色相（Hue）はテーマ間で統一し、alpha値・明度のみ背景の明暗に応じて
  調整する（Boundary Handle=Amberの既存パターンを踏襲）
・テーマ間の等価性は「同じRGBA値」ではなく「同じ役割だと一目で
  分かること」を基準とする
・彩度・明度の具体的な選択（原色寄り／中彩度等）は都度の判断に委ねる。
  本原則が定めるのは優先順位（視認性 > テーマ調和）のみ

[THEME LAYER RESPONSIBILITY]（Phase97）との関係:
  [THEME LAYER RESPONSIBILITY]は「色の値をどこで定義するか」という
  責務分離の原則であり、本原則（視認性優先）とは別の関心事。
  2つが競合する場面では本原則を優先する。
```

背景（経緯）: Section Preview（Phase102）が当初Selectionトークンを流用した
結果、重なると判別しづらいという課題が実機確認で判明した。「背景色と調和
させよう」とする微調整では視認性を損なうことが分かり、専用色相（ゴールド系）
へ変更する過程でこの原則を確立した。Section Preview以外の既存Decorator
（Selection / Search Highlight等）への適用可否は`current-issues.md`の
検討事項として別途管理する。

### Boundary Handle統合（Phase96で確立）

```
Boundary Handleは「選択版」（常時表示・selection.boundaryIndex駆動）と
「hover版」（Phase95-A2・hover駆動）の2種類が存在していたが、選択版を廃止し
hover版へ一本化した。理由: Phase95-A2でhoverだけでも境界編集できるように
なった時点で、「選択したから常時ハンドルが出る」という設計の存在意義が
薄れていた（Decorator Inventory棚卸しで発見）。

ドラッグ確定時に渡すchordIdは、selection経由ではなくbufferから直接
boundaryIndexを導出する（app.js: `_boundaryDragState`。selectionとは
独立したephemeral state）。これにより「選択中とは別のコードの境界を
hoverから直接ドラッグする」ケースにも対応している。
```

### Selection Hit-Test統一（Phase97で確立）

```
[HIT-TEST INVARIANT]
コードを表すslot（onset・carry。empty/projectionEmptyは対象外）は、
いずれも自分自身（slotEl）にdata-chord-idを持つ。従来はonsetセルのみ
ラベル（chart-chord-name、セル下部にのみ配置）にdata-chord-idがあり、
セル自身には無かったため、セル上部をクリックするとclosest('[data-chord-id]')
が失敗し、意図せずeditPointへ落ちる不具合があった（実機で発見・修正済み）。

[MEASURE NUMBER HIT-TEST INVARIANT]
.chart-measure-numはposition:absolute + pointer-events:noneとする。
position指定の無い通常ブロック要素のままだと、見た目は右上の小さい
数字だけでも、実際のDOM要素は小節の横幅いっぱいの帯としてレイアウト上の
場所を占有し、chart-slotsより前面でクリック・ホバーを横取りしてしまう
（実機で発見・修正済み）。装飾目的の要素はpointer-events:none等で
クリックを素通りさせることを、今後の新規Decorator追加時にも徹底する。

[POINTER CAPTURE INVARIANT]
setPointerCapture()は「ドラッグが確定した瞬間」まで呼び出しを遅らせる。
pointerdown時点で無条件にcaptureすると、ドラッグしないプレーンな
クリックでも後続clickイベントのe.targetが捕捉元要素に固定され、
data-chord-idを持つ子要素を正しく解決できなくなる（実機で発見・修正済み）。
```

### Phase113 Finding — Section Menu Stacking Context / Hit-Test

```
[MEASURE NUMBER HIT-TEST INVARIANT]（Phase97）と同種の「見た目の位置と
実際にクリックを受け取る要素がズレる」不具合が、Section境界ステッパー
メニュー（.sec-chip-menu）で発見された。ただし原因はPhase97とは異なる。

Phase97: 装飾要素のDOM占有面積が見た目より広く、クリックを横取りしていた
Phase113: CSSのtransformがstacking contextを生成する仕様により、
          子要素のz-index指定がその外側の比較に一切参加できなくなっていた

.sec-chip--previewing（Phase107・transform: translateY(1px)、Preview中
チップの押し込み表現）は、position/z-indexの値に関わらずtransform:
none以外を持つだけで新しいstacking contextを生成する。この結果、
内部の.sec-chip-menuに設定されたz-index:20は「.sec-chip--previewingが
作る箱の中」でのみ有効になり、#section-barと#chart-grid（.chart-slot）
という外側の比較には参加できなくなっていた。#section-bar自体は
position:static・z-index:autoのままだったため、#chart-grid
（同じくz-index:auto）との間で明確な優劣が付かず、.chart-slotが
クリックを受け取ってしまっていた。

教訓: 兄弟要素同士でz-indexを比較させたい場合、比較させたい階層自体
（今回は#section-bar）に明示的なposition+z-indexを持たせる必要がある。
子要素だけにz-indexを与えても、途中の要素がtransform等で独自の
stacking contextを作っていると、その効果は外側に伝播しない。

修正は#section-bar側（position: relative; z-index: 10）で行い、
.sec-chip--previewingのtransform（Phase107のUX表現）自体は変更して
いない。詳細はhandover_phase113.md参照。
```

### Search Engine: Enharmonic対応（Phase97で確立）

```
[SEARCH ENHARMONIC INVARIANT]
searchChords()の比較はnormalizeEnharmonic()（chords.js）を通した
正規化キー同士で行う。findChord()（CHORD_DB lookup）・表示・保存には
一切使わない（enharmonicを統合しないという既存方針は変えない。
検索マッチングという1箇所のみの例外）。

背景: Capo往復変換（画面表示 → toCanonicalChord()）の結果、
transposeRoot()の出力表記（シャープ/フラットどちらで返すか）は
「入力文字列にb/#が付いているか」に依存するため、bufferの実際の綴りと
異なる表記になるケースがあった（例: buffer='Eb', capo適用後の画面表示
'B'を検索語として入力 → toCanonicalChord('B',+4)='D#' となり、
'D#' !== 'Eb' で一致しない）。音は同じでも綴りが違うだけで検索が
機能しなくなる、異名同音特有の不具合だった（実機・実データで確認済み）。

[既知の制約] 検索欄は「画面に表示されている名前」で検索する設計であり、
実音（canonical）そのものを直接入力すると、capo分の変換がもう一度
適用されて別の音になる（バグではなく設計上の入力仕様）。実音そのもので
検索したいという需要があれば、将来的な機能拡張として別途検討する
（current-issues.md Future Features参照）。
```

### Section Subsystem（Phase98〜108）

```
Verse / Chorus のような曲構造単位（Section）を扱うAnalysis Editorの
サブシステム。詳細設計・データモデル・ライフサイクルは section-model.md
（[DOCUMENT AUTHORITY]・Sectionサブシステムの設計判断を集約する
設計ドキュメント）を参照する。本節では実装済みの構成要素の対応関係と、
Section機能から確立した設計原則のみを記載する。
```

**実装の対応関係**（S→A→B→Preview→Persistence→History→Navigation→
Boundary Editor→UX Polish→Boundary Reassignmentの各段階）

| 段階 | 内容 | Phase | 実装箇所 |
|---|---|---|---|
| S. Specification | データモデル・境界コード増減ルール・Invariants確定（Design Freeze） | 98 | section-model.md |
| A. Session Layer | `validateSectionInvariants()` / `reconcile()` / `getSections()` | 100-A | analysisSession.js |
| A. Command Layer | `createSectionCommand` / `renameSectionCommand` / `updateSectionBoundaryCommand` / `deleteSectionCommand` | 100-A | analysisCommands.js |
| B. Editor UI | Section Bar・作成ダイアログ・Rename/Delete管理メニュー | 101-1〜3 | app.js |
| Preview Decorator | selectionとは独立したChart Mode上のハイライト（`_previewSectionId`） | 102・102-B | app.js / chartmode.js |
| Persistence | `analysis.raw.sections`。既存の`saveAnalysisFile()`等はAPI無変更のまま対応 | 103 | analysisLoader.js / app.js |
| History Integration | Section系4コマンドをpushHistory()経由でUndo/Redo対象化。history/futureのスナップショット形状を`{ buffer, sections }`へ拡張 | 104 | analysisSession.js / analysisCommands.js |
| Navigation | Section Barのチップクリックで選択+スクロール（[NAVIGATION OWNERSHIP]確立） | 105 | app.js / chartmode.js |
| Boundary Editor UI | Section▼メニューへ境界ステッパーを追加。`updateSectionBoundaryCommand()`を初めてUIから接続 | 106 | app.js |
| UX Polish | Preview解除方式の見直し（専用ボタン→チップ再クリックのトグル方式） | 107 | app.js |
| Boundary Reassignment | 境界コード削除時の隣接コードへの自動付け替え（単一削除のみ・[BOUNDARY REMAP AUTHORITY]確立） | 108 | analysisSession.js / analysisCommands.js |
| Compound Mutation Boundary Resolution | 複数選択削除・Mergeへ対応拡大。`reconcile()`のFactsを刷新（[COMPOUND MUTATION BOUNDARY RESOLUTION PRINCIPLE]・[SECTION EXTENT GUARD]確立。[BOUNDARY REMAP AUTHORITY]を統合・廃止） | 109 | analysisSession.js / analysisCommands.js / app.js |
| Compound Mutation Boundary Resolution（Paste対応拡大） | pasteSelectionCommandへ対応拡大。replacement FactsをreplacementFirstChordId/replacementLastChordIdへ拡張し、delete/merge/pasteを統一的に扱えるように（Ctrl+V/buildPastePlan経路は対象外） | 110 | analysisSession.js / analysisCommands.js |
| Compound Mutation Boundary Resolution（Ctrl+V対応拡大） | buildPastePlan()/commitPastePlan()（そのまま貼り付け）へ対応拡大。単一コード内完結ペーストという新しいMutation topologyも、既存Facts（N=1特殊系）で表現可能と確認。reconcile()自体は無変更 | 111 | analysisCommands.js |
| Section UX | 日本式Section種類プリセット／日本式・English切替、種類変更時のSection名連動、Sectionチップのドラッグ並べ替え。[SECTION ORDER INDEPENDENCE]を確立し、`reorderSectionCommand()`を追加 | 140 | app.js / analysisCommands.js / css/analysis-editor.css |
| Section Deletion Preview（merge限定） | merge実行前にSectionへの影響を予測し、削除される見込みがある場合のみ確認モーダルを表示。`_evaluateSectionMutation()`をreconcile()と共有し判定ロジックの二重実装を回避（[MERGE FACTS SINGLE SOURCE]・[PREDICTION SCOPE INVARIANT]確立） | 114 | analysisSession.js / analysisCommands.js / app.js / modals.js |

**データモデル**（詳細は section-model.md §4）

```javascript
Section = { id, type, name, startChordId, endChordId }
```

**Authority Scope**：Analysis Editor Session限定（`session.sections`。Runtime Authority）。
永続化先は `analysis.raw.sections`（Persistence Authority）。両者の関係は
[PERSISTENCE OWNERSHIP PRINCIPLE]（下記）に従う。

**[SECTION SESSION CONSISTENCY INVARIANT]（Phase100-Aで確立）**

```
Sectionコレクションは必ず getSections(session) 経由でのみ読む。
呼び出し側（Command Layer / Renderer / UI）はSectionの整合性修復
（reconcile）を行ってはならない（修復責務はreconcile()のみに集約する）。
```

**[SECTION ORDER INDEPENDENCE]（Phase140で確立）**

```
Section表示順はChart上の位置と独立している。

Sectionチップの並べ替えは、Analysis Editor Sessionの
session.sections配列の順序だけを変更する。
startChordId / endChordId、SectionのChart上の範囲、Preview対象、
スクロール位置は変更しない。

表示順を保持するための別モデル（displayOrder等）は作らない。
表示順のAuthorityはsession.sectionsの配列順のままとする。

reorderSectionCommand()はこの変更の唯一のCommand入口であり、
バリデーション通過後・実際の変更直前にpushHistory()を1回だけ行う。
```

**[MUTATION SEMANTICS]（Phase109で確立・Phase110でpasteSelectionCommandへ拡張・
Phase111でbuildPastePlan()/commitPastePlan()へ拡張）**

```
Compound Mutation（delete/merge/paste）がSectionへ与える影響は、
Mutationの種類によって意味が異なる。

delete（消滅・N→0）: 削除された領域を代表する新しい実体は生まれない。
  境界はブロック外側の生存コード（leftSurvivorId/rightSurvivorId）
  へ逃がすだけでよい。

merge（置換・N→1）: ブロックが1つの新しいコード（replacement）に置き換わる。
  このコードがブロックの全領域を「代表」するため、Section境界が
  ブロックの一部だけでなくブロック外まで巻き込んでいないかの確認
  （[SECTION EXTENT GUARD]）が必要になる。
  replacementFirstChordId・replacementLastChordIdは同一値
  （生成物が1個のため）。

paste（置換・N→M）: ブロックが複数の新しいコード列に置き換わる。
  mergeと同じくブロックの全領域を「代表」するため[SECTION EXTENT
  GUARD]の対象となるが、生成物が複数個であるため、新ブロックの
  先頭・末尾を別々の値（replacementFirstChordId/
  replacementLastChordId）として扱う（mergeはN→1のため両者が
  常に同一値になる特殊系）。pasteSelectionCommand（範囲に合わせて
  貼り付け）・buildPastePlan()/commitPastePlan()（そのまま貼り付け・
  Phase111で対応）の両方が該当する。

  buildPastePlan()（そのまま貼り付け）では、paste時間領域と既存bufferの
  時間的交差に応じて、1回のMutation内に以下3パターンが混在しうる。
    ・fully-inside（既存コードを完全に内包）→ 消滅
    ・片側overlap（既存コードの片端のみ接触）→ id維持のまま短縮
      （Sectionから見てid消滅がないため対象外）
    ・両側overlap（1つの既存コードがpaste領域を完全に包含）
      → 元id消滅・左右2つの新idへ分断
  このうち両側overlapは、firstChordId=lastChordId（分断される
  既存コードのid）というN=1の特殊系として、既存のreconcile()
  Factsモデルの範囲内で表現できる。reconcile()自体への変更は不要。

この区別により、duration吸収（_pickAbsorbingNeighbor()の方向選択。
音楽的なタイミング処理）とSection境界のremap方向は完全に独立した
別問題として扱われる。
```

**[COMPOUND MUTATION BOUNDARY RESOLUTION PRINCIPLE]（Phase109で確立・
[BOUNDARY REMAP AUTHORITY]（Phase108）を発展的に統合・廃止）**

```
reconcile()はbuffer上の隣接関係からSectionの付け替え先を推測しない。
Mutation（delete/merge/paste）が「何を削除し、その領域を何が代表するか」
という事実を、呼び出し元（Command Layer）が明示的に渡さなければ
ならない。

reconcile(session, {
  removedChordIds?: Set<chordId>,
  leftSurvivorId?:  chordId | null,
  rightSurvivorId?: chordId | null,
  replacement?: {
    firstChordId: string,
    lastChordId: string,
    replacementFirstChordId: string,
    replacementLastChordId: string,
  },
})

[背景] 削除後のbufferだけでは「消えたIDの隣に何があったか」を判別
できない（bufferは削除後の状態しか保持しない）。この制約はSectionが
絶対時間を持たない設計（section-model.md §3）から導かれる本質的な
制約であり、実装の都合による制限ではない。

[SCOPE] removedChordIds / replacement.firstChordId・lastChordIdは、
1つの連続したMutation blockに由来することを呼び出し元が保証する
前提で成立する。非連続selectionや複数block同時Mutationにはこの
判定をそのまま適用してはならない。

[実装範囲] deleteChordCommand（単一削除）・deleteSelectionCommand
（複数選択削除）・mergeSelectionCommand（結合）・
pasteSelectionCommand（範囲に合わせて貼り付け）・
buildPastePlan()/commitPastePlan()（そのまま貼り付け・Phase111）の
5経路が対応する。

判定順序（Sectionごとに独立評価）:
  1. [SECTION EXTENT GUARD]（下記）→ 該当すれば即Case C
  2. start・endの両方が削除された
     → replacementがあり完全一致
       → Section生存（startChordId=replacementFirstChordId、
         endChordId=replacementLastChordId。mergeのようにN→1の
         場合は両者が同一値のため実質的に単一IDへの代入と同じ結果）
     → それ以外（pure delete、または一致しないmerge/paste）→ Case C
  3. startのみ削除された → replacement.replacementFirstChordId、
     なければrightSurvivorId（どちらも無ければCase C）
  4. endのみ削除された → replacement.replacementLastChordId、
     なければleftSurvivorId（どちらも無ければCase C）
  5. どちらも削除されていない → 無変化（§4.3ケースA）

引数を渡さない呼び出し（getSections()経由の通常の読み取り時）は、
従来通り無効なSectionを削除する（§4.3ケースC）のみを行う。これにより
reconcile()の冪等性（[INVARIANT]・analysisSession.js側のコメント参照）
は維持される。

Phase108のchordIdRemap（Map<oldChordId, newChordId>）は完全廃止した。
「ブロック全体に1つのsurvivorを対応付ける」という設計では、複数
Sectionが同時に影響を受けるケースや、mergeがSection外を巻き込む
ケースを正しく表現できないことが実機検証で判明したため。

Phase109のreplacementChordId（単数）も完全廃止した。単数の実体では
Paste（N→M）で新ブロックの先頭と末尾が異なるコードになるケースを
表現できないため（Phase110・実装詳細はhandover_phase110.md参照）。
```

**[SECTION EXTENT GUARD]（Phase109で新設・Phase110でpaste対応）**

```
Compound Mutation（merge/paste）がSectionの意味領域（interior）を
超えて外側のコードまでMutation対象に含んでいる場合、Sectionは
部分remapではなく削除される（deleteは「領域を代表する実体」を
生成しないため、この種の拡大は原理的に起こらず対象外。
[MUTATION SEMANTICS]参照）。

extendsLeft  = startRemoved && replacement &&
               replacement.firstChordId !== section.startChordId
extendsRight = endRemoved && replacement &&
               replacement.lastChordId !== section.endChordId

extendsLeft || extendsRight → Case C（Section削除）

[用語の区別] firstChordId/lastChordIdはMutation前の削除対象
ブロックの先頭・末尾（EXTENT GUARDの判定に使う）。一方
replacementFirstChordId/replacementLastChordIdはMutation後に
生成された新ブロックの先頭・末尾（Section境界のremap先としての
み使う）。両者を混同しないこと。

merge/paste範囲がSectionの意味領域とぴったり一致する場合は
Section生存（startChordId=replacementFirstChordId、
endChordId=replacementLastChordId。mergeはN→1のため両者が
同一値になる）。deleteには適用しない
（[MUTATION SEMANTICS]参照。deleteには「領域を代表する実体」が
存在しないため、この種の拡大は原理的に起こらない）。
```

**[MERGE FACTS SINGLE SOURCE]（Phase114で確立）**

```
merge操作に関するMutation Facts（削除対象ID・置換後の新IDなど）の
組み立ては、analysisCommands.js の `_buildMergeFacts()` のみが行う。

  mergeSelectionCommand()        実行用。_buildMergeFacts()の戻り値を
                                  そのままbuffer書き換え・reconcile()へ使う
  previewMergeSectionImpact()    予測用。_buildMergeFacts()の戻り値を
                                  そのままpredictSectionImpact()へ渡す

両者は互いに独立してFacts（selectedIds/indices/blockIds等）を
再計算しない。これにより「予測時と実行時でFactsの解釈がズレる」
リスクを構造的に排除する。

[背景] merge実行前にSectionへの影響（[SECTION EXTENT GUARD]による
削除）をユーザーへ警告するUX（current-issues.md「merge実行でSectionが
削除される場合の確認UX未実装」）を実装する際、予測用のFacts生成ロジックを
別途新設すると、実行用ロジックとの間で将来の改修時に乖離するリスクが
あった（ChatGPTレビューで指摘）。

将来、delete/pasteにも同様の事前予測UXを追加する場合、
`_buildMergeFacts()`と同じパターン（Command Layer内に
`_build{Command}Facts()`を1つだけ持ち、実行・予測の両方から呼ぶ）を
踏襲すること。
```

**[PREDICTION SCOPE INVARIANT]（Phase114で確立）**

```
predictSectionImpact()（analysisSession.js）はMutationの成否判定を
行わない。Mutationが実行可能かどうか（選択件数・連続性等）は、
各Command Layer側のFacts生成関数（例: _buildMergeFacts()）の
戻り値（ok/reason）が担う。predictSectionImpact()の責務は、
「実行可能なMutationがreconcile()に与える影響（削除される見込みの
Section）を予測する」ことのみに限定される。

また、predictSectionImpact()はreconcile()と同じ判定ロジック
（_evaluateSectionMutation()）を共有する。EXTENT GUARDを含む判定を
predict側で独自に再実装しない（[SECTION SESSION CONSISTENCY
INVARIANT]と同種の「判定ロジックの一元化」原則）。

[LIMITATION] predictSectionImpact()はMutation実行後のbuffer状態を
前提とするinvariant検証（validateSectionInvariants）は行わない。
実行前時点ではMutation後の新しいIDがbuffer上にまだ存在しないため。
判定できるのは[SECTION EXTENT GUARD]由来の削除のみ（mergeにおいて
実質唯一の削除トリガー。reconcile()側の最終invariantチェックは
実行後の安全網として引き続き機能する）。
```

**[SECTION HISTORY INTEGRATION]（Phase100-Aで確立・Phase104で解消）**

```
Section系4コマンド（createSectionCommand / renameSectionCommand /
updateSectionBoundaryCommand / deleteSectionCommand）は、Phase104で
pushHistory()を呼ぶよう統合された。呼び出し位置は既存Command
（deleteChordCommand等）と完全に同じ規則（バリデーション通過後・
実際の変更の直前）に揃えてある。

対応方法: history/futureのスナップショット形状を、buffer単体から
{ buffer, sections } へ拡張した（analysisSession.js の
_snapshotSession()・pushHistory()/undoBuffer()/redoBuffer()）。
buffer・sectionsはそれぞれ独立にstructuredCloneされるため、
一方の変更がもう一方へ波及することはない。

[Phase103での関連修正だった内容の解消] Phase103時点ではdirty（未保存
変更の有無）とhistory（Undo記録）が独立した責務として扱われ、
Section系コマンドはpushHistory()を呼ばずにstate.dirty = trueのみを
個別に呼んでいた。Phase104でpushHistory()呼び出しに統合したことで、
この個別dirty設定は削除し、既存コマンドと同じくpushHistory()内の
session.dirty = trueへ一本化した（二重管理の解消）。

[app.js側への影響確認（Phase104）] undoEdit()/redoEdit()は
undoBuffer()/redoBuffer()の戻り値がtrueであれば_refreshEditorView()
を呼ぶという既存フローのまま変更不要だった。_refreshEditorView()が
無条件にrenderSectionBar()を呼ぶため、undo/redo後のSection Bar再描画は
自動的に行われる。Section Preview（_previewSectionId）・▼メニュー
（_openSectionMenuId）の残留防止ガード（_syncSectionPreviewVisibility /
_syncSectionMenuVisibility）もrenderSectionBar()末尾から呼ばれる
既存の仕組みのため、undo/redoによるSection消滅にも自動的に対応できる
（Phase102・101-3で確立済みの仕組みがそのまま機能した）。

[Phase106で解消済み] updateSectionBoundaryCommand()はPhase104時点では
app.js側から呼び出すUI（境界編集UI）が未実装のため実質的に到達しない
状態だったが、Phase106でSection▼メニューへ境界ステッパーUIが追加され、
初めて実際に呼び出されるようになった。Section Previewが有効な状態で
境界がUndo/Redoされた場合のPreview側chordIds（Derived Cache）追随も
Phase106の実機検証で確認済み（handover_phase106.md参照）。
```

### Section Navigation（Phase105で確立・Phase107で挙動更新）

Section Barのチップクリックは、Preview表示（Phase102）とNavigation
（現在選択中のSectionへ移動する・Phase105）を兼ねる。

```
チップクリック
    ↓
既にPreview中の同じSectionか？
    ├─ Yes → Preview解除（トグルOFF・Phase107）
    └─ No  → _previewSectionId 更新（Navigation Target）
              ↓
              scrollToChord(section.startChordId)  ← chartmode.js（DOM Navigation）
              ↓
              setSectionPreview(...)                ← 結果としてのPreview表示
```

**[NAVIGATION OWNERSHIP]**

```
scrollToChord() は「指定されたchordIdを表示位置へスクロールする」
だけを責務とする。Section/Playback/Preview/Selectionを一切知らない。
Navigationの判断はapp.jsが行い、chartmode.jsは
Rendering / DOM Navigationのみ担当する（[DECORATOR ADDITION RULE]と
同じ「正本の導出はapp.js・chartmode.jsは渡された値を扱うだけ」という
既存原則をNavigation（スクロール）にも適用したもの）。

NavigationとPlayback（updateChartPlayback()内のscrollIntoView・
chartState.lastScrolledMeasure）は完全に独立しており、互いのstateに
触れない。
```

チップの再クリックによる解除（トグルOFF）は、専用の「解除」ボタンを
追加せず、チップ1つに1つの操作面を保つ（UI引き算方針。Phase107）ための
意図的な設計。

### Mutation Feedback（Phase119で確立）

Undo/Redo実行後、Phase118の`computeMutationFocusChordId()`が返す
着地点chordIdへ`scrollToChord()`するだけでなく、対象コードのセルを
短時間パステル背景でフェード表示する（VSCodeのUndo/Redo演出に
倣った挙動）。

```
undoEdit() / redoEdit()
    │
    ├─ buffer swap（既存・Phase86-2）
    ├─ focusChordId = computeMutationFocusChordId(prevBuffer, newBuffer)
    │                 ← Phase118から無変更。Single Source of Truthとして
    │                   再利用するのみで、本フェーズでは一切変更していない
    │
    ├─ Selectionを明示的に解除する
    │     _refreshSelection([]) / setSelectedChordIds([])
    │
    ├─ setMutationFeedback(focusChordId)   ← chartStateへ反映（render前）
    ├─ _refreshEditorView()                ← 1回目render（Feedback付き）
    ├─ scrollToChord(focusChordId)
    │
    └─ MUTATION_FEEDBACK_DURATION_MS 経過後（app.js側のsetTimeout）
          clearMutationFeedback()
          _refreshEditorView()             ← 2回目render（Feedback消去）
```

**[設計方針] Selectionの明示解除**

Undo/Redo実行時、選択状態を必ず空にする（`_refreshSelection([])`）。
これにより、Undo/Redo直後の開始時点ではMutation FeedbackとSelectionが
同一セルで重ならない。ただしこれは常時排他を保証するものではない。
表示中に別の操作（コードクリック等）で新たにSelectionされた場合は、
両者が同一セルに共存しうる（他操作によるMutation Feedbackの即時解除は
意図的に実装していないため）。

**[設計方針] タイマーの所有者はapp.js**

表示時間（`MUTATION_FEEDBACK_DURATION_MS`）の管理はchartmode.js側に
持たせない。chartmode.jsは「渡された値を表示するだけ」の責務に留め
（[DECORATOR ADDITION RULE]）、「いつまで表示するか」というUI
lifecycleの制御はapp.js側の`_mutationFeedbackTimerId`が持つ。連続
Undo/Redoでは既存タイマーを`clearTimeout()`してから新しい対象へ
張り直すことで、多重発火や古い対象への誤クリアを防ぐ。

**[EDITOR RESET AUTHORITY]の適用**

`resetAnalysisEditor()`はMutation Feedbackのtimer・Authority
（`_mutationFeedbackChordId`）・Projection（`chartState.mutationFeedbackChordId`）
をまとめてクリアする（Selection/Search/Section Previewと同じ「唯一の
リセット窓口」）。ただしここではrenderChartMode()を呼ばない。
`resetAnalysisEditor()`の呼び出し元（`endAnalysisEdit()` /
`saveAnalysisEdit()`）が直後に必ずrender系関数を呼ぶため、ここで
追加のrenderを行うと無駄な二重描画になる。

**[色] 新規token**

`--color-mutation-feedback-bg`（theme.css・3テーマ共通）。既存の
Playback（青・継続的なoverlay）ともSelection（緑・持続的な面）とも
色相・使われ方の両方で区別する（[DECORATOR VISUAL LANGUAGE
PRINCIPLE]）。彩度・明度はテーマごとに個別調整している（EditPoint・
Selectionが辿った既存の調整パターンを踏襲）。

### Section再設定（Phase150）

Section設定のやり直しを、Draft（作業コピー）の上で行うUX。Draftは `analysisEditor` のSectionとは独立しており、Draftの編集は、採用するまで `session.sections` にも保存済みのSectionにも反映されない。ただし開始前に、未保存のコード編集があれば保存を確認する（下記）。この保存は再設定をキャンセルしても取り消されない。

```
入口: startSectionReconfiguration()（app.js。解析編集モード中・bufferが空でないことが前提）
  ├─ 開始前の確認: 未保存のコード編集がある場合のみ（hasSectionCodeEdits()でbufferと保存済みchordsを比較）
  │     OK         → saveAnalysisEdit()で現在のコード・Sectionを保存し、編集を再開して続行
  │                  （Undo履歴はリセットされ、後で再設定をキャンセルしても保存は取り消されない）
  │                  保存に失敗した場合、または編集を再開できない場合は、再設定を開始しない
  │     キャンセル → 再設定を開始しない
  ├─ 既存Sectionなし → 候補を生成してStage1から開始
  └─ 既存Sectionあり → カバー率と推奨を示して選択
        OK（既存を活かす）        → 既存SectionをDraftに取り込み、Stage2から開始
        キャンセル（最初から設定）→ 候補を生成してStage1から開始

候補生成: detectSectionBoundaries() → createDraftFromBoundaries() → buildSectionsFromDraft()
          （タイミングモデルが使えない場合は、曲全体を1つのSectionとする）

Stage1（sectionReconfigurationModal.js）⇄ Stage2（sectionOverviewModal.js）
          同一のRuntime上のDraftを共有する（Stage切替でDraftを作り直さない）

採用: _adoptSectionReconfigDraft()（app.js）
        → prepareDraftForAdopt()        … Draftキーの検査・診断・時系列順への整列・Section集合の検証
        → replaceSectionsFromDraftCommand()（analysisCommands.js・Command Layer）
                                         … pushHistory()を1回呼び、session.sectionsを置換
        → 採用（未保存）。永続化は従来のAnalysis保存経路（raw.sections）
```

- Draft専用のUndo/Redoは、採用後のAnalysis EditorのUndo/Redoとは別に持つ。採用そのものはAnalysis Editorの履歴に1回分として積まれる。
- 再設定Runtime（`createReconfigRuntime()`）は、モーダルの開閉状態・Draft・音声スナップショット・再生世代を持つ。破棄は `teardownReconfigRuntime()` に集約し、戻り値は持たず状態のリセットのみを行う。
- 新しいNamed Invariantは追加しない。既存の設計（[AE-2]（保存まで正本へ反映しない）・[UNDO TRANSACTION INVARIANT]（1操作でpushHistory()は1回）・[BOUNDARY INVARIANT]（Command LayerはDOMに触れない））の範囲で実装されている。詳細は `section-unification-architecture-design.md` と `handover/active/handover_phase150.md` を参照。

### [PERSISTENCE OWNERSHIP PRINCIPLE]（Phase103で明文化）

```
ownership（生成元）と storage location（保存場所）は
必ずしも一致させる必要はない。

保存場所は、永続化スキーマとの整合性・既存APIとの互換性・
変更範囲の最小化を優先して決定してよい。ownershipの違いは
コード変更ではなく、ドキュメントコメント（[OWNERSHIP]）で
明文化すれば十分に伝わる。

[適用例] Sectionはユーザー定義の構造メタデータ（generation: User）
だが、raw.chords/beats/downbeats（generation: ChordMini）と同じ
analysis.raw配下（raw.sections）に保存する。既存の永続化スキーマ
（rawを丸ごとPOSTする1回の保存経路）を維持し、saveAnalysisFile()
等のAPI変更を避けるための判断（詳細はhandover_phase103.md参照）。

将来 lyrics / bookmarks / annotations / AI metadata 等の
ユーザー定義メタデータが追加される際も、この原則に従って
保存場所を判断できる。
```

### [EDITOR RESET AUTHORITY]（Phase103で明文化）

```
Analysis Editor終了時に破棄すべきephemeral stateは、
必ず resetAnalysisEditor()（唯一のリセット窓口。Cancel / Save成功 /
Project切替 / Chart Mode終了のすべてがここを経由する）に集約する。

編集中限定の新機能（selection/search/Section Preview等）を追加した
場合、対応するreset処理を同時にここへ登録すること。

[発見の経緯] Phase102で追加されたSection Preview（_previewSectionId）
がこの窓口への登録から漏れており、編集終了後も非編集のChart Mode表示に
ハイライトが残留するバグとしてPhase103の実機検証で発見された
（詳細はhandover_phase103.md参照）。
```
Provenance Backfill（Phase127）
既存プロジェクトのraw.provenance（hasContentEdit / hasStructureEdit）を
遡及的に補完する仕組み。手動実行（「ファイル▼」→「編集状況を再判定」）。

責務分離（Phase127-F②で確立）:
  Content Migration（🟡 hasContentEdit）
    「オリジナルインポート内容から変化したか」の1回限りの判定。
    contentEditBackfill（Migration State）で管理し、一度判定した
    プロジェクトは再評価しない。

  Structure Sync（🔵 hasStructureEdit）
    「今この瞬間、raw.sectionsが存在するか」という現在状態からの
    導出値。Migration Stateとは独立に、実行のたびに現在状態との
    一致を検査する（検査する＝毎回保存する、ではない。既に一致
    していれば書き込みは発生しない）。

    hasStructureEditは「ユーザーがSectionを手動編集した」という
    操作履歴の証明ではなく、「現在Section構造が存在する」という
    現在状態から導出されるProvenance表示である。

両者の判定結果は、変更がある場合に限り1つのraw.provenanceへ
マージした上で、saveAnalysisFile()を1回だけ呼んで書き込む
（Single Writerの原則を保つため、2回に分けて書き込まない）。
[BACKFILL NON-DESTRUCTIVE INVARIANT]（Phase127-Fで確立・Phase127-F②で拡張）
バックフィルは既存プロジェクトのProvenance関連状態
（raw.provenance / contentEditBackfill / provenanceSummary）
を観察・補完する処理であり、それ以外のデータを一切変更しない。

  ・Section / chords / beats / downbeats / capo / key / tempo /
    lines / title / audio 等、provenance以外のデータには
    一切書き込まない

  ・raw（analysis/{id}.json）への書き込みは、読み込んだ時点の
    バージョン（generatedAt）をbaseVersionとしてサーバーへ送り、
    その後に他の保存が入っていないかを確認した上でのみ行う
    （saveAnalysisFile()のbaseVersion引数・server.py側の
    楽観的並行性制御）

  ・conflict（読み込み後に他の保存が入っていた）が検出された場合、
    🟡🔵両方の判定結果を破棄し、次回のバックフィル実行時に
    自然に再評価する（一部だけ確定させない）

  ・analysisFile自体の読み込みに失敗した場合（loadAnalysisFile()は
    ファイル不在・JSON破損・fetch失敗を区別せず一律nullを返す）も、
    恒久的な'unavailable'として確定せず、次回に再試行する
    （一時的な通信エラーの可能性を否定できないため）

バックフィルという「まとめて多数のプロジェクトを処理する」性質の
操作が、ユーザーの通常編集フローと衝突して既存データを壊さないための
安全設計である。
---

## 13. Authority Index

このプロジェクトの各状態について、「唯一の正本（Authority）」と「唯一の更新窓口（Single Writer）」の対応表。

Authorityには2種類ある。区別が必要な行は「種別」列に明記する。
- **Persistence Authority**: ディスク/DB上の永続データの正本
- **Runtime Authority**: メモリ上の実行時状態の正本（永続化とは別の関心事）

[AUTHORITY INDEX SCOPE]
Authority Indexには永続状態または唯一の正本のみを掲載する。
Runtime Projection・Derived Cache・Decorator状態はAuthorityではなく、
各Authorityから導出される一時状態として扱う（下記「13.1 Runtime Projection」参照）。

| 対象 | Module | Authority | 種別 | Single Writer |
|---|---|---|---|---|
| Project core data | project.js | Project Repository | Persistence | `saveProjectToDB()` |
| Analysis（raw/repairRule） | analysisLoader.js | analysis/ 内の1ファイル（論理キーはprojectId・実ファイル名はProjection。[ANALYSIS FILE RESOLUTION]） | Persistence | `saveAnalysisFile()` |
| Section（session.sections） | analysisSession.js | Analysis Editor Session | Runtime | `createSectionCommand()` 等4コマンド（analysisCommands.js） |
| Section永続化（raw.sections） | analysisLoader.js | analysis/{id}.json | Persistence | `saveAnalysisFile()`（Analysis本体と同一。raw丸ごとPOST時に含まれる） |
| 境界（コード間の時刻） | app.js | Analysis Editor | Runtime | `moveBoundary()` |
| 選択状態（chordIds/boundaryIndex/anchorChordId） | app.js | Analysis Editor | Runtime | `_refreshSelection()` |
| 挿入位置（editPoint） | app.js | Analysis Editor | Runtime | `setEditPoint()` / `clearEditPoint()` |
| クリップボード | app.js | Analysis Editor | Runtime | `copySelection()` |
| 検索入力状態（query/replaceText） | app.js | Analysis Editor | Runtime | `openSearchBar()` 等（search.query/replaceText） |
| 起動時の復元対象 | app.js | Restore Authority | Runtime | `updateLastOpenedProject()` |
| 再生速度 | audio.js | Playback | Runtime | `setSpeed()` |
| Asset読み込み状態 | app.js | assetState | Runtime | `setAudioLoaded()` / `setChordLoaded()` |
| Seek位置 | app.js | `aEl.currentTime`（audio要素） | Runtime | `seekTo()`（mutation boundary。chartmode.jsはconsumerでありwriterではない） |
| project.lines への変更（実行時） | app.js | app.js | Runtime | （app.js経由の各編集API） |
| project.lines の永続化 | project.js | Project Repository | Persistence | `saveProjectToDB()` |

既存の詳細な説明は各セクション参照：§4（assetState）／§9（timing pipeline authority、特に「playback authority 3層分離」§9のaEl.currentTime authority）／§11・§12（Project Repository・Analysis Editor）。

原則として、Authorityを持たないモジュールは状態を所有しない。状態変更はSingle Writerのみが行う。

---

### 13.1 Runtime Projection

以下は正本（Authority）ではなく、Authorityから都度導出される一時値である。
直接書き換えてはならない。正本が変化した際、これらは再計算されるか破棄される。

| Projection | Derived From | 導出関数 |
|---|---|---|
| editorMode | selection | `deriveEditorMode(selection)` |
| chartState（hover先のboundary対象） | pointerover対象chordId | `_setupBoundaryHoverEvents()`（Phase95-A2。selection非依存） |
| _boundaryDragState | ドラッグ対象chordId | `_getChordBufferIndex(chordId)`経由でboundaryIndexをその場導出（app.js。Phase96で選択駆動版から差し替え） |
| chartState.editPointMarker | selection.editPoint | `setEditPointMarker()` |
| chartState.searchMatchIds | analysisEditor.search.query + buffer | `setSearchMatches()` |
| analysisEditor.search.matches | analysisEditor.search.query + buffer | `searchChords(buffer, query)`（Phase97よりnormalizeEnharmonic()経由の比較） |
| GridViewModel slot.hiddenCount（Phase92） | measure.slots[].onsets（衝突数） | `resolveCollision()`呼び出しに付随する集計（normal pathのみ・§9.5参照） |
| chartState.sectionPreviewChordIds | _previewSectionId（app.js ephemeral）+ Section.startChordId/endChordId | `setSectionPreview()`（Phase102。selection/searchとは独立したstate。resetAnalysisEditor()でのクリアが必須・[EDITOR RESET AUTHORITY]参照） |
| chartState.mutationFeedbackChordId | _mutationFeedbackChordId（app.js ephemeral） | `setMutationFeedback()`（Phase119。computeMutationFocusChordId()の戻り値のみを入力とする。タイマーによる自動解除・resetAnalysisEditor()でのクリアが必須・[EDITOR RESET AUTHORITY]参照） |

[PROJECTION AUTHORITY INVARIANT]
Projectionの更新窓口（setEditPointMarker()等）はchartmode.js側に置かれるが、
「いつ・何から再計算するか」の判断（正本からの導出ロジック）はapp.js側が持つ。
chartmode.js側は「渡された値を表示するだけ」の責務に留める（[DECORATOR ADDITION RULE]、§12参照）。

---

## 14. Search Engine

### 14.1 Overview

Analysis Editorに、コード進行に対する検索・置換機能を提供するサブシステム。
目的は「特定のコードが曲のどこに出てくるか」を素早く見つけ、必要なら一括で修正できるようにすること。

```
query
  ↓
searchChords()
  ↓
matches
  ↓
activeIndex
  ↓
_activateSearchMatch()（選択+シーク）
  ↓
selection
  ↓
Decorator（Search Highlight）
```

Engine（見つける）とUI層（選択+シークする）は分離されている。
`searchChords()` は pure function であり、将来ライブラリ検索・歌詞検索等が
同じ「buffer→matchIds」の考え方を再利用しやすい設計になっている。

[Phase90] `_activateSearchMatch()`内のindex計算（wrap-around処理と
`search.activeIndex`確定）は`activateSearchIndex()`（analysisSession.js・
Session Layer）へ抽出済み。selection同期・Chart Mode同期・audio seek・
DOM再描画は無変更でapp.js側に残置している（検索移動はbufferを変更せず
historyも積まない「navigation」のため、Command Layerではなく
Session Layerに分類される・§12参照）。

### 14.2 Search State

```javascript
analysisEditor.search = {
  open,             // 検索バーの開閉状態
  query,            // 検索文字列（Authority）
  replaceText,      // 置換文字列（Authority）
  matches,          // 検索結果のchordId配列（Derived Cache）
  activeIndex,       // 現在アクティブな検索結果のindex
  focusRequested,    // 開いた直後の自動フォーカス制御用
  replaceUndoPending, // 置換直後のCtrl+Z境界判定用フラグ（Phase115。14.4参照）
}
```

| 対象 | 種別 |
|---|---|
| query / replaceText（検索入力状態） | Authority |
| matches / activeIndex | Derived Cache（query + bufferから導出） |
| replaceUndoPending | Ephemeral（置換欄フォーカス時のCtrl+Z解釈を切り替えるためだけの一時フラグ） |

### 14.3 Search Flow

```
User Input（検索欄への入力）
  ↓
search.query 更新
  ↓
searchChords(buffer, query)   ← pure function・buffer（実音・正本）のみ対象
  ↓
search.matches 更新
  ↓
searchGoToNext() / searchGoToPrev() / F3 / Shift+F3
  ↓
_activateSearchMatch(index)   ← 選択+シーク（UI層）
  ↓
selection.chordIds 更新 + aEl.currentTime 直接設定
  ↓
Decorator（Search Highlight・Selection Highlightの薄い版として表現）
```

検索対象はbuffer（実音・正本）のみ。capo変換後の表示名は対象外
（Capo-aware Editingは将来の独立フェーズ候補・current-issues.md参照）。

### 14.4 Replace

| コマンド | 対象 | Undo単位 |
|---|---|---|
| `replaceCurrentMatch(newName)` | 単体置換。既存の`updateChord()`をそのまま呼ぶ | 1操作 |
| `replaceCurrentAndAdvance(direction)` | 置換して次/前へ。置換欄のEnter/Shift+Enterから呼ばれる | 1操作 |
| `replaceAllMatches(newName)` | 一括置換。bufferへ直接書き込み、`_pushHistory()`は1回だけ | 1操作（[AE-6]準拠） |

置換はSearch Engine自身のロジックを持たず、既存のEditing Commands
（updateChord等）を呼ぶか、bufferを直接操作した上でAE-6（Undo1操作の原則）
に従う。Projectへは一切触れない（bufferのみを操作する、という
Analysis Editor全体の原則[AE-1]をそのまま踏襲する）。

**置換直後のCtrl+Z境界（Phase115で確立）**

```
グローバルCtrl+Zハンドラは、テキスト入力中はブラウザ標準のUndoへ処理を譲る
（`inTextInput`ガード。既存の意図的設計）。この通常ロジックは変更していない。

置換欄（`replaceInput`）にフォーカスが残ったままのCtrl+Zだけは例外として扱う。
`replaceCurrentMatch()`成功時に`replaceUndoPending`をtrue化し、
「フラグ ∧ フォーカスが置換欄にある」の両方を満たす場合のみアプリ側の
`undoEdit()`を発火させる。フラグは置換欄への手動入力でのみクリアする
（Undo実行時には消費しない）ため、フォーカスが置換欄にある限りCtrl+Z連打で
複数件の置換を1件ずつ多段Undoできる。

フォーカス条件を必須とすることで、置換後に別UIへフォーカスを移した場合は
自動的に例外が無効化され、そのUIの標準Undoを誤って奪うことはない。
```

### 14.5 Search Invariants

```
[SEARCH-1] matches は buffer + query から常に再計算できる（Derived Cache）
[SEARCH-2] Replace系コマンドは buffer のみを変更する（project.analysis.rawには触れない）
[SEARCH-3] 検索結果のSelectionは、既存のselection authorityにそのまま乗る
           （検索専用のselection機構は持たない）
[SEARCH-4] Searchはplayback authority（aEl.currentTime）を直接更新できるが、
           これは_activateSearchMatch()経由のみ（既存のseekTo系mutation boundaryと同一）
[SEARCH-5] Search Highlightは専用色を持たない（[DECORATOR VISUAL LANGUAGE PRINCIPLE]、§12参照）。
           Selectionの濃淡（薄いalpha・細枠）で「候補」を表現する
```
