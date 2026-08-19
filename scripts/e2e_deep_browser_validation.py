import os
import zipfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


BASE_URL = os.environ.get("DEPENDENCYZERO_URL", "http://127.0.0.1:3000")
FIXTURE_DIR = Path(__file__).resolve().parents[1] / "tests" / "fixtures"
INVALID_ZIP = Path("/tmp/dependencyzero-invalid-fixture.zip")
VIEWPORTS = [
    {"width": 1440, "height": 1000},
    {"width": 1024, "height": 900},
    {"width": 768, "height": 1024},
    {"width": 320, "height": 900},
]
ROUTE_CASES = [
    ("/", ".dz-page-heading h1"),
    ("/findings", ".dz-page-heading h1"),
    ("/findings?status=ACTIONABLE", ".dz-page-heading h1"),
    ("/findings?verdict=UNREACHABLE", ".dz-page-heading h1"),
    ("/findings/1", ".dz-finding-hero h1"),
    ("/findings/2", ".dz-finding-hero h1"),
    ("/graph", ".dz-page-heading h1"),
    ("/inventory", ".dz-page-heading h1"),
    ("/inventory?quarantineStatus=QUARANTINED", ".dz-page-heading h1"),
    ("/remediations", ".dz-page-heading h1"),
    ("/remediations?status=DELIVERED", ".dz-page-heading h1"),
    ("/audit", ".dz-page-heading h1"),
]


def create_invalid_fixture_zip() -> None:
    with zipfile.ZipFile(INVALID_ZIP, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.write(FIXTURE_DIR / "package-lock.json", "package-lock.json")


def assert_page_healthy(page, heading_selector: str) -> None:
    expect(page.locator(heading_selector).first).to_be_visible()
    expect(page.locator(".dz-error-state")).to_have_count(0)
    expect(page.locator("main")).to_be_visible()


def main() -> None:
    create_invalid_fixture_zip()
    console_errors: list[str] = []
    server_failures: list[str] = []
    case_count = 0

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True, executable_path="/usr/bin/chromium")
        page = browser.new_page(viewport=VIEWPORTS[0])
        page.on("console", lambda message: console_errors.append(message.text) if message.type == "error" else None)
        page.on("response", lambda response: server_failures.append(f"{response.status} {response.url}") if response.status >= 500 else None)

        for viewport in VIEWPORTS:
            page.set_viewport_size(viewport)
            for path, heading_selector in ROUTE_CASES:
                page.goto(BASE_URL + path, wait_until="networkidle")
                assert_page_healthy(page, heading_selector)
                case_count += 1

        page.set_viewport_size(VIEWPORTS[0])
        page.goto(BASE_URL, wait_until="networkidle")
        expect(page.get_by_role("region", name="Backend analysis receipt")).to_be_visible()
        expect(page.get_by_role("heading", name="Show the intermediate evidence.")).to_be_visible()
        expect(page.get_by_text("Correlation state", exact=True)).to_be_visible()
        case_count += 3
        metric_routes = {
            "metric-actionable-findings": "/findings?status=ACTIONABLE",
            "metric-dormant-alerts": "/findings?verdict=UNREACHABLE",
            "metric-average-mttr": "/remediations?status=DELIVERED",
            "metric-quarantined-packages": "/inventory?quarantineStatus=QUARANTINED",
            "metric-verified-remediations": "/remediations?status=DELIVERED",
        }
        for test_id, route in metric_routes.items():
            page.goto(BASE_URL, wait_until="networkidle")
            page.get_by_test_id(test_id).click()
            expect(page).to_have_url(BASE_URL + route)
            assert_page_healthy(page, ".dz-page-heading h1")
            case_count += 1

        navigation_routes = {
            "Control center": "/",
            "Findings": "/findings",
            "Remediation queue": "/remediations",
            "SBOM inventory": "/inventory",
            "Dependency graph": "/graph",
            "Audit trail": "/audit",
        }
        page.goto(BASE_URL, wait_until="networkidle")
        for label, route in navigation_routes.items():
            page.get_by_role("button", name=label, exact=True).click()
            expect(page).to_have_url(BASE_URL + route)
            assert_page_healthy(page, ".dz-page-heading h1")
            case_count += 1

        page.goto(BASE_URL + "/findings", wait_until="networkidle")
        for label in ["ACTIONABLE", "REVIEW", "MONITOR", "REACHABLE", "POTENTIALLY REACHABLE", "UNREACHABLE", "UNKNOWN"]:
            page.get_by_role("button", name=label, exact=True).click()
            expect(page.locator(".dz-error-state")).to_have_count(0)
            case_count += 1

        page.goto(BASE_URL + "/inventory", wait_until="networkidle")
        for label in ["CLEAR", "REVIEW", "QUARANTINED"]:
            page.get_by_role("button", name=label, exact=True).click()
            expect(page.get_by_role("table")).to_be_visible()
            case_count += 1

        page.goto(BASE_URL + "/remediations", wait_until="networkidle")
        for label in ["AWAITING APPROVAL", "DELIVERED", "REJECTED", "PROPOSED", "All"]:
            page.get_by_role("button", name=label, exact=True).click()
            expect(page.locator(".dz-error-state")).to_have_count(0)
            case_count += 1

        page.goto(BASE_URL + "/findings/2", wait_until="networkidle")
        expect(page.get_by_text("Runtime evidence", exact=True)).to_be_visible()
        expect(page.get_by_role("button", name="Approve verified change", exact=True)).to_be_disabled()
        expect(page.get_by_role("button", name="Request another", exact=True)).to_be_disabled()
        expect(page.get_by_role("button", name="Propose another candidate", exact=True)).to_be_visible()
        case_count += 3

        page.goto(BASE_URL, wait_until="networkidle")
        page.get_by_text("Ingest repository", exact=True).click()
        page.get_by_role("button", name="Fixture ZIP", exact=True).click()
        page.locator('input[type="file"]').set_input_files(str(INVALID_ZIP))
        page.get_by_role("button", name="Build dependency graph", exact=True).click()
        expect(page.get_by_text("Fixture could not be prepared", exact=True)).to_be_visible()
        expect(page.get_by_text("The ZIP must contain package.json and package-lock.json.", exact=True)).to_be_visible()
        case_count += 2

        mobile = browser.new_page(viewport=VIEWPORTS[-1])
        mobile.on("console", lambda message: console_errors.append(message.text) if message.type == "error" else None)
        mobile.on("response", lambda response: server_failures.append(f"{response.status} {response.url}") if response.status >= 500 else None)
        mobile.goto(BASE_URL, wait_until="networkidle")
        for label, route in navigation_routes.items():
            mobile.get_by_role("button", name="Open navigation", exact=True).click()
            expect(mobile.get_by_role("button", name="Close navigation", exact=True)).to_be_visible()
            mobile.get_by_role("button", name=label, exact=True).click()
            expect(mobile).to_have_url(BASE_URL + route)
            assert_page_healthy(mobile, ".dz-page-heading h1")
            case_count += 1

        browser.close()

    assert not console_errors, f"Browser console errors: {console_errors}"
    assert not server_failures, f"Server failures: {server_failures}"
    print(f"Deep browser validation passed: {case_count} browser assertions across responsive routes and interactions.")


if __name__ == "__main__":
    main()
