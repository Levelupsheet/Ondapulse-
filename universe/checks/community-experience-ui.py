"""Local, browser-driven fixture checks. Never contacts production APIs."""
import os, mimetypes
from pathlib import Path
from playwright.sync_api import sync_playwright
BASE="http://preview.invalid"
PREVIEW=Path(os.environ["COMMUNITY_PREVIEW_DIR"]).resolve()
CID="00000000-0000-4000-8000-000000000001"
CAMPAIGN=dict(id=CID,prizeCents=2500,target=50,participants=3,entries=0,validEntries=3,accepting=True,canReturn=False,fingerprint="a"*64,startsAt="2026-12-01T00:00:00Z",reviewAt="2026-12-15T00:00:00Z",deadline="2027-03-01T00:00:00Z",rulesText="TEST FIXTURE ONLY. Free entry.",prize=dict(title="Cash prize",description="Test fixture"))
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None,args=["--no-sandbox","--disable-dev-shm-usage"])
    for width,height in [(390,844),(1440,1000)]:
        page=browser.new_page(viewport={"width":width,"height":height},reduced_motion="reduce")
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        cfg=dict(available=True,signedIn=False,campaign=None,waitlist=0,history=[],wins=[],notices=[],myEntries=[])
        def route(r):
            url=r.request.url
            if "/count" in url: data={"registeredMembers":2}
            elif "/directory" in url: data={"participants":3,"visible":0,"items":[]}
            elif "/giveaway" in url: data=cfg
            elif "/rewards" in url: data=dict(balance=713,earned=713,ownedShipCount=1,ownedShips=[],respinEnabled=True,banks=[],bankCost=3000,alphaCost=30)
            else: return r.abort()
            r.fulfill(json=data,headers={"Access-Control-Allow-Origin":BASE,"Access-Control-Allow-Credentials":"true"})
        page.route("https://onda.sheethole.net/**",route)
        def static(r):
            target=PREVIEW/r.request.url.split("preview.invalid/",1)[1].split("?",1)[0]
            if target.is_file() and target.resolve().is_relative_to(PREVIEW):
                r.fulfill(body=target.read_bytes(),content_type=mimetypes.guess_type(target)[0] or "application/octet-stream")
            else:r.abort()
        page.route(BASE+"/**",static)
        page.goto(BASE+"/sweepstakes.html")
        page.wait_for_function("document.querySelector('#giveaway-status').textContent.includes('next')")
        assert page.locator("#entry-form").is_hidden()
        assert page.locator("#rules").is_hidden()
        page.locator('[data-dialog="rules"]').click()
        assert page.locator("#rules").is_visible()
        page.locator('#rules button[aria-label="Close"]').click()
        assert page.locator("#rules").is_hidden()
        assert page.locator("#directory").is_hidden()
        page.locator('[data-dialog="directory"]').click()
        assert page.locator("#directory").is_visible()
        page.locator('#directory button[aria-label="Close"]').click()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if os.environ.get("COMMUNITY_SCREENSHOT_DIR"):
            page.screenshot(path=str(Path(os.environ["COMMUNITY_SCREENSHOT_DIR"])/f"giveaway-paused-{width}.png"),full_page=True)
        cfg.update(signedIn=True,campaign=dict(CAMPAIGN),verifiedEmail="test@example.invalid")
        page.reload();page.locator("#entry-form").wait_for(state="visible");assert page.locator("#registration-fields").is_visible()
        assert page.locator("#entry-state option").count()==51
        page.locator("#entry-state").select_option("CA")
        assert page.locator("#entry-form button[type=submit]").is_disabled()
        page.locator("#entry-state").select_option("VA")
        assert page.locator("#entry-form button[type=submit]").is_enabled()
        cfg["campaign"]["canReturn"]=True
        page.reload();page.locator("#returning-entry").wait_for(state="visible");assert page.locator("#registration-fields").is_hidden()
        page.locator("#edit-registration").click();assert page.locator("#registration-fields").is_visible()
        cfg.update(campaign=None,wins=[dict(campaignId=CID,prizeTitle="Test prize",prizeCents=2500,claimStatus="pending",claimDeadline="2027-03-15T00:00:00Z",drawnAt="2027-03-01T00:00:00Z",support="fixture@example.invalid",shippingRequired=True)])
        page.reload();page.locator("#winner-dialog").wait_for(state="visible");assert page.locator("#shipping-fields").is_visible();assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if os.environ.get("COMMUNITY_SCREENSHOT_DIR"):
            page.screenshot(path=str(Path(os.environ["COMMUNITY_SCREENSHOT_DIR"])/f"giveaway-winner-fixture-{width}.png"))
        page.goto(BASE+"/rewards.html")
        page.wait_for_function("document.querySelector('#wallet-balance').textContent.includes('713')")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert page.locator(".reward-shop article").count()==4
        assert page.locator("#receipt").is_hidden()
        if width==390:
            assert page.evaluate("document.documentElement.scrollHeight < 1250")
        if os.environ.get("COMMUNITY_SCREENSHOT_DIR"):
            page.screenshot(path=str(Path(os.environ["COMMUNITY_SCREENSHOT_DIR"])/f"rewards-{width}.png"),full_page=True)
        assert not errors,errors
        page.goto(BASE+"/index.html")
        assert page.locator("header .community-link").count()==0
        assert page.locator("#entrance .community-stat").count()==0
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.close()
    browser.close()
print("PASS: 390px and 1440px paused, initial registration, returning entry, physical winner dialog; no horizontal overflow or JS errors (mock API)")
