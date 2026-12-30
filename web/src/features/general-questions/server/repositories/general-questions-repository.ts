import "server-only";
import { createAdminClient } from "@mirai-gikai/supabase";
import type { GeneralQuestion } from "../../shared/types";
import { hasExchange } from "../../shared/utils/has-exchange";

export type QuestionNotice = GeneralQuestion & {
  session: { name: string; slug: string | null; start_date: string };
};

export async function findPublishedGeneralQuestionsBySession(
  sessionId: string
): Promise<GeneralQuestion[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("general_questions")
    .select("*")
    .eq("council_session_id", sessionId)
    .eq("publish_status", "published")
    .order("session_day", { ascending: true })
    .order("question_order", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch general questions: ${error.message}`);
  }

  return (
    (data ?? []).map((row) => ({
      ...row,
      topics: Array.isArray(row.topics) ? row.topics : [],
    })) as GeneralQuestion[]
  ).filter(hasExchange);
}

export async function findLatestSessionSlugWithPublishedQuestions(): Promise<
  string | null
> {
  const supabase = createAdminClient();

  const { data: rows, error: qErr } = await supabase
    .from("general_questions")
    .select("council_session_id")
    .eq("publish_status", "published");

  if (qErr || !rows?.length) return null;

  const ids = [
    ...new Set(
      rows.map((r: { council_session_id: string }) => r.council_session_id)
    ),
  ];

  const { data: session, error: sErr } = await supabase
    .from("council_sessions")
    .select("slug")
    .in("id", ids)
    .order("start_date", { ascending: false })
    .limit(1)
    .single();

  if (sErr) return null;
  return session?.slug ?? null;
}

export async function findPublishedGeneralQuestionById(
  id: string
): Promise<GeneralQuestion | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("general_questions")
    .select("*")
    .eq("id", id)
    .eq("publish_status", "published")
    .single();

  if (error) {
    if (error.code === "PGRST116") return null;
    throw new Error(`Failed to fetch general question: ${error.message}`);
  }

  const question = {
    ...data,
    topics: Array.isArray(data.topics) ? data.topics : [],
  } as GeneralQuestion;
  return hasExchange(question) ? question : null;
}

/**
 * 公開中の一般質問を、会期の新しい順に返す。質問の項目だけのデータも含む。
 * 議員または会期で絞り込んで使う。
 */
export async function findQuestionNotices(filter: {
  politicianId?: string;
  sessionSlug?: string;
}): Promise<QuestionNotice[]> {
  const supabase = createAdminClient();
  let query = supabase
    .from("general_questions")
    .select("*, council_sessions!inner(name, slug, start_date)")
    .eq("publish_status", "published");
  if (filter.politicianId) {
    query = query.eq("politician_id", filter.politicianId);
  }
  if (filter.sessionSlug) {
    query = query.eq("council_sessions.slug", filter.sessionSlug);
  }
  const { data, error } = await query.order("question_order");
  if (error) {
    throw new Error(`Failed to fetch question notices: ${error.message}`);
  }

  return (data ?? [])
    .map(({ council_sessions, ...row }) => ({
      ...(row as unknown as GeneralQuestion),
      topics: (Array.isArray(row.topics)
        ? row.topics
        : []) as GeneralQuestion["topics"],
      session: council_sessions,
    }))
    .sort((a, b) => b.session.start_date.localeCompare(a.session.start_date));
}

/** 一般質問が載っている会期を、新しい順に返す */
export async function findSessionsWithQuestions() {
  const { data, error } = await createAdminClient()
    .from("council_sessions")
    .select("name, slug, start_date, general_questions!inner(id)")
    .eq("general_questions.publish_status", "published")
    .order("start_date", { ascending: false });
  if (error) {
    throw new Error(`Failed to fetch question sessions: ${error.message}`);
  }
  return (data ?? []).flatMap(({ name, slug }) =>
    slug ? [{ name, slug }] : []
  );
}
