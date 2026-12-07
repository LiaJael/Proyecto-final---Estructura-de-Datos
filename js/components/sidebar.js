import { supabase } from "../config/supabaseClient.js";

/*OLIVA & PERGAMINO
* Componente de navegación lateral compartido.
* Se monta antes de iniciar el guard de autenticación,
* para que authGuard.js encuentre el botón de logout.
*/
const SIDEBAR_STORAGE_KEY = "oliva_sidebar_collapsed";
function obtenerRutas() {
    const estaEnPages = window.location.pathname.includes("/pages/");

    if (estaEnPages) {
        return {
            inicio: "../index.html",
            explorar: "catalogo.html",
            biblioteca: "historial.html",
            comunidad: "comunidad.html",
            perfil: "perfil.html",
            gestion: "gestion-libros.html",
            login: "login.html"
        };
    }

    return {
        inicio: "index.html",
        explorar: "pages/catalogo.html",
        biblioteca: "pages/historial.html",
        comunidad: "pages/comunidad.html",
        perfil: "pages/perfil.html",
        gestion: "pages/gestion-libros.html",
        login: "pages/login.html"
    };
}

function obtenerPaginaActiva() {
    const archivo = window.location.pathname.split("/").pop().toLowerCase();
    const paginas = {
        "catalogo.html": "explorar",
        "detalle-libro.html": "explorar",
        "historial.html": "biblioteca",
        "comunidad.html": "comunidad",
        "perfil.html": "perfil"
    };

    if (archivo === "gestion-libros.html") {
        return "gestion";
    }

    return paginas[archivo] || "";
}

