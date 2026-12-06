import { supabase } from "../config/supabaseClient.js";

const catalogo = document.getElementById("catalogoLibros");
const filtroAnio = document.getElementById("filtroAnio");
const filtroCategoria = document.getElementById("filtroCategoria");
const ordenAnio = document.getElementById("ordenAnio");

if (catalogo && filtroAnio && filtroCategoria && ordenAnio) {
  let metadatosLibros = new Map();
  let programado = false;

  function idDeTarjeta(tarjeta) {
    const enlace = tarjeta.querySelector('a[href*="detalle-libro.html"]');
    if (!enlace) return null;
    return new URL(enlace.href, window.location.href).searchParams.get("id");
  }

  function cargarCategorias() {
    const categorias = new Set();
    metadatosLibros.forEach((libro) => {
      libro.categorias.forEach((categoria) => categorias.add(categoria));
    });
    const seleccionActual = filtroCategoria.value;
    filtroCategoria.replaceChildren(new Option("Todas las categorías", ""));
    [...categorias].sort((a, b) => a.localeCompare(b, "es")).forEach((categoria) => {
      filtroCategoria.add(new Option(categoria, categoria));
    });
    if (categorias.has(seleccionActual)) filtroCategoria.value = seleccionActual;
  }

  function aplicarFiltros() {
    const anio = filtroAnio.value.trim();
    const categoria = filtroCategoria.value;
    const tarjetas = [...catalogo.querySelectorAll(":scope > .book-card")];

    tarjetas.forEach((tarjeta) => {
      const id = idDeTarjeta(tarjeta);
      const libro = metadatosLibros.get(String(id));
      // Si la metadata aún no llegó, no ocultamos el libro por error.
      const coincideAnio = !anio || !libro || String(libro.anio ?? "") === anio;
      const coincideCategoria = !categoria || !libro || libro.categorias.includes(categoria);
      tarjeta.hidden = !(coincideAnio && coincideCategoria);
    });

    const visibles = tarjetas.filter((tarjeta) => !tarjeta.hidden);
    if (ordenAnio.value !== "ninguno") {
      visibles.sort((a, b) => {
        const libroA = metadatosLibros.get(String(idDeTarjeta(a)));
        const libroB = metadatosLibros.get(String(idDeTarjeta(b)));
        const anioA = Number(libroA?.anio) || 0;
        const anioB = Number(libroB?.anio) || 0;
        return ordenAnio.value === "anio-desc" ? anioB - anioA : anioA - anioB;
      });
      const ordenActual = tarjetas.filter((tarjeta) => !tarjeta.hidden);
      const necesitaOrdenar = visibles.some((tarjeta, indice) => tarjeta !== ordenActual[indice]);
      if (necesitaOrdenar) visibles.forEach((tarjeta) => catalogo.appendChild(tarjeta));
    }

    const contador = document.getElementById("contadorLibros");
    if (contador) {
      const total = visibles.length;
      contador.textContent = `${total} ${total === 1 ? "libro" : "libros"}`;
    }
    const vacio = document.getElementById("catalogoVacio");
    if (vacio) vacio.hidden = visibles.length > 0;
  }

  function programarFiltros() {
    if (programado) return;
    programado = true;
    requestAnimationFrame(() => {
      programado = false;
      aplicarFiltros();
    });
  }

  async function cargarMetadatos() {
    try {
      const { data, error } = await supabase
        .from("books")
        .select("id, publication_year, book_categories(categories(name))");
      if (error) throw error;

      metadatosLibros = new Map(data.map((registro) => {
        const categorias = (registro.book_categories || [])
          .map((relacion) => relacion.categories?.name)
          .filter(Boolean);
        return [String(registro.id), {
          anio: registro.publication_year,
          categorias
        }];
      }));
      cargarCategorias();
      aplicarFiltros();
    } catch (error) {
      console.error("No se pudieron cargar los filtros avanzados:", error);
      filtroCategoria.disabled = true;
      filtroAnio.disabled = true;
      ordenAnio.disabled = true;
    }
  }

  filtroAnio.addEventListener("input", aplicarFiltros);
  filtroCategoria.addEventListener("change", aplicarFiltros);
  ordenAnio.addEventListener("change", aplicarFiltros);

  new MutationObserver(programarFiltros).observe(catalogo, { childList: true });
  cargarMetadatos();
}
