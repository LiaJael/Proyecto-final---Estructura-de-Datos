// Demostración funcional del grafo dirigido de seguidores.
// Los datos de esta primera integración son locales; no altera Supabase.
(() => {
    const contenedor = document.getElementById("listaLectores");
    if (!contenedor || !window.GrafoComunidad) return;

    const STORAGE_KEY = "oliva_seguimientos";
    const lectores = [
        { id: "alexandra", nombre: "Alexandra Rivera", intereses: ["Fantasía", "Romance"] },
        { id: "daniel", nombre: "Daniel Martínez", intereses: ["Ciencia", "Historia"] },
        { id: "valeria", nombre: "Valeria Gómez", intereses: ["Misterio", "Literatura"] }
    ];

    const grafo = new window.GrafoComunidad();
    lectores.forEach((lector) => grafo.agregarVertice(lector.id));
    grafo.agregarVertice("yo");

    function cargarRelaciones() {
        try {
            const relaciones = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
            relaciones.forEach(({ origen, destino }) => grafo.agregarArista(origen, destino));
        } catch (error) {
            console.error("No se pudieron recuperar los seguimientos:", error);
        }
    }

    function guardarRelaciones() {
        const relaciones = [];
        Object.entries(grafo.vertices).forEach(([origen, destinos]) => {
            Object.keys(destinos).forEach((destino) => relaciones.push({ origen, destino }));
        });
        localStorage.setItem(STORAGE_KEY, JSON.stringify(relaciones));
    }

    function actualizarBoton(boton, siguiendo) {
        boton.classList.toggle("following", siguiendo);
        boton.innerHTML = siguiendo
            ? '<i class="fa-solid fa-user-check"></i> Siguiendo'
            : '<i class="fa-solid fa-user-plus"></i> Seguir lector';
        boton.setAttribute("aria-pressed", String(siguiendo));
    }

    function sincronizarBotones() {
        contenedor.querySelectorAll(".follow-button").forEach((boton) => {
            actualizarBoton(boton, grafo.obtenerVecinos("yo").includes(boton.dataset.readerId));
        });
    }

    contenedor.querySelectorAll(".reader-card").forEach((tarjeta, indice) => {
        const lector = lectores[indice];
        const boton = tarjeta.querySelector(".follow-button");
        if (!lector || !boton) return;
        boton.dataset.readerId = lector.id;
        tarjeta.dataset.readerName = lector.nombre.toLocaleLowerCase("es");
        tarjeta.dataset.interests = lector.intereses.join(" ").toLocaleLowerCase("es");
    });

    cargarRelaciones();
    sincronizarBotones();

    contenedor.addEventListener("click", (event) => {
        const boton = event.target.closest(".follow-button");
        if (!boton) return;
        const destino = boton.dataset.readerId;
        if (!destino) return;
        if (grafo.obtenerVecinos("yo").includes(destino)) grafo.eliminarArista("yo", destino);
        else grafo.agregarArista("yo", destino);
        guardarRelaciones();
        sincronizarBotones();
    });

    const busqueda = document.getElementById("buscarLector");
    const filtro = document.getElementById("filtroLectores");
    function filtrarLectores() {
        const termino = (busqueda?.value || "").trim().toLocaleLowerCase("es");
        contenedor.querySelectorAll(".reader-card").forEach((tarjeta) => {
            const coincideNombre = tarjeta.dataset.readerName.includes(termino);
            const mostrar = filtro?.value === "intereses"
                ? coincideNombre && tarjeta.dataset.interests.length > 0
                : coincideNombre;
            tarjeta.hidden = !mostrar;
        });
    }
    busqueda?.addEventListener("input", filtrarLectores);
    filtro?.addEventListener("change", filtrarLectores);

    window.comunidad = {
        grafo,
        seguir: (id) => { grafo.agregarArista("yo", id); guardarRelaciones(); sincronizarBotones(); },
        dejarDeSeguir: (id) => { grafo.eliminarArista("yo", id); guardarRelaciones(); sincronizarBotones(); },
        obtenerSeguidos: () => grafo.obtenerVecinos("yo"),
        recorridoBFS: () => grafo.recorridoBFS("yo")
    };
})();
