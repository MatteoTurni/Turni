import type { Medico, Risultato, TurniMese, Turno, AlternativaUC, CellaScoperta, WeekendPerso } from "./types";
import { dowOf, isHol } from "./date";
import { getRegole } from "./regole";
import { cloneT, pulisciT, SPEC, isAmbT, ambIdDi, abilitatoAmb, abilitatoQualche, slotAmbGiorno, isMatt, isPom, isNot } from "./turni";
import { ENG, scaduto, conDeadline, mkRng } from "./state";
import { makeCtx } from "./ctx";
import { faseCritici, faseAmbulatorio, faseWeekend, faseNotti, faseDiurni,
         riequilibraWeekendLiberi, riparaBuchi, tappaBuchi, sistemaMdcAmb, completaML, validazioneGlobale, risolviCluster, ordineAmb, type Blocco } from "./fasi";
import { diagnosiCausale } from "./diagnosiCausale";
import { tipoFestivo, N_TIPI_FEST, EQ_MESI, spostamentiEq } from "./storico";

// ═══════════════════════════════════════════════════════════════════════════
// PULSANTE 1 — GENERA COPERTURA MINIMA
// Ordine fasi: Critici → Ambulatorio → Weekend → Notti → Diurni.
// Ogni fase con retry. Se fallisce: backtracking alla fase precedente con un
// seed diverso. Mai accettata una soluzione incompleta senza segnalarlo.
// ═══════════════════════════════════════════════════════════════════════════
export function generaCoperturaMinima(
  anno:number, mese:number, ndim:number, medici:Medico[], ex:TurniMese,
  wkTargetOverride?:number|Record<number,number>|null, relaxN?:boolean,
  // FEEDBACK FRA TENTATIVI (v0.3.9): il chiamante può passare un Set condiviso
  // che ACCUMULA i giorni con notte scoperta attraverso i restart del
  // multi-tentativo. I run successivi partono già "avvisati" dei colli di
  // bottiglia scoperti dai precedenti (vincolo SOFT in faseWeekend: nessun
  // rischio di sovra-vincolare). Senza parametro: comportamento invariato.
  nottiCriticheAcc?: Set<number>,
): Risultato {
  const T = cloneT(ex);
  const ctx = makeCtx(anno, mese, ndim, medici, T, wkTargetOverride, relaxN);
  let blocco: Blocco = null;

  // La fase Weekend può risultare impossibile da soddisfare alla perfezione:
  // dopo alcuni fallimenti SPECIFICI si passa alla modalità di ripiego
  // (accetta il miglior risultato a copertura valida e prosegue).
  const MAX_FALLIMENTI_WK = 4;
  let fallimentiWk = 0;

  // FEEDBACK NOTTI→WEEKEND: unione dei giorni con notte rimasta scoperta nei
  // tentativi precedenti. Al retry la fase Weekend evita (soft) di riservare
  // quei weekend proprio ai medici eleggibili per quelle notti: la causa
  // tipica del fallimento delle Notti è che i pochi candidati alla notte del
  // sabato/domenica hanno tutti quel weekend prenotato come libero.
  const nottiCritiche = nottiCriticheAcc ?? new Set<number>();

  // ORDINE FASI (v0.3.27): Ambulatorio PRIMA di Critici.
  // La faseAmbulatorio distribuisce le A con una rotazione round-robin fra gli
  // abilitati, pensata per essere equa. Girando DOPO i Critici, però, gli MR
  // abilitati risultavano quasi sempre bloccati sui giorni-ambulatorio (Regola N
  // dalle notti critiche vicine, o già occupati): l'unico costantemente libero
  // era l'MDC, che così incassava ~la metà delle A. Spostando l'ambulatorio in
  // testa, all'assegnazione delle A nessuna notte è ancora piazzata: gli abilitati
  // sono equamente disponibili e la rotazione torna a distribuire 1-a-testa. Le
  // notti dei Critici si dispongono poi attorno alle mattine riservate.
  // Verificato (agosto 2025 e 2026): equità A quasi perfetta (spread ~0), quota
  // MDC ~44%→25%, NESSUN buco in più, e come effetto collaterale l'"ambulatorio
  // mancante" nei mesi di ferie sparisce (2026: 9/10→0/10 run) e l'equità
  // weekend/notti migliora leggermente.
  // ── DEFINIZIONE FASI ──────────────────────────────────────────────────────
  // Nota ordine (v0.3.27): Ambulatorio gira PRIMA di Critici. La faseAmbulatorio
  // distribuisce le A con rotazione round-robin fra gli abilitati; girando dopo
  // i Critici, gli MR abilitati risultavano quasi sempre bloccati sui giorni-A
  // (Regola N dalle notti critiche / già occupati) e l'unico libero era l'MDC,
  // che incassava ~metà delle A. Spostando l'ambulatorio in testa, all'atto
  // dell'assegnazione nessuna notte è piazzata: gli abilitati sono equamente
  // liberi e la rotazione torna equa (quota MDC ~44%→25%). Le notti dei Critici
  // si dispongono poi attorno alle mattine riservate. Verificato su ~17 scenari
  // (mesi/carichi/config amb vari): 0 regressioni sulle regole dure, e come
  // effetto collaterale sparisce l'"ambulatorio mancante" nei mesi difficili.
  const fasiBase = {
    Ambulatorio: { nome:"Ambulatorio", run:(_seed:number)=>faseAmbulatorio(ctx) },
    Critici:     { nome:"Critici",     run:(seed:number)=>faseCritici(ctx,seed) },
    Weekend:     { nome:"Weekend",     run:(seed:number)=>{
        const accettaMigliore = fallimentiWk>=MAX_FALLIMENTI_WK;
        const r=faseWeekend(ctx,seed,accettaMigliore,nottiCritiche);
        blocco=r.blocco;
        if(!r.ok) fallimentiWk++;   // conta i fallimenti della sola fase Weekend
        return r.ok;
      } },
    Notti:       { nome:"Notti",       run:(seed:number)=>{
        const r=faseNotti(ctx,seed,blocco);
        for(const g of r.nottiScoperte) nottiCritiche.add(g);
        return r.ok;
      } },
    Diurni:      { nome:"Diurni",      run:(seed:number)=>faseDiurni(ctx,seed) },
  };
  // ORDINE FASI (v0.3.27): Ambulatorio PRIMA di Critici — vedi nota sotto.
  const fasi = [ fasiBase.Ambulatorio, fasiBase.Critici, fasiBase.Weekend, fasiBase.Notti, fasiBase.Diurni ];

  const snaps: number[] = [];          // mark() per fase (undo-log, non più copie)
  // Semi per NOME fase (non per posizione): così l'ordine delle fasi non altera
  // il seme che ciascuna riceve → generazione più riproducibile e confrontabile.
  const SEED_FASE: Record<string,number> = { Ambulatorio:2000006, Critici:1000003, Weekend:3000009, Notti:4000012, Diurni:5000015 };
  const seeds = fasi.map(f=>SEED_FASE[f.nome] ?? 1000003);
  const MAX_BT = ENG.BT;
  let i=0, backtracks=0;

  // ── BEST-EFFORT ────────────────────────────────────────────────────────────
  // Conserviamo sempre la configurazione col punteggio più alto incontrata
  // (copia PIENA: deve sopravvivere ai rollback dell'undo-log).
  const scoreOf = () => {
    let s=0;
    for(let g=1;g<=ndim;g++){
      let m=0,p=0,n=0;
      for(const med of medici){
        for(const sh of ctx.gt(med.id,g)){
          if(["M","A","1"].includes(sh.tipo)) m++;
          else if(["P","2","Ap"].includes(sh.tipo)) p++;
          else if(["N","3"].includes(sh.tipo)) n++;
        }
      }
      s += Math.min(m,ctx.nmn(g).mn)+Math.min(p,ctx.npn(g).mn)+Math.min(n,1);
    }
    return s;
  };
  let bestSnap = ctx.snapshot(), bestScore = scoreOf();
  const considera = () => { const sc=scoreOf(); if(sc>bestScore){ bestScore=sc; bestSnap=ctx.snapshot(); } };

  while(i<fasi.length){
    if(scaduto()) break;               // DEADLINE: si esce col miglior parziale
    snaps[i] = ctx.mark();
    const ok = fasi[i].run(seeds[i]);
    considera();                       // registra eventuali miglioramenti parziali
    if(ok){ i++; continue; }
    backtracks++;
    if(backtracks>MAX_BT) break;
    if(i===0){ seeds[0]+=backtracks*97; ctx.rollback(snaps[0]); continue; }
    // Annulla la fase e torna DUE fasi indietro (non una sola): un fallimento può
    // derivare da scelte fatte due fasi prima (es. Notti che fallisce per colpa
    // dell'Ambulatorio). I rollback vanno sempre ALL'INDIETRO nel log → validi.
    const iFail = i;
    i = Math.max(0, i - 2);
    ctx.rollback(snaps[i]);
    // Nuovo seme a TUTTE le fasi da rieseguire, non solo a quella di
    // ripartenza. Prima, un fallimento delle Notti riportava all'Ambulatorio
    // (che il seme lo IGNORA) e rieseguiva Weekend e Notti con gli stessi semi
    // di prima: un loop identico che bruciava i backtrack senza esplorare
    // nulla. Ora ogni retry esplora davvero (e il feedback nottiCritiche
    // cambia comunque l'esito della fase Weekend anche a parità di seme).
    for(let k=i;k<=iFail;k++) seeds[k]+=backtracks*97;
  }

  const completato = i>=fasi.length;
  if(!completato){
    // Modalità di ripiego: si parte dal miglior parziale e si esegue una passata
    // in avanti di tutte le fasi (senza backtracking) così che ciascuna riempia
    // il riempibile; poi si ripristina la configurazione complessivamente migliore.
    // DEADLINE: a tempo scaduto la passata extra si salta — si rilascia subito
    // il miglior parziale già trovato.
    ctx.restore(bestSnap);
    if(!scaduto()){
      for(let k=0;k<fasi.length;k++){ try{ fasi[k].run(seeds[k]+777); }catch(_){} considera(); }
      ctx.restore(bestSnap);
    }
  }

  const problemi = validazioneGlobale(ctx);
  return { turni:pulisciT(T), ok:(completato && problemi.length===0), parziale:!completato, problemi };
}

// ═══════════════════════════════════════════════════════════════════════════
// ULTIMA CHANCE — rete di sicurezza per i mesi difficili (es. estate)
// ═══════════════════════════════════════════════════════════════════════════
export function scoreCopertura(anno:number, mese:number, ndim:number, medici:Medico[], turni:TurniMese){
  // Solo lettura: makeCtx non muta T alla creazione e cf/nmn/npn sono pure →
  // niente più copia difensiva (prima: JSON.parse(JSON.stringify)).
  const c = makeCtx(anno, mese, ndim, medici, turni);
  let s=0;
  for(let g=1; g<=ndim; g++)
    s += Math.min(c.cf(g,"M"),c.nmn(g).mn)
       + Math.min(c.cf(g,"P"),c.npn(g).mn)
       + Math.min(c.cf(g,"N"),1);
  return s;
}
// Deficit complessivo di weekend liberi (Σ max(0, target − effettivi)).
// Usato come spareggio: a parità di copertura, il tabellone che ha "pagato"
// meno weekend è preferibile a prescindere dal conteggio grezzo dei problemi.
export function deficitWeekend(anno:number, mese:number, ndim:number, medici:Medico[], turni:TurniMese){
  const c = makeCtx(anno, mese, ndim, medici, turni);
  let d=0;
  for(const m of c.mrMdc) d += Math.max(0, c.wkTargetMed(m.id)-c.cntWkLiberi(m.id));
  return d;
}
export function scegliMigliore(anno:number, mese:number, ndim:number, medici:Medico[], a:Risultato, b:Risultato){
  if(a.ok !== b.ok) return a.ok ? a : b;                         // un "ok" batte un parziale
  const sa=scoreCopertura(anno,mese,ndim,medici,a.turni);
  const sb=scoreCopertura(anno,mese,ndim,medici,b.turni);
  if(sa !== sb) return sa>sb ? a : b;                            // più copertura
  // A PARITÀ DI COPERTURA: prima il deficit weekend, POI i problemi residui.
  // Prima decideva subito problemi.length: un tabellone aggressivo con un
  // avviso in meno batteva quello normale anche avendo speso più weekend
  // senza coprire nulla in più — proprio il confronto che P1 vuole evitare.
  const wa=deficitWeekend(anno,mese,ndim,medici,a.turni);
  const wb=deficitWeekend(anno,mese,ndim,medici,b.turni);
  if(wa !== wb) return wa<wb ? a : b;                            // meno weekend pagati
  return (a.problemi.length<=b.problemi.length) ? a : b;         // meno problemi residui
}

// ─── FASE DI RIEMPIMENTO D'EMERGENZA (solo ultima chance) ───────────────────
// Ultimo tentativo sui buchi RIMASTI dopo tutte le fasi. Ignora il blocco dei
// weekend liberi ma rispetta i vincoli DURI. Ciò che resta scoperto è
// realmente impossibile.
export function riempimentoEmergenza(anno:number, mese:number, ndim:number, medici:Medico[], turni:TurniMese, relaxN?:boolean){
  const c = makeCtx(anno, mese, ndim, medici, turni, null, relaxN);
  const { giorniArr, isWk, cf, nmn, npn, canR, mdcOk, add, haQ, haM, haP,
          cntWkLiberi, mrMdc, ambMancanti, abilitatoAmb, gt, cnt, canAssDist, wkPairs, isLibWk,
          cntWk, wkQuota } = c;
  const cand = (g:number,f:string) => mrMdc.filter(m=>!haQ(m.id,g)&&canR(m,g,f)&&mdcOk(m,g,f));

  // ── COSTO IN WEEKEND LIBERI DI UN'ASSEGNAZIONE (Fix 1+2) ────────────────────
  // L'altro giorno della coppia sabato/domenica cui appartiene g (null se g è un
  // festivo isolato, che non entra nel conteggio dei weekend liberi).
  const partnerWk = (g:number): number|null => {
    for(const [s,d] of wkPairs){ if(s===g) return d; if(d===g) return s; }
    return null;
  };
  // Costo marginale: 1 se assegnare il medico su g "brucia" per la prima volta
  // la sua coppia (entrambi i giorni ancora liberi), 0 se la coppia è già spesa
  // (lavora già g o il partner) oppure g è un festivo isolato.
  const costoWk = (id:number,g:number): number => {
    const p = partnerWk(g);
    if(p===null) return 0;
    return (isLibWk(id,g) && isLibWk(id,p)) ? 1 : 0;
  };
  // Azzererebbe l'economia del medico: paga un weekend ED è il suo ULTIMO libero.
  const azzeraWk = (id:number,g:number): boolean => costoWk(id,g)===1 && cntWkLiberi(id)===1;

  // Ordinamento candidati:
  //  • WEEKEND: prima chi NON paga weekend (coppia già spesa) [Fix 1]; a parità
  //    di costo, chi NON verrebbe portato sopra la propria quota di carico
  //    weekend [v0.3.29, spareggio — vedi risolviCluster]; poi chi NON si
  //    azzera [Fix 2, soft — nessun blocco duro]; poi chi ha più weekend liberi
  //    da spendere; infine il meno carico.
  //  • FERIALI: prima i meno carichi (invariato).
  const sopraQE = (id:number,g:number,f:"M"|"P"|"N") => {
    const p = c.pesoSlot(g,f); if(p<=0) return 0;
    if(c.wkPavimento(id)<=0) return 0;      // solo chi ha carico weekend MANUALE (v0.3.29)
    const Q = wkQuota();
    return Q[id] && cntWk(id)+p > Q[id].hi ? 1 : 0;
  };
  const ordina = (arr:Medico[],g:number,f:"M"|"P"|"N"="M") => arr.slice().sort((a,b)=>
    isWk(g)
      ? ( (sopraQE(a.id,g,f)-sopraQE(b.id,g,f))
          || (costoWk(a.id,g)-costoWk(b.id,g))
          || ((azzeraWk(a.id,g)?1:0)-(azzeraWk(b.id,g)?1:0))
          || (cntWkLiberi(b.id)-cntWkLiberi(a.id))
          || (cnt(a.id)-cnt(b.id)) )
      : (cnt(a.id)-cnt(b.id)));
  for(const g of giorniArr){
    let guard: number;
    // AMBULATORIO (giorno d'ambulatorio feriale) scoperto: assegna un medico d'ambulatorio libero.
    // Uno slot per (ambulatorio, fascia): A (mattina) e/o Ap (pomeriggio),
    // solo fra gli abilitati a quell'ambulatorio.
    for(const sl of ambMancanti(g)){
      const fA = sl.cod==="A" ? "M" : "P";
      const ambPool = ordineAmb(c, mrMdc.filter(m=>abilitatoAmb(m,sl.amb) && !haQ(m.id,g) && canR(m,g,fA)
                                     && !gt(m.id,g).some(s=>s.tipo===sl.cod)));
      if(ambPool.length) add(ambPool[0].id,g,sl.cod,false,sl.amb);
    }
    guard=0; while(cf(g,"N")<1        && guard++<15){ const p=ordina(cand(g,"N"),g,"N"); if(!p.length) break; add(p[0].id,g,"N"); }
    // Sui giorni di WEEKEND, se mancano sia M sia P, prova PRIMA il turno
    // ASSOCIATO (M+P allo stesso medico).
    if(isWk(g)){
      guard=0;
      while(cf(g,"M")<nmn(g).mn && cf(g,"P")<npn(g).mn && guard++<5){
        const p = ordina(cand(g,"M").filter(m=>!haM(m.id,g)&&!haP(m.id,g)&&canR(m,g,"P")&&mdcOk(m,g,"P")&&canAssDist(m.id,g)&&c.canAssSett(m.id,g)),g,"N");
        if(!p.length) break;
        add(p[0].id,g,"M"); add(p[0].id,g,"P");
        if(!haM(p[0].id,g)) break;   // guardie di add() hanno rifiutato: evita loop sterile
      }
    }
    guard=0; while(cf(g,"M")<nmn(g).mn && guard++<15){ const p=ordina(cand(g,"M"),g,"M"); if(!p.length) break; add(p[0].id,g,"M"); }
    guard=0; while(cf(g,"P")<npn(g).mn && guard++<15){ const p=ordina(cand(g,"P"),g,"P"); if(!p.length) break; add(p[0].id,g,"P"); }
    // fallback P: chi ha già la M oggi può fare anche il P (associato),
    // ma solo se non viola la distanza minima tra associati.
    if(cf(g,"P")<npn(g).mn){
      const assoc = mrMdc.filter(m=>haM(m.id,g)&&!haP(m.id,g)&&canR(m,g,"P")&&mdcOk(m,g,"P")&&canAssDist(m.id,g));
      const p=ordina(assoc,g,"P"); if(p.length) add(p[0].id,g,"P");
    }
  }
  return pulisciT(turni);
}

