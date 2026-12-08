const RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function paraUtc(iso: string): number {
  const m = RE.exec(iso);
  if (!m) throw new RangeError(`Data ISO inválida: ${iso}`);
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(y, mo - 1, d);
  const x = new Date(t);
  if (x.getUTCFullYear() !== y || x.getUTCMonth() !== mo - 1 || x.getUTCDate() !== d) {
    throw new RangeError(`Data ISO inválida: ${iso}`);
  }
  return t;
}

export function deUtc(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}

const DIA = 86_400_000;

export function somarDias(iso: string, n: number): string {
  return deUtc(paraUtc(iso) + n * DIA);
}

export function diferencaDias(deIso: string, ateIso: string): number {
  return Math.round((paraUtc(ateIso) - paraUtc(deIso)) / DIA);
}

export function somarDiasUteis(iso: string, n: number, feriados: readonly string[] = []): string {
  const fer = new Set(feriados);
  let t = paraUtc(iso);
  let restante = n;
  while (restante > 0) {
    t += DIA;
    const dow = new Date(t).getUTCDay();
    if (dow !== 0 && dow !== 6 && !fer.has(deUtc(t))) restante--;
  }
  return deUtc(t);
}
