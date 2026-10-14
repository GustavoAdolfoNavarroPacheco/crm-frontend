import AsistenteAreaPage from './AsistenteAreaPage';

// Una página por área: el router (lazyConReintento) carga componentes sin propiedades, y al ser componentes distintos React remonta la
// pantalla al cambiar de área, de modo que no arrastra lo escrito ni lo pendiente del asistente anterior.
export const AsistenteFullServicePage = () => <AsistenteAreaPage area="fullservice" />;
export const AsistenteIaAcademyPage = () => <AsistenteAreaPage area="ia-academy" />;
export const AsistenteHubuxPage = () => <AsistenteAreaPage area="hubux" />;
