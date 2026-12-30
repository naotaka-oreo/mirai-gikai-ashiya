import { describe, expect, it } from "vitest";
import { hasExchange } from "./has-exchange";

const topic = {
  title: "防災について",
  question_summary: "",
  answer_summary: "",
  answerer_role: "",
  answerer_name: "",
};

describe("hasExchange", () => {
  it("項目名だけなら false", () => {
    expect(hasExchange({ topics: [topic], raw_text: null })).toBe(false);
  });
  it("質問・答弁の要約か会議録があれば true", () => {
    expect(
      hasExchange({
        topics: [topic, { ...topic, answer_summary: "検討します" }],
        raw_text: null,
      })
    ).toBe(true);
    expect(hasExchange({ topics: [topic], raw_text: "会議録" })).toBe(true);
  });
});
