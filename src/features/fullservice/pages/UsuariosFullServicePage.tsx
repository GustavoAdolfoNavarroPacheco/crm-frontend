import { UsuariosAreaPage } from '@/features/usuarios/pages/UsuariosAreaPage';

/** «Usuarios» de FullService: las personas con el rol del área, en la tabla estándar. Todas la ven; agregar gente es de los líderes del área. */
export default function UsuariosFullServicePage() {
  return <UsuariosAreaPage area="fullservice" />;
}
