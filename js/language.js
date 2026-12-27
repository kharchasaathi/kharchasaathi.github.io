/* KharchaSaathi: account-level language preference. Preserve the original Indian locale registry and account preferences. */
(function(){
"use strict";
const langs=[
["en","English - English"],
["as","অসমীয়া - Assamese"],
["bn","বাংলা - Bengali"],
["brx","बर’ - Bodo"],
["doi","डोगरी - Dogri"],
["gu","ગુજરાતી - Gujarati"],
["hi","हिन्दी - Hindi"],
["kn","ಕನ್ನಡ - Kannada"],
["ks","کٲشُر - Kashmiri"],
["kok","कोंकणी - Konkani"],
["mai","मैथिली - Maithili"],
["ml","മലയാളം - Malayalam"],
["mni","মৈতৈলোন্ - Manipuri"],
["mr","मराठी - Marathi"],
["ne","नेपाली - Nepali"],
["or","ଓଡ଼ିଆ - Odia"],
["pa","ਪੰਜਾਬੀ - Punjabi"],
["sa","संस्कृतम् - Sanskrit"],
["sat","ᱥᱟᱱᱛᱟᱲᱤ - Santali"],
["sd","سنڌي - Sindhi"],
["ta","தமிழ் - Tamil"],
["te","తెలుగు - Telugu"],
["ur","اردو - Urdu"]
];
const en={choose:"Choose your language",language:"Language",continue:"Continue",login:"Login",signup:"Sign Up",home:"Home",profile:"Business Profile",ledger:"Ledger",daily:"Daily Ledger",categories:"Categories",stock:"Stock",sales:"Sales",service:"Service",expenses:"Expenses",collection:"Collection",withdraw:"Withdraw",reset:"Reset",opening:"Opening Balance",closing:"Closing Balance",salesProfit:"Sales Profit",serviceProfit:"Service Profit",totalExpenses:"Total Expenses",investment:"Investment",withdrawals:"Withdrawals",gst:"Tax Payable",paidSales:"Paid Sales",qty:"Quantity Sold",profit:"Profit / Loss",cost:"Cost",amountPaid:"Amount Paid",jobs:"Completed / Paid Jobs",statement:"DAILY BUSINESS STATEMENT",date:"Date:",summary:"DAY SUMMARY",salesDetails:"SALES DETAILS",serviceDetails:"SERVICE DETAILS",expenseDetails:"EXPENSE DETAILS",withdrawDetails:"WITHDRAWALS",gstDetails:"Tax",final:"FINAL DAILY CALCULATION",finalBalance:"FINAL CLOSING COUNTER BALANCE",investmentReturned:"Investment Returned",cash:"CASH / UPI COLLECTIONS",noEntries:"No entries for this date.",khataBook:"Khata Book",customerCreditBook:"Customer Credit Khata Book",customerLedgerDesc:"Maintain customer dues, previous outstanding balances and payment history — even for transactions made outside KharchaSaathi.",addCustomer:"Add Customer",totalOutstanding:"Total Outstanding",customerAccounts:"Customer Accounts",searchCustomer:"Search name / mobile",independentKhataNote:"This is a separate customer ledger, not the Daily Ledger. Add credit given inside or outside this app, enter old / opening balances from previous records, and record Cash / UPI payments. These entries do not create Sales or Stock transactions. Data is saved to your signed-in cloud account."};
const te={choose:"మీకు నచ్చిన భాష ఎంచుకోండి",language:"భాష",continue:"కొనసాగించు",login:"లాగిన్",signup:"కొత్త ఖాతా",home:"హోమ్",profile:"వ్యాపార వివరాలు",ledger:"లెక్కల పుస్తకం",daily:"రోజువారీ లెక్కలు",categories:"వర్గాలు",stock:"స్టాక్",sales:"అమ్మకాలు",service:"సేవలు",expenses:"ఖర్చులు",collection:"వసూళ్లు",withdraw:"తీసుకున్న మొత్తం",reset:"రీసెట్",opening:"రోజు ప్రారంభ నిల్వ",closing:"Closing Balance",salesProfit:"అమ్మకాల లాభం",serviceProfit:"సేవల లాభం",totalExpenses:"మొత్తం ఖర్చులు",investment:"పెట్టుబడి",withdrawals:"తీసుకున్న డబ్బు",gst:"చెల్లించాల్సిన పన్ను",paidSales:"డబ్బు అందిన అమ్మకాలు",qty:"అమ్మిన వస్తువుల సంఖ్య",profit:"లాభం / నష్టం",cost:"కొనుగోలు ఖర్చు",amountPaid:"అందిన మొత్తం",jobs:"పూర్తయిన సేవా పనులు",statement:"రోజువారీ వ్యాపార లెక్కల నివేదిక",date:"తేదీ:",summary:"ఆ రోజు మొత్తం లెక్క",salesDetails:"అమ్మకాల వివరాలు",serviceDetails:"సేవల వివరాలు",expenseDetails:"ఖర్చుల వివరాలు",withdrawDetails:"తీసుకున్న మొత్తాల వివరాలు",gstDetails:"పన్ను",final:"చివరి లెక్క",finalBalance:"Closing Balance",investmentReturned:"తిరిగి వచ్చిన పెట్టుబడి",cash:"నగదు / UPI వసూళ్లు",noEntries:"ఈ తేదీకి సంబంధించిన వివరాలు లేవు",khataBook:"ఖాతా బుక్",customerCreditBook:"కస్టమర్ క్రెడిట్ ఖాతా బుక్",customerLedgerDesc:"ఈ యాప్‌లో చేసినవి మాత్రమే కాదు, బయట జరిగిన లావాదేవీల బాకీలు, పాత బాకీలు, చెల్లింపుల చరిత్రను కూడా నమోదు చేయండి.",addCustomer:"కొత్త కస్టమర్",totalOutstanding:"మొత్తం రావాల్సింది",customerAccounts:"కస్టమర్ ఖాతాలు",searchCustomer:"పేరు / మొబైల్‌తో వెతకండి",independentKhataNote:"ఇది Daily Ledgerకు వేరైన కస్టమర్ ఖాతా పుస్తకం. ఈ యాప్‌లో లేదా బయట ఇచ్చిన క్రెడిట్, పాత బాకీలు / ప్రారంభ నిల్వలు, Cash / UPI చెల్లింపులను నమోదు చేయండి. ఇవి Sales లేదా Stock లావాదేవీలుగా నమోదు కావు. డేటా మీ Login చేసిన Cloud Accountలో సేవ్ అవుతుంది."};
const hi={choose:"अपनी भाषा चुनें",language:"भाषा",continue:"आगे बढ़ें",login:"लॉग इन",signup:"साइन अप",home:"होम",profile:"व्यवसाय की जानकारी",ledger:"खाता बही",daily:"दैनिक हिसाब",categories:"श्रेणियाँ",stock:"स्टॉक",sales:"बिक्री",service:"सेवा",expenses:"खर्चे",collection:"वसूली",withdraw:"निकासी",reset:"रीसेट",opening:"शुरुआती शेष",closing:"दिन का अंतिम शेष",salesProfit:"बिक्री का मुनाफ़ा",serviceProfit:"सेवा का मुनाफ़ा",totalExpenses:"कुल खर्चे",investment:"निवेश",withdrawals:"निकासी",gst:"देय टैक्स",paidSales:"भुगतान मिली बिक्री",qty:"बेची गई मात्रा",profit:"मुनाफ़ा / नुकसान",cost:"लागत",amountPaid:"प्राप्त राशि",jobs:"पूरे हुए काम",statement:"दैनिक कारोबार का हिसाब",date:"तारीख:",summary:"दिन का कुल हिसाब",salesDetails:"बिक्री का विवरण",serviceDetails:"सेवाओं का विवरण",expenseDetails:"खर्चों का विवरण",withdrawDetails:"निकासी का विवरण",gstDetails:"टैक्स",final:"अंतिम हिसाब",finalBalance:"दिन के अंत में बची रकम"};
const ta={choose:"உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்",language:"மொழி",continue:"தொடரவும்",login:"உள்நுழை",signup:"பதிவு செய்க",home:"முகப்பு",profile:"வணிக விவரங்கள்",ledger:"கணக்குப் புத்தகம்",daily:"தினசரி கணக்கு",categories:"வகைகள்",stock:"சரக்கு",sales:"விற்பனை",service:"சேவை",expenses:"செலவுகள்",collection:"வசூல்",withdraw:"எடுத்த தொகை",reset:"மீட்டமை",opening:"தொடக்க இருப்பு",closing:"நாள் இறுதி இருப்பு",salesProfit:"விற்பனை லாபம்",serviceProfit:"சேவை லாபம்",totalExpenses:"மொத்த செலவுகள்",investment:"முதலீடு",withdrawals:"எடுத்த தொகைகள்",gst:"செலுத்த வேண்டிய வரி",paidSales:"பணம் பெற்ற விற்பனை",qty:"விற்ற எண்ணிக்கை",profit:"லாபம் / நஷ்டம்",cost:"கொள்முதல் செலவு",amountPaid:"பெற்ற தொகை",jobs:"முடிந்த பணிகள்",statement:"தினசரி வணிகக் கணக்கு",date:"தேதி:",summary:"அன்றைய மொத்தக் கணக்கு",salesDetails:"விற்பனை விவரங்கள்",serviceDetails:"சேவை விவரங்கள்",expenseDetails:"செலவு விவரங்கள்",withdrawDetails:"எடுத்த தொகை விவரங்கள்",gstDetails:"வரி",final:"இறுதிக் கணக்கு",finalBalance:"நாள் முடிவில் கையில் உள்ள தொகை"};
const kn={choose:"ನಿಮ್ಮ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ",language:"ಭಾಷೆ",continue:"ಮುಂದುವರಿಸಿ",login:"ಲಾಗಿನ್",signup:"ನೋಂದಣಿ",home:"ಮುಖಪುಟ",profile:"ವ್ಯವಹಾರದ ವಿವರಗಳು",ledger:"ಲೆಕ್ಕ ಪುಸ್ತಕ",daily:"ದೈನಂದಿನ ಲೆಕ್ಕ",categories:"ವರ್ಗಗಳು",stock:"ಸ್ಟಾಕ್",sales:"ಮಾರಾಟ",service:"ಸೇವೆ",expenses:"ಖರ್ಚುಗಳು",collection:"ವಸೂಲಿ",withdraw:"ಹಿಂಪಡೆದ ಮೊತ್ತ",reset:"ಮರುಹೊಂದಿಸಿ",opening:"ಆರಂಭಿಕ ಬಾಕಿ",closing:"ದಿನದ ಕೊನೆಯ ಬಾಕಿ",salesProfit:"ಮಾರಾಟದ ಲಾಭ",serviceProfit:"ಸೇವೆಯ ಲಾಭ",totalExpenses:"ಒಟ್ಟು ಖರ್ಚು",investment:"ಹೂಡಿಕೆ",withdrawals:"ಹಿಂಪಡೆದ ಮೊತ್ತಗಳು",gst:"ಪಾವತಿಸಬೇಕಾದ ತೆರಿಗೆ",paidSales:"ಹಣ ಪಡೆದ ಮಾರಾಟ",qty:"ಮಾರಾಟವಾದ ಪ್ರಮಾಣ",profit:"ಲಾಭ / ನಷ್ಟ",cost:"ಖರೀದಿ ವೆಚ್ಚ",amountPaid:"ಪಡೆದ ಮೊತ್ತ",jobs:"ಪೂರ್ಣಗೊಂಡ ಕೆಲಸಗಳು",statement:"ದೈನಂದಿನ ವ್ಯವಹಾರ ಲೆಕ್ಕ",date:"ದಿನಾಂಕ:",summary:"ದಿನದ ಒಟ್ಟು ಲೆಕ್ಕ",salesDetails:"ಮಾರಾಟದ ವಿವರಗಳು",serviceDetails:"ಸೇವೆಯ ವಿವರಗಳು",expenseDetails:"ಖರ್ಚಿನ ವಿವರಗಳು",withdrawDetails:"ಹಿಂಪಡೆದ ಮೊತ್ತದ ವಿವರಗಳು",gstDetails:"ತೆರಿಗೆ",final:"ಅಂತಿಮ ಲೆಕ್ಕ",finalBalance:"ದಿನದ ಕೊನೆಯಲ್ಲಿ ಉಳಿದ ಮೊತ್ತ"};
const ml={choose:"നിങ്ങളുടെ ഭാഷ തിരഞ്ഞെടുക്കുക",language:"ഭാഷ",continue:"തുടരുക",login:"ലോഗിൻ",signup:"സൈൻ അപ്പ്",home:"ഹോം",profile:"ബിസിനസ് വിവരങ്ങൾ",ledger:"കണക്ക് പുസ്തകം",daily:"ദൈനംദിന കണക്ക്",categories:"വിഭാഗങ്ങൾ",stock:"സ്റ്റോക്ക്",sales:"വിൽപ്പന",service:"സേവനം",expenses:"ചെലവുകൾ",collection:"പിരിവ്",withdraw:"പിൻവലിക്കൽ",opening:"ആരംഭ ബാലൻസ്",closing:"ദിവസാവസാന ബാലൻസ്",salesProfit:"വിൽപ്പന ലാഭം",serviceProfit:"സേവന ലാഭം",totalExpenses:"ആകെ ചെലവുകൾ",investment:"നിക്ഷേപം",withdrawals:"പിൻവലിക്കലുകൾ",gst:"അടയ്ക്കേണ്ട നികുതി",paidSales:"പണം ലഭിച്ച വിൽപ്പന",qty:"വിറ്റ അളവ്",profit:"ലാഭം / നഷ്ടം",cost:"വാങ്ങിയ ചെലവ്",amountPaid:"ലഭിച്ച തുക",jobs:"പൂർത്തിയായ ജോലികൾ",statement:"ദൈനംദിന ബിസിനസ് കണക്ക്",date:"തീയതി:",summary:"അന്നത്തെ ആകെ കണക്ക്",salesDetails:"വിൽപ്പന വിവരങ്ങൾ",serviceDetails:"സേവന വിവരങ്ങൾ",expenseDetails:"ചെലവ് വിവരങ്ങൾ",withdrawDetails:"പിൻവലിച്ച തുകയുടെ വിവരങ്ങൾ",gstDetails:"നികുതി",final:"അവസാന കണക്ക്",finalBalance:"ദിവസാവസാനം ശേഷിക്കുന്ന തുക"};
const bn={choose:"আপনার ভাষা বেছে নিন",language:"ভাষা",continue:"এগিয়ে যান",login:"লগ ইন",signup:"নিবন্ধন",home:"হোম",profile:"ব্যবসার তথ্য",ledger:"হিসাবের খাতা",daily:"দৈনিক হিসাব",categories:"বিভাগ",stock:"স্টক",sales:"বিক্রি",service:"পরিষেবা",expenses:"খরচ",collection:"আদায়",withdraw:"তোলা টাকা",opening:"শুরুর ব্যালেন্স",closing:"দিনের শেষ ব্যালেন্স",salesProfit:"বিক্রির লাভ",serviceProfit:"পরিষেবার লাভ",totalExpenses:"মোট খরচ",investment:"বিনিয়োগ",withdrawals:"তোলা টাকা",gst:"দেয় কর",paidSales:"টাকা পাওয়া বিক্রি",qty:"বিক্রির পরিমাণ",profit:"লাভ / ক্ষতি",cost:"ক্রয়মূল্য",amountPaid:"প্রাপ্ত টাকা",jobs:"সম্পন্ন কাজ",statement:"দৈনিক ব্যবসার হিসাব",date:"তারিখ:",summary:"দিনের মোট হিসাব",salesDetails:"বিক্রির বিবরণ",serviceDetails:"পরিষেবার বিবরণ",expenseDetails:"খরচের বিবরণ",withdrawDetails:"তোলা টাকার বিবরণ",gstDetails:"কর",final:"চূড়ান্ত হিসাব",finalBalance:"দিন শেষে হাতে থাকা টাকা"};
const mr={choose:"तुमची भाषा निवडा",language:"भाषा",continue:"पुढे जा",login:"लॉग इन",signup:"नोंदणी",home:"मुख्यपृष्ठ",profile:"व्यवसायाची माहिती",ledger:"हिशेब वही",daily:"दैनिक हिशेब",categories:"वर्ग",stock:"साठा",sales:"विक्री",service:"सेवा",expenses:"खर्च",collection:"वसुली",withdraw:"काढलेली रक्कम",opening:"सुरुवातीची शिल्लक",closing:"दिवसअखेरची शिल्लक",salesProfit:"विक्री नफा",serviceProfit:"सेवा नफा",totalExpenses:"एकूण खर्च",investment:"गुंतवणूक",withdrawals:"काढलेल्या रकमा",gst:"भरायचा कर",paidSales:"पैसे मिळालेली विक्री",qty:"विकलेले प्रमाण",profit:"नफा / तोटा",cost:"खरेदी खर्च",amountPaid:"मिळालेली रक्कम",jobs:"पूर्ण झालेली कामे",statement:"दैनिक व्यवसाय हिशेब",date:"दिनांक:",summary:"दिवसाचा एकूण हिशेब",salesDetails:"विक्री तपशील",serviceDetails:"सेवा तपशील",expenseDetails:"खर्च तपशील",withdrawDetails:"काढलेल्या रकमेचा तपशील",gstDetails:"कर",final:"अंतिम हिशेब",finalBalance:"दिवसअखेर हातात उरलेली रक्कम"};
const gu={choose:"તમારી ભાષા પસંદ કરો",language:"ભાષા",continue:"આગળ વધો",login:"લૉગિન",signup:"સાઇન અપ",home:"હોમ",profile:"વ્યવસાયની વિગતો",ledger:"હિસાબની ચોપડી",daily:"રોજનો હિસાબ",categories:"શ્રેણીઓ",stock:"સ્ટોક",sales:"વેચાણ",service:"સેવા",expenses:"ખર્ચ",collection:"વસૂલાત",withdraw:"ઉપાડ",opening:"શરૂઆતની બાકી",closing:"દિવસના અંતે બાકી",salesProfit:"વેચાણનો નફો",serviceProfit:"સેવાનો નફો",totalExpenses:"કુલ ખર્ચ",investment:"રોકાણ",withdrawals:"ઉપાડેલી રકમ",gst:"ભરવાનો કર",paidSales:"પૈસા મળેલ વેચાણ",qty:"વેચાયેલ જથ્થો",profit:"નફો / નુકસાન",cost:"ખરીદ કિંમત",amountPaid:"મળેલી રકમ",jobs:"પૂર્ણ થયેલ કામ",statement:"દૈનિક ધંધાનો હિસાબ",date:"તારીખ:",summary:"આજનો કુલ હિસાબ",salesDetails:"વેચાણની વિગતો",serviceDetails:"સેવાની વિગતો",expenseDetails:"ખર્ચની વિગતો",withdrawDetails:"ઉપાડની વિગતો",gstDetails:"કર",final:"અંતિમ હિસાબ",finalBalance:"દિવસના અંતે હાથમાં બાકી રકમ"};
const pa={choose:"ਆਪਣੀ ਭਾਸ਼ਾ ਚੁਣੋ",language:"ਭਾਸ਼ਾ",continue:"ਅੱਗੇ ਵਧੋ",login:"ਲਾਗ ਇਨ",signup:"ਸਾਈਨ ਅੱਪ",home:"ਮੁੱਖ ਪੰਨਾ",profile:"ਕਾਰੋਬਾਰ ਦੀ ਜਾਣਕਾਰੀ",ledger:"ਹਿਸਾਬ ਕਿਤਾਬ",daily:"ਰੋਜ਼ਾਨਾ ਹਿਸਾਬ",categories:"ਸ਼੍ਰੇਣੀਆਂ",stock:"ਸਟਾਕ",sales:"ਵਿਕਰੀ",service:"ਸੇਵਾ",expenses:"ਖਰਚੇ",collection:"ਉਗਰਾਹੀ",withdraw:"ਕਢਵਾਈ",opening:"ਸ਼ੁਰੂਆਤੀ ਬਕਾਇਆ",closing:"ਦਿਨ ਦੇ ਅੰਤ ਦਾ ਬਕਾਇਆ",salesProfit:"ਵਿਕਰੀ ਦਾ ਮੁਨਾਫ਼ਾ",serviceProfit:"ਸੇਵਾ ਦਾ ਮੁਨਾਫ਼ਾ",totalExpenses:"ਕੁੱਲ ਖਰਚੇ",investment:"ਨਿਵੇਸ਼",withdrawals:"ਕਢਵਾਈਆਂ ਰਕਮਾਂ",gst:"ਭਰਨ ਵਾਲਾ ਟੈਕਸ",paidSales:"ਭੁਗਤਾਨ ਮਿਲੀ ਵਿਕਰੀ",qty:"ਵੇਚੀ ਮਾਤਰਾ",profit:"ਮੁਨਾਫ਼ਾ / ਨੁਕਸਾਨ",cost:"ਖਰੀਦ ਲਾਗਤ",amountPaid:"ਮਿਲੀ ਰਕਮ",jobs:"ਪੂਰੇ ਹੋਏ ਕੰਮ",statement:"ਰੋਜ਼ਾਨਾ ਕਾਰੋਬਾਰੀ ਹਿਸਾਬ",date:"ਤਾਰੀਖ:",summary:"ਦਿਨ ਦਾ ਕੁੱਲ ਹਿਸਾਬ",salesDetails:"ਵਿਕਰੀ ਦੇ ਵੇਰਵੇ",serviceDetails:"ਸੇਵਾ ਦੇ ਵੇਰਵੇ",expenseDetails:"ਖਰਚਿਆਂ ਦੇ ਵੇਰਵੇ",withdrawDetails:"ਕਢਵਾਈ ਦੇ ਵੇਰਵੇ",gstDetails:"ਟੈਕਸ",final:"ਅੰਤਿਮ ਹਿਸਾਬ",finalBalance:"ਦਿਨ ਦੇ ਅੰਤ ਹੱਥ ਵਿੱਚ ਬਚੀ ਰਕਮ"};
const or={choose:"ଆପଣଙ୍କ ଭାଷା ବାଛନ୍ତୁ",language:"ଭାଷା",continue:"ଆଗକୁ ବଢ଼ନ୍ତୁ",login:"ଲଗଇନ୍",signup:"ସାଇନ୍ ଅପ୍",home:"ମୂଳପୃଷ୍ଠା",profile:"ବ୍ୟବସାୟ ବିବରଣୀ",ledger:"ହିସାବ ଖାତା",daily:"ଦୈନିକ ହିସାବ",categories:"ବର୍ଗ",stock:"ଷ୍ଟକ୍",sales:"ବିକ୍ରୟ",service:"ସେବା",expenses:"ଖର୍ଚ୍ଚ",collection:"ଆଦାୟ",withdraw:"ଉଠାଣ",opening:"ଆରମ୍ଭିକ ବାକି",closing:"ଦିନ ଶେଷ ବାକି",salesProfit:"ବିକ୍ରୟ ଲାଭ",serviceProfit:"ସେବା ଲାଭ",totalExpenses:"ମୋଟ ଖର୍ଚ୍ଚ",investment:"ପୁଞ୍ଜି",withdrawals:"ଉଠାଣ ରାଶି",gst:"ଦେବାକୁ ଥିବା ଟିକସ",paidSales:"ଟଙ୍କା ମିଳିଥିବା ବିକ୍ରୟ",qty:"ବିକ୍ରି ପରିମାଣ",profit:"ଲାଭ / କ୍ଷତି",cost:"କ୍ରୟ ମୂଲ୍ୟ",amountPaid:"ମିଳିଥିବା ରାଶି",jobs:"ସମାପ୍ତ କାମ",statement:"ଦୈନିକ ବ୍ୟବସାୟ ହିସାବ",date:"ତାରିଖ:",summary:"ଦିନର ମୋଟ ହିସାବ",salesDetails:"ବିକ୍ରୟ ବିବରଣୀ",serviceDetails:"ସେବା ବିବରଣୀ",expenseDetails:"ଖର୍ଚ୍ଚ ବିବରଣୀ",withdrawDetails:"ଉଠାଣ ବିବରଣୀ",gstDetails:"ଟିକସ",final:"ଅନ୍ତିମ ହିସାବ",finalBalance:"ଦିନ ଶେଷରେ ହାତରେ ଥିବା ରାଶି"};
const as={choose:"আপোনাৰ ভাষা বাছনি কৰক",language:"ভাষা",continue:"আগবাঢ়ক",login:"লগ ইন",signup:"ছাইন আপ",home:"মুখ্য পৃষ্ঠা",profile:"ব্যৱসায়ৰ বিৱৰণ",ledger:"হিচাপৰ বহী",daily:"দৈনিক হিচাপ",categories:"শ্ৰেণী",stock:"ষ্টক",sales:"বিক্ৰী",service:"সেৱা",expenses:"খৰচ",collection:"সংগ্ৰহ",withdraw:"উলিওৱা ধন",opening:"আৰম্ভণিৰ জমা",closing:"দিনৰ শেষৰ জমা",salesProfit:"বিক্ৰীৰ লাভ",serviceProfit:"সেৱাৰ লাভ",totalExpenses:"মুঠ খৰচ",investment:"বিনিয়োগ",withdrawals:"উলিওৱা ধন",gst:"দিবলগীয়া কৰ",paidSales:"ধন পোৱা বিক্ৰী",qty:"বিক্ৰী হোৱা পৰিমাণ",profit:"লাভ / লোকচান",cost:"ক্ৰয় খৰচ",amountPaid:"পোৱা ধন",jobs:"সম্পূৰ্ণ কাম",statement:"দৈনিক ব্যৱসায়ৰ হিচাপ",date:"তাৰিখ:",summary:"দিনটোৰ মুঠ হিচাপ",salesDetails:"বিক্ৰীৰ বিৱৰণ",serviceDetails:"সেৱাৰ বিৱৰণ",expenseDetails:"খৰচৰ বিৱৰণ",withdrawDetails:"উলিওৱা ধনৰ বিৱৰণ",gstDetails:"কৰ",final:"চূড়ান্ত হিচাপ",finalBalance:"দিনৰ শেষত বাকী থকা ধন"};
const ne={choose:"आफ्नो भाषा छान्नुहोस्",language:"भाषा",continue:"अगाडि बढ्नुहोस्",login:"लगइन",signup:"साइन अप",home:"गृहपृष्ठ",profile:"व्यवसाय विवरण",ledger:"हिसाब किताब",daily:"दैनिक हिसाब",categories:"वर्गहरू",stock:"स्टक",sales:"बिक्री",service:"सेवा",expenses:"खर्च",collection:"सङ्कलन",withdraw:"निकासी",opening:"सुरुको मौज्दात",closing:"दिनको अन्तिम मौज्दात",salesProfit:"बिक्री नाफा",serviceProfit:"सेवा नाफा",totalExpenses:"जम्मा खर्च",investment:"लगानी",withdrawals:"निकासी रकम",gst:"तिर्न बाँकी कर",paidSales:"भुक्तानी प्राप्त बिक्री",qty:"बिक्री भएको परिमाण",profit:"नाफा / घाटा",cost:"खरिद लागत",amountPaid:"प्राप्त रकम",jobs:"सम्पन्न काम",statement:"दैनिक व्यवसायको हिसाब",date:"मिति:",summary:"दिनको कुल हिसाब",salesDetails:"बिक्री विवरण",serviceDetails:"सेवा विवरण",expenseDetails:"खर्च विवरण",withdrawDetails:"निकासी विवरण",gstDetails:"कर",final:"अन्तिम हिसाब",finalBalance:"दिनको अन्त्यमा बाँकी रकम"};
const ur={choose:"اپنی زبان منتخب کریں",language:"زبان",continue:"آگے بڑھیں",login:"لاگ اِن",signup:"سائن اَپ",home:"ہوم",profile:"کاروبار کی تفصیلات",ledger:"حساب کتاب",daily:"روزانہ حساب",categories:"اقسام",stock:"اسٹاک",sales:"فروخت",service:"خدمات",expenses:"اخراجات",collection:"وصولی",withdraw:"نکلوائی گئی رقم",opening:"ابتدائی بیلنس",closing:"دن کے آخر کا بیلنس",salesProfit:"فروخت کا منافع",serviceProfit:"خدمات کا منافع",totalExpenses:"کل اخراجات",investment:"سرمایہ کاری",withdrawals:"نکلوائی گئی رقوم",gst:"واجب الادا ٹیکس",paidSales:"رقم وصول شدہ فروخت",qty:"فروخت شدہ مقدار",profit:"منافع / نقصان",cost:"خرید لاگت",amountPaid:"وصول شدہ رقم",jobs:"مکمل کام",statement:"روزانہ کاروباری حساب",date:"تاریخ:",summary:"دن کا کل حساب",salesDetails:"فروخت کی تفصیل",serviceDetails:"خدمات کی تفصیل",expenseDetails:"اخراجات کی تفصیل",withdrawDetails:"رقم نکالنے کی تفصیل",gstDetails:"ٹیکس",final:"حتمی حساب",finalBalance:"دن کے اختتام پر باقی رقم"};

const legacy = {en,te,hi,ta,kn,ml,bn,mr,gu,pa,or,as,ne,ur};
const {codes: bundled, guides, labels} = window.KSShopCopy;
const extra = {
  kn:"ಭಾಷೆ ಲೋಡ್ ಆಗಲಿಲ್ಲ. ಮತ್ತೆ ಆರಿಸಿ.",
  ml:"ഭാഷ ലോഡ് ആയില്ല. വീണ്ടും തിരഞ്ഞെടുക്കുക.",
  mr:"भाषा लोड झाली नाही. पुन्हा निवडा.",
  bn:"ভাষা লোড হয়নি। আবার বাছুন।",
  pt:"Não foi possível carregar o idioma. Selecione de novo.",
  id:"Bahasa gagal dimuat. Silakan pilih lagi.",
  gu:"ભાષા લોડ થઈ નથી. ફરી પસંદ કરો.",
  pa:"ਭਾਸ਼ਾ ਲੋਡ ਨਹੀਂ ਹੋਈ। ਮੁੜ ਚੁਣੋ।",
  or:"ଭାଷା ଲୋଡ୍ ହେଲାନି। ପୁଣି ବାଛନ୍ତୁ।",
  as:"ভাষা লোড নহ’ল। আকৌ বাছক।",
  ne:"भाषा लोड भएन। फेरि रोज्नुहोस्।",
  ur:"زبان لوڈ نہیں ہوئی۔ دوبارہ چنیں۔",
  ar:"تعذر تحميل اللغة. اخترها مرة أخرى.",
  de:"Sprache nicht geladen. Bitte erneut auswählen.",
  it:"Lingua non caricata. Selezionala di nuovo.",
  tr:"Dil yüklenemedi. Yeniden seçin.",
  ms:"Bahasa gagal dimuatkan. Sila pilih lagi.",
  vi:"Không tải được ngôn ngữ. Hãy chọn lại.",
  doi:"भाशा लोड नेईं होई। फ्ही चुनो।",
  kok:"भास लोड जाली ना. परत वेंचात.",
  mai:"भाषा लोड नहि भेल। फेर चुनू।",
  sa:"भाषा न प्राप्ता। पुनः चिनुत।",
  brx:"रावखौ ल'ड खालामनो हायाखै। फिन सायख'।",
  ks:"زَبان آسہِ نہٕ لوڈ گٔمژ۔ دوبارٕ ژارِو۔",
  sd:"ٻولي لوڊ نه ٿي. ٻيهر چونڊيو.",
  mni:"লোন লোড তৌবা ঙমদ্রে। অমুক হন্না খল্লো।",
  sat:"ᱯᱟᱹᱨᱥᱤ ᱵᱟᱝ ᱞᱚᱰ ᱞᱮᱱᱟ ᱾ ᱫᱚᱦᱲᱟ ᱵᱟᱪᱷᱟᱣ ᱢᱮ ᱾"
};
// One list of display names for every picker. Only codes are persisted.
const registry = new Map([...langs,
  ["es","Español - Spanish"], ["fr","Français - French"],
  ["pt","Português (Brasil) - Portuguese"], ["id","Bahasa Indonesia - Indonesian"],
  ["ar","العربية - Arabic"], ["de","Deutsch - German"], ["it","Italiano - Italian"],
  ["tr","Türkçe - Turkish"], ["ms","Bahasa Melayu - Malay"], ["vi","Tiếng Việt - Vietnamese"]
]);
const codes = [...bundled, ...Object.keys(extra)];
const languages = codes.map(code => [code, registry.get(code)]);
const topics = {
  profile: ["Business Profile"], financialOverview: ["Overview","Financial Overview","Finance"],
  types: ["Categories","Manage Categories"], stock: ["Stock"], sales: ["Sales"],
  creditBook: ["Customer Credit Khata Book","Khata Book","Customer ledger","Customer Khata"],
  wanting: ["Wanting","Wanting list"], service: ["Service","Services & Work Manager"],
  expenses: ["Expenses"], collection: ["Collection","Collections","Collections Centre"],
  profitWithdraw: ["Withdrawals","Withdraw History"], ledger: ["Daily Ledger","Ledger"],
  reset: ["Reset center","Reset"], admin: ["Admin login","Admin access","Secure Admin Access"]
};
const aliases = {
  "loading withdrawal history…":"Loading withdrawal records…",
  "choose language":"Choose your language", "log in":"Login", "email":"Email address",
  "create account":"Sign up", "verify email address":"Verify your email address",
  "email verification":"Verify your email address", "email verification required":"Verify your email address",
  "verify mobile number":"Verify your mobile number", "six-digit email otp":"6-digit email code",
  "six-digit whatsapp otp":"6-digit WhatsApp code", "qty":"Quantity", "mobile number":"Phone number",
  "phone":"Phone number","customer phone":"Phone number","select type":"Select category",
  "product category":"Category", "product subcategory":"Subcategory", "device or service name":"Device / service name",
  "problem or work details":"Problem / work details", "collection date range":"Date range",
  "customer credit book":"Customer Credit Khata Book","current outstanding":"Outstanding",
  "receive payment":"Record Payment","reset customer khata book":"Reset Khata","remain":"Remaining",
  "daily business statement":"Daily Ledger Report","kharchasaathi · daily statement":"Daily Ledger",
  "operating expenses":"Total Expenses","sales investment / cost return":"Sales Investment Return",
  "home services":"Home Service", "appointments / bookings":"Appointment / Booking",
  "professional services":"Professional Service","projects / client work":"Project / Client Work",
  "classes / training":"Class / Training", "paid cash sales":"Cash sales","payment (−)":"Payment","credit (+)":"Credit"
};
const catalog = new Map(labels.map(row => [row[0].toLowerCase(),row.slice()]));
for (const [id, keys] of Object.entries(topics)) {
  for (const key of keys) catalog.set(key.toLowerCase(), bundled.map(code=>guides[code][id][0]));
}
for (const [alias, target] of Object.entries(aliases)) catalog.set(alias,catalog.get(target.toLowerCase()));
// Only load a selected pack. The guide and the app can share a request but
// must never share their selection or write an incomplete preference.
const requests = new Map();
const direction = code => ["ar","ur","ks","sd"].includes(code) ? "rtl" : "ltr";
const hasPack = code => Object.hasOwn(extra,code);
const hasText = value => typeof value==="string" && !!value.trim() && !value.includes("�");
async function readPack(code) {
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(), 10000);
  try {
    const response = await fetch("/js/locales/"+code+".json", {
      credentials:"omit", mode:"same-origin", signal:controller.signal
    });
    if (!response.ok) return false;
    const data = await response.json();
    if (data?.code!==code || !labels.every(([key])=>hasText(data.labels?.[key]))) return false;
    for (const id of Object.keys(guides.en)) {
      const row = data.topics?.[id];
      if (!Array.isArray(row) || row.length!==5 || !row.every(hasText)) return false;
    }
    // Alias entries already refer to the original rows. Populate one column
    // only after the whole pack passes, leaving bundled text untouched.
    const column = codes.indexOf(code);
    for (const [key] of labels) catalog.get(key.toLowerCase())[column]=data.labels[key];
    for (const [id,keys] of Object.entries(topics)) {
      for (const key of keys) catalog.get(key.toLowerCase())[column]=data.topics[id][0];
    }
    guides[code]=data.topics;
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
function prepare(code) {
  if (!codes.includes(code)) return Promise.resolve(false);
  if (guides[code]) return Promise.resolve(true);
  if (!hasPack(code)) return Promise.resolve(false);
  if (!requests.has(code)) requests.set(code,readPack(code).finally(()=>requests.delete(code)));
  return requests.get(code);
}
function showError(container,code) {
  const notice = container.querySelector(":scope > .ks-language-error");
  if (notice) notice.remove();
  if (!hasPack(code)) return;
  const status=document.createElement("div");
  status.className="ks-language-error";
  status.lang=code;
  status.dir=direction(code);
  status.setAttribute("role","alert");
  status.textContent=extra[code];
  container.prepend(status);
  setTimeout(()=>status.remove(),8000);
}
const oldKeys = new Map(Object.entries(en).map(([key,value])=>[value.toLowerCase(),key]));
let active = "en";
// The live Spark flow checks the signed-in shop. Retired invitation and
// enrollment instructions from older help packs must not be displayed.
const accessText = {
  "Use your shop email. Open the link we send you, then return here to finish setup.":"మీ షాపు ఈమెయిల్ ఇవ్వండి. మెయిల్‌లో వచ్చిన లింక్ తెరిచి, ఇక్కడికి తిరిగి వచ్చి నమోదు పూర్తి చేయండి.",
  "Open the link in your email, then come back and tap I Have Verified. Check Spam if the message is missing.":"ఈమెయిల్‌లో వచ్చిన లింక్ తెరిచి, ఇక్కడికి తిరిగి వచ్చి నిర్ధారించాను నొక్కండి. మెయిల్ రాకపోతే స్పామ్ ఫోల్డర్ చూడండి.",
  "Delivery could not be confirmed. Please resend the verification email.":"మెయిల్ వెళ్లినట్లు నిర్ధారణ కాలేదు. మళ్లీ పంపండి.",
  "Delivery could not be confirmed. Check your inbox or retry in one minute.":"మెయిల్ వచ్చిందో చూడండి. రాకపోతే ఒక నిమిషం తర్వాత మళ్లీ పంపండి.",
  "Could not complete registration. Try signing in or use the password reset link.":"నమోదు పూర్తి కాలేదు. లాగిన్ ప్రయత్నించండి లేదా పాస్‌వర్డ్ మార్చుకునే లింక్ వాడండి.",
  "If eligible, check your email for a reset link.":"అర్హత ఉంటే పాస్‌వర్డ్ మార్చే లింక్ మీ ఈమెయిల్‌కు వస్తుంది.",
  "Only the owner can enable admin access. Sign in with your existing shop account to check your access.":"యజమాని మాత్రమే అడ్మిన్ హక్కు ఇవ్వగలరు. మీ షాపు ఖాతాతో లాగిన్ అయి మీ హక్కు తనిఖీ చేయండి.",
  "This check applies only to the signed-in shop. It cannot create an admin account or change permissions.":"లాగిన్ అయిన షాపునే తనిఖీ చేస్తాం. ఇక్కడ కొత్త అడ్మిన్ ఖాతా సృష్టించడం లేదా హక్కులు మార్చడం కుదరదు.",
  "Sign in to check your access.":"మీ హక్కు చూడటానికి లాగిన్ అవండి.",
  "Ready to check this shop.":"ఈ షాపు హక్కు తనిఖీ చేయవచ్చు.",
  "Checking admin access…":"అడ్మిన్ హక్కును తనిఖీ చేస్తున్నాం…",
  "Admin access confirmed for this shop.":"ఈ షాపుకు అడ్మిన్ హక్కు ఉంది.",
  "Admin access is unavailable for this shop.":"ఈ షాపుకు అడ్మిన్ హక్కు అందుబాటులో లేదు.",
  "Could not confirm access. Please sign in again or retry.":"హక్కును నిర్ధారించలేకపోయాం. మళ్లీ లాగిన్ అవండి లేదా తిరిగి ప్రయత్నించండి.",
  "Verify your shop email before continuing.":"ముందు మీ షాపు ఈమెయిల్ నిర్ధారించండి.",
  "Open dashboard":"డ్యాష్‌బోర్డ్ తెరవండి"
};
for(const [text,translation] of Object.entries(accessText)){
  catalog.set(text.toLowerCase(),[text,translation]);
}
const adminSteps={
  en:["Check my admin access", "Only the owner can enable admin access for your shop."],
  te:["నా అడ్మిన్ హక్కు తనిఖీ చేయండి", "మీ షాపుకు అడ్మిన్ హక్కు యజమాని మాత్రమే ఇవ్వగలరు."],
  hi:["मेरा एडमिन अधिकार जाँचें", "सिर्फ़ मालिक आपकी दुकान को एडमिन अधिकार दे सकते हैं।"],
  ta:["என் நிர்வாகி அனுமதியைச் சரிபார்க்கவும்", "உங்கள் கடைக்கு உரிமையாளர் மட்டுமே நிர்வாகி அனுமதி வழங்க முடியும்."],
  es:["Consultar mi acceso de administrador", "Solo el propietario puede autorizar el acceso de administrador de tu tienda."],
  fr:["Vérifier mon accès administrateur", "Seul le propriétaire peut accorder cet accès à votre boutique."],
  kn:["ನನ್ನ ಅಡ್ಮಿನ್ ಪ್ರವೇಶ ಪರಿಶೀಲಿಸಿ", "ಮಾಲೀಕರು ಮಾತ್ರ ನಿಮ್ಮ ಅಂಗಡಿಗೆ ಅಡ್ಮಿನ್ ಪ್ರವೇಶ ನೀಡಬಹುದು."],
  ml:["എന്റെ അഡ്മിൻ അനുമതി പരിശോധിക്കുക", "ഉടമയ്ക്ക് മാത്രമേ നിങ്ങളുടെ കടയ്ക്ക് അഡ്മിൻ അനുമതി നൽകാനാകൂ."],
  mr:["माझा अॅडमिन प्रवेश तपासा", "फक्त मालक तुमच्या दुकानाला अॅडमिन अधिकार देऊ शकतात."],
  bn:["আমার অ্যাডমিন অধিকার যাচাই করুন", "শুধু মালিক আপনার দোকানকে অ্যাডমিন অধিকার দিতে পারেন।"],
  pt:["Verificar meu acesso de administrador", "Somente o proprietário pode dar acesso de administrador à sua loja."],
  id:["Periksa akses admin saya", "Hanya pemilik yang dapat memberikan akses admin untuk toko Anda."],
  gu:["મારો એડમિન અધિકાર તપાસો", "ફક્ત માલિક તમારી દુકાનને એડમિન અધિકાર આપી શકે છે."],
  pa:["ਮੇਰਾ ਐਡਮਿਨ ਅਧਿਕਾਰ ਜਾਂਚੋ", "ਸਿਰਫ਼ ਮਾਲਕ ਤੁਹਾਡੀ ਦੁਕਾਨ ਨੂੰ ਐਡਮਿਨ ਅਧਿਕਾਰ ਦੇ ਸਕਦਾ ਹੈ।"],
  or:["ମୋର ଆଡମିନ୍ ଅଧିକାର ଯାଞ୍ଚ କରନ୍ତୁ", "କେବଳ ମାଲିକ ଆପଣଙ୍କ ଦୋକାନକୁ ଆଡମିନ୍ ଅଧିକାର ଦେଇପାରିବେ।"],
  as:["মোৰ এডমিন অধিকাৰ পৰীক্ষা কৰক", "কেৱল মালিকেহে আপোনাৰ দোকানক এডমিন অধিকাৰ দিব পাৰে।"],
  ne:["मेरो एडमिन अधिकार जाँच गर्नुहोस्", "मालिकले मात्र तपाईंको पसललाई एडमिन अधिकार दिन सक्नुहुन्छ।"],
  ur:["میری ایڈمن رسائی چیک کریں", "صرف مالک آپ کی دکان کو ایڈمن رسائی دے سکتا ہے۔"],
  ar:["تحقق من صلاحية المشرف لحسابي", "يمكن للمالك وحده منح صلاحية المشرف لمتجرك."],
  de:["Meinen Adminzugriff prüfen", "Nur der Inhaber kann Ihrem Geschäft Adminzugriff gewähren."],
  it:["Verifica il mio accesso amministratore", "Solo il proprietario può concedere al tuo negozio l’accesso come amministratore."],
  tr:["Yönetici erişimimi kontrol et", "Mağazanıza yalnızca işletme sahibi yönetici erişimi verebilir."],
  ms:["Semak akses pentadbir saya", "Hanya pemilik boleh memberi akses pentadbir kepada kedai anda."],
  vi:["Kiểm tra quyền quản trị của tôi", "Chỉ chủ sở hữu mới có thể cấp quyền quản trị cho cửa hàng của bạn."],
  doi:["मेरा एडमिन अधिकार जाँचो", "सिर्फ मालक गै तुंदी दुकान गी एडमिन अधिकार देई सकदा ऐ।"],
  kok:["म्हजो अॅडमिन अधिकार तपासात", "फकत मालक तुमच्या दुकानाक अॅडमिन अधिकार दिवंक शकता."],
  mai:["हमर एडमिन अधिकार जाँचू", "मात्र मालिक अहाँक दोकान केँ एडमिन अधिकार दऽ सकैत छथि।"],
  sa:["मम प्रशासकाधिकारं परीक्षध्वम्", "केवलं स्वामी एव भवतः आपणाय प्रशासकाधिकारं दातुं शक्नोति।"],
  brx:["आंनि एडमिन मोनथाइखौ आनजाद खालाम", "बिगोमाल' नोंथांनि गलायाव एडमिन मोनथाइ होनो हायो।"],
  ks:["میٛون ایڈمِن اختیار چیک کٔرِو", "صرف مالِک ہیکہِ تُہندِس دۄکانس ایڈمِن اختیار دِتھ۔"],
  sd:["منهنجو ايڊمن اختيار چيڪ ڪريو", "صرف مالڪ توهان جي دڪان کي ايڊمن اختيار ڏئي سگهي ٿو."],
  mni:["ঐগী এডমিন এক্সেস চেক তৌরো", "মপু খক্তনা নখোয়গী দোকানদা এডমিন এক্সেস পীবা য়াই।"],
  sat:["ᱤᱧᱟᱜ ᱮᱰᱢᱤᱱ ᱟᱹᱭᱫᱟᱹᱨ ᱧᱮᱞ ᱢᱮ", "ᱢᱟᱹᱞᱤᱠ ᱜᱮ ᱟᱢᱟᱜ ᱫᱚᱠᱟᱱ ᱨᱮ ᱮᱰᱢᱤᱱ ᱟᱹᱭᱫᱟᱹᱨ ᱮ ᱮᱢ ᱫᱟᱲᱮᱭᱟᱜᱼᱟ᱾"]
};
catalog.set("check my admin access",codes.map(code=>adminSteps[code][0]));
function topic(id,code=active) {
  const parts=(codes.includes(code) && guides[code] ? guides[code] : guides.en)[id];
  if(id==="admin" && parts) return [...parts.slice(0,3),...(adminSteps[code] || adminSteps.en)];
  return parts?.map(line=>line.replace(/\{money:(\d+)\}/g,(_,amount)=>
    window.KSMoney?.format(amount)??amount));
}
function phrase(value, code=active) {
  if (code==="en" || !registry.has(code)) return value;
  const key=value.toLowerCase();
  const row=catalog.get(key);
  const match=row?.[codes.indexOf(code)];
  if (match) return match;
  const oldKey=oldKeys.get(key);
  return (oldKey && legacy[code]?.[oldKey]) || value;
}
function withCurrency(text){
  return text.replaceAll("{currency}",()=>window.KSMoney?.code||"");
}
function localize(text) {
  return withCurrency(translate(text));
}
function translate(text) {
  if(active==="en" || /^RESET(?: KHATA)?$/.test(text.trim())) return text;
  const base=text.trim().replace(/\s+/g," ");
  const saleStatus=base.match(/^(Paid|Credit) \((Cash|UPI|Credit)\)$/);
  if(saleStatus) {
    const [,status,method]=saleStatus;
    const label=phrase(status);
    return status===method ? label : label+" ("+phrase(method)+")";
  }
  const direct=phrase(base);
  if (direct!==base) return text.replace(text.trim(),()=>direct);
  // Preserve icons, required-field marks, report numbering, unit suffixes and counts.
  const [,before,word,after]=base.match(/^((?:\d+\.\s+|[^\p{L}\p{N}(]+\s*)?)(.*?)(\s*(?::|\*|\{currency\}|→|\(\d+\))?)$/u);
  const result=phrase(word);
  return result===word ? text : text.replace(text.trim(),()=>before+result+after);
}

// Snapshot only UI copy from the page template. Later data renderers may add
// arbitrary shop, category, product and customer names, even "Sales" or "Cash".
const skip=[
  "script,style,svg,noscript,code,pre,[contenteditable],[data-ks-language-select],#ksGuide",
  "#shopLabel,#emailTag,#clockDate,#clockTime,#svcWorkType,#svcServiceCategory,#stockSaleMeta",
  ".cb-customer-row,.ks-review,.ks-chip,#toolUses,#toolIntro,#toolName,#ribbon,#shelf",
  "#businessTool span,#openTool span,#languageCode"
].join(",");
const uiControls=[
  ".ks-setup-brand small",".ks-setup-foot","#cbCustomerForm .cb-action-head p",".cb-due small",
  ".cb-payment-due small",".cb-profile-head .cb-kicker",".category-usage-item",".category-subcategory-heading span",
  ".ks-auth #emailMsg",".ks-auth #phoneMsg",".ks-auth #msg","#salesTable .status-credit","#salesTable .status-paid",
  "#stockTable tbody td[colspan='7']","#collectionHistory td[colspan='5']",
  "button:not(.ks-chip,.cb-customer-row,[data-category-suggestion])","thead th","[data-ks-copy]",
  ".cb-action-form label",".cb-action-head h3",".cb-action-head .cb-kicker",".cb-action-form option[value]",
  "#ksSetupStep h2","#ksSetupStep label","#ksSetupStep .ks-choice b","#ksSetupOverlay .ks-setup-actions button",
  ".ks-setup-desc","#stockSaleReviewDetails strong",".ledger-section-title h4",".ledger-empty",
  ".ledger-report-head h3",".ledger-report-head>strong",".ledger-kpi span",".ledger-calc-row span",
  ".ledger-section-total","option[value='']","#saleType option[value='all']","#filterType option[value='all']"
].join(",");
const slots=new Map();
function remember(node,initial=false) {
  const p=node.parentElement;
  if(!p || !node.nodeValue.trim() || p.closest("textarea") || p.closest(skip)) return;
  if(p.matches("option:not([value])")) return; // text is its submitted value
  if(initial && p.closest("tbody") && !p.matches(uiControls)) return;
  if(!initial && !p.matches(uiControls)) return;
  if(!initial && p.matches("button") && p.closest("#typeList") && !p.matches("[data-add-subcategory], [data-action]")) return;
  if(slots.has(node) || !node.isConnected) return;
  const original=node.nodeValue;
  const source=p.matches('#stockTable button') && original.trim()==="Credit" ? "Credit sale" :
    p.matches('[data-module="profitWithdraw"]') ? "Withdrawals" : original;
  const localized=active==="en" ? withCurrency(original) : localize(source);
  if(!/\p{L}/u.test(source)) return;
  slots.set(node,{original,source,rendered:localized});
  if(localized!==original) node.nodeValue=localized;
}
const attrSlots=[];
function scan(root,initial=false) {
  if(root.nodeType===Node.TEXT_NODE) { remember(root,initial); return; }
  if(root.nodeType!==Node.ELEMENT_NODE || root.closest(skip)) return;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()) remember(walker.currentNode,initial);
  if(!initial) return;
  // Service records use option.textContent as the original item description.
  // Localize only the visible label so old and new records stay compatible.
  for(const option of root.querySelectorAll("#svcWorkType option")) {
    attrSlots.push({element:option,key:"label",original:option.textContent,rendered:null});
  }
  for(const element of root.querySelectorAll("[placeholder],[aria-label],[title]")){
    if(element.closest("svg,#ksGuide,.tool-object")) continue;
    for(const key of ["placeholder","aria-label","title"]){
      const original=element.getAttribute(key);
      if(original) attrSlots.push({element,key,original,rendered:original});
    }
  }
}
function apply() {
  for(const [node,slot] of slots){
    if(!node.isConnected || node.nodeValue!==slot.rendered){ slots.delete(node); continue; }
    slot.rendered=active==="en" ? withCurrency(slot.original) : localize(slot.source);
    if(node.nodeValue!==slot.rendered) node.nodeValue=slot.rendered;
  }
  for(const slot of attrSlots){
    const {element,key}=slot;
    if(element.getAttribute(key)!==slot.rendered) continue;
    slot.rendered=localize(slot.original);
    if(element.getAttribute(key)!==slot.rendered) element.setAttribute(key,slot.rendered);
  }
}
function url(path) {
  if(active==="en") return path;
  const link=new URL(path,location.href);
  link.searchParams.set("lang",active);
  return link.pathname+link.search+link.hash;
}
const publicLinks=new Map();
let change=0, account=null, explicit=false, selection=0;
let pendingChoice=null;
const query=new URLSearchParams(location.search).get("lang");
const initialCode=codes.includes(query) ? query : "en";
function pref(uid) {
  return window.db.collection("users").doc(uid).collection("settings").doc("preferences");
}
async function save(code) {
  const uid=window.auth?.currentUser?.uid;
  if(!uid || !window.db || !registry.has(code)) return false;
  if (hasPack(code) && !guides[code]) {
    const current=selection;
    if (!await prepare(code) || current!==selection || uid!==window.auth?.currentUser?.uid) return false;
  }
  try{
    await pref(uid).set({language:code,languageUpdatedAt:Date.now()},{merge:true});
    return true;
  } catch { console.warn("Language preference save failed"); return false; }
}
function selectLanguage(select,code) {
  if(!select.options.length){
    for(const [value,name] of languages) select.add(new Option(name,value));
    select.addEventListener("change",()=>set(select.value));
  }
  select.value=code;
}
async function set(code,persist=true) {
  if(!registry.has(code)) code="en";
  const serial=++selection;
  const uid=window.auth?.currentUser?.uid;
  if(persist) change++;
  const selectors=document.querySelectorAll("[data-ks-language-select]");
  pendingChoice=null;
  document.body.querySelector(":scope > .ks-language-error")?.remove();
  if(hasPack(code) && !guides[code]) {
    const request=prepare(code);
    if(persist) pendingChoice=request;
    selectors.forEach(el=>el.setAttribute("aria-busy","true"));
    const ok=await request;
    if(serial!==selection) return false;
    pendingChoice=null;
    if(!ok) {
      selectors.forEach(el=>{
        el.removeAttribute("aria-busy");
        selectLanguage(el,active);
      });
      showError(document.body,code);
      return false;
    }
  }
  if(persist) explicit=true;
  active=code;
  document.documentElement.lang=code;
  document.documentElement.setAttribute("translate","no");
  document.documentElement.dir=direction(code);
  for(const [link,path] of publicLinks) link.setAttribute("href",url(path));
  apply();
  selectors.forEach(el=>{
    el.removeAttribute("aria-busy");
    selectLanguage(el,code);
  });
  window.dispatchEvent(new CustomEvent("ks-language-changed",{detail:{language:code}}));
  if(persist && uid===window.auth?.currentUser?.uid) return save(code);
}
async function load(user) {
  const uid=user?.uid || null;
  if(account===uid) return;
  if(account) { explicit=false; set("en",false); }
  account=uid;
  const serial=++change;
  if(!uid || !window.db || explicit || pendingChoice) return;
  try{
    const snap=await pref(uid).get();
    if(serial!==change || window.auth?.currentUser?.uid!==uid || explicit) return;
    const saved=snap.exists && snap.data()?.language;
    if(saved && registry.has(saved)) await set(saved,false);
  } catch { console.warn("Language preference load failed"); }
}
function init() {
  for(const link of document.querySelectorAll("a[href]")){
    const path=link.getAttribute("href");
    if(/^\/(index|login|signup|reset-password|verify-email|admin)\.html$/.test(path)) publicLinks.set(link,path);
  }
  document.querySelectorAll("[data-ks-language-select]").forEach(el=>selectLanguage(el,initialCode));
  set(initialCode,false);
  new MutationObserver(records=>{
    for(const record of records){
      if(record.target.closest(skip)) continue;
      for(const node of record.addedNodes) scan(node);
    }
    if(records.some(r=>r.removedNodes.length && !r.target.closest(skip))) {
      for(const node of slots.keys()) if(!node.isConnected) slots.delete(node);
    }
  }).observe(document.body,{subtree:true,childList:true});
  if(window.auth?.onAuthStateChanged) window.auth.onAuthStateChanged(load);
  else load(window.auth?.currentUser);
}
window.KSLanguage={
  languages,direction,set,get:()=>active,phrase,topic,url,apply,save,prepare,showError,
  async saveChoice() {
    const serial=selection;
    if (pendingChoice && !await pendingChoice) return false;
    return serial===selection && explicit ? save(active) : false;
  },
  isReviewed:code=>codes.includes(code),fallback:"English",
  t:key=>en[key] ? phrase(en[key]) : key
};
// The script is after the page template and before the business renderers.
scan(document.body,true);
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init,{once:true});
else init();
})();
