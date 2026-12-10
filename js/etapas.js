/* ==========================================================================
   LOJA DO CLUBE (ECP) — DADOS, BLOCOS, AULAS, CÉLULAS E ETAPAS
   (Este arquivo NÃO contém o gabarito. As respostas ficam em hash no
    gabarito.dat.js, gerado pelo professor em ferramentas/gerar-gabarito.js.)
   Funciona no navegador (variáveis globais) e no Node (module.exports).
   ========================================================================== */

/* -------------------------------- HASH -------------------------------- */
function dsHash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}
function dsIdBloco(texto) { return "b" + dsHash(texto); }
const SAL = "ecp26|";

/* -------------------------------- UNIFORMES DO VENDEDOR -------------------------------- */
const UNIFORMES = {
  verde:    { nome: "Verde Planilha",  c1: "#1d6f42", c2: "#4ade80", badge: "#14532d" },
  azul:     { nome: "Azul Celular",    c1: "#0284c7", c2: "#38bdf8", badge: "#0c4a6e" },
  vermelho: { nome: "Vermelho Golaço", c1: "#dc2626", c2: "#fb923c", badge: "#7f1d1d" },
  preto:    { nome: "Preto Clássico",  c1: "#1e293b", c2: "#ffd60a", badge: "#0f172a" },
  amarelo:  { nome: "Amarelo Ouro",    c1: "#ca8a04", c2: "#fde047", badge: "#713f12" }
};

/* -------------------------------- DADOS DA PLANILHA -------------------------------- */
const PRODUTOS_VENDAS = [
  ["P01", "Camisa Oficial 2026", 5,  249.90],
  ["P02", "Boné do Clube",       10, 59.90],
  ["P03", "Cachecol",            6,  39.90],
  ["P04", "Bola Oficial",        3,  129.90],
  ["P05", "Caneca",              12, 34.90],
  ["P06", "Agasalho",            4,  299.90],
  ["P07", "Chaveiro",            25, 14.90],
  ["P08", "Mochila",             3,  179.90],
  ["P09", "Squeeze",             15, 24.90],
  ["P10", "Bandeira",            5,  49.90]
];

// Ordenada por Categoria (propositalmente diferente de P01..P10 para que
// copiar PROCV sem $ quebre de verdade nas linhas seguintes com #N/D!)
const TABELA_CATEGORIAS = [
  ["P03", "Acessório",   0.05],
  ["P07", "Acessório",   0.05],
  ["P10", "Acessório",   0.05],
  ["P05", "Casa",        0.06],
  ["P09", "Casa",        0.06],
  ["P04", "Equipamento", 0.08],
  ["P08", "Equipamento", 0.08],
  ["P01", "Vestuário",   0.10],
  ["P02", "Vestuário",   0.10],
  ["P06", "Vestuário",   0.10]
];

function criarPlanilhaBase() {
  const vendas = {
    A1: "Código", B1: "Produto", C1: "Qtd", D1: "Preço Unit.",
    E1: "Total", F1: "Meta (≥ R$ 500)", G1: "Categoria",
    H1: "Bônus (5%)", I1: "Comissão",
    K1: "Busca (Código)", L1: "Produto campeão?",
    K2: "P01",
    B12: "TOTAL DO MÊS"
  };
  PRODUTOS_VENDAS.forEach((p, idx) => {
    const l = idx + 2;
    vendas["A" + l] = p[0];
    vendas["B" + l] = p[1];
    vendas["C" + l] = p[2];
    vendas["D" + l] = p[3];
  });

  const categorias = {
    A1: "Código", B1: "Categoria", C1: "Comissão"
  };
  TABELA_CATEGORIAS.forEach((c, idx) => {
    const l = idx + 2;
    categorias["A" + l] = c[0];
    categorias["B" + l] = c[1];
    categorias["C" + l] = c[2];
  });

  return {
    "Vendas": vendas,
    "Tabela de Categorias": categorias
  };
}

