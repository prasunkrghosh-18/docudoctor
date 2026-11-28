/* DocuDoctor — language data: code samples, per-language config and the auto-detection scorer. */

const SAMPLES = {
      python: `class PaymentGateway:
    def __init__(self, api_key: str, sandbox: bool = False):
        self.api_key = api_key
        self.sandbox = sandbox

    def charge(self, amount, currency="USD", metadata=[]):
        total = amount * 1.05
        return {"status": "success", "charged": total}

def calculate_discount(price: float, discount_percent: float):
    discount = price * (discount_percent / 100.0)
    return round(price - discount, 2)

async def send_invoice(user_id: int, invoice_id: str, tags=[]):
    return True`,

      c: `#include <stdio.h>
#include <string.h>

double calculate_discount(double price, double discount_percent) {
    double discount = price * (discount_percent / 100.0);
    return price - discount;
}

int process_transaction(const char* user_id, double amount, int retry_count) {
    if (amount <= 0.0) {
        return -1;
    }
    printf("Processed transaction for %s: $%.2f\\n", user_id, amount);
    return 1;
}

void reset_gateway_cache(void) {
    // Reset cache memory
}`,

      cpp: `#include <string>
#include <vector>

class OrderManager {
public:
    double compute_subtotal(const std::vector<double>& items, double tax_rate) {
        double total = 0.0;
        for (double price : items) {
            total += price;
        }
        return total * (1.0 + tax_rate);
    }

    bool cancel_order(const std::string& order_id, bool refund_immediate) {
        return true;
    }
};

void send_alert(const std::string& message) {
    // Dispatches critical alert
}`,

      java: `package com.docudoctor.example;

import java.util.List;

public class PaymentService {

    public double calculateTotal(double subtotal, double taxRate) {
        return subtotal * (1.0 + taxRate);
    }

    public boolean executeTransaction(String customerId, double totalAmount) {
        if (totalAmount <= 0) {
            return false;
        }
        return true;
    }

    private void logSecurityAudit(String eventId) {
        System.out.println("Security event: " + eventId);
    }
}`
};

