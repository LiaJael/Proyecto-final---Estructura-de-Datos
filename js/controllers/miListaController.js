import { listasUsuario } from "../services/listasUsuarioLocal.js";

const contenedor = document.getElementById("misListasContenido");
if (contenedor) {
    const botones = document.querySelectorAll("[data-ver-lista]");
    let listaActual = "favoritos";

    function mostrarError(mensaje) {
        if (window.Swal?.fire) {
            window.Swal.fire({ icon: "error", title: "No se pudo completar la acción", text: mensaje });
        } else {
            window.alert(`No se pudo completar la acción: ${mensaje}`);
        }
    }

    function crearTarjeta(libro, tipo, esPrimero) {
        const articulo = document.createElement("article");
        articulo.className = "book-card lista-book-card";
        const portada = document.createElement("a");
        portada.className = "book-card-cover";
        portada.href = libro.enlace;
        if (libro.portada) {
            const img = document.createElement("img");
            img.src = libro.portada;
            img.alt = `Portada de ${libro.titulo}`;
            img.loading = "lazy";
            portada.appendChild(img);
        } else {
            portada.innerHTML = '<span class="book-cover-placeholder"><i class="fa-solid fa-book-open"></i></span>';
        }

        const info = document.createElement("div");
        info.className = "book-card-info";
        const genero = document.createElement("span");
        genero.className = "book-category";
        genero.textContent = libro.genero;
        const titulo = document.createElement("h3");
        const linkTitulo = document.createElement("a");
        linkTitulo.href = libro.enlace;
        linkTitulo.textContent = libro.titulo;
        titulo.appendChild(linkTitulo);
        const autor = document.createElement("p");
        autor.textContent = libro.autor;
        const acciones = document.createElement("div");
        acciones.className = "book-card-actions";
        const consultar = document.createElement("a");
        consultar.href = libro.enlace;
        consultar.className = "btn-secondary";
        consultar.textContent = "Consultar libro";

        const quitar = document.createElement("button");
        quitar.type = "button";
        quitar.className = "lista-toggle quitar-lista";
        quitar.dataset.quitarId = libro.id;
        quitar.textContent = "Quitar";
        acciones.append(consultar, quitar);

        if (tipo === "pendientes") {
            const completar = document.createElement("button");
            completar.type = "button";
            completar.className = "btn-primary";
            completar.disabled = true;
            completar.title = "Requiere que Supabase valide que este es el primer libro de la cola.";
            completar.textContent = esPrimero ? "Completar (pendiente de habilitación)" : "Espera tu turno";
            if (esPrimero) acciones.appendChild(completar);
        }

        info.append(genero, titulo, autor, acciones);
        articulo.append(portada, info);
        return articulo;
    }

    function mostrarListaVacia() {
        const vacio = document.createElement("div");
        vacio.className = "empty-state lista-vacia";
        const icono = document.createElement("i");
        icono.className = `fa-solid ${listaActual === "favoritos" ? "fa-heart" : "fa-bookmark"}`;
        const titulo = document.createElement("h3");
        titulo.textContent = listaActual === "favoritos" ? "Aún no tienes favoritos" : "Tu lista está vacía";
        const descripcion = document.createElement("p");
        descripcion.textContent = listaActual === "favoritos"
            ? "Guarda aquí los libros que más te interesen."
            : "Añade libros que quieras leer más adelante.";
        const enlace = document.createElement("a");
        enlace.className = "btn-primary";
        enlace.href = "catalogo.html";
        enlace.textContent = "Explorar catálogo";
        vacio.append(icono, titulo, descripcion, enlace);
        contenedor.appendChild(vacio);
    }

    function renderizar() {
        const datos = listasUsuario.obtener();
        const libros = datos[listaActual];
        contenedor.replaceChildren();
        botones.forEach((boton) => {
            const activo = boton.dataset.verLista === listaActual;
            boton.classList.toggle("activo", activo);
            boton.setAttribute("aria-pressed", String(activo));
        });

        if (libros.length === 0) {
            mostrarListaVacia();
            return;
        }

        const grid = document.createElement("div");
        grid.className = "book-grid";
        libros.forEach((libro, indice) => {
            grid.appendChild(crearTarjeta(libro, listaActual, indice === 0));
        });
        if (listaActual === "pendientes") {
            const aviso = document.createElement("p");
            aviso.className = "empty-message";
            aviso.textContent = "Completar una lectura estará disponible cuando Supabase valide que se trata del primer libro de la cola.";
            contenedor.append(aviso, grid);
        } else {
            contenedor.appendChild(grid);
        }
    }

    botones.forEach((boton) => boton.addEventListener("click", () => {
        listaActual = boton.dataset.verLista;
        renderizar();
    }));

    contenedor.addEventListener("click", async (evento) => {
        const botonQuitar = evento.target.closest("[data-quitar-id]");
        if (!botonQuitar) return;

        botonQuitar.disabled = true;
        try {
            await listasUsuario.eliminar(listaActual, botonQuitar.dataset.quitarId);
            renderizar();
        } catch (error) {
            console.error("No se pudo actualizar la lista de lectura:", error);
            mostrarError(error.message);
            botonQuitar.disabled = false;
        }
    });

    async function iniciar() {
        try {
            await listasUsuario.inicializar();
            renderizar();
        } catch (error) {
            console.error("No se pudieron cargar las listas del usuario:", error);
            contenedor.textContent = "No fue posible cargar tus listas. Comprueba tu conexión e inténtalo nuevamente.";
            mostrarError(error.message);
        }
    }

    iniciar();
}
