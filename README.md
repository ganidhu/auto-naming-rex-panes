# auto-naming-rex-panes

A Pi extension that lets the agent name its own Rex pane and tab.

When Pi starts inside a Rex pane (detected from `REX_BLOCK` / `REX_SESSION`), the extension registers a `name_rex_pane` tool and asks the agent to call it once on its first turn with a short topic label. The tool renames the pane and its tab to that label.

- Does nothing outside Rex.
- Leaves hand-set labels alone unless called with `force: true`.
- Only runs in interactive (`tui`) sessions and only from the pane's foreground process.
- No extra model call: the label comes from the agent's normal first turn.

## Install

```bash
pi install ~/pi-extensions/auto-naming-rex-panes
```
