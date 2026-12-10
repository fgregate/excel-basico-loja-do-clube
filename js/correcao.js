/* =====================================================================
   CORREÇÃO DAS MISSÕES — olha o resultado + a função usada
   ===================================================================== */
(function (global) {
  "use strict";
  const M = global.Motor || (typeof require !== "undefined" ? require("./engine.js") : null);
  const D = global.Dados || (typeof require !== "undefined" ? require("./dados.js") : null);

  const norm = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[!.\s]+$/g, "").replace(/\s+/g, " ").trim().toLowerCase();
  const quase = (a, b) => typeof a === "number" && Math.abs(a - b) < 0.011;
  const temRef = (raw) => /\$?[A-Za-z]{1,2}\$?[0-9]+/.test(String(raw).replace(/"[^"]*"/g, ""));

  function expandir(intervalo) {
    const [a, b] = intervalo.split(":");
    if (!b) return [a];
    const col = a.replace(/[0-9]/g, ""), r1 = +a.replace(/\D/g, ""), r2 = +b.replace(/\D/g, "");
    const out = []; for (let r = r1; r <= r2; r++) out.push(col + r); return out;
  }

  /* devolve { celula: "ok" | "erro" | "vazio" | "valor" | "sem_funcao" } */
  function checarCelula(missao, addr, sheet, esp) {
    const raw = sheet.getRaw(addr);
    if (!raw) return "vazio";
    if (raw[0] !== "=") return "valor";
    const v = sheet.value(addr);
    if (M.isErr(v)) return "erro";
    if (missao.usa && !missao.usa.test(raw)) return "sem_funcao";
    const i = +addr.replace(/\D/g, "") - 2;
    switch (missao.id) {
      case "m1": return temRef(raw) && quase(v, esp.linhas[i].total) ? "ok" : "errado";
      case "m2": return quase(v, esp.soma) ? "ok" : "errado";
      case "m3": return /E\$?\d/i.test(raw) && norm(v) === norm(esp.linhas[i].meta) ? "ok" : "errado";
      case "m4": return norm(v) === norm(esp.linhas[i].categoria) ? "ok" : "errado";
      case "m5": return quase(v, esp.linhas[i].comissao) ? "ok" : "errado";
      case "m6": return /E\$?12/i.test(raw) && norm(v) === norm(esp.bonus) ? "ok" : "errado";
    }
    return "errado";
  }

  function corrigir(sheet) {
    const esp = D.esperado();
    let total = 0;
    const res = D.MISSOES.map((m) => {
      const cels = expandir(m.celulas);
      const estado = {};
      let ok = 0;
      cels.forEach((c) => { estado[c] = checarCelula(m, c, sheet, esp); if (estado[c] === "ok") ok++; });
      const pts = Math.round((ok / cels.length) * m.pontos * 10) / 10;
      total += pts;
      return { id: m.id, ok, total: cels.length, pontos: pts, completa: ok === cels.length, estado };
    });
    return { missoes: res, nota: Math.round(total * 10) / 10 };
  }

  const API = { corrigir, expandir, norm };
  if (typeof module !== "undefined") module.exports = API; else global.Correcao = API;
})(typeof window !== "undefined" ? window : globalThis);
