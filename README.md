# actions
GitHub Actions

## next-smoke

`next build` のあとに置く、Next.js のスモークテスト。ビルドしたアプリを `next start` で起動し、事前描画されたページを全部と `paths` で足したパスを、ランナーの Chrome で開く。次のどれかがあれば落ちる。

- 捕まえていない例外（ハイドレーションの不一致を含む）
- 同じオリジンへのリクエストが 4xx・5xx を返す、または失敗する

ほかのオリジンへの通信は止める。console.error では落とさない。

```yaml
- run: pnpm build
- uses: hal-shu-sato/actions/next-smoke@main
  with:
    working-directory: client # 省略時は .
    paths: /items/smoke /write?debug=true # 動的ルートやクエリつきのパス
```

捕まえないもの:

- 操作しないと出ない例外と、読み込みから 2 秒より後の例外
- `error.tsx` / `global-error.tsx` が受け止めた例外（console.error にしか出ない）
- 事前描画されない動的ルート。`paths` に足さないと開かない

呼ぶ側の actions.lock は、`@main` をその時点のコミットに固定する。action を直したら、各リポで `gh actions-lock --relock` を回す。
