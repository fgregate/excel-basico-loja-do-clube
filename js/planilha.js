/* ==========================================================================
   LOJA DO CLUBE — COMPONENTE DA PLANILHA SIMULADA (ESTILO EXCEL)
   ========================================================================== */
(function () {
  "use strict";

  const COLS_VENDAS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];
  const COLS_CAT = ["A", "B", "C"];

  /**
   * Constrói o livro (workbook) com todas as fórmulas atuais do aluno
   * (incluindo alças de preenchimento aplicadas e a fórmula digitada da Etapa 6)
   * e devolve { livro, calculo }.
   */
  function construirECalcular(Estado) {
    const livro = criarPlanilhaBase();
    livro.Vendas.K2 = Estado.codigoBuscaK2 || "P01";

    // Aplica fórmulas das células com lacunas
    Object.keys(CELULAS_EXERCICIO).forEach((ref) => {
      const def = CELULAS_EXERCICIO[ref];
      const m = montarFormulaCelula(ref, Estado.respostas);
      if (m.completa) {
        livro[def.aba][ref] = m.formula;
        // Se o aluno já usou a alça de preenchimento nesta célula, propaga até alcaAte
        if (def.alcaAte && Estado.alcas && Estado.alcas[ref]) {
          const base = FormulasExcel.parseRefSimples(ref);
          for (let lin = base.lin + 1; lin <= def.alcaAte; lin++) {
            const dest = base.colStr + lin;
            livro[def.aba][dest] = FormulasExcel.ajustarFormulaAlca(m.formula, lin - base.lin, 0);
          }
        }
      }
    });

    // Fórmula digitada da Etapa 6 (célula L2)
    if (Estado.formula6 && Estado.formula6.trim()) {
      livro.Vendas.L2 = Estado.formula6.trim();
    }

    const calculo = FormulasExcel.recalcularLivro(livro);
    return { livro, calculo };
  }

  function formatarValorCelula(aba, col, valor) {
    if (valor === undefined || valor === null || valor === "") return "";
    if (FormulasExcel.ehErro(valor)) return valor;
    if (typeof valor === "boolean") return valor ? "VERDADEIRO" : "FALSO";
    if (typeof valor === "number") {
      const fmt = FORMATOS_COLUNAS[aba] && FORMATOS_COLUNAS[aba][col];
      if (fmt === "moeda") return FormulasExcel.formatarMoeda(valor);
      if (fmt === "percent") return FormulasExcel.formatarPercentual(valor);
      return FormulasExcel.formatarNumero(valor);
    }
    return String(valor);
  }

  function renderizarPlanilha(ctx) {
    const {
      Estado, slotSelecionado, onSelecionarCelula, onSelecionarSlot,
      onSoltarBloco, onLimparSlot, onAplicarAlca, onTrocarK2,
      ultimaMensagemBalao, varResultadoAtual
    } = ctx;

    const { livro, calculo } = construirECalcular(Estado);
    const aba = Estado.abaAtiva || "Vendas";
    const cols = aba === "Vendas" ? COLS_VENDAS : COLS_CAT;
    const maxLin = aba === "Vendas" ? 12 : 11;
    const celSel = Estado.celulaSelecionada || "B5";
    const parsedSel = FormulasExcel.parseRefSimples(celSel) || { colStr: "B", lin: 5 };

    // Atualiza abas do rodapé
    document.querySelectorAll(".excel-aba").forEach((b) => {
      b.classList.toggle("ativa", b.dataset.aba === aba);
    });

    // Atualiza botão Ver Fórmulas
    const btnVerF = document.getElementById("btn-ver-formulas");
    btnVerF.classList.toggle("ativo", !!Estado.verFormulas);
    btnVerF.textContent = Estado.verFormulas ? "💵 Ver resultados" : "📋 Ver fórmulas";

    // Atualiza Caixa de Nome
    document.getElementById("caixa-nome").textContent = celSel;

    // Botão da Alça de Preenchimento no Ribbon
    const defSel = aba === "Vendas" ? CELULAS_EXERCICIO[celSel] : null;
    const btnAlca = document.getElementById("btn-alca-arrastar");
    const mSel = defSel ? montarFormulaCelula(celSel, Estado.respostas) : null;
    const podeAlca = !!(defSel && defSel.alcaAte && mSel && mSel.completa);
    btnAlca.classList.toggle("oculto", !podeAlca);
    if (podeAlca) {
      btnAlca.textContent = Estado.alcas && Estado.alcas[celSel]
        ? `⬇️ Reaplicar alça até linha ${defSel.alcaAte}`
        : `⬇️ Arrastar até a linha ${defSel.alcaAte}`;
      btnAlca.onclick = () => onAplicarAlca(celSel);
    }

    // Renderiza Barra de Fórmulas
    const barraEl = document.getElementById("formula-conteudo");
    barraEl.innerHTML = "";
    if (defSel) {
      defSel.partes.forEach((p) => {
        if (p.t !== undefined) {
          const sp = document.createElement("span");
          sp.className = "formula-texto-fixo";
          sp.textContent = p.t;
          barraEl.appendChild(sp);
        } else if (p.s) {
          barraEl.appendChild(criarElementoSlot({
            slotId: p.s,
            dica: p.dica,
            Estado,
            slotSelecionado,
            varResultadoAtual,
            onSelecionarSlot,
            onSoltarBloco,
            onLimparSlot
          }));
        }
      });
    } else {
      const bruto = livro[aba] && livro[aba][celSel];
      const sp = document.createElement("span");
      sp.textContent = bruto === undefined || bruto === null ? "" : String(bruto);
      barraEl.appendChild(sp);
    }

    // Balão didático (avisos da célula selecionada ou mensagem recente da alça)
    const balaoEl = document.getElementById("excel-balao");
    const avisosCel = (calculo.avisos[aba] && calculo.avisos[aba][celSel]) || [];
    const valCel = calculo.valores[aba] && calculo.valores[aba][celSel];

    if (avisosCel.length) {
      balaoEl.textContent = "⚠️ " + avisosCel[0];
      balaoEl.className = "excel-balao " + (FormulasExcel.ehErro(valCel) ? "erro" : "aviso");
    } else if (FormulasExcel.ehErro(valCel)) {
      const explic = {
        "#NOME?": "Erro #NOME?: o Excel não reconheceu um nome ou operador (ex.: usou 'x' em vez de '*', função em inglês ou texto sem aspas).",
        "#N/D": "Erro #N/D: o PROCV não encontrou o valor procurado na 1ª coluna da tabela!",
        "#VALOR!": "Erro #VALOR!: sintaxe, separador ou tipo de dado inválido na fórmula.",
        "#CIRC!": "Referência circular! A fórmula está tentando somar a própria célula onde ela está.",
        "#REF!": "Erro #REF!: referência inválida ou número de coluna fora da tabela."
      };
      balaoEl.textContent = "⚠️ " + (explic[valCel] || ("Erro " + valCel + " na célula " + celSel));
      balaoEl.className = "excel-balao erro";
    } else if (ultimaMensagemBalao) {
      balaoEl.textContent = ultimaMensagemBalao.texto;
      balaoEl.className = "excel-balao " + (ultimaMensagemBalao.tipo || "sucesso");
    } else {
      balaoEl.className = "excel-balao oculto";
    }

    // Renderiza a Grade da Planilha
    const table = document.getElementById("excel-grade");
    table.innerHTML = "";

    const thead = document.createElement("thead");
    const trH = document.createElement("tr");
    const thCorner = document.createElement("th");
    thCorner.className = "corner-hdr";
    trH.appendChild(thCorner);
    cols.forEach((c) => {
      const th = document.createElement("th");
      th.textContent = c;
      if (c === parsedSel.colStr) th.classList.add("hdr-ativo");
      trH.appendChild(th);
    });
    thead.appendChild(trH);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    for (let lin = 1; lin <= maxLin; lin++) {
      const tr = document.createElement("tr");
      const thRow = document.createElement("th");
      thRow.className = "row-hdr" + (lin === parsedSel.lin ? " hdr-ativo" : "");
      thRow.textContent = String(lin);
      tr.appendChild(thRow);

      cols.forEach((col) => {
        const ref = col + lin;
        const td = document.createElement("td");
        td.dataset.ref = ref;

        const bruto = livro[aba][ref];
        const val = calculo.valores[aba][ref];
        const ehFormula = typeof bruto === "string" && bruto.trim().startsWith("=");
        const ehCelEx = aba === "Vendas" && (!!CELULAS_EXERCICIO[ref] || ref === "L2");

        // Classes visuais
        if (lin === 1 && bruto) td.classList.add("cel-cabecalho");
        if (aba === "Vendas" && lin === 12 && col === "B") td.classList.add("cel-total-label");
        if (ehCelEx) {
          td.classList.add("cel-exercicio");
          if (ehFormula) td.classList.add("cel-preenchida");
        }
        if (ref === celSel) td.classList.add("cel-selecionada");

        // Célula K2: menu suspenso de código (Etapa 6)
        if (aba === "Vendas" && ref === "K2") {
          const sel = document.createElement("select");
          sel.className = "select-k2";
          sel.title = "Escolha um código para testar a fórmula da Etapa 6";
          PRODUTOS_VENDAS.forEach((p) => {
            const opt = document.createElement("option");
            opt.value = p[0];
            opt.textContent = p[0];
            if (p[0] === (Estado.codigoBuscaK2 || "P01")) opt.selected = true;
            sel.appendChild(opt);
          });
          sel.addEventListener("change", (e) => {
            e.stopPropagation();
            onTrocarK2(sel.value);
          });
          sel.addEventListener("click", (e) => e.stopPropagation());
          td.appendChild(sel);
        } else if (Estado.verFormulas && ehFormula) {
          td.textContent = bruto;
          td.classList.add("cel-formula-modo");
          td.title = bruto;
        } else {
          const txt = formatarValorCelula(aba, col, val);
          td.textContent = txt;
          if (FormulasExcel.ehErro(val)) {
            td.classList.add("cel-erro");
          } else if (typeof val === "number") {
            td.classList.add("cel-num");
          }
          if (ehFormula) td.title = `Fórmula: ${bruto}\nResultado: ${txt}`;
        }

        // Quadradinho da Alça de Preenchimento na célula selecionada
        if (ref === celSel && podeAlca) {
          const alca = document.createElement("span");
          alca.className = "alca-quadradinho";
          alca.title = `Clique para arrastar a fórmula de ${ref} até a linha ${defSel.alcaAte}`;
          alca.addEventListener("click", (e) => {
            e.stopPropagation();
            onAplicarAlca(ref);
          });
          td.appendChild(alca);
        }

        td.addEventListener("click", () => onSelecionarCelula(ref));
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);

    return { livro, calculo };
  }

  /**
   * Cria um elemento DOM de lacuna (usado tanto na Barra de Fórmulas quanto nas perguntas).
   */
  function criarElementoSlot(opts) {
    const {
      slotId, dica, Estado, slotSelecionado, varResultadoAtual,
      onSelecionarSlot, onSoltarBloco, onLimparSlot
    } = opts;

    const bid = Estado.respostas[slotId];
    const bloco = bid ? BLOCO_POR_ID[bid] : null;

    const el = document.createElement("span");
    el.className = "slot-lacuna";
    el.dataset.slot = slotId;
    el.tabIndex = 0;
    el.title = bloco
      ? `Preenchido com ${bloco.texto}. Clique para trocar ou no × para limpar.`
      : `Arraste um bloco para cá ou clique para selecionar (${dica})`;

    if (bloco) el.classList.add("preenchido");
    if (slotSelecionado === slotId) el.classList.add("selecionado");
    if (varResultadoAtual && Object.prototype.hasOwnProperty.call(varResultadoAtual, slotId)) {
      el.classList.add(varResultadoAtual[slotId] ? "var-certo" : "var-errado");
    }

    const txt = document.createElement("span");
    txt.textContent = bloco ? bloco.texto : `[${dica}]`;
    el.appendChild(txt);

    if (bloco) {
      const btnX = document.createElement("button");
      btnX.type = "button";
      btnX.className = "slot-limpar";
      btnX.textContent = "×";
      btnX.title = "Remover bloco desta lacuna";
      btnX.addEventListener("click", (e) => {
        e.stopPropagation();
        onLimparSlot(slotId);
      });
      el.appendChild(btnX);
    }

    el.addEventListener("click", () => onSelecionarSlot(slotId));
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelecionarSlot(slotId); }
      if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); onLimparSlot(slotId); }
    });
    el.addEventListener("dragover", (e) => {
      e.preventDefault();
      el.classList.add("drag-over");
    });
    el.addEventListener("dragleave", () => el.classList.remove("drag-over"));
    el.addEventListener("drop", (e) => {
      e.preventDefault();
      el.classList.remove("drag-over");
      const blocoId = e.dataTransfer.getData("text/plain");
      if (blocoId) onSoltarBloco(slotId, blocoId);
    });

    return el;
  }

  window.PlanilhaUI = {
    construirECalcular,
    renderizarPlanilha,
    criarElementoSlot
  };
})();
