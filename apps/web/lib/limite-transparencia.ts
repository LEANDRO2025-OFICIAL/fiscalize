const JANELA_MS = 60_000;
const LIMITE = 120;
const LIMITE_IPS = 5000;

// Janela fixa em memória por instância, como no login.
export function criarLimitePortal() {
  const clientes = new Map<string, number>();
  let ate = 0;

  return (ip: string | null, agora = Date.now()): number => {
    if (agora >= ate) {
      clientes.clear();
      ate = agora + JANELA_MS;
    }
    const chave = ip ?? "";
    const total = clientes.get(chave) ?? 0;
    if (total >= LIMITE || (total === 0 && clientes.size >= LIMITE_IPS)) {
      return Math.ceil((ate - agora) / 1000);
    }
    clientes.set(chave, total + 1);
    return 0;
  };
}
