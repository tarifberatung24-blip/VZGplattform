---
name: horizon-plugin-lifecycle
description: Evaluate, install, version, sandbox, and remove agent plugins without expanding permissions accidentally. Use for MCP servers, OpenHands extensions, browser plugins, or local agent plugins.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

Use for MCP servers, OpenHands extensions, browser plugins, or local agent plugins.

## When not to use

- Debugging a transport or session failure of an already-approved server (use `horizon-mcp-operations`).

Record source, version, checksum or lock, permissions, network destinations, tools exposed, and rollback path. Review code and documentation before activation. Keep plugins disabled until a smoke test passes. Do not install an unrelated plugin merely because it sounds useful, and never grant write access by default.
