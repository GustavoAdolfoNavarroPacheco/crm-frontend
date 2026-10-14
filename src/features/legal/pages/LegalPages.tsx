import type { ReactNode } from 'react';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { ThemeToggle } from '@/components/layout/ThemeToggle';

/** Correo al que llegan las solicitudes de privacidad y de eliminación de datos. Es el mismo que
 * se publica en /privacy y /data-deletion (Meta exige que ambas páginas sean públicas). */
const CORREO_PRIVACIDAD = 'juridica@campuslands.com';
const ULTIMA_ACTUALIZACION = '29 de septiembre de 2026';

function LayoutLegal({ icono, titulo, children }: { icono: ReactNode; titulo: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <main className="mx-auto max-w-3xl px-5 py-12 md:py-16">
        <div className="mb-8 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary shadow-xs">{icono}</span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">CRM Campuslands</p>
            <h1 className="text-2xl font-semibold text-foreground">{titulo}</h1>
          </div>
        </div>
        <div className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-6 text-sm leading-relaxed text-foreground shadow-lg shadow-primary/5 md:p-8">
          {children}
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">Última actualización: {ULTIMA_ACTUALIZACION}</p>
      </main>
    </div>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-base font-semibold text-foreground">{titulo}</h2>
      <div className="flex flex-col gap-2 text-muted-foreground">{children}</div>
    </section>
  );
}

/** Política de privacidad pública (URL exigida por Meta para la App de WhatsApp). */
export function PrivacyPage() {
  return (
    <LayoutLegal icono={<ShieldCheck className="h-5 w-5" />} titulo="Política de privacidad">
      <Seccion titulo="Quiénes somos">
        <p>
          Campuslands opera este CRM interno para gestionar sus áreas de trabajo, entre ellas Tech Leap (empleabilidad).
          Esta política explica qué datos trata el asistente de Tech Leap que funciona por WhatsApp y por la web del CRM.
        </p>
      </Seccion>
      <Seccion titulo="Quién puede usarlo">
        <p>
          El asistente es de uso exclusivo del equipo de Campuslands. Solo responde a personas con acceso al área Tech Leap y
          a números de celular que cada persona registró previamente, por sí misma, en su cuenta del CRM. No está abierto al público.
        </p>
      </Seccion>
      <Seccion titulo="Qué datos tratamos">
        <ul className="list-disc space-y-1 pl-5">
          <li>Número de WhatsApp y correo corporativo de la persona que escribe, para verificar que tiene acceso.</li>
          <li>El texto de las preguntas y respuestas de la conversación, para dar continuidad al diálogo.</li>
          <li>Tus preferencias del asistente (cómo quieres que te llame, el tono y el nombre del agente), para personalizar sus respuestas.</li>
          <li>Datos del área Tech Leap que el asistente consulta para responder: empresas, oportunidades, vacantes, candidatos, postulaciones, vinculaciones y tareas.</li>
        </ul>
      </Seccion>
      <Seccion titulo="Para qué los usamos">
        <p>
          Únicamente para responder consultas del equipo sobre su trabajo en Tech Leap. No vendemos datos ni los usamos para publicidad.
          El asistente solo consulta información registrada en el CRM y no modifica ningún dato.
        </p>
      </Seccion>
      <Seccion titulo="Con quién los compartimos">
        <p>
          Para generar cada respuesta, el texto de la pregunta y los datos consultados se envían a un proveedor de inteligencia artificial
          (DeepSeek). Los mensajes viajan por la plataforma de WhatsApp de Meta y se almacenan en Google Firebase, donde opera el CRM.
          No compartimos datos con otros terceros salvo obligación legal.
        </p>
      </Seccion>
      <Seccion titulo="Conservación y seguridad">
        <p>
          Las conversaciones se guardan mientras la persona conserve acceso al CRM o hasta que solicite su eliminación. El acceso a los datos está
          restringido por rol, y los valores comerciales solo se muestran a las funciones autorizadas.
        </p>
      </Seccion>
      <Seccion titulo="Tus derechos">
        <p>
          Puedes conocer, actualizar o pedir la eliminación de tus datos personales. Consulta cómo hacerlo en{' '}
          <a href="/data-deletion" className="font-medium text-primary underline-offset-4 hover:underline">Eliminación de datos</a>{' '}
          o escribe a <a href={`mailto:${CORREO_PRIVACIDAD}`} className="font-medium text-primary underline-offset-4 hover:underline">{CORREO_PRIVACIDAD}</a>.
        </p>
      </Seccion>
    </LayoutLegal>
  );
}

/** Instrucciones públicas de eliminación de datos (URL exigida por Meta). */
export function DataDeletionPage() {
  return (
    <LayoutLegal icono={<Trash2 className="h-5 w-5" />} titulo="Eliminación de datos">
      <Seccion titulo="Cómo solicitar la eliminación">
        <p>Si quieres que eliminemos las conversaciones y datos asociados a tu número de WhatsApp o a tu cuenta del CRM:</p>
        <ol className="list-decimal space-y-1 pl-5">
          <li>
            Escribe a <a href={`mailto:${CORREO_PRIVACIDAD}?subject=Eliminaci%C3%B3n%20de%20datos%20-%20Asistente%20Tech%20Leap`} className="font-medium text-primary underline-offset-4 hover:underline">{CORREO_PRIVACIDAD}</a> con el asunto «Eliminación de datos – Asistente Tech Leap».
          </li>
          <li>Indica el número de WhatsApp (con indicativo de país) y el correo corporativo con el que usas el CRM.</li>
          <li>Confirmaremos la recepción y verificaremos tu identidad antes de borrar nada.</li>
        </ol>
      </Seccion>
      <Seccion titulo="Qué se elimina">
        <p>
          El historial de mensajes del asistente asociado a tu número o correo, y el celular y las preferencias (cómo quieres que te llame, tono y nombre del agente) que registraste en tu cuenta del CRM.
          Los registros de negocio del CRM (empresas, oportunidades, candidatos, etc.) no dependen de la conversación y se rigen por su propia política de conservación.
        </p>
      </Seccion>
      <Seccion titulo="Plazo">
        <p>Atendemos las solicitudes en un máximo de 15 días hábiles y te avisamos por correo cuando esté completada.</p>
      </Seccion>
    </LayoutLegal>
  );
}
