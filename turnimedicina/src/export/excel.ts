import ExcelJS from "exceljs";
import type { Medico, TurniMese, Turno } from "../engine/types";
import { MESI, dowOf, isFestivo } from "../engine/date";
import { isMatt, isPom, isNot, isEscl, isAmbT, etichettaTurno } from "../engine/turni";
import { getRegole } from "../engine/regole";
import { LOGO_PNG_BASE64 } from "./logo";

// ─── EXPORT EXCEL ─────────────────────────────────────────────────────────────
// Migrato da xlsx-js-style a ExcelJS (v0.3.2): xlsx-js-style non supporta
// l'inserimento di immagini, quindi il logo dell'intestazione non era
// riproducibile. ExcelJS inoltre scrive bordi affidabili su tutte le celle e
// permette di impostare il layout di stampa (orizzontale, adatta a 1 pagina),
// che prima mancava del tutto: era la causa della stampa spezzata/senza bordi.
//
// Layout identico al modello dell'ospedale: banner "Scuola Medica Salernitana"
// sulla fascia alta, intestazione testuale, griglia completamente bordata,
// colonne festivi/domeniche in arancione.

const ORANGE = "FFFFC000";
const THIN: Partial<ExcelJS.Border> = { style: "thin", color: { argb: "FF000000" } };
const BORD: Partial<ExcelJS.Borders> = { top: THIN, bottom: THIN, left: THIN, right: THIN };
const DL_IT = ["L", "M", "M", "G", "V", "S", "D"];

