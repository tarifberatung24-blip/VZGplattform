> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# Agent Skills in VZGplattform

The project's reusable agent instructions follow the open **Agent Skills** format —
the portable standard maintained at
[agentskills.io](https://agentskills.io/specification) (source:
[github.com/agentskills/agentskills](https://github.com/agentskills/agentskills)).
This document explains the format, where the project's skills live, and how
conformance is enforced so a skill cannot silently stop loading.

## What the format is

A skill is a directory containing a `SKILL.md` file. That file starts with YAML
frontmatter and continues with Markdown instructions:

```
horizon-example/
├── SKILL.md          # required: frontmatter + instructions
├── scripts/          # optional: executable code
├── references/       # optional: deeper documentation
└── assets/           # optional: templates, data
```

Frontmatter fields:

| Field | Required | Rule |
| --- | --- | --- |
| `name` | yes | 1–64 chars, lowercase letters/digits/hyphens, no leading/trailing hyphen, no `--`, **must equal the directory name** (the project restricts this to ASCII kebab-case) |
| `description` | yes | 1–1024 chars; says what the skill does **and when to use it** |
| `license` | no | license name or a reference to a bundled file |
| `compatibility` | no | up to 500 chars of environment requirements |
| `metadata` | no | string-to-string map for client-specific data |
| `allowed-tools` | no | space-separated pre-approved tools (experimental) |

Every skill in this project also carries `license: Proprietary` and
`metadata: { author: tarifberatung24-blip, version: "1.0.0" }`, and opens its
body with the `Use …` trigger line followed by a `## When not to use` section.
That boundary is deliberate: a description that only says what a skill does
triggers on near-miss tasks, so each skill names the adjacent work it must
*not* absorb (see [Writing the description](#writing-the-description)).

Clients read only `name` and `description` at startup, then load the body only
when a task matches — *progressive disclosure*. Because of this, a broken
`description` means the skill never activates, and the failure is invisible at
runtime. That is the failure this project guards against.

## Where the project's skills live

Two families exist and are **not** interchangeable:

1. **`.openhands/skills/`** — the project's 36 Agent Skills. Each is a real
   `SKILL.md` directory conforming to the format above. This is the set the
   conformance check covers and the set documented in
   [`AI_SKILLS.md`](./AI_SKILLS.md) and
   [`AI_ORCHESTRATION.md`](./AI_ORCHESTRATION.md). 34 are HORIZON-authored
   (`horizon-*`); 2 are vendored from
   [`supabase/agent-skills`](https://github.com/supabase/agent-skills) (`supabase`,
   `supabase-postgres-best-practices`, MIT), committed as real directories with the
   project conventions layered on so they pass the same check.
2. **`skills/`** — seven **Alpha Team SOP contracts** (`SOP-*-00x`). These are
   internal procedure documents read by `lib/horizon/agent/skills.ts`, not Agent
   Skills: they carry a version line, procedure, refusal conditions and output
   sections, and are validated by `lib/horizon/agent/skills.test.ts`. They are
   deliberately left out of the conformance check.

A third, machine-generated `graft` skill lives under `.claude/skills/`, which is
gitignored and therefore not part of the repository.

### Adding a vendored skill

`npx skills add <owner>/<repo>` writes real directories under the gitignored
`.agents/skills/` and leaves **symlinks** in `.openhands/skills/`. Do not commit
those symlinks: they point outside the repository and break the check in CI.
Copy the skill directory in as real files instead, then satisfy the project
conventions (`license`, `metadata.version`, a `## When not to use` section) so
`pnpm skills:check` stays green.

## How conformance is enforced

`scripts/skills-check.mjs` validates every skill under `.openhands/skills/`
against the format. It is a dependency-free re-implementation of the reference
validator (`skills-ref`) using Node built-ins only, so it runs in CI and in a
bare sandbox without installing anything. It checks the rules that matter:

- `SKILL.md` exists and starts with closed frontmatter;
- only allowed frontmatter fields are present;
- `name` and `description` exist, are non-empty and within their limits;
- `name` obeys the character rules **and matches its directory name**;
- `description` is at most 1024 characters.

```bash
pnpm skills:check          # human-readable summary, exit 1 on any failure
node scripts/skills-check.mjs --json          # machine-readable report
node scripts/skills-check.mjs --root <dir>    # check another directory
```

`scripts/skills-check.test.mjs` asserts that every shipped skill conforms **and**
that the checker still rejects each malformed case, so the gate cannot pass by
accident. CI runs `pnpm skills:check` after the test suite
(`.github/workflows/ci.yml`).

## Adding a skill

1. Create `.openhands/skills/<name>/SKILL.md`. The directory name is the `name`.
2. Write frontmatter with `name` and a `description` that says when to use it.
3. Keep the body focused: what the agent would not know without it, plus any
   project-specific gotchas. Move long reference material into `references/`.
4. Run `pnpm skills:check` and `pnpm test`.
5. List the new skill in [`AI_SKILLS.md`](./AI_SKILLS.md) (and
   [`AI_ORCHESTRATION.md`](./AI_ORCHESTRATION.md) if it joins the orchestration
   set).

### Writing the description

The description is the only text a client sees before deciding to load the skill.
Follow the standard's guidance
([optimizing descriptions](https://agentskills.io/skill-creation/optimizing-descriptions)):

- use imperative phrasing ("Use this skill when …"), not "this skill does …";
- describe the user's intent, not the skill's internals;
- be specific enough to avoid triggering on near-miss tasks, broad enough to
  catch the request when the user does not name the domain.

A minimal, valid skill:

```markdown
---
name: roll-dice
description: Roll dice using a random number generator. Use when asked to roll a die (d6, d20, etc.) or generate a random roll.
---

Roll a die with `echo $((RANDOM % <sides> + 1))`.
```

## Relationship to the Alpha Team SOP contracts

The seven `skills/*` contracts are governed separately by
[`HORIZON_ALPHA_TEAM_BLUEPRINT_BG.md`](./HORIZON_ALPHA_TEAM_BLUEPRINT_BG.md) and
`lib/horizon/agent/skills.ts`. If one of them should also become a discoverable
Agent Skill, add it under `.openhands/skills/` rather than changing the contract
in place, so the app pipeline and the skills clients stay decoupled.
