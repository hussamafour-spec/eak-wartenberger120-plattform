// ====================================================================
// Einmaliges Migrations-Skript — NUR EINMAL ausführen (nach dem Redesign).
// Passt die bestehenden Daten an die neuen Felder an:
//  - Termine: von freiem Text "when" zu echten Feldern "date" (+ "time")
//  - Räume: Zuordnung zu einem Gebäude (A–F) für die neue Gruppen-Ansicht
//
// Anleitung:
// 1) Zuerst app.js/style.css/index.html neu deployen (firebase deploy --only hosting).
// 2) Seite öffnen, als Editor einloggen (Hussam/Firuz/Nina).
// 3) F12 → Konsole → dieses Skript komplett einfügen → Enter.
// 4) Am Ende steht "✔ Migration fertig!" — danach Seite neu laden.
// Dieses Skript danach nicht nochmal ausführen (sonst doppelte Einträge)!
// ====================================================================
(async () => {
  const { db, collection, addDoc, updateDoc, deleteDoc, serverTimestamp } = window.__iak;
  const { doc, getDocs } = await import("https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js");

  // ---------- Termine: when (Text) → date + time ----------
  const terminMap = {
    "Di 8.12., 10:30": { date: "2026-12-08", time: "10:30" },
    "Mi 9.12., 10:00–15:00": { date: "2026-12-09", time: "10:00–15:00" },
    "Do 10.12., 12:15": { date: "2026-12-10", time: "12:15" },
    "Do 10.12., 13:00": { date: "2026-12-10", time: "13:00" },
    "Di 15.12., 10:00": { date: "2026-12-15", time: "10:00" },
    "15.–17.12., 15:00–18:00": { date: "2026-12-15", time: "15:00–18:00 (bis 17.12.)" },
    "18.12.": { date: "2026-12-18", time: "" },
    "28.10. (vergangen)": { date: "2026-10-28", time: "" },
  };
  const apptSnap = await getDocs(collection(db, "appointments"));
  for (const d of apptSnap.docs) {
    const data = d.data();
    if (data.date) continue; // schon migriert
    const m = terminMap[data.when];
    if (m) {
      await updateDoc(doc(db, "appointments", d.id), { date: m.date, time: m.time });
      console.log("Termin migriert:", data.title, "→", m.date);
    } else {
      // Unbekanntes Format: auf heute setzen, damit nichts verloren geht — bitte manuell im Kalender korrigieren.
      await updateDoc(doc(db, "appointments", d.id), { date: new Date().toISOString().slice(0, 10), time: data.when || "" });
      console.warn("Termin OHNE bekanntes Datum — bitte manuell prüfen:", data.title, data.when);
    }
  }

  // ---------- Räume: Gebäude-Zuordnung ----------
  const roomMap = {
    "Lernraum (B.00.03)": { building: "B", code: "B.00.03", room: "Lernraum / „Der blaue Laden“" },
    "Frauencafé-Raum (F.00.03)": { building: "F", code: "F.00.03", room: "Frauencafé" },
    "Haus D": { building: "D", code: "", room: "Kinderbetreuung / Kinderklub (Haus D)" },
    "E.0.04": { building: "E", code: "E.00.04", room: "Kleiderkammer" },
    "F.00.04": { building: "F", code: "F.00.04", room: "Lager Kleiderkammer / Hebammensprechstunde" },
  };
  const roomSnap = await getDocs(collection(db, "rooms"));
  for (const d of roomSnap.docs) {
    const data = d.data();
    if (data.building) continue; // schon migriert
    const m = roomMap[data.room];
    if (m) {
      await updateDoc(doc(db, "rooms", d.id), { building: m.building, code: m.code, room: m.room, usedFor: data.usedFor || "" });
      console.log("Raum migriert:", data.room, "→ Gebäude", m.building);
    } else {
      // Kein Gebäude bekannt (z. B. "Gemeinschaftsraum", "Büro", "Meeting-Raum") — bleibt ohne Zuordnung,
      // erscheint im Tab unter "Ohne Gebäude-Zuordnung". Kann später manuell per Bearbeiten-Button ergänzt werden.
      console.warn("Raum ohne Gebäude-Zuordnung (bleibt so):", data.room);
    }
  }

  console.log("✔ Migration fertig! Seite neu laden.");
})();
