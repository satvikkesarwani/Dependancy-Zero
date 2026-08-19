import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


BASE_URL = os.environ.get("DEPENDENCYZERO_URL", "http://127.0.0.1:3000")
ASSET_DIR = Path("/home/ubuntu/dependencyzero-ppt-assets")


def main() -> None:
    ASSET_DIR.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True, executable_path="/usr/bin/chromium")
        page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=2)
        page.emulate_media(reduced_motion="reduce")
        page.goto(BASE_URL + "/remediations", wait_until="networkidle")
        expect(page.locator("main")).to_be_visible(timeout=30_000)
        page.wait_for_timeout(800)
        page.screenshot(path=str(ASSET_DIR / "08-remediations-sharp.png"), full_page=False)
        page.goto(BASE_URL + "/audit", wait_until="networkidle")
        expect(page.get_by_text("Hash chain verified", exact=True)).to_be_visible(timeout=30_000)
        page.wait_for_timeout(800)
        page.screenshot(path=str(ASSET_DIR / "09-audit-sharp.png"), full_page=False)
        browser.close()
    print(ASSET_DIR)


if __name__ == "__main__":
    main()
