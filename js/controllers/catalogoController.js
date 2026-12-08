import { obtenerGeneros, obtenerLibros } from "../services/libroService.js";
import { supabase } from "../config/supabaseClient.js";
import { ListaEnlazada } from "../TDAS/ListaEnlazada.js";

const contenedor = document.getElementById("catalogoLibros");

if (contenedor) {
    const campoBusqueda = document.getElementById("buscarLibro");
    const filtroGenero = document.getElementById("filtroGenero");
    const orden = document.getElementById("ordenCatalogo");
    const contador = document.getElementById("contadorLibros");
    const estadoVacio = document.getElementById("catalogoVacio");

    let listaLibros = new ListaEnlazada();
    let libros = [];

    function obtenerUrlPortada(ruta) {
        if (!ruta) return null;
        if (/^https?:\/\//i.test(ruta)) return ruta;
        const { data } = supabase.storage.from("book-covers").getPublicUrl(ruta);
        return data.publicUrl;
    }

    function crearTarjeta(libro) {
        const articulo = document.createElement("article");
        articulo.className = "book-card";

        const enlacePortada = document.createElement("a");
        enlacePortada.className = "book-card-cover";
        enlacePortada.href = `detalle-libro.html?id=${encodeURIComponent(libro.id)}`;

        const urlPortada = obtenerUrlPortada(libro.portada);
        if (urlPortada) {
            const imagen = document.createElement("img");
            imagen.src = urlPortada;
            imagen.alt = `Portada de ${libro.titulo}`;
            imagen.loading = "lazy";
            enlacePortada.appendChild(imagen);
        } else {
            const marcador = document.createElement("span");
            marcador.className = "book-cover-placeholder";
            marcador.innerHTML = '<i class="fa-solid fa-book-open" aria-hidden="true"></i>';
            marcador.setAttribute("aria-label", "Libro sin portada");
            enlacePortada.appendChild(marcador);
        }

        const informacion = document.createElement("div");
        informacion.className = "book-card-info";

        const genero = document.createElement("span");
        genero.className = "book-category";
        genero.textContent = libro.nombreGenero.toLocaleUpperCase("es");

        const titulo = document.createElement("h3");
        const enlaceTitulo = document.createElement("a");
        enlaceTitulo.href = `detalle-libro.html?id=${encodeURIComponent(libro.id)}`;
        enlaceTitulo.textContent = libro.titulo;
        titulo.appendChild(enlaceTitulo);

        const autor = document.createElement("p");
        autor.textContent = libro.autor;

        const acciones = document.createElement("div");
        acciones.className = "book-card-actions";

        const consultar = document.createElement("a");
        consultar.className = "btn-secondary";
        consultar.href = `detalle-libro.html?id=${encodeURIComponent(libro.id)}`;
        consultar.textContent = "Consultar libro";

        acciones.appendChild(consultar);
        informacion.append(genero, titulo, autor, acciones);
        articulo.append(enlacePortada, informacion);

        return articulo;
    }

    function llenarFiltro(generos) {
        filtroGenero.replaceChildren();
        const todos = document.createElement("option");
        todos.value = "";
        todos.textContent = "Todos los géneros";
        filtroGenero.appendChild(todos);

        for (const genero of generos) {
            const opcion = document.createElement("option");
            opcion.value = genero.id;
            opcion.textContent = genero.name;
            filtroGenero.appendChild(opcion);
        }
    }

    function renderizarCatalogo() {
        const termino = campoBusqueda.value.trim().toLocaleLowerCase("es");
        const generoSeleccionado = filtroGenero.value;

        let resultado = listaLibros.recorrer().filter((libro) => {
            const coincideTexto =
                libro.titulo.toLocaleLowerCase("es").includes(termino) ||
                libro.autor.toLocaleLowerCase("es").includes(termino) ||
                libro.descripcion.toLocaleLowerCase("es").includes(termino);

                const coincideGenero = !generoSeleccionado || 
                libro.generoIds.some(
                        (generoId) => String(generoId) === String(generoSeleccionado)
                    );


            return coincideTexto && coincideGenero;
        });

        if (orden.value === "titulo") {
            resultado.sort((a, b) => a.titulo.localeCompare(b.titulo, "es"));
        } else {
            resultado.sort((a, b) => new Date(b.fechaCreacion) - new Date(a.fechaCreacion));
        }

        contenedor.replaceChildren();
        resultado.forEach((libro) => contenedor.appendChild(crearTarjeta(libro)));

        contador.textContent = `${resultado.length} ${resultado.length === 1 ? "libro" : "libros"}`;
        estadoVacio.hidden = resultado.length > 0;
    }

    async function iniciarCatalogo() {
        try {
            const [generos, registros] = await Promise.all([
                obtenerGeneros(),
                obtenerLibros()
            ]);

            llenarFiltro(generos);
            listaLibros = new ListaEnlazada();
            registros.forEach((libro) => listaLibros.insertar(libro));
            libros = listaLibros.recorrer();
            renderizarCatalogo();
        } catch (error) {
            console.error("Error al cargar el catálogo:", error);
            contenedor.textContent = "No fue posible cargar el catálogo. Revisa tu conexión e inténtalo nuevamente.";
            contador.textContent = "Error al cargar";
            estadoVacio.hidden = true;
        }
    }

    campoBusqueda.addEventListener("input", renderizarCatalogo);
    filtroGenero.addEventListener("change", renderizarCatalogo);
    orden.addEventListener("change", renderizarCatalogo);

    iniciarCatalogo();
}
