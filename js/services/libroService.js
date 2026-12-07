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

function normalizarIds(ids) {
    return [...new Set((Array.isArray(ids) ? ids : [ids])
        .map((id) => String(id || "").trim())
        .filter(Boolean))];
}

const MIN_ETIQUETAS_LIBRO = 3;
const MAX_ETIQUETAS_LIBRO = 8;

function normalizarNombreTema(valor) {
    return String(valor ?? "").trim().replace(/\s+/g, " ");
}

function claveNombreTema(valor) {
    return normalizarNombreTema(valor).toLocaleLowerCase("es");
}

function obtenerClasificacionesSeleccionadas(datos) {
    return {
        categoriaPrincipalId: String(datos.categoriaPrincipalId || "").trim(),
        generoIds: normalizarIds(datos.generoIds)
    };
}

function validarClasificacionesBase(datos, clasificaciones) {
    const seleccionadas = obtenerClasificacionesSeleccionadas(datos);
    if (!seleccionadas.categoriaPrincipalId) throw new Error("Selecciona una categoría principal.");
    if (!seleccionadas.generoIds.length) throw new Error("Selecciona al menos un género literario.");

    const porId = new Map(clasificaciones.map((clasificacion) => [
        String(clasificacion.id), clasificacion
    ]));
    const validarTipo = (id, tipo, etiqueta) => {
        const clasificacion = porId.get(id);
        if (!clasificacion || clasificacion.category_type !== tipo) {
            throw new Error(`La selección de ${etiqueta} no corresponde al tipo de clasificación permitido.`);
        }
    };

    validarTipo(seleccionadas.categoriaPrincipalId, "category", "categoría principal");
    seleccionadas.generoIds.forEach((id) => validarTipo(id, "genre", "género"));

    if (new Set([seleccionadas.categoriaPrincipalId, ...seleccionadas.generoIds]).size !==
        1 + seleccionadas.generoIds.length) {
        throw new Error("Una clasificación no puede pertenecer a más de un grupo.");
    }
    return seleccionadas;
}

/**
 * Resuelve etiquetas existentes o crea las nuevas como topics.
 * La política RLS permite INSERT únicamente con category_type='topic'.
 */
async function resolverTemasSeleccionados(temasSeleccionados, clasificaciones) {
    const temasEntrada = Array.isArray(temasSeleccionados) ? temasSeleccionados : [];
    if (temasEntrada.length < MIN_ETIQUETAS_LIBRO) {
        throw new Error(`Agrega al menos ${MIN_ETIQUETAS_LIBRO} etiquetas temáticas al libro.`);
    }
    if (temasEntrada.length > MAX_ETIQUETAS_LIBRO) {
        throw new Error(`Puedes asociar como máximo ${MAX_ETIQUETAS_LIBRO} etiquetas por libro.`);
    }

    const temasExistentes = clasificaciones.filter((item) => item.category_type === "topic");
    const porId = new Map(temasExistentes.map((item) => [String(item.id), item]));
    const porNombre = new Map(temasExistentes.map((item) => [claveNombreTema(item.name), item]));
    const resultado = [];
    const nombresUsados = new Set();

    for (const elemento of temasEntrada) {
        const id = typeof elemento === "string" ? elemento.trim() : String(elemento?.id || "").trim();
        const nombreEntrada = typeof elemento === "object" && elemento !== null
            ? normalizarNombreTema(elemento.name)
            : "";
        let tema = id ? porId.get(id) : null;

        if (id && !tema) {
            throw new Error("Una de las etiquetas seleccionadas ya no está disponible. Actualiza la página e inténtalo de nuevo.");
        }

        if (!tema && nombreEntrada) {
            if (nombreEntrada.length < 2 || nombreEntrada.length > 50) {
                throw new Error("Cada etiqueta debe tener entre 2 y 50 caracteres.");
            }
            if (/[\u0000-\u001F\u007F]/.test(nombreEntrada)) {
                throw new Error("Las etiquetas no pueden contener caracteres de control.");
            }

            const clave = claveNombreTema(nombreEntrada);
            tema = porNombre.get(clave);

            if (!tema) {
                const { data, error } = await supabase
                    .from("categories")
                    .insert({ name: nombreEntrada, category_type: "topic" })
                    .select("id, name, category_type")
                    .single();

                if (error && error.code !== "23505") throw error;

                if (data) {
                    tema = data;
                } else {
                    // Otra persona pudo crear la misma etiqueta al mismo tiempo.
                    const actualizadas = await obtenerClasificaciones();
                    tema = actualizadas.find((item) =>
                        item.category_type === "topic" && claveNombreTema(item.name) === clave
                    );
                    if (!tema) throw error || new Error("No se pudo recuperar la etiqueta recién creada.");
                }

                porId.set(String(tema.id), tema);
                porNombre.set(clave, tema);
            }
        }

        if (!tema) throw new Error("Hay una etiqueta vacía o inválida.");
        const clave = claveNombreTema(tema.name);
        if (nombresUsados.has(clave)) {
            throw new Error(`La etiqueta «${tema.name}» está repetida. Elimina el duplicado.`);
        }
        nombresUsados.add(clave);
        resultado.push(String(tema.id));
    }

    if (resultado.length < MIN_ETIQUETAS_LIBRO) {
        throw new Error(`Agrega al menos ${MIN_ETIQUETAS_LIBRO} etiquetas temáticas al libro.`);
    }
    if (resultado.length > MAX_ETIQUETAS_LIBRO) {
        throw new Error(`Puedes asociar como máximo ${MAX_ETIQUETAS_LIBRO} etiquetas por libro.`);
    }
    return resultado;
}

