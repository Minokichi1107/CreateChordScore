# 現在の課題・バックログ

> 最終更新: 2026-12-03（Phase150のF-2／F-3が未実装であることを明記）。
> 既存の未解決事項と新たに確認した残課題を、GitHub Issueの状態に合わせて整理し、
> 解決済みの実装事項はCurrent Issuesへ残さず、対応するhandover / phase-statusへ寄せる。
> 本ファイルは現在認識している未解決課題（Current Issues・Technical Debt・UI改善）を管理する。
> 将来の新機能・構想は「5. Future Features」で管理する（README `[FILE SCOPE INVARIANT]` に準拠）。

---

## 0. Issue番号ルール（Phase127 closeoutで確立）

```
[ISSUE ID AUTHORITY]（Phase127で確立）

今後、新規Issueの番号はGitHub Issue番号を正式なIDとして使用する。

背景: 本ファイルは長らく独自の内部採番（Issue #26, #27, #28...）を
使ってきたが、GitHub Issues併用開始（Phase125）以降、両者が別々に
採番される二重体系になっていた。Phase127完了時のGitHub Issue監査で、
内部の「Issue #28」（Decorator視認性の話）とGitHub上の実際の
「Issue #28」（別件・パネルボタン文字見切れ）が完全な別内容で
偶然番号が衝突していることが発覚した。これは実害（誤参照）を
伴う具体的な事例であり、番号体系の統一が必要と判断した。

運用:
  ・今後の新規Issueは、必ずGitHub Issue番号で記載する
    （例: 「GitHub Issue #103」「GitHub #104」）
  ・既存の内部番号（Issue #26/#27/#28等）は歴史的記録として維持し、
    遡及的に書き換えない（過去の会話・コミットメッセージ・handoverが
    参照する番号の対象を将来も変えないため。既存の
    [ISSUE NUMBER GAP TOLERANCE]と同じ考え方の延長）
  ・内部番号とGitHub番号が偶然同じ値になっても、それは無関係な
    別Issueである可能性を常に疑うこと（#28の実例を参照）
  ・GitHub上に対応するIssueが存在する内部項目には、判明した時点で
    「GitHub Issue #N」を注記する（新設のみで足り、内部番号自体は
    変更しない）
```

---

## 1. バックログ（優先順）

### Issue #27 — メタリックテーマ描画方式の見直し
状態: 検討中
目的:
- 描画負荷低減
- CSS複雑化抑制
- モバイル安定化
- テーマ拡張性向上

方向性:
- CSS + テクスチャのハイブリッド方式
- filter / backdrop-filter 依存削減
- semantic token体系は維持

備考: 本格化した場合は `docs/theme-rendering-architecture.md` へ昇格

---

### Issue #28（内部番号。GitHubの#28とは無関係な別Issue） — Decorator視認性優先原則の既存Decoratorへの適用確認（Phase102-Bで発見）

> [注記・Phase127完了時の棚卸しで発見] この項目の番号「#28」は本ファイルの
> 内部採番であり、GitHub Issue #28（「ウインドウを分割または小さくした時に
> 上部パネルのボタンの文字が見切れる問題」・closed）とは全くの別内容。
> 番号が偶然衝突しているだけなので混同しないこと（「0. Issue番号ルール」参照）。

状態: 検討中
目的:
- [DECORATOR LEGIBILITY PRINCIPLE]（architecture.md §12・Phase102-Bで採用）を、
  Section Preview以外の既存Decoratorにも適用すべきか判断する
- 「テーマとの調和」を主眼に設計された可能性のある既存色（Selection /
  Search Highlight等）が、実際の編集作業で視認性の課題を抱えていないか棚卸しする

対象候補:
- Selection Highlight / Search Highlight（同系色の濃淡による表現）
- EditPoint / Collision Indicator / Correction Badge
- provenance-dot--content（🟡）が、silver/blueテーマで`--color-amber-rgb`
  （Phase78由来の暗色定義）を継承しているため、暗めの茶色に見える
  （Phase127-E①の実機確認で発見。実害は軽微だが確認候補とする）

方向性:
- 単独では優先度が低いため、次回のTheme Audit（README.md運用ルール参照）と
  合わせて実施する

---

## 1.5 Debug Session Recorder — Diagnostic Timeline v1 凍結後の保留事項

> Phase123-C2をもってDiagnostic Timelineを「v1」として一区切りとし、凍結した。
> 以下は通常のOpen issueとは区別し、「実運用でバグ調査に使ってみて不足が
> 判明した場合にのみ」着手する。机上の追加はしない
> （`debug-recorder-design.md` [RECORDING ADOPTION CRITERIA]参照）。
> 理由: デバッグ機能自体の開発が目的化することを避け、Phase124以降は
> アプリ本体の機能・UX改善へ復帰するため。

### render経路・参照元の識別の拡張（残スコープ）
状態: 保留（Mutation-triggered rangeのみPhase123-C2で実装済み）
内容: Section Preview等の非Mutation renderへの拡張、
`[RENDER PATH VISIBILITY]`の完全な適用。

### repairRule / capo変更の記録
状態: 保留
根拠: repairRule変更→render巻き戻り（Phase120）／capo変更→検索異常
（Phase97）。それぞれ独立した実バグ根拠を持つ。

### セッションlifecycle（begin/end/save/cancel）の記録
状態: 保留
根拠: dirty/reset漏れ（Phase103・Section Preview残留バグ）。

---

## 2. Current Issues（未解決の問題・バグ・既知の設計ギャップ）

### Git運用 — ローカル main の保留コミット（2026-10-24 判断済み）
状態: **判断済み・公開保留。通常の整理では再検討しない。**

2026-10-24時点で、ローカル `main` は `origin/main`（`2e37dca`）より7コミット先行している。以下の7コミットは意図してローカルに保持し、現時点ではGitHubへpushしない。

- `35d9099` — `test: preserve analysis session regression tests`
- `cad4ef3` — `docs: archive one-time analysis ID migration tools`
- `0a0c72b` — `chore: add section data inventory script`
- `c03fed0` — `Merge branch 'main' of https://github.com/Minokichi1107/CreateChordScore`
- `1624462` — `Merge remote-tracking branch 'origin/main'`
- `65ef7ea` — `docs: archive analysis chord ID migration record`
- `57274c3` — `chore: track audio duration export script`

運用ルール:
- 通常のローカル整理・ブランチ整理・作業開始時の状態確認では、`main` が `origin/main` より先行していることだけを理由に、この7コミットを再度問題提起しない。
- この7コミットを削除・作り直し・リベース・pushしない。現在の保留判断のまま保持する。
- 再検討するのは、ユーザーが明示的にGitHubへの公開または統合を検討するよう依頼した場合のみ。
- 将来コミットが追加されても、先行コミット数だけで判断せず、上記の短縮SHAでこの保留対象を識別する。

この項目は未解決の製品課題ではなく、再議論を防ぐための**判断済みGit運用記録**である。



### 開発プロセス

#### GitHub Issue #117 — 開発プロセスの省力化候補を検討する（Phase133〜136の経験から）
状態: 試行中。Task運用の確定ルール化・廃止は未決定。

Phase144では、Task（作業単位）の開始時に「目的／触る・触らない／完了条件」をIssueに記載する最小運用を試した。
Issue #120の調査Taskはクローズ済みで、別Chat/別AIでもIssueだけから目的・結論・残件を読み戻せることを確認した。

