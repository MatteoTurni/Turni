import { describe, it, expect, beforeEach } from "vitest";
import type { Medico, TurniMese } from "../types";
import { setRegole, REGOLE_DEFAULT } from "../regole";
import { costruisciWorkbook, nomeFileExcel } from "../../export/excel";

// ── v0.3.79: il foglio Excel a consuntivo ────────────────────────────────────
const medici: Medico[] = [1, 2].map(id => ({ id, nome: `X. M${id}`, codice: String(id), stato: "MR", obiettivo: 25, ambulatorio: false }));
const T: TurniMese = { 1: { 3: { t: [{ tipo: "M", sott: false, man: true }] } }, 2: { 28: { t: [{ tipo: "N", sott: true, man: true }] } } };
const foglio = (nd: number, mese: number, cons?: boolean, gen?: TurniMese) =>
  costruisciWorkbook(2026, mese, nd, medici, T, gen, cons).getWorksheet("Foglio1")!;
/** Tutte le celle del foglio tranne la riga 6 a destra (dove va la scritta). */
const resto = (ws: ReturnType<typeof foglio>) => {
  const out: string[] = [];
  for (let r = 1; r <= 10; r++) for (let c = 1; c <= 33; c++) {
    if (r === 6 && c > 1) continue;
    const x = ws.getCell(r, c);
    out.push(JSON.stringify([r, c, x.value, x.font, x.fill, x.border, x.alignment]));
  }
  return [...out, JSON.stringify(ws.pageSetup.printArea), ws.getRow(6).height, ws.getRow(9).height].join("\n");
};

beforeEach(() => setRegole(JSON.parse(JSON.stringify(REGOLE_DEFAULT))));

describe("Excel a consuntivo", () => {
  it("la scritta sta sulla riga della sigla, a destra, fino all'ultima colonna", () => {
    for (const [nd, mese] of [[28, 1], [30, 10], [31, 9]]) {
      const ws = foglio(nd, mese, true);
      expect(ws.getCell(6, 1).value).toBe("MEDICINA");
      const ultima = ws.getCell(6, nd + 1);
      expect(ultima.master.value).toBe("CONSUNTIVO");
      expect(ultima.master.alignment?.horizontal).toBe("right");
      expect(ws.getCell(6, nd + 2).value).toBeNull();        // non esce dall'area di stampa
    }
  });
  it("con il 1° gennaio arriva fino alla colonna in più", () => {
    expect(foglio(31, 11, true, {}).getCell(6, 33).master.value).toBe("CONSUNTIVO");
  });
  it("il foglio normale non ha la scritta e tutto il resto è uguale", () => {
    const a = foglio(30, 10), b = foglio(30, 10, true);
    for (let c = 2; c <= 32; c++) expect(a.getCell(6, c).value).toBeNull();
    expect(resto(b)).toBe(resto(a));
  });
  it("il nome del file distingue i due fogli", () => {
    expect(nomeFileExcel(2026, 10)).toBe("turni_novembre_2026.xlsx");
    expect(nomeFileExcel(2026, 10, true)).toBe("consuntivo_novembre_2026.xlsx");
  });
});
