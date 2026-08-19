import os

from playwright.sync_api import expect, sync_playwright


BASE_URL = os.environ.get("DEPENDENCYZERO_URL", "http://127.0.0.1:3000")


def open_ready_candidate(page, finding_id: int) -> None:
    page.goto(f"{BASE_URL}/findings/{finding_id}", wait_until="networkidle")
    proposal = page.get_by_role("button", name="Propose another candidate", exact=True)
    if proposal.count() == 0:
        proposal = page.get_by_role("button", name="Propose guarded candidate", exact=True)
    proposal.click()
    expect(page.get_by_text("Guarded candidate created", exact=True)).to_be_visible(timeout=30_000)
    expect(page.get_by_role("button", name="Request another", exact=True)).to_be_enabled(timeout=30_000)


def main() -> None:
    console_errors: list[str] = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True, executable_path="/usr/bin/chromium")
        page = browser.new_page(viewport={"width": 1440, "height": 1000})
        page.on("console", lambda message: console_errors.append(message.text) if message.type == "error" else None)

        open_ready_candidate(page, 1)
        page.get_by_role("button", name="Approve verified change", exact=True).click()
        expect(page.get_by_text("Verified PR delivery recorded", exact=True)).to_be_visible(timeout=30_000)
        expect(page.get_by_text("Verified pull request delivery simulated after all gates and human approval.", exact=True)).to_be_visible(timeout=30_000)
        expect(page.get_by_role("button", name="Approve verified change", exact=True)).to_be_disabled()
        expect(page.locator(".dz-audit-mini").get_by_text("Verified Pr Delivered", exact=True).first).to_be_visible(timeout=30_000)

        open_ready_candidate(page, 2)
        page.locator("#decision-reason").fill("Deep browser matrix: the reviewer rejects this candidate for follow-up analysis.")
        page.get_by_role("button", name="Reject with reason", exact=True).click()
        expect(page.get_by_text("Approval decision recorded", exact=True)).to_be_visible(timeout=30_000)
        expect(page.get_by_text("Human rejected candidate: Deep browser matrix: the reviewer rejects this candidate for follow-up analysis.", exact=True)).to_be_visible(timeout=30_000)
        expect(page.get_by_role("button", name="Request another", exact=True)).to_be_disabled()
        expect(page.locator(".dz-audit-mini").get_by_text("Remediation Rejected", exact=True).first).to_be_visible(timeout=30_000)

        open_ready_candidate(page, 2)
        page.get_by_role("button", name="Request another", exact=True).click()
        expect(page.get_by_text("Approval decision recorded", exact=True)).to_be_visible(timeout=30_000)
        expect(page.get_by_text("Reviewer requested another candidate; delivery remains blocked.", exact=True)).to_be_visible(timeout=30_000)
        expect(page.get_by_role("button", name="Approve verified change", exact=True)).to_be_disabled()
        expect(page.locator(".dz-audit-mini").get_by_text("Remediation Candidate Requested", exact=True).first).to_be_visible(timeout=30_000)

        page.goto(BASE_URL + "/findings/not-a-number", wait_until="networkidle")
        expect(page.get_by_role("heading", name="Finding reference is invalid")).to_be_visible()

        def interrupt_finding_query(route):
            route.fulfill(status=503, content_type="application/json", body='{"error":{"json":{"message":"Injected transient finding-query failure"}}}')
        page.route("**/api/trpc/dependencyZero.finding?*", interrupt_finding_query)
        page.goto(BASE_URL + "/findings/1", wait_until="networkidle")
        expect(page.get_by_role("heading", name="Finding evidence could not be loaded")).to_be_visible(timeout=20_000)
        page.unroute("**/api/trpc/dependencyZero.finding?*", interrupt_finding_query)
        page.get_by_role("button", name="Retry evidence query", exact=True).click()
        expect(page.get_by_text("Runtime evidence", exact=True)).to_be_visible(timeout=30_000)

        page.goto(BASE_URL + "/findings?status=ACTIONABLE&verdict=UNREACHABLE", wait_until="networkidle")
        expect(page.get_by_text("No findings match this evidence filter", exact=True)).to_be_visible()
        browser.close()

    unexpected_console_errors = [
        message for message in console_errors
        if "status of 503" not in message and "[API Query Error]" not in message
    ]
    assert not unexpected_console_errors, f"Unexpected browser console errors: {unexpected_console_errors}"
    print("Remediation decision matrix passed: approve, reject, request-another, disabled repeat, invalid route, and empty filter.")


if __name__ == "__main__":
    main()
