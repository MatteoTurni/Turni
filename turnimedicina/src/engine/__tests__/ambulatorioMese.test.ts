import { describe, it, expect, beforeEach, afterEach } from "vitest";
import type { Medico, TurniMese } from "../types";
import { setRegole, REGOLE_DEFAULT, mergeRegole } from "../regole";
import { makeCtx } from "../ctx";
import { faseAmbulatorio, ordineAmb } from "../fasi";
import { dimOf, dowOf, isFestivo } from "../date";
import { ENG, setAmbRotStart } from "../state";
import { calcolaStoricoAmb, setStoricoAmb } from "../storico";

// ── v0.3.76: ambulatorio distribuito su tutto il mese e ruotato con la storia ──
const med = (id:number, amb=true, stato:Medico["stato"]="MR"): Medico =>
  ({ id, nome:`X. M${id}`, codice:String(id), stato, obiettivo:26, ambulatorio:amb });
const squadra = (): Medico[] => [med(1), med(2), med(3), med(4), med(5,false), med(6,false), med(7,false,"ML")];
const cella = (tipo:string, man=true) => ({ t:[{ tipo, sott:false, man }] });
const martedi = (anno:number, mese:number) => { const nd=dimOf(anno,mese), g:number[]=[];
  for(let i=1;i<=nd;i++) if(dowOf(anno,mese,i)===1 && !isFestivo(anno,mese,i)) g.push(i); return g; };
const quanti = (T:TurniMese, id:number) => { let k=0; for(const g in T[id]||{}) for(const s of T[id][g].t) if(s.tipo==="A") k++; return k; };

beforeEach(()=>{ setRegole(mergeRegole(JSON.parse(JSON.stringify(REGOLE_DEFAULT)))); ENG.PREV=null; ENG.STORICO_AMB=null; setAmbRotStart(0); });
afterEach(()=>{ ENG.STORICO_AMB=null; });

describe("tutto il mese insieme", () => {
  // febbraio 2027: martedì 2, 9, 16, 23. Il medico 4 è libero solo il 2: un
  // giorno alla volta, il 2 andava al primo della rotazione e il 4 restava a
  // zero mentre un collega ne faceva 2.
  it("chi è libero solo il primo martedì lo prende: uno a testa, per ogni cursore", () => {
    const [m1, ...altri] = martedi(2027, 1);
    expect(m1).toBe(2);
    for(let rot=0; rot<4; rot++){
      setAmbRotStart(rot);
      const T: TurniMese = { 4: Object.fromEntries(altri.map(g=>[g, cella("L")])) };
      const c = makeCtx(2027, 1, 28, squadra(), T);
      expect(faseAmbulatorio(c)).toBe(true);
      expect([1,2,3,4].map(id=>quanti(c.T,id))).toEqual([1,1,1,1]);
      expect(c.gt(4, m1).some(s=>s.tipo==="A")).toBe(true);
    }
  });
  it("senza vincoli e senza storia il primo martedì resta al cursore", () => {
    const gg = martedi(2027, 1);
    for(let rot=0; rot<4; rot++){
      setAmbRotStart(rot);
      const c = makeCtx(2027, 1, 28, squadra(), {});
      faseAmbulatorio(c);
      expect(c.gt(rot+1, gg[0]).some(s=>s.tipo==="A")).toBe(true);
    }
  });
});

describe("storia dei mesi salvati", () => {
  // marzo 2027: 5 martedì (2, 9, 16, 23, 30) per 4 abilitati.
  const mesePrima = (chi:number[]): TurniMese => {           // febbraio 2027, un A per martedì
    const T: TurniMese = {};
    martedi(2027, 1).forEach((g,i)=>{ (T[chi[i]] ||= {})[g] = cella("A", false); });
    for(const id of [1,2,3,4]) (T[id] ||= {})[5] = cella("M", false);   // tutti in squadra
    return T;
  };
  it("scostamento dalla media; chi era via tutti i martedì non conta", () => {
    const feb = mesePrima([1,1,2,3]);                         // il 4 a zero, l'1 a due
    const h = calcolaStoricoAmb({ "2027-02": feb }, 2027, 2, squadra())!;
    expect(h[1]).toBe(1); expect(h[2]).toBe(0); expect(h[3]).toBe(0); expect(h[4]).toBe(-1);
    // il 4 in licenza tutti i martedì di febbraio: non era disponibile, non recupera
    const via = mesePrima([1,1,2,3]);
    for(const g of martedi(2027,1)) (via[4] ||= {})[g] = cella("L");
    const h2 = calcolaStoricoAmb({ "2027-02": via }, 2027, 2, squadra())!;
    expect(h2[4]).toBe(0);
    expect(h2[1]).toBeCloseTo(2-4/3); expect(h2[2]).toBeCloseTo(1-4/3);
    expect(calcolaStoricoAmb({}, 2027, 2, squadra())).toBeNull();
  });
  it("l'ambulatorio in più del mese va a chi ne ha fatti meno, qualunque sia il cursore", () => {
    const tutti = { "2027-02": mesePrima([1,1,2,3]) };        // il 4 è indietro di 1
    for(let rot=0; rot<4; rot++){
      setAmbRotStart(rot);
      setStoricoAmb(tutti, 2027, 2, squadra());
      const c = makeCtx(2027, 2, 31, squadra(), {});
      expect(faseAmbulatorio(c)).toBe(true);
      expect(quanti(c.T, 4)).toBe(2);
      expect([1,2,3].map(id=>quanti(c.T,id))).toEqual([1,1,1]);
    }
  });
  it("rigenerare lo stesso mese non cambia chi lo riceve", () => {
    const tutti = { "2027-02": mesePrima([1,2,3,3]) };        // indietro il 4, avanti il 3
    const esiti = new Set<string>();
    for(let rot=0; rot<4; rot++){                              // il cursore avanza a ogni generazione
      setAmbRotStart(rot);
      setStoricoAmb(tutti, 2027, 2, squadra());
      const c = makeCtx(2027, 2, 31, squadra(), {});
      faseAmbulatorio(c);
      esiti.add([1,2,3,4].map(id=>quanti(c.T,id)).join(","));
    }
    expect([...esiti]).toEqual(["1,1,1,2"]);
  });
});

describe("riparazioni e MDC: stesso ordine", () => {
  it("prima chi ha meno ambulatori nel mese, poi chi ne ha fatti meno nei mesi scorsi", () => {
    const T: TurniMese = { 1:{ 2:cella("A") }, 2:{ 3:cella("M"), 4:cella("M"), 5:cella("M") } };
    const c = makeCtx(2027, 1, 28, squadra(), T);
    expect(ordineAmb(c, [med(1), med(2), med(3)]).map(m=>m.id)).toEqual([3, 2, 1]);   // 3 e 2 a zero, il 2 più carico
    ENG.STORICO_AMB = { 1:0, 2:-1, 3:1 };
    expect(ordineAmb(c, [med(1), med(2), med(3)]).map(m=>m.id)).toEqual([2, 3, 1]);
  });
});
