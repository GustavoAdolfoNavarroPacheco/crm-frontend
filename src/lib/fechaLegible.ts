/** AAAA-MM-DD (valor de un `<input type="date">`) → DD/MM/AAAA. Cualquier otro formato se devuelve igual. */
export const fechaLegible = (iso: string): string => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').reverse().join('/') : iso);
