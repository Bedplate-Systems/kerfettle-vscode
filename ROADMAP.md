# Editor support

The shared browser checker exports LLVM IR for the documentation playground.

Expression diagnostics now use compiler source ranges. The grammar and bundled checker support Kerfettle 0.1.15, including i64 and f64 arrays and writable and read-only i64 slices.

Implemented for Kerfettle 0.1.3: highlighting, snippets, file-local symbols and completions, and live compiler diagnostics. Remaining work includes ranges on declaration and statement errors.
