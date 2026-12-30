import "server-only";
import { createAdminClient } from "@mirai-gikai/supabase";

const PAGE_SIZE = 500;

/** 公開中の議案の賛否をすべて取得する（一度に取れる件数に上限があるため分けて取る） */
export async function findPublishedBillVotes() {
  const supabase = createAdminClient();
  const fetchPage = (from: number) =>
    supabase
      .from("bill_votes")
      .select("*, bills!inner(publish_status)")
      .eq("bills.publish_status", "published")
      .order("id")
      .range(from, from + PAGE_SIZE - 1);
  const rows: NonNullable<Awaited<ReturnType<typeof fetchPage>>["data"]> = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await fetchPage(from);
    if (error) throw new Error(`Failed to fetch bill votes: ${error.message}`);
    rows.push(...data);
    if (data.length < PAGE_SIZE) return rows;
  }
}