// Costruisce il workbook (separato dal download per poterlo testare in Node).
// v0.3.72: con `primoGennaio` (i turni del mese di gennaio) il foglio di dicembre
// ha una colonna in più dopo il 31: il 1° gennaio, festivo.
// v0.3.79: con `consuntivo` lo stesso foglio porta la scritta CONSUNTIVO in alto
// a destra (riga della sigla del reparto): sono i turni effettivamente svolti.
export function costruisciWorkbook(anno: number, mese: number, nd: number, medici: Medico[], turni: TurniMese, primoGennaio?: TurniMese, consuntivo = false): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  const extra = mese === 11 && !!primoGennaio;
  const nc = nd + (extra ? 1 : 0);                                // colonne-giorno
  /** Giorno della colonna g (1..nc): data e turni (l'ultima, con extra, è il 1° gennaio). */
  const col = (g: number) => g <= nd ? { a: anno, m: mese, d: g, T: turni } : { a: anno + 1, m: 0, d: 1, T: primoGennaio || {} };
  const ws = wb.addWorksheet("Foglio1", {
    pageSetup: {
      paperSize: 9,                 // A4
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      margins: { left: 0.2, right: 0.2, top: 0.4, bottom: 0.4, header: 0.3, footer: 0.3 },
    },
  });

  // ---------- righe (1-based in ExcelJS) ----------
  // r1: fascia banner (a tutta larghezza tabella) · r2-r4: intestazione testuale
  // centrata · r5: margine · r6: MEDICINA · r7: anno + numeri · r8: mese + lettere
  // · r9+: medici
  // v0.3.18: banner riportato IN CIMA, largo quanto la tabella del mese (ancoraggio
  // a due celle, più sotto), con i tre righi di testo CENTRATI sotto. Nessuna
  // sovrapposizione: il banner è confinato a r1, i testi vivono da r2 in giù.
  // Intestazione, sigla e logo dalla SCHEDA REPARTO (v0.3.44).
  const rep = getRegole().reparto;
  const hdr = rep.righeExcel.slice(0, 3);
  hdr.forEach((t, i) => {
    const r = 2 + i;
    ws.mergeCells(r, 1, r, nc + 1);               // centra su tutta la larghezza
    const cell = ws.getCell(r, 1);
    cell.value = t;
    cell.font = { name: "Arial", size: 12 };
    cell.alignment = { horizontal: "center", vertical: "middle" };
  });
  const med = ws.getCell(6, 1);
  med.value = rep.siglaExcel;
  med.font = { name: "Arial", size: 12, bold: true };
  if (consuntivo) {
    ws.mergeCells(6, nc - 5, 6, nc + 1);          // ultime 7 colonne: allineata al bordo destro
    const cons = ws.getCell(6, nc - 5);
    cons.value = "CONSUNTIVO";
    cons.font = { name: "Arial", size: 12, bold: true };
    cons.alignment = { horizontal: "right" };       // in basso, come la sigla
  }

  const R_NUM = 7, R_DOW = 8, FIRST_MED = 9;
  ws.getCell(R_NUM, 1).value = anno;
  ws.getCell(R_DOW, 1).value = MESI[mese].toLowerCase();
  for (let g = 1; g <= nc; g++) {
    const c = col(g);
    ws.getCell(R_NUM, 1 + g).value = g <= nd ? g : "1 gen";
    ws.getCell(R_DOW, 1 + g).value = DL_IT[dowOf(c.a, c.m, c.d)];
  }
  medici.forEach((m, i) => {
    const r = FIRST_MED + i;
    ws.getCell(r, 1).value = m.nome + (m.codice ? "  " + m.codice : "");
    for (let g = 1; g <= nc; g++) {
      const cg = col(g);
      // Turni associati (es. mattina + pomeriggio): vanno scritti in ordine
      // temporale — prima il turno del mattino, poi quello del pomeriggio, poi
      // la notte — e concatenati senza "+" (es. "MP", non "M+P" né "PM").
      const ts = (cg.T[m.id]?.[cg.d]?.t || [])
        .filter(s => !isEscl(s.tipo))                 // X e Xm/Xp/Xn non si stampano
        .sort((a, b) => rankTurno(a.tipo) - rankTurno(b.tipo));
      if (ts.length > 0) {
        const cell = ws.getCell(r, 1 + g);
        // v0.3.12: i turni sottolineati (sott) vanno resi con l'underline anche
        // nel file Excel, come nel modello dell'ospedale. Una cella può
        // mescolare turni normali e sottolineati (es. M reale + 2 sottolineato),
        // quindi si usa il rich text di ExcelJS: un "run" per turno, con
        // underline solo sui run sott. I font per-run prevalgono sullo stile di
        // cella impostato dal loop degli stili più sotto, che resta invariato.
        // A/Ap: la sigla dell'ambulatorio (v0.3.36), es. "DIA" / "DIAp".
        const amb = getRegole().ambulatori ?? [];
        const lbl = (s: Turno) => etichettaTurno(s, amb);
        // Con un ambulatorio nella cella i turni si separano con uno spazio:
        // attaccati, "A"+"P" darebbe "AP", indistinguibile dalla "Ap"
        // (ambulatorio di pomeriggio), e "CAR"+"P" = "CARP" ≈ "CARp".
        // Senza ambulatori resta il formato dell'ospedale ("MP").
        const sep = ts.length > 1 && ts.some(s => isAmbT(s.tipo)) ? " " : "";
        const testo = ts.map(lbl).join(sep);
        const sz = corpoTurni(testo);
        if (ts.some(s => s.sott)) {
          cell.value = {
            richText: ts.map((s, i) => ({
              text: (i > 0 ? sep : "") + lbl(s),
              font: { name: "Calibri", size: sz, bold: true, ...(s.sott ? { underline: true } : {}) },
            })),
          };
        } else {
          cell.value = testo;
        }
      }
    }
  });
  const lastRow = FIRST_MED + medici.length - 1;

  // ---------- stili griglia: bordo su OGNI cella, font, fondo festivi ----------
  for (let r = R_NUM; r <= lastRow; r++) {
    const isDow = r === R_DOW, isMed = r >= FIRST_MED;
    for (let c = 1; c <= nc + 1; c++) {
      const cell = ws.getCell(r, c);
      cell.border = BORD;
      cell.font = (c === 1 || r === R_NUM || isDow)
        ? { name: "Arial", size: 12, bold: isDow }
        : { name: "Calibri", size: corpoCella(cell), bold: true };
      cell.alignment = { horizontal: (c === 1 && isMed) ? "left" : "center", vertical: "middle" };
      if (c >= 2 && (() => { const cg = col(c - 1); return isFestivo(cg.a, cg.m, cg.d); })())
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ORANGE } };
    }
  }

  // ---------- dimensioni ----------
  ws.getColumn(1).width = 26;
  for (let c = 2; c <= nc + 1; c++) ws.getColumn(c).width = 6.3;
  if (extra) ws.getColumn(nc + 1).width = 7.5;      // «1 gen»
  ws.getRow(1).height = 42;                       // fascia banner in cima (~56 px)
  ws.getRow(5).height = 8;                        // margine fra testo e MEDICINA
  for (let r = R_NUM - 1; r <= lastRow; r++) ws.getRow(r).height = 23;

  // ---------- logo (fascia r1, in cima, a tutta larghezza tabella) ----------
  // v0.3.18: ancoraggio a DUE celle tramite range "A1:<ultima-colonna>1". Copre
  // da A1 (bordo sinistro tabella, cima di r1) fino allo spigolo destro-basso
  // dell'ultima colonna-giorno in r1. Così il banner combacia SEMPRE con la
  // larghezza della tabella, qualunque sia il numero di giorni del mese, e resta
  // basso quanto prima (r1 è alta ~56 px: stesso "schiacciamento" dell'export
  // precedente). Nota: la forma stringa evita la firma tl/br che i tipi di
  // ExcelJS pretendono come Anchor completo (native*), che non compilerebbe.
  // Logo: predefinito (assente), nessuno (""), o caricato (data URL PNG/JPEG).
  if (rep.logo !== "") {
    const m = rep.logo ? /^data:image\/(png|jpeg);base64,(.*)$/.exec(rep.logo) : null;
    const imgId = m
      ? wb.addImage({ base64: m[2], extension: m[1] as "png" | "jpeg" })
      : wb.addImage({ base64: LOGO_PNG_BASE64, extension: "png" });
    ws.addImage(imgId, `A1:${colLetter(nc + 1)}1`);
  } else ws.getRow(1).height = 8;

  // ---------- area di stampa ----------
  const lastColL = colLetter(nc + 1);
  ws.pageSetup.printArea = `A1:${lastColL}${lastRow}`;

  return wb;
}

