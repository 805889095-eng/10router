// CodeBuddy CLI identity — single source of truth for the fingerprint the CN and
// Intl channels present upstream.
//
// Why a shared module: the version used to be hardcoded in six places across two
// registries and two executors, so every upstream release meant six edits and one
// of them always got missed. A stale UA is itself a bot fingerprint (2.108.1 was
// once 68 releases behind).
//
// Verified against `@tencent-ai/codebuddy-code` 2.192.0 — the shipped bundle at
// dist/codebuddy-headless.js. Notes from that extraction:
//   - The official 2.x CLI does NOT emit a literal `CLI/x.y.z CodeBuddy/x.y.z`
//     User-Agent. It builds one dynamically (CLI/TUI/IDE tokens are present in the
//     bundle) and derives X-IDE-Type/Name/Version from clientInfoProvider, whose
//     ideVersion defaults to "0.0.0" when nothing injects it.
//   - What we send is therefore a *reconstructed* identity, not a byte-exact copy.
//     It has not tripped detection, and it is strictly closer to a real client than
//     the old IDE-plugin identity (which claimed X-IDE-Type: IDE with a CLI-series
//     version — a pair no real client can produce).
//   - Keep the header SET in sync when bumping. 2.184.0 is NOT a version-only
//     release: it adds the attribution pair X-Agent-Core: "agent-cli" and
//     X-Feature-Module (empty when no feature module) to every model call, so the
//     header set moved and the executors must mirror it.
//   - 2.185.0 was a version-only move for us: re-checked against its bundle,
//     `resolveFeatureModule` still yielded "cli_local" for a CLI identity and nothing
//     new was added to the header set. Its only attribution change was how
//     X-Agent-Purpose is derived for auxiliary/Mod-plugin calls (#184-185); our value
//     is the plain "conversation" one, which is unaffected.
//   - `x-codebuddy-request: 1` must stay absent: the CLI only emits it on its LOCAL
//     daemon endpoints, so forwarding it upstream marks the request as non-official.
//   - 2.186.0 was a version-only move: its changelog was feature/UI/sandbox work
//     (macOS file protection, /model panel, plugin mcp.json, Web UI dock), no auth,
//     header or identity changes; the bundle carried the same nine header names and a
//     single version literal.
//   - 2.191.2 through 2.192.0 are version-only moves for the fingerprint: the bundle's
//     header-name set is byte-identical to 2.191.1 (same 70 X-* names, empty diff), one
//     version literal, `x-codebuddy-request` still LOCAL-daemon-only. The 2.191.2–2.191.8
//     changelog lines about "login device identity" (本地持久化设备标识、客户端版本与平台
//     请求头注入) cover the DEVICE-REGISTRATION path, not model calls: the bundle's device
//     module (X-Device-Id / X-Device-Name / X-Device-Token / X-Channel-Device-Id) is only
//     used by the login/registration reporter, and the model-call header set is identical
//     to 2.187.0 — same nine names, one version literal, `x-codebuddy-request` still
//     LOCAL-daemon-only. Never add device headers to model requests: a real CLI does not
//     send them there.
//   - 2.187.0 was also a version-only move for the fingerprint: its changelog is
//     workflow work (session branches, Agent Home DMs/standing agents, WeCom channel,
//     MCP catalog staleness, traceId handling, history compression). No header was
//     added or dropped — the bundle still carries the same nine names, `x-codebuddy-request`
//     still only appears on the LOCAL daemon paths, and there is one version literal.
export const CODEBUDDY_CLI_VERSION = "2.192.0";

/**
 * Attribution headers the CLI attaches to every model call since 2.184.0.
 * Values captured from a live 2.184.0 CLI run against a mock upstream
 * (CODEBUDDY_BASE_URL + fake token) — the real request carried:
 *   X-Agent-Core: agent-cli        (hardcoded literal in the bundle)
 *   X-Feature-Module: cli_local    (resolveFeatureModule: ideType AND ideName are
 *                                   "cli" → "cli_local"; the `?? ""` fallback only
 *                                   fires for NON-CLI identities, so an empty value
 *                                   is itself a mismatch for a CLI-identity client)
 *   X-Agent-Runtime: other         (normalizeAgentRuntime returns "other" for
 *                                   anything outside AGENT_RUNTIMES; nothing in the
 *                                   bundle ever writes "local-agent" — that value
 *                                   only arrives from host baggage / session meta /
 *                                   CODEBUDDY_AGENT_RUNTIME env)
 * Sending a value the real client never produces is worse than a version drift:
 * it is a positive contradiction, not an absence.
 */
export const CODEBUDDY_AGENT_CORE = "agent-cli";
export const CODEBUDDY_FEATURE_MODULE = "cli_local";
export const CODEBUDDY_AGENT_RUNTIME = "other";

/** The UA both channels send. */
export const CODEBUDDY_USER_AGENT = `CLI/${CODEBUDDY_CLI_VERSION} CodeBuddy/${CODEBUDDY_CLI_VERSION}`;

/**
 * Identity headers shared by the CN and Intl transports. Callers spread this into
 * their own `headers` so channel-specific additions stay local.
 *
 * Values below are byte-for-byte from a live 2.184.0 CLI capture. The two groups
 * added on top of the original set are deliberate:
 *   - `X-Private-Data: false` is a constant on every real request.
 *   - `x-stainless-*` is the stamp the OpenAI Node SDK (which the CLI bundles)
 *     puts on every call: os/arch/runtime describe the machine running the CLI
 *     (they vary per user — the values here are the ones our capture host sent),
 *     while package-version is fixed by the CLI's own dependency (7.39.0) and
 *     retry-count is 0 on a first attempt.
 * NOT mirrored on purpose: the OTel family (`traceparent`, `b3`, `baggage`,
 * `X-B3-*`, `X-Trace-ID`) — those must agree with each other on trace/span ids,
 * and an inconsistent hand-rolled set is a stronger tell than no set at all.
 * `X-Root-Request-ID` is also absent (it duplicates X-Conversation-Request-ID).
 */
export function codebuddyIdentityHeaders() {
  return {
    "User-Agent": CODEBUDDY_USER_AGENT,
    "X-Product": "SaaS",
    "X-IDE-Type": "CLI",
    "X-IDE-Name": "CLI",
    "X-IDE-Version": CODEBUDDY_CLI_VERSION,
    "X-Private-Data": "false",
    "x-stainless-arch": "x64",
    "x-stainless-lang": "js",
    "x-stainless-os": "Linux",
    "x-stainless-package-version": "7.39.0",
    "x-stainless-retry-count": "0",
    "x-stainless-runtime": "node",
    "x-stainless-runtime-version": "v26.13.0",
    "Content-Type": "application/json",
    "x-requested-with": "XMLHttpRequest",
  };
}
