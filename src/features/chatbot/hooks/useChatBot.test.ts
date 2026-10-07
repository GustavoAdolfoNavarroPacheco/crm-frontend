import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

const servicio = vi.hoisted(() => ({
  getChats: vi.fn(),
  getChatMessages: vi.fn(),
  toggleAi: vi.fn(),
  sendManualMessage: vi.fn(),
}));
vi.mock('@/services/chatbotService', () => ({ chatbotService: servicio }));
vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useChatBot } from './useChatBot';

const chat = (sessionId: string, extra: Record<string, unknown> = {}) => ({ sessionId, clientName: `Cliente ${sessionId}`, lastMessage: 'hola', ai_enabled: true, ...extra });

/** Deja correr las promesas pendientes sin avanzar el reloj simulado. */
const vaciar = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
const avanzar = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  Object.values(servicio).forEach((m) => m.mockReset());
  servicio.getChats.mockResolvedValue([chat('a'), chat('b')]);
  servicio.getChatMessages.mockResolvedValue([]);
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useChatBot — carga y sondeo', () => {
  it('al montar carga las conversaciones y queda «online»', async () => {
    const { result } = renderHook(() => useChatBot());
    expect(result.current.isLoadingChats).toBe(true);
    await vaciar();
    expect(result.current.chats.map((c) => c.sessionId)).toEqual(['a', 'b']);
    expect(result.current.isLoadingChats).toBe(false);
    expect(result.current.apiStatus).toBe('online');
  });

  it('sondea la lista de conversaciones cada 8 s, sin reiniciar el temporizador aunque el chat seleccionado se actualice', async () => {
    const { result } = renderHook(() => useChatBot());
    await vaciar();
    await act(async () => { result.current.handleSelectChat(chat('a') as never); });
    servicio.getChats.mockClear();

    // Cada sondeo devuelve un objeto NUEVO para el chat seleccionado (cambia la referencia): el intervalo no debe reiniciarse.
    servicio.getChats.mockImplementation(async () => [chat('a', { lastMessage: String(Math.random()) }), chat('b')]);
    await avanzar(7999);
    expect(servicio.getChats).toHaveBeenCalledTimes(0);
    await avanzar(1);
    expect(servicio.getChats).toHaveBeenCalledTimes(1);
    await avanzar(8000);
    expect(servicio.getChats).toHaveBeenCalledTimes(2);
    await avanzar(8000);
    expect(servicio.getChats).toHaveBeenCalledTimes(3);
  });

  it('elegir un chat entre dos sondeos no reinicia el temporizador de la lista (sigue tocando a los 8 s)', async () => {
    const { result } = renderHook(() => useChatBot());
    await vaciar();
    servicio.getChats.mockClear();
    await avanzar(5000);
    await act(async () => { result.current.handleSelectChat(chat('a') as never); });
    await avanzar(2999);
    expect(servicio.getChats).toHaveBeenCalledTimes(0);
    await avanzar(1);
    expect(servicio.getChats).toHaveBeenCalledTimes(1); // t = 8000, no 13000
  });

  it('mantiene fresco el chat seleccionado con los datos del sondeo', async () => {
    const { result } = renderHook(() => useChatBot());
    await vaciar();
    await act(async () => { result.current.handleSelectChat(chat('a') as never); });
    servicio.getChats.mockResolvedValue([chat('a', { lastMessage: 'mensaje nuevo' }), chat('b')]);
    await avanzar(8000);
    expect(result.current.selectedChat?.lastMessage).toBe('mensaje nuevo');
  });

  it('sin chat seleccionado no consulta mensajes; con uno, lo hace al elegirlo y cada 4 s', async () => {
    const { result } = renderHook(() => useChatBot());
    await vaciar();
    await avanzar(12000);
    expect(servicio.getChatMessages).not.toHaveBeenCalled();

    await act(async () => { result.current.handleSelectChat(chat('a') as never); });
    servicio.getChatMessages.mockClear();
    await avanzar(4000);
    expect(servicio.getChatMessages).toHaveBeenCalledTimes(1);
    expect(servicio.getChatMessages).toHaveBeenLastCalledWith('a');
    await avanzar(4000);
    expect(servicio.getChatMessages).toHaveBeenCalledTimes(2);
  });

  it('al cambiar de chat deja de consultar el anterior y consulta el nuevo', async () => {
    const { result } = renderHook(() => useChatBot());
    await vaciar();
    await act(async () => { result.current.handleSelectChat(chat('a') as never); });
    await act(async () => { result.current.handleSelectChat(chat('b') as never); });
    servicio.getChatMessages.mockClear();
    await avanzar(4000);
    const consultados = servicio.getChatMessages.mock.calls.map((c) => c[0]);
    expect(consultados.length).toBeGreaterThan(0);
    expect(new Set(consultados)).toEqual(new Set(['b']));
  });

  it('al desmontar se detienen los sondeos', async () => {
    const { result, unmount } = renderHook(() => useChatBot());
    await vaciar();
    await act(async () => { result.current.handleSelectChat(chat('a') as never); });
    unmount();
    servicio.getChats.mockClear();
    servicio.getChatMessages.mockClear();
    await avanzar(30000);
    expect(servicio.getChats).not.toHaveBeenCalled();
    expect(servicio.getChatMessages).not.toHaveBeenCalled();
  });
});

describe('useChatBot — conexión', () => {
  it('sin conexión no consulta y marca «offline»; al volver la red recarga conversaciones y mensajes del chat abierto', async () => {
    const { result } = renderHook(() => useChatBot());
    await vaciar();
    await act(async () => { result.current.handleSelectChat(chat('a') as never); });

    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    servicio.getChats.mockClear();
    await avanzar(8000);
    expect(servicio.getChats).not.toHaveBeenCalled();
    expect(result.current.apiStatus).toBe('offline');

    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    servicio.getChatMessages.mockClear();
    await act(async () => { window.dispatchEvent(new Event('online')); });
    await vaciar();
    expect(servicio.getChats).toHaveBeenCalledTimes(1);
    expect(servicio.getChatMessages).toHaveBeenCalledWith('a');
    expect(result.current.apiStatus).toBe('online');
  });

  it('si el servidor falla marca «offline» y sigue intentando en el siguiente sondeo', async () => {
    servicio.getChats.mockRejectedValue(new Error('caído'));
    const { result } = renderHook(() => useChatBot());
    await vaciar();
    expect(result.current.apiStatus).toBe('offline');
    servicio.getChats.mockResolvedValue([chat('a')]);
    await avanzar(8000);
    expect(result.current.apiStatus).toBe('online');
    expect(result.current.chats).toHaveLength(1);
  });
});
