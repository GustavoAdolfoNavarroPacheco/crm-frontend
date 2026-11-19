import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { GuiaRoles } from './GuiaRoles';
import GuiaTechLeapPage from '@/features/tech-leap/pages/GuiaTechLeapPage';
import GuiaRedCampusPage from '@/features/red-campus/pages/GuiaRedCampusPage';
import GuiaIaAcademyPage from '@/features/ia-academy/pages/GuiaIaAcademyPage';
import GuiaHubuxPage from '@/features/hubux/pages/GuiaHubuxPage';

// jsdom no trae IntersectionObserver (el navegador sí): la guía lo usa para marcar el apartado visible.
beforeAll(() => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } });
});

const dibujar = (pagina: JSX.Element) => render(<MemoryRouter><TooltipProvider>{pagina}</TooltipProvider></MemoryRouter>);

describe('GuiaRoles', () => {
  it('muestra una tarjeta por función con lo que puede y lo que no puede hacer, y la nota', () => {
    render(
      <GuiaRoles
        config={{
          titulo: 'Quién puede qué',
          descripcion: 'x',
          roles: [
            { nombre: 'Comercial', resumen: 'Lleva la relación.', puede: ['Editar oportunidades.'], noPuede: ['Eliminar.'] },
            { nombre: 'Lectura', resumen: 'Solo mira.', puede: ['Consultar.'] },
          ],
          nota: 'Nota general.',
        }}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Comercial' })).toBeInTheDocument();
    expect(within(screen.getByLabelText('Lo que puede hacer: Comercial')).getByText('Editar oportunidades.')).toBeInTheDocument();
    expect(within(screen.getByLabelText('Lo que no puede hacer: Comercial')).getByText('Eliminar.')).toBeInTheDocument();
    // Una función sin restricciones que contar no dibuja la lista de «no puede».
    expect(screen.queryByLabelText('Lo que no puede hacer: Lectura')).toBeNull();
    expect(screen.getByText('Nota general.')).toBeInTheDocument();
  });
});

describe('Guías de las áreas', () => {
  it('Tech Leap: cuatro estados de tarea, candidatos desactivables, comercial responsable de Empresas y funciones con sus permisos', () => {
    dibujar(<GuiaTechLeapPage />);
    expect(screen.getAllByText(/Cuatro estados: Pendiente, En progreso, Pausada y Completada/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Ver desactivados/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Todas \| Mías/).length).toBeGreaterThan(0);
    expect(screen.getByText(/asignar un comercial responsable a cada empresa/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Quién puede qué' })).toBeInTheDocument();
    for (const funcion of ['Líderes', 'Comercial', 'Operativo', 'Administrativa/Jurídica', 'Financiera', 'Sin función asignada']) {
      expect(screen.getByRole('heading', { name: funcion })).toBeInTheDocument();
    }
    // Ya no dice que es un interruptor: ahora es un conmutador de vista.
    expect(screen.queryByText(/interruptor/)).toBeNull();
  });

  it('Red Campus: documentos y finanzas ya existen, lo que viene es otra cosa, y las cinco funciones tienen su tarjeta', () => {
    dibujar(<GuiaRedCampusPage />);
    expect(screen.getAllByText('Documentos').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Documentos con versiones y aprobación llegan en las siguientes fases/)).toBeNull();
    expect(screen.getByText(/Generar los documentos desde plantillas del área/)).toBeInTheDocument();
    for (const funcion of ['Líder', 'Gestor de proyectos', 'Dirección Financiera', 'Dirección Académica', 'Junta Directiva']) {
      expect(screen.getByRole('heading', { name: funcion })).toBeInTheDocument();
    }
  });

  it('IA Academy: incluye asistencia y encuesta por QR, certificados, masterclass y el apartado Permisos', () => {
    dibujar(<GuiaIaAcademyPage />);
    expect(screen.getAllByText(/código QR para registrar la asistencia/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/certificados se generan desde la formación/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/masterclass de la semana/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Permisos').length).toBeGreaterThan(0);
  });

  it('Hubux: el Dashboard avisa también de los cierres por facturar', () => {
    dibujar(<GuiaHubuxPage />);
    expect(screen.getAllByText(/cierres por facturar/).length).toBeGreaterThan(0);
  });
});