未確認・次の検証:
- [ ] 同じファイルを変更する実装Taskを並行させない運用が実際に機能するか。
- [ ] 作業途中の短い状況記録が引き継ぎを改善するか、負担を増やさないか。
- [ ] Task運用の試行結果を踏まえ、Issueの状態記録とhandoverの責務分担を再評価する。

新しいTask台帳や必須の追加工程は作らない。詳細な合意・試行記録はGitHub Issue #117とPhase144 handoverを参照する。

### Chart Mode 系

#### GitHub Issue #177 — タッチ操作の受け入れテストリストを整備する
状態: Open。タッチ操作のテスト計画・実施状況の管理を担当する。Phase148の実機タッチ未確認事項は本Issueへ集約し、Phase148のクローズ条件から分離した。現時点でアプリ全体のタッチ不具合が確認されたという意味ではない。

- 実機・ブラウザ環境ごとの受け入れテスト項目と確認結果を整備する。
- 未実施・対象外・不合格を区別し、未検証を合格扱いしない。
- 再現可能な不具合が見つかった場合は、テスト計画と分けて個別Issue化する。
- 詳細: https://github.com/Minokichi1107/CreateChordScore/issues/177

#### 未登録課題 — Chart Modeヘッダーの幅超過（400px viewport）
状態: 未トリアージの観測。Phase148で発見し、mainでも再現したが、Phase148のモーダル変更が原因ではない。具体的にどのUI要素のどの挙動がユーザー向けの不具合に当たるかは未特定のため、現段階ではIssue化しない。

- viewport（表示領域）幅400pxでヘッダーの`scrollWidth`（スクロール幅）が406pxとなることを確認。
- 関連候補: `.header-right`、`.menu-group`、`.menu-trigger`、`#tap-btn`。原因箇所とユーザー影響は未確認。
- 再現条件・視覚的な影響・操作上の支障を特定できた場合に、Issue化を再検討する。

### GitHub Issue #130 — Chart ModeにおけるChord / Beat / Measure Projection（コード・拍・小節の投影）の根本的な再評価
状態: 大テーマとして調査開始・実装未着手

目的:
- Chart Modeで、Chordの実時間位置と、Beat / Measureとして人間が読む音楽構造をどのように同時に扱うべきかを、実曲データと実画面を基に段階的に再評価する
- これは単一機能の実装Issueではなく、Phase135〜136で進めたBeat / Measure / SlotとContinuous Projection（実時間連続投影）の考え方を含む、Chart Modeの基盤的なテーマとして扱う
- Issue #130自体を一つのPhaseで完結させることを目標にせず、調査結果に応じて個別のSub-issue / Design / Implementationへ分解する

背景:
- Phase132〜136で、Chordを固定的にBeat / Slotへ吸着させるのではなく、ChordMiniの実時間位置を尊重して表示する方向へ進めた
- 現在のChart Modeでは、同じ4/4小節内でもChordが拍線の途中に表示されるケースがある
- 一方、コード譜サイトを参照して手修正すると、コード名を拍に合わせた位置へ修正することが多い
- その修正が「音源上の実際のコードチェンジ時刻」を表しているとは限らないため、少なくとも以下を区別する必要がある
  - Measure Boundary（小節境界）が実曲と合っていない
  - Beatの解釈が実曲と合っていない
  - ChordMiniのChord実時間位置が解析誤差を含んでいる
  - Chordの実時間は正しいが、コード譜としては拍位置へ寄せるほうが自然
  - 実時間位置と記譜上の拍位置を、同じ画面上で両立させるProjection（投影）が必要

現時点の扱い:
- Chordの実時間位置を原則保持する方向は維持する
- Chordを機械的にBeatへ吸着させることを既定解には戻さない
- Beat / MeasureはChordとは別の音楽構造として扱う
- 「Chord間隔からMeasure長を決める」「Chordを必ず拍へ吸着する」などの単一ルールは、実曲調査前には採用しない
- 上記は現時点の仮説であり、Issue #130で確定仕様とはしない

まず調べること:
1. 実曲におけるChord / Beat / Measure Boundaryの関係を複数曲で観察する
2. Chart Modeで「コード位置がずれて見える」ケースを分類する
3. コード譜サイトで人間が修正する位置と、音源上の実時間位置の差を確認する
4. Measure Boundaryを修正すべきケースと、Chord位置を修正すべきケースを分離する
5. 現在のContinuous Projection（実時間連続投影）が、どこまでこの両立を表現できているか確認する
6. 結果をもとに、必要ならBeat / Measure / ProjectionのTechnical Design（技術設計）を再評価する

未決定:
- ChordをBeatへ吸着するか
- Measure長をChordチェンジから導出するか
- Measure Boundaryをどの情報から決めるか
- コード譜上の「読みやすい位置」と音源上の「実時間」をどう両立するか
- 自動補正をどこまで行うか
- repairRule / TimingModel / Continuous Projectionをどう拡張するか

関連:
- #101 — 一小節8ビートの偶数拍を小節頭に設定した際の表示上の空白
- #45 — Chart Mode 小節頭ズレ（timing failure taxonomy）
- #109 — Beat Cursorのテンポが曲途中で大きく変わって見えるケース
- #129 — Chart Mode：曲全体の小節頭をずらす補正を検討する

#129はPR #159で実装がmainへマージ済み。現在は対象外条件の通知、旧アプリ互換性、CI結果の確認が残るためOpen。これは未着手の仮説ではなく、実装後の受け入れ確認を管理するIssueである。詳細は docs/issue129-technical-design.md とIssue本体を参照する。

方針:
**焦らず、大きな枠組みから整理する。**

### Phase133〜136から引き継ぐGitHub Issue

#### GitHub Issue #101 — 一小節8ビートの偶数拍を小節頭に設定した際の表示上の空白
状態: 未対応・原因調査待ち
内容: 一小節8ビートの2拍目・4拍目など、曲中の途中の拍を小節頭として設定すると、
表示上の小節先頭に1拍分の空白が生じることがある。既存の小節頭補正ロジックとの関係を
調査する。GitHub Issue #45（Chart Mode 小節頭ズレ問題）と関連するが、同一原因とは
まだ確定していない。

#### GitHub Issue #109 — Beat Cursorのテンポが曲途中で大きく変わって見えるケースの横断調査
状態: 調査保留（サンプル収集中）
内容: 「瞳をとじて」でDetected Beat密度が曲途中で約半分になる現象が再解析でも再現した。
現時点では解析異常・Half-time / Double-time的構造・Playhead / Slot実装の関与を断定しない。
`raw.beats`は直接変更せず、類似症例を蓄積してから横断比較する。

#### GitHub Issue #129 — 曲全体の小節頭をずらす補正（実装済み・受け入れ確認待ち）
状態: 実装はPR #159でmainへマージ済み。未完了の受け入れ確認があるためOpen。

確認済み: 先頭の短い小節の表示、#101の局所補正との置き換え・解除、保存/再読み込み、再生、シーク、小節クリック、Fit Pasteの基本動作。scratch検証は24曲・4/4・432ケースの範囲で完了。

