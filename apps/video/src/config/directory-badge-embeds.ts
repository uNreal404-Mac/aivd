/**
 * Directory badge embeds, kept exactly as each directory supplied them (same
 * attributes, same wording, remote badge images, no nofollow), because the
 * directories' checkers look for their own snippet. Source:
 * aivd-backlinks/badges/featured-badges.html.
 *
 * - The /featured page renders every entry (13 embeds; launchllama includes a second link to launchmcp.co).
 * - The home-page footer renders only the entries with homeFooter: true:
 *   the directories that only verify a badge on the home page.
 * Both render on the server, so the links are in the HTML a checker fetches.
 */
export type DirectoryBadgeEmbed = {
  id: string;
  /** The directory's embed code, verbatim. */
  html: string;
  /** Also shown in the home-page footer. */
  homeFooter: boolean;
};

export const DIRECTORY_BADGE_EMBEDS: readonly DirectoryBadgeEmbed[] = [
  {
    id: "creatorstoolbox",
    html: "<a href=\"https://creatorstoolbox.com\" target=\"_blank\" rel=\"noopener\" title=\"Featured on Creators Toolbox\"><img src=\"https://creatorstoolbox.com/badges/featured-on-creators-toolbox.svg?v=badge-ba119d4915\" alt=\"Featured on Creators Toolbox\" width=\"200\" height=\"54\" /></a>",
    homeFooter: false,
  },
  {
    id: "aixlist",
    html: "<a href=\"https://aixlist.com/\">AIXList</a>",
    homeFooter: true,
  },
  {
    id: "allaitoolhub",
    html: "<a href=\"https://allaitoolhub.com\" target=\"_blank\"><img src=\"https://allaitoolhub.com/img/badge-featured.svg\" alt=\"Featured on ALL AI Tool Hub\" width=\"220\" height=\"56\"></a>",
    homeFooter: false,
  },
  {
    id: "aitooltrove",
    html: "<a href=\"https://www.aitooltrove.com\" target=\"_blank\" rel=\"noopener noreferrer\"><img src=\"https://www.aitooltrove.com/badge/badge_dark.svg\" alt=\"Featured on AI Tool Trove\" width=\"200\" height=\"54\"></a>",
    homeFooter: true,
  },
  {
    id: "zerocostai",
    html: "<a href=\"https://zerocostai.pro\" target=\"_blank\" rel=\"noopener\"><img src=\"https://zerocostai.pro/badges/featured-dark.svg\" alt=\"Verified on ZeroCostAI\" width=\"200\" /></a>",
    homeFooter: false,
  },
  {
    id: "aitoolscoop",
    html: "<a href=\"https://aitoolscoop.com\" target=\"_blank\" rel=\"dofollow\"> ⚡ AI Tool Scoop </a>",
    homeFooter: false,
  },
  {
    id: "aitrove",
    html: "<a href=\"https://www.aitrove.ai\" target=\"_blank\" rel=\"noopener\"><img src=\"https://www.aitrove.ai/images/aitrove-badge.svg\" alt=\"Featured on AITrove\" width=\"236\" height=\"54\" style=\"border:0;\" /></a>",
    homeFooter: false,
  },
  {
    id: "aiinno",
    html: "<a href=\"https://aiinno.com/\" title=\"AI Tools Directory\">AI Tools Diresctory</a>",
    homeFooter: true,
  },
  {
    id: "uno",
    html: "<a href=\"https://uno.directory\" target=\"_blank\" rel=\"noopener\"><img src=\"https://uno.directory/uno-directory.svg\" alt=\"Listed on Uno Directory\" width=\"120\" height=\"30\"/></a>",
    homeFooter: false,
  },
  {
    id: "saasgrow",
    html: "<a href=\"https://saasgrow.app?ref=aivd.ai\" target=\"_blank\" rel=\"noopener\"><img src=\"https://saasgrow.app/api/badge?type=featured&style=light\" alt=\"AIVD on SaaSGrow\" width=\"240\" height=\"54\" /></a>",
    homeFooter: true,
  },
  {
    id: "smollaunch",
    html: "<a href=\"https://smollaunch.com\" target=\"_blank\" rel=\"noopener\"><img src=\"https://smollaunch.com/badges/featured.svg\" alt=\"AIVD — Featured on Smol Launch\" loading=\"lazy\" width=\"250\" height=\"60\" /></a>",
    homeFooter: true,
  },
  {
    id: "shipboost",
    html: "<a href=\"https://shipboost.io/tools/aivd\" data-shipboost-badge=\"free-launch\" target=\"_blank\" rel=\"noopener\"><img src=\"https://shipboost.io/badge/cmx9s228x0001pa0sq7kqp2kp?theme=light\" alt=\"Featured on ShipBoost\" width=\"244\" height=\"56\" style=\"width:244px;height:56px;\" /></a>",
    homeFooter: true,
  },
  {
    id: "launchllama",
    html: '<span style="display:inline-block;text-align:center;font-family:system-ui,sans-serif;line-height:1;"><a href="https://tools.launchllama.co/products/aivd" target="_blank" rel="noopener noreferrer" style="display:block;line-height:0;"> <img src="https://tools.launchllama.co/featured-badge.png?v=2" alt="Launch Llama Tools" width="200" height="52" style="display:block;border:0;" /> </a><a href="https://launchmcp.co/?utm_source=badge&utm_medium=referral" target="_blank" rel="noopener noreferrer" style="display:block;margin-top:-2px;padding-top:0;font-size:7px;font-weight:600;color:#888;text-decoration:none;line-height:1;letter-spacing:0.02em;">Launch MCP</a></span>',
    homeFooter: false,
  },
  {
    id: "easysaveai",
    html: "<a href=\"https://easysaveai.com/product/aivd\" target=\"_blank\" rel=\"noopener\" title=\"Featured on Easy Save AI\"><img src=\"https://easysaveai.com/badge-dark.svg\" alt=\"Featured on Easy Save AI\" width=\"220\" height=\"56\" /></a>",
    homeFooter: false,
  },
  {
    id: "toolhunter",
    html: "<a href=\"https://toolhunter.ai/ai-tool/aivd?ref=badge\" target=\"_blank\" rel=\"noopener\"><img src=\"https://toolhunter.ai/badge/aivd.svg?theme=light\" alt=\"Featured on Toolhunter\" width=\"200\" height=\"50\" /></a>",
    homeFooter: false,
  },
  {
    id: "findstack",
    html: "<a target=\"_blank\" rel=\"noopener\" href=\"https://findstack.com/products/aivd/reviews\"><img alt=\"AIVD on Findstack\" width=\"180\" height=\"56\" src=\"https://findstack.com/badges/aivd.svg\" loading=\"lazy\" /></a>",
    homeFooter: false,
  },
  {
    id: "agentlocker",
    html: "<a href=\"https://agentlocker.ai/agent/aivd\" target=\"_blank\" rel=\"noopener\"><img src=\"https://agentlocker.ai/static/img/badges/agentlocker-badge-dark.png\" alt=\"Listed on AgentLocker — AIVD\" style=\"width: 220px; height: auto;\"></a>",
    homeFooter: false,
  },
];

export const DIRECTORY_BADGE_FOOTER_HTML = DIRECTORY_BADGE_EMBEDS.filter((entry) => entry.homeFooter)
  .map((entry) => entry.html)
  .join("\n");

/** The whole block pasted on /featured. */
export const DIRECTORY_BADGE_PAGE_HTML = `<div class="featured-badges">\n${DIRECTORY_BADGE_EMBEDS.map((entry) => entry.html).join("\n")}\n</div>`;