const FORMATOS_COLUNAS = {
  "Vendas": { D: "moeda", E: "moeda", H: "moeda", I: "percent" },
  "Tabela de Categorias": { C: "percent" }
};

/* -------------------------------- CATEGORIAS & BANCO DE BLOCOS -------------------------------- */
const CATEGORIAS = [
  { id: "simbolos",  nome: "Símbolos & Operadores" },
  { id: "refs",      nome: "Células & Intervalos" },
  { id: "funcoes",   nome: "Funções" },
  { id: "condicoes", nome: "Testes & Textos" },
  { id: "tabelas",   nome: "Tabelas & PROCV" }
];

// Corretos e distratores MISTURADOS (exibidos em ordem alfabética). Por etapa.
const BANCO = {
  1: {
    refs: ["B5", "5B", "C2:C11", "C2-C11", "C1:C11", "E12", "E13"],
    simbolos: ["=", "+", "#"]
  },
  2: {
    simbolos: ["=", "+", "*", "x"],
    refs: ["C2", "D2", "C3", "B2", "D1"],
    funcoes: ["=C7*D7", "=C2*D2", "=C7xD7", "=B7*D7"]
  },
  3: {
    funcoes: ["SOMA", "SOMAR", "SUM", "TOTAL"],
    refs: ["E2:E11", "E2:E12", "E1:E11", "E2;E11", "C2:C11"]
  },
  4: {
    condicoes: [
      "E2>=500", "E2>500", "E2=>500", "E2>=R$500",
      '"Bateu a meta"', '"Abaixo da meta"', "Bateu a meta",
      "E2*5%", "E2*5", "0", '"0"'
    ]
  },
  5: {
    refs: ["A2", "B2"],
    tabelas: [
      "'Tabela de Categorias'!$A$2:$C$11",
      "'Tabela de Categorias'!A2:C11",
      "1", "2", "3",
      "FALSO", "VERDADEIRO", '"FALSO"'
    ]
  },
  6: {}
};

// Constroi lista única de blocos
const BLOCOS = [];
const BLOCO_POR_ID = {};
const _vistos = new Set();
Object.keys(BANCO).forEach((etKey) => {
  const etNum = Number(etKey);
  Object.keys(BANCO[etKey]).forEach((catId) => {
    BANCO[etKey][catId].forEach((texto) => {
      const id = dsIdBloco(texto);
      const chave = etNum + "|" + id;
      if (!_vistos.has(chave)) {
        _vistos.add(chave);
        BLOCOS.push({ id, texto, categoria: catId, etapa: etNum });
      }
      if (!BLOCO_POR_ID[id]) {
        BLOCO_POR_ID[id] = { id, texto, categoria: catId };
      }
    });
  });
});

/* -------------------------------- CÉLULAS COM FÓRMULA DE LACUNAS -------------------------------- */
/**
 * Cada célula de exercício define partes:
 * - { t: "texto fixo" }
 * - { s: "id_do_slot", dica: "placeholder", grupo?: "id_grupo" }
 */