const LANG_CONFIG = {
  python:     { ext: 'py',     icon: '🐍', label: 'Python',      name: 'main.py',          styles: ['Google Style', 'NumPy Style', 'Sphinx Style'], styleValues: ['google', 'numpy', 'sphinx'] },
  c:          { ext: 'c',      icon: '⚡', label: 'C Language',  name: 'main.c',           styles: ['Doxygen Style (@brief)'], styleValues: ['doxygen'] },
  cpp:        { ext: 'cpp',    icon: '🚀', label: 'C++',         name: 'main.cpp',         styles: ['Doxygen Style (@brief)'], styleValues: ['doxygen'] },
  java:       { ext: 'java',   icon: '☕', label: 'Java',        name: 'Main.java',        styles: ['Standard Javadoc'], styleValues: ['javadoc'] },
  javascript: { ext: 'js',     icon: '🟨', label: 'JavaScript',  name: 'index.js',         styles: ['JSDoc'], styleValues: ['jsdoc'] },
  typescript: { ext: 'ts',     icon: '🔷', label: 'TypeScript',  name: 'index.ts',         styles: ['TSDoc / JSDoc'], styleValues: ['jsdoc'] },
  go:         { ext: 'go',     icon: '🐹', label: 'Go',          name: 'main.go',          styles: ['GoDoc'], styleValues: ['go_slash'] },
  rust:       { ext: 'rs',     icon: '🦀', label: 'Rust',        name: 'main.rs',          styles: ['RustDoc (///)'], styleValues: ['triple_slash'] },
  csharp:     { ext: 'cs',     icon: '🎯', label: 'C#',          name: 'Program.cs',       styles: ['XML Doc (///)'], styleValues: ['xml_slash'] },
  php:        { ext: 'php',    icon: '🐘', label: 'PHP',         name: 'index.php',        styles: ['PHPDoc'], styleValues: ['jsdoc'] },
  ruby:       { ext: 'rb',     icon: '💎', label: 'Ruby',        name: 'main.rb',          styles: ['YARD / RDoc'], styleValues: ['hash'] },
  swift:      { ext: 'swift',  icon: '🦅', label: 'Swift',       name: 'main.swift',       styles: ['Swift Doc (///)'], styleValues: ['triple_slash'] },
  kotlin:     { ext: 'kt',     icon: '🟣', label: 'Kotlin',      name: 'Main.kt',          styles: ['KDoc'], styleValues: ['jsdoc'] },
  dart:       { ext: 'dart',   icon: '🎯', label: 'Dart',        name: 'main.dart',        styles: ['DartDoc (///)'], styleValues: ['triple_slash'] },
  scala:      { ext: 'scala',  icon: '🔴', label: 'Scala',       name: 'Main.scala',       styles: ['ScalaDoc'], styleValues: ['jsdoc'] },
  r:          { ext: 'r',      icon: '📊', label: 'R',           name: 'script.R',         styles: ['Roxygen2 (#\')'], styleValues: ['hash'] },
  sql:        { ext: 'sql',    icon: '🗄️', label: 'SQL',         name: 'query.sql',        styles: ['SQL Comments (--)'], styleValues: ['sql'] },
  bash:       { ext: 'sh',     icon: '🐚', label: 'Bash / Shell',name: 'script.sh',        styles: ['Shell Comments (#)'], styleValues: ['hash'] },
  powershell: { ext: 'ps1',    icon: '💠', label: 'PowerShell',  name: 'script.ps1',       styles: ['Comment-Based Help'], styleValues: ['hash'] },
  perl:       { ext: 'pl',     icon: '🐪', label: 'Perl',        name: 'script.pl',        styles: ['POD / Comments'], styleValues: ['hash'] },
  lua:        { ext: 'lua',    icon: '🌙', label: 'Lua',         name: 'main.lua',         styles: ['LuaDoc (---)'], styleValues: ['lua'] },
  haskell:    { ext: 'hs',     icon: 'λ',  label: 'Haskell',     name: 'Main.hs',          styles: ['Haddock (-- |)'], styleValues: ['haskell'] },
  elixir:     { ext: 'ex',     icon: '💧', label: 'Elixir',      name: 'main.ex',          styles: ['ExDoc (@doc)'], styleValues: ['elixir'] },
  julia:      { ext: 'jl',     icon: '🔬', label: 'Julia',       name: 'main.jl',          styles: ['Julia Docstrings'], styleValues: ['hash'] },
  solidity:   { ext: 'sol',    icon: '⛓️', label: 'Solidity',    name: 'Contract.sol',     styles: ['NatSpec'], styleValues: ['jsdoc'] },
  objc:       { ext: 'm',      icon: '🍏', label: 'Objective-C', name: 'main.m',           styles: ['HeaderDoc'], styleValues: ['jsdoc'] },
  groovy:     { ext: 'groovy', icon: '🌟', label: 'Groovy',      name: 'Main.groovy',      styles: ['GroovyDoc'], styleValues: ['jsdoc'] },
  matlab:     { ext: 'm',      icon: '📐', label: 'MATLAB',      name: 'script.m',         styles: ['MATLAB Help'], styleValues: ['hash'] },
  html:       { ext: 'html',   icon: '🌐', label: 'HTML',        name: 'index.html',       styles: ['HTML Comments'], styleValues: ['html'] },
  css:        { ext: 'css',    icon: '🎨', label: 'CSS / SCSS',  name: 'styles.css',       styles: ['CSS Doc'], styleValues: ['css'] },
  yaml:       { ext: 'yml',    icon: '⚙️', label: 'YAML',        name: 'config.yml',       styles: ['YAML Comments'], styleValues: ['hash'] },
  json:       { ext: 'json',   icon: '📦', label: 'JSON',        name: 'data.json',        styles: ['JSON Schema'], styleValues: ['data'] }
};

