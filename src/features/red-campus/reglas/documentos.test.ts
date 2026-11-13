// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  BYTES_MAXIMOS_ARCHIVO, cambioDeEstadoExigeMotivo, ESTADOS_APROBATORIOS_DOCUMENTO, ESTADOS_BLOQUEADOS_DOCUMENTO, ESTADOS_DOCUMENTO_RED_CAMPUS, estadosSiguientesDocumento,
  FUNCION_APROBADORA_POR_TIPO, nombreSeguroDeArchivo, problemaConArchivo, puedeAprobarDocumentoRedCampus, puedeCambiarEstadoDocumentoRedCampus,
  puedeCrearAlgunDocumentoRedCampus, puedeEditarContenidoDocumentoRedCampus, puedeEliminarDocumentoRedCampus, puedeEscribirDocumentoRedCampus, puedeLeerDocumentoRedCampus,
  puedeReabrirDocumentoRedCampus, siguienteVersion, tiposQueCreaDocumentoRedCampus, tiposQueLeeDocumentoRedCampus, TIPOS_DOCUMENTO_RED_CAMPUS,
  type EstadoDocumentoRedCampus, type TipoDocumentoRedCampus,
} from './documentos';

const LIDER = ['red-campus'];
const total = ['dev'];
const cambio = (tipo: TipoDocumentoRedCampus, estadoActual: EstadoDocumentoRedCampus, nuevoEstado: EstadoDocumentoRedCampus) => ({ tipo, estadoActual, nuevoEstado });

describe('documentos de Red Campus: catálogos', () => {
  it('son los seis estados de los documentos de formalización, tres de ellos bloqueados y cuatro aprobatorios', () => {
    expect(ESTADOS_DOCUMENTO_RED_CAMPUS).toEqual(['Borrador', 'En revisión', 'Aprobado', 'Rechazado', 'Pendiente de firma', 'Firmado']);
    expect(ESTADOS_BLOQUEADOS_DOCUMENTO).toEqual(['Aprobado', 'Pendiente de firma', 'Firmado']);
    expect(ESTADOS_APROBATORIOS_DOCUMENTO).toEqual(['Aprobado', 'Rechazado', 'Pendiente de firma', 'Firmado']);
  });

  it('cada tipo tiene quien lo aprueba: lo financiero, Dirección Financiera; lo académico, Dirección Académica; el resto, el Líder', () => {
    expect(Object.keys(FUNCION_APROBADORA_POR_TIPO).sort()).toEqual([...TIPOS_DOCUMENTO_RED_CAMPUS].sort());
    expect(FUNCION_APROBADORA_POR_TIPO.Presupuesto).toBe('Dirección Financiera');
    expect(FUNCION_APROBADORA_POR_TIPO.Propuesta).toBe('Dirección Académica');
    expect(FUNCION_APROBADORA_POR_TIPO.Informe).toBe('Dirección Académica');
    for (const t of ['Convenio', 'Contrato', 'Acta', 'Carta de intención', 'Acuerdo de confidencialidad', 'Otro'] as const) expect(FUNCION_APROBADORA_POR_TIPO[t]).toBe('Líder');
  });
});

describe('documentos de Red Campus: quién lee', () => {
  it('el acceso total y el Líder leen todos los tipos, vean o no el documento', () => {
    for (const t of TIPOS_DOCUMENTO_RED_CAMPUS) {
      expect(puedeLeerDocumentoRedCampus(t, total, undefined, false), `${t} acceso total`).toBe(true);
      expect(puedeLeerDocumentoRedCampus(t, LIDER, 'Líder', false), `${t} Líder`).toBe(true);
    }
    expect(tiposQueLeeDocumentoRedCampus(total, undefined)).toBeNull();
    expect(tiposQueLeeDocumentoRedCampus(LIDER, 'Líder')).toBeNull();
  });

  it('el Gestor lee lo que ve, pero nunca un presupuesto', () => {
    expect(puedeLeerDocumentoRedCampus('Convenio', LIDER, 'Gestor de proyectos', true)).toBe(true);
    expect(puedeLeerDocumentoRedCampus('Convenio', LIDER, 'Gestor de proyectos', false)).toBe(false);
    expect(puedeLeerDocumentoRedCampus('Presupuesto', LIDER, 'Gestor de proyectos', true)).toBe(false);
    expect(tiposQueLeeDocumentoRedCampus(LIDER, 'Gestor de proyectos')).toEqual(TIPOS_DOCUMENTO_RED_CAMPUS.filter((t) => t !== 'Presupuesto'));
  });

  it('cada dirección lee solo los tipos que aprueba', () => {
    expect(tiposQueLeeDocumentoRedCampus(LIDER, 'Dirección Financiera')).toEqual(['Presupuesto']);
    expect(tiposQueLeeDocumentoRedCampus(LIDER, 'Dirección Académica')).toEqual(['Propuesta', 'Informe']);
    expect(puedeLeerDocumentoRedCampus('Presupuesto', LIDER, 'Dirección Financiera', false)).toBe(true);
    expect(puedeLeerDocumentoRedCampus('Convenio', LIDER, 'Dirección Financiera', true)).toBe(false);
    expect(puedeLeerDocumentoRedCampus('Informe', LIDER, 'Dirección Académica', false)).toBe(true);
    expect(puedeLeerDocumentoRedCampus('Presupuesto', LIDER, 'Dirección Académica', false)).toBe(false);
  });

  it('Junta Directiva y quien no tiene función no leen ninguno', () => {
    for (const f of ['Junta Directiva', undefined, null]) {
      expect(tiposQueLeeDocumentoRedCampus(LIDER, f)).toEqual([]);
      for (const t of TIPOS_DOCUMENTO_RED_CAMPUS) expect(puedeLeerDocumentoRedCampus(t, LIDER, f, true)).toBe(false);
    }
  });
});