const CELULAS_EXERCICIO = {
  "E2": {
    aba: "Vendas", etapa: 2, alcaAte: 11,
    partes: [
      { s: "e2_eq", dica: "=" },
      { s: "e2_c1", dica: "célula 1", grupo: "g_e2_mult" },
      { s: "e2_op", dica: "operador" },
      { s: "e2_c2", dica: "célula 2", grupo: "g_e2_mult" }
    ]
  },
  "E12": {
    aba: "Vendas", etapa: 3, alcaAte: null,
    partes: [
      { t: "=" },
      { s: "e3_fn", dica: "função" },
      { t: "(" },
      { s: "e3_int", dica: "intervalo" },
      { t: ")" }
    ]
  },
  "F2": {
    aba: "Vendas", etapa: 4, alcaAte: 11,
    partes: [
      { t: "=SE(" },
      { s: "e4_teste", dica: "teste lógico" },
      { t: ";" },
      { s: "e4_verd", dica: "se verdadeiro" },
      { t: ";" },
      { s: "e4_falso", dica: "se falso" },
      { t: ")" }
    ]
  },
  "H2": {
    aba: "Vendas", etapa: 4, alcaAte: 11, alcaOpcional: true,
    partes: [
      { t: "=SE(" },
      { s: "e4_h_teste", dica: "teste lógico" },
      { t: ";" },
      { s: "e4_h_verd", dica: "bônus 5%" },
      { t: ";" },
      { s: "e4_h_falso", dica: "senão" },
      { t: ")" }
    ]
  },
  "G2": {
    aba: "Vendas", etapa: 5, alcaAte: 11,
    partes: [
      { t: "=PROCV(" },
      { s: "e5_val", dica: "valor procurado" },
      { t: ";" },
      { s: "e5_tab", dica: "matriz da tabela" },
      { t: ";" },
      { s: "e5_col", dica: "nº coluna" },
      { t: ";" },
      { s: "e5_exato", dica: "exato?" },
      { t: ")" }
    ]
  },
  "I2": {
    aba: "Vendas", etapa: 5, alcaAte: 11, alcaOpcional: true,
    partes: [
      { t: "=PROCV(" },
      { s: "e5_i_val", dica: "valor procurado" },
      { t: ";" },
      { s: "e5_i_tab", dica: "matriz da tabela" },
      { t: ";" },
      { s: "e5_i_col", dica: "nº coluna" },
      { t: ";" },
      { s: "e5_i_exato", dica: "exato?" },
      { t: ")" }
    ]
  }
};

/* -------------------------------- PERGUNTAS DE ARRASTAR (FORA DA FÓRMULA) -------------------------------- */
const PERGUNTAS_ARRASTAR = {
  1: [
    { id: "e1_q1", texto: "Qual é a referência da célula que contém 'Bola Oficial'?", dica: "ex: A1" },
    { id: "e1_q2", texto: "Qual intervalo reúne TODAS as quantidades vendidas (sem o cabeçalho)?", dica: "ex: A2:A11" },
    { id: "e1_q3", texto: "Com qual símbolo TODA fórmula do Excel precisa começar?", dica: "símbolo" },
    { id: "e1_q4", texto: "Qual é a célula onde vai ficar o TOTAL DO MÊS?", dica: "célula" }
  ],
  2: [
    { id: "e2_fix", texto: "Fixação: depois de arrastar E2 até E11 com a alça, qual fórmula ficou em E7?", dica: "fórmula em E7" }
  ]
};

