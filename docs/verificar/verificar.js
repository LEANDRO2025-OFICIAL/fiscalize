// Conferência local da trilha: o arquivo nunca sai do navegador. Motor: verificar-trilha.wasm (Rust).
"use strict";
(() => {
  const saida = document.getElementById("resultado");
  const rotulo = ["Íntegra", "Quebrada", "Não foi possível verificar"];
  const motor = WebAssembly.instantiateStreaming(fetch("verificar-trilha.wasm"), {}).then((r) => r.instance.exports);

  async function verificar(texto) {
    const w = await motor;
    const b = new TextEncoder().encode(texto + "\0" + document.getElementById("ancora").value.trim());
    const p = w.alocar(b.length);
    new Uint8Array(w.memory.buffer, p, b.length).set(b);
    const c = w.verificar(p, b.length);
    const msg = new TextDecoder().decode(new Uint8Array(w.memory.buffer, w.saida_ptr(), w.saida_tam()));
    saida.dataset.codigo = String(c);
    saida.textContent = `${rotulo[c] ?? "Erro"}\n${msg}`;
  }

  const falhar = () => { saida.dataset.codigo = "2"; saida.textContent = "Não foi possível carregar o verificador neste navegador."; };

  document.getElementById("form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = document.getElementById("arquivo").files[0];
    if (!f) return;
    if (f.size > 200 * 1024 * 1024) { saida.dataset.codigo = "2"; saida.textContent = "Arquivo grande demais para o navegador; use o programa."; return; }
    verificar(await f.text()).catch(falhar);
  });
  for (const b of document.querySelectorAll("[data-exemplo]")) {
    b.addEventListener("click", () => fetch(b.dataset.exemplo).then((r) => r.text()).then(verificar).catch(falhar));
  }
})();
