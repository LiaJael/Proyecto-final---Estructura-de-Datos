import { supabase } from "../config/supabaseClient.js";
import { Libro } from "../models/libro.js";

const SELECT_LIBROS = `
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
    book_categories (category_id, categories ( id, name, category_type))
`;

export async function obtenerUsuarioActual() {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    return data.user;
}

async function obtenerUsuarioAutenticado() {
    const usuario = await obtenerUsuarioActual();
    if (!usuario) {
        throw new Error("Debes iniciar sesión para gestionar libros.");
    }
    return usuario;
}

function prepararDatosLibro(datos) {
    const urlPortada = datos.portada?.trim() || null;
    const urlRecurso = datos.urlRecurso?.trim() || null;

    return {
        title: datos.titulo.trim(),
        author: datos.autor.trim(),
        publication_year: datos.anio ? Number(datos.anio) : null,
        description: datos.descripcion?.trim() || null,
        // En esta primera versión se acepta una URL pública de imagen.
        // Después podremos reemplazarla por una ruta de Storage.
        cover_path: urlPortada,
        resource_type: urlRecurso ? "external" : "none",
        resource_url: urlRecurso,
        resource_path: null
    };
}

/** Obtiene los géneros reales del catálogo categories. */
export async function obtenerGeneros() {
    const { data, error } = await supabase
        .from("categories")
        .select("id, name, category_type")
        .eq("category_type", "genre")
        .order("name");

    if (error) throw error;
    return data;
}

/** Consulta los libros y su relación con categorías/géneros. */
export async function obtenerLibros() {
    const { data, error } = await supabase
        .from("books")
        .select(SELECT_LIBROS)
        .order("created_at", { ascending: false });

    if (error) throw error;
    return data.map((registro) => new Libro(registro));
}

/** Registra un libro y su relación con un género. */
export async function crearLibro(datos) {
    const usuario = await obtenerUsuarioAutenticado();

    if (!datos.categoryId) {
        throw new Error("Selecciona un género para el libro.");
    }

    const nuevoLibro = {
        ...prepararDatosLibro(datos),
        added_by: usuario.id
    };

    const { data: libro, error } = await supabase
        .from("books")
        .insert(nuevoLibro)
        .select("id")
        .single();

    if (error) throw error;

    const { error: errorRelacion } = await supabase
        .from("book_categories")
        .insert({
            book_id: libro.id,
            category_id: datos.categoryId
        });

    if (errorRelacion) {
        // Compensación: evita dejar un libro creado sin su género.
        await supabase.from("books").delete().eq("id", libro.id);
        throw new Error(`El libro no pudo asociarse con su género: ${errorRelacion.message}`);
    }

    return libro.id;
}

/** Actualiza los datos del libro y sustituye su género asociado. */
export async function actualizarLibro(id, datos) {
    await obtenerUsuarioAutenticado();

    if (!datos.categoryId) {
        throw new Error("Selecciona un género para el libro.");
    }

    const { data: relacionesActuales, error: errorRelaciones } = await supabase
        .from("book_categories")
        .select("category_id")
        .eq("book_id", id);

    if (errorRelaciones) throw errorRelaciones;

    const yaTieneGenero = relacionesActuales.some(
        (relacion) => relacion.category_id === datos.categoryId
    );

    let relacionNuevaInsertada = false;

    if (!yaTieneGenero) {
        const { error: errorNuevaRelacion } = await supabase
            .from("book_categories")
            .insert({ book_id: id, category_id: datos.categoryId });

        if (errorNuevaRelacion) throw errorNuevaRelacion;
        relacionNuevaInsertada = true;
    }

    const { data: libroActualizado, error: errorActualizacion } = await supabase
        .from("books")
        .update(prepararDatosLibro(datos))
        .eq("id", id)
        .select("id")
        .maybeSingle();

    if (errorActualizacion || !libroActualizado) {
        if (relacionNuevaInsertada) {
            await supabase
                .from("book_categories")
                .delete()
                .eq("book_id", id)
                .eq("category_id", datos.categoryId);
        }
        throw errorActualizacion ?? new Error("No tienes permiso para editar este libro o el registro ya no existe.");
    }

    // La nueva relación ya existe; ahora retiramos las anteriores.
    for (const relacion of relacionesActuales) {
        if (relacion.category_id !== datos.categoryId) {
            const { error } = await supabase
                .from("book_categories")
                .delete()
                .eq("book_id", id)
                .eq("category_id", relacion.category_id);

            if (error) throw error;
        }
    }
}

/** Elimina un libro propio. La FK elimina también sus relaciones. */
export async function eliminarLibro(id) {
    await obtenerUsuarioAutenticado();

    const { data, error } = await supabase
        .from("books")
        .delete()
        .eq("id", id)
        .select("id")
        .maybeSingle();

    if (error) throw error;
    if (!data) {
        throw new Error("No se encontró el libro o no tienes permiso para eliminarlo.");
    }
}
