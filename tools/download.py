"""Historical image downloader from the original SansFlappy project.

The current game does not hot-link remote hosts. Local artwork lives in
public/images/. This script is retained for reference only.
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
IMAGES = ROOT / "public" / "images"

# Original source URLs, grouped as in the first commit.
URLS_BY_CATEGORY = {
    "zodiac-signs": [
        "https://zat.am/009-mmk/assets/img/meShaH.png",
        "https://zat.am/009-mmk/assets/img/vRRiShabhaH.png",
        "https://zat.am/009-mmk/assets/img/mithunam.png",
    ],
}


def main() -> None:
    print(f"Local images live in {IMAGES}")
    print("Remote downloading is disabled in Śabda-Yātrā.")
    for category, urls in URLS_BY_CATEGORY.items():
        print(f"  {category}: {len(urls)} historical URLs recorded")


if __name__ == "__main__":
    main()
