import {
    obtenerClasificaciones,
    obtenerLibros,
    crearLibro,
    actualizarLibro,
    eliminarLibro,
    obtenerUsuarioActual
} from "../services/libroService.js";
import { ListaEnlazada } from "../TDAS/ListaEnlazada.js";
import {
    error as mostrarError,
    exito as mostrarExito,
    mostrar as mostrarAlerta,
    confirmar as confirmarAlerta
} from "../services/alertasService.js";

const formulario = document.getElementById("formularioLibro");

if (formulario) {
    const campoId = document.getElementById("libroId");
    const campoCategoriaPrincipal = document.getElementById("categoriaPrincipalLibro");
    const campoGeneros = document.getElementById("generosLibro");
    const campoTemas = document.getElementById("temasLibro");
    const tabla = document.getElementById("tablaLibros");
    const busqueda = document.getElementById("buscarGestion");
    const botonGuardar = formulario.querySelector('button[type="submit"]');
    const tituloFormulario = formulario.querySelector("h2");

    let listaLibros = new ListaEnlazada();
    let libros = [];
    let clasificaciones = [];
    let usuarioId = null;

    function crearCelda(texto) {
        const celda = document.createElement("td");
        celda.textContent = texto ?? "—";
        return celda;
    }

    function actualizarEstadisticas(lista = libros) {
        document.getElementById("totalLibros").textContent = lista.length;
        document.getElementById("totalCategorias").textContent = clasificaciones.length;
        document.getElementById("librosConRecurso").textContent =
            lista.filter((libro) => Boolean(libro.urlRecurso)).length;
    }

    function renderizarTabla(lista = libros) {
        tabla.replaceChildren();

        if (lista.length === 0) {
            const fila = document.createElement("tr");
            const celda = document.createElement("td");
            celda.colSpan = 4;
            celda.textContent = "No hay libros que coincidan con la búsqueda.";
            fila.appendChild(celda);
            tabla.appendChild(fila);
            actualizarEstadisticas();
            return;
        }

        for (const libro of lista) {
            const fila = document.createElement("tr");
            const celdaLibro = document.createElement("td");
            const titulo = document.createElement("strong");
            titulo.textContent = libro.titulo;
            const autor = document.createElement("small");
            autor.textContent = libro.autor;
            celdaLibro.append(titulo, document.createElement("br"), autor);

            fila.append(
                celdaLibro,
                crearCelda(libro.nombreGenero),
                crearCelda(libro.anio),
            );

            const acciones = document.createElement("td");
            if (usuarioId && libro.agregadoPor === usuarioId) {
                const botonEditar = document.createElement("button");
                botonEditar.type = "button";
                botonEditar.className = "btn-secondary";
                botonEditar.textContent = "Editar";
                botonEditar.dataset.accion = "editar";
                botonEditar.dataset.id = libro.id;

                const botonEliminar = document.createElement("button");
                botonEliminar.type = "button";
                botonEliminar.className = "btn-secondary";
                botonEliminar.textContent = "Eliminar";
                botonEliminar.dataset.accion = "eliminar";
                botonEliminar.dataset.id = libro.id;

                acciones.append(botonEditar, document.createTextNode(" "), botonEliminar);
            } else {
                acciones.textContent = "Solo lectura";
            }
            fila.appendChild(acciones);
            tabla.appendChild(fila);
        }

        actualizarEstadisticas();
    }

    function llenarClasificaciones() {
        campoCategoriaPrincipal.replaceChildren(new Option("Selecciona una categoría principal", ""));
        campoGeneros.replaceChildren();
        campoTemas.replaceChildren();
        const agregarOpciones = (campo, tipo) => {
            clasificaciones
                .filter((clasificacion) => clasificacion.category_type === tipo)
                .forEach((clasificacion) => {
                    const opcion = document.createElement("option");
                    opcion.value = clasificacion.id;
                    opcion.textContent = clasificacion.name;
                    campo.appendChild(opcion);
                });
        };

        agregarOpciones(campoCategoriaPrincipal, "category");
        agregarOpciones(campoGeneros, "genre");
        agregarOpciones(campoTemas, "topic");
    }

    function obtenerSeleccionados(campo) {
        return [...campo.selectedOptions].map((opcion) => opcion.value);
    }

    function seleccionarValores(campo, valores) {
        const seleccionados = new Set(valores.map((valor) => String(valor)));
        [...campo.options].forEach((opcion) => {
            opcion.selected = seleccionados.has(String(opcion.value));
        });
    }

    function filtrarTabla() {
        const termino = busqueda.value.trim().toLocaleLowerCase("es");
        const filtrados = libros.filter((libro) =>
            libro.titulo.toLocaleLowerCase("es").includes(termino) ||
            libro.autor.toLocaleLowerCase("es").includes(termino)
        );
        renderizarTabla(filtrados);
    }

    function limpiarModoEdicion() {
        campoId.value = "";
        tituloFormulario.textContent = "Agregar un libro";
        botonGuardar.textContent = "Guardar libro";
    }

    function prepararEdicion(libro) {
        campoId.value = libro.id;
        document.getElementById("tituloLibro").value = libro.titulo;
        document.getElementById("autorLibro").value = libro.autor;
        document.getElementById("anioLibro").value = libro.anio ?? "";
        document.getElementById("editorialLibro").value = libro.editorial ?? "";
        campoCategoriaPrincipal.value = libro.categoriaPrincipalId ?? "";
        seleccionarValores(campoGeneros, libro.generoIds);
        seleccionarValores(campoTemas, libro.temaIds);
        document.getElementById("sinopsisLibro").value = libro.descripcion;
        document.getElementById("portadaLibro").value = "";
        document.getElementById("recursoPdfLibro").value = "";
        document.getElementById("archivoLibro").value =
            libro.tipoRecurso === "external" ? libro.urlRecurso ?? "" : "";
        document.getElementById("quitarRecursoLibro").checked = false;
        const recursoActual = document.getElementById("recursoActualLibro");
        recursoActual.hidden = libro.tipoRecurso !== "pdf";
        recursoActual.textContent = libro.tipoRecurso === "pdf"
            ? "Hay un PDF guardado. Deja el campo vacío para conservarlo o selecciona uno nuevo."
            : "";

        tituloFormulario.textContent = "Editar libro";
        botonGuardar.textContent = "Guardar cambios";
        formulario.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    async function cargarDatos() {
        try {
            [clasificaciones, libros] = await Promise.all([
                obtenerClasificaciones(),
                obtenerLibros()
            ]);
            const usuarioActual = await obtenerUsuarioActual();
            usuarioId = usuarioActual?.id ?? null;
            listaLibros = new ListaEnlazada();
            libros.forEach((libro) => listaLibros.insertar(libro));
            libros = listaLibros.recorrer();
            llenarClasificaciones();
            renderizarTabla();
        } catch (error) {
            console.error("Error al cargar la gestión de libros:", error);
            mostrarError(error.message, { title: "No se pudieron cargar los libros" });
        }
    }

    formulario.addEventListener("submit", async (event) => {
        event.preventDefault();

        const datos = {
            titulo: document.getElementById("tituloLibro").value,
            autor: document.getElementById("autorLibro").value,
            anio: document.getElementById("anioLibro").value,
            editorial: document.getElementById("editorialLibro").value,
            categoriaPrincipalId: campoCategoriaPrincipal.value,
            generoIds: obtenerSeleccionados(campoGeneros),
            temaIds: obtenerSeleccionados(campoTemas),
            descripcion: document.getElementById("sinopsisLibro").value,
            portada: document.getElementById("portadaLibro").files?.[0] || null,
            archivoPdf: document.getElementById("recursoPdfLibro").files?.[0] || null,
            urlRecurso: document.getElementById("archivoLibro").value,
            quitarRecurso: document.getElementById("quitarRecursoLibro").checked
        };

        const id = campoId.value;
        const textoOriginal = botonGuardar.textContent;
        botonGuardar.disabled = true;
        botonGuardar.textContent = id ? "Actualizando..." : "Guardando...";

        try {
            if (id) {
                const resultado = await actualizarLibro(id, datos);
                mostrarAlerta(
                    resultado.warning || "Los cambios se guardaron correctamente.",
                    {
                        icon: resultado.warning ? "warning" : "success",
                        title: resultado.warning ? "Libro actualizado con advertencias" : "Libro actualizado"
                    }
                );
            } else {
                await crearLibro(datos);
                mostrarExito("El libro se agregó a la biblioteca.", { title: "Libro registrado" });
            }

            formulario.reset();
            limpiarModoEdicion();
            await cargarDatos();
        } catch (error) {
            console.error("Error al guardar el libro:", error);
            mostrarError(error.message, { title: "No se pudo guardar el libro" });
            await cargarDatos();
        } finally {
            botonGuardar.disabled = false;
            botonGuardar.textContent = textoOriginal.includes("cambios") ? "Guardar cambios" : "Guardar libro";
            if (!campoId.value) {
                tituloFormulario.textContent = "Agregar un libro";
                botonGuardar.textContent = "Guardar libro";
            }
        }
    });

    formulario.addEventListener("reset", () => {
        window.setTimeout(() => {
            limpiarModoEdicion();
            document.getElementById("recursoActualLibro").hidden = true;
        }, 0);
    });

    document.getElementById("archivoLibro").addEventListener("input", () => {
        if (document.getElementById("archivoLibro").value.trim()) {
            document.getElementById("recursoPdfLibro").value = "";
            document.getElementById("quitarRecursoLibro").checked = false;
        }
    });

    document.getElementById("recursoPdfLibro").addEventListener("change", () => {
        if (document.getElementById("recursoPdfLibro").files.length > 0) {
            document.getElementById("archivoLibro").value = "";
            document.getElementById("quitarRecursoLibro").checked = false;
        }
    });

    document.getElementById("quitarRecursoLibro").addEventListener("change", (event) => {
        if (event.target.checked) {
            document.getElementById("archivoLibro").value = "";
            document.getElementById("recursoPdfLibro").value = "";
        }
    });

    busqueda.addEventListener("input", filtrarTabla);

    tabla.addEventListener("click", async (event) => {
        const boton = event.target.closest("button[data-accion]");
        if (!boton) return;

        const libro = libros.find((item) => item.id === boton.dataset.id);
        if (!libro) return;

        if (boton.dataset.accion === "editar") {
            prepararEdicion(libro);
            return;
        }

        const confirmar = await confirmarAlerta(`¿Deseas eliminar "${libro.titulo}"? Esta acción no se puede deshacer.`);
        if (!confirmar) return;

        boton.disabled = true;
        try {
            const resultado = await eliminarLibro(libro.id);
            mostrarAlerta(
                resultado.warning || "El registro se eliminó correctamente.",
                {
                    icon: resultado.warning ? "warning" : "success",
                    title: resultado.warning ? "Libro eliminado con advertencias" : "Libro eliminado"
                }
            );
            await cargarDatos();
        } catch (error) {
            console.error("Error al eliminar el libro:", error);
            mostrarError(error.message, { title: "No se pudo eliminar" });
            await cargarDatos();
        } finally {
            boton.disabled = false;
        }
    });

    cargarDatos();
}
