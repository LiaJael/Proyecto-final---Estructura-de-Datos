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
    resource_path,
    added_by,
    created_at,
    book_categories (category_id, categories (id, name, category_type))
`;
const TIPOS_IMAGEN = new Set(["image/jpeg", "image/png", "image/webp"]);
const TAMANO_MAXIMO_IMAGEN = 5 * 1024 * 1024;
const TAMANO_MAXIMO_PDF = 20 * 1024 * 1024;

export async function obtenerUsuarioActual() {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    return data.user;
}

async function obtenerUsuarioAutenticado() {
    const usuario = await obtenerUsuarioActual();
    if (!usuario) throw new Error("Debes iniciar sesión para gestionar libros.");
    return usuario;
}

function validarDatosLibro(datos) {
    if (!datos.titulo?.trim() || !datos.autor?.trim()) {
        throw new Error("El título y el autor son obligatorios.");
    }
    if (!datos.categoryId) throw new Error("Selecciona un género para el libro.");
    if (datos.anio) {
        const anio = Number(datos.anio);
        if (!Number.isInteger(anio) || anio < 1 || anio > 2200) {
            throw new Error("El año de publicación debe estar entre 1 y 2200.");
        }
    }
    if (datos.portada && !TIPOS_IMAGEN.has(datos.portada.type)) {
        throw new Error("La portada debe estar en formato JPG, PNG o WebP.");
    }
    if (datos.portada?.size > TAMANO_MAXIMO_IMAGEN) {
        throw new Error("La portada no puede superar los 5 MB.");
    }
    if (datos.archivoPdf && (datos.archivoPdf.type !== "application/pdf" ||
        datos.archivoPdf.size > TAMANO_MAXIMO_PDF)) {
        throw new Error("El recurso debe ser un PDF de hasta 20 MB.");
    }
    if (datos.archivoPdf && datos.urlRecurso?.trim()) {
        throw new Error("Elige un PDF o un enlace externo, no ambos.");
    }
    if (datos.quitarRecurso && (datos.archivoPdf || datos.urlRecurso?.trim())) {
        throw new Error("Quita el recurso actual o selecciona uno nuevo, no ambas acciones.");
    }
    if (datos.urlRecurso?.trim()) {
        let url;
        try {
            url = new URL(datos.urlRecurso.trim());
        } catch {
            throw new Error("Escribe un enlace externo válido.");
        }
        if (!["http:", "https:"].includes(url.protocol)) {
            throw new Error("El enlace externo debe comenzar con http:// o https://.");
        }
    }
}

async function subirArchivo(bucket, archivo, userId) {
    if (!archivo) return null;
    const extension = archivo.type === "image/jpeg" ? "jpg"
        : archivo.type === "image/png" ? "png"
            : archivo.type === "image/webp" ? "webp" : "pdf";
    const nombre = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.${extension}`;
    const path = `${userId}/${nombre}`;
    const { error } = await supabase.storage.from(bucket).upload(path, archivo, {
        contentType: archivo.type,
        cacheControl: "3600",
        upsert: false
    });
    if (error) throw error;
    return { bucket, path };
}

async function limpiarArchivos(archivos) {
    const errores = [];
    for (const archivo of archivos) {
        const { error } = await supabase.storage.from(archivo.bucket).remove([archivo.path]);
        if (error) errores.push(`${archivo.path}: ${error.message}`);
    }
    return errores;
}

function agregarErroresLimpieza(mensaje, errores) {
    return errores.length
        ? new Error(`${mensaje}. No se pudieron limpiar algunos archivos: ${errores.join("; ")}`)
        : new Error(mensaje);
}

async function subirRecursos(datos, userId) {
    const archivos = [];
    try {
        const portada = await subirArchivo("book-covers", datos.portada, userId);
        if (portada) archivos.push(portada);
        const pdf = await subirArchivo("book-pdfs", datos.archivoPdf, userId);
        if (pdf) archivos.push(pdf);
        return { archivos, portada, pdf };
    } catch (error) {
        const errores = await limpiarArchivos(archivos);
        throw agregarErroresLimpieza(error.message, errores);
    }
}

