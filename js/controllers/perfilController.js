import { supabase } from "../config/supabaseClient.js";
import {
    advertencia as mostrarAdvertencia,
    error as mostrarError,
    exito as mostrarExito
} from "../services/alertasService.js";

const formPerfil = document.getElementById("perfilForm");
const formIntereses = document.getElementById("interesesForm");
const campoFoto = document.getElementById("fotoPerfil");
const avatar = document.getElementById("avatarPerfil");
const opcionesIntereses = document.querySelector(".interest-options");
const tiposImagen = new Set(["image/jpeg", "image/png", "image/webp"]);
const maximoImagen = 5 * 1024 * 1024;
let usuarioActual = null;
let perfilActual = null;
let categorias = [];
let interesesActuales = new Set();
let urlTemporalFoto = null;

function urlAvatar(ruta) {
    if (!ruta) return "";
    if (/^(https?:\/\/|blob:)/i.test(ruta)) return ruta;
    return supabase.storage.from("avatars").getPublicUrl(ruta).data.publicUrl;
}

function mostrarAvatar(ruta) {
    if (!avatar) return;
    const url = urlAvatar(ruta);
    if (!url) {
        avatar.replaceChildren();
        const icono = document.createElement("i");
        icono.className = "fa-regular fa-user";
        avatar.appendChild(icono);
        return;
    }

    const imagen = document.createElement("img");
    imagen.src = url;
    imagen.alt = "Fotografía de perfil";
    avatar.replaceChildren(imagen);
}

function renderizarIntereses(seleccionados) {
    opcionesIntereses.replaceChildren();
    categorias.forEach((categoria) => {
        const etiqueta = document.createElement("label");
        const casilla = document.createElement("input");
        casilla.type = "checkbox";
        casilla.name = "intereses";
        casilla.value = categoria.id;
        casilla.checked = seleccionados.has(categoria.id);
        etiqueta.append(casilla, document.createTextNode(` ${categoria.name}`));
        opcionesIntereses.appendChild(etiqueta);
    });
}

async function subirFotografia(archivo) {
    if (!archivo) return null;
    if (!tiposImagen.has(archivo.type)) {
        throw new Error("La fotografía debe estar en formato JPG, PNG o WebP.");
    }
    if (archivo.size > maximoImagen) {
        throw new Error("La fotografía no puede superar los 5 MB.");
    }

    const extension = archivo.type === "image/jpeg" ? "jpg"
        : archivo.type === "image/png" ? "png" : "webp";
    const sufijo = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const ruta = `${usuarioActual.id}/${sufijo}.${extension}`;
    const { error } = await supabase.storage
        .from("avatars")
        .upload(ruta, archivo, { contentType: archivo.type, cacheControl: "3600", upsert: false });
    if (error) throw error;
    return ruta;
}

async function eliminarFotografiaTemporal(ruta) {
    if (!ruta) return null;
    const { error } = await supabase.storage.from("avatars").remove([ruta]);
    if (error) {
        console.error("No se pudo limpiar la fotografía cargada sin asociar:", error);
        return error;
    }
    return null;
}

