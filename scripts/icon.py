# Draws the icon and launch image: an envelope with a check, on green.
from playwright.sync_api import sync_playwright
E='<g transform="translate({x} {y}) scale({k})"><rect x="0" y="0" width="140" height="98" rx="12" fill="#fff"/><path d="m8 12 62 46 62-46" fill="none" stroke="#0f5c4a" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="132" cy="92" r="33" fill="#0f5c4a"/><circle cx="132" cy="92" r="26" fill="#f2b84b"/><path d="m120 92 9 9 16-18" fill="none" stroke="#14201d" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></g>'
def page(s,k,x,y): return f'<body style="margin:0"><svg width="{s}" height="{s}" viewBox="0 0 240 240"><rect width="240" height="240" fill="#0f5c4a"/>{E.format(x=x,y=y,k=k)}</svg>'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    def shot(h,s,o): g=b.new_page(viewport={"width":s,"height":s}); g.set_content(h); g.screenshot(path=o); g.close()
    for s in (180,512,1024): shot(page(s,1.12,33,58),s,f"web/icon-{s}.png")
    shot(page(2732,.24,102,107),2732,"splash.png"); b.close()
