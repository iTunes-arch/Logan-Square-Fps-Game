"""Run against npm run dev. Pipe stdout to the station light baker."""

import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=["--no-sandbox", "--enable-unsafe-swiftshader"],
    )
    tab = browser.new_page()
    tab.on("pageerror", lambda m: print(m, file=sys.stderr))
    tab.add_init_script("window.requestAnimationFrame=()=>0")
    tab.goto(sys.argv[1].rstrip("/") + "/Logan-Square-Fps-Game/?bakeStation")
    tab.wait_for_function("!!window.bakeData", timeout=65000, polling=100)
    print("Used rows", tab.evaluate("window.rows"), file=sys.stderr)
    print(tab.evaluate("window.bakeData"))
    browser.close()
