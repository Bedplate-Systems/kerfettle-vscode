# Agent workflow

1. Read the README, roadmap, architecture or design notes and applicable specifications. Inspect nearby callers, tests and the working tree before editing.
2. Keep changes scoped. Preserve unrelated edits and existing tests. Explain any necessary test replacement in the review. Use small commits with one checkable purpose.
3. Implement actual behavior. Add a regression that fails for the defect. Run correctness checks before timing. Preserve language semantics at every optimization level.
4. Record commands, versions, failures and limitations. Keep checks enabled. Investigate failures and distinguish local verification from hosted CI.
5. Review new dependencies, versions, licenses, and the locked graph. Keep credentials, private data and machine-specific caches outside Git.
6. Record substantial design changes in a decision document. Update the roadmap and implementation status when a task finishes. Label future functionality explicitly.
7. Avoid destructive Git operations, history rewrites and force pushes. Work in a separate branch when integrating with an existing project. Inspect the staged diff before publishing.

Keep editor providers, the compiler bridge, grammars and host tests in their own directories. Build release VSIX files on GitHub Actions and test the packaged artifact before publication.

## Update documentation with every change

Before finishing a task, update the affected documentation in the same change or a linked documentation commit. Cover observable behavior, syntax, CLI or installation steps, diagnostics, ABI, benchmarks, configuration and limitations wherever they change. For an internal change, update any affected architecture or contributor notes. If existing documentation still applies, state why in the handoff.

Put the shortest working path first. Explain terms on first use and link to detailed rules. Keep examples runnable, describe expected results, and execute changed commands before publishing. Mark planned behavior as planned. Prepare the docs while implementing the change so each task leaves a small, current update.

Update the [Kerfettle MDX guides](https://github.com/Bedplate-Systems/kerfettle-docs) whenever a user-facing Kerfettle workflow changes. Keep the specification and ABI with the compiler and link the companion change when publishing.
