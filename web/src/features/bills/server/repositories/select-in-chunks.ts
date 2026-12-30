import "server-only";

const CHUNK_SIZE = 100;

/**
 * `.in()` に渡すIDが多いとURLが長くなりすぎて失敗するため、分けて取得してまとめる。
 * どれか1つでも失敗したら、一部だけの結果は返さずエラーを返す。
 */
export async function selectInChunks<Row, E>(
  ids: string[],
  select: (
    ids: string[]
  ) => PromiseLike<{ data: Row[] | null; error: E | null }>
): Promise<{ data: Row[] | null; error: E | null }> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
    chunks.push(ids.slice(i, i + CHUNK_SIZE));
  }
  const results = await Promise.all(chunks.map((chunk) => select(chunk)));
  const error = results.find((result) => result.error)?.error ?? null;
  if (error) return { data: null, error };
  return { data: results.flatMap((result) => result.data ?? []), error: null };
}
