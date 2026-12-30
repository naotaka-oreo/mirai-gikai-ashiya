import Link from "next/link";
import { siteConfig } from "@/config/site.config";
import {
  RateBar,
  STANCE_LABELS,
  Tendency,
} from "../../shared/components/vote-tendency";
import type { GroupStats, VotedBill, VoteGroup } from "../../shared/types";
import { BILL_KINDS } from "../../shared/utils/bill-kind";
import {
  buildGroupStats,
  formatRate,
  getAgreement,
  getDecisionYear,
  getForRate,
  getGroups,
  getStances,
  isContested,
  MIN_BILLS_FOR_TENDENCY,
} from "../../shared/utils/faction-vote-stats";
import { getVotedBills } from "../loaders/get-voted-bills";

const INITIAL_BILLS = 20;
const HEADING =
  "border-l-4 border-brand pl-3 text-lg font-bold text-mirai-text";
const NOTE = "text-sm leading-relaxed text-mirai-text-secondary";
const LINK = "underline decoration-primary-accent underline-offset-2";

function buildHref(year: number | undefined, contestedOnly: boolean) {
  const params = new URLSearchParams();
  if (year) params.set("year", String(year));
  if (!contestedOnly) params.set("scope", "all");
  const query = params.toString();
  return `/politicians/votes${query ? `?${query}` : ""}`;
}

function FilterLinks({
  label,
  options,
}: {
  label: string;
  options: { text: string; href: string; active: boolean }[];
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-bold text-mirai-text">{label}</span>
      {options.map(({ text, href, active }) => (
        <Link
          key={text}
          href={href}
          scroll={false}
          aria-current={active ? "page" : undefined}
          className={`rounded-full border px-3 py-1.5 text-sm ${
            active
              ? "border-mirai-text bg-mirai-text font-bold text-white"
              : "border-mirai-border bg-white text-mirai-text"
          }`}
        >
          {text}
        </Link>
      ))}
    </nav>
  );
}

