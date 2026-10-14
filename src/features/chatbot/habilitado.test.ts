import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * El ChatBot de FullService está oculto (`habilitado.ts`). Estas pruebas no dependen de cuál sea el valor ACTUAL del interruptor: lo
 * simulan en los dos sentidos, para asegurar que ocultarlo no deja rastros y que volver a activarlo lo devuelve completo.
 */
const SRC = join(process.cwd(), 'src');

async function cargar(habilitado: boolean) {
  vi.resetModules();
  vi.doMock('@/features/chatbot/habilitado', () => ({ CHATBOT_FULLSERVICE_HABILITADO: habilitado }));
  const navegacion = await import('@/components/layout/navegacionSidebar');
  const documentacion = await import('@/features/documentacion/data/docData');
  return { navegacion, documentacion };
}

afterEach(() => {
  vi.doUnmock('@/features/chatbot/habilitado');
  vi.resetModules();
});

describe('ChatBot de FullService — oculto', () => {
  it('no aparece en la barra lateral, y el resto de FullService sigue igual (más el asistente de IA nuevo, que es otro módulo)', async () => {
    const { navegacion } = await cargar(false);
    const claves = navegacion.fullServiceMainItems.map((i) => i.key);
    expect(claves).not.toContain('chatbot');
    expect(navegacion.fullServiceMainItems.map((i) => i.url)).not.toContain('/fullservice/chatbot');
    expect(claves).toEqual(['dashboard-fullservice', 'proyectos', 'facturacion', 'cartera', 'proyeccion', 'chatbot-fullservice']);
  });

  it('la documentación conserva la parte de Clientes y ya no presenta el ChatBot', async () => {
    const { documentacion } = await cargar(false);
    const seccion = documentacion.docSections.find((s) => s.id === 'clientes');
    expect(seccion, 'la sección se conserva, con un ancla que no nombra al ChatBot').toBeDefined();
    expect(seccion!.title).toBe('Directorio de Clientes');
    expect(seccion!.shortTitle).toBe('Clientes');
    expect(seccion!.subsections.map((s) => s.id)).toEqual(['cli-directorio']);
    // Nada de lo que se muestra lo menciona, tampoco el id (la tarjeta de la sección lo enseña como «ID: #…»).
    expect(JSON.stringify(seccion)).not.toMatch(/chatbot|asistente virtual|asistencia inteligente/i);
    expect(documentacion.docSections.some((s) => s.id === 'clientes-chatbot')).toBe(false);
  });
});

describe('ChatBot de FullService — al volver a habilitarlo', () => {
  it('reaparece en la barra lateral, al final de FullService', async () => {
    const { navegacion } = await cargar(true);
    const ultimo = navegacion.fullServiceMainItems.at(-1)!;
    expect(ultimo).toMatchObject({ key: 'chatbot', title: 'ChatBot', url: '/fullservice/chatbot' });
    // Los 5 de siempre, el asistente de IA nuevo (`chatbot-fullservice`) y, al final, este.
    expect(navegacion.fullServiceMainItems).toHaveLength(7);
  });

  it('reaparece en la documentación, con su subsección', async () => {
    const { documentacion } = await cargar(true);
    const seccion = documentacion.docSections.find((s) => s.id === 'clientes-chatbot')!;
    expect(documentacion.docSections.some((s) => s.id === 'clientes')).toBe(false);
    expect(seccion.title).toBe('Directorio de Clientes y Asistente IA');
    expect(seccion.subsections.map((s) => s.id)).toEqual(['cli-directorio', 'bot-asistente']);
    expect(seccion.subsections.find((s) => s.id === 'bot-asistente')?.mockType).toBe('chatbot');
  });
});

describe('ChatBot de FullService — el código se conserva', () => {
  it('las páginas, componentes, hooks y el servicio siguen en el repositorio', () => {
    for (const ruta of [
      'features/chatbot/pages/ChatBotPage.tsx',
      'features/chatbot/components/ChatWindow.tsx',
      'features/chatbot/components/ChatSidebar.tsx',
      'features/chatbot/components/ChatPlaceholder.tsx',
      'features/chatbot/hooks/useChatBot.ts',
      'services/chatbotService.ts',
    ]) expect(existsSync(join(SRC, ruta)), ruta).toBe(true);
  });

  it('su permiso sigue en la matriz de acceso por rol (la matriz documentada no cambia)', async () => {
    const { MODULE_KEYS } = await import('@/lib/permissions');
    const { MODULOS_DOCUMENTADOS } = await import('@/lib/modulosDocumentados');
    expect(MODULE_KEYS).toContain('chatbot');
    expect(MODULOS_DOCUMENTADOS.chatbot).toEqual({ area: 'FullService', nombre: 'ChatBot' });
  });

  it('la ruta sigue registrada en App.tsx, gobernada por el interruptor: apagada redirige, encendida muestra la página', () => {
    const app = readFileSync(join(SRC, 'App.tsx'), 'utf8');
    expect(app).toContain('CHATBOT_FULLSERVICE_HABILITADO');
    expect(app).toMatch(/path="\/fullservice\/chatbot"[\s\S]{0,400}CHATBOT_FULLSERVICE_HABILITADO[\s\S]{0,200}<ChatBotPage \/>[\s\S]{0,120}<Navigate to="\/fullservice" replace \/>/);
    // La dirección antigua también: apagada va directo al Dashboard, sin pasar por la dirección oculta.
    expect(app).toMatch(/path="\/chatbot"[\s\S]{0,160}CHATBOT_FULLSERVICE_HABILITADO \? "\/fullservice\/chatbot" : "\/fullservice"/);
  });
});
