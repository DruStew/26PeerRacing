import type { PostgrestError } from "@supabase/supabase-js";

/** The API returns at most 1,000 rows a request and doesn't say when it stopped short. */
const PAGE = 1000;
/** Ids travel in the web address, so a long list has to be split up. */
const ID_CHUNK = 200;

type Page<T> = PromiseLike<{ data: T[] | null; error: PostgrestError | null }>;
type AllRows<T> = { data: T[]; error: null } | { data: null; error: PostgrestError };

/**
 * Every row of a query, read a page at a time. The query must end its ordering on a unique
 * column (usually `id`), or rows can repeat or go missing between pages:
 *
 *   fetchAllRows((from, to) => db.from("entries").select("id").order("id").range(from, to))
 */
export async function fetchAllRows<T>(page: (from: number, to: number) => Page<T>): Promise<AllRows<T>> {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) return { data: null, error };
    for (const row of data ?? []) all.push(row);
    if ((data?.length ?? 0) < PAGE) return { data: all, error: null };
  }
}

/** Rows for a list of ids of any length. For lookups that match at most a few rows per id. */
export async function fetchByIds<T>(ids: string[], query: (chunk: string[]) => Page<T>): Promise<AllRows<T>> {
  const all: T[] = [];
  for (let i = 0; i < ids.length; i += ID_CHUNK) {
    const { data, error } = await query(ids.slice(i, i + ID_CHUNK));
    if (error) return { data: null, error };
    for (const row of data ?? []) all.push(row);
  }
  return { data: all, error: null };
}
