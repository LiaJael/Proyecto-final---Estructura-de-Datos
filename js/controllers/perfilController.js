import { supabase } from "../config/supabaseClient.js";

const CLAVE_PREFERENCIAS = "oliva_pergamino_intereses_v1";
const formPerfil = document.getElementById("perfilForm");
const formIntereses = document.getElementById("interesesForm");

function leerPreferencias(usuarioId) {
    try {
        const datos = JSON.parse(localStorage.getItem(CLAVE_PREFERENCIAS) || "{}");
        return datos[usuarioId] || { generos: [], autores: "" };
    } catch {
        return { generos: [], autores: "" };
    }
}

function guardarPreferencias(usuarioId, preferencias) {
    let datos = {};
    try { datos = JSON.parse(localStorage.getItem(CLAVE_PREFERENCIAS) || "{}"); } catch { datos = {}; }
    datos[usuarioId] = preferencias;
    localStorage.setItem(CLAVE_PREFERENCIAS, JSON.stringify(datos));
}

async function iniciarPerfil() {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) throw error;
    if (!user) {
        window.location.href = "login.html";
        return;
    }

    const metadata = user.user_metadata || {};
    const nombre = metadata.display_name || user.email?.split("@")[0] || "Lector";
    document.getElementById("nombrePerfil").textContent = nombre;
    document.getElementById("correoPerfil").textContent = user.email || "";
    document.getElementById("nombrePublico").value = metadata.display_name || "";
    document.getElementById("biografia").value = metadata.bio || "";
    document.getElementById("avatarUrl").value = metadata.avatar_url || "";
    document.getElementById("biografiaActual").textContent = metadata.bio || "Cada lectura deja una huella.";

    const preferencias = leerPreferencias(user.id);
    document.querySelectorAll('input[name="intereses"]').forEach((checkbox) => {
        checkbox.checked = preferencias.generos.includes(checkbox.value);
    });
    document.getElementById("autoresFavoritos").value = preferencias.autores || "";

    formPerfil.addEventListener("submit", async (event) => {
        event.preventDefault();
        const display_name = document.getElementById("nombrePublico").value.trim();
        const bio = document.getElementById("biografia").value.trim();
        const avatar_url = document.getElementById("avatarUrl").value.trim();
        if (!display_name) return alert("Escribe un nombre visible.");

        const { error: errorActualizacion } = await supabase.auth.updateUser({
            data: { display_name, bio, avatar_url }
        });
        if (errorActualizacion) return alert(`No se pudo actualizar el perfil: ${errorActualizacion.message}`);

        document.getElementById("nombrePerfil").textContent = display_name;
        document.getElementById("biografiaActual").textContent = bio || "Cada lectura deja una huella.";
        alert("Tu información de perfil se actualizó correctamente.");
    });

    formIntereses.addEventListener("submit", (event) => {
        event.preventDefault();
        const generos = [...document.querySelectorAll('input[name="intereses"]:checked')].map((input) => input.value);
        const autores = document.getElementById("autoresFavoritos").value.trim();
        guardarPreferencias(user.id, { generos, autores });
        alert("Tus preferencias se guardaron. Las usaremos para sugerirte lecturas en el catálogo.");
    });
}

if (formPerfil && formIntereses) {
    iniciarPerfil().catch((error) => {
        console.error("Error al cargar el perfil:", error);
        alert("No fue posible cargar tu perfil. Inicia sesión nuevamente.");
    });
}
