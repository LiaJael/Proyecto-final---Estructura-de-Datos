# Oliva & Pergamino

**Biblioteca digital y comunidad literaria**

Oliva & Pergamino es una aplicación web orientada a la gestión, exploración y organización de libros, así como a la interacción entre lectores con intereses literarios compartidos. Permite descubrir publicaciones, consultar sus detalles, administrar una biblioteca personal y participar en una comunidad de lectura.

## Contenido

- [Características](#características)
- [Tecnologías](#tecnologías)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Requisitos](#requisitos)
- [Configuración e instalación](#configuración-e-instalación)
- [Base de datos](#base-de-datos)
- [Estructuras de datos](#estructuras-de-datos)
- [Flujo general de uso](#flujo-general-de-uso)
- [Seguridad y consideraciones](#seguridad-y-consideraciones)
- [Estado y alcance](#estado-y-alcance)

## Características

### Acceso y cuentas de usuario
- Registro e inicio de sesión mediante Supabase Auth.
- Protección de las páginas privadas mediante un control de sesión.
- Perfil de lector y preferencias literarias.

### Catálogo y gestión de libros
- Exploración del catálogo y consulta de la información de cada libro.
- Registro y administración de publicaciones.
- Datos bibliográficos: título, autor, editorial, año de publicación y descripción.
- Clasificación mediante una categoría principal, uno o varios géneros literarios y etiquetas temáticas.
- Asociación de portadas y recursos de lectura, como archivos PDF o enlaces externos.
- Consulta de sinopsis y opiniones/reseñas en la vista de detalle.

### Biblioteca personal
- Gestión de libros favoritos.
- Lista de lecturas pendientes.
- Historial de lecturas completadas.
- Organización de la lectura mediante una cola de pendientes: para completar una lectura se debe seleccionar el primer libro de la cola.

### Comunidad y descubrimiento
- Espacio de comunidad para encontrar otros lectores.
- Seguimiento de lectores.
- Recomendaciones y exploración de libros de acuerdo con los intereses literarios disponibles en el sistema.

> La disponibilidad de información en algunas secciones depende de que existan libros, perfiles, reseñas y relaciones registrados en la base de datos.

## Tecnologías

| Área | Tecnología |
|---|---|
| Interfaz | HTML5 y CSS3 |
| Lógica del cliente | JavaScript (módulos y scripts del navegador) |
| Base de datos | PostgreSQL mediante Supabase |
| Autenticación | Supabase Auth |
| Archivos | Supabase Storage |
| Seguridad de datos | Row Level Security (RLS) de PostgreSQL/Supabase |
| Alertas y diálogos | SweetAlert2 |
| Iconografía | Font Awesome |
| Tipografías | Google Fonts |

La biblioteca de JavaScript de Supabase se carga desde su CDN en las páginas que la utilizan. El proyecto no incluye un proceso de compilación ni un gestor de dependencias de Node.js en su estructura actual.

## Estructura del proyecto

```text
Proyecto-final---Estructura-de-Datos/
│
├── index.html
├── README.md
├── .gitignore
│
├── assets/
│   └── css/
│       └── styles.css
│
├── database/
│   ├── SUPABASE_SCHEMA_OLIVA_PERGAMINO.sql
│   └── migrations/
│       ├── 001_complete_reading_fifo.sql
│       └── 002_catalogo_generos_etiquetas_colaborativas.sql
│
├── js/
│   ├── adapters/
│   │   ├── GrafoComunidad.js
│   │   └── PilaHistorial.js
│   ├── components/
│   │   └── sidebar.js
│   ├── config/
│   │   ├── constantes.js
│   │   └── supabaseClient.js
│   ├── controllers/
│   ├── data/
│   ├── models/
│   ├── services/
│   ├── TDAS/
│   │   ├── cola.js
│   │   ├── grafo.js
│   │   ├── ListaEnlazada.js
│   │   └── pila.js
│   └── main.js
│
└── pages/
    ├── catalogo.html
    ├── comunidad.html
    ├── detalle-libro.html
    ├── gestion-libros.html
    ├── historial.html
    ├── login.html
    ├── mi-lista.html
    ├── perfil.html
    └── registro.html
```

**Responsabilidades principales:**

- `assets/css/`: estilos de la aplicación.
- `database/`: esquema inicial de la base de datos y migraciones SQL.
- `js/config/`: configuración compartida y cliente de Supabase.
- `js/controllers/`: lógica que coordina las acciones de cada página.
- `js/services/`: operaciones y reglas de acceso a los datos y servicios.
- `js/models/`: modelos utilizados por la aplicación.
- `js/TDAS/`: implementaciones de estructuras de datos.
- `js/adapters/`: adaptación de estructuras de datos a funcionalidades de la aplicación.
- `js/components/`: componentes de interfaz compartidos, como la barra lateral.
- `pages/`: vistas de las funcionalidades internas.

## Requisitos

- Un navegador web actualizado.
- Un proyecto de Supabase.
- Un servidor web local para servir los archivos (por ejemplo, la extensión **Live Server** de Visual Studio Code).
- Acceso a Internet para cargar las bibliotecas y recursos externos utilizados por la interfaz.

## Configuración e instalación

### 1. Obtener el proyecto

Clona el repositorio o descarga el código fuente y abre la carpeta del proyecto en Visual Studio Code.

```bash
git clone <URL_DEL_REPOSITORIO>
```

Sustituye `<URL_DEL_REPOSITORIO>` por la dirección real del repositorio.

### 2. Configurar Supabase

1. Crea o utiliza un proyecto en [Supabase](https://supabase.com/).
2. Abre el archivo `js/config/supabaseClient.js`.
3. Configura la URL del proyecto y la clave pública (*publishable key*) proporcionadas por Supabase, siguiendo la forma de inicialización que ya utiliza el archivo.
4. No publiques claves secretas, contraseñas ni credenciales privadas en el repositorio.

La clave pública está diseñada para utilizarse en el cliente. La protección de los datos debe mantenerse mediante las políticas RLS y las reglas de acceso configuradas en Supabase.

### 3. Preparar la base de datos

Desde el **SQL Editor** del proyecto de Supabase:

1. Ejecuta `database/SUPABASE_SCHEMA_OLIVA_PERGAMINO.sql` para crear el esquema inicial, las relaciones, políticas y recursos definidos por el proyecto.
2. Ejecuta las migraciones adicionales en el orden correspondiente:
   - `database/migrations/001_complete_reading_fifo.sql`
   - `database/migrations/002_catalogo_generos_etiquetas_colaborativas.sql`

Las migraciones son scripts SQL del proyecto. Antes de ejecutarlas en otro entorno, revisa su contenido y confirma que corresponden al estado del esquema de ese entorno.

### 4. Ejecutar la aplicación

1. Abre `index.html` con Live Server o con otro servidor web estático.
2. Navega desde la página principal hacia el catálogo, el registro o el inicio de sesión.
3. Para probar las páginas privadas, inicia sesión con un usuario creado en el proyecto de Supabase.

No se recomienda abrir las páginas directamente mediante `file://`; utiliza un servidor local para que las rutas y los módulos del navegador funcionen correctamente.

## Base de datos

La aplicación utiliza Supabase como plataforma de backend y PostgreSQL como sistema de gestión de base de datos.

El esquema inicial incluye, entre otras, las siguientes entidades:

- `profiles`: información del perfil del usuario.
- `categories`: categorías, géneros y temas.
- `books`: publicaciones registradas.
- `book_categories`: relación entre libros y clasificaciones.
- `user_interests`: intereses literarios de los usuarios.
- `book_reviews`: reseñas de libros.
- `favorites`: libros favoritos.
- `reading_queue`: cola de lecturas pendientes.
- `reading_history`: historial de lectura.
- `follows`: relaciones de seguimiento entre lectores.

Las políticas de **Row Level Security (RLS)** delimitan las operaciones permitidas a los usuarios autenticados. Los archivos se gestionan mediante Supabase Storage, de acuerdo con los buckets y políticas definidos en el esquema SQL.

## Estructuras de datos

El proyecto incorpora implementaciones de estructuras de datos para apoyar funcionalidades concretas:

| Estructura | Implementación | Uso dentro del proyecto |
|---|---|---|
| Lista enlazada simple | `js/TDAS/ListaEnlazada.js` | Mantener y recorrer libros cargados en memoria. |
| Pila | `js/TDAS/pila.js` | Estructura LIFO utilizada como base para el historial. |
| Cola | `js/TDAS/cola.js` | Organizar elementos en orden FIFO, aplicada a las lecturas pendientes. |
| Grafo | `js/TDAS/grafo.js` | Representar vértices y conexiones entre elementos. |
| Adaptador de grafo | `js/adapters/GrafoComunidad.js` | Gestionar conexiones entre lectores y realizar recorrido BFS. |
| Adaptador de pila | `js/adapters/PilaHistorial.js` | Adaptar la pila a operaciones de consulta del historial. |

Las estructuras de datos se utilizan en la lógica de la aplicación; PostgreSQL/Supabase conserva los datos persistentes.

## Flujo general de uso

1. El lector crea una cuenta o inicia sesión.
2. Explora el catálogo y consulta la información de los libros.
3. Desde la gestión de libros, registra o administra publicaciones según los permisos disponibles.
4. Organiza sus lecturas agregando libros a favoritos o a la cola de pendientes.
5. Completa las lecturas siguiendo el orden FIFO de la cola.
6. Consulta su historial y administra su perfil.
7. Explora la comunidad y conecta con otros lectores.

## Seguridad y consideraciones

- Mantén las credenciales privadas fuera del control de versiones.
- El archivo `.gitignore` contempla archivos de entorno y otros elementos locales; verifica que ningún archivo con secretos se haya agregado previamente al repositorio.
- No desactives RLS para resolver errores de acceso. Revisa las políticas y el usuario autenticado.
- Las operaciones de almacenamiento deben respetar las políticas y límites configurados en Supabase.
- Los datos de prueba y el contenido visible dependen de los registros existentes en la base de datos.

## Estado y alcance

Este README describe la estructura y las funcionalidades identificadas en el código fuente incluido en el proyecto. No constituye por sí solo una certificación de despliegue, disponibilidad del servicio ni aprobación de todas las pruebas funcionales.

Para comprobar el estado de una instalación concreta, valida la configuración de Supabase, las migraciones aplicadas, las políticas RLS, los buckets de Storage y los flujos principales de usuario.

