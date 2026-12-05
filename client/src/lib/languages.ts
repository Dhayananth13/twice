import {
  DEFAULT_LANGUAGE,
  getLanguageInfo,
  isSupportedLanguageCode,
  SUPPORTED_LANGUAGES,
  type LanguageCode,
} from '@shared/languages';

export {
  DEFAULT_LANGUAGE,
  getLanguageInfo,
  isSupportedLanguageCode,
  SUPPORTED_LANGUAGES,
  type LanguageCode,
};

export interface LanguagePreferences {
  callerLanguage: LanguageCode;
  replyLanguage: LanguageCode;
}

const LANG_STORAGE_KEY = 'twice.languagePreferences.v1';

export function loadLanguagePreferences(): LanguagePreferences {
  if (typeof window === 'undefined') {
    return {
      callerLanguage: DEFAULT_LANGUAGE,
      replyLanguage: DEFAULT_LANGUAGE,
    };
  }
  try {
    const raw = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (!raw) {
      return {
        callerLanguage: DEFAULT_LANGUAGE,
        replyLanguage: DEFAULT_LANGUAGE,
      };
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      callerLanguage: isSupportedLanguageCode(parsed.callerLanguage)
        ? parsed.callerLanguage
        : DEFAULT_LANGUAGE,
      replyLanguage: isSupportedLanguageCode(parsed.replyLanguage)
        ? parsed.replyLanguage
        : DEFAULT_LANGUAGE,
    };
  } catch {
    return {
      callerLanguage: DEFAULT_LANGUAGE,
      replyLanguage: DEFAULT_LANGUAGE,
    };
  }
}

export function saveLanguagePreferences(prefs: LanguagePreferences): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(LANG_STORAGE_KEY, JSON.stringify(prefs));
}

