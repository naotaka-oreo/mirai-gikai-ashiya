import Link from "next/link";
import type { GroupStats, KindStats, Stance, VoteCounts } from "../types";
import {
  getAlwaysFor,
  getForRate,
  getOftenAgainst,
} from "../utils/faction-vote-stats";

const NOTE = "text-sm leading-relaxed text-mirai-text-secondary";
const LINK = "underline decoration-primary-accent underline-offset-2";

export const STANCE_LABELS: [Stance, string][] = [
  ["for", "賛成"],
  ["against", "反対"],
  ["abstained", "棄権"],
  ["mixed", "会派内で分かれた"],
];
const STANCE_TEXT = new Map(STANCE_LABELS);

export function RateBar({ counts }: { counts: VoteCounts }) {
  const rate = getForRate(counts);
  if (rate === null) return null;
  return (
    <div
      aria-hidden="true"
      className="flex h-4 gap-0.5 overflow-hidden rounded bg-white"
    >
      <div className="bg-sky-700" style={{ flexGrow: rate, flexBasis: 0 }} />
      <div
        className="bg-orange-400"
        style={{ flexGrow: 1 - rate, flexBasis: 0 }}
      />
    </div>
  );
}

function KindSummary({ label, kinds }: { label: string; kinds: KindStats[] }) {
  return (
    <div>
      <dt className="font-bold">{label}</dt>
      <dd>
        <ul className="list-disc pl-5">
          {kinds.map((k) => (
            <li key={k.kind}>
              {k.kind}
              <span className="text-xs text-mirai-text-secondary">
                （{k.total}件中、反対{k.against}件）
              </span>
            </li>
          ))}
        </ul>
      </dd>
    </div>
  );
}

export function Tendency({ group }: { group: Pick<GroupStats, "byKind"> }) {
  const oftenAgainst = getOftenAgainst(group.byKind);
  const alwaysFor = getAlwaysFor(group.byKind);
  const kinds = group.byKind.filter((k) => k.notForBills.length > 0);
  return (
    <div className="space-y-3 border-t border-mirai-border pt-3 text-sm leading-relaxed text-mirai-text">
      {oftenAgainst.length + alwaysFor.length > 0 ? (
        <dl className="space-y-3">
          {oftenAgainst.length > 0 && (
            <KindSummary label="半分以上で反対した種類" kinds={oftenAgainst} />
          )}
          {alwaysFor.length > 0 && (
            <KindSummary label="すべて賛成した種類" kinds={alwaysFor} />
          )}
        </dl>
      ) : (
        <p className={NOTE}>
          どちらかにかたよった種類は、この条件では見当たりません。
        </p>
      )}
      {kinds.length > 0 && (
        <details>
          <summary className="cursor-pointer py-1 text-primary underline">
            反対・棄権などをした議案を見る
          </summary>
          <div className="mt-2 space-y-4">
            {kinds.map((k) => (
              <div key={k.kind}>
                <h4 className="font-bold">
                  {k.kind}
                  <span className="text-xs font-normal text-mirai-text-secondary">
                    （{k.total}件中{k.notForBills.length}件）
                  </span>
                </h4>
                <ul className="mt-1 space-y-2">
                  {k.notForBills.map(({ bill, stance }) => (
                    <li key={bill.billId}>
                      <span className="text-xs text-mirai-text-secondary">
                        {bill.decisionDate}・{STANCE_TEXT.get(stance)}
                      </span>
                      <Link
                        href={`/bills/${bill.billId}`}
                        className={`block ${LINK}`}
                      >
                        {bill.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
