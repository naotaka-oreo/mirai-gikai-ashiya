import type { Metadata } from "next";
import { Container } from "@/components/layouts/container";
import { siteConfig } from "@/config/site.config";
import { GeneralQuestionsBrowser } from "@/features/general-questions/client/components/general-questions-browser";
import { QuestionNoticeList } from "@/features/general-questions/server/components/question-notice-list";
import { loadGeneralQuestions } from "@/features/general-questions/server/loaders/load-general-questions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `一般質問`,
  description: `${siteConfig.councilName}の一般質問で、議員が取り上げた項目を定例会ごとに確認できます。`,
};

type GeneralQuestionsPageProps = {
  searchParams: Promise<{ id?: string; session?: string }>;
};

export default async function GeneralQuestionsPage({
  searchParams,
}: GeneralQuestionsPageProps) {
  const [{ id, session }, questions] = await Promise.all([
    searchParams,
    loadGeneralQuestions(),
  ]);

  return (
    <Container className="py-10">
      <div className="space-y-6">
        <header className="space-y-2">
          <p className="inline-flex rounded-full border border-brand-accent bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
            {siteConfig.councilName} 一般質問
          </p>
          <h1 className="text-2xl font-bold text-mirai-text">議員の一般質問</h1>
          <p className="text-sm text-mirai-text-secondary">
            議員が、市政について{siteConfig.mayorLabel}
            などに質問した項目です。
          </p>
        </header>
        {questions.length > 0 ? (
          <GeneralQuestionsBrowser
            questions={questions}
            initialSelectedId={id ?? null}
          />
        ) : (
          <QuestionNoticeList sessionSlug={session} />
        )}
      </div>
    </Container>
  );
}