// Ricalcola i problemi residui dopo l'emergenza; marca come IMPOSSIBILE i buchi rimasti.
export function problemiResidui(anno:number, mese:number, ndim:number, medici:Medico[], turni:TurniMese, relaxN?:boolean){
  const c = makeCtx(anno, mese, ndim, medici, turni, null, relaxN);
  const P: string[] = [];
  for(let g=1; g<=ndim; g++){
    if(c.cf(g,"M")<c.nmn(g).mn) P.push(`G${g}: mattine ${c.cf(g,"M")}/${c.nmn(g).mn} (IMPOSSIBILE)`);
    if(c.cf(g,"P")<c.npn(g).mn) P.push(`G${g}: pomeriggi ${c.cf(g,"P")}/${c.npn(g).mn} (IMPOSSIBILE)`);
    if(c.cf(g,"N")<1)           P.push(`G${g}: notte mancante (IMPOSSIBILE)`);
    for(const sl of c.ambMancanti(g))
      P.push(`G${g}: ${c.slotLbl(sl)} mancante`);
  }
  // Stessa rete di sicurezza della validazione globale.
  for(const m of medici){
    for(let g=1; g<=ndim; g++)
      if(c.gt(m.id,g).some(s=>!s.man&&isAmbT(s.tipo)&&!abilitatoAmb(m,ambIdDi(s))))
        P.push(`${m.nome.split(" ").pop()}: ambulatorio G${g} a medico non abilitato`);
  }
  // Anche l'ultima chance deve dichiarare i weekend liberi mancanti (con
  // l'obiettivo ADATTIVO, non quello ridotto usato per generare).
  for(const m of c.mrMdc){
    const w=c.cntWkLiberi(m.id), t=c.wkTargetMed(m.id);
    if(w<t) P.push(`${m.nome.split(" ").pop()}: ${w}/${t} wk liberi`);
  }
  if(!c.checkRegolaN()) P.push("Violazione Regola N / distanza associati");
  return P;
}
// Conta i soli buchi di COPERTURA (mattine/pomeriggi/notti), esclusi gli avvisi non-copertura.
export function buchiCopertura(problemi: string[]){
  return problemi.filter(p=>p.includes("mattine")||p.includes("pomeriggi")||p.includes("notte")).length;
}

export function generaConUltimaChance(anno:number, mese:number, ndim:number, medici:Medico[], ex:TurniMese, maxMs=2000): Risultato {
  // BUDGET DI TEMPO REALE (fix v0.3.28): prima `maxMs` era controllato solo FRA
  // le iterazioni del passo A, e il passo B girava comunque a budget pieno
  // (BT=60, TRIES=20, 200k nodi): su un mese infeasible una singola
  // generaCoperturaMinima durava MINUTI e l'ultima chance sforava di ordini di
  // grandezza (misurato: >4 min su scenari con organico ridotto). Ora il tempo
  // è ripartito (≈60% passo A, il resto al passo B) e viene fatto rispettare
  // DENTRO i loop tramite la deadline del motore (ENG.DEADLINE, best-effort).
  const t0 = Date.now();
  const tFine = t0 + maxMs;
  const tA    = t0 + Math.max(600, maxMs*0.6);   // quota del passo A
  return conDeadline(tFine, () => generaConUltimaChanceImpl(anno, mese, ndim, medici, ex, tA, tFine));
}
function generaConUltimaChanceImpl(anno:number, mese:number, ndim:number, medici:Medico[], ex:TurniMese, tA:number, tFine:number): Risultato {
  // Dopo l'emergenza (che spende weekend liberi di proposito) si tenta di
  // RECUPERARE l'equità: riequilibrio dei weekend con obiettivo ADATTIVO.
  // NB: qui relaxN resta quello della generazione — su un tabellone generato
  // rilassato la validazione stretta interna a validaWeekend fallirebbe SEMPRE
  // e il recupero non potrebbe mai applicarsi. Il rilassamento è uno strumento
  // di GENERAZIONE; il giudizio finale (sotto) è sempre stretto.
  const recuperaWeekend = (turni:TurniMese, relaxN:boolean) => {
    try{
      const c = makeCtx(anno, mese, ndim, medici, turni, null, relaxN);
      if(c.mrMdc.some(m=>c.cntWkLiberi(m.id)<c.wkTargetMed(m.id))) riequilibraWeekendLiberi(c);
    }catch(_){}
  };
  // Buchi rimasti dopo il riempimento greedy → tentativo col backtracking
  // (riparaBuchi): il greedy giorno-per-giorno può fallire dove una
  // riorganizzazione della finestra riesce.
  const riparaResidui = (turni:TurniMese, relaxN:boolean, seed:number) => {
    try{ riparaBuchi(makeCtx(anno, mese, ndim, medici, turni, null, relaxN), seed, ENG.REBAL_NODES); }catch(_){}
  };

  // 1) Generazione normale: tutto immutato (obiettivo adattivo ≈2, regola N STRETTA).
  const rNorm = generaCoperturaMinima(anno, mese, ndim, medici, ex);
  if(rNorm.ok) return rNorm;                                     // mesi facili: finisce qui

  // TARGET GRADUATO: prima il passo A abbassava l'obiettivo weekend a 1 PER
  // TUTTI — drastico, e pagato anche da medici estranei al problema. Qui si
  // identifica il collo di bottiglia dai buchi WEEKEND del run normale: il
  // target scende a 1 solo per i medici disponibili (non assenti con manuali)
  // in quei giorni, cioè quelli tra cui la copertura e i weekend liberi sono
  // davvero in conflitto. Se il collo non è sui weekend (mappa vuota) si
  // ricade sul vecchio comportamento globale.
  const targetGraduato = (() => {
    try{
      const c = makeCtx(anno, mese, ndim, medici, rNorm.turni);
      const map: Record<number,number> = {};
      for(const g of c.giorniArr){
        if(!c.isWk(g)) continue;
        if(!(["M","P","N"] as const).some(f=>c.cf(g,f)<c.needEff(g,f))) continue;
        for(const m of c.mrMdc)
          if(!c.gt(m.id,g).some(s=>s.man && SPEC.includes(s.tipo))) map[m.id]=1;
      }
      return Object.keys(map).length ? map : null;
    }catch(_){ return null; }
  })();

  // 2) ULTIMA CHANCE — passo A: obiettivo ridotto (graduato o globale=1),
  //    regola N ANCORA STRETTA. MULTI-SEME: il primo giro con SALT=0 replica
  //    il vecchio comportamento deterministico (mai peggio di prima), i
  //    successivi esplorano finché resta budget; si tiene il migliore.
  const saltPrec = ENG.SALT;
  let rUlt!: Risultato;
  try{
    for(let k=0; k<8; k++){
      ENG.SALT = k===0 ? 0 : (Math.imul(0x9E3779B9, k)>>>0);
      const rA = generaCoperturaMinima(anno, mese, ndim, medici, ex, targetGraduato ?? 1, false);
      // Fix 3: PRIMA il solver con backtracking (rispetta i blocchi e non spende
      // weekend a casaccio), POI il greedy come scopa sui buchi che restano.
      riparaResidui(rA.turni, false, 5741+k);
      riempimentoEmergenza(anno, mese, ndim, medici, rA.turni, false);
      recuperaWeekend(rA.turni, false);
      rA.problemi = problemiResidui(anno, mese, ndim, medici, rA.turni, false);
      rA.ok = rA.problemi.length===0; rA.parziale = !rA.ok;
      rUlt = (k===0) ? rA : scegliMigliore(anno, mese, ndim, medici, rUlt, rA);
      if(rUlt.ok || buchiCopertura(rUlt.problemi)===0 || Date.now()>=tA) break;
    }
  }finally{ ENG.SALT = saltPrec; }
  let problemi = rUlt.problemi;

  // 3) Passo B (SOLO SE resta un buco di copertura reale): si rilassa la Regola N
  //    — a g+2 dopo una notte è ammessa anche una Notte — e si riprova da capo.
  //    Si tiene la versione rilassata solo se copre DAVVERO di più.
  if(buchiCopertura(problemi) > 0 && Date.now() < tFine - 100){
    const rRel = generaCoperturaMinima(anno, mese, ndim, medici, ex, targetGraduato ?? 1, true);
    // Fix 3: solver prima, greedy come scopa (come nel ramo A).
    riparaResidui(rRel.turni, true, 7451);
    riempimentoEmergenza(anno, mese, ndim, medici, rRel.turni, true);
    recuperaWeekend(rRel.turni, true);
    // FIX SEMANTICA "ok" (v0.3.0): i problemi residui del ramo rilassato vengono
    // valutati con la validazione STRETTA (relaxN=false), come il ramo A e come
    // rNorm. Prima si usava problemiResidui(..., true): un tabellone che viola
    // la Regola N stretta (notte→libero→notte) poteva risultare ok:true e
    // vincere scegliMigliore contro un rNorm con un solo avviso di equità —
    // un confronto mele-contro-pere. Il conteggio dei BUCHI (buchiCopertura)
    // non cambia: le voci di copertura non dipendono da relaxN. Cambia il
    // verdetto: un tabellone rilassato adottato porterà con sé la voce
    // "Violazione Regola N", quindi ok:false e l'avviso onesto in UI.
    // relaxN resta SOLO strumento di generazione (generaCoperturaMinima,
    // riempimentoEmergenza, recuperaWeekend qui sopra).
    const problemiRel = problemiResidui(anno, mese, ndim, medici, rRel.turni, false);
    if(buchiCopertura(problemiRel) < buchiCopertura(problemi)){
      rUlt.turni = rRel.turni;
      problemi   = problemiRel;
    }
  }

  rUlt.problemi = problemi;
  rUlt.ok       = problemi.length === 0;
  rUlt.parziale = !rUlt.ok;

  // 4) Tiene il migliore (per copertura); i buchi residui sono realmente impossibili.
  return scegliMigliore(anno, mese, ndim, medici, rNorm, rUlt);
}

// ═══════════════════════════════════════════════════════════════════════════
// MULTI-TENTATIVO — molti run con sale casuale diverso, si tiene il migliore
// Diviso in TRE mattoni riusabili (v0.3.9), pensati per la generazione
// PARALLELA su Web Worker:
//   • misuraTabellone       — metro di giudizio unico (duro gerarchico + soft):
//                             lo stesso identico metro per tutti i worker.
//   • cercaMigliorTentativo — la sola RICERCA (random restart a due stadi),
//                             senza rifinitura: è ciò che gira in ogni worker.
//   • rifinituraFinale      — LNS, recupero weekend e alternativa di ultima
//                             chance, eseguite UNA SOLA volta sul tabellone
//                             vincente (chiunque l'abbia trovato).
// generaMigliorTentativo (API invariata) = cerca + rifinitura, e resta il
// percorso sincrono di fallback quando i Worker non sono disponibili.
// ═══════════════════════════════════════════════════════════════════════════

// Valuta un tabellone con la validazione STRETTA. Punteggio GERARCHICO:
// buchi di copertura (1000) > violazioni di regola (500) > deficit weekend
// liberi (10) > avvisi minori (1). A parità di duro decide il SOFT (equità:
// scarto carico weekend, notti, carichi, weekend liberi, continuità…: i pesi
// sono in PESI).
/** Pesi del punteggio SOFT — tarabili senza ricompilare la logica.
 *  iso (v0.3.28): giorni di lavoro ISOLATI (libero-lavoro-libero, notte
 *  esclusa) — il frammento che più spezza il ritmo di un tabellone.
 *  quickPM (v0.3.28): "rientri rapidi" P→M (pomeriggio e mattina il giorno
 *  dopo). Peso 0 dalla v0.3.38: per il reparto il P→M è un passaggio di
 *  consegne utile, non un difetto; il conteggio resta per le misure.
 *  iso pesa MENO di sforo(40) e wkScarto(60): l'organicità non deve
 *  mai comprare frammentazione in cambio di equità weekend o sfori.
 *  mp (v0.3.53): squilibrio mattine/pomeriggi fra gli MR (somma degli scarti
 *  di scartoMP). Prima era solo una guardia di alcune rifiniture; con il
 *  miglioramento LNS, che rimescola molto, senza questo termine il rapporto
 *  M/P peggiorava (misurato: scarto 4,45 → 5,11). Peso 10 = come iso.
 *  festVar (v0.3.55): coppie di turni festivi dello STESSO tipo fatti dallo
 *  stesso medico (vedi varietaFestivi). Peso 20 scelto misurando 10/20/40 sul
 *  novembre reale: 20 dimezza le ripetizioni senza toccare il resto, 40 non
 *  migliora la varietà e peggiora l'equilibrio mattine/pomeriggi.
 *  cont (v0.3.78): da 8 a 80. La continuità mattina→mattina si perdeva quasi
 *  solo da domenica a lunedì. Alzare il solo cont faceva crescere a fine anno
 *  la differenza di notti fra gli MR: salgono insieme notti (100→300), iso
 *  (10→25), mp (10→25), festVar (20→50) e EQ_MESI.pesoWk (25→100). Sono da
 *  tarare INSIEME. Misurato su 4 mesi reali: lunedì 38%→66%, equità del mese
 *  invariata; 40 squadre per un anno: lunedì 36%→65%. */
