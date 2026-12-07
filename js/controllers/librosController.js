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
    const buscadorGeneros = document.getElementById("buscarGenerosLibro");
    const opcionesGeneros = document.getElementById("opcionesGenerosLibro");
    const chipsGeneros = document.getElementById("generosSeleccionadosLibro");
    const entradaTema = document.getElementById("entradaTemaLibro");
    const sugerenciasTemas = document.getElementById("sugerenciasTemasLibro");
    const chipsTemas = document.getElementById("temasSeleccionadosLibro");
    const tabla = document.getElementById("tablaLibros");
    const busqueda = document.getElementById("buscarGestion");
    const botonGuardar = formulario.querySelector('button[type="submit"]');
    const tituloFormulario = formulario.querySelector("h2");

    let listaLibros = new ListaEnlazada();
    let libros = [];
    let clasificaciones = [];
    let usuarioId = null;
    let generosSeleccionados = new Set();
    let temasSeleccionados = [];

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
                crearCelda(libro.nombreGeneros || libro.nombreGenero),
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

    function normalizarNombreTema(valor) {
        return String(valor ?? "").trim().replace(/\s+/g, " ");
    }

    function claveNombreTema(valor) {
        return normalizarNombreTema(valor).toLocaleLowerCase("es");
    }

    function crearChip(contenedor, nombre, alQuitar, clase = "") {
        const chip = document.createElement("span");
        chip.className = `classification-chip ${clase}`.trim();
        const texto = document.createElement("span");
        texto.textContent = nombre;
        const quitar = document.createElement("button");
        quitar.type = "button";
        quitar.className = "classification-chip-remove";
        quitar.setAttribute("aria-label", `Quitar ${nombre}`);
        quitar.textContent = "×";
        quitar.addEventListener("click", alQuitar);
        chip.append(texto, quitar);
        contenedor.appendChild(chip);
    }

    function renderizarGenerosSeleccionados() {
        chipsGeneros.replaceChildren();
        const porId = new Map(clasificaciones
            .filter((item) => item.category_type === "genre")
            .map((item) => [String(item.id), item]));
        generosSeleccionados.forEach((id) => {
            const genero = porId.get(String(id));
            if (!genero) return;
            crearChip(chipsGeneros, genero.name, () => {
                generosSeleccionados.delete(String(id));
                renderizarOpcionesGeneros();
                renderizarGenerosSeleccionados();
            }, "classification-chip-genre");
        });
        if (!generosSeleccionados.size) {
            const ayuda = document.createElement("span");
            ayuda.className = "classification-empty-hint";
            ayuda.textContent = "Todavía no has seleccionado géneros.";
            chipsGeneros.appendChild(ayuda);
        }
    }

    function renderizarOpcionesGeneros() {
        const termino = buscadorGeneros.value.trim().toLocaleLowerCase("es");
        const generos = clasificaciones.filter((item) =>
            item.category_type === "genre" && item.name.toLocaleLowerCase("es").includes(termino)
        );
        opcionesGeneros.replaceChildren();

        if (!generos.length) {
            const vacio = document.createElement("p");
            vacio.className = "classification-empty-hint";
            vacio.textContent = "No hay géneros que coincidan con la búsqueda.";
            opcionesGeneros.appendChild(vacio);
            return;
        }

        generos.forEach((genero) => {
            const etiqueta = document.createElement("label");
            etiqueta.className = "classification-option";
            const casilla = document.createElement("input");
            casilla.type = "checkbox";
            casilla.value = genero.id;
            casilla.checked = generosSeleccionados.has(String(genero.id));
            casilla.addEventListener("change", () => {
                if (casilla.checked) generosSeleccionados.add(String(genero.id));
                else generosSeleccionados.delete(String(genero.id));
                renderizarGenerosSeleccionados();
            });
            const nombre = document.createElement("span");
            nombre.textContent = genero.name;
            etiqueta.append(casilla, nombre);
            opcionesGeneros.appendChild(etiqueta);
        });
    }

    function renderizarTemasSeleccionados() {
        chipsTemas.replaceChildren();
        temasSeleccionados.forEach((tema, indice) => {
            crearChip(chipsTemas, tema.name, () => {
                temasSeleccionados.splice(indice, 1);
                renderizarTemasSeleccionados();
                renderizarSugerenciasTemas();
            }, tema.id ? "classification-chip-topic" : "classification-chip-new");
        });
        const contador = document.createElement("span");
        contador.className = "classification-counter";
        contador.textContent = `${temasSeleccionados.length}/8 etiquetas`;
        chipsTemas.appendChild(contador);
    }

    function agregarTemaSeleccionado(tema) {
        const nombre = normalizarNombreTema(tema.name);
        const clave = claveNombreTema(nombre);
        if (temasSeleccionados.some((seleccionado) => claveNombreTema(seleccionado.name) === clave)) {
            entradaTema.value = "";
            sugerenciasTemas.hidden = true;
            return;
        }
        if (temasSeleccionados.length >= 8) {
            mostrarAlerta("Puedes seleccionar como máximo 8 etiquetas por libro.", { icon: "info", title: "Límite de etiquetas" });
            return;
        }
        if (nombre.length < 2 || nombre.length > 50) {
            mostrarAlerta("Cada etiqueta debe tener entre 2 y 50 caracteres.", { icon: "warning", title: "Etiqueta no válida" });
            return;
        }
        temasSeleccionados.push({ id: tema.id || null, name: nombre });
        entradaTema.value = "";
        sugerenciasTemas.hidden = true;
        renderizarTemasSeleccionados();
    }

    function renderizarSugerenciasTemas() {
        const termino = normalizarNombreTema(entradaTema.value).toLocaleLowerCase("es");
        sugerenciasTemas.replaceChildren();
        const seleccionados = new Set(temasSeleccionados.map((tema) => claveNombreTema(tema.name)));
        const temas = clasificaciones
            .filter((item) => item.category_type === "topic")
            .filter((item) => !seleccionados.has(claveNombreTema(item.name)))
            .filter((item) => !termino || item.name.toLocaleLowerCase("es").includes(termino))
            .slice(0, 8);

        temas.forEach((tema) => {
            const opcion = document.createElement("button");
            opcion.type = "button";
            opcion.className = "classification-suggestion";
            opcion.dataset.temaId = tema.id;
            opcion.textContent = tema.name;
            sugerenciasTemas.appendChild(opcion);
        });

        if (termino) {
            const nombreExacto = clasificaciones.some((item) =>
                item.category_type === "topic" && claveNombreTema(item.name) === claveNombreTema(termino)
            );
            if (!nombreExacto) {
                const crear = document.createElement("button");
                crear.type = "button";
                crear.className = "classification-suggestion classification-suggestion-create";
                crear.dataset.temaNuevo = normalizarNombreTema(entradaTema.value);
                crear.textContent = `+ Crear etiqueta «${normalizarNombreTema(entradaTema.value)}»`;
                sugerenciasTemas.appendChild(crear);
            }
        }

        sugerenciasTemas.hidden = sugerenciasTemas.childElementCount === 0;
    }

    function llenarClasificaciones() {
        campoCategoriaPrincipal.replaceChildren(new Option("Selecciona una categoría principal", ""));
        clasificaciones.filter((item) => item.category_type === "category").forEach((item) => campoCategoriaPrincipal.add(new Option(item.name, item.id)));
        renderizarOpcionesGeneros();
        renderizarGenerosSeleccionados();
        renderizarTemasSeleccionados();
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
        generosSeleccionados = new Set(libro.generoIds.map(String));
        temasSeleccionados = libro.temas.map((tema) => ({ id: String(tema.id), name: tema.name }));
        renderizarOpcionesGeneros();
        renderizarGenerosSeleccionados();
        renderizarTemasSeleccionados();
        document.getElementById("sinopsisLibro").value = libro.descripcion;
        document.getElementById("portadaLibro").value = "";
        document.getElementById("recursoPdfLibro").value = "";
        document.getElementById("archivoLibro").value =
            libro.tipoRecurso === "external" ? libro.urlRecurso ?? "" : "";
        document.getElementById("quitarRecursoLibro").checked = false;
        const recursoActual = document.getElementById("recursoActualLibro");
        recursoActual.hidden = libro.tipoRecurso !== "pdf";
        recursoActual.textContent = libro.tipoRecurso === "pdf" ? "Hay un PDF guardado. Deja el campo vacío para conservarlo o selecciona uno nuevo." : "";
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
            generoIds: [...generosSeleccionados],
            temasSeleccionados: temasSeleccionados.map((tema) => ({ ...tema })),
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
            generosSeleccionados = new Set();
            temasSeleccionados = [];
            buscadorGeneros.value = "";
            entradaTema.value = "";
            sugerenciasTemas.hidden = true;
            renderizarOpcionesGeneros();
            renderizarGenerosSeleccionados();
            renderizarTemasSeleccionados();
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

    buscadorGeneros.addEventListener("input", renderizarOpcionesGeneros);

    entradaTema.addEventListener("input", renderizarSugerenciasTemas);
    entradaTema.addEventListener("focus", renderizarSugerenciasTemas);
    entradaTema.addEventListener("keydown", (event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        const nombre = normalizarNombreTema(entradaTema.value);
        if (!nombre) return;
        const existente = clasificaciones.find((item) =>
            item.category_type === "topic" && claveNombreTema(item.name) === claveNombreTema(nombre)
        );
        agregarTemaSeleccionado(existente ? { id: existente.id, name: existente.name } : { id: null, name: nombre });
    });

    sugerenciasTemas.addEventListener("click", (event) => {
        const boton = event.target.closest("button[data-tema-id], button[data-tema-nuevo]");
        if (!boton) return;
        if (boton.dataset.temaId) {
            const tema = clasificaciones.find((item) => String(item.id) === boton.dataset.temaId);
            if (tema) agregarTemaSeleccionado({ id: tema.id, name: tema.name });
        } else if (boton.dataset.temaNuevo) {
            agregarTemaSeleccionado({ id: null, name: boton.dataset.temaNuevo });
        }
    });

    document.addEventListener("click", (event) => {
        if (!event.target.closest(".topic-picker")) sugerenciasTemas.hidden = true;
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