/** 種類ごとの反対件数。色の濃さは反対の割合で、数字を必ず併記する */
function KindTable({ factions }: { factions: GroupStats[] }) {
  const kinds = BILL_KINDS.filter((kind) =>
    factions.some((f) => f.byKind.some((k) => k.kind === kind))
  );
  return (
    <div className="overflow-x-auto rounded-xl border border-mirai-border bg-white">
      <table className="w-full min-w-[860px] border-collapse text-center text-sm text-mirai-text">
        <thead>
          <tr>
            <th scope="col" className="w-44 p-2 text-left text-xs">
              議案の種類
            </th>
            {factions.map((faction) => (
              <th key={faction.key} scope="col" className="p-2 text-xs">
                {faction.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {kinds.map((kind) => (
            <tr key={kind} className="border-t border-mirai-border">
              <th scope="row" className="p-2 text-left text-xs">
                {kind}
              </th>
              {factions.map((faction) => {
                const k = faction.byKind.find((item) => item.kind === kind);
                if (!k) return <td key={faction.key}>―</td>;
                const share = k.against / k.total;
                return (
                  <td
                    key={faction.key}
                    className="whitespace-nowrap p-2"
                    style={{
                      backgroundColor: `rgb(251 146 60 / ${share * 0.6})`,
                    }}
                  >
                    <span className="block font-bold">反対{k.against}件</span>
                    <span className="text-xs">{k.total}件中</span>
                    {k.abstained + k.mixed > 0 && (
                      <span className="block text-xs">
                        {[
                          k.abstained > 0 && `棄権${k.abstained}`,
                          k.mixed > 0 && `分かれた${k.mixed}`,
                        ]
                          .filter(Boolean)
                          .join("・")}
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GroupCard({ group }: { group: GroupStats }) {
  const { counts } = group;
  const rate = getForRate(counts);
  return (
    <li className="space-y-3 rounded-xl border border-mirai-border bg-white p-4">
      <h3 className="font-bold text-mirai-text">
        {group.name}
        {!group.isCurrent && (
          <span className="ml-2 text-xs font-normal text-mirai-text-secondary">
            {group.kind === "faction" ? "今はない会派" : "過去の所属・議員"}
          </span>
        )}
      </h3>
      {rate === null ? (
        <p className={NOTE}>この条件では、賛成・反対の票がありません。</p>
      ) : (
        <>
          <p className="flex justify-between text-sm font-bold text-mirai-text">
            <span>賛成 {formatRate(rate)}</span>
            <span>反対 {formatRate(1 - rate)}</span>
          </p>
          <RateBar counts={counts} />
        </>
      )}
      <p className="text-xs text-mirai-text-secondary">
        賛成{counts.for}票・反対{counts.against}票
        {counts.abstained > 0 && `・棄権${counts.abstained}`}
        {counts.other > 0 && `・採決に加わらず${counts.other}`}
      </p>
      <Tendency group={group} />
    </li>
  );
}

function AgreementTable({
  bills,
  factions,
}: {
  bills: VotedBill[];
  factions: VoteGroup[];
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-mirai-border bg-white">
      <table className="w-full min-w-[640px] border-collapse text-center text-sm text-mirai-text">
        <thead>
          <tr>
            <th scope="col" className="w-36 p-2 text-left text-xs">
              会派
            </th>
            {factions.map((faction) => (
              <th key={faction.key} scope="col" className="p-2 text-xs">
                {faction.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {factions.map((row) => (
            <tr key={row.key} className="border-t border-mirai-border">
              <th scope="row" className="p-2 text-left text-xs">
                {row.name}
              </th>
              {factions.map((column) => {
                if (row.key === column.key) {
                  return (
                    <td key={column.key} className="bg-mirai-surface p-2">
                      ―
                    </td>
                  );
                }
                const { same, total } = getAgreement(
                  bills,
                  row.key,
                  column.key
                );
                return (
                  <td key={column.key} className="p-2">
                    {total === 0 ? (
                      "―"
                    ) : (
                      <>
                        <span className="block font-bold">
                          {formatRate(same / total)}
                        </span>
                        <span className="text-xs text-mirai-text-secondary">
                          {total}件中{same}件
                        </span>
                      </>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ContestedBillList({
  bills,
  names,
}: {
  bills: VotedBill[];
  names: ReadonlyMap<string, string>;
}) {
  return (
    <ul className="space-y-3">
      {bills.map((bill) => {
        const stances = [...getStances(bill)];
        return (
          <li
            key={bill.billId}
            className="space-y-2 rounded-xl border border-mirai-border bg-white p-4 text-sm text-mirai-text"
          >
            <p className="text-xs text-mirai-text-secondary">
              {bill.decisionDate}・{bill.billNumber}
            </p>
            <Link
              href={`/bills/${bill.billId}`}
              className={`font-bold ${LINK}`}
            >
              {bill.title}
            </Link>
            <dl className="space-y-1">
              {STANCE_LABELS.map(([stance, label]) => {
                const groups = stances
                  .filter(([, value]) => value === stance)
                  .map(([key]) => names.get(key) ?? key);
                if (groups.length === 0) return null;
                return (
                  <div key={stance} className="flex gap-2">
                    <dt className="shrink-0 font-bold">{label}</dt>
                    <dd>{groups.join("、")}</dd>
                  </div>
                );
              })}
            </dl>
          </li>
        );
      })}
    </ul>
  );
}

export async function FactionVotesView({
  year,
  contestedOnly,
}: {
  year?: string;
  contestedOnly: boolean;
}) {
  const allBills = await getVotedBills();
  const years = [
    ...new Set(allBills.map(getDecisionYear).filter((y) => y !== null)),
  ].sort((a, b) => b - a);
  const selectedYear = years.find((y) => String(y) === year);
  const inYear = selectedYear
    ? allBills.filter((bill) => getDecisionYear(bill) === selectedYear)
    : allBills;
  const contested = inYear.filter(isContested);
  const bills = contestedOnly ? contested : inYear;

  const groups = getGroups(bills, allBills[0]);
  const names = new Map(groups.map((group) => [group.key, group.name]));
  const stats = buildGroupStats(bills, groups);
  const factions = stats.filter((group) => group.kind === "faction");
  const people = stats.filter((group) => group.kind === "person");
  const contestedNames = new Map([
    ...names,
    ...getGroups(contested, allBills[0]).map((g) => [g.key, g.name] as const),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-5 py-10 sm:px-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold text-mirai-text">
          会派ごとの賛否の傾向
        </h1>
        <p className={NOTE}>
          {siteConfig.councilName}
          の本会議で、各会派がどれくらい賛成・反対したかをまとめています。市が公表している議員別の審議結果をもとに計算しました。
        </p>
        <Link
          href="/politicians"
          className="inline-block text-primary underline"
        >
          議員紹介を見る
        </Link>
      </header>

      <div className="space-y-3">
        <FilterLinks
          label="議案"
          options={[
            {
              text: "賛否が分かれた議案だけ",
              href: buildHref(selectedYear, true),
              active: contestedOnly,
            },
            {
              text: "すべての議案",
              href: buildHref(selectedYear, false),
              active: !contestedOnly,
            },
          ]}
        />
        <FilterLinks
          label="採決した年"
          options={[
            {
              text: "すべて",
              href: buildHref(undefined, contestedOnly),
              active: !selectedYear,
            },
            ...years.map((y) => ({
              text: `${y}年`,
              href: buildHref(y, contestedOnly),
              active: y === selectedYear,
            })),
          ]}
        />
        <p className="text-sm text-mirai-text">
          採決された{inYear.length}件のうち、賛否が分かれた議案は
          <strong>{contested.length}件</strong>です。今は
          <strong>{bills.length}件</strong>を集計しています。
        </p>
      </div>

      {bills.length === 0 ? (
        <p className="py-10 text-center text-sm text-mirai-text-secondary">
          この条件で集計できる議案はありません。
        </p>
      ) : (
        <>
          <section aria-labelledby="faction-rate" className="space-y-4">
            <h2 id="faction-rate" className={HEADING}>
              会派ごとの賛成・反対の割合
            </h2>
            <ul className="grid items-start gap-4 md:grid-cols-2">
              {factions.map((group) => (
                <GroupCard key={group.key} group={group} />
              ))}
            </ul>
          </section>

          {factions.length > 0 && (
            <section aria-labelledby="kind-table" className="space-y-4">
              <h2 id="kind-table" className={HEADING}>
                どんな議案で反対したか
              </h2>
              <p className={NOTE}>
                議案の種類ごとに、会派として反対した件数です。色が濃いほど、反対の割合が高いことを示します。
              </p>
              <KindTable factions={factions} />
            </section>
          )}

          {people.length > 0 && (
            <section aria-labelledby="person-rate" className="space-y-4">
              <h2 id="person-rate" className={HEADING}>
                会派に属さない議員
              </h2>
              <p className={NOTE}>
                それぞれが個別に判断しているため、1人ずつ表示します。会派に属していなかった間の票だけを数えています。
              </p>
              <ul className="grid items-start gap-4 md:grid-cols-2">
                {people.map((group) => (
                  <GroupCard key={group.key} group={group} />
                ))}
              </ul>
            </section>
          )}

          {factions.length > 1 && (
            <section aria-labelledby="agreement" className="space-y-4">
              <h2 id="agreement" className={HEADING}>
                会派どうしの判断の一致
              </h2>
              <p className={NOTE}>
                2つの会派が同じ判断（賛成・反対・棄権）をした議案の割合です。会派の中で判断が分かれた議案は除いています。
              </p>
              <AgreementTable bills={bills} factions={factions} />
            </section>
          )}

          {contested.length > 0 && (
            <section aria-labelledby="contested" className="space-y-4">
              <h2 id="contested" className={HEADING}>
                賛否が分かれた議案（{contested.length}件）
              </h2>
              <ContestedBillList
                bills={contested.slice(0, INITIAL_BILLS)}
                names={contestedNames}
              />
              {contested.length > INITIAL_BILLS && (
                <details>
                  <summary className="cursor-pointer py-2 text-primary underline">
                    残りの{contested.length - INITIAL_BILLS}件を表示
                  </summary>
                  <div className="mt-3">
                    <ContestedBillList
                      bills={contested.slice(INITIAL_BILLS)}
                      names={contestedNames}
                    />
                  </div>
                </details>
              )}
            </section>
          )}
        </>
      )}

      <section
        aria-labelledby="how-to-read"
        className="space-y-2 rounded-xl bg-mirai-surface p-5"
      >
        <h2 id="how-to-read" className="font-bold text-mirai-text">
          数字の見方
        </h2>
        <ul className={`list-disc space-y-1 pl-5 ${NOTE}`}>
          <li>
            割合は、議案ごとの議員1人の判断を1票と数え、「賛成
            ÷（賛成＋反対）」で計算しています。棄権・欠席・退席・除斥・議長は割合に入れていません。
          </li>
          <li>
            「賛否が分かれた議案」は、反対か棄権をした議員が1人以上いた議案です。
          </li>
          <li>会派は、採決した時点の所属で数えています。</li>
          <li>
            議案の種類は、議案の番号と名前だけをもとにこのサイトで分けたものです。会派ごとのカードには、
            {MIN_BILLS_FOR_TENDENCY}
            件以上あった種類だけを載せています。
          </li>
          <li>
            種類ごとの件数は、会派の中で判断がそろった議案をもとに数えています。そろわなかった議案は「分かれた」としています。
          </li>
          <li>
            賛成や反対が多いことは、良い・悪いを示すものではありません。反対の理由は、この数字からは分かりません。
          </li>
        </ul>
      </section>
    </div>
  );
}