export const PESI = { notti:300, wkScarto:60, carichi:10, wkLib:5, wkExtra:2, strisce:8, sforo:40, iso:25, quickPM:0, cont:80, mp:25, festVar:50 };

/** Ordine di preferenza fra tabelloni: duro, poi scarto weekend, poi soft.
 *  Lo stesso metro usato da registra(), prova() e generaParallelo. */
export function cmpMis(a:{s:number;wkScarto:number;soft:number}, b:{s:number;wkScarto:number;soft:number}){
  return (a.s-b.s) || (a.wkScarto-b.wkScarto) || (a.soft-b.soft);
}

// ── EQUITÀ NOTTI (v0.3.38) ────────────────────────────────────────────────
// Prima il punteggio usava la varianza delle notti su MR+MDC: l'MDC (che può
// fare la notte solo accanto a un «3» di un MPS) stava quasi sempre a 0 e
// sporcava il confronto. Ora conta solo fra gli MR, con la stessa quota per
// tutti (la media): le ferie non spostano la quota, per scelta del reparto.
export function quoteNotti(c: ReturnType<typeof makeCtx>): Map<number, number> {
  const tot = c.mrNotti.reduce((q,m)=>q+c.cntN(m.id),0);
  const media = c.mrNotti.length ? tot/c.mrNotti.length : 0;
  return new Map(c.mrNotti.map(m=>[m.id, media]));
}
// NOTTI FRA MESI (v0.3.58) — vedi storico.ts. La quota del mese resta uguale
// per tutti; a parte, ogni notte costa lo spostamento del medico (chi nei mesi
// scorsi ne ha fatte più dei colleghi ha spostamento positivo): la notte in
// più va a chi ne ha fatte meno. Le notti si contano solo dentro la forchetta
// [⌊media⌋, ⌈media⌉]: dare a un medico una notte OLTRE la forchetta non fa
// guadagnare nulla, quindi lo storico non compra uno squilibrio nel mese.
// Il risultato è in «notti»: va moltiplicato per 2·PESI.notti/n, la scala del
// termine di equità del mese.
export function nottiFraMesi(c: ReturnType<typeof makeCtx>): number {
  const H = ENG.STORICO_EQ;
  if(!H || c.mrNotti.length<2) return 0;
  const tot = c.mrNotti.reduce((q,m)=>q+c.cntN(m.id),0), media = tot/c.mrNotti.length;
  const lo = Math.floor(media), hi = Math.ceil(media);
  const sp = spostamentiEq(H.notti, c.mrNotti.map(m=>m.id), EQ_MESI.betaNotti);
  let costo = 0;
  for(const m of c.mrNotti) costo += sp.get(m.id)! * Math.max(lo, Math.min(hi, c.cntN(m.id)));
  return costo;
}
export function scartoNotti(c: ReturnType<typeof makeCtx>): number {
  if(c.mrNotti.length<2) return 0;
  const q = quoteNotti(c);
  return c.mrNotti.reduce((s,m)=>{ const d=c.cntN(m.id)-q.get(m.id)!; return s+d*d; },0) / c.mrNotti.length;
}

// ── CONTINUITÀ NEI GIORNI SENZA ML (v0.3.40) ─────────────────────────────
// Giorno "scoperto" = nessun ML fa la mattina (assenza, domenica, festivo;
// tutto il mese se in squadra non c'è un ML). Per ogni giorno scoperto — e
// per il giorno di rientro dell'ML — si guarda il passaggio dal giorno prima:
//   piena  = chi fa la mattina oggi l'ha fatta anche ieri (M→M);
//   minima = chi fa la mattina oggi ieri ha fatto il pomeriggio (P→M);
//   nessuna = medico nuovo.
// Nel giorno dopo l'ultima mattina dell'ML conta chi lo affiancava (M→M con
// l'ML presente ieri); al rientro, chi affianca l'ML oggi. Solo misura:
// entra nel punteggio SOFT come preferenza, mai come vincolo.
export function continuitaScoperti(c: ReturnType<typeof makeCtx>) {
  const mlM = (g:number) => c.ml.some(m=>c.gtB(m.id,g).some(s=>s.tipo==="M"));
  const scoperto = (g:number) => !mlM(g);
  const altri = c.att.filter(m=>m.stato!=="ML");
  let piena=0, minima=0, nessuna=0;
  for(let g=2; g<=c.ndim; g++){
    if(!scoperto(g) && !scoperto(g-1)) continue;          // ML ieri e oggi: la continuità è sua
    const oggi = altri.filter(m=>c.gt(m.id,g).some(s=>s.tipo==="M"));
    if(!oggi.length) continue;                            // nessuna mattina "di catena" da giudicare
    if(oggi.some(m=>c.gtB(m.id,g-1).some(s=>s.tipo==="M"))) piena++;
    else if(oggi.some(m=>c.gtB(m.id,g-1).some(s=>s.tipo==="P"))) minima++;
    else nessuna++;
  }
  return { piena, minima, nessuna };
}

// ── VARIETÀ DEI TURNI FESTIVI (v0.3.55) e ROTAZIONE FRA MESI (v0.3.56) ────
// Il carico weekend pesato pareggia le SOMME (una notte vale 2, un diurno
// festivo 1): due notti di sabato valevano quanto quattro diurni festivi, e
// misurato in 3 mesi su 4 un MR faceva 2 notti di sabato mentre un collega
// disponibile nessuna. Qui si contano i turni festivi per TIPO (tipoFestivo:
// pomeriggio e notte del sabato o prefestiva, mattina, pomeriggio e notte
// festiva; PS e sottolineati compresi, la mattina del sabato no). Per ogni
// medico (MR e decreto Calabria) e tipo, ogni COPPIA di turni dello stesso
// tipo costa un punto: c·(c−1)/2, quindi 0 con un turno, 1 con due, 3 con tre.
// ROTAZIONE: con lo storico dei mesi precedenti (h = media mensile per tipo,
// ENG.STORICO_FEST) ogni turno del mese costa in più h: chi negli ultimi mesi
// ha fatto più turni di quel tipo lo riceve per ultimo.
export function varietaFestivi(c: ReturnType<typeof makeCtx>): number {
  const tipo = (g:number, t:string) => tipoFestivo(c.isSp(g), c.isS(g) && !c.isSp(g), c.isPreFest(g), t);
  const H = ENG.STORICO_FEST;
  let costo = 0;
  for(const m of c.mrMdc){
    const k = new Array<number>(N_TIPI_FEST).fill(0);
    for(let g=1; g<=c.ndim; g++) for(const s of c.gt(m.id,g)){ const t = tipo(g, s.tipo); if(t>=0) k[t]++; }
    const h = H?.[m.id];
    for(let t=0; t<N_TIPI_FEST; t++) costo += k[t]*(k[t]-1)/2 + (h ? h[t]*k[t] : 0);
  }
  return costo;
}

export function misuraTabellone(anno:number, mese:number, ndim:number, medici:Medico[], turni:TurniMese){
  const c = makeCtx(anno, mese, ndim, medici, turni);
  const probs = validazioneGlobale(c);
  // I buchi si contano sul fabbisogno EFFICACE (needEff): le celle
  // strutturalmente impossibili sono un offset costante fra tutti i
  // candidati e sporcavano solo il confronto — nei giorni difficili il
  // punteggio non distingueva più il tabellone che copre il COPRIBILE.
  // In probs (e quindi in UI) restano dichiarate col fabbisogno pieno.
  let s = 0, buchi = 0, wkDef = 0;
  // `celle`: le stesse celle contate in `buchi`, in forma esplicita. Serve alla
  // diagnosi empirica (conteggio "mai coperta" fra i tentativi); additivo, i
  // consumatori esistenti continuano a leggere solo s/soft/probs/buchi/wkDef.
  const celle: CellaScoperta[] = [];
  for(let g=1; g<=ndim; g++){
    if(c.cf(g,"M")<c.needEff(g,"M")){ buchi++; celle.push({g,f:"M"}); }
    if(c.cf(g,"P")<c.needEff(g,"P")){ buchi++; celle.push({g,f:"P"}); }
    if(c.cf(g,"N")<c.needEff(g,"N")){ buchi++; celle.push({g,f:"N"}); }
  }
  // NESSUNO A ZERO WEEKEND LIBERI (v0.3.54): wkDef conta quanti weekend liberi
  // mancano in tutto, non a chi, e la validazione aggiunge un avviso per ogni
  // medico sotto quota: concentrare i weekend mancanti su un solo medico, che
  // resta a zero, valeva così UN punto in meno che dividerli fra due (misurato
  // sul novembre reale: un MR a zero in una generazione su sei). A parità di
  // weekend mancanti ora si preferisce che nessuno resti a zero: 5 punti per
  // medico a zero (se per lui un weekend libero è possibile), meno dei 10 di un
  // weekend mancante in più, che resta il criterio prioritario.
  let wkZero = 0;
  for(const m of c.mrMdc){
    const t = c.wkTargetMed(m.id), l = c.cntWkLiberi(m.id);
    wkDef += Math.max(0, t-l);
    if(t>=1 && l===0) wkZero++;
  }
  s = buchi*1000 + (!c.checkRegolaN()?500:0) + wkDef*10 + wkZero*5 + probs.length;
  const varOf = (a:number[]) => { if(a.length<2) return 0; const mu=a.reduce((x,y)=>x+y,0)/a.length; return a.reduce((q,v)=>q+(v-mu)*(v-mu),0)/a.length; };
  // EQUITÀ NOTTI (v0.3.38): solo fra gli MR (l'ML non fa notti, l'MDC solo
  // accanto a un «3» di un MPS) e rispetto a una quota PROPORZIONALE ai giorni
  // disponibili — vedi scartoNotti.
  const nottiDev = scartoNotti(c);
  const carichi = c.att.map(m2=>c.cnt(m2.id));
  // ── EQUITÀ CARICO WEEKEND (v0.3.22): SCARTO DALLA FORCHETTA ───────────────
  // Il carico weekend totale W di un mese è FISSO (calendario + minimi): non
  // dipende dalle scelte del motore. Diviso per i portatori dà una forchetta
  // [floor(W/n), ceil(W/n)] — es. agosto 2025: W=41, n=7 ⇒ [5,6], cioè sei "6"
  // e un "5", l'unica ripartizione aritmeticamente equa. `wkScarto` conta i
  // PUNTI che cadono fuori da quella forchetta: 0 = perfettamente equo.
  //
  // Sostituisce varOf(cntWk)*20 (v0.3.21), che non funzionava per due motivi
  // misurati sugli snapshot reali di agosto 2025:
  //  1) la platea era mrMdc, che include chi è strutturalmente a zero: costante
  //     enorme in varianza e delta smorzati (÷8 invece di ÷7);
  //  2) l'escursione del termine fra tabelloni (77→97 = 20 punti) era MINORE di
  //     quella di strisceM*8 (56→88 = 32): il tabellone weekend-perfetto veniva
  //     scartato perché aveva 11 strisce di mattine invece di 7. La continuità
  //     batteva l'equità. Con lo scarto la scala è netta e il peso esplicito.
  // Il peso 200 è tarabile: 1 punto fuori forchetta deve valere più di qualsiasi
  // differenza plausibile di strisce/carichi, ma resta un termine SOFT (dentro
  // s pari, cioè a copertura e regole identiche).
  // FORCHETTA A RIEMPIMENTO (v0.3.22): la quota equa NON è W/n per tutti, perché
  // ogni medico ha un TETTO (capacità: quanto può davvero portare) e un
  // PAVIMENTO (i punti bloccati dai suoi turni manuali). Si cerca il livello x
  // tale che, dando a ciascuno clamp(x, pavimento, tetto), la somma faccia W:
  // chi è limitato riceve il suo limite, il resto si redistribuisce sugli altri.
  //  · senza limiti attivi degenera in W/n — il comportamento semplice;
  //  · un MDC affiancabile un solo weekend riceve una quota di 2, e gli altri
  //    si dividono il resto su una forchetta più alta, invece di inseguirne una
  //    troppo bassa;
  //  · un medico inchiodato a 10 da turni manuali ha pavimento 10: non genera
  //    scarto (il motore non può spostarlo) e gli altri si bilanciano attorno.
  const wkP    = c.wkPortatori;
  const wkVal  = wkP.map(m2=>c.cntWk(m2.id));
  const wkTet  = wkP.map(m2=>c.wkCapacita(m2));
  const wkPav  = wkP.map((m2,i)=>Math.min(c.wkPavimento(m2.id), wkTet[i]));
  let wkScarto = 0;
  if(wkP.length>1){
    const W = wkVal.reduce((x,y)=>x+y,0);
    const somma = (x:number) => wkPav.reduce((q,pav,i)=>q+Math.min(wkTet[i], Math.max(pav, x)), 0);
    let x = 0;                                   // livello massimo con somma ≤ W
    const xMax = Math.max(0, ...wkTet);
    while(x < xMax && somma(x+1) <= W) x++;
    // Se al livello x la somma fa ESATTAMENTE W la ripartizione è esatta e la
    // forchetta è un solo valore; altrimenti si allarga di uno per assorbire il
    // resto della divisione (com'era [floor, ceil] nel caso senza limiti).
    const xHi = somma(x)===W ? x : x+1;
    for(let i=0;i<wkP.length;i++){
      const lo = Math.min(wkTet[i], Math.max(wkPav[i], x));
      const hi = Math.min(wkTet[i], Math.max(wkPav[i], xHi));
      wkScarto += Math.max(0, wkVal[i]-hi) + Math.max(0, lo-wkVal[i]);
    }
  }
  const wkLib   = c.mrMdc.map(m2=>c.cntWkLiberi(m2.id));
  const wkExtra = c.mrMdc.reduce((q,m2)=>q+Math.max(0,c.cntWkLiberi(m2.id)-c.wkTargetMed(m2.id)),0);
  // CONTINUITÀ (v0.3.17): a parità di copertura ed equità si preferisce il
  // tabellone con MENO strisce di M nei feriali (= blocchi più lunghi), così
  // la selezione fra tentativi e le riparazioni non premiano tabelloni
  // frammentati. Attivo solo con la catena accesa (BLOCCO_M>0): con
  // blocchiMattina=0 il punteggio resta byte per byte quello storico.
  // Continuità nei giorni senza ML (v0.3.40): solo con la regola accesa.
  // Un passaggio senza mattina→mattina pesa 1, anche se c'è pomeriggio→mattina
  // (fino alla 0.3.77 quello pesava 0,5).
  let contPen = 0;
  if(c.BLOCCO_M>0){ const cs = continuitaScoperti(c); contPen = cs.nessuna + cs.minima; }
  let strisceM = 0;
  if(c.BLOCCO_M>0){
    for(const m2 of c.att){
      let inRun=false;
      for(const g of c.feriali){
        const has = c.gt(m2.id,g).some(sh=>sh.tipo==="M");
        if(has && !inRun) strisceM++;
        inRun = has;
      }
    }
  }
  // ── SFORO OBIETTIVO (v0.3.26) ─────────────────────────────────────────────
  // Una notte vale 2 punti e canR blocca solo a cnt>=obiettivo: un medico a
  // obiettivo-1 che riceve una notte finisce a obiettivo+1. È legale (nessuna
  // regola dura lo vieta), ma NON compariva in alcun termine del punteggio, così
  // la ricerca non poteva preferire un tabellone senza sforo pur avendone di
  // disponibili. Qui si contano i punti oltre obiettivo (solo turni
  // conteggiabili) come termine SOFT: fra tabelloni a copertura, regole e
  // weekend pari, vince quello che non sfora. Peso 40: sopra strisce(8) e
  // carichi(10), sotto wkScarto(60), così non scavalca l'equità di carico
  // weekend. Con nessuno sforo il termine è 0 e il punteggio resta invariato.
  let sforo = 0;
  for(const m2 of c.att) sforo += Math.max(0, c.cnt(m2.id) - m2.obiettivo);
  // ── ORGANICITÀ (v0.3.28) ──────────────────────────────────────────────────
  // lavIso: giorni lavorati isolati (né il giorno prima né quello dopo sono
  // lavorati), Notti escluse — la notte "isolata" è fisiologica (il riposo
  // post-notte la circonda per regola). quickPM: P seguito da M l'indomani.
  // Entrambi sono conteggi FISICI sul tabellone: la ricerca e le rifiniture
  // possono così preferire, a parità di copertura/regole/equità, il tabellone
  // più compatto e meno faticoso. Il bordo iniziale legge la coda del mese
  // precedente (lavoraGiorno usa la continuità), quindi un lunedì 1 non è
  // "isolato" se il medico ha lavorato il 31 del mese prima.
  let lavIso = 0, quickPM = 0;
  for(const m2 of c.att){
    for(let g=1; g<=ndim; g++){
      const sh = c.gt(m2.id,g);
      if(sh.length===0) continue;
      const haNot = sh.some(x=>["N","3"].includes(x.tipo));
      const lavOggi = sh.some(x=>!SPEC.includes(x.tipo));
      if(lavOggi && !haNot && g+1<=ndim
         && !c.lavoraGiorno(m2.id,g-1)
         && !c.lavoraGiorno(m2.id,g+1)) lavIso++;   // l'ultimo giorno del mese non si giudica (il seguito è ignoto)
      if(lavOggi && g+1<=ndim && !haNot
         && sh.some(x=>["P","2","Ap"].includes(x.tipo))
         && c.gt(m2.id,g+1).some(x=>["M","A","1"].includes(x.tipo))) quickPM++;
    }
  }
  // EQUILIBRIO MATTINE/POMERIGGI fra gli MR (v0.3.53) — vedi PESI.mp.
  let sbilMP = 0;
  for(const v of scartoMP(c).values()) sbilMP += Math.abs(v);
  // VARIETÀ DEI TURNI FESTIVI (v0.3.55) — vedi varietaFestivi.
  const festRip = varietaFestivi(c);
  // WEEKEND LIBERI FRA MESI (v0.3.58) — vedi storico.ts: chi nei mesi scorsi
  // ne ha avuti più dei colleghi li riceve per ultimo.
  // Con lo storico il peso dell'equità del MESE sale di (1 + max): una notte
  // spostata dentro la forchetta può far guadagnare allo storico al più
  // max·2·P.notti/n, e così uno squilibrio nel mese costa almeno quanto prima.
  const conNotti = !!ENG.STORICO_EQ && c.mrNotti.some(m2=>!!ENG.STORICO_EQ!.notti[m2.id]);   // la memoria delle notti è accesa e dice qualcosa
  const pesoNotti = PESI.notti * (conNotti ? 1 + EQ_MESI.max : 1);
  const nottiStor = nottiFraMesi(c) * (2*PESI.notti/Math.max(1,c.mrNotti.length));
  let wkStor = 0;
  if(ENG.STORICO_EQ){
    const sp = spostamentiEq(ENG.STORICO_EQ.wk, c.mrMdc.map(m2=>m2.id), EQ_MESI.betaWk);
    for(const m2 of c.mrMdc) wkStor += sp.get(m2.id)! * c.cntWkLiberi(m2.id);
  }
  const P = PESI;
  const soft = nottiDev*pesoNotti + nottiStor + wkScarto*P.wkScarto + varOf(carichi)*P.carichi
             + varOf(wkLib)*P.wkLib - wkExtra*P.wkExtra + strisceM*P.strisce + sforo*P.sforo
             + lavIso*P.iso + quickPM*P.quickPM + contPen*P.cont + sbilMP*P.mp + festRip*P.festVar
             + wkStor*EQ_MESI.pesoWk;
  return { s, soft, probs, buchi, wkDef, wkZero, celle, wkScarto, lavIso, quickPM, contPen, strisceM, sbilMP, festRip, wkStor, nottiStor, pesoNotti };
}
export type MisuraTab = ReturnType<typeof misuraTabellone>;