export function montarSidebar() {
    const root = document.getElementById("app-sidebar-root");

    if (!root) {
        throw new Error( "No se encontró el contenedor #app-sidebar-root." );
    }

    // Evitar montar dos veces el mismo componente.
    if (root.dataset.montado === "true") {
        return;
    }

    const rutas = obtenerRutas();
    const paginaActiva = obtenerPaginaActiva();
    const esInicio = !window.location.pathname.includes("/pages/");

    function claseActiva(clave) {
        return paginaActiva === clave ? "is-active" : "";
    }

    function atributoActivo(clave) {
        return paginaActiva === clave ? 'aria-current="page"' : "";
    }

    const identidad = esInicio
        ? `
            <a href="${rutas.perfil}" class="op-sidebar-account"
               aria-label="Abrir mi perfil">
                <span class="op-sidebar-avatar" id="avatarUsuario">
                    <i class="fa-regular fa-user"
                       aria-hidden="true"></i>
                </span>
                <span class="op-sidebar-account-text"
                      id="bienvenidaUsuario">
                    Hola, lector
                </span>
            </a>
        `
        : `
            <a href="${rutas.perfil}" class="op-sidebar-account"
               aria-label="Abrir mi perfil">
                <span class="op-sidebar-avatar" id="avatarUsuario">
                    <i class="fa-regular fa-user"
                       aria-hidden="true"></i>
                </span>
                <span class="op-sidebar-account-text" id="nombreUsuarioSidebar">
                    Mi perfil
                </span>
            </a>
        `;

    root.innerHTML = `
        <button
            type="button"
            class="op-sidebar-mobile-trigger"
            id="opSidebarMobileTrigger"
            aria-label="Abrir menú"
            aria-controls="opSidebar"
            aria-expanded="false">
            <i class="fa-solid fa-bars" aria-hidden="true"></i>
        </button>

        <div
            class="op-sidebar-backdrop"
            id="opSidebarBackdrop"
            hidden>
        </div>

        <aside
            class="op-sidebar"
            id="opSidebar"
            aria-label="Navegación de Oliva & Pergamino">

            <div class="op-sidebar-header">

                <a href="${rutas.inicio}"
                   class="op-sidebar-brand"
                   title="Oliva & Pergamino">

                    <span class="op-sidebar-brand-mark">
                        <i class="fa-solid fa-book-open"
                           aria-hidden="true"></i>
                    </span>

                    <span class="op-sidebar-brand-copy">
                        Oliva <strong>&</strong><br>
                        Pergamino
                    </span>
                </a>

                <button
                    type="button"
                    class="op-sidebar-collapse-toggle"
                    id="opSidebarCollapseToggle"
                    aria-label="Contraer menú"
                    aria-expanded="true"
                    title="Contraer menú">

                    <i class="fa-solid fa-angles-left"
                       aria-hidden="true"></i>
                </button>

            </div>

            <nav class="op-sidebar-nav"
                 aria-label="Secciones principales">

                <div class="op-sidebar-primary">

                    <a href="${rutas.explorar}"
                       class="op-sidebar-link ${claseActiva("explorar")}"
                       data-sidebar-key="explorar"
                       title="Explorar"
                       ${atributoActivo("explorar")}>

                        <i class="fa-solid fa-compass"
                           aria-hidden="true"></i>
                        <span class="op-sidebar-label">Explorar</span>
                    </a>

                    <a href="${rutas.biblioteca}"
                       class="op-sidebar-link ${claseActiva("biblioteca")}"
                       data-sidebar-key="biblioteca"
                       title="Biblioteca"
                       ${atributoActivo("biblioteca")}>

                        <i class="fa-solid fa-book-open-reader"
                           aria-hidden="true"></i>
                        <span class="op-sidebar-label">Biblioteca</span>
                    </a>

                    <a href="${rutas.comunidad}"
                       class="op-sidebar-link ${claseActiva("comunidad")}"
                       data-sidebar-key="comunidad"
                       title="Comunidad"
                       ${atributoActivo("comunidad")}>

                        <i class="fa-solid fa-users"
                           aria-hidden="true"></i>
                        <span class="op-sidebar-label">Comunidad</span>
                    </a>

                </div>

                <div class="op-sidebar-divider"></div>

                <!-- La biblioteca personal concentra favoritos, pendientes e historial. -->

                <!-- ADMINISTRACIÓN -->

                <section class="op-sidebar-section">

                    <button
                        type="button"
                        class="op-sidebar-section-toggle"
                        data-sidebar-group-toggle
                        aria-expanded="true"
                        aria-controls="opSidebarAdmin">

                        <i class="fa-solid fa-folder-open"
                           aria-hidden="true"></i>

                        <span class="op-sidebar-section-title">
                            Administración
                        </span>

                        <i class="fa-solid fa-chevron-down op-sidebar-section-chevron"
                           aria-hidden="true"></i>
                    </button>

                    <div class="op-sidebar-section-items"
                         id="opSidebarAdmin">

                        <a href="${rutas.gestion}"
                           class="op-sidebar-link ${claseActiva("gestion")}"
                           data-sidebar-key="gestion"
                           title="Gestionar libros"
                           ${atributoActivo("gestion")}>

                            <i class="fa-solid fa-book"
                               aria-hidden="true"></i>
                            <span class="op-sidebar-label">Gestionar libros</span>
                        </a>

                    </div>

                </section>

            </nav>

            <div class="op-sidebar-footer">

                ${identidad}

                <a
                    href="${rutas.login}"
                    class="op-sidebar-logout"
                    data-cerrar-sesion
                    title="Cerrar sesión">

                    <i class="fa-solid fa-right-from-bracket"
                       aria-hidden="true"></i>

                    <span class="op-sidebar-label">
                        Cerrar sesión
                    </span>
                </a>

            </div>

        </aside>
    `;

    root.dataset.montado = "true";
    document.body.classList.add("has-op-sidebar");

    async function cargarIdentidadSidebar() {
        const avatar = root.querySelector("#avatarUsuario");
        const etiqueta = root.querySelector("#bienvenidaUsuario, #nombreUsuarioSidebar");
        if (!avatar) return;

        try {
            const { data: sesion, error: errorSesion } = await supabase.auth.getUser();
            if (errorSesion) throw errorSesion;
            if (!sesion.user) return;

            const { data: perfil, error: errorPerfil } = await supabase
                .from("profiles")
                .select("display_name, avatar_path")
                .eq("id", sesion.user.id)
                .maybeSingle();
            if (errorPerfil) throw errorPerfil;

            const metadata = sesion.user.user_metadata || {};
            const nombre = perfil?.display_name || metadata.display_name ||
                sesion.user.email?.split("@")[0] || "Mi perfil";
            if (etiqueta) {
                etiqueta.textContent = etiqueta.id === "bienvenidaUsuario"
                    ? `Hola, ${nombre}`
                    : nombre;
            }

            const ruta = perfil?.avatar_path || metadata.avatar_url || "";
            if (!ruta) return;
            const url = /^(https?:\/\/|blob:)/i.test(ruta)
                ? ruta
                : supabase.storage.from("avatars").getPublicUrl(ruta).data.publicUrl;
            const imagen = document.createElement("img");
            imagen.src = url;
            imagen.alt = `Fotografía de ${nombre}`;
            imagen.addEventListener("error", () => {
                avatar.replaceChildren();
                const icono = document.createElement("i");
                icono.className = "fa-regular fa-user";
                icono.setAttribute("aria-hidden", "true");
                avatar.appendChild(icono);
            }, { once: true });
            avatar.replaceChildren(imagen);
        } catch (error) {
            console.warn("No se pudo cargar la identidad del lector en la barra lateral:", error);
        }
    }

    cargarIdentidadSidebar();
    window.addEventListener("perfil-actualizado", cargarIdentidadSidebar);

    const sidebar = root.querySelector("#opSidebar");
    const collapseToggle = root.querySelector("#opSidebarCollapseToggle");
    const mobileTrigger = root.querySelector("#opSidebarMobileTrigger");
    const backdrop = root.querySelector("#opSidebarBackdrop");

    // Recordar únicamente la preferencia visual durante esta pestaña.
    let estabaContraida = false;

    try {
        estabaContraida = sessionStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
    } catch (error) {
        console.warn("No se pudo recuperar el estado del menú.", error);
    }

    function establecerContraccion(estado) {
        document.body.classList.toggle("op-sidebar-collapsed", estado);
        collapseToggle.setAttribute("aria-expanded", String(!estado) );
        collapseToggle.setAttribute("aria-label", estado ? "Expandir menú" : "Contraer menú" );
        collapseToggle.title = estado ? "Expandir menú" : "Contraer menú";
        collapseToggle.innerHTML = estado ? '<i class="fa-solid fa-angles-right" aria-hidden="true"></i>' : '<i class="fa-solid fa-angles-left" aria-hidden="true"></i>';

        try {
            sessionStorage.setItem( SIDEBAR_STORAGE_KEY, String(estado) );
        } catch (error) {
            console.warn("No se pudo guardar el estado del menú.", error);
        }
    }

    establecerContraccion(estabaContraida);

    collapseToggle.addEventListener("click", () => {
        const contraida = document.body.classList.contains("op-sidebar-collapsed");
        establecerContraccion(!contraida);
    });

    // Abrir y cerrar subsecciones.
    root.querySelectorAll("[data-sidebar-group-toggle]")
        .forEach((boton) => {
            boton.addEventListener("click", () => {
                const expanded = boton.getAttribute("aria-expanded") === "true";
                const panelId = boton.getAttribute("aria-controls");
                const panel = root.querySelector(`#${panelId}`);
                boton.setAttribute("aria-expanded", String(!expanded));
                panel.hidden = expanded;
            });
        });

    // Abrir y cerrar el menú móvil.
    function establecerMenuMovil(abierto) {
        document.body.classList.toggle( "op-sidebar-mobile-open", abierto);
        mobileTrigger.setAttribute("aria-expanded", String(abierto));
        mobileTrigger.setAttribute("aria-label", abierto ? "Cerrar menú" : "Abrir menú");
        mobileTrigger.innerHTML = abierto ? '<i class="fa-solid fa-xmark" aria-hidden="true"></i>' : '<i class="fa-solid fa-bars" aria-hidden="true"></i>';
        backdrop.hidden = !abierto;
    }

    mobileTrigger.addEventListener("click", () => {
        const abierto = document.body.classList.contains("op-sidebar-mobile-open");
        establecerMenuMovil(!abierto);
    });

    backdrop.addEventListener("click", () => {
        establecerMenuMovil(false);
    });

    sidebar.querySelectorAll("a").forEach((enlace) => {
        enlace.addEventListener("click", () => {
            establecerMenuMovil(false);
        });
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            establecerMenuMovil(false);
        }
    });
}
