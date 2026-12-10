/* =====================================================================
   MOTOR DE FÓRMULAS — padrão Excel em português (separador ;)
   Suporta: números (vírgula decimal), textos "entre aspas", referências
   (A1, $A$1), intervalos (A1:B5), + - * / ^ & % e comparações,
   SOMA, SE, PROCV, MÉDIA, MÁXIMO, MÍNIMO (e os nomes em inglês).
   ===================================================================== */
(function (global) {
  "use strict";

  function Err(code, motivo) { this.err = code; this.motivo = motivo || ""; }
  Err.prototype.toString = function () { return this.err; };
  const isErr = (v) => v instanceof Err;

  const FUNC_ALIAS = {
    SOMA: "SOMA", SUM: "SOMA",
    SE: "SE", IF: "SE",
    PROCV: "PROCV", VLOOKUP: "PROCV",
    "MÉDIA": "MEDIA", MEDIA: "MEDIA", AVERAGE: "MEDIA",
    "MÁXIMO": "MAXIMO", MAXIMO: "MAXIMO", MAX: "MAXIMO",
    "MÍNIMO": "MINIMO", MINIMO: "MINIMO", MIN: "MINIMO"
  };

  /* ---------- conversão de colunas ---------- */
  function colToNum(c) { let n = 0; for (const ch of c) n = n * 26 + (ch.charCodeAt(0) - 64); return n; }
  function numToCol(n) { let s = ""; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }

  /* ---------- tokenizador ---------- */
  function tokenize(src) {
    const t = []; let i = 0;
    while (i < src.length) {
      const ch = src[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === '"') {
        let j = i + 1, s = "";
        while (j < src.length) {
          if (src[j] === '"') { if (src[j + 1] === '"') { s += '"'; j += 2; continue; } break; }
          s += src[j++];
        }
        if (j >= src.length) throw new Err("#NOME?", "aspas");
        t.push({ k: "str", v: s }); i = j + 1; continue;
      }
      if (/[0-9]/.test(ch) || (ch === "," && /[0-9]/.test(src[i + 1] || ""))) {
        let j = i, s = "";
        while (j < src.length && /[0-9]/.test(src[j])) s += src[j++];
        if (src[j] === "," && /[0-9]/.test(src[j + 1] || "")) { s += "."; j++; while (j < src.length && /[0-9]/.test(src[j])) s += src[j++]; }
        else if (src[j] === "." && /[0-9]/.test(src[j + 1] || "")) { s += "."; j++; while (j < src.length && /[0-9]/.test(src[j])) s += src[j++]; }
        t.push({ k: "num", v: parseFloat(s) }); i = j; continue;
      }
      const ref = /^(\$?)([A-Za-z]{1,2})(\$?)([0-9]+)/.exec(src.slice(i));
      if (ref && !/[A-Za-z0-9_.(]/.test(src[i + ref[0].length] || "")) {
        t.push({ k: "ref", col: ref[2].toUpperCase(), row: parseInt(ref[4], 10), absC: !!ref[1], absR: !!ref[3] });
        i += ref[0].length; continue;
      }
      const word = /^[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_.]*/.exec(src.slice(i));
      if (word) {
        const w = word[0]; const up = w.toUpperCase();
        let j = i + w.length; while (/\s/.test(src[j] || "")) j++;
        if (src[j] === "(") { t.push({ k: "func", v: up, raw: w }); i = j + 1; continue; }
        if (up === "VERDADEIRO" || up === "TRUE") { t.push({ k: "bool", v: true }); i += w.length; continue; }
        if (up === "FALSO" || up === "FALSE") { t.push({ k: "bool", v: false }); i += w.length; continue; }
        t.push({ k: "name", v: w }); i += w.length; continue;
      }
      const two = src.substr(i, 2);
      if (two === "<=" || two === ">=" || two === "<>") { t.push({ k: "op", v: two }); i += 2; continue; }
      if (two === "=>" || two === "=<") { throw new Err("#NOME?", "op_invertido"); }
      if ("+-*/^&=<>%".includes(ch)) { t.push({ k: "op", v: ch }); i++; continue; }
      if (ch === "(" || ch === ")") { t.push({ k: ch }); i++; continue; }
      if (ch === ";") { t.push({ k: "sep" }); i++; continue; }
      if (ch === ":") { t.push({ k: ":" }); i++; continue; }
      if (ch === ",") { t.push({ k: "comma" }); i++; continue; }
      throw new Err("#NOME?", "simbolo");
    }
    return t;
  }

  /* ---------- parser (descida recursiva) ---------- */
  function parse(tokens) {
    let p = 0;
    const peek = () => tokens[p];
    const next = () => tokens[p++];
    const isOp = (v) => peek() && peek().k === "op" && peek().v === v;

    function comparison() {
      let l = concat();
      while (peek() && peek().k === "op" && ["=", "<>", "<", ">", "<=", ">="].includes(peek().v)) {
        const op = next().v; l = { t: "bin", op, l, r: concat() };
      }
      return l;
    }
    function concat() { let l = additive(); while (isOp("&")) { next(); l = { t: "bin", op: "&", l, r: additive() }; } return l; }
    function additive() { let l = mult(); while (isOp("+") || isOp("-")) { const op = next().v; l = { t: "bin", op, l, r: mult() }; } return l; }
    function mult() { let l = power(); while (isOp("*") || isOp("/")) { const op = next().v; l = { t: "bin", op, l, r: power() }; } return l; }
    function power() { let l = unary(); while (isOp("^")) { next(); l = { t: "bin", op: "^", l, r: unary() }; } return l; }
    function unary() {
      if (isOp("-")) { next(); return { t: "neg", e: unary() }; }
      if (isOp("+")) { next(); return unary(); }
      return percent();
    }
    function percent() { let e = primary(); while (isOp("%")) { next(); e = { t: "pct", e }; } return e; }
    function primary() {
      const tk = next();
      if (!tk) throw new Err("#NOME?", "incompleta");
      if (tk.k === "num") return { t: "num", v: tk.v };
      if (tk.k === "str") return { t: "str", v: tk.v };
      if (tk.k === "bool") return { t: "bool", v: tk.v };
      if (tk.k === "ref") {
        if (peek() && peek().k === ":") {
          next(); const b = next();
          if (!b || b.k !== "ref") throw new Err("#NOME?", "intervalo");
          return { t: "range", a: tk, b };
        }
        return { t: "ref", r: tk };
      }
      if (tk.k === "(") { const e = comparison(); if (!peek() || peek().k !== ")") throw new Err("#NOME?", "parenteses"); next(); return e; }
      if (tk.k === "func") {
        const args = [];
        if (peek() && peek().k === ")") { next(); return { t: "call", name: tk.v, raw: tk.raw, args }; }
        while (true) {
          if (peek() && (peek().k === "sep" || peek().k === ")")) args.push({ t: "empty" });
          else args.push(comparison());
          const s = next();
          if (!s) throw new Err("#NOME?", "parenteses");
          if (s.k === ")") break;
          if (s.k === "comma") throw new Err("#NOME?", "virgula");
          if (s.k !== "sep") throw new Err("#NOME?", "sintaxe");
        }
        return { t: "call", name: tk.v, raw: tk.raw, args };
      }
      if (tk.k === "name") {
        if (tk.v.toLowerCase() === "x" || /[0-9]x\$?[a-z]/i.test(tk.v)) throw new Err("#NOME?", "x");
        throw new Err("#NOME?", "texto_sem_aspas");
      }
      if (tk.k === "comma") throw new Err("#NOME?", "virgula");
      throw new Err("#NOME?", "sintaxe");
    }
    const ast = comparison();
    if (p < tokens.length) {
      const tk = tokens[p];
      if (tk.k === "name" && tk.v.toLowerCase() === "x") throw new Err("#NOME?", "x");
      if (tk.k === "comma") throw new Err("#NOME?", "virgula");
      if (tk.k === "name") throw new Err("#NOME?", "texto_sem_aspas");
      throw new Err("#NOME?", "sintaxe");
    }
    return ast;
  }

  /* ---------- avaliação ---------- */
  function toNum(v) {
    if (isErr(v)) return v;
    if (typeof v === "number") return v;
    if (typeof v === "boolean") return v ? 1 : 0;
    if (v === "" || v === null || v === undefined) return 0;
    const n = parseFloat(String(v).replace(/\./g, "").replace(",", "."));
    if (/^-?[0-9.,]+$/.test(String(v).trim()) && !isNaN(n)) return n;
    return new Err("#VALOR!", "texto_em_conta");
  }
  function toText(v) {
    if (typeof v === "boolean") return v ? "VERDADEIRO" : "FALSO";
    if (typeof v === "number") return String(Math.round(v * 1e10) / 1e10).replace(".", ",");
    return v == null ? "" : String(v);
  }
  function cmp(a, b) {
    if (typeof a === "number" && typeof b === "number") return a - b;
    if (a === "" || a == null) a = typeof b === "number" ? 0 : "";
    if (b === "" || b == null) b = typeof a === "number" ? 0 : "";
    if (typeof a === "number" && typeof b === "number") return a - b;
    if (typeof a === "number") return -1;
    if (typeof b === "number") return 1;
    const x = String(a).toLocaleLowerCase("pt-BR"), y = String(b).toLocaleLowerCase("pt-BR");
    return x < y ? -1 : x > y ? 1 : 0;
  }

  function evaluate(ast, ctx) {
    switch (ast.t) {
      case "num": case "str": case "bool": return ast.v;
      case "empty": return "";
      case "ref": return ctx.get(ast.r.col, ast.r.row);
      case "range": return new Err("#VALOR!", "intervalo_solto");
      case "neg": { const v = toNum(evaluate(ast.e, ctx)); return isErr(v) ? v : -v; }
      case "pct": { const v = toNum(evaluate(ast.e, ctx)); return isErr(v) ? v : v / 100; }
      case "bin": {
        const a = evaluate(ast.l, ctx); if (isErr(a)) return a;
        const b = evaluate(ast.r, ctx); if (isErr(b)) return b;
        if (ast.op === "&") return toText(a) + toText(b);
        if (["=", "<>", "<", ">", "<=", ">="].includes(ast.op)) {
          const c = cmp(a, b);
          return { "=": c === 0, "<>": c !== 0, "<": c < 0, ">": c > 0, "<=": c <= 0, ">=": c >= 0 }[ast.op];
        }
        const x = toNum(a); if (isErr(x)) return x;
        const y = toNum(b); if (isErr(y)) return y;
        switch (ast.op) {
          case "+": return x + y; case "-": return x - y; case "*": return x * y;
          case "/": return y === 0 ? new Err("#DIV/0!", "div0") : x / y;
          case "^": return Math.pow(x, y);
        }
      }
      case "call": return callFn(ast, ctx);
    }
    return new Err("#NOME?", "sintaxe");
  }

  function rangeCells(node) {
    const c1 = colToNum(node.a.col), c2 = colToNum(node.b.col);
    const r1 = node.a.row, r2 = node.b.row;
    const out = [];
    for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) {
      const row = [];
      for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) row.push({ col: numToCol(c), row: r });
      out.push(row);
    }
    return out;
  }
  function collectNums(args, ctx) {
    const nums = [];
    for (const a of args) {
      if (a.t === "range") {
        for (const row of rangeCells(a)) for (const c of row) {
          const v = ctx.get(c.col, c.row);
          if (isErr(v)) return v;
          if (typeof v === "number") nums.push(v);
        }
      } else if (a.t !== "empty") {
        const v = toNum(evaluate(a, ctx)); if (isErr(v)) return v; nums.push(v);
      }
    }
    return nums;
  }

  function callFn(ast, ctx) {
    const name = FUNC_ALIAS[ast.name];
    if (!name) return new Err("#NOME?", "funcao_desconhecida:" + ast.raw);
    const A = ast.args;
    switch (name) {
      case "SOMA": { const n = collectNums(A, ctx); return isErr(n) ? n : n.reduce((s, x) => s + x, 0); }
      case "MEDIA": { const n = collectNums(A, ctx); if (isErr(n)) return n; return n.length ? n.reduce((s, x) => s + x, 0) / n.length : new Err("#DIV/0!", "div0"); }
      case "MAXIMO": { const n = collectNums(A, ctx); return isErr(n) ? n : (n.length ? Math.max(...n) : 0); }
      case "MINIMO": { const n = collectNums(A, ctx); return isErr(n) ? n : (n.length ? Math.min(...n) : 0); }
      case "SE": {
        if (A.length < 2 || A.length > 3) return new Err("#NOME?", "se_args");
        let c = evaluate(A[0], ctx); if (isErr(c)) return c;
        if (typeof c !== "boolean") { const n = toNum(c); if (isErr(n)) return new Err("#VALOR!", "se_teste"); c = n !== 0; }
        if (c) return A[1].t === "empty" ? 0 : evaluate(A[1], ctx);
        if (A.length < 3) return false;
        return A[2].t === "empty" ? 0 : evaluate(A[2], ctx);
      }
      case "PROCV": {
        if (A.length < 3 || A.length > 4) return new Err("#NOME?", "procv_args");
        const val = evaluate(A[0], ctx); if (isErr(val)) return val;
        if (A[1].t !== "range") return new Err("#VALOR!", "procv_tabela");
        const col = toNum(evaluate(A[2], ctx)); if (isErr(col)) return col;
        const cells = rangeCells(A[1]);
        const width = cells[0].length;
        if (col < 1) return new Err("#VALOR!", "procv_coluna");
        if (col > width) return new Err("#REF!", "procv_coluna_grande");
        let exato = false;
        if (A.length === 4 && A[3].t !== "empty") { const e = evaluate(A[3], ctx); exato = (e === false || e === 0); }
        const c = Math.floor(col) - 1;
        if (exato) {
          for (const row of cells) { if (cmp(ctx.get(row[0].col, row[0].row), val) === 0) return ctx.get(row[c].col, row[c].row); }
          return new Err("#N/D", "procv_nao_achou");
        }
        let hit = null;
        for (const row of cells) { const k = ctx.get(row[0].col, row[0].row); if (k === "" ) continue; if (cmp(k, val) <= 0) hit = row; else break; }
        if (!hit) return new Err("#N/D", "procv_nao_achou");
        return ctx.get(hit[c].col, hit[c].row);
      }
    }
  }

  /* ---------- planilha: guarda entradas e calcula ---------- */
  function parseLiteral(raw) {
    const s = String(raw).trim();
    if (s === "") return "";
    if (/^-?\d{1,3}(\.\d{3})*(,\d+)?$|^-?\d+(,\d+)?$/.test(s)) return parseFloat(s.replace(/\./g, "").replace(",", "."));
    if (/^-?\d+(\.\d+)?$/.test(s)) return parseFloat(s);
    if (/^-?\d+(,\d+)?%$/.test(s)) return parseFloat(s.replace(",", ".")) / 100;
    if (/^R\$\s?/.test(s)) { const n = parseFloat(s.replace(/^R\$\s?/, "").replace(/\./g, "").replace(",", ".")); if (!isNaN(n)) return n; }
    return s;
  }

  function Sheet() { this.raw = {}; this.cache = {}; this.ast = {}; }
  Sheet.prototype.set = function (addr, raw) { if (raw === "" || raw == null) delete this.raw[addr]; else this.raw[addr] = String(raw); this.cache = {}; this.ast = {}; };
  Sheet.prototype.getRaw = function (addr) { return this.raw[addr] || ""; };
  Sheet.prototype.value = function (addr, stack) {
    if (addr in this.cache) return this.cache[addr];
    const raw = this.raw[addr];
    let v;
    if (raw === undefined) v = "";
    else if (raw[0] !== "=") v = parseLiteral(raw);
    else {
      stack = stack || new Set();
      if (stack.has(addr)) return new Err("#REF!", "circular");
      stack.add(addr);
      try {
        const ast = this.ast[addr] || (this.ast[addr] = parse(tokenize(raw.slice(1))));
        const self = this;
        v = evaluate(ast, { get: (c, r) => self.value(c + r, stack) });
        if (v === undefined) v = new Err("#NOME?", "sintaxe");
      } catch (e) { v = isErr(e) ? e : new Err("#NOME?", "sintaxe"); }
      stack.delete(addr);
    }
    this.cache[addr] = v;
    return v;
  };

  /* ---------- copiar fórmula (alça de preenchimento) ---------- */
  function shiftFormula(raw, dRow, dCol) {
    if (!raw || raw[0] !== "=") return raw;
    let out = "", i = 0;
    while (i < raw.length) {
      if (raw[i] === '"') { const j = raw.indexOf('"', i + 1); const end = j < 0 ? raw.length : j + 1; out += raw.slice(i, end); i = end; continue; }
      const m = /^(\$?)([A-Za-z]{1,2})(\$?)([0-9]+)/.exec(raw.slice(i));
      const prev = raw[i - 1] || "";
      if (m && !/[A-Za-z0-9_]/.test(prev) && !/[A-Za-z0-9_(]/.test(raw[i + m[0].length] || "")) {
        let col = m[2].toUpperCase(), row = parseInt(m[4], 10);
        if (!m[1]) col = numToCol(Math.max(1, colToNum(col) + dCol));
        if (!m[3]) row = Math.max(1, row + dRow);
        out += m[1] + col + m[3] + row; i += m[0].length; continue;
      }
      out += raw[i++];
    }
    return out;
  }

  /* ---------- ajuda de sintaxe enquanto digita ---------- */
  const SINTAXE = {
    SOMA: ["SOMA", ["número1 ou intervalo", "[número2]", "..."]],
    SE: ["SE", ["teste_lógico", "valor_se_verdadeiro", "valor_se_falso"]],
    PROCV: ["PROCV", ["valor_procurado", "tabela", "nº_coluna", "FALSO"]],
    MEDIA: ["MÉDIA", ["número1 ou intervalo", "..."]],
    MAXIMO: ["MÁXIMO", ["número1 ou intervalo", "..."]],
    MINIMO: ["MÍNIMO", ["número1 ou intervalo", "..."]]
  };
  function syntaxAt(text) {
    let depth = 0, stack = [], inStr = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '"') { inStr = !inStr; continue; }
      if (inStr) continue;
      if (ch === "(") {
        const m = /([A-Za-zÀ-ÿ.]+)\s*$/.exec(text.slice(0, i));
        stack.push({ name: m ? m[1].toUpperCase() : "", arg: 0 });
      } else if (ch === ")") stack.pop();
      else if (ch === ";" && stack.length) stack[stack.length - 1].arg++;
    }
    for (let k = stack.length - 1; k >= 0; k--) {
      const f = FUNC_ALIAS[stack[k].name];
      if (f && SINTAXE[f]) return { fn: SINTAXE[f][0], args: SINTAXE[f][1], arg: stack[k].arg };
    }
    return null;
  }

  const API = { Err, isErr, Sheet, tokenize, parse, shiftFormula, syntaxAt, colToNum, numToCol, FUNC_ALIAS, parseLiteral };
  if (typeof module !== "undefined") module.exports = API; else global.Motor = API;
})(typeof window !== "undefined" ? window : globalThis);
