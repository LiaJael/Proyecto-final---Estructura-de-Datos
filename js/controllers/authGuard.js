import { cerrarSesion, obtenerSesionActual } from "../services/authService.js";
import { error as mostrarError } from "../services/alertasService.js";

let sesionProtegidaPromise;

export function obtenerSesionProtegida() {
    if (!sesionProtegidaPromise) {
        sesionProtegidaPromise = obtenerSesionActual();
    }

    return sesionProtegidaPromise;
}

function cargarScriptClasico(src) {
    return new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = src;
        script.async = false;
        script.addEventListener("load", resolve, { once: true });
        script.addEventListener("error", () => {
            reject(new Error(`No se pudo cargar el archivo requerido: ${src}`));
        }, { once: true });
        document.body.appendChild(script);
    });
}

function conectarCierreSesion(urlLogin) {
    let cierreEnCurso = false;

    document.querySelectorAll("[data-cerrar-sesion]").forEach((control) => {
        control.addEventListener("click", async (event) => {
            event.preventDefault();
            if (cierreEnCurso) return;

            cierreEnCurso = true;
            control.setAttribute("aria-disabled", "true");

            try {
                await cerrarSesion();
                window.location.replace(urlLogin);
            } catch (error) {
                console.error("No se pudo cerrar la sesión:", error);
                mostrarError("No se pudo cerrar la sesión. Inténtalo de nuevo.");
                cierreEnCurso = false;
                control.removeAttribute("aria-disabled");
            }
        });
    });
}

export async function iniciarPaginaPrivada({ loginUrl, scripts = [] } = {}) {
    if (!loginUrl) {
        throw new Error("Se requiere la ruta del login para proteger esta página.");
    }

    const urlLogin = new URL(loginUrl, document.baseURI).href;
    let sesion;

    try {
        sesion = await obtenerSesionProtegida();
    } catch (error) {
        console.error("No se pudo verificar la sesión:", error);
        mostrarError("No fue posible verificar tu sesión. Comprueba tu conexión e inténtalo de nuevo.");
        return null;
    }

    if (!sesion?.user?.id) {
        window.location.replace(urlLogin);
        return null;
    }

    conectarCierreSesion(urlLogin);

    try {
        for (const archivo of scripts) {
            if (!archivo?.src || !["module", "classic"].includes(archivo.type)) {
                throw new Error("La lista de scripts privados contiene una entrada inválida.");
            }

            const src = new URL(archivo.src, document.baseURI).href;
            if (archivo.type === "module") {
                await import(src);
            } else {
                await cargarScriptClasico(src);
            }
        }
    } catch (error) {
        console.error("No se pudieron iniciar las funciones privadas:", error);
        mostrarError("No se pudieron cargar las funciones de esta página. Recarga e inténtalo de nuevo.");
        return null;
    }

    document.body.hidden = false;
    return sesion;
}
