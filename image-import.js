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
    return /(STRENGTH|CONDITIONING|AMRAP|HYBRID|PARTNER|WOD\b|TREINO|BENCHMARK|FOUNDATIONS|SCALED|\bRX\b)/.test(
      upper
    );
  }

  function findGymDateIso(raw) {
    const shortMon =
      raw.match(
        /\b(\d{1,2})\s*(?:de\s+)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\s+(\d{4})\b/i
      ) || raw.match(/\b(\d{1,2})\s+(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\s+(\d{4})\b/i);
    if (shortMon) return isoFromDayShortMonthYear(shortMon[1], shortMon[2], shortMon[3]);
    const en = isoFromEnglishDate(raw);
    if (en) return en;
    const dmy = raw.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})\b/);
    if (dmy) {
      const dd = dmy[1].padStart(2, "0");
      const mm = dmy[2].padStart(2, "0");
      return `${dmy[3]}-${mm}-${dd}`;
    }
    return null;
  }

  function isGymUiNoiseLine(line) {
    const t = String(line || "").trim();
    if (!t) return true;
    if (/^(Rds\+Reps|Qualidade|KG|Rds|Reps)$/i.test(t)) return true;
    if (/^COACH\b/i.test(t)) return true;
    return false;
  }

  function isGymHeaderLine(line) {
    const t = String(line || "").trim();
    return (
      /^(WOD|HYBRID|FBB|HIT|OTHER|RUN|WALK)$/i.test(t) ||
      /^\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2}$/.test(t) ||
      /\b\d{1,2}\s+(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\s+\d{4}\b/i.test(t) ||
      /^TREINO$/i.test(t)
    );
  }

  function gymPasteFromOcr(text) {
    if (!looksLikeGymWod(text)) return null;
    const raw = normalizeOcrText(text);
    const iso = findGymDateIso(raw);
    const timeM = raw.match(/\b(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})\b/);

    let type = "WOD";
    if (/\bHYBRID\b/i.test(raw)) type = "HYBRID";
    else if (/\bFBB\b/i.test(raw)) type = "FBB";
    else if (/\bHIT\b/i.test(raw)) type = "HIT";

    const stopIdx = (() => {
      const m = raw.search(/\b(ALUNOS\s+INSCRITOS|ENROLLED|INSCRITOS)\b/i);
      return m >= 0 ? m : raw.length;
    })();
    const clipped = raw.slice(0, stopIdx);

    const lines = clipped
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => !isGymUiNoiseLine(l));

    let bodyStart = lines.findIndex((l) => /benchmark/i.test(l));
    if (bodyStart < 0) {
      bodyStart = lines.findIndex((l) => /^(RX|SCALED|FOUNDATIONS|ACCESSORY|STRENGTH)\b/i.test(l));
    }
    if (bodyStart < 0) {
      bodyStart = lines.findIndex((l) => !isGymHeaderLine(l) && /AMRAP|Every|Sets|CONDITIONING/i.test(l));
    }
    if (bodyStart < 0) {
      bodyStart = lines.findIndex((l) => !isGymHeaderLine(l) && l.length > 3);
    }
    if (bodyStart < 0) bodyStart = 0;

    let bodyLines = lines.slice(bodyStart).map((l) => (/^accessory$/i.test(l) ? "ACCESSORY" : l));

    const accessoryAt = bodyLines.findIndex((l) => /^ACCESSORY$/i.test(l));
    const conditioningLines =
      accessoryAt >= 0 ? bodyLines.slice(0, accessoryAt) : bodyLines.slice();
    const accessoryLines = accessoryAt >= 0 ? bodyLines.slice(accessoryAt) : [];

    const headerParts = [];
    if (iso) {
      const [yyyy, mm, dd] = iso.split("-");
      headerParts.push(`${dd}/${mm}/${yyyy} - ${type}`);
    } else {
      headerParts.push(type);
    }
    const benchLine = lines.find((l) => /\bbenchmark\b/i.test(l) && l.length >= 6);
    const partnerLine = lines.find(
      (l) => /\bwod\s+partner\b/i.test(l) || (/^\s*partner\b/i.test(l) && l.length >= 8)
    );
    if (benchLine) headerParts.push(benchLine);
    else if (partnerLine) headerParts.push(partnerLine.replace(/^\d{1,2}[-\/]\d{1,2}[-\/]\d{4}\s*/i, "").trim());
    if (timeM) headerParts.push(`${timeM[1]} - ${timeM[2]}`);

    const out = [...headerParts];
    const conditioningText = conditioningLines.join("\n").trim();
    if (conditioningText) {
      out.push("");
      out.push("CONDITIONING");
      out.push(conditioningText);
    }
    const accessoryText = accessoryLines.join("\n").trim();
    if (accessoryText) {
      out.push("");
      out.push(accessoryText);
    }

    return {
      paste: out.join("\n").trim(),
      kind: "gym",
      label: iso ? `Gym WOD · ${iso}` : "Gym / box WOD screenshot",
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