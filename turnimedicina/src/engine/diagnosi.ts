import type { Medico, TurniMese, Regole } from "./types";
import { DF, dowOf, isSabN, isDomN, isFestivo } from "./date";
import { isMatt, isPom, isNot, SPEC, isLicenza, escludeFascia, compagnoMDC, affiancaMDC } from "./turni";
import { getRegole, tettoNotti } from "./regole";
import { calcolaBilancio } from "./bilancio";

// ─── DIAGNOSI STATICA (v0.3.10) ───────────────────────────────────────────────
// Certificati di IMPOSSIBILITÀ calcolati dai soli fatti IMMOVIBILI del mese:
// turni manuali, X, assenze, stati dei medici, regole correnti. Non guarda mai
// i turni automatici: il verdetto vale per QUALSIASI generazione, presente o
// futura, finché i manuali non cambiano.
//
// Principio di correttezza: la capacità viene sempre SOVRASTIMATA (si ignorano
// i vincoli multi-giorno del motore: distanza associati, max consecutivi,
// catene di notti, riposo dopo notti AUTOMATICHE, coda del mese precedente).
// Se perfino la capacità sovrastimata non basta, l'impossibilità è dimostrata.
// Il viceversa NON vale: una cella senza certificato può comunque risultare
// incopribile per interazioni fra giorni — quella è la parte EMPIRICA
// (DiagnosiGen, accumulata dal multi-tentativo in genera.ts).
//
// Modulo puro e in sola lettura: non modifica i turni, non tocca ENG, non
// influenza in alcun modo la generazione.

export interface CertCella  { g:number; f:"M"|"P"|"N"; disp:number; min:number; motivo:string }
export interface CertGiorno { g:number; richiesti:number; max:number; nomi:string[]; motivo:string }
export interface CertMese   { tipo:"notti"; richieste:number; capacita:number; motivo:string }
/** Bilancio negativo del mese (v0.3.37): NON è un certificato (il motore può
 *  sforare l'obiettivo di 1 con una notte), ma spiega la causa più comune dei
 *  buchi nei mesi di ferie. */
export interface AvvisoBilancio { servono:number; disponibili:number; motivo:string }
export interface DiagnosiStatica { celle:CertCella[]; giorni:CertGiorno[]; mese:CertMese[]; bilancio?:AvvisoBilancio }

const gLbl = (anno:number, mese:number, g:number) => `${DF[dowOf(anno,mese,g)].slice(0,3)} ${g}`;

