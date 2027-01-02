import { describe, expect, it } from "vitest";
import { getCouncilNewsletter, isNoticeOnly } from "./council-newsletter";

describe("getCouncilNewsletter", () => {
  it("定例会に対応する号の、質問が始まるページを開く", () => {
    expect(getCouncilNewsletter("r8-4")).toEqual({
      issue: 138,
      url: "https://www.city.ashiya.lg.jp/shigi/documents/sigikaidayori138gou.pdf#page=4",
    });
    expect(getCouncilNewsletter("r8-1")?.url).toContain("136gou.pdf#page=5");
  });
  it("まだ発行されていない回は null", () => {
    expect(getCouncilNewsletter("r8-5")).toBeNull();
    expect(getCouncilNewsletter(null)).toBeNull();
  });
});

describe("isNoticeOnly", () => {
  it("市議会だよりの質問者に入っていない議員だけ true", () => {
    expect(isNoticeOnly("r7-3", "ひろせ 久美子")).toBe(true);
    expect(isNoticeOnly("r8-4", "ひろせ 久美子")).toBe(false);
    expect(isNoticeOnly("r7-3", "福井 利道")).toBe(false);
  });
});
