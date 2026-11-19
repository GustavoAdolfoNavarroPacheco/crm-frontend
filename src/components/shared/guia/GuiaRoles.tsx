import { Check, Minus } from 'lucide-react';
import { GuiaRevelar } from './GuiaBase';
import type { GuiaRoles as GuiaRolesConfig } from './guiaTypes';

/**
 * «Quién puede qué»: una tarjeta por función del área con lo que puede hacer y, si ayuda a no confundirse, lo que no. Es solo lectura y sale de las mismas
 * reglas de permisos que usa la aplicación (cada guía las cita en su `config`), así que no hay un tercer lugar donde se desactualice por separado.
 */
export function GuiaRoles({ config }: { config: GuiaRolesConfig }) {
  return (
    <div className="flex flex-col gap-4">
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {config.roles.map((rol, i) => (
          <li key={rol.nombre}>
            <GuiaRevelar retraso={i * 60} className="h-full">
              <article className="flex h-full flex-col gap-4 rounded-2xl border border-border/70 bg-card/60 p-5 transition-colors duration-300 hover:border-primary/40">
                <header>
                  <h3 className="text-base font-bold tracking-tight text-foreground">{rol.nombre}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{rol.resumen}</p>
                </header>
                <ul className="flex flex-col gap-2" aria-label={`Lo que puede hacer: ${rol.nombre}`}>
                  {rol.puede.map((texto) => (
                    <li key={texto} className="flex items-start gap-2 text-sm leading-relaxed text-foreground">
                      <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                      <span>{texto}</span>
                    </li>
                  ))}
                </ul>
                {rol.noPuede && rol.noPuede.length > 0 && (
                  <ul className="mt-auto flex flex-col gap-2 border-t border-border/70 pt-3" aria-label={`Lo que no puede hacer: ${rol.nombre}`}>
                    {rol.noPuede.map((texto) => (
                      <li key={texto} className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
                        <Minus className="mt-1 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{texto}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            </GuiaRevelar>
          </li>
        ))}
      </ul>
      {config.nota && <p className="text-sm leading-relaxed text-muted-foreground">{config.nota}</p>}
    </div>
  );
}
