/* =====================================================================
   LOJA DO CLUBE — interface da planilha, missões e gamificação
   ===================================================================== */
(function () {
  "use strict";
  const M = window.Motor, D = window.Dados, C = window.Correcao;
  const $ = (id) => document.getElementById(id);

  const COLS = "ABCDEFGHIJKLMN".split("");
  const ROWS = 16;
  const LARG = { A: 50, B: 128, C: 40, D: 84, E: 92, F: 90, G: 98, H: 84, I: 10, J: 46, K: 92, L: 70, M: 80, N: 80 };
  const MOEDA = new Set(["D", "E", "H"]);
  const FIXAS = D.celulasIniciais();
  const ALVO_MISSAO = {};
  D.MISSOES.forEach((m) => C.expandir(m.celulas).forEach((a) => (ALVO_MISSAO[a] = m)));

  /* ------------------------------ ESTADO ------------------------------ */
  let estado = {
    nome: "", turma: "", acumulado: 0, dicas: {}, erros: 0, tentativas: 0,
    celulas: {}, gols: [], entregue: false
  };
  function salvar() {
    try { estado.acumulado = tempoDecorrido(); inicioSessao = Date.now(); localStorage.setItem(D.CONFIG.chave, JSON.stringify(estado)); } catch (e) { /* sem storage */ }
  }
  function carregar() {
    try { const s = JSON.parse(localStorage.getItem(D.CONFIG.chave) || "null"); if (s && s.celulas) estado = Object.assign(estado, s); } catch (e) { /* ignora */ }
  }

  const sheet = new M.Sheet();
  let correcao = { missoes: [], nota: 0 };
  let sel = "E2";
  let edit = null;            // { addr, input: elemento ativo }
  let ultimaRef = null;       // { start, end } referência inserida por clique
  let apontando = null;       // { ancora } arrastando para criar intervalo
  let preenchendo = null;     // { origem, ate }
  let missaoAberta = null;
  let somLigado = false;
  let inicioSessao = Date.now();
  let acIndex = -1;

  /* ------------------------------ UTIL ------------------------------ */
  const colDe = (a) => a.replace(/[0-9]/g, "");
  const linDe = (a) => +a.replace(/\D/g, "");
  const ehFixa = (a) => Object.prototype.hasOwnProperty.call(FIXAS, a);
  const td = (a) => $("c-" + a);
  const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const num2 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
  const sorteia = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function formatar(addr, v) {
    if (M.isErr(v)) return v.err;
    if (typeof v === "boolean") return v ? "VERDADEIRO" : "FALSO";
    if (typeof v === "number") {
      const col = colDe(addr);
      if (col === "L" && linDe(addr) <= 11) return num2.format(v * 100) + "%";
      if (MOEDA.has(col) || addr === "E12" || addr === "K13") return brl.format(v);
      return num2.format(v);
    }
    return v;
  }
  function tempoDecorrido() { return estado.acumulado + (Date.now() - inicioSessao); }
  function mmss(ms) { const s = Math.floor(ms / 1000); return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); }

  /* ------------------------------ GRADE ------------------------------ */
  function montarGrade() {
    const g = $("grade");
    let h = "<colgroup><col style='width:32px'>" + COLS.map((c) => `<col style="width:${LARG[c]}px">`).join("") + "</colgroup>";
    h += "<thead><tr><th></th>" + COLS.map((c) => `<th id="h-${c}" title="${c === "M" || c === "N" ? "Rascunho livre" : "Coluna " + c}">${c}</th>`).join("") + "</tr></thead><tbody>";
    for (let r = 1; r <= ROWS; r++) {
      h += `<tr><th id="r-${r}">${r}</th>` + COLS.map((c) => `<td id="c-${c}${r}" data-a="${c}${r}"></td>`).join("") + "</tr>";
    }
    g.innerHTML = h + "</tbody>";
  }

  function classesBase(a) {
    const c = colDe(a), r = linDe(a), k = [];
    if (r === 1 && "ABCDEFGH".includes(c)) k.push("cabecalho");
    else if (r === 1 && "JKL".includes(c)) k.push("cab-tabela");
    else if (r <= 11 && "JKL".includes(c)) k.push("tabela");
    else if (["B12", "B13", "J13"].includes(a)) k.push("rotulo");
    if (ehFixa(a)) k.push("fixo");
    if (c === "M" || c === "N") k.push("rascunho");
    return k;
  }

  function desenharCelula(a, estados) {
    const el = td(a); if (!el) return;
    const v = sheet.value(a);
    const k = classesBase(a);
    if (typeof v === "number") k.push("num");
    if (M.isErr(v)) k.push("erro");
    const est = estados[a];
    if (est) {
      if (est === "ok") k.push("ok");
      else if (est === "vazio") k.push("alvo", "vazia");
      else if (est !== "erro") k.push("errado");
    }
    if (missaoAberta && ALVO_MISSAO[a] && ALVO_MISSAO[a].id === missaoAberta) k.push("realce");
    if (a === sel) k.push("selecionada");
    el.className = k.join(" ");
    el.textContent = formatar(a, v);
    el.title = sheet.getRaw(a) && sheet.getRaw(a)[0] === "=" ? sheet.getRaw(a) : "";
  }

  function desenharTudo() {
    const estados = {};
    correcao.missoes.forEach((m) => Object.assign(estados, m.estado));
    for (let r = 1; r <= ROWS; r++) COLS.forEach((c) => desenharCelula(c + r, estados));
    COLS.forEach((c) => $("h-" + c).classList.toggle("col-ativa", c === colDe(sel)));
    for (let r = 1; r <= ROWS; r++) $("r-" + r).classList.toggle("lin-ativa", r === linDe(sel));
    posicionarAlca();
  }

  /* ------------------------------ SELEÇÃO ------------------------------ */
  function selecionar(a, opts) {
    if (!td(a)) return;
    sel = a;
    $("caixa-nome").textContent = a;
    if (!edit) $("fx").value = sheet.getRaw(a);
    desenharTudo();
    if (!(opts && opts.semScroll)) td(a).scrollIntoView({ block: "nearest", inline: "nearest" });
    mostrarVAR(a);
    const m = ALVO_MISSAO[a];
    if (m && missaoAberta !== m.id && !(opts && opts.manterMissao)) abrirMissao(m.id, true);
    else desenharBlocos();
  }
  function mover(dc, dr) {
    const c = Math.min(COLS.length - 1, Math.max(0, COLS.indexOf(colDe(sel)) + dc));
    const r = Math.min(ROWS, Math.max(1, linDe(sel) + dr));
    selecionar(COLS[c] + r);
  }

  function posicionarAlca() {
    const alca = $("alca");
    const raw = sheet.getRaw(sel);
    if (edit || ehFixa(sel) || !raw) { alca.hidden = true; return; }
    const el = td(sel);
    alca.style.left = (el.offsetLeft + el.offsetWidth - 6) + "px";
    alca.style.top = (el.offsetTop + el.offsetHeight - 6) + "px";
    alca.hidden = false;
    const m = ALVO_MISSAO[sel];
    const res = m && correcao.missoes.find((x) => x.id === m.id);
    const precisaArrastar = res && res.total > 1 && res.estado[sel] === "ok" && Object.values(res.estado).some((e) => e === "vazio");
    alca.classList.toggle("chama", !!precisaArrastar);
  }

  /* ------------------------------ EDIÇÃO ------------------------------ */
  function iniciarEdicao(texto, viaBarra) {
    if (ehFixa(sel)) { avisoFixa(); return; }
    const ed = $("editor");
    edit = { addr: sel, input: viaBarra ? $("fx") : ed };
    ultimaRef = null;
    $("alca").hidden = true;
    if (!viaBarra) {
      const el = td(sel);
      ed.style.left = el.offsetLeft + "px";
      ed.style.top = el.offsetTop + "px";
      ed.style.height = el.offsetHeight + "px";
      ed.style.minWidth = el.offsetWidth + "px";
      ed.style.width = larguraEditor(el, texto) + "px";
      ed.hidden = false;
      ed.value = texto;
      $("fx").value = texto;
      ed.focus();
      ed.setSelectionRange(texto.length, texto.length);
    } else {
      $("fx").value = texto;
    }
    atualizarAjudas();
  }

  function larguraEditor(el, t) { return Math.max(el.offsetWidth, Math.min(560, t.length * 8.6 + 18)); }
  function textoEdicao() { return edit ? edit.input.value : ""; }
  function definirTexto(t, caret) {
    $("fx").value = t; $("editor").value = t;
    if (!$("editor").hidden) $("editor").style.width = larguraEditor(td(edit.addr), t) + "px";
    const inp = edit.input; inp.focus();
    if (caret != null) inp.setSelectionRange(caret, caret);
    atualizarAjudas();
  }

  function confirmar(dc, dr) {
    if (!edit) return;
    let raw = textoEdicao().trim();
    const addr = edit.addr;
    fecharEdicao();
    if (raw.startsWith("+") && raw.length > 1 && /[A-Za-z(]/.test(raw)) raw = "=" + raw.slice(1); // como no Excel
    const antes = sheet.getRaw(addr);
    if (raw === antes) { mover(dc || 0, dr || 0); return; }
    sheet.set(addr, raw);
    if (raw) estado.celulas[addr] = raw; else delete estado.celulas[addr];
    if (raw[0] === "=") estado.tentativas++;
    depoisDeMudar([addr]);
    if (dc || dr) mover(dc, dr); else selecionar(addr, { semScroll: true, manterMissao: true });
    if (raw && sel !== addr) mostrarVAR(addr, true); // o VAR comenta a célula que acabou de ser digitada
  }
  function cancelar() { if (!edit) return; const a = edit.addr; fecharEdicao(); selecionar(a, { semScroll: true, manterMissao: true }); }
  function fecharEdicao() {
    edit = null; ultimaRef = null; apontando = null;
    $("editor").hidden = true; $("sintaxe").hidden = true; $("autocompletar").hidden = true;
    document.querySelectorAll(".ref-apontada").forEach((e) => e.classList.remove("ref-apontada"));
    $("grade-wrap").focus({ preventScroll: true });
  }

  /* --- apontar referência com o mouse enquanto digita (como no Excel) --- */
  function podeApontar() {
    if (!edit) return false;
    const t = textoEdicao(); if (t[0] !== "=") return false;
    const pos = edit.input.selectionStart;
    if (ultimaRef && pos === ultimaRef.end) return true;
    const antes = t.slice(0, pos).replace(/\s+$/, "");
    return /[=(;+\-*/^&<>:]$/.test(antes);
  }
  function inserirRef(refTxt) {
    const t = textoEdicao();
    let ini, fim;
    if (ultimaRef) { ini = ultimaRef.start; fim = ultimaRef.end; }
    else { ini = fim = edit.input.selectionStart; }
    const novo = t.slice(0, ini) + refTxt + t.slice(fim);
    ultimaRef = { start: ini, end: ini + refTxt.length };
    definirTexto(novo, ultimaRef.end);
    marcarApontadas(refTxt);
  }
  function marcarApontadas(refTxt) {
    document.querySelectorAll(".ref-apontada").forEach((e) => e.classList.remove("ref-apontada"));
    const [a, b] = refTxt.split(":");
    const c1 = COLS.indexOf(colDe(a)), c2 = COLS.indexOf(colDe(b || a));
    const r1 = linDe(a), r2 = linDe(b || a);
    for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++)
      for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) { const el = td(COLS[c] + r); if (el) el.classList.add("ref-apontada"); }
  }
  function intervaloTxt(a, b) {
    if (a === b) return a;
    const c1 = COLS.indexOf(colDe(a)), c2 = COLS.indexOf(colDe(b));
    const r1 = linDe(a), r2 = linDe(b);
    return COLS[Math.min(c1, c2)] + Math.min(r1, r2) + ":" + COLS[Math.max(c1, c2)] + Math.max(r1, r2);
  }

  /* --- F4: alterna o $ da referência onde está o cursor --- */
  function alternarCifrao() {
    const t = textoEdicao(); const pos = edit.input.selectionStart;
    const re = /\$?[A-Za-z]{1,2}\$?[0-9]+(:\$?[A-Za-z]{1,2}\$?[0-9]+)?/g; let m;
    while ((m = re.exec(t))) {
      if (pos >= m.index && pos <= m.index + m[0].length) {
        const ciclo = (ref) => {
          const p = /^(\$?)([A-Za-z]{1,2})(\$?)([0-9]+)$/.exec(ref);
          const st = (p[1] ? 1 : 0) * 2 + (p[3] ? 1 : 0); // 0: A1, 3: $A$1, 1: A$1, 2: $A1
          const prox = { 0: [1, 1], 3: [0, 1], 1: [1, 0], 2: [0, 0] }[st];
          return (prox[0] ? "$" : "") + p[2] + (prox[1] ? "$" : "") + p[4];
        };
        const novo = m[0].split(":").map(ciclo).join(":");
        definirTexto(t.slice(0, m.index) + novo + t.slice(m.index + m[0].length), m.index + novo.length);
        return;
      }
    }
    mostrarToast("Coloque o cursor sobre uma referência (ex.: J2:L11) e aperte F4.");
  }

  /* --- ajuda de sintaxe e autocompletar --- */
  const FUNCOES = [
    ["SOMA", "Soma números ou um intervalo"],
    ["SE", "Testa uma condição e escolhe a resposta"],
    ["PROCV", "Procura um valor numa tabela"],
    ["MÉDIA", "Média de um intervalo"],
    ["MÁXIMO", "Maior valor de um intervalo"],
    ["MÍNIMO", "Menor valor de um intervalo"]
  ];
  function atualizarAjudas() {
    const t = textoEdicao();
    const sx = $("sintaxe"), ac = $("autocompletar");
    if (!edit || t[0] !== "=") { sx.hidden = true; ac.hidden = true; return; }
    const pos = edit.input.selectionStart;
    const antes = t.slice(0, pos);
    const w = /(^|[=(;+\-*/^&<>\s])([A-Za-zÀ-ú]{1,})$/.exec(antes);
    const semAcento = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
    const lista = w ? FUNCOES.filter((f) => semAcento(f[0]).startsWith(semAcento(w[2])) && semAcento(f[0]) !== semAcento(w[2])) : [];
    if (lista.length) {
      acIndex = -1;
      ac.innerHTML = lista.map((f, i) => `<li data-f="${f[0]}" data-i="${i}"><b>${f[0]}</b><span>${f[1]}</span></li>`).join("") + `<li style="font-size:11px;color:#777;cursor:default">Tab ou clique para escolher</li>`;
      ac.hidden = false; sx.hidden = true; return;
    }
    ac.hidden = true;
    const s = M.syntaxAt(antes);
    if (s) {
      sx.innerHTML = s.fn + "(" + s.args.map((a, i) => (i === Math.min(s.arg, s.args.length - 1) ? `<b>${a}</b>` : a)).join("; ") + ")";
      sx.hidden = false;
    } else sx.hidden = true;
  }
  function escolherFuncao(nome) {
    const t = textoEdicao(); const pos = edit.input.selectionStart;
    const antes = t.slice(0, pos).replace(/[A-Za-zÀ-ú]+$/, "");
    const novo = antes + nome + "(" + t.slice(pos);
    definirTexto(novo, (antes + nome + "(").length);
  }

  /* ------------------------------ ALÇA DE PREENCHIMENTO ------------------------------ */
  function preencher(origem, ateLinha) {
    const raw = sheet.getRaw(origem);
    const col = colDe(origem), r0 = linDe(origem);
    const mudou = [];
    for (let r = r0 + 1; r <= ateLinha; r++) {
      const a = col + r;
      if (ehFixa(a)) continue;
      const novo = raw[0] === "=" ? M.shiftFormula(raw, r - r0, 0) : raw;
      sheet.set(a, novo); estado.celulas[a] = novo; mudou.push(a);
    }
    if (!mudou.length) return;
    depoisDeMudar(mudou, true);
    const ex = col + Math.min(r0 + 1, ateLinha);
    narrar(`Fórmula copiada até ${col}${ateLinha}! Repare: em <b>${ex}</b> ficou <code>${esc(sheet.getRaw(ex))}</code> — o Excel ajusta a linha sozinho.`);
    mudou.forEach((a) => { const el = td(a); el.classList.remove("pisca"); void el.offsetWidth; el.classList.add("pisca"); });
  }

  /* ------------------------------ DEPOIS DE CADA JOGADA ------------------------------ */
  function depoisDeMudar(addrs, foiPreenchimento) {
    const antes = new Set(estado.gols);
    const notaAntes = correcao.nota;
    correcao = C.corrigir(sheet);
    desenharTudo();
    atualizarMissoes();
    atualizarPlacar(notaAntes);
    const novos = correcao.missoes.filter((m) => m.completa && !antes.has(m.id));
    if (novos.length) {
      novos.forEach((m) => estado.gols.push(m.id));
      comemorar(novos[0]);
    } else if (!foiPreenchimento && addrs.length === 1) {
      narrarJogada(addrs[0]);
    }
    estado.gols = estado.gols.filter((id) => correcao.missoes.find((m) => m.id === id && m.completa));
    salvar();
  }

  function atualizarPlacar(notaAntes) {
    $("gols").textContent = correcao.missoes.filter((m) => m.completa).length;
    $("pontos").textContent = num2.format(correcao.nota);
    if (correcao.nota !== notaAntes) { const p = $("pontos").parentElement; p.classList.remove("pulsa"); void p.offsetWidth; p.classList.add("pulsa"); }
  }

  const FRASES_OK = ["Que jogada! Fórmula certinha em {a}.", "Passe perfeito em {a}! 👏", "Tabelinha bonita em {a}!", "{a} na medida! A torcida aplaude."];
  const FRASES_ERRO = ["Falta em {a}! O VAR explica embaixo da planilha.", "Bola na trave em {a}… confira o VAR.", "Impedimento em {a}! Veja a dica do VAR."];
  function narrarJogada(a) {
    const m = ALVO_MISSAO[a];
    const res = m && correcao.missoes.find((x) => x.id === m.id);
    const est = res ? res.estado[a] : null;
    const v = sheet.value(a);
    if (M.isErr(v)) { estado.erros++; narrar(sorteia(FRASES_ERRO).replace("{a}", a)); som("erro"); return; }
    if (est === "ok") {
      const faltam = res.total - res.ok;
      if (faltam > 0 && res.ok === 1) narrar(`Golaço de fórmula em ${a}! Agora <b>arraste o quadradinho verde</b> para copiar até o fim da coluna.`);
      else narrar(sorteia(FRASES_OK).replace("{a}", a));
      som("ok"); return;
    }
    if (est && est !== "vazio") { narrar(sorteia(FRASES_ERRO).replace("{a}", a)); return; }
    if (!m && sheet.getRaw(a)[0] === "=") narrar(`Treino livre em ${a}: resultado <b>${esc(formatar(a, v))}</b>. Rascunho é para isso mesmo!`);
  }

  function narrar(html) { const n = $("narracao"); n.innerHTML = html; n.classList.remove("entra"); void n.offsetWidth; n.classList.add("entra"); }

  /* ------------------------------ VAR: diagnóstico da célula ------------------------------ */
  const MOTIVOS = {
    x: "Para multiplicar use <code>*</code> (asterisco). O <b>x</b> o Excel não entende.",
    virgula: "No Excel em português as partes da função são separadas por <code>;</code> (ponto e vírgula), não por vírgula.",
    texto_sem_aspas: "Tem texto sem aspas? Todo texto na fórmula vai entre aspas: <code>\"Bateu\"</code>.",
    op_invertido: "O sinal se escreve <code>&gt;=</code> (primeiro o maior, depois o igual).",
    aspas: "Faltou fechar as aspas de um texto.",
    parenteses: "Confira os parênteses: cada <code>(</code> precisa de um <code>)</code>.",
    incompleta: "A fórmula está incompleta. Faltou alguma parte?",
    sintaxe: "Tem algo fora do lugar na fórmula. Compare com o exemplo em <b>📖 Como funciona</b>.",
    simbolo: "Tem um símbolo que o Excel não conhece na fórmula.",
    intervalo: "Um intervalo precisa de duas células: <code>E2:E11</code>.",
    texto_em_conta: "Você está fazendo conta com uma célula que tem <b>texto</b>. Confira as colunas usadas.",
    circular: "A fórmula usa a <b>própria célula</b> (referência circular). Ex.: em E12, some só até E11.",
    div0: "Divisão por zero.",
    se_args: "O SE tem 3 partes: <code>SE(teste ; se_verdadeiro ; se_falso)</code>.",
    se_teste: "O primeiro pedaço do SE precisa ser uma comparação, como <code>E2&gt;=500</code>.",
    procv_args: "O PROCV tem 4 partes: <code>PROCV(valor ; tabela ; coluna ; FALSO)</code>.",
    procv_tabela: "A tabela do PROCV precisa ser um intervalo, como <code>$J$2:$L$11</code>.",
    procv_coluna: "O número da coluna começa em 1 (a primeira coluna da tabela).",
    procv_coluna_grande: "A tabela J:L só tem <b>3 colunas</b>. Use 2 (categoria) ou 3 (%).",
    intervalo_solto: "Um intervalo sozinho não vira número. Use dentro de uma função: <code>SOMA(E2:E11)</code>."
  };
  function diagnosticar(a) {
    const raw = sheet.getRaw(a), v = sheet.value(a), m = ALVO_MISSAO[a];
    if (ehFixa(a)) return ["info", "Dado da loja — não precisa mexer aqui. Use estas células nas suas fórmulas!"];
    if (M.isErr(v)) {
      let msg = MOTIVOS[v.motivo] || "";
      if (v.motivo && v.motivo.startsWith("funcao_desconhecida")) msg = `O Excel não conhece a função <b>${esc(v.motivo.split(":")[1])}</b>. Confira a escrita: SOMA, SE, PROCV.`;
      if (v.motivo === "procv_nao_achou") {
        const semCifrao = /PROCV\s*\([^;]*;\s*[A-Z]+\d+:[A-Z]+\d+/i.test(raw);
        if (/PROCV\s*\(\s*\$?B/i.test(raw)) msg = "O PROCV procura na <b>1ª coluna</b> da tabela, que tem os <b>códigos</b>. Procure pelo código (coluna A), não pelo nome.";
        else if (semCifrao && linDe(a) > 2) msg = "A tabela “desceu” quando você copiou a fórmula! Trave a tabela com <code>$</code>: <code>$J$2:$L$11</code> (dica: selecione J2:L11 na fórmula e aperte <b>F4</b>).";
        else msg = "O PROCV não encontrou o valor procurado na 1ª coluna da tabela. Confira o valor e a tabela (J2:L11).";
      }
      return ["erro", `<b>${v.err}</b> — ${msg || "a fórmula tem um erro."}`];
    }
    if (!m) {
      if (!raw) return ["info", "Célula livre: use como <b>rascunho</b> para testar fórmulas à vontade!"];
      return ["info", raw[0] === "=" ? `Rascunho: <code>${esc(raw)}</code> = <b>${esc(formatar(a, v))}</b>` : "Rascunho livre."];
    }
    const res = correcao.missoes.find((x) => x.id === m.id);
    const est = res ? res.estado[a] : "vazio";
    const exp = D.esperado(), i = linDe(a) - 2;
    switch (est) {
      case "ok": return ["ok", `Certinho! <code>${esc(raw)}</code>`];
      case "vazio": return ["info", `Missão <b>${m.titulo}</b>: ${m.pedido} Comece digitando <code>=</code>.`];
      case "valor":
        if (/^[A-Za-z]{1,2}\d+\s*[*+\-/]/.test(raw) || /^(SOMA|SE|PROCV)\s*\(/i.test(raw)) return ["aviso", "Faltou o <code>=</code> no começo! Sem ele o Excel acha que é só texto."];
        return ["aviso", "Você digitou o resultado na mão. No Excel o certo é usar <b>fórmula</b> (comece com <code>=</code>) — assim ela recalcula sozinha se algo mudar."];
      case "sem_funcao": return ["aviso", `Funcionou, mas esta missão pede a função <b>${m.funcao}</b>. ${m.id === "m2" ? "Troque a soma longa por <code>=SOMA(E2:E11)</code>." : ""}`];
    }
    // errado: dicas específicas
    let dica = "O resultado não bate com o esperado.";
    if (m.id === "m1") dica = "Confira se multiplicou a <b>Qtd</b> (C) pelo <b>Preço</b> (D) da <b>mesma linha</b>.";
    if (m.id === "m2") dica = "Confira o intervalo: precisa ser de <code>E2</code> até <code>E11</code>.";
    if (m.id === "m3") {
      const oposto = exp.linhas[i] && C.norm(v) === C.norm(exp.linhas[i].meta === "Bateu" ? "Não bateu" : "Bateu");
      dica = oposto ? "Parece que o <b>verdadeiro</b> e o <b>falso</b> estão trocados — ou o sinal da comparação." : "Confira o teste (<code>E2&gt;=500</code>) e se os textos são exatamente <code>\"Bateu\"</code> e <code>\"Não bateu\"</code>.";
    }
    if (m.id === "m4") dica = /;\s*VERDADEIRO\s*\)|PROCV\(\s*[^;)]*;[^;)]*;[^;)]*\)/i.test(raw) ? "Coloque <code>FALSO</code> no final: ele faz o PROCV achar o código <b>exato</b>." : "A <b>categoria</b> é a <b>2ª coluna</b> da tabela J:L. Confira também se procurou pelo código (coluna A).";
    if (m.id === "m5") dica = "Comissão = <b>Total (E)</b> × o <b>%</b>, que é a <b>3ª coluna</b> da tabela J:L.";
    if (m.id === "m6") dica = "Compare <code>E12</code> com 4500 e use os textos <code>\"Bônus liberado\"</code> e <code>\"Sem bônus\"</code>.";
    return ["aviso", `<b>Quase!</b> Deu <b>${esc(formatar(a, v))}</b>. ${dica}`];
  }
  function mostrarVAR(a, comPrefixo) {
    const [tipo, html] = diagnosticar(a);
    const box = $("var"); box.className = "var-box " + tipo;
    $("var-texto").innerHTML = (comPrefixo ? `<b>Em ${a}:</b> ` : "") + html;
  }
  function avisoFixa() { mostrarToast("Essa célula tem dados da loja — não dá para mudar. 😉 Use as células amarelas!"); }

  /* ------------------------------ MISSÕES ------------------------------ */
  function montarMissoes() {
    $("missoes").innerHTML = D.MISSOES.map((m) => `
      <article class="missao" id="m-${m.id}">
        <button class="missao-cab" data-m="${m.id}" aria-expanded="false">
          <span class="missao-icone">${m.icone}</span>
          <span class="missao-info">
            <span class="missao-titulo">${m.titulo} <span class="tag">${m.funcao}</span></span>
            <span class="barra"><i id="b-${m.id}"></i></span>
          </span>
          <span class="missao-pts"><span id="p-${m.id}">0</span>/${m.pontos}<small id="q-${m.id}"></small></span>
        </button>
        <div class="missao-corpo">
          <p class="pedido">${m.pedido}</p>
          <div class="blocos-titulo">🧩 Monte com blocos <span>clique ou arraste para a célula</span></div>
          <div class="blocos" id="bl-${m.id}"></div>
          <div class="blocos-controle">
            <button class="bloco ctrl" data-ctrl="apagar" title="Apagar o último bloco">⌫ Apagar</button>
            <button class="bloco ctrl ok" data-ctrl="enter" title="Confirmar a fórmula (Enter)">✔ Confirmar</button>
            <button class="btn btn-mini ver-pronta" data-verpronta="${m.id}">👀 Ver fórmula pronta</button>
          </div>
          <div class="pronta" id="pr-${m.id}" hidden></div>
          <div class="missao-botoes">
            <button class="btn btn-mini" data-ir="${m.id}">🎯 Ir para ${m.alvo}</button>
            <button class="btn btn-mini" data-aula="${m.id}">📖 Como funciona</button>
            <button class="btn btn-mini" data-dica="${m.id}">💡 Dica <span id="d-${m.id}"></span></button>
          </div>
          <div class="aula" id="aula-${m.id}" hidden>
            <ul>${m.aula.map((x) => `<li>${x}</li>`).join("")}</ul>
            <div class="exemplo">Exemplo: <code>${esc(m.exemplo)}</code></div>
          </div>
          <ul class="dicas" id="dicas-${m.id}"></ul>
          <p class="feito" id="f-${m.id}" hidden>⚽ GOL! Missão completa.</p>
        </div>
      </article>`).join("");

    $("missoes").addEventListener("dragstart", (e) => {
      const b = e.target.closest(".bloco[data-ins], .bloco[data-pronta]"); if (!b) return;
      e.dataTransfer.setData("text/plain", JSON.stringify({ ins: b.dataset.ins || null, pronta: b.dataset.pronta || null }));
      e.dataTransfer.effectAllowed = "copy";
    });
    $("missoes").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.ins != null) { inserirBloco(b.dataset.ins); return; }
      if (b.dataset.pronta) { usarPronta(b.dataset.pronta); return; }
      if (b.dataset.ctrl === "apagar") { apagarBloco(); return; }
      if (b.dataset.ctrl === "enter") { if (edit) confirmar(0, 0); else mostrarToast("Monte a fórmula com os blocos primeiro."); return; }
      if (b.dataset.verpronta) { mostrarPronta(b.dataset.verpronta); return; }
      if (b.dataset.m) { abrirMissao(missaoAberta === b.dataset.m ? null : b.dataset.m); return; }
      if (b.dataset.ir) { const m = D.MISSOES.find((x) => x.id === b.dataset.ir); if (edit) cancelar(); selecionar(m.alvo, { manterMissao: true }); $("grade-wrap").focus({ preventScroll: true }); return; }
      if (b.dataset.aula) { const el = $("aula-" + b.dataset.aula); el.hidden = !el.hidden; return; }
      if (b.dataset.dica) { darDica(b.dataset.dica); }
    });
    D.MISSOES.forEach((m) => { for (let i = 0; i < (estado.dicas[m.id] || 0); i++) mostrarDica(m, i); });
    Object.keys(estado.prontas || {}).forEach((id) => { const pr = $("pr-" + id); if (pr) pr.hidden = false; });
  }
  function abrirMissao(id, semFoco) {
    missaoAberta = id;
    D.MISSOES.forEach((m) => {
      const el = $("m-" + m.id);
      el.classList.toggle("aberta", m.id === id);
      el.querySelector(".missao-cab").setAttribute("aria-expanded", m.id === id);
    });
    if (id && !semFoco) $("m-" + id).scrollIntoView({ block: "nearest", behavior: "smooth" });
    desenharTudo();
    desenharBlocos();
  }

  /* ------------------------------ BLOCOS ------------------------------ */
  function linhaDaMissao(m) {
    const alvo = edit ? edit.addr : sel;
    const r = ALVO_MISSAO[alvo] && ALVO_MISSAO[alvo].id === m.id ? linDe(alvo) : linDe(m.alvo);
    return r;
  }
  const comLinha = (t, r) => t.replace(/\{r\}/g, r);
  function tipoBloco(t) {
    if (/^=?[A-ZÁÉÍÓÚ]+\($/.test(t) || /^=[A-Z]\{?/.test(t) && /\($/.test(t)) return "func";
    if (/^"/.test(t)) return "texto";
    if (/^[;)(*+x=]$/.test(t) || t === "=") return "op";
    if (/^(FALSO|VERDADEIRO|\d+)$/.test(t)) return "valor";
    return "ref";
  }
  function desenharBlocos() {
    if (!missaoAberta) return;
    const m = D.MISSOES.find((x) => x.id === missaoAberta);
    const r = linhaDaMissao(m);
    $("bl-" + m.id).innerHTML = m.blocos.map((b) => {
      const t = comLinha(b, r);
      return `<button class="bloco ${tipoBloco(t)}" draggable="true" data-ins="${esc(t)}" title="Clique para inserir na célula">${esc(t)}</button>`;
    }).join("");
    const pr = $("pr-" + m.id);
    if (!pr.hidden) pr.innerHTML = `<button class="bloco pronto" draggable="true" data-pronta="${m.id}" title="Coloca a fórmula inteira na célula">${esc(comLinha(m.pronta, r))}</button><small>vale como dica usada</small>`;
  }
  function alvoDosBlocos() {
    if (edit) return edit.addr;
    if (!ehFixa(sel)) return sel;
    const m = D.MISSOES.find((x) => x.id === missaoAberta);
    return m ? m.alvo : null;
  }
  let ultimoBloco = null;
  function inserirBloco(txt, alvo) {
    alvo = alvo || alvoDosBlocos();
    if (!alvo || ehFixa(alvo)) { mostrarToast("Selecione uma célula amarela primeiro."); return; }
    if (!edit || edit.addr !== alvo) {
      if (edit) confirmar(0, 0);
      selecionar(alvo, { manterMissao: true, semScroll: true });
      iniciarEdicao(txt.startsWith("=") ? "" : sheet.getRaw(alvo));
    }
    const t = textoEdicao();
    const pos = edit.input.selectionStart == null ? t.length : edit.input.selectionStart;
    // começou com "=" mas a fórmula já tem "=": não duplica
    const ins = txt.startsWith("=") && t.startsWith("=") && pos > 0 ? txt.slice(1) : txt;
    ultimoBloco = { texto: ins, fim: pos + ins.length };
    definirTexto(t.slice(0, pos) + ins + t.slice(pos), pos + ins.length);
    ultimaRef = null;
    const ed = $("editor"); ed.classList.remove("bloco-entrou"); void ed.offsetWidth; ed.classList.add("bloco-entrou");
  }
  function apagarBloco() {
    if (!edit) return;
    const t = textoEdicao(); const pos = edit.input.selectionStart;
    if (ultimoBloco && pos === ultimoBloco.fim && t.slice(0, pos).endsWith(ultimoBloco.texto)) {
      const ini = pos - ultimoBloco.texto.length; ultimoBloco = null;
      definirTexto(t.slice(0, ini) + t.slice(pos), ini); return;
    }
    if (pos > 0) definirTexto(t.slice(0, pos - 1) + t.slice(pos), pos - 1);
  }
  function mostrarPronta(id) {
    const pr = $("pr-" + id);
    pr.hidden = false;
    if (!estado.prontas) estado.prontas = {};
    estado.prontas[id] = 1; salvar();
    desenharBlocos();
  }
  function usarPronta(id, alvo) {
    const m = D.MISSOES.find((x) => x.id === id);
    alvo = alvo || alvoDosBlocos();
    if (!alvo || !ALVO_MISSAO[alvo] || ALVO_MISSAO[alvo].id !== id) alvo = m.alvo;
    if (edit) cancelar();
    selecionar(alvo, { manterMissao: true, semScroll: true });
    iniciarEdicao(comLinha(m.pronta, linDe(alvo)));
    confirmar(0, 0);
  }
  function darDica(id) {
    const m = D.MISSOES.find((x) => x.id === id);
    const n = estado.dicas[id] || 0;
    if (n >= m.dicas.length) { mostrarToast("Você já viu todas as dicas desta missão. Olhe o VAR embaixo da planilha!"); return; }
    mostrarDica(m, n);
    estado.dicas[id] = n + 1; salvar();
  }
  function mostrarDica(m, i) {
    const li = document.createElement("li");
    li.innerHTML = `<b class="n">Dica ${i + 1}:</b> ${m.dicas[i]}`;
    $("dicas-" + m.id).appendChild(li);
    $("d-" + m.id).textContent = `(${i + 1}/${m.dicas.length})`;
  }
  function atualizarMissoes() {
    correcao.missoes.forEach((r) => {
      const m = D.MISSOES.find((x) => x.id === r.id);
      $("b-" + r.id).style.width = (r.ok / r.total) * 100 + "%";
      $("p-" + r.id).textContent = num2.format(r.pontos);
      $("q-" + r.id).textContent = r.total > 1 ? `${r.ok}/${r.total} células` : (r.completa ? "feito" : "");
      $("m-" + r.id).classList.toggle("completa", r.completa);
      $("f-" + r.id).hidden = !r.completa;
      void m;
    });
  }

  /* ------------------------------ COMEMORAÇÃO ------------------------------ */
  function comemorar(r) {
    const m = D.MISSOES.find((x) => x.id === r.id);
    const g = $("modal-gol");
    $("gol-sub").textContent = `${m.icone} ${m.titulo} — +${m.pontos} pontos!`;
    g.hidden = false; g.querySelectorAll("div").forEach((d) => { d.style.animation = "none"; void d.offsetWidth; d.style.animation = ""; });
    setTimeout(() => (g.hidden = true), 1900);
    confete(); som("gol");
    const todos = correcao.missoes.every((x) => x.completa);
    narrar(todos ? "🏆 <b>É CAMPEÃO!</b> Todas as missões completas. Clique em <b>📤 Entregar</b>!" : `GOOOL! Missão <b>${m.titulo}</b> completa. Escolha a próxima missão!`);
    if (todos) setTimeout(abrirEntrega, 2100);
  }

  function confete() {
    const cv = $("confete"), ctx = cv.getContext("2d");
    cv.width = innerWidth; cv.height = innerHeight;
    const cores = ["#ffcc33", "#1e9e57", "#ffffff", "#217346", "#ffe680"];
    const ps = Array.from({ length: 160 }, () => ({
      x: innerWidth / 2 + (Math.random() - .5) * 200, y: innerHeight / 2, vx: (Math.random() - .5) * 16, vy: -Math.random() * 16 - 4,
      s: 4 + Math.random() * 6, c: sorteia(cores), r: Math.random() * 6
    }));
    let t = 0;
    (function passo() {
      ctx.clearRect(0, 0, cv.width, cv.height);
      ps.forEach((p) => { p.vy += .45; p.x += p.vx; p.y += p.vy; p.r += .2; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .6); ctx.restore(); });
      if (++t < 110) requestAnimationFrame(passo); else ctx.clearRect(0, 0, cv.width, cv.height);
    })();
  }

  let audio = null;
  function som(tipo) {
    if (!somLigado) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = audio.currentTime;
      const tom = (f, ini, dur, tipoOnda, vol) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = tipoOnda || "sine"; o.frequency.value = f; g.gain.setValueAtTime(vol || .12, t0 + ini); g.gain.exponentialRampToValueAtTime(.0001, t0 + ini + dur);
        o.connect(g).connect(audio.destination); o.start(t0 + ini); o.stop(t0 + ini + dur);
      };
      if (tipo === "ok") { tom(660, 0, .12); tom(990, .1, .18); }
      if (tipo === "erro") { tom(180, 0, .25, "square", .06); }
      if (tipo === "gol") {
        tom(2900, 0, .18, "sine", .1); tom(2900, .25, .5, "sine", .1); // apito
        const n = audio.sampleRate * 1.6, buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
        const src = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
        src.buffer = buf; f.type = "bandpass"; f.frequency.value = 900; g.gain.value = .25;
        src.connect(f).connect(g).connect(audio.destination); src.start(t0 + .3);
      }
    } catch (e) { /* sem áudio */ }
  }

  function mostrarToast(t) { const el = $("toast"); el.textContent = t; el.hidden = false; clearTimeout(mostrarToast.t); mostrarToast.t = setTimeout(() => (el.hidden = true), 3200); }

  /* ------------------------------ ENTREGA ------------------------------ */
  function abrirEntrega() {
    if (edit) confirmar(0, 0);
    const tabela = D.MISSOES.map((m) => {
      const r = correcao.missoes.find((x) => x.id === m.id);
      return `<tr><td>${m.icone} ${m.titulo}</td><td>${r.completa ? "⚽ Gol" : `${r.ok}/${r.total}`}</td><td>${num2.format(r.pontos)} / ${m.pontos}</td></tr>`;
    }).join("");
    $("entrega-tabela").innerHTML = `<tr><th>Missão</th><th>Situação</th><th>Pontos</th></tr>${tabela}<tr class="total"><td>Nota final</td><td></td><td>${num2.format(correcao.nota)} / 100</td></tr>`;
    const n = correcao.nota;
    $("entrega-titulo").textContent = n >= 100 ? "🏆 É CAMPEÃO!" : n >= 70 ? "🥈 Vaga na Libertadores!" : n >= 40 ? "Meio de tabela" : "Ainda dá tempo de virar o jogo!";
    $("entrega-sub").textContent = `${estado.nome} · ${rotuloTurma()} · Tempo ${mmss(tempoDecorrido())}`;
    $("entrega-status").textContent = n < 100 ? "Você pode voltar e continuar jogando antes de entregar." : "";
    $("btn-confirmar").hidden = false; $("btn-voltar").hidden = false; $("btn-comprovante").hidden = true;
    $("modal-entrega").hidden = false;
  }
  function rotuloTurma() { const t = D.CONFIG.turmas.find((x) => x.valor === estado.turma); return t ? t.rotulo : estado.turma; }
  function payload() {
    const pts = (id) => (correcao.missoes.find((x) => x.id === id) || {}).pontos || 0;
    const agora = new Date();
    return {
      dataHora: agora.toLocaleString("pt-BR"),
      nome: estado.nome, turma: estado.turma, apelido: "—",
      nota: correcao.nota, tempoTotal: mmss(tempoDecorrido()),
      etapas: { E1: pts("m1"), E2: pts("m2"), E3: pts("m3"), E4: pts("m4"), E5: pts("m5"), Bonus: pts("m6") },
      vars: Object.values(estado.dicas).reduce((s, x) => s + x, 0) + Object.keys(estado.prontas || {}).length,
      tentativas: estado.tentativas,
      formulaEtapa6: ["E2", "E12", "F2", "G2", "H2", "E13"].map((a) => `${a}: ${sheet.getRaw(a) || "(vazio)"}`).join(" | ")
    };
  }
  function confirmarEntrega() {
    const p = payload();
    const st = $("entrega-status");
    $("btn-confirmar").hidden = true;
    if (D.CONFIG.urlApi && D.CONFIG.urlApi.startsWith("http")) {
      st.textContent = "⏳ Enviando para o professor...";
      fetch(D.CONFIG.urlApi, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(p) })
        .then(() => { st.textContent = "✅ Entregue! Baixe o comprovante como garantia."; })
        .catch(() => { st.textContent = "⚠️ Sem conexão agora. Baixe o comprovante e mostre ao professor."; $("btn-confirmar").hidden = false; });
    } else {
      st.textContent = "ℹ️ Envio automático ainda não configurado. Baixe o comprovante e entregue ao professor.";
    }
    estado.entregue = true; salvar();
    $("btn-comprovante").hidden = false;
  }
  function baixarComprovante() {
    const p = payload();
    const prot = (Math.abs([...JSON.stringify(p)].reduce((h, c) => ((h << 5) - h + c.charCodeAt(0)) | 0, 7)) >>> 0).toString(36).toUpperCase();
    const txt = [
      "COMPROVANTE — LOJA DO CLUBE (EXCEL BÁSICO)", "",
      "Aluno: " + p.nome, "Turma: " + rotuloTurma(), "Nota: " + num2.format(p.nota) + " / 100", "Tempo: " + p.tempoTotal, "Data/Hora: " + p.dataHora, "",
      ...D.MISSOES.map((m) => { const r = correcao.missoes.find((x) => x.id === m.id); return `${m.titulo}: ${num2.format(r.pontos)}/${m.pontos} (${r.ok}/${r.total})`; }),
      "", "Fórmulas: " + p.formulaEtapa6, "", "Protocolo: " + prot
    ].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/plain;charset=utf-8" }));
    a.download = "comprovante-excel-" + (p.nome || "aluno").split(" ")[0].toLowerCase() + ".txt";
    a.click();
  }

  /* ------------------------------ EVENTOS ------------------------------ */
  function eventos() {
    const wrap = $("grade-wrap");
    wrap.tabIndex = 0;

    wrap.addEventListener("mousedown", (e) => {
      if (e.target.id === "alca") {
        e.preventDefault();
        preenchendo = { origem: sel, ate: linDe(sel) };
        return;
      }
      const cel = e.target.closest("td"); if (!cel) return;
      const a = cel.dataset.a;
      if (edit && podeApontar() && a !== edit.addr) {
        e.preventDefault();
        apontando = { ancora: a };
        inserirRef(a);
        return;
      }
      if (edit) { if (a === edit.addr) return; e.preventDefault(); confirmar(0, 0); }
      selecionar(a);
      wrap.focus({ preventScroll: true });
    });
    wrap.addEventListener("mouseover", (e) => {
      const cel = e.target.closest("td"); if (!cel) return;
      if (apontando) { inserirRef(intervaloTxt(apontando.ancora, cel.dataset.a)); return; }
      if (preenchendo && colDe(cel.dataset.a) === colDe(preenchendo.origem)) {
        preenchendo.ate = Math.max(linDe(preenchendo.origem), linDe(cel.dataset.a));
        document.querySelectorAll(".preenchendo").forEach((x) => x.classList.remove("preenchendo"));
        for (let r = linDe(preenchendo.origem) + 1; r <= preenchendo.ate; r++) td(colDe(preenchendo.origem) + r).classList.add("preenchendo");
      }
    });
    wrap.addEventListener("dragover", (e) => { if (e.target.closest("td")) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } });
    wrap.addEventListener("drop", (e) => {
      const cel = e.target.closest("td"); if (!cel) return;
      e.preventDefault();
      let d = {}; try { d = JSON.parse(e.dataTransfer.getData("text/plain")); } catch (x) { return; }
      const a = cel.dataset.a;
      if (ehFixa(a)) { avisoFixa(); return; }
      if (d.pronta) usarPronta(d.pronta, a); else if (d.ins != null) inserirBloco(d.ins, a);
    });
    ["editor", "fx"].forEach((id) => {
      $(id).addEventListener("dragover", (e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; });
      $(id).addEventListener("drop", (e) => {
        e.preventDefault();
        let d = {}; try { d = JSON.parse(e.dataTransfer.getData("text/plain")); } catch (x) { return; }
        const alvo = edit ? edit.addr : sel;
        if (d.pronta) usarPronta(d.pronta, alvo); else if (d.ins != null) inserirBloco(d.ins, alvo);
      });
    });
    document.addEventListener("mouseup", () => {
      if (apontando) { apontando = null; if (edit) edit.input.focus(); }
      if (preenchendo) {
        const p = preenchendo; preenchendo = null;
        document.querySelectorAll(".preenchendo").forEach((x) => x.classList.remove("preenchendo"));
        if (p.ate > linDe(p.origem)) preencher(p.origem, p.ate);
      }
    });
    wrap.addEventListener("dblclick", (e) => {
      if (e.target.id === "alca") {
        const r0 = linDe(sel);
        const ate = r0 >= 2 && r0 < 11 ? 11 : r0;
        if (ate > r0) preencher(sel, ate); else mostrarToast("Arraste o quadradinho para baixo até onde quiser copiar.");
        return;
      }
      const cel = e.target.closest("td"); if (!cel || edit) return;
      if (ehFixa(cel.dataset.a)) { avisoFixa(); return; }
      iniciarEdicao(sheet.getRaw(cel.dataset.a));
    });

    // teclado com a planilha em foco (sem editar)
    wrap.addEventListener("keydown", (e) => {
      if (edit) return;
      const k = e.key;
      if (k === "ArrowUp") { e.preventDefault(); mover(0, -1); }
      else if (k === "ArrowDown") { e.preventDefault(); mover(0, 1); }
      else if (k === "ArrowLeft") { e.preventDefault(); mover(-1, 0); }
      else if (k === "ArrowRight") { e.preventDefault(); mover(1, 0); }
      else if (k === "Tab") { e.preventDefault(); mover(e.shiftKey ? -1 : 1, 0); }
      else if (k === "Enter") { e.preventDefault(); if (ehFixa(sel)) mover(0, 1); else iniciarEdicao(sheet.getRaw(sel)); }
      else if (k === "F2") { e.preventDefault(); iniciarEdicao(sheet.getRaw(sel)); }
      else if (k === "Delete" || k === "Backspace") {
        e.preventDefault();
        if (ehFixa(sel)) { avisoFixa(); return; }
        if (sheet.getRaw(sel)) { sheet.set(sel, ""); delete estado.celulas[sel]; depoisDeMudar([sel], true); mostrarVAR(sel); }
      } else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (ehFixa(sel)) { avisoFixa(); return; }
        iniciarEdicao(k);
      }
    });

    // teclado dentro do editor / barra de fórmulas
    const teclasEdicao = (e) => {
      e.stopPropagation();
      if (!edit) return;
      const ac = $("autocompletar");
      if (!ac.hidden) {
        const itens = [...ac.querySelectorAll("li[data-f]")];
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault(); acIndex = (acIndex + (e.key === "ArrowDown" ? 1 : -1) + itens.length) % itens.length;
          itens.forEach((li, i) => li.classList.toggle("ativo", i === acIndex)); return;
        }
        if (e.key === "Tab" || (e.key === "Enter" && acIndex >= 0)) { e.preventDefault(); escolherFuncao(itens[Math.max(0, acIndex)].dataset.f); return; }
      }
      if (e.key === "Enter") { e.preventDefault(); confirmar(0, 1); }
      else if (e.key === "Tab") { e.preventDefault(); confirmar(e.shiftKey ? -1 : 1, 0); }
      else if (e.key === "Escape") { e.preventDefault(); cancelar(); }
      else if (e.key === "F4") { e.preventDefault(); alternarCifrao(); }
    };
    const aoDigitar = (origem) => () => {
      if (!edit) return;
      ultimaRef = null;
      const v = origem.value;
      if (origem.id === "fx") $("editor").value = v; else $("fx").value = v;
      if (!$("editor").hidden) $("editor").style.width = larguraEditor(td(edit.addr), v) + "px";
      document.querySelectorAll(".ref-apontada").forEach((x) => x.classList.remove("ref-apontada"));
      atualizarAjudas();
    };
    ["editor", "fx"].forEach((id) => {
      $(id).addEventListener("keydown", teclasEdicao);
      $(id).addEventListener("input", aoDigitar($(id)));
      $(id).addEventListener("click", atualizarAjudas);
      $(id).addEventListener("keyup", (e) => { if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) atualizarAjudas(); });
    });
    $("fx").addEventListener("focus", () => {
      if (edit) { if (edit.input !== $("fx")) { edit.input = $("fx"); $("editor").hidden = true; } return; }
      if (ehFixa(sel)) { $("fx").blur(); avisoFixa(); return; }
      iniciarEdicao(sheet.getRaw(sel), true);
    });
    $("autocompletar").addEventListener("mousedown", (e) => {
      const li = e.target.closest("li[data-f]"); if (!li) return;
      e.preventDefault(); escolherFuncao(li.dataset.f);
    });

    // topo e modais
    $("btn-som").addEventListener("click", () => { somLigado = !somLigado; $("btn-som").textContent = somLigado ? "🔊" : "🔇"; if (somLigado) som("ok"); });
    $("btn-entregar").addEventListener("click", abrirEntrega);
    $("btn-voltar").addEventListener("click", () => { $("modal-entrega").hidden = true; wrap.focus(); });
    $("btn-confirmar").addEventListener("click", confirmarEntrega);
    $("btn-comprovante").addEventListener("click", baixarComprovante);

    $("form-inicio").addEventListener("submit", (e) => {
      e.preventDefault();
      estado.nome = $("in-nome").value.trim();
      estado.turma = $("in-turma").value;
      inicioSessao = Date.now(); salvar();
      $("modal-inicio").hidden = true;
      mostrarJogador();
      abrirMissao("m1");
      selecionar("E2", { manterMissao: true });
      wrap.focus();
      narrar(`Bola rolando, ${esc(estado.nome.split(" ")[0])}! Comece pela missão que quiser. Dica: clique em <b>E2</b> e digite <code>=</code>.`);
    });

    setInterval(() => { $("tempo").textContent = mmss(tempoDecorrido()); }, 1000);
    setInterval(salvar, 15000);
    addEventListener("beforeunload", salvar);
    addEventListener("resize", posicionarAlca);
    wrap.addEventListener("scroll", () => { if (edit && !$("editor").hidden) { /* editor acompanha a grade */ } });
  }

  function mostrarJogador() { $("jogador").textContent = estado.nome ? `⚽ ${estado.nome.split(" ")[0]} · ${rotuloTurma()}` : ""; }

  /* ------------------------------ INÍCIO ------------------------------ */
  function iniciar() {
    carregar();
    for (const a in FIXAS) sheet.set(a, FIXAS[a]);
    for (const a in estado.celulas) if (!ehFixa(a)) sheet.set(a, estado.celulas[a]);
    $("in-turma").innerHTML = `<option value="">Selecione…</option>` + D.CONFIG.turmas.map((t) => `<option value="${t.valor}">${t.rotulo}</option>`).join("");
    montarGrade();
    montarMissoes();
    correcao = C.corrigir(sheet);
    estado.gols = correcao.missoes.filter((m) => m.completa).map((m) => m.id);
    atualizarMissoes(); atualizarPlacar(correcao.nota);
    eventos();
    $("tempo").textContent = mmss(tempoDecorrido());
    selecionar("E2", { manterMissao: true, semScroll: true });
    if (!estado.nome) $("modal-inicio").hidden = false;
    else { mostrarJogador(); narrar(`Bem-vindo de volta, ${esc(estado.nome.split(" ")[0])}! Seu jogo foi salvo. Continue de onde parou.`); $("grade-wrap").focus(); }
  }
  iniciar();
})();
