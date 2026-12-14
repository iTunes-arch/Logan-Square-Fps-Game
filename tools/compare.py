"""Capture gameplay or collect synchronous WebGL timings on localhost.
Start the V7 dev server on 5199 or a separate V6 checkout on 5296.
Run python tools/compare.py 7 all for the gallery or use perf for timings.
The dev server is instrumented in this browser only.
"""

from playwright.sync_api import sync_playwright
import sys, statistics, json

v = sys.argv[1]
mode = sys.argv[2]
if v not in ("6", "7"):
    raise ValueError("Expected version 6 or 7")
with sync_playwright() as p:
    b = p.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=[
            "--no-sandbox",
            "--enable-unsafe-swiftshader",
            "--disable-background-timer-throttling",
        ],
    )
    t = b.new_page(viewport={"width": 1366, "height": 768})
    t.on("pageerror", lambda msg: print("error", msg))
    t.on("response", lambda r: print(r.status, r.url) if r.status >= 400 else None)
    t.on("console", lambda m: print(m.text[:1700]) if m.type == "error" else None)

    def attach(route):
        r = route.fetch()
        route.fulfill(
            response=r, body=r.text() + """\nwindow.testGame=code=>eval(code);"""
        )

    t.route("**/src/main.ts*", attach)
    t.add_init_script("window.requestAnimationFrame=()=>0")
    t.goto(
        "http://localhost:"
        + ("5296" if v == "6" else "5199")
        + "/Logan-Square-Fps-Game/"
    )
    t.wait_for_function(
        "!!window.testGame && !document.querySelector('#start').disabled",
        timeout=90000,
        polling=100,
    )

    def run(code):
        return t.evaluate("testGame(" + repr(code) + ")")

    run(
        'input("quality").value="'
        + ("576" if mode == "perf" else "1080")
        + '";input("adaptive").checked=false;sound=false;window.requestAnimationFrame=()=>0;void 0'
    )
    t.wait_for_timeout(1200)
    t.evaluate("document.querySelector('#start').click()")
    run(
        "reset();for(let i=0;i<115;i++)play(.05);player.set(0,1.55,3.1);yaw=0;pitch=-.155;void 0"
    )
    if mode == "perf":
        print(
            run(
                'let gl=render.getContext();gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL)'
            )
        )
        res = run("""let gl=render.getContext(), pixel=new Uint8Array(4), out=[];
  for(let j=0;j<42;j++){
    let start=performance.now();tick(last+1000/60);
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    out.push([performance.now()-start,render.info.render.calls,render.info.render.triangles,canvas.height])
  }out""")
        json.dump(res, open("perf" + v + ".json", "w"))
        print(
            "576p (warm 12, n=30) [median,p95,max]",
            [
                [
                    round(statistics.median(r), 2),
                    round(sorted(r)[28], 2),
                    round(max(r), 2),
                ]
                for r in zip(*res[12:])
            ],
        )
    else:

        def snap(name, code):
            if mode != "all" and name not in mode.split(","):
                return
            run(code + ";void 0")
            print(
                name,
                run(
                    'input("metrics").checked=false;el("stats").hidden=true;frames=0;tick(last+54);[phase,round,hp,mode,render.info.render.calls,render.info.render.triangles,canvas.height]'
                ),
                flush=True,
            )
            t.screenshot(path=name + v + ".jpg", quality=93)

        snap("platform", "")
        snap("reference", "player.set(.34,0,-12.8);yaw=Math.PI;pitch=.102")
        snap("car", "player.set(1.21,0,-1.02);yaw=-.49;pitch=.023")
        snap("gates", "player.set(.705,4,13.5);yaw=Math.PI;pitch=-.123")
        snap("hall", "player.set(0,4,9);yaw=Math.PI;pitch=.035")
        snap("people", "player.set(.2,4,16.14);yaw=Math.PI;pitch=-.1")
        snap("exit", "reset();player.set(0,0,-3.8);yaw=Math.PI;pitch=.24")
        snap("stairs", "player.set(-.97,.45,.9);yaw=2.59;pitch=.265")
        snap(
            "close",
            "reset();for(let i=0;i<159;i++)play(.05);let m=pool[0].g;player.set(m.position.x-.69,0,m.position.z+1.63);yaw=-.36;pitch=-.113",
        )
    b.close()
