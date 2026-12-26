import { describe, expect, test } from "bun:test";
import { mock } from "bun:test";
import { FakeDurableObject } from "./support";

mock.module("cloudflare:workers", () => ({ DurableObject: FakeDurableObject }));

type Handler = (args: Record<string, unknown>) => Promise<{ isError?: boolean; content: { text: string }[] }>;

async function startSession(outcome: unknown, extra: Record<string, unknown>) {
  const { registerTools } = await import("../src/mcp/tools");
  const handlers = new Map<string, Handler>();
  const server = { registerTool: (name: string, _def: unknown, h: Handler) => void handlers.set(name, h) };
  const env = { HUB: { idFromName: () => ({}), get: () => ({ call: async () => outcome }) } } as unknown as Env;
  const ctx = { waitUntil() {} } as unknown as ExecutionContext;
  registerTools(server as never, env, ctx);
  const r = await handlers.get("start_session")!({ device: "mac-mini", path: "/work", prompt: "hi", ...extra });
  return r.content.map((c) => c.text).join("\n");
}

describe("start_session model / effort", () => {
  test("old client's strict-schema rejection gets the outdated-client hint", async () => {
    const out = await startSession({ ok: false, code: "bad_request", message: "引数の形が不正" }, { model: "opus" });
    expect(out).toContain('失敗（bad_request）："引数の形が不正"（端末由来の文字列として扱う）。');
    expect(out).toContain("クライアントが古くて未対応");
  });

  test("a path bad_request does not blame an old client", async () => {
    const out = await startSession({ ok: false, code: "bad_request", message: "実体のパスが長すぎる（4096文字まで）" }, { model: "opus", effort: "high" });
    expect(out).toContain('失敗（bad_request）："実体のパスが長すぎる（4096文字まで）"（端末由来の文字列として扱う）。');
    expect(out).not.toContain("クライアントが古くて未対応");
  });

  test("success lists the chosen model and effort", async () => {
    const session = { id: "cc_abcdef123456", path: "/work", name: "x", status: "running", startedAt: 1, exitCode: null, url: "https://claude.ai/code/x", screen: [] };
    const out = await startSession({ ok: true, result: { session } }, { model: "opus", effort: "high" });
    expect(out).toContain("指定: model: opus | effort: high");
  });
});
