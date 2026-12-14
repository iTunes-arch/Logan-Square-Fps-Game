"""Bake a local station reflection map with the running Vite dev app."""

from playwright.sync_api import sync_playwright
import base64, sys

with sync_playwright() as engine:
    browser = engine.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=["--no-sandbox", "--enable-unsafe-swiftshader"],
    )
    tab = browser.new_page()
    tab.on("pageerror", lambda e: print(e))
    tab.on(
        "console", lambda msg: print(msg.text[:1500]) if msg.type == "error" else None
    )

    def attach(route):
        r = route.fetch()
        route.fulfill(
            response=r,
            body=r.text() + """
  window.captureProbe=()=>{
    train.visible=false
    updateCrowd(cam)
    scene.children.filter(o=>o.isInstancedMesh && o.material.isMeshLambertMaterial).forEach(o=>o.visible=false)
    render.autoClear=true
    const cube=new T.WebGLCubeRenderTarget(256)
    const eye=new T.CubeCamera(.05,100,cube)
    if(location.search.includes("upper"))eye.position.set(.33,5.62,13.52)
    else eye.position.set(.3,1.64,-7.7)
    eye.updateMatrixWorld()
    // Static geometry is captured for all six directions, including
    // the full ceiling and the far platform, without the approaching train.
    for(const lens of eye.children){
      updateKit(lens,1080,0)
      render.setRenderTarget(cube,eye.children.indexOf(lens))
      render.render(scene,lens)
    }
    const proj=new T.ShaderMaterial({
      uniforms:{env:{value:cube.texture}},
      vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`varying vec2 st; uniform samplerCube env;
       void main(){vec2 a=(st-.5)*vec2(6.283185,3.1415926);
        gl_FragColor=textureCube(env,vec3(cos(a.y)*cos(a.x),sin(a.y),cos(a.y)*sin(a.x)));
        #include <colorspace_fragment>
       }`
    })
    render.setRenderTarget(null)
    render.setSize(1024,512,false)
    render.render(new T.Mesh(new T.PlaneGeometry(2,2),proj),cam)
    return canvas.toDataURL("image/webp",.94)
  }""",
        )

    tab.route("**/src/main.ts*", attach)
    tab.add_init_script("window.requestAnimationFrame=()=>0")
    tab.goto(
        sys.argv[1].rstrip("/")
        + "/Logan-Square-Fps-Game/"
        + ("?upper" if "hall" in sys.argv[2] else "")
    )
    tab.wait_for_function("!!window.captureProbe", polling=100, timeout=60000)
    tab.wait_for_timeout(1900)
    data = tab.evaluate("captureProbe()")
    open(sys.argv[2], "wb").write(base64.b64decode(data.split(",")[1]))
    browser.close()
