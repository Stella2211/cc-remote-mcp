# 依存の更新

依存パッケージと GitHub Actions の更新は、[Renovate](https://docs.renovatebot.com/) の PR で受け取る。設定は `renovate.json`。

## 有効にする（利用者の作業）

`renovate.json` を置いただけでは動かない。

1. [Mend の GitHub App（Renovate）](https://github.com/apps/renovate) を入れ、対象にこのリポジトリ（フォークなら自分のフォーク）を選ぶ。入れてあれば、GitHub の Settings → Applications → Renovate → Configure → Repository access に足す。
2. [Mend の管理画面](https://developer.mend.io/) で、このリポジトリを「Renovate Only」、モードを「Scan and Alert」にする（「Scan Only」だと PR が作られない）。

動き始めると、Issue「Dependency Dashboard」ができる。

## 設定の内容

- 公開から7日たっていないバージョンは入れない。手元と CI の `bun install` も `bunfig.toml` で同じ日数を待つ。
- PR は月曜の朝9時まで（日本時間）に作る。脆弱性の修正は、曜日も7日の待ちもない。
- 開発用依存のパッチ・マイナーと GitHub Actions は、CI が通ると自動でマージする。**main へのマージは本番の Worker のデプロイになる**ので、この分は人が確認せずにデプロイされる。
- 実行時の依存と `wrangler` は自動マージしない。

## 手で気にするもの

- `agents` は `@modelcontextprotocol/server` の版を peer 依存で指定している。片方の PR だけが来たら、`agents` の指定を確かめて、合う版にそろえる。
- `wrangler` を上げたら `bun run cf-typegen` で `worker-configuration.d.ts` を作り直す。
- `wrangler.jsonc` の `compatibility_date` と、Bun 本体は、Renovate では上がらない（CI は最新の Bun を使う）。
- デプロイ後の疎通確認が見るのは入口の応答だけ。実行時の依存を上げたあとは、claude.ai から `list_devices` を1回呼んで確かめる。