function prepararDatosLibro(datos, recursos, existente = null) {
    const urlRecurso = datos.urlRecurso?.trim() || null;
    let resourceType = existente?.resource_type || "none";
    let resourceUrl = existente?.resource_url || null;
    let resourcePath = existente?.resource_path || null;

    if (datos.quitarRecurso) {
        resourceType = "none";
        resourceUrl = null;
        resourcePath = null;
    } else if (urlRecurso) {
        resourceType = "external";
        resourceUrl = urlRecurso;
        resourcePath = null;
    } else if (recursos.pdf) {
        resourceType = "pdf";
        resourceUrl = null;
        resourcePath = recursos.pdf.path;
    }

    return {
        title: datos.titulo.trim(),
        author: datos.autor.trim(),
        publisher: datos.editorial?.trim() || null,
        publication_year: datos.anio ? Number(datos.anio) : null,
        description: datos.descripcion?.trim() || null,
        cover_path: recursos.portada?.path || existente?.cover_path || null,
        resource_type: resourceType,
        resource_url: resourceUrl,
        resource_path: resourcePath
    };
}

function esRutaPropia(path, userId) {
    return Boolean(path && !/^https?:\/\//i.test(path) && path.startsWith(`${userId}/`));
}

/** Obtiene los géneros disponibles en el catálogo categories. */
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
    const registros = [];
    const tamanoPagina = 500;
    for (let desde = 0; ; desde += tamanoPagina) {
        const { data, error } = await supabase
            .from("books")
            .select(SELECT_LIBROS)
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .range(desde, desde + tamanoPagina - 1);
        if (error) throw error;
        registros.push(...data);
        if (data.length < tamanoPagina) {
            return registros.map((registro) => new Libro(registro));
        }
    }
}

/** Registra un libro y su relación con un género. */
export async function crearLibro(datos) {
    validarDatosLibro(datos);
    const usuario = await obtenerUsuarioAutenticado();
    const recursos = await subirRecursos(datos, usuario.id);
    const nuevoLibro = {
        ...prepararDatosLibro(datos, recursos),
        added_by: usuario.id
    };

    const { data: libro, error } = await supabase
        .from("books")
        .insert(nuevoLibro)
        .select("id")
        .single();
    if (error) {
        const errores = await limpiarArchivos(recursos.archivos);
        throw agregarErroresLimpieza(error.message, errores);
    }

    const { error: errorRelacion } = await supabase
        .from("book_categories")
        .insert({ book_id: libro.id, category_id: datos.categoryId });
    if (errorRelacion) {
        const { data: libroEliminado, error: errorCompensacion } = await supabase
            .from("books")
            .delete()
            .eq("id", libro.id)
            .select("id")
            .maybeSingle();
        const errores = [];
        if (errorCompensacion || !libroEliminado) {
            errores.push(`No se pudo revertir el libro creado: ${errorCompensacion?.message || "sin registro de confirmación"}`);
        } else {
            errores.push(...await limpiarArchivos(recursos.archivos));
        }
        throw agregarErroresLimpieza(`No se pudo asociar el libro con su género: ${errorRelacion.message}`, errores);
    }
    return libro.id;
}

