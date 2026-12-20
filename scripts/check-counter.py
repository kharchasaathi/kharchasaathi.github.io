"""Local UI checks with a synthetic shop. No network, credentials or real writes."""
from pathlib import Path
import os
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

widths = [390, 1366, 360, 412, 768]
home = 'https://shop.test/'
dashboard = home + 'tools/business-dashboard.html'
sdk = """
(()=>{
const user={uid:'sample',email:'owner@example.test',emailVerified:true,getIdTokenResult:async()=>({claims:{}})};
const data={
  sample:{plan:'free_trial',trialEndsAt:Date.now()+86400000},
  businessProfile:{onboardingCompleted:true,businessName:'Corner Shop',
    enabledModules:['stock','sales','expenses','wanting','service','types','collection','profitWithdraw']},
  preferences:{language:'en'},
  types:{value:[{id:'first',name:'Accessories',subcategories:[]}]},
  stock:{value:[{id:'demo',productId:'P1',batch:'B01',type:'Accessories',name:'USB-C charging cable',
    subcategory:'Cables',date:'2026-12-19',qty:10,cost:100,sold:2,limit:3}]},
  sales:{value:[{id:'sale',date:'2026-12-19',time:'11:30',type:'Accessories',subcategory:'Cables',
    product:'USB-C charging cable',qty:2,price:180,total:360,profit:160,status:'Paid',paymentMode:'UPI'}]}
};
const ref=(key='')=>({
  id:key,collection:ref,doc:ref,orderBy(){return this},where(){return this},limit(){return this},
  get:async()=>({exists:key in data,data:()=>data[key],empty:true,docs:[],forEach(){}}),
  set:async()=>{},update:async()=>{},onSnapshot(){return ()=>{}}
});
const session={currentUser:location.pathname.startsWith("/tools")?user:(location.pathname==="/verify-email.html"?{...user,emailVerified:false}:null),onAuthStateChanged(fn){setTimeout(()=>fn(this.currentUser),240);return ()=>{}}};
window.firebase={apps:[{}],auth:()=>session,firestore:ref,app:()=>({functions:()=>({httpsCallable:()=>()=>{throw Error("No dispatch")}})})};
})();
"""
def intercept(route):
    url = urlsplit(route.request.url)
    if url.netloc == 'www.gstatic.com' and url.path.endswith('firebase-app-compat.js'):
        return route.fulfill(body=sdk, content_type='text/javascript')
    name = url.path.lstrip('/') or 'index.html'
    if url.netloc == 'shop.test' and '..' not in name and name.startswith(('icons/', 'css/', 'js/', 'fonts/', 'tools/', 'index.html', 'admin.html', 'signup.html', 'reset-password.html', 'verify-email.html','login.html','favicon')):
        return route.fulfill(path=name)
    return route.abort()

def capture(page, name):
    directory = os.environ.get('KS_TEST_OUTPUT')
    if directory and page.viewport_size['width'] in (390,1366):
        page.evaluate('document.fonts.ready.then(()=>true)')
        target = Path(directory) / f"{name}-{page.viewport_size['width']}.jpg"
        page.screenshot(path=target, quality=86, animations='disabled')

overflow=[]
def fits(page, name):
    capture(page, name)
    if page.evaluate('document.documentElement.scrollWidth>innerWidth'):
        bad = page.evaluate("""[...document.body.querySelectorAll("*")].filter(el=>
            el.getBoundingClientRect().right>innerWidth && !el.closest(".ribbon"))
            .slice(0,8).map(el=>[el.tagName,el.id,el.className,Math.round(el.getBoundingClientRect().right)])""")
        overflow.append((name,page.viewport_size['width']))
        print('Overflow',overflow[-1],bad,flush=True)

def touch_navigation(browser):
    """Exercise real touch input, including swiping without opening a detail page."""
    directory = os.environ.get('KS_TEST_OUTPUT')
    size = {'width':390, 'height':820}
    recording = {'record_video_dir':directory,'record_video_size':size} if directory else {}
    context = browser.new_context(viewport=size, is_mobile=True, has_touch=True,
                                  service_workers='block', **recording)
    page = context.new_page()
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda e:errors.append(str(e)))
    page.route('**/*',intercept)
    page.goto(home)
    expect(page.locator('#toolName')).to_have_text('Sales')
    session = context.new_cdp_session(page)
    def frame():
        # Make the optional motion review legible. All test synchronization uses locators.
        if directory:
            page.wait_for_timeout(1300)
    frame()
    rect = page.locator('#shelf').bounding_box()
    for i in range(12):
        session.send('Input.dispatchTouchEvent',{
            'type':'touchStart' if i==0 else 'touchMove',
            'touchPoints':[{'x':300-i*18,'y':rect['y']+rect['height']/2}]})
    session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    expect(page.locator('#toolName')).to_have_text('Khata Book')
    expect(page.locator('#toolDetails')).to_be_hidden()
    frame()
    page.tap('.tool-object.picked')
    expect(page.locator('#toolDetails')).to_be_visible()
    frame()
    page.tap('#nextTool')
    expect(page.locator('#toolName')).to_have_text('Daily Ledger')
    frame()
    page.tap('#backTools')
    frame()
    page.goto(dashboard)
    expect(page.locator('#shopLabel')).to_have_text('Corner Shop')
    frame()
    for name in ('stock','sales','creditBook','more'):
        page.tap(f'[data-ks-bottom="{name}"]')
        if name=='more':
            expect(page.locator('#ksMoreSheet')).to_be_visible()
        else:
            expect(page.locator('.section.active')).to_have_id(name)
        frame()
    page.tap('[data-module="expenses"]')
    expect(page.locator('.section.active')).to_have_id('expenses')
    expect(page.locator('#ksMoreSheet')).to_be_hidden()
    frame()
    page.tap('[data-ks-bottom="financialOverview"]')
    page.tap('.desk-actions a[href="/tools/daily-ledger.html"]')
    expect(page.locator('#ldOpening')).to_be_visible()
    frame()
    assert not errors,errors
    context.close()

