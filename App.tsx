import React, { useEffect, useMemo, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import {
  Alert,
  Modal,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  Pressable,
  Vibration,
  View,
} from "react-native";
import * as Speech from "expo-speech";
import * as Haptics from "expo-haptics";
import * as Clipboard from "expo-clipboard";
import { Audio } from "expo-av";
import { transcribeAudioFile } from "./src/services/transcription";
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from "expo-speech-recognition";

type SymbolCategory = "people" | "needs" | "feelings" | "places" | "questions" | "actions";

const LOCAL_PROFILE_KEY = "mostame3.profile.v1";
const AUDIO_QUEUE_KEY = "@mostame_audio_queue";
type AudioNote = { id: string; uri: string; text: string; status: "pending" | "processing" | "done"; createdAt: string; language?: string; error?: string };

type SymbolItem = {
  id: string;
  label: string;
  icon: string;
  category: SymbolCategory;
};

const categories: { id: SymbolCategory; label: string; icon: string }[] = [
  { id: "people", label: "الأشخاص", icon: "👥" },
  { id: "needs", label: "احتياجاتي", icon: "🤲" },
  { id: "feelings", label: "مشاعري", icon: "💛" },
  { id: "places", label: "الأماكن", icon: "📍" },
  { id: "questions", label: "أسئلة", icon: "❓" },
  { id: "actions", label: "أفعال", icon: "🏃" },
];

const symbols: SymbolItem[] = [
  { id: "me", label: "أنا", icon: "🙋", category: "people" },
  { id: "you", label: "أنت", icon: "🫵", category: "people" },
  { id: "mother", label: "أمي", icon: "👩", category: "people" },
  { id: "father", label: "أبي", icon: "👨", category: "people" },
  { id: "friend", label: "صديقي", icon: "🧑‍🤝‍🧑", category: "people" },
  { id: "doctor", label: "الطبيب", icon: "🧑‍⚕️", category: "people" },
  { id: "water", label: "ماء", icon: "💧", category: "needs" },
  { id: "food", label: "طعام", icon: "🍲", category: "needs" },
  { id: "medicine", label: "دواء", icon: "💊", category: "needs" },
  { id: "bathroom", label: "الحمام", icon: "🚻", category: "needs" },
  { id: "help", label: "مساعدة", icon: "🆘", category: "needs" },
  { id: "rest", label: "أريد الراحة", icon: "🛏️", category: "needs" },
  { id: "happy", label: "سعيد", icon: "😊", category: "feelings" },
  { id: "sad", label: "حزين", icon: "😢", category: "feelings" },
  { id: "pain", label: "أتألم", icon: "🤕", category: "feelings" },
  { id: "afraid", label: "خائف", icon: "😟", category: "feelings" },
  { id: "tired", label: "متعب", icon: "😴", category: "feelings" },
  { id: "love", label: "أحبك", icon: "❤️", category: "feelings" },
  { id: "home", label: "المنزل", icon: "🏠", category: "places" },
  { id: "hospital", label: "المستشفى", icon: "🏥", category: "places" },
  { id: "school", label: "المدرسة", icon: "🏫", category: "places" },
  { id: "work", label: "العمل", icon: "🏢", category: "places" },
  { id: "where", label: "أين؟", icon: "📍", category: "questions" },
  { id: "when", label: "متى؟", icon: "🕒", category: "questions" },
  { id: "why", label: "لماذا؟", icon: "🤔", category: "questions" },
  { id: "what", label: "ماذا؟", icon: "❔", category: "questions" },
  { id: "yes", label: "نعم", icon: "👍", category: "actions" },
  { id: "no", label: "لا", icon: "👎", category: "actions" },
  { id: "want", label: "أريد", icon: "🙌", category: "actions" },
  { id: "need", label: "أحتاج", icon: "🤲", category: "actions" },
  { id: "go", label: "أذهب", icon: "🚶", category: "actions" },
  { id: "wait", label: "انتظر", icon: "✋", category: "actions" },
  { id: "stop", label: "توقف", icon: "🛑", category: "actions" },
  { id: "thank", label: "شكرًا", icon: "🙏", category: "actions" },
  { id: "egypt", label: "أنا من مصر", icon: "🇪🇬", category: "places" },
  { id: "saudi", label: "أنا من السعودية", icon: "🇸🇦", category: "places" },
  { id: "jordan", label: "أنا من الأردن", icon: "🇯🇴", category: "places" },
  { id: "uae", label: "أنا من الإمارات", icon: "🇦🇪", category: "places" },
  { id: "kuwait", label: "أنا من الكويت", icon: "🇰🇼", category: "places" },
  { id: "syria", label: "أنا من سوريا", icon: "🇸🇾", category: "places" },
  { id: "iraq", label: "أنا من العراق", icon: "🇮🇶", category: "places" },
  { id: "palestine", label: "أنا من فلسطين", icon: "🇵🇸", category: "places" },
  { id: "restaurant", label: "مطعم", icon: "🍽️", category: "places" },
  { id: "right", label: "يمين", icon: "➡️", category: "places" },
  { id: "left", label: "يسار", icon: "⬅️", category: "places" },
  { id: "near", label: "قريب", icon: "📍", category: "places" },
  { id: "straight", label: "إلى الأمام", icon: "⬆️", category: "places" },
  { id: "traffic-light", label: "إشارة المرور", icon: "🚦", category: "places" },
  { id: "market", label: "السوق", icon: "🛒", category: "places" },
  { id: "pharmacy", label: "الصيدلية", icon: "💊", category: "places" },
  { id: "bus", label: "الحافلة", icon: "🚌", category: "places" },
  { id: "taxi", label: "سيارة أجرة", icon: "🚕", category: "places" },
  { id: "after", label: "بعد", icon: "⏭️", category: "places" },
  { id: "before", label: "قبل", icon: "⏮️", category: "places" },
  { id: "opposite", label: "مقابل", icon: "↔️", category: "places" },
];

const quickPhrases: { id: string; label: string; icon: string; text: string }[] = [
  { id: "time", label: "أحتاج وقتًا للرد", icon: "⏳", text: "أحتاج بعض الوقت للرد، من فضلك انتظر." },
  { id: "understand", label: "أفهمك لكن لا أتكلم", icon: "🤐", text: "أنا أفهم كلامك، لكن لا أستطيع الرد بالكلام. استخدم هذا التطبيق للتواصل معي." },
  { id: "write", label: "اكتب لي من فضلك", icon: "✍️", text: "من فضلك اكتب ما تريد قوله على الهاتف." },
  { id: "slow", label: "تحدث ببطء", icon: "🐢", text: "من فضلك تحدث ببطء وبجمل قصيرة." },
  { id: "ask", label: "اسألني مباشرة", icon: "🙋", text: "من فضلك تحدث معي مباشرة، ولا تجب بدلًا مني." },
  { id: "medical", label: "أحتاج مساعدة طبية", icon: "🩺", text: "أحتاج مساعدة طبية. من فضلك اطلب المساعدة." },
  { id: "pain", label: "أشعر بألم", icon: "🤕", text: "أشعر بألم. من فضلك ساعدني في الوصول إلى طبيب." },
  { id: "consent", label: "لا أوافق", icon: "✋", text: "لا أوافق. من فضلك توقف واحترم قراري." },
  { id: "fine", label: "أنا بخير، شكرًا", icon: "😊", text: "أنا بخير، شكرًا." },
  { id: "closer", label: "تحدث ببطء وقرب الهاتف", icon: "📱", text: "ممكن تتكلم ببطء وتقرب الموبايل؟" },
  { id: "typing", label: "ثواني بكتب لك الرد", icon: "⌨️", text: "ثواني بكتب لك الرد." },
  { id: "where-exact", label: "أين المكان بالضبط؟", icon: "📍", text: "أين المكان بالضبط؟" },
  { id: "yes", label: "أوافق", icon: "✅", text: "نعم، أوافق." },
  { id: "thanks", label: "شكرًا لمساعدتك", icon: "❤️", text: "شكرًا لصبرك ومساعدتك لي." },
];

const speechLanguages = [
  { code: "ar-EG", label: "العربية" },
  { code: "en-US", label: "English" },
  { code: "fr-FR", label: "Français" },
  { code: "es-ES", label: "Español" },
];


const localizedSymbolLabels: Record<string, Record<string, string>> = {
  en: { me:"Me",you:"You",mother:"Mother",father:"Father",friend:"Friend",doctor:"Doctor",water:"Water",food:"Food",medicine:"Medicine",bathroom:"Restroom",help:"Help",rest:"I need rest",happy:"Happy",sad:"Sad",pain:"I am in pain",afraid:"Afraid",tired:"Tired",love:"I love you",home:"Home",hospital:"Hospital",school:"School",work:"Work",where:"Where?",when:"When?",why:"Why?",what:"What?",yes:"Yes",no:"No",want:"I want",need:"I need",go:"Go",wait:"Wait",stop:"Stop",thank:"Thank you",egypt:"I am from Egypt",saudi:"I am from Saudi Arabia",jordan:"I am from Jordan",uae:"I am from the UAE",kuwait:"I am from Kuwait",syria:"I am from Syria",iraq:"I am from Iraq",palestine:"I am from Palestine",restaurant:"Restaurant",right:"Right",left:"Left",near:"Nearby",straight:"Straight ahead","traffic-light":"Traffic light",market:"Market",pharmacy:"Pharmacy",bus:"Bus",taxi:"Taxi",after:"After",before:"Before",opposite:"Opposite" },
  fr: { me:"Moi",you:"Vous",mother:"Mère",father:"Père",friend:"Ami",doctor:"Médecin",water:"Eau",food:"Nourriture",medicine:"Médicament",bathroom:"Toilettes",help:"Aide",rest:"Je veux me reposer",happy:"Heureux",sad:"Triste",pain:"J'ai mal",afraid:"Effrayé",tired:"Fatigué",love:"Je t'aime",home:"Maison",hospital:"Hôpital",school:"École",work:"Travail",where:"Où ?",when:"Quand ?",why:"Pourquoi ?",what:"Quoi ?",yes:"Oui",no:"Non",want:"Je veux",need:"J'ai besoin",go:"Aller",wait:"Attendez",stop:"Stop",thank:"Merci",egypt:"Je viens d'Égypte",saudi:"Je viens d'Arabie saoudite",jordan:"Je viens de Jordanie",uae:"Je viens des Émirats",kuwait:"Je viens du Koweït",syria:"Je viens de Syrie",iraq:"Je viens d'Irak",palestine:"Je viens de Palestine",restaurant:"Restaurant",right:"Droite",left:"Gauche",near:"À proximité",straight:"Tout droit","traffic-light":"Feu de circulation",market:"Marché",pharmacy:"Pharmacie",bus:"Bus",taxi:"Taxi",after:"Après",before:"Avant",opposite:"En face" },
  es: { me:"Yo",you:"Tú",mother:"Madre",father:"Padre",friend:"Amigo",doctor:"Médico",water:"Agua",food:"Comida",medicine:"Medicamento",bathroom:"Baño",help:"Ayuda",rest:"Necesito descansar",happy:"Feliz",sad:"Triste",pain:"Me duele",afraid:"Tengo miedo",tired:"Cansado",love:"Te quiero",home:"Casa",hospital:"Hospital",school:"Escuela",work:"Trabajo",where:"¿Dónde?",when:"¿Cuándo?",why:"¿Por qué?",what:"¿Qué?",yes:"Sí",no:"No",want:"Quiero",need:"Necesito",go:"Ir",wait:"Espera",stop:"Alto",thank:"Gracias",egypt:"Soy de Egipto",saudi:"Soy de Arabia Saudita",jordan:"Soy de Jordania",uae:"Soy de los Emiratos",kuwait:"Soy de Kuwait",syria:"Soy de Siria",iraq:"Soy de Irak",palestine:"Soy de Palestina",restaurant:"Restaurante",right:"Derecha",left:"Izquierda",near:"Cerca",straight:"Todo recto","traffic-light":"Semáforo",market:"Mercado",pharmacy:"Farmacia",bus:"Autobús",taxi:"Taxi",after:"Después",before:"Antes",opposite:"Enfrente" },
};

const localizedCategories: Record<string, Record<SymbolCategory, string>> = {
  en:{people:"People",needs:"My needs",feelings:"Feelings",places:"Places",questions:"Questions",actions:"Actions"},
  fr:{people:"Personnes",needs:"Mes besoins",feelings:"Émotions",places:"Lieux",questions:"Questions",actions:"Actions"},
  es:{people:"Personas",needs:"Mis necesidades",feelings:"Emociones",places:"Lugares",questions:"Preguntas",actions:"Acciones"},
};

const localizedQuickPhrases: Record<string, Record<string, {label:string;text:string}>> = {
 en:{time:{label:"I need time to reply",text:"I need a little time to reply. Please wait."},understand:{label:"I understand, but I do not speak",text:"I understand you, but I cannot reply by speaking. Please use this app to communicate with me."},write:{label:"Please write it down",text:"Please type what you want to say on the phone."},slow:{label:"Please speak slowly",text:"Please speak slowly and use short sentences."},ask:{label:"Please ask me directly",text:"Please speak to me directly and do not answer for me."},medical:{label:"I need medical help",text:"I need medical help. Please call for assistance."},pain:{label:"I am in pain",text:"I am in pain. Please help me reach a doctor."},consent:{label:"I do not agree",text:"I do not agree. Please stop and respect my decision."},yes:{label:"I agree",text:"Yes, I agree."},thanks:{label:"Thank you for helping me",text:"Thank you for your patience and help."}},
 fr:{time:{label:"J'ai besoin de temps pour répondre",text:"J'ai besoin d'un peu de temps pour répondre. Veuillez patienter."},understand:{label:"Je comprends, mais je ne parle pas",text:"Je vous comprends, mais je ne peux pas répondre oralement. Utilisez cette application pour communiquer avec moi."},write:{label:"Écrivez, s'il vous plaît",text:"Veuillez écrire votre message sur le téléphone."},slow:{label:"Parlez lentement",text:"Veuillez parler lentement et faire des phrases courtes."},ask:{label:"Adressez-vous directement à moi",text:"Veuillez me parler directement et ne répondez pas à ma place."},medical:{label:"J'ai besoin d'une aide médicale",text:"J'ai besoin d'une aide médicale. Appelez les secours, s'il vous plaît."},pain:{label:"J'ai mal",text:"J'ai mal. Aidez-moi à consulter un médecin, s'il vous plaît."},consent:{label:"Je ne suis pas d'accord",text:"Je ne suis pas d'accord. Arrêtez et respectez ma décision."},yes:{label:"Je suis d'accord",text:"Oui, je suis d'accord."},thanks:{label:"Merci pour votre aide",text:"Merci pour votre patience et votre aide."}},
 es:{time:{label:"Necesito tiempo para responder",text:"Necesito un poco de tiempo para responder. Por favor, espera."},understand:{label:"Entiendo, pero no hablo",text:"Te entiendo, pero no puedo responder hablando. Usa esta aplicación para comunicarte conmigo."},write:{label:"Escríbelo, por favor",text:"Por favor, escribe lo que quieres decir en el teléfono."},slow:{label:"Habla despacio",text:"Por favor, habla despacio y usa frases cortas."},ask:{label:"Pregúntame directamente",text:"Por favor, háblame directamente y no respondas por mí."},medical:{label:"Necesito ayuda médica",text:"Necesito ayuda médica. Por favor, pide ayuda."},pain:{label:"Tengo dolor",text:"Me duele. Por favor, ayúdame a llegar a un médico."},consent:{label:"No estoy de acuerdo",text:"No estoy de acuerdo. Por favor, detente y respeta mi decisión."},yes:{label:"Estoy de acuerdo",text:"Sí, estoy de acuerdo."},thanks:{label:"Gracias por ayudarme",text:"Gracias por tu paciencia y ayuda."}}
};

const speechAliases: Record<string, string[]> = {
  food: ["أكل", "اكل", "طعام", "وجبة", "جوعان", "جائع", "جعان", "عايز آكل", "نفسي في أكل"],
  water: ["مياه", "ماء", "اشرب", "شرب", "عطشان", "عطشانة", "عايز أشرب", "محتاج مياه"],
  help: ["ساعد", "مساعدة", "الحقني", "محتاج مساعدة"],
  pain: ["وجع", "ألم", "الم", "بتوجع", "يوجع", "تعبان"],
  doctor: ["دكتور", "طبيب", "طبيبة"], hospital: ["مستشفى", "طوارئ"],
  bathroom: ["دورة المياه", "الحمام", "حمام"],
  thank: ["متشكر", "متشكرة", "أشكرك", "شكرا", "شكرًا"],
  happy: ["فرحان", "مبسوط", "سعيد", "سعيدة"],
  sad: ["زعلان", "حزين", "حزينة", "مضايق"],
  yes: ["أيوه", "ايوه", "أجل", "تمام", "موافق", "موافقة"],
  no: ["لأ", "لا", "رافض", "مش موافق", "غير موافق", "مفيش", "مافيش", "غير موجود"],
  restaurant: ["مطعم", "مطاعم"],
  egypt: ["مصر", "مصري", "مصرية"], saudi: ["السعودية", "سعودي", "سعودية"],
  jordan: ["الأردن", "اردني", "أردني", "أردنية"], uae: ["الإمارات", "اماراتي", "إماراتي"],
  kuwait: ["الكويت", "كويتي", "كويتية"], syria: ["سوريا", "سوري", "سورية"],
  iraq: ["العراق", "عراقي", "عراقية"], palestine: ["فلسطين", "فلسطيني", "فلسطينية"],
  right: ["يمين", "يمينك", "على اليمين", "ناحية اليمين", "يمينك"], left: ["يسار", "شمالك", "على اليسار", "ناحية الشمال", "شمالك"],
  near: ["قريب", "بالقرب", "جنبك", "بجوار", "حدك", "على مقربة"], straight: ["إلى الأمام", "على طول", "مستقيم", "قدام"],
  "traffic-light": ["إشارة", "الإشارة", "إشارة المرور", "عند الإشارة"],
  market: ["السوق", "ماركت", "متجر"], pharmacy: ["صيدلية", "الصيدلية"],
  bus: ["أتوبيس", "حافلة", "باص"], taxi: ["تاكسي", "سيارة أجرة"],
  after: ["بعد", "بعدها", "ثم بعد"], before: ["قبل", "قبلها"], opposite: ["مقابل", "قصاد", "بالمقابل"],
};

function normalizeArabic(value: string): string {
  return value
    .toLocaleLowerCase("ar-EG")
    .normalize("NFD")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[ـ]/g, "")
    .replace(/[،.!؟?؛:()[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isArabicWordCharacter(value: string | undefined): boolean {
  return Boolean(value && /[\p{L}\p{N}]/u.test(value));
}

function classifyFoodMeaning(normalized: string): SymbolItem | null {
  // Arabic spelling normalization maps آكل/أاكل/اكل to common searchable forms.
  const eatVerb = "(?:هاكل|هآكل|حاكل|حآكل|ااكل|اكل|اتناول|هتناول|هآكلش)";
  const notHungry = new RegExp(
    "(?:^|\\s)(?:مش|موش|ماني|لست|ليس)\\s+(?:جعان|جعانة|جوعان|جوعانة|جائع|جائعة)(?:$|\\s)",
    "u",
  ).test(normalized);
  if (notHungry) {
    return { id: "meaning-not-hungry", label: "لست جائعًا", icon: "🙂🍽️", category: "needs" };
  }

  const futureRefusal = new RegExp(
    "(?:^|\\s)(?:لن|مش|موش|ما)\\s+" + eatVerb + "(?:$|\\s)",
    "u",
  ).test(normalized);
  if (futureRefusal) {
    return { id: "meaning-wont-eat", label: "لن آكل", icon: "🚫🍽️", category: "needs" };
  }

  const doesNotWantFood = new RegExp(
    "(?:^|\\s)(?:لا|مش|موش|ما)\\s+(?:اريد|عايز|عايزة|عاوزه|عاوز|نفسي)\\s+(?:ان\\s+)?" + eatVerb + "(?:$|\\s)",
    "u",
  ).test(normalized);
  if (doesNotWantFood) {
    return { id: "meaning-no-eating", label: "لا أريد تناول الطعام", icon: "🚫🍽️", category: "needs" };
  }

  const habitualNegation = new RegExp(
    "(?:^|\\s)لا\\s+" + eatVerb + "(?:$|\\s)",
    "u",
  ).test(normalized);
  if (habitualNegation) {
    return { id: "meaning-do-not-eat", label: "لا أتناول الطعام", icon: "🚫🍽️", category: "needs" };
  }

  return null;
}


function classifyCommonMeaning(normalized: string): SymbolItem | null {
  const patterns: { pattern: RegExp; item: SymbolItem }[] = [
    {
      pattern: /(?:^|\s)(?:مش|موش|لا|لست|ليس)\s+(?:فاهم|فاهمة|افهم|أفهم)(?:$|\s)/u,
      item: { id: "meaning-not-understood", label: "لا أفهم", icon: "🤷", category: "questions" },
    },
    {
      pattern: /(?:^|\s)(?:انا\s+)?(?:تايه|تايهة|ضايع|ضايعة|تائه|تائهة)(?:$|\s)/u,
      item: { id: "meaning-lost", label: "أنا تائه", icon: "🧭", category: "places" },
    },
    {
      pattern: /(?:^|\s)(?:مش|موش|لا)\s+(?:قادر|قادرة)\s+(?:اتكلم|اتحدث|اتكلمش)(?:$|\s)/u,
      item: { id: "meaning-cannot-speak", label: "لا أستطيع الكلام", icon: "🤐", category: "actions" },
    },
  ];
  return patterns.find(({ pattern }) => pattern.test(normalized))?.item ?? null;
}

type ConversationHelp = { title: string; suggestions: string[] };

function isQuestionUtterance(spoken: string): boolean {
  const text = normalizeArabic(spoken);
  return spoken.includes("؟") || spoken.includes("?") ||
    /(?:^|\s)(?:هل|فين|اين|منين|مين|ما|ماذا|ليه|لماذا|امتى|متى|ازاي|كيف|كام|كم)(?:$|\s)/u.test(text);
}

function isShortAnswer(spoken: string): boolean {
  const text = normalizeArabic(spoken);
  return /^(?:ايوه|ايوا|اه|نعم|لا|لأ|لا شكرا|مش عارف|مش عارفه|مش متاكد|مش متاكده|تمام|موافق|موافقه)$/u.test(text);
}

function isFollowUpUtterance(spoken: string): boolean {
  const text = normalizeArabic(spoken);
  return /(?:يعني ايه|تقصد ايه|ممكن توضح|وضح اكتر|فين بالضبط|ازاي يعني|مش فاهم|مش فاهمه|مش واضح|اعد تاني|قول تاني|ببطء|ليه يعني)/u.test(text);
}

function getConversationHelp(spoken: string, profileName: string, profileCountry: string, previousQuestion = ""): ConversationHelp {
  const text = normalizeArabic(spoken);
  if (previousQuestion.trim() && isShortAnswer(spoken)) {
    return {
      title: "ده رد على السؤال السابق: " + previousQuestion,
      suggestions: [spoken.trim(), "أحتاج توضيحًا", "من فضلك أعد السؤال"],
    };
  }
  if (previousQuestion.trim() && isFollowUpUtterance(spoken)) {
    return {
      title: "الشخص بيكمل كلامه عن السؤال السابق: " + previousQuestion,
      suggestions: ["فهمت، شكرًا", "لم أفهم، وضّح أكثر", "من فضلك أشر لي", "أعد الكلام ببطء"],
    };
  }
  if (/(?:اسمك|اسم حضرتك|اسمك ايه|اسم حضرتك ايه)/u.test(text)) {
    const name = profileName.trim();
    return { title: "الشخص يسألك عن اسمك", suggestions: name ? ["اسمي " + name, "أفضل عدم ذكر اسمي"] : ["أريد أن أذكر اسمي", "أفضل عدم ذكر اسمي"] };
  }
  if (/(?:من اين|منين|انت من|حضرتك من|بلدك)/u.test(text)) {
    const country = profileCountry.trim();
    return { title: "الشخص يسألك عن بلدك أو أصلك", suggestions: country ? ["أنا من " + country, "أفضل عدم الإجابة"] : ["أنا من مصر", "أنا من بلد أخرى", "أفضل عدم الإجابة"] };
  }
  if (/(?:فين|اين|مكانك|رايح فين|عايز تروح فين|تريد الذهاب)/u.test(text)) {
    return { title: "الشخص يسألك عن المكان أو الوجهة", suggestions: ["أنا هنا", "أريد الذهاب إلى المنزل", "أحتاج مساعدة في تحديد المكان"] };
  }
  if (/(?:مطعم|اكل|طعام|جعان|جوعان|تاكل|تشرب|مياه|ماء)/u.test(text)) {
    return { title: "الكلام عن الطعام أو الشراب", suggestions: ["نعم، أريد الطعام", "لا، شكرًا", "أريد ماء", "لا أريد شيئًا الآن"] };
  }
  if (/(?:يمين|يسار|شمال|اتجاه|طريق|شارع|إشارة|اشارة)/u.test(text)) {
    return { title: "الشخص يشرح لك طريقًا أو اتجاهًا", suggestions: ["من فضلك أشر لي إلى الطريق", "لم أفهم، أعد الشرح ببطء", "شكرًا، فهمت"] };
  }
  if (/(?:محتاج|تحتاج|عايز|تريد|هل تريد|هل تحتاج|تحب)/u.test(text)) {
    return { title: "الشخص يسألك عمّا تريده أو تحتاجه", suggestions: ["نعم، أحتاج مساعدة", "لا، شكرًا", "أريد أن أشرح لك"] };
  }
  if (/(?:هل|ممكن|تقدر|تستطيع)/u.test(text) || spoken.includes("؟") || spoken.includes("?")) {
    return { title: "يبدو أن الشخص يسألك سؤالًا", suggestions: ["نعم", "لا", "لست متأكدًا", "من فضلك أعد السؤال بطريقة أبسط"] };
  }
  return { title: "مساعدة في الرد", suggestions: ["نعم", "لا", "لم أفهم، أعد من فضلك", "تحدث ببطء من فضلك"] };
}

function deriveSpeechSymbols(spoken: string): SymbolItem[] {
  const normalized = normalizeArabic(spoken);
  const foodMeaning = classifyFoodMeaning(normalized);
  const commonMeaning = classifyCommonMeaning(normalized);
  const matches = symbols
    .map((item) => {
      const aliases = [item.label, ...(speechAliases[item.id] || [])];
      const positions = aliases
        .map((alias) => {
          const phrase = normalizeArabic(alias);
          if (!phrase) return -1;
          let from = 0;
          while (from < normalized.length) {
            const position = normalized.indexOf(phrase, from);
            if (position < 0) return -1;
            const before = normalized[position - 1];
            const after = normalized[position + phrase.length];
            if (!isArabicWordCharacter(before) && !isArabicWordCharacter(after)) return position;
            from = position + 1;
          }
          return -1;
        })
        .filter((position) => position >= 0);
      return { item, position: positions.length ? Math.min(...positions) : -1 };
    })
    .filter((match) => match.position >= 0 && !(foodMeaning && ["food", "no"].includes(match.item.id)) && !(commonMeaning && match.item.id === "no"))
    .sort((a, b) => a.position - b.position);

  const ordered: { item: SymbolItem; position: number }[] = [];
  if (commonMeaning) {
    ordered.push({ item: commonMeaning, position: Math.max(0, normalized.search(/فاهم|افهم|تايه|ضايع|قادر/u)) });
  }
  if (foodMeaning) {
    const meaningPosition = normalized.search(/اكل|جعان|جوعان|جائع|اتناول/u);
    ordered.push({ item: foodMeaning, position: meaningPosition < 0 ? 0 : meaningPosition });
  }
  const negationPattern = /(?:^|\s)(مش|موش|مافيش|مفيش|ليس|لا|لم|لن)(?=\s)/g;
  for (const match of matches) {
    const prefix = normalized.slice(Math.max(0, match.position - 24), match.position);
    let negation: RegExpExecArray | null;
    let lastNegation: RegExpExecArray | null = null;
    if (!foodMeaning) {
      negationPattern.lastIndex = 0;
      while ((negation = negationPattern.exec(prefix)) !== null) lastNegation = negation;
    }
    if (lastNegation) {
      const negationLabel = lastNegation[1];
      const negationPosition = Math.max(0, match.position - 24) + lastNegation.index;
      ordered.push({
        item: { id: "spoken-negation", label: negationLabel, icon: "🚫", category: "actions" },
        position: negationPosition,
      });
    }
    ordered.push(match);
  }

  ordered.sort((a, b) => a.position - b.position);
  const unique: SymbolItem[] = [];
  const seen = new Set<string>();
  for (const entry of ordered) {
    const key = entry.item.id === "spoken-negation"
      ? "spoken-negation-" + entry.position
      : entry.item.id;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(entry.item);
    }
  }
  const nameMatch = spoken.match(/(?:أنا\s*)?اسمي\s+([\p{L}]+)/u);
  if (nameMatch?.[1]) {
    unique.unshift({ id: "spoken-name", label: "الاسم: " + nameMatch[1], icon: "👤", category: "people" });
  }
  return unique.slice(0, 12);
}

export default function App() {
  const [sentence, setSentence] = useState<string[]>([]);
  const [typedText, setTypedText] = useState("");
  const [activeCategory, setActiveCategory] = useState<SymbolCategory>("people");
  const [mode, setMode] = useState<"compose" | "reply">("compose");
  const [transcript, setTranscript] = useState("");
  const [replyText, setReplyText] = useState("");
  const [conversation, setConversation] = useState<{ speaker: string; text: string }[]>([]);
  const [bigText, setBigText] = useState("");
  const [bigTextVisible, setBigTextVisible] = useState(false);
  const [listening, setListening] = useState(false);
  const [speechLanguage, setSpeechLanguage] = useState("ar-EG");
  const [availableSpeechVoices, setAvailableSpeechVoices] = useState<Awaited<ReturnType<typeof Speech.getAvailableVoicesAsync>>>([]);
  const [recognitionLocales, setRecognitionLocales] = useState<string[]>([]);
  const [languageCheckDone, setLanguageCheckDone] = useState(false);
  const [search, setSearch] = useState("");
  const [spokenMatches, setSpokenMatches] = useState<SymbolItem[]>([]);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileCountry, setProfileCountry] = useState("");
  const [communicationNote, setCommunicationNote] = useState("");
  const [medicalNote, setMedicalNote] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [conversationHelp, setConversationHelp] = useState<ConversationHelp | null>(null);
  const [lastQuestion, setLastQuestion] = useState("");
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean | null>(null);
  const [audioNotes, setAudioNotes] = useState<AudioNote[]>([]);
  const [audioNotesLoaded, setAudioNotesLoaded] = useState(false);
  const processingAudioQueueRef = useRef(false);
  const [audioRecording, setAudioRecording] = useState(false);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);

  // Load locally saved recordings and monitor connectivity.
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(AUDIO_QUEUE_KEY).then((raw) => {
      if (!active) return;
      if (!raw) { setAudioNotesLoaded(true); return; }
      try {
        const restored = JSON.parse(raw) as AudioNote[];
        const hadInterruptedItems = restored.some((note) => note.status === "processing");
        const safeRestored = restored.map((note) => note.status === "processing" ? { ...note, status: "pending" as const } : note);
        setAudioNotes(safeRestored);
        if (hadInterruptedItems) void AsyncStorage.setItem(AUDIO_QUEUE_KEY, JSON.stringify(safeRestored));
      } catch { setAudioNotes([]); }
      setAudioNotesLoaded(true);
    }).catch(() => { setAudioNotesLoaded(true); Alert.alert("تعذر تحميل التسجيلات", "لم نتمكن من قراءة التسجيلات المحفوظة على الهاتف."); });
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsOnline(Boolean(state.isConnected && state.isInternetReachable !== false));
    });
    return () => { active = false; unsubscribe(); };
  }, []);

  useEffect(() => {
    if (isOnline === true && audioNotesLoaded) void processPendingAudioNotes();
  }, [isOnline, audioNotesLoaded]);

  useEffect(() => () => {
    if (soundRef.current) void soundRef.current.unloadAsync();
    if (recordingRef.current) void recordingRef.current.stopAndUnloadAsync().catch(() => undefined);
  }, []);

  // Check the real language capabilities of this phone instead of assuming every listed language works.
  useEffect(() => {
    let active = true;
    Promise.all([
      Speech.getAvailableVoicesAsync().catch(() => []),
      ExpoSpeechRecognitionModule.getSupportedLocales({}).catch(() => null),
    ]).then(([voices, recognition]) => {
      if (!active) return;
      setAvailableSpeechVoices(voices);
      setRecognitionLocales(recognition?.locales ?? []);
      setLanguageCheckDone(true);
    });
    return () => { active = false; };
  }, []);

  const matchingSpeechVoice = availableSpeechVoices.find((voice) =>
    voice.language.toLowerCase() === speechLanguage.toLowerCase(),
  ) ?? availableSpeechVoices.find((voice) =>
    voice.language.toLowerCase().split("-")[0] === speechLanguage.toLowerCase().split("-")[0],
  );
  const recognitionLanguageAvailable = recognitionLocales.some((locale) =>
    locale.toLowerCase() === speechLanguage.toLowerCase() ||
    locale.toLowerCase().split("-")[0] === speechLanguage.toLowerCase().split("-")[0],
  );

  // Keep only non-sensitive profile preferences on this device.
  // Medical notes and emergency contact details are deliberately never persisted.
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(LOCAL_PROFILE_KEY)
      .then((stored) => {
        if (!active || !stored) return;
        const profile = JSON.parse(stored) as {
          name?: string;
          country?: string;
          communicationNote?: string;
        };
        setProfileName(typeof profile.name === "string" ? profile.name : "");
        setProfileCountry(typeof profile.country === "string" ? profile.country : "");
        setCommunicationNote(typeof profile.communicationNote === "string" ? profile.communicationNote : "");
      })
      .catch(() => {
        // The app remains usable if local storage is unavailable.
      })
      .finally(() => {
        if (active) setProfileLoaded(true);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!profileLoaded) return;
    AsyncStorage.setItem(
      LOCAL_PROFILE_KEY,
      JSON.stringify({
        name: profileName,
        country: profileCountry,
        communicationNote,
      }),
    ).catch(() => {
      // Do not interrupt communication if the device cannot save preferences.
    });
  }, [profileLoaded, profileName, profileCountry, communicationNote]);

  const updateQuestionContext = (spoken: string) => {
    const clean = spoken.trim();
    if (!clean) return;
    setLastQuestion((current) => {
      if (current && isFollowUpUtterance(clean)) return current;
      if (isQuestionUtterance(clean)) return clean.slice(0, 200);
      if (current && isShortAnswer(clean)) return "";
      // A new statement/topic ends the old question context.
      if (current) return "";
      return current;
    });
  };

  useSpeechRecognitionEvent("start", () => { setListening(true); void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); });
  useSpeechRecognitionEvent("end", () => setListening(false));
  useSpeechRecognitionEvent("result", (event) => {
    const spoken = event.results?.[0]?.transcript ?? "";
    if (spoken) {
      setTranscript(spoken);
      setReplyText(spoken);
      if (event.isFinal) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSpokenMatches(deriveSpeechSymbols(spoken));
      setConversationHelp(getConversationHelp(spoken, profileName, profileCountry, lastQuestion));
      updateQuestionContext(spoken);
    }
  });
  useSpeechRecognitionEvent("error", (event) => {
    setListening(false);
    Alert.alert(t("تعذر الاستماع"), event.message || "تحقق من إذن الميكروفون وخدمة التعرف على الكلام في الهاتف.");
  });

  const sentenceText = sentence.join(" ");
  const filteredSymbols = useMemo(() => {
    const query = search.trim();
    return symbols.filter((item) => {
      const inCategory = item.category === activeCategory;
      const displayLabel = localizedSymbolLabels[speechLanguage.split("-")[0]]?.[item.id] ?? item.label;
      const matches = !query || item.label.includes(query) || displayLabel.toLocaleLowerCase().includes(query.toLocaleLowerCase());
      return (inCategory || Boolean(query)) && matches;
    });
  }, [activeCategory, search, speechLanguage]);

  const speak = async (text: string) => {
    const cleanText = text.trim();
    if (!cleanText) {
      Alert.alert(t("اكتب جملتك أولًا"), t("اختر الرموز أو اكتب ما تريد قوله."));
      return;
    }
    try {
      // A short tactile pulse confirms that the speak action was pressed.
      Vibration.vibrate(70);
      if (!matchingSpeechVoice) {
        Alert.alert(t("الصوت غير مثبت لهذه اللغة"), t("الهاتف لا يعرض صوتًا متاحًا لهذه اللغة. افتح إعدادات تحويل النص إلى كلام في الهاتف وثبّت صوت اللغة، ثم أعد المحاولة."));
        return;
      }
      await Speech.stop();
      Speech.speak(cleanText, { voice: matchingSpeechVoice.identifier, language: matchingSpeechVoice.language, rate: 0.88, pitch: 1.0, onError: () => Alert.alert(t("تعذر نطق اللغة"), t("محرك تحويل النص إلى كلام في الهاتف لم يتمكن من تشغيل الصوت المختار.")) });
    } catch {
      Alert.alert(t("النطق غير متاح"), t("تأكد من وجود محرك تحويل النص إلى كلام على الهاتف."));
    }
  };

  const persistAudioNotes = async (next: AudioNote[]) => {
    setAudioNotes(next);
    await AsyncStorage.setItem(AUDIO_QUEUE_KEY, JSON.stringify(next));
  };

  const processPendingAudioNotes = async () => {
    if (processingAudioQueueRef.current || isOnline !== true) return;
    processingAudioQueueRef.current = true;
    try {
      while (isOnline === true) {
        const raw = await AsyncStorage.getItem(AUDIO_QUEUE_KEY);
        const stored: AudioNote[] = raw ? JSON.parse(raw) : [];
        const nextNote = stored.find((note) => note.status === "pending");
        if (!nextNote) break;

        await persistAudioNotes(stored.map((note) =>
          note.id === nextNote.id ? { ...note, status: "processing" as const, error: undefined } : note,
        ));

        try {
          const text = await transcribeAudioFile(nextNote.uri, nextNote.language || "ar-EG");
          const latestRaw = await AsyncStorage.getItem(AUDIO_QUEUE_KEY);
          const latest: AudioNote[] = latestRaw ? JSON.parse(latestRaw) : [];
          await persistAudioNotes(latest.map((note) =>
            note.id === nextNote.id ? { ...note, text, status: "done" as const, error: undefined } : note,
          ));
        } catch (error) {
          const message = error instanceof Error ? error.message : "تعذر تحويل التسجيل الآن.";
          const latestRaw = await AsyncStorage.getItem(AUDIO_QUEUE_KEY);
          const latest: AudioNote[] = latestRaw ? JSON.parse(latestRaw) : [];
          await persistAudioNotes(latest.map((note) =>
            note.id === nextNote.id ? { ...note, status: "pending" as const, error: message } : note,
          ));
          break;
        }
      }
    } catch {
      Alert.alert("تعذرت معالجة التسجيلات", "احتفظ مستمع بالتسجيلات على الهاتف، ويمكن إعادة المحاولة عند توفر الخدمة.");
    } finally {
      processingAudioQueueRef.current = false;
    }
  };

  const startAudioRecording = async () => {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (permission.status !== "granted") {
        Alert.alert("صلاحية الميكروفون مطلوبة", "اسمح لمستمع باستخدام الميكروفون لتسجيل ملاحظة صوتية.");
        return;
      }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const result = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      recordingRef.current = result.recording;
      setAudioRecording(true);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      Alert.alert("تعذر بدء التسجيل", "تحقق من صلاحية الميكروفون ثم حاول مرة أخرى.");
    }
  };

  const stopAudioRecording = async () => {
    const current = recordingRef.current;
    if (!current) return;
    try {
      await current.stopAndUnloadAsync();
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const uri = current.getURI();
      recordingRef.current = null;
      setAudioRecording(false);
      if (!uri) throw new Error("Missing recording URI");
      const note: AudioNote = { id: Date.now().toString(), uri, text: "", status: "pending", createdAt: new Date().toLocaleString("ar-EG"), language: speechLanguage };
      const stored = await AsyncStorage.getItem(AUDIO_QUEUE_KEY);
      let latestNotes = audioNotes;
      if (stored) {
        try { latestNotes = JSON.parse(stored) as AudioNote[]; } catch { latestNotes = audioNotes; }
      }
      await persistAudioNotes([note, ...latestNotes]);
      if (isOnline === true) void processPendingAudioNotes();
      else Alert.alert("تم حفظ التسجيل", "حُفظ التسجيل على الهاتف، وسيُرسل للتحويل عند عودة الإنترنت.");
    } catch {
      recordingRef.current = null;
      setAudioRecording(false);
      Alert.alert("تعذر حفظ التسجيل", "حدثت مشكلة أثناء إيقاف التسجيل أو حفظه.");
    }
  };

  const playAudioNote = async (note: AudioNote) => {
    try {
      if (soundRef.current) { await soundRef.current.unloadAsync(); soundRef.current = null; }
      const result = await Audio.Sound.createAsync({ uri: note.uri }, { shouldPlay: true });
      soundRef.current = result.sound;
      setPlayingAudioId(note.id);
      result.sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) setPlayingAudioId(null);
      });
    } catch {
      Alert.alert("تعذر تشغيل التسجيل", "قد يكون الملف الصوتي غير متاح على هذا الهاتف.");
    }
  };

  const copyTranscriptionText = async (text: string) => {
    if (!text.trim()) return;
    try {
      await Clipboard.setStringAsync(text);
      await Haptics.selectionAsync();
      Alert.alert("تم النسخ", "تم نسخ النص إلى الحافظة.");
    } catch {
      Alert.alert("تعذر النسخ", "لم يتمكن مستمع من نسخ النص.");
    }
  };

  const deleteAudioNote = async (id: string) => {
    const stored = await AsyncStorage.getItem(AUDIO_QUEUE_KEY);
    let latestNotes = audioNotes;
    if (stored) {
      try { latestNotes = JSON.parse(stored) as AudioNote[]; } catch { latestNotes = audioNotes; }
    }
    const note = latestNotes.find((item) => item.id === id);
    if (note && playingAudioId === id && soundRef.current) {
      await soundRef.current.unloadAsync().catch(() => undefined);
      soundRef.current = null;
      setPlayingAudioId(null);
    }
    await persistAudioNotes(latestNotes.filter((item) => item.id !== id));
  };

  const retryAudioNote = async (id: string) => {
    const stored = await AsyncStorage.getItem(AUDIO_QUEUE_KEY);
    let latestNotes = audioNotes;
    if (stored) {
      try { latestNotes = JSON.parse(stored) as AudioNote[]; } catch { latestNotes = audioNotes; }
    }
    const nextNotes = latestNotes.map((note) =>
      note.id === id ? { ...note, status: "pending" as const, error: undefined } : note,
    );
    await persistAudioNotes(nextNotes);
    if (isOnline === true) void processPendingAudioNotes();
    else Alert.alert("لا يوجد اتصال", "احتفظ مستمع بالتسجيل على الهاتف. أعد المحاولة عند عودة الإنترنت.");
  };

  const startListening = async () => {
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(t("إذن الميكروفون مطلوب"), t("اسمح لتطبيق مستمع باستخدام الميكروفون والتعرف على الكلام."));
        return;
      }
      if (languageCheckDone && !recognitionLanguageAvailable) {
        Alert.alert(t("لغة الاستماع غير مدعومة"), t("خدمة التعرف على الكلام في الهاتف لا تعلن دعم هذه اللغة. جرّب تثبيت حزمة اللغة أو اختيار لغة أخرى."));
        return;
      }
      setTranscript("");
      setSpokenMatches([]);
      setConversationHelp(null);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      ExpoSpeechRecognitionModule.start({
        lang: speechLanguage,
        interimResults: true,
        maxAlternatives: 1,
        continuous: false,
      });
    } catch {
      Alert.alert(t("ميزة الاستماع تحتاج إعدادًا"), t("تحتاج هذه الميزة إلى بناء نسخة هاتف أصلية، ولا تعمل داخل Expo Go."));
    }
  };

  const stopListening = () => ExpoSpeechRecognitionModule.stop();

  // Keep the same understanding aids available when the other person types instead of speaking.
  const handleReplyTextChange = (value: string) => {
    setReplyText(value);
    setSpokenMatches(deriveSpeechSymbols(value));
    setConversationHelp(
      value.trim() ? getConversationHelp(value, profileName, profileCountry, lastQuestion) : null,
    );
  };

  const addSymbol = (item: SymbolItem) => setSentence((current) => [...current, localizedSymbolLabels[speechLanguage.split("-")[0]]?.[item.id] ?? item.label]);
  const addReplyToConversation = () => {
    const cleanReply = replyText.trim();
    if (!cleanReply) {
      Alert.alert(t("لا يوجد رد بعد"), t("اكتب الرد أو استخدم الميكروفون أولًا."));
      return;
    }
    setConversation((current) => [...current, { speaker: "الطرف الآخر", text: cleanReply }]);
    setBigText(cleanReply);
    updateQuestionContext(cleanReply);
    setReplyText("");
    setTranscript("");
    setSpokenMatches([]);
    setConversationHelp(null);
  };
  const addOwnMessageToConversation = () => {
    const cleanMessage = fullMessage.trim();
    if (!cleanMessage) {
      Alert.alert(t("لا توجد جملة لإضافتها"), t("كوّن جملتك بالرموز أو اكتبها أولًا."));
      return;
    }
    setConversation((current) => [...current, { speaker: "أنا", text: cleanMessage }]);
    setSentence([]);
    setTypedText("");
  };
  const replySymbols = useMemo(() => deriveSpeechSymbols(replyText || transcript), [replyText, transcript]);
  const fullMessage = [sentenceText, typedText.trim()].filter(Boolean).join(" ");
  const uiLang = speechLanguage.split("-")[0];
  const isArabicUI = uiLang === "ar";
  const rowDirection = isArabicUI ? "row-reverse" : "row";
  const symbolLabel = (item: SymbolItem) => localizedSymbolLabels[uiLang]?.[item.id] ?? item.label;
  const categoryLabel = (category: SymbolCategory, fallback: string) => localizedCategories[uiLang]?.[category] ?? fallback;
  const quickPhrase = (phrase: (typeof quickPhrases)[number]) => localizedQuickPhrases[uiLang]?.[phrase.id] ?? { label: phrase.label, text: phrase.text };

  const uiDictionary: Record<string, Record<string, string>> = {"مُستمع":{"en":"Mostame3","fr":"Mostame3","es":"Mostame3"},"تواصل بلا حواجز":{"en":"Communication without barriers","fr":"Communiquer sans barrières","es":"Comunicación sin barreras"},"مجاني":{"en":"Free","fr":"Gratuit","es":"Gratis"},"كل إنسان له صوت يستحق أن يُسمع":{"en":"Everyone deserves to be heard","fr":"Chacun mérite d'être entendu","es":"Todos merecen ser escuchados"},"اختر كيف تريد أن تتواصل الآن":{"en":"Choose how you want to communicate","fr":"Choisissez comment communiquer","es":"Elige cómo quieres comunicarte"},"🧩  كوّن جملتك":{"en":"🧩  Build your message","fr":"🧩  Créez votre message","es":"🧩  Crea tu mensaje"},"💬  رد الطرف الآخر":{"en":"💬  Other person's reply","fr":"💬  Réponse de l'autre personne","es":"💬  Respuesta de la otra persona"},"لغة الصوت والاستماع":{"en":"Speech and listening language","fr":"Langue de parole et d'écoute","es":"Idioma de voz y escucha"},"جملتي":{"en":"My message","fr":"Mon message","es":"Mi mensaje"},"اضغط الرموز بالترتيب":{"en":"Tap symbols in order","fr":"Touchez les symboles dans l'ordre","es":"Toca los símbolos en orden"},"ستظهر جملتك هنا":{"en":"Your message will appear here","fr":"Votre message apparaîtra ici","es":"Tu mensaje aparecerá aquí"},"ابدأ باختيار الرموز...":{"en":"Start by choosing symbols...","fr":"Commencez par choisir des symboles...","es":"Empieza eligiendo símbolos..."},"أو اكتب أي جملة تريدها هنا...":{"en":"Or type any message here...","fr":"Ou écrivez votre message ici...","es":"O escribe aquí cualquier mensaje..."},"انطق الجملة":{"en":"Speak the message","fr":"Prononcer le message","es":"Decir el mensaje"},"🔊  انطق الجملة":{"en":"🔊  Speak message","fr":"🔊  Prononcer","es":"🔊  Decir mensaje"},"⌫ حذف":{"en":"⌫ Delete","fr":"⌫ Supprimer","es":"⌫ Borrar"},"مسح":{"en":"Clear","fr":"Effacer","es":"Borrar"},"إضافة جملتي إلى سجل المحادثة":{"en":"Add my message to the conversation","fr":"Ajouter mon message à la conversation","es":"Añadir mi mensaje a la conversación"},"يضيف الجملة التي اخترتها إلى سجل المحادثة على هذا الهاتف":{"en":"Adds your chosen message to this phone's conversation history","fr":"Ajoute votre message choisi à l'historique sur ce téléphone","es":"Añade tu mensaje al historial de este teléfono"},"إضافة جملتي إلى المحادثة":{"en":"Add my message to conversation","fr":"Ajouter mon message","es":"Añadir mi mensaje"},"عبارات سريعة للمواقف اليومية":{"en":"Quick phrases for everyday situations","fr":"Phrases rapides du quotidien","es":"Frases rápidas para situaciones cotidianas"},"اضغط لينطق الهاتف العبارة فورًا دون إنترنت عند توفر صوت اللغة.":{"en":"Tap to have the phone speak this phrase immediately, even offline when the language voice is installed.","fr":"Touchez pour faire prononcer immédiatement cette phrase par le téléphone, même hors ligne si la voix est installée.","es":"Toca para que el teléfono diga esta frase de inmediato, incluso sin conexión si la voz está instalada."},"اختر الرموز":{"en":"Choose symbols","fr":"Choisir des symboles","es":"Elegir símbolos"},"كوّن جملًا من اختيارك":{"en":"Build your own messages","fr":"Créez vos phrases","es":"Crea tus frases"},"ابحث عن رمز...":{"en":"Search for a symbol...","fr":"Rechercher un symbole...","es":"Buscar un símbolo..."},"الطرف الآخر يرد الآن":{"en":"The other person is replying","fr":"L'autre personne répond","es":"La otra persona está respondiendo"},"يمكنه كتابة رده أو التحدث، وسيظهر الكلام الأصلي كنص. اختر لغة الكلام قبل بدء الاستماع. الرموز اقتراحات مساعدة وليست ترجمة مؤكدة.":{"en":"They can type or speak. Their original words appear as text. Choose the spoken language before listening. Symbols are aids, not a confirmed translation.","fr":"L'autre personne peut écrire ou parler. Ses mots originaux s'affichent. Choisissez la langue avant l'écoute. Les symboles sont des aides, pas une traduction garantie.","es":"Puede escribir o hablar. Sus palabras originales aparecerán como texto. Elige el idioma antes de escuchar. Los símbolos ayudan, pero no son una traducción confirmada."},"اكتب رد الطرف الآخر هنا...":{"en":"Type the other person's reply here...","fr":"Écrivez la réponse ici...","es":"Escribe aquí la respuesta de la otra persona..."},"إيقاف الاستماع":{"en":"Stop listening","fr":"Arrêter l'écoute","es":"Detener escucha"},"بدء الاستماع إلى كلام الطرف الآخر":{"en":"Start listening to the other person","fr":"Écouter l'autre personne","es":"Escuchar a la otra persona"},"■  إيقاف الاستماع":{"en":"■  Stop listening","fr":"■  Arrêter l'écoute","es":"■  Detener escucha"},"🎙️  أو تحدث باستخدام الميكروفون":{"en":"🎙️  Or speak using the microphone","fr":"🎙️  Ou parlez avec le microphone","es":"🎙️  O habla usando el micrófono"},"الرد الذي سيشاهده الطرف الآخر":{"en":"Reply the other person will see","fr":"Réponse visible par l'autre personne","es":"Respuesta que verá la otra persona"},"اكتب الرد أو ابدأ الاستماع...":{"en":"Type a reply or start listening...","fr":"Écrivez une réponse ou commencez l'écoute...","es":"Escribe una respuesta o empieza a escuchar..."},"دي اقتراحات تساعدك ترد. اختار رد وعدّله قبل ما تنطقه.":{"en":"These suggestions can help you reply. Choose one and edit it before speaking.","fr":"Ces suggestions peuvent vous aider. Choisissez une réponse et modifiez-la avant de parler.","es":"Estas sugerencias pueden ayudarte. Elige una y edítala antes de decirla."},"رموز قد تساعد على فهم الرد":{"en":"Symbols that may help understand the reply","fr":"Symboles pouvant aider à comprendre la réponse","es":"Símbolos que pueden ayudar a entender la respuesta"},"يمكن مراجعة النص والرموز معًا؛ لا تختزل هذه الرموز معنى الجملة بالكامل.":{"en":"Review the text and symbols together; symbols do not represent the full meaning.","fr":"Examinez le texte et les symboles ensemble ; les symboles ne résument pas tout le sens.","es":"Revisa juntos el texto y los símbolos; no representan todo el significado."},"إضافة الرد إلى المحادثة":{"en":"Add reply to conversation","fr":"Ajouter la réponse","es":"Añadir respuesta"},"تُحفظ التسجيلات الصوتية على هذا الهاتف حتى تحذفها. لا تُرسل إلى خدمة التحويل إلا عند توفر الإنترنت، وقد يترتب على التحويل استهلاك رصيد لدى مزود الخدمة.":{"en":"Audio recordings stay on this phone until you delete them. They are sent for transcription only when online; the provider may charge for transcription.","fr":"Les enregistrements restent sur ce téléphone jusqu'à leur suppression. Ils ne sont envoyés pour transcription qu'en ligne ; le fournisseur peut facturer ce service.","es":"Las grabaciones permanecen en este teléfono hasta que las elimines. Solo se envían para transcripción cuando hay conexión; el proveedor puede cobrar por ello."}, "لا يحفظ مستمع التسجيلات الصوتية في هذه النسخة. قد تعتمد خدمة تحويل الكلام إلى نص على خدمة التعرف المتاحة في جهازك.":{"en":"Mostame3 does not save audio recordings in this version. Speech-to-text may depend on the recognition service available on your device.","fr":"Mostame3 ne conserve pas les enregistrements audio dans cette version. La transcription dépend du service disponible sur votre appareil.","es":"Mostame3 no guarda grabaciones de audio en esta versión. La transcripción puede depender del servicio disponible en tu dispositivo."},"سجل المحادثة على هذا الهاتف":{"en":"Conversation history on this phone","fr":"Historique des conversations sur ce téléphone","es":"Historial de conversación en este teléfono"},"اضغط لإعادة النطق":{"en":"Tap to speak again","fr":"Touchez pour réécouter","es":"Toca para volver a escuchar"},"اضغط لسماع هذه الرسالة مرة أخرى":{"en":"Tap to hear this message again","fr":"Touchez pour réécouter ce message","es":"Toca para volver a escuchar este mensaje"},"مسح سجل المحادثة":{"en":"Clear conversation history","fr":"Effacer l'historique","es":"Borrar historial"},"ملفي وخصوصيتي":{"en":"My profile and privacy","fr":"Mon profil et ma confidentialité","es":"Mi perfil y privacidad"},"تحكم فيما يمكن قوله أو مشاركته":{"en":"Control what can be spoken or shared","fr":"Choisissez ce qui peut être dit ou partagé","es":"Controla lo que se puede decir o compartir"},"إخفاء −":{"en":"Hide −","fr":"Masquer −","es":"Ocultar −"},"فتح ＋":{"en":"Open ＋","fr":"Ouvrir ＋","es":"Abrir ＋"},"معلومات عامة":{"en":"General information","fr":"Informations générales","es":"Información general"},"الاسم الذي ترغب في إظهاره":{"en":"Name you want to display","fr":"Nom à afficher","es":"Nombre que quieres mostrar"},"بلدي (اختياري، مثل مصر أو السعودية)":{"en":"My country (optional, e.g. Egypt or Saudi Arabia)","fr":"Mon pays (facultatif, ex. Égypte ou Arabie saoudite)","es":"Mi país (opcional, p. ej. Egipto o Arabia Saudita)"},"🔊  عرّف بنفسي":{"en":"🔊  Introduce me","fr":"🔊  Me présenter","es":"🔊  Preséntame"},"معلومات اختيارية":{"en":"Optional information","fr":"Informations facultatives","es":"Información opcional"},"أفضل طريقة للتواصل معي (اختياري)":{"en":"Best way to communicate with me (optional)","fr":"Meilleure façon de communiquer avec moi (facultatif)","es":"Mejor forma de comunicarte conmigo (opcional)"},"معلومات حساسة — لا تُنطق تلقائيًا":{"en":"Sensitive information — not spoken automatically","fr":"Informations sensibles — jamais prononcées automatiquement","es":"Información sensible — no se pronuncia automáticamente"},"معلومة صحية تريد إتاحتها عند الضرورة":{"en":"Medical information to share if necessary","fr":"Information médicale à partager si nécessaire","es":"Información médica para compartir si es necesario"},"رقم أو جهة اتصال للطوارئ":{"en":"Emergency number or contact","fr":"Numéro ou contact d'urgence","es":"Número o contacto de emergencia"},"مراجعة ثم تأكيد نطق المعلومات الحساسة":{"en":"Review and confirm speaking sensitive information","fr":"Vérifier puis confirmer la lecture des informations sensibles","es":"Revisar y confirmar la lectura de información sensible"},"🆘  تحتاج مساعدة عاجلة؟":{"en":"🆘  Need urgent help?","fr":"🆘  Besoin d'aide urgente ?","es":"🆘  ¿Necesitas ayuda urgente?"},"اضغط لينطق الهاتف: «أحتاج مساعدة، اتصل بالطوارئ من فضلك»":{"en":"Tap to make the phone say: “I need help. Please call emergency services.”","fr":"Touchez pour faire dire au téléphone : « J'ai besoin d'aide, appelez les urgences. »","es":"Toca para que el teléfono diga: «Necesito ayuda. Llama a emergencias, por favor»."},"انطق طلب المساعدة العاجلة":{"en":"Speak urgent help request","fr":"Prononcer la demande d'aide urgente","es":"Decir solicitud de ayuda urgente"},"انطق طلب المساعدة":{"en":"Speak help request","fr":"Prononcer la demande d'aide","es":"Decir solicitud de ayuda"},"مستمع — لأن التواصل حق للجميع ❤️":{"en":"Mostame3 — communication is everyone's right ❤️","fr":"Mostame3 — communiquer est un droit pour tous ❤️","es":"Mostame3 — comunicarse es un derecho de todos ❤️"}};
  Object.assign(uiDictionary, {"🆘  تحتاج مساعدة عاجلة؟":{"en":"🆘  Need urgent help?","fr":"🆘  Besoin d'aide urgente ?","es":"🆘  ¿Necesitas ayuda urgente?"},"اضغط لينطق الهاتف: «أحتاج مساعدة، اتصل بالطوارئ من فضلك»":{"en":"Tap to make the phone say: “I need help. Please call emergency services.”","fr":"Touchez pour faire dire au téléphone : « J'ai besoin d'aide, appelez les urgences. »","es":"Toca para que el teléfono diga: «Necesito ayuda. Llama a emergencias, por favor»."},"مستمع — لأن التواصل حق للجميع ❤️":{"en":"Mostame3 — communication is everyone's right ❤️","fr":"Mostame3 — communiquer est un droit pour tous ❤️","es":"Mostame3 — comunicarse es un derecho de todos ❤️"},"لا يحفظ مستمع التسجيلات الصوتية في هذه النسخة. قد تعتمد خدمة تحويل الكلام إلى نص على خدمة التعرف المتاحة في جهازك.":{"en":"Mostame3 does not save audio recordings in this version. Speech-to-text may depend on the recognition service available on your device.","fr":"Mostame3 ne conserve pas les enregistrements audio dans cette version. La transcription dépend du service disponible sur votre appareil.","es":"Mostame3 no guarda grabaciones de audio en esta versión. La transcripción puede depender del servicio disponible en tu dispositivo."},"ينطق الهاتف العبارة فورًا ويضيفها إلى المحادثة":{"en":"Add this phrase to your message to review it before speaking","fr":"Ajouter cette phrase à votre message pour la vérifier avant de parler","es":"Añade esta frase a tu mensaje para revisarla antes de decirla"},"اضغط لإضافة هذا الرمز إلى جملتك":{"en":"Tap to add this symbol to your message","fr":"Touchez pour ajouter ce symbole à votre message","es":"Toca para añadir este símbolo a tu mensaje"},"إعادة نطق رسالة":{"en":"Speak message again","fr":"Répéter le message","es":"Repetir mensaje"},"أنا":{"en":"Me","fr":"Moi","es":"Yo"},"الطرف الآخر":{"en":"Other person","fr":"Autre personne","es":"La otra persona"},"🔊  عرّف بنفسي":{"en":"🔊  Introduce me","fr":"🔊  Me présenter","es":"🔊  Preséntame"}});

  Object.assign(uiDictionary, {"تعذر الاستماع":{"en":"Listening failed","fr":"Écoute impossible","es":"No se pudo escuchar"},"تحقق من إذن الميكروفون وخدمة التعرف على الكلام في الهاتف.":{"en":"Check microphone permission and your phone's speech recognition service.","fr":"Vérifiez l'autorisation du microphone et le service de reconnaissance vocale.","es":"Comprueba el permiso del micrófono y el servicio de reconocimiento de voz."},"اكتب جملتك أولًا":{"en":"Write your message first","fr":"Écrivez d'abord votre message","es":"Escribe primero tu mensaje"},"اختر الرموز أو اكتب ما تريد قوله.":{"en":"Choose symbols or type what you want to say.","fr":"Choisissez des symboles ou écrivez ce que vous voulez dire.","es":"Elige símbolos o escribe lo que quieres decir."},"الصوت غير مثبت لهذه اللغة":{"en":"No voice installed for this language","fr":"Aucune voix installée pour cette langue","es":"No hay una voz instalada para este idioma"},"الهاتف لا يعرض صوتًا متاحًا لهذه اللغة. افتح إعدادات تحويل النص إلى كلام في الهاتف وثبّت صوت اللغة، ثم أعد المحاولة.":{"en":"Your phone has no available voice for this language. Install its text-to-speech voice in phone settings, then try again.","fr":"Aucune voix n'est disponible pour cette langue. Installez-la dans les paramètres de synthèse vocale, puis réessayez.","es":"Tu teléfono no tiene una voz disponible para este idioma. Instala la voz en los ajustes de texto a voz e inténtalo de nuevo."},"تعذر نطق اللغة":{"en":"Speech failed","fr":"Échec de la synthèse vocale","es":"No se pudo reproducir la voz"},"محرك تحويل النص إلى كلام في الهاتف لم يتمكن من تشغيل الصوت المختار.":{"en":"The phone's text-to-speech engine could not play the selected voice.","fr":"Le moteur vocal du téléphone n'a pas pu lire avec la voix choisie.","es":"El motor de texto a voz no pudo reproducir la voz seleccionada."},"النطق غير متاح":{"en":"Speech unavailable","fr":"Synthèse vocale indisponible","es":"Voz no disponible"},"تأكد من وجود محرك تحويل النص إلى كلام على الهاتف.":{"en":"Make sure your phone has a text-to-speech engine.","fr":"Vérifiez que votre téléphone dispose d'un moteur de synthèse vocale.","es":"Asegúrate de que tu teléfono tenga un motor de texto a voz."},"إذن الميكروفون مطلوب":{"en":"Microphone permission required","fr":"Autorisation du microphone requise","es":"Se necesita permiso del micrófono"},"اسمح لتطبيق مستمع باستخدام الميكروفون والتعرف على الكلام.":{"en":"Allow Mostame3 to use the microphone and speech recognition.","fr":"Autorisez Mostame3 à utiliser le microphone et la reconnaissance vocale.","es":"Permite que Mostame3 use el micrófono y el reconocimiento de voz."},"لغة الاستماع غير مدعومة":{"en":"Listening language not supported","fr":"Langue d'écoute non prise en charge","es":"Idioma de escucha no compatible"},"خدمة التعرف على الكلام في الهاتف لا تعلن دعم هذه اللغة. جرّب تثبيت حزمة اللغة أو اختيار لغة أخرى.":{"en":"Your phone's speech recognition service does not report support for this language. Install its language pack or choose another language.","fr":"Le service de reconnaissance vocale du téléphone ne prend pas en charge cette langue. Installez le pack linguistique ou choisissez une autre langue.","es":"El servicio de reconocimiento de voz del teléfono no admite este idioma. Instala el paquete de idioma o elige otro."},"ميزة الاستماع تحتاج إعدادًا":{"en":"Listening needs setup","fr":"L'écoute nécessite une configuration","es":"La escucha necesita configuración"},"تحتاج هذه الميزة إلى بناء نسخة هاتف أصلية، ولا تعمل داخل Expo Go.":{"en":"This feature requires a native phone build and does not work in Expo Go.","fr":"Cette fonction nécessite une version native et ne fonctionne pas dans Expo Go.","es":"Esta función requiere una versión nativa y no funciona en Expo Go."},"لا يوجد رد بعد":{"en":"No reply yet","fr":"Aucune réponse pour le moment","es":"Aún no hay respuesta"},"اكتب الرد أو استخدم الميكروفون أولًا.":{"en":"Type a reply or use the microphone first.","fr":"Écrivez une réponse ou utilisez d'abord le microphone.","es":"Escribe una respuesta o usa primero el micrófono."},"لا توجد جملة لإضافتها":{"en":"No message to add","fr":"Aucun message à ajouter","es":"No hay ningún mensaje para añadir"},"كوّن جملتك بالرموز أو اكتبها أولًا.":{"en":"Build your message with symbols or type it first.","fr":"Composez votre message avec des symboles ou écrivez-le d'abord.","es":"Crea tu mensaje con símbolos o escríbelo primero."}});
  Object.assign(uiDictionary, {"اختر الرموز أو اكتب ما تريد قوله.":{"en":"Choose symbols or type what you want to say.","fr":"Choisissez des symboles ou écrivez ce que vous voulez dire.","es":"Elige símbolos o escribe lo que quieres decir."},"الهاتف لا يعرض صوتًا متاحًا لهذه اللغة. افتح إعدادات تحويل النص إلى كلام في الهاتف وثبّت صوت اللغة، ثم أعد المحاولة.":{"en":"Your phone has no available voice for this language. Install its text-to-speech voice in phone settings, then try again.","fr":"Aucune voix n'est disponible pour cette langue. Installez-la dans les paramètres de synthèse vocale, puis réessayez.","es":"Tu teléfono no tiene una voz disponible para este idioma. Instala la voz en los ajustes de texto a voz e inténtalo de nuevo."},"محرك تحويل النص إلى كلام في الهاتف لم يتمكن من تشغيل الصوت المختار.":{"en":"The phone's text-to-speech engine could not play the selected voice.","fr":"Le moteur vocal du téléphone n'a pas pu lire avec la voix choisie.","es":"El motor de texto a voz no pudo reproducir la voz seleccionada."},"تأكد من وجود محرك تحويل النص إلى كلام على الهاتف.":{"en":"Make sure your phone has a text-to-speech engine.","fr":"Vérifiez que votre téléphone dispose d'un moteur de synthèse vocale.","es":"Asegúrate de que tu teléfono tenga un motor de texto a voz."},"اسمح لتطبيق مستمع باستخدام الميكروفون والتعرف على الكلام.":{"en":"Allow Mostame3 to use the microphone and speech recognition.","fr":"Autorisez Mostame3 à utiliser le microphone et la reconnaissance vocale.","es":"Permite que Mostame3 use el micrófono y el reconocimiento de voz."},"خدمة التعرف على الكلام في الهاتف لا تعلن دعم هذه اللغة. جرّب تثبيت حزمة اللغة أو اختيار لغة أخرى.":{"en":"Your phone's speech recognition service does not report support for this language. Install its language pack or choose another language.","fr":"Le service de reconnaissance vocale du téléphone ne prend pas en charge cette langue. Installez le pack linguistique ou choisissez une autre langue.","es":"El servicio de reconocimiento de voz del teléfono no admite este idioma. Instala el paquete de idioma o elige otro."},"تحتاج هذه الميزة إلى بناء نسخة هاتف أصلية، ولا تعمل داخل Expo Go.":{"en":"This feature requires a native phone build and does not work in Expo Go.","fr":"Cette fonction nécessite une version native et ne fonctionne pas dans Expo Go.","es":"Esta función requiere una versión nativa y no funciona en Expo Go."},"اكتب الرد أو استخدم الميكروفون أولًا.":{"en":"Type a reply or use the microphone first.","fr":"Écrivez une réponse ou utilisez d'abord le microphone.","es":"Escribe una respuesta o usa primero el micrófono."},"كوّن جملتك بالرموز أو اكتبها أولًا.":{"en":"Build your message with symbols or type it first.","fr":"Composez votre message avec des symboles ou écrivez-le d'abord.","es":"Crea tu mensaje con símbolos o escríbelo primero."},"لا توجد بيانات حساسة":{"en":"No sensitive information","fr":"Aucune information sensible","es":"No hay información sensible"},"أضف المعلومات التي تريد مشاركتها عند الحاجة.":{"en":"Add the information you may need to share.","fr":"Ajoutez les informations que vous pourriez avoir besoin de partager.","es":"Añade la información que quizá necesites compartir."}});
  Object.assign(uiDictionary, {"اسمي":{"en":"My name is","fr":"Je m'appelle","es":"Me llamo"},"أنا من":{"en":"I am from","fr":"Je viens de","es":"Soy de"},"أحتاج مساعدة، اتصل بالطوارئ من فضلك":{"en":"I need help. Please call emergency services.","fr":"J'ai besoin d'aide. Appelez les urgences, s'il vous plaît.","es":"Necesito ayuda. Llama a emergencias, por favor."},"انطق طلب المساعدة العاجلة":{"en":"Speak urgent help request","fr":"Prononcer la demande d'aide urgente","es":"Decir solicitud de ayuda urgente"}});
  const t = (arabic: string) => uiDictionary[arabic]?.[uiLang] ?? arabic;

  const confirmSensitiveSpeech = () => {
    const sensitiveDetails = [
      medicalNote.trim() ? "معلومة صحية: " + medicalNote.trim() : "",
      emergencyContact.trim() ? "جهة اتصال للطوارئ: " + emergencyContact.trim() : "",
    ].filter(Boolean);
    if (sensitiveDetails.length === 0) {
      Alert.alert(t("لا توجد بيانات حساسة"), t("أضف المعلومات التي تريد مشاركتها عند الحاجة."));
      return;
    }
    Alert.alert(
      "تأكيد نطق معلومات خاصة",
      "هذه المعلومات حساسة، وسيتم نطقها بصوت مسموع وقد يسمعها من حولك. هل تريد المتابعة؟",
      [
        { text: "إلغاء", style: "cancel" },
        { text: "نعم، انطقها", onPress: () => { Vibration.vibrate(70); void speak(sensitiveDetails.join(". ")); } },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { direction: isArabicUI ? "rtl" : "ltr" }]}>
      <StatusBar barStyle="dark-content" backgroundColor="#F5F8F6" />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={[styles.header, { flexDirection: rowDirection }]}>
          <View style={styles.logo}><Text style={styles.logoText}>م</Text></View>
          <View style={[styles.headerCopy, { alignItems: isArabicUI ? "flex-end" : "flex-start", marginRight: isArabicUI ? 12 : 0, marginLeft: isArabicUI ? 0 : 12 }]}>
            <Text style={styles.brand}>{t("مُستمع")}</Text>
            <Text style={styles.tagline}>{t("تواصل بلا حواجز")}</Text>
          </View>
          <View style={styles.freePill}><Text style={styles.freeText}>{t("مجاني")}</Text></View>
          <Pressable accessibilityRole="button" accessibilityLabel="بدء محادثة جديدة ومسح المحادثة الحالية" onPress={() => Alert.alert("محادثة جديدة", "هل تريد مسح المحادثة الحالية والبدء من جديد؟", [{ text: "إلغاء", style: "cancel" }, { text: "مسح", style: "destructive", onPress: () => { setConversation([]); setReplyText(""); setTranscript(""); setSentence([]); setTypedText(""); setLastQuestion(""); setConversationHelp(null); setBigText(""); } }])} style={styles.newChatButton}><Text style={styles.newChatButtonText}>＋</Text></Pressable>
        </View>

        <Text style={{ color: isOnline === null ? "#82928B" : isOnline ? "#176B58" : "#A66A22", fontSize: 12, textAlign: isArabicUI ? "right" : "left", marginBottom: 12 }} accessibilityRole="text">{isOnline === null ? (isArabicUI ? "جارٍ فحص الاتصال…" : uiLang === "fr" ? "Vérification de la connexion…" : uiLang === "es" ? "Comprobando conexión…" : "Checking connection…") : isOnline ? (isArabicUI ? "متصل بالإنترنت" : uiLang === "fr" ? "Connecté à Internet" : uiLang === "es" ? "Conectado a Internet" : "Connected to the internet") : (isArabicUI ? "لا يوجد اتصال بالإنترنت" : uiLang === "fr" ? "Hors ligne" : uiLang === "es" ? "Sin conexión" : "Offline")}</Text>

        <View style={styles.welcome}>
          <Text style={[styles.welcomeTitle, { textAlign: isArabicUI ? "right" : "left" }]}>{t("كل إنسان له صوت يستحق أن يُسمع")}</Text>
          <Text style={[styles.welcomeText, { textAlign: isArabicUI ? "right" : "left" }]}>{t("اختر كيف تريد أن تتواصل الآن")}</Text>
        </View>

        <Text style={[styles.sectionHint, { textAlign: isArabicUI ? "right" : "left", marginBottom: 12 }]}>{t("محادثة واحدة: اكتب أو انطق رسالتك، ودع الطرف الآخر يتحدث أو يكتب هنا.")}</Text>

        <View style={styles.languageSelector}>
          <Text style={[styles.languageLabel, { textAlign: isArabicUI ? "right" : "left" }]}>{t("لغة الصوت والاستماع")}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.languageRow}>
            {speechLanguages.map((language) => (
              <Pressable key={language.code} accessibilityRole="button" accessibilityState={{ selected: speechLanguage === language.code, disabled: listening }} disabled={listening} onPress={() => setSpeechLanguage(language.code)} style={[styles.languageChip, speechLanguage === language.code && styles.languageChipActive]}>
                <Text style={[styles.languageText, speechLanguage === language.code && styles.languageTextActive]}>{language.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <Text style={styles.languageHint}>{languageCheckDone ? (isArabicUI ? `النطق: ${matchingSpeechVoice ? "صوت متاح" : "لا يوجد صوت مثبت"} · الاستماع: ${recognitionLocales.length === 0 ? "تعذر التحقق من دعم الخدمة" : recognitionLanguageAvailable ? "اللغة مدعومة" : "اللغة غير مدعومة"}` : uiLang === "fr" ? `Voix : ${matchingSpeechVoice ? "disponible" : "non installée"} · Écoute : ${recognitionLocales.length === 0 ? "support non vérifié" : recognitionLanguageAvailable ? "langue prise en charge" : "langue non prise en charge"}` : uiLang === "es" ? `Voz: ${matchingSpeechVoice ? "disponible" : "no instalada"} · Escucha: ${recognitionLocales.length === 0 ? "soporte no verificado" : recognitionLanguageAvailable ? "idioma compatible" : "idioma no compatible"}` : `Speech: ${matchingSpeechVoice ? "voice available" : "no voice installed"} · Listening: ${recognitionLocales.length === 0 ? "support not verified" : recognitionLanguageAvailable ? "language supported" : "language not supported"}`) : (isArabicUI ? "جارٍ فحص اللغات المتاحة على الهاتف..." : uiLang === "fr" ? "Vérification des langues disponibles sur le téléphone..." : uiLang === "es" ? "Comprobando los idiomas disponibles en el teléfono..." : "Checking languages available on this phone...")}</Text>
          <Text style={styles.languageHint}>{isArabicUI ? "قد تحتاج إلى تنزيل صوت اللغة من إعدادات تحويل النص إلى كلام، أو تنزيل حزمة التعرف على الكلام من إعدادات الهاتف. دعم النطق منفصل عن دعم الاستماع." : uiLang === "fr" ? "Vous devrez peut-être installer la voix et le pack de reconnaissance dans les réglages du téléphone. La parole et l'écoute sont prises en charge séparément." : uiLang === "es" ? "Puede que debas instalar la voz y el paquete de reconocimiento en los ajustes del teléfono. La voz y la escucha se admiten por separado." : "You may need to install the language voice and recognition pack in phone settings. Speech and listening support are checked separately."}</Text>
        </View>

        {conversation.length > 0 ? (
          <View style={styles.historyCard}>
            <Text style={[styles.sectionTitle, { textAlign: isArabicUI ? "right" : "left" }]}>{t("سجل المحادثة على هذا الهاتف")}</Text>
            {conversation.map((entry, index) => (
              <Pressable
                key={String(index)}
                accessibilityRole="button"
                accessibilityLabel={`${t("إعادة نطق رسالة")} ${t(entry.speaker)}: ${entry.text}`}
                accessibilityHint={t("اضغط لسماع هذه الرسالة مرة أخرى")}
                onPress={() => { void speak(entry.text); }}
                style={[styles.historyItem, entry.speaker === "أنا" ? styles.historyOwn : styles.historyOther]}
              >
                <Text style={[styles.historySpeaker, { textAlign: isArabicUI ? "right" : "left" }]}>{t(entry.speaker)} · {t("اضغط لإعادة النطق")}</Text>
                <Text style={[styles.historyText, { textAlign: isArabicUI ? "right" : "left" }]}>{entry.text}</Text>
              </Pressable>
            ))}
            <Pressable onPress={() => { setConversation([]); setLastQuestion(""); setConversationHelp(null); }} style={styles.clearHistory}><Text style={styles.smallButtonText}>{t("مسح سجل المحادثة")}</Text></Pressable>
          </View>
          ) : null}

        {<>

          <>
            <View style={[styles.sectionHeading, { flexDirection: rowDirection }]}>
              <Text style={styles.sectionTitle}>{t("جملتي")}</Text>
              <Text style={styles.sectionHint}>{t("اضغط الرموز بالترتيب")}</Text>
            </View>
            <View style={styles.sentenceCard}>
              <Text style={[styles.sentenceLabel, { textAlign: isArabicUI ? "right" : "left" }]}>{t("ستظهر جملتك هنا")}</Text>
              <Text style={[styles.sentenceText, { textAlign: isArabicUI ? "right" : "left" }]}>{fullMessage || t("ابدأ باختيار الرموز...")}</Text>
              <TextInput
                value={typedText}
                onChangeText={setTypedText}
                placeholder={t("أو اكتب أي جملة تريدها هنا...")}
                placeholderTextColor="#8A9691"
                multiline
                textAlign={isArabicUI ? "right" : "left"}
                style={styles.textInput}
              />
              <View style={[styles.actionRow, { flexDirection: rowDirection }]}>
                <Pressable accessibilityRole="button" accessibilityLabel={t("انطق الجملة")} onPress={() => speak(fullMessage)} style={styles.speakButton}>
                  <Text style={styles.speakButtonText}>{t("🔊  انطق الجملة")}</Text>
                </Pressable>
                <Pressable style={styles.smallButton} onPress={() => setSentence((current) => current.slice(0, -1))}>
                  <Text style={styles.smallButtonText}>{t("⌫ حذف")}</Text>
                </Pressable>
                <Pressable style={styles.smallButton} onPress={() => { setSentence([]); setTypedText(""); }}>
                  <Text style={styles.smallButtonText}>{t("مسح")}</Text>
                </Pressable>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("إضافة جملتي إلى سجل المحادثة")}
                accessibilityHint={t("يضيف الجملة التي اخترتها إلى سجل المحادثة على هذا الهاتف")}
                onPress={addOwnMessageToConversation}
                style={[styles.speakButton, { marginTop: 10, minHeight: 46 }]}
              >
                <Text style={styles.speakButtonText}>{t("إضافة جملتي إلى المحادثة")}</Text>
              </Pressable>
            </View>

            <View style={styles.audioCard}>
              <Text style={[styles.sectionTitle, { textAlign: isArabicUI ? "right" : "left" }]}>🎙️ التسجيلات الصوتية</Text>
              <Text style={[styles.audioHint, { textAlign: isArabicUI ? "right" : "left" }]}>{isOnline === false ? "غير متصل: يمكنك التسجيل والحفظ على الهاتف." : "يمكنك تسجيل رسالة صوتية والاحتفاظ بها على الهاتف."}</Text>
              <Pressable accessibilityRole="button" onPress={() => { void (audioRecording ? stopAudioRecording() : startAudioRecording()); }} style={[styles.audioRecordButton, audioRecording && styles.audioStopButton]}>
                <Text style={styles.speakButtonText}>{audioRecording ? "⏹ إيقاف وحفظ التسجيل" : "🎙️ بدء تسجيل صوتي"}</Text>
              </Pressable>
              {audioNotes.length === 0 ? <Text style={styles.audioHint}>لا توجد تسجيلات محفوظة بعد.</Text> : audioNotes.map((note) => (
                <View key={note.id} style={styles.audioNoteRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.audioDate}>{note.createdAt}</Text>
                    <Text style={styles.audioStatus}>{note.status === "done" ? "✓ تم تحويل الصوت إلى نص" : note.status === "processing" ? "⟳ جارٍ تحويل الصوت إلى نص" : "⏳ محفوظ — بانتظار الاتصال أو إعداد الخدمة"}</Text>
                    {note.text ? <><Text style={styles.historyText}>{note.text}</Text><Pressable accessibilityRole="button" accessibilityLabel="نسخ النص المحول" onPress={() => { void copyTranscriptionText(note.text); }} style={[styles.audioAction, { alignSelf: "flex-start", marginTop: 6, paddingHorizontal: 12 }]}><Text style={styles.smallButtonText}>📋 نسخ النص</Text></Pressable></> : null}
                    {note.error ? (
                      <>
                        <Text style={styles.audioHint}>{note.error}</Text>
                        <Pressable accessibilityRole="button" accessibilityLabel="إعادة محاولة تحويل التسجيل" onPress={() => { void retryAudioNote(note.id); }} style={[styles.audioAction, { alignSelf: "flex-start", marginTop: 6, paddingHorizontal: 12 }]}>
                          <Text style={styles.smallButtonText}>↻ إعادة المحاولة</Text>
                        </Pressable>
                      </>
                    ) : null}
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel="تشغيل التسجيل" onPress={() => { void playAudioNote(note); }} style={styles.audioAction}><Text style={styles.smallButtonText}>{playingAudioId === note.id ? "🔊" : "▶"}</Text></Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="حذف التسجيل" onPress={() => { void deleteAudioNote(note.id); }} style={styles.audioAction}><Text style={styles.smallButtonText}>🗑</Text></Pressable>
                </View>
              ))}
              <Text style={styles.audioHint}>يُحفظ الصوت على الهاتف، ويُرسل إلى خدمة التحويل عند الاتصال. لا يُعرض نجاح التحويل إلا بعد استلام النص الحقيقي.</Text>
            </View>

            <View style={styles.quickPhrasesCard}>
              <Text style={[styles.quickPhrasesTitle, { textAlign: isArabicUI ? "right" : "left" }]}>{t("عبارات سريعة للمواقف اليومية")}</Text>
              <Text style={[styles.quickPhrasesHint, { textAlign: isArabicUI ? "right" : "left" }]}>{t("اضغط لينطق الهاتف العبارة فورًا دون إنترنت عند توفر صوت اللغة.")}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.quickPhrasesGrid, { flexDirection: rowDirection }]}>
                {quickPhrases.map((phrase) => (
                  <Pressable
                    key={phrase.id}
                    accessibilityRole="button"
                    accessibilityLabel={quickPhrase(phrase).label}
                    accessibilityHint={t("ينطق الهاتف العبارة فورًا ويضيفها إلى المحادثة")}
                    onPress={() => { const text = quickPhrase(phrase).text; setSentence([]); setTypedText(""); setConversation((current) => [...current, { speaker: "أنا", text }]); void speak(text); }}
                    style={styles.quickPhraseButton}
                  >
                    <Text style={styles.quickPhraseIcon}>{phrase.icon}</Text>
                    <Text style={styles.quickPhraseText}>{quickPhrase(phrase).label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            <View style={styles.sectionHeading}>
              <Text style={[styles.sectionTitle, { textAlign: isArabicUI ? "right" : "left" }]}>{t("اختر الرموز")}</Text>
              <Text style={[styles.sectionHint, { textAlign: isArabicUI ? "right" : "left" }]}>{t("كوّن جملًا من اختيارك")}</Text>
            </View>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={t("ابحث عن رمز...")}
              placeholderTextColor="#8A9691"
              textAlign={isArabicUI ? "right" : "left"}
              style={styles.searchInput}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.categoryRow, { flexDirection: rowDirection }]}>
              {categories.map((category) => (
                <Pressable key={category.id} onPress={() => setActiveCategory(category.id)} style={[styles.categoryChip, activeCategory === category.id && styles.categoryActive]}>
                  <Text style={[styles.categoryText, activeCategory === category.id && styles.categoryTextActive]}>{category.icon} {categoryLabel(category.id, category.label)}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={[styles.symbolGrid, { flexDirection: rowDirection }]}>
              {filteredSymbols.map((item) => (
                <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${symbolLabel(item)}${isArabicUI ? "، إضافة إلى الجملة" : ", add to message"}`} accessibilityHint={t("اضغط لإضافة هذا الرمز إلى جملتك")} onPress={() => addSymbol(item)} style={styles.symbolCard}>
                  <Text style={styles.symbolIcon}>{item.icon}</Text>
                  <Text style={styles.symbolLabel}>{symbolLabel(item)}</Text>
                </Pressable>
              ))}
            </View>
          </>
        <>

          <View style={styles.listenCard}>
            <Text style={styles.listenIcon}>💬</Text>
            <Text style={styles.listenTitle}>{t("الطرف الآخر يرد الآن")}</Text>
            <Text style={styles.listenDescription}>{t("يمكنه كتابة رده أو التحدث، وسيظهر الكلام الأصلي كنص. اختر لغة الكلام قبل بدء الاستماع. الرموز اقتراحات مساعدة وليست ترجمة مؤكدة.")}</Text>

            <TextInput value={replyText} onChangeText={handleReplyTextChange} placeholder={t("اكتب رد الطرف الآخر هنا...")} placeholderTextColor="#8A9691" multiline textAlign={isArabicUI ? "right" : "left"} style={[styles.textInput, styles.replyInput]} />
            <Pressable accessibilityRole="button" accessibilityLabel={listening ? t("إيقاف الاستماع") : t("بدء الاستماع إلى كلام الطرف الآخر")} accessibilityState={{ busy: listening }} onPress={listening ? stopListening : startListening} style={[styles.micButton, listening && styles.micActive]}>
              <Text style={styles.micButtonText}>{listening ? (isArabicUI ? "■  إيقاف الاستماع" : uiLang === "fr" ? "■  Arrêter l'écoute" : uiLang === "es" ? "■  Detener escucha" : "■  Stop listening") : (isArabicUI ? "🎙️  أو تحدث باستخدام الميكروفون" : uiLang === "fr" ? "🎙️  Parler avec le microphone" : uiLang === "es" ? "🎙️  Habla usando el micrófono" : "🎙️  Speak using the microphone")}</Text>
            </Pressable>
            <View style={styles.transcriptBox}>
              <Text style={[styles.sentenceLabel, { textAlign: isArabicUI ? "right" : "left" }]}>{t("الرد الذي سيشاهده الطرف الآخر")}</Text>
              <Text style={[styles.transcriptText, { textAlign: isArabicUI ? "right" : "left" }]}>{replyText || transcript || t("اكتب الرد أو ابدأ الاستماع...")}</Text>
              {replyText.trim() ? <Pressable accessibilityRole="button" onPress={() => { setBigText(replyText.trim()); setBigTextVisible(true); }} style={styles.bigTextButton}><Text style={styles.bigTextButtonText}>⛶ تكبير للشخص الآخر</Text></Pressable> : null}
            </View>
            {conversationHelp ? (
              <View style={styles.conversationHelp}>
                <Text style={styles.conversationHelpTitle}>🧠 {conversationHelp.title}</Text>
                <Text style={styles.matchesHint}>{t("دي اقتراحات تساعدك ترد. اختار رد وعدّله قبل ما تنطقه.")}</Text>
                <View style={styles.suggestionRow}>
                  {conversationHelp.suggestions.map((suggestion) => (
                    <Pressable key={suggestion} onPress={() => { setTypedText(suggestion); setSentence([]); setMode("compose"); }} style={styles.suggestionChip}>
                      <Text style={styles.suggestionText}>{suggestion}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
            {replySymbols.length > 0 ? (
              <View style={styles.matchesPanel}>
                <Text style={styles.matchesTitle}>{t("رموز قد تساعد على فهم الرد")}</Text>
                <Text style={styles.matchesHint}>{t("يمكن مراجعة النص والرموز معًا؛ لا تختزل هذه الرموز معنى الجملة بالكامل.")}</Text>
                <View style={styles.matchRow}>
                  {replySymbols.map((item) => (
                    <View key={item.id} style={styles.matchChip}><Text style={styles.matchIcon}>{item.icon}</Text><Text style={styles.matchLabel}>{symbolLabel(item)}</Text></View>
                  ))}
                </View>
              </View>
            ) : null}
            <Pressable onPress={addReplyToConversation} style={[styles.speakButton, styles.replySend]}>
              <Text style={styles.speakButtonText}>{t("إضافة الرد إلى المحادثة")}</Text>
            </Pressable>
            <Text style={styles.privacyNote}>{t("تُحفظ التسجيلات الصوتية على هذا الهاتف حتى تحذفها. لا تُرسل إلى خدمة التحويل إلا عند توفر الإنترنت، وقد يترتب على التحويل استهلاك رصيد لدى مزود الخدمة.")}</Text>
          </View>
          </>
        </>}


        <View style={styles.profileCard}>
          <Pressable onPress={() => setProfileOpen((value) => !value)} style={[styles.profileHeader, { flexDirection: rowDirection }]}>
            <View>
              <Text style={[styles.profileTitle, { textAlign: isArabicUI ? "right" : "left" }]}>{t("ملفي وخصوصيتي")}</Text>
              <Text style={[styles.profileSubtitle, { textAlign: isArabicUI ? "right" : "left" }]}>{t("تحكم فيما يمكن قوله أو مشاركته")}</Text>
            </View>
            <Text style={styles.profileToggle}>{profileOpen ? t("إخفاء −") : t("فتح ＋")}</Text>
          </Pressable>
          {profileOpen ? (
            <View>
              <Text style={[styles.profileGroup, { textAlign: isArabicUI ? "right" : "left" }]}>{t("معلومات عامة")}</Text>
              <TextInput value={profileName} onChangeText={setProfileName} placeholder={t("الاسم الذي ترغب في إظهاره")} placeholderTextColor="#8A9691" textAlign={isArabicUI ? "right" : "left"} style={styles.profileInput} />
              <TextInput value={profileCountry} onChangeText={setProfileCountry} placeholder={t("بلدي (اختياري، مثل مصر أو السعودية)")} placeholderTextColor="#8A9691" textAlign={isArabicUI ? "right" : "left"} style={styles.profileInput} />
              <Pressable onPress={() => speak([profileName.trim() ? t("اسمي") + " " + profileName.trim() : "", profileCountry.trim() ? t("أنا من") + " " + profileCountry.trim() : ""].filter(Boolean).join(". "))} style={[styles.speakButton, { marginTop: 10, minHeight: 48 }]}>
                <Text style={styles.speakButtonText}>{t("🔊  عرّف بنفسي")}</Text>
              </Pressable>
              <Text style={[styles.profileGroup, { textAlign: isArabicUI ? "right" : "left" }]}>{t("معلومات اختيارية")}</Text>
              <TextInput value={communicationNote} onChangeText={setCommunicationNote} placeholder={t("أفضل طريقة للتواصل معي (اختياري)")} placeholderTextColor="#8A9691" textAlign={isArabicUI ? "right" : "left"} multiline style={styles.profileInput} />
              <Text style={[styles.profileGroup, { textAlign: isArabicUI ? "right" : "left" }]}>{t("معلومات حساسة — لا تُنطق تلقائيًا")}</Text>
              <TextInput value={medicalNote} onChangeText={setMedicalNote} placeholder={t("معلومة صحية تريد إتاحتها عند الضرورة")} placeholderTextColor="#8A9691" textAlign={isArabicUI ? "right" : "left"} multiline style={styles.profileInput} />
              <TextInput value={emergencyContact} onChangeText={setEmergencyContact} placeholder={t("رقم أو جهة اتصال للطوارئ")} placeholderTextColor="#8A9691" textAlign="right" style={styles.profileInput} keyboardType="phone-pad" />
              <Pressable onPress={confirmSensitiveSpeech} style={styles.sensitiveButton}>
                <Text style={styles.sensitiveButtonText}>{t("مراجعة ثم تأكيد نطق المعلومات الحساسة")}</Text>
              </Pressable>
              <Text style={[styles.profilePrivacy, { textAlign: isArabicUI ? "right" : "left" }]}>{isArabicUI ? "الاسم والبلد وطريقة التواصل تُحفظ على هذا الهاتف لتبقى عند فتح التطبيق مرة أخرى. المعلومة الصحية ورقم الطوارئ لا يُحفظان بعد إغلاق التطبيق. لا تُرسل هذه البيانات إلى خادم في هذه النسخة. لا تكتب معلومات لا ترغب في مشاركتها أو نطقها أمام الآخرين." : uiLang === "fr" ? "Le nom, le pays et les préférences de communication sont conservés sur ce téléphone. Les notes médicales et le contact d'urgence ne sont pas conservés après fermeture. Aucune de ces données n'est envoyée à un serveur dans cette version." : uiLang === "es" ? "El nombre, el país y las preferencias de comunicación se guardan en este teléfono. Las notas médicas y el contacto de emergencia no se conservan al cerrar la aplicación. Esta versión no envía estos datos a ningún servidor." : "Your name, country and communication preferences stay on this phone. Medical notes and emergency contact details are not kept after closing the app. This version does not send this data to a server."}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.emergencyCard}>
          <Text style={[styles.emergencyTitle, { textAlign: isArabicUI ? "right" : "left" }]}>{t("🆘  تحتاج مساعدة عاجلة؟")}</Text>
          <Text style={[styles.emergencyText, { textAlign: isArabicUI ? "right" : "left" }]}>{t("اضغط لينطق الهاتف: «أحتاج مساعدة، اتصل بالطوارئ من فضلك»")}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t("انطق طلب المساعدة العاجلة")} onPress={() => speak(t("أحتاج مساعدة، اتصل بالطوارئ من فضلك"))} style={styles.emergencyButton}>
            <Text style={styles.emergencyButtonText}>{isArabicUI ? "انطق طلب المساعدة" : uiLang === "fr" ? "Prononcer la demande d’aide" : uiLang === "es" ? "Decir solicitud de ayuda" : "Speak help request"}</Text>
          </Pressable>
        </View>

        <Text style={styles.footer}>{t("مستمع — لأن التواصل حق للجميع ❤️")}</Text>
      </ScrollView>
      <Modal visible={bigTextVisible} animationType="fade" supportedOrientations={["portrait","landscape"]} onRequestClose={() => setBigTextVisible(false)}>
        <SafeAreaView style={styles.bigTextScreen}>
          <Pressable accessibilityRole="button" onPress={() => setBigTextVisible(false)} style={styles.bigTextClose}><Text style={styles.bigTextCloseText}>✕ إغلاق</Text></Pressable>
          <Text accessibilityRole="text" style={styles.bigTextMessage}>{bigText}</Text>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F5F8F6" },
  container: { padding: 18, paddingBottom: 40, maxWidth: 720, width: "100%", alignSelf: "center" },
  header: { flexDirection: "row-reverse", alignItems: "center", marginBottom: 22 },
  logo: { width: 52, height: 52, borderRadius: 17, backgroundColor: "#176B58", alignItems: "center", justifyContent: "center" },
  logoText: { color: "#FFFFFF", fontSize: 30, fontWeight: "800" },
  headerCopy: { flex: 1, alignItems: "flex-end", marginRight: 12 },
  brand: { fontSize: 25, color: "#173D34", fontWeight: "800" },
  tagline: { fontSize: 13, color: "#688078", marginTop: 1 },
  freePill: { backgroundColor: "#E0F1E9", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7 },
  freeText: { color: "#176B58", fontWeight: "700" },
  welcome: { backgroundColor: "#E7F2EC", borderRadius: 22, padding: 20, marginBottom: 18 },
  welcomeTitle: { color: "#173D34", fontSize: 20, fontWeight: "800", textAlign: "right" },
  welcomeText: { color: "#61786F", fontSize: 14, textAlign: "right", marginTop: 7 },
  modeRow: { flexDirection: "row-reverse", gap: 9, marginBottom: 22 },
  modeButton: { flex: 1, minHeight: 54, borderRadius: 15, borderWidth: 1, borderColor: "#DCE6E0", backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", paddingHorizontal: 7 },
  modeActive: { backgroundColor: "#176B58", borderColor: "#176B58" },
  modeText: { color: "#52665E", fontWeight: "700", fontSize: 13, textAlign: "center" },
  modeTextActive: { color: "#FFFFFF" },
  sectionHeading: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", marginBottom: 10, marginTop: 5 },
  sectionTitle: { color: "#173D34", fontSize: 19, fontWeight: "800" },
  sectionHint: { color: "#7B8C85", fontSize: 12 },
  sentenceCard: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 16, borderWidth: 1, borderColor: "#E2EAE5", marginBottom: 22 },
  sentenceLabel: { color: "#82928B", fontSize: 12, textAlign: "right", marginBottom: 8 },
  sentenceText: { color: "#173D34", fontSize: 22, lineHeight: 34, textAlign: "right", minHeight: 40, fontWeight: "700" },
  textInput: { borderWidth: 1, borderColor: "#E2EAE5", borderRadius: 12, padding: 12, minHeight: 54, color: "#173D34", marginTop: 12, fontSize: 16 },
  actionRow: { flexDirection: "row-reverse", gap: 8, marginTop: 12, flexWrap: "wrap" },
  speakButton: { flex: 1, minHeight: 46, backgroundColor: "#176B58", borderRadius: 12, alignItems: "center", justifyContent: "center", paddingHorizontal: 10 },
  speakButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
  smallButton: { minHeight: 46, paddingHorizontal: 13, borderRadius: 12, backgroundColor: "#EDF3EF", alignItems: "center", justifyContent: "center" },
  smallButtonText: { color: "#385A4D", fontWeight: "700" },
  audioCard: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 15, marginBottom: 20, borderWidth: 1, borderColor: "#DCE8E0" },
  audioHint: { color: "#6D8178", fontSize: 12, lineHeight: 19, marginTop: 7, marginBottom: 9 },
  audioRecordButton: { backgroundColor: "#176B58", borderRadius: 12, minHeight: 48, alignItems: "center", justifyContent: "center", marginVertical: 8 },
  audioStopButton: { backgroundColor: "#B44343" },
  audioNoteRow: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#F3F7F4", borderRadius: 12, padding: 10, marginTop: 8 },
  audioDate: { color: "#52665E", fontSize: 11 },
  audioStatus: { color: "#176B58", fontSize: 12, fontWeight: "700", marginTop: 3 },
  audioAction: { minWidth: 38, minHeight: 38, borderRadius: 9, backgroundColor: "#E5EFE8", alignItems: "center", justifyContent: "center" },
  quickPhrasesCard: { backgroundColor: "#EEF6F0", borderRadius: 18, padding: 14, marginBottom: 20, borderWidth: 1, borderColor: "#D8E9DD" },
  quickPhrasesTitle: { color: "#173D34", fontSize: 17, fontWeight: "800", textAlign: "right" },
  quickPhrasesHint: { color: "#6D8178", fontSize: 12, lineHeight: 19, textAlign: "right", marginTop: 5, marginBottom: 10 },
  quickPhrasesGrid: { flexDirection: "row-reverse", gap: 8, paddingVertical: 2 },
  quickPhraseButton: { width: 210, minHeight: 76, backgroundColor: "#FFFFFF", borderRadius: 13, borderWidth: 1, borderColor: "#DCE8E0", alignItems: "center", justifyContent: "center", padding: 8 },
  quickPhraseIcon: { fontSize: 23, marginBottom: 4 },
  quickPhraseText: { color: "#294B3F", fontSize: 13, fontWeight: "700", textAlign: "center" },
  searchInput: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E2EAE5", borderRadius: 13, paddingHorizontal: 14, paddingVertical: 12, color: "#173D34", fontSize: 15, marginBottom: 11 },
  categoryRow: { flexDirection: "row-reverse", gap: 8, paddingBottom: 12 },
  categoryChip: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E2EAE5", paddingHorizontal: 13, paddingVertical: 10, borderRadius: 20 },
  categoryActive: { backgroundColor: "#DCEFE5", borderColor: "#A9D2BD" },
  categoryText: { color: "#5D7269", fontWeight: "700", fontSize: 13 },
  categoryTextActive: { color: "#176B58" },
  symbolGrid: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 10, marginBottom: 22 },
  symbolCard: { width: "31%", minHeight: 104, flexGrow: 1, backgroundColor: "#FFFFFF", borderRadius: 17, borderWidth: 1, borderColor: "#E2EAE5", alignItems: "center", justifyContent: "center", padding: 9 },
  symbolIcon: { fontSize: 31, marginBottom: 7 },
  symbolLabel: { color: "#294B3F", fontSize: 14, fontWeight: "700", textAlign: "center" },
  listenCard: { backgroundColor: "#FFFFFF", borderRadius: 22, padding: 20, alignItems: "center", borderWidth: 1, borderColor: "#E2EAE5", marginBottom: 20 },
  listenIcon: { fontSize: 48, marginBottom: 8 },
  listenTitle: { color: "#173D34", fontSize: 21, fontWeight: "800" },
  listenDescription: { color: "#6D8178", textAlign: "center", lineHeight: 23, marginTop: 8, marginBottom: 12 },
  languageLabel: { color: "#385A4D", fontSize: 13, fontWeight: "800", textAlign: "right", width: "100%", marginTop: 4, marginBottom: 7 },
  languageSelector: { backgroundColor: "#EEF6F0", borderRadius: 15, padding: 12, marginBottom: 18, borderWidth: 1, borderColor: "#D8E9DD" },
  languageHint: { color: "#6D8178", fontSize: 11, lineHeight: 17, textAlign: "right", marginTop: 2 },
  languageRow: { flexDirection: "row", gap: 8, paddingBottom: 14, alignSelf: "stretch" },
  languageChip: { borderWidth: 1, borderColor: "#DCE6E0", backgroundColor: "#FFFFFF", borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9 },
  languageChipActive: { backgroundColor: "#DCEFE5", borderColor: "#176B58" },
  languageText: { color: "#52665E", fontSize: 13, fontWeight: "700" },
  languageTextActive: { color: "#176B58" },
  micButton: { backgroundColor: "#176B58", borderRadius: 15, minHeight: 54, paddingHorizontal: 24, alignItems: "center", justifyContent: "center", width: "100%" },
  micActive: { backgroundColor: "#B44343" },
  micButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  transcriptBox: { width: "100%", backgroundColor: "#F5F8F6", borderRadius: 15, padding: 15, marginTop: 18, minHeight: 100 },
  transcriptText: { color: "#173D34", fontSize: 19, textAlign: "right", lineHeight: 30 },
  replyInput: { width: "100%", marginBottom: 12, minHeight: 90 },
  replySend: { width: "100%", marginTop: 14 },
  historyCard: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 16, borderWidth: 1, borderColor: "#E2EAE5", marginBottom: 20 },
  historyItem: { maxWidth: "94%", borderRadius: 16, padding: 14, marginTop: 10, borderWidth: 1 },
  historyOwn: { alignSelf: "flex-start", backgroundColor: "#E1F2E6", borderColor: "#C5E3CF" },
  historyOther: { alignSelf: "stretch", backgroundColor: "#E5F1FC", borderColor: "#C9DFF2" },
  historySpeaker: { color: "#176B58", fontSize: 12, fontWeight: "800", textAlign: "right" },
  historyText: { color: "#173D34", fontSize: 19, fontWeight: "800", textAlign: "right", lineHeight: 30, marginTop: 6 },
  clearHistory: { alignSelf: "flex-start", marginTop: 12, padding: 10, backgroundColor: "#EDF3EF", borderRadius: 10 },
  matchesPanel: { width: "100%", marginTop: 14, backgroundColor: "#F0F7F2", borderRadius: 15, padding: 13 },
  conversationHelp: { width: "100%", marginTop: 14, backgroundColor: "#FFF8E8", borderRadius: 15, padding: 13, borderWidth: 1, borderColor: "#F0E2BD" },
  conversationHelpTitle: { color: "#76551A", fontSize: 15, fontWeight: "800", textAlign: "right" },
  suggestionRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8, marginTop: 8 },
  suggestionChip: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E8D7AE", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  suggestionText: { color: "#5C4A27", fontSize: 13, fontWeight: "700", textAlign: "right" },
  matchesTitle: { color: "#176B58", fontSize: 15, fontWeight: "800", textAlign: "right" },
  matchesHint: { color: "#6D8178", fontSize: 12, textAlign: "right", lineHeight: 19, marginTop: 4, marginBottom: 10 },
  matchRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
  matchChip: { backgroundColor: "#FFFFFF", borderRadius: 12, borderWidth: 1, borderColor: "#D5E8DC", padding: 9, minWidth: 76, alignItems: "center" },
  matchIcon: { fontSize: 23 },
  matchLabel: { color: "#294B3F", fontSize: 12, fontWeight: "700", marginTop: 3 },
  matchAdd: { color: "#176B58", fontSize: 14, fontWeight: "800" },
  privacyNote: { color: "#82928B", fontSize: 11, lineHeight: 18, textAlign: "center", marginTop: 14 },
  profileCard: { backgroundColor: "#FFFFFF", borderRadius: 19, padding: 16, borderWidth: 1, borderColor: "#DCE8E0", marginBottom: 18 },
  profileHeader: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", minHeight: 48 },
  profileTitle: { color: "#173D34", fontSize: 18, fontWeight: "800", textAlign: "right" },
  profileSubtitle: { color: "#71847B", fontSize: 12, textAlign: "right", marginTop: 4 },
  profileToggle: { color: "#176B58", fontWeight: "800", fontSize: 14 },
  profileGroup: { color: "#176B58", fontWeight: "800", fontSize: 14, textAlign: "right", marginTop: 15, marginBottom: 6 },
  profileInput: { borderWidth: 1, borderColor: "#E2EAE5", borderRadius: 11, padding: 11, minHeight: 46, color: "#173D34", marginTop: 7, fontSize: 14 },
  sensitiveButton: { backgroundColor: "#A64A3B", borderRadius: 12, minHeight: 48, paddingHorizontal: 12, alignItems: "center", justifyContent: "center", marginTop: 12 },
  sensitiveButtonText: { color: "#FFFFFF", fontWeight: "800", textAlign: "center", fontSize: 13 },
  profilePrivacy: { color: "#82928B", fontSize: 11, lineHeight: 18, textAlign: "right", marginTop: 10 },
  emergencyCard: { backgroundColor: "#FFF2EE", borderColor: "#F5D5CA", borderWidth: 1, borderRadius: 19, padding: 16, marginTop: 4 },
  emergencyTitle: { color: "#963F2D", fontSize: 17, fontWeight: "800", textAlign: "right" },
  emergencyText: { color: "#8E655B", textAlign: "right", lineHeight: 22, marginTop: 6, marginBottom: 12 },
  emergencyButton: { backgroundColor: "#B94B38", borderRadius: 12, minHeight: 46, alignItems: "center", justifyContent: "center" },
  emergencyButtonText: { color: "#FFFFFF", fontWeight: "800", fontSize: 15 },
  newChatButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: "#FCEBE7", alignItems: "center", justifyContent: "center", marginLeft: 8 },
  newChatButtonText: { color: "#A94332", fontSize: 24, fontWeight: "800" },
  bigTextButton: { alignSelf: "stretch", marginTop: 12, minHeight: 42, borderRadius: 11, backgroundColor: "#E3EEF9", alignItems: "center", justifyContent: "center" },
  bigTextButtonText: { color: "#24527A", fontSize: 14, fontWeight: "800" },
  bigTextScreen: { flex: 1, backgroundColor: "#E8F2FC", padding: 22, justifyContent: "space-between" },
  bigTextClose: { alignSelf: "flex-start", backgroundColor: "#FFFFFF", borderRadius: 12, paddingHorizontal: 18, paddingVertical: 12 },
  bigTextCloseText: { color: "#244B70", fontSize: 17, fontWeight: "800" },
  bigTextMessage: { flex: 1, textAlign: "center", textAlignVertical: "center", color: "#173D5D", fontSize: 38, lineHeight: 54, fontWeight: "900", paddingVertical: 30 },
  footer: { color: "#82928B", textAlign: "center", fontSize: 13, marginTop: 24 },
});