/** Actualiza los campos permitidos de un libro propio y su género. */
export async function actualizarLibro(id, datos) {
    validarDatosLibro(datos);
    const usuario = await obtenerUsuarioAutenticado();
    const { data: existente, error: errorExistente } = await supabase
        .from("books")
        .select("id, title, author, publisher, publication_year, description, cover_path, resource_type, resource_url, resource_path")
        .eq("id", id)
        .maybeSingle();
    if (errorExistente) throw errorExistente;
    if (!existente) throw new Error("No se encontró el libro o no tienes permiso para editarlo.");

    const recursos = await subirRecursos(datos, usuario.id);
    const nuevosDatos = prepararDatosLibro(datos, recursos, existente);
    const { data: relacionesActuales, error: errorRelaciones } = await supabase
        .from("book_categories")
        .select("category_id")
        .eq("book_id", id);
    if (errorRelaciones) {
        const errores = await limpiarArchivos(recursos.archivos);
        throw agregarErroresLimpieza(errorRelaciones.message, errores);
    }

    const yaTieneGenero = relacionesActuales.some((relacion) => relacion.category_id === datos.categoryId);
    let relacionNuevaInsertada = false;
    if (!yaTieneGenero) {
        const { error } = await supabase
            .from("book_categories")
            .insert({ book_id: id, category_id: datos.categoryId });
        if (error) {
            const errores = await limpiarArchivos(recursos.archivos);
            throw agregarErroresLimpieza(error.message, errores);
        }
        relacionNuevaInsertada = true;
    }

    const { data: libroActualizado, error: errorActualizacion } = await supabase
        .from("books")
        .update(nuevosDatos)
        .eq("id", id)
        .select("id")
        .maybeSingle();
    if (errorActualizacion || !libroActualizado) {
        const errores = [];
        if (relacionNuevaInsertada) {
            const { error } = await supabase
                .from("book_categories")
                .delete()
                .eq("book_id", id)
                .eq("category_id", datos.categoryId);
            if (error) errores.push(`No se pudo revertir el género: ${error.message}`);
        }
        errores.push(...await limpiarArchivos(recursos.archivos));
        throw agregarErroresLimpieza(
            errorActualizacion?.message || "No tienes permiso para editar este libro o el registro ya no existe.",
            errores
        );
    }

    const relacionesEliminadas = [];
    for (const relacion of relacionesActuales) {
        if (relacion.category_id === datos.categoryId) continue;
        const { error } = await supabase
            .from("book_categories")
            .delete()
            .eq("book_id", id)
            .eq("category_id", relacion.category_id);
        if (error) {
            const { error: errorRollback } = await supabase.from("books").update({
                title: existente.title,
                author: existente.author,
                publisher: existente.publisher,
                publication_year: existente.publication_year,
                description: existente.description,
                cover_path: existente.cover_path,
                resource_type: existente.resource_type,
                resource_url: existente.resource_url,
                resource_path: existente.resource_path
            }).eq("id", id);
            const errores = [];
            if (errorRollback) errores.push(`No se pudieron revertir los datos del libro: ${errorRollback.message}`);
            for (const categoriaEliminada of relacionesEliminadas) {
                const { error: errorRestauracion } = await supabase
                    .from("book_categories")
                    .insert({ book_id: id, category_id: categoriaEliminada });
                if (errorRestauracion) {
                    errores.push(`No se pudo restaurar la relación con el género ${categoriaEliminada}: ${errorRestauracion.message}`);
                }
            }
            if (relacionNuevaInsertada) {
                const { error: errorGenero } = await supabase
                    .from("book_categories")
                    .delete()
                    .eq("book_id", id)
                    .eq("category_id", datos.categoryId);
                if (errorGenero) errores.push(`No se pudo revertir el género: ${errorGenero.message}`);
            }
            if (!errorRollback) errores.push(...await limpiarArchivos(recursos.archivos));
            throw agregarErroresLimpieza(error.message, errores);
        }
        relacionesEliminadas.push(relacion.category_id);
    }

    const archivosAnteriores = [];
    if (recursos.portada && existente.cover_path !== recursos.portada.path &&
        esRutaPropia(existente.cover_path, usuario.id)) {
        archivosAnteriores.push({ bucket: "book-covers", path: existente.cover_path });
    }
    if (existente.resource_path && nuevosDatos.resource_path !== existente.resource_path &&
        esRutaPropia(existente.resource_path, usuario.id)) {
        archivosAnteriores.push({ bucket: "book-pdfs", path: existente.resource_path });
    }
    const erroresLimpieza = await limpiarArchivos(archivosAnteriores);
    return {
        warning: erroresLimpieza.length
            ? `Los cambios se guardaron, pero no se pudieron eliminar algunos archivos anteriores: ${erroresLimpieza.join("; ")}`
            : null
    };
}

/** Elimina un libro propio. La clave foránea elimina sus relaciones. */
export async function eliminarLibro(id) {
    const usuario = await obtenerUsuarioAutenticado();
    const { data: existente, error: errorConsulta } = await supabase
        .from("books")
        .select("id, cover_path, resource_path")
        .eq("id", id)
        .maybeSingle();
    if (errorConsulta) throw errorConsulta;
    if (!existente) throw new Error("No se encontró el libro o no tienes permiso para eliminarlo.");

    const { data, error } = await supabase
        .from("books")
        .delete()
        .eq("id", id)
        .select("id")
        .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("No se encontró el libro o no tienes permiso para eliminarlo.");

    const archivos = [];
    if (esRutaPropia(existente.cover_path, usuario.id)) {
        archivos.push({ bucket: "book-covers", path: existente.cover_path });
    }
    if (esRutaPropia(existente.resource_path, usuario.id)) {
        archivos.push({ bucket: "book-pdfs", path: existente.resource_path });
    }
    const erroresLimpieza = await limpiarArchivos(archivos);
    return {
        warning: erroresLimpieza.length
            ? `El libro se eliminó, pero no se pudieron limpiar algunos archivos: ${erroresLimpieza.join("; ")}`
            : null
    };
}
