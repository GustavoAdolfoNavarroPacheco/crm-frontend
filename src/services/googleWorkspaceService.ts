// Llamadas reales (REST, sin SDK) a Google Calendar/Gmail/Drive usando el accessToken que
// entrega AuthContext.connectGoogleWorkspace() — a diferencia de la integración de Outlook en
// IA Academy (microsoftGraphService.ts), esta SÍ llama a las APIs reales de Google.
// Ver §7 de la especificación de Tech Leap.

export class GoogleAuthExpiredError extends Error {}

async function googleApiFetch(url: string, accessToken: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init?.headers || {}),
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (res.status === 401) {
    throw new GoogleAuthExpiredError('El acceso a Google expiró o fue revocado.');
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Error de Google (${res.status}): ${body || res.statusText}`);
  }
  return res;
}

export interface EventoCalendarInput {
  titulo: string;
  descripcion?: string;
  inicioISO: string;
  finISO: string;
  invitados?: string[];
}

export async function crearEventoCalendar(accessToken: string, evento: EventoCalendarInput): Promise<{ id: string; htmlLink: string }> {
  const res = await googleApiFetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all',
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        summary: evento.titulo,
        description: evento.descripcion || undefined,
        start: { dateTime: evento.inicioISO },
        end: { dateTime: evento.finISO },
        attendees: (evento.invitados || []).map((email) => ({ email })),
      }),
    },
  );
  const data = await res.json();
  return { id: data.id, htmlLink: data.htmlLink };
}

function toBase64Url(str: string): string {
  const base64 = btoa(unescape(encodeURIComponent(str)));
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export interface CorreoGmailInput {
  destinatario: string;
  asunto: string;
  mensaje: string;
}

export async function enviarCorreoGmail(accessToken: string, correo: CorreoGmailInput): Promise<void> {
  const asuntoCodificado = `=?UTF-8?B?${btoa(unescape(encodeURIComponent(correo.asunto)))}?=`;
  const raw = [
    `To: ${correo.destinatario}`,
    `Subject: ${asuntoCodificado}`,
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    correo.mensaje,
  ].join('\r\n');

  await googleApiFetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw: toBase64Url(raw) }),
    },
  );
}

export async function subirArchivoDrive(
  accessToken: string,
  file: File,
  opciones?: { nombre?: string; descripcion?: string },
): Promise<{ id: string; webViewLink: string }> {
  const metadata = {
    name: opciones?.nombre || file.name,
    description: opciones?.descripcion || undefined,
  };
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', file);

  const res = await googleApiFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',
    accessToken,
    { method: 'POST', body: form },
  );
  const data = await res.json();
  return { id: data.id, webViewLink: data.webViewLink };
}
