import os
import re
import shutil
import time
import zipfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


BASE_URL = os.environ.get("DEPENDENCYZERO_URL", "http://127.0.0.1:3000")
OUTPUT_ROOT = Path(os.environ.get("DEPENDENCYZERO_VIDEO_ROOT", "/home/ubuntu/dependencyzero-video"))
RAW_DIR = OUTPUT_ROOT / "raw"
FIXTURE_ZIP = OUTPUT_ROOT / "dependencyzero-demo-fixture.zip"


def create_fixture_zip() -> None:
    fixtures = Path(__file__).resolve().parents[1] / "tests" / "fixtures"
    with zipfile.ZipFile(FIXTURE_ZIP, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.write(fixtures / "package.json", "package.json")
        archive.write(fixtures / "package-lock.json", "package-lock.json")


def pause(page, milliseconds: int = 4200) -> None:
    page.wait_for_timeout(milliseconds)


def main() -> None:
    OUTPUT_ROOT.mkdir(parents=True, exist_ok=True)
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    create_fixture_zip()
    console_errors: list[str] = []

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True, executable_path="/usr/bin/chromium")
        context = browser.new_context(
            viewport={"width": 1280, "height": 720},
            record_video_dir=str(RAW_DIR),
            record_video_size={"width": 1280, "height": 720},
        )
        page = context.new_page()
        page.emulate_media(reduced_motion="reduce")
        page.on("console", lambda message: console_errors.append(message.text) if message.type == "error" else None)

        page.goto(BASE_URL, wait_until="networkidle")
        expect(page.get_by_role("heading", name="From alert volume to verified action.")).to_be_visible()
        pause(page, 7000)

        page.locator("text=Show the intermediate evidence.").scroll_into_view_if_needed()
        pause(page, 6000)

        page.get_by_test_id("metric-actionable-findings").click()
        expect(page).to_have_url(re.compile(r"/findings\?status=ACTIONABLE$"))
        pause(page, 3500)
        page.get_by_role("button", name="Open evidence →").first.click()
        expect(page.get_by_text("Runtime evidence", exact=True)).to_be_visible()
        pause(page, 5000)

        page.locator(".dz-runtime-panel").scroll_into_view_if_needed()
        pause(page, 5500)
        page.locator("text=Path-to-root evidence").scroll_into_view_if_needed()
        pause(page, 5000)

        proposal = page.get_by_role("button", name="Propose another candidate", exact=True)
        if proposal.count() > 0:
            proposal.click()
            expect(page.get_by_text("Guarded candidate created", exact=True)).to_be_visible(timeout=30_000)
        page.locator("text=AI proposes. Gates decide.").scroll_into_view_if_needed()
        pause(page, 6500)

        approval = page.get_by_role("button", name="Approve verified change", exact=True)
        if approval.is_enabled():
            approval.click()
            expect(page.get_by_text("Verified PR delivery recorded", exact=True)).to_be_visible(timeout=30_000)
        page.locator("text=Audit events").scroll_into_view_if_needed()
        pause(page, 5500)

        page.goto(BASE_URL, wait_until="networkidle")
        expect(page.get_by_role("heading", name="From alert volume to verified action.")).to_be_visible()
        expect(page.get_by_text("Ingest repository", exact=True)).to_be_visible(timeout=30_000)
        page.get_by_text("Ingest repository", exact=True).click()
        pause(page, 2500)
        page.get_by_role("button", name="Fixture ZIP", exact=True).click()
        page.locator('input[type="file"]').set_input_files(str(FIXTURE_ZIP))
        pause(page, 1500)
        page.get_by_role("button", name="Build dependency graph", exact=True).click()
        expect(page).to_have_url(re.compile(r"/inventory\?projectId=\d+$"))
        expect(page.get_by_role("table").get_by_text("express", exact=True)).to_be_visible(timeout=30_000)
        pause(page, 6000)

        page.get_by_role("button", name="Correlate live OSV", exact=True).click()
        expect(page.get_by_text("Live OSV correlation completed", exact=True)).to_be_visible(timeout=30_000)
        pause(page, 5500)
        page.get_by_role("button", name="View project findings", exact=True).click()
        expect(page.get_by_role("table").locator(".dz-pill-unknown").first).to_be_visible(timeout=30_000)
        pause(page, 3500)
        page.get_by_role("button", name="Open evidence →").first.click()
        expect(page.get_by_text("Runtime evidence", exact=True)).to_be_visible()
        page.locator(".dz-runtime-panel").scroll_into_view_if_needed()
        pause(page, 6000)

        page.get_by_role("button", name="Audit trail", exact=True).click()
        expect(page.get_by_text("Hash chain verified", exact=True)).to_be_visible(timeout=30_000)
        pause(page, 7000)

        video = page.video
        context.close()
        assert video is not None
        raw_path = Path(video.path())
        browser.close()

    assert not console_errors, f"Unexpected browser console errors: {console_errors}"
    target_path = RAW_DIR / "dependencyzero-real-workflow.webm"
    if raw_path != target_path:
        shutil.move(raw_path, target_path)
    print(target_path)


if __name__ == "__main__":
    main()
