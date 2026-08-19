import os

from playwright.sync_api import expect, sync_playwright


BASE_URL = os.environ.get("DEPENDENCYZERO_URL", "http://127.0.0.1:3000")


def assert_visible_focus(target) -> None:
    target.focus()
    assert target.evaluate("element => document.activeElement === element")
    assert target.evaluate("element => getComputedStyle(element).outlineStyle !== 'none' && getComputedStyle(element).outlineWidth !== '0px'")


def main() -> None:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True, executable_path="/usr/bin/chromium")
        page = browser.new_page(viewport={"width": 1440, "height": 1000})
        page.goto(BASE_URL, wait_until="networkidle")

        assert_visible_focus(page.locator("summary").get_by_text("Ingest repository", exact=True))
        page.keyboard.press("Enter")
        expect(page.get_by_role("button", name="Fixture ZIP", exact=True)).to_be_visible()
        assert_visible_focus(page.get_by_role("button", name="Fixture ZIP", exact=True))

        assert_visible_focus(page.get_by_role("button", name="Findings", exact=True))
        page.keyboard.press("Enter")
        expect(page.get_by_role("heading", name="Prioritize evidence, not noise.")).to_be_visible()
        assert_visible_focus(page.get_by_role("button", name="ACTIONABLE", exact=True))
        page.keyboard.press("Enter")
        expect(page).to_have_url(BASE_URL + "/findings?status=ACTIONABLE")
        evidence = page.get_by_role("button", name="Open evidence →").first
        assert_visible_focus(evidence)
        page.keyboard.press("Enter")
        expect(page.get_by_text("Runtime evidence", exact=True)).to_be_visible()

        page.goto(BASE_URL + "/findings/4", wait_until="networkidle")
        propose = page.get_by_role("button", name="Propose guarded candidate", exact=True)
        expect(propose).to_be_visible()
        assert_visible_focus(propose)

        page.goto(BASE_URL + "/findings/2", wait_until="networkidle")
        approve = page.get_by_role("button", name="Approve verified change", exact=True)
        expect(approve).to_be_disabled()
        expect(page.get_by_role("button", name="Request another", exact=True)).to_be_disabled()
        assert_visible_focus(page.get_by_role("button", name="Propose another candidate", exact=True))

        assert_visible_focus(page.get_by_role("button", name="Remediation queue", exact=True))
        page.keyboard.press("Enter")
        expect(page.get_by_role("heading", name="Remediation queue.")).to_be_visible()
        assert_visible_focus(page.get_by_role("button", name="Review gates").first)

        assert_visible_focus(page.get_by_role("button", name="Dependency graph", exact=True))
        page.keyboard.press("Enter")
        expect(page.get_by_role("heading", name="Every package has a path.")).to_be_visible()
        assert_visible_focus(page.get_by_role("button", name="Audit trail", exact=True))
        page.keyboard.press("Enter")
        expect(page.get_by_role("heading", name="Immutable audit trail.")).to_be_visible()

        mobile = browser.new_page(viewport={"width": 320, "height": 900})
        mobile.goto(BASE_URL, wait_until="networkidle")
        assert_visible_focus(mobile.get_by_role("button", name="Open navigation", exact=True))
        mobile.keyboard.press("Enter")
        close_navigation = mobile.get_by_role("button", name="Close navigation", exact=True)
        expect(close_navigation).to_be_visible()
        assert_visible_focus(close_navigation)
        graph_navigation = mobile.get_by_role("button", name="Dependency graph", exact=True)
        assert_visible_focus(graph_navigation)
        mobile.keyboard.press("Enter")
        expect(mobile.get_by_role("heading", name="Every package has a path.")).to_be_visible()
        browser.close()


if __name__ == "__main__":
    main()
