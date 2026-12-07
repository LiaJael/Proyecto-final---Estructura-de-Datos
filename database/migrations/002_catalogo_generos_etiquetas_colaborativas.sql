-- ============================================================
-- OLIVA & PERGAMINO
-- 002 - Ampliación de géneros y etiquetas colaborativas
--
-- Seguro para ejecutar más de una vez (idempotente).
-- No crea tablas ni elimina libros, relaciones o intereses.
-- Permite que usuarios autenticados creen SOLO temas/etiquetas.
-- No permite crear, editar ni eliminar categorías o géneros desde
-- el cliente web.
-- ============================================================

begin;

-- 1. Unificar el género antiguo "Misterio" con el nombre acordado.
-- Si ya existe el nombre nuevo, se conservan las relaciones de ambos.
do $$
declare
    v_old_id uuid;
    v_new_id uuid;
begin
    select id into v_old_id
      from public.categories
     where category_type = 'genre'
       and lower(btrim(name)) = lower('Misterio')
     order by created_at, id
     limit 1;

    select id into v_new_id
      from public.categories
     where category_type = 'genre'
       and lower(btrim(name)) = lower('Misterio y novela detectivesca')
     order by created_at, id
     limit 1;

    if v_old_id is not null and v_new_id is null then
        update public.categories
           set name = 'Misterio y novela detectivesca'
         where id = v_old_id;
    elsif v_old_id is not null and v_new_id is not null and v_old_id <> v_new_id then
        insert into public.book_categories (book_id, category_id)
        select book_id, v_new_id
          from public.book_categories
         where category_id = v_old_id
        on conflict (book_id, category_id) do nothing;

        delete from public.book_categories where category_id = v_old_id;

        insert into public.user_interests (user_id, category_id, created_at)
        select user_id, v_new_id, created_at
          from public.user_interests
         where category_id = v_old_id
        on conflict (user_id, category_id) do nothing;

        delete from public.user_interests where category_id = v_old_id;
        delete from public.categories where id = v_old_id;
    end if;
end;
$$;

-- 2. Consolidar clasificaciones duplicadas por tipo y nombre
-- ignorando mayúsculas/minúsculas y espacios externos. Las relaciones
-- de libros e intereses se trasladan al registro conservado.
do $$
declare
    v_duplicate record;
begin
    for v_duplicate in
        select id, keeper_id
          from (
                select id,
                       first_value(id) over (
                           partition by category_type, lower(btrim(name))
                           order by created_at, id
                       ) as keeper_id,
                       row_number() over (
                           partition by category_type, lower(btrim(name))
                           order by created_at, id
                       ) as position
                  from public.categories
          ) ranked
         where position > 1
    loop
        insert into public.book_categories (book_id, category_id)
        select book_id, v_duplicate.keeper_id
          from public.book_categories
         where category_id = v_duplicate.id
        on conflict (book_id, category_id) do nothing;

        delete from public.book_categories
         where category_id = v_duplicate.id;

        insert into public.user_interests (user_id, category_id, created_at)
        select user_id, v_duplicate.keeper_id, created_at
          from public.user_interests
         where category_id = v_duplicate.id
        on conflict (user_id, category_id) do nothing;

        delete from public.user_interests
         where category_id = v_duplicate.id;

        delete from public.categories
         where id = v_duplicate.id;
    end loop;
end;
$$;

-- 3. Evitar duplicados futuros por diferencias de mayúsculas/minúsculas.
create unique index if not exists categories_type_name_ci_uidx
    on public.categories (category_type, lower(btrim(name)));