// ─── Theme ─────────────────────────────────────────────

/* ── Auto-detection scorer (weighted multi-signal heuristics) ── */
function _detectCore(code) {
  if (!code || !code.trim()) return null;
  const trimmed = code.trim();

  // Quick exact check for valid JSON object/array
  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed === 'object' && parsed !== null) return { best: 'json', bestScore: 100, second: null, secondScore: 0 };
    } catch (e) {}
  }

  const scores = {
    python: 0, c: 0, cpp: 0, java: 0,
    javascript: 0, typescript: 0, go: 0, rust: 0,
    csharp: 0, php: 0, ruby: 0, swift: 0,
    kotlin: 0, dart: 0, scala: 0, r: 0,
    sql: 0, bash: 0, powershell: 0, perl: 0,
    lua: 0, haskell: 0, elixir: 0, julia: 0,
    solidity: 0, objc: 0, groovy: 0, matlab: 0,
    html: 0, css: 0, yaml: 0, json: 0
  };

  // ── 1. PYTHON ──
  if (/\bdef\s+\w+\s*\(/.test(code))                 scores.python += 25;
  if (/\bimport\s+\w+/.test(code) && !/^import\s+java\b/m.test(code) && !/#include/.test(code) && !/\bfrom\s+['"]/.test(code))
                                                       scores.python += 15;
  if (/\bfrom\s+\w+\s+import\b/.test(code))           scores.python += 30;
  if (/\belif\b/.test(code))                           scores.python += 30;
  if (/\b(self|cls)\b\./.test(code))                   scores.python += 25;
  if (/\basync\s+def\b/.test(code))                    scores.python += 25;
  if (/\bprint\s*\(/.test(code) && !/System\.out/.test(code) && !/printf\s*\(/.test(code))
                                                       scores.python += 10;
  if (/\bclass\s+\w+.*:/.test(code) && !/\{/.test(code.split('\n').find(l => /\bclass\s/.test(l)) || ''))
                                                       scores.python += 20;
  if (/\b__init__\b/.test(code))                       scores.python += 30;
  if (/\b__\w+__\b/.test(code))                        scores.python += 15;
  if (/\b(True|False|None)\b/.test(code))              scores.python += 8;
  if (/\bif\s+__name__\s*==\s*['"]__main__['"]/.test(code)) scores.python += 30;
  if (code.indexOf('""' + '"') !== -1 || code.indexOf("''" + "'") !== -1) scores.python += 15;

  // ── 2. JAVA ──
  if (/\bpublic\s+(static\s+)?class\s+\w+/.test(code)) scores.java += 30;
  if (/\bSystem\.(out|err|in)\b/.test(code))            scores.java += 25;
  if (/\bpublic\s+static\s+void\s+main\s*\(\s*String/.test(code)) scores.java += 40;
  if (/\bpackage\s+[\w.]+;/.test(code))                 scores.java += 30;
  if (/\bimport\s+java\./.test(code))                   scores.java += 35;
  if (/\bimport\s+(javax|org|com)\./.test(code))        scores.java += 30;
  if (/\b(extends|implements)\s+\w+/.test(code))        scores.java += 18;
  if (/\b@Override\b/.test(code))                       scores.java += 25;
  if (/\b@(Autowired|Service|Controller|Component|Bean|Entity|Repository)\b/.test(code))
                                                        scores.java += 25;

  // ── 3. C & C++ ──
  if (/^#include\s*<(stdio|stdlib|string|math|ctype|assert|errno|time|unistd|fcntl|sys\/)/m.test(code))
                                                        scores.c += 25;
  if (/\b(printf|scanf)\s*\(/.test(code))               scores.c += 15;
  if (/\b(malloc|calloc|realloc|free)\s*\(/.test(code)) scores.c += 25;
  if (/\b(size_t|uint8_t|int32_t|uint32_t|int64_t)\b/.test(code)) scores.c += 15;
  if (/\btypedef\s+(struct|enum|union)\b/.test(code))   scores.c += 25;
  if (/^#include\s*<(iostream|string|vector|map|set|algorithm|memory|fstream|sstream|unordered_map)>/m.test(code))
                                                        scores.cpp += 28;
  if (/\bstd::/.test(code))                             scores.cpp += 32;
  if (/\b(cout|cin|cerr|endl)\b/.test(code))            scores.cpp += 25;
  if (/\busing\s+namespace\b/.test(code))               scores.cpp += 25;
  if (/\b(nullptr|constexpr|decltype)\b/.test(code))    scores.cpp += 20;
  if (/\btemplate\s*</.test(code))                      scores.cpp += 25;
  if (/\b(unique_ptr|shared_ptr|make_unique)\b/.test(code)) scores.cpp += 25;
  if (/#include\s*[<"]/.test(code)) { scores.c += 10; scores.cpp += 10; }
  if (/\bint\s+main\s*\(\s*(void|int\s+argc)/.test(code)) { scores.c += 10; scores.cpp += 10; }

  // ── 4. JAVASCRIPT & TYPESCRIPT ──
  if (/\bconsole\.(log|error|warn|info)\s*\(/.test(code)) { scores.javascript += 22; scores.typescript += 18; }
  if (/\b(const|let)\s+\w+\s*=/.test(code))             { scores.javascript += 12; scores.typescript += 12; }
  if (/\bfunction\s+\w+\s*\(/.test(code))               { scores.javascript += 15; scores.typescript += 12; }
  if (/=>\s*\{/.test(code))                             { scores.javascript += 15; scores.typescript += 15; }
  if (/\b(module\.exports|require\s*\(|document\.getElementById|window\.)/.test(code)) scores.javascript += 25;
  if (/\bexport\s+(default\s+)?(function|const|class|interface|type)\b/.test(code)) { scores.javascript += 15; scores.typescript += 20; }
  if (/\b(interface|type)\s+\w+\s*(\{|=|<)/.test(code)) scores.typescript += 32;
  if (/:\s*(string|number|boolean|any|unknown|never|void)\b/.test(code)) scores.typescript += 28;
  if (/\bas\s+(string|number|boolean|any|const)\b/.test(code)) scores.typescript += 22;

  // ── 5. GO ──
  if (/^package\s+\w+\s*$/m.test(code))                 scores.go += 28;
  if (/\bfunc\s+(\([^)]+\)\s*)?\w+\s*\(/.test(code))    scores.go += 28;
  if (/\bfmt\.(Println|Printf|Sprintf|Errorf)\b/.test(code)) scores.go += 30;
  if (/:=/.test(code))                                  scores.go += 18;
  if (/\b(go\s+func|chan\s+\w+|defer\s+)\b/.test(code)) scores.go += 25;

  // ── 6. RUST ──
  if (/\b(pub\s+)?(async\s+)?fn\s+\w+/.test(code))      scores.rust += 30;
  if (/\bprintln!\s*\(/.test(code) || /\bformat!\s*\(/.test(code)) scores.rust += 32;
  if (/\blet\s+mut\s+\w+/.test(code))                   scores.rust += 28;
  if (/\bimpl(\s*<[^>]+>)?\s+\w+/.test(code))           scores.rust += 25;
  if (/\buse\s+std::/.test(code))                       scores.rust += 30;
  if (/\b(Option|Result|Vec)<[^>]+>/.test(code))        scores.rust += 20;

  // ── 7. C# ──
  if (/\busing\s+System(\.\w+)*;/.test(code))           scores.csharp += 35;
  if (/\bConsole\.(WriteLine|Write)\s*\(/.test(code))   scores.csharp += 30;
  if (/\bnamespace\s+[\w.]+\s*\{/.test(code))           scores.csharp += 25;
  if (/\bstatic\s+void\s+Main\s*\(\s*string\[\]/.test(code)) scores.csharp += 35;
  if (/\bpublic\s+(async\s+)?Task</.test(code))         scores.csharp += 25;

  // ── 8. PHP ──
  if (/<\?php\b/.test(code))                            scores.php += 45;
  if (/\$[a-zA-Z_]\w*\s*=/.test(code) && /\becho\b|->/.test(code)) scores.php += 25;

  // ── 9. RUBY ──
  if (/\bdef\s+\w+/.test(code) && /\bend\b/.test(code) && !/\{/.test(code)) scores.ruby += 28;
  if (/\b(puts|attr_accessor|attr_reader)\b/.test(code)) scores.ruby += 25;
  if (/\.each\s+do\s*\|/.test(code))                    scores.ruby += 25;

  // ── 10. SWIFT ──
  if (/\bimport\s+(Foundation|SwiftUI|UIKit)\b/.test(code)) scores.swift += 35;
  if (/\bguard\s+let\b/.test(code))                     scores.swift += 30;
  if (/\bfunc\s+\w+\s*\([^)]*\)\s*(->\s*\w+)?\s*\{/.test(code) && /\b(let|var)\s+\w+/.test(code)) scores.swift += 25;

  // ── 11. KOTLIN ──
  if (/\bfun\s+\w+\s*\(/.test(code))                    scores.kotlin += 32;
  if (/\bdata\s+class\s+\w+/.test(code))                scores.kotlin += 32;
  if (/\bcompanion\s+object\b/.test(code))              scores.kotlin += 30;
  if (/\b(val|var)\s+\w+\s*:/.test(code) && /\bfun\b/.test(code)) scores.kotlin += 18;

  // ── 12. DART ──
  if (/\bimport\s+['"]package:/.test(code))             scores.dart += 38;
  if (/\bWidget\s+build\s*\(\s*BuildContext\b/.test(code)) scores.dart += 38;
  if (/\bvoid\s+main\s*\(\s*\)\s*(async\s*)?\{/.test(code) && /\bprint\s*\(/.test(code)) scores.dart += 25;

  // ── 13. SCALA ──
  if (/\bobject\s+\w+\s*(extends|\{)/.test(code) && /\bdef\s+/.test(code)) scores.scala += 32;
  if (/\bcase\s+class\s+\w+/.test(code))                scores.scala += 30;

  // ── 14. R ──
  if (/<-\s*function\s*\(/.test(code))                  scores.r += 38;
  if (/\b(library|data\.frame|ggplot)\s*\(/.test(code)) scores.r += 30;
  if (/\w+\s*<-\s*c\s*\(/.test(code))                   scores.r += 25;

  // ── 15. SQL ──
  if (/\b(SELECT\s+.+\s+FROM|CREATE\s+(OR\s+REPLACE\s+)?(TABLE|VIEW|FUNCTION|PROCEDURE)|INSERT\s+INTO|UPDATE\s+\w+\s+SET)\b/i.test(code))
                                                        scores.sql += 40;

  // ── 16. BASH / SHELL ──
  if (/^#!\s*\/(usr\/)?bin\/(env\s+)?(ba|z|sh)/.test(code)) scores.bash += 45;
  if (/\b(echo\s+["']|fi\b|esac\b|done\b)/.test(code) && !/;/.test(code.split('\n')[0])) scores.bash += 22;

  // ── 17. POWERSHELL ──
  if (/\b(Write-Host|Write-Output|Get-ChildItem|Set-Location|\$PSVersionTable)\b/i.test(code)) scores.powershell += 38;
  if (/\[CmdletBinding\(\)\]/i.test(code))              scores.powershell += 40;

  // ── 18. PERL ──
  if (/\buse\s+(strict|warnings);/.test(code))          scores.perl += 40;
  if (/\bmy\s+\$\w+\s*=/.test(code) && /\bsub\s+\w+/.test(code)) scores.perl += 35;

  // ── 19. LUA ──
  if (/\blocal\s+function\s+\w+/.test(code))            scores.lua += 38;
  if (/\belseif\b/.test(code) && /\bthen\b/.test(code) && /\bend\b/.test(code)) scores.lua += 35;

  // ── 20. HASKELL ──
  if (/^\w+\s*::\s*[\w\s\->()]+$/m.test(code))          scores.haskell += 32;
  if (/\bputStrLn\b|\bderiving\s*\(/.test(code))        scores.haskell += 30;

  // ── 21. ELIXIR ──
  if (/\bdefmodule\s+[A-Z][\w.]*\s+do\b/.test(code))    scores.elixir += 42;
  if (/\b(defp|IO\.puts)\b/.test(code))                 scores.elixir += 30;

  // ── 22. JULIA ──
  if (/\bmutable\s+struct\b/.test(code))                scores.julia += 38;
  if (/\bfunction\s+\w+\([^)]*\)\s*[\r\n][\s\S]*\bend\b/.test(code)) scores.julia += 28;

  // ── 23. SOLIDITY ──
  if (/\bpragma\s+solidity\b/.test(code))               scores.solidity += 48;
  if (/\bcontract\s+\w+\s*\{/.test(code) && /\b(uint256|address|msg\.sender)\b/.test(code)) scores.solidity += 38;

  // ── 24. OBJECTIVE-C ──
  if (/@(interface|implementation|end)\b/.test(code) && /\bNS\w+/.test(code)) scores.objc += 40;

  // ── 25. GROOVY ──
  if (/@Grab\b/.test(code) || (/\bdef\s+\w+\s*=/.test(code) && /\bprintln\s+['"]/.test(code))) scores.groovy += 28;

  // ── 26. MATLAB ──
  if (/^\s*function\s+(\[[^\]]+\]|\w+)\s*=\s*\w+/m.test(code)) scores.matlab += 38;

  // ── 27. HTML / CSS / YAML ──
  if (/<!DOCTYPE\s+html/i.test(code) || /<(html|head|body|div|span|section|script)\b/i.test(code)) scores.html += 35;
  if (/^[\s\S]*[.#]?[\w-]+\s*\{\s*[\r\n\s]*(color|display|margin|padding|background|font-size|flex|grid)\s*:/m.test(code)) scores.css += 35;
  if (/^(---|\w[\w-]*:\s+\S+)/m.test(code) && !/[{};()]/.test(code) && code.split('\n').length >= 2) scores.yaml += 22;

  // ── SHARED & NEGATIVE SIGNALS ──
  const semiCount = (code.match(/;\s*$/gm) || []).length;
  if (semiCount >= 3) {
    scores.c += 5; scores.cpp += 5; scores.java += 5;
    scores.python -= 5;
  }
  if (/\)\s*\{/.test(code)) {
    scores.c += 5; scores.cpp += 5; scores.java += 5;
  }
  const lines = code.split('\n').filter(l => l.trim());
  const indentedAfterColon = lines.some((l, i) =>
    /:\s*(#.*)?$/.test(l) && i + 1 < lines.length && /^\s{2,}/.test(lines[i+1])
  );
  if (indentedAfterColon && !/[{};]/.test(code)) scores.python += 10;

  if (/\bdef\s+\w+\s*\(/.test(code)) {
    scores.c -= 15; scores.cpp -= 15; scores.java -= 15;
  }
  if (/#include/.test(code)) {
    scores.python -= 20; scores.java -= 15;
  }
  if (/\bpackage\s+[\w.]+;/.test(code)) {
    scores.python -= 15; scores.c -= 15; scores.cpp -= 15;
  }

  // ── FIND WINNER ──
  let bestLang = 'python';
  let bestScore = scores.python;
  for (const [lang, score] of Object.entries(scores)) {
    if (score > bestScore) {
      bestScore = score;
      bestLang = lang;
    }
  }

  let second = null, secondScore = -Infinity;
  for (const [lang, score] of Object.entries(scores)) {
    if (lang !== bestLang && score > secondScore) { second = lang; secondScore = score; }
  }
  return { best: bestLang, bestScore, second, secondScore };
}