export const TWICE_SPEAK_SCRIPTS: Readonly<Record<LanguageCode, string>> = {
  'en-IN':
    'This call is being checked by a scam safety assistant. Real police, CBI and banks never ask for money on a call. This conversation is ending now, and this number is being reported to the cyber crime helpline 1930.',
  'hi-IN':
    'इस कॉल की जांच एक स्कैम सुरक्षा सहायक द्वारा की जा रही है। असली पुलिस, सीबीआई और बैंक कभी भी फोन पर पैसे नहीं मांगते। यह बातचीत यहीं समाप्त हो रही है, और इस नंबर की रिपोर्ट साइबर क्राइम हेल्पलाइन 1930 पर की जा रही है।',
  'ta-IN':
    'இந்த அழைப்பை ஒரு மோசடி பாதுகாப்பு உதவியாளர் சரிபார்க்கிறார். உண்மையான காவல்துறை, சிபிஐ மற்றும் வங்கிகள் ஒருபோதும் தொலைபேசியில் பணம் கேட்க மாட்டார்கள். இந்த உரையாடல் இப்போது முடிகிறது, இந்த எண் சைபர் கிரைம் உதவி எண் 1930-க்கு புகாரளிக்கப்படுகிறது.',
  'te-IN':
    'ఈ కాల్‌ను ఒక స్కామ్ భద్రతా సహాయకుడు పరిశీలిస్తున్నారు. నిజమైన పోలీసులు, సీబీఐ మరియు బ్యాంకులు ఫోన్‌లో ఎప్పుడూ డబ్బు అడగవు. ఈ సంభాషణ ఇక్కడితో ముగుస్తోంది, మరియు ఈ నంబర్‌ను సైబర్ క్రైమ్ హెల్ప్‌లైన్ 1930కి నివేదిస్తున్నాము.',
  'kn-IN':
    'ಈ ಕರೆಯನ್ನು ಸ್ಕ್ಯಾಮ್ ಸುರಕ್ಷತಾ ಸಹಾಯಕರು ಪರಿಶೀಲಿಸುತ್ತಿದ್ದಾರೆ. ನಿಜವಾದ ಪೊಲೀಸರು, ಸಿಬಿಐ ಮತ್ತು ಬ್ಯಾಂಕುಗಳು ಕರೆಯಲ್ಲಿ ಎಂದಿಗೂ ಹಣ ಕೇಳುವುದಿಲ್ಲ. ಈ ಮಾತುಕತೆ ಈಗ ಕೊನೆಗೊಳ್ಳುತ್ತಿದೆ, ಮತ್ತು ಈ ಸಂಖ್ಯೆಯನ್ನು ಸೈಬರ್ ಕ್ರೈಂ ಸಹಾಯವಾಣಿ 1930ಗೆ ವರದಿ ಮಾಡಲಾಗುತ್ತಿದೆ.',
  'ml-IN':
    'ഈ കോൾ ഒരു തട്ടിപ്പ് സുരക്ഷാ സഹായി പരിശോധിക്കുകയാണ്. യഥാർത്ഥ പോലീസും സിബിഐയും ബാങ്കുകളും ഫോണിലൂടെ ഒരിക്കലും പണം ആവശ്യപ്പെടില്ല. ഈ സംഭാഷണം ഇവിടെ അവസാനിക്കുന്നു, ഈ നമ്പർ സൈബർ ക്രൈം ഹെൽപ്പ്‌ലൈൻ 1930-ൽ റിപ്പോർട്ട് ചെയ്യുകയാണ്.',
  'mr-IN':
    'या कॉलची तपासणी एका स्कॅम सुरक्षा सहाय्यकाद्वारे केली जात आहे. खरे पोलीस, सीबीआय आणि बँका फोनवर कधीही पैसे मागत नाहीत. हे संभाषण आता संपत आहे, आणि या नंबरची तक्रार सायबर क्राइम हेल्पलाइन 1930 वर केली जात आहे.',
  'bn-IN':
    'এই কলটি একটি স্ক্যাম নিরাপত্তা সহকারী দ্বারা যাচাই করা হচ্ছে। আসল পুলিশ, সিবিআই এবং ব্যাংক কখনো ফোনে টাকা চায় না। এই কথোপকথন এখনই শেষ হচ্ছে, এবং এই নম্বরটি সাইবার ক্রাইম হেল্পলাইন 1930-এ রিপোর্ট করা হচ্ছে।',
  'gu-IN':
    'આ કૉલની તપાસ એક સ્કેમ સુરક્ષા સહાયક દ્વારા કરવામાં આવી રહી છે. અસલી પોલીસ, સીબીઆઈ અને બેંકો ક્યારેય ફોન પર પૈસા માંગતા નથી. આ વાતચીત અહીં પૂરી થાય છે, અને આ નંબરની ફરિયાદ સાયબર ક્રાઈમ હેલ્પલાઇન 1930 પર કરવામાં આવી રહી છે.',
  'pa-IN':
    'ਇਸ ਕਾਲ ਦੀ ਜਾਂਚ ਇੱਕ ਸਕੈਮ ਸੁਰੱਖਿਆ ਸਹਾਇਕ ਵੱਲੋਂ ਕੀਤੀ ਜਾ ਰਹੀ ਹੈ। ਅਸਲੀ ਪੁਲਿਸ, ਸੀਬੀਆਈ ਅਤੇ ਬੈਂਕ ਕਦੇ ਵੀ ਫ਼ੋਨ ਤੇ ਪੈਸੇ ਨਹੀਂ ਮੰਗਦੇ। ਇਹ ਗੱਲਬਾਤ ਹੁਣ ਖਤਮ ਹੋ ਰਹੀ ਹੈ, ਅਤੇ ਇਸ ਨੰਬਰ ਦੀ ਰਿਪੋਰਟ ਸਾਈਬਰ ਕ੍ਰਾਈਮ ਹੈਲਪਲਾਈਨ 1930 ਤੇ ਕੀਤੀ ਜਾ ਰਹੀ ਹੈ।',
  'ur-IN':
    'اس کال کی جانچ ایک اسکیم سیفٹی اسسٹنٹ کے ذریعے کی جا رہی ہے۔ اصلی پولیس، سی بی آئی اور بینک کبھی بھی کال پر پیسے نہیں مانگتے۔ یہ گفتگو اب ختم ہو رہی ہے، اور اس نمبر کی اطلاع سائبر کرائم ہیلپ لائن 1930 کو دی جا رہی ہے۔',
};

