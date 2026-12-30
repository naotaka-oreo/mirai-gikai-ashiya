import { describe, expect, it } from "vitest";
import type { BillVoteResult } from "@/features/committee-minutes/shared/types/bill-vote";
import type { VotedBill } from "../types";
import {
  buildGroupStats,
  buildPersonStats,
  formatRate,
  getAgreement,
  getAlwaysFor,
  getDecisionYear,
  getForRate,
  getGroups,
  getOftenAgainst,
  getStances,
  isContested,
} from "./faction-vote-stats";

const bill = (
  date: string,
  votes: [string, string | null, BillVoteResult][],
  kind = "決算"
): VotedBill => ({
  billId: date,
  billNumber: "第1号議案",
  title: "議案",
  decisionDate: date,
  kind,
  votes: votes.map(([name, faction, result]) => ({
    politicianId: null,
    name,
    faction,
    result,
  })),
});

const old = bill("2022-03-01", [
  ["あ", "旧会派", "for"],
  ["い", "A会", "against"],
]);
const split = bill(
  "2026-03-01",
  [
    ["い", "A会", "for"],
    ["う", "A会", "for"],
    ["え", "B会", "against"],
    ["お", "B会", "chair"],
    ["か", null, "abstained"],
    ["き", null, "absent"],
  ],
  "市の予算"
);
const mixed = bill("2026-03-02", [
  ["い", "A会", "for"],
  ["う", "A会", "against"],
  ["え", "B会", "for"],
]);
const all = [old, split, mixed];

describe("faction-vote-stats", () => {
  it("議長・欠席・棄権は賛成率の分母に入れない", () => {
    const stats = buildGroupStats(all, getGroups(all, split));
    const b = stats.find((s) => s.name === "B会");
    expect(b?.counts).toEqual({ for: 1, against: 1, abstained: 0, other: 1 });
    expect(getForRate({ for: 0, against: 0, abstained: 2, other: 1 })).toBe(
      null
    );
  });

  it("議案の種類ごとに、会派としての判断を議案の数で数える", () => {
    const stats = buildGroupStats(all, getGroups(all, split));
    const a = stats.find((s) => s.name === "A会");
    expect(a?.byKind.find((k) => k.kind === "決算")).toMatchObject({
      total: 2,
      for: 0,
      against: 1,
      mixed: 1,
      notForBills: [
        { bill: old, stance: "against" },
        { bill: mixed, stance: "mixed" },
      ],
    });
    // 採決に加わっていない議案は数えない
    expect(stats.find((s) => s.name === "き")?.byKind).toEqual([]);
  });

  it("議員1人の票は、会派が変わっても続けて数える", () => {
    const own = (
      faction: string | null,
      result: BillVoteResult,
      date: string
    ) => {
      const b = bill(date, [
        ["い", faction, result],
        ["う", "A会", "against"],
      ]);
      return {
        ...b,
        votes: b.votes.map((v) => ({ ...v, politicianId: `id-${v.name}` })),
      };
    };
    const bills = [
      own("A会", "for", "2026-02-01"),
      own(null, "against", "2025-02-01"),
    ];
    expect(buildPersonStats(bills, "id-い")?.counts).toEqual({
      for: 1,
      against: 1,
      abstained: 0,
      other: 0,
    });
    expect(buildPersonStats(bills, "だれでもない")).toBe(null);
  });

  it("件数が少ない種類は傾向に入れない", () => {
    const kind = (name: string, total: number, against: number) => ({
      kind: name,
      total,
      for: total - against,
      against,
      abstained: 0,
      mixed: 0,
      notForBills: [],
    });
    const kinds = [
      kind("半分", 4, 2),
      kind("少ない", 2, 2),
      kind("多い", 5, 4),
      kind("半分未満", 5, 2),
      kind("全部賛成", 3, 0),
    ];
    expect(getOftenAgainst(kinds).map((k) => k.kind)).toEqual(["多い", "半分"]);
    expect(getAlwaysFor(kinds).map((k) => k.kind)).toEqual(["全部賛成"]);
  });

  it("会派に属さない議員は1人ずつ、今の会派・昔の会派の順に並べる", () => {
    const groups = getGroups(all, split);
    expect(groups.map((g) => g.name)).toEqual([
      "A会",
      "B会",
      "か",
      "き",
      "旧会派",
    ]);
    expect(groups.at(-1)?.isCurrent).toBe(false);
    expect(groups[2].kind).toBe("person");
  });

  it("絞り込んだ議案に出てこない会派は載せない", () => {
    expect(getGroups([old], split).map((g) => g.name)).toEqual([
      "A会",
      "旧会派",
    ]);
  });

  it("会派の判断をまとめ、割れたときは mixed にする", () => {
    expect(getStances(mixed).get("faction:A会")).toBe("mixed");
    expect(getStances(split).get("faction:B会")).toBe("against");
    expect(getStances(split).get("person:き")).toBe("none");
  });

  it("同じ判断の件数から、会派内で割れた議案を除く", () => {
    expect(getAgreement(all, "faction:A会", "faction:B会")).toEqual({
      same: 0,
      total: 1,
    });
  });

  it("反対か棄権があれば「賛否が分かれた議案」", () => {
    expect(isContested(split)).toBe(true);
    expect(isContested(bill("2026-01-01", [["い", "A会", "for"]]))).toBe(false);
  });

  it("端数を丸めて100%や0%にしない", () => {
    expect(formatRate(0.9999)).toBe("99.9%");
    expect(formatRate(0.0001)).toBe("0.1%");
    expect(formatRate(1)).toBe("100%");
    expect(formatRate(null)).toBe("―");
  });

  it("西暦と令和の採決日から年を読む", () => {
    expect(getDecisionYear(split)).toBe(2026);
    expect(getDecisionYear(bill("令和5年3月1日", []))).toBe(2023);
    expect(getDecisionYear(bill("不明", []))).toBe(null);
  });
});