/* -------------------------------- DEFINIÇÃO DAS 6 ETAPAS -------------------------------- */
const ETAPAS = [
  {
    id: 1, rotulo: "1", pontos: 10, tempoMin: 7, bonus: false,
    titulo: "Apito inicial: conhecendo a planilha",
    enunciado: "Antes de fazer contas, domine o endereço de cada célula da Loja do Clube. Clique nas células da planilha para conferir e arraste os blocos certos para as 4 perguntas abaixo.",
    celulaInicial: "B5",
    passos: [
      "Clique na célula com 'Bola Oficial' e veja a Caixa de Nome no canto superior esquerdo.",
      "Observe a coluna C (Qtd): onde começam e terminam os números?",
      "Arraste os blocos do Banco de Blocos para responder às 4 perguntas.",
      "Clique em 'Validar Etapa' para pontuar!"
    ],
    dicas: [
      "Referência sempre começa pela LETRA da coluna e depois o NÚMERO da linha (ex.: B5, nunca 5B).",
      "Intervalo usa dois-pontos (:) entre a primeira e a última célula: C2:C11.",
      "Sem o sinal de igual (=), o Excel acha que você digitou um texto comum."
    ],
    slots: [
      { id: "e1_q1", tipo: "pergunta" },
      { id: "e1_q2", tipo: "pergunta" },
      { id: "e1_q3", tipo: "pergunta" },
      { id: "e1_q4", tipo: "pergunta" }
    ],
    requerAlca: []
  },
  {
    id: 2, rotulo: "2", pontos: 20, tempoMin: 12, bonus: false,
    titulo: "Multiplicação: o Total de cada produto",
    enunciado: "Calcule o Total vendido de cada produto multiplicando Qtd (coluna C) pelo Preço Unitário (coluna D). Monte a fórmula em E2, arraste com a alça até E11 e responda à pergunta de fixação.",
    celulaInicial: "E2",
    passos: [
      "Selecione a célula E2 (ela já está destacada com borda amarela).",
      "Monte na Barra de Fórmulas: = C2 * D2 arrastando os blocos.",
      "Quando E2 mostrar R$ 1.249,50, clique em '⬇️ Arrastar até a linha 11' para preencher E3:E11.",
      "Responda à pergunta de fixação sobre a célula E7 e clique em 'Validar Etapa'."
    ],
    dicas: [
      "No Excel, multiplicar é asterisco (*). A letra 'x' gera o erro #NOME?.",
      "Use as referências (C2 e D2), não os números soltos — assim a alça atualiza cada linha!",
      "Você precisa usar a alça de preenchimento até E11 para ganhar 100% da etapa."
    ],
    slots: [
      { id: "e2_eq", tipo: "celula", celula: "E2" },
      { id: "e2_c1", tipo: "celula", celula: "E2", grupo: "g_e2_mult" },
      { id: "e2_op", tipo: "celula", celula: "E2" },
      { id: "e2_c2", tipo: "celula", celula: "E2", grupo: "g_e2_mult" },
      { id: "e2_fix", tipo: "pergunta" }
    ],
    requerAlca: ["E2"]
  },
  {
    id: 3, rotulo: "3", pontos: 20, tempoMin: 10, bonus: false,
    titulo: "SOMA: o total do mês",
    enunciado: "A diretoria do ECP quer saber o faturamento total do mês na célula E12. Use a função SOMA com o intervalo correto de totais.",
    celulaInicial: "E12",
    passos: [
      "Clique na célula E12 (ao lado de TOTAL DO MÊS).",
      "Escolha o nome correto da função no Excel em português.",
      "Escolha o intervalo que inclui todos os totais de produtos (de E2 até E11).",
      "Confira se E12 exibe R$ 5.631,20 e clique em 'Validar Etapa'."
    ],
    dicas: [
      "No Excel em português é SOMA (nem SOMAR, nem SUM, nem TOTAL).",
      "Cuidado com E2:E12! Incluir E12 dentro da própria soma cria uma referência circular (#CIRC!).",
      "Dois-pontos (E2:E11) significa 'de E2 até E11'. Ponto e vírgula (E2;E11) soma só duas células!"
    ],
    slots: [
      { id: "e3_fn", tipo: "celula", celula: "E12" },
      { id: "e3_int", tipo: "celula", celula: "E12" }
    ],
    requerAlca: []
  },
  {
    id: 4, rotulo: "4", pontos: 25, tempoMin: 15, bonus: false,
    titulo: "Função SE: bateu a meta?",
    enunciado: "Produtos que faturaram R$ 500 ou mais bateram a meta! Preencha F2 com a função SE, copie até F11 com a alça e faça também o SE numérico de bônus (5%) na célula H2.",
    celulaInicial: "F2",
    passos: [
      "Em F2, monte =SE(E2>=500; \"Bateu a meta\"; \"Abaixo da meta\").",
      "Use a alça '⬇️ Arrastar até a linha 11' para preencher F3:F11.",
      "Clique em H2 (Bônus 5%) e monte =SE(E2>=500; E2*5%; 0). Se quiser, arraste H2 até H11 também!",
      "Clique em 'Validar Etapa' para conferir."
    ],
    dicas: [
      "A meta é 'R$ 500 ou mais', portanto use >= (maior ou igual). Não existe => no Excel.",
      "Textos dentro de fórmulas SEMPRE vão entre aspas duplas: \"Bateu a meta\". Sem aspas dá #NOME?.",
      "Em H2, o resultado é número: E2*5% se verdadeiro e 0 (sem aspas) se falso."
    ],
    slots: [
      { id: "e4_teste", tipo: "celula", celula: "F2" },
      { id: "e4_verd", tipo: "celula", celula: "F2" },
      { id: "e4_falso", tipo: "celula", celula: "F2" },
      { id: "e4_h_teste", tipo: "celula", celula: "H2" },
      { id: "e4_h_verd", tipo: "celula", celula: "H2" },
      { id: "e4_h_falso", tipo: "celula", celula: "H2" }
    ],
    requerAlca: ["F2"]
  },
  {
    id: 5, rotulo: "5", pontos: 25, tempoMin: 16, bonus: false,
    titulo: "PROCV: o olheiro que procura na tabela",
    enunciado: "Traga a Categoria (coluna G) e a Comissão (coluna I) buscando o Código do produto na aba 'Tabela de Categorias'. Não esqueça de travar a tabela com $ antes de arrastar!",
    celulaInicial: "G2",
    passos: [
      "Dê uma olhada na aba 'Tabela de Categorias' no rodapé da planilha para ver as colunas 1, 2 e 3.",
      "Volte para 'Vendas', clique em G2 e monte o PROCV buscando A2 na tabela travada com $, trazendo a coluna 2 com FALSO.",
      "Use a alça '⬇️ Arrastar até a linha 11' em G2. Se esqueceu o $, veja o que acontece com G8:G11!",
      "Clique em I2 (Comissão) e monte o PROCV trazendo a coluna 3. Valide a etapa!"
    ],
    dicas: [
      "O valor procurado (A2) precisa estar na 1ª coluna da tabela auxiliar (Código).",
      "Trave a tabela com $ ($A$2:$C$11) para ela não 'descer' quando você arrastar a fórmula.",
      "Use FALSO (sem aspas!) no 4º argumento para busca exata."
    ],
    slots: [
      { id: "e5_val", tipo: "celula", celula: "G2" },
      { id: "e5_tab", tipo: "celula", celula: "G2" },
      { id: "e5_col", tipo: "celula", celula: "G2" },
      { id: "e5_exato", tipo: "celula", celula: "G2" },
      { id: "e5_i_val", tipo: "celula", celula: "I2" },
      { id: "e5_i_tab", tipo: "celula", celula: "I2" },
      { id: "e5_i_col", tipo: "celula", celula: "I2" },
      { id: "e5_i_exato", tipo: "celula", celula: "I2" }
    ],
    requerAlca: ["G2"]
  },
  {
    id: 6, rotulo: "6", pontos: 5, tempoMin: 5, bonus: true, digitada: true,
    titulo: "Disputa de pênaltis (Bônus +5)",
    enunciado: "Desafio final digitado! Na célula L2 ('Produto campeão?'), escreva uma fórmula que usa PROCV para buscar o Total do código escolhido em K2 e SE para escrever \"Campeão!\" se for maior que 1000, senão \"Segue treinando\".",
    celulaInicial: "L2",
    passos: [
      "Copie o modelo abaixo clicando em '📋 Copiar'.",
      "Cole na caixa de fórmula da Etapa 6 e substitua os espaços ____.",
      "Teste trocando o código no menu da célula K2 (P01 deve dar 'Campeão!' e P02 'Segue treinando').",
      "Clique em 'Validar Etapa': o sistema testará 3 códigos automaticamente!"
    ],
    dicas: [
      "O código buscado está em K2. A tabela de vendas é A2:E11 (ou $A$2:$E$11).",
      "Na tabela A2:E11, a coluna Total (E) é a 5ª coluna → número 5.",
      "Atenção às letras maiúsculas e exclamação: \"Campeão!\" e \"Segue treinando\"."
    ],
    slots: [],
    requerAlca: []
  }
];

