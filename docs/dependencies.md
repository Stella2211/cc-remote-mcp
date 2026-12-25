# 依存の更新

依存パッケージと GitHub Actions の更新は、[Renovate](https://docs.renovatebot.com/) の PR で受け取る。設定は `renovate.json`。

## 有効にする（利用者の作業）

`renovate.json` を置いただけでは動かない。

有効にする前に、下の「自動マージ」を読む。一部の更新は、人の確認なしに本番へデプロイされる。

1. [Mend の GitHub App（Renovate）](https://github.com/apps/renovate) を入れ、対象にこのリポジトリ（フォークなら自分のフォーク）を選ぶ。入れてあれば、GitHub の Settings → Applications → Renovate → Configure → Repository access に足す。
2. [Mend の管理画面](https://developer.mend.io/) で、このリポジトリを「Renovate Only」、モードを「Scan and Alert」にする（「Scan Only」だと PR が作られない）。

動き始めると、Issue「Dependency Dashboard」ができる。

## 設定の内容

- Renovate は、公開から7日たっていないバージョンの PR を作らない。
- PR は月曜の朝9時まで（日本時間）に作る。脆弱性の修正には、曜日と7日の待ちをかけない。
- `bunfig.toml` の `minimumReleaseAge`（7日）は、`bun install` や `bun add` が版を解決するときに効く。`bun.lock` にある版はそのまま入るので、CI の `bun install --frozen-lockfile` は公開日を検査し直さない。また、Renovate が脆弱性の修正で7日の待ちを外しても、Bun の待ちは別に効くことがある。

## 自動マージ

- 開発用依存はパッチ・マイナー、GitHub Actions は**メジャーも含めて**自動マージする。実行時の依存と `wrangler` は自動マージしない。
- **main へのマージは本番の Worker のデプロイになる**（main への push → CI → デプロイ）。`actions/checkout` と `oven-sh/setup-bun` はデプロイのジョブでも使う。
- このリポジトリの main には、ブランチ保護も必須チェックもない。GitHub の「Allow auto-merge」を有効にする場合は、先に必須チェックを設定する（[platformAutomerge](https://docs.renovatebot.com/configuration-options/#platformautomerge)。必須チェックがないと、CI の完了前にマージされることがある）。

## 手で気にするもの

- `agents` は `@modelcontextprotocol/server` の版を peer 依存で指定している。片方の PR だけが来たら、`agents` の指定を確かめて、合う版にそろえる。
- `wrangler` を上げたら `bun run cf-typegen` で `worker-configuration.d.ts` を作り直す。
- `wrangler.jsonc` の `compatibility_date` は手動で更新する。Bun は `.bun-version` で固定し、CI・デプロイで同じ版を使う。Renovate の `bun-version` マネージャーから来る更新 PR は個別に確認する。
- デプロイ後の疎通確認が見るのは入口の応答だけ。実行時の依存を上げたあとは、claude.ai から `list_devices` を1回呼んで確かめる。
