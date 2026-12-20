/** Checks how the New on Steam job reads Steam's pages and picks games. Run with: npm run test:steam */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  badgeText,
  countNewReleases,
  decodeHtml,
  dollarsToCents,
  formatPrice,
  formatReleaseDay,
  isoDaysBefore,
  parseSearchResults,
  parseSteamDate,
  pickRecentReleases,
  releaseFromFeatured,
  type SteamRelease,
  type SteamReleaseListItem,
} from "../src/lib/steam/releases.ts";

/** Rows shaped like Steam's search results (store.steampowered.com/search/results/?infinite=1). */
function row(options: {
  appId: string;
  title: string;
  released: string;
  priceFinal?: string;
  discount?: string;
  finalText?: string;
  originalText?: string;
  extraAttributes?: string;
}): string {
  const { appId, title, released, priceFinal = "1999", discount = "0", finalText = "$19.99", originalText, extraAttributes = "" } = options;
  return `<a href="https://store.steampowered.com/app/${appId}/Game/?snr=1_7_7_230_150_1" data-ds-appid="${appId}" ${extraAttributes} data-ds-itemkey="App_${appId}" class="search_result_row ds_collapse_flag " data-search-page="1">
    <div class="col search_capsule"><img src="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/abc/capsule_sm_120.jpg?t=1" srcset="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/abc/capsule_sm_120.jpg?t=1 1x, https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/abc/capsule_231x87.jpg?t=1 2x"></div>
    <div class="responsive_search_name_combined">
      <div class="col search_name ellipsis"><span class="title">${title}</span></div>
      <div class="search_released responsive_secondrow">${released}</div>
      <div class="col search_price_discount_combined responsive_secondrow" data-price-final="${priceFinal}">
        <div class="discount_block search_discount_block ${discount !== "0" ? "" : "no_discount"}" data-price-final="${priceFinal}" data-bundlediscount="0" data-discount="${discount}">
          ${discount !== "0" ? `<div class="discount_pct">-${discount}%</div>` : ""}
          <div class="discount_prices">
            ${originalText ? `<div class="discount_original_price">${originalText}</div>` : ""}
            <div class="discount_final_price">${finalText}</div>
          </div>
        </div>
      </div>
    </div>
  </a>`;
}

test("reads Steam's date styles and skips vague ones", () => {
  assert.equal(parseSteamDate("Dec 18, 2026"), "2026-12-18");
  assert.equal(parseSteamDate("18 Dec, 2026"), "2026-12-18");
  assert.equal(parseSteamDate(" December  5, 2026 "), "2026-12-05");
  assert.equal(parseSteamDate("Sept 3, 2026"), "2026-09-03");
  assert.equal(parseSteamDate("Coming soon"), null);
  assert.equal(parseSteamDate("Q1 2027"), null);
  assert.equal(parseSteamDate("2027"), null);
  assert.equal(parseSteamDate("Feb 31, 2026"), null);
  assert.equal(parseSteamDate(""), null);
});

test("reads search rows: id, name, date, picture, price and discount", () => {
  const html =
    row({ appId: "2680280", title: "PAPERHEAD", released: "Dec 18, 2026", priceFinal: "1599", discount: "20", finalText: "$15.99", originalText: "$19.99" }) +
    row({ appId: "111", title: "Tom &amp; Jerry&#39;s Race", released: "Dec 17, 2026", priceFinal: "0", finalText: "Free To Play" });
  const [first, second] = parseSearchResults(html, 51);

  assert.equal(first.appId, 2680280);
  assert.equal(first.name, "PAPERHEAD");
  assert.equal(first.releaseDate, "2026-12-18");
  assert.equal(first.storeUrl, "https://store.steampowered.com/app/2680280/");
  assert.match(first.imageUrl ?? "", /capsule_231x87\.jpg/);
  assert.equal(first.priceCents, 1599);
  assert.equal(first.originalPriceCents, 1999);
  assert.equal(first.discountPercent, 20);
  assert.equal(first.isFree, false);
  assert.equal(first.popularityRank, 51);

  assert.equal(second.name, "Tom & Jerry's Race");
  assert.equal(second.isFree, true);
  assert.equal(second.priceCents, 0);
  assert.equal(second.discountPercent, 0);
  assert.equal(second.popularityRank, 52);
});

test("skips bundles, packages and games without a real release day", () => {
  const html =
    row({ appId: "2054970,2593290", title: "Bundle", released: "Dec 18, 2026", extraAttributes: 'data-ds-packageid="1686532"' }) +
    row({ appId: "5", title: "Package", released: "Dec 18, 2026", extraAttributes: 'data-ds-packageid="9"' }) +
    row({ appId: "6", title: "Soon", released: "Coming soon" }) +
    row({ appId: "7", title: "Kept", released: "Dec 1, 2026" });
  assert.deepEqual(
    parseSearchResults(html).map((release) => release.name),
    ["Kept"],
  );
});

