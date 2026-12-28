<h1 align="center">auto-naming-rex-panes</h1>

<p align="center">A Pi extension that lets the agent name its own Rex pane and tab.</p>

## Why

Every pane in Rex starts as `shell` or `π - ...`. Once a few agents are running, the only way to tell them apart is to remember which pane holds which task. You could rename them by hand, but you have to wait for the agent to say what it is doing before you know what to call the pane.

Pi already knows the task on its first turn. This extension turns that into a `name_rex_pane` tool and asks the agent to call it once, so the pane and tab get a short topic label straight away.

## What it does

- Registers the `name_rex_pane` tool inside Rex, detected from `REX_BLOCK` or `REX_SESSION`.
- On the agent's first turn, hints the agent to call the tool with a 2 to 4 word label in normal capitalization.
- Renames the pane and its tab to that label.
- Leaves hand-set labels alone unless the tool is called with `force: true`.
- Does nothing outside Rex, in non-interactive sessions, or when Pi is not the pane's foreground process.
- Makes no extra model call: the label comes from the agent's normal first turn.

## Install

From GitHub:

```sh
pi install git:github.com/ganidhu/auto-naming-rex-panes
```

From a clone or local path:

```sh
pi install ./auto-naming-rex-panes
```

## How it works

When a Pi session starts in a Rex pane, the extension inspects the current pane label. If it is still a generated label (`shell`, empty, or `π - ...`), the next agent turn gets a system hint to call `name_rex_pane`. The tool cleans the label, checks that Pi is the foreground process of the pane, then renames the pane and its tab with `rex block rename` and `rex window rename`.

If the pane or tab was already renamed by hand, it is kept. Pass `force: true` to overwrite it.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT
