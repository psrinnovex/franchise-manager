// What Chinni and Rocky say in voice chat (palvoice.js): the lines that are said in their own recorded voice, the same one as
// on the screens. Each row is [movement, English, Hindi, Kannada, Telugu]. No line has a number or an amount: it is recorded
// (tools/lines.mjs, tools/voices-sarvam.py) for both of them, so no line may show in Hindi whether a girl or a boy speaks.
// `girl` and `boy` are said by one of them only (their own name).
export const TALK = {
  both: {
    thanks: [['thumbs', 'Anytime! I am always here for you.', 'कभी भी! मैं हमेशा आपके लिए हूं।', 'ಯಾವಾಗ ಬೇಕಾದರೂ! ನಾನು ಸದಾ ನಿಮ್ಮ ಜೊತೆಗಿದ್ದೇನೆ.', 'ఎప్పుడైనా! నేను ఎప్పుడూ మీతో ఉంటా.']],
    how: [['wave', 'I am fine, thank you! How are you?', 'मैं ठीक हूं, धन्यवाद! आप कैसे हैं?', 'ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ, ಧನ್ಯವಾದ! ನೀವು ಹೇಗಿದ್ದೀರಿ?', 'నేను బాగున్నాను, ధన్యవాదాలు! మీరు ఎలా ఉన్నారు?']],
    help: [['point', 'Ask me about your score, target, shift, attendance, warnings, stars or a joke.', 'मुझसे अपना स्कोर, लक्ष्य, शिफ्ट, हाजिरी, चेतावनी, स्टार या एक चुटकुला पूछिए।', 'ನಿಮ್ಮ ಸ್ಕೋರ್, ಗುರಿ, ಶಿಫ್ಟ್, ಹಾಜರಾತಿ, ಎಚ್ಚರಿಕೆ, ಸ್ಟಾರ್ ಅಥವಾ ಒಂದು ಜೋಕ್ ಕೇಳಿ.', 'మీ స్కోర్, లక్ష్యం, షిఫ్ట్, హాజరు, హెచ్చరికలు, స్టార్ లేదా ఒక జోక్ అడగండి.']],
    welcome: [['wave', 'Welcome! Let us make today a super day.', 'स्वागत है! चलिए आज का दिन सुपर बनाते हैं।', 'ಸ್ವಾಗತ! ಇಂದಿನ ದಿನವನ್ನು ಸೂಪರ್ ಮಾಡೋಣ.', 'స్వాగతం! ఈ రోజును సూపర్‌గా చేద్దాం.']],
    bye: [['wave', 'Good night! Sleep well, champion.', 'शुभ रात्रि! अच्छी नींद लीजिए, चैंपियन।', 'ಶುಭ ರಾತ್ರಿ! ಚೆನ್ನಾಗಿ ನಿದ್ದೆ ಮಾಡಿ, ಚಾಂಪಿಯನ್.', 'శుభ రాత్రి! బాగా నిద్రపోండి, ఛాంపియన్.']],
    stop: [['wave', 'Okay! Tap me when you want to talk again.', 'ठीक है! जब बात करनी हो तो मुझे दबाइए।', 'ಸರಿ! ಮಾತನಾಡಬೇಕಾದರೆ ನನ್ನನ್ನು ಒತ್ತಿ.', 'సరే! మాట్లాడాలంటే నన్ను నొక్కండి.']],
    me: [['wave', 'Yes, I know you! You are the one I am here for.', 'हां, मैं आपको जानता हूं! मैं आपके लिए ही यहां हूं।', 'ಹೌದು, ನಾನು ನಿಮ್ಮನ್ನು ಗುರುತಿಸುತ್ತೇನೆ! ನಾನು ನಿಮಗಾಗಿಯೇ ಇಲ್ಲಿದ್ದೇನೆ.', 'అవును, నేను మిమ్మల్ని గుర్తుపట్టాను! నేను మీ కోసమే ఇక్కడ ఉన్నాను.']],
    love: [['love', 'Aww! I like working with you too.', 'वाह! मुझे भी आपके साथ काम करना पसंद है।', 'ಅಯ್ಯೋ! ನನಗೂ ನಿಮ್ಮ ಜೊತೆ ಕೆಲಸ ಮಾಡಲು ಇಷ್ಟ.', 'అయ్యో! నాకూ మీతో పని చేయడం ఇష్టమే.']],
    cheer: [
      ['cheer', 'Every shift you finish well is a brick in your future. Keep going.', 'आपकी हर अच्छी शिफ्ट आपके भविष्य की ईंट है। लगे रहिए।', 'ನೀವು ಚೆನ್ನಾಗಿ ಮುಗಿಸುವ ಪ್ರತಿ ಶಿಫ್ಟ್ ನಿಮ್ಮ ಭವಿಷ್ಯದ ಇಟ್ಟಿಗೆ. ಮುಂದುವರಿಸಿ.', 'మీరు బాగా పూర్తి చేసే ప్రతి షిఫ్ట్ మీ భవిష్యత్తుకు ఒక ఇటుక. కొనసాగించండి.'],
      ['flex', 'Nobody watches every minute, and still you do it right. That is real character.', 'कोई हर मिनट नहीं देख रहा, फिर भी आप सही करते हैं। यही असली चरित्र है।', 'ಯಾರೂ ಪ್ರತಿ ಕ್ಷಣ ನೋಡುತ್ತಿಲ್ಲ, ಆದರೂ ನೀವು ಸರಿಯಾಗಿ ಮಾಡುತ್ತೀರಿ. ಇದೇ ನಿಜವಾದ ಗುಣ.', 'ఎవరూ ప్రతి నిమిషం చూడటం లేదు, అయినా మీరు సరిగ్గా చేస్తారు. ఇదే నిజమైన గుణం.'],
    ],
    joke: [
      ['giggle', 'Why did the mobile phone go to the doctor? Because it caught a virus!', 'मोबाइल फोन डॉक्टर के पास क्यों गया? क्योंकि उसे वायरस लग गया था!', 'ಮೊಬೈಲ್ ಫೋನ್ ವೈದ್ಯರ ಬಳಿಗೆ ಯಾಕೆ ಹೋಯಿತು? ಅದಕ್ಕೆ ವೈರಸ್ ಬಂದಿತ್ತು!', 'మొబైల్ ఫోన్ డాక్టర్ దగ్గరికి ఎందుకు వెళ్ళింది? దానికి వైరస్ వచ్చింది!'],
      ['giggle', 'Why do bees hum? Because they do not know the words!', 'मधुमक्खियां गुनगुनाती क्यों हैं? क्योंकि उन्हें बोल्ट नहीं आते!', 'ಜೇನುನೊಣಗಳು ಯಾಕೆ ಗುನುಗುನಿಸುತ್ತವೆ? ಅವಕ್ಕೆ ಪದಗಳು ಗೊತ್ತಿಲ್ಲ!', 'తేనెటీగలు ఎందుకు గుసగుసలాడుతాయి? వాటికి పాటల మాటలు రావు!'],
      ['giggle', 'Why did the boy put sugar under his pillow? To have sweet dreams!', 'लड़के ने तकिए के नीचे चीनी क्यों रखी? मीठे सपने देखने के लिए!', 'ಹುಡುಗ ತಲೆದಿಂಬಿನ ಕೆಳಗೆ ಸಕ್ಕರೆ ಯಾಕೆ ಇಟ್ಟ? ಸಿಹಿ ಕನಸು ಬರಲಿ ಎಂದು!', 'అబ్బాయి దిండు కింద పంచదార ఎందుకు పెట్టాడు? తీపి కలలు రావాలని!'],
      ['giggle', 'What did the tea say to the biscuit? You are the best company!', 'चाय ने बिस्किट से क्या कहा? तुम सबसे अच्छे साथी हो!', 'ಚಹಾ ಬಿಸ್ಕತ್ತಿಗೆ ಏನು ಹೇಳಿತು? ನೀನೇ ಅತ್ಯುತ್ತಮ ಸಂಗಾತಿ!', 'టీ బిస్కెట్‌తో ఏమన్నది? నువ్వే నాకు అత్యుత్తమ తోడు!'],
      ['giggle', 'Why did the mirror laugh? Because it saw who was looking!', 'आईना क्यों हंसा? क्योंकि उसने देखा कौन देख रहा है!', 'ಕನ್ನಡಿ ಯಾಕೆ ನಕ್ಕಿತು? ಯಾರು ನೋಡುತ್ತಿದ್ದಾರೆ ಎಂದು ಕಂಡಿತು!', 'అద్దం ఎందుకు నవ్వింది? ఎవరు చూస్తున్నారో చూసింది!'],
    ],
  },
  girl: { who: [['point', 'I am Chinni, your little helper on the bar below.', 'मैं चिन्नी हूं, नीचे बार पर आपकी छोटी साथी।', 'ನಾನು ಚಿನ್ನಿ, ಕೆಳಗಿನ ಬಾರ್‌ನಲ್ಲಿ ನಿಮ್ಮ ಪುಟ್ಟ ಸಂಗಾತಿ.', 'నేను చిన్ని, కింది బార్‌లో మీ చిన్న తోడు.']] },
  boy: { who: [['point', 'I am Rocky, your friend on the bar below.', 'मैं रॉकी हूं, नीचे बार पर आपका दोस्त।', 'ನಾನು ರಾಕಿ, ಕೆಳಗಿನ ಬಾರ್‌ನಲ್ಲಿ ನಿಮ್ಮ ಗೆಳೆಯ.', 'నేను రాకీ, కింది బార్‌లో మీ స్నేహితుడు.']] },
};