const wrapRisultato = (turni:TurniMese, probs:string[]): Risultato =>
  ({ turni:pulisciT(turni), ok:probs.length===0, parziale:probs.length>0, problemi:probs });

// Delta tra il tabellone PRIMARIO (base) e la variante di ultima chance (alt):
// quali buchi COLMABILI del primario vengono chiusi e quali medici perdono
// weekend liberi. needEff dipende solo da manuali/immovibili → identico tra i
// due tabelloni, quindi si può usare quello di base per entrambi.
function costruisciAlternativa(anno:number, mese:number, ndim:number, medici:Medico[],
                               base:TurniMese, alt:TurniMese, problemi:string[]): AlternativaUC {
  const cB = makeCtx(anno, mese, ndim, medici, base);
  const cA = makeCtx(anno, mese, ndim, medici, alt);
  const celleCoperte: CellaScoperta[] = [];
  for(let g=1; g<=ndim; g++) for(const f of ["M","P","N"] as const){
    const need = cB.needEff(g,f);
    if(cB.cf(g,f) < need && cA.cf(g,f) >= need) celleCoperte.push({ g, f });
  }
  const weekendPersi: WeekendPerso[] = [];
  for(const m of cB.mrMdc){
    const da = cB.cntWkLiberi(m.id), a = cA.cntWkLiberi(m.id);
    if(a < da) weekendPersi.push({ id:m.id, nome:m.nome, da, a });
  }
  return { turni: pulisciT(alt), problemi, celleCoperte, weekendPersi };
}

// ─── RICERCA: random restart a due stadi (il "cuore" che gira nei worker) ────
export interface OpzioniCerca {
  /** Sale addizionale, diverso per worker: entra nello XOR di OGNI SALT del
   *  loop, così due worker non ripercorrono mai la stessa sequenza di semi. */
  saltSeed?: number;
  /** Chiamata a ogni adozione di un tabellone migliore (per postMessage). */
  onMiglioramento?: (turni:TurniMese, m:MisuraTab)=>void;
  /** Chiamata ogni ~25 tentativi con (tentativi, punteggio duro corrente). */
  onProgresso?: (tentativi:number, s:number)=>void;
}
export function cercaMigliorTentativo(
  anno:number, mese:number, ndim:number, medici:Medico[], ex:TurniMese,
  maxMs=12000, opz?:OpzioniCerca,
): { turni:TurniMese; m:MisuraTab; top:{turni:TurniMese;m:MisuraTab}[]; tentativi:number; conteggi:Record<string,number>; lns?:{ passi:number; mosse:number } } {
  const misura = (t:TurniMese) => misuraTabellone(anno, mese, ndim, medici, t);
  const BT=ENG.BT, TR=ENG.TRIES, CN=ENG.CLUSTER_NODES, RN=ENG.REBAL_NODES;   // budget originali
  // holder-oggetto (e non due `let`): le assegnazioni avvengono dentro registra()
  // e il control-flow di TS non le vedrebbe, stringendo i tipi a `null`.
  const best: { turni: TurniMese|null; m: MisuraTab|null } = { turni:null, m:null };
  // DIAGNOSI EMPIRICA (v0.3.10): per ogni cella "g-f", in quanti tentativi è
  // rimasta scoperta. Solo telemetria: non tocca la ricerca né l'adozione.
  const conteggi: Record<string, number> = {};
  const TOPK = 4;
  const top: { turni:TurniMese; m:MisuraTab }[] = [];
  // `conta`=false per il tabellone del miglioramento LNS: non è un tentativo
  // in più, e la diagnosi "mai coperta" confronta i conteggi con i tentativi.
  const registra = (turni:TurniMese, conta=true) => {
    const m = misura(turni);
    if(conta) for(const c of m.celle){ const k=`${c.g}-${c.f}`; conteggi[k]=(conteggi[k]||0)+1; }
    // TOP-K (v0.3.32): la rifinitura è un hill-climb PATH-DEPENDENT — partire
    // dal miglior tabellone grezzo non garantisce il miglior tabellone finale
    // (misurato: da un grezzo peggiore la rifinitura arrivava a soft 521 e
    // wkScarto 0, da uno migliore si fermava a 650 e wkScarto 2). Si conservano
    // quindi i K migliori candidati e si rifiniscono tutti.
    if(top.length<TOPK || cmpMis(m, top[top.length-1].m)<0){
      top.push({ turni, m });
      top.sort((x,y)=>cmpMis(x.m,y.m));
      if(top.length>TOPK) top.length=TOPK;
    }
    // ADOZIONE GERARCHICA (v0.3.28): a punteggio duro pari decide PRIMA lo
    // scarto di carico weekend, POI il soft. Con l'organicità (iso/quickPM)
    // dentro il soft, senza questo strato un tabellone più compatto poteva
    // comprare un punto di iniquità weekend (60 < 10×lavIsoΔ): misurato
    // +0.12 wkScarto medio sull'harness. Così l'equità weekend resta
    // inviolabile e l'organicità decide solo a parità di essa.
    const adotta = best.m===null || m.s < best.m.s
      || (m.s === best.m.s && (m.wkScarto < best.m.wkScarto
          || (m.wkScarto === best.m.wkScarto && m.soft < best.m.soft)));
    if(adotta){ best.m=m; best.turni=turni; opz?.onMiglioramento?.(turni, m); }
    return best.m!.s===0;
  };

  // FEEDBACK FRA TENTATIVI (punto 3, v0.3.9): l'unione dei giorni con notte
  // rimasta scoperta ACCUMULA attraverso i restart. Prima ogni tentativo
  // riscopriva da capo gli stessi colli di bottiglia; ora i run successivi
  // partono già "avvisati" (vincolo SOFT in faseWeekend, nessun rischio di
  // sovra-vincolare: al peggio il suggerimento viene ignorato).
  const nottiAcc = new Set<number>();

  // ── RICERCA A DUE STADI ─────────────────────────────────────────────────
  // STADIO 1 (≈55% del tempo): molti random restart ECONOMICI.
  // STADIO 2 (tempo restante): breadth-first con SONDE profonde interlacciate.
  //   Prima lo stadio 2 rendeva TUTTI i restart profondi. Su mesi la cui
  //   difficoltà è di FATTIBILITÀ — non di profondità — (es. agosto con ferie
  //   concentrate: una notte "cruna" copribile solo in poche combinazioni) i
  //   restart profondi sono controproducenti: costano 3-4× e riducono il numero
  //   di tentativi diversi, cioè proprio la varietà che serve per pescare la
  //   combinazione giusta. A tempo pari il profondo puro dava più buchi del
  //   solo economico. Ora lo stadio 2 resta ECONOMICO (breadth) e spende una
  //   frazione DEEP_FRAZ dei restart in modalità profonda, così i mesi che
  //   hanno davvero bisogno di più backtracking continuano a riceverne, senza
  //   sacrificare la varietà su quelli che hanno bisogno di più tentativi.
  const ECON = { BT:6,  TRIES:3, CLUSTER_NODES:8000,  REBAL_NODES:15000  };
  const DEEP = { BT:15, TRIES:8, CLUSTER_NODES:40000, REBAL_NODES:80000 };
  const setBudget = (b:typeof ECON) => { ENG.BT=b.BT; ENG.TRIES=b.TRIES; ENG.CLUSTER_NODES=b.CLUSTER_NODES; ENG.REBAL_NODES=b.REBAL_NODES; };
  const DEEP_OGNI = 4;                              // 1 sonda profonda ogni 4 restart in stadio 2
  const t0 = Date.now();
  let t = 0, perfetto = false, tPerfetto = 0, stadio2 = false, stallo = 0;
  setBudget(ECON);
  // RESTART + MIGLIORAMENTO (v0.3.53): i restart ricevono la prima parte del
  // tempo, il resto va al miglioramento LNS del miglior tabellone (vedi
  // miglioraLNS). Gli stadi dei restart si misurano sulla loro parte.
  const msRestart = maxMs*(1 - Math.min(0.9, Math.max(0, ENG.LNS_FRAZ)));
  const fineStadio1 = t0 + msRestart*0.55;
  // ── OTTIMIZZAZIONE POST-PERFETTO ─────────────────────────────────────────
  // Il primo perfetto non chiude la ricerca: si continua a campionare e
  // registra() tiene il perfetto con il punteggio soft migliore, con limiti:
  //   • al massimo OTTIM_MS dopo il primo perfetto (e mai oltre maxMs);
  //   • stop anticipato se il soft non migliora da STALLO_MAX tentativi.
  // NB (v0.3.32): provato ad alzare questo tetto al budget pieno — l'idea era
  // che metà dei worker si spegne a 4-5,6 s su 9,5. Misurato su 7 run appaiati:
  // scarto weekend IDENTICO (1,29 vs 1,29), soft leggermente PEGGIORE (654 vs
  // 639) e +50% di CPU. La ricerca satura presto: conta più la DIVERSITÀ fra
  // worker che la profondità di uno solo. Tetto lasciato com'era.
  const OTTIM_MS   = Math.min(4000, msRestart*0.4);
  const STALLO_MAX = 60;
  const SEED = (opz?.saltSeed ?? 0)>>>0;
  // DEADLINE (fix v0.3.28): maxMs era controllato solo FRA i restart, ma un
  // singolo restart — anche a budget ECON — sui mesi molto vincolati può
  // costare secondi (misurato: 2.5-4× il budget totale). La deadline viene
  // fatta rispettare DENTRO le fasi: il restart in corso abortisce in
  // best-effort e registra comunque il suo parziale.
  const DL_PREC = ENG.DEADLINE;
  ENG.DEADLINE = DL_PREC>0 ? Math.min(DL_PREC, t0+msRestart) : t0+msRestart;
  try{
  while(true){
    const now = Date.now();
    if(t>0 && now - t0 >= msRestart) break;      // almeno UN tentativo, sempre
    if(perfetto){
      if(now - tPerfetto >= OTTIM_MS) break;
      if(stallo >= STALLO_MAX) break;
    } else if(!stadio2 && now >= fineStadio1){
      stadio2 = true;                              // da qui: breadth + sonde profonde
    }
    // Budget del restart: economico di default; in stadio 2 una sonda profonda
    // ogni DEEP_OGNI. Dopo il primo perfetto si resta economici (si ottimizza
    // solo il soft, che non richiede backtracking profondo).
    if(!perfetto && stadio2 && (t % DEEP_OGNI === 0)) setBudget(DEEP); else setBudget(ECON);
    ENG.SALT = (((((Math.random()*0x100000000)>>>0) ^ Math.imul(++t,2654435761))>>>0) ^ SEED)>>>0;
    let r: Risultato; try{ r = generaCoperturaMinima(anno, mese, ndim, medici, ex, undefined, undefined, nottiAcc); }catch(_){ continue; }
    const softPrima = best.m ? best.m.soft : Infinity;
    const isPerf = registra(r.turni);
    if(isPerf && !perfetto){ perfetto=true; tPerfetto=Date.now(); stallo=0; }
    else if(perfetto){ stallo = (best.m!.soft < softPrima) ? 0 : stallo+1; }
    if(t%25===0) opz?.onProgresso?.(t, best.m ? best.m.s : Infinity);
  }
  }finally{ ENG.DEADLINE = DL_PREC; }

  ENG.BT=BT; ENG.TRIES=TR; ENG.CLUSTER_NODES=CN; ENG.REBAL_NODES=RN; ENG.SALT=0;

  // Rete di sicurezza: se OGNI tentativo è andato in eccezione (best vuoto),
  // un ultimo run SENZA catch — se fallisce anche questo, l'errore risale al
  // chiamante con il suo messaggio vero invece di un crash su null.
  if(!best.turni){ registra(generaCoperturaMinima(anno, mese, ndim, medici, ex).turni); }

  // ── MIGLIORAMENTO LNS (v0.3.53) ─────────────────────────────────────────
  // Il tempo che resta migliora il tabellone migliore. Il risultato passa da
  // registra(): lo stesso metro dei restart, ed entra nei top-K.
  let lns: { passi:number; mosse:number } | undefined;
  if(ENG.LNS_FRAZ>0 && Date.now() < t0+maxMs){
    try{
      const r = miglioraLNS(anno, mese, ndim, medici, best.turni!, {
        fino: t0+maxMs, seme: (SEED ^ 0x2545F491)>>>0, onMiglioramento: opz?.onMiglioramento });
      registra(r.turni, false);
      lns = { passi: r.passi, mosse: r.mosse };
    }catch(_){ /* si tiene il migliore dei restart */ }
  }
  return { turni: best.turni!, m: best.m!, top, tentativi: t, conteggi, lns };
}

