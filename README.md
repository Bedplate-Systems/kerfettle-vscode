# Kerfettle for VS Code

[Download the latest VSIX](https://github.com/Bedplate-Systems/kerfettle-vscode/releases/latest/download/kerfettle-vscode.vsix). In desktop VS Code 1.96 or later, open the Command Palette, run **Extensions: Install from VSIX…**, and select the downloaded file. Open a `.kft` file to activate Kerfettle.

- Syntax highlighting, bracket matching, indentation and line comments. Highlights struct declarations, field access, scalar types and suffixed integer literals.
- Type a function or struct name for completion. The Outline lists functions, structs and their fields. Hover over a field access for its type and press F12 to open the field declaration. Field navigation and completion recognize struct annotations and locals initialized directly with a constructor.
- Parameters and visible local bindings appear in completions. Snippets include `main`, `fn` and `walk`.
- Compiler diagnostics update while you edit, including unsaved changes. A bundled WebAssembly build of the [Kerfettle 0.1.16 compiler library](https://github.com/Bedplate-Systems/kerfettle/tree/27ac62fabf9c59886ab9e5b1ab3aa95cf6961208) checks one module offline. The editor requires no external compiler or Clang.

The compiler currently returns its first error. Expression diagnostics highlight the offending source range. Syntax errors use their reported byte offset. Diagnostics without offsets appear at the start of the document. Navigation works within the current file. Building and running native programs uses the separate Kerfettle toolchain.

See the [editor guide](https://bedplate-systems.github.io/kerfettle-docs/editor/) for setup and diagnostics or the [quickstart](https://bedplate-systems.github.io/kerfettle-docs/quickstart/) to build native programs.

## Development and releases

The grammar and snippets live in syntaxes/ and snippets/. Editor providers, the symbol index and diagnostic worker live in src/. checker/ builds the compiler bridge. tests/unit checks the grammar, index and checker. tests/host installs the packaged VSIX in isolated VS Code profiles and exercises its public editor features.

The [documentation playground](https://bedplate-systems.github.io/kerfettle-docs/playground/) also uses the checker bridge. Its optional `emit_ir` entry returns the same diagnostic length as `check`, and on success exposes LLVM IR via `ir` and `ir_size`. The output is UTF-8 in the instance's memory and is valid until the next checker call.

GitHub Actions builds the universal desktop VSIX on Linux, installs it into the minimum supported and current stable VS Code, and publishes that artifact and its SHA-256 checksum for matching v-prefixed version tags. Each main branch build also exposes the VSIX as a workflow artifact.

[Apache License 2.0](LICENSE).
