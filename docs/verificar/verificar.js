// Conferência local da trilha: o arquivo nunca sai do navegador. Motor: verificar-trilha.wasm (Rust).
"use strict";
(() => {
  const saida = document.getElementById("resultado");
  const rotulo = ["Íntegra", "Quebrada", "Não foi possível verificar"];
  const motor = WebAssembly.instantiateStreaming(fetch("verificar-trilha.wasm"), {}).then((r) => r.instance.exports);

  const chamar = (w, fn, texto) => {
    const b = new TextEncoder().encode(texto);
    const p = w.alocar(b.length);
    new Uint8Array(w.memory.buffer, p, b.length).set(b);
    const c = w[fn](p, b.length);
    return [c, new TextDecoder().decode(new Uint8Array(w.memory.buffer, w.saida_ptr(), w.saida_tam()))];
  };
  const hex = (buf) => Array.from(new Uint8Array(buf), (x) => x.toString(16).padStart(2, "0")).join("");

  // Evidências só são conferidas se a cadeia estiver íntegra; o SHA-256 é calculado aqui, nada é enviado.
  async function verificar(texto, evidencias = []) {
    const w = await motor;
    let titulo, [c, msg] = chamar(w, "verificar", texto + "\0" + document.getElementById("ancora").value.trim());
    if (c === 0 && evidencias.length) {
      const reg = new Map(chamar(w, "arquivos", texto)[1].split("\n").filter(Boolean).map((l) => l.split(" ")));
      const linhas = await Promise.all(evidencias.map(async (f) => {
        const n = reg.get(hex(await crypto.subtle.digest("SHA-256", await f.arrayBuffer())));
        return n ? `CONFERE  ${f.name} (evento nº ${n})` : `NÃO CONSTA  ${f.name}`;
      }));
      const faltam = linhas.filter((l) => l.startsWith("NÃO")).length;
      if (faltam) [c, titulo] = [1, "Trilha íntegra, mas há evidência que não consta"];
      msg += `\n\nEvidências: ${evidencias.length - faltam} de ${evidencias.length} constam na trilha.\n${linhas.join("\n")}`;
    }
    saida.dataset.codigo = String(c);
    saida.textContent = `${titulo ?? rotulo[c] ?? "Erro"}\n${msg}`;
  }

  // Mostra que está conferindo, trava os botões e leva a tela até o resultado.
  const botoes = document.querySelectorAll("#form button");
  async function conferir(tarefa) {
    delete saida.dataset.codigo;
    saida.textContent = "Verificando…";
    for (const b of botoes) b.disabled = true;
    try { await tarefa(); } catch { falhar(); }
    for (const b of botoes) b.disabled = false;
    saida.scrollIntoView({ block: "nearest" });
  }
  document.getElementById("form").addEventListener("input", () => { delete saida.dataset.codigo; saida.textContent = ""; });

  const falhar = () => { saida.dataset.codigo = "2"; saida.textContent = "Não foi possível carregar o verificador neste navegador."; };

  document.getElementById("form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = document.getElementById("arquivo").files[0];
    if (!f) return;
    if (f.size > 200 * 1024 * 1024) { saida.dataset.codigo = "2"; saida.textContent = "Arquivo grande demais para o navegador; use o programa."; return; }
    const anexos = [...document.getElementById("evidencias").files];
    if (anexos.some((x) => x.size > 200 * 1024 * 1024)) { saida.dataset.codigo = "2"; saida.textContent = "Evidência grande demais para o navegador; use o programa."; return; }
    conferir(async () => verificar(await f.text(), anexos));
  });
  for (const b of document.querySelectorAll("[data-exemplo]")) {
    b.addEventListener("click", () => conferir(async () => {
      const ev = b.dataset.evidencia ? [new File([await (await fetch(b.dataset.evidencia)).blob()], b.dataset.evidencia)] : [];
      await verificar(await (await fetch(b.dataset.exemplo)).text(), ev);
    }));
  }
})();
