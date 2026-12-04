# Archived: Third Wave relay version

The first version of phone control ran over a Third Wave relay: a custom server (`server.mjs`) proxied WebSockets, and `mock-relay.mjs` (originally in `scripts/`) stood in for the relay during development. It was replaced on December 2, 2026 by a plain HTTP route (`src/app/api/control`) so the whole prototype can run on Vercel, which does not host WebSocket servers.

These files are kept for reference and are not built, linted or run. To restore them, move `tw/` to `src/lib/tw`, `api/session` to `src/app/api/tw/session`, and the two scripts back to the project root and `scripts/`, and add `ws` to the dependencies.