export function diagnosiStatica(
  anno:number, mese:number, ndim:number, medici:Medico[], turni:TurniMese,
  regole?: Regole,
): DiagnosiStatica {
  const REG = regole ?? getRegole();
  const gt  = (id:number,g:number) => turni[id]?.[g]?.t || [];
  // SOLO manuali: i turni automatici non sono fatti immovibili.
  const man = (id:number,g:number) => gt(id,g).filter(s=>s.man);

  const dw   = (g:number) => dowOf(anno,mese,g);
  const isSp = (g:number) => isDomN(dw(g))||isFestivo(anno,mese,g);
  const isS  = (g:number) => isSabN(dw(g));
  const fb   = (g:number) => isSp(g)?REG.fabb.fest:isS(g)?REG.fabb.sab:REG.fabb.fer;

  const haX      = (id:number,g:number) => man(id,g).some(s=>s.tipo==="X");
  // ESCLUSIONI PER FASCIA (v0.3.30): come in ctx, ma sui SOLI manuali (qui è
  // tutto manuale per definizione: X/Xm/Xp/Xn si inseriscono solo a mano).
  // Esentati dalle notti (v0.3.59): come una Xn ogni giorno.
  const esentiN  = new Set(medici.filter(m=>m.noNotti===true && (m.stato==="MR"||m.stato==="MDC")).map(m=>m.id));
  const esclF    = (id:number,g:number,f:"M"|"P"|"N") => (f==="N" && esentiN.has(id)) || man(id,g).some(s=>escludeFascia(s.tipo,f));
  const assenza  = (id:number,g:number) => man(id,g).some(s=>isLicenza(s.tipo));
  // Notte manuale ai fini del riposo: come manNight in ctx, include il codice PS "3".
  const manNotte = (id:number,g:number) => g>=1 && man(id,g).some(s=>isNot(s.tipo));
  const manMside = (id:number,g:number) => man(id,g).some(s=>isMatt(s.tipo));   // M, A, 1
  const manPside = (id:number,g:number) => man(id,g).some(s=>isPom(s.tipo));    // P, 2
  // Copertura del fabbisogno: contano SOLO i tipi esatti M/P/N (come cf in ctx),
  // di CHIUNQUE, MPS compresi.
  const covMan = (g:number,f:"M"|"P"|"N") =>
    medici.reduce((n,m)=>n+(man(m.id,g).some(s=>s.tipo===f)?1:0),0);
  // Compagni manuali per la regola MDC (stesse liste di mdcOk in ctx).
  const compagnoMan = (g:number, f:"M"|"P"|"N", escl:number) => medici.some(m=>{
    if(m.id===escl || !affiancaMDC(m)) return false;          // un altro MDC non affianca (v0.3.48)
    return man(m.id,g).some(s=>compagnoMDC(s,f,REG.psAff));
  });

  // Opzioni statiche di UN medico in UN giorno (capacità sovrastimata: la
  // distanza degli associati e i vincoli multi-giorno automatici sono ignorati
  // DI PROPOSITO — vedi principio di correttezza in testa al file).
  type Opz = "M"|"P"|"MP"|"N";
  const opzioni = (m:Medico, g:number): Opz[] => {
    if(m.stato==="MPS") return [];                         // MPS: mai in generazione
    if(haX(m.id,g) || assenza(m.id,g)) return [];
    // PS 1/2 in altro ospedale che occupa la giornata (v0.3.46).
    if(REG.psEstGiornata && man(m.id,g).some(s=>s.est && (s.tipo==="1"||s.tipo==="2"))) return [];
    if(manNotte(m.id,g)) return [];                        // notte manuale oggi: giornata piena
    if(manNotte(m.id,g-1)) return [];                      // g+1 di una notte immovibile: riposo
    // g+2 di una notte immovibile: M vietata, SALVO regola mattinaDopoNotte
    // (che il riposo esteso neutralizza, come in ctx).
    const noM = manNotte(m.id,g-2) && !(REG.mattinaDopoNotte && !REG.riposoEsteso);
    if(manNotte(m.id,g-2) && REG.riposoEsteso) return [];  // riposo esteso: g+2 completamente libero
    const hasM = manMside(m.id,g), hasP = manPside(m.id,g);
    if(hasM && hasP) return [];                            // giornata già piena (anche 1+2, 1+P, M+2)
    // Esclusioni parziali: filtro FINALE sulle opzioni, così ogni ramo (ML,
    // MDC, MR, completamento) resta scritto com'era e non c'è modo di
    // dimenticarne uno. "MP" cade se cade una qualsiasi delle due metà.
    const filtra = (o:Opz[]): Opz[] => o.filter(x =>
      x==="MP" ? (!esclF(m.id,g,"M") && !esclF(m.id,g,"P")) : !esclF(m.id,g,x));
    if(hasM) return filtra(["P"]);                         // completamento a giornata piena
    if(hasP) return filtra(noM ? [] : ["M"]);
    if(m.stato==="ML") return filtra((isSp(g)||noM) ? [] : ["M"]); // ML: solo mattine feriali/sabato
    if(m.stato==="MDC"){
      const okM = !noM && (fb(g).mMax>=2 || compagnoMan(g,"M",m.id));
      const okP = fb(g).pMax>=2 || compagnoMan(g,"P",m.id);
      const okN = compagnoMan(g,"N",m.id);                 // MDC di notte solo con un "3"/N altrui
      const out:Opz[]=[]; if(okM) out.push("M"); if(okP) out.push("P");
      if(okM&&okP) out.push("MP"); if(okN) out.push("N");
      return filtra(out);
    }
    return filtra(noM ? ["P","N"] : ["M","P","MP","N"]);   // MR
  };

  const celle:  CertCella[]  = [];
  const giorni: CertGiorno[] = [];

  for(let g=1; g<=ndim; g++){
    const needM = Math.max(0, fb(g).mMin - covMan(g,"M"));
    const needP = Math.max(0, fb(g).pMin - covMan(g,"P"));
    const needN = Math.max(0, 1          - covMan(g,"N"));
    const tot = needM+needP+needN;
    if(tot===0) continue;
    const attivi = medici.filter(m=>opzioni(m,g).length>0);
    const nomi = attivi.map(m=>m.nome.split(" ").pop() as string);

    // ── Certificato di CELLA: disponibili per la singola fascia < minimo ──
    const dispF = (f:"M"|"P"|"N") =>
      attivi.filter(m=>opzioni(m,g).some(o=>o===f||(f!=="N"&&o==="MP"))).length;
    for(const [f,need] of [["M",needM],["P",needP],["N",needN]] as ["M"|"P"|"N",number][]){
      if(need<=0) continue;
      const d = dispF(f);
      if(d < need){
        const FL = { M:"le mattine", P:"i pomeriggi", N:"la notte" }[f];
        celle.push({ g, f, disp:d, min:need, motivo:
          d===0 ? `${gLbl(anno,mese,g)}: nessun medico disponibile per ${FL}`
                : `${gLbl(anno,mese,g)}: solo ${d} disponibil${d===1?"e":"i"} per ${FL} (ne servono ${need})` });
      }
    }

    // ── Certificato di GIORNATA: max copertura simultanea < slot richiesti ──
    // DP esatta sui medici: stato (m≤needM, p≤needP, n≤needN), ogni medico
    // sceglie una sola opzione (o nessuna). Stati ≤ 4·3·2: costo trascurabile.
    const key = (a:number,b:number,c:number)=>a*8+b*2+c;
    let best = new Map<number,number>([[key(0,0,0),0]]);
    for(const m of attivi){
      const next = new Map(best);
      for(const [k,v] of best){
        const a=Math.floor(k/8), b=Math.floor((k%8)/2), c=k%2;
        for(const o of opzioni(m,g)){
          const a2=Math.min(needM,a+(o==="M"||o==="MP"?1:0));
          const b2=Math.min(needP,b+(o==="P"||o==="MP"?1:0));
          const c2=Math.min(needN,c+(o==="N"?1:0));
          const k2=key(a2,b2,c2), v2=a2+b2+c2;
          if((next.get(k2)??-1) < v2) next.set(k2,v2);
        }
      }
      best = next;
    }
    const max = Math.max(...best.values());
    if(max < tot){
      const parti = [needM?`M${needM}`:"",needP?`P${needP}`:"",needN?`N1`:""].filter(Boolean).join("+");
      giorni.push({ g, richiesti:tot, max, nomi, motivo:
        `${gLbl(anno,mese,g)}: da generare ${tot} turni (${parti}), i ${attivi.length} medici disponibili (${nomi.join(", ")}) ne coprono al massimo ${max} — lo stesso medico non può fare giorno e notte insieme` });
    }
  }

  // ── Certificato MENSILE: capacità di NOTTI < notti da generare ─────────────
  const richieste = Array.from({length:ndim},(_,i)=>i+1).filter(g=>covMan(g,"N")===0).length;
  let capNotti = 0; const dett:string[]=[];
  for(const m of medici){
    if(m.stato==="MPS"||m.stato==="ML") continue;
    // giorni in cui il medico potrebbe staticamente fare la notte
    let gg = 0;
    for(let g=1;g<=ndim;g++) if(opzioni(m,g).includes("N") && covMan(g,"N")===0) gg++;
    // BUDGET RESIDUO (v0.3.11): le notti MANUALI già presenti (N e 3, anche
    // sottolineate — stessa semantica di cntN in ctx) consumano il tetto
    // maxNotti: al motore restano solo le rimanenti. Fatti immovibili → il
    // certificato resta una sovrastima corretta della capacità.
    let nMan = 0;
    for(let g=1;g<=ndim;g++) nMan += man(m.id,g).filter(s=>isNot(s.tipo)).length;
    const tetto = tettoNotti(m, REG);                       // il suo, se impostato nella scheda (v0.3.67)
    const budget = Math.max(0, tetto - nMan);
    const c = Math.min(budget, gg);
    capNotti += c;
    if(esentiN.has(m.id)) dett.push(`${m.nome.split(" ").pop()} esentato dalle notti`);
    else if(c<REG.maxNotti || tetto!==REG.maxNotti) dett.push(`${m.nome.split(" ").pop()} max ${c}${tetto!==REG.maxNotti?` (scheda medico: ${tetto} al mese)`:""}${nMan?` (${nMan} nott${nMan===1?"e":"i"} manuali nel mese)`:""}${m.stato==="MDC"?" (MDC: serve un \u00AB3\u00BB in giornata)":""}`);
  }
  const mesi: CertMese[] = [];
  if(richieste > capNotti){
    mesi.push({ tipo:"notti", richieste, capacita:capNotti, motivo:
      `Notti da generare: ${richieste}, capacità massima ${capNotti} (maxNotti ${REG.maxNotti}/medico${dett.length?"; "+dett.join(", "):""}) — almeno ${richieste-capNotti} nott${richieste-capNotti===1?"e resterà scoperta":"i resteranno scoperte"}` });
  }

  // ── BILANCIO DEL MESE (v0.3.37) ────────────────────────────────────────────
  // Il motore non assegna turni automatici oltre l'obiettivo mensile (al più
  // +1 per una notte, che vale 2). Se gli obiettivi sommati — al netto di
  // assenze e turni PS — non arrivano al fabbisogno, una parte delle celle
  // può restare scoperta: è la causa più comune dei buchi nei mesi di ferie, e
  // prima la diagnosi non la nominava (la sonda causale degli obiettivi spesso
  // non faceva in tempo a partire). QUANTE celle non si può dire (v0.3.77): il
  // testo annunciava «circa N turni resteranno scoperti», ma col +1 delle notti
  // un agosto a −6 si copre lasciando una sola cella (modello esatto).
  // Stessi numeri D/F del riquadro "Bilancio mese".
  const b = calcolaBilancio(anno, mese, ndim, medici, turni, REG);
  const bilancio: AvvisoBilancio | undefined = b.ok ? undefined : { servono:b.f, disponibili:b.d, motivo:
    `Servono ${b.f} turni (notti \u00D72), gli obiettivi dei medici al netto di assenze e PS ne coprono ${b.d}: ne manca${b.f-b.d===1?"":"no"} ${b.f-b.d}. Il motore non supera gli obiettivi, salvo di 1 con una notte: qualche turno può restare scoperto, di solito meno di quanti ne mancano. Per coprirli tutti conviene alzare qualche obiettivo.` };

  return { celle, giorni, mese: mesi, ...(bilancio ? { bilancio } : {}) };
}