残っている確認:
- [ ] 4/4以外および beat-only（拍のみ）モードで補正が保存されず、対象外理由がユーザーに通知されることを実画面で確認する。
- [ ] 旧アプリでの表示・再保存の挙動を確認し、互換性リスクを記録する。確認前は旧アプリから再保存しない。
- [ ] PR #159のCI（継続的インテグレーション）結果を確認する。取得できない場合は未確認と明記して扱いを判断する。

詳細な設計・確認範囲は docs/issue129-technical-design.md と https://github.com/Minokichi1107/CreateChordScore/issues/129 を参照。#101は別Issueとして引き続きOpen。

#### GitHub Issue #170 — 弱起曲の検出・表示・補正に関する課題（親Issue／必要時に再調査）
状態: 意図的保留。実曲で具体的な表示・編集上の不具合が確認された時点で再開する。

- 現在の弱起関連の仕組みは削除・変更しない。
- 「夢光年」は弱起の検証対象として使えず、冒頭区間のテンポ誤認の可能性があるが原因未確定。
- 「POP STAR」も現時点では弱起として扱う根拠が確認できず、調査対象から除外。
- 再開時は、対象曲・解析データ・操作手順・期待結果と実際の結果を記録する。
- 関連Issue: #81、#101、#129。

#### Issue #45 — Chart Mode 小節頭ズレ（timing failure taxonomy）
状態: Type B対応済み・Type A/C/D未対応

> [注記・Phase127完了時の棚卸しで発見] この内部番号「#45」は
> GitHub Issue #45と実際に一致する（本文内容も同一）。GitHub側は
> 2026-06-24に一度「completed」としてcloseされていたが、Type A/C/Dが
> 未対応であるため、現在のIssue管理上は未完了と判断し、2026-09に
> reopenした。「Type Bのみ対応してcloseした」という意図的な区切り
> だった可能性は排除できないが、本文に明記が無く確認できないため、
> 安全側に倒してreopenした（たかっちさんの判断）。

| Type | 原因 | 対処状況 |
|---|---|---|
| Type A | beat tracking collapse（beats = downbeats 完全一致） | 未着手（手動修正UIが必要） |
| Type C | beats 半テンポ / 粒度異常 | 未着手（手動修正UIのみ） |
| Type D | 局所 drift → 全体伝播 | 発生ケース収集中（現状未発生） |

次のアクション候補:
- Type D: 発生ケース収集後に repair: true で効果検証
- Type A/C: 手動修正UI設計フェーズ（大規模・将来）

#### Pickup Measure（Collision可視化・Phase91-92で対応・pickup measureは未対応）
状態: normal path対応済み（Phase92・Collision Indicator P1 v1）・pickup measureは
visual compression collisionの意味論整理待ちのため適用対象外
内容: 個別移動ボタンでコードの幅を極端に狭めた（duration≈0だが0ではない）状態で
aep-add（中間点分割）を実行すると、生成された2つのonsetがChart Modeの量子化グリッド
（1slot幅）より遥かに短い間隔にあるため、buildGridViewModel()で同一slotIndexへ
量子化される。render直前のresolveCollision()がこの衝突を1件に絞り込む際、
confidence→duration→time（後発優先）の順で片方を選ぶ（chartmode.js内の既存仕様）。
中間点分割は必ず2つのonsetが同一durationになるため、time タイブレーク（tie-break）により
「後発onset」が常に採用され、条件が揃えば必ず・決定的に再現する
（Phase91実測ログで確認済み）。データはanalysisEditor.buffer上には正しく存在しており、
消えるのはChart Mode描画（GridViewModel projection）上のみ。
対応（Phase92）: normal pathの衝突slotに`hiddenCount`をGridViewModelへ持たせ、
Rendererが`.chart-slot-collision`（Amber系ドット・title属性「+N hidden chord(s)」）を
表示するようにした（[DECORATOR VISUAL LANGUAGE PRINCIPLE]準拠・新色追加なし）。
hiddenCountはnormal pathのslot projection時のみ付与される（pickup measureでは
付与されない）。これにより「無言で消える」問題は解消し、「表示は1つだが他に隠れているコードが
あると分かる」状態になった。
残課題: pickup measure（`mode==='full'`かつ小節0）は対象外。`remapPickupOnsetMap()`
による視覚圧縮衝突（Stage2 collision）は同一slot衝突（Stage1）と意味論が異なるため、
今回は意図的にスコープ外とした（architecture.md §9.5
「PICKUP COLLISION SCOPE INVARIANT」参照）。

#### 原因未特定の「緑の棒」バグ
状態: 観察中（原因未特定）
内容: 編集終了・保存後、または編集中に別プロジェクトへ切り替えた際、画面上に緑の細い
縦線が残ることがある。静的コード確認では原因を特定できなかった。次回発生時に
`window.__CS_DEBUG__.chart` と、Analysis Editorの現行debug/observability
手段で取得できるselection状態をコンソールで取得し、事実ベースで原因を
切り分ける方針。

#### Boundary Handle Dragのpointercancel経路が未検証
状態: 未検証（Phase93で発見・Phase95-A2まで継続保留）
内容: 実機検証は「通常クリック」「8px以上ドラッグ＋Undo」「ドラッグ後click握りつぶし」
のみ実施済み。`pointercancel`（ウィンドウ外へのドラッグ・OSジェスチャ介入等での発火）は
実機で一度も踏んでいない経路。`_endGridBoundaryDrag()`は`pointerup`と共通処理のため
理論上は問題ないはずだが、未検証である旨を明記しておく。

#### Chart Modeで画面に何も表示されなくなる事象
状態: 未確認・原因未特定（Phase123-A実機検証中に発見）
内容: Analysis Editor編集中、bufferLengthは残っていたはずだがChart Mode上に
コードが一切表示されない状態が発生した（スクリーンショットあり）。Phase123-A
の変更（Recorder記録の追加のみ）が直接の原因である可能性は低いと考えられるが
未調査。次回発生時、`window.__CS_DEBUG__.chart`等で状況を確認する方針
（既存の「原因未特定の緑の棒バグ」と同様の扱い）。

#### 分割表示時にSectionメニューがヘッダーメニューより背面に表示される（GitHub #88）
状態: 未対応・原因未特定
内容: ブラウザをタブの分割表示（左右分割）にした状態でSectionメニューを開くと、
ヘッダー付近のUIと重なる位置でメニューがヘッダーメニューの背面に回る。備考として
「ブラウザの分割表示時に発生するUIレイヤー（z-index/stacking context）関連の問題」
と推測されている。Phase113で対応した`.sec-chip--previewing`のtransform起因
stacking context問題（アーキテクチャ§12「Phase113 Finding」参照）とは**別の
再現条件**であり、同一原因と決めつけずに別途調査する。

#### 小節頭補正変更後にChart表示が編集前の状態へ戻る（GitHub #80・要確認）
状態: 観察中・原因未特定（2026-08-14報告）
内容: Analysis Editorで解析編集モード中に小節頭補正（repairRule）を変更すると、
Chart Modeの表示が編集前の状態に戻ることがある。Undoすると表示が戻る。
`analysisEditor.buffer`自体が失われているのか、Chart Mode projectionのみが
古いのか未切り分け。

**要確認**: 症状の文面がPhase120で対応した「小節頭補正変更後のChart表示巻き戻り
バグ修正」（`getCurrentChordSource()`を経由しない再描画が原因・修正済み）と
酷似している。本Issueの報告日はPhase120完了より後のため、(a) Phase120修正の
リグレッション、(b) Phase120では対応しきれなかった別経路、のいずれかの可能性が
ある。次回再現時、`window.__CS_DEBUG__.timing`とAnalysis Editor debug情報から
事実ベースで切り分ける（Issue本文にも同方針の記載あり）。

