import { iniciarSesion } from "../services/authService.js";
import { error as mostrarError } from "../services/alertasService.js";

const formulario = document.getElementById("loginForm");

function mensajeErrorLogin(error) {
    if (error?.code === "email_not_confirmed") {
        return "Confirma tu correo electrónico antes de iniciar sesión.";
    }

    if (error?.code === "invalid_credentials") {
        return "El correo o la contraseña no son correctos.";
    }

    return "No se pudo iniciar sesión. Revisa tus datos e inténtalo de nuevo.";
}

if (formulario) {

    formulario.addEventListener("submit", async (event) => {

        event.preventDefault();
        const email = document.getElementById("correo").value.trim();
        const password = document.getElementById("contrasena").value;
        const boton = formulario.querySelector('button[type="submit"]');
        const textoOriginal = boton.innerHTML;
        boton.disabled = true;
        boton.textContent = "Iniciando sesión...";

        try {
            const data = await iniciarSesion({ email, password });
            const usuarioId = data?.session?.user?.id;

            if (!usuarioId) {
                mostrarError("Supabase no devolvió una sesión válida. Inténtalo de nuevo.");
                return;
            }

            window.location.replace("../index.html");

        } catch (error) {
            console.error("Error al iniciar sesión:", error);
            mostrarError(mensajeErrorLogin(error));

        } finally {
            boton.disabled = false;
            boton.innerHTML = textoOriginal;
        }
    });
}

// Mostrar u ocultar contraseña
const botonMostrar = document.getElementById("togglePassword");
const campoPassword = document.getElementById("contrasena");

if (botonMostrar && campoPassword) {

    botonMostrar.addEventListener("click", () => {

        const estaOculta = campoPassword.type === "password";
        campoPassword.type = estaOculta ? "text" : "password";

        botonMostrar.setAttribute("aria-label", estaOculta ? "Ocultar contraseña" : "Mostrar contraseña" );
        const icono = botonMostrar.querySelector("i");

        if (icono) {
            icono.classList.toggle("fa-eye", !estaOculta);
            icono.classList.toggle("fa-eye-slash", estaOculta);
        }
    });

}
