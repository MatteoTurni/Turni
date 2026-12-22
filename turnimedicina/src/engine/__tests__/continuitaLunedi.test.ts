import { describe, it, expect, beforeEach } from "vitest";
import type { Medico, TurniMese } from "../types";
import { setRegole, REGOLE_DEFAULT } from "../regole";
import { ENG } from "../state";
import { misuraTabellone } from "../genera";

// ── v0.3.78: continuità mattina→mattina, soprattutto da domenica a lunedì ────
// Febbraio 2026: domenica 1, lunedì 2. Squadra senza ML: ogni passaggio si giudica.
const med = (id: number): Medico => ({ id, nome: `X. M${id}`, codice: String(id), stato: "MR", obiettivo: 25, ambulatorio: false });
const M = [1, 2, 3].map(med);
const tab = (celle: [number, number, string][]): TurniMese => {
  const T: TurniMese = {};
  for (const [id, g, tipo] of celle) ((T[id] ||= {})[g] ||= { t: [] }).t.push({ tipo, sott: false, man: false });
  return T;
};
const mis = (T: TurniMese) => misuraTabellone(2026, 1, 28, M, T);

beforeEach(() => { setRegole(JSON.parse(JSON.stringify(REGOLE_DEFAULT))); ENG.PREV = null; ENG.STORICO_EQ = null; ENG.STORICO_FEST = null; });

describe("continuità domenica→lunedì", () => {
  const stesso  = tab([[1, 1, "M"], [1, 2, "M"], [2, 1, "P"], [2, 2, "P"]]);
  const daPom   = tab([[1, 1, "M"], [2, 2, "M"], [2, 1, "P"], [1, 2, "P"]]);
  const estraneo = tab([[1, 1, "M"], [3, 2, "M"], [2, 1, "P"], [2, 2, "P"]]);

  it("il pomeriggio di domenica non vale come continuità per la mattina di lunedì", () => {
    expect(mis(stesso).contPen).toBe(0);
    expect(mis(daPom).contPen).toBe(1);
    expect(mis(estraneo).contPen).toBe(1);
  });

  it("a parità di tutto il resto vince il tabellone con mattina→mattina", () => {
    const a = mis(stesso), b = mis(daPom);
    expect(a.s).toBe(b.s);
    expect(a.wkScarto).toBe(b.wkScarto);
    expect(a.soft).toBeLessThan(b.soft);
  });

  it("con i blocchi di mattine spenti la continuità non conta", () => {
    setRegole({ ...JSON.parse(JSON.stringify(REGOLE_DEFAULT)), blocchiMattina: 0 });
    expect(mis(daPom).contPen).toBe(0);
  });
});