#### capo change 無効化（intermittent・GitHub #59）
状態: 再現待ち
内容: 条件は「長時間使用後 / ChartMode経由 / ended近辺」。state/chain系の原因は
否定済み。再現条件が絞り切れておらず、次回発生時の状況記録が必要。

#### Chart Mode hover tooltipのscrollWidth判定に理論上の不正確さがある可能性（Phase128前半で発見）
状態: 未確認・優先度低
内容: `.chart-chord-name`のscrollWidthが「文字の実際の幅」ではなく「要素自体の幅
（carry-forward表示用に広げた箱の幅）」を返すケースがあることが判明した
（短いコード名が複数スロット分の広い箱に入っている場合）。Chart Modeの
コンテキストメニュー機能ではこの問題を座標ベース判定（`elementsFromPoint()`）に
置き換えて解消済みだが、既存のhover tooltip（Phase67）自体は依然として
scrollWidthを使用したままであり、理論上は同じ不正確さを持つ可能性がある。
ただし実害の報告は無く、hoverの場合は「同じコードの継続表示領域内で同じ
コードのtooltipが出る」だけで目立つ不具合にはなりにくいと推測される。

#### Chart Modeからのダイアグラム登録は複数カスタムvariantの選択に非対応（Phase128前半で発見）
状態: 未対応・優先度低（意図的な現状の割り切り）
内容: 1つのコード名に複数のカスタムvariant（_idを持つ登録）が既に存在する場合、
Chart Modeの右クリック経由では最初に見つかったものが編集対象になる。Chart Mode側には
variantを選択するUIがないため。通常画面の右パネルでは複数variantを一覧・個別編集
できるため、必要であれば通常画面側から編集する。将来variant選択UIが必要になれば
別途検討する。

### Debug Session Recorder 系

#### splitChord()が未使用のデッドコードである可能性
状態: 未確認・優先度低（Phase121で発見）
内容: app.js・chartmode.jsのどちらからも呼び出し箇所が見つからない。
Debug Recorder実装時に発見。削除するか、将来のカーソル位置分割機能で
使う予定があるか確認が必要（コード内コメントには「将来カーソル位置分割を
追加する場合もsplitChord()自体は変更不要」との記載があり、意図的に
残されている可能性もある）。

#### TAPモード（#tap-overlay）のz-index未確認
状態: 未確認・優先度低（Phase121で発見）
内容: Debug Recorderのインジケータ（#debug-rec-indicator）実装過程で、
演奏モード（z-index:9999）表示中にインジケータが隠れる問題を発見・修正した。
同種の問題がTAPモードでも起きないか、次回TAPモード表示中にAlt+Rの動作を
確認すること。

#### macOSでAlt+R（Option+R）が特殊文字を生成する可能性
状態: 未確認・要Mac実機確認（Phase121で発見）
内容: Recording Start/Stopのショートカットとして`Alt+R`を採用したが、
macOSのキーボード配列によっては`Option+R`が`®`という特殊文字を生成し、
`e.key`が`'r'`ではなく`'®'`として渡ってくる可能性がある（既存の`Alt+N`が
抱える制約と同種。keybindings.md参照）。開発環境がWindows中心のため
今回は確定させず、Mac実機での確認が取れ次第keybindings.mdへ反映する。

#### `deleteChord`/`updateSectionBoundary`のCommand拒否記録が実機未検証
状態: 検証保留（優先度低・Phase123-Aで発見）
内容: Mutation Attempt Recordingのうち、`deleteChordCommand`の「最後の1つ」
拒否・`updateSectionBoundaryCommand`の`start-after-end`拒否は、実機で拒否
イベントの発生そのものを確認できていない。前者はPuppeteer/人間実機とも
未検証（同一パターンの`deleteSelection`は動作確認済み）。後者はUI側の事前
ガード（境界ステッパーのdisabled制御）により通常操作では到達しないことが
判明済み。実用上のリスクは低いと判断し、優先度低として記録のみ行う。

#### Drag無移動時、既存`ok:true`仕様によりRender Eventが記録される
状態: 既知事項・低優先度（Phase123-C2で発見）
内容: 境界ハンドルを押してすぐ離した場合（実際には一度も`renderChartMode()`
が実行されない）でも、`_boundaryDragState.lastMoveOk`が未設定のため`ok:true`
と判定され、Render Eventが1件記録される。Phase123-A（Mutation Attempt
Recording）で確立された既存の`moveBoundary`判定仕様（クリックのみもok:true
扱い）を踏襲した結果であり、Phase123-C2では変更しない。修正する場合は
Phase123-Aの判定条件自体の見直しが必要（C2のスコープを超える）。

### Analysis Editor 系

#### AddChord / transpose / undo state contamination（GitHub #44）
状態: 未着手・原因未特定（2026-05-22報告・Phase39 chordEntry subsystem分離後に発生）
内容: コード置換・挿入・Undo操作の組み合わせ時に、transpose/session stateが
actual token mutationへ漏れている疑い。症状: (1)自動登録されたコードが消える
場合がある (2)コード置換開始→AddChordでコード挿入→カポ移調がズレた状態で
挿入→Undo実行→カポ表示だけ戻りtoken state/palette stateが不整合になる場合がある。
疑われる責務境界: preview transpose state ／ palette transpose state ／
actual inserted chord token ／ undo snapshot stateの4者が分離されるべきところ、
どこかでownership leak/transient state contaminationが起きている可能性。
懸念: 今後予定されているkeyboard-first chord entry・insertion cursor・
simile token・bars[]移行の導入時にstate explosionを起こすリスクがあるため、
早期のownership整理が望ましいとIssue本文に記載あり。

#### [Known Limitation] replaceCurrentAndAdvance()のbackward方向の簡略化
状態: 意図的な仕様（バグではない）
内容: 置換によりコード名がqueryと一致しなくなると、matches配列は1つ前に詰まる。
forward方向（Enter）は自然に正しく動作するが、backward方向（Shift+Enter）では
詰まった分だけ1件飛ばす可能性がある。利用頻度と補正実装コストを比較し、現段階では
仕様として許容した。実害が出るようなら再検討する。

#### clipboardのセッションスコープ未検討
状態: 未対応（実害なし・Phase86-2/87で発見）
内容: analysisEditor.clipboardは`beginAnalysisEdit()`/`resetAnalysisEditor()`の
どちらでもクリアされず、編集セッションをまたいで保持される（「アプリ内
クリップボード」に近い挙動）。意図的な仕様か検討の余地あり。

### restore lifecycle 系

#### beat cursorが一瞬停止して数ビートジャンプする
状態: 観察中（原因未特定）
内容: 再生中、beat cursorが一瞬停止した後、数ビート先へジャンプすることがある。
audio playback自体は正常（カーソル描画のみの問題）。毎回同じ位置で再現しない。
仮説候補: main thread blockage（autosave serialize / layout reflow）またはframe
scheduling delay。現時点は現象記録フェーズ（診断には「5. Future Features」の
`__CS_DEBUG__` perf instrumentation が前提となる）。

### Library / Environment 系

