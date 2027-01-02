const DOCUMENTS = "https://www.city.ashiya.lg.jp/shigi/documents";

/** 定例会ごとの「あしや市議会だより」。page は質問が始まる PDF 上のページ */
const NEWSLETTERS: Record<
  string,
  { issue: number; file: string; page: number }
> = {
  "r4-1": { issue: 120, file: "ashiyasigikaidayori120.pdf", page: 5 },
  "r4-2": { issue: 121, file: "ashiyasigikaidayori121.pdf", page: 3 },
  "r4-3": { issue: 122, file: "ashiyasigikaidayori122.pdf", page: 4 },
  "r4-4": { issue: 123, file: "ashiyasigikaidayori123.pdf", page: 3 },
  "r5-1": { issue: 124, file: "ashiyasigikaidayori124.pdf", page: 5 },
  "r5-3": { issue: 125, file: "sigikaidayori125gou.pdf", page: 3 },
  "r5-4": { issue: 126, file: "sigikaidayori126gou.pdf", page: 4 },
  "r5-5": { issue: 127, file: "sigikaidayori127gou.pdf", page: 3 },
  "r6-1": { issue: 128, file: "sigikaidayori128gou2.pdf", page: 5 },
  "r6-3": { issue: 129, file: "sigikaidayori129gou.pdf", page: 3 },
  "r6-4": { issue: 130, file: "sigikaidayori130gou.pdf", page: 4 },
  "r6-5": { issue: 131, file: "sigikaidayori131gou.pdf", page: 3 },
  "r7-1": { issue: 132, file: "sigikaidayori132gou.pdf", page: 5 },
  "r7-3": { issue: 133, file: "sigikaidayori133gou.pdf", page: 3 },
  "r7-4": { issue: 134, file: "sigikaidayori134gou.pdf", page: 4 },
  "r7-5": { issue: 135, file: "sigikaidayori135gou.pdf", page: 3 },
  "r8-1": { issue: 136, file: "sigikaidayori136gou.pdf", page: 5 },
  "r8-3": { issue: 137, file: "documentssigikaidayori137gou.pdf", page: 3 },
  "r8-4": { issue: 138, file: "sigikaidayori138gou.pdf", page: 4 },
};

/** その定例会の質問と答えが載った市議会だより。まだ発行されていなければ null */
export function getCouncilNewsletter(
  sessionSlug: string | null | undefined
): { issue: number; url: string } | null {
  const found = sessionSlug ? NEWSLETTERS[sessionSlug] : undefined;
  if (!found) return null;
  return {
    issue: found.issue,
    url: `${DOCUMENTS}/${found.file}#page=${found.page}`,
  };
}

/** 届け出はあるが、市議会だよりの質問者に入っていない議員 */
const NOT_IN_NEWSLETTER: Record<string, string> = {
  "r4-4": "平野貞雄",
  "r7-3": "ひろせ久美子",
};

export function isNoticeOnly(
  sessionSlug: string | null | undefined,
  questionerName: string
): boolean {
  return (
    !!sessionSlug &&
    NOT_IN_NEWSLETTER[sessionSlug] === questionerName.replace(/\s/g, "")
  );
}
