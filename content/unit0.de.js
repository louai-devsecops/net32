/* ============================================================
   Einheit 0 — Rechenwerkzeuge (Bit / Binär / AND)
   Deutsche Übersetzung · gleiche Schema, IDs, Antworten und
   Options-Reihenfolge wie content/unit0.js
   ============================================================ */
window.CURRICULUM_DE = window.CURRICULUM_DE || [];
window.CURRICULUM_DE.push({
  unit: 0,
  title: "Rechenwerkzeuge",
  subtitle: "Bit · Binär · Zweierpotenzen · AND",
  hours: 4,
  lessons: [
    {
      id: "0.1",
      title: "Bit · Byte · Octet",
      minutes: 12,
      goal: "Du verstehst die Maßeinheiten, auf denen alles in IPv4 aufbaut.",
      theory: [
        "**Bit** = kleinste Informationseinheit, nur 0 oder 1. Alles in Netzwerken lässt sich auf Bits zurückführen.",
        "**Byte** = 8 Bit. Computer speichern und messen in Bytes.",
        "**Octet** = 8 Bit – Begriff, der in IPv4 statt Byte verwendet wird, weil eine Adresse in 4 Octets aufgeteilt ist.",
        "**IPv4 = 32 Bit = 4 Octets**, und jedes Octet reicht von 0 bis 255.",
        "**Kbit = 1000 Bit**, **Mbit = 1.000.000 Bit**. Netzwerkgeschwindigkeiten werden in Bit/s (Mbps) gemessen, nicht in Byte.",
        "⚠️ Häufiger Fehler: 100 Mbps entsprechen 12,5 MB/s (durch 8 teilen)."
      ],
      example: {
        given: "Du hast eine 200-Mbps-Verbindung. Wie viele Megabyte pro Sekunde lädst du herunter?",
        steps: [
          "200 Mbps = 200 Megabit pro Sekunde",
          "1 Byte = 8 Bit",
          "200 ÷ 8 = 25",
          "Ergebnis: ca. 25 MB/s (theoretisch)"
        ],
        answer: "25 MB/s"
      },
      drills: [
        { type: "mcq", q: "Wie viele Bits hat ein Octet?", options: ["4", "8", "16", "32"], answer: 1, explain: "Ein Octet = 8 Bit, und IPv4 hat 4 Octets = 32 Bit." },
        { type: "mcq", q: "Wie viele Bytes sind 64 Bit?", options: ["4", "8", "6", "16"], answer: 1, explain: "64 ÷ 8 = 8 Byte." },
        { type: "input", q: "80 Mbps = wie viele MB/s? (nur Zahl)", answer: "10", accept: ["10"], explain: "80 ÷ 8 = 10 Megabyte pro Sekunde." },
        { type: "mcq", q: "Warum verwendet man in IPv4 den Begriff Octet statt Byte?", options: ["Weil es größer ist", "Weil die Adresse in Gruppen von 8 Bit aufgeteilt ist", "Weil es älter ist", "Nur ein Sprachunterschied ohne Bedeutung"], answer: 1, explain: "Der Begriff zeigt, dass die Adresse aus Gruppen von 8 Bit aufgebaut ist." }
      ]
    },
    {
      id: "0.2",
      title: "Umwandlung: Dezimal → Binär",
      minutes: 15,
      goal: "Du wandelst jedes Octet (0–255) schnell und ohne Rechner in 8 Bit um.",
      theory: [
        "Jedes Octet = 8 Stellen, jede Stelle hat einen **Stellenwert** (place value):",
        "**128 · 64 · 32 · 16 · 8 · 4 · 2 · 1**",
        "**Subtraktionsmethode:** Nimm die Zahl und beginne bei 128: Ist die Zahl ≥ Stellenwert → schreibe 1 und subtrahiere; sonst → schreibe 0 und gehe weiter.",
        "**Divisionsmethode:** Teile durch 2 und notiere den Rest, dann lies die Reste **von unten nach oben**.",
        "Das Ergebnis hat immer 8 Stellen – fehlende Stellen links mit Nullen auffüllen.",
        "⚠️ Häufiger Fehler: führende Nullen vergessen (192 = 11000000 und nicht 11)."
      ],
      example: {
        given: "Wandle 192 in Binär um.",
        steps: [
          "192 ≥ 128 → 1, Rest 64",
          "64 ≥ 64 → 1, Rest 0",
          "Rest 0 → alle weiteren Stellen sind 0",
          "Ergebnis: 11000000"
        ],
        answer: "192 = 11000000"
      },
      drills: [
        { type: "input", q: "Wandle 255 in Binär um (8 Bit)", answer: "11111111", accept: ["11111111"], explain: "Alle Stellen = 1 → 128+64+32+16+8+4+2+1 = 255." },
        { type: "input", q: "Wandle 128 in Binär um", answer: "10000000", accept: ["10000000"], explain: "Nur 128 = erste Stelle 1, der Rest Nullen." },
        { type: "input", q: "Wandle 10 in Binär um (8 Bit)", answer: "00001010", accept: ["00001010", "1010"], explain: "8 + 2 = 10 → Stellen 8 und 2 sind 1." },
        { type: "input", q: "Wandle 172 in Binär um", answer: "10101100", accept: ["10101100"], explain: "128+32+8+4 = 172 → 10101100." },
        { type: "mcq", q: "Wie viele Stellen muss das Ergebnis bei der Umwandlung eines Octets haben?", options: ["Je nach Zahl", "Immer 8", "4", "32"], answer: 1, explain: "Ein Octet hat immer 8 Bit, auch bei kleinen Zahlen." }
      ]
    },
    {
      id: "0.3",
      title: "Umwandlung: Binär → Dezimal",
      minutes: 12,
      goal: "Du liest 8 Bit ab und rechnest sie in Sekunden in eine Dezimalzahl um.",
      theory: [
        "Schreibe die Stellenwerte über die Stellen: **128 64 32 16 8 4 2 1**",
        "Addiere nur die Stellenwerte, bei denen eine **1** steht.",
        "Kurzes Beispiel: `11000000` = 128 + 64 = 192.",
        "Beispiel: `11111111` = 255 (größtmöglicher Wert).",
        "Beispiel: `00000001` = 1 (kleinster Wert).",
        "💡 Übe, bis du die häufigen Muster kennst: 255, 254, 252, 248, 240, 224, 192, 128 – das sind alles Subnetzmasken!"
      ],
      example: {
        given: "Wandle 10101100 in Dezimal um.",
        steps: [
          "128(1) + 64(0) + 32(1) + 16(0) + 8(1) + 4(1) + 2(0) + 1(0)",
          "128 + 32 + 8 + 4 = 172",
          "Ergebnis: 172"
        ],
        answer: "172"
      },
      drills: [
        { type: "input", q: "Wandle 11000000 in Dezimal um", answer: "192", accept: ["192"], explain: "128 + 64 = 192." },
        { type: "input", q: "Wandle 11111111 in Dezimal um", answer: "255", accept: ["255"], explain: "Alle Stellen = 1 → 255." },
        { type: "input", q: "Wandle 11111000 in Dezimal um", answer: "248", accept: ["248"], explain: "128+64+32+16+8 = 248." },
        { type: "input", q: "Wandle 00001111 in Dezimal um", answer: "15", accept: ["15"], explain: "8+4+2+1 = 15." },
        { type: "input", q: "Wandle 10101010 in Dezimal um", answer: "170", accept: ["170"], explain: "128+32+8+2 = 170." },
        { type: "mcq", q: "Welcher Dezimalwert entspricht 11110000?", options: ["240", "248", "224", "255"], answer: 0, explain: "128+64+32+16 = 240." }
      ]
    },
    {
      id: "0.4",
      title: "Zweierpotenzen (2⁰ → 2¹²)",
      minutes: 10,
      goal: "Du merkst dir die Zweierpotenzen, denn sie sind die Grundlage für Host- und Netzwerkanzahlen.",
      theory: [
        "**2⁰=1 · 2¹=2 · 2²=4 · 2³=8 · 2⁴=16 · 2⁵=32 · 2⁶=64**",
        "**2⁷=128 · 2⁸=256 · 2⁹=512 · 2¹⁰=1024 · 2¹¹=2048 · 2¹²=4096**",
        "Diese Zahlen erscheinen bei: Anzahl der Netze (2^n), Anzahl der Hosts (2^h) und sogar bei Subnetzmaskengrößen.",
        "Hinweis: 256 = 2⁸ = Anzahl der Octet-Werte (0–255).",
        "💡 Trick: Jede Potenz ist doppelt so groß wie die vorherige. Wenn du 2⁹ vergisst, nimm 2⁸ × 2 = 512.",
        "⚠️ Häufiger Fehler: 2¹⁰ = 1024 und nicht 1000 (deshalb ist 1 KB technisch gesehen 1024 Byte)."
      ],
      example: {
        given: "Wie viel ist 2⁶ und wie nutzt du sie?",
        steps: [
          "2⁶ = 64",
          "Bei 6 Host-Bits → 2⁶ = 64 Adressen im Netz",
          "Minus 2 (Netz + Broadcast) = 62 nutzbare Hosts"
        ],
        answer: "64 Adressen → 62 Hosts"
      },
      drills: [
        { type: "input", q: "2⁵ = ?", answer: "32", accept: ["32"], explain: "2⁵ = 32." },
        { type: "input", q: "2⁹ = ?", answer: "512", accept: ["512"], explain: "2⁸=256, ×2 = 512." },
        { type: "input", q: "2¹² = ?", answer: "4096", accept: ["4096"], explain: "2¹⁰=1024 → 2048 → 4096." },
        { type: "mcq", q: "Welche Zweierpotenz ergibt 256?", options: ["2⁶", "2⁷", "2⁸", "2⁹"], answer: 2, explain: "2⁸ = 256, zugleich die Anzahl der Octet-Werte." },
        { type: "input", q: "Wie viele Adressen hat ein Netz mit 7 Host-Bits?", answer: "128", accept: ["128"], explain: "2⁷ = 128 Adressen (davon 126 nutzbar)." }
      ]
    },
    {
      id: "0.5",
      title: "Logik: AND (UND-Logik)",
      minutes: 15,
      goal: "Du verstehst AND, denn es ist die offizielle Methode, um die Netzwerkadresse zu ermitteln.",
      theory: [
        "**AND** ist eine logische Operation zwischen zwei Bits: Das Ergebnis ist **nur dann 1**, wenn **beide 1** sind. Sonst ist es 0.",
        "Wahrheitstabelle: `1 AND 1 = 1` · `1 AND 0 = 0` · `0 AND 1 = 0` · `0 AND 0 = 0`",
        "Es wird **Bit für Bit** (bitwise) von links nach rechts angewendet, ohne Übertrag und ohne Subtraktion.",
        "**Goldene Regel:** `IP AND Maske = Netzwerkadresse`",
        "Mit der Maske bleibt jedes Bit, das auf 255 (lauter 1) trifft, unverändert; jedes Bit, das auf 0 trifft, wird zu 0.",
        "Deshalb ist die Netzwerkadresse = dieselbe IP mit dem Host-Teil auf 0 gesetzt.",
        "⚠️ AND ist keine Addition: `1 AND 1 = 1`, nicht 2."
      ],
      example: {
        given: "Berechne: 11000000 AND 11100000",
        steps: [
          "1 AND 1 = 1",
          "1 AND 1 = 1",
          "0 AND 1 = 0",
          "0 AND 0 = 0",
          "0 AND 0 = 0",
          "0 AND 0 = 0",
          "0 AND 0 = 0",
          "0 AND 0 = 0",
          "Ergebnis: 11000000"
        ],
        answer: "11000000"
      },
      drills: [
        { type: "input", q: "10101100 AND 11111111 = ? (binär)", answer: "10101100", accept: ["10101100"], explain: "AND mit 255 (lauter 1) ändert nichts." },
        { type: "input", q: "10101100 AND 00000000 = ?", answer: "00000000", accept: ["0", "00000000"], explain: "AND mit 0 setzt alles auf 0." },
        { type: "input", q: "11001010 AND 11110000 = ? (binär)", answer: "11000000", accept: ["11000000"], explain: "Die letzten 4 Bits werden auf 0 gesetzt → 11000000 = 192." },
        { type: "mcq", q: "Wann ist das Ergebnis von AND = 1?", options: ["Wenn eines der Bits 1 ist", "Wenn beide Bits 1 sind", "Wenn beide Bits 0 sind", "Immer"], answer: 1, explain: "AND = 1 nur bei 1 AND 1." },
        { type: "mcq", q: "Wie lautet die Formel für die Netzwerkadresse?", options: ["IP OR Maske", "IP AND Maske", "IP + Maske", "IP XOR Maske"], answer: 1, explain: "Netzwerkadresse = IP AND Maske." }
      ]
    }
  ]
});
