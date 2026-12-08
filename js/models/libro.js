/**Modelo de dominio Libro.
 * Convierte el registro devuelto por Supabase en un objeto uniforme que puede utilizar el catálogo y la lista enlazada.
**/
export class Libro {
    constructor(registro) {
        this.id = registro.id;
        this.titulo = registro.title;
        this.autor = registro.author;
        this.editorial = registro.publisher ?? null;
        this.anio = registro.publication_year ?? null;
        this.descripcion = registro.description ?? "";
        this.portada = registro.cover_path ?? null;
        this.tipoRecurso = registro.resource_type ?? "none";
        this.urlRecurso = registro.resource_url ?? null;
        this.rutaRecurso = registro.resource_path ?? null;
        this.agregadoPor = registro.added_by ?? null;
        this.fechaCreacion = registro.created_at ?? null;
        const relaciones = registro.book_categories ?? [];
        this.categorias = relaciones.map((relacion) => relacion.categories).filter(Boolean);
        this.categoriaPrincipal = this.categorias.find((categoria) => categoria.category_type === "category") ?? null;
        this.categoriaPrincipalId = this.categoriaPrincipal?.id ?? null;
        this.generos = this.categorias.filter((categoria) => categoria.category_type === "genre");
        this.generoIds = this.generos.map((genero) => genero.id);
        this.nombreGeneros = this.generos.map((genero) => genero.name).join(", ");
        this.temas = this.categorias.filter((categoria) => categoria.category_type === "topic" );
        this.temaIds = this.temas.map((tema) => tema.id);
        this.nombreTemas = this.temas.map((tema) => tema.name).join(", ");
        
        this.genero = this.categorias.find((categoria) => categoria.category_type === "genre" ) ?? null;
        this.generoId = this.genero?.id ?? null;
        this.nombreGenero = this.genero?.name ?? "Sin género";
        this.nombreCategoriaPrincipal = this.categoriaPrincipal?.name ?? "Sin categoría";
    }
}