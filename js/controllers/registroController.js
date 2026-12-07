import { registrarUsuario } from "../services/authService.js";
import {
    advertencia as mostrarAdvertencia,
    informacion as mostrarInformacion
} from "../services/alertasService.js";

const formulario = document.getElementById("registroForm");
const MENSAJE_REGISTRO_NEUTRAL =
    "No pudimos confirmar el resultado del registro. Si ya tienes una cuenta, puedes iniciar sesión; si no, inténtalo de nuevo más tarde.";

if (formulario) {

    formulario.addEventListener("submit", async (event) => {

        event.preventDefault();

        // Obtener información del formulario
        const nombre = document.getElementById("nombre").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const confirmarPassword = document.getElementById("confirmarPassword").value;

        // Comprobar que las contraseñas coincidan
        if (password !== confirmarPassword) {
            mostrarAdvertencia("Las contraseñas no coinciden.");
            return;
        }

        const boton = formulario.querySelector('button[type="submit"]');
        const textoOriginal = boton.innerHTML;

        boton.disabled = true;
        boton.textContent = "Creando cuenta...";

        try {
            const data = await registrarUsuario({ nombre, email, password });
            const usuario = data?.user;
            const identidades = usuario?.identities;

            if (!usuario?.id || !Array.isArray(identidades) || identidades.length === 0) {
                mostrarInformacion(MENSAJE_REGISTRO_NEUTRAL);
                return;
            }

            const usuarioSesionId = data?.session?.user?.id;
            if (usuarioSesionId && usuarioSesionId === usuario.id) {
                window.location.replace("../index.html");
            } else if (!data?.session) {
                mostrarInformacion(
                    "Supabase recibió la solicitud. Revisa tu correo para completar la confirmación antes de iniciar sesión."
                );
                formulario.reset();
            } else {
                mostrarInformacion(MENSAJE_REGISTRO_NEUTRAL);
            }

        } catch (error) {

            console.error("Error al registrar usuario:", error);
            mostrarInformacion(MENSAJE_REGISTRO_NEUTRAL);

        } finally {
            boton.disabled = false;
            boton.innerHTML = textoOriginal;
        }

    });

}