const SLOTS = [];
const SLOT_POR_ID = {};
ETAPAS.forEach((et) => {
  et.slots.forEach((sl) => {
    SLOTS.push(sl);
    SLOT_POR_ID[sl.id] = sl;
  });
});

/* -------------------------------- PRELEÇÕES (AULAS + LABS + QUIZZES) -------------------------------- */
const AULAS = {
  1: {
    titulo: "Célula, referência, intervalo e o sinal =",
    texto: "<p>Uma planilha é uma grade de <strong>colunas</strong> (letras A, B, C…) e <strong>linhas</strong> (números 1, 2, 3…). Cada quadradinho é uma <strong>célula</strong> e tem um endereço único chamado <strong>referência</strong>: letra primeiro, número depois (ex.: <code>B5</code>).</p><p>Um conjunto retangular de células é um <strong>intervalo</strong>, separado por dois-pontos (<code>E2:E11</code> significa \"de E2 até E11\"). E regra de ouro: <strong>toda fórmula começa com <code>=</code></strong>.</p>",
    codigo: "B5        → célula na coluna B, linha 5\nE2:E11    → intervalo da célula E2 até E11\n=C2*D2    → fórmula (sempre começa com =)",
    rodapeEn: "Excel (EN): igual (=, B5, E2:E11) · Google Planilhas: igual.",
    labs: ["lab_celulas"],
    quiz: {
      pergunta: "O que significa E2:E11 no Excel?",
      opcoes: [
        "Todas as células da coluna E, de E2 até E11",
        "Apenas as duas células E2 e E11",
        "Dividir E2 por E11"
      ],
      correta: 0
    }
  },
  2: {
    titulo: "Multiplicação e a Alça de Preenchimento",
    texto: "<p>Os operadores básicos do Excel são <code>+</code> (soma), <code>-</code> (subtração), <code>*</code> (multiplicação) e <code>/</code> (divisão). Se você usar a letra <code>x</code> para multiplicar, o Excel mostra o erro <code>#NOME?</code> porque não reconhece <code>x</code> como operador.</p><p>Usando referências (<code>=C2*D2</code>), você pode puxar a <strong>alça de preenchimento</strong> (o quadradinho no canto da célula): ao descer uma linha, o Excel ajusta automaticamente para <code>=C3*D3</code>. Isso se chama <strong>referência relativa</strong>.</p>",
    codigo: "=C2*D2   ← em E2 (multiplica Qtd × Preço)\n=C3*D3   ← ao arrastar para E3, a linha anda sozinha!",
    rodapeEn: "Excel (EN): =C2*D2 (igual) · Google Planilhas: =C2*D2 (igual).",
    labs: ["lab_mult"],
    quiz: {
      pergunta: "Se você digitar =C2xD2 no Excel, o que acontece?",
      opcoes: [
        "Funciona normalmente",
        "Dá erro #NOME?, pois multiplicação usa asterisco (*)",
        "Soma os dois valores"
      ],
      correta: 1
    }
  },
  3: {
    titulo: "Função SOMA com intervalo",
    texto: "<p>Para somar 10 produtos, você até poderia escrever <code>=E2+E3+E4+...+E11</code> — funciona, mas é longo e fácil de errar se um item ficar de fora.</p><p>A função <code>SOMA</code> resolve isso em um lance: <code>=SOMA(E2:E11)</code>. Cuidado para não incluir a própria célula do total (<code>E2:E12</code>), pois isso cria uma <strong>referência circular</strong>!</p>",
    codigo: "Jeito longo: =E2+E3+E4+E5+E6+E7+E8+E9+E10+E11\nJeito certo: =SOMA(E2:E11)",
    rodapeEn: "Excel (EN): =SUM(E2:E11) · Google Planilhas (PT-BR): =SOMA(E2:E11) ou =SUM(E2:E11).",
    labs: ["lab_soma"],
    quiz: {
      pergunta: "Qual a diferença entre =SOMA(E2:E11) e =SOMA(E2;E11)?",
      opcoes: [
        "Nenhuma, fazem a mesma conta",
        "Dois-pontos (:) soma todo o intervalo; ponto e vírgula (;) soma só E2 e E11",
        "Ponto e vírgula soma mais rápido"
      ],
      correta: 1
    }
  },
  4: {
    titulo: "Função SE: o juiz da planilha",
    texto: "<p>A função <code>SE</code> toma uma decisão, como um juiz de futebol: <em>\"Se a bola entrou → GOL; senão → segue o jogo\"</em>. Ela tem <strong>3 argumentos</strong> separados por <strong>ponto e vírgula (;)</strong>:</p><p><code>=SE(teste_lógico; valor_se_verdadeiro; valor_se_falso)</code>. Use comparações (<code>&gt;=</code>, <code>&gt;</code>, <code>&lt;</code>, <code>=</code>) e coloque <strong>textos sempre entre aspas</strong> (<code>\"Bateu a meta\"</code>). Números e contas vão sem aspas.</p>",
    codigo: '=SE(E2>=500; "Bateu a meta"; "Abaixo da meta")\n=SE(E2>=500; E2*5%; 0)   ← SE devolvendo número',
    rodapeEn: 'Excel (EN): =IF(E2>=500, "Bateu a meta", "Abaixo da meta") · Google Planilhas: =SE(...) ou =IF(...).',
    labs: ["lab_se"],
    quiz: {
      pergunta: "O que acontece se você escrever Bateu a meta SEM aspas dentro do SE?",
      opcoes: [
        "O Excel coloca aspas sozinho",
        "Dá erro #NOME?, porque textos em fórmulas precisam de aspas",
        "Retorna 0"
      ],
      correta: 1
    }
  },
  5: {
    titulo: "PROCV: o olheiro e o cifrão ($)",
    texto: "<p>O <code>PROCV</code> é um olheiro: ele pega um código (<code>A2</code>), procura <strong>na 1ª coluna</strong> de outra tabela, anda até o número da coluna pedida e traz o valor. São 4 argumentos: <code>=PROCV(valor; tabela; nº_coluna; FALSO)</code>. O <code>FALSO</code> exige correspondência exata.</p><p><strong>Atenção ao copiar!</strong> Se você não travar a tabela com <code>$</code> (<code>$A$2:$C$11</code>), ela \"desce\" junto com a alça e gera <code>#N/D</code> (não disponível) nas últimas linhas!</p>",
    codigo: "=PROCV(A2; 'Tabela de Categorias'!$A$2:$C$11; 2; FALSO)\n       ↑    ↑ tabela travada com $            ↑  ↑ exato\n    código                                 col 2",
    rodapeEn: "Excel (EN): =VLOOKUP(A2, 'Tabela de Categorias'!$A$2:$C$11, 2, FALSE) · Google Planilhas: =PROCV(...) ou =VLOOKUP(...).",
    labs: ["lab_procv"],
    quiz: {
      pergunta: "Por que colocamos $ em $A$2:$C$11 no PROCV?",
      opcoes: [
        "Para formatar como moeda em reais",
        "Para travar a tabela (referência absoluta) e ela não descer ao copiar",
        "Porque o PROCV não funciona sem cifrão nem na primeira linha"
      ],
      correta: 1
    }
  },
  6: {
    titulo: "Disputa de pênaltis: SE + PROCV juntos",
    texto: "<p>No mundo real, combinamos funções colocando uma dentro da outra! Aqui o <code>PROCV</code> busca o Total do produto escolhido em <code>K2</code> dentro de <code>A2:E11</code> (5ª coluna), e o <code>SE</code> decide se esse valor é maior que <code>1000</code>.</p><p>Você vai digitar a fórmula completa usando o modelo de apoio. Vale <strong>+5 pontos de bônus</strong> (nota máxima 100)!</p>",
    codigo: '=SE(PROCV(K2; A2:E11; 5; FALSO)>1000; "Campeão!"; "Segue treinando")',
    rodapeEn: 'Excel (EN): =IF(VLOOKUP(K2,A2:E11,5,FALSE)>1000,"Campeão!","Segue treinando") · Google Planilhas: igual.',
    labs: [],
    quiz: {
      pergunta: "Na tabela A2:E11 (Código, Produto, Qtd, Preço, Total), qual é o número da coluna Total?",
      opcoes: ["3", "4", "5"],
      correta: 2
    }
  }
};

