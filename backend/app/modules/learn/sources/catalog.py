"""The curated feeds, each checked by hand to return valid RSS or Atom (2026-12-16; the
"heart of AI" additions marked below on 2026-12-19).

`official`: the vendor's own blog or changelog, shown first when several sites tell a story.
`ai_filter`: a general publication; only items that mention AI are kept, to save AI work.
`via`: an aggregator; each item becomes the story it links to (see `feeds.py`).
`issues`: a newsletter whose items are whole issues; each story in an issue is its own post
(see `issues.py`).
`groups`: profession groups the feed mostly serves (a hint; the AI decides per post).
Removing a feed is a one-line change; a dead feed only logs a failed run.

Checked and left out (2026-12-19): Reddit (r/LocalLLaMA, r/MachineLearning) refuses
anonymous JSON and RSS from servers (403/429; it needs an OAuth app), though AI News below
recaps it daily; Meta AI's blog refuses non-browser clients (400), so Engineering at Meta's
AI feed stands in; Two Minute Papers' video descriptions are sponsor notes and links, too
thin to learn from; Chip Huyen's and Qwen's feeds haven't changed in a year.
Checked again 2026-12-20: r/ArtificialInteligence is refused the same way (404/429/403 for
RSS and JSON, from a home connection and from the server). The Summary AI has no feed; its
index page is read instead (`pages.py`).
"""

from __future__ import annotations

from dataclasses import dataclass
from urllib.parse import urlsplit


@dataclass(frozen=True)
class Feed:
    key: str
    name: str
    url: str
    groups: tuple[str, ...] = ()
    official: bool = False
    ai_filter: bool = False
    via: bool = False
    issues: bool = False


def _f(
    key: str,
    name: str,
    url: str,
    groups: str = "",
    *,
    official: bool = False,
    ai_filter: bool = False,
    via: bool = False,
    issues: bool = False,
) -> Feed:
    return Feed(
        key=key,
        name=name,
        url=url,
        groups=tuple(g.strip() for g in groups.split(",") if g.strip()),
        official=official,
        ai_filter=ai_filter,
        via=via,
        issues=issues,
    )


DEV = "software_engineering, data_ai"
EVERYONE = "everyday_work"

