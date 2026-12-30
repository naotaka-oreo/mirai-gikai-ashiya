import type { GeneralQuestion } from "../types";

/** 質問や答弁の中身があるか。質問の項目名だけのデータなら false */
export function hasExchange(
  question: Pick<GeneralQuestion, "topics" | "raw_text">
): boolean {
  return (
    Boolean(question.raw_text?.trim()) ||
    question.topics.some(
      (topic) => topic.question_summary?.trim() || topic.answer_summary?.trim()
    )
  );
}