#### localhost:8767 が読み込み中のまま開かないことがある
状態: 再現性確認中
内容: 読み込みを中止して再度読み込むと比較的早く開く。再現条件の特定が必要

### Provenance / 表示メニュー 系（Phase127-D'で発見）

#### Chart コード図メニューの✔初期同期漏れ（潜在的不整合）
状態: 未確認・実害未確認
内容: 表示メニューの「✔ Chart コード図」項目は、`_updateChartDiagMenu()`が
起動時（DOMContentLoaded）およびメニューを開く際の`updateViewMenuChecks()`
どちらからも呼ばれておらず、トグルボタンをクリックした直後にのみ更新される。
HTML側に`✔`がハードコードされておりデフォルト値（true）とたまたま一致して
いるため、現状ユーザー影響は確認されていない。「見落としの発見」であり
「修正すべきバグと確定したもの」ではない、という表現の区別を維持する
（Phase127-D' Design A実装中に発見。同種の見落としを繰り返さないよう、
新規追加した編集状況表示トグルには初期同期処理を明示的に実装済み）。

---

## 3. UI改善

### 演奏モードの繰り返し表示
状態: 未対応
内容: 繰り返しが行の下に表示されて見づらく、「×N回」表記も削除操作との視覚的衝突がある。Simile記号（𝄋）の使用を検討

### Library一覧の長い曲名ellipsis位置の固定（Phase127-D'で発見）
状態: 未対応
内容: 長い曲名は現状、入りきる分だけ表示→はみ出たら自動でellipsis(...)、
という自動レイアウト任せになっている。パネル幅の2/3付近で固定的に折りたたむ
表示にしたいという要望あり。Provenance機能（●表示）の有無に関わらず必要な
改善であり、独立したUI改善として扱う。

### ユーザー向け表記から内部モデルの用語を排除する（GitHub Issue #103）
状態: 未対応
内容: ユーザーインターフェース上に、内部実装の用語（Provenance・
Authority・Session等）をそのまま出さず、一般ユーザー向けの分かりやすい
表記へ統一する。Phase127-E②でも同種の課題が個別に発生していた
（「Provenance」を避け「編集・確認の状態」という表記へ変更した実例。
handover_phase127-e2.md参照）。本Issueはこれを個別対応ではなく横断的な
方針として一般化したもの。今後UI文言を追加・変更する際は、この観点を
都度確認する運用が望ましい（着手時期・具体的な対象範囲は未定）。

---

## 4. 既知の技術的負債

### textTooltip.jsがorphaned module（呼び出し元なし）になった（Phase127-E②で発見）
状態: 未対応・優先度低
内容: Phase127-E②のhover Tooltip廃止（[TOOLTIP CONSOLIDATION]。Provenance
Popoverへ情報表示を一本化したため）に伴い、app.js・chartmode.jsの
どちらからもtextTooltip.jsの呼び出し箇所が無くなった。モジュール自体は
「1行テキストの汎用tooltip」として設計された独立サブシステム
（Phase127-D'）であり、Provenance専用実装ではないため削除せず残置して
いる。splitChord()（Phase121発見のデッドコード候補）と同種の扱い。
将来の別用途での再利用が無ければ削除を検討する。

### Naming debt: `_setupLibraryContextMenu()` / `onExternalCheckRequested`（Phase127-E②で発見）
状態: 未対応・優先度低
内容: `_setupLibraryContextMenu()`（実装は既にProvenance Popover呼び出しへ
変更済み）・`onExternalCheckRequested`（現在はPopover表示のための座標通知に
使用）は、いずれも旧UI設計（Context Menu／直接編集モーダル）時代の名称の
まま残っている。機能上の問題はないためリネームせず、将来のコード整理
候補として記録する（ChatGPT Review・handover監査で指摘）。

### ⚠️ Public Release Blocker: public repository に実曲データが含まれていたリスク（GitHub #52）
状態: 対応中（repo をprivate化済み・緊急性は下がったが公開前には必須対応）
内容: リポジトリが一時的にpublic状態になっており、`resource/projects/`・
`resource/chords/`内の実曲由来データ（実曲名・chord progression・project.json・
chord JSON・analysis persistence data等）が公開状態になっていた可能性がある。
対応済み: repoのprivate化・`analysis/`の`.gitignore`化・resourceディレクトリ
構造整理のbacklog化。
公開前の必須対応（未着手）:
  1. 実データ除去（実曲project・chord progression・analysis artifact）
  2. fixture最小化（公開用サンプルは最小再現データ・オリジナルテストデータ・
     著作権上問題ないデータのみ残す）
  3. 履歴rewrite検討（`git filter-repo`等で過去commitから実データ除去）
resource構造分離案: `resource/projects/samples/`（repo管理可）／
`resource/projects/private/`（.gitignore対象）という形に分離する方針。
本プロジェクトは将来的な一般公開も視野に入れているため、公開判断時には
本Issueの3点対応が前提条件となる。

- `chord-entry.css`（Phase86でcomponents.cssから分離）の `.mac-insert-btn.active` 系（`--color-accent` 未定義問題と紐付き・意図的保留）
- `idb.js` は最低構成（GC・schema migration・compression なし）。asset種類追加時は
  key形式 `${projectId}:${type}` に新typeを追加。schema変更時は `DB_VERSION` を
  インクリメントして `onupgradeneeded` を更新すること
- `isSepToken` の旧形式互換（`c.chord === '/'` / `type:'sep'`）は barline migration 完了後に削除判断
- barline storage migration（意図的保留・Issue #26 の bars[] 設計フェーズ前後に実施検討）
- `grid-template-columns` の分散管理（`#app` の定義が4箇所に分散。パネルレイアウト
  再設計フェーズで統合を検討）
- 左パネル collapse / hide の概念整理（現在の「◧ 左パネル」トグルは完全非表示ではなく
  collapse。概念とラベルを整理する。パネルレイアウト再設計フェーズで対応）
- hover hitbox分離（Chart Mode hover chord diagramは現在scrollWidth guardで
  carry-forward領域の誤hoverを抑制している暫定実装。将来layout span
  （`.chart-chord-name`）とinteraction span（`.chart-chord-hit`）をDOMレベルで
  分離することで、zoom/font変更耐性・touch long-press対応が見込める）
- 置換欄の入力検証なし（Search Engineの置換欄は `isChordLikeInput()` 等の検証を
  経由しない自由入力。chordEntry.jsが実装時に未連携だったため。誤入力時はUndoで
  復旧する前提。必要であればchordEntry.js側にvalidation関数のexportを追加する）
- 保存データ復元のschema versioning未実装（restore ordering contractは確立済み
  だが、schema versioning / migration layerは未定義のまま。isRestoreフラグ・
  endTime付与で止血済み。正式なinvariant validationは今後の課題）
- `.library-sort-select`（HTML上のclass属性）にCSSルールが存在しない
  （Phase86棚卸しで発見）。実際のスタイルは `.library-toolbar select`
  という子孫セレクタから効いているため実害なし。低優先度。
- Result型（CommandResult）が共有typedefファイルとして独立していない
  （Phase87）。現状はanalysisCommands.js冒頭のコメントに型定義があるのみ。
  優先度低。
