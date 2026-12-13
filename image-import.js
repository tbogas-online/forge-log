(() => {
  const TESSERACT_URL = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";

  const MONTHS_SHORT_PT = {
    jan: "01",
    fev: "02",
    mar: "03",
    abr: "04",
    mai: "05",
    jun: "06",
    jul: "07",
    ago: "08",
    set: "09",
    out: "10",
    nov: "11",
    dez: "12",
  };

  const MONTHS_EN = {
    january: "01",
    february: "02",
    march: "03",
    april: "04",
    may: "05",
    june: "06",
    july: "07",
    august: "08",
    september: "09",
    october: "10",
    november: "11",
    december: "12",
  };

  let tesseractPromise = null;

  function loadTesseract() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (tesseractPromise) return tesseractPromise;
    tesseractPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = TESSERACT_URL;
      script.async = true;
      script.onload = () =>
        window.Tesseract ? resolve(window.Tesseract) : reject(new Error("Tesseract failed to load."));
      script.onerror = () => reject(new Error("Could not load OCR library (offline or blocked CDN)."));
      document.head.appendChild(script);
    });
    return tesseractPromise;
  }

  function normalizeOcrText(text) {
    return String(text || "")
      .replace(/\r/g, "\n")
      .replace(/[|¦]/g, "I")
      .replace(/[“”]/g, '"')
      .replace(/[’‘]/g, "'")
      .replace(/\u00a0/g, " ")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function isoFromDayShortMonthYear(dd, mon, yyyy) {
    const mm = MONTHS_SHORT_PT[String(mon).toLowerCase().slice(0, 3)];
    if (!mm) return null;
    return `${yyyy}-${mm}-${String(dd).padStart(2, "0")}`;
  }

  function isoFromEnglishDate(text) {
    const m = String(text).match(
      /(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{4})/i
    );
    if (!m) return null;
    const mm = MONTHS_EN[m[2].toLowerCase()];
    return `${m[3]}-${mm}-${m[1].padStart(2, "0")}`;
  }

  function looksLikeHuaweiHealth(text) {
    const raw = String(text);
    return (
      /huawei|health|vo2\s*max|training stress|aerobic|anaerobic|heart rate|cadence|stride|elevation gain|ganho de eleva|calories|kcal/i.test(
        raw
      ) &&
      /\d+[,.]?\d*\s*km\b/i.test(raw) &&
      /\d{1,2}:\d{2}:\d{2}/.test(raw)
    );
  }

  function huaweiPasteFromOcr(text) {
    if (!looksLikeHuaweiHealth(text)) return null;
    const raw = normalizeOcrText(text);

    const distanceMatch =
      raw.match(/(?:distance|distância|distancia)[^\d]{0,24}(\d+[,.]\d+)\s*km/i) ||
      raw.match(/(\d+[,.]\d+)\s*km\b/i);
    const durationMatch =
      raw.match(/(?:duration|duração|duracao|tempo)[^\d]{0,20}(\d{1,2}:\d{2}:\d{2})/i) ||
      raw.match(/\b(\d{1,2}:\d{2}:\d{2})\b/);
    if (!distanceMatch || !durationMatch) return null;

    const distanceKm = Number(String(distanceMatch[1]).replace(",", "."));
    const duration = durationMatch[1];
    const dateIso =
      isoFromEnglishDate(raw) ||
      (() => {
        const dm = raw.match(/\b(\d{1,2})\s+(DEZ|NOV|OUT|SET|AGO|JUL|JUN|MAI|ABR|MAR|FEV|JAN)\s+(\d{4})\b/i);
        return dm ? isoFromDayShortMonthYear(dm[1], dm[2], dm[3]) : null;
      })();

    const elevMatch =
      raw.match(/(?:elevation gain|ganho de elevação|ganho de elevacao)[^\d]{0,20}(\d+[,.]?\d*)\s*m/i) ||
      raw.match(/(\d+[,.]?\d*)\s*m\b/i);

    const paceMatch = raw.match(/(?:avg\s*pace|ritmo\s*médio|pace)[^\d]{0,12}(\d+['′]\d{2}["″]?\s*\/\s*km)/i);

    const dateLine = dateIso ? `Run ${dateIso}` : "Run";
    const lines = [
      dateLine,
      "HUAWEI Health screenshot",
      "",
      "Distance",
      `${distanceKm} km`,
      "Time",
      duration,
    ];
    if (paceMatch) lines.push("Pace", paceMatch[1].replace(/['′]/g, ":").replace(/["″]/g, ""));
    if (elevMatch) lines.push("Elevation", `${String(elevMatch[1]).replace(",", ".")} m`);

    return {
      paste: lines.join("\n"),
      kind: "run",
      label: "Huawei Health / run details",
    };
  }

  function looksLikeGymWod(text) {
    const upper = String(text).toUpperCase();
    if (looksLikeHuaweiHealth(text)) return false;
    return /(STRENGTH|CONDITIONING|AMRAP|HYBRID|PARTNER|WOD\b|TREINO)/.test(upper);
  }

  function gymPasteFromOcr(text) {
    if (!looksLikeGymWod(text)) return null;
    const raw = normalizeOcrText(text);

    const dateM = raw.match(/\b(\d{1,2})\s+(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\s+(\d{4})\b/i);
    const dmy = raw.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})\b/);
    const timeM = raw.match(/\b(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})\b/);

    let type = "WOD";
    if (/\bHYBRID\b/i.test(raw)) type = "HYBRID";
    else if (/\bFBB\b/i.test(raw)) type = "FBB";
    else if (/\bHIT\b/i.test(raw)) type = "HIT";

    let header;
    if (dateM) {
      const iso = isoFromDayShortMonthYear(dateM[1], dateM[2], dateM[3]);
      if (iso) {
        const [yyyy, mm, dd] = iso.split("-");
        header = `${dd}/${mm}/${yyyy} - ${type}`;
      }
    }
    if (!header && dmy) {
      header = `${dmy[1]}/${dmy[2]}/${dmy[3]} - ${type}`;
    }
    if (!header) header = type;

    let start = raw.search(/\bTREINO\b/i);
    if (start < 0) start = raw.search(/\bSTRENGTH\b/i);
    if (start < 0) start = raw.search(/\bWOD\b/i);
    let end = raw.search(/\bALUNOS\s+INSCRITOS\b/i);
    if (end < 0) end = raw.search(/\bENROLLED\b/i);

    let body =
      start >= 0
        ? raw.slice(start, end > start ? end : undefined).trim()
        : raw.trim();

    body = body
      .replace(/^TREINO\s*/i, "")
      .replace(/^COACH\s+.+$/gim, "")
      .trim();

    const parts = [header];
    if (timeM) parts.push(`${timeM[1]} - ${timeM[2]}`);
    if (body) parts.push(body);

    return {
      paste: parts.join("\n"),
      kind: "gym",
      label: "Gym / box WOD screenshot",
    };
  }

  function ocrToWorkoutPaste(ocrText) {
    const normalized = normalizeOcrText(ocrText);
    if (!normalized) return { paste: "", kind: "raw", label: "Empty" };

    return (
      huaweiPasteFromOcr(normalized) ||
      gymPasteFromOcr(normalized) || {
        paste: normalized,
        kind: "raw",
        label: "Raw OCR text",
      }
    );
  }

  async function recognizeImage(file, { onProgress } = {}) {
    if (!file || !String(file.type || "").startsWith("image/")) {
      throw new Error("Choose a PNG or JPEG screenshot.");
    }
    const Tesseract = await loadTesseract();
    const result = await Tesseract.recognize(file, "eng+por", {
      logger: (m) => {
        if (typeof onProgress === "function" && m?.status) {
          const pct =
            m.status === "recognizing text" && m.progress != null
              ? Math.round(m.progress * 100)
              : null;
          onProgress(m.status, pct);
        }
      },
    });
    return normalizeOcrText(result?.data?.text || "");
  }

  window.ForgeImageImport = {
    loadTesseract,
    recognizeImage,
    ocrToWorkoutPaste,
    normalizeOcrText,
  };
})();