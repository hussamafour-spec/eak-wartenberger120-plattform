// ====================================================================
// طريقة الاستخدام (مرة وحدة بس، أول ما توصل المنصة):
// 1) افتح الموقع بالمتصفح وسجّل دخول بحساب محرر (حسام/فيروز/نينا).
// 2) افتح أدوات المطوّر (F12 أو Cmd+Option+I) وروح لتبويب Console.
// 3) انسخ محتوى هذا الملف كامل وألصقه بالـ Console واضغط Enter.
// 4) رح يضيف كل البيانات الحقيقية تلقائياً. بعدها بتقدر تمسح هذا الملف
//    أو تتجاهله — ما إله علاقة بعمل الموقع اليومي.
// ====================================================================
(async () => {
  const { db, collection, addDoc, serverTimestamp } = window.__iak;
  const add = (col, obj) => addDoc(collection(db, col), { ...obj, createdAt: serverTimestamp() });

  const weekEvents = [
    { weekday: "Mo", time: "08:30–13:30", title: "Sprachförderung & Kita „Paradiesvögel“", meta: "täglich", category: "kinder" },
    { weekday: "Mo", time: "09:00–12:00", title: "Resilienzmodell", meta: "Thuy Pham · Meeting-Raum", category: "erwachsene" },
    { weekday: "Mo", time: "14:00–17:00", title: "Kinderklub", meta: "Maria Stelzig & Jay · Haus D", category: "kinder" },
    { weekday: "Di", time: "08:30–13:30", title: "Sprachförderung & Kita „Paradiesvögel“", meta: "täglich", category: "kinder" },
    { weekday: "Di", time: "12:00–14:00", title: "Kleiderkammer", meta: "E.0.04", category: "allgemein" },
    { weekday: "Di", time: "15:00–18:00", title: "Jugendclub SPiK", meta: "Abholung mit dem Auto", category: "jugend" },
    { weekday: "Mi", time: "08:30–13:30", title: "Sprachförderung & Kita „Paradiesvögel“", meta: "täglich", category: "kinder" },
    { weekday: "Mi", time: "15:00–16:00", title: "Malgruppe für Kinder", meta: "mit Psychologin · B.00.03, Lernraum", category: "kinder" },
    { weekday: "Do", time: "08:30–13:30", title: "Sprachförderung & Kita „Paradiesvögel“", meta: "täglich", category: "kinder" },
    { weekday: "Do", time: "10:00–13:00", title: "Resilienzmodell", meta: "Tuan Tran · Meeting-Raum", category: "erwachsene" },
    { weekday: "Do", time: "10:00–12:00", title: "Hebammensprechstunde „Starke Brücken“", meta: "Anna Lohnik · F.00.04 · 14-tägig", category: "erwachsene" },
    { weekday: "Do", time: "15:00–18:00", title: "Spielmobil „Projekt EULe“", meta: "Draußen / Meeting-Raum", category: "kinder" },
    { weekday: "Do", time: "16:00–18:00", title: "Frauencafé", meta: "F.00.03", category: "erwachsene" },
    { weekday: "Do", time: "18:00–19:30", title: "Tanz-/Theaterangebot", meta: "Mädchen 10–14 · Büro", category: "jugend" },
    { weekday: "Fr", time: "08:30–13:30", title: "Sprachförderung & Kita „Paradiesvögel“", meta: "täglich", category: "kinder" },
    { weekday: "Fr", time: "11:00–13:00", title: "Frauengruppe mit Psychologinnen", meta: "Ukrainisch/Russisch · F.00.03", category: "erwachsene" },
    { weekday: "Fr", time: "15:00–16:00", title: "Kunstclub Kinder", meta: "mit Nina", category: "kinder" },
  ];

  const tasks = [
    { title: "Winterprogramm für Kinder planen", who: "Firuz & Nina", due: "bald", pillClass: "warn", pillLabel: "Wichtig" },
    { title: "Ehrenamtliche/n für Nahkurs finden", who: "offen", due: "—", pillClass: "bad", pillLabel: "offen" },
    { title: "Willkommensparty-Termin bestätigen", who: "Hussam", due: "5.11., 14 Uhr?", pillClass: "info", pillLabel: "zu bestätigen" },
    { title: "Antrag Tanzangebot (Mince) bei Bedarf stellen", who: "Hussam", due: "—", pillClass: "info", pillLabel: "bei Bedarf" },
    { title: "Rückmeldung an Maria Smolko (Beamer + 2. WWK-Termin)", who: "Hussam", due: "—", pillClass: "bad", pillLabel: "offen" },
    { title: "BIA Akademie – Kontakt hergestellt", who: "Herr Hertel", due: "—", pillClass: "ok", pillLabel: "erledigt" },
  ];

  const appointments = [
    { date: "2026-12-08", time: "10:30", title: "Termin mit Lina (SPIK) — Winterfest", place: "Online", pillClass: "info", pillLabel: "bestätigt" },
    { date: "2026-12-09", time: "10:00–15:00", title: "BFE Jour Fixe (berlinweit)", place: "Stadtwerkstatt", pillClass: "info", pillLabel: "bestätigt" },
    { date: "2026-12-10", time: "12:15", title: "Erste Teamsitzung", place: "Gemeinschaftsraum", pillClass: "ok", pillLabel: "bestätigt" },
    { date: "2026-12-10", time: "13:00", title: "Kennenlerntermin BENN Hohenschönhausen Nord", place: "vor Ort bei BENN", pillClass: "ok", pillLabel: "bestätigt" },
    { date: "2026-12-15", time: "10:00", title: "Chance — Deutschkurs", place: "Online", pillClass: "ok", pillLabel: "bestätigt" },
    { date: "2026-12-15", time: "15:00–18:00 (bis 17.12.)", title: "Wegweiserkurs (Arabisch)", place: "Lernraum", pillClass: "warn", pillLabel: "Beamer offen" },
    { date: "2026-12-18", time: "", title: "Beamer-Rückgabe + Winterfest (Karaoke)", place: "—", pillClass: "warn", pillLabel: "geplant" },
    { date: "2026-10-28", time: "", title: "Kreativworkshop: Laternen basteln & Siebdruck", place: "mit OlamAid (Iryna)", pillClass: "ok", pillLabel: "durchgeführt" },
  ];

  const reports = [
    { author: "Nina", date: "27.11.", text: "Mit Johannesstift (Maria Smolko) Termin für Wegweiserkurs auf Arabisch abgestimmt: 15.–17.12., 15 Uhr.", pillClass: "ok", pillLabel: "Bericht" },
    { author: "Nina", date: "24.11.", text: "Wegweiser/Johannesstift bei Akquise im Frauencafé und bei Sprechstunden eingebunden; Kollegin aus Hagenower Ring begleitet.", pillClass: "ok", pillLabel: "Bericht" },
    { author: "Nina", date: "Vorschlag", text: "Mobiles Spielangebot (blu:boks / Juki Mobil) für Februar vorschlagen — Dezember-Termin war wegen Schließtagen nicht möglich.", pillClass: "info", pillLabel: "Vorschlag" },
  ];

  const pipeline = [
    { name: "Kunstclub Kinder", partner: "Nina + Ehrenamtliche", pillClass: "info", pillLabel: "In Planung" },
    { name: "Wegweiserkurse", partner: "Johannesstift Diakonie", pillClass: "info", pillLabel: "In Planung" },
    { name: "Kinderkurs", partner: "War Child", pillClass: "warn", pillLabel: "Antrag gestellt" },
    { name: "Tanzangebot", partner: "Mince", pillClass: "info", pillLabel: "bei Bedarf möglich" },
    { name: "Frauen-Sprachcafé", partner: "VAV, Frauenprojekt für Sie", pillClass: "warn", pillLabel: "Antrag gestellt" },
    { name: "Tandem-Projekt", partner: "Deutsch Connect", pillClass: "info", pillLabel: "Termin Anfang Dez. geplant" },
    { name: "Frauencafé / Psychologie", partner: "Irina", pillClass: "info", pillLabel: "In Planung" },
    { name: "Musikraum", partner: "Kollege von Askanierring", pillClass: "info", pillLabel: "Kennenlerngespräch geplant" },
    { name: "BIA Akademie", partner: "Herr Hertel", pillClass: "ok", pillLabel: "erledigt" },
    { name: "Deutschkurs", partner: "Chance 60+", pillClass: "info", pillLabel: "In Planung" },
    { name: "Nahkurs", partner: "—", pillClass: "bad", pillLabel: "Ehrenamtliche/r gesucht" },
    { name: "Frauenworkshop", partner: "Space to Grow", pillClass: "info", pillLabel: "In Planung" },
    { name: "Willkommensparty", partner: "—", pillClass: "warn", pillLabel: "5.11.2026, 14 Uhr?" },
    { name: "NGO-Workshop Menschenhandel", partner: "—", pillClass: "info", pillLabel: "In Planung" },
    { name: "Winterprogramm für Kinder", partner: "Firuz & Nina", pillClass: "warn", pillLabel: "In Planung — wichtig!" },
    { name: "Computerkurs / Fortbildung für Frauen", partner: "Angela Nitsche", pillClass: "info", pillLabel: "In Planung" },
    { name: "Space2Grow", partner: "Nina / Firuz / Irina", pillClass: "info", pillLabel: "Akquise" },
    { name: "Kreativworkshop (Laternen & Siebdruck)", partner: "OlamAid (Iryna)", pillClass: "ok", pillLabel: "erledigt (28.10.)" },
  ];

  const contacts = [
    { org: "BfE / Landesfreiwilligenagentur Berlin", person: "Irene Molina", topic: "Berlinweite Koordination" },
    { org: "Johannesstift Diakonie Proclusio", person: "Maria Smolko", topic: "Wegweiserkurs (WWK)" },
    { org: "Frauenprojekt (VAV Lichtenberg)", person: "—", topic: "Frauencafé / Frauen-Sprachcafé" },
    { org: "SozDia / BENN Hohenschönhausen Nord", person: "Joana Dallwitz", topic: "Gemeinwesenarbeit" },
    { org: "Schenk doch mal ein Lächeln e.V.", person: "Antonia Gammelin", topic: "Wunschbaum-Geschenke" },
    { org: "blu:boks gGmbH MOBIL", person: "Leonie Reuther", topic: "Mobiles Kinder-Workshopangebot" },
    { org: "Chance", person: "—", topic: "Deutschkurs / Chance 60+" },
    { org: "War Child", person: "—", topic: "Kinderkurs" },
    { org: "Mince", person: "—", topic: "Tanzangebot" },
    { org: "Deutsch Connect", person: "—", topic: "Tandem-Projekt" },
    { org: "Askanierring", person: "Kollege (Name folgt)", topic: "Musikraum" },
    { org: "BIA Akademie", person: "Herr Hertel", topic: "abgeschlossen" },
    { org: "Space to Grow", person: "—", topic: "Frauenworkshop" },
    { org: "Angela Nitsche", person: "—", topic: "Computerkurs / Fortbildung Frauen" },
    { org: "OlamAid", person: "Iryna", topic: "Kreativworkshops / Veranstaltungen" },
    { org: "Irina", person: "—", topic: "Frauencafé / Psychologie" },
  ];

  const rooms = [
    { building: "B", code: "B.00.03", room: "Lernraum / „Der blaue Laden“", usedFor: "Wegweiserkurs (15.–17.12.) · Malgruppe für Kinder, Mi 15–16" },
    { building: "", code: "", room: "Gemeinschaftsraum", usedFor: "Teamsitzung, 10.12." },
    { building: "F", code: "F.00.03", room: "Frauencafé", usedFor: "Frauencafé Do 16–18 · Frauengruppe Ukr./Russ. Fr 11–13" },
    { building: "D", code: "", room: "Kinderbetreuung / Kinderklub (Haus D)", usedFor: "Kinderklub, Mo 14–17" },
    { building: "E", code: "E.00.04", room: "Kleiderkammer", usedFor: "Kleiderkammer, Di 12–14" },
    { building: "F", code: "F.00.04", room: "Lager Kleiderkammer / Hebammensprechstunde", usedFor: "Hebammensprechstunde, 14-tägig Do 10–12" },
    { building: "", code: "", room: "Büro", usedFor: "Tanz-/Theaterangebot, Do 18–19:30" },
    { building: "", code: "", room: "Meeting-Raum", usedFor: "Resilienzmodell, Mo 9–12 & Do 10–13 · Spielmobil Do 15–18" },
  ];

  for (const e of weekEvents) await add("weekEvents", e);
  for (const t of tasks) await add("tasks", t);
  for (const a of appointments) await add("appointments", a);
  for (const r of reports) await add("reports", r);
  for (const p of pipeline) await add("pipeline", p);
  for (const c of contacts) await add("contacts", c);
  for (const rm of rooms) await add("rooms", rm);

  console.log("✔ Fertig! Alle Startdaten wurden hinzugefügt. Seite neu laden.");
})();
