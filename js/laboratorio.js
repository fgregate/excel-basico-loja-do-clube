/* ==========================================================================
   LOJA DO CLUBE — LABORATÓRIOS INTERATIVOS DA PRELEÇÃO
   ========================================================================== */
(function () {
  "use strict";

  const LABS = {
    lab_celulas: {
      titulo: "🧪 Lab 1: Clique ou arraste na mini-planilha",
      montar(el) {
        const dados = [
          ["", "A", "B", "C", "D", "E"],
          ["1", "Cód", "Produto", "Qtd", "Preço", "Total"],
          ["2", "P01", "Camisa", "5", "249,90", "1.249,50"],
          ["3", "P02", "Boné", "10", "59,90", "599,00"],
          ["4", "P03", "Cachecol", "6", "39,90", "239,40"],
          ["5", "P04", "Bola", "3", "129,90", "389,70"]
        ];
        el.innerHTML = `
          <div class="lab-card">
            <div class="lab-topo">
              <strong>${this.titulo}</strong>
              <span class="lab-caixa-nome" id="lab1-ref">B5</span>
            </div>
            <p class="lab-desc">Clique numa célula ou <strong>arraste</strong> de uma célula até outra para ver o intervalo!</p>
            <table class="lab-grid" id="lab1-grid">
              ${dados.map((row, r) => `
                <tr>${row.map((cell, c) =>
                  r === 0 || c === 0
                    ? `<th>${cell}</th>`
                    : `<td data-r="${r}" data-c="${c}" data-ref="${dados[0][c]}${r}">${cell}</td>`
                ).join("")}</tr>
              `).join("")}
            </table>
          </div>
        `;
        const grid = el.querySelector("#lab1-grid");
        const refOut = el.querySelector("#lab1-ref");
        let arrastando = false, ini = null;

        function pintar(a, b) {
          const r1 = Math.min(a.r, b.r), r2 = Math.max(a.r, b.r);
          const c1 = Math.min(a.c, b.c), c2 = Math.max(a.c, b.c);
          grid.querySelectorAll("td").forEach((td) => {
            const tr = +td.dataset.r, tc = +td.dataset.c;
            td.classList.toggle("sel", tr >= r1 && tr <= r2 && tc >= c1 && tc <= c2);
          });
          const refA = dados[0][c1] + r1;
          const refB = dados[0][c2] + r2;
          refOut.textContent = refA === refB ? refA : `${refA}:${refB}`;
        }

        grid.querySelectorAll("td").forEach((td) => {
          td.addEventListener("mousedown", () => {
            arrastando = true;
            ini = { r: +td.dataset.r, c: +td.dataset.c };
            pintar(ini, ini);
          });
          td.addEventListener("mouseenter", () => {
            if (arrastando && ini) pintar(ini, { r: +td.dataset.r, c: +td.dataset.c });
          });
        });
        const soltar = () => { arrastando = false; };
        window.addEventListener("mouseup", soltar);
        el._cleanup = () => window.removeEventListener("mouseup", soltar);
        pintar({ r: 5, c: 2 }, { r: 5, c: 2 });
      }
    },

    lab_mult: {
      titulo: "🧪 Lab 2: Teste a multiplicação (* vs x)",
      montar(el) {
        el.innerHTML = `
          <div class="lab-card">
            <div class="lab-topo"><strong>${this.titulo}</strong></div>
            <div class="lab-mult-row">
              <span class="lab-fx">=</span>
              <input type="number" id="lab2-a" value="5" min="1" max="99" class="lab-num-in" title="Primeiro número">
              <select id="lab2-op" class="lab-sel-in" title="Operador">
                <option value="*">* (certo)</option>
                <option value="x">x (letra x)</option>
                <option value="+">+ (soma)</option>
              </select>
              <input type="number" id="lab2-b" value="250" min="1" max="999" class="lab-num-in" title="Segundo número">
              <span class="lab-seta">→</span>
              <span class="lab-res" id="lab2-res">1250</span>
            </div>
            <p class="lab-msg" id="lab2-msg">Asterisco (*) multiplica corretamente!</p>
          </div>
        `;
        const a = el.querySelector("#lab2-a");
        const b = el.querySelector("#lab2-b");
        const op = el.querySelector("#lab2-op");
        const res = el.querySelector("#lab2-res");
        const msg = el.querySelector("#lab2-msg");

        function calc() {
          const va = Number(a.value) || 0;
          const vb = Number(b.value) || 0;
          if (op.value === "x") {
            res.textContent = "#NOME?";
            res.className = "lab-res erro";
            msg.textContent = "❌ O Excel não reconhece a letra 'x' como multiplicação!";
          } else if (op.value === "+") {
            res.textContent = String(va + vb);
            res.className = "lab-res";
            msg.textContent = "Soma (+) adiciona os valores em vez de multiplicar.";
          } else {
            res.textContent = String(va * vb);
            res.className = "lab-res ok";
            msg.textContent = "✅ Asterisco (*) multiplica corretamente!";
          }
        }
        [a, b, op].forEach((x) => x.addEventListener("input", calc));
        calc();
      }
    },

    lab_soma: {
      titulo: "🧪 Lab 3: Aumente ou diminua o intervalo da SOMA",
      montar(el) {
        const vals = [1249.5, 599.0, 239.4, 389.7, 418.8, 1199.6];
        el.innerHTML = `
          <div class="lab-card">
            <div class="lab-topo">
              <strong>${this.titulo}</strong>
              <code id="lab3-formula">=SOMA(E2:E4)</code>
            </div>
            <div class="lab-soma-ctrl">
              <label for="lab3-range">Até a linha: <strong id="lab3-lin">4</strong></label>
              <input type="range" id="lab3-range" min="2" max="7" value="4">
            </div>
            <div class="lab-soma-cells" id="lab3-cells"></div>
            <div class="lab-soma-total">Resultado: <strong id="lab3-total"></strong></div>
          </div>
        `;
        const rng = el.querySelector("#lab3-range");
        const linEl = el.querySelector("#lab3-lin");
        const fEl = el.querySelector("#lab3-formula");
        const cellsEl = el.querySelector("#lab3-cells");
        const totEl = el.querySelector("#lab3-total");

        function upd() {
          const ate = Number(rng.value);
          linEl.textContent = String(ate);
          fEl.textContent = `=SOMA(E2:E${ate})`;
          let soma = 0;
          cellsEl.innerHTML = vals.map((v, i) => {
            const lin = i + 2;
            const ativo = lin <= ate;
            if (ativo) soma += v;
            return `<span class="lab-pill ${ativo ? "on" : ""}">E${lin}: R$ ${v.toFixed(2).replace(".", ",")}</span>`;
          }).join("");
          totEl.textContent = "R$ " + soma.toFixed(2).replace(".", ",");
        }
        rng.addEventListener("input", upd);
        upd();
      }
    },

    lab_se: {
      titulo: "🧪 Lab 4: O Juiz da função SE",
      montar(el) {
        el.innerHTML = `
          <div class="lab-card">
            <div class="lab-topo">
              <strong>${this.titulo}</strong>
              <code>=SE(E2>=500; "Bateu a meta"; "Abaixo da meta")</code>
            </div>
            <div class="lab-soma-ctrl">
              <label for="lab4-val">Valor de E2: <strong id="lab4-num">R$ 600</strong></label>
              <input type="range" id="lab4-val" min="100" max="1200" step="50" value="600">
            </div>
            <div class="lab-se-status">
              <span class="lab-se-badge" id="lab4-teste">E2 >= 500 → VERDADEIRO</span>
              <span class="lab-se-out" id="lab4-out">"Bateu a meta"</span>
            </div>
          </div>
        `;
        const rng = el.querySelector("#lab4-val");
        const numEl = el.querySelector("#lab4-num");
        const testeEl = el.querySelector("#lab4-teste");
        const outEl = el.querySelector("#lab4-out");

        function upd() {
          const v = Number(rng.value);
          numEl.textContent = "R$ " + v;
          const ok = v >= 500;
          testeEl.textContent = `${v} >= 500 → ${ok ? "VERDADEIRO" : "FALSO"}`;
          testeEl.className = "lab-se-badge " + (ok ? "ok" : "no");
          outEl.textContent = ok ? '⚽ "Bateu a meta"' : '⏳ "Abaixo da meta"';
        }
        rng.addEventListener("input", upd);
        upd();
      }
    },

    lab_procv: {
      titulo: "🧪 Lab 5: O Olheiro do PROCV (e o perigo de esquecer $)",
      montar(el) {
        const tab = [
          ["P03", "Acessório", "5%"],
          ["P05", "Casa", "6%"],
          ["P04", "Equipamento", "8%"],
          ["P01", "Vestuário", "10%"],
          ["P02", "Vestuário", "10%"]
        ];
        el.innerHTML = `
          <div class="lab-card">
            <div class="lab-topo"><strong>${this.titulo}</strong></div>
            <div class="lab-procv-ctrl">
              <label>Procurar:
                <select id="lab5-cod" class="lab-sel-in">
                  <option value="P01">P01</option>
                  <option value="P02">P02</option>
                  <option value="P03">P03</option>
                  <option value="P04">P04</option>
                  <option value="P05">P05</option>
                </select>
              </label>
              <label>Coluna:
                <select id="lab5-col" class="lab-sel-in">
                  <option value="2">2 (Categoria)</option>
                  <option value="3">3 (Comissão)</option>
                </select>
              </label>
              <button type="button" id="lab5-sem-cifrao" class="btn-lab-mini">⚠️ Simular cópia SEM $</button>
            </div>
            <table class="lab-grid" id="lab5-tab">
              <tr><th>Col 1 (Cód)</th><th>Col 2 (Cat)</th><th>Col 3 (Com)</th></tr>
              ${tab.map((r, i) => `<tr data-cod="${r[0]}" data-idx="${i}"><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("")}
            </table>
            <p class="lab-msg" id="lab5-out"></p>
          </div>
        `;
        const selCod = el.querySelector("#lab5-cod");
        const selCol = el.querySelector("#lab5-col");
        const btnSem = el.querySelector("#lab5-sem-cifrao");
        const out = el.querySelector("#lab5-out");
        let semCifrao = false;

        function upd() {
          const cod = selCod.value;
          const col = Number(selCol.value);
          const linhas = el.querySelectorAll("#lab5-tab tr[data-cod]");
          let achou = null;
          linhas.forEach((tr, idx) => {
            tr.querySelectorAll("td").forEach((td) => td.className = "");
            const fora = semCifrao && idx < 2; // simula tabela descendo 2 linhas
            tr.classList.toggle("fora-range", fora);
            if (!fora && tr.dataset.cod === cod) {
              const tds = tr.querySelectorAll("td");
              tds[0].className = "match-chave";
              tds[col - 1].className = "match-alvo";
              achou = tds[col - 1].textContent;
            }
          });
          if (semCifrao) {
            out.innerHTML = achou
              ? `⚠️ Sem <code>$</code> a tabela desceu! Por sorte <strong>${cod}</strong> ainda estava dentro → <strong>${achou}</strong>. Teste <strong>P03</strong> ou <strong>P05</strong>!`
              : `❌ <strong>#N/D!</strong> Sem <code>$</code>, a tabela desceu e deixou <strong>${cod}</strong> para fora da busca!`;
          } else {
            out.innerHTML = `✅ Olheiro achou <strong>${cod}</strong> na Col 1 → andou até Col ${col} → trouxe <strong>${achou}</strong>!`;
          }
        }
        selCod.addEventListener("change", upd);
        selCol.addEventListener("change", upd);
        btnSem.addEventListener("click", () => {
          semCifrao = !semCifrao;
          btnSem.textContent = semCifrao ? "🔒 Voltar COM $" : "⚠️ Simular cópia SEM $";
          if (semCifrao) selCod.value = "P03";
          upd();
        });
        upd();
      }
    }
  };

  window.Laboratorio = {
    lista: Object.keys(LABS).map((id) => ({ id })),
    montar(id, el) {
      if (LABS[id]) LABS[id].montar(el);
    },
    destruir(container) {
      if (!container) return;
      container.querySelectorAll("*").forEach((node) => {
        if (typeof node._cleanup === "function") node._cleanup();
      });
      container.innerHTML = "";
    }
  };
})();
