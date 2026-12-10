/* ==========================================================================
   LOJA DO CLUBE — AVALIADOR DE FÓRMULAS EXCEL (PT-BR) E ALÇA DE PREENCHIMENTO
   Funciona no navegador (window.FormulasExcel) e no Node (module.exports).
   Suporta:
   - Números com vírgula decimal (12,50) e porcentagem (5%)
   - Referências relativas e absolutas (D2, $A$2, $A2, A$2)
   - Intervalos (E2:E11) e referências entre abas ('Tabela de Categorias'!$A$2:$C$11)
   - Operadores: + - * / ^ e comparações = <> > < >= <=
   - Strings entre aspas duplas ("Bateu a meta")
   - Funções: SOMA, SE, PROCV (FALSO exato; VERDADEIRO gera aviso didático)
   - Erros reais do Excel: #NOME?, #N/D, #VALOR!, #REF!, #DIV/0!, #CIRC!
   ========================================================================== */

(function (globalScope) {
  "use strict";

  const ERROS_EXCEL = new Set(["#NOME?", "#N/D", "#VALOR!", "#REF!", "#DIV/0!", "#CIRC!", "#ERRO!"]);

  function ehErro(v) {
    return typeof v === "string" && ERROS_EXCEL.has(v);
  }

  /* ---------------------- CONVERSÃO DE COORDENADAS ---------------------- */
  function colParaNum(colStr) {
    const s = colStr.toUpperCase();
    let n = 0;
    for (let i = 0; i < s.length; i++) {
      n = n * 26 + (s.charCodeAt(i) - 64);
    }
    return n;
  }

  function numParaCol(n) {
    let s = "";
    let x = n;
    while (x > 0) {
      const rem = (x - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      x = Math.floor((x - 1) / 26);
    }
    return s;
  }

  function parseRefSimples(refStr) {
    const m = /^(\$?)([A-Z]{1,3})(\$?)(\d+)$/i.exec(refStr.trim());
    if (!m) return null;
    return {
      colAbs: m[1] === "$",
      colStr: m[2].toUpperCase(),
      col: colParaNum(m[2]),
      linAbs: m[3] === "$",
      lin: parseInt(m[4], 10)
    };
  }

  /* ---------------------- ALÇA DE PREENCHIMENTO ---------------------- */
  /**
   * Ajusta todas as referências de célula numa fórmula ao copiar deltaLin linhas
   * e deltaCol colunas, preservando referências absolutas ($).
   */
  function ajustarFormulaAlca(formula, deltaLin, deltaCol) {
    if (typeof formula !== "string" || !formula.trim().startsWith("=")) return formula;
    const dLin = deltaLin || 0;
    const dCol = deltaCol || 0;

    // Preserva strings entre aspas duplas e nomes de aba entre aspas simples
    let out = "";
    let i = 0;
    const len = formula.length;

    while (i < len) {
      const ch = formula[i];
      if (ch === '"') {
        // String literal
        let j = i + 1;
        while (j < len) {
          if (formula[j] === '"' && formula[j + 1] === '"') { j += 2; continue; }
          if (formula[j] === '"') { j++; break; }
          j++;
        }
        out += formula.slice(i, j);
        i = j;
        continue;
      }
      if (ch === "'") {
        // Nome de aba entre aspas simples
        let j = i + 1;
        while (j < len) {
          if (formula[j] === "'" && formula[j + 1] === "'") { j += 2; continue; }
          if (formula[j] === "'") { j++; break; }
          j++;
        }
        out += formula.slice(i, j);
        i = j;
        continue;
      }

      // Verifica se começa uma referência de célula ($?A-Z{1,3}$?\d+)
      // Não deve ser precedida por letra/dígito/underscore nem seguida por '(' ou letra/dígito
      const rest = formula.slice(i);
      const prev = i > 0 ? formula[i - 1] : "";
      const podeComecar = !/[A-Za-z0-9_À-ÿ]/.test(prev);
      if (podeComecar) {
        const m = /^(\$?)([A-Z]{1,3})(\$?)(\d+)(?![A-Za-z0-9_(À-ÿ])/i.exec(rest);
        if (m) {
          const colAbs = m[1] === "$";
          const colNum = colParaNum(m[2]);
          const linAbs = m[3] === "$";
          const linNum = parseInt(m[4], 10);

          const novaColNum = colAbs ? colNum : colNum + dCol;
          const novaLinNum = linAbs ? linNum : linNum + dLin;

          if (novaColNum < 1 || novaLinNum < 1) {
            out += "#REF!";
          } else {
            out += (colAbs ? "$" : "") + numParaCol(novaColNum) + (linAbs ? "$" : "") + novaLinNum;
          }
          i += m[0].length;
          continue;
        }
      }

      out += ch;
      i++;
    }
    return out;
  }

  /* ---------------------- TOKENIZADOR ---------------------- */
  function tokenizar(expr) {
    const tokens = [];
    let i = 0;
    const len = expr.length;

    while (i < len) {
      const ch = expr[i];

      if (/\s/.test(ch)) { i++; continue; }

      // String entre aspas duplas
      if (ch === '"') {
        let j = i + 1;
        let val = "";
        let fechou = false;
        while (j < len) {
          if (expr[j] === '"' && expr[j + 1] === '"') {
            val += '"';
            j += 2;
          } else if (expr[j] === '"') {
            fechou = true;
            j++;
            break;
          } else {
            val += expr[j];
            j++;
          }
        }
        if (!fechou) return { erro: "#VALOR!", detalhe: "Faltou fechar as aspas do texto." };
        tokens.push({ tipo: "STR", valor: val });
        i = j;
        continue;
      }

      // Referência com aba entre aspas simples: 'Tabela de Categorias'!$A$2:$C$11
      if (ch === "'") {
        let j = i + 1;
        let aba = "";
        let fechou = false;
        while (j < len) {
          if (expr[j] === "'" && expr[j + 1] === "'") { aba += "'"; j += 2; }
          else if (expr[j] === "'") { fechou = true; j++; break; }
          else { aba += expr[j]; j++; }
        }
        if (!fechou || expr[j] !== "!") {
          return { erro: "#NOME?", detalhe: "Referência de aba inválida. Use 'Nome da Aba'!A1." };
        }
        j++; // pula '!'
        const mRange = /^(\$?[A-Z]{1,3}\$?\d+)(?::(\$?[A-Z]{1,3}\$?\d+))?/i.exec(expr.slice(j));
        if (!mRange) {
          return { erro: "#REF!", detalhe: "Faltou a referência de célula após '!'." };
        }
        if (mRange[2]) {
          tokens.push({ tipo: "RANGE", aba, inicio: mRange[1], fim: mRange[2] });
        } else {
          tokens.push({ tipo: "REF", aba, ref: mRange[1] });
        }
        i = j + mRange[0].length;
        continue;
      }

      // Números (aceita vírgula decimal: 12,50 ou ponto: 12.50, e % opcional no final)
      if (/[0-9]/.test(ch)) {
        const mNum = /^\d+(?:,\d+|\.\d+)?%?/.exec(expr.slice(i));
        const raw = mNum[0];
        const ehPorcent = raw.endsWith("%");
        const numStr = (ehPorcent ? raw.slice(0, -1) : raw).replace(",", ".");
        let n = parseFloat(numStr);
        if (ehPorcent) n = n / 100;
        tokens.push({ tipo: "NUM", valor: n });
        i += raw.length;
        continue;
      }

      // Operadores compostos de comparação (>=, <=, <>)
      const dois = expr.slice(i, i + 2);
      if (dois === ">=" || dois === "<=" || dois === "<>") {
        tokens.push({ tipo: "OP", valor: dois });
        i += 2;
        continue;
      }
      // Erro comum de aluno: => ou =<
      if (dois === "=>" || dois === "=<") {
        return { erro: "#VALOR!", detalhe: `Operador inválido "${dois}". No Excel use ">=" ou "<=".` };
      }

      // Operadores simples e pontuação
      if ("+-*/^=><();:,".includes(ch)) {
        if (ch === "(") tokens.push({ tipo: "LPAREN", valor: "(" });
        else if (ch === ")") tokens.push({ tipo: "RPAREN", valor: ")" });
        else if (ch === ";") tokens.push({ tipo: "SEMI", valor: ";" });
        else if (ch === ",") tokens.push({ tipo: "COMMA", valor: "," });
        else if (ch === ":") tokens.push({ tipo: "COLON", valor: ":" });
        else tokens.push({ tipo: "OP", valor: ch });
        i++;
        continue;
      }

      // Referências sem aspas de aba (ex: Vendas!A2:E11) ou células/intervalos (E2:E11, $A$2) ou identificadores (SOMA, FALSO, x)
      const mIdent = /^([A-Za-zÀ-ÿ_$][A-Za-z0-9À-ÿ_$.]*)(!(\$?[A-Z]{1,3}\$?\d+)(?::(\$?[A-Z]{1,3}\$?\d+))?)?/i.exec(expr.slice(i));
      if (mIdent) {
        if (mIdent[2]) {
          // Aba sem espaços: Vendas!E2 ou Vendas!E2:E11
          const aba = mIdent[1];
          if (mIdent[4]) {
            tokens.push({ tipo: "RANGE", aba, inicio: mIdent[3], fim: mIdent[4] });
          } else {
            tokens.push({ tipo: "REF", aba, ref: mIdent[3] });
          }
          i += mIdent[0].length;
          continue;
        }

        const palavra = mIdent[1];
        const nextPos = i + palavra.length;

        // Se seguido de ':', tenta formar intervalo A1:B10
        if (expr[nextPos] === ":" && parseRefSimples(palavra)) {
          const mFim = /^(\$?[A-Z]{1,3}\$?\d+)/i.exec(expr.slice(nextPos + 1));
          if (mFim && parseRefSimples(mFim[1])) {
            tokens.push({ tipo: "RANGE", aba: null, inicio: palavra, fim: mFim[1] });
            i = nextPos + 1 + mFim[1].length;
            continue;
          }
        }

        // Função se seguida de '('
        let k = nextPos;
        while (k < len && /\s/.test(expr[k])) k++;
        if (expr[k] === "(") {
          tokens.push({ tipo: "FUNC", valor: palavra.toUpperCase() });
          i = nextPos;
          continue;
        }

        // Booleanos em PT-BR
        const up = palavra.toUpperCase();
        if (up === "VERDADEIRO") {
          tokens.push({ tipo: "BOOL", valor: true });
          i = nextPos;
          continue;
        }
        if (up === "FALSO") {
          tokens.push({ tipo: "BOOL", valor: false });
          i = nextPos;
          continue;
        }

        // Referência de célula simples (A1, $E$2, etc.)
        if (parseRefSimples(palavra)) {
          tokens.push({ tipo: "REF", aba: null, ref: palavra });
          i = nextPos;
          continue;
        }

        // Identificador desconhecido (ex: 'x' em vez de '*', 'R$', texto sem aspas)
        tokens.push({ tipo: "IDENT", valor: palavra });
        i = nextPos;
        continue;
      }

      // Qualquer outro símbolo inesperado (ex: R$500, @, #)
      return { erro: "#NOME?", detalhe: `Caractere inesperado "${ch}" na fórmula.` };
    }

    return { tokens };
  }

  /* ---------------------- PARSER RECURSIVO ---------------------- */
  function avaliarFormula(formulaRaw, contexto) {
    // contexto: { abaAtual, lerCelula(aba, col, lin), avisos: [] }
    const avisos = [];
    const ctx = {
      abaAtual: (contexto && contexto.abaAtual) || "Vendas",
      lerCelula: (contexto && contexto.lerCelula) || (() => 0),
      avisos
    };

    if (formulaRaw === null || formulaRaw === undefined) {
      return { valor: "", erro: null, avisos };
    }
    const str = String(formulaRaw).trim();
    if (!str.startsWith("=")) {
      // Não é fórmula: retorna como número se for numérico, senão texto literal
      const numTeste = str.replace(",", ".");
      if (str !== "" && !isNaN(Number(numTeste))) {
        return { valor: Number(numTeste), erro: null, avisos };
      }
      return { valor: str, erro: null, avisos };
    }

    const corpo = str.slice(1).trim();
    if (!corpo) return { valor: "#VALOR!", erro: "#VALOR!", detalhe: "Fórmula vazia após '='.", avisos };

    const tokRes = tokenizar(corpo);
    if (tokRes.erro) {
      return { valor: tokRes.erro, erro: tokRes.erro, detalhe: tokRes.detalhe, avisos };
    }

    const tokens = tokRes.tokens;
    let pos = 0;

    function peek() { return tokens[pos]; }
    function next() { return tokens[pos++]; }

    function paraNumero(v) {
      if (ehErro(v)) return v;
      if (typeof v === "number") return v;
      if (typeof v === "boolean") return v ? 1 : 0;
      if (v === "" || v === null || v === undefined) return 0;
      const n = Number(String(v).replace(",", "."));
      return isFinite(n) ? n : "#VALOR!";
    }

    function expandirRange(tok) {
      const aba = tok.aba || ctx.abaAtual;
      const ini = parseRefSimples(tok.inicio);
      const fim = parseRefSimples(tok.fim);
      if (!ini || !fim) return { erro: "#REF!" };
      const c1 = Math.min(ini.col, fim.col), c2 = Math.max(ini.col, fim.col);
      const l1 = Math.min(ini.lin, fim.lin), l2 = Math.max(ini.lin, fim.lin);
      const matriz = [];
      for (let l = l1; l <= l2; l++) {
        const linha = [];
        for (let c = c1; c <= c2; c++) {
          linha.push(ctx.lerCelula(aba, c, l));
        }
        matriz.push(linha);
      }
      return { tipo: "MATRIZ", matriz, aba, c1, c2, l1, l2 };
    }

    function parseExpressao() { return parseComparacao(); }

    function parseComparacao() {
      let esq = parseSomaSub();
      while (peek() && peek().tipo === "OP" && ["=", "<>", ">", "<", ">=", "<="].includes(peek().valor)) {
        const op = next().valor;
        const dir = parseSomaSub();
        if (ehErro(esq)) return esq;
        if (ehErro(dir)) return dir;
        if (esq && esq.tipo === "MATRIZ" || dir && dir.tipo === "MATRIZ") return "#VALOR!";

        const a = typeof esq === "string" ? esq.toLowerCase() : esq;
        const b = typeof dir === "string" ? dir.toLowerCase() : dir;
        if (op === "=") esq = (a === b);
        else if (op === "<>") esq = (a !== b);
        else if (op === ">") esq = (a > b);
        else if (op === "<") esq = (a < b);
        else if (op === ">=") esq = (a >= b);
        else if (op === "<=") esq = (a <= b);
      }
      return esq;
    }

    function parseSomaSub() {
      let esq = parseMultDiv();
      while (peek() && peek().tipo === "OP" && (peek().valor === "+" || peek().valor === "-")) {
        const op = next().valor;
        const dir = parseMultDiv();
        if (ehErro(esq)) return esq;
        if (ehErro(dir)) return dir;
        const a = paraNumero(esq), b = paraNumero(dir);
        if (ehErro(a)) return a;
        if (ehErro(b)) return b;
        esq = op === "+" ? a + b : a - b;
      }
      return esq;
    }

    function parseMultDiv() {
      let esq = parsePotencia();
      while (peek() && peek().tipo === "OP" && (peek().valor === "*" || peek().valor === "/")) {
        const op = next().valor;
        const dir = parsePotencia();
        if (ehErro(esq)) return esq;
        if (ehErro(dir)) return dir;
        const a = paraNumero(esq), b = paraNumero(dir);
        if (ehErro(a)) return a;
        if (ehErro(b)) return b;
        if (op === "/") {
          if (b === 0) return "#DIV/0!";
          esq = a / b;
        } else {
          esq = a * b;
        }
      }
      return esq;
    }

    function parsePotencia() {
      let esq = parseUnario();
      while (peek() && peek().tipo === "OP" && peek().valor === "^") {
        next();
        const dir = parseUnario();
        if (ehErro(esq)) return esq;
        if (ehErro(dir)) return dir;
        const a = paraNumero(esq), b = paraNumero(dir);
        if (ehErro(a)) return a;
        if (ehErro(b)) return b;
        esq = Math.pow(a, b);
      }
      return esq;
    }

    function parseUnario() {
      if (peek() && peek().tipo === "OP" && (peek().valor === "+" || peek().valor === "-")) {
        const op = next().valor;
        const val = parseUnario();
        if (ehErro(val)) return val;
        const n = paraNumero(val);
        if (ehErro(n)) return n;
        return op === "-" ? -n : n;
      }
      return parsePrimario();
    }

    function parsePrimario() {
      const t = peek();
      if (!t) return "#VALOR!";

      if (t.tipo === "NUM" || t.tipo === "STR" || t.tipo === "BOOL") {
        next();
        return t.valor;
      }

      if (t.tipo === "REF") {
        next();
        const ref = parseRefSimples(t.ref);
        if (!ref) return "#REF!";
        const aba = t.aba || ctx.abaAtual;
        return ctx.lerCelula(aba, ref.col, ref.lin);
      }

      if (t.tipo === "RANGE") {
        next();
        return expandirRange(t);
      }

      if (t.tipo === "LPAREN") {
        next();
        const val = parseExpressao();
        if (!peek() || peek().tipo !== "RPAREN") return "#VALOR!";
        next();
        return val;
      }

      if (t.tipo === "FUNC") {
        const nome = next().valor;
        if (!peek() || peek().tipo !== "LPAREN") return "#VALOR!";
        next(); // pula '('

        const args = [];
        if (peek() && peek().tipo !== "RPAREN") {
          while (true) {
            args.push(parseExpressao());
            if (peek() && peek().tipo === "SEMI") {
              next();
              continue;
            }
            if (peek() && peek().tipo === "COMMA") {
              avisos.push("No Excel em português, os argumentos são separados por ponto e vírgula (;) e não por vírgula (,).");
              return "#VALOR!";
            }
            break;
          }
        }
        if (!peek() || peek().tipo !== "RPAREN") return "#VALOR!";
        next(); // pula ')'

        return executarFuncao(nome, args);
      }

      if (t.tipo === "IDENT") {
        next();
        if (t.valor.toLowerCase() === "x") {
          avisos.push("No Excel, para multiplicar use asterisco (*) e não a letra x.");
        } else {
          avisos.push(`Nome desconhecido "${t.valor}". Textos precisam ficar entre aspas ("...") e funções em português.`);
        }
        return "#NOME?";
      }

      return "#VALOR!";
    }

    function executarFuncao(nome, args) {
      if (nome === "SOMA") {
        if (!args.length) return "#VALOR!";
        let total = 0;
        for (const arg of args) {
          if (ehErro(arg)) return arg;
          if (arg && arg.tipo === "MATRIZ") {
            for (const linha of arg.matriz) {
              for (const cel of linha) {
                if (ehErro(cel)) return cel;
                if (typeof cel === "number") total += cel;
              }
            }
          } else if (typeof arg === "number") {
            total += arg;
          } else if (typeof arg === "boolean") {
            total += arg ? 1 : 0;
          } else if (arg !== "" && arg !== null && arg !== undefined) {
            const n = paraNumero(arg);
            if (ehErro(n)) return n;
            total += n;
          }
        }
        return total;
      }

      if (nome === "SE") {
        if (args.length < 2 || args.length > 3) return "#VALOR!";
        const cond = args[0];
        if (ehErro(cond)) return cond;
        const verdadeiro = Boolean(cond);
        if (verdadeiro) return args[1];
        return args.length === 3 ? args[2] : false;
      }

      if (nome === "PROCV") {
        if (args.length < 3 || args.length > 4) return "#VALOR!";
        const procurado = args[0];
        const tabela = args[1];
        const colIdxRaw = args[2];
        const aprox = args.length === 4 ? args[3] : true;

        if (ehErro(procurado)) return procurado;
        if (ehErro(tabela)) return tabela;
        if (ehErro(colIdxRaw)) return colIdxRaw;
        if (ehErro(aprox)) return aprox;

        if (!tabela || tabela.tipo !== "MATRIZ") return "#VALOR!";

        // Se aluno passou "FALSO" como texto entre aspas em vez do booleano FALSO
        if (typeof aprox === "string") {
          avisos.push('O 4º argumento do PROCV deve ser FALSO sem aspas (valor lógico, não texto).');
          return "#VALOR!";
        }
        if (aprox !== false && aprox !== 0) {
          avisos.push("Atenção: com VERDADEIRO no PROCV o Excel faz busca aproximada e pode trazer o item errado. Use FALSO para busca exata!");
        }

        const colIdx = Math.floor(paraNumero(colIdxRaw));
        if (ehErro(colIdx) || colIdx < 1) return "#VALOR!";
        if (!tabela.matriz.length || colIdx > tabela.matriz[0].length) return "#REF!";

        const alvo = typeof procurado === "string" ? procurado.trim().toLowerCase() : procurado;
        for (const linha of tabela.matriz) {
          const prim = linha[0];
          const comp = typeof prim === "string" ? prim.trim().toLowerCase() : prim;
          if (comp === alvo) {
            const ret = linha[colIdx - 1];
            return ret === undefined ? "" : ret;
          }
        }
        return "#N/D";
      }

      // Funções desconhecidas ou em inglês / português errado (SUM, SOMAR, TOTAL, IF, VLOOKUP)
      if (nome === "SUM" || nome === "SOMAR" || nome === "TOTAL") {
        avisos.push(`"${nome}" não existe no Excel em português. Use SOMA.`);
      } else if (nome === "IF") {
        avisos.push(`"IF" é em inglês. No Excel em português, use SE.`);
      } else if (nome === "VLOOKUP") {
        avisos.push(`"VLOOKUP" é em inglês. No Excel em português, use PROCV.`);
      }
      return "#NOME?";
    }

    const res = parseExpressao();

    // Se sobraram tokens (ex: =C2 x D2 onde sobrou 'x D2', ou faltou operador)
    if (pos < tokens.length) {
      const sobra = tokens[pos];
      if (sobra.tipo === "IDENT" && sobra.valor.toLowerCase() === "x") {
        avisos.push("No Excel, para multiplicar use asterisco (*) e não a letra x.");
        return { valor: "#NOME?", erro: "#NOME?", detalhe: "Use * para multiplicar, não x.", avisos };
      }
      if (sobra.tipo === "COMMA") {
        avisos.push("Use ponto e vírgula (;) para separar argumentos, não vírgula.");
        return { valor: "#VALOR!", erro: "#VALOR!", detalhe: "Separador incorreto.", avisos };
      }
      return { valor: "#NOME?", erro: "#NOME?", detalhe: "Sintaxe inválida na fórmula.", avisos };
    }

    if (res && res.tipo === "MATRIZ") {
      return { valor: "#VALOR!", erro: "#VALOR!", detalhe: "Um intervalo precisa estar dentro de uma função como SOMA ou PROCV.", avisos };
    }

    const erro = ehErro(res) ? res : null;
    return { valor: res, erro, avisos };
  }

  /* ---------------------- MOTOR DE PLANILHA COM DEPENDÊNCIAS ---------------------- */
  /**
   * Recalcula todas as células de um livro (workbook) com múltiplas abas,
   * detectando referências circulares (#CIRC!).
   *
   * abas: { "Vendas": { "A1": "Código", "E2": "=C2*D2", ... }, "Tabela de Categorias": { ... } }
   * Retorna: { valores: { aba: { ref: valor } }, avisos: { aba: { ref: [msgs] } } }
   */
  function recalcularLivro(abas) {
    const valores = {};
    const avisos = {};
    const calculando = new Set();

    Object.keys(abas).forEach((aba) => {
      valores[aba] = {};
      avisos[aba] = {};
    });

    function lerCelula(aba, col, lin) {
      const ref = numParaCol(col) + lin;
      return obterValor(aba, ref);
    }

    function obterValor(aba, ref) {
      const abaObj = abas[aba];
      if (!abaObj) return "#REF!";
      const chave = aba + "!" + ref;

      if (Object.prototype.hasOwnProperty.call(valores[aba], ref)) {
        return valores[aba][ref];
      }

      if (calculando.has(chave)) {
        avisos[aba][ref] = (avisos[aba][ref] || []).concat(
          `Referência circular! A célula ${ref} está tentando usar ela mesma no cálculo.`
        );
        return "#CIRC!";
      }

      const bruto = abaObj[ref];
      if (bruto === undefined || bruto === null || bruto === "") {
        valores[aba][ref] = "";
        return "";
      }

      if (typeof bruto === "number" || typeof bruto === "boolean") {
        valores[aba][ref] = bruto;
        return bruto;
      }

      const str = String(bruto).trim();
      if (!str.startsWith("=")) {
        valores[aba][ref] = bruto;
        return bruto;
      }

      calculando.add(chave);
      const res = avaliarFormula(str, { abaAtual: aba, lerCelula });
      calculando.delete(chave);

      valores[aba][ref] = res.valor;
      if (res.avisos && res.avisos.length) {
        avisos[aba][ref] = (avisos[aba][ref] || []).concat(res.avisos);
      }
      return res.valor;
    }

    Object.keys(abas).forEach((aba) => {
      Object.keys(abas[aba]).forEach((ref) => {
        obterValor(aba, ref);
      });
    });

    return { valores, avisos };
  }

  /* ---------------------- FORMATAÇÃO PT-BR ---------------------- */
  function formatarMoeda(v) {
    if (typeof v !== "number" || !isFinite(v)) return String(v === undefined || v === null ? "" : v);
    const neg = v < 0;
    const abs = Math.abs(v).toFixed(2);
    const partes = abs.split(".");
    partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return (neg ? "-R$ " : "R$ ") + partes[0] + "," + partes[1];
  }

  function formatarPercentual(v) {
    if (typeof v !== "number" || !isFinite(v)) return String(v === undefined || v === null ? "" : v);
    const p = v * 100;
    const s = Number.isInteger(Math.round(p * 100) / 100)
      ? String(Math.round(p))
      : p.toFixed(1).replace(".", ",");
    return s + "%";
  }

  function formatarNumero(v) {
    if (typeof v !== "number" || !isFinite(v)) return String(v === undefined || v === null ? "" : v);
    if (Number.isInteger(v)) return String(v);
    return v.toFixed(2).replace(".", ",");
  }

  const api = {
    ERROS_EXCEL,
    ehErro,
    colParaNum,
    numParaCol,
    parseRefSimples,
    ajustarFormulaAlca,
    avaliarFormula,
    recalcularLivro,
    formatarMoeda,
    formatarPercentual,
    formatarNumero
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    globalScope.FormulasExcel = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
