"""Exercise the radio archive at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import sys
import threading
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from build import build


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.route("**/assets/tool-metrics.js*", lambda route: route.fulfill(status=204))
                base = f"http://127.0.0.1:{server.server_port}/example-tool/"
                page.set_default_timeout(6000)
                page.goto(base)
                l = page.locator
                l("#explorer").wait_for()
                expect(l("#value")).to_have_text("35.9%")
                assert l("#comparison button").count() == 10
                page.screenshot(path=screenshots / "dialback-desktop.png", full_page=True)
                l("#knob").press("Home")
                assert l("#value").inner_text() == "39.7%"
                assert "line 102 " in l("#source").inner_text()
                l("#rank [data-key=dance]").click()
                assert "no row" in l("#source").inner_text()
                l("#year").press("End")
                assert l("#value").inner_text() == "0.0%"
                l("#knob").click(position={"x":46, "y":8})
                assert l("#year").input_value() == "2003"
                l("#audience").click()
                assert l("#comparison button").count() == 15
                l("#group").select_option("m65")
                l("#presets button").nth(1).click()
                assert page.url.endswith("#audience=teens&year=2007&format=contemporary")
                assert l("#value").inner_text() == "27.3%"
                assert "line 1592" in l("#source").inner_text()
                with page.expect_download() as download:
                    l("#export").click()
                assert len(download.value.path().read_text().splitlines()) == 1741
                l("#sound").click()
                assert l("#sound").get_attribute("aria-pressed") == "true"
                page.set_viewport_size({"width":390, "height":844})
                page.reload()
                l("#explorer").wait_for()
                page.evaluate("window.scrollTo(0,0)")
                assert l("#station").inner_text() == "Contemporary"
                assert l("#knob").bounding_box()["y"] < 844
                page.screenshot(path=screenshots / "dialback-mobile.png", full_page=True)
                l("#prev").click()
                assert l("#year").input_value() == "2006"
                l("#comparison button").first.click()
                assert l("#group").input_value() == l("#comparison button").first.get_attribute("data-key")
                l("#trend button").first.click()
                assert l("#year").input_value() == "1999"
                l("#play").click()
                for i in range(5):
                    l("#choices button").first.click()
                    assert l("#choices .winner").count() == 1
                    assert "22100099.csv" in l("#proof").inner_text()
                    assert l("#proof a").get_attribute("href").endswith("22100099-eng.zip")
                    if i < 4:
                        l("#advance").click()
                assert "Final score" in l("#answer").inner_text()
                l("#advance").click()
                assert "Round 1" in l("#round").text_content()
                l("#choices button").first.click()
                l("#inspect").click()
                assert l("#rank button").first.get_attribute("aria-pressed") == "true"
                page.goto(base + "#method")
                l("#method p").first.wait_for()
                l("#method a").first.click()
                expect(l("#value")).to_have_text("35.9%")
                for width in (320,375,768,830,1024,1280):
                    page.set_viewport_size({"width":width,"height":900})
                    l("#group").select_option("nl")
                    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), width
                l("#versus").click()
                l("#matchups button").first.click()
                pair = "#place=ab&year=2007&format=country&vs=ns"
                assert page.url == base + pair
                expect(l("#gap")).to_contain_text("Nova Scotia had the higher share by 0.9")
                expect(l("#spread-note")).to_contain_text("14.0 percentage points")
                assert l("#spread button").count() == 13
                l("#widest").click()
                expect(l("#gap")).to_contain_text("Nova Scotia had the higher share by 10.7")
                l("#closest").click()
                expect(l("#gap")).to_contain_text("Alberta had the higher share by 0.2")
                l("#duo-year").select_option("2007")
                l("#swap").click()
                assert l("#group").input_value() == "ns"
                l("#group").select_option("ab")
                assert l("#other").input_value() == "ns"
                l("#spread button[data-key=dance]").click()
                expect(l("#meters strong")).to_have_text(["0.0%", "0.0%"])
                expect(l("#challenge")).to_be_disabled()
                l("#duo-trend button").first.press("Enter")
                expect(l("#meters strong")).to_have_text(["—", "—"])
                expect(l("#challenge")).to_be_disabled()
                l("#duo-year").select_option("2007")
                l("#format").select_option("country")
                assert page.url == base + pair
                page.context.grant_permissions(["clipboard-read", "clipboard-write"])
                l("#challenge").click()
                expect(l("#challenge-result")).to_contain_text("Question copied")
                url = page.evaluate("navigator.clipboard.readText()")
                assert url == base + pair + "&challenge=1"
                page.goto(url)
                page.reload()
                expect(l("#choices button")).to_have_text(["Alberta", "Nova Scotia"])
                expect(l("#proof")).to_be_hidden()
                l("#choices button").last.press("Enter")
                expect(l("#answer")).to_contain_text("1/1")
                expect(l("#proof")).to_contain_text("line 1178")
                l("#inspect").click()
                assert page.url == base + pair
                expect(l("#pair-source")).to_contain_text("v28465556")
                for width in (1280,1024,850,768,390,320):
                    page.set_viewport_size({"width":width,"height":840})
                    for i in (0,2):
                        l("#matchups button").nth(i).click()
                        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), width
                l("#play").click()
                for i in range(5):
                    assert l("#choices button").count() == 2
                    l("#choices button").first.click()
                    expect(l("#proof")).to_contain_text("22100100.csv")
                    if i < 4:
                        l("#advance").click()
                l("#inspect").click()
                expect(l("#scope-note")).to_have_text("Canada only")
                l("#radioMode").click()
                expect(l("#stereo")).to_be_hidden()
                assert "vs=" not in page.url
                assert not errors, errors
                browser.close()
            print("Browser checks passed for tuning, national views, comparisons, quizzes, CSV, deep links and mobile.")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