- 検索欄の入力仕様（画面表示名ベース）が直感的でない可能性（Phase97発見）
  capo適用中に実音（canonical）をそのまま検索欄へ入力すると、意図と
  異なる結果になる（バグではなく仕様。検索欄は画面表示名で検索する設計）。
  案内方法の具体案（プレースホルダー等）は着手時に改めて検討する。
- merge操作の意味論見直し（Phase109で発見・保留）
  mergeSelectionCommandは選択範囲全体を削除し、新規UUID・confidence
  固定値1で置き換える実装（先頭コードのUUIDを引き継いでいるわけでは
  ない）。先頭コードのUUID維持へ変更するかどうかは、Compound Mutation
  とは独立した設計判断として保留。
- `debug-recorder-design.md`内の`[MUTATION RECORDING SCOPE]`（Phase121で
  確立）が、Phase122の`[MUTATION ATTEMPT RECORDING]`確立後も明示的な
  supersession（上書き）記述なく残置されている（Phase123棚卸しで発見）。
  意味的には`[MUTATION RECORDING SCOPE]`（成功時のみ記録）と
  `[MUTATION ATTEMPT RECORDING]`（拒否・キャンセルも記録）は矛盾するため、
  後者が前者を実質的に置き換えたと考えられるが、`debug-recorder-design.md`
  自体にその経緯を明記する一文がない。設計文書の整合性問題として記録し、
  今回は推測で書き換えない（architecture.mdのNamed Invariant一覧にも
  `[MUTATION RECORDING SCOPE]`は含めていない）。
- bs範囲内の途中ミュート弦によるバレー帯の分断未対応（Phase128後半で発見）
  セーハ範囲の中間（両端以外）に単発のミュート弦がある場合、帯が分断されず
  連結されたまま描画される。実例なく意図的にスコープ外とした。

---

## 5. Future Features（将来機能・将来構想）

新機能の要望・UX改善案・長期構想。バグでも設計上の問題でもなく、
「まだ作られていない新しい能力」に分類されるものをここに置く。

### 新機能候補（次フェーズ以降の着手候補）

#### 行またぎコード移動
内容: 先頭コード→前行末尾 / 末尾コード→次行先頭へのコード移動。
`moveChordAcrossLines` として設計済み（Phase38-3）。行またぎ**カーソル navigation**は
実装済み（Phase53）だが、**コードそのものの移動**は別問題として未着手。
Chart 関連作業の後に実装予定。

#### interaction hierarchy 改修（残り）
内容: 既存tokenのキーボード削除・小節線のキーボード挿入。
insertion cursor化・行またぎnavigation・hover-only削除ボタンは対応済み（Phase53, 70-B）。
残りは本格的なkeyboard-first redesignの一部として設計フェーズで扱う。

#### simile token 挿入UI / renderTokenNode 層
内容: AddChordモーダルから simile token（`{type:'simile', bars:1|2}`）を挿入できるUIと、
そのSVG描画（performSimileStyle='svg'対応）。Phase38-2で設計済み。

#### Issue #26 — ChordMini Beat/Grid情報対応（GitHub Issue #26）
内容: 将来の `bars[]` 構造への移行・grid表示・beat alignment対応。
`isSepToken()` access layer確立済み（Phase39-3/4）のため土台はできている。

#### Chart Mode 並列表示（編集しながら Chart を参照）
内容: Chart Mode を全画面モードではなく、エディター画面と並列表示できるようにする。
4層 architecture contract確立済みのため設計着手可能な段階だが、projection layerの
boundaryはまだ新しく、着手前に設計フェーズを必ず挟むこと。

#### 複数選択時の個別移動
状態: 意図的に見送り中
内容: 「選択範囲の先頭コードだけ動く」という違和感が実機確認で発覚したため、
単一選択専用に限定した（範囲シフトで代替）。再要望があれば再検討する。

#### Boundary Handle / Playhead の表示条件見直し
内容: 検索モード中のBoundary Handle非表示/減光、再生停止中のPlayhead淡色化などの案。
現時点では「改善アイデア」の段階。

#### 実音（canonical）そのものでの検索モード（Phase97発見）
状態: 未着手・優先度低
内容: 現在の検索欄は「画面に表示されている名前（capo適用後）」で検索する
設計。実音そのもの（capo適用前の値）を直接入力して検索したいという
ニーズがあれば、検索モード切替（表示名検索／実音検索）のようなUIを
将来検討する。Phase97では「画面表示名で検索する」という既存仕様に対する
バグ（enharmonic不一致）の修正のみを行った。

#### Correction Badge の開発者情報トグル化（Phase96発見）
状態: 未着手・優先度低
内容: 小節補正バッジ（`.chart-measure--estimated`等）は解析アルゴリズム
調整時のみ有用な情報であり、通常編集時は不要という位置づけがDecorator
Inventory整理（Phase96）で明確になった。「開発者情報を表示」のような
表示設定トグルを将来追加し、デフォルトでは非表示にすることを検討する。

#### Section境界の共有（同一chordIdを複数Sectionのstart/endが指す）の正式サポート
状態: 未着手・価値のある拡張候補（Phase109の設計討議で判明）
内容: 現在データモデル上は境界共有を禁止していないが、UI側で
「明確にSectionを分けられず共有させたいコードがあった」という実際の
ニーズが確認された。ただしUI・作成フロー・Boundary Editor・Preview・
Navigationすべてに影響する規模のため、独立したEpicとして着手すること
（Compound Mutation対応とは別スコープ）。

#### GitHub Issue #125 — Sectionプリセット管理
状態: 未着手・Technical Design待ち
内容: ユーザーがSectionプリセットを追加・名前変更・削除・並べ替えでき、必要に応じて
標準プリセットへ戻せるようにする。プリセットは「候補／既定値」として管理し、
Section作成時にコピーされる。既存Sectionとはリンクせず、既存Sectionの変更は行わない。
アプリ全体の方向性はlocalStorageを候補とするが、保存方式・安定した内部identity・
最終UI/data modelは未確定。初期標準プリセットはPhase140/#104のEnglish＋日本式構成を基礎とする。
#95/#104/#96の実装そのもの、既存Sectionの更新、曲単位のプリセット管理は本Issueのスコープ外。

#### Section UX Epic — Section機能をアプリ全体の楽曲構造レイヤーへ拡張（GitHub Issue #173）
状態: 継続中。Phase141〜143でChart ModeのSection表示を実装し、Phase150でSection設定の再構成UXを初回実装。現在は複数曲での実使用評価中。
内容: Sectionを、曲の構造を理解し、曲中を移動し、構造単位で編集・再利用するための楽曲構造レイヤーとして発展させる。Phase150では、低精度の自動候補に依存せず、ユーザーがコード進行上の境界を選択・移動・分割できる二段階の再設定フローを実装した。次の改善は、複数曲での実使用から操作への習熟・操作性・手順効率を分けて観察したうえで選定する。

設計思想（Creator UX / Performer UX）:
```
編集（Creator UX・PC主体）はKeyboard-firstを重視し、
演奏（Performer UX・PC/タブレット/スマホ）はTouch-firstを重視する。
Sectionは両者を繋ぐSong Structure Layerとして機能する。

Editor   Keyboard First
Chart    Keyboard + Mouse
Perform  Touch First
```
この役割分担は、既存Future Featuresの「Keyboard-first UI」（Creator UX寄り・
下記参照）・「LAN配信モード」（Performer UX寄り・PCサーバー→スマホブラウザ
構想・下記参照）とも一致する。同じデータ（Section＝楽曲構造）を、
編集端末（PC）と演奏端末（PC/タブレット/スマホ）それぞれに最適なUIで
提供する、という考え方が両構想を繋ぐ。

