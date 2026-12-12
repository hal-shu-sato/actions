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
