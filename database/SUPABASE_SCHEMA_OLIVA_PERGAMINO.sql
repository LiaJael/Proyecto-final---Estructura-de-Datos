-- ============================================================
-- OLIVA & PERGAMINO - ESQUEMA INICIAL PARA SUPABASE / POSTGRESQL
-- Ejecutar una sola vez en Supabase > SQL Editor.
-- Incluye tablas, datos semilla, RLS, permisos y buckets.
-- ============================================================

-- Este no lo volveriamos a tocar Isis, solo es para que te quede.

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 1. PERFILES
-- Un perfil se crea automáticamente al registrarse en Supabase Auth.
-- ------------------------------------------------------------
create table if not exists public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    display_name text not null default 'Lector',
    bio text,
    avatar_path text,
    favorite_authors text[] not null default '{}',
    created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.profiles (id, display_name)
    values (
        new.id,
        coalesce(
            nullif(new.raw_user_meta_data ->> 'display_name', ''),
            nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
            'Lector'
        )
    )
    on conflict (id) do nothing;

    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ------------------------------------------------------------
-- 2. CATEGORÍAS, GÉNEROS Y TEMÁTICAS
-- Se unifican en una tabla y se diferencian mediante category_type.
-- ------------------------------------------------------------
create table if not exists public.categories (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    category_type text not null
        check (category_type in ('category', 'genre', 'topic')),
    description text,
    created_at timestamptz not null default now(),
    unique (name, category_type)
);

insert into public.categories (name, category_type, description) values
    ('Literatura', 'category', 'Obras literarias y narrativas.'),
    ('Ciencia y tecnología', 'category', 'Ciencia, informática e innovación.'),
    ('Historia y cultura', 'category', 'Historia, patrimonio y expresiones culturales.'),
    ('Educación', 'category', 'Aprendizaje, pedagogía e investigación.'),
    ('Desarrollo personal', 'category', 'Crecimiento, hábitos y habilidades personales.'),
    ('Romance', 'genre', 'Historias centradas en relaciones afectivas.'),
    ('Fantasía', 'genre', 'Narraciones con elementos fantásticos.'),
    ('Misterio', 'genre', 'Historias de enigmas e investigación.'),
    ('Terror', 'genre', 'Narraciones de horror y suspenso.'),
    ('Ciencia ficción', 'genre', 'Narraciones basadas en posibilidades científicas o tecnológicas.'),
    ('Novela histórica', 'genre', 'Ficción situada en contextos históricos.'),
    ('Ensayo', 'genre', 'Texto de reflexión y análisis.'),
    ('Poesía', 'genre', 'Obras poéticas.'),
    ('Biografía', 'genre', 'Relatos sobre la vida de una persona.'),
    ('Arqueología', 'topic', 'Sociedades antiguas y cultura material.'),
    ('Historia de Honduras', 'topic', 'Procesos y acontecimientos históricos hondureños.'),
    ('Programación', 'topic', 'Lenguajes, algoritmos y desarrollo de software.'),
    ('Inteligencia artificial', 'topic', 'Sistemas inteligentes y aprendizaje automático.'),
    ('Psicología', 'topic', 'Conducta y procesos mentales.')
on conflict (name, category_type) do nothing;

