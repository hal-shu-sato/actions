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
