import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/layouts/container";
import {
  LegalPageLayout,
  LegalParagraph,
  LegalSectionTitle,
} from "@/components/layouts/legal-page-layout";
import { siteConfig } from "@/config/site.config";
import { getSiteAppearance } from "@/features/site-appearance/server/loaders/get-site-appearance";

export async function generateMetadata(): Promise<Metadata> {
  const { siteTitle } = await getSiteAppearance();
  return {
    title: `よくあるご質問`,
    description: `${siteTitle}に関するよくあるご質問`,
  };
}

type FaqItem = {
  question: string;
  answer: React.ReactNode;
};

type FaqParams = {
  siteName: string;
  operatorName: string;
  operatorContactUrl: string;
  councilBaseUrl: string;
  councilBillsUrl: string;
};

function FaqExternalLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  if (!href) return <>{children}</>;
  return (
    <Link
      href={href}
      target="_blank"
      rel="noreferrer"
      className="underline underline-offset-2"
    >
      {children}
    </Link>
  );
}

const buildFaqs = ({
  siteName,
  operatorName,
  operatorContactUrl,
  councilBaseUrl,
  councilBillsUrl,
}: FaqParams): FaqItem[] => [
  {
    question: `${siteName}とは何ですか？`,
    answer: (
      <>
        {siteConfig.siteDescription}。{siteConfig.residentShortLabel}
        の皆さまが議会の動向を把握しやすくすることを目的としています。
      </>
    ),
  },
  {
    question: "政党や市が運営しているサイトですか？",
    answer: (
      <>
        いいえ。{siteName}
        は個人が独自に運営している非公式のサイトで、{siteConfig.cityName}・
        {siteConfig.councilName}
        や政党チームみらいが運営しているものではありません。特定の政党・議員・候補者を応援する目的のサイトではありません。公開されている「みらい議会」のプログラムを改変して使っています。
        <br />
        ご意見・不具合等は、政党ではなく、運営者（
        <FaqExternalLink href={operatorContactUrl}>
          {operatorName}
        </FaqExternalLink>
        ）にご連絡ください。
      </>
    ),
  },
  {
    question: "議案の情報はどこから取得していますか？",
    answer: (
      <>
        <FaqExternalLink href={councilBillsUrl}>
          {siteConfig.councilName}公式サイト
        </FaqExternalLink>
        に公開されている情報をもとに掲載しています。最新情報や正確な内容については公式サイトをご確認ください。
      </>
    ),
  },
  {
    question: "掲載している記録はいつのものですか？",
    answer: (
      <>
        このサイトは、{siteConfig.records.since}
        からの記録をもとに掲載しています。{siteConfig.councilShortLabel}
        の会議や議案だけでなく、議員や{siteConfig.mayorLabel}の情報も対象です。
        {siteConfig.records.before}
        の記録は掲載していません。それより前の情報は、
        <FaqExternalLink href={councilBaseUrl}>
          {siteConfig.councilName}公式サイト
        </FaqExternalLink>
        をご確認ください。
      </>
    ),
  },
  {
    question: "AIによる解説や要約は載せていますか？",
    answer: (
      <>
        載せていません。サイトの作成と資料の整理にはAIも使っていますが、議案の名前・議決の結果・賛否・一般質問の項目は、公式資料をもとに掲載しています。
      </>
    ),
  },
  {
    question: "個人情報はどのように扱われますか？",
    answer: (
      <>
        詳細は
        <Link href="/privacy" className="underline underline-offset-2">
          プライバシーポリシー
        </Link>
        をご確認ください。
      </>
    ),
  },
  {
    question: "不具合や意見はどこに連絡すればいいですか？",
    answer: (
      <>
        運営者（
        <FaqExternalLink href={operatorContactUrl}>
          {operatorName}
        </FaqExternalLink>
        ）までご連絡ください。なお、政党の窓口への連絡はご遠慮ください。
      </>
    ),
  },
  {
    question: "ふりがな（ルビ）はどのようにふっているのですか？",
    answer: (
      <>
        ふりがな（ルビ）は、一般財団法人ルビ財団の「ルビフルボタン」というサービスを使用して、自動で表示しています。
        固有名詞などふりがなが不正確な箇所については、今後手動で正しいふりがなに変更していく予定です。
      </>
    ),
  },
];

export default async function FaqPage() {
  const {
    siteTitle,
    operatorName,
    operatorContactUrl,
    councilBaseUrl,
    councilBillsUrl,
  } = await getSiteAppearance();
  const faqs = buildFaqs({
    siteName: siteTitle,
    operatorName,
    operatorContactUrl,
    councilBaseUrl,
    councilBillsUrl,
  });
  return (
    <LegalPageLayout
      title="よくあるご質問"
      description={`${siteTitle}に関するよくあるご質問をまとめています。`}
      className="pt-24 md:pt-12"
    >
      <Container className="space-y-10">
        {faqs.map((faq) => (
          <section key={faq.question} className="space-y-3">
            <LegalSectionTitle>{faq.question}</LegalSectionTitle>
            <LegalParagraph as="div">{faq.answer}</LegalParagraph>
          </section>
        ))}
      </Container>
    </LegalPageLayout>
  );
}
