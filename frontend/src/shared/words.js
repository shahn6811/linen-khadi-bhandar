let lang = new URLSearchParams(location.search).get("lang");
try {
  lang ||= localStorage.getItem("language");
} catch {}
export const hi = (lang || navigator.language).split("-")[0] === "hi";
document.documentElement.lang = hi ? "hi" : "en";
const dict = new Map(
  `Delivery details|डिलीवरी का पता
Test only. Use fictional delivery details. No payment or shipment will be made.|यह सिर्फ़ परीक्षण है। काल्पनिक पता भरें। कोई भुगतान या डिलीवरी नहीं होगी।
Test order ·|टेस्ट ऑर्डर ·
No money was charged.|कोई पैसा नहीं काटा गया।
Delivery ·|डिलीवरी ·
Refresh status|स्थिति फिर देखें
Order unavailable. Contact the shop.|ऑर्डर नहीं मिला। दुकान से संपर्क करें।
Delivery is unavailable for this PIN code.|इस पिन कोड पर डिलीवरी उपलब्ध नहीं है।
Continue to Razorpay →|Razorpay पर जाएँ →
Prepaid order. We check delivery availability before payment.|पहले भुगतान करना होगा। भुगतान से पहले हम डिलीवरी की उपलब्धता जाँचते हैं।
Delivery, returns & privacy|डिलीवरी, वापसी और गोपनीयता
Delivery & checkout|डिलीवरी और चेकआउट
Delivery PIN codes|डिलीवरी पिन कोड
Delivery, returns & privacy policies|डिलीवरी, वापसी और गोपनीयता की शर्तें
Shipping per order (₹)|प्रति ऑर्डर डिलीवरी शुल्क (₹)
Delivery fees and PIN codes are saved separately for preview, test and live stores.|पूर्वावलोकन, परीक्षण और लाइव दुकान की डिलीवरी दर और पिन अलग सहेजे जाते हैं।
Separate codes with commas. Leave blank to allow any valid PIN in preview.|पिन को अल्पविराम से अलग करें। पूर्वावलोकन में सभी पिन स्वीकार करने के लिए खाली छोड़ें।
Set up your dashboard|अपना डैशबोर्ड बनाएँ
Create a private password of at least 12 characters. Save it in your password manager.|कम से कम 12 अक्षरों का पासवर्ड बनाकर पासवर्ड मैनेजर में सहेजें।
Passwords must match.|दोनों पासवर्ड एक जैसे होने चाहिए।
Updated|अपडेट
items|उत्पाद
orders|ऑर्डर
pcs|पीस
/ m|/ मी
Sample ·|नमूना ·
· Sample|· नमूना
Upload photo|फ़ोटो अपलोड करें
Replace photo|फ़ोटो बदलें
Take cover photo|मुख्य फ़ोटो खींचें
Add detail photo|अन्य फ़ोटो जोड़ें
Category|श्रेणी
Price (₹ /|कीमत (₹ /
Packed weight (g /|पैकिंग सहित वज़न (ग्राम /
metre|मीटर
piece|पीस
Lower display numbers appear first. Customers can filter by product type.|छोटी संख्या पहले दिखती है। ग्राहक प्रकार के अनुसार उत्पाद चुन सकते हैं।
Cut lengths in metres|कट की लंबाई मीटर में
Sizes shown in the shop|दुकान में दिखने वाले साइज़
Separate lengths with commas. Use half-metre steps.|लंबाई अल्पविराम से अलग करें। आधे मीटर के अंतराल का उपयोग करें।
Separate sizes with commas. Removed sizes retain their stock and are hidden from customers.|साइज़ अल्पविराम से अलग करें। हटाए गए साइज़ का स्टॉक सुरक्षित रहेगा।
Available stock|उपलब्ध स्टॉक
Roll length (m)|थान की लंबाई (मीटर)
All cut lengths share this roll.|सभी कट इसी थान से निकलेंगे।
Use a separate SKU for each colour.|हर रंग के लिए अलग SKU रखें।
Update stock|स्टॉक सहेजें
Width and composition|चौड़ाई और बनावट
Choose|चुनें
size|साइज़
length|लंबाई
Show more|और देखें
Show|देखें
Showing|दिखाए गए
of|/
pieces|उत्पाद
Explore fabrics|कपड़े देखें
Explore ready-made|रेडीमेड देखें
Linen & khadi · Ready-made|लिनन और खादी · रेडीमेड
Relaxed cuts and breathable weaves for warm days.|गर्मी के दिनों के लिए आरामदेह और हवादार कपड़े।
Choose a weave, a shade and the length you need.|अपनी पसंद की बुनाई, रंग और लंबाई चुनें।
Fabric cut lengths|कट की लंबाई
Choosing your size|साइज़ कैसे चुनें
Customer care|ग्राहक सेवा
Shop|दुकान
Policies & privacy|नीतियाँ और गोपनीयता
Back to top ↑|ऊपर जाएँ ↑
Check PIN code|पिन कोड जाँचें
Outside our delivery area|डिलीवरी क्षेत्र से बाहर
This is a private preview. No items are shipped.|यह निजी परीक्षण है। सामान नहीं भेजा जाएगा।
Check measurements with the shop before ordering.|खरीदने से पहले दुकान से माप की पुष्टि करें।
Each quantity is a separate cut from the same roll.|हर पीस उसी थान से अलग काटा जाएगा।
Select a cut length on the product page. Two cuts of 2 metres means two separate pieces. Check the fabric width and your pattern with your tailor before ordering.|उत्पाद पृष्ठ पर लंबाई चुनें। दो मीटर के दो कट अलग-अलग मिलेंगे। पहले दर्ज़ी से चौड़ाई और डिज़ाइन की पुष्टि करें।
Compare the measurements in each garment’s size guide with a similar piece that fits you well. If measurements are missing, contact the shop before ordering.|साइज़ गाइड के माप अपने सही फिट वाले परिधान से मिलाएँ। माप न दिखे तो दुकान से संपर्क करें।
Save to publish changes to the shop. Open pages refresh automatically.|बदलाव दिखाने के लिए सहेजें। खुले पृष्ठ अपने आप अपडेट होंगे।
Choose a landscape photo with the subject on the right. Check the crop on your phone.|चौड़ी फ़ोटो चुनें जिसमें उत्पाद दाईं तरफ़ हो। फ़ोन पर जाँचें।
WhatsApp number (91 + 10 digits)|WhatsApp नंबर (91 के बाद 10 अंक)
Banner|बैनर
Collection label|संग्रह का नाम
Headline|शीर्षक
Italic phrase in headline|शीर्षक का तिरछा हिस्सा
Button text|बटन का नाम
Button opens|बटन से खोलें
Change photo|फ़ोटो बदलें
Add photo|फ़ोटो जोड़ें
Remove|हटाएँ
Preview photo · Replace or remove before launch.|लाइव होने से पहले यह नमूना फ़ोटो हटाएँ या बदलें।
Product saved|उत्पाद सहेजा गया
Store settings published|सेटिंग्स प्रकाशित हुईं
Order updated|ऑर्डर अपडेट हुआ
Home slider updated|स्लाइडर अपडेट हुआ
Courier and tracking number|कूरियर और ट्रैकिंग नंबर
To pack|पैक करना है
Pending|लंबित
Refund test order|टेस्ट ऑर्डर के पैसे लौटाएँ
Recent activity|हाल की गतिविधि
Update password|पासवर्ड बदलें
Confirm new password|नया पासवर्ड दोहराएँ
Search pieces by name or SKU|नाम या SKU खोजें
Pin up to six pieces in the order you want shoppers to see them. The remaining places fill automatically by display order. Hidden and sold-out items are skipped.|छह उत्पाद तक पिन करें। बाकी जगह अपने आप भरेगी। छिपे या बिक चुके उत्पाद नहीं दिखेंगे।
Pinned ·|पिन किए ·
Order cancelled|ऑर्डर रद्द
Refund completed|पैसे वापस किए गए
Awaiting payment confirmation|भुगतान की पुष्टि बाकी है
Try again|फिर कोशिश करें
The store is offline.|दुकान से कनेक्शन नहीं है।
Checkout is temporarily paused.|फ़िलहाल ऑर्डर बंद हैं।
Reconnect before checking out.|ऑर्डर से पहले इंटरनेट से जुड़ें।
Stock has changed. Reduce the quantity before checkout.|स्टॉक बदल गया। ऑर्डर से पहले मात्रा कम करें।
Please review your bag.|कृपया अपना बैग जाँचें।
Pause slideshow|स्लाइड रोकें
Play slideshow|स्लाइड चलाएँ
Next featured product|अगला उत्पाद
Previous featured product|पिछला उत्पाद
Enlarge photo|फ़ोटो बड़ी करें
Our shop in Dildar Nagar brings together two ways to wear linen and khadi. Choose a cut from the roll for your tailor, or find your size in our collection of shirts, tunics and kurtas.|दिलदार नगर की हमारी दुकान में लिनन और खादी के थान से अपनी पसंद की लंबाई कटवाएँ या अपने साइज़ की शर्ट, ट्यूनिक और कुर्ते चुनें।
Duplicate product|उत्पाद की कॉपी बनाएँ
Back in stock ·|फिर उपलब्ध ·
My account|मेरा खाता
Customer sign in|ग्राहक लॉग इन
Create account|खाता बनाएँ
Username|यूज़रनेम
Use existing account|पहले से बने खाते से लॉग इन करें
Use a username and a password of at least 12 characters. Guest checkout is still available.|यूज़रनेम और कम से कम 12 अक्षरों का पासवर्ड चुनें। बिना खाते के भी खरीद सकते हैं।
Saved addresses|सहेजे गए पते
Add address|पता जोड़ें
Street address|गली और मकान
Email|ईमेल
Enter manually|खुद भरें
Cancel|रद्द करें
Save address|पता सहेजें
Stock alerts|स्टॉक की सूचना
My orders|मेरे ऑर्डर
Orders placed while signed in appear here.|लॉग इन करके दिए गए ऑर्डर यहाँ दिखेंगे।
Write review|समीक्षा लिखें
Edit review|समीक्षा बदलें
Review|समीक्षा
Submit review|समीक्षा भेजें
Rating|रेटिंग
Published anonymously after approval.|मंज़ूरी के बाद बिना नाम के दिखेगा।
Customer reviews|ग्राहकों की राय
No reviews yet.|अभी कोई समीक्षा नहीं है।
Verified purchase|सत्यापित खरीद
Coupon code|कूपन कोड
Apply|लगाएँ
Enable device alerts|सूचनाएँ चालू करें
Device alerts enabled|सूचनाएँ चालू हैं
Notify me|सूचना दें
Stop alert|सूचना बंद करें
Sign in for alerts|सूचना के लिए लॉग इन करें
Available|उपलब्ध
Waiting|प्रतीक्षा में
Bulk inventory|एक साथ बदलाव
Coupons|कूपन
Reviews|समीक्षाएँ
Reports|रिपोर्ट
Staff|कर्मचारी
Scan barcode|बारकोड स्कैन करें
Scan photo|फ़ोटो स्कैन करें
Staff sign in|कर्मचारी लॉग इन
Owner sign in|मालिक लॉग इन
Staff username|कर्मचारी का नाम
Role|भूमिका
Dispatch|प्रेषण
Create staff account|कर्मचारी खाता बनाएँ
Revoke|हटाएँ
Cost per unit|प्रति इकाई लागत
Save selected ·|चुने उत्पाद सहेजें ·
Apply to selected|चुने उत्पादों पर लगाएँ
Common price ₹|एक कीमत ₹
Minimum ₹|न्यूनतम ₹
Discount %|छूट %
Save coupon|कूपन सहेजें
Approve|मंज़ूर करें
Hide|छिपाएँ
From|शुरू
Through|तक
Sales|बिक्री
Expenses|खर्च
Discounts|छूट
Estimated profit|अनुमानित लाभ
Incomplete|अधूरा
Recorded product costs|दर्ज लागत
Add expense|खर्च जोड़ें
Expense description|खर्च का विवरण
Amount ₹|राशि ₹
Date|तारीख
Save expense|खर्च सहेजें
Order notifications|ऑर्डर की सूचना
Changes saved|बदलाव सहेजे गए
Home|होम
Browse|खरीदें
Find|खोज
Wishlist|पसंद
Cart|बैग
Install app|ऐप इंस्टॉल करें
Private preview · No real payments|निजी पूर्वावलोकन · असली भुगतान नहीं होगा
Shop all|सभी देखें
Our story|हमारी कहानी
Fabrics|कपड़े
Ready-made|रेडीमेड
Fabric|कपड़ा
Featured pieces|खास उत्पाद
View product|उत्पाद देखें
per metre|प्रति मीटर
Sample|नमूना
The collection|हमारा संग्रह
All pieces|सभी उत्पाद
Filters|फ़िल्टर
Sort by|क्रम
Price ↑|कम कीमत
Price ↓|अधिक कीमत
All types|सभी प्रकार
In stock|उपलब्ध
Search|खोजें
Search fabrics and garments|कपड़े और परिधान खोजें
No matches found.|कोई उत्पाद नहीं मिला।
Search collection|संग्रह खोजें
Menu|मेन्यू
Saved|पसंदीदा
Saved pieces|पसंद के उत्पाद
Tap a heart to save a piece.|पसंद में जोड़ने के लिए दिल दबाएँ।
Bag|बैग
Close|बंद करें
Recently viewed|हाल ही में देखे गए
The Everyday Edit|हर दिन का अंदाज़
Everyday|हर दिन
Shop ready-made|रेडीमेड खरीदें
Shop fabrics|कपड़े खरीदें
Cloth by the metre|मीटर से कपड़ा
Fabric by the metre|मीटर से कपड़ा
Buying guide|खरीदारी गाइड
Ready-made garments|रेडीमेड कपड़े
Delivery & returns|डिलीवरी और वापसी
Contact us|संपर्क करें
Track order|ऑर्डर देखें
Order ID|ऑर्डर आईडी
Check status|स्थिति देखें
Enter the order ID from your confirmation.|पुष्टि संदेश से ऑर्डर आईडी भरें।
Product details|उत्पाद की जानकारी
Colour ·|रंग ·
Select size|साइज़ चुनें
Select cut length|लंबाई चुनें
available in this size|इस साइज़ में उपलब्ध
m left on roll|मीटर बाकी
m|मी
/ metre|/ मीटर
Delivery PIN|डिलीवरी पिन
6 digits|6 अंक
10 digits|10 अंक
Delivery available|डिलीवरी उपलब्ध है
Confirm delivery at checkout|चेकआउट पर डिलीवरी जाँचें
Delivery unavailable for this PIN code|इस पिन कोड पर डिलीवरी नहीं है
Buy now|अभी खरीदें
Add to bag|बैग में जोड़ें
Unavailable|उपलब्ध नहीं
Share on WhatsApp|WhatsApp पर साझा करें
Ask on WhatsApp|WhatsApp पर पूछें
Size guide|साइज़ गाइड
Fabric details|कपड़े की जानकारी
Care instructions|देखभाल
Copy product link|लिंक कॉपी करें
Link copied|लिंक कॉपी हुआ
Preview only. No items will be shipped.|सिर्फ़ परीक्षण है। सामान नहीं भेजा जाएगा।
Your bag|आपका बैग
Your bag is empty.|आपका बैग खाली है।
Continue shopping|खरीदारी जारी रखें
Checkout →|चेकआउट →
Checkout|चेकआउट
Edit bag|बैग बदलें
Total ·|कुल ·
Shipping ·|डिलीवरी शुल्क ·
Full name|पूरा नाम
Mobile number|मोबाइल नंबर
Street, city and state|पता, शहर और राज्य
House number and street|मकान नंबर और सड़क
PIN code|पिन कोड
City|शहर
State|राज्य
Email for order updates|ऑर्डर के लिए ईमेल
Simulate successful payment|सफल भुगतान का परीक्षण
Simulate failed payment|असफल भुगतान का परीक्षण
Place test order|टेस्ट ऑर्डर करें
Pay with Razorpay|Razorpay से भुगतान करें
I agree to the delivery, returns and privacy terms.|मैं डिलीवरी, वापसी और गोपनीयता की शर्तों से सहमत हूँ।
Order confirmed|ऑर्डर की पुष्टि हुई
Order status|ऑर्डर की स्थिति
Back to shop|दुकान पर लौटें
Print order summary|ऑर्डर प्रिंट करें
Delivery|डिलीवरी
Payment received|भुगतान मिला
Test payment confirmed|टेस्ट भुगतान सफल
Shop manager|दुकान प्रबंधन
Store overview|दुकान का सारांश
View shop|दुकान देखें
Settings|सेटिंग्स
Store settings|दुकान की सेटिंग्स
Private preview|निजी पूर्वावलोकन
Password|पासवर्ड
Confirm password|पासवर्ड दोहराएँ
Create password|पासवर्ड बनाएँ
Sign in|लॉग इन करें
Sign out|लॉग आउट
Sign in to manage products and orders.|उत्पाद और ऑर्डर सँभालने के लिए लॉग इन करें।
← Back to the store|← दुकान पर लौटें
Visible products|दिख रहे उत्पाद
Low stock|कम स्टॉक
New orders|नए ऑर्डर
To ship|भेजने हैं
Home slider|होम स्लाइडर
Manage|प्रबंधित करें
Products|उत्पाद
Product|उत्पाद
Stock|स्टॉक
Orders|ऑर्डर
Add product|उत्पाद जोड़ें
Edit product|उत्पाद बदलें
Adjust stock|स्टॉक बदलें
Name or SKU|नाम या SKU
All|सभी
Visible|दिख रहा है
Hidden|छिपा है
Visibility|दृश्यता
Price|कीमत
Product name|उत्पाद का नाम
Product type|उत्पाद का प्रकार
Display order|दिखाने का क्रम
Colour|रंग
Price (₹ / piece)|कीमत (₹ / पीस)
Price (₹ / metre)|कीमत (₹ / मीटर)
Save changes|बदलाव सहेजें
Save stock|स्टॉक सहेजें
Create product|उत्पाद बनाएँ
Show in storefront|दुकान में दिखाएँ
Product description, measurements & care|विवरण, माप और देखभाल
Description|विवरण
Use auto order|स्वचालित क्रम
Save slider|स्लाइडर सहेजें
Search pieces by name or SKU|नाम या SKU खोजें
Shop details|दुकान का विवरण
Shop name|दुकान का नाम
Shop location|दुकान का पता
Customer care contact|ग्राहक सेवा संपर्क
Announcement|घोषणा
Home page|मुख्य पृष्ठ
Save store settings|सेटिंग्स सहेजें
Pause checkout|ऑर्डर रोकें
Account security|खाते की सुरक्षा
Change password|पासवर्ड बदलें
Current password|वर्तमान पासवर्ड
New password|नया पासवर्ड
New|नया
Paid|भुगतान मिला
Packed|पैक हुआ
Shipped|भेजा गया
Delivered|पहुँच गया
Refunded|पैसे वापस
Cancelled|रद्द
Order details|ऑर्डर विवरण
Mark packed|पैक हुआ
Mark shipped|भेज दिया
Mark delivered|पहुँच गया
Cancel order|ऑर्डर रद्द करें
Refresh|फिर लोड करें
Linen Kurta White|सफेद लिनन कुर्ता
Teal Embroidered Kurta|कढ़ाई वाला फिरोज़ी कुर्ता
Sage Camp Shirt|हल्की हरी शर्ट
Indigo Linen|नील रंग का लिनन
Rust Belted Dress|बेल्ट वाली गेरुआ ड्रेस
Maroon Band Collar Kurta|मैरून बंद गले का कुर्ता
White|सफेद
Teal|फिरोज़ी
Blue|नीला
Green|हरा
Black|काला
Red|लाल
Quick add|बैग में जोड़ें
New arrivals|नए उत्पाद
Choose length|लंबाई चुनें
Choose size|साइज़ चुनें
Shop by category|श्रेणी के अनुसार खरीदें
The ready-to-wear edit|रेडीमेड संग्रह
Unstitched · by the metre|बिना सिला कपड़ा · प्रति मीटर
White linen fabric|सफेद लिनन कपड़ा
Unstitched fabric · Any garment shown is a styling reference.|बिना सिला कपड़ा · तस्वीर में पोशाक केवल सिलाई का उदाहरण है।
Next look|अगला उत्पाद
Up next|आगे देखें
From the roll|थान से
Choose your cloth, select a cut length and see the price for your piece.|कपड़ा और लंबाई चुनें और अपने टुकड़े की कीमत देखें।
Linen & khadi|लिनन और खादी
Reviewed by customers|ग्राहकों की पसंद
Help & support|सहायता और संपर्क
Contact us →|संपर्क करें →
Payment|भुगतान
Confirmation|पुष्टि
Continue to payment|भुगतान की ओर बढ़ें
← Edit delivery|← पता बदलें
Continue to Razorpay to choose your payment method.|भुगतान का तरीका चुनने के लिए Razorpay खोलें।
Online payment · Preview|ऑनलाइन भुगतान · परीक्षण
Private preview · No money will be charged.|निजी परीक्षण · कोई राशि नहीं काटी जाएगी।
Testing options|परीक्षण विकल्प
Payment simulation|परीक्षण भुगतान
Order placed|ऑर्डर दर्ज हुआ
Order summary|ऑर्डर का सारांश
Previous|पिछला
Next|अगला
Account|खाता
Delivery|डिलीवरी
Explore fabrics|कपड़े देखें
Notifications|सूचनाएँ
No updates yet|अभी कोई नई सूचना नहीं
Test device notification|परीक्षण सूचना भेजें
Enable on each device to receive background alerts.|बैकग्राउंड सूचनाओं के लिए हर उपकरण पर अनुमति दें।
Test requested. Check system notification settings if hidden.|परीक्षण का अनुरोध किया गया। सूचना न दिखे तो उपकरण की सेटिंग जाँचें।
Notifications blocked. Allow them in browser site settings.|सूचनाएँ बंद हैं। ब्राउज़र की साइट सेटिंग में अनुमति दें।
Enter a six-digit PIN starting with 1–9.|1 से 9 के बीच शुरू होने वाला छह अंकों का पिन भरें।
PIN format accepted. Courier availability is not checked in preview.|पिन का प्रारूप सही है। परीक्षण में कूरियर की उपलब्धता नहीं जाँची जाती।
In delivery area. Courier confirmed at checkout.|डिलीवरी क्षेत्र में है। चेकआउट पर कूरियर की पुष्टि होगी।
Signed-in buyers can review delivered orders. Reviews appear after approval.|लॉग इन करके मिले हुए ऑर्डर की समीक्षा करें। स्वीकृति के बाद समीक्षा दिखेगी।
Go to my orders|मेरे ऑर्डर देखें
Sign in to review|समीक्षा के लिए लॉग इन करें
Enter a code from the shop. One coupon per order.|दुकान से मिला कोड भरें। प्रति ऑर्डर एक कूपन।
No coupons yet. Save a code above to activate it.|अभी कोई कूपन नहीं है। ऊपर कोड सहेजकर सक्रिय करें।
Uptime in minutes ·|सर्वर चालू हुए मिनट ·
Requests since restart ·|शुरू होने से अब तक अनुरोध ·
Server errors ·|सर्वर की त्रुटियाँ ·
Pending emails ·|लंबित ईमेल ·
Backup failed ·|बैकअप विफल ·
Cash on delivery ·|डिलीवरी पर भुगतान ·
Requests|अनुरोध
Customers|ग्राहक सूची
Purchases|खरीद
Stock history|स्टॉक इतिहास
Import CSV|CSV आयात
Store rules|दुकान के नियम
Valid from (IST)|आरंभ तिथि (भारतीय समय)
No requests yet|अभी कोई अनुरोध नहीं है
Reply to customer|ग्राहक को जवाब दें
Confirm cancellation and restock|रद्द करने और स्टॉक में वापसी की पुष्टि करें
Items received and inspected|सामान मिला और जाँच लिया
Complete and adjust stock|पूरा करें और स्टॉक बदलें
Decline|अस्वीकार करें
Customer segment|ग्राहक वर्ग
No purchases|खरीद नहीं की
Repeat buyers|नियमित ग्राहक
No registered customers|कोई पंजीकृत ग्राहक नहीं
Private note|निजी टिप्पणी
Save note|टिप्पणी सहेजें
Supplier|आपूर्तिकर्ता
Quantity|मात्रा
Unit cost|इकाई लागत
Receive stock and update cost|स्टॉक लें और लागत बदलें
No adjustments yet|अभी कोई बदलाव नहीं
Use UTF-8 CSV with up to 100 new products. Avoid commas in names. Add photos before publishing.|UTF-8 CSV में 100 तक नए उत्पाद रखें। नाम में अल्पविराम न लगाएँ। प्रकाशित करने से पहले फ़ोटो जोड़ें।
Download template|नमूना डाउनलोड करें
Choose CSV|CSV चुनें
Check CSV rows.|CSV की पंक्तियाँ जाँचें।
Import hidden drafts ·|छिपे मसौदे आयात करें ·
COD maximum ₹ · 0 disables|डिलीवरी पर भुगतान की सीमा ₹ · 0 से बंद
Estimated days · 0 hides|अनुमानित दिन · 0 से छिपाएँ
Low stock threshold|कम स्टॉक की सीमा
Included GST % · practice only|शामिल GST % · केवल परीक्षण
COD PIN codes · blank allows all served areas|डिलीवरी पर भुगतान के पिन कोड · खाली होने पर सभी सेवा क्षेत्र
Seller and address|विक्रेता और पता
Save rules|नियम सहेजें
System health|सिस्टम की स्थिति
Last automatic backup ·|पिछला स्वचालित बैकअप ·
Push queue ·|लंबित सूचनाएँ ·
Retrying ·|फिर प्रयास जारी ·
Top products before discounts|छूट से पहले शीर्ष उत्पाद
Average order ·|औसत ऑर्डर ·
Cash on delivery|डिलीवरी पर भुगतान
Confirm cash received and delivered|नकद भुगतान और डिलीवरी की पुष्टि करें
Print / save PDF|प्रिंट करें / PDF सहेजें
Practice invoice|परीक्षण बिल
Order receipt|ऑर्डर रसीद
Prepaid|अग्रिम भुगतान
Discount ·|छूट ·
Not a tax invoice|यह कर चालान नहीं है
Request cancellation|रद्द करने का अनुरोध
Return or exchange|वापसी या बदलाव
Request type|अनुरोध का प्रकार
Return entire order|पूरा ऑर्डर लौटाएँ
Exchange size|साइज़ बदलें
Replacement size|नया साइज़
Reason|कारण
Send request|अनुरोध भेजें
Chest of a well-fitting garment|सही फ़िट वाले कपड़े की छाती का घेरा
cm → in|सेमी → इंच
in → cm|इंच → सेमी
Confirm size with the shop|दुकान से साइज़ की पुष्टि करें
Estimated delivery ·|अनुमानित डिलीवरी ·
Similar products|मिलते-जुलते उत्पाद
Check your request.|अनुरोध जाँचें।
Request unavailable.|अनुरोध उपलब्ध नहीं है।
Choose another size.|दूसरा साइज़ चुनें।
Request already pending.|अनुरोध पहले से लंबित है।
Check store rules.|दुकान के नियम जाँचें।
Refresh requests.|अनुरोध फिर लोड करें।
Check customer.|ग्राहक जाँचें।
Check purchase details.|खरीद विवरण जाँचें।
Check cash on delivery eligibility.|डिलीवरी पर भुगतान की पात्रता जाँचें।
Resolve the customer request first.|पहले ग्राहक के अनुरोध का समाधान करें।
Payment not collected.|भुगतान नहीं मिला।
open|खुला
approved|स्वीकृत
declined|अस्वीकृत
completed|पूरा हुआ
exchange|बदलाव
return|वापसी
cancel|रद्द
cod-due|डिलीवरी पर भुगतान बाकी
test-refunded|परीक्षण रिफ़ंड हुआ
Compare|तुलना करें
Remove from comparison|तुलना से हटाएँ
Today in India|आज भारत में
Orders today|आज के ऑर्डर
Paid sales|भुगतान वाली बिक्री
Low stock alert|कम स्टॉक की सूचना
Check inventory|स्टॉक जाँचें
Gift message|उपहार संदेश
Gift wrap|उपहार पैकिंग
Saved bag|सहेजा हुआ बैग
Open bag|बैग खोलें
Compare up to three products|तीन उत्पादों तक की तुलना करें
Referral username (optional)|रेफ़रल यूज़रनेम (वैकल्पिक)
Reward points ·|रिवॉर्ड अंक ·
Use reward points|रिवॉर्ड अंक इस्तेमाल करें
Points|अंक
Earn one point per ₹100 of delivered merchandise and 25 for a referred customer’s first delivery. Share your username. One point saves ₹1.|डिलीवर हुए सामान पर हर ₹100 के लिए एक अंक और आपके रेफ़रल की पहली डिलीवरी पर 25 अंक मिलेंगे। अपना यूज़रनेम साझा करें। एक अंक से ₹1 बचाएँ।
Review photo (optional)|समीक्षा की फ़ोटो (वैकल्पिक)
Review photo|समीक्षा की फ़ोटो
Check referral username.|रेफ़रल यूज़रनेम जाँचें।
Gift wrap ·|उपहार पैकिंग ·
Saved bag ·|सहेजा हुआ बैग ·
· Open bag|· बैग खोलें
Today in India ·|आज भारत में ·
Paid sales ·|भुगतान वाली बिक्री ·
Orders today ·|आज के ऑर्डर ·
New order|नया ऑर्डर
New orders ·|नए ऑर्डर ·
Confirm removal?|हटाने की पुष्टि करें?
Percentage off merchandise. One code per order. Saving the same code replaces its terms.|उत्पादों पर प्रतिशत छूट। प्रति ऑर्डर एक कोड। वही कोड सहेजने पर उसकी शर्तें बदल जाएँगी।
Valid through (IST)|इस तारीख तक मान्य (भारतीय समय)
Stock staff can change quantities only. Dispatch staff can see open orders and update packing, shipping and delivery. Live accounts also need an authenticator.|स्टॉक कर्मचारी सिर्फ मात्रा बदल सकते हैं। डिस्पैच कर्मचारी खुले ऑर्डर देखकर पैकिंग, शिपिंग और डिलीवरी अपडेट कर सकते हैं। लाइव खातों के लिए ऑथेंटिकेटर भी ज़रूरी है।
Only approved reviews from delivered orders appear in the shop.|दुकान में केवल डिलीवर हुए ऑर्डर की स्वीकृत समीक्षाएँ दिखती हैं।
IST · Paid orders including delivery, after discounts. Cancelled, pending and refunded orders are excluded. Enter courier, tax and provider fees as expenses.|भारतीय समय · छूट के बाद डिलीवरी सहित भुगतान किए गए ऑर्डर। रद्द, लंबित और रिफ़ंड वाले ऑर्डर शामिल नहीं हैं। कूरियर, कर और सेवा शुल्क को खर्च में दर्ज करें।
Some sales have no recorded cost. Set unit costs in Bulk inventory before future orders.|कुछ बिक्री की लागत दर्ज नहीं है। अगले ऑर्डर से पहले थोक स्टॉक में प्रति इकाई लागत दर्ज करें।
Receive alerts for new paid orders.|भुगतान वाले नए ऑर्डर की सूचना पाएँ।
Sign in again.|फिर से साइन इन करें।
Authenticator code (live)|ऑथेंटिकेटर कोड (लाइव)
Discard unsaved changes?|बिना सहेजे बदलाव हटाएँ?
No open orders|कोई खुला ऑर्डर नहीं
Owner review needed|मालिक की समीक्षा ज़रूरी
Mark|चिह्नित करें
Name|नाम
Price INR|कीमत ₹
Variant|विकल्प
Order|ऑर्डर
Status|स्थिति
Payment mode|भुगतान का तरीका
Total INR|कुल ₹
Shipping INR|डिलीवरी ₹
Tracking|ट्रैकिंग
Choose a JPG, PNG or WebP up to 20 MB.|20 MB तक की JPG, PNG या WebP चुनें।
New listing. Set a unique SKU, upload a cover, check stock and enable visibility when ready.|नया उत्पाद। अनूठा SKU दें, मुख्य फ़ोटो डालें, स्टॉक जाँचें और तैयार होने पर दुकान में दिखाएँ।
Preparing photo…|फ़ोटो तैयार हो रही है…
JPG, PNG or WebP · up to 20 MB|JPG, PNG या WebP · अधिकतम 20 MB
Remove photo|फ़ोटो हटाएँ
Unique product code|अनूठा उत्पाद कोड
Linen fabric|लिनन कपड़ा
Shirt|शर्ट
हिन्दी · Hindi product details|उत्पाद का विवरण हिन्दी में
· Hidden|· छिपा हुआ
Decrease|घटाएँ
Increase|बढ़ाएँ
Saving…|सहेज रहे हैं…
Camera unavailable. Upload a barcode or type the SKU.|कैमरा उपलब्ध नहीं है। बारकोड अपलोड करें या SKU लिखें।
Stop camera|कैमरा बंद करें
No barcode found. Try a sharper photo.|बारकोड नहीं मिला। साफ़ फ़ोटो आज़माएँ।
Change counts for selected products.|चुने गए उत्पादों की मात्रा बदलें।
Select products to edit quantities, selling prices and unit costs. Cost is per metre or piece.|मात्रा, बिक्री मूल्य और लागत बदलने के लिए उत्पाद चुनें। लागत प्रति मीटर या प्रति नग है।
Bulk search|एक साथ खोजें
Common price|सभी के लिए एक कीमत
Fill every quantity.|हर मात्रा भरें।
No matching SKU|मिलता हुआ SKU नहीं मिला
Select|चुनें
Copy this one-time staff authenticator setup key to a private authenticator app.|कर्मचारी की एक बार दिखने वाली सेटअप कुंजी निजी ऑथेंटिकेटर ऐप में कॉपी करें।
Password updated. Other devices signed out.|पासवर्ड बदल गया। बाकी उपकरणों से साइन आउट हो गया।
Sample visibility updated|नमूनों की दृश्यता बदल गई
Samples|नमूने
My products|मेरे उत्पाद
Shop manager ·|दुकान प्रबंधक ·
Dashboard|डैशबोर्ड
Live|लाइव
Test payments|परीक्षण भुगतान
Export CSV|CSV डाउनलोड करें
Checkout is paused. Resume it in Store settings.|चेकआउट रुका है। दुकान की सेटिंग में इसे चालू करें।
Custom order|चुना गया क्रम
Auto order|स्वचालित क्रम
Add in-stock products to get started|शुरू करने के लिए उपलब्ध उत्पाद जोड़ें
Store management|दुकान का प्रबंधन
Name, phone or ID|नाम, फ़ोन या आईडी
Filter|फ़िल्टर
all sample items in the private shop?|निजी दुकान के सभी नमूने?
Show all|सभी दिखाएँ
Hide all|सभी छिपाएँ
Customer|ग्राहक
Placed|ऑर्डर की तारीख
Total|कुल
Loading…|लोड हो रहा है…
Add your first product to open your collection.|संग्रह शुरू करने के लिए पहला उत्पाद जोड़ें।
Your first order will appear here.|पहला ऑर्डर यहाँ दिखेगा।
No matches. Try a different filter.|कोई नतीजा नहीं। दूसरा फ़िल्टर आज़माएँ।
Discard settings edits and open account security?|सेटिंग में बदलाव हटाकर खाता सुरक्षा खोलें?
Use the saved version and discard unsaved edits?|बदलाव हटाकर सहेजा गया संस्करण इस्तेमाल करें?
Submitting|भेज रहे हैं
Refund pending|रिफ़ंड लंबित
Refund failed|रिफ़ंड विफल
Review refund|रिफ़ंड जाँचें
Expired|समय समाप्त
Failed|विफल
Checking for a payment link. Keep the stock reserved until the provider confirms the status.|भुगतान लिंक की जाँच जारी है। पुष्टि होने तक स्टॉक सुरक्षित रखें।
Tracking ·|ट्रैकिंग ·
· Shipping|· डिलीवरी
Test order only. No money moves and no courier or customer is contacted.|सिर्फ़ परीक्षण। कोई लेनदेन या कूरियर व ग्राहक से संपर्क नहीं होगा।
Retry unsent emails ·|बचे हुए ईमेल फिर भेजें ·
Check reference|संदर्भ जाँचें
Verify in Shiprocket before booking manually.|खुद बुक करने से पहले Shiprocket में जाँचें।
Create this prepaid order in Shiprocket?|यह प्रीपेड ऑर्डर Shiprocket में बनाएँ?
Packed parcel|पैक किया पार्सल
Create Shiprocket order|Shiprocket ऑर्डर बनाएँ
Choose the courier and request pickup in Shiprocket, then enter tracking above.|Shiprocket में कूरियर चुनकर पिकअप माँगें और ऊपर ट्रैकिंग भरें।
Refund ·|रिफ़ंड ·
Refund|रिफ़ंड
in Razorpay? Cancel any shipment separately. Stock stays unchanged.|Razorpay में? शिपमेंट अलग से रद्द करें। स्टॉक नहीं बदलेगा।
Request full refund ·|पूरी रकम वापस करने का अनुरोध ·
and return all items to stock?|और सारा सामान स्टॉक में वापस डालें?
Authenticator code|ऑथेंटिकेटर कोड
Two-step sign-in|दो चरणों में साइन इन
This private shop uses a password. Set up an authenticator on the host before opening live checkout.|इस निजी दुकान में पासवर्ड लगता है। लाइव चेकआउट से पहले सर्वर पर ऑथेंटिकेटर लगाएँ।
The new passwords must match.|दोनों नए पासवर्ड एक जैसे होने चाहिए।
Use at least 12 characters. This signs out your other devices.|कम से कम 12 अक्षर रखें। बाकी उपकरणों से साइन आउट हो जाएगा।
Last 20 account, catalogue and order actions|खाते, उत्पादों और ऑर्डर की पिछली 20 गतिविधियाँ
Skipped · unavailable|छोड़ा गया · उपलब्ध नहीं
Move|स्थान बदलें
Unpin|पिन हटाएँ
Find products to feature|प्रमुख उत्पाद खोजें
Pin|पिन करें
No matching pieces in stock.|ऐसा कोई उत्पाद स्टॉक में नहीं है।
Choose a JPG, PNG or WebP file under 20 MB.|20 MB से छोटी JPG, PNG या WebP फ़ाइल चुनें।
Short description|संक्षिप्त विवरण
Publishing…|प्रकाशित कर रहे हैं…
Alerts appear when you open the app.|ऐप खोलने पर सूचनाएँ दिखेंगी।
Disable background alerts|बैकग्राउंड सूचनाएँ बंद करें
Enable background alerts|बैकग्राउंड सूचनाएँ चालू करें
Check notification permissions and try again.|सूचना की अनुमति जाँचकर फिर कोशिश करें।
Please retry.|फिर कोशिश करें।
Back in stock|फिर उपलब्ध
Remove address|पता हटाएँ
Remove this address?|यह पता हटाएँ?
Choose an unavailable size or length on a product page to follow it.|सूचना पाने के लिए उत्पाद पेज पर अनुपलब्ध साइज़ या लंबाई चुनें।
· Verified purchase|· सत्यापित खरीद
Reduce quantity|मात्रा घटाएँ
Increase quantity|मात्रा बढ़ाएँ
An item is no longer listed.|एक उत्पाद अब सूची में नहीं है।
Remove unavailable items|अनुपलब्ध उत्पाद हटाएँ
Your bag or delivery fee changed. Select Edit bag to review the new total.|बैग या डिलीवरी शुल्क बदल गया है। नई राशि देखने के लिए बैग बदलें चुनें।
Featured collections|प्रमुख संग्रह
Previous collection|पिछला संग्रह
Next collection|अगला संग्रह
Featured products|प्रमुख उत्पाद
Open|खोलें
Details|विवरण
This item is no longer available.|यह उत्पाद अब उपलब्ध नहीं है।
Connection interrupted. Check the order list before retrying.|कनेक्शन टूट गया। फिर कोशिश करने से पहले ऑर्डर सूची देखें।
Save|सहेजें
Opening the shop…|दुकान खुल रही है…
Prepaid orders ·|प्रीपेड ऑर्डर ·
Razorpay test checkout · No real purchases|Razorpay परीक्षण · वास्तविक खरीद नहीं होगी
· Track order →|· ऑर्डर देखें →
Checkout is paused. You can still browse and save pieces.|चेकआउट रुका है। आप उत्पाद देख और सहेज सकते हैं।
Connection lost. Retry to update stock.|कनेक्शन टूट गया। स्टॉक देखने के लिए फिर कोशिश करें।
Change grid density|एक पंक्ति में उत्पादों की संख्या बदलें
Sort|क्रम
· Unavailable|· अनुपलब्ध
No matches. View all pieces →|कोई नतीजा नहीं। सभी उत्पाद देखें →
The collection is being updated. Please check back soon.|संग्रह अपडेट हो रहा है। थोड़ी देर में फिर देखें।
Shipping per order ·|प्रति ऑर्डर डिलीवरी ·
6-digit PIN code|6 अंकों का पिन कोड
Customer support will be available when we open.|दुकान खुलने पर ग्राहक सहायता उपलब्ध होगी।
View shop policies|दुकान की नीतियाँ देखें
Garment size|कपड़े का साइज़
In stock only|केवल उपलब्ध उत्पाद
Reset filters|फ़िल्टर हटाएँ
Payment could not be started|भुगतान शुरू नहीं हुआ
Payment link expired|भुगतान लिंक की अवधि समाप्त
Refund in progress|रिफ़ंड जारी है
Refund under review|रिफ़ंड की जाँच हो रही है
Contact us about your refund|रिफ़ंड के लिए संपर्क करें
We’re confirming the payment link. Stay on this page or save your order ID. Please wait before placing another order.|भुगतान लिंक की पुष्टि हो रही है। यहाँ रहें या ऑर्डर आईडी सहेजें। दूसरा ऑर्डर देने से पहले प्रतीक्षा करें।
Photo|फ़ोटो
Add to bag ·|बैग में जोड़ें ·
Please tell me about|कृपया इसकी जानकारी दें
Copy the link from the address bar.|पता बार से लिंक कॉपी करें।
Close enlarged photo|बड़ी फ़ोटो बंद करें
Password reset. Sign in with your new password.|पासवर्ड बदल गया। नए पासवर्ड से साइन इन करें।
Verified email ·|सत्यापित ईमेल ·
Change email|ईमेल बदलें
Verify email|ईमेल सत्यापित करें
Forgot password?|पासवर्ड भूल गए?
Verify your email to recover your password.|पासवर्ड वापस पाने के लिए ईमेल सत्यापित करें।
Enter your username and verified email.|यूज़रनेम और सत्यापित ईमेल भरें।
Private demo · Check preview-mail on the store PC for a matching account.|निजी परीक्षण · विवरण मिलने पर दुकान के कंप्यूटर में preview-mail फ़ोल्डर देखें।
If the details match, check your inbox. Codes expire in 10 minutes.|विवरण मिलने पर इनबॉक्स देखें। कोड 10 मिनट तक मान्य है।
8-digit code|8 अंकों का कोड
Confirm email|ईमेल की पुष्टि करें
Reset password|पासवर्ड बदलें
Send code|कोड भेजें
Start again|फिर शुरू करें
White|सफेद
Teal|फ़िरोज़ी
Sage|हल्का हरा
Rust|गेरुआ
Maroon|मैरून
Wine|वाइन
Indigo|नील
Sky Blue|आसमानी
Plum|आलूबुखारा
Butter Yellow|हल्का पीला
Ochre|गेरू
Blue|नीला
Peacock|मोरपंखी
Ivory|हाथीदाँत
Chalk White|चॉक सफेद
Camel|ऊँटिया
Raspberry|रसभरी
Denim|डेनिम
Red Pinstripe|लाल महीन धारीदार
Sand|रेतीला
Ink Black|स्याह काला
Red|लाल
Mauve|हल्का बैंगनी
Powder Blue|हल्का नीला
Biscuit|बिस्कुटी
Navy|गहरा नीला
Burnt Orange|गहरा नारंगी
Brown|भूरा
Peach|आड़ू
Midnight|गहरा नीला
Forest Green|वन हरा
Marigold|गेंदा
Cocoa|कोको
Mustard|सरसों
Cream|क्रीम
Black Gingham|काला गिंघम
Forest|वन हरा
Dusty Rose|धूमिल गुलाबी
Petrol Blue|पेट्रोल नीला
Steel Grey|स्टील ग्रे
Bottle Green|बोतल हरा
Lavender|लैवेंडर
Pale Ivory|हल्का हाथीदाँत
Scarlet|सुर्ख लाल
Terracotta|टेराकोटा
Black Pinstripe|काला महीन धारीदार
Coral|मूंगा
Ice Blue|बर्फीला नीला
Fuchsia|चटख गुलाबी
Black|काला
Sandstone|बलुआ
Saffron|केसरिया
Moss|काई
Blue Gingham|नीला गिंघम
Olive|जैतूनी
Denim Blue|डेनिम नीला
Burgundy|बरगंडी
Beige|बेज
Espresso|कॉफ़ी
Charcoal|चारकोल
Olive Gingham|जैतूनी गिंघम
Lilac|लाइलैक
Pistachio|पिस्ता
Sea Green|समुद्री हरा
Berry|बेरी
Violet|बैंगनी
Lemon|नींबू
Oatmeal|जई
Mint|पुदीना
Brick Red|ईंट लाल
Green|हरा
Cornflower|कॉर्नफ़्लावर
Rose|गुलाबी
Taupe|मटमैला
Crimson|किरमिज़ी
Red Gingham|लाल गिंघम
Blush|हल्का गुलाबी
Turquoise|फ़िरोज़ी
Dove Grey|हल्का स्लेटी
Fabric|कपड़ा
Kurta|कुर्ता
Dress|ड्रेस
Khadi fabric|खादी कपड़ा
Tunic|ट्यूनिक
Blouse|ब्लाउज़
Waistcoat|सदरी
Patterned fabric|पैटर्न वाला कपड़ा
Jumpsuit|जंपसूट
Jacket|जैकेट
Top|टॉप
Linen Kurta|लिनन कुर्ता
Embroidered Kurta|कढ़ाई वाला कुर्ता
Camp Shirt|कैंप शर्ट
Indigo Linen|नील रंग का लिनन
Belted Dress|बेल्ट वाली ड्रेस
Band Collar Kurta|बंद गले का कुर्ता
Khadi|खादी
Stripe Tunic|धारीदार ट्यूनिक
Sky Pinstripe Shirt|आसमानी महीन धारीदार शर्ट
Button Blouse|बटन वाला ब्लाउज़
Linen|लिनन
Nehru Waistcoat|नेहरू सदरी
Ivory Kurta|हाथीदाँत रंग का कुर्ता
Pinstripe Linen|महीन धारीदार लिनन
Rose Kurta|गुलाबी कुर्ता
Sage Linen|हल्का हरा लिनन
Indigo Shirt|नील रंग की शर्ट
Olive Tunic|जैतूनी ट्यूनिक
Natural Khadi|प्राकृतिक खादी
Sand Kurta|रेतीला कुर्ता
Terracotta Linen|टेराकोटा लिनन
Handloom Stripe|हथकरघा धारीदार कपड़ा
Button Kurta|बटन वाला कुर्ता
Short Kurta|छोटा कुर्ता
Belted Jumpsuit|बेल्ट वाला जंपसूट
Linen Shirt|लिनन शर्ट
Shirt Dress|शर्ट ड्रेस
Sundress|सनड्रेस
Safari Jacket|सफ़ारी जैकेट
Stripe Linen|धारीदार लिनन
Stripe Kurta|धारीदार कुर्ता
Classic Shirt|क्लासिक शर्ट
Flared Kurta|घेरदार कुर्ता
Resort Shirt|रिज़ॉर्ट शर्ट
Textured Kurta|बनावट वाला कुर्ता
Check|चेक
Gathered Dress|चुन्नट वाली ड्रेस
Wrap Top|रैप टॉप
Peasant Blouse|पीज़ेंट ब्लाउज़
Cuban Shirt|क्यूबन शर्ट
Sleeveless Dress|बिना आस्तीन की ड्रेस
Sleeveless Tunic|बिना आस्तीन की ट्यूनिक
Open Jacket|खुली जैकेट
Mandarin Shirt|मैंडरिन शर्ट
Stripe Shirt|धारीदार शर्ट
A-Line Kurta|ए-लाइन कुर्ता
Pink Tunic|गुलाबी ट्यूनिक
Revere Blouse|रिवियर ब्लाउज़
Utility Jacket|यूटिलिटी जैकेट
Gathered Kurta|चुन्नट वाला कुर्ता
Linen Kurta White|सफेद लिनन कुर्ता
Teal Embroidered Kurta|फ़िरोज़ी कढ़ाई वाला कुर्ता
Sage Camp Shirt|हल्का हरा कैंप शर्ट
Rust Belted Dress|गेरुआ बेल्ट वाली ड्रेस
Maroon Band Collar Kurta|मैरून बंद गले का कुर्ता
Wine Khadi|वाइन खादी
Indigo Stripe Tunic|नील धारीदार ट्यूनिक
Plum Button Blouse|आलूबुखारा बटन वाला ब्लाउज़
Butter Yellow Linen|हल्का पीला लिनन
Ochre Nehru Waistcoat|गेरू नेहरू सदरी
Blue Pinstripe Linen|नीला महीन धारीदार लिनन
Peacock Linen|मोरपंखी लिनन
Ivory Embroidered Kurta|हाथीदाँत कढ़ाई वाला कुर्ता
Chalk White Linen|चॉक सफेद लिनन
Camel Button Kurta|ऊँटिया बटन वाला कुर्ता
Raspberry Khadi|रसभरी खादी
Denim Short Kurta|डेनिम छोटा कुर्ता
Red Pinstripe Linen|लाल महीन धारीदार लिनन
Sand Belted Jumpsuit|रेतीला बेल्ट वाला जंपसूट
Ink Black Linen|स्याह काला लिनन
Red Linen Shirt|लाल लिनन शर्ट
Mauve Khadi|हल्का बैंगनी खादी
Powder Blue Shirt Dress|हल्का नीला शर्ट ड्रेस
Biscuit Linen|बिस्कुटी लिनन
Navy Sundress|गहरा नीला सनड्रेस
Burnt Orange Khadi|गहरा नारंगी खादी
Brown Safari Jacket|भूरा सफ़ारी जैकेट
Sand Stripe Linen|रेतीला धारीदार लिनन
Peach Stripe Kurta|आड़ू धारीदार कुर्ता
Midnight Linen|गहरा नीला लिनन
White Classic Shirt|सफेद क्लासिक शर्ट
Forest Green Khadi|वन हरा खादी
Marigold Flared Kurta|गेंदा घेरदार कुर्ता
Cocoa Linen|कोको लिनन
Peach Resort Shirt|आड़ू रिज़ॉर्ट शर्ट
Mustard Khadi|सरसों खादी
Cream Textured Kurta|क्रीम बनावट वाला कुर्ता
Black Gingham Check|काला गिंघम चेक
Forest Gathered Dress|वन हरा चुन्नट वाली ड्रेस
Dusty Rose Khadi|धूमिल गुलाबी खादी
Navy Band Collar Kurta|गहरा नीला बंद गले का कुर्ता
Petrol Blue Khadi|पेट्रोल नीला खादी
Indigo Wrap Top|नील रैप टॉप
Steel Grey Linen|स्टील ग्रे लिनन
Bottle Green Shirt|बोतल हरा शर्ट
Lavender Khadi|लैवेंडर खादी
Teal Linen Shirt|फ़िरोज़ी लिनन शर्ट
Pale Ivory Linen|हल्का हाथीदाँत लिनन
White Peasant Blouse|सफेद पीज़ेंट ब्लाउज़
Scarlet Khadi|सुर्ख लाल खादी
Terracotta Cuban Shirt|टेराकोटा क्यूबन शर्ट
Black Pinstripe Linen|काला महीन धारीदार लिनन
Coral Sleeveless Dress|मूंगा बिना आस्तीन की ड्रेस
Ice Blue Linen|बर्फीला नीला लिनन
White Sleeveless Tunic|सफेद बिना आस्तीन की ट्यूनिक
Fuchsia Khadi|चटख गुलाबी खादी
Black Nehru Waistcoat|काला नेहरू सदरी
Sandstone Linen|बलुआ लिनन
Mauve Open Jacket|हल्का बैंगनी खुली जैकेट
Saffron Khadi|केसरिया खादी
Moss Waistcoat|काई सदरी
Blue Gingham Check|नीला गिंघम चेक
Olive Mandarin Shirt|जैतूनी मैंडरिन शर्ट
Denim Blue Linen|डेनिम नीला लिनन
Burgundy Waistcoat|बरगंडी सदरी
Olive Linen|जैतूनी लिनन
Beige Stripe Shirt|बेज धारीदार शर्ट
Espresso Linen|कॉफ़ी लिनन
Sky Blue Kurta|आसमानी कुर्ता
Peach Khadi|आड़ू खादी
Charcoal Linen Shirt|चारकोल लिनन शर्ट
Olive Gingham Check|जैतूनी गिंघम चेक
Lilac A-Line Kurta|लाइलैक ए-लाइन कुर्ता
Coral Khadi|मूंगा खादी
Pistachio Blouse|पिस्ता ब्लाउज़
Sea Green Linen|समुद्री हरा लिनन
Lavender Short Kurta|लैवेंडर छोटा कुर्ता
Charcoal Linen|चारकोल लिनन
Berry Pink Tunic|बेरी गुलाबी ट्यूनिक
Violet Khadi|बैंगनी खादी
Lemon Button Kurta|नींबू बटन वाला कुर्ता
Oatmeal Linen|जई लिनन
Mint Revere Blouse|पुदीना रिवियर ब्लाउज़
Brick Red Khadi|ईंट लाल खादी
Mustard Stripe Shirt|सरसों धारीदार शर्ट
Green Stripe Linen|हरा धारीदार लिनन
Olive Utility Jacket|जैतूनी यूटिलिटी जैकेट
Cornflower Linen|कॉर्नफ़्लावर लिनन
Black Linen Shirt|काला लिनन शर्ट
Mint Linen|पुदीना लिनन
Rose Linen Shirt|गुलाबी लिनन शर्ट
Taupe Linen|मटमैला लिनन
Crimson Gathered Kurta|किरमिज़ी चुन्नट वाला कुर्ता
Lemon Khadi|नींबू खादी
Saffron Dress|केसरिया ड्रेस
Red Gingham Check|लाल गिंघम चेक
Blush Khadi|हल्का गुलाबी खादी
Turquoise Linen|फ़िरोज़ी लिनन
Dove Grey Linen|हल्का स्लेटी लिनन
Plum Khadi|आलूबुखारा खादी
Unable to process request.|अनुरोध पूरा नहीं हो सका।
Check your order details|ऑर्डर विवरण जाँचें।
Admin: Check package measurements.|पार्सल का माप जाँचें।
Sample controls are for preview only.|नमूनों के नियंत्रण केवल पूर्वावलोकन में हैं।
Updated sample visibility|नमूनों की दृश्यता बदली
Retried email|ईमेल फिर भेजा
Published store settings|दुकान की सेटिंग प्रकाशित की
Updated home slider|मुख्य स्लाइडर बदला
Saved product|उत्पाद सहेजा
Requested refund|रिफ़ंड माँगा
Requested shipment|शिपमेंट माँगा
Order marked|ऑर्डर चिह्नित किया
Check sign-in and refresh the page before ordering.|साइन इन जाँचें और ऑर्डर देने से पहले पेज फिर खोलें।
Not found|नहीं मिला
Signed out|साइन आउट किया
Use a password of 12 to 128 characters.|12 से 128 अक्षरों का पासवर्ड रखें।
Reload this page to sign in.|साइन इन के लिए पेज फिर खोलें।
Create the owner locally.|मालिक का खाता इस कंप्यूटर पर बनाएँ।
Please wait before trying again.|फिर कोशिश करने से पहले थोड़ा रुकें।
Choose a different password.|दूसरा पासवर्ड चुनें।
Sign-in check failed|साइन इन विफल
Check your password and use a fresh authenticator code.|पासवर्ड जाँचें और नया ऑथेंटिकेटर कोड डालें।
Incorrect password.|पासवर्ड गलत है।
Password changed and devices signed out|पासवर्ड बदला और उपकरणों से साइन आउट किया
Signed in|साइन इन किया
Owner created|मालिक का खाता बनाया
Check Hindi details.|हिन्दी विवरण जाँचें।
Use a 2–32 character SKU.|2 से 32 अक्षरों का SKU रखें।
SKU already exists or stock changed. Refresh before editing.|SKU पहले से है या स्टॉक बदला है। पेज फिर खोलें।
Check product details.|उत्पाद विवरण जाँचें।
Enter a valid price and weight.|सही कीमत और वज़न डालें।
Keep each description under 1,200 characters.|हर विवरण 1,200 अक्षरों से छोटा रखें।
Check type and display order.|प्रकार और क्रम जाँचें।
Use distinct sizes or half-metre cut lengths.|अलग-अलग साइज़ या आधे मीटर के गुणक चुनें।
Check stock quantities.|स्टॉक की मात्रा जाँचें।
Choose up to three extra photos.|तीन तक अतिरिक्त फ़ोटो चुनें।
Provide photo, colour and weight.|फ़ोटो, रंग और वज़न दें।
Choose a product photo.|उत्पाद की फ़ोटो चुनें।
Dildar Nagar, Uttar Pradesh · 232326|दिलदार नगर, उत्तर प्रदेश · 232326
the metre|मीटर
Check the date.|तारीख जाँचें।
Enter a coupon and check your bag.|कूपन डालकर बैग जाँचें।
Coupon invalid or expired.|कूपन अमान्य है या अवधि समाप्त है।
Minimum spend ₹|न्यूनतम खरीद ₹
Order amount too small.|ऑर्डर की राशि बहुत कम है।
Choose up to 100 distinct products.|अधिकतम 100 अलग उत्पाद चुनें।
Stock or price changed. Refresh before saving.|स्टॉक या कीमत बदल गई। सहेजने से पहले पेज फिर खोलें।
Check quantities.|मात्रा जाँचें।
Check price.|कीमत जाँचें।
Check unit cost.|इकाई लागत जाँचें।
Check code, percentage, minimum and expiry.|कोड, प्रतिशत, न्यूनतम राशि और अवधि जाँचें।
Check expense description, date and amount.|खर्च का विवरण, तारीख और राशि जाँचें।
Choose a role.|भूमिका चुनें।
Select a review action.|समीक्षा पर कार्रवाई चुनें।
Refresh to see the latest review.|नई समीक्षा के लिए पेज फिर खोलें।
Manager ·|प्रबंधक ·
Inventory role required.|स्टॉक कर्मचारी की अनुमति चाहिए।
Staff updated quantities|कर्मचारी ने मात्रा बदली
Dispatch role required.|डिस्पैच कर्मचारी की अनुमति चाहिए।
Action unavailable.|कार्रवाई उपलब्ध नहीं है।
Choose a valid JPG, PNG or WebP photo.|सही JPG, PNG या WebP फ़ोटो चुनें।
Choose a JPEG up to 3 MB.|3 MB तक की JPEG चुनें।
Check photo format.|फ़ोटो का प्रारूप जाँचें।
Check the form fields.|फ़ॉर्म के सभी खाने जाँचें।
Use 3–36 letters, digits, dots, underscores or dashes.|3 से 36 अक्षर, अंक, बिंदु, अंडरस्कोर या डैश रखें।
That username is taken.|यह यूज़रनेम पहले से लिया गया है।
Staff account not found.|कर्मचारी खाता नहीं मिला।
Owner creates staff accounts.|मालिक कर्मचारी खाते बनाते हैं।
Check username and password.|यूज़रनेम और पासवर्ड जाँचें।
Enter a fresh authenticator code.|नया ऑथेंटिकेटर कोड डालें।
Staff signed in|कर्मचारी ने साइन इन किया
Check mobile and PIN.|मोबाइल और पिन जाँचें।
Remove an address first.|पहले एक पता हटाएँ।
Choose a listed size or length.|सूची से साइज़ या लंबाई चुनें।
Choose a rating.|रेटिंग चुनें।
Reviews are for delivered purchases.|सिर्फ डिलीवर हुए उत्पादों की समीक्षा करें।
Check the latest shop terms and confirm your order.|नई शर्तें जाँचकर ऑर्डर की पुष्टि करें।
Check back soon. Checkout is temporarily paused.|चेकआउट कुछ समय के लिए बंद है। फिर देखें।
Check delivery charges. Review your bag again.|डिलीवरी शुल्क और बैग फिर जाँचें।
Check delivery PIN. This area is not served.|पिन जाँचें। यहाँ डिलीवरी नहीं है।
Test payment declined. Nothing was charged.|परीक्षण भुगतान असफल। कोई शुल्क नहीं लगा।
Check your bag. A product or price changed.|बैग जाँचें। उत्पाद या कीमत बदली है।
Stock changed. Please review your bag.|स्टॉक बदल गया। बैग फिर जाँचें।
Check the latest coupon amount.|कूपन की नई राशि जाँचें।
Check the previous order before retrying.|फिर कोशिश करने से पहले पिछला ऑर्डर जाँचें।
Check your previous order. A payment is pending for this phone.|पिछला ऑर्डर जाँचें। इस फ़ोन पर भुगतान लंबित है।
Check delivery PIN. No courier is available for this parcel.|पिन जाँचें। इस पार्सल के लिए कूरियर उपलब्ध नहीं है।
Check updated shop terms before ordering.|ऑर्डर देने से पहले नई शर्तें जाँचें।
Check delivery availability again shortly. No payment was taken.|कुछ देर बाद डिलीवरी जाँचें। कोई भुगतान नहीं लिया गया।
Confirming payment link by reference|भुगतान लिंक की पुष्टि जारी है
Order unavailable.|ऑर्डर उपलब्ध नहीं है।
Wrong shop mode.|दुकान का मोड गलत है।
Check existing shipment.|मौजूदा शिपमेंट जाँचें।
Admin: Courier check unavailable. Retry later.|कूरियर जाँच उपलब्ध नहीं है। बाद में कोशिश करें।
No courier is available for this parcel. Check the measurements.|कूरियर उपलब्ध नहीं है। माप जाँचें।
Order changed. Refresh the list.|ऑर्डर बदला है। सूची फिर खोलें।
Check Shiprocket for|Shiprocket में जाँचें
before creating any shipment manually.|खुद शिपमेंट बनाने से पहले।
Check refund status.|रिफ़ंड की स्थिति जाँचें।
Payment reconciliation needs attention|भुगतान मिलान की जाँच करें
Email pending|ईमेल लंबित
No refundable test order|रिफ़ंड के लिए कोई परीक्षण ऑर्डर नहीं
Enter courier and tracking details.|कूरियर और ट्रैकिंग विवरण भरें।
Invalid subscription.|सदस्यता अमान्य है।
Device limit reached.|उपकरणों की सीमा पूरी हो गई।
Verify your email|ईमेल सत्यापित करें
Reset your password|पासवर्ड बदलें
Your code is|आपका कोड है
Mailbox unavailable.|मेलबॉक्स उपलब्ध नहीं है।
Incorrect or expired code. Request another code.|कोड गलत है या उसकी अवधि समाप्त है। नया कोड माँगें।
Invalid action.|अमान्य कार्रवाई।
Enter a valid email address.|सही ईमेल पता डालें।
Wait 30 seconds before requesting another code.|नया कोड माँगने से पहले 30 सेकंड रुकें।
Choose a different email address.|दूसरा ईमेल पता चुनें।
Store settings changed. Refresh and try again.|दुकान की सेटिंग बदली है। पेज फिर खोलकर कोशिश करें।
Check delivery fee.|डिलीवरी शुल्क जाँचें।
Use six-digit delivery PIN codes.|6 अंकों के पिन कोड इस्तेमाल करें।
Check storefront settings.|दुकान की सेटिंग जाँचें।
Use 91 followed by the ten-digit WhatsApp number.|91 के बाद 10 अंकों का WhatsApp नंबर डालें।
Select a collection.|संग्रह चुनें।
Slider changed. Refresh the list and try again.|स्लाइडर बदल गया। सूची फिर खोलकर कोशिश करें।
Choose up to six different products.|छह तक अलग उत्पाद चुनें।
Check your selected products.|चुने गए उत्पाद जाँचें।
Check package measurements.|पार्सल का माप जाँचें।
Courier check unavailable. Retry later.|कूरियर जाँच उपलब्ध नहीं है। बाद में कोशिश करें।
Show all sample items in the private shop?|निजी दुकान के सभी नमूने दिखाएँ?
Hide all sample items in the private shop?|निजी दुकान के सभी नमूने छिपाएँ?
test-paid|परीक्षण भुगतान हुआ
paid|भुगतान हुआ
pending|लंबित
packed|पैक हुआ
shipped|भेजा गया
delivered|पहुंच गया
cancelled|रद्द
refunded|रिफ़ंड हुआ
dispatch|डिस्पैच
inventory|स्टॉक
owner|मालिक
customer|ग्राहक
Browse collection|संग्रह देखें
This item is no longer available.|यह उत्पाद अब उपलब्ध नहीं है।
Check your email|अपना ईमेल देखें
Check your phone|अपना फ़ोन देखें
Pay at counter|दुकान पर भुगतान
Pay at shop counter|दुकान पर भुगतान करें
Store pickup · Free|दुकान से लें · मुफ़्त
Fulfilment · Store pickup|वितरण · दुकान से लें
Ready for pickup|पिकअप के लिए तैयार
Picked up|ले लिया गया
Pickup details|पिकअप विवरण
Request COD order|COD ऑर्डर का अनुरोध करें
Cancel unpaid order|अभुगतान ऑर्डर रद्द करें
Hide password|पासवर्ड छिपाएँ
Show password|पासवर्ड देखें
View on Google Maps|Google Maps पर देखें
Find on Google Maps|Google Maps पर खोजें
Use email code|ईमेल कोड लें
Use password|पासवर्ड से लॉगिन करें
Continue as guest|बिना लॉगिन आगे बढ़ें
Order note must be 200 characters or fewer.|ऑर्डर नोट 200 अक्षरों से अधिक नहीं हो सकता।
We check delivery availability before payment.|भुगतान से पहले हम डिलीवरी उपलब्धता जाँचते हैं।
Awaiting phone confirmation|फ़ोन सत्यापन बाकी है
Cash on delivery · verified phone or email|डिलीवरी पर भुगतान · सत्यापित फ़ोन या ईमेल
COD order received|COD ऑर्डर प्राप्त हुआ
Note ·|नोट ·
Something went wrong|कुछ गड़बड़ हो गई
We ran into an unexpected display error. Your saved data is safe.|अप्रत्याशित प्रदर्शन त्रुटि हुई। आपका सहेजा गया डेटा सुरक्षित है।
Reload page|पेज फिर से लोड करें
Request timed out. Please retry in a moment.|अनुरोध का समय समाप्त हो गया। कृपया थोड़ी देर में फिर कोशिश करें।
Phone OTP sign-in is unavailable right now.|फ़ोन OTP लॉगिन अभी उपलब्ध नहीं है।
Phone OTP is not configured yet. Use email code instead.|फ़ोन OTP अभी सक्रिय नहीं है। ईमेल कोड का उपयोग करें।
Disable background alerts|बैकग्राउंड सूचनाएँ बंद करें
Enable background alerts|बैकग्राउंड सूचनाएँ चालू करें
Check notification permissions and try again.|सूचना अनुमति जाँचें और फिर कोशिश करें।
Remove address|पता हटाएँ
Share|साझा करें
WhatsApp|WhatsApp
Choose a replacement size|नया साइज़ चुनें
On iPhone, add this site to your Home Screen from Safari, then open the installed app. In-app updates remain available.|iPhone पर Safari से होम स्क्रीन पर जोड़ें और ऐप खोलें। ऐप के अंदर अपडेट मिलते रहेंगे।
Previous photo|पिछली फ़ोटो
Next photo|अगली फ़ोटो
Product not found|उत्पाद नहीं मिला
Your previous bag is saved|आपका पिछला बैग सहेजा गया है
Review bag|बैग देखें
Dismiss|हटाएँ
COD order|COD ऑर्डर
Test refunded|टेस्ट रिफ़ंड हुआ
Refund under review|रिफ़ंड जाँच में
Refund failed|रिफ़ंड विफल
Link expired|लिंक समाप्त
Payment failed|भुगतान विफल
Return window (days · 0 manual)|वापसी अवधि (दिन · 0 मैन्युअल)
Hindi missing|हिन्दी अधूरी
Missing Hindi|हिन्दी अधूरी
Out of stock|स्टॉक समाप्त
Print packing slip|पैकिंग स्लिप प्रिंट करें
Packing Slip|पैकिंग स्लिप
Verify & cancel pending order|जाँच कर लंबित ऑर्डर रद्द करें
Pickups ready|पिकअप के लिए तैयार
Delete|हटाएँ
Back-in-stock demand|स्टॉक की माँग (अलर्ट)
Integrations status (read-only)|इंटीग्रेशन स्थिति
Recent counter sales|हाल की काउंटर बिक्री
One-time staff authenticator key|कर्मचारी की एक बार दिखने वाली ऑथेंटिकेटर कुंजी
Copy key|कुंजी कॉपी करें
I have saved this setup key safely|मैंने यह कुंजी सुरक्षित रूप से सहेज ली है
Done|हो गया
Pending COD / Counter|लंबित COD / काउंटर भुगतान
Cancelled / Refunded|रद्द / रिफ़ंड
Load older orders|पुराने ऑर्डर लोड करें
Display order|दिखाने का क्रम
Sort products|उत्पाद क्रमबद्ध करें
Model & fit note (optional)|मॉडल और फ़िट जानकारी (वैकल्पिक)
Preview on your photo|अपनी फ़ोटो पर देखें
Match with your photo|अपनी फ़ोटो से रंग मिलाएँ
Close photo preview|फ़ोटो प्रीव्यू बंद करें
Your photo stays on your device — never uploaded.|आपकी फ़ोटो सिर्फ़ आपके डिवाइस पर रहती है — कभी अपलोड नहीं होती।
Preview mode|प्रीव्यू मोड
Overlay|ऊपर रखें
Side by side|साथ में देखें
Add a photo of yourself to compare this fabric colour against your skin tone.|अपनी फ़ोटो जोड़ें और देखें कि यह कपड़ा आपके रंग के साथ कैसा लगता है।
Add a photo of yourself to position this product over it.|अपनी फ़ोटो जोड़ें और इस उत्पाद को उस पर रखकर देखें।
Choose photo|फ़ोटो चुनें
Take photo|फ़ोटो खींचें
JPG, PNG or WebP · up to 20 MB|JPG, PNG या WebP · अधिकतम 20 MB
Your photo|आपकी फ़ोटो
Drag product to reposition|उत्पाद को खींचकर सही जगह रखें
Choose product photo|उत्पाद की फ़ोटो चुनें
Size|आकार
Opacity|पारदर्शिता
Rotate|घुमाएँ
Blend white background|सफ़ेद बैकग्राउंड मिलाएँ
Reset|रीसेट करें
Change photo|फ़ोटो बदलें
Remove photo|फ़ोटो हटाएँ
Save preview|प्रीव्यू सहेजें
Saving…|सहेज रहे हैं…
Manual visual preview for colour & styling — not AI fitting.|रंग और स्टाइल देखने का सरल प्रीव्यू — यह AI फ़िटिंग नहीं है।
Please choose a JPG, PNG, or WebP photo.|कृपया JPG, PNG या WebP फ़ोटो चुनें।
Photo is too large. Please pick one under 20 MB.|फ़ोटो बहुत बड़ी है। कृपया 20 MB से छोटी फ़ोटो चुनें।
Could not read this photo. Please try a JPG, PNG, or WebP.|यह फ़ोटो पढ़ी नहीं जा सकी। कृपया JPG, PNG या WebP फ़ोटो चुनें।
Could not save preview image. Please try another photo.|प्रीव्यू इमेज सहेजी नहीं जा सकी। कृपया दूसरी फ़ोटो आज़माएँ।`
    .split("\n")
    .map((s) => s.split("|")),
);
export function t(s) {
  if (!hi) return s;
  const key = s.trim().replace(/\s+/g, " ");
  if (dict.has(key)) return s.replace(s.trim(), dict.get(key));
  if (key.startsWith("Refund ") && key.endsWith("unchanged."))
    return (
      "Razorpay में " +
      key.split(" in Razorpay")[0].slice(7) +
      " वापस करें? शिपमेंट अलग से रद्द करें। स्टॉक नहीं बदलेगा।"
    );
  if (key.endsWith(" and return all items to stock?"))
    return t(key.split(" and return")[0]) + " और सारा सामान स्टॉक में वापस डालें?";
  for (const prefix of [
    "Increase quantity",
    "Reduce quantity",
    "Decrease",
    "Increase",
    "Move",
    "Unpin",
    "Pin",
    "Remove photo",
    "Select",
    "Open",
    "Save",
    "Photo",
    "Mark",
    "New orders ·",
    "Minimum spend ₹",
  ])
    if (key.startsWith(prefix + " "))
      return t(prefix) + " " + t(key.slice(prefix.length + 1));
  if (key.startsWith("Add to bag ·"))
    return s.replace("Add to bag", "बैग में जोड़ें");
  return s
    .replace("featured pieces", "खास उत्पाद")
    .replace("Auto order", "स्वचालित क्रम")
    .replace("Custom order", "चुना गया क्रम")
    .replace("Track order →", "ऑर्डर देखें →");
}
