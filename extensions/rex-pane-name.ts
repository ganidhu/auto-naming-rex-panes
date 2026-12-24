import { execFile } from "node:child_process";
import { Type } from "typebox";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const REX_BLOCK = process.env.REX_BLOCK;

const GENERATED_BLOCK = /^(|shell|π - .*)$/;
const GENERATED_WINDOW = /^(|Window [0-9a-f]{6,8})$/;

function rex(args: string[]): Promise<any> {
  return new Promise((resolve, reject) => {
    execFile("rex", args, { timeout: 8000 }, (err, stdout, stderr) => {
      if (err) {
        reject(new Error((stderr || stdout || err.message).trim()));
        return;
      }
      const text = stdout.trim();
      try {
        resolve(JSON.parse(text));
      } catch {
        resolve(text);
      }
    });
  });
}

function cleanLabel(raw: string): string | undefined {
  const label = raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 48);
  return label.length > 0 ? label : undefined;
}

export default function rexPaneName(pi: ExtensionAPI) {
  if (!REX_BLOCK && !process.env.REX_SESSION) return;

  let needsName = true;

  const refreshNeedsName = async () => {
    const blockId = process.env.REX_BLOCK;
    if (!blockId) {
      needsName = false;
      return;
    }
    try {
      const inspected = await rex(["block", "inspect", blockId, "--json"]);
      const label = inspected?.block?.label ?? "";
      needsName = GENERATED_BLOCK.test(label);
    } catch {
      // Keep whatever we knew if inspection fails.
    }
  };

  pi.on("session_start", async (_event, ctx) => {
    if (ctx?.mode && ctx.mode !== "tui") return;
    await refreshNeedsName();
  });

  pi.on("before_agent_start", async (event, ctx) => {
    if (!needsName) return;
    if (ctx?.mode && ctx.mode !== "tui") return;
    const hint =
      'This session runs in an unnamed Rex pane. Before doing anything else in this turn, call name_rex_pane once with a 2-4 word task label in normal capitalization (sentence case), preserving proper nouns and acronyms (for example "Disk cleanup" or "GAK account picker"). Do not make the label all lowercase. Then continue normally. Do not ask the user what to name it.';
    const result: { systemPrompt?: string; message?: any } = {};
    const sections = event?.systemPromptOptions?.sections;
    if (sections) {
      sections.rexnaming = hint;
    } else if (typeof event?.systemPrompt === "string") {
      result.systemPrompt = event.systemPrompt + "\n\n" + hint;
    }
    result.message = {
      customType: "rex-pane-name",
      content: hint,
      display: false,
    };
    return result;
  });

  pi.registerTool({
    name: "name_rex_pane",
    label: "Name Rex pane",
    description:
      "Rename this Rex pane and its tab to a short task label. Only available inside a Rex terminal. Leaves labels that were set by hand alone unless force is true.",
    promptSnippet: "Rename this Rex pane and tab to a short task label",
    promptGuidelines: [
      "You MUST call name_rex_pane in your first turn before answering, with a 2-4 word topic label in normal capitalization (sentence case), preserving proper nouns and acronyms (for example \"Disk cleanup\" or \"GAK account picker\"). Do not make the label all lowercase. Do not call name_rex_pane again unless the task changes or the user asks.",
    ],
    parameters: Type.Object({
      label: Type.String({ description: "Short task label, 2 to 4 words, in normal capitalization" }),
      force: Type.Optional(
        Type.Boolean({
          description: "Overwrite a label that was set by hand",
        }),
      ),
    }),

    async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
      const blockId = process.env.REX_BLOCK;
      if (!blockId) {
        return {
          content: [{ type: "text", text: "Not inside a Rex block; nothing to name." }],
          details: { skipped: "no REX_BLOCK" },
          isError: true,
        };
      }

      if (ctx?.mode && ctx.mode !== "tui") {
        return {
          content: [{ type: "text", text: `Mode is ${ctx.mode}; Rex pane naming only runs in an interactive Rex terminal.` }],
          details: { skipped: "not tui" },
        };
      }

      const label = cleanLabel(params.label);
      if (!label) {
        return {
          content: [{ type: "text", text: "Label is empty; pass a short task label." }],
          details: { skipped: "empty label" },
          isError: true,
        };
      }

      try {
        const inspected = await rex(["block", "inspect", blockId, "--json"]);
        const block = inspected?.block;
        if (!block?.block_id) {
          return {
            content: [{ type: "text", text: "Could not inspect this Rex pane." }],
            details: { skipped: "inspect failed" },
            isError: true,
          };
        }

        const proc = await rex(["block", "call", "-b", blockId, "process"]);
        const foregroundPid = proc?.foreground?.pid;
        if (typeof foregroundPid === "number" && foregroundPid !== process.pid) {
          return {
            content: [
              {
                type: "text",
                text: "This Pi process is not the foreground process of the pane; leaving the pane name alone.",
              },
            ],
            details: { skipped: "not foreground", foregroundPid, pid: process.pid },
          };
        }

        const blockLabel: string = block.label ?? "";
        const windowId: string | undefined = block.window_id;

        let windowLabel = "";
        if (windowId) {
          const listed = await rex(["window", "ls", "--json"]);
          const windows = listed?.windows ?? [];
          const match = windows.find((w: any) => w.window_id === windowId);
          windowLabel = match?.label ?? "";
        }

        const renamed: string[] = [];
        const kept: string[] = [];

        const blockIsGenerated = GENERATED_BLOCK.test(blockLabel);
        if (params.force || blockIsGenerated) {
          if (blockLabel !== label) {
            await rex(["block", "rename", block.block_id, label]);
            renamed.push(`pane ${JSON.stringify(blockLabel)} -> ${JSON.stringify(label)}`);
          }
        } else {
          kept.push(`pane ${JSON.stringify(blockLabel)}`);
        }

        const windowIsGenerated = GENERATED_WINDOW.test(windowLabel);
        if (windowId && (params.force || windowIsGenerated)) {
          if (windowLabel !== label) {
            await rex(["window", "rename", windowId, label]);
            renamed.push(`tab ${JSON.stringify(windowLabel)} -> ${JSON.stringify(label)}`);
          }
        } else if (windowLabel) {
          kept.push(`tab ${JSON.stringify(windowLabel)}`);
        }

        const parts: string[] = [];
        if (renamed.length) parts.push(`Renamed ${renamed.join("; ")}`);
        if (kept.length) parts.push(`left custom ${kept.join(", ")}`);
        if (!parts.length) parts.push("Already named " + JSON.stringify(label));

        needsName = false;

        return {
          content: [{ type: "text", text: parts.join(". ") + "." }],
          details: { label, renamed, kept },
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: "text", text: `Could not rename Rex pane: ${message}` }],
          details: { error: message },
          isError: true,
        };
      }
    },
  });
}
