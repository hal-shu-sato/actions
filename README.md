# actions
GitHub Actions

## browser-smoke

ビルドのあとに置く、ブラウザのスモークテスト。Next.js なら、ビルドしたアプリを `next start` で起動し、事前描画されたページを全部と `paths` で足したパスを、ランナーの Chrome で開く。次のどれかがあれば落ちる。

- 捕まえていない例外（ハイドレーションの不一致を含む）
- 同じオリジンへのリクエストが 4xx・5xx を返す、または失敗する

ほかのオリジンへの通信は止める。console.error では落とさない。

```yaml
- run: pnpm build
- uses: hal-shu-sato/actions/browser-smoke@main
  with:
    working-directory: client # 省略時は .
    paths: /items/smoke /write?debug=true # 動的ルートやクエリつきのパス
```

Next.js 以外（Vite の SPA や Workers）でも使える。`start` に起動コマンドを、`url` にそのオリジンを渡す。`.next` が無いときは `paths` だけを開く。

```yaml
- run: pnpm build
- uses: hal-shu-sato/actions/browser-smoke@main
  with:
    start: node_modules/.bin/vite preview --port 4173 --strictPort
    url: http://localhost:4173
    paths: /
```

前のステップで起動して、データを作ってから開きたいときは `start` を渡さない（`.next` が無ければ起動しない）。

捕まえないもの:

- 操作しないと出ない例外と、読み込みから 2 秒より後の例外
- `error.tsx` / `global-error.tsx` が受け止めた例外（console.error にしか出ない）
- 事前描画されない動的ルート。`paths` に足さないと開かない

呼ぶ側の actions.lock は、`@main` をその時点のコミットに固定する。action を直したら、各リポで `gh actions-lock --relock` を回す。

## auto-update-branch

`auto-update-branch.yml` は、auto-merge を有効にした PR に、有効にした順に1本ずつ、ベースブランチの最新のコミットを取り込む共有ワークフロー。ルールセットで「Require branches to be up to date before merging」を有効にしたリポで使う。取り込みには PR の画面の「Update branch」と同じ機能を使い、`gh pr update-branch` で呼び出す。

```yaml
name: Auto-update branches

on:
  pull_request:
    types: [auto_merge_enabled]
    branches: [main]
  # Dependabot auto-merge は GITHUB_TOKEN で auto-merge を有効にするので、auto_merge_enabled では起動しない。
  workflow_run:
    workflows: [Dependabot auto-merge]
    types: [completed]
  push:
    branches: [main]
  # GITHUB_TOKEN で有効にした auto-merge のマージでは push で動くワークフローが起動しないので、残った PR を1日1回更新する。
  # 非公開リポでは、Actions の実行時間を節約するために週1回（17 21 * * 0）にする。
  schedule:
    - cron: 17 21 * * *

permissions:
  actions: write
  contents: write
  pull-requests: write

jobs:
  update:
    if: github.event_name != 'workflow_run' || github.event.workflow_run.conclusion == 'success'
    uses: hal-shu-sato/actions/.github/workflows/auto-update-branch.yml@main
```

先頭の PR がマージされてから、次の PR に取り込む。全部の PR に一度に取り込むと、1本マージされるたびに残りの CI がすべて走り直すため。次のどれかに当たる PR は飛ばして先に進み、同じ実行の間に修正が push されるか、ワークフローが次に起動したときに、また試す。実行が終わったあとに直したときは、auto-merge を入れ直すと起動する。

- コンフリクトしている PR と、draft の PR
- 取り込みか CI に失敗した PR
- レビュー待ちなど、GitHub Actions の run が動いていないのに2分たってもマージされない PR
- 15分たっても CI が終わらない PR

マージを待つ間もワークフローは動き続けるので、その分の実行時間を使う。1回の実行は2時間までで、残った PR は次に起動したときに進める。

`GITHUB_TOKEN` で取り込むと、CI の run は承認待ちで止まる。そのため、このワークフローは run の承認も行う。承認するのは、auto-merge が有効な同じリポの PR で、`github-actions[bot]` が起こした run だけ。

必須チェックのワークフローはどれも `pull_request` で起動するようにしておく。`push` だけで起動するワークフローは `GITHUB_TOKEN` での更新では起動しないので、PR がチェック待ちのまま止まる。

次の場合は自動で更新されないか、更新が遅れる。

- fork から出された PR は更新しない。
- 取り込みのコミットが付いた Dependabot の PR は、そのあとコンフリクトしても Dependabot が自動で rebase しない。`@dependabot recreate` とコメントして作り直す。
- `GITHUB_TOKEN` で auto-merge を有効にした PR がマージされても、`push` で動くワークフローは起動しない。2時間で終わらなかった PR や飛ばした PR は、次の `schedule` か、人がマージや push をしたときに更新する。
