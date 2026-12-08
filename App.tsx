import React, { useMemo, useState } from "react";
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  Pressable,
  View,
} from "react-native";
import * as Speech from "expo-speech";
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from "expo-speech-recognition";

type SymbolCategory = "people" | "needs" | "feelings" | "places" | "questions" | "actions";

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
];

export default function App() {
  const [sentence, setSentence] = useState<string[]>([]);
  const [typedText, setTypedText] = useState("");
  const [activeCategory, setActiveCategory] = useState<SymbolCategory>("people");
  const [mode, setMode] = useState<"compose" | "listen">("compose");
  const [transcript, setTranscript] = useState("");
  const [listening, setListening] = useState(false);
  const [search, setSearch] = useState("");
  const [spokenMatches, setSpokenMatches] = useState<SymbolItem[]>([]);

  useSpeechRecognitionEvent("start", () => setListening(true));
  useSpeechRecognitionEvent("end", () => setListening(false));
  useSpeechRecognitionEvent("result", (event) => {
    const spoken = event.results?.[0]?.transcript ?? "";
    if (spoken) {
      setTranscript(spoken);
      const normalized = spoken.toLocaleLowerCase("ar-EG").replace(/[،.!؟?؛]/g, " ");
      const matches = symbols.filter((item) => normalized.includes(item.label.toLocaleLowerCase("ar-EG")));
      const unique = matches.filter((item, index) => matches.findIndex((candidate) => candidate.id === item.id) === index);
      setSpokenMatches(unique.slice(0, 8));
    }
  });
  useSpeechRecognitionEvent("error", (event) => {
    setListening(false);
    Alert.alert("تعذر الاستماع", event.message || "تحقق من إذن الميكروفون وخدمة التعرف على الكلام في الهاتف.");
  });

  const sentenceText = sentence.join(" ");
  const filteredSymbols = useMemo(() => {
    const query = search.trim();
    return symbols.filter((item) => {
      const inCategory = item.category === activeCategory;
      const matches = !query || item.label.includes(query);
      return (inCategory || Boolean(query)) && matches;
    });
  }, [activeCategory, search]);

  const speak = async (text: string) => {
    const cleanText = text.trim();
    if (!cleanText) {
      Alert.alert("اكتب جملتك أولًا", "اختر الرموز أو اكتب ما تريد قوله.");
      return;
    }
    try {
      await Speech.stop();
      Speech.speak(cleanText, { language: "ar-EG", rate: 0.88, pitch: 1.0 });
    } catch {
      Alert.alert("النطق غير متاح", "تأكد من وجود محرك تحويل النص إلى كلام على الهاتف.");
    }
  };

  const startListening = async () => {
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("إذن الميكروفون مطلوب", "اسمح لتطبيق مستمع باستخدام الميكروفون والتعرف على الكلام.");
        return;
      }
      setTranscript("");
      setSpokenMatches([]);
      ExpoSpeechRecognitionModule.start({
        lang: "ar-EG",
        interimResults: true,
        maxAlternatives: 1,
        continuous: false,
      });
    } catch {
      Alert.alert("ميزة الاستماع تحتاج إعدادًا", "تحتاج هذه الميزة إلى بناء نسخة هاتف أصلية، ولا تعمل داخل Expo Go.");
    }
  };

  const stopListening = () => ExpoSpeechRecognitionModule.stop();

  const addSymbol = (item: SymbolItem) => setSentence((current) => [...current, item.label]);
  const fullMessage = [sentenceText, typedText.trim()].filter(Boolean).join(" ");

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#F5F8F6" />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={styles.logo}><Text style={styles.logoText}>م</Text></View>
          <View style={styles.headerCopy}>
            <Text style={styles.brand}>مُستمع</Text>
            <Text style={styles.tagline}>تواصل بلا حواجز</Text>
          </View>
          <View style={styles.freePill}><Text style={styles.freeText}>مجاني</Text></View>
        </View>

        <View style={styles.welcome}>
          <Text style={styles.welcomeTitle}>كل إنسان له صوت يستحق أن يُسمع</Text>
          <Text style={styles.welcomeText}>اختر كيف تريد أن تتواصل الآن</Text>
        </View>

        <View style={styles.modeRow}>
          <Pressable onPress={() => setMode("compose")} style={[styles.modeButton, mode === "compose" && styles.modeActive]}>
            <Text style={[styles.modeText, mode === "compose" && styles.modeTextActive]}>🧩  كوّن جملتك</Text>
          </Pressable>
          <Pressable onPress={() => setMode("listen")} style={[styles.modeButton, mode === "listen" && styles.modeActive]}>
            <Text style={[styles.modeText, mode === "listen" && styles.modeTextActive]}>🎙️  استمع للطرف الآخر</Text>
          </Pressable>
        </View>

        {mode === "compose" ? (
          <>
            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>جملتي</Text>
              <Text style={styles.sectionHint}>اضغط الرموز بالترتيب</Text>
            </View>
            <View style={styles.sentenceCard}>
              <Text style={styles.sentenceLabel}>ستظهر جملتك هنا</Text>
              <Text style={styles.sentenceText}>{fullMessage || "ابدأ باختيار الرموز..."}</Text>
              <TextInput
                value={typedText}
                onChangeText={setTypedText}
                placeholder="أو اكتب أي جملة تريدها هنا..."
                placeholderTextColor="#8A9691"
                multiline
                textAlign="right"
                style={styles.textInput}
              />
              <View style={styles.actionRow}>
                <Pressable style={styles.speakButton} onPress={() => speak(fullMessage)}>
                  <Text style={styles.speakButtonText}>🔊  انطق الجملة</Text>
                </Pressable>
                <Pressable style={styles.smallButton} onPress={() => setSentence((current) => current.slice(0, -1))}>
                  <Text style={styles.smallButtonText}>⌫ حذف</Text>
                </Pressable>
                <Pressable style={styles.smallButton} onPress={() => { setSentence([]); setTypedText(""); }}>
                  <Text style={styles.smallButtonText}>مسح</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>اختر الرموز</Text>
              <Text style={styles.sectionHint}>كوّن جملًا من اختيارك</Text>
            </View>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="ابحث عن رمز..."
              placeholderTextColor="#8A9691"
              textAlign="right"
              style={styles.searchInput}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
              {categories.map((category) => (
                <Pressable key={category.id} onPress={() => setActiveCategory(category.id)} style={[styles.categoryChip, activeCategory === category.id && styles.categoryActive]}>
                  <Text style={[styles.categoryText, activeCategory === category.id && styles.categoryTextActive]}>{category.icon} {category.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={styles.symbolGrid}>
              {filteredSymbols.map((item) => (
                <Pressable key={item.id} onPress={() => addSymbol(item)} style={styles.symbolCard}>
                  <Text style={styles.symbolIcon}>{item.icon}</Text>
                  <Text style={styles.symbolLabel}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <View style={styles.listenCard}>
            <Text style={styles.listenIcon}>🎙️</Text>
            <Text style={styles.listenTitle}>دع الطرف الآخر يتحدث</Text>
            <Text style={styles.listenDescription}>اضغط زر الميكروفون، وسنحاول تحويل الكلام العربي إلى نص على الشاشة.</Text>
            <Pressable onPress={listening ? stopListening : startListening} style={[styles.micButton, listening && styles.micActive]}>
              <Text style={styles.micButtonText}>{listening ? "■  إيقاف الاستماع" : "🎙️  ابدأ الاستماع"}</Text>
            </Pressable>
            <View style={styles.transcriptBox}>
              <Text style={styles.sentenceLabel}>الكلام الذي تم التعرف عليه</Text>
              <Text style={styles.transcriptText}>{transcript || "سيظهر الكلام هنا بعد الاستماع..."}</Text>
            </View>
            {spokenMatches.length > 0 ? (
              <View style={styles.matchesPanel}>
                <Text style={styles.matchesTitle}>رموز مرتبطة بالكلام</Text>
                <Text style={styles.matchesHint}>هذه اقتراحات مبنية على الكلمات التي تعرّف عليها الهاتف، ويمكنك إضافتها إلى جملتك.</Text>
                <View style={styles.matchRow}>
                  {spokenMatches.map((item) => (
                    <Pressable key={item.id} onPress={() => { setSentence((current) => [...current, item.label]); setMode("compose"); }} style={styles.matchChip}>
                      <Text style={styles.matchIcon}>{item.icon}</Text>
                      <Text style={styles.matchLabel}>{item.label}</Text>
                      <Text style={styles.matchAdd}>＋</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
            <Text style={styles.privacyNote}>لا يحفظ مستمع التسجيلات الصوتية في هذه النسخة. قد تعتمد خدمة تحويل الكلام إلى نص على خدمة التعرف المتاحة في جهازك.</Text>
          </View>
        )}

        <View style={styles.emergencyCard}>
          <Text style={styles.emergencyTitle}>🆘  تحتاج مساعدة عاجلة؟</Text>
          <Text style={styles.emergencyText}>اضغط لينطق الهاتف: «أحتاج مساعدة، اتصل بالطوارئ من فضلك»</Text>
          <Pressable onPress={() => speak("أحتاج مساعدة، اتصل بالطوارئ من فضلك")} style={styles.emergencyButton}>
            <Text style={styles.emergencyButtonText}>انطق طلب المساعدة</Text>
          </Pressable>
        </View>

        <Text style={styles.footer}>مستمع — لأن التواصل حق للجميع ❤️</Text>
      </ScrollView>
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
  listenDescription: { color: "#6D8178", textAlign: "center", lineHeight: 23, marginTop: 8, marginBottom: 18 },
  micButton: { backgroundColor: "#176B58", borderRadius: 15, minHeight: 54, paddingHorizontal: 24, alignItems: "center", justifyContent: "center", width: "100%" },
  micActive: { backgroundColor: "#B44343" },
  micButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  transcriptBox: { width: "100%", backgroundColor: "#F5F8F6", borderRadius: 15, padding: 15, marginTop: 18, minHeight: 100 },
  transcriptText: { color: "#173D34", fontSize: 19, textAlign: "right", lineHeight: 30 },
  matchesPanel: { width: "100%", marginTop: 14, backgroundColor: "#F0F7F2", borderRadius: 15, padding: 13 },
  matchesTitle: { color: "#176B58", fontSize: 15, fontWeight: "800", textAlign: "right" },
  matchesHint: { color: "#6D8178", fontSize: 12, textAlign: "right", lineHeight: 19, marginTop: 4, marginBottom: 10 },
  matchRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
  matchChip: { backgroundColor: "#FFFFFF", borderRadius: 12, borderWidth: 1, borderColor: "#D5E8DC", padding: 9, minWidth: 76, alignItems: "center" },
  matchIcon: { fontSize: 23 },
  matchLabel: { color: "#294B3F", fontSize: 12, fontWeight: "700", marginTop: 3 },
  matchAdd: { color: "#176B58", fontSize: 14, fontWeight: "800" },
  privacyNote: { color: "#82928B", fontSize: 11, lineHeight: 18, textAlign: "center", marginTop: 14 },
  emergencyCard: { backgroundColor: "#FFF2EE", borderColor: "#F5D5CA", borderWidth: 1, borderRadius: 19, padding: 16, marginTop: 4 },
  emergencyTitle: { color: "#963F2D", fontSize: 17, fontWeight: "800", textAlign: "right" },
  emergencyText: { color: "#8E655B", textAlign: "right", lineHeight: 22, marginTop: 6, marginBottom: 12 },
  emergencyButton: { backgroundColor: "#B94B38", borderRadius: 12, minHeight: 46, alignItems: "center", justifyContent: "center" },
  emergencyButtonText: { color: "#FFFFFF", fontWeight: "800", fontSize: 15 },
  footer: { color: "#82928B", textAlign: "center", fontSize: 13, marginTop: 24 },
});
