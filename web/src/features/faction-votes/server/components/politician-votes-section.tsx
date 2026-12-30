import Link from "next/link";
import { RateBar, Tendency } from "../../shared/components/vote-tendency";
import {
  buildPersonStats,
  formatRate,
  getForRate,
  isContested,
} from "../../shared/utils/faction-vote-stats";
import { getVotedBills } from "../loaders/get-voted-bills";

/** 議員紹介ページの「本会議での賛否」 */
export async function PoliticianVotesSection({
  politicianId,
}: {
  politicianId: string;
}) {
  const bills = await getVotedBills();
  const all = buildPersonStats(bills, politicianId);
  if (!all) return null;
  const contested = buildPersonStats(bills.filter(isContested), politicianId);
  const { counts } = all;
  const rate = contested ? getForRate(contested.counts) : null;

  return (
    <section
      aria-labelledby="politician-votes-heading"
      className="space-y-4 border-b border-mirai-border py-7"
    >
      <h2
        id="politician-votes-heading"
        className="text-lg font-bold text-mirai-text"
      >
        本会議での賛否
      </h2>
      <p className="text-sm leading-relaxed text-mirai-text">
        このサイトに載せている議案では、賛成{counts.for}件・反対
        {counts.against}件
        {counts.abstained > 0 && `・棄権${counts.abstained}件`}
        です。
        {counts.other > 0 &&
          `ほかに、議長・欠席などで採決に加わらなかった議案が${counts.other}件あります。`}
      </p>
      {contested && rate !== null && (
        <div className="space-y-3 rounded-xl border border-mirai-border bg-white p-4">
          <h3 className="font-bold text-mirai-text">
            賛否が分かれた議案での判断
          </h3>
          <p className="flex justify-between text-sm font-bold text-mirai-text">
            <span>
              賛成 {formatRate(rate)}（{contested.counts.for}件）
            </span>
            <span>
              反対 {formatRate(1 - rate)}（{contested.counts.against}件）
            </span>
          </p>
          <RateBar counts={contested.counts} />
          <Tendency group={contested} />
        </div>
      )}
      <p className="text-xs leading-5 text-mirai-text-secondary">
        「賛否が分かれた議案」は、反対か棄権をした議員が1人以上いた議案です。賛成や反対の多さは、活動の良し悪しを示すものではありません。
        <Link href="/politicians/votes" className="ml-1 text-primary underline">
          会派ごとの傾向を見る
        </Link>
      </p>
    </section>
  );
}