test("a game with no price shown keeps a null price", () => {
  const [release] = parseSearchResults(row({ appId: "8", title: "No price", released: "Dec 1, 2026", priceFinal: "", finalText: "" }));
  assert.equal(release.priceCents, null);
  assert.equal(release.isFree, false);
  assert.equal(formatPrice(release), "");
});

test("only Steam pictures are kept", () => {
  const html = row({ appId: "9", title: "Odd", released: "Dec 1, 2026" }).replace(
    /<img[^>]*>/,
    '<img src="https://evil.example/x_capsule_sm_120.jpg">',
  );
  assert.equal(parseSearchResults(html)[0].imageUrl, null);
});

test("an empty or changed page gives no games instead of failing", () => {
  assert.deepEqual(parseSearchResults(""), []);
  assert.deepEqual(parseSearchResults("<div>Steam changed its page</div>"), []);
});

test("backup source: New Releases item plus its release date", () => {
  const item = {
    id: 5666520,
    name: "StarBurst Incremental",
    final_price: 764,
    original_price: 899,
    discount_percent: 15,
    header_image: "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/5666520/header.jpg?t=1",
  };
  const release = releaseFromFeatured(item, "Dec 15, 2026", 3);
  assert.ok(release);
  assert.equal(release.releaseDate, "2026-12-15");
  assert.equal(release.priceCents, 764);
  assert.equal(release.originalPriceCents, 899);
  assert.equal(release.discountPercent, 15);
  assert.equal(release.popularityRank, 3);
  assert.equal(releaseFromFeatured(item, "Coming soon", 1), null);
  assert.equal(releaseFromFeatured({ name: "No id" }, "Dec 15, 2026", 1), null);
});

function release(appId: number, releaseDate: string): SteamRelease {
  return {
    appId,
    name: `Game ${appId}`,
    releaseDate,
    imageUrl: null,
    storeUrl: `https://store.steampowered.com/app/${appId}/`,
    priceCents: 999,
    originalPriceCents: null,
    discountPercent: 0,
    isFree: false,
    popularityRank: appId,
  };
}

test("keeps the last 30 days only, one row per game, nothing from the future", () => {
  const today = "2026-12-20";
  assert.equal(isoDaysBefore(today, 30), "2026-11-20");
  assert.equal(isoDaysBefore("2026-03-01", 1), "2026-02-28");
  const kept = pickRecentReleases(
    [
      release(1, "2026-12-20"),
      release(2, "2026-11-20"), // exactly 30 days: kept
      release(3, "2026-11-19"), // 31 days: dropped
      release(4, "2026-12-21"), // tomorrow: dropped
      { ...release(1, "2026-12-20"), name: "Duplicate" },
    ],
    today,
  );
  assert.deepEqual(
    kept.map((game) => `${game.appId}:${game.name}`),
    ["1:Game 1", "2:Game 2"],
  );
});

test("badge counts games new since the last visit", () => {
  const list: SteamReleaseListItem[] = [
    { ...release(1, "2026-12-20"), firstSeenAt: "2026-12-20T00:31:00Z" },
    { ...release(2, "2026-12-19"), firstSeenAt: "2026-12-19T00:31:00Z" },
    { ...release(3, "2026-12-10"), firstSeenAt: "2026-12-10T00:31:00Z" },
  ];
  assert.equal(countNewReleases(list, "2026-12-19T12:00:00Z", "2026-12-20"), 1);
  assert.equal(countNewReleases(list, "2026-12-20T12:00:00Z", "2026-12-20"), 0);
  // First visit on this device: games released in the last 3 days.
  assert.equal(countNewReleases(list, null, "2026-12-20"), 2);
  assert.equal(countNewReleases(list, "not a date", "2026-12-20"), 2);
  assert.equal(badgeText(3), "3");
  assert.equal(badgeText(12), "9+");
});

test("dates and prices read naturally", () => {
  assert.equal(formatReleaseDay("2026-12-20", "2026-12-20"), "Today");
  assert.equal(formatReleaseDay("2026-12-19", "2026-12-20"), "Yesterday");
  assert.equal(formatReleaseDay("2026-12-16", "2026-12-20"), "4 days ago");
  assert.equal(formatReleaseDay("2026-12-02", "2026-12-20"), "Dec 2");
  assert.equal(formatPrice({ isFree: true, priceCents: 0 }), "Free");
  assert.equal(formatPrice({ isFree: false, priceCents: 1999 }), "$19.99");
  assert.equal(dollarsToCents("$19.99"), 1999);
  assert.equal(dollarsToCents("19,99€"), 1999);
  assert.equal(dollarsToCents("Free"), null);
  assert.equal(decodeHtml("A&nbsp;&amp;&#x42;"), "A &B");
});
