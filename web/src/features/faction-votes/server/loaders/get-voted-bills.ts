import "server-only";
import { parseBillVoteRow } from "@/features/committee-minutes/shared/utils/parse-bill-vote-row";
import type { VotedBill } from "../../shared/types";
import { getBillKind } from "../../shared/utils/bill-kind";
import { findPublishedBillVotes } from "../repositories/voted-bill-repository";

/** 公開中の議案の賛否を、採決日の新しい順に返す */
export async function getVotedBills(): Promise<VotedBill[]> {
  const rows = await findPublishedBillVotes();
  return rows
    .flatMap((row) => {
      const snapshot = parseBillVoteRow(row);
      if (!snapshot) return [];
      return [
        {
          billId: snapshot.billId,
          billNumber: snapshot.billNumber,
          title: snapshot.targetTitle,
          decisionDate: row.decision_date,
          kind: getBillKind(snapshot.billNumber, snapshot.targetTitle),
          votes: snapshot.votes,
        },
      ];
    })
    .sort(
      (a, b) =>
        b.decisionDate.localeCompare(a.decisionDate) ||
        a.billNumber.localeCompare(b.billNumber, "ja", { numeric: true })
    );
}
