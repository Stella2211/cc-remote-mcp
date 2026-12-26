import { describe, expect, mock, spyOn, test } from "bun:test";
import type { CallOutcome } from "../src/hub";
import * as discord from "../src/notify";
import { FakeDurableObject } from "./support";

mock.module("cloudflare:workers", () => ({ DurableObject: FakeDurableObject }));

type Handler = (args: Record<string, unknown>) => Promise<{ isError?: boolean; content: { text: string }[] }>;

async function invoke(tool: string, args: Record<string, unknown>, outcome: CallOutcome) {
  const { registerTools } = await import("../src/mcp/tools");
  const handlers = new Map<string, Handler>();
  const server = { registerTool: (name: string, _def: unknown, h: Handler) => void handlers.set(name, h) };
  const call = mock(async () => outcome);
  const env = { HUB: { idFromName: () => ({}), get: () => ({ call }) } } as unknown as Env;
  const ctx = { waitUntil() {} } as unknown as ExecutionContext;
  using notify = spyOn(discord, "notify").mockResolvedValue(undefined);
  registerTools(server as never, env, ctx);
  const r = await handlers.get(tool)!({ device: "mac-mini", ...args });
  expect(call).toHaveBeenCalledTimes(1);
  return { isError: r.isError, text: r.content[0]!.text, events: notify.mock.calls.map(([, event]) => event) };
}

describe("session outcomes", () => {
  const timeout = { ok: false, code: "timeout", message: "端末から時間内に応答がなかった" } as const;
  const disconnected = { ok: false, code: "offline", sent: true, message: "応答の前に端末との接続が切れた" } as const;
  test.each([
    ["start_session", { path: "/work", prompt: "private" }, "対話セッションの起動"],
    ["start_rc_session", { path: "/work" }, "claude rc の起動"],
    ["stop_rc_session", { session_id: "rc_abcdef123456" }, "claude rc の停止"],
    ["stop_rc_session", { session_id: "cc_abcdef123456" }, "対話セッションの停止"],
  ] as const)("%s: %s after sending", async (tool, args, operation) => {
    for (const outcome of [timeout, disconnected]) {
      const r = await invoke(tool, args, outcome);
      expect(r.isError).toBe(true);
      expect(r.text).toContain(`結果は不明（${outcome.code}）`);
      expect(r.text).toContain("list_rc_sessions");
      expect(r.text).not.toContain("失敗");
      expect(r.events).toHaveLength(1);
      const content = discord.formatEvent(r.events[0]!, 0);
      expect(content).toContain(`${operation}の結果は不明（送信後に${outcome.code === "timeout" ? "タイムアウト" : "切断"}）`);
      expect(content).not.toContain("private");
      expect(content).not.toContain("/work");
    }
  });

  test.each(["端末がオフライン", "端末への送信に失敗した"])("unsent offline remains a failure: %s", async (message) => {
    const r = await invoke("start_rc_session", { path: "/work" }, { ok: false, code: "offline", sent: false, message });
    expect(r.isError).toBe(true);
    expect(r.text).toContain("失敗（offline）");
    expect(r.text).toContain("list_devices");
    expect(r.events).toEqual([]);
  });

  test("listing and input keep their existing errors without notifications", async () => {
    const list = await invoke("list_rc_sessions", {}, timeout);
    const input = await invoke("send_input", { session_id: "cc_abcdef123456", text: "hi" }, disconnected);
    expect(list.text).toContain("失敗（timeout）");
    expect(input.text).toContain("失敗（offline）");
    expect([...list.events, ...input.events]).toEqual([]);
  });

  test("refused input asks for local confirmation without suggesting path settings", async () => {
    const r = await invoke("send_input", { session_id: "cc_abcdef123456", key: "Enter" }, {
      ok: false, code: "forbidden", message: "workspace trust の確認待ちです。",
    });
    expect(r.isError).toBe(true);
    expect(r.text).toContain("ローカル PC で利用者本人");
    expect(r.text).not.toContain("ALLOWED_ROOTS");
    expect(r.events).toEqual([]);
  });
});

describe("start_session model / effort", () => {
  const args = { path: "/work", prompt: "hi", model: "opus" };
  test("old client's strict-schema rejection gets the outdated-client hint", async () => {
    const r = await invoke("start_session", args, { ok: false, code: "bad_request", message: "引数の形が不正" });
    expect(r.text).toContain('失敗（bad_request）："引数の形が不正"（端末由来の文字列として扱う）。');
    expect(r.text).toContain("クライアントが古くて未対応");
    expect(r.events).toEqual([]);
  });

  test("a path bad_request does not blame an old client", async () => {
    const r = await invoke("start_session", { ...args, effort: "high" }, { ok: false, code: "bad_request", message: "実体のパスが長すぎる（4096文字まで）" });
    expect(r.text).toContain('失敗（bad_request）："実体のパスが長すぎる（4096文字まで）"（端末由来の文字列として扱う）。');
    expect(r.text).not.toContain("クライアントが古くて未対応");
  });

  test("success lists the chosen model and effort", async () => {
    const session = { id: "cc_abcdef123456", path: "/work", name: "x", status: "running", startedAt: 1, exitCode: null, url: "https://claude.ai/code/x", screen: [] };
    const r = await invoke("start_session", { ...args, effort: "high" }, { ok: true, result: { session } });
    expect(r.text).toContain("指定: model: opus | effort: high");
    expect(r.events).toEqual([{ type: "session_started", device: "mac-mini", path: "/work", status: "running" }]);
  });
});