[Future候補] `Song Structure Layer` という概念は、Section機能の発展次第で
将来architecture.mdへ独立した章として昇格する可能性がある
（Project → Song Structure → Section/Marker/Repeat/Navigation/Playlist、
というような構造が将来像として想定される）。現時点ではFuture Features内の
構想に留め、実装フェーズへ入るタイミングで判断する。

投資対効果順（優先度目安）:

```
P1  Section Navigation Across Modes
    Chart Mode限定のSection Navigationを、演奏モード・Analysis Editorでも
    共通利用できるようにする。演奏モードでは「前のSection／次のSectionへ
    ジャンプ」だけでもコードを探してスクロールする手間が大きく減る。

P3a Phase150 見送り項目（F-2 / F-3・優先度低）
    Phase150が長期化したため、優先度の低い次の2件は設計のみで実装を見送った
    （設計: claude/phase150-f1-f3-fix-design-v2.md。2026-12-03 ユーザー確認）。
    F-1（既存Section確認ダイアログの割当統一）は実装済み。
      F-2 Stage1テスト再生の終了条件: 現行はコード数指定（playChordCount・既定4）。
        設計案は「開始位置からSection終端まで再生」＋既定の開始位置を最後から2番目にする案。
      F-3 Stage2の同種Section長さ比較バー: buildSectionOverview()はrow.compareを
        算出しているが、Stage2画面では描画していない（設計案は各カードに
        「同種の最長：◯拍」とバーを表示）。
    扱い: 複数曲の実使用で必要性を確認してから着手する。F-3は下記P3
    （長さ不一致の検知）と関連するため、P3の設計時にまとめて再検討してよい。

P3  Section Length Mismatch Detection（旧称: Section Metrics・Phase108後の
    設計議論で具体化・[ChatGPT未レビュー]）
    Phase150の全Section確認画面では、各Sectionの小節数・拍数を表示する。
    同種Section間の長さ比較表示（F-3）と、長さの不一致を自動検知して警告する機能は
    いずれも未実装であり、本項目は継続する（F-3はP3a参照）。
    動機: 1番と2番のように同じtype（verse/chorus等）のSectionを人力で
    複数作成する際、コピペの起点となる範囲選択がズレて小節数が揃わない
    ことがある。「単なる長さの表示」ではなく「不一致の検知」まで行う
    ことで、この不安に直接対処する。

    設計方針（たかっちとの相談で確定済み・詳細設計は未着手）:
      グルーピング: 名前ではなくtype（種類）ベース。リネームに強く、
        1曲に1回しか出てこないtype（Intro/Outro等）は同type1件のため
        自動的に比較対象から除外される（特別扱いのコード不要）
      比較単位: 小節数のみで判定する。拍数は「小節数×8」（4/4拍子前提の
        簡易計算）でhover時の参考表示にのみ使い、判定自体には使わない
      基準の決め方（複合ルール）:
        同typeが3つ以上 かつ 明確な多数派がある
          → 多数派を基準にし、外れたものだけ警告
        同typeが2つだけ、または多数派が無い場合
          → 「どちらが正しいか」は判定せず、関係する全員に中立な警告を出す
            （AIが一方を誤りと決めつけない設計）
      警告UI: チップにはアイコンのみ表示、hoverで両者の長さを見せる
        （常時数字表示は情報過多と判断）

    データ設計の見込み: 新規の永続化は不要（Runtime Projectionとして
    実装可能）。Section.startChordId/endChordIdの時間範囲をChart Mode
    タイミンググリッドに当てはめて小節数を算出する。

    着手条件: Compound Mutation対応・Section UX Epicの他項目の進捗を
    見た上で、詳細設計（実装箇所・API形状）に着手する。

P4  Editing Interaction Modernization（Phase150で初回実装）
    Phase150で、コード進行上の位置選択、境界移動・分割、Undo/Redo、テスト再生、
    マウスとキーボードを併用する二段階のSection再構成UIを実装した。
    今後は実使用サンプルから改善点を整理する。境界ドラッグ・Headerドラッグ・
    Shift+ドラッグ・Touch-first等の拡張は未実装であり、必要性を観察して判断する。
    Section編集のインタラクション全般を、メニュー操作依存から
    「入力手段（Input Modality）ごとに最適な形」へ拡張する。

    Input Modality:
      Mouse-first（Creator UX・PC編集時の補助）:
        Boundaryドラッグ・Headerドラッグ（既存のBoundary Handle Drag・
        コード側Phase93と同じ設計パターンを転用できる可能性がある）・
        Shift+ドラッグでの新規Section作成・ダブルクリックでの編集
      Keyboard-first（Creator UX・PC編集の主力）:
        次/前Sectionへのジャンプ・Section作成/名前変更/削除の
        ショートカット・境界の微調整（コード側の個別移動と同じ思想）
      Touch-first（Performer UX・演奏時。詳細設計は将来のLAN配信モード
      着手時に本格化する想定。ここでは方向性のみ記載）:
        タップでSection移動・スワイプで前後Sectionへ・長押しでメニュー
    その他:
      Context Menu簡略化・操作方法のDiscoverability向上

    [責務分離] 本項目はSection固有の編集体験に限定する。アプリ全体の
    操作体系（モード切替・タブ切替・再生操作・検索等）は既存の
    「Keyboard-first UI」（本ファイル内Future Features）が別途管理する。
    両者は同じ思想（キーボードだけでも快適に操作できるUI）を共有するが、
    対象範囲が異なるため項目としては分離したまま、実装時に設計を
    揃えることを意識する。
```

Future Features寄り（自動化・解析要素を含むため、上記P1〜P4より優先度低）:

```
P5  Section Pattern Matching（同一パターン検出による提案）
    同じコード進行の繰り返し（例: 1番と2番のVerse）を検出し、
    「同じパターンが3か所見つかりました。適用しますか？」という形で
    Section設定を提案する。自動適用はせず、必ずユーザー確認を挟む
    （コード進行が同じでも曲構成上は別Sectionというケースがあるため）。

P6  Section Templates
    ユーザーが「これは同じVerseだ」と明示的に宣言し、1箇所の編集を
    同種の全Sectionへ反映できるようにする。P5（パターン検出＝機械が
    「似ている」を判定）とは異なり、こちらはユーザー主導の宣言的な
    紐付け。ライブ用途・楽譜編集での活用を想定。

P7  Automatic Section Generation（GitHub Issue #78）
    コードパターン・小節数・リズム・Downbeat・繰り返し構造等から
    Intro/Verse/Chorus等を自動生成する構想。
    Phase150以降は、アルゴリズムの精度改善を継続するより、現在の候補を補助として残し、
    手動で確認・修正できるUXと実使用評価を優先する。追加のアルゴリズム調査は、
    複数曲の使用結果から改善価値が確認された場合に再開する。

P8  Section Quick Actions
    定型Section（Verse/Chorus/Bridge等）をワンキーで作成する
    （例: Alt+1=Intro、Alt+2=Verse、Alt+3=Chorus）。「作る→名前を
    入力→OK」という現行フローを1操作へ短縮する。ライブ編集・解析
    作業では定型Section種別しか使わないことがほとんどであるため、
    編集速度への効果が大きいと見込まれる。P4（Editing Interaction
    Modernization）のKeyboard-first項目群と密接に関連するため、
    実装時はP4とセットで設計する。
```

