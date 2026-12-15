import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import context from "../tools/session-context.cjs";

export default function (pi: ExtensionAPI) {
  pi.on("before_agent_start", (event, ctx) => {
    if (event.systemPrompt.includes(context.heading)) return;
    const text = context.sessionContext(ctx.cwd);
    if (text) return { systemPrompt: event.systemPrompt + "\n\n" + text };
  });

  pi.registerCommand("yhostack", {
    description: "Start or resume a product and engineering task with yhostack",
    handler: async (args) => {
      const request = args.trim();
      const prompt = request
        ? `/skill:yhostack ${request}`
        : "/skill:yhostack";
      await pi.sendUserMessage(prompt, { expandPromptTemplates: true });
    },
  });
}
