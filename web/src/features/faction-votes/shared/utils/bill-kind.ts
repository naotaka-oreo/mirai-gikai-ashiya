/**
 * 議案の種類。番号と名前だけで決める（中身の解釈はしない）。
 * 1つの議案は1つの種類に入り、上にあるものを優先する。
 */
const RULES: readonly {
  kind: string;
  number?: RegExp;
  title?: RegExp;
}[] = [
  { kind: "市民からの請願", number: /請願/ },
  { kind: "国や県などへの意見書", title: /意見書$/ },
  { kind: "議会としての決議", title: /決議$/ },
  {
    kind: "委員などの人事",
    title: /(任命|選任|推薦)につき/,
  },
  {
    kind: "議員・市長などの報酬",
    title: /議員報酬|特別職の職員|市長の退職手当/,
  },
  {
    kind: "市職員の給与・定数",
    title:
      /職員等?の(給与|退職|勤務|育児|報酬|旅費|特殊勤務)|職員定数|会計年度任用職員/,
  },
  { kind: "施設の指定管理者", title: /指定管理者の指定/ },
  {
    kind: "医療・介護・福祉",
    title:
      /国民健康保険|後期高齢者|介護|福祉|医療|地域密着型サービス|療養|病院|敬老|デイサービス|地域包括|援護資金|障害|障がい/,
  },
  {
    kind: "子育て・教育",
    title:
      /保育|幼稚園|乳児|児童|こども|子ども|青少年|学校|教育|図書館|少年自然の家/,
  },
  { kind: "市税・使用料・手数料", title: /税条例|使用料|手数料/ },
  { kind: "決算", title: /決算の認定|剰余金の処分/ },
  { kind: "市の予算", title: /予算/ },
  { kind: "損害賠償・和解・裁判", title: /損害賠償|和解|訴え/ },
  {
    kind: "契約・工事・財産",
    title: /契約|協定|財産の(取得|処分)|工事(請負|に関する協定|等の施行)/,
  },
  {
    kind: "個人情報・マイナンバー",
    title: /個人情報|特定の個人を識別/,
  },
  {
    kind: "まちづくり・環境・防災",
    title:
      /まちづくり|防災|マンション|水洗便所|地区計画|建築|都市|道路|公園|住宅|景観|駐車場|ごみ|廃棄物|水道|消防|火災|災害|温泉|集会所|霊園|環境/,
  },
];

export const OTHER_KIND = "その他（市の仕組みなど）";

/** 表示する順番 */
export const BILL_KINDS: readonly string[] = [
  ...RULES.map((rule) => rule.kind),
  OTHER_KIND,
];

export function getBillKind(billNumber: string, title: string): string {
  const rule = RULES.find(
    (r) => r.number?.test(billNumber) || r.title?.test(title.trim())
  );
  return rule?.kind ?? OTHER_KIND;
}