/* -------------------------------- MONTAGEM DE FÓRMULA DE CÉLULA -------------------------------- */
function montarFormulaCelula(celRef, respostas) {
  const def = CELULAS_EXERCICIO[celRef];
  if (!def) return "";
  let preenchidas = 0;
  let totalSlots = 0;
  let formula = "";
  def.partes.forEach((p) => {
    if (p.t !== undefined) {
      formula += p.t;
    } else if (p.s) {
      totalSlots++;
      const bid = respostas[p.s];
      const b = bid ? BLOCO_POR_ID[bid] : null;
      if (b) {
        preenchidas++;
        formula += b.texto;
      }
    }
  });
  return { formula, completa: preenchidas === totalSlots, preenchidas, totalSlots };
}

/* -------------------------------- CORREÇÃO (HASH) -------------------------------- */
function hashSlot(chave, blocoId) { return dsHash(SAL + chave + "|" + blocoId); }

function avaliarSlots(etapaId, respostas, GAB) {
  const et = ETAPAS.find((e) => e.id === etapaId);
  const porSlot = {};
  let acertos = 0;
  const grupos = {};
  et.slots.forEach((sl) => {
    if (sl.grupo) (grupos[sl.grupo] = grupos[sl.grupo] || []).push(sl);
    else {
      const bid = respostas[sl.id];
      const ok = !!bid && (GAB.s[sl.id] || []).indexOf(hashSlot(sl.id, bid)) !== -1;
      porSlot[sl.id] = ok;
      if (ok) acertos++;
    }
  });
  Object.keys(grupos).forEach((g) => {
    const pool = (GAB.g[g] || []).map((alts) => alts.slice());
    grupos[g].forEach((sl) => {
      const bid = respostas[sl.id];
      let ok = false;
      if (bid) {
        const h = hashSlot(g, bid);
        const idx = pool.findIndex((alts) => alts.indexOf(h) !== -1);
        if (idx !== -1) { ok = true; pool.splice(idx, 1); }
      }
      porSlot[sl.id] = ok;
      if (ok) acertos++;
    });
  });
  return { porSlot, acertos, total: et.slots.length };
}

