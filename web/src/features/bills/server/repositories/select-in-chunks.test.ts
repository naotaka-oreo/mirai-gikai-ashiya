import { describe, expect, it, vi } from "vitest";
import { selectInChunks } from "./select-in-chunks";

vi.mock("server-only", () => ({}));

const ids = Array.from({ length: 250 }, (_, i) => String(i));

describe("selectInChunks", () => {
  it("100件ずつに分けて取得し、すべてまとめて返す", async () => {
    const sizes: number[] = [];
    const result = await selectInChunks(ids, async (chunk) => {
      sizes.push(chunk.length);
      return { data: chunk, error: null };
    });
    expect(sizes).toEqual([100, 100, 50]);
    expect(result).toEqual({ data: ids, error: null });
  });

  it("一部が失敗したら、途中までの結果を返さずエラーにする", async () => {
    const result = await selectInChunks(ids, async (chunk) =>
      chunk.includes("120")
        ? { data: null, error: "失敗" }
        : { data: chunk, error: null }
    );
    expect(result).toEqual({ data: null, error: "失敗" });
  });
});
