import { supabase } from "../config/supabaseClient.js";
import { listasUsuario } from "../services/listasUsuarioLocal.js";
import {
    completarLectura,
    reintentarSincronizacionLectura,
    COMPLETAR_LECTURA_HABILITADO
} from "../services/completarLectura.js";
import {
    error as mostrarAlertaError,
    exito as mostrarExito,
    informacion as mostrarInformacion,
    confirmar as confirmarAlerta
} from "../services/alertasService.js";

const contenedor = document.querySelector("[data-detalle-libro]");

if (contenedor) {
    const parametros = new URLSearchParams(window.location.search);
    const libroId = parametros.get("id");
    const portada = document.getElementById("portadaLibroDetalle");
    const categoriaPrincipal = document.getElementById("categoriaPrincipalLibroDetalle");
    const generos = document.getElementById("generosLibroDetalle");
    const temas = document.getElementById("temasLibroDetalle");
    const titulo = document.getElementById("tituloLibroDetalle");
    const autor = document.getElementById("autorLibroDetalle");
    const sinopsis = document.getElementById("sinopsisLibroDetalle");
    const anio = document.getElementById("anioLibroDetalle");
    const editorial = document.getElementById("editorialLibroDetalle");
    const recurso = document.getElementById("recursoLibroDetalle");
    const botonLeido = document.getElementById("marcarLeido");
    const accionesDetalle = botonLeido.closest(".detail-actions");
    const mensaje = document.getElementById("mensajeDetalleLibro");
    const formularioResena = document.getElementById("reviewForm");
    const listaResenas = document.getElementById("listaResenas");
    let usuarioActualId = null;
    let urlRecursoActual = null;
    let botonReintentar = null;

    function mostrarReintentoSincronizacion() {
        if (botonReintentar) return;
        botonReintentar = document.createElement("button");
        botonReintentar.type = "button";
        botonReintentar.className = "btn-secondary";
        botonReintentar.textContent = "Reintentar sincronización";
        botonReintentar.setAttribute("aria-label", "Reintentar sincronización de la lectura completada");
        botonReintentar.addEventListener("click", async () => {
            botonReintentar.disabled = true;
            const resultado = await reintentarSincronizacionLectura();
            if (resultado.synchronized) {
                botonReintentar.remove();
                botonReintentar = null;
                renderizarLibro(window.libroDetalleActual, urlRecursoActual);
            } else {
                botonReintentar.disabled = false;
                mostrarAlertaError("La sincronización todavía no está disponible. Puedes reintentarlo.");
            }
        });
        accionesDetalle.appendChild(botonReintentar);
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

    async function obtenerUrlRecurso(libro) {
        if (libro.resource_type === "external") return libro.resource_url;
        if (libro.resource_type !== "pdf" || !libro.resource_path) return null;

        const { data, error } = await supabase.storage
            .from("book-pdfs")
            .createSignedUrl(libro.resource_path, 300);
        if (error) {
            console.error("No se pudo crear el enlace temporal del PDF:", error);
            mostrarAlertaError("El libro se cargó, pero el recurso PDF no está disponible en este momento.");
            return null;
        }
        return data.signedUrl;
    }

    function renderizarEtiquetas(contenedorEtiquetas, elementos, clase, textoVacio) {
        contenedorEtiquetas.replaceChildren();
        const nombres = (elementos || []).map((elemento) =>
            typeof elemento === "string" ? elemento : elemento?.name
        ).filter(Boolean);

        if (!nombres.length) {
            const vacio = document.createElement("span");
            vacio.className = "book-classification-tag is-empty";
            vacio.textContent = textoVacio;
            contenedorEtiquetas.appendChild(vacio);
            return;
        }

        nombres.forEach((nombre) => {
            const etiqueta = document.createElement("span");
            etiqueta.className = `book-classification-tag ${clase}`.trim();
            etiqueta.textContent = nombre;
            contenedorEtiquetas.appendChild(etiqueta);
        });
    }

    function renderizarLibro(libro, urlRecurso) {
        // La ficha comienza oculta en el HTML para evitar mostrar datos incompletos.
        // Al terminar de cargar un registro válido, debe hacerse visible.
        mensaje.hidden = true;
        contenedor.hidden = false;
        window.libroDetalleActual = libro;
        titulo.textContent = libro.titulo;
        autor.textContent = `Por ${libro.autor || "Autor desconocido"}`;
        renderizarEtiquetas(categoriaPrincipal, libro.categoriaPrincipal ? [libro.categoriaPrincipal] : [], "", "Sin categoría principal");
        renderizarEtiquetas(generos, libro.generos || [], "", "Sin géneros registrados");
        renderizarEtiquetas(temas, libro.temas || [], "is-topic", "Sin temas registrados");
        sinopsis.textContent = libro.descripcion || "Este libro todavía no tiene una descripción.";
        anio.textContent = libro.anio || "No disponible";
        editorial.textContent = libro.editorial || "No disponible";

        // No mostrar una acción inerte mientras la migración FIFO no esté activa.
        accionesDetalle.hidden = !COMPLETAR_LECTURA_HABILITADO;

        const urlPortada = obtenerUrlPortada(libro.portada);
        if (urlPortada) {
            portada.src = urlPortada;
            portada.alt = `Portada de ${libro.titulo}`;
            portada.hidden = false;
            document.getElementById("sinPortadaLibro").hidden = true;
        } else {
            portada.hidden = true;
            document.getElementById("sinPortadaLibro").hidden = false;
        }

        if (urlRecurso) {
            recurso.href = urlRecurso;
            recurso.innerHTML = libro.tipoRecurso === "pdf"
                ? '<i class="fa-solid fa-file-pdf" aria-hidden="true"></i> Leer PDF'
                : '<i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i> Abrir enlace de lectura';
            recurso.className = "btn-primary recurso-lectura";
            recurso.hidden = false;
        } else {
            recurso.hidden = true;
        }

    const yaLeido = window.historialLectura.obtenerLecturas()
    .some((registro) => String(registro.id) === String(libro.id));
    const completadoRemotamente = botonLeido.dataset.completadoRemotamente === "true";

    const pendientes = listasUsuario.obtener().pendientes;

    const estaEnPendientes = pendientes.some(
        (pendiente) => String(pendiente.id) === String(libro.id)
    );

    const primeroPendiente = pendientes[0];

    const esPrimeroPendiente =
        String(primeroPendiente?.id) === String(libro.id);

    botonLeido.dataset.libroId = libro.id;
    botonLeido.disabled = !COMPLETAR_LECTURA_HABILITADO
        || yaLeido
        || completadoRemotamente
        || !esPrimeroPendiente;

    if (yaLeido || completadoRemotamente) {
        botonLeido.textContent = "Agregado a mis leídos";
    } else if (!estaEnPendientes) {
        botonLeido.textContent = "Agrega el libro a pendientes";
    } else if (esPrimeroPendiente) {
        botonLeido.textContent = "Marcar como leído";
    } else {
        botonLeido.textContent = "Completa primero el libro anterior";
    }

    }

    async function manejarCompletarLectura() {
    const idLibro = botonLeido.dataset.libroId;

    if (!idLibro || !usuarioActualId) {
        mostrarAlertaError("Debes iniciar sesión para completar una lectura.");
        return;
    }

    const pendientes = listasUsuario.obtener().pendientes;
    const primeroPendiente = pendientes[0];

    // Verificar nuevamente que sea el primer libro de la cola.
    if (String(primeroPendiente?.id) !== String(idLibro)) {
        mostrarInformacion(
            "Debes completar primero el libro que encabeza tu lista de pendientes.",
        );
        return;
    }

    botonLeido.disabled = true;
    botonLeido.textContent = "Guardando lectura...";

    try {
        const resultado = await completarLectura(idLibro);

        if (!resultado.synchronized) {
            botonLeido.dataset.completadoRemotamente = "true";
            renderizarLibro(window.libroDetalleActual, urlRecursoActual);
            mostrarInformacion("La lectura se completó, pero la interfaz necesita sincronizarse nuevamente.");
            mostrarReintentoSincronizacion();
            return;
        }

        // Actualizar las estructuras locales.

        // Actualizar la pila del historial.

        // Actualizar el botón y el estado del libro.
        renderizarLibro(window.libroDetalleActual, urlRecursoActual);

        mostrarExito("¡Felicidades! El libro se agregó a tu historial de lectura.");

    } catch (error) {
        console.error("No se pudo completar la lectura:", error);

        mostrarAlertaError(
            error.fase === "remota"
                ? `No se pudo completar la lectura: ${error.message}`
                : error.message
        );

        // Recuperar el estado correcto del botón.
        try {
            renderizarLibro(window.libroDetalleActual, urlRecursoActual);
        } catch (errorActualizacion) {
            console.error("No se pudo actualizar el estado:", errorActualizacion);
        }
    }
    }

    botonLeido.addEventListener("click", manejarCompletarLectura);

    function actualizarPromedio(resenas) {
        const total = resenas.length;
        const promedio = total
            ? resenas.reduce((suma, resena) => suma + resena.rating, 0) / total
            : 0;
        const estrellas = document.getElementById("promedioEstrellas");
        estrellas.textContent = `${"★".repeat(Math.round(promedio))}${"☆".repeat(5 - Math.round(promedio))}`;
        estrellas.setAttribute("aria-label", `Calificación promedio: ${promedio.toFixed(1)} de 5`);
        document.getElementById("promedioCalificacion").textContent = promedio.toFixed(1);
        document.getElementById("contadorResenas").textContent =
            `${total} ${total === 1 ? "reseña" : "reseñas"}`;
    }

    function crearTarjetaResena(resena, nombreAutor) {
        const tarjeta = document.createElement("article");
        tarjeta.className = "review-item";
        const encabezado = document.createElement("div");
        encabezado.className = "review-item-heading";
        const identidad = document.createElement("div");
        const autorResena = document.createElement("strong");
        autorResena.textContent = nombreAutor;
        const estrellas = document.createElement("span");
        estrellas.className = "review-rating";
        estrellas.textContent = `${"★".repeat(resena.rating)}${"☆".repeat(5 - resena.rating)}`;
        estrellas.setAttribute("aria-label", `${resena.rating} de 5 estrellas`);
        identidad.append(autorResena, estrellas);
        const fecha = document.createElement("small");
        fecha.textContent = new Date(resena.created_at).toLocaleDateString("es-HN");
        encabezado.append(identidad, fecha);

        const comentario = document.createElement("p");
        comentario.textContent = resena.comment || "Sin comentario.";
        tarjeta.append(encabezado, comentario);
        if (resena.user_id === usuarioActualId) {
            const eliminar = document.createElement("button");
            eliminar.type = "button";
            eliminar.className = "btn-secondary review-delete";
            eliminar.dataset.eliminarResena = resena.id;
            eliminar.textContent = "Eliminar mi reseña";
            tarjeta.appendChild(eliminar);
        }
        return tarjeta;
    }

    async function consultarResenasCompletas() {
        const resenas = [];
        const tamanoPagina = 500;
        for (let desde = 0; ; desde += tamanoPagina) {
            const { data, error } = await supabase
                .from("book_reviews")
                .select("id, user_id, rating, comment, created_at")
                .eq("book_id", libroId)
                .order("created_at", { ascending: false })
                .order("id", { ascending: true })
                .range(desde, desde + tamanoPagina - 1);
            if (error) throw error;
            resenas.push(...data);
            if (data.length < tamanoPagina) return resenas;
        }
    }

    async function cargarResenas() {
        const resenas = await consultarResenasCompletas();
        const idsUsuarios = [...new Set(resenas.map((resena) => resena.user_id))];
        let perfilesPorId = new Map();
        for (let desde = 0; desde < idsUsuarios.length; desde += 100) {
            const { data: perfiles, error: errorPerfiles } = await supabase
                .from("profiles")
                .select("id, display_name")
                .in("id", idsUsuarios.slice(desde, desde + 100));
            if (errorPerfiles) throw errorPerfiles;
            perfiles.forEach((perfil) => perfilesPorId.set(perfil.id, perfil.display_name));
        }

        listaResenas.replaceChildren();
        if (!resenas.length) {
            const vacio = document.createElement("p");
            vacio.className = "empty-message";
            vacio.textContent = "Todavía no hay reseñas. ¡Puedes ser la primera persona en compartir su opinión!";
            listaResenas.appendChild(vacio);
        } else {
            resenas.forEach((resena) => {
                listaResenas.appendChild(crearTarjetaResena(
                    resena,
                    perfilesPorId.get(resena.user_id) || "Lector"
                ));
            });
        }
        actualizarPromedio(resenas);
    }

    async function cargarLibro() {
        if (!libroId) {
            mostrarError("No se indicó qué libro deseas consultar. Regresa al catálogo y selecciona uno.");
            return;
        }

        try {
            await listasUsuario.inicializar();
            await window.historialLectura.cargarHistorial();
            const { data: usuarioData, error: errorUsuario } = await supabase.auth.getUser();
            if (errorUsuario) throw errorUsuario;
            usuarioActualId = usuarioData.user.id;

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
                    resource_path,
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
            const clasificaciones = relaciones
                .map((relacion) => relacion.categories)
                .filter(Boolean);
            const categoriaPrincipalLibro = clasificaciones.find(
                (clasificacion) => clasificacion.category_type === "category"
            ) ?? null;
            const generosLibro = clasificaciones.filter(
                (clasificacion) => clasificacion.category_type === "genre"
            );
            const temasLibro = clasificaciones.filter(
                (clasificacion) => clasificacion.category_type === "topic"
            );
            const libro = {
                id: data.id,
                titulo: data.title,
                autor: data.author,
                editorial: data.publisher,
                anio: data.publication_year,
                descripcion: data.description,
                portada: data.cover_path,
                tipoRecurso: data.resource_type,
                urlRecurso: data.resource_url,
                rutaRecurso: data.resource_path,
                categoriaPrincipal: categoriaPrincipalLibro,
                generos: generosLibro,
                temas: temasLibro,
                nombreGenero: generosLibro[0]?.name || "Sin género"
            };
            urlRecursoActual = await obtenerUrlRecurso(data);
            renderizarLibro(libro, urlRecursoActual);
            await cargarResenas();
        } catch (error) {
            console.error("No se pudo cargar el detalle del libro:", error);
            mostrarError("No fue posible cargar el libro o tus reseñas. Revisa tu conexión e inténtalo nuevamente.");
        }
    }

    formularioResena.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        if (!libroId || !usuarioActualId) return;
        const boton = formularioResena.querySelector('button[type="submit"]');
        const rating = Number(document.getElementById("calificacion").value);
        const comment = document.getElementById("comentario").value.trim();
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            mostrarAlertaError("Selecciona una calificación de 1 a 5 estrellas.");
            return;
        }

        boton.disabled = true;
        try {
            const { error } = await supabase
                .from("book_reviews")
                .upsert({
                    user_id: usuarioActualId,
                    book_id: libroId,
                    rating,
                    comment: comment || null
                }, { onConflict: "user_id,book_id" });
            if (error) throw error;
            formularioResena.reset();
            await cargarResenas();
            mostrarExito("Tu reseña se guardó correctamente.");
        } catch (error) {
            console.error("No se pudo guardar la reseña:", error);
            mostrarAlertaError(`No se pudo guardar tu reseña: ${error.message}`);
        } finally {
            boton.disabled = false;
        }
    });

    listaResenas.addEventListener("click", async (evento) => {
        const boton = evento.target.closest("[data-eliminar-resena]");
        if (!boton || !usuarioActualId) return;
        if (!await confirmarAlerta("¿Deseas eliminar tu reseña?")) return;
        boton.disabled = true;
        try {
            const { data, error } = await supabase
                .from("book_reviews")
                .delete()
                .eq("id", boton.dataset.eliminarResena)
                .eq("user_id", usuarioActualId)
                .select("id")
                .maybeSingle();
            if (error) throw error;
            if (!data) throw new Error("No se encontró tu reseña o no tienes permiso para eliminarla.");
            await cargarResenas();
            mostrarExito("Tu reseña se eliminó correctamente.");
        } catch (error) {
            console.error("No se pudo eliminar la reseña:", error);
            mostrarAlertaError(`No se pudo eliminar tu reseña: ${error.message}`);
            boton.disabled = false;
        }
    });

    cargarLibro();
}
