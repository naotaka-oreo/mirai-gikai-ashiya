import type { MemberVote } from "@/features/committee-minutes/shared/types/bill-vote";

export type VotedBill = {
  billId: string;
  billNumber: string;
  title: string;
  decisionDate: string;
  /** 議案の種類（bill-kind.ts） */
  kind: string;
  votes: readonly MemberVote[];
};

export type VoteCounts = {
  for: number;
  against: number;
  abstained: number;
  /** 欠席・退席・除斥・議長など、賛否を示していない数 */
  other: number;
};

/** 会派の判断。会派の中で賛否や棄権が割れたときは mixed、だれも採決に加わらなければ none */
export type Stance = "for" | "against" | "abstained" | "mixed" | "none";

/** 会派、または会派に属さない議員1人 */
export type VoteGroup = {
  key: string;
  name: string;
  kind: "faction" | "person";
  /** いちばん新しい採決の時点で存在するか */
  isCurrent: boolean;
};

/** 議案の種類ごとの、会派としての判断。件数は議案の数 */
export type KindStats = {
  kind: string;
  /** 会派として採決に加わった議案の数 */
  total: number;
  for: number;
  against: number;
  abstained: number;
  mixed: number;
  /** 賛成でまとまらなかった議案（反対・棄権・会派内で分かれた） */
  notForBills: { bill: VotedBill; stance: Stance }[];
};

export type GroupStats = VoteGroup & {
  counts: VoteCounts;
  byKind: KindStats[];
};

export type Agreement = { same: number; total: number };
