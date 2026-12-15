import type { ExtensionAPI } from "@oh-my-pi/pi-coding-agent";
import context from "../yhostack/tools/session-context.cjs";

export default function (pi: ExtensionAPI) {
  pi.on("before_agent_start", (event, ctx) => {
    if (event.reason === "revive" || event.systemPrompt.some(text => text.includes(context.heading))) return;
    const text = context.sessionContext(ctx.cwd);
    if (text) return { systemPrompt: [...event.systemPrompt, text] };
  });
}
