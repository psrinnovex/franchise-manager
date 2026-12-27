import { createClient as pe } from "npm:@supabase/supabase-js@2.121.0";
var Q = { P: "Present", H: "Half day", A: "Absent", L: "Paid leave", O: "Weekly off" }, be = { ...Q, U: "Leave, not paid" };
var L = (e) => String(e).padStart(2, "0"), X = (e) => `${e.getFullYear()}-${L(e.getMonth() + 1)}-${L(e.getDate())}`, x = (e) => {
let [t, o, n] = String(e).split("-").map(Number);
return new Date(t, (o || 1) - 1, n || 1);
}, C = (e, t) => {
let o = x(e);
return o.setDate(o.getDate() + t), X(o);
};
var E = { leave: "leave", advance: "an advance", correction: "an attendance correction", other: "help", resign: "permission to leave the job" };
var H = ["en-IN", "hi-IN", "kn-IN", "te-IN"], c = (e, t, o = { day: "numeric", month: "short" }) => /^\d{4}-\d\d(-\d\d)?$/.test(t || "") ? x(t.length === 7 ? t + "-01" : t).toLocaleDateString(H[e], o) : "", S = (e, t) => t ? `${c(e, t)} – ${c(e, C(t, 6))}` : "", _ = (e, t) => c(e, t, { month: "long" }), B = (e, t) => t.from ? t.to && t.to !== t.from ? `${c(e, t.from)} – ${c(e, t.to)}` : c(e, t.from) : "", D = (e, t) => {
let [o, n] = String(t || "0:0").split(":").map(Number);
return new Date(2026, 0, 1, o, n).toLocaleTimeString(H[e], { hour: "numeric", minute: "2-digit" });
}, l = (...e) => e.filter(Boolean).join(". ") + (e.filter(Boolean).length ? "." : ""), M = (e) => Number(e || 0).toLocaleString("en-IN"), O = (e, t) => `${M(e)} ${t}${Number(e) === 1 ? "" : "s"}`, T = "•••", $ = "\\p{Nd}", z = `${$}(?:[ ,.\\-]?${$})*`, p = (e, t = "giu") => new RegExp(e, t), ee = [
p(`(?:₹|(?<![\\p{L}\\p{M}])(?:rs|inr|rupees?)\\.?|रु(?:पये|पए|पया)?\\.?|ರೂ(?:ಪಾಯಿ)?\\.?|రూ(?:పాయలు|పాయల)?\\.?)[ :\\-]*${z}(?:\\s*(?:k|lakhs?|lacs?|l|crores?|cr|thousand)(?![\\p{L}\\p{M}]))?(?:\\s*\\/-)?`),
p(`${z}\\s*(?:\\/-|₹|(?:rs|inr|rupees?|bucks)(?![\\p{L}\\p{M}])\\.?|रु(?:पये|पए|पया)?|ರೂ(?:ಪಾಯಿ)?|రూ(?:పాయలు|పాయల)?|(?:k|lakhs?|lacs?|crores?|thousand|हज़ार|हजार|लाख|ಸಾವಿರ|ಲಕ್ಷ|వేలు|వేల|లక్షలు|లక్ష)(?![\\p{L}\\p{M}]))`)
], te = [p("(?<![A-Z0-9])[A-Z]{5}[ -]?\\d{4}[ -]?[A-Z](?![A-Z0-9])"), p("(?<![A-Z0-9])[A-Z]{4}0[A-Z0-9]{6}(?![A-Z0-9])"), p("[^\\s@]+@[^\\s@]+")], ne = p(`${$}(?:[ ,.\\-]?${$}){3,}`), oe = /salar|\bpay|\bpaid|wage|advance|bonus|incentive|\bnet\b|\bamount|deduct|\bcut\b|fine\b|सैलरी|वेतन|पगार|एडवांस|बोनस|कट|ಸಂಬಳ|ಮುಂಗಡ|ಬೋನಸ್|ಕಡಿತ|జీతం|అడ్వాన్స్|బోనస్|కోత/iu, se = (e) => /^(?:\d{4}[-.]\d{1,2}[-.]\d{1,2}|\d{1,2}[-. ]\d{1,2}[-. ](?:20)?\d\d)$/.test(e) || /^20[2-4]\d$/.test(e), re = /^You won ₹[\d,]+$/;
function y(e) {
let t = String(e ?? "").normalize("NFC").replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, (n) => n === "‌" || n === "‍" ? n : ""), o = oe.test(t);
for (let n of [...ee, ...te]) t = t.replace(n, T);
return t.replace(ne, (n) => se(n) ? n : [...n].filter((s) => /\p{Nd}/u.test(s)).length >= (o ? 4 : 5) ? T : n).replace(/\s+/g, " ").trim();
}
var W = ["Store report", "स्टोर रिपोर्ट", "ಅಂಗಡಿ ವರದಿ", "స్టోర్ రిపోర్ట్"], I = (e) => e === "*" ? W[0] : `${e} report`, ae = (e) => /shift$/i.test(e || "") ? e : `${e} shift`, ie = (e) => e < 0 ? "has expired" : e === 0 ? "is due today" : e === 1 ? "is due tomorrow" : `is due in ${e} days`, F = {
letter: [["Your offer letter is ready", "Open it, read it and accept it."], ["आपका ऑफर लेटर आ गया है", "खोलकर पढ़ें और स्वीकार करें।"], ["ನಿಮ್ಮ ಆಫರ್ ಲೆಟರ್ ಬಂದಿದೆ", "ತೆರೆದು ಓದಿ ಮತ್ತು ಒಪ್ಪಿಕೊಳ್ಳಿ."], ["మీ ఆఫర్ లెటర్ వచ్చింది", "తెరిచి చదివి అంగీకరించండి."]],
rules: [["New store rules", "Read them and tap Agree."], ["स्टोर के नए नियम", "पढ़ें और सहमति दें।"], ["ಸ್ಟೋರ್‌ನ ಹೊಸ ನಿಯಮಗಳು", "ಓದಿ ಮತ್ತು ಒಪ್ಪಿಗೆ ಕೊಡಿ."], ["స్టోర్ కొత్త నియమాలు", "చదివి అంగీకారం తెలపండి."]],
warn: [["You have a warning", "Open the app to read it. You can write your side."], ["आपको एक चेतावनी मिली है", "ऐप खोलकर पढ़ें। आप अपनी बात भी लिख सकते हैं।"], ["ನಿಮಗೆ ಒಂದು ಎಚ್ಚರಿಕೆ ಬಂದಿದೆ", "ಆ್ಯಪ್ ತೆರೆದು ಓದಿ. ನಿಮ್ಮ ಮಾತನ್ನೂ ಬರೆಯಬಹುದು."], ["మీకు ఒక హెచ్చరిక వచ్చింది", "యాప్ తెరిచి చదవండి. మీ వైపు మాట కూడా రాయవచ్చు."]],
ids: [["Your PAN or bank details were changed", "Open the app and check that they are right."], ["आपका PAN या बैंक विवरण बदला गया है", "ऐप खोलकर जाँच लें कि सब सही है।"], ["ನಿಮ್ಮ PAN ಅಥವಾ ಬ್ಯಾಂಕ್ ವಿವರ ಬದಲಾಗಿದೆ", "ಆ್ಯಪ್ ತೆರೆದು ಸರಿಯಾಗಿದೆಯೇ ನೋಡಿ."], ["మీ PAN లేదా బ్యాంక్ వివరాలు మార్చబడ్డాయి", "యాప్ తెరిచి సరిగ్గా ఉన్నాయో చూడండి."]],
prize: [["Your prize has been paid", "Well done. Open the app to see it."], ["आपका इनाम दे दिया गया है", "शाबाश। ऐप खोलकर देखें।"], ["ನಿಮ್ಮ ಬಹುಮಾನ ಪಾವತಿಯಾಗಿದೆ", "ಅಭಿನಂದನೆ. ಆ್ಯಪ್ ತೆರೆದು ನೋಡಿ."], ["మీ బహుమతి చెల్లించబడింది", "అభినందనలు. యాప్ తెరిచి చూడండి."]],
test: [["Alerts are working", "You will get alerts like this one on this phone."], ["सूचनाएँ काम कर रही हैं", "इस फोन पर ऐसी ही सूचनाएँ आएँगी।"], ["ಸೂಚನೆಗಳು ಕೆಲಸ ಮಾಡುತ್ತಿವೆ", "ಈ ಫೋನ್‌ಗೆ ಇಂತಹ ಸೂಚನೆಗಳು ಬರುತ್ತವೆ."], ["నోటిఫికేషన్లు పనిచేస్తున్నాయి", "ఈ ఫోన్‌కు ఇలాంటి నోటిఫికేషన్లు వస్తాయి."]],
paid: [["Your salary has been paid", "{m}. Open the app to see it."], ["आपका वेतन दे दिया गया है", "{m}। ऐप खोलकर देखें।"], ["ನಿಮ್ಮ ಸಂಬಳ ಪಾವತಿಯಾಗಿದೆ", "{m}. ಆ್ಯಪ್ ತೆರೆದು ನೋಡಿ."], ["మీ జీతం చెల్లించబడింది", "{m}. యాప్ తెరిచి చూడండి."]],
slip: [["Your {m} salary is ready", "Open the app to see your payslip."], ["{m} का आपका वेतन तैयार है", "ऐप खोलकर अपनी पे-स्लिप देखें।"], ["ನಿಮ್ಮ {m} ಸಂಬಳ ಸಿದ್ಧವಾಗಿದೆ", "ಆ್ಯಪ್ ತೆರೆದು ಪೇಸ್ಲಿಪ್ ನೋಡಿ."], ["మీ {m} జీతం సిద్ధంగా ఉంది", "యాప్ తెరిచి మీ పేస్లిప్ చూడండి."]],
ros: [["Your shifts are ready", "{w}. Open the app to see your days."], ["आपकी शिफ्ट तय हो गई है", "{w}। ऐप खोलकर अपने दिन देखें।"], ["ನಿಮ್ಮ ಶಿಫ್ಟ್‌ಗಳು ಸಿದ್ಧವಾಗಿವೆ", "{w}. ಆ್ಯಪ್ ತೆರೆದು ನಿಮ್ಮ ದಿನಗಳನ್ನು ನೋಡಿ."], ["మీ షిఫ్ట్‌లు సిద్ధంగా ఉన్నాయి", "{w}. యాప్ తెరిచి మీ రోజులు చూడండి."]],
shift: [["Your shift has changed", "Your usual shift is now {s}."], ["आपकी शिफ्ट बदल गई है", "अब आपकी शिफ्ट {s} है।"], ["ನಿಮ್ಮ ಶಿಫ್ಟ್ ಬದಲಾಗಿದೆ", "ಈಗ ನಿಮ್ಮ ಶಿಫ್ಟ್ {s}."], ["మీ షిఫ్ట్ మారింది", "ఇప్పుడు మీ షిఫ్ట్ {s}."]],
start: [["Your shift starts at {at}", "{s}. Please come on time."], ["आपकी शिफ्ट शुरू: {at}", "{s}। कृपया समय पर आएँ।"], ["ನಿಮ್ಮ ಶಿಫ್ಟ್ ಶುರು: {at}", "{s}. ದಯವಿಟ್ಟು ಸಮಯಕ್ಕೆ ಬನ್ನಿ."], ["మీ షిఫ్ట్ మొదలు: {at}", "{s}. దయచేసి సమయానికి రండి."]],
repdue: [["Send the {s} report", "{date}. It has not come yet."], ["{s} की रिपोर्ट भेजें", "{date}। अभी तक नहीं आई है।"], ["{s} ವರದಿ ಕಳುಹಿಸಿ", "{date}. ಇನ್ನೂ ಬಂದಿಲ್ಲ."], ["{s} రిపోర్ట్ పంపండి", "{date}. ఇంకా రాలేదు."]],
repday: [["Send the store report", "{date}. It has not come yet."], ["स्टोर रिपोर्ट भेजें", "{date}। अभी तक नहीं आई है।"], ["ಅಂಗಡಿ ವರದಿ ಕಳುಹಿಸಿ", "{date}. ಇನ್ನೂ ಬಂದಿಲ್ಲ."], ["స్టోర్ రిపోర్ట్ పంపండి", "{date}. ఇంకా రాలేదు."]],
repok: [["Your report was checked", "{s}, {date}."], ["आपकी रिपोर्ट जाँच ली गई है", "{s}, {date}।"], ["ನಿಮ್ಮ ವರದಿ ಪರಿಶೀಲಿಸಲಾಗಿದೆ", "{s}, {date}."], ["మీ రిపోర్ట్ పరిశీలించబడింది", "{s}, {date}."]],
rosdue: [["Upload next week’s roster", "{w}. It is not there yet."], ["अगले हफ्ते का रोस्टर अपलोड करें", "{w}। अभी तक नहीं डाला गया है।"], ["ಮುಂದಿನ ವಾರದ ರೋಸ್ಟರ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ", "{w}. ಇನ್ನೂ ಹಾಕಿಲ್ಲ."], ["వచ్చే వారం రోస్టర్ అప్‌లోడ్ చేయండి", "{w}. ఇంకా పెట్టలేదు."]],
hans: [["{n} answered you", "{x}"], ["{n} ने आपको जवाब दिया", "{x}"], ["{n} ನಿಮಗೆ ಉತ್ತರಿಸಿದ್ದಾರೆ", "{x}"], ["{n} మీకు జవాబిచ్చారు", "{x}"]],
hdone: [["Your question is solved", "If it is not, write again in the help desk."], ["आपका सवाल हल हो गया है", "अगर नहीं हुआ, तो हेल्प डेस्क में फिर लिखें।"], ["ನಿಮ್ಮ ಪ್ರಶ್ನೆ ಪರಿಹಾರವಾಗಿದೆ", "ಆಗಿಲ್ಲದಿದ್ದರೆ ಸಹಾಯ ಕೇಂದ್ರದಲ್ಲಿ ಮತ್ತೆ ಬರೆಯಿರಿ."], ["మీ ప్రశ్న పరిష్కరించబడింది", "కాకపోతే హెల్ప్ డెస్క్‌లో మళ్లీ రాయండి."]],
reqyes: [["Your request was approved", "{r}"], ["आपका अनुरोध मंज़ूर हो गया", "{r}"], ["ನಿಮ್ಮ ವಿನಂತಿ ಒಪ್ಪಿಗೆಯಾಗಿದೆ", "{r}"], ["మీ అభ్యర్థన ఆమోదించబడింది", "{r}"]],
reqno: [["Your request was not approved", "{r}"], ["आपका अनुरोध मंज़ूर नहीं हुआ", "{r}"], ["ನಿಮ್ಮ ವಿನಂತಿ ಒಪ್ಪಿಗೆಯಾಗಿಲ್ಲ", "{r}"], ["మీ అభ్యర్థన ఆమోదించబడలేదు", "{r}"]]
}, le = ["The owner", "मालिक", "ಮಾಲೀಕರು", "యజమాని"], U = ["Open the app to read it.", "ऐप खोलकर पढ़ें।", "ಆ್ಯಪ್ ತೆರೆದು ಓದಿ.", "యాప్ తెరిచి చదవండి."], de = ["Open the app to see the answer.", "जवाब देखने के लिए ऐप खोलें।", "ಉತ್ತರ ನೋಡಲು ಆ್ಯಪ್ ತೆರೆಯಿರಿ.", "జవాబు చూడటానికి యాప్ తెరవండి."], ce = (e, t) => e.replace(/\{(\w+)\}/g, (o, n) => t[n] ?? "").replace(/^[.,।\s]+/, "").trim(), R = {
req: (e) => [`${e.n} asks for ${E[e.t] || "help"}`, l(B(0, e), e.st, "Tap to answer")],
rep: (e) => [`${I(e.s)} has come`, l(c(0, e.date), e.o ? `${M(e.o)} orders` : "", `From ${e.n}`, e.st)],
repchg: (e) => [`${I(e.s)} was changed`, l(c(0, e.date), e.o ? `${M(e.o)} orders` : "", `By ${e.n}`, e.st)],
replate: (e) => [`${I(e.s)} is missing`, l(c(0, e.date), e.st, "Nobody has sent it yet")],
letok: (e) => [`${e.n} accepted the offer letter`, l(e.st)],
bank: (e) => [`Check ${e.n}’s bank details`, l(e.by && e.by === e.n ? "They added them in the staff app" : `${e.by || "The manager"} changed them`, "Confirm with the person before you pay")],
stadded: (e) => ["New staff added", l(`${e.by} added ${e.n}`, e.st)],
stleft: (e) => [`${e.n} has left`, l(`Marked by ${e.by}`, e.st)],
stnotice: (e) => [`${e.n} is leaving`, l(`Noted by ${e.by}`, e.st)],
rosin: (e) => ["Roster uploaded", l(S(0, e.w), `By ${e.n || "the store"}`, e.st)],
attin: (e) => ["Attendance uploaded", l(`By ${e.n || "the store"}`, e.st)],
rosmiss: (e) => ["Next week has no roster yet", l(S(0, e.w), e.st)],
lic: (e) => [`${e.t} ${ie(e.days)}`, l(e.st)],
task: (e) => ["Task due today", l(y(e.t), e.st)],
salday: (e) => [`Salary day is ${e.days ? "tomorrow" : "today"}`, l(`${_(0, e.m)} salary`, "Check that everyone is paid")],
morning: (e) => ["Waiting for you", l([e.r && O(e.r, "request"), e.p && O(e.p, "report") + " to check", e.h && O(e.h, "question")].filter(Boolean).join(", "))],
hask: (e) => [`${e.n} asks`, e.x || "A private message. Open the app to read it."],
hmsg: (e) => [`${e.n} wrote`, e.x || (e.pic ? "Sent a photo." : "A private message. Open the app to read it.")],
hissue: (e) => [`${e.side === "o" ? "The owner" : e.n} noted an issue`, e.x || "Open the app to read it."]
};
function P(e, t, o = {}) {
let n = F.letter[e] ? e : 0;
if (t === "note") return [re.test(o.t) ? o.t : y(o.t), y(o.b)];
if (o.x && (o = { ...o, x: y(o.x) }), R[t]) return R[t](o);
let s = F[t === "repdue" && o.s === "*" ? "repday" : t];
if (!s) return ["Store", U[n]];
let i = { m: _(n, o.m), w: S(n, o.w), s: o.s === "*" ? W[n] : n ? o.s : t === "start" ? ae(o.s) : o.s, at: D(n, o.at), date: c(n, o.date), n: o.side === "o" ? le[n] : o.n, x: o.x || U[n], r: B(n, o) || de[n] };
return s[n].map((a) => ce(a, i));
}
var Y = (e, t = {}) => /^h/.test(e) && t.id ? `help-${t.id}` : e === "note" ? `note-${t.id}` : ["ros", "shift", "morning", "test"].includes(e) ? e : "";
var u = (e) => new TextEncoder().encode(e), A = (...e) => {
let t = new Uint8Array(e.reduce((n, s) => n + s.length, 0)), o = 0;
for (let n of e)
t.set(n, o), o += n.length;
return t;
}, K = (e) => Uint8Array.from(atob(e.replace(/-/g, "+").replace(/_/g, "/")), (t) => t.charCodeAt(0)), w = (e) => btoa(String.fromCharCode(...new Uint8Array(e))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), Z = { name: "ECDH", namedCurve: "P-256" }, J = { name: "ECDSA", namedCurve: "P-256" }, h = async (e, t) => new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", e, { name: "HMAC", hash: "SHA-256" }, !1, ["sign"]), t));
async function fe(e, t, o, n) {
let s = K(t), i = n ? n.salt : crypto.getRandomValues(new Uint8Array(16)), a = n ? n.pair : await crypto.subtle.generateKey(Z, !0, ["deriveBits"]), d = new Uint8Array(await crypto.subtle.exportKey("raw", a.publicKey)), b = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", s, Z, !1, []) }, a.privateKey, 256)), m = await h(await h(K(o), b), A(u("WebPush: info\0"), s, d, [1])), r = await h(i, m), k = (await h(r, u("Content-Encoding: aes128gcm\0"))).slice(0, 16), v = (await h(r, u("Content-Encoding: nonce\0"))).slice(0, 12), g = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: v }, await crypto.subtle.importKey("raw", k, "AES-GCM", !1, ["encrypt"]), A(u(e), [2])));
return A(i, [0, 0, 16, 0, d.length], d, g);
}
async function V() {
let e = await crypto.subtle.generateKey(J, !0, ["sign", "verify"]);
return { pub: w(await crypto.subtle.exportKey("raw", e.publicKey)), priv: await crypto.subtle.exportKey("jwk", e.privateKey) };
}
var q = /* @__PURE__ */ new Map();
async function ue(e, t, o) {
let n = q.get(e + t.pub);
if (n && n.till > Date.now() + 36e5) return n.t;
let s = Date.now() + 12 * 36e5, i = `${w(u('{"typ":"JWT","alg":"ES256"}'))}.${w(u(JSON.stringify({ aud: e, exp: Math.floor(s / 1e3), sub: o })))}`, a = await crypto.subtle.importKey("jwk", { ...t.priv, key_ops: ["sign"] }, J, !1, ["sign"]), d = `${i}.${w(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, a, u(i)))}`;
return q.set(e + t.pub, { t: d, till: s }), d;
}
async function G(e, t, o, { from: n, ttl: s = 172800, urgency: i = "high" }) {
try {
let a = await fetch(e.endpoint, { method: "POST", redirect: "error", signal: AbortSignal.timeout(1e4), headers: { authorization: `vapid t=${await ue(new URL(e.endpoint).origin, o, n)}, k=${o.pub}`, "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: String(s), urgency: i }, body: await fe(JSON.stringify(t), e.p256dh, e.auth) });
return a.body && await a.body.cancel().catch(() => {
}), a.ok ? "ok" : a.status === 404 || a.status === 410 ? "gone" : (console.error("push", a.status, new URL(e.endpoint).host), "later");
} catch (a) {
return console.error("push", a && a.name), "later";
}
}
var f = (e, t = 200) => new Response(JSON.stringify(e), { status: t, headers: { "content-type": "application/json", "cache-control": "no-store", "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, x-client-info, apikey, content-type", "access-control-allow-methods": "POST, OPTIONS" } }), j = (e) => Deno.env.get(e) || "", he = (() => {
try {
let e = JSON.parse(j("SUPABASE_SECRET_KEYS") || "{}");
if (e.default) return e.default;
} catch {
}
return j("SUPABASE_SERVICE_ROLE_KEY");
})(), me = "https://pshr-franchise-manager.netlify.app", ge = "letter rules warn ids prize test paid slip ros shift start repdue repok rosdue hans hdone reqyes reqno note req rep repchg replate letok bank stadded stleft stnotice rosin attin rosmiss lic task salday morning hask hmsg hissue".split(" "), ye = crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([0, 1, 2, 3].map((e) => ["", "o"].map((t) => ge.map((o) => {
let n = P(e, o, { side: t, n: "N", st: "ST", t: "leave", b: "B", x: "X ABCDE1234F 123456789", by: "BY", o: 1234, r: 2, p: 1, h: 3, days: 5, s: "Morning" });
return o === "start" ? [n[0].split(/:| at /)[0], n[1]] : n;
})))))).then((e) => [...new Uint8Array(e)].slice(0, 6).map((t) => t.toString(16).padStart(2, "0")).join(""));
async function $e(e, t) {
let o = 0, n = null;
for (let s = 0; s < 10; s++) {
let i = await e("push_take", { k: t, n: 100 });
if (i.error) return i;
if (!i.list.length) break;
if (n ||= await e("push_keys", { p: null, v: null }), !n.pub) return { error: "busy" };
let a = [], d = /* @__PURE__ */ new Set(), b = async (r) => {
let [k, v] = P(r.lang, r.kind, r.d), g = { start: 3e3, repdue: 21600, morning: 21600 }[r.kind] || 172800, N = Date.now() - r.at > g * 1e3 ? "ok" : await G(r.to, { t: String(k).slice(0, 120), b: String(v).slice(0, 240), app: r.app, a: r.a, go: r.go, tag: Y(r.kind, r.go) || `a${r.a}`, hot: r.hot, quiet: r.quiet, at: r.at, n: r.n, l: r.lang }, n, { from: me, ttl: g, urgency: r.kind === "morning" ? "normal" : "high" });
N === "ok" ? (a.push(r.id), o++) : N === "gone" && d.add(r.to.endpoint);
};
for (let r = 0; r < i.list.length; r += 20) await Promise.all(i.list.slice(r, r + 20).map(b));
let m = await e("push_done", { k: t, sent: a, dead: [...d] });
if (m.error) return m;
if (i.list.length < 100) break;
}
return { ok: !0, n: o };
}
Deno.serve(async (e) => {
if (e.method === "OPTIONS") return f({});
if (e.method !== "POST") return f({ error: "method", words: await ye }, 405);
let t;
try {
let s = await e.text();
if (s.length > 2e3) throw 0;
t = JSON.parse(s) || {};
} catch {
return f({ error: "bad" }, 400);
}
let o = pe(j("SUPABASE_URL"), he, { auth: { persistSession: !1, autoRefreshToken: !1 } }), n = async (s, i) => {
let { data: a, error: d } = await o.rpc(s, i);
return d ? (console.error(s, d.message), { error: "busy" }) : a;
};
if (t.do === "push") {
let s = typeof t.k == "string" && /^[0-9a-f]{64}$/.test(t.k) ? await $e(n, t.k) : { error: "key" };
return f(s, s.error ? s.error === "key" ? 403 : 500 : 200);
}
if (t.do === "push-key") {
let s = (e.headers.get("authorization") || "").replace(/^Bearer /i, ""), i = s && (await o.auth.getUser(s)).data;
if (!i || !i.user) return f({ error: "login" }, 401);
let a = await n("push_keys", { p: null, v: null });
if (!a.error && !a.pub) {
let d = await V();
a = await n("push_keys", { p: d.pub, v: d.priv });
}
return a.pub ? f({ ok: !0, key: a.pub }) : f({ error: "busy" }, 500);
}
return f({ error: "bad" }, 400);
});