/* -------------------------------- GERADOR DE GABARITO (hash) -------------------------------- */
function gerarGabaritoDat(fonte) {
  const erros = [];
  const out = { s: {}, g: {} };
  const respostas = (fonte && fonte.slots) || {};
  SLOTS.forEach((sl) => {
    const lista = respostas[sl.id];
    if (!Array.isArray(lista) || !lista.length) { erros.push("Slot sem resposta no gabarito: " + sl.id); return; }
    const hs = [];
    lista.forEach((t) => {
      const bid = dsIdBloco(t);
      if (!BLOCO_POR_ID[bid]) { erros.push(`Resposta de ${sl.id} não existe no banco de blocos: ${t}`); return; }
      hs.push(hashSlot(sl.grupo || sl.id, bid));
    });
    if (sl.grupo) (out.g[sl.grupo] = out.g[sl.grupo] || []).push(hs);
    else out.s[sl.id] = hs;
  });
  Object.keys(respostas).forEach((k) => { if (!SLOT_POR_ID[k]) erros.push("Chave do gabarito sem slot: " + k); });
  const dat = "/* gerado automaticamente - não editar */\nconst GAB=" + JSON.stringify(out) + ";\nif (typeof module !== 'undefined') module.exports = GAB;\n";
  return { dat, erros, gab: out };
}

if (typeof module !== "undefined") {
  module.exports = {
    dsHash, dsIdBloco, SAL, UNIFORMES, PRODUTOS_VENDAS, TABELA_CATEGORIAS,
    criarPlanilhaBase, FORMATOS_COLUNAS, CATEGORIAS, BANCO, BLOCOS, BLOCO_POR_ID,
    CELULAS_EXERCICIO, PERGUNTAS_ARRASTAR, ETAPAS, SLOTS, SLOT_POR_ID, AULAS,
    montarFormulaCelula, avaliarSlots, hashSlot, gerarGabaritoDat
  };
}