describe('documentos de Red Campus: quién escribe', () => {
  it('el presupuesto lo escribe Dirección Financiera (y el acceso total); el Líder y el Gestor, no', () => {
    expect(puedeEscribirDocumentoRedCampus('Presupuesto', LIDER, 'Dirección Financiera')).toBe(true);
    expect(puedeEscribirDocumentoRedCampus('Presupuesto', total, undefined)).toBe(true);
    expect(puedeEscribirDocumentoRedCampus('Presupuesto', LIDER, 'Líder')).toBe(false);
    expect(puedeEscribirDocumentoRedCampus('Presupuesto', LIDER, 'Gestor de proyectos')).toBe(false);
  });

  it('el resto de tipos los escriben el Líder y el Gestor; las direcciones y la Junta no', () => {
    for (const t of TIPOS_DOCUMENTO_RED_CAMPUS.filter((x) => x !== 'Presupuesto')) {
      expect(puedeEscribirDocumentoRedCampus(t, LIDER, 'Líder'), t).toBe(true);
      expect(puedeEscribirDocumentoRedCampus(t, LIDER, 'Gestor de proyectos'), t).toBe(true);
      expect(puedeEscribirDocumentoRedCampus(t, LIDER, 'Dirección Financiera'), t).toBe(false);
      expect(puedeEscribirDocumentoRedCampus(t, LIDER, 'Dirección Académica'), t).toBe(false);
      expect(puedeEscribirDocumentoRedCampus(t, LIDER, 'Junta Directiva'), t).toBe(false);
    }
  });

  it('qué tipos puede crear cada función', () => {
    expect(tiposQueCreaDocumentoRedCampus(LIDER, 'Dirección Financiera')).toEqual(['Presupuesto']);
    expect(tiposQueCreaDocumentoRedCampus(LIDER, 'Líder')).not.toContain('Presupuesto');
    expect(tiposQueCreaDocumentoRedCampus(total, undefined)).toEqual([...TIPOS_DOCUMENTO_RED_CAMPUS]);
    expect(puedeCrearAlgunDocumentoRedCampus(LIDER, 'Dirección Académica')).toBe(false);
    expect(puedeCrearAlgunDocumentoRedCampus(LIDER, undefined)).toBe(false);
  });

  it('el contenido (versiones y texto) no se toca con el documento bloqueado', () => {
    expect(puedeEditarContenidoDocumentoRedCampus({ tipo: 'Convenio', estado: 'Borrador' }, LIDER, 'Líder')).toBe(true);
    expect(puedeEditarContenidoDocumentoRedCampus({ tipo: 'Convenio', estado: 'Rechazado' }, LIDER, 'Gestor de proyectos')).toBe(true);
    for (const e of ESTADOS_BLOQUEADOS_DOCUMENTO) expect(puedeEditarContenidoDocumentoRedCampus({ tipo: 'Convenio', estado: e }, LIDER, 'Líder'), e).toBe(false);
  });
});

