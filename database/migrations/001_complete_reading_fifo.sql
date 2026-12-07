-- Migración independiente. No modifica el esquema inicial ni las políticas RLS.
create or replace function public.complete_reading(p_book_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_user_id uuid := (select auth.uid());
    v_first_book_id uuid;
begin
    if v_user_id is null then
        raise exception 'Debes iniciar sesión para completar una lectura.';
    end if;

    perform pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(v_user_id::text, 0)
    );

    select q.book_id
      into v_first_book_id
      from public.reading_queue q
     where q.user_id = v_user_id
     order by q.created_at asc, q.id asc
     limit 1
     for update;

    if v_first_book_id is null then
        raise exception 'No tienes libros pendientes en tu cola de lectura.';
    end if;

    if v_first_book_id <> p_book_id then
        raise exception 'Debes completar primero el libro que encabeza tu lista de pendientes.';
    end if;

    insert into public.reading_history (user_id, book_id, read_at)
    values (v_user_id, p_book_id, now());

    delete from public.reading_queue
     where user_id = v_user_id
       and book_id = p_book_id;
end;
$$;

revoke execute on function public.complete_reading(uuid) from public;
revoke execute on function public.complete_reading(uuid) from anon;
grant execute on function public.complete_reading(uuid) to authenticated;