-- ------------------------------------------------------------
-- 3. LIBROS Y SU RELACIÓN CON CATEGORÍAS / GÉNEROS / TEMAS
-- ------------------------------------------------------------
create table if not exists public.books (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    author text not null,
    publisher text,
    publication_year integer check (publication_year is null or publication_year between 1 and 2200),
    description text,
    cover_path text,
    resource_type text not null default 'none'
        check (resource_type in ('none', 'external', 'pdf')),
    resource_url text,
    resource_path text,
    added_by uuid references auth.users(id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint books_resource_check check (
        (resource_type = 'none' and resource_url is null and resource_path is null)
        or (resource_type = 'external' and resource_url is not null and resource_path is null)
        or (resource_type = 'pdf' and resource_path is not null and resource_url is null)
    )
);

create table if not exists public.book_categories (
    book_id uuid not null references public.books(id) on delete cascade,
    category_id uuid not null references public.categories(id) on delete cascade,
    primary key (book_id, category_id)
);

create index if not exists idx_books_title on public.books (title);
create index if not exists idx_books_author on public.books (author);
create index if not exists idx_books_created_at on public.books (created_at desc);
create index if not exists idx_book_categories_category on public.book_categories (category_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

drop trigger if exists set_books_updated_at on public.books;
create trigger set_books_updated_at
before update on public.books
for each row execute function public.set_updated_at();

-- ------------------------------------------------------------
-- 4. INTERESES LITERARIOS DEL USUARIO
-- Los intereses apuntan a categorías, géneros o temáticas.
-- ------------------------------------------------------------
create table if not exists public.user_interests (
    user_id uuid not null references public.profiles(id) on delete cascade,
    category_id uuid not null references public.categories(id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (user_id, category_id)
);

-- ------------------------------------------------------------
-- 5. CALIFICACIONES Y COMENTARIOS
-- Cada usuario puede registrar una calificación por libro.
-- ------------------------------------------------------------
create table if not exists public.book_reviews (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    book_id uuid not null references public.books(id) on delete cascade,
    rating smallint not null check (rating between 1 and 5),
    comment text,
    created_at timestamptz not null default now(),
    unique (user_id, book_id)
);

create index if not exists idx_book_reviews_book on public.book_reviews (book_id);

-- ------------------------------------------------------------
-- 6. FAVORITOS, COLA DE LECTURA E HISTORIAL
-- Cada una se persiste en PostgreSQL y se carga en su TDA JS.
-- ------------------------------------------------------------
create table if not exists public.favorites (
    user_id uuid not null references public.profiles(id) on delete cascade,
    book_id uuid not null references public.books(id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (user_id, book_id)
);

create table if not exists public.reading_queue (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    book_id uuid not null references public.books(id) on delete cascade,
    created_at timestamptz not null default now(),
    unique (user_id, book_id)
);

create index if not exists idx_reading_queue_order on public.reading_queue (user_id, created_at);

create table if not exists public.reading_history (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    book_id uuid not null references public.books(id) on delete cascade,
    read_at timestamptz not null default now(),
    unique (user_id, book_id)
);

create index if not exists idx_reading_history_stack on public.reading_history (user_id, read_at desc);

-- ------------------------------------------------------------
-- 6.1. OPERACIÓN TRANSACCIONAL: TERMINAR EL PRIMER PENDIENTE
-- Inserta en historial y elimina de la cola dentro de una única llamada.
-- Si una operación falla, PostgreSQL revierte ambas.
-- ------------------------------------------------------------
create or replace function public.complete_reading(p_book_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
    if (select auth.uid()) is null then
        raise exception 'Debes iniciar sesión para completar una lectura.';
    end if;

    if not exists (
        select 1 from public.reading_queue q
        where q.user_id = (select auth.uid())
          and q.book_id = p_book_id
    ) then
        raise exception 'El libro no se encuentra en tu cola de lectura.';
    end if;

    insert into public.reading_history (user_id, book_id, read_at)
    values ((select auth.uid()), p_book_id, now())
    on conflict (user_id, book_id)
    do update set read_at = excluded.read_at;

    delete from public.reading_queue
    where user_id = (select auth.uid())
      and book_id = p_book_id;
end;
$$;

grant execute on function public.complete_reading(uuid) to authenticated;

-- ------------------------------------------------------------
-- 7. SEGUIDORES: GRAFO DIRIGIDO
-- follower_id -> followed_id. Seguir no implica seguimiento mutuo.
-- ------------------------------------------------------------
create table if not exists public.follows (
    follower_id uuid not null references public.profiles(id) on delete cascade,
    followed_id uuid not null references public.profiles(id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (follower_id, followed_id),
    check (follower_id <> followed_id)
);

create index if not exists idx_follows_followed on public.follows (followed_id);

-- ------------------------------------------------------------
-- 8. ACTIVAR RLS EN TODAS LAS TABLAS EXPUESTAS
-- ------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.books enable row level security;
alter table public.book_categories enable row level security;
alter table public.user_interests enable row level security;
alter table public.book_reviews enable row level security;
alter table public.favorites enable row level security;
alter table public.reading_queue enable row level security;
alter table public.reading_history enable row level security;
alter table public.follows enable row level security;

-- Permisos mínimos para el cliente web.
grant select on public.categories, public.books, public.book_categories, public.book_reviews to anon, authenticated;
grant insert, update, delete on public.books, public.book_categories to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.user_interests, public.favorites,
    public.reading_queue, public.reading_history, public.follows, public.book_reviews to authenticated;

-- ------------------------------------------------------------
-- 9. POLÍTICAS RLS
-- ------------------------------------------------------------

-- Perfiles: solo usuarios autenticados pueden consultar la comunidad;
-- cada usuario solo modifica su propio perfil.
drop policy if exists "Authenticated can view profiles" on public.profiles;
create policy "Authenticated can view profiles"
on public.profiles for select to authenticated
using (true);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- Categorías: lectura pública; cambios mediante SQL Editor durante el proyecto.
drop policy if exists "Categories are readable" on public.categories;
create policy "Categories are readable"
on public.categories for select to anon, authenticated
using (true);

-- Libros: catálogo visible; cada usuario gestiona los libros que registró.
drop policy if exists "Books are readable" on public.books;
create policy "Books are readable"
on public.books for select to anon, authenticated
using (true);

drop policy if exists "Users insert own books" on public.books;
create policy "Users insert own books"
on public.books for insert to authenticated
with check (added_by = (select auth.uid()));

drop policy if exists "Users update own books" on public.books;
create policy "Users update own books"
on public.books for update to authenticated
using (added_by = (select auth.uid()))
with check (added_by = (select auth.uid()));

drop policy if exists "Users delete own books" on public.books;
create policy "Users delete own books"
on public.books for delete to authenticated
using (added_by = (select auth.uid()));

-- Relación libros-categorías: visible públicamente; editable solo por quien registró el libro.
drop policy if exists "Book categories are readable" on public.book_categories;
create policy "Book categories are readable"
on public.book_categories for select to anon, authenticated
using (true);

drop policy if exists "Owners add book categories" on public.book_categories;
create policy "Owners add book categories"
on public.book_categories for insert to authenticated
with check (
    exists (
        select 1 from public.books b
        where b.id = book_categories.book_id
          and b.added_by = (select auth.uid())
    )
);

drop policy if exists "Owners remove book categories" on public.book_categories;
create policy "Owners remove book categories"
on public.book_categories for delete to authenticated
using (
    exists (
        select 1 from public.books b
        where b.id = book_categories.book_id
          and b.added_by = (select auth.uid())
    )
);

-- Intereses: cada usuario administra sus propias preferencias.
drop policy if exists "Users manage own interests" on public.user_interests;
create policy "Users manage own interests"
on public.user_interests for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- Reseñas: lectura pública; cada usuario administra su propia reseña.
drop policy if exists "Reviews are readable" on public.book_reviews;
create policy "Reviews are readable"
on public.book_reviews for select to anon, authenticated
using (true);

drop policy if exists "Users insert own reviews" on public.book_reviews;
create policy "Users insert own reviews"
on public.book_reviews for insert to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "Users update own reviews" on public.book_reviews;
create policy "Users update own reviews"
on public.book_reviews for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "Users delete own reviews" on public.book_reviews;
create policy "Users delete own reviews"
on public.book_reviews for delete to authenticated
using (user_id = (select auth.uid()));

-- Favoritos, cola e historial: cada usuario ve y modifica solo sus registros.
drop policy if exists "Users manage own favorites" on public.favorites;
create policy "Users manage own favorites"
on public.favorites for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "Users manage own queue" on public.reading_queue;
create policy "Users manage own queue"
on public.reading_queue for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "Users manage own history" on public.reading_history;
create policy "Users manage own history"
on public.reading_history for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- Grafo social: usuarios autenticados pueden leer aristas;
-- solo pueden crear/eliminar relaciones cuyo origen sea su propio usuario.
drop policy if exists "Authenticated can view follows" on public.follows;
create policy "Authenticated can view follows"
on public.follows for select to authenticated
using (true);

drop policy if exists "Users follow from own account" on public.follows;
create policy "Users follow from own account"
on public.follows for insert to authenticated
with check (follower_id = (select auth.uid()));

drop policy if exists "Users unfollow from own account" on public.follows;
create policy "Users unfollow from own account"
on public.follows for delete to authenticated
using (follower_id = (select auth.uid()));

-- ------------------------------------------------------------
-- 10. STORAGE: PORTADAS, AVATARES Y PDF
-- Portadas y avatares son públicos; PDF requiere sesión autenticada.
-- Archivos deben guardarse dentro de una carpeta cuyo nombre sea el UID:
-- <uid>/nombre-archivo.ext
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
    ('book-covers', 'book-covers', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
    ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
    ('book-pdfs', 'book-pdfs', false, 20971520, array['application/pdf'])
on conflict (id) do update set
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Cada usuario puede listar sus propias portadas y fotografías.
drop policy if exists "Public can view book covers and avatars" on storage.objects;

create policy "Users can list own cover and avatar files"
on storage.objects for select to authenticated
using (
    bucket_id in ('book-covers', 'avatars')
    and (storage.foldername(name))[1] = (select auth.uid())::text
);

-- Los PDF del catálogo pueden descargarse por usuarios autenticados.
drop policy if exists "Authenticated can read book PDFs" on storage.objects;
create policy "Authenticated can read book PDFs"
on storage.objects for select to authenticated
using (bucket_id = 'book-pdfs');

-- Cada usuario carga archivos solo en su propia carpeta de cada bucket.
drop policy if exists "Users upload own library files" on storage.objects;
create policy "Users upload own library files"
on storage.objects for insert to authenticated
with check (
    bucket_id in ('book-covers', 'avatars', 'book-pdfs')
    and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users update own library files" on storage.objects;
create policy "Users update own library files"
on storage.objects for update to authenticated
using (
    bucket_id in ('book-covers', 'avatars', 'book-pdfs')
    and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
    bucket_id in ('book-covers', 'avatars', 'book-pdfs')
    and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users delete own library files" on storage.objects;
create policy "Users delete own library files"
on storage.objects for delete to authenticated
using (
    bucket_id in ('book-covers', 'avatars', 'book-pdfs')
    and (storage.foldername(name))[1] = (select auth.uid())::text
);

-- ============================================================
-- FIN DEL SCRIPT
-- Nota: tras ejecutarlo, crear usuarios desde Authentication > Users
-- o desde el formulario de registro de la aplicación.
-- ============================================================
