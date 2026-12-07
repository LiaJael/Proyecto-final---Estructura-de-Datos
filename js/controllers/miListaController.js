import { listasUsuario } from "../services/listasUsuarioLocal.js";
import {
    completarLectura,
    reintentarSincronizacionLectura,
    COMPLETAR_LECTURA_HABILITADO
} from "../services/completarLectura.js";

const contenedor = document.getElementById("misListasContenido");
if (contenedor) {
    const botones = document.querySelectorAll("[data-ver-lista]");
    let listaActual = "favoritos";
    const completadasRemotamente = new Set();
    const sincronizacionesPendientes = new Map();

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
            completar.dataset.completarId = libro.id;
            completar.disabled = !COMPLETAR_LECTURA_HABILITADO || !esPrimero;
            completar.title = "Se habilitara despues de aplicar la migracion FIFO en Supabase.";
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

    function reincorporarAvisosSincronizacion() {
        if (listaActual !== "pendientes") return;
        sincronizacionesPendientes.forEach((aviso) => {
            if (aviso.parentElement !== contenedor) contenedor.appendChild(aviso);
        });
    }

    function renderizar() {
        const datos = listasUsuario.obtener();
        const libros = listaActual === "pendientes"
            ? datos.pendientes.filter((libro) => !completadasRemotamente.has(String(libro.id)))
            : datos[listaActual];
        contenedor.replaceChildren();
        botones.forEach((boton) => {
            const activo = boton.dataset.verLista === listaActual;
            boton.classList.toggle("activo", activo);
            boton.setAttribute("aria-pressed", String(activo));
        });

        if (libros.length === 0) {
            mostrarListaVacia();
            reincorporarAvisosSincronizacion();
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
        reincorporarAvisosSincronizacion();
    }

    botones.forEach((boton) => boton.addEventListener("click", () => {
        listaActual = boton.dataset.verLista;
        renderizar();
    }));

    function mostrarReintentoSincronizacion(idLibro) {
        if (sincronizacionesPendientes.has(String(idLibro))) return;
        const aviso = document.createElement("div");
        aviso.className = "empty-message";
        const texto = document.createElement("span");
        texto.textContent = "La lectura se completó; falta sincronizar esta interfaz. ";
        const reintentar = document.createElement("button");
        reintentar.type = "button";
        reintentar.className = "btn-secondary";
        reintentar.textContent = "Reintentar sincronización";
        reintentar.setAttribute("aria-label", "Reintentar sincronización de la lectura completada");
        reintentar.addEventListener("click", async () => {
            reintentar.disabled = true;
            const resultado = await reintentarSincronizacionLectura();
            if (resultado.synchronized) {
                sincronizacionesPendientes.delete(String(idLibro));
                aviso.remove();
                renderizar();
            } else {
                reintentar.disabled = false;
                mostrarError("La sincronización todavía no está disponible. Puedes reintentarlo.");
            }
        });
        texto.appendChild(reintentar);
        aviso.appendChild(texto);
        sincronizacionesPendientes.set(String(idLibro), aviso);
        contenedor.prepend(aviso);
    }

    contenedor.addEventListener("click", async (evento) => {
        const botonCompletar = evento.target.closest("[data-completar-id]");
        if (botonCompletar) {
            botonCompletar.disabled = true;
            try {
                const resultado = await completarLectura(botonCompletar.dataset.completarId);
                if (!resultado.synchronized) {
                    completadasRemotamente.add(String(resultado.bookId));
                    botonCompletar.closest("article")?.remove();
                    mostrarReintentoSincronizacion(resultado.bookId);
                }
            } catch (error) {
                console.error("No se pudo completar la lectura:", error);
                mostrarError(error.fase === "remota"
                    ? `No se pudo completar la lectura: ${error.message}`
                    : error.message);
                botonCompletar.disabled = !COMPLETAR_LECTURA_HABILITADO;
            }
            return;
        }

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

    window.addEventListener("lectura-completada", renderizar);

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