FEEDS: tuple[Feed, ...] = (
    # ── AI labs and major vendors ────────────────────────────────────────
    _f("openai", "OpenAI", "https://openai.com/news/rss.xml", official=True),
    _f("google_ai", "Google AI", "https://blog.google/technology/ai/rss/", official=True),
    _f("deepmind", "Google DeepMind", "https://deepmind.google/blog/rss.xml", official=True),
    _f(
        "google_research",
        "Google Research",
        "https://research.google/blog/rss/",
        "data_ai",
        official=True,
    ),
    _f(
        "google_dev",
        "Google for Developers",
        "https://developers.googleblog.com/feeds/posts/default",
        DEV,
        official=True,
        ai_filter=True,
    ),
    _f(
        "google_cloud_ai",
        "Google Cloud AI",
        "https://cloudblog.withgoogle.com/products/ai-machine-learning/rss/",
        DEV,
        official=True,
    ),
    _f(
        "workspace",
        "Google Workspace Updates",
        "https://workspaceupdates.googleblog.com/feeds/posts/default",
        "admin_office, everyday_work",
        official=True,
        ai_filter=True,
    ),
    _f(
        "ms365",
        "Microsoft 365",
        "https://www.microsoft.com/en-us/microsoft-365/blog/feed/",
        "admin_office, everyday_work",
        official=True,
        ai_filter=True,
    ),
    _f(
        "ms_foundry",
        "Microsoft Foundry",
        "https://devblogs.microsoft.com/foundry/feed/",
        DEV,
        official=True,
    ),
    _f(
        "azure",
        "Microsoft Azure",
        "https://azure.microsoft.com/en-us/blog/feed/",
        "software_engineering, it_infrastructure",
        official=True,
        ai_filter=True,
    ),
    _f(
        "aws_ml",
        "AWS Machine Learning",
        "https://aws.amazon.com/blogs/machine-learning/feed/",
        DEV,
        official=True,
    ),
    _f("hf_blog", "Hugging Face", "https://huggingface.co/blog/feed.xml", "data_ai", official=True),
    _f(
        "nvidia_dev",
        "NVIDIA Developer",
        "https://developer.nvidia.com/blog/feed",
        DEV,
        official=True,
        ai_filter=True,
    ),
    _f("nvidia", "NVIDIA", "https://blogs.nvidia.com/feed/", official=True, ai_filter=True),
    _f(
        "github_ai",
        "GitHub",
        "https://github.blog/ai-and-ml/feed/",
        "software_engineering",
        official=True,
    ),
    _f(
        "github_changelog",
        "GitHub Changelog",
        "https://github.blog/changelog/feed/",
        "software_engineering",
        official=True,
        ai_filter=True,
    ),
    _f("mistral", "Mistral AI", "https://mistral.ai/rss.xml", DEV, official=True),
    _f("ollama", "Ollama", "https://ollama.com/blog/rss.xml", DEV, official=True),
    _f(
        "cloudflare_ai",
        "Cloudflare",
        "https://blog.cloudflare.com/tag/ai/rss/",
        "software_engineering",
        official=True,
    ),
    _f(
        "apple_ml",
        "Apple Machine Learning Research",
        "https://machinelearning.apple.com/rss.xml",
        "data_ai",
        official=True,
    ),
    _f(
        "salesforce",
        "Salesforce",
        "https://www.salesforce.com/blog/feed/",
        "sales, customer_service, marketing",
        official=True,
        ai_filter=True,
    ),
    _f(
        "zapier",
        "Zapier",
        "https://zapier.com/blog/feeds/latest/",
        "admin_office, operations_logistics, entrepreneurs",
        official=True,
        ai_filter=True,
    ),
    _f(
        "figma",
        "Figma",
        "https://www.figma.com/blog/feed/atom.xml",
        "ux_design, creative_design",
        official=True,
        ai_filter=True,
    ),
    _f(
        "vercel",
        "Vercel",
        "https://vercel.com/atom",
        "software_engineering",
        official=True,
        ai_filter=True,
    ),
    # Checked 2026-12-19.
    _f(
        "msr",
        "Microsoft Research",
        "https://www.microsoft.com/en-us/research/feed/",
        "data_ai",
        official=True,
        ai_filter=True,
    ),
    _f(
        "meta_ai",
        "Engineering at Meta",
        "https://engineering.fb.com/category/ai-research/feed/",
        DEV,
        official=True,
        ai_filter=True,
    ),
    # ── The heart of the AI world: daily recaps and leading practitioners (2026-12-19) ──
    _f("ainews", "AI News", "https://latent.space/feeds/news.xml", DEV),
    _f("hamel", "Hamel Husain", "https://hamel.dev/index.xml", DEV),
    _f("ahead_of_ai", "Ahead of AI", "https://magazine.sebastianraschka.com/feed", "data_ai"),
    _f("last_week_in_ai", "Last Week in AI", "https://lastweekin.ai/feed"),
    # Each item is a whole issue (about 15 stories): split into its stories (2026-12-20).
    _f("tldr_ai", "TLDR AI", "https://tldr.tech/api/rss/ai", DEV, issues=True),
    _f("techmeme", "Techmeme", "https://www.techmeme.com/feed.xml", ai_filter=True, via=True),
    _f(
        "ai_explained",
        "AI Explained",
        "https://www.youtube.com/feeds/videos.xml?channel_id=UCNJ1Ymd5yFuUPtn21xtRbbw",
    ),
    _f("lilian_weng", "Lil'Log", "https://lilianweng.github.io/index.xml", "data_ai"),
    _f("eugene_yan", "Eugene Yan", "https://eugeneyan.com/rss/", DEV, ai_filter=True),
    _f("karpathy", "Andrej Karpathy", "https://karpathy.bearblog.dev/feed/", DEV, ai_filter=True),
    # ── Practitioners and AI publications ────────────────────────────────
    _f(
        "simonw",
        "Simon Willison",
        "https://simonwillison.net/atom/everything/",
        DEV,
        ai_filter=True,
    ),
    _f("latent_space", "Latent Space", "https://www.latent.space/feed", DEV),
    _f("interconnects", "Interconnects", "https://www.interconnects.ai/feed", "data_ai"),
    _f("import_ai", "Import AI", "https://importai.substack.com/feed", "data_ai"),
    _f(
        "oneusefulthing",
        "One Useful Thing",
        "https://www.oneusefulthing.org/feed",
        "everyday_work, teaching, higher_education",
    ),
    _f("the_rundown", "The Rundown AI", "https://www.therundown.ai/feed", EVERYONE),
    # daily.dev's blog: practical tips for coding with AI (added 2026-12-20).
    _f("daily_dev", "daily.dev", "https://daily.dev/rss.xml", DEV, ai_filter=True),
    _f(
        "mit_tr",
        "MIT Technology Review",
        "https://www.technologyreview.com/topic/artificial-intelligence/feed",
    ),
    _f(
        "verge_ai",
        "The Verge",
        "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
        EVERYONE,
    ),
    _f(
        "techcrunch_ai",
        "TechCrunch",
        "https://techcrunch.com/category/artificial-intelligence/feed/",
    ),
    _f("ars_ai", "Ars Technica", "https://arstechnica.com/ai/feed/"),
    _f("wired_ai", "WIRED", "https://www.wired.com/feed/tag/ai/latest/rss"),
    _f(
        "venturebeat",
        "VentureBeat",
        "https://feeds.feedburner.com/venturebeat/SZYF",
        ai_filter=True,
    ),
    _f(
        "zdnet_ai", "ZDNET", "https://www.zdnet.com/topic/artificial-intelligence/rss.xml", EVERYONE
    ),
    _f("kdnuggets", "KDnuggets", "https://www.kdnuggets.com/feed", "data_ai, data_analytics"),
    _f(
        "towards_ds",
        "Towards Data Science",
        "https://towardsdatascience.com/feed",
        "data_ai, data_analytics",
    ),
    _f(
        "digitalnewsasia",
        "Digital News Asia",
        "https://www.digitalnewsasia.com/rss.xml",
        "everyday_work, government",
        ai_filter=True,
    ),
    _f("lowyat", "Lowyat.NET", "https://www.lowyat.net/feed/", EVERYONE, ai_filter=True),
    # ── Profession publications (only their AI stories are kept) ─────────
    _f(
        "marketing_ai",
        "Marketing AI Institute",
        "https://www.marketingaiinstitute.com/blog/rss.xml",
        "marketing, content_media",
    ),
    _f(
        "hubspot_marketing",
        "HubSpot Marketing",
        "https://blog.hubspot.com/marketing/rss.xml",
        "marketing",
        ai_filter=True,
    ),
    _f(
        "hubspot_sales",
        "HubSpot Sales",
        "https://blog.hubspot.com/sales/rss.xml",
        "sales",
        ai_filter=True,
    ),
    _f(
        "social_media_today",
        "Social Media Today",
        "https://www.socialmediatoday.com/feeds/news/",
        "marketing, content_media",
        ai_filter=True,
    ),
    _f(
        "marketing_dive",
        "Marketing Dive",
        "https://www.marketingdive.com/feeds/news/",
        "marketing",
        ai_filter=True,
    ),
    _f("ux_collective", "UX Collective", "https://uxdesign.cc/feed", "ux_design", ai_filter=True),
    _f(
        "smashing",
        "Smashing Magazine",
        "https://www.smashingmagazine.com/feed/",
        "ux_design, software_engineering",
        ai_filter=True,
    ),
    _f("artificial_lawyer", "Artificial Lawyer", "https://www.artificiallawyer.com/feed/", "legal"),
    _f("lawnext", "LawSites", "https://www.lawnext.com/feed", "legal", ai_filter=True),
    _f(
        "accounting_today",
        "Accounting Today",
        "https://www.accountingtoday.com/feed?rss=true",
        "accounting",
        ai_filter=True,
    ),
    _f(
        "cfo_dive",
        "CFO Dive",
        "https://www.cfodive.com/feeds/news/",
        "finance_banking, accounting",
        ai_filter=True,
    ),
    _f(
        "banking_dive",
        "Banking Dive",
        "https://www.bankingdive.com/feeds/news/",
        "finance_banking",
        ai_filter=True,
    ),
    _f(
        "insurance_journal",
        "Insurance Journal",
        "https://www.insurancejournal.com/feed/",
        "finance_banking",
        ai_filter=True,
    ),
    _f(
        "healthcare_dive",
        "Healthcare Dive",
        "https://www.healthcaredive.com/feeds/news/",
        "healthcare_admin, medicine",
        ai_filter=True,
    ),
    _f("stat", "STAT", "https://www.statnews.com/feed/", "medicine, nursing", ai_filter=True),
    _f(
        "medcity",
        "MedCity News",
        "https://medcitynews.com/feed/",
        "medicine, healthcare_admin",
        ai_filter=True,
    ),
    _f(
        "fierce_healthcare",
        "Fierce Healthcare",
        "https://www.fiercehealthcare.com/rss/xml",
        "healthcare_admin, medicine",
        ai_filter=True,
    ),
    _f(
        "physicians_practice",
        "Physicians Practice",
        "https://www.physicianspractice.com/rss",
        "medicine",
        ai_filter=True,
    ),
    _f(
        "nursing_times",
        "Nursing Times",
        "https://www.nursingtimes.net/feed/",
        "nursing",
        ai_filter=True,
    ),
    _f(
        "pharmaphorum",
        "pharmaphorum",
        "https://pharmaphorum.com/rss.xml",
        "allied_health",
        ai_filter=True,
    ),
    _f(
        "biopharma_dive",
        "BioPharma Dive",
        "https://www.biopharmadive.com/feeds/news/",
        "science_research, allied_health",
        ai_filter=True,
    ),
    _f(
        "edsurge",
        "EdSurge",
        "https://www.edsurge.com/articles_rss",
        "teaching, higher_education",
        ai_filter=True,
    ),
    _f(
        "eschool_news",
        "eSchool News",
        "https://www.eschoolnews.com/feed/",
        "teaching",
        ai_filter=True,
    ),
    _f("k12_dive", "K-12 Dive", "https://www.k12dive.com/feeds/news/", "teaching", ai_filter=True),
    _f(
        "higher_ed_dive",
        "Higher Ed Dive",
        "https://www.highereddive.com/feeds/news/",
        "higher_education",
        ai_filter=True,
    ),
    _f("hr_dive", "HR Dive", "https://www.hrdive.com/feeds/news/", "hr", ai_filter=True),
    _f(
        "engineering_com",
        "Engineering.com",
        "https://www.engineering.com/feed/",
        "mechanical_engineering, civil_engineering, electrical_engineering",
        ai_filter=True,
    ),
    _f(
        "construction_dive",
        "Construction Dive",
        "https://www.constructiondive.com/feeds/news/",
        "construction_property, civil_engineering",
        ai_filter=True,
    ),
    _f(
        "archdaily",
        "ArchDaily",
        "https://www.archdaily.com/feed",
        "construction_property",
        ai_filter=True,
    ),
    _f(
        "manufacturing_dive",
        "Manufacturing Dive",
        "https://www.manufacturingdive.com/feeds/news/",
        "manufacturing, mechanical_engineering",
        ai_filter=True,
    ),
    _f(
        "utility_dive",
        "Utility Dive",
        "https://www.utilitydive.com/feeds/news/",
        "energy",
        ai_filter=True,
    ),
    _f(
        "supply_chain_dive",
        "Supply Chain Dive",
        "https://www.supplychaindive.com/feeds/news/",
        "operations_logistics",
        ai_filter=True,
    ),
    _f(
        "dc_velocity",
        "DC Velocity",
        "https://www.dcvelocity.com/rss/",
        "operations_logistics",
        ai_filter=True,
    ),
    _f(
        "retail_dive",
        "Retail Dive",
        "https://www.retaildive.com/feeds/news/",
        "retail_ecommerce",
        ai_filter=True,
    ),
    _f(
        "hospitality_net",
        "Hospitality Net",
        "https://www.hospitalitynet.org/news/global.xml",
        "hospitality",
        ai_filter=True,
    ),
    _f(
        "skift",
        "Skift",
        "https://skift.com/feed/",
        "hospitality, transport_aviation",
        ai_filter=True,
    ),
    _f(
        "hotel_dive",
        "Hotel Dive",
        "https://www.hoteldive.com/feeds/news/",
        "hospitality",
        ai_filter=True,
    ),
    _f(
        "restaurant_dive",
        "Restaurant Dive",
        "https://www.restaurantdive.com/feeds/news/",
        "food_beverage",
        ai_filter=True,
    ),
    _f(
        "food_dive",
        "Food Dive",
        "https://www.fooddive.com/feeds/news/",
        "food_beverage",
        ai_filter=True,
    ),
    _f(
        "cx_dive",
        "CX Dive",
        "https://www.customerexperiencedive.com/feeds/news/",
        "customer_service",
        ai_filter=True,
    ),
    _f(
        "cio_dive",
        "CIO Dive",
        "https://www.ciodive.com/feeds/news/",
        "it_infrastructure",
        ai_filter=True,
    ),
    _f(
        "cybersecurity_dive",
        "Cybersecurity Dive",
        "https://www.cybersecuritydive.com/feeds/news/",
        "cybersecurity",
        ai_filter=True,
    ),
)


