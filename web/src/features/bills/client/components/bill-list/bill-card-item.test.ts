// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { createMockBill } from "@/app/dev/_lib/mock-data";
import { siteConfig } from "@/config/site.config";
import { BillCard } from "./bill-card-item";

const { aiInterview } = siteConfig.features;
afterEach(() => {
  cleanup();
  siteConfig.features.aiInterview = aiInterview;
});

describe("BillCard optional content", () => {
  it("expands a bill without content", () => {
    render(
      createElement(BillCard, {
        bill: createMockBill({ bill_content: undefined }),
      })
    );

    fireEvent.click(
      screen.getByRole("button", { name: "詳細・重要ポイントを読む" })
    );

    expect(screen.getByRole("button", { name: "閉じる" })).toBeTruthy();
    expect(screen.queryByText("重要ポイント")).toBeNull();
    expect(screen.queryByText("主に影響を受ける人")).toBeNull();
  });

  it("expands legacy content without optional explanation fields", () => {
    const bill = createMockBill();
    render(createElement(BillCard, { bill }));

    fireEvent.click(
      screen.getByRole("button", { name: "詳細・重要ポイントを読む" })
    );

    expect(screen.getByText("具体的な内容")).toBeTruthy();
    expect(screen.queryByText("重要ポイント")).toBeNull();
    expect(screen.queryByText("主に影響を受ける人")).toBeNull();
  });

  it("keeps optional explanation fields visible when provided", () => {
    const bill = createMockBill();
    if (!bill.bill_content) throw new Error("Missing bill fixture content");
    bill.bill_content = {
      ...bill.bill_content,
      key_points: ["重要な変更"],
      target_audience: ["市民"],
    };
    render(createElement(BillCard, { bill }));

    fireEvent.click(
      screen.getByRole("button", { name: "詳細・重要ポイントを読む" })
    );

    expect(screen.getByText("重要な変更")).toBeTruthy();
    expect(screen.getByText("市民")).toBeTruthy();
  });

  it("shows talkButtonLabel when has_interview_config is true and talkButtonNoInterviewLabel when false", () => {
    siteConfig.features.aiInterview = true;
    const interviewBill = createMockBill({ has_interview_config: true });
    render(
      createElement(BillCard, {
        bill: interviewBill,
      })
    );
    const interviewLink = screen.getByRole("link", {
      name: siteConfig.interviewTone.talkButtonLabel,
    });
    expect(interviewLink.getAttribute("href")).toBe(
      `/bills/${interviewBill.id}/interview`
    );

    cleanup();

    const regularBill = createMockBill({ has_interview_config: false });
    render(
      createElement(BillCard, {
        bill: regularBill,
        onOpenAiModal: () => {},
      })
    );
    expect(
      screen.getByRole("button", {
        name: siteConfig.interviewTone.talkButtonNoInterviewLabel,
      })
    ).toBeTruthy();
  });

  it("AIインタビューがないときは「どう思いますか」のボタンを出さない", () => {
    const cases = [
      { enabled: true, has_interview_config: false },
      { enabled: false, has_interview_config: true },
    ];
    for (const { enabled, has_interview_config } of cases) {
      siteConfig.features.aiInterview = enabled;
      render(
        createElement(BillCard, {
          bill: createMockBill({ has_interview_config }),
        })
      );
      expect(screen.queryByText(/どう思/)).toBeNull();
      cleanup();
    }
  });
});