// ═══════════════════════════════════════════════════════════════════════════
// MIGLIORAMENTO «SVUOTA E RICOSTRUISCI» (LNS, v0.3.53)
// ═══════════════════════════════════════════════════════════════════════════
// I restart saturano presto: misurato, 4 s, 12 s e 36 s di ricerca davano
// quasi la stessa qualità finale. Il tempo rende di più se lo si usa per
// MIGLIORARE il tabellone migliore: a ogni passo se ne svuota una piccola
// porzione, la si ricostruisce con il risolutore dei cluster critici
// (candidati in ordine casuale) e si tiene il risultato solo se il punteggio
// migliora (cmpMis: duro, poi scarto weekend, poi soft).
// Porzioni, a caso: una finestra di 2-5 giorni (tutti i medici); 2-3 medici
// su 5-12 giorni; un weekend con il venerdì e il lunedì; oppure un weekend
// da LIBERARE per un medico sotto la sua quota di weekend liberi (il weekend
// col venerdì e il lunedì si ricostruisce senza di lui). Quest'ultima mossa
// serve perché i tentativi da zero, con meno tempo, a volte non trovano la
// distribuzione dei weekend migliore e le altre porzioni non la ritrovano
// (misurato sul novembre reale: 3 weekend mancanti invece di 2).
// Garanzie, per costruzione prima ancora del punteggio:
//   · ogni cella della porzione torna ad ALMENO la copertura di prima (mai
//     oltre il fabbisogno efficace): nessun buco nuovo;
//   · ogni inserimento passa da canR/mdcOk/add: nessuna regola violata, e
//     nessun MDC nuovo lasciato solo (controllo esplicito, come riparaBuchi);
//   · intoccabili: manuali, sottolineati, PS in altro ospedale, ambulatori,
//     codici speciali e i turni dell'ML (le sue mattine hanno la priorità:
//     misurato, senza questa tutela l'ML restava più spesso sotto obiettivo);
//   · obiettivi: una mossa cambia DOVE stanno i turni minimi, e «Completa
//     obiettivi» poi aggiunge solo nei posti liberi senza spostare nulla.
//     Misurato: senza controllo, in 5 mesi su 80 un medico restava a 1-2
//     punti da un obiettivo che prima raggiungeva. Ogni mossa migliorativa
//     simula Completa (pochi ms) e si tiene solo se i punti che resterebbero
//     mancanti non aumentano;
//   · weekend liberi: il punteggio conta quanti ne mancano in tutto, non a
//     chi, e una mossa poteva togliere a un medico l'ultimo weekend libero
//     per darne uno in più a un collega (misurato sul novembre reale: un MR
//     a zero weekend liberi in una prova su tre). Chi ne ha almeno uno non
//     scende mai a zero.
export interface OpzioniLNS {
  /** Epoch ms entro cui fermarsi. */
  fino: number;
  /** Seme del generatore casuale (diverso per worker). */
  seme: number;
  /** Stop anticipato dopo tanti ms senza miglioramenti (default 1500). */
  stalloMs?: number;
  /** Notifica di un tabellone migliore, al più una volta al secondo. */
  onMiglioramento?: (turni:TurniMese, m:MisuraTab)=>void;
}
export function miglioraLNS(
  anno:number, mese:number, ndim:number, medici:Medico[], turni:TurniMese, opz:OpzioniLNS,
): { turni:TurniMese; m:MisuraTab; passi:number; mosse:number } {
  const c = makeCtx(anno, mese, ndim, medici, cloneT(turni));
  const misura = () => misuraTabellone(anno, mese, ndim, medici, c.T);
  const rng = mkRng(opz.seme);
  const pick = <X,>(a:readonly X[]) => a[Math.floor(rng()*a.length)];
  const FASCE = ["M","P","N"] as const;
  const mobile = (s:Turno) => !s.man && !s.sott && !s.est && (s.tipo==="M" || s.tipo==="P" || s.tipo==="N");
  const svuotabili = medici.filter(m=>m.stato!=="MPS" && m.stato!=="ML");
  const mdc0 = mdcViolCount(ndim, medici, c);
  const mancanti = () => completaObiettivi(anno, mese, ndim, medici, c.T).rimasti.reduce((q,x)=>q+x.mancano, 0);
  const conWkLibero = c.att.filter(m=>c.cntWkLiberi(m.id)>0).map(m=>m.id);
  const stallo = opz.stalloMs ?? 1500;
  let cur = misura(), manc = mancanti(), passi = 0, mosse = 0, tUlt = Date.now(), tAvviso = tUlt;
  conDeadline(opz.fino, ()=>{
    while(!scaduto() && Date.now()-tUlt < stallo){
      passi++;
      // ── porzione da svuotare
      let lo:number, hi:number, chi:Set<number>|null = null;
      let libera: { id:number; giorni:number[] } | null = null;
      const tipo = rng();
      if(tipo < 0.3){                                   // finestra di giorni
        const L = Math.min(ndim, 2+Math.floor(rng()*4));
        lo = 1+Math.floor(rng()*(ndim-L+1)); hi = lo+L-1;
      } else if(tipo < 0.6){                            // pochi medici, più giorni
        if(svuotabili.length<2) continue;
        const L = Math.min(ndim, 5+Math.floor(rng()*8));
        lo = 1+Math.floor(rng()*(ndim-L+1)); hi = lo+L-1;
        const k = Math.min(svuotabili.length, 2+Math.floor(rng()*2));
        chi = new Set<number>();
        while(chi.size<k) chi.add(pick(svuotabili).id);
      } else {                                          // un weekend, ven–lun
        if(!c.wkPairs.length) continue;
        let coppia = pick(c.wkPairs);
        if(tipo >= 0.85){                               // …da liberare per chi è sotto quota
          const sotto = c.mrMdc.filter(m=>c.cntWkLiberi(m.id) < c.wkTargetMed(m.id));
          const m = sotto.length ? pick(sotto) : null;
          const coppie = m ? c.wkPairs.filter(([sab,dom])=>!(c.isLibWk(m.id,sab) && c.isLibWk(m.id,dom))
            && [sab,dom].every(g=>c.gt(m.id,g).every(x=>mobile(x) || SPEC.includes(x.tipo)))) : [];
          if(m && coppie.length){ coppia = pick(coppie); libera = { id:m.id, giorni:coppia }; }
        }
        lo = Math.max(1,coppia[0]-1); hi = Math.min(ndim,coppia[1]+1);
      }
      // ── fabbisogno da ricostruire: la copertura di prima, mai oltre needEff
      const celle: {g:number;f:string;need:number}[] = [];
      for(let g=lo; g<=hi; g++) for(const f of FASCE){
        const need = Math.min(c.needEff(g,f), c.cf(g,f));
        if(need>0) celle.push({ g, f, need });
      }
      const m0 = c.mark();
      for(let g=lo; g<=hi; g++) for(const m of svuotabili){
        if(chi && !chi.has(m.id)) continue;
        const sh = c.gt(m.id,g);
        if(sh.some(mobile)) c.st(m.id,g, sh.filter(x=>!mobile(x)));
      }
      // Weekend da liberare: durante la ricostruzione il medico è escluso da
      // sabato e domenica con una X provvisoria, tolta subito dopo.
      const xTemp: Turno = { tipo:"X", sott:false, man:true };
      if(libera) for(const g of libera.giorni) c.st(libera.id, g, [...c.gt(libera.id,g), xTemp]);
      const ok = risolviCluster(c, celle, rng, 3000);
      if(libera) for(const g of libera.giorni) c.st(libera.id, g, c.gt(libera.id,g).filter(x=>x!==xTemp));
      if(!ok || mdcViolCount(ndim,medici,c)>mdc0
         || conWkLibero.some(id=>c.cntWkLiberi(id)===0)){ c.rollback(m0); continue; }
      const nx = misura();
      if(cmpMis(nx, cur) < 0){
        const mx = mancanti();
        if(mx > manc){ c.rollback(m0); continue; }
        cur = nx; manc = mx; mosse++; tUlt = Date.now();
        if(opz.onMiglioramento && tUlt-tAvviso >= 1000){ tAvviso = tUlt; opz.onMiglioramento(pulisciT(cloneT(c.T)), cur); }
      } else c.rollback(m0);
    }
  });
  return { turni: pulisciT(cloneT(c.T)), m: cur, passi, mosse };
}

// ═══════════════════════════════════════════════════════════════════════════
// EQUALIZZATORE DI CARICO WEEKEND (v0.3.27) — rifinitura sul tabellone vincente
// ═══════════════════════════════════════════════════════════════════════════
// Problema misurato su agosto 2025 (tabellone-bersaglio dell'utente): a
// copertura, regole e weekend liberi identici, la RICERCA lascia spesso un
// portatore MR sopra la forchetta (carico weekend 7-8) e l'MDC sotto la sua
// capacità (0-1 invece di 2-3), perché il carico weekend TOTALE è fisso e
// ogni notte/pomeriggio festivo non assegnato all'MDC ricade sugli MR. Il
// punteggio soft PREFERISCE già il tabellone equo (verificato: il bersaglio
// batte ogni tentativo), ma la ricerca stocastica ci arriva di rado.
//
// Questo hill-climb chiude il divario a posteriori: sposta UNO slot weekend
// (N/P/M con peso>0, non manuale) da un portatore all'altro, provando prima a
// scaricare chi è SOPRA la forchetta verso chi è SOTTO (compreso l'MDC, che
// così prende la notte prefestiva o il pomeriggio festivo affiancato dall'MPS).
// Ogni mossa è transazionale e adottata SOLO se:
//   • il punteggio DURO non peggiora (nessun buco/violazione/weekend-deficit),
//   • il punteggio SOFT cala (stesso oracолo di rifinituraFinale),
//   • resta tutto DURAMENTE legale, mdcOk INCLUSO.
// L'ultimo punto è cruciale e non ridondante: validazioneGlobale NON verifica
// mdcOk (un MDC lasciato solo in turno). Un precedente tentativo di riequilibrio
// del carico weekend, privo di questo controllo, produceva proprio MDC illegali
// ed era stato scartato. Qui lo sweep mdcOk esplicito lo rende sicuro.
function fasciaSlot(t:string): "M"|"P"|"N"|null {
  if(["M","A","1"].includes(t)) return "M";
  if(["P","2","Ap"].includes(t)) return "P";
  if(["N","3"].includes(t))     return "N";
  return null;
}
// Forchetta [lo,hi] di carico weekend per portatore, identica a misuraTabellone.
function forchettaWk(c:ReturnType<typeof makeCtx>){
  const port=c.wkPortatori;
  const tet=port.map(p=>c.wkCapacita(p));
  const pav=port.map((p,i)=>Math.min(c.wkPavimento(p.id),tet[i]));
  const W=port.map(p=>c.cntWk(p.id)).reduce((a,b)=>a+b,0);
  const somma=(x:number)=>pav.reduce((q,pv,i)=>q+Math.min(tet[i],Math.max(pv,x)),0);
  let x=0; const xMax=Math.max(0,...tet); while(x<xMax && somma(x+1)<=W) x++;
  const xHi=somma(x)===W?x:x+1;
  const band:Record<number,{lo:number;hi:number}>={};
  port.forEach((p,i)=>band[p.id]={lo:Math.min(tet[i],Math.max(pav[i],x)),hi:Math.min(tet[i],Math.max(pav[i],xHi))});
  return band;
}
// Numero di violazioni mdcOk (un MDC lasciato solo in turno): l'UNICO vincolo
// duro che misuraTabellone NON cattura in `s`. Tutto il resto (buchi, Regola N,
// weekend liberi, ambulatorio, consecutivi) è già dentro `s` via validazioneGlobale.
export function mdcViolCount(ndim:number, medici:Medico[], c:ReturnType<typeof makeCtx>): number {
  let n=0;
  for(const m of medici){ if(m.stato!=="MDC") continue;
    for(let g=1;g<=ndim;g++) for(const s of c.gt(m.id,g)){ const f=fasciaSlot(s.tipo); if(f&&!c.mdcOk(m,g,f)) n++; } }
  return n;
}
export function riequilibraCaricoWeekend(anno:number, mese:number, ndim:number, medici:Medico[], c:ReturnType<typeof makeCtx>): boolean {
  const F=["N","P","M"] as const;
  const wkGiorni:number[]=[]; for(let g=1;g<=ndim;g++) if(c.isWk(g)||c.isPreFest(g)) wkGiorni.push(g);
  const misura=()=>misuraTabellone(anno,mese,ndim,medici,c.T);
  let cur=misura(); let migliorato=false;
  const mdc0=mdcViolCount(ndim,medici,c);   // violazioni MDC di partenza (di norma 0)
  for(let iter=0; iter<40 && cur.wkScarto>0; iter++){
    if(scaduto()) break;               // DEADLINE: hill-climb interrompibile
    const b=forchettaWk(c);
    const port=c.wkPortatori;
    const donatori =[...port].sort((a,z)=>(c.cntWk(z.id)-b[z.id].hi)-(c.cntWk(a.id)-b[a.id].hi)); // più sopra prima
    const riceventi=[...port].sort((a,z)=>(b[a.id].lo-c.cntWk(a.id))-(b[z.id].lo-c.cntWk(z.id))); // più sotto prima
    let mossa=false;
    outer:
    for(const o of donatori) for(const u of riceventi){
      if(o.id===u.id) continue;
      for(const g of wkGiorni) for(const f of F){
        if(c.pesoSlot(g,f)<=0) continue;
        if(!c.gt(o.id,g).some(s=>fasciaSlot(s.tipo)===f && !s.man)) continue;  // o ha lo slot (automatico)
        if(c.gt(u.id,g).some(s=>fasciaSlot(s.tipo)===f)) continue;            // u libero su quella fascia
        const m0=c.mark();
        c.st(o.id,g, c.gt(o.id,g).filter(s=>!(fasciaSlot(s.tipo)===f && !s.man)));
        // ── SCAMBIO COMPENSATO (v0.3.29) ────────────────────────────────────
        // Il ricevente è spesso bloccato dal TETTO DELL'OBIETTIVO (cnt ≥
        // obiettivo → canR false): a fine generazione quasi tutti sono a
        // obiettivo e la mossa semplice non ha mai un ricevente legale — era
        // il motivo per cui il medico coi weekend manuali restava sopra quota
        // (misurato: 3/10 run). In quel caso u CEDE a o un suo slot FERIALE
        // automatico (M/P puro, peso weekend 0): i carichi totali restano
        // circa invariati, canR può accettare, e il carico WEEKEND passa
        // davvero da o a u. La copertura del feriale ceduto è protetta due
        // volte: o deve riuscire a prenderlo, e misura() (nx.s<=cur.s)
        // boccerebbe comunque ogni buco nuovo.
        const provaInserimento = (): boolean => {
          if(c.canR(u,g,f) && c.mdcOk(u,g,f)){
            c.add(u.id,g,f);
            if(c.gt(u.id,g).some(s=>fasciaSlot(s.tipo)===f && !s.man)) return true;
          }
          let tentativi=0;
          for(let g2=1; g2<=ndim && tentativi<10; g2++){
            if(c.isWk(g2) || g2===g) continue;
            const shU=c.gt(u.id,g2);
            const slot=shU.find(s=>["M","P"].includes(s.tipo) && !s.man && !s.sott);
            if(!slot) continue;
            tentativi++;
            const m1=c.mark();
            c.st(u.id,g2, shU.filter(s=>s!==slot));
            if(!c.canR(u,g,f) || !c.mdcOk(u,g,f)){ c.rollback(m1); continue; }
            c.add(u.id,g,f);
            if(!c.gt(u.id,g).some(s=>fasciaSlot(s.tipo)===f && !s.man)){ c.rollback(m1); continue; }
            const f2=slot.tipo as "M"|"P";
            if(!c.canR(o,g2,f2) || !c.mdcOk(o,g2,f2)){ c.rollback(m1); continue; }
            c.add(o.id,g2,f2);
            if(!c.gt(o.id,g2).some(s=>s.tipo===f2 && !s.man)){ c.rollback(m1); continue; }
            return true;
          }
          return false;
        };
        if(!provaInserimento()){ c.rollback(m0); continue; }
        const nx=misura();
        // Accettazione RELATIVA: il punteggio duro non peggiora (quindi nessun
        // nuovo buco/violazione/weekend-deficit), il soft cala, e non nasce
        // alcun nuovo MDC-solo. Robusto anche se il mese ha già un difetto
        // strutturale altrove (es. ambulatorio impossibile in un mese di ferie).
        // Adozione gerarchica (v0.3.28): la mossa deve MIGLIORARE lo scarto
        // weekend (è lo scopo di questo hill-climb) o, a scarto pari, il soft.
        if(nx.s<=cur.s && (nx.wkScarto<cur.wkScarto || (nx.wkScarto===cur.wkScarto && nx.soft<cur.soft))
           && mdcViolCount(ndim,medici,c)<=mdc0){ cur=nx; mossa=true; migliorato=true; break outer; }
        c.rollback(m0);
      }
    }
    if(!mossa) break;
  }
  return migliorato;
}

