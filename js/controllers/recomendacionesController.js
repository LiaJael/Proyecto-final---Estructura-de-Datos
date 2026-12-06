import { obtenerLibros } from "../services/libroService.js";
import { supabase } from "../config/supabaseClient.js";

const CLAVE_PREFERENCIAS = "oliva_pergamino_intereses_v1";
const panel = document.querySelector(".recommendation-panel");

function obtenerPreferencias(usuarioId) {
    try {
        const datos = JSON.parse(localStorage.getItem(CLAVE_PREFERENCIAS) || "{}");
        return datos[usuarioId] || { generos: [], autores: "" };
    } catch {
        return { generos: [], autores: "" };
    }
}

function portadaUrl(ruta, supabaseClient) {
    if (!ruta) return "";
    if (/^https?:\/\//i.test(ruta)) return ruta;
    return supabaseClient.storage.from("book-covers").getPublicUrl(ruta).data.publicUrl;
}

function crearTarjeta(libro, supabaseClient) {
    const tarjeta = document.createElement("article");
    tarjeta.className = "book-card recommendation-card";
    const enlace = document.createElement("a");
    enlace.className = "book-card-cover";
    enlace.href = `detalle-libro.html?id=${encodeURIComponent(libro.id)}`;
    const url = portadaUrl(libro.portada, supabaseClient);
    if (url) {
        const imagen = document.createElement("img");
        imagen.src = url;
        imagen.alt = `Portada de ${libro.titulo}`;
        imagen.loading = "lazy";
        enlace.appendChild(imagen);
    } else {
        const placeholder = document.createElement("span");
        placeholder.className = "book-cover-placeholder";
        placeholder.innerHTML = '<i class="fa-solid fa-book-open" aria-hidden="true"></i>';
        enlace.appendChild(placeholder);
    }

    const info = document.createElement("div");
    info.className = "book-card-info";
    const genero = document.createElement("span");
    genero.className = "book-category";
    genero.textContent = libro.nombreGenero.toLocaleUpperCase("es");
    const titulo = document.createElement("h3");
    const tituloLink = document.createElement("a");
    tituloLink.href = enlace.href;
    tituloLink.textContent = libro.titulo;
    titulo.appendChild(tituloLink);
    const autor = document.createElement("p");
    autor.textContent = libro.autor;
    const acciones = document.createElement("div");
    acciones.className = "book-card-actions";
    const consultar = document.createElement("a");
    consultar.className = "btn-secondary";
    consultar.href = enlace.href;
    consultar.textContent = "Consultar libro";
    acciones.appendChild(consultar);
    info.append(genero, titulo, autor, acciones);
    tarjeta.append(enlace, info);
    return tarjeta;
}

async function iniciarRecomendaciones() {
    if (!panel) return;
    const grid = document.getElementById("recomendacionesLibros");
    const texto = document.getElementById("textoRecomendaciones");
    if (!grid || !texto) return;

    try {
        const [{ data: { user } }, libros] = await Promise.all([
            supabase.auth.getUser(),
            obtenerLibros()
        ]);
        const preferencias = user ? obtenerPreferencias(user.id) : { generos: [], autores: "" };
        const generos = (preferencias.generos || []).map((valor) => valor.toLocaleLowerCase("es"));
        const autores = (preferencias.autores || "").split(",").map((valor) => valor.trim().toLocaleLowerCase("es")).filter(Boolean);

        let sugeridos = libros.filter((libro) => {
            const coincideGenero = generos.includes((libro.nombreGenero || "").toLocaleLowerCase("es"));
            const coincideAutor = autores.some((autor) => (libro.autor || "").toLocaleLowerCase("es").includes(autor));
            return coincideGenero || coincideAutor;
        });

        if (sugeridos.length) {
            texto.textContent = "Elegimos estas lecturas según los géneros y autores que guardaste en tu perfil.";
        } else {
            sugeridos = [...libros].sort((a, b) => new Date(b.fechaCreacion || 0) - new Date(a.fechaCreacion || 0)).slice(0, 3);
            texto.textContent = generos.length || autores.length
                ? "Aún no encontramos coincidencias exactas con tus intereses. Mira estos libros recientes mientras tanto."
                : "Guarda tus géneros y autores favoritos en tu perfil para recibir sugerencias más cercanas a tus gustos.";
        }

        sugeridos = sugeridos.slice(0, 3);
        grid.replaceChildren();
        sugeridos.forEach((libro) => grid.appendChild(crearTarjeta(libro, supabase)));
        if (!sugeridos.length) {
            const mensaje = document.createElement("p");
            mensaje.className = "recommendation-empty";
            mensaje.textContent = "Todavía no hay libros disponibles para recomendar.";
            grid.appendChild(mensaje);
        }
    } catch (error) {
        console.error("No se pudieron cargar las recomendaciones:", error);
        texto.textContent = "No fue posible cargar las recomendaciones en este momento.";
    }
}

iniciarRecomendaciones();
