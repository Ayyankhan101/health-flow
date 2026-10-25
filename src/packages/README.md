# Packages

Each package here is a **deep module**: a lot of behaviour behind a small interface. The public surface is the **entry points** — the files at the package root. Everything in a subfolder is private.

```
src/packages/<name>/
  index.ts        ← entry point (public)
  lib/            ← implementation (private)
  tests/          ← tests and fixtures (private)
```

## Rules

1. Code outside a package imports only that package's entry points, never `lib/`.
2. A package's own files may import each other freely.
3. Tests exercise packages through their entry points, even their own.
4. No dependency cycles.

Import through several small entry points (`index.ts`, `server.ts`) rather than growing one barrel file that re-exports a whole subtree.

Run `npm run lint:boundaries` (part of `npm run check`) to enforce all four rules.
