-- База знаний для RAG. Выполните в Supabase SQL Editor один раз.
create extension if not exists vector;

create table if not exists public.knowledge_chunks (
  id bigint generated always as identity primary key,
  file text not null,
  heading text not null,
  content text not null,
  embedding vector(1536) not null
);

create index if not exists knowledge_chunks_embedding_idx
  on public.knowledge_chunks using ivfflat (embedding vector_cosine_ops) with (lists = 100);

create or replace function public.match_knowledge_chunks(
  query_embedding vector(1536),
  match_count integer default 5
) returns table (file text, heading text, content text, similarity double precision)
language sql stable
as $$
  select k.file, k.heading, k.content, 1 - (k.embedding <=> query_embedding) as similarity
  from public.knowledge_chunks k
  order by k.embedding <=> query_embedding
  limit least(greatest(match_count, 1), 20);
$$;