describe('documentos de Red Campus: aprobar, reabrir y eliminar', () => {
  it('aprueba cada tipo su función (y el acceso total); nadie más', () => {
    expect(puedeAprobarDocumentoRedCampus('Presupuesto', LIDER, 'Dirección Financiera')).toBe(true);
    expect(puedeAprobarDocumentoRedCampus('Presupuesto', LIDER, 'Líder')).toBe(false);
    expect(puedeAprobarDocumentoRedCampus('Informe', LIDER, 'Dirección Académica')).toBe(true);
    expect(puedeAprobarDocumentoRedCampus('Informe', LIDER, 'Dirección Financiera')).toBe(false);
    expect(puedeAprobarDocumentoRedCampus('Convenio', LIDER, 'Líder')).toBe(true);
    expect(puedeAprobarDocumentoRedCampus('Convenio', LIDER, 'Gestor de proyectos')).toBe(false);
    expect(puedeAprobarDocumentoRedCampus('Convenio', total, undefined)).toBe(true);
  });

  it('reabre quien aprueba el tipo o el Líder: el Líder reabre también lo de las direcciones', () => {
    expect(puedeReabrirDocumentoRedCampus('Presupuesto', LIDER, 'Líder')).toBe(true);
    expect(puedeReabrirDocumentoRedCampus('Presupuesto', LIDER, 'Dirección Financiera')).toBe(true);
    expect(puedeReabrirDocumentoRedCampus('Presupuesto', LIDER, 'Gestor de proyectos')).toBe(false);
    expect(puedeReabrirDocumentoRedCampus('Informe', LIDER, 'Dirección Financiera')).toBe(false);
  });

  it('elimina quien escribe el tipo; uno bloqueado, solo quien lo puede reabrir', () => {
    expect(puedeEliminarDocumentoRedCampus({ tipo: 'Convenio', estado: 'Borrador' }, LIDER, 'Líder')).toBe(true);
    expect(puedeEliminarDocumentoRedCampus({ tipo: 'Convenio', estado: 'Borrador' }, LIDER, 'Gestor de proyectos')).toBe(false);
    expect(puedeEliminarDocumentoRedCampus({ tipo: 'Presupuesto', estado: 'Borrador' }, LIDER, 'Dirección Financiera')).toBe(true);
    expect(puedeEliminarDocumentoRedCampus({ tipo: 'Presupuesto', estado: 'Borrador' }, LIDER, 'Líder')).toBe(false);
    expect(puedeEliminarDocumentoRedCampus({ tipo: 'Convenio', estado: 'Firmado' }, LIDER, 'Líder')).toBe(true);
    expect(puedeEliminarDocumentoRedCampus({ tipo: 'Presupuesto', estado: 'Aprobado' }, LIDER, 'Dirección Financiera')).toBe(true);
    expect(puedeEliminarDocumentoRedCampus({ tipo: 'Presupuesto', estado: 'Aprobado' }, total, undefined)).toBe(true);
  });
});

