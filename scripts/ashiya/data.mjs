// 芦屋市議会の公開情報（2026-12-30 時点）。出典は各項目の URL を参照。
export const SITE = "https://www.city.ashiya.lg.jp";
const DOC = `${SITE}/shigi/documents`;
export const SOURCES = {
  bills: `${SITE}/shigi/sityouteisyutugian.html`,
  memberBills: `${SITE}/shigi/giinteishutsu_r5.html`,
  petitions: `${SITE}/shigi/seigan_kekka_21.html`,
  members: `${SITE}/shigi/giinmeibo2.html`,
  roles: `${SITE}/shigi/yakuiniinmeibo.html`,
  schedule: `${SITE}/shigi/gikainonittei2.html`,
  mayor: `${SITE}/hisho/profile_takashimasicho.html`,
  city: `${SITE}/kouhou/shisei.html`,
  sights: `${SITE}/gakushuu/bukazai_map.html`,
};

const F = {
  s: "あしや政風会",
  k: "公明党",
  h: "至誠会",
  c: "日本共産党芦屋市議会議員団",
  i: "日本維新の会",
  n: null,
};
export const factions = [F.s, F.k, F.h, F.c, F.i];
export const committees = [
  { name: "総務常任委員会", type: "standing" },
  { name: "民生文教常任委員会", type: "standing" },
  { name: "建設公営企業常任委員会", type: "standing" },
  { name: "議会運営委員会", type: "management" },
  { name: "こども基本条例制定に係る調査特別委員会", type: "special" },
];
const [SO, MI, KE] = committees.map((c) => c.name);

// 並び順は公式の「議案等審議結果一覧表」の列順（採決記号の並びと対応する）。
// 自宅を含む住所・電話番号は掲載しない方針のため登録していない。
const m = (seat, name, kana, faction, terms, committee, homepage, sns = {}, blog = null) => ({
  seat, name, kana, faction, terms, committee, homepage, sns, blog,
});
export const members = [
  m(1, "岩岡 りょうすけ", "いわおか りょうすけ", F.s, 2, KE, "http://iwaoka-ryosuke.com"),
  m(2, "福井 利道", "ふくい としみち", F.s, 3, KE, null),
  m(5, "川上 あさえ", "かわかみ あさえ", F.s, 2, MI, "https://kawakami-asae.com/", { x: "https://twitter.com/kawakamiasae", facebook: "https://www.facebook.com/asae.kawkami" }),
  m(6, "原 なつ子", "はら なつこ", F.s, 1, MI, "https://haranatsuko.com/", { x: "https://twitter.com/ashiya_natsuko", facebook: "https://www.facebook.com/ashiya.haranatsuko", instagram: "https://www.instagram.com/ashiya_haranatsuko", youtube: "https://www.youtube.com/@ashiya.haranatsuko" }),
  m(13, "福井 美奈子", "ふくい みなこ", F.s, 4, SO, "http://www.fukui-minako.com/", {}, "http://www.fukui-minako.com/activityreport"),
  m(18, "西村 まさと", "にしむら まさと", F.k, 1, SO, "http://www.komei.or.jp/km/ashiya-nishimura-masato/", { x: "http://twitter.com/nishimura1117", instagram: "http://www.instagram.com/nishimura_masato1117/", line: "http://lin.ee/01bJMcX" }),
  m(19, "田原 俊彦", "たはら としひこ", F.k, 6, MI, "http://www.komei.or.jp/km/ashiya-tahara/", { x: "http://twitter.com/ashiya_tahara", facebook: "https://www.facebook.com/ashiya.tahara", instagram: "http://www.instagram.com/toshihikotahara/" }, "http://www.komei.or.jp/km/ashiya-tahara/blog/"),
  m(20, "帰山 和也", "きやま かずや", F.k, 6, KE, "http://www.komei.or.jp/giin/ashiya/kiyama_kazuya/"),
  m(7, "西﨑 薫", "にしざき かおる", F.h, 1, MI, null, { x: "http://twitter.com/kaoru_nish51191" }),
  m(14, "中島 健一", "なかしま けんいち", F.h, 8, SO, "http://ashiya.o.oo7.jp/"),
  m(15, "寺前 尊文", "てらまえ たかふみ", F.h, 6, KE, "https://go2senkyo.com/seijika/52355", { x: "http://twitter.com/teramaetakafumi" }, "http://blog.livedoor.jp/ashiya_city/"),
  m(11, "川島 あゆみ", "かわしま あゆみ", F.c, 2, MI, "https://ashiya-jcp.amebaownd.com/"),
  m(12, "ひろせ 久美子", "ひろせ くみこ", F.c, 3, SO, "http://ashiya-jcp.amebaownd.com", { x: "http://twitter.com/B7So5tPjTU1167Y", facebook: "http://www.facebook.com/kumiko.hirose.144", instagram: "http://www.instagram.com/kurirurilove/" }, "https://profile.ameba.jp/ameba/kumikuma-50/"),
  m(8, "浅海 洋一郎", "あさうみ よういちろう", F.i, 2, MI, "https://www.あさうみ.com/", { x: "https://twitter.com/asaumi_yoichiro" }),
  m(16, "橋本 隆", "はしもと たかし", F.i, 1, SO, "http://go2senkyo.com/seijika/186036"),
  m(3, "山口 みさえ", "やまぐち みさえ", F.n, 6, MI, null),
  m(9, "中村 亮介", "なかむら りょうすけ", F.n, 2, SO, "http://r-nakamura.sakura.ne.jp", { facebook: "https://www.facebook.com/ryousuke.nakamura.94" }),
  m(10, "たかおか 知子", "たかおか ともこ", F.n, 2, KE, "https://takaoka-tomoko.me/contact/", { x: "https://x.com/tomoko_takaoka_", facebook: "https://www.facebook.com/takaokatomokoashiyashigi/", instagram: "http://www.instagram.com/takaoka.tomoko/" }),
  m(17, "大原 裕貴", "おおはら ゆうき", F.n, 3, KE, "http://oohara-yuuki.jp/", {}, "http://oohara-yuuki.blog.jp/"),
];

export const tags = [
  ["子育て・教育", "子育て支援、学校教育などに関する議案"],
  ["安心・安全・防災", "防災、防犯、医療・福祉の安心などに関する議案"],
  ["まちづくり・暮らし", "道路・公園・駅前整備・地域活動などに関する議案"],
  ["まちの仕組み・選挙", "予算、条例、行政手続などに関する議案"],
];

/** トップページに出す会期と、その「注目の議案」 */
export const CURRENT_SESSION = "r8-5";
export const FEATURED = ["第91号議案", "議員提出議案第24号", "第92号議案"];
/** 臨時会（ほかは定例会） */
export const EXTRA_SESSIONS = ["r5-2", "r6-2", "r7-2", "r8-2"];
