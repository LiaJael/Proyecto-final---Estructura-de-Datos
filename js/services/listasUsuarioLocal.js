const CLAVE = "oliva_pergamino_listas_v1";

function leerDatos() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE) || "{}");
    return {
      favoritos: Array.isArray(datos.favoritos) ? datos.favoritos : [],
      pendientes: Array.isArray(datos.pendientes) ? datos.pendientes : []
    };
  } catch {
    return { favoritos: [], pendientes: [] };
  }
}

function guardarDatos(datos) {
  localStorage.setItem(CLAVE, JSON.stringify(datos));
}

function normalizarLibro(libro) {
  return {
    id: String(libro.id),
    titulo: libro.titulo || "Libro sin título",
    autor: libro.autor || "Autor desconocido",
    genero: libro.genero || "Sin categoría",
    portada: libro.portada || "",
    enlace: libro.enlace || `detalle-libro.html?id=${encodeURIComponent(libro.id)}`
  };
}

function alternar(tipo, libro) {
  if (!["favoritos", "pendientes"].includes(tipo)) return false;
  const datos = leerDatos();
  const item = normalizarLibro(libro);
  const existe = datos[tipo].some((actual) => actual.id === item.id);
  datos[tipo] = existe
    ? datos[tipo].filter((actual) => actual.id !== item.id)
    : [...datos[tipo], item];
  guardarDatos(datos);
  return !existe;
}

export const listasUsuario = {
  obtener: leerDatos,
  alternar,
  contiene(tipo, id) {
    return leerDatos()[tipo]?.some((libro) => libro.id === String(id)) ?? false;
  },
  eliminar(tipo, id) {
    const datos = leerDatos();
    if (!Array.isArray(datos[tipo])) return;
    datos[tipo] = datos[tipo].filter((libro) => libro.id !== String(id));
    guardarDatos(datos);
  }
};