async function cargarPerfil() {
    const { data: usuarioData, error: errorUsuario } = await supabase.auth.getUser();
    if (errorUsuario) throw errorUsuario;
    if (!usuarioData.user) throw new Error("Debes iniciar sesión para consultar tu perfil.");
    usuarioActual = usuarioData.user;

    const [respuestaPerfil, respuestaCategorias, respuestaIntereses, respuestaSeguidores, respuestaSiguiendo, respuestaLeidos] = await Promise.all([
        supabase
            .from("profiles")
            .select("id, display_name, bio, avatar_path, favorite_authors")
            .eq("id", usuarioActual.id)
            .maybeSingle(),
        supabase
            .from("categories")
            .select("id, name, category_type")
            .in("category_type", ["genre", "topic"])
            .order("name"),
        supabase
            .from("user_interests")
            .select("category_id")
            .eq("user_id", usuarioActual.id),
        supabase.from("follows").select("follower_id", { count: "exact", head: true })
            .eq("followed_id", usuarioActual.id),
        supabase.from("follows").select("followed_id", { count: "exact", head: true })
            .eq("follower_id", usuarioActual.id),
        supabase.from("reading_history").select("book_id", { count: "exact", head: true })
            .eq("user_id", usuarioActual.id)
    ]);

    for (const respuesta of [
        respuestaPerfil,
        respuestaCategorias,
        respuestaIntereses,
        respuestaSeguidores,
        respuestaSiguiendo,
        respuestaLeidos
    ]) {
        if (respuesta.error) throw respuesta.error;
    }
    if (!respuestaPerfil.data) {
        throw new Error("No existe un perfil asociado a esta cuenta. Verifica el trigger de creación de perfiles de Supabase.");
    }

    perfilActual = respuestaPerfil.data;
    categorias = respuestaCategorias.data;
    interesesActuales = new Set(respuestaIntereses.data.map((interes) => interes.category_id));
    const metadata = usuarioActual.user_metadata || {};
    const nombre = perfilActual.display_name || metadata.display_name ||
        usuarioActual.email?.split("@")[0] || "Lector";

    document.getElementById("nombrePerfil").textContent = nombre;
    document.getElementById("correoPerfil").textContent = usuarioActual.email || "";
    document.getElementById("nombrePublico").value = perfilActual.display_name || "";
    document.getElementById("biografia").value = perfilActual.bio || "";
    document.getElementById("biografiaActual").textContent =
        perfilActual.bio || "Cada lectura deja una huella.";
    document.getElementById("autoresFavoritos").value =
        (perfilActual.favorite_authors || []).join(", ");
    mostrarAvatar(perfilActual.avatar_path || metadata.avatar_url);
    renderizarIntereses(interesesActuales);

    document.getElementById("seguidoresPerfil").textContent = respuestaSeguidores.count || 0;
    document.getElementById("siguiendoPerfil").textContent = respuestaSiguiendo.count || 0;
    document.getElementById("leidosPerfil").textContent = respuestaLeidos.count || 0;
}

async function guardarPerfil(evento) {
    evento.preventDefault();
    const displayName = document.getElementById("nombrePublico").value.trim();
    const bio = document.getElementById("biografia").value.trim();
    const archivo = campoFoto.files?.[0] || null;
    if (!displayName) {
        mostrarAdvertencia("Escribe un nombre visible.");
        return;
    }

    let nuevaRutaAvatar = null;
    const rutaAvatarAnterior = perfilActual.avatar_path;
    try {
        nuevaRutaAvatar = await subirFotografia(archivo);
        const avatarPath = nuevaRutaAvatar || perfilActual.avatar_path;
        const { data, error } = await supabase
            .from("profiles")
            .update({
                display_name: displayName,
                bio: bio || null,
                avatar_path: avatarPath
            })
            .eq("id", usuarioActual.id)
            .select("id, display_name, bio, avatar_path, favorite_authors")
            .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error("No se encontró el perfil o no tienes permiso para modificarlo.");

        perfilActual = data;
        mostrarAvatar(data.avatar_path);
        document.getElementById("nombrePerfil").textContent = data.display_name;
        document.getElementById("biografiaActual").textContent =
            data.bio || "Cada lectura deja una huella.";
        const metadataActual = usuarioActual.user_metadata || {};
        const avatarUrl = urlAvatar(data.avatar_path) || metadataActual.avatar_url || "";
        const { data: actualizacionAuth, error: errorAuth } = await supabase.auth.updateUser({
            data: {
                ...metadataActual,
                display_name: data.display_name,
                bio: data.bio || "",
                avatar_url: avatarUrl
            }
        });
        const mensajes = [];
        if (errorAuth) {
            mensajes.push(`El perfil se guardó, pero no se pudo sincronizar la metadata de Auth: ${errorAuth.message}`);
        } else {
            usuarioActual = actualizacionAuth.user;
            mensajes.push("Tu perfil se actualizó correctamente.");
        }
        let mensajeLimpieza = "";
        if (!errorAuth && nuevaRutaAvatar && rutaAvatarAnterior && rutaAvatarAnterior !== nuevaRutaAvatar &&
            !/^https?:\/\//i.test(rutaAvatarAnterior)) {
            const errorLimpieza = await eliminarFotografiaTemporal(rutaAvatarAnterior);
            if (errorLimpieza) {
                mensajeLimpieza = " El perfil se guardó, pero no se pudo eliminar la fotografía anterior.";
            }
        }
        if (mensajeLimpieza) mensajes.push(mensajeLimpieza.trim());
        mostrarExito(mensajes.join(" "));
        window.dispatchEvent(new CustomEvent("perfil-actualizado"));
        campoFoto.value = "";
    } catch (error) {
        const errorLimpieza = await eliminarFotografiaTemporal(nuevaRutaAvatar);
        const detalleLimpieza = errorLimpieza
            ? " La fotografía cargada quedó sin asociar y requiere limpieza manual."
            : "";
        console.error("No se pudo actualizar el perfil:", error);
        mostrarError(`No se pudo actualizar el perfil: ${error.message}.${detalleLimpieza}`);
    }
}

