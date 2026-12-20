// ─── GENERAZIONE PARALLELA SU WEB WORKER ──────────────────────────────────────
// Orchestratore attorno agli stessi mattoni del percorso sincrono:
//   1. spawna N worker (≈ core disponibili − 1, il main thread resta libero);
//   2. ogni worker esegue cercaMigliorTentativo con un saltSeed diverso →
//      N sequenze di semi DIVERSE, N regioni diverse dello spazio di ricerca;
//   3. il main thread RIVALUTA ogni tabellone ricevuto con misuraTabellone
//      (metro unico e locale: i punteggi dei worker sono solo informativi)
//      e tiene il vincitore;
//   4. sul vincitore esegue UNA SOLA volta rifinituraFinale (LNS, recupero
//      weekend, alternativa di ultima chance) — identica al percorso sincrono.
// Se Worker non è disponibile (o tutti falliscono) si ricade su
// generaMigliorTentativo: il motore resta la stessa identica libreria.
//
// NB su questo modulo: sta FUORI da src/engine/ di proposito — usa API del
// browser (Worker, navigator) e l'engine deve restare puro/testabile in node.
import type { Medico, TurniMese, Risultato } from "./engine/types";
import { generaMigliorTentativo, rifinituraFinale, misuraTabellone, rifinisciCandidati, cmpMis } from "./engine/genera";
import type { MisuraTab } from "./engine/genera";
import { getRegole } from "./engine/regole";
import { ENG } from "./engine/state";
import type { MsgAvvio, MsgRifinisci } from "./genWorker";

export interface ProgressoGen { tentativi:number; s:number; workers:number }

