import { obtenerSesionProtegida } from "./controllers/authGuard.js";

const sesion = await obtenerSesionProtegida();
const usuario = sesion?.user;

if (!usuario?.id) {
    throw new Error("No se encontró una sesión válida para mostrar la página principal.");
}

const bienvenida = document.getElementById("bienvenidaUsuario");
const avatar = document.getElementById("avatarUsuario");

if (!bienvenida || !avatar) {
    throw new Error("No se encontraron los elementos de identidad del usuario en la página principal.");
}

const metadata = usuario.user_metadata || {};
const correo = typeof usuario.email === "string" ? usuario.email : "";
const nombre = typeof metadata.display_name === "string" && metadata.display_name.trim()
    ? metadata.display_name.trim()
    : correo.split("@")[0] || "Lector";

bienvenida.textContent = `¡Hola, ${nombre}!`;

function mostrarIniciales() {
    const iniciales = nombre
        .split(/[\s._-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((parte) => parte[0])
        .join("")
        .toLocaleUpperCase("es") || "L";

    avatar.replaceChildren(document.createTextNode(iniciales));
    avatar.setAttribute("aria-label", `Iniciales de ${nombre}`);
}

const avatarMetadata = typeof metadata.avatar_url === "string"
    ? metadata.avatar_url.trim()
    : "";
let urlAvatar = null;

if (avatarMetadata) {
    try {
        const url = new URL(avatarMetadata, window.location.href);
        if (url.protocol === "https:" || url.protocol === "http:") {
            urlAvatar = url.href;
        }
    } catch (error) {
        console.warn("La URL del avatar del perfil no es válida:", error);
    }
}

if (urlAvatar) {
    const imagen = document.createElement("img");
    imagen.src = urlAvatar;
    imagen.alt = `Fotografía de ${nombre}`;
    imagen.width = 39;
    imagen.height = 39;
    imagen.style.objectFit = "cover";
    imagen.style.borderRadius = "inherit";
    imagen.addEventListener("error", mostrarIniciales, { once: true });
    avatar.replaceChildren(imagen);
    avatar.setAttribute("aria-label", `Fotografía de ${nombre}`);
} else {
    mostrarIniciales();
}