if __name__=='__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROME_BIN'))
        page=browser.new_page(reduced_motion='reduce',service_workers='block')
        page.set_default_timeout(3500)
        page.route('**/*',intercept)
        errors=[]
        page.on('pageerror',lambda e:(errors.append(str(e)),print("Page error",e,flush=True)))
        page.goto(home)
        assert page.locator('.tool-object').count()==7
        expect(page.locator('#businessTool')).to_have_attribute('href','/login.html')
        assert page.evaluate('Array.from(document.querySelectorAll(".tool-object img")).every(el=>el.naturalWidth>0)')
        for width in widths:
            page.set_viewport_size({'width':width,'height':800})
            fits(page, 'home')
            expect(page.locator('#toolName')).to_have_text('Sales')
            page.click('#nextTool')
            page.click('#inspectTool')
            expect(page.locator('#toolDetails')).to_be_visible()
            fits(page, 'details')
            page.keyboard.press('Escape')
            expect(page.locator('#toolDetails')).to_be_hidden()
            page.click('#previousTool')
            expect(page.locator('#toolName')).to_have_text('Sales')
        # The real transitions should also work with hover and keyboard navigation.
        page.set_viewport_size({'width':1366,'height':800})
        page.emulate_media(reduced_motion="no-preference")
        page.hover('.tool-object[aria-label="Stock"]')
        expect(page.locator('#toolName')).to_have_text('Stock')
        page.click('.tool-object[aria-label="Stock"]')
        expect(page.locator('#toolDetails')).to_be_visible()
        page.keyboard.press('ArrowRight')
        expect(page.locator('#toolName')).to_have_text('Sales')
        page.click('#backTools')
        expect(page.locator('#inspectTool')).to_be_visible()
        page.emulate_media(reduced_motion="reduce")
        for name in ['login','signup','reset-password','verify-email','admin','tools/daily-ledger']:
            page.goto(home+name+'.html')
            if name=='signup':
                expect(page.locator('#emailOtpPanel')).to_be_visible()
                expect(page.locator('#verifyEmailOtpBtn')).to_have_css('background-color','rgb(235, 239, 237)')
                expect(page.locator('#phonePanel')).to_be_hidden()
                option=page.locator('[name="verificationChannel"][value="whatsapp"]')
                if option.is_enabled() and option.is_visible():
                    option.check()
                    expect(page.locator('#phonePanel')).to_be_visible()
                    expect(page.locator('#emailOtpPanel')).to_be_hidden()
                    page.locator('[name="verificationChannel"][value="email"]').check()
                    expect(page.locator('#emailOtpPanel')).to_be_visible()
            for width in widths:
                page.set_viewport_size({'width':width,'height':800})
                fits(page, name.split('/')[-1])
        page.goto(dashboard)
        page.wait_for_function('window.ksBusinessProfile?.onboardingCompleted')
        for width in widths:
            page.set_viewport_size({'width':width,'height':800})
            if width>900:
                expect(page.locator('nav.tabs')).to_have_css('background-color','rgb(21, 32, 29)')
                expect(page.locator('[data-tab="stock"]')).to_be_visible()
            for name in ['financialOverview','stock','sales','creditBook','types','wanting','service','expenses','collection','profitWithdraw','reset']:
                page.evaluate('name=>ksNavigateModule(name)', name)
                expect(page.locator('.section.active')).to_have_id(name)
                fits(page, name)
        page.set_viewport_size({'width':390,'height':820})
        page.click('[data-ks-bottom="more"]')
        expect(page.locator('#ksMoreSheet')).to_be_visible()
        capture(page, 'menu')
        page.keyboard.press('Escape')
        expect(page.locator('#ksMoreSheet')).to_be_hidden()
        page.click('[data-ks-bottom="sales"]')
        page.fill('#saleDate','')
        page.evaluate('renderSales()')
        expect(page.locator('#salesTotal')).to_have_text('360.00')
        expect(page.locator('#pendingCreditTotal')).to_be_visible()
        page.click('[data-ks-bottom="stock"]')
        page.click('[data-stock-toggle]')
        expect(page.locator('[data-stock-details]')).to_be_visible()
        page.goto(dashboard+'?tool=creditBook')
        page.wait_for_function('window.ksBusinessProfile?.onboardingCompleted')
        expect(page.locator('.section.active')).to_have_id('creditBook')
        page.goto(dashboard+'?tool=reset')
        page.wait_for_function('window.ksBusinessProfile?.onboardingCompleted')
        expect(page.locator('.section.active')).to_have_id('financialOverview')
        assert not errors,errors
        assert not overflow,overflow
        touch_navigation(browser)
        browser.close()
    print('Shop UI passed at five widths with synthetic data.')