export function generaParallelo(
  anno:number, mese:number, ndim:number, medici:Medico[], ex:TurniMese,
  maxMs=12000, onProgress?:(p:ProgressoGen)=>void,
): Promise<Risultato> {
  // Fallback: ambienti senza Worker (test node, browser antichi).
  if(typeof Worker === "undefined")
    return Promise.resolve(generaMigliorTentativo(anno, mese, ndim, medici, ex, maxMs));

  const nW = Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 1));
  // Budget: la ricerca nei worker riceve quasi tutto il tempo; si riserva una
  // coda per la rifinitura (che sui mesi difficili include l'ultima chance).
  const msRicerca = Math.max(3000, maxMs - 2500);

  return new Promise<Risultato>((resolve) => {
    let bestT: TurniMese | null = null;
    let bestS = Infinity, bestSoft = Infinity, bestWkSc = Infinity;
    // ── RIFINITURA MULTIPLA, UNO PER WORKER (v0.3.32) ────────────────────────
    // La rifinitura (LNS + recupero weekend + equalizzatore + compattazione) è
    // un hill-climb PATH-DEPENDENT: il tabellone GREZZO migliore non produce
    // affatto il tabellone FINALE migliore. Si conserva quindi il best di OGNI
    // worker e si rifiniscono tutti, tenendo il migliore DOPO la rifinitura.
    // Perché uno per worker e non i top-K globali: i top-K globali vengono
    // quasi sempre dallo stesso worker e sono quasi-cloni fra loro — rifinirli
    // non aggiunge nulla (misurato: nessun guadagno). I best dei worker sono
    // invece per costruzione punti di partenza DIVERSI (saltSeed distinti).
    // Costo misurato: da ~200 ms a ~600 ms di rifinitura totale.
    const bestPerW: ({ turni:TurniMese; m:MisuraTab } | null)[] = new Array(nW).fill(null);
    const tentPerW = new Array<number>(nW).fill(0);
    // DIAGNOSI EMPIRICA (v0.3.10): somma dei conteggi "cella scoperta" di tutti
    // i worker. I tentativi totali sono la somma dei tentativi per worker.
    const conteggiTot: Record<string, number> = {};
    const workers: Worker[] = [];
    let chiusi = 0, risolto = false;

    // Rivaluta sul main thread e adotta se migliore (stesso metro GERARCHICO di
    // registra, v0.3.28: duro, poi scarto weekend, poi soft).
    const considera = (turni: TurniMese, w: number) => {
      const m = misuraTabellone(anno, mese, ndim, medici, turni);
      const cur = bestPerW[w];
      if(!cur || cmpMis(m, cur.m)<0) bestPerW[w] = { turni, m };
      if(m.s < bestS || (m.s === bestS && (m.wkScarto < bestWkSc
         || (m.wkScarto === bestWkSc && m.soft < bestSoft)))){
        bestS=m.s; bestSoft=m.soft; bestWkSc=m.wkScarto; bestT=turni;
      }
    };

    const concludi = () => {
      if(risolto) return; risolto = true;
      clearTimeout(guardia);
      for(const w of workers) w.terminate();
      // Nessun best (tutti i worker in errore) → percorso sincrono completo.
      if(!bestT){ resolve(generaMigliorTentativo(anno, mese, ndim, medici, ex, Math.min(4000, maxMs))); return; }
      const cand = bestPerW.filter((c):c is { turni:TurniMese; m:MisuraTab } => c!==null)
                           .sort((a,b)=>cmpMis(a.m,b.m));
      const T0 = bestT;
      const chiudi = (out: Risultato) => {
        out.diagnosi = { tentativi: tentPerW.reduce((a,b)=>a+b,0), conteggi: conteggiTot };
        resolve(out);
      };
      // Rifinitura sul thread principale: solo come RIPIEGO se il worker non
      // parte, va in errore o non risponde (stesso identico calcolo).
      const rifinisciQui = () => {
        const res = rifinituraFinale(anno, mese, ndim, medici, ex, T0, 2000);
        chiudi(rifinisciCandidati(anno, mese, ndim, medici, ex, T0, cand, res, Date.now() + 1800));
      };
      // RIFINITURA IN UN WORKER (v0.3.37): nei mesi difficili dura 4-7 s
      // (riparazione, variante d'ultima chance, diagnosi causale) e sul thread
      // principale congelava la pagina, spinner compreso.
      let wr: Worker;
      try{ wr = new Worker(new URL("./genWorker.ts", import.meta.url), { type: "module" }); }
      catch(_){ rifinisciQui(); return; }
      let fatto = false;
      const ripiego = () => { if(fatto) return; fatto = true; clearTimeout(gr); wr.terminate(); rifinisciQui(); };
      const gr = setTimeout(ripiego, 20000);
      wr.onmessage = (ev: MessageEvent) => {
        const d = ev.data as { tipo:string; risultato?:Risultato };
        if(d.tipo==="rifinito" && d.risultato){
          if(fatto) return; fatto = true; clearTimeout(gr); wr.terminate(); chiudi(d.risultato);
        } else if(d.tipo==="errore") ripiego();
      };
      wr.onerror = () => ripiego();
      const msg: MsgRifinisci = {
        tipo:"rifinisci", anno, mese, ndim, medici, ex,
        regole: getRegole(), prev: ENG.PREV, storico: ENG.STORICO_FEST, storicoEq: ENG.STORICO_EQ, storicoAmb: ENG.STORICO_AMB, ambRot: ENG.AMB_ROT_START,
        bestT: T0, cand,
      };
      wr.postMessage(msg);
    };
    // Guardia: se un worker non risponde (tab in background, throttling) non si
    // aspetta per sempre — si conclude col migliore raccolto fin lì.
    const guardia = setTimeout(concludi, msRicerca + 2500);

    for(let i=0; i<nW; i++){
      let w: Worker;
      try{
        w = new Worker(new URL("./genWorker.ts", import.meta.url), { type: "module" });
      }catch(_){ if(++chiusi>=nW) concludi(); continue; }
      workers.push(w);
      w.onmessage = (ev: MessageEvent) => {
        const d = ev.data as { tipo:string; turni?:TurniMese; tentativi?:number; conteggi?:Record<string,number> };
        if((d.tipo==="best" || d.tipo==="fine") && d.turni) considera(d.turni, i);
        if(d.tipo==="fine" && d.conteggi) for(const k in d.conteggi) conteggiTot[k]=(conteggiTot[k]||0)+d.conteggi[k];
        if(d.tipo==="progresso" || d.tipo==="fine"){
          if(d.tentativi!=null) tentPerW[i]=d.tentativi;
          onProgress?.({ tentativi: tentPerW.reduce((a,b)=>a+b,0), s: bestS===Infinity?-1:bestS, workers: nW });
        }
        if(d.tipo==="fine" || d.tipo==="errore"){ if(++chiusi>=nW) concludi(); }
      };
      w.onerror = () => { if(++chiusi>=nW) concludi(); };
      const payload: MsgAvvio = {
        anno, mese, ndim, medici, ex,
        regole: getRegole(),
        prev: ENG.PREV,
        storico: ENG.STORICO_FEST,
        storicoEq: ENG.STORICO_EQ,
        storicoAmb: ENG.STORICO_AMB,
        ambRot: ENG.AMB_ROT_START,
        // Seme di worker: costante golden-ratio × indice XOR rumore vero —
        // distinto per worker E per generazione.
        saltSeed: ((Math.imul(0x9E3779B9, i+1)>>>0) ^ ((Math.random()*0x100000000)>>>0))>>>0,
        maxMs: msRicerca,
      };
      w.postMessage(payload);
    }
  });
}
