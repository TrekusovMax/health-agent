-- Проверка схемы RAG. Запрос только читает системные каталоги PostgreSQL.
select 'vector extension' as check_name,
       exists (select 1 from pg_extension where extname = 'vector') as ok
union all
select 'knowledge_chunks table',
       to_regclass('public.knowledge_chunks') is not null
union all
select 'embedding vector(1536)',
       exists (
         select 1
         from pg_attribute a
         join pg_type t on t.oid = a.atttypid
         where a.attrelid = to_regclass('public.knowledge_chunks')
           and a.attname = 'embedding' and not a.attisdropped
           and t.typname = 'vector' and a.atttypmod = 1536
       )
union all
select 'cosine vector index',
       exists (
         select 1 from pg_indexes
         where schemaname = 'public' and tablename = 'knowledge_chunks'
           and indexdef like '%vector_cosine_ops%'
       )
union all
select 'match_knowledge_chunks function',
       exists (
         select 1 from pg_proc p
         join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and p.proname = 'match_knowledge_chunks'
           and p.pronargs = 2 and p.proretset
       );
