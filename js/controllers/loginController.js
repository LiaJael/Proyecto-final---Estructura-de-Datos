import { iniciarSesion } from "../services/authService.js";

const formulario = document.getElementById("loginForm");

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
            const data = await iniciarSesion({ email, password});
            alert("¡Bienvenida a Oliva & Pergamino!");
            window.location.href = "../index.html";

        } catch (error) {
            console.error("Error al iniciar sesión:", error);
            alert("No se pudo iniciar sesión. Comprueba tu correo, contraseña y que hayas confirmado tu correo electrónico. " + error.message);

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
