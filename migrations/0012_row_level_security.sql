-- Hosted Postgres providers such as Supabase publish the public schema over a
-- REST API. Row level security with no policies refuses every role except the
-- table owner, which is the role this application connects as.
do $$
declare
  item record;
begin
  for item in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', item.tablename);
  end loop;
end
$$;
