# Editor support

The shared browser checker exports LLVM IR for the documentation playground.

The grammar and bundled checker support Kerfettle 0.1.16 structs. Editor symbols include declared structs and their fields. Field completion and navigation use explicit annotations and direct constructor initializers.

Expression diagnostics use compiler source ranges. Remaining editor work includes richer type inference for field access and ranges on declaration and statement errors.

Implemented for Kerfettle 0.1.3: highlighting, snippets, file-local symbols and completions, and live compiler diagnostics.