async function validarYResolverClasificaciones(datos, clasificaciones) {
    const base = validarClasificacionesBase(datos, clasificaciones);
    const temasSeleccionados = datos.temasSeleccionados ??
        normalizarIds(datos.temaIds).map((id) => ({ id }));
    const temaIds = await resolverTemasSeleccionados(temasSeleccionados, clasificaciones);
    const ids = [base.categoriaPrincipalId, ...base.generoIds, ...temaIds];
    if (new Set(ids).size !== ids.length) {
        throw new Error("Una clasificación no puede pertenecer a más de un grupo.");
    }
    return { ...base, temaIds };
}

function relacionesDeClasificaciones(bookId, seleccionadas) {
    return [
        seleccionadas.categoriaPrincipalId,
        ...seleccionadas.generoIds,
        ...seleccionadas.temaIds
    ].map((categoryId) => ({ book_id: bookId, category_id: categoryId }));
}

function idsDeRelaciones(relaciones) {
    return new Set(relaciones.map((relacion) => String(relacion.category_id)));
}

function datosDeLibroAnterior(existente) {
    return {
        title: existente.title,
        author: existente.author,
        publisher: existente.publisher,
        publication_year: existente.publication_year,
        description: existente.description,
        cover_path: existente.cover_path,
        resource_type: existente.resource_type,
        resource_url: existente.resource_url,
        resource_path: existente.resource_path
    };
}

async function revertirRelaciones(id, agregadas, eliminadas) {
    const errores = [];
    if (agregadas.length) {
        const { error } = await supabase.from("book_categories")
            .delete().eq("book_id", id).in("category_id", agregadas);
        if (error) errores.push(`No se pudieron revertir las relaciones nuevas: ${error.message}`);
    }
    if (eliminadas.length) {
        const { error } = await supabase.from("book_categories")
            .insert(eliminadas.map((categoryId) => ({ book_id: id, category_id: categoryId })));
        if (error) errores.push(`No se pudieron restaurar las relaciones eliminadas: ${error.message}`);
    }
    return errores;
}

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

/** Obtiene las clasificaciones disponibles en categories. */
export async function obtenerClasificaciones() {
    const { data, error } = await supabase
        .from("categories")
        .select("id, name, category_type")
        .order("category_type")
        .order("name");
    if (error) throw error;
    return data;
}

export const obtenerGeneros = async () => {
    const clasificaciones = await obtenerClasificaciones();
    return clasificaciones.filter((clasificacion) => clasificacion.category_type === "genre");
};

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

/** Registra un libro y todas sus clasificaciones. */
export async function crearLibro(datos) {
    validarDatosLibro(datos);
    const usuario = await obtenerUsuarioAutenticado();
    const clasificaciones = await obtenerClasificaciones();
    const seleccionadas = await validarYResolverClasificaciones(datos, clasificaciones);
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
        .insert(relacionesDeClasificaciones(libro.id, seleccionadas));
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
        throw agregarErroresLimpieza(`No se pudieron asociar las clasificaciones: ${errorRelacion.message}`, errores);
    }
    return libro.id;
}

/** Actualiza los campos permitidos de un libro propio y sincroniza sus clasificaciones. */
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

    const clasificaciones = await obtenerClasificaciones();
    const seleccionadas = await validarYResolverClasificaciones(datos, clasificaciones);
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

    const actuales = idsDeRelaciones(relacionesActuales);
    const deseadas = idsDeRelaciones(relacionesDeClasificaciones(id, seleccionadas));
    const relacionesAgregadas = [...deseadas].filter((categoryId) => !actuales.has(categoryId));
    const relacionesEliminadas = [...actuales].filter((categoryId) => !deseadas.has(categoryId));

    if (relacionesAgregadas.length) {
        const { error } = await supabase.from("book_categories").insert(
            relacionesAgregadas.map((categoryId) => ({ book_id: id, category_id: categoryId }))
        );
        if (error) {
            const errores = await limpiarArchivos(recursos.archivos);
            throw agregarErroresLimpieza(error.message, errores);
        }
    }

    const { data: libroActualizado, error: errorActualizacion } = await supabase
        .from("books")
        .update(nuevosDatos)
        .eq("id", id)
        .select("id")
        .maybeSingle();
    if (errorActualizacion || !libroActualizado) {
        const errores = [];
        errores.push(...await revertirRelaciones(id, relacionesAgregadas, []));
        errores.push(...await limpiarArchivos(recursos.archivos));
        throw agregarErroresLimpieza(
            errorActualizacion?.message || "No tienes permiso para editar este libro o el registro ya no existe.",
            errores
        );
    }

    const relacionesEliminadasAplicadas = [];
    for (const categoryId of relacionesEliminadas) {
        const { error } = await supabase
            .from("book_categories")
            .delete()
            .eq("book_id", id)
            .eq("category_id", categoryId);
        if (error) {
            const { error: errorRollback } = await supabase.from("books").update({
                ...datosDeLibroAnterior(existente)
            }).eq("id", id);
            const errores = errorRollback
                ? [`No se pudieron revertir los datos del libro: ${errorRollback.message}`]
                : [];
            errores.push(...await revertirRelaciones(id, relacionesAgregadas, relacionesEliminadasAplicadas));
            if (!errorRollback) errores.push(...await limpiarArchivos(recursos.archivos));
            throw agregarErroresLimpieza(error.message, errores);
        }
        relacionesEliminadasAplicadas.push(categoryId);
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