export const AFTER_CALL_SPEECH_SCRIPTS: Readonly<Record<LanguageCode, string>> =
  {
    'en-IN':
      "You did the right thing by hanging up. Take a deep breath. You are safe and you are not in trouble. Remember these three facts. First: No 'digital arrest' exists in Indian law. Second: Real police never ask for money on a call. Third: You can always hang up and call back on an official number. If you shared any bank details or sent money, call 1930 right away, or report at cybercrime.gov.in and Sanchar Saathi Chakshu.",
    'hi-IN':
      'फोन काटकर आपने बिल्कुल सही किया। गहरी सांस लें, आप सुरक्षित हैं और किसी मुसीबत में नहीं हैं। ये तीन बातें याद रखें: भारतीय कानून में कोई डिजिटल अरेस्ट नहीं होता। असली पुलिस कभी फोन पर पैसे नहीं मांगती। आप हमेशा फोन काटकर आधिकारिक नंबर पर खुद कॉल कर सकते हैं। जरूरत हो तो तुरंत 1930 पर कॉल करें।',
    'ta-IN':
      'அழைப்பைத் துண்டித்தது மிகவும் சரியான செயல். நீங்கள் பாதுகாப்பாக இருக்கிறீர்கள், எந்தப் பிரச்சனையிலும் இல்லை. இந்திய சட்டத்தில் டிஜிட்டல் கைது என்ற ஒன்று இல்லை. உண்மையான காவல்துறை அழைப்பில் பணம் கேட்காது. உதவிக்கு 1930-ஐ அழைக்கவும்.',
    'te-IN':
      'కాల్ కట్ చేసి మీరు సరైన పని చేశారు. మీరు సురక్షితంగా ఉన్నారు. భారత చట్టంలో డిజిటల్ అరెస్ట్ అనేది లేదు. నిజమైన పోలీసులు ఫోన్‌లో డబ్బులు అడగరు. సహాయం కోసం వెంటనే 1930కు కాల్ చేయండి.',
    'kn-IN':
      'ಕರೆ ಕಟ್ ಮಾಡಿ ನೀವು ಸರಿಯಾದ ಕೆಲಸ ಮಾಡಿದ್ದೀರಿ. ನೀವು ಸುరಕ್ಷಿತವಾಗಿದ್ದೀರಿ. ಭಾರತೀಯ ಕಾನೂನಿನಲ್ಲಿ ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್ ಎಂಬುದಿಲ್ಲ. ನಿಜವಾದ ಪೊಲೀಸರು ಕರೆಯಲ್ಲಿ ಹಣ ಕೇಳುವುದಿಲ್ಲ. ಸಹಾಯಕ್ಕಾಗಿ 1930ಗೆ ಕರೆ ಮಾಡಿ.',
    'ml-IN':
      'കോൾ കട്ട് ചെയ്തത് ശരിയായ തീരുമാനമാണ്. നിങ്ങൾ സുരക്ഷിതനാണ്. ഇന്ത്യൻ നിയമത്തിൽ ഡിജിറ്റൽ അറസ്റ്റ് എന്നൊന്നില്ല. യഥാർത്ഥ പോലീസ് ഫോണിലൂടെ പണം ആവശ്യപ്പെടില്ല. സഹായത്തിനായി 1930-ൽ വിളിക്കുക.',
    'mr-IN':
      'फोन बंद करून तुम्ही अगदी बरोबर केले. तुम्ही सुरक्षित आहात. भारतीय कायद्यात डिजिटल अटक अस्तित्वात नाही. खरे पोलीस कधीही फोनवर पैसे मागत नाहीत. मदतीसाठी तात्काळ 1930 वर कॉल करा.',
    'bn-IN':
      'ফোন কেটে আপনি একদম ঠিক কাজ করেছেন। আপনি নিরাপদ আছেন। ভারতীয় আইনে কোনো ডিজিটাল অ্যারেস্ট নেই। আসল পুলিশ ফোনে টাকা চায় না। সাহায্যের জন্য 1930 নম্বরে কল করুন।',
    'gu-IN':
      'ફોન કાપીને તમે એકદમ સાચું કર્યું. તમે સુરક્ષિત છો. ભારતીય કાયદામાં ડિજિટલ અરેસ્ટ જેવું કંઈ નથી. અસલી પોલીસ ક્યારેય ફોન પર પૈસા માંગતી નથી. મદદ માટે 1930 પર કૉલ કરો.',
    'pa-IN':
      'ਫ਼ੋਨ ਕੱਟ ਕੇ ਤੁਸੀਂ ਬਿਲਕੁਲ ਸਹੀ ਕੀਤਾ। ਤੁਸੀਂ ਸੁਰੱਖਿਅਤ ਹੋ। ਭਾਰਤੀ ਕਾਨੂੰਨ ਵਿੱਚ ਕੋਈ ਡਿਜੀਟਲ ਗ੍ਰਿਫ਼ਤਾਰੀ ਨਹੀਂ ਹੁੰਦੀ। ਅਸਲੀ ਪੁਲਿਸ ਕਦੇ ਪੈਸੇ ਨਹੀਂ ਮੰਗਦੀ। ਮਦਦ ਲਈ 1930 ਤੇ ਕਾਲ ਕਰੋ।',
    'ur-IN':
      'کال کاٹ کر آپ نے بالکل صحیح کیا۔ آپ محفوظ ہیں۔ ہندوستانی قانون میں کوئی ڈیجیٹل گرفتاری نہیں ہوتی۔ اصلی پولیس کبھی فون پر پیسے نہیں مانگتی۔ مدد کے لیے 1930 پر کال کریں۔',
  };

export function pickVoiceForLanguage(
  voices: readonly SpeechSynthesisVoice[],
  langCode: LanguageCode,
): { voice?: SpeechSynthesisVoice; matchedTarget: boolean } {
  const lower = langCode.toLowerCase();
  const base = lower.split('-')[0];

  const exact = voices.find((v) => v.lang.toLowerCase() === lower);
  if (exact) return { voice: exact, matchedTarget: true };

  const prefix = voices.find((v) => v.lang.toLowerCase().startsWith(base));
  if (prefix) return { voice: prefix, matchedTarget: true };

  const englishFallback =
    voices.find((v) => v.lang.toLowerCase() === 'en-in') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en'));

  return { voice: englishFallback, matchedTarget: false };
}
