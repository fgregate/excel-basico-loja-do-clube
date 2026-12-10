/* =====================================================================
   DADOS DA LOJA + MISSÕES
   ===================================================================== */
(function (global) {
  "use strict";

  const CONFIG = {
    urlApi: "COLE_AQUI_A_URL_DO_APPS_SCRIPT",
    turmas: [
      { valor: "TURMA-A", rotulo: "Turma A" },
      { valor: "TURMA-B", rotulo: "Turma B" }
    ],
    professor: "Felipe Augusto Stevanim Gregate",
    disciplina: "Excel Básico",
    chave: "ecp_excel_v2"
  };

  const PRODUTOS = [
    ["P01", "Camisa Oficial 2026", 4, 249.9],
    ["P02", "Boné do Clube", 10, 59.9],
    ["P03", "Cachecol", 6, 39.9],
    ["P04", "Bola Oficial", 3, 129.9],
    ["P05", "Caneca", 12, 34.9],
    ["P06", "Agasalho", 2, 299.9],
    ["P07", "Chaveiro", 25, 14.9],
    ["P08", "Mochila", 3, 179.9],
    ["P09", "Squeeze", 15, 24.9],
    ["P10", "Bandeira", 5, 49.9]
  ];

  // Tabela de categorias (de propósito fora de ordem: o PROCV procura sozinho)
  const CATEGORIAS = [
    ["P04", "Equipamento", 0.08],
    ["P01", "Vestuário", 0.10],
    ["P09", "Casa", 0.05],
    ["P02", "Vestuário", 0.10],
    ["P07", "Acessório", 0.05],
    ["P10", "Acessório", 0.05],
    ["P05", "Casa", 0.05],
    ["P08", "Equipamento", 0.08],
    ["P03", "Acessório", 0.05],
    ["P06", "Vestuário", 0.10]
  ];

  const META = 500;
  const META_BONUS = 4500;

  /* Conteúdo fixo das células (o aluno não pode alterar) */
  function celulasIniciais() {
    const c = {
      A1: "Código", B1: "Produto", C1: "Qtd", D1: "Preço Unit.", E1: "Total", F1: "Meta ≥ 500", G1: "Categoria", H1: "Comissão",
      J1: "Código", K1: "Categoria", L1: "% Comis.",
      B12: "TOTAL DO MÊS", B13: "Bônus do vendedor?",
      J13: "Meta da loja:", K13: "4500"
    };
    PRODUTOS.forEach((p, i) => {
      const r = i + 2;
      c["A" + r] = p[0]; c["B" + r] = p[1]; c["C" + r] = String(p[2]); c["D" + r] = String(p[3]).replace(".", ",");
    });
    CATEGORIAS.forEach((p, i) => {
      const r = i + 2;
      c["J" + r] = p[0]; c["K" + r] = p[1]; c["L" + r] = (p[2] * 100) + "%";
    });
    return c;
  }

  /* Respostas esperadas (calculadas, nunca mostradas ao aluno) */
  function esperado() {
    const cat = {}; CATEGORIAS.forEach((c) => (cat[c[0]] = c));
    const linhas = PRODUTOS.map((p) => {
      const total = Math.round(p[2] * p[3] * 100) / 100;
      return { cod: p[0], total, meta: total >= META ? "Bateu" : "Não bateu", categoria: cat[p[0]][1], comissao: Math.round(total * cat[p[0]][2] * 100) / 100 };
    });
    const soma = Math.round(linhas.reduce((s, l) => s + l.total, 0) * 100) / 100;
    return { linhas, soma, bonus: soma >= META_BONUS ? "Bônus liberado" : "Sem bônus" };
  }

  /* --------------------------- MISSÕES ---------------------------
     Podem ser feitas em QUALQUER ordem. A correção olha o RESULTADO
     da célula + se a fórmula usa a função pedida.                    */
  const MISSOES = [
    {
      id: "m1", blocos: ["=", "C{r}", "*", "D{r}", "x", "+", "B{r}"], pronta: "=C{r}*D{r}", icone: "✖️", titulo: "Total de cada produto", funcao: "Multiplicação", pontos: 20,
      celulas: "E2:E11", alvo: "E2",
      pedido: "Na coluna <b>E (Total)</b>, calcule <b>Qtd × Preço</b> de cada produto.",
      aula: [
        "Toda fórmula começa com <code>=</code>. Depois do <code>=</code> você usa <b>referências</b> (o endereço da célula, como <code>C2</code>) em vez de digitar o número.",
        "Para multiplicar, o Excel usa o asterisco <code>*</code> (o <code>x</code> não funciona!).",
        "<b>Truque de craque:</b> faça a fórmula só na primeira linha e depois <b>arraste o quadradinho verde</b> no canto da célula para baixo. O Excel ajusta sozinho: <code>C2</code> vira <code>C3</code>, <code>C4</code>…"
      ],
      exemplo: "=C2*D2",
      dicas: [
        "O Total é a <b>quantidade</b> (coluna C) vezes o <b>preço</b> (coluna D).",
        "Clique em <b>E2</b>, digite <code>=</code>, clique em <b>C2</b>, digite <code>*</code>, clique em <b>D2</b> e aperte <b>Enter</b>.",
        "Em E2 a fórmula é <code>=C2*D2</code>. Depois, arraste o quadradinho verde de E2 até E11 (ou dê dois cliques nele)."
      ],
      usa: null
    },
    {
      id: "m2", blocos: ["=SOMA(", "E2:E11", ")", "E2:E12", "C2:C11", "=E2+E3"], pronta: "=SOMA(E2:E11)", icone: "➕", titulo: "Total do mês", funcao: "SOMA", pontos: 15,
      celulas: "E12", alvo: "E12",
      pedido: "Em <b>E12</b>, some todos os totais da coluna E com a função <b>SOMA</b>.",
      aula: [
        "<code>=SOMA(intervalo)</code> soma várias células de uma vez.",
        "Um <b>intervalo</b> é escrito com dois-pontos: <code>E2:E11</code> quer dizer “de E2 até E11”.",
        "Dá para fazer <code>=E2+E3+E4+…</code>, mas é longo e fácil de errar. Com SOMA é uma linha só!"
      ],
      exemplo: "=SOMA(C2:C11)  → soma todas as quantidades",
      dicas: [
        "Você quer somar a coluna E, da linha 2 até a 11.",
        "Digite <code>=SOMA(</code>, depois <b>arraste o mouse de E2 até E11</b> e feche com <code>)</code>.",
        "A fórmula é <code>=SOMA(E2:E11)</code>. Cuidado: não inclua E12 (a própria célula)!"
      ],
      usa: /\b(SOMA|SUM)\s*\(/i
    },
    {
      id: "m3", blocos: ["=SE(", "E{r}>=500", "E{r}=>500", ";", "\"Bateu\"", "\"Não bateu\"", "Bateu", ")"], pronta: "=SE(E{r}>=500;\"Bateu\";\"Não bateu\")", icone: "🎯", titulo: "Bateu a meta?", funcao: "SE", pontos: 20,
      celulas: "F2:F11", alvo: "F2",
      pedido: "Na coluna <b>F</b>, escreva <b>\"Bateu\"</b> se o Total for <b>500 ou mais</b>; senão, <b>\"Não bateu\"</b>.",
      aula: [
        "O <code>SE</code> é o juiz da planilha: ele faz uma pergunta e escolhe a resposta.",
        "<code>=SE(teste ; se_verdadeiro ; se_falso)</code> — as partes são separadas por <b>ponto e vírgula</b>.",
        "Comparações: <code>&gt;=</code> (maior ou igual), <code>&gt;</code>, <code>&lt;</code>, <code>&lt;=</code>, <code>=</code>. <b>Texto vai sempre entre aspas</b>: <code>\"Bateu\"</code>."
      ],
      exemplo: "=SE(C2>=10;\"Muito\";\"Pouco\")",
      dicas: [
        "A pergunta é: o Total (coluna E) é maior ou igual a 500?",
        "Em F2: <code>=SE(E2&gt;=500 ; \"…\" ; \"…\")</code>. Complete com os dois textos entre aspas.",
        "A fórmula é <code>=SE(E2&gt;=500;\"Bateu\";\"Não bateu\")</code>. Depois arraste até F11."
      ],
      usa: /\b(SE|IF)\s*\(/i
    },
    {
      id: "m4", blocos: ["=PROCV(", "A{r}", "B{r}", ";", "$J$2:$L$11", "J2:L11", "2", "3", "FALSO", "VERDADEIRO", ")"], pronta: "=PROCV(A{r};$J$2:$L$11;2;FALSO)", icone: "🔎", titulo: "Qual a categoria?", funcao: "PROCV", pontos: 20,
      celulas: "G2:G11", alvo: "G2",
      pedido: "Na coluna <b>G</b>, busque a <b>Categoria</b> de cada produto na tabela verde (J:L) usando <b>PROCV</b>.",
      aula: [
        "O <code>PROCV</code> é o olheiro: procura um valor na <b>1ª coluna</b> de uma tabela e traz o que está na coluna que você pedir.",
        "<code>=PROCV(o_que_procurar ; tabela ; nº_da_coluna ; FALSO)</code>. O <code>FALSO</code> quer dizer “ache exatamente igual”.",
        "<b>Atenção ao copiar:</b> trave a tabela com <code>$</code> (<code>$J$2:$L$11</code>), senão ela “desce” junto quando você arrasta e o PROCV não acha mais nada (<code>#N/D</code>). Dica: aperte <b>F4</b> depois de selecionar a tabela."
      ],
      exemplo: "=PROCV(\"P04\";$J$2:$L$11;3;FALSO) → 8%",
      dicas: [
        "Procure pelo <b>código</b> do produto (coluna A). A tabela é J2:L11 e a categoria está na <b>2ª coluna</b> dela.",
        "Em G2: <code>=PROCV(A2 ; $J$2:$L$11 ; 2 ; FALSO)</code> — os <code>$</code> travam a tabela.",
        "Fórmula pronta: <code>=PROCV(A2;$J$2:$L$11;2;FALSO)</code>. Depois arraste até G11."
      ],
      usa: /\b(PROCV|VLOOKUP)\s*\(/i
    },
    {
      id: "m5", blocos: ["=E{r}*", "PROCV(", "A{r}", ";", "$J$2:$L$11", "2", "3", "FALSO", ")"], pronta: "=E{r}*PROCV(A{r};$J$2:$L$11;3;FALSO)", icone: "💰", titulo: "Comissão do vendedor", funcao: "PROCV + ×", pontos: 15,
      celulas: "H2:H11", alvo: "H2",
      pedido: "Na coluna <b>H</b>, calcule a comissão: <b>Total × % de comissão</b> (busque o % com PROCV na 3ª coluna da tabela).",
      aula: [
        "Dá para usar uma função <b>dentro</b> de uma conta! O PROCV devolve um número (o %), e você multiplica pelo Total.",
        "Mesma ideia da missão da categoria, mas agora a coluna é a <b>3</b>.",
        "Lembre de travar a tabela com <code>$</code> para poder arrastar."
      ],
      exemplo: "=D2*PROCV(A2;$J$2:$L$11;3;FALSO) → preço × %",
      dicas: [
        "Comissão = Total (E2) vezes o % que está na 3ª coluna da tabela J:L.",
        "Em H2: <code>=E2*PROCV(A2;$J$2:$L$11; ? ;FALSO)</code> — qual o número da coluna do %?",
        "Fórmula pronta: <code>=E2*PROCV(A2;$J$2:$L$11;3;FALSO)</code>. Arraste até H11."
      ],
      usa: /\b(PROCV|VLOOKUP)\s*\(/i
    },
    {
      id: "m6", blocos: ["=SE(", "E12>=4500", "E12=>4500", ";", "\"Bônus liberado\"", "\"Sem bônus\"", ")"], pronta: "=SE(E12>=4500;\"Bônus liberado\";\"Sem bônus\")", icone: "🏆", titulo: "Bônus do vendedor", funcao: "SE + SOMA", pontos: 10,
      celulas: "E13", alvo: "E13",
      pedido: "Em <b>E13</b>: se o Total do mês (E12) for <b>4500 ou mais</b>, escreva <b>\"Bônus liberado\"</b>; senão, <b>\"Sem bônus\"</b>.",
      aula: [
        "Juntando tudo: o SE pode olhar para o resultado de outra fórmula (o total do mês em E12).",
        "Se E12 ainda estiver vazia, faça primeiro a missão <b>Total do mês</b> — ou faça esta e veja o resultado mudar depois!"
      ],
      exemplo: "=SE(E12>=K13;\"…\";\"…\")",
      dicas: [
        "A pergunta é sobre a célula E12: ela é maior ou igual a 4500?",
        "<code>=SE(E12&gt;=4500 ; \"Bônus liberado\" ; \"…\")</code>",
        "Fórmula pronta: <code>=SE(E12&gt;=4500;\"Bônus liberado\";\"Sem bônus\")</code>"
      ],
      usa: /\b(SE|IF)\s*\(/i
    }
  ];

  const API = { CONFIG, PRODUTOS, CATEGORIAS, META, META_BONUS, celulasIniciais, esperado, MISSOES };
  if (typeof module !== "undefined") module.exports = API; else global.Dados = API;
})(typeof window !== "undefined" ? window : globalThis);
