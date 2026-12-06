import { supabase } from "../config/supabaseClient.js";

const contenedor = document.querySelector("[data-detalle-libro]");

if (contenedor) {
    const parametros = new URLSearchParams(window.location.search);
    const libroId = parametros.get("id");

    const portada = document.getElementById("portadaLibroDetalle");
    const genero = document.getElementById("generoLibroDetalle");
    const titulo = document.getElementById("tituloLibroDetalle");
    const autor = document.getElementById("autorLibroDetalle");
    const sinopsis = document.getElementById("sinopsisLibroDetalle");
    const anio = document.getElementById("anioLibroDetalle");
    const editorial = document.getElementById("editorialLibroDetalle");
    const recurso = document.getElementById("recursoLibroDetalle");
    const botonLeido = document.getElementById("marcarLeido");
    const mensaje = document.getElementById("mensajeDetalleLibro");

    function mostrarMensaje(texto, tipo = "info") {
        if (window.Swal?.fire) {
            window.Swal.fire({
                icon: tipo,
                title: tipo === "success" ? "¡Listo!" : "Información",
                text: texto
            });
        } else {
            window.alert(texto);
        }
    }

    function obtenerUrlPortada(ruta) {
        if (!ruta) return null;
        if (/^https?:\/\//i.test(ruta)) return ruta;
        const { data } = supabase.storage.from("book-covers").getPublicUrl(ruta);
        return data.publicUrl;
    }

    function mostrarError(texto) {
        mensaje.hidden = false;
        mensaje.textContent = texto;
        contenedor.hidden = true;
    }

    function renderizarLibro(libro) {
        window.libroDetalleActual = libro;
        titulo.textContent = libro.titulo;
        autor.textContent = `Por ${libro.autor || "Autor desconocido"}`;
        genero.textContent = (libro.nombreGenero || "Sin género").toLocaleUpperCase("es");
        sinopsis.textContent = libro.descripcion || "Este libro todavía no tiene una descripción.";
        anio.textContent = libro.anio || "No disponible";
        editorial.textContent = libro.editorial || "No disponible";

        const urlPortada = obtenerUrlPortada(libro.portada);
        if (urlPortada) {
            portada.src = urlPortada;
            portada.alt = `Portada de ${libro.titulo}`;
            portada.hidden = false;
        } else {
            portada.hidden = true;
            document.getElementById("sinPortadaLibro").hidden = false;
        }

        if (libro.urlRecurso) {
            recurso.href = libro.urlRecurso;
            recurso.hidden = false;
        } else {
            recurso.hidden = true;
        }

        const yaLeido = window.historialLectura?.obtenerLecturas()
            .some((registro) => String(registro.id) === String(libro.id));
        botonLeido.disabled = Boolean(yaLeido);
        botonLeido.innerHTML = yaLeido
            ? '<i class="fa-solid fa-check"></i> Agregado a mis leídos'
            : '<i class="fa-solid fa-book-open"></i> Marcar como leído';
        botonLeido.dataset.libroId = libro.id;
        contenedor.hidden = false;
    }

    async function cargarLibro() {
        if (!libroId) {
            mostrarError("No se indicó qué libro deseas consultar. Regresa al catálogo y selecciona uno.");
            return;
        }

        try {
            const { data, error } = await supabase
                .from("books")
                .select(`
                    id,
                    title,
                    author,
                    publisher,
                    publication_year,
                    description,
                    cover_path,
                    resource_type,
                    resource_url,
                    added_by,
                    created_at,
                    book_categories (category_id, categories (id, name, category_type))
                `)
                .eq("id", libroId)
                .maybeSingle();

            if (error) throw error;
            if (!data) {
                mostrarError("No encontramos este libro. Puede que haya sido eliminado del catálogo.");
                return;
            }

            const relaciones = data.book_categories ?? [];
            const categoriaGenero = relaciones
                .map((relacion) => relacion.categories)
                .find((categoria) => categoria?.category_type === "genre");

            const libro = {
                id: data.id,
                titulo: data.title,
                autor: data.author,
                editorial: data.publisher,
                anio: data.publication_year,
                descripcion: data.description,
                portada: data.cover_path,
                urlRecurso: data.resource_url,
                nombreGenero: categoriaGenero?.name || "Sin género"
            };
            renderizarLibro(libro);
        } catch (error) {
            console.error("No se pudo cargar el detalle del libro:", error);
            mostrarError("No fue posible cargar la información del libro. Revisa tu conexión e inténtalo nuevamente.");
        }
    }

    botonLeido.addEventListener("click", () => {
        if (!window.historialLectura) {
            mostrarMensaje("No se pudo iniciar el historial de lectura. Verifica que los archivos del TDA Pila estén cargados.", "error");
            return;
        }

        const libro = window.libroDetalleActual;
        if (!libro) return;

        const yaExiste = window.historialLectura
            .obtenerLecturas()
            .some((registro) => String(registro.id) === String(libro.id));

        if (yaExiste) {
            mostrarMensaje("Este libro ya aparece en tu historial de lectura.");
            return;
        }

        try {
            window.historialLectura.agregarLectura({
                id: libro.id,
                titulo: libro.titulo,
                autor: libro.autor,
                portada: obtenerUrlPortada(libro.portada)
            });
            mostrarMensaje("El libro se agregó a tu historial de lectura.", "success");
            botonLeido.textContent = "Agregado a mis leídos";
            botonLeido.disabled = true;
        } catch (error) {
            console.error("No se pudo registrar la lectura:", error);
            mostrarMensaje(error.message, "error");
        }
    });

    cargarLibro();
}
