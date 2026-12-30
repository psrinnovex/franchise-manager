// The line that cheers on the top three of the last counted day: one for each team, in three tones — funny, silly and serious —
// turning from one day to the next, so the same joke is not heard twice in a row. Same four languages as lang.js.
// `motiv(team, l, day)` gives [tone, line]; the tone is the key of the word for its label ('funny', 'silly', 'serious' in lang.js).
export const TONES = ['funny', 'silly', 'serious'];
const M = {
  packer: {
    funny: ['Pack like the parcel is a gift for your favourite person.', 'पैक ऐसे करें जैसे पार्सल आपके पसंदीदा इंसान का तोहफा हो।', 'ಪಾರ್ಸೆಲ್ ನಿಮ್ಮ ಮೆಚ್ಚಿನವರಿಗೆ ಉಡುಗೊರೆ ಎಂಬಂತೆ ಪ್ಯಾಕ್ ಮಾಡಿ.', 'పార్సెల్ మీ ఇష్టమైన వ్యక్తికి బహుమతి అన్నట్టు ప్యాక్ చేయండి.'],
    silly: ['Fast hands, happy homes! The parcels are cheering your name.', 'तेज़ हाथ, खुश घर! पार्सल आपका नाम पुकार रहे हैं।', 'ವೇಗದ ಕೈ, ಸಂತಸದ ಮನೆಗಳು! ಪಾರ್ಸೆಲ್‌ಗಳು ನಿಮ್ಮ ಹೆಸರು ಕೂಗುತ್ತಿವೆ.', 'వేగమైన చేతులు, సంతోషమైన ఇళ్లు! పార్సెల్లు మీ పేరే అంటున్నాయి.'],
    serious: ['One wrong item spoils a whole order. Pause one second at the bin.', 'एक गलत आइटम पूरा ऑर्डर खराब कर देता है। बिन पर एक पल रुकें।', 'ಒಂದು ತಪ್ಪು ವಸ್ತು ಇಡೀ ಆರ್ಡರ್ ಕೆಡಿಸುತ್ತದೆ. ಬಿನ್ ಬಳಿ ಒಂದು ಕ್ಷಣ ನಿಲ್ಲಿ.', 'ఒక తప్పు వస్తువు మొత్తం ఆర్డర్‌ను పాడు చేస్తుంది. బిన్ దగ్గర ఒక క్షణం ఆగండి.'],
  },
  putaway: {
    funny: ['Shelves look better when you touch them. Go on, make them pretty.', 'आपके हाथ लगें तो शेल्फ सुंदर लगते हैं। चलिए, सजाइए।', 'ನಿಮ್ಮ ಕೈ ತಾಗಿದರೆ ಶೆಲ್ಫ್ ಚೆನ್ನಾಗಿ ಕಾಣುತ್ತದೆ. ಬನ್ನಿ, ಅಲಂಕರಿಸಿ.', 'మీ చేతులు తగిలితే షెల్ఫ్‌లు అందంగా ఉంటాయి. రండి, అలంకరించండి.'],
    silly: ['Every box you place is a tiny tower. Do not let it fall on your toe!', 'आपका रखा हर डिब्बा एक छोटा टावर है। पैर पर गिरने न दें!', 'ನೀವು ಇಡುವ ಪ್ರತಿ ಬಾಕ್ಸ್ ಒಂದು ಸಣ್ಣ ಗೋಪುರ. ಕಾಲಿನ ಮೇಲೆ ಬೀಳಬಾರದು!', 'మీరు పెట్టే ప్రతి బాక్స్ ఒక చిన్న గోపురం. కాలిపై పడకూడదు!'],
    serious: ['Right rack, right row. One misplaced box costs the next shift ten minutes.', 'सही रैक, सही पंक्ति। एक गलत डिब्बा अगली शिफ्ट के दस मिनट ले जाता है।', 'ಸರಿಯಾದ ರ್ಯಾಕ್, ಸರಿಯಾದ ಸಾಲು. ಒಂದು ತಪ್ಪು ಬಾಕ್ಸ್ ಮುಂದಿನ ಶಿಫ್ಟ್‌ನ ಹತ್ತು ನಿಮಿಷ ಕಸಿದುಕೊಳ್ಳುತ್ತದೆ.', 'సరైన ర్యాక్, సరైన వరుస. ఒక తప్పు బాక్స్ తదుపరి షిఫ్ట్‌కు పది నిమిషాలు పోగొడుతుంది.'],
  },
  ret: {
    funny: ['Returns are the boomerang of shopping. Catch them before they hit!', 'रिटर्न शॉपिंग का बूमरैंग है। गिरने से पहले पकड़ लें!', 'ರಿಟರ್ನ್ ಶಾಪಿಂಗ್‌ನ ಬೂಮರ್ಯಾಂಗ್. ಬೀಳುವ ಮೊದಲೇ ಹಿಡಿಯಿರಿ!', 'రిటర్న్‌లు షాపింగ్ బూమరాంగ్. పడే ముందే పట్టుకోండి!'],
    silly: ['A returned item is a parcel that forgot its way home. Walk it back!', 'रिटर्न आइटम वह पार्सल है जो रास्ता भूल आया। उसे घर पहुंचाइए!', 'ರಿಟರ್ನ್ ವಸ್ತು ದಾರಿ ಮರೆತ ಪಾರ್ಸೆಲ್. ಅದನ್ನು ಮನೆಗೆ ಕರೆದೊಯ್ಯಿರಿ!', 'రిటర్న్ వస్తువు దారి మరచిన పార్సెల్. దాన్ని ఇంటికి చేర్చండి!'],
    serious: ['Check every return properly. One missed dent becomes a customer complaint.', 'हर रिटर्न ठीक से जांचें। छूटा हुआ एक निशान शिकायत बन जाता है।', 'ಪ್ರತಿ ರಿಟರ್ನ್ ಸರಿಯಾಗಿ ಪರೀಕ್ಷಿಸಿ. ತಪ್ಪಿದ ಒಂದು ಗುರುತು ದೂರು ಆಗುತ್ತದೆ.', 'ప్రతి రిటర్న్ సరిగ్గా చూడండి. మిస్ అయిన ఒక గుర్తు ఫిర్యాదు అవుతుంది.'],
  },
  si: {
    funny: ['You are the captain. The ship is a dark store and it runs on chai.', 'आप कप्तान हैं। जहाज़ एक डार्क स्टोर है और चाय पर चलता है।', 'ನೀವು ಕ್ಯಾಪ್ಟನ್. ಹಡಗು ಡಾರ್ಕ್ ಸ್ಟೋರ್, ಅದು ಚಹಾದಲ್ಲಿ ಓಡುತ್ತದೆ.', 'మీరు కెప్టెన్. ఓడ డార్క్ స్టోర్, అది టీతో నడుస్తుంది.'],
    silly: ['A good shift incharge is 10% plan and 90% snacks. Share the snacks.', 'अच्छा शिफ्ट इंचार्ज 10% प्लान और 90% नाश्ता है। नाश्ता बांटिए।', 'ಒಳ್ಳೆಯ ಶಿಫ್ಟ್ ಇನ್‌ಚಾರ್ಜ್ 10% ಯೋಜನೆ, 90% ತಿಂಡಿ. ತಿಂಡಿ ಹಂಚಿ.', 'మంచి షిఫ్ట్ ఇన్‌చార్జ్ 10% ప్లాన్, 90% స్నాక్స్. స్నాక్స్ పంచండి.'],
    serious: ['Your team copies your pace. Set the pace you want to see.', 'आपकी टीम आपकी चाल कॉपी करती है। वही चाल चलें जो आप देखना चाहते हैं।', 'ನಿಮ್ಮ ತಂಡ ನಿಮ್ಮ ವೇಗವನ್ನೇ ಅನುಸರಿಸುತ್ತದೆ. ನೀವು ಬಯಸುವ ವೇಗವನ್ನು ಹಾಕಿ.', 'మీ టీమ్ మీ వేగాన్నే అనుకరిస్తుంది. మీరు కోరుకునే వేగాన్ని చూపండి.'],
  },
};
export function motiv(team, l = 0, day = '') {
  const T = M[team] || M.packer, n = Math.floor(Date.parse(`${day}T00:00:00Z`) / 864e5) || 0, tone = TONES[((n % 3) + 3) % 3];
  return [tone, T[tone][l] || T[tone][0]];
}