async function guardarPreferencias(evento) {
    evento.preventDefault();
    const seleccionados = [...document.querySelectorAll('input[name="intereses"]:checked')]
        .map((casilla) => casilla.value)
        .filter((id) => categorias.some((categoria) => categoria.id === id));
    const autores = document.getElementById("autoresFavoritos").value
        .split(",")
        .map((autor) => autor.trim())
        .filter(Boolean);
    const conjuntoSeleccionado = new Set(seleccionados);
    const agregar = seleccionados.filter((id) => !interesesActuales.has(id));
    const quitar = [...interesesActuales].filter((id) => !conjuntoSeleccionado.has(id));

    try {
        const { data: perfilActualizado, error: errorPerfil } = await supabase
            .from("profiles")
            .update({ favorite_authors: autores })
            .eq("id", usuarioActual.id)
            .select("id, display_name, bio, avatar_path, favorite_authors")
            .maybeSingle();
        if (errorPerfil) throw errorPerfil;
        if (!perfilActualizado) throw new Error("No se encontró el perfil para guardar tus autores favoritos.");
        perfilActual = perfilActualizado;

        if (agregar.length > 0) {
            const { error } = await supabase.from("user_interests").insert(
                agregar.map((category_id) => ({ user_id: usuarioActual.id, category_id }))
            );
            if (error) throw error;
        }
        if (quitar.length > 0) {
            const { error } = await supabase
                .from("user_interests")
                .delete()
                .eq("user_id", usuarioActual.id)
                .in("category_id", quitar);
            if (error) throw error;
        }

        interesesActuales = conjuntoSeleccionado;
        mostrarExito("Tus preferencias se guardaron correctamente.");
    } catch (error) {
        console.error("No se pudieron guardar las preferencias:", error);
        try {
            await cargarPerfil();
        } catch (errorRecarga) {
            console.error("No se pudieron recargar las preferencias después del error:", errorRecarga);
        }
        mostrarError(`No se pudieron guardar todas tus preferencias: ${error.message}. Se recargaron los valores confirmados por Supabase.`);
    }
}

campoFoto?.addEventListener("change", () => {
    const archivo = campoFoto.files?.[0];
    if (!archivo || !avatar) return;
    if (urlTemporalFoto) URL.revokeObjectURL(urlTemporalFoto);
    urlTemporalFoto = URL.createObjectURL(archivo);
    mostrarAvatar(urlTemporalFoto);
});

if (formPerfil && formIntereses) {
    cargarPerfil()
        .then(() => {
            formPerfil.addEventListener("submit", guardarPerfil);
            formIntereses.addEventListener("submit", guardarPreferencias);
        })
        .catch((error) => {
            console.error("Error al cargar el perfil:", error);
            mostrarError(`No fue posible cargar tu perfil: ${error.message}`);
        });
}
