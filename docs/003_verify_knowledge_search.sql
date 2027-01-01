-- Проверка поиска после загрузки данных. Использует вектор первого чанка.
with seed as (
  select embedding, count(*) over () as total_chunks
  from public.knowledge_chunks
  order by id
  limit 1
)
select seed.total_chunks, found.file, found.heading, found.similarity
from seed
cross join lateral public.match_knowledge_chunks(seed.embedding, 5) as found
order by found.similarity desc;