-- 4. Catálogo oficial de 25 géneros literarios.
-- Los existentes conservan su ID; solo se insertan los que faltan.
insert into public.categories (name, category_type, description) values
    ('Romance', 'genre', 'Historias centradas en relaciones afectivas.'),
    ('Fantasía', 'genre', 'Narraciones con elementos fantásticos.'),
    ('Ciencia ficción', 'genre', 'Narraciones basadas en posibilidades científicas o tecnológicas.'),
    ('Misterio y novela detectivesca', 'genre', 'Historias de enigmas, investigación y resolución de misterios.'),
    ('Thriller y suspenso', 'genre', 'Narraciones de tensión, peligro e intriga.'),
    ('Terror', 'genre', 'Narraciones que buscan provocar miedo o inquietud.'),
    ('Novela histórica', 'genre', 'Ficción situada en contextos y épocas históricas.'),
    ('Aventura', 'genre', 'Historias de exploración, desafíos y viajes.'),
    ('Distopía y utopía', 'genre', 'Ficciones sobre sociedades ideales o indeseables.'),
    ('Realismo mágico', 'genre', 'Narraciones que integran elementos extraordinarios en entornos cotidianos.'),
    ('Drama', 'genre', 'Historias centradas en conflictos y experiencias humanas.'),
    ('Humor y sátira', 'genre', 'Obras que emplean humor, ironía o crítica satírica.'),
    ('Cuento', 'genre', 'Narración literaria breve.'),
    ('Poesía', 'genre', 'Obras organizadas mediante lenguaje poético.'),
    ('Teatro', 'genre', 'Obras concebidas para su representación escénica.'),
    ('Fábula y alegoría', 'genre', 'Relatos simbólicos y narraciones con intención moral o reflexiva.'),
    ('Novela gráfica y cómic', 'genre', 'Narraciones secuenciales mediante imágenes y texto.'),
    ('Ensayo', 'genre', 'Textos de reflexión, análisis y argumentación.'),
    ('Biografía', 'genre', 'Relatos documentados sobre la vida de una persona.'),
    ('Autobiografía y memorias', 'genre', 'Relatos de vida escritos desde la experiencia personal.'),
    ('Crónica y periodismo narrativo', 'genre', 'Relatos de hechos reales con recursos narrativos.'),
    ('Divulgación científica', 'genre', 'Comunicación accesible de conocimientos científicos.'),
    ('Divulgación histórica', 'genre', 'Comunicación accesible de procesos y acontecimientos históricos.'),
    ('Viajes y exploración', 'genre', 'Relatos y obras sobre viajes, lugares y exploraciones.'),
    ('Novela contemporánea', 'genre', 'Narrativa ambientada en contextos contemporáneos.')
on conflict do nothing;

-- 5. Añadir etiquetas iniciales útiles como sugerencias.
-- Los lectores podrán crear otras desde el formulario.
insert into public.categories (name, category_type, description) values
    ('Viajes en el tiempo', 'topic', 'Historias y estudios relacionados con viajes temporales.'),
    ('Escocia', 'topic', 'Lugares, historia y cultura de Escocia.'),
    ('Tierras Altas', 'topic', 'Cultura, historia y geografía de las Tierras Altas escocesas.'),
    ('Historia', 'topic', 'Procesos, épocas y acontecimientos históricos.'),
    ('Relaciones humanas', 'topic', 'Vínculos, convivencia y experiencias interpersonales.')
on conflict do nothing;

-- 6. Permisos: cualquier visitante puede consultar clasificaciones;
-- solo usuarios autenticados pueden insertar registros de tipo topic.
-- Nadie puede editar o borrar categorías/géneros/temas desde el cliente.
alter table public.categories enable row level security;

revoke insert, update, delete on table public.categories from public, anon, authenticated;
grant select on table public.categories to anon, authenticated;
grant insert on table public.categories to authenticated;

drop policy if exists "Authenticated users can create topic labels" on public.categories;
create policy "Authenticated users can create topic labels"
on public.categories
for insert
to authenticated
with check (
    category_type = 'topic'
    and name = btrim(name)
    and char_length(name) between 2 and 50
);

commit;

-- Resultado esperado:
-- * 25 géneros disponibles.
-- * categorías preexistentes conservadas.
-- * temas iniciales disponibles como sugerencias.
-- * usuarios autenticados pueden crear solamente topic.
-- * anon no puede insertar; nadie puede modificar/eliminar categorías.

select
    count(*) filter (where category_type = 'category') as categorias_principales,
    count(*) filter (where category_type = 'genre') as generos_literarios,
    count(*) filter (where category_type = 'topic') as temas_y_etiquetas,
    exists (
        select 1
          from pg_policies
         where schemaname = 'public'
           and tablename = 'categories'
           and policyname = 'Authenticated users can create topic labels'
           and cmd = 'INSERT'
    ) as politica_crear_solo_temas,
    has_table_privilege('anon', 'public.categories', 'INSERT') as anon_puede_insertar,
    has_table_privilege('authenticated', 'public.categories', 'INSERT') as autenticados_pueden_insertar,
    has_table_privilege('authenticated', 'public.categories', 'UPDATE') as autenticados_pueden_editar,
    has_table_privilege('authenticated', 'public.categories', 'DELETE') as autenticados_pueden_eliminar
from public.categories;
