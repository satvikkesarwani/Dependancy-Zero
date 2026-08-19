import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


BASE_URL = os.environ.get("DEPENDENCYZERO_URL", "http://127.0.0.1:3000")
ASSET_DIR = Path("/home/ubuntu/dependencyzero-ppt-assets")


def capture(page, name: str, path: str, ready_text: str) -> None:
    page.goto(BASE_URL + path, wait_until="networkidle")
    expect(page.locator("main")).to_be_visible(timeout=30_000)
    if ready_text:
        expect(page.get_by_text(ready_text, exact=True)).to_be_visible(timeout=30_000)
    page.wait_for_timeout(800)
    page.screenshot(path=str(ASSET_DIR / name), full_page=True)


def main() -> None:
    ASSET_DIR.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True, executable_path="/usr/bin/chromium")
        page = browser.new_page(viewport={"width": 1440, "height": 1000}, device_scale_factor=1)
        page.emulate_media(reduced_motion="reduce")
        capture(page, "01-control-center.png", "/", "From alert volume to verified action.")
        capture(page, "02-findings.png", "/findings", "Prioritize evidence, not noise.")
        capture(page, "03-finding-detail.png", "/findings/1", "Runtime evidence")
        capture(page, "04-graph.png", "/graph", "Dependency graph")
        capture(page, "05-inventory.png", "/inventory", "SBOM with decision context.")
        capture(page, "06-remediations.png", "/remediations", "")
        capture(page, "07-audit.png", "/audit", "Hash chain verified")
        browser.close()
    print(ASSET_DIR)


if __name__ == "__main__":
    main()
