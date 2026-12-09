import { cloneElement, useId, type ReactElement } from "react";

export const campoControle = "mt-1 block w-full rounded-lg border border-borda-forte bg-white px-3 py-2 text-sm font-normal focus:border-primario focus:outline-none focus:ring-2 focus:ring-primario/25";
export const linkControle = "font-semibold text-primario hover:underline";

export function CampoControle({ rotulo, amplo, dica, children }: {
  rotulo: string;
  amplo?: boolean;
  dica?: string | undefined;
  children: ReactElement<{ id?: string; "aria-describedby"?: string }>;
}) {
  const id = useId();
  const idDica = `${id}-dica`;
  return (
    <div className={amplo ? "sm:col-span-2" : undefined}>
      <label htmlFor={id} className="block text-sm font-medium">{rotulo}</label>
      {cloneElement(children, dica ? { id, "aria-describedby": idDica } : { id })}
      {dica && <p id={idDica} className="mt-1 text-xs text-texto-suave">{dica}</p>}
    </div>
  );
}
