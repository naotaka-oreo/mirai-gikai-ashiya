import { siteConfig } from "@/config/site.config";
import { FactionVotesView } from "@/features/faction-votes/server/components/faction-votes-view";

export const metadata = {
  title: "会派ごとの賛否の傾向",
  description: `${siteConfig.councilName}の本会議での賛成・反対の割合を、会派ごとにまとめています。`,
};

export const dynamic = "force-dynamic";

export default async function FactionVotesPage({
  searchParams,
}: {
  searchParams: Promise<{
    year?: string | string[];
    scope?: string | string[];
  }>;
}) {
  const { year, scope } = await searchParams;
  return (
    <FactionVotesView
      year={typeof year === "string" ? year : undefined}
      contestedOnly={scope !== "all"}
    />
  );
}