// ═══════════════════════════════════════════════════════════════════════════
// RIEQUILIBRIO NOTTI (v0.3.38) — rifinitura di EQUITÀ fra gli MR
// ═══════════════════════════════════════════════════════════════════════════
// La fase notti sceglie prima il medico "meno vincolante" (serve a coprire le
// notti difficili) e solo a parità quello con meno notti: a fine generazione
// capitava 3 contro 5 notti fra MR presenti tutto il mese. Qui una notte
// AUTOMATICA passa da chi è più sopra la sua quota (scartoNotti) a chi è più
// sotto: direttamente, se il ricevente è libero quel giorno, oppure con uno
// SCAMBIO COMPENSATO (il ricevente cede al donatore la sua M/P automatica di
// quel giorno). Ogni mossa passa da canR/add (tutte le regole dure) e si tiene
// solo se il punteggio duro e lo scarto weekend non peggiorano e il soft cala.
export function riequilibraNotti(anno:number, mese:number, ndim:number, medici:Medico[], c:ReturnType<typeof makeCtx>): boolean {
  const misura=()=>misuraTabellone(anno,mese,ndim,medici,c.T);
  let cur=misura(); let migliorato=false;
  const mdc0=mdcViolCount(ndim,medici,c);
  const nAuto=(id:number,g:number)=>c.gt(id,g).some(s=>s.tipo==="N" && !s.man && !s.sott);
  for(let iter=0; iter<30; iter++){
    if(scaduto()) break;
    const q=quoteNotti(c);
    // Con lo storico (v0.3.58) lo scarto di ciascuno include lo spostamento dei
    // mesi scorsi (sotto 1 in tutto): si prova anche a passare la notte IN PIÙ
    // da chi ne ha fatte di più a chi ne ha fatte meno. Decide sempre il soft.
    const sp=ENG.STORICO_EQ ? spostamentiEq(ENG.STORICO_EQ.notti, c.mrNotti.map(m=>m.id), EQ_MESI.betaNotti) : null;
    const sc=(id:number)=>c.cntN(id)-q.get(id)!+(sp?.get(id) ?? 0);
    const donatori =[...c.mrNotti].sort((a,z)=>sc(z.id)-sc(a.id));
    const riceventi=[...c.mrNotti].sort((a,z)=>sc(a.id)-sc(z.id));
    let mossa=false;
    outer:
    for(const o of donatori) for(const u of riceventi){
      if(o.id===u.id || sc(o.id)-sc(u.id)<=1) continue;     // la mossa non ridurrebbe lo scarto
      for(let g=1; g<=ndim; g++){
        if(!nAuto(o.id,g)) continue;
        const m0=c.mark();
        c.st(o.id,g, c.gt(o.id,g).filter(s=>!(s.tipo==="N" && !s.man && !s.sott)));
        let ok=false;
        if(!c.haQ(u.id,g) && c.canR(u,g,"N")){ c.add(u.id,g,"N"); ok=c.haN(u.id,g); }
        if(!ok){
          // SCAMBIO COMPLETO (v0.3.41): chi cede la notte si libera il giorno
          // della notte e quello dopo (era il suo riposo). Può quindi prendere
          // i turni di giorno AUTOMATICI che impediscono la notte al ricevente:
          // il giorno g, il giorno g+1 e la mattina di g+2 (vietata dopo una
          // notte). Copertura identica; ogni inserimento passa da canR/add.
          c.rollback(m0);
          c.st(o.id,g, c.gt(o.id,g).filter(s=>!(s.tipo==="N" && !s.man && !s.sott)));
          const cedibile=(x:{tipo:string;man?:boolean;sott?:boolean})=>(x.tipo==="M"||x.tipo==="P") && !x.man && !x.sott;
          const daCedere: {g:number; f:"M"|"P"}[] = [];
          let bloccato=false;
          for(const gg of [g, g+1, g+2]){
            if(gg>ndim) continue;
            const sh=c.gt(u.id,gg);
            const conflitto = gg===g+2 ? sh.filter(x=>x.tipo==="M") : sh;
            if(!conflitto.length) continue;
            if(!conflitto.every(cedibile)){ bloccato=true; break; }
            for(const x of conflitto) daCedere.push({ g:gg, f:x.tipo as "M"|"P" });
            c.st(u.id,gg, sh.filter(x=>!conflitto.includes(x)));
          }
          if(!bloccato && daCedere.length && c.canR(u,g,"N")){
            c.add(u.id,g,"N");
            if(c.haN(u.id,g)){
              ok=true;
              for(const {g:gg,f} of daCedere){
                if(!(c.canR(o,gg,f) && c.mdcOk(o,gg,f))){ ok=false; break; }
                c.add(o.id,gg,f);
                if(!c.gt(o.id,gg).some(x=>x.tipo===f && !x.man)){ ok=false; break; }
              }
            }
          }
        }
        if(!ok){ c.rollback(m0); continue; }
        const nx=misura();
        if(nx.s<=cur.s && nx.wkScarto<=cur.wkScarto && nx.soft<cur.soft
           && mdcViolCount(ndim,medici,c)<=mdc0){ cur=nx; mossa=true; migliorato=true; break outer; }
        c.rollback(m0);
      }
    }
    if(!mossa) break;
  }
  return migliorato;
}

// ═══════════════════════════════════════════════════════════════════════════
// EQUILIBRIO MATTINE / POMERIGGI FRA GLI MR (v0.3.38)
// ═══════════════════════════════════════════════════════════════════════════
// Le fasi e "Completa obiettivi" guardano il TOTALE di ciascun medico, non la
// fascia: misurato, a giugno un MR faceva 1 mattina e 11 pomeriggi e un altro
// 8 e 3. Qui due MR che lavorano lo stesso giorno feriale, uno di mattina e
// l'altro di pomeriggio, si SCAMBIANO la fascia: copertura, carichi e giorni
// lavorati restano identici, cambia solo il rapporto M/P di ciascuno. MDC e
// ML esclusi (vincoli propri). L'obiettivo è la quota di mattine della
// squadra: ogni MR dovrebbe fare mattine in proporzione ai suoi turni diurni
// (A conta come mattina, Ap come pomeriggio). Ogni scambio passa da canR/add;
// si tiene solo se copertura, regole, weekend e il resto del punteggio
// (strisce di mattine comprese) non peggiorano e se non spezza la continuità
// (chi lavora un giorno fa la mattina del successivo). I rientri rapidi P→M
// non sono penalizzati qui: per il reparto sono continuità. Solo in
// generazione: "Completa obiettivi" non rimaneggia i turni.
export function scartoMP(c: ReturnType<typeof makeCtx>): Map<number, number> {
  const mp = c.mr.map(m=>{
    let M=0,P=0;
    for(let g=1; g<=c.ndim; g++){
      const sh=c.gt(m.id,g);
      if(sh.some(s=>s.tipo==="M"||s.tipo==="A")) M++;
      if(sh.some(s=>s.tipo==="P"||s.tipo==="Ap")) P++;
    }
    return {M,P};
  });
  const tM=mp.reduce((q,x)=>q+x.M,0), tT=mp.reduce((q,x)=>q+x.M+x.P,0);
  const R = tT>0 ? tM/tT : 0;
  return new Map(c.mr.map((m,i)=>[m.id, mp[i].M - R*(mp[i].M+mp[i].P)]));
}
export function riequilibraMP(anno:number, mese:number, ndim:number, medici:Medico[], c:ReturnType<typeof makeCtx>): number {
  const misura=()=>misuraTabellone(anno,mese,ndim,medici,c.T);
  let cur=misura(); let scambi=0;
  const mdc0=mdcViolCount(ndim,medici,c);
  const solo=(id:number,g:number,f:"M"|"P")=>{
    const sh=c.gt(id,g);
    return sh.length===1 && sh[0].tipo===f && !sh[0].man && !sh[0].sott ? sh[0] : null;
  };
  // CONTINUITÀ attorno a g (g-1→g, g→g+1): chi lavora un giorno feriale (di
  // mattina o di pomeriggio) fa la mattina del giorno feriale dopo. È il
  // filo che il reparto considera continuità (anche P→M); uno scambio non
  // deve spezzarne nessuno.
  const tutti = [...c.mr, ...c.ml, ...c.mdc];
  const filo=(g1:number,g2:number)=>tutti.some(m=>c.gt(m.id,g1).some(s=>s.tipo==="M"||s.tipo==="P") && c.gt(m.id,g2).some(s=>s.tipo==="M"));
  const continuita=(g:number)=>(c.feriali.includes(g-1)&&filo(g-1,g)?1:0)+(c.feriali.includes(g+1)&&filo(g,g+1)?1:0);
  for(let iter=0; iter<60; iter++){
    if(scaduto()) break;
    const e=scartoMP(c);
    const piuM=[...c.mr].sort((a,z)=>e.get(z.id)!-e.get(a.id)!);
    const piuP=[...c.mr].sort((a,z)=>e.get(a.id)!-e.get(z.id)!);
    let mossa=false;
    outer:
    for(const a of piuM) for(const b of piuP){
      if(a.id===b.id || e.get(a.id)!-e.get(b.id)!<=1) continue;   // lo scambio non ridurrebbe lo scarto
      for(const g of c.feriali){
        if(!solo(a.id,g,"M") || !solo(b.id,g,"P")) continue;
        const cont0=continuita(g);
        const m0=c.mark();
        c.st(a.id,g,[]); c.st(b.id,g,[]);
        let ok=false;
        if(c.canR(a,g,"P")){ c.add(a.id,g,"P");
          if(c.gt(a.id,g).some(s=>s.tipo==="P") && c.canR(b,g,"M")){ c.add(b.id,g,"M"); ok=c.gt(b.id,g).some(s=>s.tipo==="M"); } }
        if(!ok || continuita(g)<cont0){ c.rollback(m0); continue; }
        const nx=misura();
        if(nx.s<=cur.s && nx.wkScarto<=cur.wkScarto && nx.soft<=cur.soft
           && mdcViolCount(ndim,medici,c)<=mdc0){ cur=nx; mossa=true; scambi++; break outer; }
        c.rollback(m0);
      }
    }
    if(!mossa) break;
  }
  return scambi;
}

// ═══════════════════════════════════════════════════════════════════════════
// CONTINUITÀ NEI GIORNI SENZA ML — rifinitura (v0.3.40)
// ═══════════════════════════════════════════════════════════════════════════
// Per ogni passaggio senza continuità (giorno senza ML, o rientro dell'ML) si
// prova a dare la mattina a chi l'ha fatta il giorno prima (o, in mancanza,
// il pomeriggio): spostandola da un collega se chi dà continuità quel giorno è
// libero, o scambiando la fascia se ha il pomeriggio. VALORE AGGIUNTO: la
// mossa si tiene SOLO se nient'altro peggiora — copertura, regole, weekend
// liberi, carico weekend e ogni altro termine del punteggio restano uguali o
// migliori; migliora solo la continuità.
export function rifinisciContinuita(anno:number, mese:number, ndim:number, medici:Medico[], c:ReturnType<typeof makeCtx>): number {
  if(c.BLOCCO_M<=0) return 0;
  const misura=()=>misuraTabellone(anno,mese,ndim,medici,c.T);
  let cur=misura(); let mosse=0;
  const altro=(x:MisuraTab)=>x.soft - x.contPen*PESI.cont;
  const mdc0=mdcViolCount(ndim,medici,c);
  const mlM=(g:number)=>c.ml.some(m=>c.gtB(m.id,g).some(s=>s.tipo==="M"));
  // Anche l'equilibrio mattine/pomeriggi fra gli MR (fuori dal punteggio) non
  // deve peggiorare.
  const sbilMP=()=>[...scartoMP(c).values()].reduce((q,v)=>q+Math.abs(v),0);
  let mp0=sbilMP();
  const soloAuto=(id:number,g:number,t:string)=>{ const sh=c.gt(id,g); return sh.length===1 && sh[0].tipo===t && !sh[0].man && !sh[0].sott ? sh[0] : null; };
  for(let iter=0; iter<60; iter++){
    if(scaduto()) break;
    let mossa=false;
    outer:
    for(let g=2; g<=ndim; g++){
      if(mlM(g) && mlM(g-1)) continue;
      const oggi=c.mrMdc.filter(m=>c.gt(m.id,g).some(s=>s.tipo==="M"));
      if(oggi.some(m=>c.gtB(m.id,g-1).some(s=>s.tipo==="M"))) continue;            // già piena
      const giaMin = oggi.some(m=>c.gtB(m.id,g-1).some(s=>s.tipo==="P"));
      const cand=c.mrMdc.filter(m=>!oggi.includes(m) && (c.gtB(m.id,g-1).some(s=>s.tipo==="M") || (!giaMin && c.gtB(m.id,g-1).some(s=>s.tipo==="P"))));
      for(const d of cand) for(const a of oggi){
        const slotA=soloAuto(a.id,g,"M"); if(!slotA) continue;
        const m0=c.mark();
        let ok=false;
        if(c.gt(d.id,g).length===0){
          c.st(a.id,g,[]);
          if(c.canR(d,g,"M") && c.mdcOk(d,g,"M")){ c.add(d.id,g,"M"); ok=c.gt(d.id,g).some(s=>s.tipo==="M"); }
        } else if(soloAuto(d.id,g,"P")){
          c.st(a.id,g,[]); c.st(d.id,g,[]);
          if(c.canR(d,g,"M") && c.mdcOk(d,g,"M")){ c.add(d.id,g,"M");
            if(c.gt(d.id,g).some(s=>s.tipo==="M") && c.canR(a,g,"P") && c.mdcOk(a,g,"P")){ c.add(a.id,g,"P"); ok=c.gt(a.id,g).some(s=>s.tipo==="P"); } }
        }
        if(!ok){ c.rollback(m0); continue; }
        const nx=misura();
        const mp1=sbilMP();
        if(nx.s<=cur.s && nx.wkScarto<=cur.wkScarto && nx.contPen<cur.contPen && altro(nx)<=altro(cur)+1e-9
           && mp1<=mp0+1e-9 && mdcViolCount(ndim,medici,c)<=mdc0){ cur=nx; mp0=mp1; mosse++; mossa=true; break outer; }
        c.rollback(m0);
      }
    }
    if(!mossa) break;
  }
  return mosse;
}

