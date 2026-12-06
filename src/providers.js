const v = require('vscode');
const { indexDocument, visible, lookup, fieldsOf } = require('./symbols');
const selector = { language: 'kerfettle' };
const cache = new WeakMap();
function index(doc) {
  if (cache.get(doc)?.version !== doc.version) {
    cache.set(doc, { version: doc.version, symbols: indexDocument(doc.getText()) });
  }
  return cache.get(doc).symbols;
}
function inComment(doc, pos) {
  return doc.lineAt(pos).text.slice(0, pos.character).includes('//');
}
function range(doc, start, end) {
  return new v.Range(doc.positionAt(start), doc.positionAt(end));
}
function symbolAt(doc, pos) {
  if (inComment(doc, pos)) return;
  const word = doc.getWordRangeAtPosition(pos, /[A-Za-z_]\w*/);
  if (!word) return;
  const symbols = index(doc);
  const name = doc.getText(word);
  const prefix = doc.lineAt(pos).text.slice(0, word.start.character);
  const receiver = /\b([A-Za-z_]\w*)\s*\.\s*$/.exec(prefix);
  const at = doc.offsetAt(word.start);
  if (receiver) return fieldsOf(symbols, receiver[1], at)?.find(field => field.name === name);
  return lookup(symbols, name, at);
}
function register(context) {
  context.subscriptions.push(
    v.languages.registerCompletionItemProvider(selector, {
      provideCompletionItems(doc, pos) {
        if (inComment(doc, pos)) return [];
        const prefix = doc.lineAt(pos).text.slice(0, pos.character);
        const receiver = /\b([A-Za-z_]\w*)\s*\.\s*\w*$/.exec(prefix);
        if (receiver) {
          const fields = fieldsOf(index(doc), receiver[1], doc.offsetAt(pos));
          if (fields) return fields.map(field => {
            const item = new v.CompletionItem(field.name, v.CompletionItemKind.Field);
            item.detail = field.detail;
            return item;
          });
          const item = new v.CompletionItem('len', v.CompletionItemKind.Property);
          item.detail = 'i32 · array or slice length';
          return [item];
        }
        const items = visible(index(doc), doc.offsetAt(pos)).map(s => {
          const kind = { function: v.CompletionItemKind.Function, struct: v.CompletionItemKind.Struct }[s.kind]
            ?? v.CompletionItemKind.Variable;
          const item = new v.CompletionItem(s.name, kind);
          item.detail = s.detail;
          return item;
        });
        return items.concat('fn struct let var if else while for in break continue return true false i32 i64 f64 bool'.split(' ')
          .map(word => new v.CompletionItem(word, v.CompletionItemKind.Keyword)));
      }
    }, '.'),
    v.languages.registerDefinitionProvider(selector, {
      provideDefinition(doc, pos) {
        const s = symbolAt(doc, pos);
        if (s) return new v.Location(doc.uri, range(doc, s.start, s.start + s.name.length));
      }
    }),
    v.languages.registerHoverProvider(selector, {
      provideHover(doc, pos) {
        const s = symbolAt(doc, pos);
        if (s) return new v.Hover(new v.MarkdownString().appendCodeblock(s.detail, 'kerfettle'));
      }
    }),
    v.languages.registerDocumentSymbolProvider(selector, {
      provideDocumentSymbols(doc) {
        const symbols = index(doc);
        return [...symbols.structs, ...symbols.functions].map(s => {
          const kind = s.kind === 'struct' ? v.SymbolKind.Struct : v.SymbolKind.Function;
          const symbol = new v.DocumentSymbol(s.name, s.detail, kind,
            range(doc, s.begin, s.end), range(doc, s.start, s.start + s.name.length));
          if (s.fields) symbol.children = s.fields.map(field => new v.DocumentSymbol(
            field.name, field.detail, v.SymbolKind.Field,
            range(doc, field.start, field.end), range(doc, field.start, field.start + field.name.length)
          ));
          return symbol;
        });
      }
    })
  );
}
module.exports = { register };
