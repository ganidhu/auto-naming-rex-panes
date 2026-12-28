# Changelog

## [0.1.0] - 2026-12-24

### Added

- Name the current Rex pane and tab from the agent's first turn via `name_rex_pane`.
- Leave hand-set labels alone unless `force: true` is passed.
- Skip naming outside Rex, non-TUI sessions, and non-foreground processes.
- Use normal sentence-case labels, preserving proper nouns and acronyms.
