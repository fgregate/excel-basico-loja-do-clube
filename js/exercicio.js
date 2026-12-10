/* ==========================================================================
   LOJA DO CLUBE (ECP) — MOTOR PRINCIPAL DO EXERCÍCIO DE EXCEL BÁSICO
   ========================================================================== */

const CONFIG = {
  urlApi: "COLE_AQUI_A_URL_DO_APPS_SCRIPT",
  turmas: [
    { valor: "TURMA-A", rotulo: "Turma A" },
    { valor: "TURMA-B", rotulo: "Turma B" }
  ],
  professor: "Felipe Augusto Stevanim Gregate",
  disciplina: "Excel Básico",
  antiCola: false,
  usosVarPorEtapa: 3
};

(function () {
  "use strict";

  const CHAVE_ESTADO = "ecp_excel_estado";

  const NARRADOR_GOLS = [
    "Golaço de fórmula! O caixa do ECP fechou no ângulo!",
    "Tá na rede! Planilha calculada com precisão cirúrgica!",
    "Pintura de Excel! A diretoria do clube aplaude de pé!",
    "Bola no canto! Nenhum #NOME? nem #N/D sobrou em campo!",
    "Hat-trick de produtividade! Rumo ao troféu de Vendedor do Mês!"
  ];

  const Estado = {
    aluno: { nome: "", turma: "", apelido: "", uniforme: "verde" },
    iniciada: false,
    finalizada: false,
    tempoSegundos: 0,
    etapaAtual: 1,
    modo: "prelecao", // "prelecao" | "campo"
    abaAtiva: "Vendas",
    celulaSelecionada: "B5",
    verFormulas: false,
    respostas: {},
    alcas: {}, // { E2: true, F2: true, G2: true, ... }
    codigoBuscaK2: "P01",
    formula6: "",
    quizRespondido: {},
    notasEtapas: {},
    validadaEtapa: {},
    varUsosPorEtapa: {},
    varResultadoPorEtapa: {},
    varMsgPorEtapa: {},
    checksEtapa6: [],
    tentativasTotal: 0,
    somLigado: false,
    strikes: 0
  };

  let slotSelecionado = null;
  let filtroCat = "todas";
  let termoBusca = "";
  let intervaloCrono = null;
  let ultimaPosicaoRanking = 10;
  let ultimaMensagemBalao = null;
  let audioCtx = null;

  /* ==========================================================================
     INICIALIZAÇÃO & PERSISTÊNCIA
     ========================================================================== */
  window.addEventListener("DOMContentLoaded", () => {
    carregarEstado();
    popularSelectTurmas();
    popularGradeUniformes();
    configurarEventos();
    configurarAntiCola();

    if (!Estado.iniciada) {
      document.getElementById("modal-identificacao").classList.remove("oculto");
    } else {
      aplicarUniforme(Estado.aluno.uniforme);
      atualizarHUD();
      iniciarCronometro();
      renderizarTudo();
    }
  });

  function carregarEstado() {
    try {
      const raw = localStorage.getItem(CHAVE_ESTADO);
      if (!raw) return;
      const d = JSON.parse(raw);
      Object.assign(Estado, d);
      if (!Estado.aluno || !UNIFORMES[Estado.aluno.uniforme]) {
        Estado.aluno = Object.assign({ nome: "", turma: "", apelido: "", uniforme: "verde" }, Estado.aluno || {});
        if (!UNIFORMES[Estado.aluno.uniforme]) Estado.aluno.uniforme = "verde";
      }
      ultimaPosicaoRanking = calcularPosicaoVendedor(calcularNotaTotal());
    } catch (e) {}
  }

  function salvarEstado() {
    try {
      localStorage.setItem(CHAVE_ESTADO, JSON.stringify(Estado));
    } catch (e) {}
  }

  /* ==========================================================================
     UNIFORME & GAMIFICAÇÃO (TABELA DE VENDEDORES: 10º → 1º)
     ========================================================================== */
  function popularSelectTurmas() {
    const sel = document.getElementById("select-turma-aluno");
    sel.innerHTML = '<option value="">Selecione sua turma...</option>';
    CONFIG.turmas.forEach((t) => {
      const opt = document.createElement("option");
      opt.value = t.valor;
      opt.textContent = t.rotulo;
      sel.appendChild(opt);
    });
  }

  function popularGradeUniformes() {
    const grade = document.getElementById("grade-uniformes");
    grade.innerHTML = "";
    Object.keys(UNIFORMES).forEach((id) => {
      const u = UNIFORMES[id];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "uniforme-btn" + (Estado.aluno.uniforme === id ? " selecionado" : "");
      btn.dataset.uni = id;
      btn.title = `Uniforme ${u.nome}`;
      btn.innerHTML = `<span class="uniforme-swatch" style="background:${u.c1};border-color:${u.c2}"></span><span>${u.nome.split(" ")[0]}</span>`;
      btn.onclick = () => {
        Estado.aluno.uniforme = id;
        aplicarUniforme(id);
        grade.querySelectorAll(".uniforme-btn").forEach((b) => b.classList.toggle("selecionado", b.dataset.uni === id));
      };
      grade.appendChild(btn);
    });
  }

  function aplicarUniforme(uniId) {
    const u = UNIFORMES[uniId] || UNIFORMES.verde;
    document.documentElement.style.setProperty("--uni-c1", u.c1);
    document.documentElement.style.setProperty("--uni-c2", u.c2);
    document.documentElement.style.setProperty("--uni-badge", u.badge);
  }

  function calcularNotaTotal() {
    let soma = 0;
    ETAPAS.forEach((e) => { soma += Number(Estado.notasEtapas[e.id] || 0); });
    return Math.min(100, Math.round(soma));
  }

  function calcularPosicaoVendedor(nota) {
    // 0 pts = 10º lugar; 100 pts = 1º lugar (Vendedor do Mês)
    return 10 - Math.round((Math.min(100, Math.max(0, nota)) / 100) * 9);
  }

  function infoRanking(pos) {
    if (pos === 1) return { texto: "🏆 1º — Vendedor do Mês!", cor: "#ffd60a" };
    if (pos <= 3) return { texto: `🥇 ${pos}º na tabela de vendedores (Pódio!)`, cor: "#86efac" };
    if (pos <= 6) return { texto: `📊 ${pos}º na tabela de vendedores`, cor: "#7dd3fc" };
    return { texto: `📊 ${pos}º na tabela de vendedores`, cor: "#fef08a" };
  }

  function atualizarHUD() {
    document.getElementById("aluno-nome-display").textContent = Estado.aluno.nome || "Não identificado";
    const apelido = Estado.aluno.apelido || "Assistente da Loja";
    document.getElementById("aluno-apelido-display").textContent = `${apelido} • ${Estado.aluno.turma || ""}`;

    const nota = calcularNotaTotal();
    document.getElementById("placar-pontos").textContent = `${nota} / 100 pts`;

    const pos = calcularPosicaoVendedor(nota);
    const info = infoRanking(pos);
    const badge = document.getElementById("tabela-badge");
    const posEl = document.getElementById("posicao-tabela");
    posEl.textContent = info.texto;
    posEl.style.color = info.cor;
    if (pos < ultimaPosicaoRanking) {
      badge.classList.add("subiu");
      setTimeout(() => badge.classList.remove("subiu"), 1200);
    }
    ultimaPosicaoRanking = pos;

    document.getElementById("tempo-cronometro").textContent = formatarTempo(Estado.tempoSegundos);
    document.getElementById("btn-som").textContent = Estado.somLigado ? "🔊" : "🔇";
  }

  /* ==========================================================================
     RENDERIZAÇÃO GERAL
     ========================================================================== */
  function renderizarTudo() {
    renderizarAbasEtapas();
    renderizarModoAtual();
    renderizarPlanilhaAtual();
    renderizarBanco();
    atualizarHUD();
  }

  function renderizarAbasEtapas() {
    const cont = document.getElementById("seletor-etapas");
    cont.innerHTML = "";
    ETAPAS.forEach((et) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const nota = Number(Estado.notasEtapas[et.id] || 0);
      let cls = "btn-etapa-tab";
      if (et.id === Estado.etapaAtual) cls += " ativa";
      if (nota >= et.pontos) cls += " concluida";
      else if (nota > 0) cls += " parcial";
      btn.className = cls;
      btn.title = `Rodada ${et.rotulo}: ${et.titulo} (${et.bonus ? "+5 bônus" : et.pontos + " pts"})`;
      btn.innerHTML = `
        <span class="etapa-bola"></span>
        <span>${et.bonus ? "Bônus" : "R" + et.rotulo}</span>
        <span class="etapa-pontos-tab">${et.bonus ? "+5" : et.pontos + "pt"}</span>
      `;
      btn.onclick = () => {
        Estado.etapaAtual = et.id;
        Estado.abaAtiva = "Vendas";
        Estado.celulaSelecionada = et.celulaInicial || "B5";
        slotSelecionado = null;
        filtroCat = "todas";
        ultimaMensagemBalao = null;
        salvarEstado();
        renderizarTudo();
      };
      cont.appendChild(btn);
    });
  }

  function renderizarModoAtual() {
    const isPre = Estado.modo === "prelecao";
    document.getElementById("tab-prelecao").classList.toggle("ativa", isPre);
    document.getElementById("tab-campo").classList.toggle("ativa", !isPre);
    document.getElementById("painel-prelecao").classList.toggle("oculto", !isPre);
    document.getElementById("painel-campo").classList.toggle("oculto", isPre);
    document.getElementById("rodape-campo").classList.toggle("oculto", isPre);

    const labsCont = document.getElementById("aula-labs-container");
    if (isPre) {
      renderizarPrelecao();
    } else {
      if (window.Laboratorio) window.Laboratorio.destruir(labsCont);
      renderizarEmCampo();
    }
  }

  function renderizarPrelecao() {
    const et = ETAPAS.find((e) => e.id === Estado.etapaAtual);
    const aula = AULAS[Estado.etapaAtual];
    if (!et || !aula) return;

    document.getElementById("aula-badge").textContent = et.bonus
      ? `Disputa de Pênaltis • +${et.pontos} pts bônus`
      : `Preleção • Rodada ${et.rotulo} • ~${et.tempoMin} min`;
    document.getElementById("aula-titulo").textContent = aula.titulo;
    document.getElementById("aula-texto").innerHTML = aula.texto;
    document.getElementById("aula-codigo-pre").textContent = aula.codigo;
    document.getElementById("aula-rodape-en").textContent = aula.rodapeEn || "";

    // Laboratórios
    const labsCont = document.getElementById("aula-labs-container");
    if (window.Laboratorio) {
      window.Laboratorio.destruir(labsCont);
      labsCont.innerHTML = "";
      (aula.labs || []).forEach((labId) => {
        const box = document.createElement("div");
        labsCont.appendChild(box);
        window.Laboratorio.montar(labId, box);
      });
    }

    // Quiz
    const quiz = aula.quiz;
    const respondido = !!Estado.quizRespondido[et.id];
    document.getElementById("quiz-pergunta").textContent = quiz.pergunta;
    const qOpcoes = document.getElementById("quiz-opcoes");
    const qFeedback = document.getElementById("quiz-feedback");
    qOpcoes.innerHTML = "";
    qFeedback.textContent = respondido ? "✅ Checagem concluída! Você já pode ir para Em campo." : "";
    qFeedback.style.color = "#15803d";

    quiz.opcoes.forEach((op, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "quiz-opcao-btn" + (respondido && idx === quiz.correta ? " certa" : "");
      b.textContent = op;
      b.onclick = () => {
        if (idx === quiz.correta) {
          Estado.quizRespondido[et.id] = true;
          salvarEstado();
          tocarSom("apito");
          renderizarPrelecao();
        } else {
          b.classList.add("errada");
          qFeedback.textContent = "❌ Quase! Releia a preleção acima e tente outra opção.";
          qFeedback.style.color = "#b91c1c";
        }
      };
      qOpcoes.appendChild(b);
    });
  }

  function renderizarEmCampo() {
    const et = ETAPAS.find((e) => e.id === Estado.etapaAtual);
    if (!et) return;

    document.getElementById("etapa-badge").textContent = et.bonus
      ? `Disputa de Pênaltis • +${et.pontos} pts bônus`
      : `Rodada ${et.rotulo} • ${et.pontos} pts • ~${et.tempoMin} min`;
    document.getElementById("etapa-titulo").textContent = et.titulo;
    document.getElementById("etapa-enunciado").textContent = et.enunciado;
    document.getElementById("excel-etapa-pill").textContent = et.bonus ? "Bônus (+5)" : `Rodada ${et.rotulo}`;

    // Passos e Dicas
    document.getElementById("etapa-passos").innerHTML = et.passos.map((p) => `<li>${p}</li>`).join("");
    document.getElementById("etapa-dicas").innerHTML = et.dicas.map((d) => `<li>${d}</li>`).join("");

    // Perguntas de arrastar (Etapa 1 e Etapa 2)
    const pergs = PERGUNTAS_ARRASTAR[et.id] || [];
    const pergCard = document.getElementById("perguntas-card");
    const pergLista = document.getElementById("perguntas-lista");
    pergCard.classList.toggle("oculto", pergs.length === 0);
    pergLista.innerHTML = "";
    const varRes = Estado.varResultadoPorEtapa[et.id] || null;
    pergs.forEach((pq) => {
      const item = document.createElement("div");
      item.className = "pergunta-item";
      const p = document.createElement("p");
      p.textContent = pq.texto;
      item.appendChild(p);
      item.appendChild(PlanilhaUI.criarElementoSlot({
        slotId: pq.id,
        dica: pq.dica,
        Estado,
        slotSelecionado,
        varResultadoAtual: varRes,
        onSelecionarSlot: selecionarSlot,
        onSoltarBloco: colocarBlocoNoSlot,
        onLimparSlot: limparSlot
      }));
      pergLista.appendChild(item);
    });

    // Etapa 6 digitada
    const box6 = document.getElementById("etapa6-box");
    box6.classList.toggle("oculto", !et.digitada);
    if (et.digitada) {
      const inp6 = document.getElementById("etapa6-input");
      if (inp6.value !== Estado.formula6) inp6.value = Estado.formula6 || "";
      renderizarChecksEtapa6();
    }

    // Rodapé de validação e VAR
    atualizarRodapeCampo(et);
  }

  function atualizarRodapeCampo(et) {
    const nota = Number(Estado.notasEtapas[et.id] || 0);
    const validada = !!Estado.validadaEtapa[et.id];
    const scoreEl = document.getElementById("etapa-score-resultado");

    if (!validada) {
      scoreEl.textContent = "Ainda não validada";
      scoreEl.className = "etapa-score-resultado";
    } else if (nota >= et.pontos) {
      scoreEl.textContent = `🏆 Perfeito! ${nota} / ${et.pontos} pts`;
      scoreEl.className = "etapa-score-resultado ok";
    } else {
      scoreEl.textContent = `Bola na trave! ${nota} / ${et.pontos} pts — Chame o VAR.`;
      scoreEl.className = "etapa-score-resultado parcial";
    }

    const usos = Number(Estado.varUsosPorEtapa[et.id] || 0);
    const restam = Math.max(0, CONFIG.usosVarPorEtapa - usos);
    const btnVar = document.getElementById("btn-var");
    btnVar.textContent = `📺 Chamar o VAR (${restam})`;
    btnVar.disabled = et.digitada || !validada || restam <= 0;

    const varExp = document.getElementById("var-explicacao");
    const msgVar = Estado.varMsgPorEtapa[et.id];
    if (msgVar) {
      varExp.textContent = msgVar;
      varExp.classList.remove("oculto");
    } else {
      varExp.classList.add("oculto");
    }
  }

  function renderizarChecksEtapa6() {
    const el = document.getElementById("etapa6-checks");
    if (!Estado.checksEtapa6 || !Estado.checksEtapa6.length) {
      el.innerHTML = "";
      return;
    }
    el.innerHTML = Estado.checksEtapa6.map((c) =>
      `<div class="etapa6-check-item ${c.ok ? "ok" : "erro"}">${c.ok ? "✅" : "❌"} ${c.texto}</div>`
    ).join("");
  }

  /* ==========================================================================
     PLANILHA & INTERAÇÃO COM LACUNAS / BANCO DE BLOCOS
     ========================================================================== */
  function renderizarPlanilhaAtual() {
    PlanilhaUI.renderizarPlanilha({
      Estado,
      slotSelecionado,
      varResultadoAtual: Estado.varResultadoPorEtapa[Estado.etapaAtual] || null,
      ultimaMensagemBalao,
      onSelecionarCelula: (ref) => {
        Estado.celulaSelecionada = ref;
        ultimaMensagemBalao = null;
        salvarEstado();
        renderizarPlanilhaAtual();
      },
      onSelecionarSlot: selecionarSlot,
      onSoltarBloco: colocarBlocoNoSlot,
      onLimparSlot: limparSlot,
      onAplicarAlca: aplicarAlca,
      onTrocarK2: (cod) => {
        Estado.codigoBuscaK2 = cod;
        salvarEstado();
        renderizarPlanilhaAtual();
      }
    });
  }

  function selecionarSlot(slotId) {
    slotSelecionado = slotSelecionado === slotId ? null : slotId;
    renderizarEmCampo();
    renderizarPlanilhaAtual();
  }

  function colocarBlocoNoSlot(slotId, blocoId) {
    if (!BLOCO_POR_ID[blocoId]) return;
    Estado.respostas[slotId] = blocoId;
    slotSelecionado = null;
    // Se alterou fórmula de uma célula, limpa feedback anterior de VAR desta etapa
    delete Estado.varResultadoPorEtapa[Estado.etapaAtual];
    delete Estado.varMsgPorEtapa[Estado.etapaAtual];
    ultimaMensagemBalao = null;
    salvarEstado();
    renderizarEmCampo();
    renderizarPlanilhaAtual();
  }

  function limparSlot(slotId) {
    delete Estado.respostas[slotId];
    delete Estado.varResultadoPorEtapa[Estado.etapaAtual];
    delete Estado.varMsgPorEtapa[Estado.etapaAtual];
    ultimaMensagemBalao = null;
    salvarEstado();
    renderizarEmCampo();
    renderizarPlanilhaAtual();
  }

  function aplicarAlca(celRef) {
    const def = CELULAS_EXERCICIO[celRef];
    if (!def || !def.alcaAte) return;
    const m = montarFormulaCelula(celRef, Estado.respostas);
    if (!m.completa) return;

    Estado.alcas[celRef] = true;
    const base = FormulasExcel.parseRefSimples(celRef);
    const proxRef = base.colStr + (base.lin + 1);
    const proxFormula = FormulasExcel.ajustarFormulaAlca(m.formula, 1, 0);

    // Recalcula para checar se deu erro #N/D nas linhas copiadas (ex: PROCV sem $)
    const { calculo } = PlanilhaUI.construirECalcular(Estado);
    let temNdCopia = false;
    for (let l = base.lin + 1; l <= def.alcaAte; l++) {
      if (calculo.valores[def.aba][base.colStr + l] === "#N/D") temNdCopia = true;
    }

    if (temNdCopia) {
      ultimaMensagemBalao = {
        tipo: "erro",
        texto: `⚠️ Fórmula copiada até ${base.colStr}${def.alcaAte}, mas apareceu #N/D nas linhas de baixo! Veja em ${proxRef}: virou ${proxFormula} — a tabela desceu porque faltou $!`
      };
    } else {
      ultimaMensagemBalao = {
        tipo: "sucesso",
        texto: `⬇️ Alça aplicada até ${base.colStr}${def.alcaAte}! Veja: em ${proxRef} a fórmula virou ${proxFormula}.`
      };
    }

    salvarEstado();
    renderizarPlanilhaAtual();

    // Animação breve nas células copiadas
    for (let l = base.lin + 1; l <= def.alcaAte; l++) {
      const td = document.querySelector(`td[data-ref="${base.colStr}${l}"]`);
      if (td) td.classList.add("cel-copiada");
    }
  }

  function renderizarBanco() {
    const etId = Estado.etapaAtual;
    const blocosEtapa = BLOCOS.filter((b) => b.etapa === etId);

    // Categorias presentes nesta etapa
    const catsPresentes = [...new Set(blocosEtapa.map((b) => b.categoria))];
    const abasCat = document.getElementById("abas-categorias");
    abasCat.innerHTML = "";

    const btnTodas = document.createElement("button");
    btnTodas.type = "button";
    btnTodas.className = "cat-pill" + (filtroCat === "todas" ? " ativa" : "");
    btnTodas.textContent = "Todas";
    btnTodas.onclick = () => { filtroCat = "todas"; renderizarBanco(); };
    abasCat.appendChild(btnTodas);

    CATEGORIAS.filter((c) => catsPresentes.includes(c.id)).forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cat-pill" + (filtroCat === c.id ? " ativa" : "");
      b.textContent = c.nome;
      b.onclick = () => { filtroCat = c.id; renderizarBanco(); };
      abasCat.appendChild(b);
    });

    const busca = termoBusca.trim().toLowerCase();
    const filtrados = blocosEtapa
      .filter((b) => filtroCat === "todas" || b.categoria === filtroCat)
      .filter((b) => !busca || b.texto.toLowerCase().includes(busca))
      .sort((a, b) => a.texto.localeCompare(b.texto, "pt-BR"));

    document.getElementById("contador-blocos").textContent = `${filtrados.length} disponíveis`;

    const lista = document.getElementById("lista-blocos-disponiveis");
    lista.innerHTML = "";

    if (etId === 6) {
      lista.innerHTML = '<div class="banco-vazio">Na Disputa de Pênaltis (Rodada 6), você digita a fórmula diretamente na caixa à esquerda usando o modelo!</div>';
      return;
    }

    if (!filtrados.length) {
      lista.innerHTML = '<div class="banco-vazio">Nenhum bloco encontrado com esse filtro.</div>';
      return;
    }

    filtrados.forEach((b) => {
      const el = document.createElement("div");
      el.className = "bloco-item";
      el.draggable = true;
      el.tabIndex = 0;
      el.textContent = b.texto;
      el.title = "Arraste para uma lacuna ou clique depois de selecionar uma lacuna";

      el.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", b.id);
      });
      el.addEventListener("click", () => {
        if (slotSelecionado) {
          colocarBlocoNoSlot(slotSelecionado, b.id);
        } else {
          // Seleciona automaticamente a primeira lacuna vazia da célula ou pergunta ativa
          const prox = encontrarPrimeiraLacunaVazia(etId);
          if (prox) colocarBlocoNoSlot(prox, b.id);
        }
      });
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.click(); }
      });
      lista.appendChild(el);
    });
  }

  function encontrarPrimeiraLacunaVazia(etId) {
    // Primeiro procura na célula selecionada
    const def = CELULAS_EXERCICIO[Estado.celulaSelecionada];
    if (def && def.etapa === etId) {
      for (const p of def.partes) {
        if (p.s && !Estado.respostas[p.s]) return p.s;
      }
    }
    // Depois nas demais lacunas da etapa
    const et = ETAPAS.find((e) => e.id === etId);
    if (!et) return null;
    for (const sl of et.slots) {
      if (!Estado.respostas[sl.id]) return sl.id;
    }
    return null;
  }

  /* ==========================================================================
     VALIDAÇÃO & VAR
     ========================================================================== */
  function validarEtapaAtual() {
    const et = ETAPAS.find((e) => e.id === Estado.etapaAtual);
    if (!et) return;

    Estado.tentativasTotal++;
    Estado.validadaEtapa[et.id] = true;

    if (et.digitada) {
      validarEtapa6(et);
      return;
    }

    const av = avaliarSlots(et.id, Estado.respostas, GAB);
    const { calculo } = PlanilhaUI.construirECalcular(Estado);

    // Pontos dos slots + pontos de alça de preenchimento + checagem por resultado pós-alça
    let itensCertos = av.acertos;
    let itensTotal = av.total;

    (et.requerAlca || []).forEach((celRef) => {
      itensTotal++;
      const alcaFeita = !!Estado.alcas[celRef];
      const resultadoOk = alcaFeita && verificarResultadosColuna(celRef, calculo);
      if (resultadoOk) itensCertos++;
    });

    const nota = itensTotal ? Math.round(((itensCertos / itensTotal) * et.pontos) * 10) / 10 : 0;
    Estado.notasEtapas[et.id] = nota;
    salvarEstado();
    renderizarTudo();

    if (nota >= et.pontos) {
      tocarSom("gol");
      mostrarGol();
    } else {
      tocarSom("apito");
    }
  }

  function verificarResultadosColuna(celRef, calculo) {
    const v = calculo.valores.Vendas;
    if (celRef === "E2") {
      // Confere E2..E11 batem com Qtd * Preço
      return PRODUTOS_VENDAS.every((p, idx) => {
        const val = v["E" + (idx + 2)];
        return typeof val === "number" && Math.abs(val - p[2] * p[3]) < 0.01;
      });
    }
    if (celRef === "F2") {
      return PRODUTOS_VENDAS.every((p, idx) => {
        const esperado = p[2] * p[3] >= 500 ? "Bateu a meta" : "Abaixo da meta";
        return v["F" + (idx + 2)] === esperado;
      });
    }
    if (celRef === "G2") {
      const mapaCat = {};
      TABELA_CATEGORIAS.forEach((c) => { mapaCat[c[0]] = c[1]; });
      return PRODUTOS_VENDAS.every((p, idx) => v["G" + (idx + 2)] === mapaCat[p[0]]);
    }
    return true;
  }

  function validarEtapa6(et) {
    const formula = (Estado.formula6 || "").trim();
    const testes = [
      { cod: "P01", esperado: "Campeão!", desc: "Código P01 (Total R$ 1.249,50 > 1000 → Campeão!)" },
      { cod: "P02", esperado: "Segue treinando", desc: "Código P02 (Total R$ 599,00 ≤ 1000 → Segue treinando)" },
      { cod: "P06", esperado: "Campeão!", desc: "Código P06 (Total R$ 1.199,60 > 1000 → Campeão!)" }
    ];

    const checks = testes.map((t) => {
      const livroTeste = criarPlanilhaBase();
      // Garante totais E2:E11 preenchidos para testar a Etapa 6 de forma independente
      for (let l = 2; l <= 11; l++) livroTeste.Vendas["E" + l] = `=C${l}*D${l}`;
      livroTeste.Vendas.K2 = t.cod;
      livroTeste.Vendas.L2 = formula;
      const r = FormulasExcel.recalcularLivro(livroTeste);
      const obtido = r.valores.Vendas.L2;
      const ok = obtido === t.esperado;
      return {
        ok,
        texto: ok ? t.desc : `${t.desc} — retornou: ${obtido === "" ? "(vazio)" : obtido}`
      };
    });

    Estado.checksEtapa6 = checks;
    const acertos = checks.filter((c) => c.ok).length;
    const nota = Math.round(((acertos / checks.length) * et.pontos) * 10) / 10;
    Estado.notasEtapas[et.id] = nota;
    salvarEstado();
    renderizarTudo();

    if (acertos === checks.length) {
      tocarSom("gol");
      mostrarGol();
    } else {
      tocarSom("apito");
    }
  }

  function chamarVar() {
    const et = ETAPAS.find((e) => e.id === Estado.etapaAtual);
    if (!et || et.digitada) return;
    const usos = Number(Estado.varUsosPorEtapa[et.id] || 0);
    if (usos >= CONFIG.usosVarPorEtapa) return;

    Estado.varUsosPorEtapa[et.id] = usos + 1;
    const av = avaliarSlots(et.id, Estado.respostas, GAB);
    Estado.varResultadoPorEtapa[et.id] = av.porSlot;

    // Monta explicação didática específica do VAR
    const msgs = [];
    const { calculo } = PlanilhaUI.construirECalcular(Estado);

    if (et.id === 2 && !Estado.alcas.E2) {
      msgs.push("Faltou usar a alça de preenchimento em E2 ('⬇️ Arrastar até a linha 11') para preencher E3:E11!");
    }
    if (et.id === 4 && !Estado.alcas.F2) {
      msgs.push("Faltou arrastar a fórmula de F2 até F11 com a alça de preenchimento!");
    }
    if (et.id === 5) {
      const bTab = BLOCO_POR_ID[Estado.respostas.e5_tab];
      if (bTab && bTab.texto === "'Tabela de Categorias'!A2:C11") {
        msgs.push("📺 VAR detectou falta de $! Sem cifrão, o PROCV funciona em G2 mas a tabela 'desce' ao copiar até G11 e gera #N/D nas últimas linhas. Use 'Tabela de Categorias'!$A$2:$C$11.");
      } else if (!Estado.alcas.G2) {
        msgs.push("Faltou arrastar G2 até G11 com a alça de preenchimento!");
      } else if (!verificarResultadosColuna("G2", calculo)) {
        msgs.push("Os resultados em G2:G11 não batem com as categorias esperadas. Revise os blocos vermelhos e reaplique a alça!");
      }
    }

    if (!msgs.length) {
      const errados = Object.keys(av.porSlot).filter((k) => !av.porSlot[k]).length;
      msgs.push(errados === 0
        ? "📺 VAR: todas as lacunas estão verdes! Confira se a alça foi aplicada."
        : `📺 VAR: ${errados} lacuna(s) marcada(s) em vermelho precisam ser ajustadas.`
      );
    }

    Estado.varMsgPorEtapa[et.id] = msgs.join(" ");
    salvarEstado();
    tocarSom("apito");
    renderizarTudo();
  }

  /* ==========================================================================
     SONS (WEB AUDIO API) & ANIMAÇÃO DE GOL / CONFETE
     ========================================================================== */
  function tocarSom(tipo) {
    if (!Estado.somLigado) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      const now = audioCtx.currentTime;
      if (tipo === "apito") {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(2400, now);
        osc.frequency.setValueAtTime(2600, now + 0.08);
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(g).connect(audioCtx.destination);
        osc.start(now); osc.stop(now + 0.23);
      } else if (tipo === "gol") {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          const osc = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + i * 0.07);
          g.gain.setValueAtTime(0.08, now + i * 0.07);
          g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.35);
          osc.connect(g).connect(audioCtx.destination);
          osc.start(now + i * 0.07); osc.stop(now + i * 0.07 + 0.36);
        });
      }
    } catch (e) {}
  }

  function mostrarGol() {
    const ov = document.getElementById("gol-overlay");
    document.getElementById("gol-narrador").textContent = NARRADOR_GOLS[Math.floor(Math.random() * NARRADOR_GOLS.length)];
    ov.classList.remove("oculto");
    soltarConfete(45);
    setTimeout(() => ov.classList.add("oculto"), 2200);
  }

  function soltarConfete(qtd) {
    const canvas = document.getElementById("confete-canvas");
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const u = UNIFORMES[Estado.aluno.uniforme] || UNIFORMES.verde;
    const cores = [u.c1, u.c2, "#ffd60a", "#22c55e"];
    const pecas = Array.from({ length: qtd }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 150,
      w: 8 + Math.random() * 6,
      h: 6 + Math.random() * 6,
      vy: 3 + Math.random() * 4,
      vx: -2 + Math.random() * 4,
      cor: cores[Math.floor(Math.random() * cores.length)]
    }));
    let frames = 0;
    function anim() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pecas.forEach((p) => {
        p.x += p.vx; p.y += p.vy;
        ctx.fillStyle = p.cor;
        ctx.fillRect(p.x, p.y, p.w, p.h);
      });
      if (++frames < 100) requestAnimationFrame(anim);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    anim();
  }

  /* ==========================================================================
     CRONÔMETRO & ANTI-COLA OPCIONAL
     ========================================================================== */
  function iniciarCronometro() {
    if (intervaloCrono) clearInterval(intervaloCrono);
    intervaloCrono = setInterval(() => {
      if (!Estado.finalizada) {
        Estado.tempoSegundos++;
        document.getElementById("tempo-cronometro").textContent = formatarTempo(Estado.tempoSegundos);
        if (Estado.tempoSegundos % 10 === 0) salvarEstado();
      }
    }, 1000);
  }

  function formatarTempo(seg) {
    const h = String(Math.floor(seg / 3600)).padStart(2, "0");
    const m = String(Math.floor((seg % 3600) / 60)).padStart(2, "0");
    const s = String(seg % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  }

  function configurarAntiCola() {
    if (!CONFIG.antiCola) return;
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && Estado.iniciada && !Estado.finalizada) {
        Estado.strikes++;
        salvarEstado();
        document.getElementById("strike-modal-desc").textContent =
          `Você saiu da aba do exercício (saídas registradas: ${Estado.strikes}). O exercício continua liberado.`;
        document.getElementById("modal-strike").classList.remove("oculto");
      }
    });
  }

  /* ==========================================================================
     ENTREGA, COMPROVANTE & CSV EM BRANCO
     ========================================================================== */
  function entregarExercicio() {
    const nota = calcularNotaTotal();
    const msgConf = Estado.finalizada
      ? "Deseja reenviar sua pontuação atualizada?"
      : `Pronto para fechar o caixa e entregar o exercício Loja do Clube?\n\nNota atual: ${nota} / 100 pts.`;
    if (!confirm(msgConf)) return;

    Estado.finalizada = true;
    salvarEstado();

    const varsTotal = Object.keys(Estado.varUsosPorEtapa).reduce((s, k) => s + Number(Estado.varUsosPorEtapa[k] || 0), 0);
    const payload = {
      dataHora: new Date().toLocaleString("pt-BR"),
      nome: Estado.aluno.nome,
      turma: Estado.aluno.turma,
      apelido: Estado.aluno.apelido || "Assistente",
      nota,
      tempoTotal: formatarTempo(Estado.tempoSegundos),
      etapas: {
        E1: Number(Estado.notasEtapas[1] || 0),
        E2: Number(Estado.notasEtapas[2] || 0),
        E3: Number(Estado.notasEtapas[3] || 0),
        E4: Number(Estado.notasEtapas[4] || 0),
        E5: Number(Estado.notasEtapas[5] || 0),
        Bonus: Number(Estado.notasEtapas[6] || 0)
      },
      vars: varsTotal,
      tentativas: Estado.tentativasTotal,
      formulaEtapa6: Estado.formula6 || ""
    };

    const statusEl = document.getElementById("comp-status-envio");
    if (CONFIG.urlApi && CONFIG.urlApi.startsWith("http")) {
      statusEl.textContent = "⏳ Enviando resultado para a planilha do professor...";
      fetch(CONFIG.urlApi, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(payload)
      })
        .then(() => { statusEl.textContent = "✅ Enviado ao servidor do professor! Salve seu comprovante abaixo."; })
        .catch(() => { statusEl.textContent = "⚠️ Sem conexão no momento. Baixe o comprovante abaixo e entregue ao professor."; });
    } else {
      statusEl.textContent = "ℹ️ Envio automático ainda não configurado. Baixe o comprovante abaixo.";
    }

    exibirComprovante(payload);
  }

  function exibirComprovante(payload) {
    const nota = payload.nota;
    const pos = calcularPosicaoVendedor(nota);
    const info = infoRanking(pos);

    document.getElementById("final-titulo").textContent = pos === 1 ? "🏆 VENDEDOR DO MÊS!" : "🛒 Fechamento Concluído!";
    document.getElementById("final-subtitulo").textContent = info.texto;
    document.getElementById("final-posicao-texto").textContent =
      `${payload.apelido} terminou em ${pos}º lugar no ranking do ECP com ${nota} pontos.`;

    document.getElementById("comp-nome").textContent = payload.nome;
    document.getElementById("comp-turma").textContent = payload.turma;
    document.getElementById("comp-apelido").textContent = payload.apelido;
    document.getElementById("comp-nota").textContent = `${nota} / 100 pts`;
    document.getElementById("comp-tempo").textContent = payload.tempoTotal;
    document.getElementById("comp-vars").textContent = String(payload.vars);
    document.getElementById("comp-data").textContent = payload.dataHora;
    const protocolo = dsHash(`${payload.nome}|${payload.turma}|${nota}|${payload.tempoTotal}|ecp26`).toUpperCase();
    document.getElementById("comp-hash").textContent = protocolo;

    const resumoEl = document.getElementById("comp-resumo-etapas");
    resumoEl.innerHTML = ETAPAS.map((e) => {
      const n = Estado.notasEtapas[e.id] || 0;
      return `<span class="res-et-pill">${e.bonus ? "Bônus" : "R" + e.rotulo}: <strong>${n}</strong>/${e.pontos}</span>`;
    }).join("");

    document.getElementById("modal-comprovante").classList.remove("oculto");
    if (nota >= 80) {
      tocarSom("gol");
      soltarConfete(75);
    }

    document.getElementById("btn-baixar-comprovante").onclick = () => {
      const txt = [
        "COMPROVANTE — LOJA DO CLUBE (ECP) · EXCEL BÁSICO",
        `Professor: ${CONFIG.professor} · ${CONFIG.disciplina}`,
        `Aluno: ${payload.nome}`,
        `Turma: ${payload.turma}`,
        `Apelido: ${payload.apelido}`,
        `Nota Final: ${nota} / 100 (${pos}º lugar)`,
        `Tempo total: ${payload.tempoTotal}`,
        `VARs usados: ${payload.vars}`,
        `Tentativas: ${payload.tentativas}`,
        `Data/Hora: ${payload.dataHora}`,
        `Protocolo: ${protocolo}`
      ].join("\n");
      baixarArquivo(txt, `comprovante_ecp_${payload.nome.replace(/\s+/g, "_")}.txt`, "text/plain;charset=utf-8");
    };

    document.getElementById("btn-baixar-csv-branco").onclick = () => {
      const linhas = [
        "Código;Produto;Qtd;Preço Unit.;Total;Meta (>= R$ 500);Categoria;Bônus (5%);Comissão"
      ];
      PRODUTOS_VENDAS.forEach((p) => {
        linhas.push(`${p[0]};${p[1]};${p[2]};${p[3].toFixed(2).replace(".", ",")};;;;;`);
      });
      linhas.push(";TOTAL DO MÊS;;;;;;;");
      baixarArquivo("\uFEFF" + linhas.join("\r\n"), "Vendas_Loja_ECP_em_branco.csv", "text/csv;charset=utf-8");
    };
  }

  function baixarArquivo(conteudo, nome, mime) {
    const blob = new Blob([conteudo], { type: mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }

  /* ==========================================================================
     EVENTOS DE UI
     ========================================================================== */
  function configurarEventos() {
    document.getElementById("form-identificacao").onsubmit = (e) => {
      e.preventDefault();
      const nome = document.getElementById("input-nome-aluno").value.trim();
      const turma = document.getElementById("select-turma-aluno").value;
      const apelido = document.getElementById("input-apelido-aluno").value.trim();
      if (nome.split(/\s+/).length < 2) {
        alert("Digite seu nome completo (nome e sobrenome).");
        return;
      }
      if (!turma) {
        alert("Selecione sua turma.");
        return;
      }
      if (!apelido) {
        alert("Escolha seu apelido ou cargo de vendedor(a).");
        return;
      }
      Estado.aluno.nome = nome;
      Estado.aluno.turma = turma;
      Estado.aluno.apelido = apelido;
      Estado.iniciada = true;
      aplicarUniforme(Estado.aluno.uniforme);
      salvarEstado();
      document.getElementById("modal-identificacao").classList.add("oculto");
      iniciarCronometro();
      renderizarTudo();
    };

    document.querySelectorAll(".aba-modo-btn").forEach((b) => {
      b.onclick = () => {
        if (b.dataset.modo === "campo" && !Estado.quizRespondido[Estado.etapaAtual]) {
          const fb = document.getElementById("quiz-feedback");
          fb.textContent = "Responda a checagem rápida acima antes de ir para Em campo!";
          fb.style.color = "#b45309";
          return;
        }
        Estado.modo = b.dataset.modo;
        salvarEstado();
        renderizarModoAtual();
      };
    });

    document.getElementById("btn-ir-campo").onclick = () => {
      if (!Estado.quizRespondido[Estado.etapaAtual]) {
        const fb = document.getElementById("quiz-feedback");
        fb.textContent = "Responda a checagem rápida acima antes de ir para Em campo!";
        fb.style.color = "#b45309";
        return;
      }
      Estado.modo = "campo";
      salvarEstado();
      renderizarModoAtual();
    };

    // Abas da planilha (Vendas / Tabela de Categorias)
    document.querySelectorAll(".excel-aba").forEach((b) => {
      b.onclick = () => {
        Estado.abaAtiva = b.dataset.aba;
        Estado.celulaSelecionada = b.dataset.aba === "Vendas" ? (ETAPAS.find((e) => e.id === Estado.etapaAtual).celulaInicial || "A1") : "A2";
        ultimaMensagemBalao = null;
        salvarEstado();
        renderizarPlanilhaAtual();
      };
    });

    // Botão Ver Fórmulas (+ atalho Ctrl+`)
    document.getElementById("btn-ver-formulas").onclick = () => {
      Estado.verFormulas = !Estado.verFormulas;
      salvarEstado();
      renderizarPlanilhaAtual();
    };
    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey && e.key === "`") {
        e.preventDefault();
        Estado.verFormulas = !Estado.verFormulas;
        salvarEstado();
        renderizarPlanilhaAtual();
      }
    });

    document.getElementById("campo-busca-blocos").oninput = (e) => {
      termoBusca = e.target.value;
      renderizarBanco();
    };

    document.getElementById("btn-validar-etapa").onclick = validarEtapaAtual;
    document.getElementById("btn-var").onclick = chamarVar;
    document.getElementById("btn-entregar").onclick = entregarExercicio;

    document.getElementById("btn-som").onclick = () => {
      Estado.somLigado = !Estado.somLigado;
      salvarEstado();
      atualizarHUD();
      if (Estado.somLigado) tocarSom("apito");
    };

    document.getElementById("btn-recomecar").onclick = () => {
      if (confirm("Tem certeza que deseja apagar seu progresso atual e recomeçar do zero?")) {
        localStorage.removeItem(CHAVE_ESTADO);
        window.location.reload();
      }
    };

    document.getElementById("btn-copiar-aula").onclick = () =>
      copiarTexto(document.getElementById("aula-codigo-pre").textContent, "btn-copiar-aula");

    document.getElementById("btn-copiar-modelo6").onclick = () =>
      copiarTexto('=SE(PROCV(____;____;____;FALSO)>1000;"____";"____")', "btn-copiar-modelo6");

    // Input da Etapa 6
    const inp6 = document.getElementById("etapa6-input");
    inp6.addEventListener("input", () => {
      Estado.formula6 = inp6.value;
      salvarEstado();
      renderizarPlanilhaAtual();
    });

    // Modal Ver Modelo
    document.getElementById("btn-ver-modelo").onclick = () => {
      document.getElementById("modal-modelo").classList.remove("oculto");
    };
    document.querySelectorAll(".modelo-aba").forEach((b) => {
      b.onclick = () => {
        document.querySelectorAll(".modelo-aba").forEach((x) => x.classList.remove("ativa"));
        b.classList.add("ativa");
        document.getElementById("img-modelo-atual").src = `modelo/${b.dataset.modelo}.png`;
      };
    });

    document.querySelectorAll("[data-fecha-modal]").forEach((b) => {
      b.onclick = () => document.getElementById(b.dataset.fechaModal).classList.add("oculto");
    });
  }

  function copiarTexto(texto, btnId) {
    const btn = document.getElementById(btnId);
    const done = () => {
      const orig = btn.textContent;
      btn.textContent = "✅ Copiado!";
      setTimeout(() => { btn.textContent = orig; }, 1400);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(done).catch(done);
    } else {
      done();
    }
  }
})();