// v0.3.12: i codici lunghi (ANA, 104, per11, o più turni concatenati come MPN)
// a corpo 12 escono dalla cella da 6.3: da 3 caratteri in su si scende a 10.
// I codici corti (M, P, N, MP…) restano a 12.
function corpoTurni(testo: string): number {
  return testo.length >= 3 ? 10 : 12;
}

// Ricava il testo di una cella già scritta (stringa semplice o rich text) per
// calcolarne il corpo nel loop degli stili. Nei rich text il corpo effettivo è
// quello dei run, ma tenere coerente anche lo stile di cella non guasta.
function corpoCella(cell: ExcelJS.Cell): number {
  const v = cell.value as unknown;
  const testo = typeof v === "string" ? v
    : (v && typeof v === "object" && "richText" in (v as object))
      ? (v as ExcelJS.CellRichTextValue).richText.map(r => r.text).join("")
      : "";
  return corpoTurni(testo);
}

// Rango temporale di un turno per l'ordinamento nelle celle: mattina (0),
// pomeriggio (1), notte (2), altri codici (3, ordine stabile in coda).
function rankTurno(t: string): number {
  if (isMatt(t)) return 0;
  if (isPom(t))  return 1;
  if (isNot(t))  return 2;
  return 3;
}

function colLetter(n: number): string {
  let s = "";
  while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

/** Nome del file scaricato: "turni_novembre_2026.xlsx" o "consuntivo_novembre_2026.xlsx". */
export const nomeFileExcel = (anno: number, mese: number, consuntivo = false) =>
  `${consuntivo ? "consuntivo" : "turni"}_${MESI[mese].toLowerCase()}_${anno}.xlsx`;

export async function esportaExcel(anno: number, mese: number, nd: number, medici: Medico[], turni: TurniMese, primoGennaio?: TurniMese, consuntivo = false): Promise<void> {
  const wb = costruisciWorkbook(anno, mese, nd, medici, turni, primoGennaio, consuntivo);
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeFileExcel(anno, mese, consuntivo);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