設計上の留意点: ここまで発展させる場合、Sectionの位置づけを「Analysis Editorの
機能」から「Project全体で共有する楽曲構造データ」へ昇格させる判断が必要になる。
これは既存ロードマップの「Chart Modeと通常モードのシステム統合」
（Authority再設計を伴う規模のテーマ）と関心事が重なるため、着手時はそちらと
セットで設計フェーズを設けること。P1（全モード共通Navigation）は特に、
現在Analysis Editor Session限定になっているSection Authority Scope
（section-model.md §5）の範囲拡張を伴う可能性が高く、真っ先にこの判断を
要する項目である。

#### カポ範囲拡張（-2 まで対応）
内容: 現在カポは 0〜11 の範囲のみ。半音下げチューニング用途で -2 まで対応できるようにする。

#### 複数バレー（Multiple Barre）対応（Phase128後半で発見・実例待ち）
状態: 未着手・実例待ち
内容: 1つの図に2本以上の独立したセーハがあるコードへの対応。Phase128後半で
実装した3実例（Cmaj9・Fm7-5・F#7/A#）はいずれも単一バレーだったため見送った。
現在のデータモデル（`{ f, b, bs? }`）は将来`barres[]`フィールド追加を想定した
設計にしてある。実際のニーズが確認された場合、Technical Designから着手する。

#### 開発者支援：解析データのテスト支援機能
内容: 編集前スナップショットの保存・ChordMini解析直後の状態へリセット・
analysis.jsonのエクスポート／インポート等。優先度低（開発者向け機能）。

#### Chart Mode → Editor（コード進行の挿入）（GitHub Issue #91で追跡）
内容: Chart Modeで解析・編集したコード進行を、通常モード（project.lines）へ
挿入できるようにする。単なるUI改善ではなく、Analysis Buffer → Chart ViewModel →
project.lines という逆変換が必要な設計テーマ。
「Editor→Chart」を含む双方向編集・システム統合の全体像は「ロードマップ」の
「Chart Modeと通常モードのシステム統合」を参照（本項目はその最初のステップ）。

> [注記・Phase127完了時の棚卸しで発見] GitHub Issue #91は2026-09-02に
> 作成され、本文で「低優先度のバックログとして扱う」とされていたにも
> 関わらず同日中に「completed」としてcloseされていた。実装の痕跡
> （コミット・PR）が一切無いため、現在のIssue管理上は未完了と判断し、
> reopenした（たかっちさんの判断）。依然として未着手のロードマップ
> 項目のまま変わらない。

#### Keyboard-first UI（キーボード操作の拡充）
内容: ほぼ全操作をキーボードから行えるようにする、という方向性のテーマ。
今回の要望（モード・タブ切替のショートカットキー化）を最初の候補として、
将来的に対象を広げていく前提で名称を一般化した。

候補（優先順位未定）:
- モード切替（Chart Mode／演奏モード／TAPモード。例: F1〜F4）
- タブ切替（ダイアグラム／ライブラリ。例: Ctrl+1/2）
- 検索・編集操作（Analysis Editorの既存ショートカットとの統一）
- Boundary操作・再生操作

具体的なキー割り当ては着手時の設計フェーズで検討する。

#### `__CS_DEBUG__` perf instrumentation
内容: `window.__CS_DEBUG__.perf` の正式化（chartmode.jsに`_perfState`を持たせ、
`getPerfState()`をexport）。beat cursorが一瞬停止する現象（現在のIssue）の
調査に必要な開発者ツール強化。`_rafLoop`はhot pathのため、restore/asset
lifecycleが完全安定してから着手する。

### ロードマップ（長期構想・優先度未定）

#### Chart Modeと通常モードのシステム統合（ロードマップ最上位テーマ）
内容: 現状はEditor（通常モード）・Chart・Performance・Tapがモードとして分離している。
将来的にはこれらを「1つのワークスペース」として統合する構想。
architecture.mdのアーキテクチャ変更を伴う規模のテーマのため、ロードマップの
最上位に位置づける。

構成要素（親子関係）:
```
Chart Modeと通常モードのシステム統合
  ├ Chart → Editor（コード進行挿入）  … 「新機能候補」参照・最初のステップ
  ├ Editor → Chart（編集の即時反映）  … 未設計
  ├ 共通編集モデル（誰がAuthorityかの再設計）
  └ モード統合（Editor/Chart/Performance/Tapの単一ワークスペース化）
```

Editor→Chartまで実現すると完全な双方向同期になり、「誰がAuthorityか」
（architecture.md §13）を再設計する必要が生じる。architecture.mdの
書き換えを伴う規模のため、着手前に必ず独立した設計フェーズを設けること。

#### CSS再構成（残タスク・theme system cleanup）
状態: 一部完了（Phase86でモジュール所有権ベースの分割完了）
内容: components.cssの肥大化は、Phase86（Sprint A）で
chart.css / analysis-editor.css / library.css / chord-entry.css /
modal.css / tapmode.css の6ファイルへ分離済み（分割基準はarchitecture.md
§3「CSS ownership」参照）。`--color-blue-rgb`のsilver/blue欠落も
Phase86で修正済み。

残タスク:
- `--color-edit-point-bg` が現在未使用
- silverテーマの `--color-green-rgb` が未定義（Phase78のamber-rgb修正・
  Phase86の--color-blue-rgb欠落と同種のパターン。今回は対象外としたため
  引き続きopen）
- theme.css の selector override 増殖（blue themeの text-secondary設定ミスはPhase79で
  修正済みだが、同種の問題が他にも潜んでいる可能性）
- components.cssに残る35ブロック（`.speed-cluster`等・複数モジュール共有／
  所有権未確定）の再監査
- `.perform-options`のスタイルがcomponents.css/layout.css/perform.cssの
  3ファイルに分散（Phase86で発見・実害なし）
- `.scope-selector`（replace.js所有と推定）の所属未確定。replace.js取得後に確定


#### CHORD_DB再構造化
目的: コードDBの構造見直し・検索効率改善

#### 転回形ダイアグラム自動生成
目的: 転回形コードのダイアグラムを自動生成する仕組みの導入

#### CSVコードファイルインポート機能の削除検討
状態: Deprecated候補
内容: Sonic Visualiser解析結果のCSV取り込みを想定していたが、精度が実用レベルに
達せず形骸化している。`csvImporter.js` 等の削除を将来検討する。

#### LAN配信モード（PCサーバー → スマホブラウザ）
目的: server.py をLAN開放し、同一Wi-Fi上のスマホからアクセスできるようにする。
音声配信・プロジェクト管理・UIの3段階対応が必要。Project DBライブラリタブが
先行すると自然に解決しやすい。

#### 音楽理論・学習支援基盤（theory.js）
目的: コード構成音表示・キー/度数解析・スケール関連表示・指板可視化・自動理論解釈
実装済み: alias normalization・lookup normalization・replacementMap.json
未実装: 完全な理論構造化（tones / intervals / harmonic relation）

---

> 将来、本セクション（5. Future Features）が肥大化した場合は
> `docs/future-roadmap.md` として独立ファイルへ切り出すことを検討する。