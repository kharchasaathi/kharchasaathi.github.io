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
const fixture=new URLSearchParams(location.search).get("testShop");
if(fixture==="new"){
  Object.assign(data.sample,{businessSetupRequired:true,currencySetupVersion:1});
  delete data.businessProfile;
  delete data.stock;
  delete data.sales;
}else if(fixture){
  data.businessProfile.currency=fixture;
  data.stock.value[0].currency=fixture;
  data.sales.value[0].currency=fixture;
}
// Keep the independent entitlement separate from the legacy profile.
window.fixtureBooks=data;
data.reviewedAccess={kind:'legacyTrial',end:data.sample.trialEndsAt};
const ref=(key='')=>({
  runTransaction:async fn=>{
    const writes=[];
    const result=await fn({get:ref=>ref.get(),set:(ref,value,options)=>writes.push([ref.id,structuredClone(value),options])});
    if(window.rejectShopWrite && writes.length)throw Error("Synthetic failed commit");
    for(const [id,value,options] of writes){
      data[id]=options?.merge?{...data[id],...value}:value;
      if(id==="businessProfile")window.savedProfile=value;
    }
    return result;
  },
  id:key,collection:ref,doc:id=>ref(key==='_customerAccess' && id==='sample'?'reviewedAccess':id),orderBy(){return this},where(){return this},limit(){return this},
  get:async()=>({exists:key in data,data:()=>structuredClone(data[key]),empty:true,docs:[],forEach(){}}),
  set:async value=>{if(key==='preferences'){data.preferences={...data.preferences,...value};window.mockLanguage=value.language;}},
  update:async()=>{},onSnapshot(){return ()=>{}}
});
ref.FieldValue={serverTimestamp:()=>({seconds:Math.floor(Date.now()/1000)})};
const session={currentUser:location.pathname.startsWith("/tools")?user:(location.pathname==="/verify-email.html"?{...user,emailVerified:false}:null),onAuthStateChanged(fn){setTimeout(()=>fn(this.currentUser),240);return ()=>{}}};
window.firebase={apps:[{}],auth:()=>session,firestore:ref,app:()=>({functions:()=>({httpsCallable:()=>()=>{throw Error("No dispatch")}})})};
})();
"""
def intercept(route):
    url = urlsplit(route.request.url)
    if url.netloc == 'www.gstatic.com' and url.path.endswith('firebase-app-compat.js'):
        return route.fulfill(body=sdk, content_type='text/javascript')
    name = url.path.lstrip('/') or 'index.html'
    if url.netloc == 'shop.test' and '..' not in name and name.startswith(('icons/', 'css/', 'js/', 'fonts/', 'tools/', 'index.html', 'admin.html', 'signup.html', 'reset-password.html', 'verify-email.html','login.html','favicon','manifest.json','android-chrome-','apple-touch-icon.png')):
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

def check_guide(page):
    """Run against the same intercepted shop. No remote data or authentication."""
    page.set_viewport_size({'width':360,'height':780})
    page.goto(home)
    codes = ('en','te','hi','ta','es','fr','kn','ml','mr','bn','pt','id',
             'gu','pa','or','as','ne','ur','ar','de','it','tr','ms','vi',
             'doi','kok','mai','sa','brx','ks','sd','mni','sat')
    option = '#ksHomeLanguage'
    expect(page.locator(option+' option')).to_have_count(len(codes))
    names = page.locator(option+' option').all_text_contents()
    assert names[:2] == ['English - English','తెలుగు - Telugu']
    assert len(set(names)) == len(codes) and all(' - ' in n for n in names)
    assert page.evaluate("performance.getEntriesByType('resource').every(e=>!e.name.includes('/js/locales/'))")
    page.route('**/js/locales/id.json',lambda route:route.abort())
    page.select_option(option,'id')
    expect(page.locator('body > .ks-language-error')).to_be_visible()
    expect(page.locator(option)).to_have_value('en')
    expect(page.locator('#toolName')).to_have_text('Sales')
    page.unroute('**/js/locales/id.json')
    page.click('#ksGuideOpen')
    page.select_option('#ksGuideLanguage','id')
    expect(page.locator('#ksGuideTitle')).to_have_text('Panduan')
    expect(page.locator(option)).to_have_value('en')
    page.keyboard.press('Escape')
    sales = ('Sales','అమ్మకాలు','बिक्री','விற்பனை','Ventas','Ventes','ಮಾರಾಟ','വിൽപ്പന','विक्री','বিক্রি','Vendas','Penjualan',
             'વેચાણ','ਵਿਕਰੀ','ବିକ୍ରି','বিক্ৰী','बिक्री','فروخت','المبيعات','Verkäufe','Vendite','Satışlar','Jualan','Bán hàng',
             'बिक्री','विक्री','बिक्री','विक्रयः','फाननाय','کِنُن','وڪرو','য়োনবা','ᱟᱠᱷᱨᱤᱧ')
    assert len(sales)==len(codes)
    for code, sale in zip(codes, sales):
        page.select_option(option, code)
        expect(page.locator('#toolName')).to_have_text(sale)
        expect(page.locator('html')).to_have_attribute('lang',code)
        expect(page.locator('html')).to_have_attribute('dir','rtl' if code in ('ur','ar','ks','sd') else 'ltr')
        expect(page.locator('#languageCode')).to_have_text(names[codes.index(code)])
        fits(page,'home-'+code)
    page.select_option(option,'te')
    expect(page.locator('#businessTool')).to_have_attribute('href','/login.html?lang=te')
    page.set_viewport_size({'width':390,'height':820})
    # A translated string in the DOM can still be blank on a device
    # without Indic fonts. Check the selected face in both weights.
    assert page.evaluate("""async () => {
      await document.fonts.ready;
      const title = document.querySelector('#toolName');
      const family = getComputedStyle(title).fontFamily;
      if (!family.includes('Noto Sans Telugu')) return false;
      for (const weight of [400,700]) {
        const faces = await document.fonts.load(weight+' 24px "Noto Sans Telugu"',title.textContent);
        if (!faces.some(f=>f.status==='loaded' && f.weight===String(weight))) return false;
      }
      return true;
    }""")
    fits(page,'home-te')
    page.set_viewport_size({'width':360,'height':780})
    page.click('#ksGuideOpen')
    guide = page.locator('#ksGuide')
    expect(guide).to_be_visible()
    assert page.locator('#ksGuideLanguage option').all_text_contents() == names
    expect(page.locator('#ksGuideTopic')).to_have_value('start')
    for code in codes:
        page.select_option('#ksGuideLanguage',code)
        expect(guide).to_have_attribute('lang',code)
        expect(guide).to_have_attribute('dir','rtl' if code in ('ur','ar','ks','sd') else 'ltr')
        if code in ('ar','ur','ks','sd'):
            page.select_option('#ksGuideTopic','start')
            guide.locator('.guide-next').focus()
            page.keyboard.press('ArrowLeft')
            expect(page.locator('#ksGuideTopic')).to_have_value('profile')
            page.keyboard.press('ArrowRight')
            expect(page.locator('#ksGuideTopic')).to_have_value('start')
            expect(page.locator('html')).to_have_attribute('dir','ltr')
        expect(guide.locator('#ksGuideTopic option')).to_have_count(16)
        assert guide.evaluate('''d=>{
          const picker=d.querySelector('#ksGuideTopic');
          return Array.from(picker.options).every(o=>{
            picker.value=o.value;
            picker.dispatchEvent(new Event('change'));
            const parts=[...d.querySelectorAll('h3,p,li')].map(el=>el.textContent);
            return parts.length===5 && parts.every(v=>v.trim()) && parts[0]===o.textContent
              && d.scrollWidth<=d.clientWidth && d.querySelector('.guide-paper').scrollWidth<=d.clientWidth;
          });
        }'''),code
        page.select_option('#ksGuideTopic','creditBook')
        expect(guide.locator('li')).to_have_count(3)
        expect(guide.locator('li').last).not_to_contain_text('₹')
        expect(guide.locator('li').last).not_to_contain_text('{money')
        for amount in ('500','200','300'):
            expect(guide.locator('li').last).to_contain_text(amount)
        assert guide.evaluate("d=>d.scrollWidth<=d.clientWidth && d.querySelector('.guide-paper').scrollWidth<=d.clientWidth")
    expect(page.locator(option)).to_have_value('te')
    page.click('#ksGuide .guide-next')
    expect(page.locator('#ksGuideTopic')).to_have_value('wanting')
    page.click('#ksGuide .guide-back')
    page.keyboard.press('Escape')
    expect(guide).to_be_hidden()
    expect(page.locator('#ksGuideOpen')).to_be_focused()
    page.click('#businessTool')
    expect(page.locator('#ksLoginLanguage')).to_have_value('te')
    assert page.locator('#ksLoginLanguage option').all_text_contents() == names
    expect(page.locator('#loginForm input[type=password]')).to_have_value('')

    page.goto(home+'?lang=kn')
    expect(page.locator('#toolName')).to_have_text('ಮಾರಾಟ')
    expect(page.locator('#businessTool')).to_have_attribute('href','/login.html?lang=kn')
    page.click('#businessTool')
    expect(page.locator('html')).to_have_attribute('lang','kn')
    expect(page.locator('#ksLoginLanguage')).to_have_value('kn')
    for path in ('reset-password.html','verify-email.html','admin.html'):
        page.goto(home+path)
        expect(page.locator('#ksAuthLanguage option')).to_have_count(len(names))
        assert page.locator('#ksAuthLanguage option').all_text_contents() == names
        fits(page,path)
    page.goto(home+'signup.html?lang=te')
    expect(page.locator('#ksSignupLanguage')).to_have_value('te')
    assert page.locator('#ksSignupLanguage option').all_text_contents() == names
    page.click('#signupBtn')
    expect(page.locator('#msg')).to_have_text('సరైన ఈమెయిల్ ఇవ్వండి.')
    page.goto(dashboard)
    page.wait_for_function('window.ksBusinessProfile?.onboardingCompleted')
    page.click('#topbarToggle')
    page.select_option('#ksDashboardLanguage','te')
    assert page.locator('#ksDashboardLanguage option').all_text_contents() == names
    page.click('#topbarToggle')
    expect(page.locator('#ksGuideOpen')).to_have_text('ఎలా వాడాలి?')
    assert page.evaluate('window.mockLanguage')=='te'
    page.evaluate("""() => {
        document.querySelector('#shopLabel').textContent='Sales';
        document.querySelector('#cbSearch').value='Cash';
        const test=document.createElement('div');
        test.id='nameCollision';
        test.innerHTML='<span>Stock</span><button class="cb-customer-row">Sales</button><p>Customer</p>';
        document.body.append(test);
    }""")
    expect(page.locator('#shopLabel')).to_have_text('Sales')
    for tab in ('financialOverview','stock','sales','creditBook','types','wanting','service','expenses','collection','profitWithdraw','reset'):
        page.evaluate('id=>ksNavigateModule(id)',tab)
        page.click('#ksGuideOpen')
        expect(page.locator('#ksGuideTopic')).to_have_value(tab)
        expect(page.locator('#ksGuideLanguage')).to_have_value('te')
        if tab=='creditBook':
            expect(guide.locator('h3')).to_have_text('కస్టమర్ ఖాతా')
            page.set_viewport_size({'width':390,'height':820})
            capture(page,'te-guide')
            page.set_viewport_size({'width':360,'height':780})
        page.click('#ksGuide .guide-close')
        expect(page.locator('.section.active')).to_have_id(tab)
        fits(page,'te-'+tab)
    page.evaluate("ksNavigateModule('stock')")
    expect(page.locator('#stockTable .stock-summary-row')).to_contain_text('అప్పుగా అమ్మండి')
    expect(page.locator('#stockTable .stock-summary-row')).to_contain_text('USB-C charging cable')
    page.evaluate("ksNavigateModule('sales')")
    page.fill('#saleDate','')
    page.evaluate('renderSales()')
    expect(page.locator('#salesTotal')).to_have_text('360.00')
    expect(page.locator('#salesTable tfoot')).to_contain_text('రావాల్సిన బాకీ')
    expect(page.locator('#reset .reset-foot strong')).to_have_text('RESET')
    expect(page.locator('#svcWorkType option[value=repair]')).to_have_attribute('label','మొబైల్ లేదా పరికరం రిపేర్')
    expect(page.locator('#svcWorkType option[value=repair]')).to_have_text('Mobile / Device Repair')
    expect(page.locator('#svcWorkType')).to_have_value('repair')
    for code in (*codes[2:],'en'):
        page.evaluate('code=>KSLanguage.set(code)',code)
        expect(page.locator('html')).to_have_attribute('lang',code)
        assert page.evaluate('window.mockLanguage')==code
        if code in codes[6:]:
            fits(page,code+'-sales')
            if code in ('ar','ur','ks','sd'):
                assert page.locator('#ubOpening').evaluate('''el=>{
                    if (getComputedStyle(el).direction !== 'ltr') return false;
                    const sample = el.cloneNode(false);
                    sample.removeAttribute('id');
                    sample.style.cssText = 'position:fixed;top:0;left:0;width:max-content;visibility:hidden';
                    document.body.append(sample);
                    try {
                        return ['−₹210.50', '+₹210.50', '-₹210.50'].every(value=>{
                            sample.textContent=value;
                            const range=document.createRange();
                            let last=-Infinity;
                            for(let i=0;i<value.length;i++){
                                range.setStart(sample.firstChild,i);
                                range.setEnd(sample.firstChild,i+1);
                                const x=range.getBoundingClientRect().left;
                                if(x<=last)return false;
                                last=x;
                            }
                            return true;
                        });
                    } finally { sample.remove(); }
                }'''),code
                page.click('#ksGuideOpen')
                expect(guide).to_have_attribute('dir','rtl')
                page.select_option('#ksGuideLanguage','en')
                expect(guide).to_have_attribute('dir','ltr')
                expect(page.locator('html')).to_have_attribute('dir','rtl')
                page.keyboard.press('Escape')
                assert page.evaluate('window.mockLanguage')==code
        expect(page.locator('#salesTotal')).to_have_text('360.00')
        expect(page.locator('#reset .reset-foot strong')).to_have_text('RESET')
        expect(page.locator('#cbSearch')).to_have_value('Cash')
        expect(page.locator('#nameCollision')).to_have_text('StockSalesCustomer')
    expect(page.locator('#salesTable tfoot')).to_contain_text('Pending Credit (All Dates)')
    page.evaluate("KSLanguage.set('te')")
    page.evaluate("ksNavigateModule('creditBook')")
    page.click('#cbAddCustomer')
    expect(page.locator('#cbCustomerForm h3')).to_have_text('కస్టమర్ జోడించండి')
    page.click('#cbCustomerForm .cb-icon-close')
    page.click('#topbarToggle')
    page.click('#dashboardTopbarContent [data-ks-open-profile]')
    expect(page.locator('#ksSetupStep h2')).to_have_text('మీ షాపు వివరాలు చెప్పండి')
    expect(page.locator('#ksCurrency')).to_be_disabled()
    expect(page.locator('#ksCurrency')).to_have_value('INR')
    expect(page.locator('#ksCurrencyHint')).to_contain_text('మార్చలేరు')
    page.fill('#ksBusinessName','Sales')
    page.click('#ksSetupGuide')
    expect(page.locator('#ksGuideTopic')).to_have_value('profile')
    page.select_option('#ksGuideLanguage','fr')
    page.keyboard.press('Escape')
    expect(page.locator('#ksBusinessName')).to_have_value('Sales')
    assert page.evaluate('window.mockLanguage')=='te'
    page.goto(home+'tools/daily-ledger.html')
    page.select_option('#ksLedgerLanguage','te')
    assert page.locator('#ksLedgerLanguage option').all_text_contents() == names
    page.click('#ksGuideOpen')
    expect(page.locator('#ksGuideTopic')).to_have_value('ledger')
    expect(guide.locator('h3')).to_have_text('రోజు లెక్కలు')
    page.keyboard.press('Escape')
    print('33 languages, 528 guide topics, bidirectional navigation, retry, all dashboard tabs, independent guide, account links and data isolation passed.')


def check_tax(page):
    """Use only the local synthetic account. Capture bills without printing."""
    page.set_viewport_size({'width':360, 'height':800})
    page.goto(dashboard+'?tool=stock')
    page.wait_for_function('window.ksBusinessProfile?.onboardingCompleted && window.__cloudReady')
    expect(page.locator('#stock')).to_be_visible()
    button=page.locator('#gstToggleButton')
    expect(button).to_be_enabled()
    expect(page.locator('#gstConfigFields')).to_be_hidden()
    for state in ('true','false','true'):
        button.click()
        expect(button).to_have_attribute('aria-pressed',state)
    expect(page.locator('#gstSupplyType')).to_have_value('single')
    page.fill('#taxName','VAT')
    page.fill('#gstDefaultRate','8.875')
    page.locator('#gstDefaultRate').press('Tab')
    page.select_option('#gstPriceMode','exclusive')
    expect(page.locator('#taxExample')).to_contain_text('₹108.88')
    if os.environ.get('KS_TEST_OUTPUT'):
        page.locator('#gstSettingsPanel').screenshot(
            path=Path(os.environ['KS_TEST_OUTPUT'])/'tax-settings-360.jpg',quality=93,animations='disabled')
    page.locator('#taxDetails summary').click()
    page.fill('#gstin','GB-42/A')
    page.locator('#gstin').press('Tab')
    for code in ('en','te','ar','fr','sat','en'):
        page.evaluate('code=>KSLanguage.set(code,false)',code)
        expect(page.locator('#taxName')).to_have_value('VAT')
        expect(page.locator('#gstDefaultRate')).to_have_value('8.875')
        expect(page.locator('#gstin')).to_have_value('GB-42/A')
        assert 'GST' not in page.locator('#gstSettingsPanel').inner_text()
        fits(page,'tax-'+code)
        page.click('#ksTaxHelp')
        expect(page.locator('#ksGuideTopic')).to_have_value('tax')
        expect(page.locator('#ksGuideLanguage')).to_have_value(code)
        expect(page.locator('#ksGuide li').last).to_contain_text('0')
        if code=='te':
            expect(page.locator('#ksGuide h3')).to_have_text('పన్ను')
            expect(page.locator('#ksGuide li').last).to_contain_text('ఖాళీగా')
        page.keyboard.press('Escape')
    page.locator('#taxDetails summary').click()
    page.evaluate("""() => {
        window.open=()=>({document:{open(){},write(html){window.printedBill=html},close(){}}});
        window.taxAlerts=[];
        window.alert=message=>window.taxAlerts.push(message);
    }""")
    page.fill('#gstDefaultRate','-3')
    page.locator('#gstDefaultRate').press('Tab')
    expect(page.locator('#gstDefaultRate')).to_have_value('8.875')
    assert page.evaluate('taxAlerts.pop()')=='Enter a valid tax rate.'
    page.locator('#stockTable .stock-summary-row .small-btn').first.click()
    expect(page.locator('#stockSaleSupplyWrap')).to_be_hidden()
    page.fill('#stockSalePrice','100')
    expect(page.locator('#stockSaleGstPreview')).to_contain_text('₹108.88')
    page.fill('#gstCustomRate','0')
    expect(page.locator('#stockSaleGstPreview')).to_contain_text('₹100.00  ·  VAT 0% ₹0.00')
    page.fill('#gstCustomRate','')
    page.click('[data-stock-payment="Cash"]')
    expect(page.locator('#stockSaleReviewDetails')).to_contain_text('VAT (8.875%)')
    expect(page.locator('#stockSaleReviewDetails')).to_contain_text('₹108.88')
    page.click('#stockSaleConfirmBtn')
    expect(page.locator('#stockSaleModal')).to_be_hidden()
    assert page.evaluate('taxAlerts')==[]
    receipt=page.evaluate('window.sales.find(s=>s.id!=="sale")')
    assert [receipt[k] for k in ('taxName','taxId','gstRate','gstAmount','subtotal','total','profit')]==['VAT','GB-42/A',8.875,8.88,100,108.88,0]
    assert receipt['ledgerPosted'] and receipt['collectionLogged']
    assert page.evaluate('collections[0].amount')==108.88
    assert page.evaluate('collections[0].idempotencyKey')=='paid-sale:'+receipt['id']
    assert page.evaluate('[ledgerEngine.getCurrent().salesInvestmentReturn,ledgerEngine.getCurrent().gstCollected]')==[100,8.88]
    assert page.evaluate('window.stock[0].sold')==3
    page.fill('#gstDefaultRate','12,5')
    page.locator('#gstDefaultRate').press('Tab')
    page.fill('#taxName','Sales Tax')
    page.locator('#taxName').press('Tab')
    expect(page.locator('#taxExample')).to_contain_text('₹112.50')
    page.evaluate('id=>window.openSaleInvoice(id)',receipt['id'])
    page.fill('#invoiceCustomerGstin','EU-12/ab')
    page.evaluate('window.printSaleInvoiceNow()')
    printed=page.evaluate('window.printedBill')
    assert all(s in printed for s in ('VAT','8.875%','₹108.88','GB-42/A','EU-12/ab'))
    assert 'GST' not in printed and 'Sales Tax' not in printed
    assert page.evaluate('window.sales.length')==2
    page.evaluate('window.openStockSale("demo","Paid")')
    page.fill('#stockSalePrice','100')
    page.fill('#gstCustomRate','5')
    page.click('[data-stock-payment="UPI"]')
    expect(page.locator('#stockSaleReviewDetails')).to_contain_text('₹105.00')
    page.evaluate("""window.dispatchEvent(new CustomEvent("gst-settings-loaded",
        {detail:{enabled:true,priceMode:'inclusive',defaultRate:10}}))""")
    page.click('#stockSaleConfirmBtn')
    assert page.evaluate('taxAlerts.pop()')=='Tax settings changed. Review the sale again.'
    assert page.evaluate('window.stock[0].sold')==3
    page.evaluate('window.openStockSale("demo","Paid")')
    page.fill('#stockSalePrice','99')
    page.click('[data-stock-payment="UPI"]')
    expect(page.locator('#stockSaleReviewDetails')).to_contain_text('₹9.00')
    page.click('#stockSaleConfirmBtn')
    expect(page.locator('#stockSaleModal')).to_be_hidden()
    assert page.evaluate('((l)=>[l.salesProfit,l.salesInvestmentReturn,l.gstCollected])(ledgerEngine.getCurrent())')==[-10,200,17.88],page.evaluate("[taxAlerts,ledgerEngine.getCurrent()]")
    assert page.evaluate('taxAlerts')==[]
    print('Tax settings, guide, per-sale rates, inclusive loss, ledger posts, stale review and saved invoice passed.')
    # FIFO can span multiple purchases. Reject a mix of rates before writing.
    page.evaluate("""() => {
      gstEngine.setSettings({enabled:true,priceMode:'exclusive',defaultRate:5});
      window.stock[0].gstRate=7.5;
      window.stock.push({...window.stock[0],id:'second',batch:'B02',qty:10,sold:0,gstRate:12});
      fixtureBooks.stock={value:structuredClone(stock)};
      openStockSale('second','Paid');
    }""")
    expect(page.locator('#gstCustomRate')).to_have_attribute('placeholder','7.5')
    page.fill('#stockSaleQty','7')
    page.fill('#stockSalePrice','100')
    page.click('[data-stock-payment="Cash"]')
    assert 'different tax rates' in page.evaluate('taxAlerts.pop()')
    assert page.evaluate('stock.map(b=>b.sold)')==[4,0]
    assert page.evaluate('sales.length')==3
    page.evaluate('closeStockSale()')
    # The alternate sales entry point must protect the same FIFO rows.
    page.evaluate("""addSaleEntry({type:stock[0].type,product:stock[0].name,
                     qty:7,price:100,status:'Paid',paymentMode:'Cash'})""")
    assert 'different tax rates' in page.evaluate('taxAlerts.pop()')
    assert page.evaluate('stock.map(b=>b.sold)')==[4,0]
    page.evaluate("openStockSale('demo','Credit')")
    page.fill('#stockSalePrice','100')
    page.fill('#stockSaleCustomer','Sample Customer')
    page.fill('#stockSalePhone','9000000000')
    page.click('#stockSaleReviewBtn')
    expect(page.locator('#stockSaleReviewDetails')).to_contain_text('₹107.50')
    page.click('#stockSaleConfirmBtn')
    expect(page.locator('#stockSaleModal')).to_be_hidden()
    assert page.evaluate('creditBookEntries.find(e=>e.saleId===sales.at(-1).id).amount')==107.5
    assert page.evaluate('sales.at(-1).gstAmount')==7.5
    assert page.evaluate('ledgerEngine.getCurrent().closingBalance')==207.88
    # Do not say the ledger is posted if the actual tax write failed.
    page.evaluate("""() => {
      window.rejectShopWrite=true;
      window.beforeFailure=JSON.stringify([stock,sales,collections,ledgerEngine.getCurrent(),fixtureBooks]);
      openStockSale('demo','Paid');
    }""")
    page.fill('#stockSalePrice','100')
    page.click('[data-stock-payment="Cash"]')
    page.click('#stockSaleConfirmBtn')
    expect(page.locator('#stockSaleModal')).to_be_hidden()
    assert page.evaluate('JSON.stringify([stock,sales,collections,ledgerEngine.getCurrent(),fixtureBooks])===beforeFailure')
    assert 'Synthetic failed commit' in page.evaluate('taxAlerts.pop()')
    assert page.evaluate('taxAlerts')==[]
    print('FIFO mixed rates, product rate, credit amount and failed ledger post checks passed.')



def check_currency(page):
    """Isolated Firestore fixture, including a first-time shop and historical profiles."""
    page.set_viewport_size({'width':390,'height':830})
    page.goto(dashboard+'?testShop=new')
    expect(page.locator('#ksCurrency')).to_be_enabled()
    expect(page.locator('#ksCurrency option')).to_have_count(40)
    page.select_option('#ksCurrency','KWD')
    expect(page.locator('#ksCurrencyExample')).to_contain_text('12,345.000')
    fits(page,'business-currency')
    page.fill('#ksBusinessName','Corner Shop')
    page.click('#ksSetupNext')
    page.click('[data-business-type="retail"]')
    for _ in range(4):
        page.click('#ksSetupNext')
    expect(page.locator('#ksSetupStep')).to_contain_text('KWD')
    page.click('#ksSetupNext')
    expect(page.locator('#ksSetupOverlay')).to_have_count(0)
    assert page.evaluate('savedProfile.currency === "KWD" && KSMoney.code === "KWD"')
    expect(page.locator('#pcost')).to_have_attribute('step','0.001')
    page.wait_for_function('window.ledgerEngine.getCurrent()?.currency==="KWD"')
    page.evaluate("""() => {
        const item={name:"Charger",type:"Accessories",date:"2026-12-22",qty:2};
        addStockEntry({...item,cost:1.2345});
        if(stock.length)throw Error("Partial minor unit accepted");
        addStockEntry({...item,cost:1.235});
    }""")
    assert page.evaluate('stock[0].currency==="KWD" && stock[0].cost===1.235')
    page.evaluate("document.querySelector('[data-ks-open-profile]').click()")
    expect(page.locator('#ksCurrency')).to_be_disabled()
    expect(page.locator('#ksCurrency')).to_have_value('KWD')
    for code,amount,step,price in [('USD','$360.00','0.01','100.25'),('JPY','¥360','1','123'),('KWD','360.000','0.001','100.125')]:
        page.goto(dashboard+'?tool=sales&testShop='+code)
        page.wait_for_function("window.ksBusinessProfile?.onboardingCompleted && window.__cloudReady")
        expect(page.locator('#salesTable tbody')).to_contain_text(amount)
        expect(page.locator('#salesTable caption')).to_have_text(code)
        page.evaluate("KSLanguage.set('te',false)")
        assert page.evaluate('KSMoney.code')==code
        assert '₹' not in page.evaluate('document.body.innerText')
        assert '{currency}' not in page.evaluate('document.body.innerText')
        expect(page.locator('#pcost')).to_have_attribute('step',step)
        assert code in page.locator('#pcost').get_attribute('placeholder')
        assert page.evaluate('KSLanguage.topic("creditBook").at(-1).includes(KSMoney.format(300))')
        page.evaluate("""() => {
            ksNavigateModule("stock");
            window.open=()=>({document:{open(){},write(s){window.bill=s;},close(){}}});
            openStockSale("demo","Paid");
        }""")
        expect(page.locator('#stockSalePrice')).to_have_attribute('min',step)
        page.fill('#stockSalePrice',price)
        page.click('[data-stock-payment="Cash"]')
        expect(page.locator('#stockSaleReviewDetails')).to_contain_text(page.evaluate('v=>KSMoney.format(v)',price))
        page.click('#stockSaleConfirmBtn')
        expect(page.locator('#stockSaleModal')).to_be_hidden()
        assert page.evaluate('sales.at(-1).currency')==code
        assert page.evaluate('collections[0].amount')==float(price)
        assert page.evaluate('collections[0].currency')==code
        page.evaluate('openSaleInvoice(sales.at(-1).id)')
        page.evaluate('printSaleInvoiceNow()')
        assert page.evaluate('bill.includes(KSMoney.code) && !/₹|Rupees|Paise/.test(bill)')
        page.goto(home+'tools/daily-ledger.html?testShop='+code)
        page.wait_for_function("window.__cloudReady && window.ledgerEngine?.getCurrent()")
        expect(page.locator('#ldOpening')).to_have_text(page.evaluate('KSMoney.format(0)'))
        assert '₹' not in page.evaluate('document.body.innerText')
    print('New shop, locked profiles, language changes, sales, collections, bills and ledgers passed in USD, JPY and KWD.')

def check_statement(page):
    """Test only the intercepted synthetic shop, without external delivery."""
    page.goto(home+'tools/daily-ledger.html')
    page.wait_for_function('window.__cloudReady && window.ledgerEngine?.getCurrent()')
    page.wait_for_function("document.querySelector('#ledgerStatus').textContent.includes('service records')")
    page.evaluate("""() => {
       const d=ledgerEngine.getDateKey();
       window.sales=window.allSalesForLedger=[{id:'sale',date:d,status:'Paid',total:290,qty:3,cost:170,profit:120,product:'Direct'},
         {id:'a',date:d,status:'Paid',fromCredit:true,total:100,cost:60,profit:40,product:'Cable'},
         {id:'b',date:d,status:'Paid',fromCredit:true,total:80,cost:50,profit:30,product:'Adapter'}];
       window.services=[200,100,100].map((paid,i)=>({date_out:d,paid,status:'Paid',invest:i?30:100,profit:i?70:100}));
       window.expenses=[{date:d,amount:25}];window.withdraws=[{date:d,amount:5,type:'Service Profit'}];
       window.loadedLedgerByDate={salesProfit:190,salesInvestmentReturn:280,serviceProfit:240,serviceInvestmentReturn:160,expensesTotal:25,serviceProfitWithdraw:5,closingBalance:840,isClosed:true};
       window.creditBookEntries=[['a',40,0],['a',60,40],['b',30,0],['b',50,30]].map(([saleId,amount,priorPaid],i)=>({id:'p'+i,kind:'payment',date:d,customerName:'Customer',allocations:[{saleId,amount,priorPaid}]}));
       const linked=window.creditBookEntries.map(p=>({date:d,source:'Credit Book Payment',
         amount:p.allocations[0].amount,idempotencyKey:p.id,mode:'Cash'}));
       window.creditBookEntries.push({id:'old',kind:'payment',date:d,amount:40,allocations:[]});
       window.services[0].advanceCollected=true;
       window.services[0].advance=40;
       window.collections=[...linked,{date:d,source:'Stock Sale Collection',amount:290,mode:'UPI'},
         {date:d,source:'Service Advance',amount:40,mode:'Cash'},
         {date:d,source:'Service Payment',amount:360,mode:'UPI'},
         {date:d,source:'Credit Book Payment',idempotencyKey:'old',amount:40,mode:'Cash'}];
       window.renderDailyLedger(d);
       window.open=url=>{window.shareSample=url};
       window.print=()=>{window.invokedPrint=true};
    }""")
    page.locator('button',has_text='Share WhatsApp').click()
    assert page.evaluate('new URL(window.shareSample).searchParams.get("text") === window.generateDailyLedgerText(ledgerEngine.getDateKey())')
    page.locator('button',has_text='Print Report').click()
    assert page.evaluate('window.invokedPrint')
    for width in widths:
       page.set_viewport_size({'width':width,'height':820})
       fits(page,'ledger-receipts')
       assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.emulate_media(media='print')
    expect(page.locator('#dailyLedgerBox')).to_be_visible()
    expect(page.locator('.ledger-actions').first).to_be_hidden()
    expect(page.locator('#dailyLedgerBox')).to_contain_text('₹470.00')
    expect(page.locator('#dailyLedgerBox')).to_contain_text('₹840.00')
    expect(page.locator('#dailyLedgerBox')).to_contain_text('₹910.00')
    expect(page.locator('#dailyLedgerBox')).to_contain_text('₹870.00')
    expect(page.locator('#dailyLedgerBox')).to_contain_text('Transaction details match')
    assert page.evaluate("Array.from(document.querySelectorAll('.ledger-table-wrap')).every(el=>el.scrollWidth<=el.clientWidth+1)")
    assert page.pdf(format='A4',prefer_css_page_size=True).startswith(b'%PDF-')
    page.emulate_media(media='screen')
    print('Receipt statement, A4 preview and intercepted sharing passed without dispatch.')

def check_khata(page):
    """Inspect a paginated statement in Chromium with the synthetic shop."""
    page.goto(dashboard)
    page.wait_for_function('window.__cloudReady && window.ksBusinessProfile?.onboardingCompleted')
    html=page.evaluate("""() => {
      window.creditBookEntries=Array.from({length:13},(_,i)=>({
        kind:"manual",customerId:"test",customerName:"Example",date:"2026-01-10",
        id:"m"+i,description:"Item "+i,currency:"INR",amount:10,paidAmount:0
      }));
      let html="";
      const old=window.open;
      window.open=()=>({document:{write(s){html=s;},close(){}}});
      try{window.creditBookPrintCustomer("test");}finally{window.open=old;}
      return html.split("<script>")[0];
    }""")
    preview=page.context.browser.new_page(service_workers="block")
    preview.route("**/*",intercept)
    try:
        preview.set_content(html)
        expect(preview.locator("section.page")).to_have_count(2)
        expect(preview.locator("section.page").last).to_contain_text("Opening Balance: ₹120.00")
        expect(preview.locator("section.page").last).to_contain_text("Closing Balance: ₹130.00")
        assert preview.pdf(format="A4").startswith(b"%PDF-")
    finally:
        preview.close()
    print("Customer statement page carry and A4 export passed in the isolated shop.")

def check_shortcuts(page):
    # Use the actual manifest paths and decode every declared size in Chrome.
    assert page.evaluate("""async () => {
      const manifest = document.querySelector('link[rel=manifest]').href;
      const {icons} = await (await fetch(manifest)).json();
      const apple = document.querySelector('link[rel=apple-touch-icon]');
      if (!['any','maskable'].every(p => [192,512].every(n =>
        icons.some(i=>i.purpose===p && i.sizes===n+'x'+n)))) return false;
      for (const icon of [...icons, {src:apple.href,sizes:'180x180'}]) {
        const image = new Image();
        image.src = new URL(icon.src,manifest);
        await image.decode();
        if (image.naturalWidth+'x'+image.naturalHeight!==icon.sizes) return false;
      }
      return true;
    }""")

def check_service_filters(page):
    toggle = page.locator('#svcFilterToggle')
    options = page.locator('#svcFilterOptions')
    badge = page.locator('#svcActiveFilters')
    expect(toggle).to_be_visible()
    expect(options).to_be_hidden()
    expect(page.locator('#svcSearch')).to_be_visible()
    toggle.click()
    expect(toggle).to_have_attribute('aria-expanded','true')
    page.select_option('#svcFilterStatus','pending')
    expect(badge).to_have_text('1')
    fits(page,'service-filters')
    page.keyboard.press('Escape')
    expect(toggle).to_be_focused()
    expect(options).to_be_hidden()
    expect(badge).to_be_visible()
    page.click('#svcClear')
    expect(badge).to_be_hidden()
    expect(page.locator('#svcFilterStatus')).to_have_value('all')
    expect(page.locator('#svcSearch')).to_be_focused()
    print("Service filter display, applied count, keyboard and clear passed.")

def check_numeric_code(browser):
    """Exercise the gated alternative without releasing it or contacting providers."""
    if os.environ.get('KS_TEST_OUTPUT'):
        Path(os.environ['KS_TEST_OUTPUT']).mkdir(exist_ok=True,parents=True)
    context = browser.new_context(viewport={'width':390,'height':820},service_workers='block',
                                  is_mobile=True,has_touch=True)
    page = context.new_page()
    page.set_default_timeout(6000)
    errors=[]
    requests=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def fixture(route):
        url=urlsplit(route.request.url)
        if url.netloc=='www.gstatic.com' and url.path.endswith('firebase-app-compat.js'):
            fake=sdk.replace('...user,emailVerified:false','''...user,emailVerified:false,
                getIdToken:async fresh=>{if(window.acceptedOnNextRequest)window.accepted=true;return fresh?'fresh':'';},
                reload:async function(){this.emailVerified=window.accepted===true;},
                getIdTokenResult:async fresh=>({claims:{sub:user.uid,email:user.email,email_verified:fresh}}),
                sendEmailVerification:async()=>{window.linkSent=true;}''')
            return route.fulfill(body=fake,content_type='text/javascript')
        if url.netloc=='shop.test' and url.path=='/js/email-code.js':
            code=Path('js/email-code.js').read_text().replace('const released = false;', 'const released = true;')
            return route.fulfill(body=code.replace('https://kharchasaathi.in',home[:-1]),content_type='text/javascript')
        if url.netloc=='shop.test' and url.path.startswith('/api/email-otp/'):
            req=route.request
            assert req.method=='POST' and req.headers.get('authorization')=='Bearer fresh'
            assert not url.query and not req.headers.get('cookie')
            requests.append((url.path,req.post_data_json))
            if url.path.endswith('/verify') and req.post_data_json!={'otp':'012345'}:
                return route.fulfill(status=400,json={'ok':False})
            return route.fulfill(status=200,json={'ok':True})
        return intercept(route)
    page.route('**/*',fixture)
    page.goto(home+'verify-email.html?verified=1')
    expect(page.locator('#sendDigits')).to_be_enabled()
    page.tap('#sendDigits')
    expect(page.locator('#codeHelp')).to_contain_text('5 minutes')
    expect(page.locator('#sendDigits')).to_be_disabled()
    assert requests==[('/api/email-otp/send',{})]
    for width in widths:
        page.set_viewport_size({'width':width,'height':820})
        fits(page,'verification-code')
        assert page.locator('#digits').get_attribute('inputmode')=='numeric'
        assert page.locator('#digits').get_attribute('autocomplete')=='one-time-code'
    page.fill('#digits','123')
    page.tap('#verifyDigits')
    assert len(requests)==1
    page.fill('#digits','111111')
    page.tap('#verifyDigits')
    expect(page.locator('#msg')).to_contain_text('latest code')
    expect(page.locator('#digits')).to_have_value('')
    assert requests[-1]==('/api/email-otp/verify',{'otp':'111111'})
    page.fill('#digits','012345')
    page.press('#digits','Enter')
    expect(page.locator('#msg')).to_contain_text('Could not confirm')
    assert page.url.startswith(home+'verify-email.html') and '012345' not in page.url
    page.tap('#resendBtn')
    page.wait_for_function('window.linkSent===true')
    assert len(requests)==3
    page.set_viewport_size({'width':390,'height':820})
    page.goto(home+'verify-email.html?code=1&lang=te')
    expect(page.locator('#sendDigits')).to_be_disabled()
    expect(page.locator('#verifyDigits')).to_be_enabled()
    expect(page.locator('#ksAuthLanguage')).to_have_value('te')
    expect(page.locator('label[for=digits]')).not_to_have_text('6-digit email code')
    fits(page,'verification-code-te')
    assert len(requests)==3
    page.fill('#digits','012345')
    page.evaluate("window.acceptedOnNextRequest=true")
    page.tap('#verifyDigits')
    page.wait_for_url(dashboard+'*',wait_until='commit')
    assert len(requests)==4 and not errors,errors
    context.close()


def check_private_access_button(browser):
    """Exercise the staging opener with local Chrome and a synthetic destination."""
    from runpy import run_path
    from threading import Thread
    from secrets import token_urlsafe
    access = run_path("workers/email-otp/owner-access.py")
    from http.server import BaseHTTPRequestHandler, HTTPServer
    class Destination(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path == "/fixture":
                self.server.visits.append(self.headers.get("Referer"))
                self.send_response(200)
                self.send_header("Content-Type", "text/plain")
                self.end_headers()
                self.wfile.write(b"fixture")
            else:
                self.send_error(404)
        def log_message(self, *_):
            pass

    for width in (360, 412):
        with access["Opener"](("127.0.0.1", 0), access["Page"]) as local, \
                HTTPServer(("127.0.0.1", 0), Destination) as fixture:
            local.host = "127.0.0.1:" + str(local.server_port)
            fixture.visits = []
            destination = "http://127.0.0.1:" + str(fixture.server_port) + "/fixture"
            local.destination = destination
            local.once = token_urlsafe(24)
            start = "http://" + local.host + "/"
            threads = [Thread(target=s.serve_forever, daemon=True) for s in (local,fixture)]
            for thread in threads:
                thread.start()
            context = browser.new_context(viewport={"width":width, "height":760},
                                          is_mobile=True, has_touch=True, service_workers="block")
            try:
                page = context.new_page()
                page.set_default_timeout(5000)
                page.route("**/*",lambda r: r.continue_() if r.request.url in
                           (start, start+local.once, destination) else r.abort())
                page.goto(start)
                button = page.get_by_role("button", name="Continue to Cloudflare Access")
                expect(button).to_be_in_viewport()
                assert button.bounding_box()["height"] >= 48
                assert not page.locator("input,textarea").count() and destination not in page.content()
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
                button.tap()
                page.wait_for_url(destination)
                assert local.sent and fixture.visits == [None]
            finally:
                context.close()
                local.shutdown()
                fixture.shutdown()
                for thread in threads:
                    thread.join(3)
    print("Private Access button passed at 360 and 412 pixels with a synthetic destination.")


if __name__=='__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROME_BIN'))
        check_private_access_button(browser)
        check_numeric_code(browser)
        page=browser.new_page(reduced_motion='reduce',service_workers='block')
        page.set_default_timeout(3500)
        page.route('**/*',intercept)
        errors=[]
        page.on('pageerror',lambda e:(errors.append(str(e)),print("Page error",e,flush=True)))
        page.goto(home)
        check_shortcuts(page)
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
                expect(page.locator('#signupBtn')).to_be_enabled()
                expect(page.locator('#emailOtpPanel,#phonePanel,[name=verificationChannel]')).to_have_count(0)
                page.fill('#email','shop@example.test')
                page.fill('#password','short')
                page.click('#signupBtn')
                expect(page.locator('#msg')).to_have_text('Password must be at least 6 characters.')
            if name=='admin':
                expect(page.locator('#inviteEmail,input[type=email],input[type=password]')).to_have_count(0)
                expect(page.locator('#signIn')).to_be_visible()
                expect(page.locator('#openShop')).to_be_hidden()
                expect(page.locator('#checkBtn')).to_be_hidden()
            if name=='verify-email':
                expect(page.locator('#resendBtn')).to_be_enabled()
                expect(page.locator('#checkBtn')).to_be_enabled()
            for width in widths:
                page.set_viewport_size({'width':width,'height':800})
                fits(page, name.split('/')[-1])
                if name in ('login','signup'):
                    eye = page.locator('#togglePw,#pwEye')
                    assert eye.evaluate('''el=>{
                        const b=el.getBoundingClientRect(), field=document.getElementById("password").getBoundingClientRect();
                        return b.width>=44 && b.height>=44 && b.left>=field.left && b.right<=field.right &&
                          b.top>=field.top && b.bottom<=field.bottom;
                    }'''),(name,width)
                    if width==390:
                        eye.click()
                        expect(page.locator('#password')).to_have_attribute('type','text')
                        eye.click()
                        expect(page.locator('#password')).to_have_attribute('type','password')
        page.goto(dashboard)
        page.wait_for_function('window.ksBusinessProfile?.onboardingCompleted')
        for width in widths:
            page.set_viewport_size({'width':width,'height':800})
            if width>900:
                expect(page.locator('nav.tabs')).to_have_css('background-color','rgb(25, 28, 34)')
                expect(page.locator('[data-tab="stock"]')).to_be_visible()
            for name in ['financialOverview','stock','sales','creditBook','types','wanting','service','expenses','collection','profitWithdraw','reset']:
                page.evaluate('name=>ksNavigateModule(name)', name)
                expect(page.locator('.section.active')).to_have_id(name)
                if name=='service':
                    if width>900:
                        expect(page.locator('#svcFilterToggle')).to_be_hidden()
                        expect(page.locator('#svcFilterStatus')).to_be_visible()
                    else:
                        expect(page.locator('#svcFilterToggle')).to_be_visible()
                        expect(page.locator('#svcFilterStatus')).to_be_hidden()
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
        # Use only the synthetic shop to verify the live service controls.
        page.evaluate("ksNavigateModule('service')")
        check_service_filters(page)
        page.click('#svcEntry > summary')
        page.fill('#svcCustomer','Demo & Co')
        page.fill('#svcPhone','0000000000')
        page.fill('#svcServiceName','Battery change')
        page.fill('#svcDescription','Test <img src=x> & inspect')
        page.fill('#svcCharge','200')
        page.click('#svcMore > summary')
        page.select_option('#svcWorkType','home-service')
        expect(page.locator('#svcItemType')).to_be_hidden()
        page.select_option('#svcWorkType','repair')
        expect(page.locator('#svcItemType')).to_be_visible()
        page.fill('#svcMaterialCost','80')
        page.fill('#svcLabourCost','20')
        page.fill('#svcAdvance','20')
        for size in widths:
            page.set_viewport_size({'width':size,'height':820})
            fits(page,'service-entry')
        page.set_viewport_size({'width':390,'height':820})
        page.click('#addServiceBtn')
        expect(page.locator('#svcTable article')).to_contain_text('Demo & Co')
        expect(page.locator('#svcTable img')).to_have_count(0)
        expect(page.locator('#svcTable article')).to_be_in_viewport()
        fits(page,'service-job')
        page.fill('#svcSearch','Demo & Co')
        expect(page.locator('#svcTable article')).to_have_count(1)
        page.click('#svcClear')
        page.click('.svc-view')
        expect(page.locator('#svcActionJobInfo')).to_contain_text('Demo & Co')
        expect(page.locator('#svcActionJobInfo *')).to_have_count(0)
        page.click('[data-svc-action=progress]')
        expect(page.locator('#svcTable')).to_contain_text('In Progress')
        page.click('.svc-view')
        page.click('[data-svc-action=paid]')
        expect(page.locator('#svcCostFinal')).to_have_value('100')
        page.fill('#svcBillFinal','19')
        expect(page.locator('#svcConfirm')).to_be_disabled()
        page.fill('#svcBillFinal','200')
        page.select_option('#svcMethodFinal','UPI')
        expect(page.locator('#svcPreview')).to_contain_text('180')
        fits(page,'service-review')
        page.click('#svcConfirm')
        expect(page.locator('#svcHistoryTable article')).to_contain_text('Battery change')
        assert page.evaluate('services[0].profit===100 && services[0].paymentMode==="UPI"')
        assert page.evaluate('collections.filter(c=>c.source.startsWith("Service")).reduce((s,c)=>s+c.amount,0)===200')
        assert page.evaluate('collections.some(c=>c.amount===20 && c.mode==="Cash" && c.idempotencyKey==="service-advance:"+services[0].id)')
        assert page.evaluate('collections.some(c=>c.amount===180 && c.mode==="UPI" && c.idempotencyKey==="service-balance:"+services[0].id)')
        page.fill('#svcSearch','xyz')
        expect(page.locator('#svcHistoryTable article')).to_have_count(0)
        page.click('#svcClear')
        page.click('#svcHistoryTable summary')
        for size in widths:
            page.set_viewport_size({'width':size,'height':820})
            fits(page,'service-history')
            if size>900:
                rail=page.locator('nav.tabs').bounding_box()
                for selector in ['#svcEntry','#svcHistoryTable','#svcTable']:
                    assert page.locator(selector).bounding_box()['x']>=rail['x']+rail['width'],selector
            assert page.evaluate('document.querySelector("#svcHistoryTable").scrollWidth<=document.querySelector("#svcHistoryTable").clientWidth+1')
        page.goto(dashboard)
        page.wait_for_function('window.ksBusinessProfile?.onboardingCompleted')
        assert page.evaluate("""async () => {
            const src=document.querySelector('link[rel=icon]').href;
            const img=new Image();
            img.src=src;
            await img.decode();
            return img.naturalWidth>0 && getComputedStyle(document.querySelector('.ks-wordmark'),'::before').backgroundImage.includes(src);
        }""")
        check_guide(page)
        check_tax(page)
        check_currency(page)
        check_statement(page)
        check_khata(page)
        assert not errors,errors
        assert not overflow,overflow
        touch_navigation(browser)
        browser.close()
    print('Shop UI passed at five widths with synthetic data.')