# Vendors' own sites. A post found anywhere else (web search, Hacker News) that lives on one
# of these is the vendor speaking, so it leads its story like an official feed does.
_VENDOR_HOSTS = frozenset(
    {
        "openai.com",
        "anthropic.com",
        "blog.google",
        "deepmind.google",
        "research.google",
        "ai.google.dev",
        "developers.googleblog.com",
        "ai.meta.com",
        "engineering.fb.com",
        "mistral.ai",
        "x.ai",
        "microsoft.ai",
        "blogs.microsoft.com",
        "nvidia.com",
        "blogs.nvidia.com",
        "cohere.com",
        "deepseek.com",
        "qwenlm.github.io",
        "machinelearning.apple.com",
    }
)


def _host(url: str) -> str:
    return (urlsplit(url).hostname or "").lower().removeprefix("www.")


# Sites where anyone can publish: an official feed may live there, but a page found there
# by other means is not the vendor speaking.
_SHARED_HOSTS = frozenset({"huggingface.co", "github.com", "medium.com", "substack.com"})

OFFICIAL_HOSTS = (
    _VENDOR_HOSTS | {_host(feed.url) for feed in FEEDS if feed.official}
) - _SHARED_HOSTS


def is_official_url(url: str) -> bool:
    """Whether `url` is on a vendor's own site (or a subdomain of one)."""
    host = _host(url) if "://" in url else ""
    return bool(host) and any(
        host == known or host.endswith(f".{known}") for known in OFFICIAL_HOSTS
    )
