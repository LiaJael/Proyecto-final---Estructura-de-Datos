import { registrarUsuario } from "../services/authService.js";

const formulario = document.getElementById("registroForm");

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
            alert("Las contraseñas no coinciden.");
            return;
        }

        const boton = formulario.querySelector('button[type="submit"]');
        const textoOriginal = boton.innerHTML;

        boton.disabled = true;
        boton.textContent = "Creando cuenta...";

        try {
            const data = await registrarUsuario({ nombre, email, password });

            if (data.session) {
                alert("¡Tu cuenta ha sido creada correctamente!");
                window.location.href = "./login.html";
            } else {
                alert( "Tu cuenta fue creada. Revisa tu correo electrónico para confirmar el registro antes de iniciar sesión." );
                formulario.reset();
            }

        } catch (error) {

            console.error("Error al registrar usuario:", error);
            const mensaje = error.message.toLowerCase();

            if (mensaje.includes("email address not authorized")) {
                alert("El servicio de correo de prueba de Supabase no está autorizado para enviar a esta dirección. Necesitaremos configurar SMTP o utilizar un correo autorizado.");
            } else if (mensaje.includes("already registered")) {
                alert("Este correo ya tiene una cuenta registrada.");
            } else {
                alert("No se pudo completar el registro: " + error.message);
            }

        } finally {
            boton.disabled = false;
            boton.innerHTML = textoOriginal;
        }

    });

}