describe('documentos de Red Campus: cambios de estado', () => {
  it('quien redacta manda a revisión, pero no aprueba, rechaza ni firma', () => {
    expect(puedeCambiarEstadoDocumentoRedCampus(cambio('Convenio', 'Borrador', 'En revisión'), LIDER, 'Gestor de proyectos')).toBe(true);
    for (const e of ESTADOS_APROBATORIOS_DOCUMENTO) expect(puedeCambiarEstadoDocumentoRedCampus(cambio('Convenio', 'En revisión', e), LIDER, 'Gestor de proyectos'), e).toBe(false);
  });

  it('quien aprueba el tipo aprueba, rechaza y firma; otra dirección no', () => {
    for (const e of ESTADOS_APROBATORIOS_DOCUMENTO) expect(puedeCambiarEstadoDocumentoRedCampus(cambio('Informe', 'En revisión', e), LIDER, 'Dirección Académica'), e).toBe(true);
    expect(puedeCambiarEstadoDocumentoRedCampus(cambio('Informe', 'En revisión', 'Aprobado'), LIDER, 'Dirección Financiera')).toBe(false);
    expect(puedeCambiarEstadoDocumentoRedCampus(cambio('Presupuesto', 'En revisión', 'Aprobado'), LIDER, 'Líder')).toBe(false);
  });

  it('un documento bloqueado solo lo mueve quien lo puede reabrir', () => {
    for (const e of ESTADOS_BLOQUEADOS_DOCUMENTO) {
      expect(puedeCambiarEstadoDocumentoRedCampus(cambio('Convenio', e, 'Borrador'), LIDER, 'Gestor de proyectos'), `${e} Gestor`).toBe(false);
      expect(puedeCambiarEstadoDocumentoRedCampus(cambio('Convenio', e, 'Borrador'), LIDER, 'Líder'), `${e} Líder`).toBe(true);
    }
    expect(puedeCambiarEstadoDocumentoRedCampus(cambio('Presupuesto', 'Aprobado', 'Borrador'), LIDER, 'Líder')).toBe(true);
  });

  it('el Líder reabre lo de una dirección pero no lo vuelve a aprobar: entrar a un estado aprobatorio es de quien aprueba', () => {
    expect(puedeCambiarEstadoDocumentoRedCampus(cambio('Informe', 'Aprobado', 'Firmado'), LIDER, 'Líder')).toBe(false);
    expect(puedeCambiarEstadoDocumentoRedCampus(cambio('Informe', 'Aprobado', 'Firmado'), LIDER, 'Dirección Académica')).toBe(true);
  });

  it('no hay cambio si el estado es el mismo o no existe', () => {
    expect(puedeCambiarEstadoDocumentoRedCampus(cambio('Convenio', 'Borrador', 'Borrador'), total, undefined)).toBe(false);
    expect(puedeCambiarEstadoDocumentoRedCampus(cambio('Convenio', 'Borrador', 'Inventado' as EstadoDocumentoRedCampus), total, undefined)).toBe(false);
  });

  it('los estados que se ofrecen en el menú son los permitidos', () => {
    expect(estadosSiguientesDocumento({ tipo: 'Convenio', estado: 'Borrador' }, LIDER, 'Gestor de proyectos')).toEqual(['En revisión']);
    expect(estadosSiguientesDocumento({ tipo: 'Convenio', estado: 'En revisión' }, LIDER, 'Líder')).toEqual(['Borrador', 'Aprobado', 'Rechazado', 'Pendiente de firma', 'Firmado']);
    expect(estadosSiguientesDocumento({ tipo: 'Convenio', estado: 'Aprobado' }, LIDER, 'Gestor de proyectos')).toEqual([]);
    expect(estadosSiguientesDocumento({ tipo: 'Informe', estado: 'En revisión' }, LIDER, undefined)).toEqual([]);
  });

  it('rechazar y reabrir un documento bloqueado exigen motivo; aprobar, revisar y firmar no', () => {
    expect(cambioDeEstadoExigeMotivo('En revisión', 'Rechazado')).toBe(true);
    expect(cambioDeEstadoExigeMotivo('Aprobado', 'Borrador')).toBe(true);
    expect(cambioDeEstadoExigeMotivo('Firmado', 'En revisión')).toBe(true);
    expect(cambioDeEstadoExigeMotivo('Aprobado', 'Rechazado')).toBe(true);
    expect(cambioDeEstadoExigeMotivo('En revisión', 'Aprobado')).toBe(false);
    expect(cambioDeEstadoExigeMotivo('Borrador', 'En revisión')).toBe(false);
    expect(cambioDeEstadoExigeMotivo('Aprobado', 'Pendiente de firma')).toBe(false);
    expect(cambioDeEstadoExigeMotivo('Rechazado', 'Borrador')).toBe(false);
  });
});

describe('documentos de Red Campus: versiones y archivos', () => {
  it('la versión siguiente es la mayor más uno, y 1 si no hay ninguna', () => {
    expect(siguienteVersion([])).toBe(1);
    expect(siguienteVersion([{ version: 1 }, { version: 3 }, { version: 2 }])).toBe(4);
  });

  it('un archivo sirve si pesa menos de 25 MB, no está vacío y es de un tipo admitido', () => {
    expect(problemaConArchivo({ name: 'convenio.pdf', size: 1000 })).toBeNull();
    expect(problemaConArchivo({ name: 'ACTA.DOCX', size: 1000 })).toBeNull();
    expect(problemaConArchivo({ name: 'x.pdf', size: 0 })).toMatch(/vacío/);
    expect(problemaConArchivo({ name: 'x.pdf', size: BYTES_MAXIMOS_ARCHIVO })).toMatch(/25 MB/);
    expect(problemaConArchivo({ name: 'x.exe', size: 10 })).toMatch(/no se admite/);
    expect(problemaConArchivo({ name: 'sin_extension', size: 10 })).toMatch(/no se admite/);
  });

  it('el nombre de la ruta de Storage no lleva separadores ni caracteres raros y conserva la extensión', () => {
    expect(nombreSeguroDeArchivo('Convenio Marco (v2) ñandú.PDF')).toBe('Convenio_Marco_v2_nandu.pdf');
    expect(nombreSeguroDeArchivo('../../etc/passwd.txt')).toBe('etc_passwd.txt');
    expect(nombreSeguroDeArchivo('...pdf')).toBe('documento.pdf');
    expect(nombreSeguroDeArchivo('a'.repeat(300) + '.pdf')).toHaveLength(84);
  });
});
