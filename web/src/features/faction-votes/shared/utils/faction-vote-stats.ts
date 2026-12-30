import type { MemberVote } from "@/features/committee-minutes/shared/types/bill-vote";
import type {
  Agreement,
  GroupStats,
  KindStats,
  Stance,
  VoteCounts,
  VotedBill,
  VoteGroup,
} from "../types";
import { BILL_KINDS } from "./bill-kind";

const emptyCounts = (): VoteCounts => ({
  for: 0,
  against: 0,
  abstained: 0,
  other: 0,
});

function addVote(counts: VoteCounts, vote: MemberVote) {
  if (
    vote.result === "for" ||
    vote.result === "against" ||
    vote.result === "abstained"
  ) {
    counts[vote.result] += 1;
  } else {
    counts.other += 1;
  }
}

/** 会派に属さない議員は、まとまって判断しているわけではないので1人ずつ扱う */
export function getGroupKey(vote: MemberVote): string {
  const faction = vote.faction?.trim();
  return faction && faction !== "無所属"
    ? `faction:${faction}`
    : `person:${vote.name}`;
}

/** 反対か棄権をした議員が1人以上いる議案 */
export function isContested(bill: VotedBill): boolean {
  return bill.votes.some(
    (vote) => vote.result === "against" || vote.result === "abstained"
  );
}

export function getDecisionYear(bill: VotedBill): number | null {
  const western = bill.decisionDate.match(/^(\d{4})/);
  if (western) return Number(western[1]);
  const reiwa = bill.decisionDate.match(/^令和(\d+|元)年/);
  if (!reiwa) return null;
  return 2018 + (reiwa[1] === "元" ? 1 : Number(reiwa[1]));
}

/** 賛成 ÷（賛成＋反対）。採決に加わっていなければ null */
export function getForRate(counts: VoteCounts): number | null {
  const total = counts.for + counts.against;
  return total === 0 ? null : counts.for / total;
}

/** 反対が1票でもあれば「100%」、賛成が1票でもあれば「0%」とは表示しない */
export function formatRate(rate: number | null): string {
  if (rate === null) return "―";
  if (rate === 0 || rate === 1) return `${rate * 100}%`;
  const rounded = Math.round(rate * 1000) / 10;
  return `${Math.min(99.9, Math.max(0.1, rounded))}%`;
}

export function getStance(votes: readonly MemberVote[]): Stance {
  const results = new Set(
    votes
      .map((vote) => vote.result)
      .filter(
        (result): result is "for" | "against" | "abstained" =>
          result === "for" || result === "against" || result === "abstained"
      )
  );
  if (results.size === 0) return "none";
  if (results.size > 1) return "mixed";
  return [...results][0];
}

/** 議案1件について、会派（または議員1人）ごとの判断を返す */
export function getStances(bill: VotedBill): Map<string, Stance> {
  const votes = new Map<string, MemberVote[]>();
  for (const vote of bill.votes) {
    const key = getGroupKey(vote);
    votes.set(key, [...(votes.get(key) ?? []), vote]);
  }
  return new Map([...votes].map(([key, list]) => [key, getStance(list)]));
}

/**
 * 集計に出てくる会派・議員の一覧。賛成率などでは並べず、
 * いちばん新しい採決の公式の表の並び順にする（今はない会派はそのあと）。
 */
export function getGroups(
  bills: readonly VotedBill[],
  latest: VotedBill | undefined
): VoteGroup[] {
  const currentKeys = new Set(latest?.votes.map(getGroupKey));
  const ordered = [
    ...(latest?.votes ?? []),
    ...[...bills]
      .sort((a, b) => b.decisionDate.localeCompare(a.decisionDate))
      .flatMap((bill) => bill.votes),
  ];
  const present = new Set(bills.flatMap((bill) => bill.votes.map(getGroupKey)));
  const groups = new Map<string, VoteGroup>();
  for (const vote of ordered) {
    const key = getGroupKey(vote);
    if (groups.has(key) || !present.has(key)) continue;
    const isFaction = key.startsWith("faction:");
    groups.set(key, {
      key,
      name: isFaction ? key.slice("faction:".length) : vote.name,
      kind: isFaction ? "faction" : "person",
      isCurrent: currentKeys.has(key),
    });
  }
  return [...groups.values()];
}

function buildKindStats(
  bills: readonly VotedBill[],
  stancesByBill: ReadonlyMap<string, ReadonlyMap<string, Stance>>,
  key: string
): KindStats[] {
  return BILL_KINDS.flatMap((kind) => {
    const stats: KindStats = {
      kind,
      total: 0,
      for: 0,
      against: 0,
      abstained: 0,
      mixed: 0,
      notForBills: [],
    };
    for (const bill of bills) {
      if (bill.kind !== kind) continue;
      const stance = stancesByBill.get(bill.billId)?.get(key);
      if (!stance || stance === "none") continue;
      stats.total += 1;
      stats[stance] += 1;
      if (stance !== "for") stats.notForBills.push({ bill, stance });
    }
    return stats.total > 0 ? [stats] : [];
  });
}

export function buildGroupStats(
  bills: readonly VotedBill[],
  groups: readonly VoteGroup[]
): GroupStats[] {
  const totals = new Map(groups.map((g) => [g.key, emptyCounts()]));
  for (const vote of bills.flatMap((bill) => bill.votes)) {
    const counts = totals.get(getGroupKey(vote));
    if (counts) addVote(counts, vote);
  }
  const stances = new Map(bills.map((b) => [b.billId, getStances(b)]));
  return groups.map((group) => ({
    ...group,
    counts: totals.get(group.key) ?? emptyCounts(),
    byKind: buildKindStats(bills, stances, group.key),
  }));
}

/** 傾向として挙げるのに必要な議案の数。少ない件数から傾向を言わないため */
export const MIN_BILLS_FOR_TENDENCY = 3;

/** 反対が半分以上だった議案の種類を、反対の割合が高い順に返す */
export function getOftenAgainst(byKind: readonly KindStats[]): KindStats[] {
  return byKind
    .filter(
      (k) => k.total >= MIN_BILLS_FOR_TENDENCY && k.against / k.total >= 0.5
    )
    .sort((a, b) => b.against / b.total - a.against / a.total);
}

/** すべて賛成だった議案の種類を返す */
export function getAlwaysFor(byKind: readonly KindStats[]): KindStats[] {
  return byKind.filter(
    (k) => k.total >= MIN_BILLS_FOR_TENDENCY && k.for === k.total
  );
}

/**
 * 2つの会派が同じ判断をした件数。
 * どちらかの会派の中で判断が割れた議案と、採決に加わっていない議案は数えない。
 */
export function getAgreement(
  bills: readonly VotedBill[],
  a: string,
  b: string
): Agreement {
  const result = { same: 0, total: 0 };
  for (const bill of bills) {
    const stances = getStances(bill);
    const [x, y] = [stances.get(a), stances.get(b)];
    if (!x || !y || [x, y].some((s) => s === "mixed" || s === "none")) continue;
    result.total += 1;
    if (x === y) result.same += 1;
  }
  return result;
}

/** 議員1人の賛否をまとめる。会派の移動に関係なく、その議員の票をすべて数える */
export function buildPersonStats(
  bills: readonly VotedBill[],
  politicianId: string
): GroupStats | null {
  const own = bills.flatMap((bill) => {
    const votes = bill.votes
      .filter((vote) => vote.politicianId === politicianId)
      .map((vote) => ({ ...vote, faction: null }));
    return votes.length > 0 ? [{ ...bill, votes }] : [];
  });
  return buildGroupStats(own, getGroups(own, own[0]))[0] ?? null;
}
