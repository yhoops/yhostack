import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";

export default function (pi: ExtensionAPI) {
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
