import os
import re

from playwright.sync_api import expect, sync_playwright


BASE_URL = os.environ.get("DEPENDENCYZERO_URL", "http://127.0.0.1:3000")


def main() -> None:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True, executable_path="/usr/bin/chromium")
        page = browser.new_page(viewport={"width": 1440, "height": 1000})
        page.goto(BASE_URL, wait_until="domcontentloaded")
        expect(page.get_by_role("heading", name="From alert volume to verified action.")).to_be_visible()

        page.get_by_role("button", name="Findings").first.click()
        expect(page).to_have_url(re.compile(r"/findings"))
        page.get_by_role("button", name="REVIEW").click()
        expect(page.get_by_text("jsonwebtoken", exact=True)).to_be_visible()
        jsonwebtoken_row = page.get_by_role("row").filter(has_text="jsonwebtoken")
        jsonwebtoken_row.get_by_role("button", name="Open evidence →").click()
        expect(page.get_by_text("POTENTIALLY_REACHABLE", exact=True).first).to_be_visible()

        proposal_button = page.get_by_role("button", name="Propose another candidate", exact=True)
        if proposal_button.count() == 0:
            proposal_button = page.get_by_role("button", name="Propose guarded candidate", exact=True)
        if proposal_button.count() and proposal_button.is_visible():
            proposal_button.click()
            expect(page.get_by_role("button", name="Request another")).to_be_enabled(timeout=30_000)
        page.get_by_role("button", name="Request another").click()
        expect(page.get_by_text("Approval decision recorded", exact=True)).to_be_visible()
        expect(page.get_by_text("Reviewer requested another candidate; delivery remains blocked.", exact=True)).to_be_visible()
        expect(page.get_by_role("button", name="Approve verified change")).to_be_disabled()
        browser.close()


if __name__ == "__main__":
    main()
