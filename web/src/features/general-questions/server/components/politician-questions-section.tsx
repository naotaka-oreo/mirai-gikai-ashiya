import { ArrowRight, ExternalLink } from "lucide-react";
import Link from "next/link";
import {
  getCouncilNewsletter,
  isNoticeOnly,
} from "../../shared/utils/council-newsletter";
import { hasExchange } from "../../shared/utils/has-exchange";
import {
  findQuestionNotices,
  type QuestionNotice,
} from "../repositories/general-questions-repository";

const INITIAL_COUNT = 4;

function NoticeList({ notices }: { notices: QuestionNotice[] }) {
  return (
    <ol className="space-y-3">
      {notices.map((notice) => (
        <li
          key={notice.id}
          className="space-y-2 rounded-lg border border-border bg-card p-4"
        >
          <h3 className="text-sm font-bold text-mirai-text">
            {notice.session.name}
            {notice.topics[0]?.category === "総括質問" && (
              <span className="ml-2 font-normal text-mirai-text-secondary">
                総括質問（会派の代表）
              </span>
            )}
          </h3>
          {isNoticeOnly(notice.session.slug, notice.questioner_name) && (
            <p className="text-xs leading-5 text-mirai-text-secondary">
              届け出のみ（市議会だよりの質問者に入っていないため、回数に数えていません）
            </p>
          )}
          {notice.summary && (
            <p className="text-sm leading-relaxed text-mirai-text">
              {notice.summary}
            </p>
          )}
          <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-mirai-text">
            {notice.topics.map((topic) => (
              <li key={topic.title}>{topic.title}</li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-4 text-xs font-semibold text-primary">
            {hasExchange(notice) && (
              <Link
                href={`/general-questions?id=${notice.id}`}
                className="inline-flex items-center gap-1 hover:underline"
              >
                一問一答を見る
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            )}
            <NewsletterLink sessionSlug={notice.session.slug} />
            {notice.source_url && (
              <a
                href={notice.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:underline"
              >
                出典
                <ExternalLink aria-hidden="true" className="size-3.5" />
              </a>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

function NewsletterLink({ sessionSlug }: { sessionSlug: string | null }) {
  const newsletter = getCouncilNewsletter(sessionSlug);
  if (!newsletter) return null;
  return (
    <a
      href={newsletter.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 hover:underline"
    >
      質問と答えを読む（市議会だより第{newsletter.issue}号）
      <ExternalLink aria-hidden="true" className="size-3.5" />
    </a>
  );
}

/** 議員紹介ページの「一般質問で取り上げたこと」 */
export async function PoliticianQuestionsSection({
  politicianId,
}: {
  politicianId: string;
}) {
  const notices = await findQuestionNotices({ politicianId });
  const asked = notices.filter(
    (n) => !isNoticeOnly(n.session.slug, n.questioner_name)
  );
  const topicCount = asked.reduce((sum, n) => sum + n.topics.length, 0);

  return (
    <section
      aria-labelledby="politician-gq-heading"
      className="space-y-4 border-b border-mirai-border py-7"
    >
      <h2
        id="politician-gq-heading"
        className="text-lg font-bold text-mirai-text"
      >
        一般質問で取り上げたこと
      </h2>
      {notices.length === 0 ? (
        <p className="text-sm text-mirai-text-secondary">
          このサイトに載せている期間には、一般質問の記録がありません。
        </p>
      ) : (
        <>
          <p className="text-sm text-mirai-text">
            このサイトに載せている期間に、
            <strong>{asked.length}回</strong>の定例会で
            <strong>{topicCount}項目</strong>を質問しています。
          </p>
          <NoticeList notices={notices.slice(0, INITIAL_COUNT)} />
          {notices.length > INITIAL_COUNT && (
            <details>
              <summary className="cursor-pointer py-1 text-sm text-primary underline">
                残りの{notices.length - INITIAL_COUNT}回を見る
              </summary>
              <div className="mt-3">
                <NoticeList notices={notices.slice(INITIAL_COUNT)} />
              </div>
            </details>
          )}
        </>
      )}
      <p className="text-xs leading-5 text-mirai-text-secondary">
        議員が事前に届け出た質問項目です。当日の内容と異なる場合があります。3月の定例会では、会派の代表が総括質問を行います。掲載している期間に、議長を務めている間の一般質問はありませんでした。委員会での発言や地域での活動は含まれないため、回数だけで活動の量は比べられません。
      </p>
    </section>
  );
}
