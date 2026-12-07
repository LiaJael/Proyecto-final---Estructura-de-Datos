import { supabase } from "../config/supabaseClient.js";
import { Cola } from "../TDAS/cola.js";

const SELECT_LIBRO = `
    book_id,
    created_at,
    books (
        id,
        title,
        author,
        cover_path,
        resource_type,
        resource_url,
        resource_path,
        book_categories (categories (name, category_type))
    )
`;

const colaPendientes = new Cola();
const favoritos = new Map();
let usuarioId = null;
let cargaEnCurso = null;

function convertirLibro(registro) {
    const libro = Array.isArray(registro.books) ? registro.books[0] : registro.books;
    if (!libro) return null;

    const relaciones = libro.book_categories ?? [];
    const genero = relaciones
        .map((relacion) => relacion.categories)
        .find((categoria) => categoria?.category_type === "genre");
    const portada = libro.cover_path
        ? (/^https?:\/\//i.test(libro.cover_path)
            ? libro.cover_path
            : supabase.storage.from("book-covers").getPublicUrl(libro.cover_path).data.publicUrl)
        : "";

    return {
        id: String(libro.id),
        titulo: libro.title || "Libro sin título",
        autor: libro.author || "Autor desconocido",
        genero: genero?.name || "Sin género",
        portada,
        tipoRecurso: libro.resource_type || "none",
        urlRecurso: libro.resource_url || null,
        rutaRecurso: libro.resource_path || null,
        enlace: `detalle-libro.html?id=${encodeURIComponent(libro.id)}`
    };
}

async function obtenerUsuario() {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    if (!data.user) throw new Error("Debes iniciar sesión para consultar tus listas.");
    return data.user;
}

async function consultarLista(tabla, idUsuario, ascendente) {
    const registros = [];
    const tamanoPagina = 500;
    const desempate = tabla === "reading_queue" ? "id" : "book_id";
    for (let desde = 0; ; desde += tamanoPagina) {
        const { data, error } = await supabase
            .from(tabla)
            .select(SELECT_LIBRO)
            .eq("user_id", idUsuario)
            .order("created_at", { ascending: ascendente })
            .order(desempate, { ascending: true })
            .range(desde, desde + tamanoPagina - 1);
        if (error) throw error;
        registros.push(...data);
        if (data.length < tamanoPagina) return registros;
    }
}

async function cargarListas(idUsuario) {
    const [registrosFavoritos, registrosPendientes] = await Promise.all([
        consultarLista("favorites", idUsuario, false),
        consultarLista("reading_queue", idUsuario, true)
    ]);

    favoritos.clear();
    for (const registro of registrosFavoritos) {
        const libro = convertirLibro(registro);
        if (libro) favoritos.set(libro.id, libro);
    }

    colaPendientes.vaciar();
    for (const registro of registrosPendientes) {
        const libro = convertirLibro(registro);
        if (libro) colaPendientes.encolar(libro);
    }
    usuarioId = idUsuario;
}

async function asegurarListasCargadas() {
    const usuario = await obtenerUsuario();
    if (usuarioId === usuario.id) return;

    if (!cargaEnCurso) {
        cargaEnCurso = cargarListas(usuario.id).finally(() => {
            cargaEnCurso = null;
        });
    }
    await cargaEnCurso;
}

function normalizarLibro(libro) {
    if (!libro?.id) throw new Error("Selecciona un libro válido.");
    return {
        id: String(libro.id),
        titulo: libro.titulo || "Libro sin título",
        autor: libro.autor || "Autor desconocido",
        genero: libro.genero || "Sin género",
        portada: libro.portada || "",
        tipoRecurso: libro.tipoRecurso || "none",
        urlRecurso: libro.urlRecurso || null,
        rutaRecurso: libro.rutaRecurso || null,
        enlace: libro.enlace || `detalle-libro.html?id=${encodeURIComponent(libro.id)}`
    };
}

async function alternar(tipo, libroSeleccionado) {
    await asegurarListasCargadas();
    const libro = normalizarLibro(libroSeleccionado);

    if (tipo === "favoritos") {
        if (favoritos.has(libro.id)) {
            const { data, error } = await supabase
                .from("favorites")
                .delete()
                .eq("user_id", usuarioId)
                .eq("book_id", libro.id)
                .select("book_id")
                .maybeSingle();
            if (error) throw error;
            if (!data) throw new Error("El favorito ya no está disponible para eliminar.");
            favoritos.delete(libro.id);
            return false;
        }

        const { error } = await supabase
            .from("favorites")
            .insert({ user_id: usuarioId, book_id: libro.id });
        if (error) throw error;
        favoritos.set(libro.id, libro);
        return true;
    }

    if (tipo === "pendientes") {
        if (colaPendientes.recorrer().some((actual) => actual.id === libro.id)) {
            const { data, error } = await supabase
                .from("reading_queue")
                .delete()
                .eq("user_id", usuarioId)
                .eq("book_id", libro.id)
                .select("book_id")
                .maybeSingle();
            if (error) throw error;
            if (!data) throw new Error("El libro ya no está en la cola de lectura.");
            colaPendientes.eliminar(libro.id);
            return false;
        }

        const { error } = await supabase
            .from("reading_queue")
            .insert({ user_id: usuarioId, book_id: libro.id });
        if (error) throw error;
        colaPendientes.encolar(libro);
        return true;
    }

    throw new Error("La lista solicitada no es válida.");
}

async function eliminar(tipo, idLibro) {
    await asegurarListasCargadas();
    const tabla = tipo === "favoritos" ? "favorites"
        : tipo === "pendientes" ? "reading_queue"
            : null;
    if (!tabla) throw new Error("La lista solicitada no es válida.");

    const { data, error } = await supabase
        .from(tabla)
        .delete()
        .eq("user_id", usuarioId)
        .eq("book_id", idLibro)
        .select("book_id")
        .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("El libro ya no está en esta lista.");

    if (tipo === "favoritos") favoritos.delete(String(idLibro));
    else colaPendientes.eliminar(idLibro);
}

async function recargar() {
    usuarioId = null;
    return await asegurarListasCargadas();
}

export const listasUsuario = {
    inicializar: asegurarListasCargadas, recargar,
    obtener() {
        return {
            favoritos: [...favoritos.values()],
            pendientes: colaPendientes.recorrer()
        };
    },
    alternar,
    contiene(tipo, id) {
        const clave = String(id);
        if (tipo === "favoritos") return favoritos.has(clave);
        if (tipo === "pendientes") {
            return colaPendientes.recorrer().some((libro) => libro.id === clave);
        }
        return false;
    },
    eliminar
};
