/**
 * Normaliza un término de búsqueda de DNI sin modificar letras u otros
 * caracteres que podrían formar parte de una búsqueda por nombre.
 */
export function normalizarDniBusqueda(termino: string): string {
  return termino.replace(/[.\s-]/g, "");
}
