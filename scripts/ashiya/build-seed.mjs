// 芦屋市の初期データSQLを作る:  node scripts/ashiya/build-seed.mjs
// やさしい解説は、芦屋市に確認が取れるまで入れない。入れるときだけ --with-easy-text を付ける。
// 何度実行しても、既にある行は上書きしない（管理画面で直した内容を守るため）。
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { CURRENT_SESSION, EXTRA_SESSIONS, FEATURED, SOURCES, committees, factions, members, tags } from "./data.mjs";

const withEasyText = process.argv.includes("--with-easy-text");
const { easyText, meetingSummaries } = withEasyText ? await import("./easy-text.local.mjs") : {};
// bills.json は市の公式ページと「議員別の審議結果」PDFから作った、令和4年以降の全議案。
// sheets は採決日ごとの議員の並び・当時の会派・出典。votes の記号はこの並びに対応する。
const { sheets, bills: facts } = JSON.parse(readFileSync(new URL("./bills.json", import.meta.url), "utf8"));
const bills = facts.map((b) => ({ ...b, ...easyText?.[`${b.session}:${b.no}`] }));

const id = (key) => {
  const h = createHash("sha256").update(`mirai-gikai-ashiya:${key}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
const q = (v) =>
  v === null || v === undefined ? "null"
  : typeof v === "number" || typeof v === "boolean" ? String(v)
  : typeof v === "object" ? `${q(JSON.stringify(v))}::jsonb`
  : `'${v.replaceAll("'", "''")}'`;
// id が GENERATED ALWAYS の表。番号を指定して登録するには overriding system value が要る
const IDENTITY = new Set(["meetings", "meeting_sessions"]);
const out = [];
const insert = (table, rows, conflict = "do nothing") => {
  const cols = Object.keys(rows[0]);
  out.push(
    `insert into public.${table} (${cols.join(", ")})${IDENTITY.has(table) ? " overriding system value" : ""} values\n` +
      rows.map((r) => `  (${cols.map((c) => q(r[c])).join(", ")})`).join(",\n") +
      `\non conflict ${conflict};\n`
  );
};

const RESULT = { "○": "for", "×": "against", 欠: "absent", 棄: "abstained", 除: "excluded", 議: "chair" };
const wareki = (date) => {
  const [y, m, d] = date.split("-").map(Number);
  return { year: `令和${y - 2018}年`, day: `${m}月${d}日` };
};
// 新しい会期から順に並べる
const sessions = [...new Set(facts.map((b) => b.session))].map((slug) => {
  const [y, n] = slug.slice(1).split("-").map(Number);
  const dates = Object.keys(sheets).filter((d) => sheets[d].session === slug).sort();
  return { slug, dates, name: `令和${y}年第${n}回${EXTRA_SESSIONS.includes(slug) ? "臨時会" : "定例会"}`, meeting: y * 10000 + n * 100 };
});
const current = sessions.find((s) => s.slug === CURRENT_SESSION);
const sessionOf = (b) => sessions.find((s) => s.slug === b.session);
const lastDay = (s) => s.dates.at(-1);
const sessionId = (s) => id(`session:${s.slug}`);
const billId = (b) => id(`bill:${b.session}:${b.no}`);
const memberByName = new Map(members.map((m) => [m.name.replaceAll(" ", ""), m]));
const tally = (votes) => [...votes].reduce((a, c) => ({ ...a, [c]: (a[c] ?? 0) + 1 }), {});
function voteSentence(b) {
  if (b.result === "撤回") return "提出した市長が取り下げました（撤回）。採決は行われていません。";
  if (!b.votes) return "市の一覧では「継続審査」となっています。本会議での採決は行われていません。";
  const t = tally(b.votes);
  const [yes, no] = [t["○"] ?? 0, t["×"] ?? 0];
  const others = [["欠", "欠席"], ["棄", "棄権"], ["除", "除斥"]].filter(([c]) => t[c]).map(([c, label]) => `${label}${t[c]}人`);
  const { year, day } = wareki(b.date);
  const chair = yes === no ? "賛成と反対が同じ数のときは、法律により議長が決めます。" : "議長は採決に加わっていません。";
  return `${year}${day}の本会議で${b.result}。賛成${yes}人、反対${no}人${others.length ? `（${others.join("、")}）` : ""}。${chair}`;
}
const explanation = (b) => `## 取り組みの詳細
${b.detail}

## 背景・理由
${b.why}

## 重要ポイント
${b.points.map((p) => `- ${p}`).join("\n")}

## 主な影響を受ける人・対象者
${b.who}

`;
const content = (b) => `${b.detail ? explanation(b) : ""}## 審議結果・出典
- ${voteSentence(b)}
- 出典: [芦屋市公式の資料](${b.url})${b.votes ? ` ／ [議員別の審議結果](${sheets[b.date].src})` : ""}
`;

// --- 入力の検算 ---
if (members.length !== 19) throw new Error("議員数が19人ではありません");
if (new Set(bills.map(billId)).size !== bills.length) throw new Error("議案が重複しています");
for (const { names, factions: f } of Object.values(sheets)) if (names.length !== f.length) throw new Error("議員と会派の数が合いません");
for (const b of bills) {
  if (!b.votes) continue;
  const sheet = sheets[b.date];
  if (sheet?.session !== b.session) throw new Error(`${b.session} ${b.no}: 会期と採決日が合いません`);
  if ([...b.votes].length !== sheet.names.length) throw new Error(`${b.session} ${b.no}: 採決記号の数が合いません`);
  const t = tally(b.votes);
  if (t.議 !== 1 || Object.keys(t).some((c) => !RESULT[c])) throw new Error(`${b.session} ${b.no}: 採決記号に誤りがあります`);
}

out.push(`-- 芦屋市版の初期データ（自動生成: node scripts/ashiya/build-seed.mjs）
-- Supabase の SQL Editor に全文を貼り付けて Run します。既にある行は上書きしません。
begin;
`);
insert("tags", tags.map(([label, description], i) => ({ id: id(`tag:${label}`), label, description, featured_priority: i + 1 })), "(label) do nothing");
insert("council_sessions", sessions.map((s) => ({
  id: sessionId(s), name: s.name, slug: s.slug, start_date: s.dates[0], end_date: lastDay(s), council_url: SOURCES.bills, is_active: s === current,
})));
insert("factions", factions.map((name, i) => ({ id: id(`faction:${name}`), name, display_name: name, sort_order: i + 1, is_active: true })));
insert("committees", committees.map((c, i) => ({ id: id(`committee:${c.name}`), name: c.name, committee_type: c.type, sort_order: i + 1, is_active: true })));
insert("politicians", members.map((m) => ({
  id: id(`member:${m.name}`), number: m.seat, seat_number: m.seat, name: m.name, name_kana: m.kana,
  faction: m.faction ?? "会派に属さない議員", standing_committee: m.committee, election_count: m.terms,
  homepage: m.homepage, blog_url: m.blog, sns_links: m.sns, is_current: true,
})));
insert("bills", bills.map((b) => ({
  id: billId(b), name: b.name, bill_number: b.no, bill_type: b.type ?? "bill", status: b.status,
  status_note: b.votes ? `${b.result}（${wareki(b.date).year}${wareki(b.date).day}）` : b.result, council_session_id: sessionId(sessionOf(b)), source_url: b.url,
  published_at: `${b.date ?? lastDay(sessionOf(b))}T12:00:00+09:00`, publish_status: "published",
  is_featured: b.session === CURRENT_SESSION && FEATURED.includes(b.no),
})));
// 質問の「項目」だけを載せる。質問と答弁の中身は会議録がもとになるため、ここでは空にしておく
const questions = JSON.parse(readFileSync(new URL("./questions.json", import.meta.url), "utf8"));
insert("general_questions", questions.map((g) => {
  const m = memberByName.get(g.name);
  return {
    id: id(`question:${g.session}:${g.order}`), council_session_id: sessionId(sessionOf(g)), politician_id: m ? id(`member:${m.name}`) : null,
    questioner_name: m?.name ?? g.name, questioner_party: g.party, question_order: g.order, source_url: g.src, publish_status: "published",
    topics: g.topics.map((title) => ({ title, category: g.kind, question_summary: "", answer_summary: "", answerer_role: "", answerer_name: "" })),
  };
}));
insert("bill_contents", bills.map((b) => ({
  id: id(`content:${b.session}:${b.no}`), bill_id: billId(b), difficulty_level: "normal", title: b.title ?? b.name, summary: b.one ?? "", content: content(b),
})));
out.push(`insert into public.bills_tags (bill_id, tag_id)
select v.bill_id::uuid, t.id from (values
${bills.flatMap((b) => b.tag.map((label) => `  (${q(billId(b))}, ${q(label)})`)).join(",\n")}
) as v(bill_id, label) join public.tags t on t.label = v.label
on conflict do nothing;
`);
insert("bill_votes", bills.filter((b) => b.votes).map((b) => ({
  id: id(`vote:${b.session}:${b.no}`), bill_id: billId(b), bill_number: b.no, target_title: b.name, meeting: `${sessionOf(b).name}（${wareki(b.date).day}）`,
  decision_date: b.date, source_url: sheets[b.date].src, source_page: b.page,
  // 会派は採決した当時のもの。今の議員でない人は politicianId を null にする
  votes: [...b.votes].map((c, i) => {
    const { names, factions: at } = sheets[b.date];
    const m = memberByName.get(names[i]);
    return { politicianId: m ? id(`member:${m.name}`) : null, name: m?.name ?? names[i], faction: at[i], result: RESULT[c] };
  }),
})), "(bill_id) do nothing");

insert("meetings", sessions.map((s) => ({ id: s.meeting, title: s.name, meeting_type: "本会議", date: lastDay(s), term: s.name })));
insert("meeting_sessions", sessions.flatMap((s) => s.dates.map((date, i) => ({
  id: s.meeting + i + 1, meeting_id: s.meeting, session_title: `本会議 ${wareki(date).day}`, date, summary: meetingSummaries?.[date] ?? null, pdf_url: sheets[date].src,
  bills: bills.filter((b) => b.date === date).map((b) => ({ number: b.no, name: b.name, description: b.one ?? null, result: b.result, billId: billId(b) })),
}))));
out.push(`select setval(pg_get_serial_sequence('public.meetings','id'), (select max(id) from public.meetings));
select setval(pg_get_serial_sequence('public.meeting_sessions','id'), (select max(id) from public.meeting_sessions));
`);
out.push(`insert into public.mayor_profile (name, name_kana, birth_date, official_url, is_current, start_date, term_number, bio)
select '髙島 崚輔', 'たかしま りょうすけ', '1997-02-04', ${q(SOURCES.mayor)}, true, '2023-05-01', 1,
${q("ハーバード大学卒業（環境工学専攻・環境科学・公共政策副専攻）。NPO法人グローバルな学びのコミュニティ・留学フェローシップ理事長などを経て、令和5年5月1日に芦屋市長に就任。")}
where not exists (select 1 from public.mayor_profile);
`);
insert("homepage_content", [{ id: true, revision: 1, content: {
  siteBrandName: "みらい議会", brandColor: "#9c4f8f",
  ...(withEasyText ? {} : {
    heroSubtitle: "芦屋市議会の議案と、議員ごとの賛否をまとめています。",
    billsDescription: "議会に提出された議案の結果と、議員ごとの賛否を確認できます",
    questionsDescription: "議員が一般質問で取り上げた項目を、定例会ごとに確認できます",
    topicsDescription: "議会で話し合われている政策や課題についての記事です",
    budgetDescription: "芦屋市の予算についてのページです",
    aboutHeadline: "芦屋市議会の議案と\n賛否を、見つけやすく",
    aboutDescription: "{siteName}は、芦屋市議会に提出された議案の結果と議員ごとの賛否を、公式資料へのリンクとあわせてまとめたサイトです。",
  }),
  sessionStatusName: current.name, sessionStatusStartDate: current.dates[0], sessionStatusEndDate: lastDay(current),
  cityBadge: "このまちのこと", cityTitle: "芦屋市って、どんなまち？",
  cityDescription: "北に六甲山、南に瀬戸内海をのぞむ自然環境に恵まれたまちです。平成7年の阪神・淡路大震災では大きな被害を受け、その教訓を伝える取り組みが続いています。",
  flowerTitle: "市の花 コバノミツバツツジ", flowerDescription: "六甲の山で松とともに多く見られ、美しいことから市の花に選ばれました。市制30周年記念事業の一つとして制定されました。",
  flowerUrl: SOURCES.city, treeTitle: "市の木 クロマツ",
  treeDescription: "松の景観は芦屋のまちに欠かせないものです。形がすぐれ、害虫に強いクロマツが市の木に選ばれました。", treeUrl: SOURCES.city,
  natureDescription: "弥生時代の高地性集落の跡で国の史跡の会下山遺跡や、フランク・ロイド・ライトが原設計を手がけた国の重要文化財、ヨドコウ迎賓館（旧山邑家住宅）があります。",
  foodDescription: "芦屋観光協会は、市内で生産・加工されたお菓子や食料品、清酒などを「芦屋観光みやげ品」として認定しています。",
  tourismUrl: SOURCES.sights, tourismLinkLabel: "市内の文化財を見る（芦屋市公式）",
  citySourceUrl: SOURCES.city, citySourceLabel: "市章・市勢（芦屋市公式）",
} }]);
insert("site_information", [{ id: id("info:open"), title: withEasyText ? "このサイトの解説について" : "このサイトに載せている内容について", is_published: true, published_at: "2026-12-30T09:00:00+09:00",
  body: withEasyText
    ? "議案の解説は、芦屋市が公開している資料をもとにAIを使って作成しています。正確な内容は、各ページの「出典」にある公式資料をご確認ください。"
    : "議案の正式な名前、議決の結果、議員ごとの賛否と、芦屋市の公式資料へのリンクを掲載しています。議案の内容は、各ページの「出典」にある公式資料をご確認ください。" }]);
out.push("commit;\n");
writeFileSync(new URL("../../supabase/ashiya/01_initial_data.sql", import.meta.url), out.join("\n"));
// テーブルを作る SQL（migrations の全ファイル）を、1 回の貼り付けで済むように 1 本へまとめる
const migrations = new URL("../../supabase/migrations/", import.meta.url);
const schema = readdirSync(migrations).filter((f) => f.endsWith(".sql")).sort()
  .map((f) => `-- ===== ${f} =====\n${readFileSync(new URL(f, migrations), "utf8")}\nreset search_path; reset check_function_bodies; reset row_security;\n`);
writeFileSync(new URL("../../supabase/ashiya/00_create_tables.sql", import.meta.url),
  `-- 新しい Supabase プロジェクトで最初に 1 回だけ Run します（自動生成: node scripts/ashiya/build-seed.mjs）\n${schema.join("\n")}`);
for (const s of sessions) {
  const count = {};
  for (const b of bills) if (b.session === s.slug) count[b.result] = (count[b.result] ?? 0) + 1;
  console.log(`${s.name}: ${Object.entries(count).map(([k, v]) => `${k}${v}`).join(" ")}`);
}
console.log(`議案${bills.length}件・議員${members.length}人を書き出しました${withEasyText ? "（やさしい解説つき）" : ""}`);
