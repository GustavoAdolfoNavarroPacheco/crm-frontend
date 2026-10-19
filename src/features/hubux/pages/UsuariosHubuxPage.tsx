import { UsuariosAreaPage } from '@/features/usuarios/pages/UsuariosAreaPage';

/** «Usuarios» de Hubux: las personas con el rol del área, en la tabla estándar. Todas la ven; agregar gente es de los líderes del área. */
export default function UsuariosHubuxPage() {
  return <UsuariosAreaPage area="hubux" />;
}
