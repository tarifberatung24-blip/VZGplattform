# HORIZON Agent Skills architecture

## Source of truth

All editable project skills live in `.agents/skills/`. This is the canonical vendor-neutral
Agent Skills tree and the only location where skill content should be changed.

The former `.openhands/skills/` tree is migrated into this canonical location. Do not
recreate legacy or Copilot-only copies such as `.openhands/skills/` or `.github/skills/`.

## Generated compatibility mirrors

The repository uses native Agent Skills locations rather than relying on prompt-only copies:

- `.agents/skills/` — shared project location supported by GitHub Copilot and OpenAI Codex; OpenHands project skills also use this path.
- `.claude/skills/` — native Claude Code project skills and an additional GitHub Copilot-compatible location.
- `.clinerules/skills/` — supported Cline project skill location.

HORIZON keeps the latter two as generated, byte-identical mirrors. A runtime may need a new
session after a skills update because discovery is generally performed at session start. The
first acceptance test for each runtime must confirm that the skill appears in its customization
or slash-command UI and that a targeted test actually loads the expected instructions.

Edit only `.agents/skills/`, then run:

```bash
pnpm agents:sync
pnpm skills:check
pnpm agents:check
```

Commit the canonical files and both generated mirrors in the same pull request. CI compares
every file path and byte sequence; a missing, extra, or modified mirror fails governance.

## Compatibility boundary

A common on-disk format does not force every agent to load a skill. Each agent must support
the canonical Agent Skills path or one of the checked-in adapter paths. Do not claim that a
runtime discovers or activates a skill until verified with that runtime. Repository policy,
security boundaries, production approvals, and tenant isolation are enforced by GitHub and
tests—not by expecting a model to read a skill file.

## Validation

- `pnpm skills:check`: validates frontmatter and Agent Skills conformance in the canonical tree.
- `pnpm agents:sync`: regenerates the tool-specific mirrors.
- `pnpm agents:check`: checks both project MCP configurations and exact mirror parity.
