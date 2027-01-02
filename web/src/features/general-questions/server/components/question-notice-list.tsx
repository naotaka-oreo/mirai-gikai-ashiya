import Link from "next/link";
import {
  getCouncilNewsletter,
  isNoticeOnly,
} from "../../shared/utils/council-newsletter";
import {
  findQuestionNotices,
  findSessionsWithQuestions,
} from "../repositories/general-questions-repository";

/** 定例会ごとに、だれが何を質問したかの一覧 */
export async function QuestionNoticeList({
  sessionSlug,
}: {
  sessionSlug?: string;
}) {
  const sessions = await findSessionsWithQuestions();
  const selected = sessions.find((s) => s.slug === sessionSlug) ?? sessions[0];
  if (!selected) {
    return (
      <p className="rounded-xl border border-border bg-card p-8 text-center text-sm text-mirai-text-secondary">
        現在公開されている一般質問データはありません。
      </p>
    );
  }
  const notices = await findQuestionNotices({ sessionSlug: selected.slug });
  const newsletter = getCouncilNewsletter(selected.slug);
  const sourceUrl = notices.find((n) => n.source_url)?.source_url;

  return (
    <div className="space-y-6">
      <nav aria-label="定例会を選ぶ" className="flex flex-wrap gap-2">
        {sessions.map(({ name, slug }) => (
          <Link
            key={slug}
            href={`/general-questions?session=${slug}`}
            aria-current={slug === selected.slug ? "page" : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm ${
              slug === selected.slug
                ? "border-mirai-text bg-mirai-text font-bold text-white"
                : "border-mirai-border bg-white text-mirai-text"
            }`}
          >
            {name.replace("定例会", "")}
          </Link>
        ))}
      </nav>
      <h2 className="text-lg font-bold text-mirai-text">
        {selected.name}の{notices[0]?.topics[0]?.category ?? "一般質問"}
      </h2>
      <div className="rounded-xl border border-brand-accent bg-brand-light p-4 text-sm leading-relaxed text-mirai-text">
        {newsletter ? (
          <>
            <a
              href={newsletter.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-primary underline"
            >
              質問と答えを「あしや市議会だより」第{newsletter.issue}
              号で読む（PDF）
            </a>
            <p className="mt-1 text-xs text-mirai-text-secondary">
              芦屋市議会が発行する広報紙です。やり取りの一部が紹介されています。
            </p>
          </>
        ) : (
          "この回の質問と答えを載せた市議会だよりは、まだ確認できていません。発行されたらリンクを付けます。"
        )}
      </div>
      <ul className="grid items-start gap-4 md:grid-cols-2">
        {notices.map((notice) => (
          <li
            key={notice.id}
            className="rounded-xl border border-border bg-card p-4"
          >
            <p className="font-bold text-mirai-text">
              {notice.politician_id ? (
                <Link
                  href={`/politicians/${notice.politician_id}`}
                  className="text-primary underline"
                >
                  {notice.questioner_name}
                </Link>
              ) : (
                notice.questioner_name
              )}
              {notice.questioner_party && (
                <span className="ml-2 text-xs font-normal text-mirai-text-secondary">
                  {notice.questioner_party}
                </span>
              )}
            </p>
            {isNoticeOnly(selected.slug, notice.questioner_name) && (
              <p className="text-xs leading-5 text-mirai-text-secondary">
                届け出のみ（市議会だよりの質問者に入っていないため、当日は質問していない可能性があります）
              </p>
            )}
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-mirai-text">
              {notice.topics.map((topic) => (
                <li key={topic.title}>{topic.title}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <p className="text-sm leading-relaxed text-mirai-text-secondary">
        議員が事前に届け出た質問項目です。当日の内容と異なる場合があります。
        {sourceUrl && (
          <>
            出典：
            <a
              href={sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline"
            >
              市の質問項目一覧表（PDF）
            </a>
          </>
        )}
      </p>
    </div>
  );
}
