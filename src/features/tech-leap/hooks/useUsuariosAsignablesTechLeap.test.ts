import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

const { datos } = vi.hoisted(() => ({
  // Referencia estable: el hook memoriza por `allowedUsers`.
  datos: {
    allowedUsers: [
      { id: 'u1', email: 'tl@x.co', nombre: 'Tech Leap', roles: ['tech-leap'] },
      { id: 'u2', email: 'dev@x.co', nombre: 'Dev', roles: ['dev'] },
      { id: 'u3', email: 'ceo@x.co', nombre: 'CEO', roles: ['ceo'] },
      { id: 'u4', email: 'coord@x.co', nombre: 'Coordinación', roles: ['coordinador-operaciones'] },
      { id: 'u5', email: 'ia@x.co', nombre: 'IA Academy', roles: ['ia-academy'] },
      { id: 'u6', email: 'hub@x.co', nombre: 'Hubux', roles: ['hubux'] },
      { id: 'u7', email: 'mix@x.co', nombre: 'Mixto', roles: ['ia-academy', 'tech-leap'] },
    ],
  },
}));
vi.mock('@/contexts/DataContext', () => ({ useData: () => datos }));

import { useUsuariosAsignablesTechLeap } from './useUsuariosAsignablesTechLeap';

describe('useUsuariosAsignablesTechLeap', () => {
  it('incluye a quien tiene el rol tech-leap o un acceso total, y excluye a las demás áreas', () => {
    const { result } = renderHook(() => useUsuariosAsignablesTechLeap());
    expect(result.current.map((u) => u.id)).toEqual(['u1', 'u2', 'u3', 'u4', 'u7']);
  });

  it('devuelve la misma lista (memoizada) mientras no cambian los usuarios', () => {
    const { result, rerender } = renderHook(() => useUsuariosAsignablesTechLeap());
    const primera = result.current;
    rerender();
    expect(result.current).toBe(primera);
  });
});