// ═══════════════════════════════════════════════════════════════════════════
// COMPATTATORE DEI DIURNI FERIALI (v0.3.28) — rifinitura di ORGANICITÀ
// ═══════════════════════════════════════════════════════════════════════════
// Problema misurato dall'harness multi-scenario: anche nei mesi facili il
// tabellone rilasciato contiene ~10-12 giorni di lavoro ISOLATI (libero-
// lavoro-libero) e altrettanti liberi "bucati" fra due giorni lavorati: turni
// legali ma frammentati, poco vivibili. La catena delle mattine (v0.3.17)
// struttura le M, ma i P e i riempimenti best-effort continuano a spargere
// giornate singole.
//
// Questo hill-climb sposta UNO slot diurno automatico (M o P, mai A/N/manuali/
// sottolineati, SOLO feriali) dal medico per cui quel giorno è un frammento a
// un collega per cui è ADIACENTE a giorni già lavorati (estende un blocco o
// salda un "libero bucato"). Ogni mossa è transazionale, stessa disciplina di
// riequilibraCaricoWeekend:
//   • punteggio DURO mai peggiorato (nessun buco/violazione/weekend);
//   • punteggio SOFT in calo (che ora include lavIso/quickPM: è l'oracolo che
//     giudica la mossa davvero più organica, non solo diversa);
//   • nessun nuovo MDC lasciato solo (mdcOk sull'intero sweep).
// Toccando solo i feriali non-festivi, il carico weekend (pesoSlot=0) e i
// weekend liberi restano BYTE PER BYTE invariati: l'organicità non può
// comprare frammentazione con l'equità.
export function compattaTurni(anno:number, mese:number, ndim:number, medici:Medico[], c:ReturnType<typeof makeCtx>): boolean {
  const misura = () => misuraTabellone(anno, mese, ndim, medici, c.T);
  let cur = misura(); let migliorato = false;
  const mdc0 = mdcViolCount(ndim, medici, c);
  const lavora = (id:number,g:number) => c.lavoraGiorno(id,g);
  for(let iter=0; iter<80 && (cur.lavIso>0 || cur.quickPM>0); iter++){
    if(scaduto()) break;
    let mossa = false;
    outer:
    for(const g of c.feriali){
      for(const o of c.att){
        // L'ML fa SOLO mattine: una mattina tolta non la recupera con P o N,
        // quindi resterebbe sotto obiettivo (misurato: 1° giugno isolato dal
        // festivo del 2 → ML a 24/25 con la mattina libera). Mai donatore.
        if(o.stato==="ML") continue;
        const sh = c.gt(o.id,g);
        // slot donabile: UNICO turno non-SPEC della giornata, M o P puro,
        // automatico e non sottolineato (le varianti sott sono scelte utente).
        const slot = sh.find(s=>["M","P"].includes(s.tipo) && !s.man && !s.sott);
        if(!slot) continue;
        if(sh.some(s=>!SPEC.includes(s.tipo) && s!==slot)) continue;
        // il giorno è un frammento per o? (isolato, o coda di un rientro rapido)
        const isolato = !lavora(o.id,g-1) && !(g+1<=ndim && lavora(o.id,g+1));
        const rientro = slot.tipo==="P" && g+1<=ndim && c.gt(o.id,g+1).some(s=>["M","A"].includes(s.tipo));
        if(!isolato && !rientro) continue;
        const f = slot.tipo as "M"|"P";
        // riceventi: giornata libera, con lavoro adiacente (estende/salda)
        const ric = c.att.filter(u=>u.id!==o.id && !c.haQ(u.id,g)
                                  && (lavora(u.id,g-1) || (g+1<=ndim && lavora(u.id,g+1))))
                         .sort((a,b)=>c.cnt(a.id)-c.cnt(b.id));
        for(const u of ric){
          const m0 = c.mark();
          c.st(o.id, g, sh.filter(s=>s!==slot));
          if(!c.canR(u,g,f) || !c.mdcOk(u,g,f)){ c.rollback(m0); continue; }
          c.add(u.id,g,f);
          if(!c.gt(u.id,g).some(s=>s.tipo===f && !s.man)){ c.rollback(m0); continue; }
          const nx = misura();
          // wkScarto non può cambiare (mosse solo feriali) ma il guard resta
          // come rete di sicurezza; l'oracolo della mossa è il soft.
          if(nx.s<=cur.s && nx.wkScarto<=cur.wkScarto && nx.soft<cur.soft
             && mdcViolCount(ndim,medici,c)<=mdc0){
            cur=nx; mossa=true; migliorato=true; break outer;
          }
          c.rollback(m0);
        }
      }
    }
    if(!mossa) break;
  }
  return migliorato;
}

// ─── RIFINITURA: eseguita UNA volta sul tabellone vincente ───────────────────
export function rifinituraFinale(
  anno:number, mese:number, ndim:number, medici:Medico[], ex:TurniMese,
  turniIn:TurniMese, msUC=1200,
): Risultato {
  const misura = (t:TurniMese) => misuraTabellone(anno, mese, ndim, medici, t);
  let bestT = turniIn, bestM = misura(turniIn);
  // Adozione simmetrica, stesso metro di registra(). (La vecchia "adozione
  // asimmetrica" per i tabelloni aggressivi è rimossa: da quando l'ultima
  // chance è un'ALTERNATIVA proposta in UI e mai adottata d'ufficio, quel
  // ramo non era più raggiungibile.)
  const prova = (turni:TurniMese) => {
    const m = misura(turni);
    // Stessa adozione gerarchica di registra(): duro, poi wkScarto, poi soft.
    if(m.s < bestM.s || (m.s === bestM.s && (m.wkScarto < bestM.wkScarto
       || (m.wkScarto === bestM.wkScarto && m.soft < bestM.soft)))){ bestT=turni; bestM=m; }
  };
  // NB: s===0 ⇒ buchi=0 ∧ wkDef=0 ⇒ sui tabelloni perfetti non si esegue nulla
  // (equivale al vecchio guard `!perfetto &&`).

  // ── MDC SOLO IN AMBULATORIO (v0.3.37) ───────────────────────────────────
  // Sempre, anche sui tabelloni perfetti: sposta l'ambulatorio di un MDC
  // rimasto senza colleghi nella sua fascia. La validazione ora lo segnala,
  // quindi prova() adotta la correzione quando riduce i problemi.
  if(bestM.probs.some(p=>p.includes("MDC da solo"))){
    try{
      const copia = cloneT(bestT);
      const c = makeCtx(anno, mese, ndim, medici, copia);
      if(sistemaMdcAmb(c)>0) prova(copia);
    }catch(_){ /* si tiene il best già trovato */ }
  }

  // ── RIPARAZIONE LOCALE (LNS) ────────────────────────────────────────────
  // Prima dell'ultima chance: si prova a RIPARARE il miglior tentativo invece
  // di rigenerare da capo. Svuota una finestra di ±2 giorni attorno a ogni
  // buco colmabile e la risolve con risolviCluster a budget pieno, lasciando
  // intatto tutto il resto del tabellone. Lavora su una copia: si adotta solo
  // se prova() la giudica migliore (i buchi possono solo diminuire, il costo
  // massimo è qualche weekend libero — che il recupero sotto e il peso
  // 1000-contro-10 di misura rendono comunque un buon affare).
  // DEADLINE (fix v0.3.28): ogni passo di rifinitura ha un tetto di tempo REALE
  // (prima riparaBuchi a 200k nodi da solo poteva superare i 30 s), scalato
  // sul budget msUC così una richiesta breve resta breve davvero.
  const capMs = (ms:number) => Math.max(400, Math.min(ms, msUC));
  if(bestM.buchi>0){
    try{
      const copia = cloneT(bestT);
      const c = makeCtx(anno, mese, ndim, medici, copia);
      if(conDeadline(Date.now()+capMs(1500), ()=>riparaBuchi(c, 424243, ENG.REBAL_NODES))) prova(copia);
    }catch(_){ /* si tiene il best già trovato */ }
  }

  // ── TAPPABUCHI (v0.3.37) ─────────────────────────────────────────────────
  // Dopo la riparazione per finestre (tutto-o-niente) restano spesso celle
  // coperibili singolarmente: le si copre con inserimenti legali che non
  // tolgono weekend liberi a nessuno. Adottato solo se il punteggio migliora.
  if(bestM.buchi>0){
    try{
      const copia = cloneT(bestT);
      const c = makeCtx(anno, mese, ndim, medici, copia);
      if(tappaBuchi(c)>0) prova(copia);
    }catch(_){ /* si tiene il best già trovato */ }
  }

  // ── RECUPERO WEEKEND FINALE (sul PRIMARIO) ──────────────────────────────
  // Weekend liberi mancanti → ultimo riequilibrio col BUDGET NODI PIENO.
  // Anticipato PRIMA dell'ultima chance: così il primario è già il migliore
  // possibile quando lo si confronta con la variante, e il "costo weekend"
  // mostrato all'utente è calcolato in modo equo.
  if(bestM.wkDef>0){
    try{
      const copia = cloneT(bestT);
      const c = makeCtx(anno, mese, ndim, medici, copia);
      if(conDeadline(Date.now()+capMs(1200), ()=>riequilibraWeekendLiberi(c))) prova(copia);
    }catch(_){ /* si tiene il best già trovato */ }
  }

  // ── EQUALIZZAZIONE CARICO WEEKEND (v0.3.27) ─────────────────────────────
  // Con la copertura e i weekend liberi ormai a posto, si livella il CARICO
  // weekend fra i portatori: sposta gli slot festivi da chi è sopra la
  // forchetta a chi è sotto (spesso l'MDC, che sale alla sua capacità e
  // scarica gli MR). Lavora su copia e adotta via prova(): non introduce mai
  // buchi né violazioni (mdcOk compreso) e non peggiora il punteggio.
  if(bestM.wkScarto>0){
    try{
      const copia = cloneT(bestT);
      const c = makeCtx(anno, mese, ndim, medici, copia);
      if(conDeadline(Date.now()+capMs(1200), ()=>riequilibraCaricoWeekend(anno, mese, ndim, medici, c))) prova(copia);
    }catch(_){ /* si tiene il best già trovato */ }
  }

  // ── EQUITÀ NOTTI FRA GLI MR (v0.3.38) ───────────────────────────────────
  // Prima della compattazione (che lavora sui diurni attorno alle notti).
  try{
    const copia = cloneT(bestT);
    const c = makeCtx(anno, mese, ndim, medici, copia);
    if((scartoNotti(c)>0.3 || ENG.STORICO_EQ) && conDeadline(Date.now()+capMs(1200), ()=>riequilibraNotti(anno, mese, ndim, medici, c))) prova(copia);
  }catch(_){ /* si tiene il best già trovato */ }

  // ── COMPATTAZIONE DEI DIURNI (v0.3.28) ──────────────────────────────────
  // A copertura, regole, weekend e carichi ormai stabilizzati, si riducono i
  // frammenti: giorni di lavoro isolati e rientri rapidi P→M migrano verso i
  // blocchi. Lavora su copia e adotta via prova(): mai un buco o una
  // violazione in cambio, e i weekend non vengono toccati (solo feriali).
  if(bestM.lavIso>0 || bestM.quickPM>0){
    try{
      const copia = cloneT(bestT);
      const c = makeCtx(anno, mese, ndim, medici, copia);
      if(conDeadline(Date.now()+capMs(1200), ()=>compattaTurni(anno, mese, ndim, medici, c))) prova(copia);
    }catch(_){ /* si tiene il best già trovato */ }
  }

  // ── EQUILIBRIO MATTINE / POMERIGGI FRA GLI MR (v0.3.38) ─────────────────
  // Scambi di fascia nello stesso giorno: riequilibraMP garantisce da sé che
  // copertura, regole, weekend e rientri rapidi non peggiorino.
  try{
    const copia = cloneT(bestT);
    const c = makeCtx(anno, mese, ndim, medici, copia);
    if(conDeadline(Date.now()+capMs(800), ()=>riequilibraMP(anno, mese, ndim, medici, c))>0){ bestT = copia; bestM = misura(copia); }
  }catch(_){ /* si tiene il best già trovato */ }

  // ── CONTINUITÀ NEI GIORNI SENZA ML (v0.3.40) ────────────────────────────
  // Valore aggiunto: rifinisciContinuita tiene una mossa solo se nient'altro
  // del punteggio peggiora.
  {
    try{
      const copia = cloneT(bestT);
      const c = makeCtx(anno, mese, ndim, medici, copia);
      if(conDeadline(Date.now()+capMs(800), ()=>rifinisciContinuita(anno, mese, ndim, medici, c))>0){ bestT = copia; bestM = misura(copia); }
    }catch(_){ /* si tiene il best già trovato */ }
  }

  // ── ML FINO ALL'OBIETTIVO (v0.3.37) ─────────────────────────────────────
  // Ultimo ritocco: l'ML fa solo mattine, e ogni mattina che un collega gli ha
  // "preso" è un turno che non recupera. Adottato se non peggiora copertura,
  // regole ed equità weekend (il soft può salire di poco: priorità all'ML).
  if(medici.some(m=>m.stato==="ML")){
    try{
      const copia = cloneT(bestT);
      const c = makeCtx(anno, mese, ndim, medici, copia);
      if(completaML(c)>0){
        const m = misura(copia);
        if(m.s <= bestM.s && m.wkScarto <= bestM.wkScarto){ bestT = copia; bestM = m; }
      }
    }catch(_){ /* si tiene il best già trovato */ }
  }

  // ── ULTIMA CHANCE COME ALTERNATIVA (non adottata d'ufficio) ─────────────
  // La generazione rilascia SEMPRE il primario "sicuro". L'ultima chance —
  // che per coprire di più spende weekend liberi — viene calcolata a parte e,
  // solo se copre STRETTAMENTE più celle del primario, esposta come variante
  // con il suo delta (celle guadagnate, weekend persi per medico). Decide
  // l'utente in UI. Sui mesi in cui i buchi sono in realtà impossibili,
  // l'ultima chance non copre di più → nessuna variante, nessuna domanda.
  let alternativaUC: AlternativaUC | undefined;
  if(bestM.buchi>0){
    try{
      const r = generaConUltimaChance(anno, mese, ndim, medici, ex, Math.max(1200, msUC));
      // Anche la variante rispetta la priorità dell'ML sulle sue mattine
      // (scambi 1 a 1 o posti liberi: copertura e regole invariate).
      if(medici.some(m=>m.stato==="ML")) completaML(makeCtx(anno, mese, ndim, medici, r.turni));
      const mUC = misuraTabellone(anno, mese, ndim, medici, r.turni);
      if(mUC.buchi < bestM.buchi){                 // copre STRETTAMENTE di più
        alternativaUC = costruisciAlternativa(anno, mese, ndim, medici, bestT, r.turni, r.problemi);
      }
    }catch(_){ /* nessuna alternativa: si rilascia solo il primario */ }
  }

  const res = wrapRisultato(bestT, bestM.probs);
  if(alternativaUC) res.alternativaUC = alternativaUC;

  // ── DIAGNOSI CAUSALE (v0.3.13) ──────────────────────────────────────────
  // Solo sui tabelloni rilasciati CON buchi o ambulatori scoperti: analisi
  // controfattuale per finestre che indica il VERO blocco (cluster di giorni,
  // vincolo determinante, cella-collo di bottiglia) invece del solo sintomo
  // finale. In sola lettura, budget di tempo proprio: mai un rallentamento
  // percettibile, mai un effetto sulla generazione. Un errore qui non deve
  // mai far perdere il tabellone: try/catch e si rilascia senza diagnosi.
  if(bestM.buchi>0 || bestM.probs.some(p=>/ambulatorio.* mancante$/.test(p))){
    try{ res.causale = conDeadline(Date.now()+2500, ()=>diagnosiCausale(anno, mese, ndim, medici, bestT, { maxMs: 1500 })); }catch(_){}
  }
  return res;
}

