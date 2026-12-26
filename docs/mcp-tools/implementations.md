# MCP ツールの実装

| ファイル | 内容 |
| --- | --- |
| `src/mcp/server.ts` | `createServer`：`McpServer` を作り、ツールを登録する |
| `src/mcp/tools.ts` | 7ツールの登録、`ask`（DO の `call` → スキーマ検証 → 失敗の文言。呼び出しごとの対処の差し替え `hints` は、`model` / `effort` つきの `start_session` が `bad_request` のときに旧クライアントの可能性を伝えるのに使う） |
| `src/mcp/format.ts` | `literal`（JSON 文字列化と `<>`・書式文字のエスケープ）、`sessionLines`、`exitHint`、`interactiveLines`、`interactiveHint` |
| `src/notify.ts` | `rc_started` / `rc_stopped` / `session_started` / `session_stopped` / `outcome_unknown` / `email_rejected` の Discord 通知 |

## テスト

- `test/format.test.ts`：`literal`、稼働中は出力を出さないこと、`exitHint` と `interactiveHint` の判定、対話セッションの画面の引用。
- `test/tools.test.ts`：起動・停止の結果不明と失敗の区別、Discord 通知、`model` と `effort` の表示と旧クライアント向けの案内。
