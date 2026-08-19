import os
import re
import zipfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


BASE_URL = os.environ.get("DEPENDENCYZERO_URL", "http://127.0.0.1:3000")
SCREENSHOT = Path("/tmp/dependencyzero-e2e.png")
FIXTURE_ZIP = Path("/tmp/dependencyzero-browser-fixture.zip")
FIXTURE_DIR = Path(__file__).resolve().parents[1] / "tests" / "fixtures"


def create_fixture_zip() -> None:
    with zipfile.ZipFile(FIXTURE_ZIP, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.write(FIXTURE_DIR / "package.json", "package.json")
        archive.write(FIXTURE_DIR / "package-lock.json", "package-lock.json")


def main() -> None:
    create_fixture_zip()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True, executable_path="/usr/bin/chromium")
        page = browser.new_page(viewport={"width": 1440, "height": 1000})
        page.goto(BASE_URL, wait_until="networkidle")

        expect(page.get_by_role("heading", name="From alert volume to verified action.")).to_be_visible()
        expect(page.get_by_text("Recent findings", exact=True)).to_be_visible()
        expect(page.get_by_test_id("metric-actionable-findings")).to_be_visible()

        page.get_by_text("Ingest repository", exact=True).click()
        page.get_by_role("button", name="Fixture ZIP").click()
        page.locator('input[type="file"]').set_input_files(str(FIXTURE_ZIP))
        page.get_by_role("button", name="Build dependency graph").click()
        expect(page).to_have_url(re.compile(r"/inventory\?projectId=\d+"))
        expect(page.get_by_role("table").get_by_text("express", exact=True)).to_be_visible()
        page.get_by_role("button", name="Correlate live OSV").click()
        expect(page.get_by_role("button", name="Correlate live OSV")).to_be_enabled(timeout=30_000)
        expect(page.get_by_text("Live OSV correlation completed", exact=True)).to_be_visible(timeout=30_000)
        page.get_by_role("button", name="View project findings").click()
        expect(page.get_by_role("table").locator(".dz-pill-unknown").first).to_be_visible(timeout=30_000)
        page.get_by_role("button", name="Open evidence →").first.click()
        expect(page.get_by_text("Runtime evidence", exact=True)).to_be_visible()
        expect(page.locator(".dz-runtime-panel").get_by_text("No sandbox workload configured", exact=True)).to_be_visible()
        expect(page.get_by_text("Runtime tracing has not been configured for this newly ingested repository.", exact=True)).to_be_visible()

        page.goto(BASE_URL, wait_until="networkidle")

        page.get_by_test_id("metric-actionable-findings").click()
        expect(page).to_have_url(re.compile(r"/findings\?status=ACTIONABLE"))
        expect(page.get_by_text("lodash", exact=True)).to_be_visible()
        expect(page.get_by_role("table").get_by_text("REACHABLE", exact=True)).to_be_visible()

        page.get_by_role("button", name=re.compile(r"Open evidence")).click()
        expect(page.get_by_text("Why this finding exists", exact=True)).to_be_visible()
        expect(page.get_by_text("Runtime evidence", exact=True)).to_be_visible()
        expect(page.get_by_text("Honest limitation label", exact=True)).to_be_visible()
        expect(page.locator(".dz-gate-list li")).to_have_count(10)
        request_another = page.get_by_role("button", name="Request another", exact=True)
        if request_another.is_disabled():
            page.get_by_role("button", name="Propose another candidate", exact=True).click()
            expect(page.get_by_text("Guarded candidate created", exact=True)).to_be_visible(timeout=30_000)
        expect(request_another).to_be_enabled(timeout=30_000)
        approval_button = page.get_by_role("button", name="Approve verified change")
        if approval_button.is_enabled():
            approval_button.click()
        expect(page.get_by_text("Verified pull request delivery simulated after all gates and human approval.", exact=True)).to_be_visible()

        page.get_by_role("button", name="Audit trail").click()
        expect(page.get_by_text("Hash chain verified", exact=True)).to_be_visible()
        expect(page.get_by_text(re.compile(r"sealed event\(s\) were checked"))).to_be_visible()

        page.get_by_role("button", name="Dependency graph").click()
        expect(page.get_by_role("heading", name="Every package has a path.")).to_be_visible()
        expect(page.get_by_text("northstar-api → express → lodash", exact=True)).to_be_visible()

        page.screenshot(path=str(SCREENSHOT), full_page=True)
        print("DependencyZero end-to-end flow passed")
        browser.close()


if __name__ == "__main__":
    main()