// API invariata: cerca + rifinitura (percorso sincrono / fallback senza Worker).
export function generaMigliorTentativo(anno:number, mese:number, ndim:number, medici:Medico[], ex:TurniMese, maxMs=12000): Risultato {
  const t0 = Date.now();
  const { turni, top, tentativi, conteggi } = cercaMigliorTentativo(anno, mese, ndim, medici, ex, maxMs);
  const res = rifinituraFinale(anno, mese, ndim, medici, ex, turni, Math.max(1200, t0 + maxMs - Date.now()));
  const out = rifinisciCandidati(anno, mese, ndim, medici, ex, turni, top, res, t0 + maxMs + 1500);
  out.diagnosi = { tentativi, conteggi };
  return out;
}

/** Rifinisce anche i candidati alternativi e tiene il MIGLIORE FINALE.
 *  MONOTONA per costruzione: parte dal risultato del primario e lo sostituisce
 *  solo se `cmpMis` è STRETTAMENTE migliore — non può mai peggiorare l'esito.
 *  Guardia: solo se il primario rifinito non ha buchi — con buchi la rifinitura
 *  attiva l'ultima chance, che è costosa, e moltiplicarla non è accettabile.
 *  `limite` è un muro di wall-clock: si smette di provare candidati quando è
 *  superato e ogni singola rifinitura riceve solo il tempo che resta, così il
 *  budget promesso al chiamante resta un tetto reale. */
export function rifinisciCandidati(
  anno:number, mese:number, ndim:number, medici:Medico[], ex:TurniMese,
  turniBase:TurniMese, cand:{turni:TurniMese;m:MisuraTab}[], resBase:Risultato, limite:number,
): Risultato {
  let bestRes = resBase;
  let bestM = misuraTabellone(anno, mese, ndim, medici, resBase.turni);
  if(bestM.buchi>0) return bestRes;                 // mai moltiplicare l'ultima chance
  for(const c of cand){
    if(c.turni===turniBase) continue;
    if(c.m.buchi>0) continue;                       // idem: candidato con buchi → salta
    const resta = limite - Date.now();
    if(resta < 300) break;
    try{
      const r = rifinituraFinale(anno, mese, ndim, medici, ex, c.turni, Math.min(1200, resta));
      const m = misuraTabellone(anno, mese, ndim, medici, r.turni);
      if(cmpMis(m, bestM)<0){ bestRes=r; bestM=m; }
    }catch(_){ /* un candidato che esplode non deve far perdere il primario */ }
  }
  return bestRes;
}

// ═══════════════════════════════════════════════════════════════════════════
// PULSANTE 2 — COMPLETA OBIETTIVI MENSILI
// ═══════════════════════════════════════════════════════════════════════════
export function completaObiettivi(anno:number, mese:number, ndim:number, medici:Medico[], ex:TurniMese){
  const T = cloneT(ex);
  const ctx = makeCtx(anno, mese, ndim, medici, T);
  const { feriali, ml, mrMdc, byL, add, canR, mdcOk, cf, nmn, npn,
          haM, haP, haN, haQ, cnt, canAssDist, canAssSett, gt } = ctx;
  // M VERA adiacente: per la preferenza di consecutività A e 1 non contano
  // (isMatt li include, ma non sono continuità di reparto).
  const haMR = (id:number,g:number) => gt(id,g).some(s=>s.tipo==="M");
  const mattineML = ctx.giorniArr.filter(g=>!ctx.isSp(g));   // lun–sab non festivi

  // ── M: privilegia sequenze di mattine consecutive ──
  // ML per primo (v0.3.37): la mattina è l'unico turno che può fare, gli
  // altri possono completare con pomeriggi e notti.
  // EQUILIBRIO MATTINE/POMERIGGI ALL'ASSEGNAZIONE (v0.3.38): per gli MR, a
  // ogni turno si sceglie la fascia in cui il medico è più indietro rispetto
  // alla squadra (quota di mattine degli MR), poi l'altra se la prima non ha
  // posti legali. Nessun turno già assegnato viene spostato.
  const mr = mrMdc.filter(m=>m.stato==="MR");
  const conta = (id:number) => { let M=0,P=0; for(let g=1; g<=ndim; g++){ const sh=gt(id,g); if(sh.some(s=>s.tipo==="M"||s.tipo==="A")) M++; if(sh.some(s=>s.tipo==="P"||s.tipo==="Ap")) P++; } return {M,P}; };
  const lavora = (id:number,g:number) => g>=1 && g<=ndim && ctx.lavoraGiorno(id,g);
  const candMatt = (m:Medico, giorniM:number[]) => {
    const cand = giorniM.filter(g=>!haQ(m.id,g)&&cf(g,"M")<nmn(g).mx&&canR(m,g,"M")&&mdcOk(m,g,"M"));
    cand.sort((a,b)=>{
      const ca=(haMR(m.id,a-1)||haMR(m.id,a+1))?0:1;
      const cb=(haMR(m.id,b-1)||haMR(m.id,b+1))?0:1;
      return ca-cb || a-b;
    });
    return cand;
  };
  const candPom = (m:Medico) => {
    const cand = feriali.filter(g=>{
      if(haP(m.id,g)||haN(m.id,g)) return false;
      if(cf(g,"P")>=npn(g).mx) return false;
      if(haM(m.id,g)) return canR(m,g,"ASS") && canAssSett(m.id,g) && canAssDist(m.id,g);
      return !haQ(m.id,g) && canR(m,g,"P");
    });
    // prima i giorni attaccati ad altri giorni lavorati (niente giorni isolati)
    cand.sort((a,b)=>{
      const ca=(haM(m.id,a)||lavora(m.id,a-1)||lavora(m.id,a+1))?0:1;
      const cb=(haM(m.id,b)||lavora(m.id,b-1)||lavora(m.id,b+1))?0:1;
      return ca-cb || a-b;
    });
    return cand;
  };
  // ML come prima (per primo, solo mattine, fino all'obiettivo). MR e MDC A
  // TURNO (v0.3.39): un turno alla volta a chi è più lontano dal suo
  // obiettivo, MDC alla pari degli MR. Prima si riempiva un medico fino
  // all'obiettivo e poi il successivo (MDC per primo): nei mesi con posti
  // insufficienti i primi arrivavano a obiettivo e gli ultimi restavano
  // indietro di 8-10 turni.
  // Un turno a un MR: la fascia in cui è più indietro rispetto alla quota di
  // mattine della squadra, altrimenti l'altra. false = nessun posto legale.
  const assegnaMR = (m:Medico): boolean => {
    const tot = mr.reduce((q,x)=>{ const c=conta(x.id); return {M:q.M+c.M, T:q.T+c.M+c.P}; },{M:0,T:0});
    const R = tot.T ? tot.M/tot.T : 0.5;
    const me = conta(m.id);
    const vuoleP = me.M+me.P>0 && me.M/(me.M+me.P) > R;
    const cM = candMatt(m, feriali), cP = candPom(m);
    const [f, cand] = vuoleP ? (cP.length ? ["P",cP] : ["M",cM]) : (cM.length ? ["M",cM] : ["P",cP]);
    if(!cand.length) return false;
    const c0 = cnt(m.id);
    add(m.id,cand[0],f as "M"|"P");
    return cnt(m.id)!==c0;                 // false se le guardie di add rifiutano
  };
  for(const m of byL(ml)){
    // Per l'ML anche il SABATO non festivo: è una sua mattina possibile, e non
    // ha weekend liberi da difendere (fuori dall'equità weekend).
    const giorniM = m.stato==="ML" ? mattineML : feriali;
    while(cnt(m.id)<m.obiettivo){
      const cand = candMatt(m, giorniM);
      if(cand.length===0) break;
      add(m.id,cand[0],"M");
    }
  }
  {
    const fermi = new Set<number>();
    for(let guard=0; guard<5000; guard++){
      const pool = byL(mrMdc).filter(m=>!fermi.has(m.id) && cnt(m.id)<m.obiettivo)
        .sort((a,b)=>(b.obiettivo-cnt(b.id))-(a.obiettivo-cnt(a.id)));
      if(!pool.length) break;
      const m = pool[0];
      let ok: boolean;
      if(m.stato==="MDC"){
        // l'MDC in questa passata fa mattine (dove il minimo è 2: mai solo);
        // i pomeriggi da secondo medico li riceve nelle passate successive
        const cM = candMatt(m, feriali), c0 = cnt(m.id);
        if(cM.length) add(m.id,cM[0],"M");
        ok = cnt(m.id)!==c0;
      } else ok = assegnaMR(m);
      // Chi non ha posti ora può averne dopo (l'MDC trova un collega da
      // affiancare quando un MR prende una mattina): a ogni assegnazione
      // riuscita tutti rientrano nel giro.
      if(ok) fermi.clear(); else fermi.add(m.id);
    }
  }

  // ── P: solo nei giorni in cui il medico ha già una M (turno associato) ──
  for(const m of byL(mrMdc)){
    for(const g of feriali){
      if(cnt(m.id)>=m.obiettivo) break;
      if(!haM(m.id,g)) continue;
      if(haP(m.id,g)||haN(m.id,g)) continue;
      if(cf(g,"P")>=npn(g).mx) continue;
      if(!canAssSett(m.id,g)) continue;
      if(!canR(m,g,"ASS")||!mdcOk(m,g,"P")||!canAssDist(m.id,g)) continue;
      add(m.id,g,"P");
    }
  }

  // ── 2ª PASSATA: completa i feriali mancanti fino all'obiettivo mensile ──
  // I P possono essere assegnati anche da soli. Si assegna ai medici ancora
  // sotto obiettivo (i più "scoperti" per primi) privilegiando i giorni sotto
  // il minimo giornaliero.
  const sottoMin = (g:number,f:string) => f==="M" ? cf(g,"M")<nmn(g).mn : cf(g,"P")<npn(g).mn;
  let prog2 = true, guard = 0;
  while(prog2 && guard++ < 1000){
    prog2 = false;
    const pool = [...ml, ...mrMdc]
      .filter(m=>cnt(m.id)<m.obiettivo)
      .sort((a,b)=>((a.stato==="ML"?0:1)-(b.stato==="ML"?0:1)) || (b.obiettivo-cnt(b.id))-(a.obiettivo-cnt(a.id)));
    for(const m of pool){
      if(cnt(m.id)>=m.obiettivo) continue;

      // 1) Mattina su un feriale libero, entro il massimo giornaliero.
      const candM = (m.stato==="ML" ? mattineML : feriali).filter(g=>!haQ(m.id,g)&&cf(g,"M")<nmn(g).mx&&canR(m,g,"M")&&mdcOk(m,g,"M"));
      if(candM.length){
        candM.sort((a,b)=>((sottoMin(a,"M")?0:1)-(sottoMin(b,"M")?0:1)) || a-b);
        add(m.id,candM[0],"M"); prog2=true; continue;
      }

      // 2) Pomeriggio: associato (se quel giorno ha già la M) oppure da solo.
      if(m.stato!=="ML"){
        const candP = feriali.filter(g=>{
          if(haP(m.id,g)||haN(m.id,g)) return false;
          if(cf(g,"P")>=npn(g).mx) return false;
          if(!mdcOk(m,g,"P")) return false;
          if(haM(m.id,g)) return canR(m,g,"ASS") && canAssSett(m.id,g);               // associato
          return canR(m,g,"P");                                                      // singolo
        });
        if(candP.length){
          candP.sort((a,b)=>((sottoMin(a,"P")?0:1)-(sottoMin(b,"P")?0:1)) || a-b);
          add(m.id,candP[0],"P"); prog2=true; continue;
        }
      }

      // 3) Mattina ASSOCIATA (v0.3.52): nei giorni in cui il medico ha già il
      //    POMERIGGIO. Prima si costruivano le giornate piene solo nel verso
      //    M→P (P aggiunta a chi ha la M): un medico col solo P in un giorno
      //    con la mattina libera restava sotto obiettivo anche se la M era
      //    ammessa da tutte le regole. Ultima scelta: entra in gioco solo se
      //    non c'è nessun'altra mattina o pomeriggio possibile.
      if(m.stato!=="ML"){
        const candMA = feriali.filter(g=>haP(m.id,g) && !haM(m.id,g) && !haN(m.id,g)
          && cf(g,"M")<nmn(g).mx && canR(m,g,"M") && mdcOk(m,g,"M") && canAssSett(m.id,g) && canAssDist(m.id,g));
        if(candMA.length){
          candMA.sort((a,b)=>((sottoMin(a,"M")?0:1)-(sottoMin(b,"M")?0:1)) || a-b);
          const c0 = cnt(m.id);
          add(m.id,candMA[0],"M");
          if(cnt(m.id)!==c0){ prog2=true; continue; }
        }
      }
    }
  }

  // ESITO LEGGIBILE (v0.3.37): chi resta sotto obiettivo e se il motivo è
  // strutturale (mattine e pomeriggi feriali già al MASSIMO del pannello
  // Regole). Prima la UI diceva sempre "Obiettivi completati!", anche con
  // metà dei medici a -5.
  const rimasti = [...ml, ...mrMdc]
    .filter(m=>cnt(m.id)<m.obiettivo)
    .map(m=>({ id:m.id, nome:m.nome, mancano:m.obiettivo-cnt(m.id) }));
  let postiLiberi = 0;
  for(const g of feriali) postiLiberi += Math.max(0,nmn(g).mx-cf(g,"M")) + Math.max(0,npn(g).mx-cf(g,"P"));
  return { turni: pulisciT(T), rimasti, postiLiberi };
}

// ═══════════════════════════════════════════════════════════════════════════
// ROTAZIONE AMBULATORIO — indice successivo derivato dal tabellone ACCETTATO
// La UI lo chiama sul risultato adottato e persiste il valore: la rotazione
// avanza SOLO in base a ciò che è stato davvero pubblicato, non ai tentativi
// scartati. Semantica: l'ultimo giorno d'ambulatorio feriale con una A
// automatica determina il prossimo punto di partenza (indice dell'assegnatario
// + 1). Nessuna A automatica nel mese → l'indice resta quello di partenza.
// I giorni d'ambulatorio vengono dalle REGOLE correnti (default martedì).
// ═══════════════════════════════════════════════════════════════════════════
export function calcAmbRotNext(turni:TurniMese, medici:Medico[], anno:number, mese:number, ndim:number, start:number){
  // Stessa lista del cursore della fase: abilitati ad ALMENO un ambulatorio.
  const ambs = getRegole().ambulatori ?? [];
  const ab = medici.filter(m=>abilitatoQualche(m,ambs));
  if(ab.length===0) return start;
  let next = ((start % ab.length) + ab.length) % ab.length;
  for(let g=1; g<=ndim; g++){
    if(isHol(anno,mese,g)) continue;                     // solo giorni d'ambulatorio feriali
    // Stesso ordine della fase: ambulatori in ordine di lista, A poi Ap.
    for(const sl of slotAmbGiorno(ambs, dowOf(anno,mese,g), g, ndim)){
      for(let i=0;i<ab.length;i++){
        if((turni[ab[i].id]?.[g]?.t||[]).some(s=>s.tipo===sl.cod && ambIdDi(s)===sl.amb && !s.man)){ next=(i+1)%ab.length; break; }
      }
    }
  }
  return next;
}
