# TurniMedicina 0.3.79

## Novità 0.3.79 — Excel: turni del mese o consuntivo

Il pulsante **Excel** chiede quale foglio scaricare:

- **Turni del mese**: il foglio di sempre, identico (`turni_novembre_2026.xlsx`);
- **Consuntivo**: lo stesso foglio con la scritta **CONSUNTIVO** in alto a
  destra (`consuntivo_novembre_2026.xlsx`), da usare a fine mese dopo aver
  corretto il calendario con i turni effettivamente svolti.

La scelta si fa ogni volta e non resta salvata. L'app tiene un solo calendario
per mese: per conservare anche i turni previsti, scaricare «Turni del mese»
prima di correggere.

## Novità 0.3.78 — più continuità di mattina, soprattutto da domenica a lunedì

Chi fa la mattina oggi dovrebbe, se possibile, averla fatta anche ieri. Questa
continuità si perdeva quasi solo fra domenica e lunedì: pesava poco nel
punteggio, e il passaggio pomeriggio→mattina valeva come mezza continuità.

Cambiano solo i pesi del punteggio, nessuna regola: continuità 8 → 80 (e
pomeriggio→mattina non vale più), con notti, weekend liberi fra i mesi, giorni
isolati, equilibrio mattine/pomeriggi e varietà dei festivi alzati insieme per
non perdere equità.

Quattro mesi reali (agosto–novembre 2026), 32 generazioni per versione, dopo ②:

| | Prima | Dopo |
|---|---|---|
| Lunedì con continuità domenica→lunedì | 38% | 66% |
| Tutti i giorni | 74% | 82% |

Violazioni, turni scoperti, weekend liberi, ambulatori e obiettivi invariati;
notti, carico weekend e giorni isolati entro la variabilità.

40 squadre inventate per 12 mesi: il lunedì migliora in tutte (36% → 65%).
Differenza fra MR a fine anno: notti 2,1 → 1,9, weekend liberi 3,0 → 2,6, carico
weekend 3,9 → 4,4 punti (non distinguibile dal caso). Costi: corse di 7 giorni
11 → 13 all'anno per tutta la squadra (il massimo resta rispettato), rientri
pomeriggio→mattina 200 → 209, giorni isolati del medico che ne ha di più 13 → 16.

## Novità 0.3.77 — la diagnosi non dà più per impossibile ciò che non lo è

Solo testi: la generazione non cambia. Confrontata con un modello esatto su mesi
difficili, la diagnosi affermava cose non vere:

- **Bilancio del mese**: annunciava «circa N turni resteranno scoperti». Un
  agosto con 6 turni mancanti negli obiettivi si copre lasciandone uno solo,
  perché una notte può superare l'obiettivo di 1. Ora dice che qualche turno
  *può* restare scoperto e consiglia di alzare qualche obiettivo.
- **Causa probabile**: quando nessun vincolo da solo spiega il buco consigliava
  di alleggerire i turni manuali, anche in mesi copribili per intero senza
  toccarli. L'analisi guarda solo i giorni attorno al buco: ora lo dice, e
  consiglia di rigenerare prima di toccare i turni manuali.
- **Mai coperte**: «quasi certamente incompatibili» era falso per 10 celle su
  14. Restano segnalate come i giorni più difficili; le impossibilità
  dimostrate sono solo quelle «certificate».

## Novità 0.3.76 — ambulatorio distribuito in modo equo, nel mese e fra i mesi

**Nel mese.** Gli ambulatori del mese si assegnano tutti insieme, non più un
giorno alla volta in ordine di data. Prima chi era libero solo nei primi
giorni poteva restare a zero mentre un collega ne faceva due (per esempio un
febbraio con 4 martedì e 4 abilitati: bastava dare il primo martedì a chi
poteva fare solo quello). Ora, quando le date lo permettono, nessuno ha due
ambulatori più di un collega che poteva farne uno. Lo stesso ordine (prima chi
ne ha meno nel mese, poi chi ne ha fatti meno nei mesi scorsi) vale quando il
motore sposta un ambulatorio per chiudere un buco o per non lasciare solo un
decreto Calabria.

**Fra i mesi.** Chi riceve l'ambulatorio lo decidono i mesi salvati (gli
ultimi 12): chi ne ha fatti meno dei colleghi lo riceve per primo. Prima
decideva un contatore che avanzava a ogni «Genera», anche rigenerando lo
stesso mese, e chi saltava il proprio giro (ferie, notte il giorno prima) lo
perdeva fino al giro dopo. Ora rigenerare non cambia chi tocca. Chi in un mese
non era disponibile in nessun giorno d'ambulatorio non deve recuperare. Il
contatore resta solo per decidere fra chi è pari.

Contano tutti gli ambulatori (A e Ap, di ogni ambulatorio), anche quelli
inseriti a mano.

Misurato su 12 mesi di fila con squadre e ambulatori diversi:
- con una generazione al mese, la differenza annua fra gli abilitati scende da
  2,7 a 0,7 ambulatori (squadre entro 1: da 0 su 6 a 5 su 6);
- con tre generazioni al mese, da 3,3 a 0,3 (squadre entro 1: da 0 su 6 a 6 su
  6); prima un abilitato era rimasto 5 mesi di fila senza ambulatorio pur
  essendo disponibile;
- mesi con un abilitato a 2 o più ambulatori da un collega disponibile: da 7 su
  144 a 0;
- nessuna violazione, buchi e continuità del reparto nella variabilità normale
  fra un'esecuzione e l'altra.

## Novità 0.3.75 — Desiderate: l'anno si cambia scrivendolo

Nella sezione Desiderate il campo **Anno** tornava subito all'anno di prima
mentre lo si scriveva (a metà, «2» o «202», non è ancora un anno valido),
quindi non si poteva cambiare. Ora si scrive liberamente: l'anno cambia appena
è valido (dal 2000 al 2100) e, se si esce dal campo con un valore non valido,
torna quello di prima. Le frecce funzionano come prima.

## Novità 0.3.74 — la notte dell'ultimo del mese prima di un festivo

La notte dell'ultimo giorno del mese è **prefestiva** quando il 1° del mese
dopo è festivo: il 31 dicembre prima di Capodanno, il 30 aprile prima del 1°
maggio, il 31 ottobre prima di Ognissanti (e le feste locali del 1° del mese).
Prima il motore guardava il giorno dopo solo dentro il mese e la contava come
una notte feriale.
- Vale come ogni altra notte prefestiva: peso 2 nei «Festivi lav.» e nel
  carico weekend, notte festiva nell'equità dei weekend, notte prefestiva
  nella rotazione dei festivi fra mesi (a gennaio si vede la notte del 31
  dicembre).
- Cambia solo quella notte, e solo quando l'ultimo del mese è feriale (di
  sabato o di domenica era già festiva): dal 2026 al 2030 sono 11 notti in
  tutto. Mattina e pomeriggio restano come prima. Nei mesi già salvati il
  contatore «Festivi lav.» si aggiorna da solo: +2 a chi ha quella notte.
- Provato su dicembre 2026 con 12 medici, 6 generazioni prima e dopo: nessuna
  violazione, stessi tempi; la differenza di «Festivi lav.» fra gli MR scende
  da 3 (in 4 prove su 6) a 1 in tutte.

## Novità 0.3.73 — piano festivi: turni assegnati prima del sorteggio

Nella sezione Festivi, prima delle Preferenze, c'è il riquadro **«Turni
assegnati»**: si sceglie un medico e un turno del periodo (per esempio
«Natale — giorno · sab 25/12 · 3 punti») e si preme «Assegna». Valgono per
questo periodo soltanto.
- Il turno assegnato resta a quel medico: i suoi punti contano per lui (riceve
  meno altri turni), intorno valgono i riposi (niente altri turni né
  reperibilità lo stesso giorno, il giorno prima e il giorno dopo), si tiene
  il posto nel massimo di turni e la rifinitura del sorteggio non lo sposta.
- **«Fa solo i turni assegnati»**, per ogni medico con turni assegnati: non
  riceve altri turni né reperibilità e non entra nell'equità degli altri;
  nel periodo dopo il suo saldo è neutro (la media degli altri).
- Avvisi prima del sorteggio: due turni assegnati allo stesso medico in giorni
  vicini, più del massimo di turni, una notte a chi fa solo turni di giorno,
  preferenze che i turni assegnati rendono impossibili, assegnati fuori dal
  periodo o di medici tolti dal sorteggio.
- Nel piano i turni assegnati sono segnati «📌 assegnato» (e «fa solo
  questo»), nel riepilogo «📌 1 assegnato» o «📌 solo assegnati»; la verifica
  dice quanti sono e che chi fa solo i suoi non ha altro. Nei mesi si
  inseriscono come gli altri.

Misurato su 100 sorteggi con turni assegnati a caso: tutti i 205 assegnati
rimasti al loro medico, nessun turno o reperibilità accanto, nessuno oltre il
massimo, equità fra gli altri invariata (scarto medio 0,78 punti contro 0,82).

## Novità 0.3.72 — dicembre con il 1° gennaio

Sul calendario di dicembre, accanto a mese e anno, c'è la casella
**«Comprendi il 1° gennaio»**. Accesa:
- dopo ① Copertura (e dopo ② Obiettivi, ③ Equilibra, la variante proposta e
  l'Annulla di Equilibra) l'app genera anche il 1° gennaio, partendo dal
  dicembre appena fatto: chi fa la notte del 31 riposa, i turni già messi a
  mano il 1° (anche dal piano festivi) e il 2–3 gennaio si rispettano;
- i turni vanno nel giorno 1 del mese di gennaio, come turni fissi: generando
  gennaio restano lì e contano per gennaio. Rigenerando dicembre si rifanno;
  «Rimuovi App» su dicembre toglie anche quelli. Se gennaio è già generato il
  1° non si tocca;
- nel tabellone di dicembre c'è la colonna «1 gen» (in sola lettura: si
  modifica in gennaio), e l'Excel di dicembre ha la colonna «1 gen», festiva.

Misurato su 10 dicembri: il 1° gennaio sempre coperto, nessuna violazione,
circa mezzo secondo.

## Novità 0.3.71 — cancellare il piano festivi

Accanto a «Genera turni» e «Rigenera» c'è **«Cancella il piano»**, con
conferma. Se il piano non è stato inserito nei mesi basta confermare; se
alcuni suoi turni sono già nei tabelloni si sceglie fra **«Cancella e togli
dai mesi i turni inseriti»** (i tabelloni tornano come prima dell'inserimento,
il resto non si tocca) e **«Cancella e lascia i turni nei mesi»** (restano come
turni manuali; un piano nuovo potrà sostituirli o toglierli). Saldo, storico,
preferenze e archivio restano.

## Novità 0.3.70 — piano festivi: un turno da titolare a testa, preferenze nella propria parte

Due regole nuove nel sorteggio, accese di serie, con due caselle in «Periodo e
limiti» per spegnerle:
- **Almeno un turno da titolare a testa e reperibilità in proporzione**: se i
  turni bastano, nessuno resta con sole reperibilità (chi non ha ancora un
  turno da titolare passa davanti, la reperibilità va prima a chi è già
  titolare) e la proporzione fra turni da titolare e reperibilità è più
  simile fra i medici. Se i medici sono più dei turni il controllo sotto il
  piano spiega che è inevitabile.
- **Preferenze entro la propria parte di punti**: a ogni medico vengono difese
  le preferenze che stanno nella sua parte di punti del periodo, (punti dei
  turni + saldi) / medici, meno il suo saldo, prendendo prima le meno
  pesanti; almeno una. Le altre restano una lieve precedenza.

Misurato su 20 sorteggi per caso. Solo dicembre, 10 medici, reperibilità al
40%: medici con sole reperibilità da 1 a 0 per piano; scarto fra medici di
(turni da titolare − reperibilità) da 5 a 2; chi chiede tre turni leggeri
passa da +3,2 punti sugli altri a −0,3 e ne ottiene uno, sempre fra quelli
chiesti. Sull'anno intero equità e preferenze rispettate restano le stesse.
Nuovo controllo sotto il piano: «Tutti hanno almeno un turno da titolare».

## Novità 0.3.69 — piano festivi: il reperibile mai accanto ai suoi turni

Con la reperibilità accesa, un medico non è più reperibile il giorno prima né
il giorno dopo un suo turno da titolare (per esempio titolare la notte del
25 e reperibile il giorno del 26). Prima, come nello strumento originale, era
vietato solo lo stesso giorno. Il controllo sotto il piano ora dice «Mai
reperibile lo stesso giorno, il giorno prima o il giorno dopo un suo turno»
(un piano sorteggiato prima di questa versione può risultare segnalato).

Verifica su 105 sorteggi casuali: con la regola dell'originale l'app dà piani
identici allo strumento; con la regola nuova nessun reperibile è accanto a un
suo turno, i titolari non hanno mai turni lo stesso giorno o in giorni
consecutivi, i turni senza reperibile restano gli stessi (dipendono solo da
quanti reperibili ci sono) e l'equità dei punti resta la stessa (10 medici,
anno intero: scarto medio 0,41 punti contro 0,37).

## Novità 0.3.68 — preferenze del piano festivi con più turni

Nella sezione Festivi, riquadro «Preferenze», dopo il medico e la festività
si spuntano i turni che vanno bene: notte prima, giorno, notte. Spuntarne più
d'uno vuol dire «uno di questi»: per esempio Santo Stefano con giorno e notte
è rispettata se il medico ha il giorno **o** la notte del 26. Accanto compare
come verrà letta («= giorno o notte»); spuntarli tutti equivale a «qualsiasi
turno», uno solo a quel turno. Le preferenze già salvate (un turno o
«qualsiasi») restano come sono e il sorteggio le tratta come prima.

## Novità 0.3.67 — massimo di notti al mese per medico

Nella scheda del medico (MR e decreto Calabria) c'è il campo **«Max notti al
mese»**. Vuoto vale «Max notti / mese» delle Regole (5); un numero più basso
(es. 3) vale solo per quel medico. Il limite delle Regole resta il tetto per
tutti: un numero più alto vale come quello delle Regole. Come
per il limite generale contano tutte le notti del mese, N e 3, anche messe a
mano o sottolineate: la generazione non gliene aggiunge oltre il suo massimo
e le notti che non fa vanno agli altri, sempre nei loro limiti (se non
bastano restano scoperte e vengono segnalate). Nell'elenco dei medici
compare l'etichetta «max 3 N». Le diagnosi (notti che si possono coprire,
motivi dei buchi) tengono conto dei massimi dei singoli medici. Con
l'esenzione dalle notti il campo non serve e non compare.

## Novità 0.3.66 — 24 e 31 dicembre: il giorno vale 2 punti

Nella sezione Festivi (festività e punti del sorteggio) il turno di giorno
della Vigilia di Natale e di San Silvestro vale **2 punti** invece di 1. Sono
le sole due festività con il solo turno di giorno.

Chi aveva già l'elenco salvato con questi due valori a 1 se li trova a 2 al
primo avvio, una volta sola. Un valore cambiato a mano resta com'è, anche se
dopo lo si rimette a 1. Gli altri punti non cambiano, e nemmeno i piani già
sorteggiati: il nuovo valore conta dal prossimo sorteggio e nel saldo letto
dai mesi.

## Novità 0.3.65 — modulo Desiderate: tutto il mese su una riga, come nel calendario

La griglia del Modulo Google è girata: **una riga per voce** (L, ANA, 104,
p11, a37, Libero, No mattina, No pomeriggio, No notte) e **una colonna per
giorno**, con tutto il mese su una riga come il calendario dell'app. Il
modulo non ha colori, quindi accanto al giorno c'è 🔴 per domeniche e festivi
e 🔵 per i sabati («5 dom 🔴», «4 sab 🔵»). Sopra la griglia ci sono i festivi del
mese col nome, compresi Pasqua e la festa locale del reparto (per esempio
«Festivi: Immacolata (8), Natale (25), Santo Stefano (26)»). Dal telefono si
scorre di lato: tenendolo dritto si vedono 4–5 giorni alla volta, girato circa
due settimane.

L'importazione legge il nuovo foglio delle risposte (una colonna per voce,
con i giorni spuntati) e anche quello dei moduli creati con la 0.3.64 (una
colonna per giorno): le stesse risposte danno lo stesso risultato. Un giorno
illeggibile nel foglio viene saltato e segnalato.

## Novità 0.3.64 — sezione Desiderate: licenze, permessi ed esclusioni raccolte con un Modulo Google

Nuova voce «Desiderate», accanto a Festivi e Regole (solo in modifica). Serve
a raccogliere, mese per mese, le richieste di ogni medico senza che nessuno
veda quelle degli altri, e a inserirle nel mese come turni manuali.

1. **Prepara il modulo**: l'app genera lo script del Modulo Google per il
   mese scelto, con i giorni (festivi segnati) e l'elenco dei medici. Lo si
   incolla su script.google.com e si esegue, come per il sondaggio dei punti.
   Il modulo chiede l'accesso con l'email Google, una risposta a testa
   (modificabile fino alla chiusura); ognuno sceglie il proprio nome da un
   elenco con tutti i medici dell'app (nome e matricola, niente da scrivere)
   e spunta i giorni in una griglia giorni × voci: L, ANA, 104, p11, a37 e le
   esclusioni scritte a parole, «Libero», «No mattina», «No pomeriggio», «No
   notte», che nell'app diventano X, Xm, Xp, Xn. Nello stesso giorno si
   possono spuntare più voci «No» (No mattina + No pomeriggio).
   Le risposte le vede solo chi ha creato il modulo.
2. **Importa le risposte**: il CSV scaricato dal foglio delle risposte, oppure
   il foglio copiato e incollato. I medici si riconoscono dal nome con la
   matricola (anche se il nome nell'app è cambiato). Se un medico ha due
   risposte vale l'ultima; un file di un altro mese viene rifiutato.
   I codici di un giorno si sistemano: Xm+Xp+Xn diventa X; una licenza
   assorbe le esclusioni; due licenze nello stesso giorno vengono scartate e
   segnalate.
3. **Anteprima**: il mese con le desiderate di tutti, chi non ha risposto,
   le note, quanti medici chiedono l'intera giornata per ogni giorno, e in
   rosso le celle già occupate (per esempio dal piano festivi).
4. **Nel mese**: le desiderate entrano come turni manuali, solo nelle celle
   libere; dove c'è già qualcosa il giorno si salta e si elenca. Si fanno
   prima di generare il mese (in un mese già generato il pulsante è spento) e
   dopo il piano festivi, che la sezione ricorda se manca. «Sostituisci» dopo
   una nuova importazione toglie i giorni inseriti la volta prima; «Togli»
   li leva.

Le risposte importate, con le email, restano solo sul dispositivo di chi
organizza: non vanno nella copia condivisa, che è pubblica. Nel calendario
condiviso arrivano solo i turni inseriti.

## Novità 0.3.63 — scegliere il periodo dei punti del saldo (sezione Festivi)

Nel riquadro «Saldo punti di partenza» si sceglie da quando a quando contare
i punti festivi:
- **Periodo automatico** (come prima): con un piano precedente si riparte dal
  suo saldo e si aggiungono i punti fatti da allora; senza piano si sommano
  gli ultimi anni di mesi salvati («Anni riletti» nelle Regole);
- **Scelgo io il periodo**: due date, dal… al…. Contano solo i punti dei
  turni festivi fatti in quel periodo; il saldo del piano precedente non si
  somma. Contano le festività con la data nel periodo, ciascuna con la sua
  notte prima (la notte del 31/12 appartiene al Capodanno dopo). Il periodo
  deve finire prima dell'inizio del piano: se no compare un avviso e vale
  quello automatico.

«Festività già fatte» e la precedenza sui superfestivi non cambiano: lo
storico guarda gli anni delle Regole, la precedenza il periodo precedente.
Le correzioni a mano dei singoli saldi restano possibili. Passando al
periodo successivo si torna all'automatico.

## Novità 0.3.62 — colori chiari

L'app passa da sfondo scuro a sfondo bianco. La disposizione non cambia:
cambiano solo i colori.
- barra in alto blu scuro, con titolo, mese e voci in bianco; «① Copertura»
  bianco in evidenza, «Rimuovi App» e «Rimuovi Man» solo bordati;
- turni nel calendario in riquadri pieni con la lettera bianca, negli stessi
  colori di prima (blu mattina, viola pomeriggio, verde notte, arancio
  licenze, verde acqua ambulatorio): manuali intensi, automatici più chiari;
- sabati e domeniche in azzurro, festivi in rosa; copertura verde chiaro se
  va bene, rosa sotto il minimo, giallo sopra il massimo;
- finestre, pannelli Regole e Festivi, avvisi: fondi chiari e testi scuri.
Stampa ed Excel non cambiano.

## Novità 0.3.61 — il piano festivi nei mesi

Nella sezione Festivi, sotto il piano, c'è il riquadro «Nei mesi». È
facoltativo e va un mese alla volta: «Inserisci» scrive nel tabellone di quel
mese i turni del piano come turni manuali — la notte diventa N, il giorno
diventa M e P allo stesso medico. Da lì in poi sono turni manuali come gli
altri: si spostano o si tolgono a mano, e la generazione del mese li rispetta.

Regole dell'inserimento:
- solo nei mesi non ancora generati (senza turni dell'app): in un mese già
  generato il pulsante è spento;
- non sovrascrive nulla. Un turno si salta, e viene elencato col motivo,
  quando: la cella del medico è occupata (ferie, permesso, un altro turno);
  quel turno è già di un altro medico (la notte ha già qualcuno, oppure
  mattina o pomeriggio hanno già il massimo del fabbisogno del giorno); il
  medico ha una notte il giorno prima; dopo una notte del piano ha già un
  turno il giorno dopo (anche a cavallo di mese);
- l'app ricorda che cosa ha scritto. Dopo un nuovo sorteggio il mese segnala
  «di un sorteggio precedente» e «Sostituisci» toglie i turni di prima e
  mette i nuovi; «Togli» li leva soltanto. I turni che nel frattempo sono
  stati cambiati a mano non vengono toccati;
- la reperibilità resta nel piano e nella stampa, non va nei mesi;
- il decreto Calabria è trattato come gli altri: se il piano gli dà un turno
  da solo, entra come manuale e la generazione del mese lo segnala.

La giornata festiva inserita dal piano (M e P allo stesso medico) conta come
ogni altro turno associato: nel massimo settimanale, nel massimo mensile del
medico e nella distanza fra giornate piene.

Verifica:
- piano inserito in tutti i mesi e riletto dai mesi: stessi medici e stessi
  punti del piano, 39 turni su 39;
- dicembre 2026 reale (turni manuali veri, novembre come mese precedente),
  generato come nell'app 11 volte senza il piano e 15 volte con un piano
  inserito (sorteggi diversi): nessun turno scoperto, nessuna violazione,
  stessa copertura dei giorni festivi, turni sotto obiettivo sempre 20; i
  turni del piano sono rimasti dov'erano. Notti degli MR fra 3 e 4 in tutte
  le generazioni senza piano e in 14 su 15 con il piano; in una sono uscite
  fra 2 e 4, e rifacendo lo stesso sorteggio tutti avevano 3 notti. Degli 11
  turni del piano nel mese ne entrano fra 6 e 8: gli altri sono già coperti
  dai turni manuali del mese o cadono su ferie e permessi, e vengono elencati.

## Novità 0.3.60 — sezione Festivi: il sorteggio dei turni festivi dentro l'app

Lo strumento «Turni festivi» del reparto diventa una sezione dell'app. Si usa
prima di generare i mesi e prima di inserire ferie e permessi: si sceglie un
periodo (fino a 12 mesi, anche a cavallo di due anni) e l'app sorteggia chi
copre ogni festività. Il piano resta nella sezione: entra nei tabelloni dei
mesi solo se lo si inserisce (vedi 0.3.61).

Come funziona il sorteggio (identico allo strumento):
- ogni festività ha tre turni — notte prima, giorno (12 ore), notte — ciascuno
  coi suoi punti; una notte condivisa fra due festività consecutive (25→26
  dicembre) è un turno solo e vale il più alto. Il 24 e il 31 dicembre hanno
  solo il turno di giorno (2 punti dalla 0.3.66);
- si distribuiscono i punti, non il numero di turni; contano il saldo di
  partenza, le festività già fatte l'ultima volta, le preferenze, il massimo
  di turni e il minimo di superfestivi per medico (Capodanno, Pasqua, Natale,
  Santo Stefano), la reperibilità facoltativa;
- mai due turni lo stesso giorno o in giorni consecutivi;
- «Rigenera» dà un'altra variante; il piano si stampa o si salva in PDF.

Cosa cambia rispetto allo strumento:
- i medici sono quelli dell'app: ci sono tutti e si tolgono dal sorteggio con
  un tocco. Chi è «esentato dalle notti» nella scheda riceve solo turni di
  giorno (e si può decidere a mano chi altro fa solo il giorno);
- saldo, festività già fatte e precedenze si leggono dai mesi salvati, e si
  correggono a mano dove serve. Notte prima e notte: chi ha una notte quel
  giorno prende i punti per intero. Giorno: mattina e pomeriggio dello stesso
  medico valgono il turno intero, solo mattina o solo pomeriggio la metà.
  Contano anche i turni di PS e quelli sottolineati. Dove un mese non è
  salvato vale il piano festivi che copriva quella data;
- senza un piano precedente il saldo somma i punti degli ultimi anni di mesi
  salvati (2 di default, da 1 a 5 nelle Regole); con «Prepara il prossimo
  periodo» il piano va in archivio e il saldo riparte da quello di allora più
  i punti fatti nel frattempo;
- festività, punti e superfestivi si modificano nelle Regole («Festività e
  punti»); le feste locali del reparto entrano da sole nell'elenco;
- i colleghi in sola lettura vedono il piano pubblicato, non i comandi.

Tolta l'equità dei superfestivi della 0.3.57 (elenco «Superfestivi» nelle
Regole, alternanza Natale/Capodanno, pareggio annuo): la sostituisce il piano
festivi. Il numero di anni salvato lì passa alla sezione Festivi. La
generazione dei mesi tratta di nuovo i superfestivi come festivi normali
(rotazione dei festivi e varietà restano).

Voci in alto riordinate: Calendario e Medici, quelle di tutti i giorni, in
evidenza; Festivi e Regole in un gruppo a parte, più discreto. Nella sezione
Festivi spariscono il mese e i pulsanti del mese.

Verifica:
- stesso risultato dello strumento originale, turno per turno, su 42
  configurazioni casuali (periodi diversi, da 6 a 13 medici, saldi, storico,
  preferenze, con e senza reperibilità); sei di queste restano come test;
- anno 2027 (15 festività, 39 turni, 71 punti), 20 sorteggi per caso, con 8,
  10 e 11 medici, con uno o due medici «solo giorno», con saldo di partenza,
  con storico e con reperibilità: fra chi ha più punti e chi ne ha meno la
  distanza è sempre 1 punto (0,4 con la reperibilità, che pareggia il
  totale); tutti hanno almeno un superfestivo; nessun turno scoperto; nessuna
  notte a chi fa solo il giorno; nessuna festività ripetuta rispetto
  all'ultima volta; un sorteggio dura circa mezzo secondo.

## Novità 0.3.59 — medico esentato dalle notti

Nella scheda del medico (MR e decreto Calabria) c'è la casella «Esentato
dalle notti». Prima l'unico modo era mettere a mano una Xn su ogni giorno,
ogni mese. Nella card compare l'etichetta «no notti».

Cosa fa il motore con un esentato:
- non gli assegna mai una notte, in nessuna fase (generazione, miglioramento,
  Completa obiettivi, Equilibra, riparazioni, variante d'ultima chance): per
  la notte vale come escluso ogni giorno. Le notti messe a mano restano;
- l'equità delle notti del mese si calcola fra gli altri MR;
- il suo carico weekend si abbassa da solo (le notti del weekend non può
  farle) e gli altri si dividono il resto;
- raggiunge l'obiettivo con turni di giorno: più pomeriggi e più turni
  associati degli altri (se serve, si abbassa l'obiettivo nella scheda);
- nessun recupero: finché è esentato non entra nella memoria delle notti fra
  mesi, e tolta la spunta i mesi in cui non ha fatto notti non contano, né
  per le notti né per le notti festive della rotazione. Regola usata: un MR
  che in un mese salvato ha lavorato senza fare nemmeno una notte, per quel
  mese è trattato come esentato.

Attenzione alla copertura: le notti che non fa lui le devono fare gli altri.
Se il tetto di notti al mese non basta, restano notti scoperte e la diagnosi
lo segnala (l'esentato compare come «esentato dalle notti»).

Verifica:
- novembre 2026 reale (6 MR, tetto 5 notti), un MR esentato alla volta: zero
  notti automatiche all'esentato in tutte le 12 generazioni; restano 3 notti
  scoperte col tetto a 5 e 0-1 col tetto a 6; stesso risultato della Xn messa
  a mano su ogni giorno. Un decreto Calabria esentato: nessun buco, la sua
  notte di PS manuale resta;
- 40 mesi casuali con il 20% di MR e decreto Calabria esentati a caso (51
  esentati in 29 mesi): nessuna notte automatica agli esentati, nessuna
  violazione (validatori indipendenti); fra gli MR che fanno le notti la
  differenza media è 0,5-0,6;
- senza esentati il motore si comporta come la 0.3.58.

## Novità 0.3.58 — equità fra mesi anche per notti e weekend liberi

Nel singolo mese notti e weekend liberi erano già pari (differenza al più 1),
ma quando il conto non torna — 30 notti per 7 MR: due ne fanno 5 — a chi
toccava la notte in più lo decideva il caso, ogni mese da capo. Sommando 6
mesi la differenza fra l'MR con più notti e quello con meno arrivava a 4.

Ora il motore guarda i mesi salvati precedenti, gli stessi della rotazione
dei festivi:
- notti: la notte in più del mese va a chi nei mesi scorsi ne ha fatte meno
  dei colleghi. Contano come nel mese (N e 3 di PS, anche sottolineate) e
  solo fra gli MR;
- weekend liberi: quando ce n'è uno in più da dare va a chi ne ha avuti meno.
  Contano come nel riepilogo (sabato e domenica senza lavoro, ferie
  comprese); gli MR si confrontano fra loro, i decreto Calabria fra loro;
- chi in un mese non ha lavorato (nuovo in squadra, assente tutto il mese)
  per quel mese non accumula nulla: non deve recuperare. Le assenze parziali
  contano, come già nel mese (le ferie non spostano la quota di notti), e il
  recupero è graduale: al più la notte in più del mese.

Nel pannello Regole, sezione «Equità fra mesi e anni», ci sono tre numeri
separati: mesi salvati da considerare per i turni festivi (era «Rotazione
festivi fra mesi»), per le notti e per i weekend liberi (default 3 ciascuno;
0 spegne quella sola equità). Sono preferenze: buchi, regole, weekend liberi
mancanti, carico weekend e obiettivi restano più importanti. Dentro il mese
l'equità delle notti è protetta: una notte oltre la forchetta del mese non
fa guadagnare nulla dalla memoria dei mesi. Senza mesi salvati il motore si
comporta esattamente come la 0.3.57.

Verifica: 12 squadre seguite per 6 mesi consecutivi (72 mesi), ogni mese
generato come nell'app e salvato, prima e dopo. Sommando i 6 mesi, la
differenza fra l'MR con più e quello con meno:

| Misura | Prima | Dopo |
|---|---|---|
| Notti, in media | 2,58 | 1,42 |
| Notti, nella squadra peggiore | 4 | 2 |
| Weekend liberi, in media | 2,00 | 1,58 |
| Weekend liberi, nella squadra peggiore | 4 | 3 |

I weekend liberi migliorano meno perché le differenze che restano vengono
quasi tutte dalle ferie: un weekend in ferie è libero e non si può togliere.
Singolo mese invariato: mesi con 2 notti di differenza fra MR 2 → 1 su 72,
buchi 0,85 → 0,85, weekend liberi mancanti 0,03 → 0,03, punti mancanti agli
obiettivi 4,68 → 4,62, giorni isolati 4,7 → 4,4, nessuna violazione. Piccoli
prezzi: i weekend liberi oltre l'obiettivo calano del 2% (17,9 → 17,6 per
squadra al mese) e la rotazione dei festivi è appena meno stretta (differenza
sui 6 mesi di tutti i festivi 2,7 → 2,8).

## Novità 0.3.57 — equità dei superfestivi fra gli anni (tolta nella 0.3.60)

Nel pannello Regole c'è la sezione «Superfestivi»: Natale, Capodanno, Pasqua
e Ferragosto di default, e se ne possono aggiungere altri (data fissa,
Pasqua o Pasquetta). Per ognuno contano quattro turni: la notte prima, la
mattina, il pomeriggio e la notte del giorno (PS e sottolineati compresi).

Regole, tutte preferenze (vengono dopo buchi, regole, weekend e obiettivi):
- lo stesso identico turno dell'anno scorso (es. la notte di Natale) non
  ricapita allo stesso medico;
- lo stesso superfestivo non due anni di fila, se possibile;
- alternanza Natale / Capodanno (spuntabile): chi lavora a Natale (notte del
  24 o il 25) non lavora a Capodanno (notte del 31 o l'1), e viceversa;
- pareggio annuo: chi negli ultimi 12 mesi ha fatto più turni superfestivi
  riceve per ultimo quelli del mese.

L'equità dei superfestivi si può spegnere (l'elenco resta) e può guardare da
1 a 5 anni indietro (default 2): l'anno scorso conta per intero, quello prima
a metà, poi un terzo… Lo storico viene dai mesi salvati nell'app: per gli
anni scorsi basta inserire a mano, nel calendario, i turni di quei giorni
(es. dicembre dell'anno scorso).

Pannello Regole riordinato: in alto ciò che si controlla ogni mese
(limiti per medico, regola della notte, continuità delle mattine,
fabbisogno giornaliero), sotto, a tendina, le impostazioni che si
cambiano di rado (ambulatori, equità fra mesi e anni, turni PS e
affiancamento MDC, pulsanti, reparto).

Verifica: 8 squadre seguite su dicembre 2025, gennaio, aprile e agosto 2026,
dicembre 2026 e gennaio 2027, con e senza le regole (media per squadra):
stesso identico turno dell'anno prima 1,4 → 0; stesso superfestivo due anni
di fila 3,5 → 1,8 medici; Natale e Capodanno nella stessa stagione 3,0 → 1,0
medici; distanza fra l'MR con più turni superfestivi e quello con meno
4,3 → 2,0. Buchi, weekend liberi e obiettivi invariati. Con tre stagioni
(2024/25, 2025/26, 2026/27) e 2 anni di memoria invece di 1: stesso identico
turno di due anni prima 1,6 → 0,25; stesso superfestivo di due anni prima
5,3 → 3,4 medici.

## Novità 0.3.56 — rotazione dei turni festivi fra mesi

In un solo mese la parità perfetta dei turni festivi non è possibile (per
esempio 3 notti di sabato per 7 MR): qualcuno resta a zero. Ora conta che
non siano sempre gli stessi. Per ogni MR e decreto Calabria il motore guarda
i turni festivi per tipo (gli stessi della 0.3.55: pomeriggio e notte del
sabato, mattina, pomeriggio e notte festiva) fatti negli ultimi mesi salvati
nell'app, in media al mese: chi ne ha fatti di più di un tipo lo riceve per
ultimo. Chi in un mese non ha lavorato (nuovo in squadra, assente tutto il
mese) prende per quel mese la media dei colleghi, così non viene caricato di
festivi per "recuperare".

Nel pannello Regole: «Rotazione festivi fra mesi» = quanti mesi precedenti
considerare (default 3; 0 = nessuna rotazione). È una preferenza: buchi,
regole, weekend liberi e obiettivi restano più importanti.

Verifica: 8 squadre seguite per 6 mesi consecutivi, ogni mese generato come
nell'app e salvato, con e senza rotazione. Sommando i 6 mesi, la distanza fra
l'MR con più turni di un tipo e quello con meno scende: mattine festive
3,6 → 2,6; pomeriggi festivi 3,9 → 2,0; notti festive 3,3 → 2,4; pomeriggi
di sabato 3,8 → 2,8; notti di sabato 3,8 → 2,6; tutti i festivi 4,3 → 2,5.
Qualità del singolo mese invariata (buchi 0,38 → 0,42, punti mancanti agli
obiettivi 2,27 → 2,42, giorni isolati 4,5 → 4,2); dentro il mese un turno
dello stesso tipo si ripete un po' più spesso (1,1 → 1,5), perché la
rotazione pareggia sui mesi.

## Novità 0.3.55 — varietà dei turni festivi

Il carico weekend pareggiava le SOMME (una notte vale 2, una mattina o un
pomeriggio festivo 1): due notti di sabato contavano quanto quattro turni
diurni festivi. Misurato: in circa 3 mesi su 4 un MR faceva 2 notti di
sabato mentre un collega disponibile nessuna.

Ora il motore guarda anche il TIPO di turno festivo: pomeriggio e notte del
sabato (la notte prima di un festivo vale come notte di sabato), mattina,
pomeriggio e notte della domenica o del festivo. La mattina del sabato non è
festiva. Contano anche i turni di PS e i sottolineati; i decreti Calabria
partecipano nei limiti delle loro regole. Il motore preferisce dare a ogni
medico tipi diversi e il secondo turno dello stesso tipo solo dopo che i
colleghi disponibili ne hanno fatto uno. È una preferenza: non costa mai
buchi, regole, weekend liberi o punti per l'obiettivo.

Verifica (peso scelto provando 10, 20 e 40):
- novembre 2026 reale, 12 generazioni: turni festivi dello stesso tipo
  ripetuti 4,7 → 3,3 per mese; generazioni con un medico a 2 notti di sabato
  da 7 a 2 su 12; buchi, obiettivi e weekend liberi invariati;
- 80 mesi casuali: ripetizioni 4,78 → 2,12 (normali) e 4,53 → 2,52 (molte
  assenze); mesi con un MR a 2 o più notti di sabato mentre un collega
  disponibile ne ha 0: da 29 a 13 su 40 e da 28 a 23 su 40; buchi invariati
  (4,72 e 9,88); punti mancanti agli obiettivi 4,10 → 4,12 e 0,28 → 0,30.
  Il prezzo: qualche giorno di lavoro isolato in più (4,60 → 5,00 e
  5,83 → 6,55 per mese).

## Novità 0.3.54 — limite mensile di turni associati per medico; nessuno a zero weekend liberi

Nella scheda del medico (MR e decreto Calabria) c'è il campo «Max turni
associati al mese». Vuoto = nessun limite, come prima. Oltre il limite il
motore non crea mai un turno associato nuovo: generazione, miglioramento,
«② Completa obiettivi», «③ Equilibra» e riparazioni passano tutti dallo
stesso controllo. I turni associati inseriti a mano contano nel limite ma
non vengono toccati.

Turno associato = un giorno con una mattina (M, A o 1 di PS) e un pomeriggio
(P, Ap o 2 di PS), anche sottolineati: i sottolineati (ALPI/straordinario)
continuano a non dare punti per l'obiettivo. La definizione è ora la stessa
per la distanza fra associati (già così), per «Max turni associati /
settimana» del pannello Regole (prima le metà di PS non contavano) e per il
nuovo limite mensile.

Verifica:
- novembre 2026 reale (soli turni manuali, 6 generazioni): con limite 2 ai
  tre decreti Calabria e 1 a un MR il limite non è mai superato; 0 buchi,
  tutti all'obiettivo, weekend liberi mancanti 2 come prima. Con la regola
  settimanale uniformata i decreti Calabria con il PS fanno meno giornate
  piene (es. da 3,8 a 2,8);
- 80 mesi casuali con limiti casuali (0-3) a metà dei medici: 295 medici
  con limite, mai superato; il costo è piccolo — buchi 4,80 → 4,88 (normali)
  e 9,80 → 9,95 (molte assenze), weekend liberi mancanti 0,33 → 0,33 e
  0,53 → 0,75, punti mancanti agli obiettivi 4,13 → 4,24 e 0,28 → 0,33.

Weekend liberi: a parità di weekend mancanti, il motore ora preferisce che
nessuno resti a zero. Prima il punteggio contava solo il totale dei weekend
mancanti più un avviso per ogni medico sotto quota: concentrarli tutti su un
medico (che restava a zero) dava un avviso in meno e risultava preferito.
Ora un medico a zero weekend liberi pesa 5 punti, meno dei 10 di un weekend
mancante in più, che resta il criterio principale.
- novembre 2026 reale, 12 generazioni: nessuno a zero weekend liberi (prima
  una generazione su sei lasciava un MR a zero), weekend mancanti 2, 0 buchi;
- 80 mesi casuali senza limiti: mesi con un MR a zero weekend liberi da 5 a 2
  (i due rimasti in mesi con pochissimo personale); buchi 4,80 → 4,72 e
  9,80 → 9,88; punti mancanti agli obiettivi invariati (4,12 → 4,10 e
  0,28 → 0,28); carico weekend fuori quota 0,42 → 0,23 e 1,77 → 1,60.

## Novità 0.3.53 — tabellone migliore a parità di tempo («svuota e ricostruisci»)

Finora «① Copertura» provava tanti tabelloni da zero e teneva il migliore.
Misurato: oltre i 4 secondi i tentativi in più non miglioravano quasi nulla
(4 s, 12 s e 36 s davano la stessa qualità). Ora ogni processo di calcolo
usa la prima parte del tempo per i tentativi e il resto (45%) per
MIGLIORARE il tabellone migliore trovato: a ogni passo ne svuota un pezzo
(qualche giorno; 2-3 medici per una o due settimane; un weekend con il
venerdì e il lunedì; oppure un weekend da liberare per un medico sotto la
sua quota di weekend liberi), lo ricostruisce in modo diverso e tiene il
cambiamento solo se il tabellone nel complesso migliora. Sono migliaia di
passi in pochi secondi. Il tempo massimo resta quello di prima.

Garanzie di ogni passo:
- nessun buco in più e nessuna regola violata (stesse regole di sempre;
  nessun decreto Calabria lasciato solo);
- non si toccano turni manuali, ALPI/straordinari, PS in altro ospedale,
  ambulatori, licenze ed esclusioni, né le mattine dell'ML;
- i punti che, dopo «② Completa obiettivi», resterebbero mancanti agli
  obiettivi non aumentano (il passo simula Completa, pochi millesimi di
  secondo);
- chi ha almeno un weekend libero non scende mai a zero.

Nel punteggio entra anche l'equilibrio mattine/pomeriggi fra gli MR (prima
era solo un controllo di alcune rifiniture).

Misura: 80 mesi casuali (40 normali, 40 con molte assenze), generati come
nell'app (4 processi, 12 s), tabellone dopo «② Completa obiettivi»; prima →
dopo, valori medi per mese.

| Misura | Mesi normali | Mesi con molte assenze |
|---|---|---|
| Buchi di copertura | 4,78 → 4,80 | 10,03 → 9,80 |
| Weekend liberi mancanti | 1,80 → 0,33 | 1,95 → 0,53 |
| MR senza weekend liberi | 0,47 → 0,07 | 0,33 → 0,07 |
| Carico weekend fuori dalla quota equa | 0,53 → 0,42 | 2,95 → 1,77 |
| Giorni di lavoro isolati | 7,95 → 4,92 | 10,18 → 5,85 |
| Continuità nei giorni senza ML (piena) | 55% → 61% | 38% → 45% |
| Squilibrio mattine/pomeriggi fra MR | 4,41 → 2,32 | 3,89 → 2,66 |
| Punti mancanti agli obiettivi | 4,15 → 4,12 | 0,28 → 0,28 |
| Violazioni di regole | invariate | invariate |

In nessun mese ci sono più weekend liberi mancanti o più medici a zero
weekend liberi di prima. I buchi oscillano di uno fra una generazione e
l'altra in pochi mesi, in media restano uguali nei mesi normali e calano in
quelli con molte assenze. Le poche violazioni («MDC da solo» in mesi con
pochissimo personale) c'erano già prima, sugli stessi mesi.

Sul novembre 2026 reale (soli turni manuali, 6 generazioni per versione):
stessi buchi (0), stessi weekend mancanti (2), nessuno a zero weekend
liberi, tutti all'obiettivo; giorni isolati 16,7 → 12,8, squilibrio
mattine/pomeriggi 5,5 → 3,1, carico weekend fuori quota 5,8 → 3,0,
continuità piena nei giorni senza ML 49% → 61%.

## Novità 0.3.52 — «Completa obiettivi» aggiunge anche la mattina a chi ha il pomeriggio

Correzione: «② Completa obiettivi» costruiva le giornate piene in un solo
verso (a chi aveva la MATTINA aggiungeva il pomeriggio), mai nel verso
opposto. Così un medico sotto obiettivo con il solo POMERIGGIO in un giorno
in cui la mattina era libera e permessa da tutte le regole restava sotto
obiettivo (caso segnalato: un decreto Calabria a 20/21 con il pomeriggio del
12 novembre e nessun altro giorno disponibile).

Ora c'è anche il verso pomeriggio → mattina, con gli stessi controlli della
mattina normale (posti liberi, riposi, affiancamento del decreto Calabria,
limiti di giornate piene per settimana e distanza fra loro). Resta l'ultima
scelta: si usa solo se non c'è un giorno libero o un'altra giornata piena
possibile. Non toglie né sposta turni già presenti.

Misura su 60 mesi casuali (30 normali, 30 pesanti), stesso tabellone di
partenza con la versione vecchia e la nuova: violazioni 0 → 0; punti sotto
obiettivo 219 → 214 (normali) e 50 → 47 (pesanti); nessun mese peggiorato.

## Novità 0.3.51 — la diagnosi in corso non rallenta una nuova generazione

Correzione: la diagnosi «cosa servirebbe» (0.3.47) continuava a girare nei
worker anche se nel frattempo si premeva di nuovo «① Copertura». La nuova
generazione, che ha un tempo fisso, si trovava così il processore conteso e
poteva fare meno tentativi; inoltre i risultati della diagnosi vecchia
potevano comparire sul tabellone nuovo. Ora una nuova Copertura o il cambio
di mese interrompono subito la diagnosi in corso (worker terminati) e i suoi
risultati vengono scartati.


## Novità 0.3.50 — come si comporta il pulsante Copertura

In Regole → **Impostazioni pulsanti** (tendina) si sceglie il comportamento
di «① Copertura», senza cambiarne il nome («Ripristina default» delle regole
non la cambia):
- **Ottimizza tutto** (default, come prima): riempie i vuoti e può spostare i
  turni automatici già presenti per migliorare equilibrio, weekend e notti;
  restano fissi solo i turni inseriti a mano.
- **Riempi solo i vuoti**: tutti i turni presenti, anche automatici, restano
  dove sono; il motore aggiunge turni solo nei posti mancanti (i turni
  automatici vengono resi manuali per la durata della generazione e poi
  tornano automatici). Un posto che si coprirebbe solo spostando altri turni
  resta scoperto e la diagnosi lo segnala.
Misurato nell'app su un tabellone completo con due posti svuotati: «Ottimizza
tutto» ha spostato 13 turni automatici, «Riempi solo i vuoti» nessuno.


## Novità 0.3.49 — nuova licenza Art.37

Nuovo codice **art37** (Art.37), con la stessa valenza di L, ANA, 104 e
art.11: 1 punto verso l'obiettivo, giorno di riposo, nessun turno automatico
quel giorno, niente notte alla vigilia, conteggiato fra i permessi del medico
e nelle assenze del bilancio del mese. Nella finestra della cella è il
pulsante «a37»; in tabellone ed Excel compare «art37»; in legenda «Art.37».
Nella finestra della cella i pulsanti sono divisi in sezioni: **Turni**,
**Ambulatori**, **Licenze e permessi**, **Esclusioni** (solo visivamente:
la selezione funziona come prima).
I codici di licenza ora stanno in un elenco unico (`LICENZE` in
`engine/turni.ts`): una licenza futura si aggiunge in un punto solo.


## Novità 0.3.48 — un MDC non affianca un altro MDC

Correzione: la regola «MDC mai solo in turno» guardava solo il turno del
collega (M, P, N, 1, 2, 3…), non chi lo faceva. Così un MDC con una notte o un
3 in PS rendeva assegnabile la notte a un altro MDC, come se lo affiancasse.
Ora un Decreto Calabria non vale mai come affiancamento per un altro Decreto
Calabria: la regola unica `affiancaMDC` è usata da generazione, capacità dei
weekend, diagnosi e validatori delle simulazioni.


## Novità 0.3.47 — diagnosi delle notti e dei weekend liberi

Il pannello di diagnosi (ora «Diagnosi») spiega anche gli avvisi sui weekend
liberi, non solo i buchi di copertura:
- **Notti del mese** (dai soli turni manuali): notti di reparto da coprire,
  quante la squadra ne può fare al massimo (tetto notti meno le notti già
  inserite — N, 3, 3* —, punti rimasti all'obiettivo, giorni liberi), margine
  e, se il mese è tirato, chi deve arrivare almeno a quante notti.
- **Weekend liberi mancanti**: per ogni medico sotto obiettivo, i weekend che
  lavora (turni manuali segnalati) e, per ogni turno automatico, perché
  nessun collega poteva prenderlo (assente, al massimo notti, riposo dopo la
  notte, già in turno, obiettivo raggiunto, perderebbe un weekend libero…).
- **Cosa servirebbe**: dopo una generazione con avvisi sui weekend, il mese
  viene rigenerato in background con una modifica alla volta (massimo notti +1,
  consecutivi +1, senza un turno manuale: prima le notti PS/manuali, poi i
  turni manuali nei weekend di chi è sotto obiettivo), ogni prova ripetuta, in
  parallelo nei worker (~10–20 s). Risultato: ✓ cosa elimina l'avviso, ◐ cosa
  lo riduce. Solo indicazioni: il tabellone non viene toccato.

Esempio (settembre 2026 con un 3* ALPI di Ciampa il 16): la diagnosi indica
«Senza 3* (ALPI) di Ciampa mer 16: nessun weekend libero mancante».


## Novità 0.3.46 — il PS in altro ospedale occupa la giornata

Nuova spunta in Regole → Turni PS e affiancamento MDC: **«Un turno PS in
altro ospedale occupa tutta la giornata»** (attiva di default). Con un 1*
(mattina) o un 2* (pomeriggio) il medico non riceve turni automatici di
reparto né ambulatori in quel giorno; senza spunta l'altra fascia resta
assegnabile, come per un PS in sede. La regola vale in ogni fase (guardia
di `add`, `canR`, ambulatori, diagnosi) e nei validatori delle simulazioni.


## Novità 0.3.45 — turni PS in altro ospedale e affiancamento dell'MDC

- Nella finestra della cella, per i turni PS **1, 2, 3**, c'è il pulsante
  **«altro osp.»**: il turno è svolto in un altro ospedale. In tabellone ed
  Excel la sigla ha l'asterisco (es. `3*`, sottolineato se ALPI), senza
  legenda nell'Excel (nel tabellone dell'app sì). Per chi lo fa vale come sempre: punti (ALPI 0), riposo dopo la
  notte, conteggio notti.
- Regole → **Turni PS e affiancamento MDC**: per ogni codice (1 mattina,
  2 pomeriggio, 3 notte) si sceglie se il turno ordinario e quello ALPI
  (sottolineato) di un collega valgono come compagno dell'MDC. I turni in
  altro ospedale non lo sono mai. Default: tutti validi, come prima.
- Una sola regola (`compagnoMDC`) usata da generazione, capacità dei weekend
  e diagnosi; i validatori delle simulazioni la riscrivono per conto proprio.


## Novità 0.3.44 — scheda Reparto, esporta/importa configurazione

Ciò che era scritto nel codice per il reparto d'origine diventa impostabile
dall'app, in Regole → **Reparto**:
- intestazione dell'app (azienda, presidio, unità operativa) e del riepilogo;
- intestazione dell'Excel (tre righe) e sigla sopra la griglia;
- logo dell'Excel: predefinito, nessuno, oppure caricato (PNG/JPEG, max 500 KB);
- festività locali (es. il santo patrono): valgono come un festivo nazionale
  in tutto il motore (fabbisogno festivo, niente ambulatorio, notte prefestiva).
**Esporta / Importa configurazione**: un file con regole, ambulatori, scheda
reparto ed elenco dei medici (non i turni), per avviare un altro reparto da
una configurazione esistente. All'importazione l'elenco dei medici si
sostituisce solo su conferma; i turni non vengono toccati. «Ripristina
default» delle regole non cancella la scheda Reparto.
Senza modifiche tutto resta come prima (valori storici di Medicina Interna,
patrono 8 settembre).


## Novità 0.3.43 — ambulatori solo in alcune settimane del mese

Alcuni ambulatori non si fanno ogni settimana: 2° e 4° giovedì, primo e
ultimo martedì, una volta al mese… Nel pannello Ambulatori ogni giorno ha
ora la spunta «per settimana»: se attiva, la fascia si sceglie per ciascuna
occorrenza del giorno nel mese (1ª, 2ª, 3ª, 4ª, 5ª, Ultima), anche diversa
fra le settimane (es. 2° giovedì di mattina, 4° di pomeriggio). «Ultima» è
l'ultimo quel giorno del mese: se coincide con la 4ª o la 5ª scelta, le fasce
si sommano (un solo giorno). Senza spunta tutto resta come prima (ogni
settimana); i festivi saltano come sempre. Rotazione, equità, fabbisogno e
bilancio contano solo i giorni effettivi.

Collaudo: 8 test nuovi (mesi con 4 e 5 occorrenze, primo/ultimo, fasce
sommate, salvataggio, fabbisogno, generazione); 320 mesi casuali con
ambulatori per settimana (`harness/ambsett.ts`, genera + completa +
equilibra): nessuna violazione nuova (validatori indipendenti, che calcolano
le settimane per conto loro); gli ambulatori scoperti sono tutti senza alcun
abilitato disponibile quel giorno.


## Novità 0.3.42 — pulsante «③ Equilibra» (facoltativo)

"Completa obiettivi" non rimaneggia i turni già assegnati. Quando si vuole più
equità, il nuovo pulsante «③ Equilibra» (accanto a «② Obiettivi») scambia
turni AUTOMATICI fra gli MR:
- notti: una notte passa da chi ne ha di più a chi ne ha di meno; chi la cede
  riprende turni di giorno per gli stessi punti (l'MDC tiene le sue notti);
- mattine/pomeriggi: scambi di fascia nello stesso giorno e anche fra giorni
  diversi (chi ha troppi pomeriggi cede un pomeriggio e prende la mattina di
  un collega in un altro giorno).
Ogni scambio lascia invariati turni e punti di ciascuno, copertura, regole,
weekend liberi e carico weekend; manuali, sottolineati, MDC e ML non si
toccano. Prezzo accettato dal reparto: un blocco di mattine può accorciarsi di
un giorno. Dopo l'uso un riquadro mostra, per ogni MR cambiato, mattine,
pomeriggi e notti prima → dopo; le celle cambiate sono evidenziate e
«Annulla» riporta il tabellone esattamente a prima.

Misurato su 360 mesi casuali (`harness/equilibra.ts`: stesso tabellone prima
e dopo, quindi nessun rumore): 240 mesi normali — squilibrio mattine/pomeriggi
fra MR 4,07 → 2,60 (migliora in 153 mesi, peggiora in 0), forbice della quota
di pomeriggi 23,2% → 15,3%, pomeriggi del più carico sopra la media 2,68 →
2,37; continuità piena nei giorni senza ML 55,2% → 53,8%. 120 mesi con molte
assenze: squilibrio 4,65 → 3,59. Invariati errori, buchi, weekend, notti,
obiettivi; nessuna violazione nuova (validatori indipendenti). Tempo medio
pochi millisecondi. Lo scambio fra giorni diversi aggiunge poco rispetto al
solo stesso giorno (4,07 → 2,72 senza) ma riduce i giorni isolati.


## Novità 0.3.41 — notti uguali fra gli MR anche nei mesi con molte assenze

Caso segnalato (ottobre 2026, molte assenze ed esclusioni): spesso un MR
finiva a 3 notti mentre altri a 5. Il riequilibrio notti (0.3.38) poteva
passare una notte al medico rimasto indietro solo se era libero, o cedendo il
suo turno di QUEL giorno; ma per fare la notte serve libero anche il giorno
dopo (riposo), e quasi sempre il ricevente lavorava. Ora:
- SCAMBIO COMPLETO: chi cede la notte si libera il giorno della notte e quello
  dopo, quindi prende i turni di giorno automatici del ricevente in quei due
  giorni (e la mattina del secondo giorno dopo, vietata dopo una notte).
  Copertura identica, ogni inserimento passa da tutte le regole;
- l'MDC tiene sempre le sue notti (ne fa poche, solo accanto a un «3» di un
  MPS): non entra nel riequilibrio.
Come prima, la mossa si tiene solo se copertura, regole, weekend e punteggio
non peggiorano.

Misurato: ottobre (`harness/ottobre.ts`, 10 generazioni) un MR a 3 notti in
9 generazioni su 10 → 0 su 10 (tutti a 4-5, forbice 1,8 → 1,0, il minimo).
Confronto con la 0.3.40 su 360 mesi casuali (`harness/confronto.ts`, stessi
semi e tempo): 240 mesi normali — forbice notti fra TUTTI gli MR 1,06 → 0,89,
mesi con un MR a 2+ notti da un altro 29% → 17% (migliora in 29, peggiora in
1); 120 mesi con molte assenze (PESANTE=1) — forbice 1,72 → 1,39, mesi con
un MR a 2+ notti da un altro 62% → 44%. Invariati errori, buchi, weekend
liberi/lavorati, carico weekend, continuità, obiettivi; lieve aumento della
forbice dei turni totali fra MR presenti tutto il mese (4,09 → 4,15) e dei
pomeriggi (2,87 → 2,93): lo scambio completo sposta anche turni di giorno.
Weekend su TUTTI gli MR (anche con assenze): forbice dei weekend lavorati
1,63 → 1,60 (normali) e 1,80 → 1,80 (pesanti); forbice dei weekend liberi
fra quelli in cui il medico era disponibile 1,75 → 1,70 e 1,38 → 1,35.
`harness/nottiregole.ts` 0 violazioni, copertura identica; fuzz 0
violazioni nuove.

## Novità 0.3.40 — continuità delle mattine nei giorni senza ML

La regola "Continuità mattine (blocchi)" ora segue l'idea del reparto: nei
giorni in cui l'ML non fa la mattina (assenze, domeniche, festivi) UNA SOLA
CATENA di blocchi dà continuità. Il primo blocco parte dall'ultima mattina
dell'ML (lo affianca), ogni blocco dura ~N giorni e il successivo inizia
nell'ultimo giorno del precedente (passaggio di consegne), l'ultimo accompagna
la prima mattina dell'ML al rientro. Se il portatore si ferma all'improvviso,
entra di preferenza chi ha fatto la mattina o il pomeriggio del giorno prima;
se nessuno può, la catena riparte appena possibile. Prima: due corsie
sfalsate, aggancio all'ML e passaggio di consegne solo "se c'era spazio".

È un VALORE AGGIUNTO, mai un vincolo:
- la catena usa solo le mattine MINIME dei feriali (ML + catena ai bordi,
  uscente + entrante ai cambi): non aggiunge turni; weekend e festivi restano
  alla loro fase, la catena si adatta a chi vi fa la mattina;
- nel punteggio un passaggio senza continuità pesa poco (8, 4 se c'è almeno
  il pomeriggio del giorno prima), solo con la regola accesa;
- una rifinitura (`rifinisciContinuita`) sposta o scambia una mattina a favore
  di chi dà continuità SOLO se nient'altro peggiora: copertura, regole,
  weekend liberi, carico weekend, ogni altro termine del punteggio ed
  equilibrio mattine/pomeriggi fra gli MR.

Misurato (`harness/finale.ts`, 18 scenari × 4, tabellone completato, 0.3.39 →
0.3.40): nei giorni senza ML continuità piena 33% → 42%, nessuna continuità
50% → 42%; violazioni 0, buchi 1,32 → 1,22, carico weekend 1,01 → 0,99,
equilibrio M/P 4,18 → 4,06; weekend liberi mancanti 0,68 → 0,71 (solo nello
scenario con obiettivi insufficienti, dove il nuovo tabellone copre più celle:
buchi 14 → 12,5), giorni isolati 7,7 → 8,0 al mese. Esempio del reparto
(gennaio 2025, ML assente 8-9, 15-18, 20-21; `harness/catena.ts`): continuità
piena 11/19 → 14/19 passaggi.

Confronto con la 0.3.39 su 120 mesi CASUALI (`harness/confronto.ts`: squadra,
assenze dell'ML, ferie, esclusioni, manuali, regole e ambulatori variabili;
stessi semi, stesso tempo): continuità piena nei giorni senza ML 46,8% →
51,5% (migliora in 56 mesi, peggiora in 8), nessuna continuità 37,1% →
31,6%; invariati errori, buchi, weekend liberi (mancanti 1,73 → 1,69),
carico weekend (fuori forchetta 0,98 → 0,99; forbice fra MR 0,89 → 0,86),
weekend lavorati, notti, mattine/pomeriggi e obiettivi. Unico effetto
negativo: la forbice delle sole notti di sabato/domenica/festivi fra MR
1,21 → 1,27 (in 11 mesi su 120 +1 notte), compensata nel carico weekend
complessivo, che resta equilibrato.

Provati e scartati: preferenza di continuità dentro "Completa obiettivi"
(nessun effetto misurabile: le mattine feriali dei giorni senza ML sono già
della catena, le domeniche non le assegna) e peso della continuità più alto
(20-80: più continuità ma mattine/pomeriggi meno equilibrati; con anche
l'equilibrio M/P nel punteggio la continuità torna al livello di peso 8).


## Novità 0.3.39 — "Completa obiettivi": MR e MDC serviti a turno

Caso segnalato (gennaio 2026 vuoto): dopo "Completa obiettivi" un MR aveva 11
pomeriggi e 27/27 turni, un altro 5 pomeriggi e 17/27. Causa: gli MR venivano
riempiti uno alla volta fino all'obiettivo; nei mesi in cui i posti feriali
non bastano (e le mattine sono in gran parte di ML e MDC) il primo servito
prendeva quasi tutti i pomeriggi liberi e gli ultimi restavano indietro.
Ora, dopo l'ML (invariato, per primo), MR e MDC ricevono UN turno alla volta,
a chi è più lontano dal suo obiettivo: l'MDC è alla pari degli MR (prima era
servito per primo e arrivava a obiettivo a spese degli MR). Per gli MR la
fascia è scelta per equilibrio mattine/pomeriggi; l'MDC in questa passata fa
mattine, i pomeriggi da secondo medico nelle passate successive. Nessun turno
viene spostato.

MDC: alla pari invece che per primo o per ultimo (gennaio, obiettivo MR 27:
MR in media 20,9 / 21,7 / 22,3, MDC 20,7 / 15,3 / 11,0 su 21). "Per ultimo"
scartato: nei mesi con posti appena sufficienti lasciava posti inutilizzati
(le mattine andavano agli MR, all'MDC restavano pomeriggi in cui sarebbe
stato solo). Con obiettivi realistici per il mese (≤ 20 a gennaio) le tre
varianti danno lo stesso risultato: tutti a obiettivo.

Misurato: gennaio (`harness/gennaio.ts`, 4 generazioni) forbice dei
pomeriggi fra MR 8,5 → 2,5, dei totali 8,0 → 1,3, turni assegnati identici;
MR 21-23 su 27, MDC 14-16 su 21 (prima 17-27 e 20-21).
Tabellone finale (`harness/finale.ts`, 72 mesi, 0.3.38 → 0.3.39): forbice dei
totali MR 3,4 → 1,1, dei pomeriggi 4,2 → 2,2, scarto M/P 6,0 → 4,2, punti
sotto obiettivo MR 12,4 → 11,1, MDC 0,6 → 2,1; errori, buchi, weekend,
consegne P→M (43%) e continuità M→M (97,6%) invariati; blocchi di mattine
2,26 → 2,17.
Configurazioni casuali (180): 0 violazioni nuove. Test in `analisi038.test.ts`.


## Novità 0.3.38 — equità di notti e di mattine/pomeriggi fra gli MR

**Notti fra gli MR.** La fase notti sceglie prima il medico "meno vincolante"
(serve a coprire le notti difficili) e solo a parità quello con meno notti; il
punteggio misurava la varianza su MR+MDC, con l'MDC quasi sempre a 0 (fa la
notte solo accanto a un «3» di un MPS). Esito: fra MR presenti tutto il mese
capitava 3 contro 5 notti. Ora:
- il punteggio confronta le notti dei soli MR con la stessa quota per tutti
  (la media; le ferie non la spostano, per scelta del reparto) (`scartoNotti`);
- un passaggio di rifinitura (`riequilibraNotti`) sposta una notte automatica
  da chi è sopra quota a chi è sotto, direttamente o con uno scambio (il
  ricevente cede la sua M/P di quel giorno); ogni mossa rispetta tutte le
  regole e si tiene solo se copertura, weekend liberi ed equilibrio weekend
  non peggiorano.
Tabellone finale (18 scenari × 4): forbice di notti fra MR presenti tutto il
mese 1,17 → 0,75 per mese; `harness/nottiregole.ts` (tutte le combinazioni
delle regole della notte, 600 prove): 0 violazioni nuove, copertura identica.

**Rientri rapidi P→M neutri.** Dalla 0.3.28 il punteggio penalizzava (peso 4)
il pomeriggio seguito dalla mattina il giorno dopo, e la compattazione cercava
di eliminarlo. Per il reparto è un passaggio di consegne utile: peso 0.

**Equilibrio mattine / pomeriggi fra gli MR** (`riequilibraMP`, MDC e ML
esclusi). Due MR che lavorano lo stesso giorno feriale, uno
di mattina e l'altro di pomeriggio, si scambiano la fascia (A conta come
mattina, Ap come pomeriggio) se avvicina entrambi alla quota di mattine della
squadra: copertura, carichi e giorni lavorati identici. Scambio rifiutato se
viola regole, peggiora copertura/weekend/punteggio (blocchi di mattine
compresi) o spezza la continuità. Solo in generazione. Verifica sul tabellone finale (`harness/finale.ts`,
18 scenari × 4, 0.3.37 / senza scambio / con scambio): violazioni 0/0/0, buchi
e weekend invariati, scarto M/P 8,96 / 8,75 / 6,73, forbice della quota di
mattine fra MR 32% / 32% / 25%, continuità M→M 97,7 / 97,7 / 97,9%, giorni
isolati 9,3 / 9,5 / 9,6 al mese.

**"Completa obiettivi": fascia scelta per equilibrio.** Nessun turno viene
spostato; cambia solo la SCELTA al momento di assegnare. Prima ogni MR
riceveva solo mattine nella prima passata (i pomeriggi venivano dopo, per chi
restava indietro). Ora a ogni turno di un MR si sceglie la fascia in cui è più
indietro rispetto alla quota di mattine della squadra (poi l'altra, se non ci
sono posti legali), e i pomeriggi si danno di preferenza attaccati ad altri
giorni lavorati. Ordine dei medici, ML, MDC e passate successive invariati.
Tabellone finale (72 mesi, con scambio): scarto M/P 6,73 → 6,00, forbice
della quota di mattine 25% → 22%, giorni isolati 9,6 → 7,7 al mese, punti
sotto obiettivo degli MR 13,3 → 12,4; continuità M→M 97,9 → 97,7%, blocchi di
mattine 2,30 → 2,26; errori, buchi, weekend invariati.

Provato anche "a monte" (tetto alle mattine di ciascuno dentro "Completa
obiettivi", notti scelte prima per numero di notti): da solo riduce poco lo
squilibrio (mattine/pomeriggi -5%, notti 20,7 → 15,3 contro 11-12 del
riequilibrio) e sulle notti toccherebbe il criterio che apre le notti
difficili. Non adottato.

**MDC e pomeriggi.** Verificato che la possibilità dell'MDC di fare il
pomeriggio accanto a un collega è usata correttamente: in generazione l'MDC
non può coprire il minimo di un pomeriggio (1 medico: sarebbe solo), quindi
fa mattine (dove il minimo è 2 e conta davvero); nei weekend e festivi il
massimo è 1 per fascia, quindi niente pomeriggi salvo un «2» di un MPS. In
"Completa obiettivi" l'MDC prende pomeriggi come secondo medico (3-5 al mese
negli scenari di prova). Totale posti mancanti invariato: è il fabbisogno
massimo del pannello Regole a limitare, non l'MDC.

Regole della notte (`harness/nottiregole.ts`): `riequilibraNotti` provato con
tutte le combinazioni di max notti (3-6), notti di fila (1-3), notte-libero-
notte, riposo esteso e mattina dopo la notte, su 5 scenari (anche con notti
del mese precedente e notti manuali): 600 prove, 425 notti spostate, 0
violazioni nuove, copertura identica, manuali intatti.

Test: `analisi038.test.ts`. Harness: `harness/equita.ts`, `harness/nottiregole.ts`, `harness/mp.ts`, `harness/continuita.ts`, `harness/finale.ts`; gli scenari sono ora
in `harness/scenari.ts`, condivisi.

## Novità 0.3.37 — analisi di generazione e diagnosi

Revisione completa del motore di generazione e della diagnosi, con ogni
intervento misurato su `harness/sim.ts` (18 scenari × 3 ripetizioni, stessi
semi e stesso tempo, contro la 0.3.36; validatori indipendenti: 0 violazioni).

**Risultati complessivi** (54 generazioni, verifica finale): buchi di copertura
92 → 71, mesi perfetti 41 → 43, weekend liberi mancanti 39 → 35, tempo −21%,
violazioni 0 → 0. Costo: sforo obiettivi 25 → 35 punti totali e penalità
"soft" +2%, quasi tutti in `giu26-obj15` (obiettivi insufficienti: le celle in
più coperte finiscono a chi è già a obiettivo, e un buco vale più di uno
sforo). Nell'app la pagina non si congela più a fine generazione (da 5,8–8,7 s
a ~0,04 s).

**Verifica per ablazione**: ogni intervento della rifinitura è stato spento uno
alla volta. Il tappabuchi vale 10 buchi su 71, l'ambulatorio mobile 2 (caso
settembre con lunga assenza), `completaML` porta l'ML a 25/25 (senza: 15–23/25),
`sistemaMdcAmb` evita l'MDC solo con l'ambulatorio. Due micro-ottimizzazioni e
una modifica al punteggio dei tentativi, senza effetto misurabile, sono state
tolte. La generazione di base (`harness/det.ts`) dà un'impronta IDENTICA alla
0.3.36.

Motore:
- **Calendario memorizzato** (`date.ts`): giorno della settimana e festivi
  venivano ricalcolati milioni di volte (quasi metà del tempo nei mesi
  difficili). Generazione 2,2× più veloce, impronta deterministica IDENTICA.
- **Tappabuchi finale** (`tappaBuchi`): la riparazione per finestre è
  tutto-o-niente e lasciava giorni interi vuoti ai bordi del mese pur con
  medici disponibili. Ora le celle coperibili si coprono una a una, senza mai
  togliere weekend liberi a nessuno (quelle coperture restano all'ultima chance).
- **Ambulatorio riassegnabile nella riparazione**: se il titolare della A è
  l'unico che chiuderebbe un buco, `riparaBuchi` prova a spostare la A a un
  altro abilitato (settembre con lunga assenza: 3 buchi → 0).
- **"Max turni associati / settimana" è una regola vera**: prima era solo una
  preferenza di una fase, con settimane a blocchi di 7 giorni dal giorno 1
  (con limite 1, 4 tabelloni su 5 lo superavano). Ora vale per ogni
  inserimento, su settimane lunedì–domenica, ed è segnalata in validazione.
- Predicato unico `ambAssegnabile` per fase ambulatorio, riparazione e diagnosi.
- Correzioni: `restore` ignorava l'ambulatorio di A/Ap; il "miglior parziale"
  contava A/Ap e codici PS come copertura di reparto.

Diagnosi:
- **Mai più verdetti "strutturali" non verificati**: se il tempo finiva, la
  diagnosi ripiegava su "mancano materialmente i medici" (falso con obiettivi
  insufficienti). Il risolutore ora dice se il fallimento è dimostrato; se no
  l'esito è "indeterminato".
- **Bilancio del mese**: se gli obiettivi non bastano al fabbisogno, la
  diagnosi lo dice con i numeri (nuovo riquadro) e la sonda degli obiettivi
  va per prima.

Interfaccia:
- Rifinitura finale in un Web Worker (ripiego sul thread principale).
- "Completa obiettivi" dice chi resta sotto obiettivo e perché, invece di
  "completati!" in ogni caso.

Collaudo a configurazioni casuali (`harness/fuzz.ts` + validatori indipendenti
`harness/validatori.ts`): 180 configurazioni casuali di squadra, regole,
assenze, esclusioni, manuali, mese precedente e ambulatori; generazione completa
+ "Completa obiettivi". Configurazioni con violazioni: 87 nella 0.3.36 → 3,
tutte segnalate in validazione e strutturali (MDC unico abilitato disponibile
per un ambulatorio di pomeriggio senza colleghi). Il fuzz ha trovato due
difetti già presenti nella 0.3.36, ora corretti:
- **Due turni nella stessa fascia** (ambulatorio + reparto: A+M, Ap+P): lo
  "scambio compensato" del riequilibrio weekend saltava il controllo. Ora
  `canR` e `add` rifiutano sempre un secondo turno nella stessa fascia.
- **MDC da solo con l'ambulatorio**: la fase ambulatorio gira a tabellone
  vuoto. Ora la rifinitura sposta l'ambulatorio a un altro abilitato non MDC
  (`sistemaMdcAmb`); se l'unico abilitato libero è un MDC, l'ambulatorio resta
  a lui e la validazione segnala l'MDC rimasto solo.

ML e giorni consecutivi (`harness/mlconsec.ts`): con il tetto da 7 a 2 l'ML
lavora gli stessi turni (sequenze fino a 6 giorni), mai segnalato; MR e MDC
restano sempre entro il tetto.

**ML fino all'obiettivo.** L'ML fa solo mattine non festive (lun–sab), quindi
ogni mattina che perde è un turno che non recupera. Tre punti gliene toglievano:
la compattazione (spostava la sua mattina "isolata", es. lunedì 1 giugno prima
del festivo del 2: ML a 24/25 con la mattina libera), le fasi che davano il
sabato ad altri prima di lui, e "Completa obiettivi", che serviva prima i meno
carichi e non guardava i sabati. Ora la compattazione non gli toglie turni, un
passaggio finale (`completaML`) gli dà le mattine libere o gliele fa cedere da
un collega (mai manuali, copertura invariata, nessun MDC lasciato solo) e il
pulsante 2 lo serve per primo. Vale anche per la variante "ultima chance"
(`UC`) della rifinitura. Misurato: da 23-24/25 (e 15-23/25 con due ML)
a 25/25 in tutti i casi di prova. Gli harness `sim.ts`/`stress.ts` ora esentano
l'ML dal controllo dei consecutivi, come il motore.

Test: `analisi037.test.ts`. Harness: `harness/multiamb.ts` (stress più ambulatori).

## Novità 0.3.36 — più ambulatori, ciascuno coi suoi abilitati

Il pannello **Regole → Ambulatori** sostituisce "Giorni di ambulatorio": ora è
un elenco di ambulatori (aggiungi / elimina), ognuno con

- **nome** e **sigla** (quella che compare in tabellone ed Excel: `DIA` di
  mattina, `DIAp` di pomeriggio);
- **giorni e fascia**: per ogni giorno feriale —, Mattina, Pomeriggio o
  Mattina + pomeriggio;
- **medici abilitati**, modificabili anche dalla scheda del medico (una
  casella per ambulatorio).

Il generatore assegna ogni ambulatorio solo ai suoi abilitati. L'equità è
misurata sul **totale** degli ambulatori fatti (chi è abilitato a più
ambulatori non ne fa di più), con un unico cursore di rotazione fra mesi.
Due ambulatori nella stessa fascia dello stesso giorno vanno a medici diversi.
Un ambulatorio senza abilitati resta scoperto ed è segnalato col suo nome.

Dati: ogni A/Ap porta l'id del suo ambulatorio (`Turno.amb`); le abilitazioni
stanno su `Medico.ambulatori`. **Compatibilità**: le regole salvate prima
(giorniAmb/fasceAmb) diventano l'ambulatorio "Ambulatorio" (sigla `A`); i
medici col vecchio flag vi risultano abilitati; le A/Ap già in tabellone gli
appartengono. A regole di default l'impronta deterministica (`harness/det.ts`)
è identica alla 0.3.35. Test: `piuAmbulatori.test.ts`.


## Novità 0.3.35 — ambulatorio anche di pomeriggio

Nel pannello **Regole → Giorni di ambulatorio**, per ogni giorno selezionato
si sceglie ora la fascia:

- **Mattina** (default, comportamento storico): turno `A`;
- **Pomeriggio**: nuovo turno `Ap` (ambulatorio di pomeriggio);
- **Mattina + pomeriggio**: sia `A` sia `Ap`, due slot distinti assegnati con
  la stessa rotazione/equità fra gli abilitati — di norma a due medici diversi
  (lo stesso medico prende entrambi solo se nessun collega è disponibile, e
  sempre nel rispetto della distanza fra giornate piene).

La `Ap` si comporta come un pomeriggio per tutte le regole (Regola N, Xp,
distanza associati, affiancamento MDC) ma, come la `A`, non conta nel
fabbisogno di reparto. Pesa 1 sull'obiettivo, si inserisce anche a mano dal
CellModal e compare nella riga di copertura con un quadratino per slot
(`A?`/`Ap?` se scoperto). Il fabbisogno del mese conta 2 slot nei giorni
mattina + pomeriggio. Regole salvate prima della 0.3.35: tutto resta di
mattina. Test: `ambulatorioFasce.test.ts`.


## Novità 0.3.34 — equità degli ambulatori con A manuali

`faseAmbulatorio` distribuiva le A con un round-robin che contava POSIZIONI
nella lista degli abilitati, non ambulatori davvero fatti. Il giorno con una A
MANUALE veniva saltato dal `continue` in cima al ciclo SENZA far avanzare
`nextIdx`, quindi il manuale non consumava alcun giro: chi ne aveva già uno
rientrava in gara alla pari con chi non ne aveva nessuno. (Anche
`calcAmbRotNext` conta le sole A automatiche, quindi il manuale era invisibile
pure alla rotazione fra mesi.)

Caso reale, settembre 2026: 4 abilitati, 4 martedì (l'8 è il patrono) e una A
manuale su Renis il giorno 1. Risultato: **Renis prendeva sempre 2 ambulatori
su 4 e un altro restava a 0, per OGNI valore del cursore di rotazione** — esito
deterministico, non sfortuna.

Ora la chiave primaria dell'ordinamento è il CARICO EFFETTIVO del mese (A
manuali comprese) e la distanza dal cursore è il solo spareggio. A carichi pari
— il caso tipico del primo giorno del mese, tutti a zero — l'ordine coincide
con quello di prima: la rotazione FRA MESI resta intatta, dentro il mese vince
l'equità.

Misure — scenario reale, 6 run appaiati (pipeline completa, tutti gli indici
di rotazione):

| | prima | dopo |
|---|---|---|
| ripartizione | sempre 2/1/1/0 | **sempre 1/1/1/1** |
| spread max−min | 2,00 | **0,00** |
| `wkScarto` medio | 2,50 | **1,50** |
| soft medio | 692 | **689** |
| copertura completa | 6/6 | 6/6 |

Rotazione su 12 mesi consecutivi senza manuali (cursore riportato di mese in
mese come fa la UI): 13/13/13/12 prima e dopo, `max−min = 1`. Con ambulatorio
3 giorni a settimana (`giorniAmb: [0,2,4]`), 6 mesi: 19/19/18/18 in entrambi.
Dove era già equo la patch non cambia nulla.

Nessun aumento dei fallimenti di fase: su 40 restart deterministici per
scenario, gli ambulatori mancanti restano identici prima e dopo.

Un caso resta a spread 2 ed è CORRETTO: in agosto 2026 il giorno 25 ha due
abilitati bloccati da una `L` manuale, quindi la seconda A può andare solo a chi
ne ha già una. Lì la patch è un no-op esatto — i risultati coincidono
bit-a-bit con quelli di prima.

Test: `equitaAmbulatorio.test.ts` (3 casi). Il caso «A manuale» FALLISCE sul
motore pre-0.3.34 e passa dopo: fissa esattamente la regressione.

## Novità 0.3.33 — straordinari e ALPI nel riepilogo, mattina a g+2

### 1. Sottolineatura anche sulla N

`TS` in `src/components/costanti.ts` include ora la `N`. Il motore era già
pronto: `vt("N", sott)` vale 0, quindi una N sottolineata è lavoro reale che NON
scala l'obiettivo mensile — la semantica dello straordinario. Continua invece a
contare per il tetto `maxNotti`, per l'equità delle notti e per i festivi
lavorati: una notte affatica comunque, sottolineata o no.

### 2. Riepilogo del medico

Due contatori nuovi in `src/engine/bilancio.ts`, speculari fra loro:

| | cosa conta | pesi |
|---|---|---|
| `alpiMedico` | turni di PS SOTTOLINEATI | 1 e 2 → 1, il 3 → 2 |
| `straordinariMedico` | turni di reparto SOTTOLINEATI | M e P → 1, la N → 2 |

Sono DISGIUNTI per costruzione: `STRAORD` usa i tipi esatti `M`/`P`/`N`, quindi
l'ambulatorio (`A`) non è straordinario e i codici PS finiscono solo in ALPI.
In entrambi il peso è quello della versione PIENA (`vt(tipo, false)`): il turno
c'è stato, non conta l'obiettivo che non scala.

Nuovo ordine, in card e in «Copia riepilogo»: **turni totali → straordinari →
PS (di cui ALPI) → festivi lavorati → weekend liberi → ambulatorio → permessi**.
Il blocco M/P/N resta attaccato al totale, di cui è la scomposizione. «Weekend
lavorati» è ora «Festivi lavorati» (solo etichetta: la metrica `pesoWeekend` è
invariata). L'ALPI compare accanto al PS solo quando è > 0.

### 3. Regola della notte: nuova opzione «Mattina» a g+2

Nuova regola configurabile `mattinaDopoNotte`: due giorni dopo una notte è
ammessa anche una Mattina (M, A o 1), non solo il Pomeriggio. Innestata nei
QUATTRO punti che decidono la cosa, così generazione, inserimento manuale e
validazione dicono la stessa cosa:

- `violaG2` — cosa vìola il g+2 di una notte (usato da `canN` e da `checkRegolaN`)
- `canMatt` — la M a g+2
- il calcolo di capacità in `ctx` (`f==="M" && manNight(g-2)`)
- `opzioni` in `diagnosi.ts`, per la diagnosi delle impossibilità certificate

È ORTOGONALE a `notteLiberoNotte` (che riguarda la N a g+2): possono stare
accese insieme. `riposoEsteso` le neutralizza entrambe, come già faceva.

Il pannello Regole ha ora un box **REGOLA DELLA NOTTE** a tendina che raccoglie
tutto quanto riguarda le notti: `maxNotti` e `maxNottiConsec` (migrati da
«Limiti per medico») più i tre toggle sotto «Cosa è ammesso due giorni dopo la
notte (g+2)». La riga di riepilogo resta sempre visibile:
`g+1 sempre libero · a g+2 P · M · N · max 5 notti/mese, 2 di fila`.
Accendere un toggle spegne quelli in conflitto (tabella `TOGGLE_NOTTE`, campo
`spegne`), così il pannello non mostra mai due regole che si annullano.

### Verifiche

- **154/154 test** (140 preesistenti + 14 nuovi: `mattinaDopoNotte.test.ts`,
  `contatoriRiepilogo.test.ts`), build e typecheck puliti.
- **Impronta deterministica identica alla 0.3.32**: `harness/det.ts` genera 100
  tabelloni con SALT fissi (2 mesi × 2 valori di `maxConsec` × 25 restart),
  senza fasi a tempo, e confronta l'hash di ognuno — `a26ddccbd5410baa` in
  entrambi i rami. A regole di default la modifica è un no-op PROVATO.
  L'impronta deterministica è preferita a `harness/sim.ts` per questo confronto:
  sim usa budget a wall-clock e ha una varianza run-to-run che renderebbe il
  raffronto inconcludente.

## Novità 0.3.32 — rifinitura multipla, uno per worker

`generaParallelo` sceglieva il vincitore fra i tabelloni GREZZI dei worker e
rifiniva solo quello. Ma `rifinituraFinale` (LNS + recupero weekend +
equalizzatore di carico + compattazione) è un hill-climb PATH-DEPENDENT: il
grezzo migliore non produce affatto il tabellone FINALE migliore. Ora si
conserva il best di OGNI worker e si rifiniscono tutti, tenendo il migliore
DOPO la rifinitura (`rifinisciCandidati`, stesso metro gerarchico `cmpMis`).

Uno per worker e non i top-K globali: i top-K globali arrivano quasi sempre
dallo stesso worker e sono quasi-cloni fra loro (misurato: nessun guadagno).
I best dei worker sono per costruzione punti di partenza DIVERSI (saltSeed
distinti).

`rifinisciCandidati` è MONOTONA per costruzione: parte dal risultato del
primario e lo sostituisce solo se `cmpMis` è strettamente migliore. Nella
stessa esecuzione non può quindi peggiorare l'esito. Due guardie: si esce
subito se il primario rifinito ha buchi (con i buchi la rifinitura attiva
l'ultima chance, e moltiplicarla ×4 non è accettabile), e `limite` è un muro di
wall-clock — ogni rifinitura riceve solo il tempo che resta, così il budget
promesso al chiamante resta un tetto reale.

Misure — settembre 2026 reale (scenario dell'utente), `maxConsec:5`, 24 run,
confronto primario→finale NELLA STESSA esecuzione (privo del rumore delle fasi
a budget di tempo):

| | primario | finale |
|---|---|---|
| scarto carico weekend medio | 1,42 | **1,21** |
| run con `wkScarto ≤ 1` | 14/24 (58%) | **17/24 (71%)** |
| run migliorati / peggiorati | — | **5 / 0** |
| costo rifinitura | ~200 ms | ~600 ms |

Nota sul soft: in 2 dei 5 run migliorati il soft SALE mentre `wkScarto` scende
(es. 643→741 con scarto 2→1). È corretto: `cmpMis` mette l'equità weekend prima
dell'organicità, ed è la stessa gerarchia usata da `registra()` e `prova()`.

Su 16 run appaiati a parità di seme (vecchio comportamento vs nuovo):
`wkScarto` medio 1,44 → 1,06, soft medio 667 → 633, run con `wkScarto ≤ 1`
da 9/16 a 13/16.

Regressione `harness/sim.ts` (18 scenari × 2): **0 violazioni, 18 migliorati,
0 peggiorati**, `wkScarto` totale 47 → 37, soft medio 680 → 674.
Harness dedicato allo scenario: `harness/set26.ts` + `scenario_settembre2026.json`.

### Vicoli ciechi documentati (misurati e scartati)

Il caso di partenza era: un tabellone di settembre 2026 ottimo per equità
weekend usciva solo dopo moltissime generazioni. Diagnosi: `wkScarto=2` in
pratica sempre, `wkScarto=1` raro. Cose provate e BOCCIATE dai numeri:

- **Budget pieno dopo il primo perfetto.** `OTTIM_MS = min(4000, maxMs*0.4)`
  spegne metà dei worker a 4-5,6 s su 9,5 (telemetria). Alzarlo a `maxMs`: su 7
  run appaiati scarto weekend IDENTICO (1,29 vs 1,29), soft PEGGIORE (654 vs
  639), +50% di CPU. La ricerca satura presto: conta più la diversità fra
  worker che la profondità di uno solo. Tetto lasciato invariato.
- **Riparazione dei near-miss** (`riequilibraWeekendLiberi` sui tabelloni con
  `buchi=0 && wkDef>0`, dentro `registra`): 25 riparati su 705, tasso `s=0` da
  16,6% a 19,3%, zero effetto sullo scarto weekend.
- **Ordinamento quota-aware** in `coperturaWeekend` e `faseNotti` (penalizzare
  `cntWk + pesoSlot > quota.hi`): distribuzione di `wkScarto` invariata su 300
  restart.
- **Ridistribuzione CP di tutti gli slot weekend** sul tabellone finito
  (svuota e ri-risolve con MRV + branch&bound): 6.000-9.000 foglie complete
  raggiunte, **zero valide** — a feriali fissi ogni distribuzione con
  `wkScarto ≤ 1` viola i weekend liberi. La struttura weekend non è
  riparabile a posteriori, deve uscire giusta dalla ricerca: è il motivo per
  cui l'intervento è finito sulla SELEZIONE dei candidati e non su una nuova
  fase di riparazione.
- **Scambio compensato di partecipazione weekend** (due medici si scambiano
  due interi weekend, liberi invariati): a somma zero, tutti i weekend valgono
  ~2 punti a testa.

## Novità 0.3.31 — festività locale del santo patrono (8 settembre)

L'8 settembre (Madonna dell'Olmo, patrona di Cava de' Tirreni) è ora trattato
come un festivo a tutti gli effetti. L'innesto è UNICO — `isHol` in
`src/engine/date.ts` — perché tutto il resto del motore e della UI si appoggia
già a quel predicato:

```ts
const FESTIVI_LOCALI = new Set([
  "09-08", // Madonna dell'Olmo — patrona di Cava de' Tirreni
]);
export function isHolLocale(m,d){ … }          // chiave "MM-GG", senza anno
export function isHol(y,m,d){ return holSet(y).has(…) || isHolLocale(m,d); }
```

Scelte di progetto:
- `holSet` NON è stato toccato: resta l'elenco delle sole festività NAZIONALI,
  con la sua cache per anno (che così non va mai invalidata). La separazione è
  verificata da un test (`holSet(2026)` non contiene `2026-09-08`).
- Chiave `"MM-GG"` senza anno: la data è fissa, la stessa riga vale per ogni
  anno futuro senza manutenzione. Aggiungere un'altra festa locale = una
  stringa in più nel Set (le feste patronali MOBILI non sono supportate:
  servirebbe una chiave completa `"AAAA-MM-GG"`).
- `date.ts` resta PURO (nessun import nuovo): la variante configurabile da
  pannello (campo in `Regole` + UI + persistenza) è stata valutata e scartata
  per ora — l'unico manutentore è chi fa il deploy, e la data non cambia.
  Se un giorno servisse, l'upgrade tocca solo `isHolLocale`, non i chiamanti.

Effetti automatici (nessun altro file modificato): fabbisogno FESTIVO (1M/1P
invece di 2-3 / 1-2), ambulatorio soppresso, notte del 7 settembre PREFESTIVA
(peso 2), mattina dell'8 con peso 1 nell'equità dei festivi, colonna colorata
in griglia ed export Excel.

Test: nuovo `src/engine/__tests__/festivoLocale.test.ts` (8 test, suite a 140).
I due test di generazione asseriscono INVARIANTI DURI (tetti massimi, divieto
di ambulatorio nei festivi) e verificano i minimi solo se `r.ok`: con budget a
tempo il tabellone non è deterministico, e assertire `r.ok` misura la CPU
invece del codice. Stabilità verificata 12/12 run.

Misure A/B (harness/patrono.ts, motore con e senza la data locale):
- `set26-vuoto` (settembre 2026 pieno organico, 6 run/lato): buchi 0 → 0,
  violazioni 0 → 0. Unico effetto: l'ambulatorio del martedì 8 sparisce
  (A@8 6/6 → 0/6).
- `set27-mercoledì` e `set30-domenica` (controlli): invariati. Nel 2030 l'8
  cade di domenica ed era già festivo — nessun doppio conteggio.
- `set26-lungodeg` (scenario duro: un MR assente tutto il mese + uno per metà,
  20 run/lato + campione di conferma da 12): copertura INVARIATA (buchi 0.10 e
  0.17 su entrambi i lati), ma **equità weekend peggiore**: wkScarto 0.25 →
  2.05 (conferma: 0.33 → 2.08), wkDef 0.25 → 0.55. Causa: il festivo in più
  toglie ~3 slot al mese (fabbisogno ridotto + ambulatorio chiuso) mentre gli
  obiettivi restano a 25, quindi su un organico già sottile il carico migra sui
  weekend e la forchetta si allarga. Costo dichiarato e ACCETTATO: l'8 settembre
  è un dato di calendario, non un parametro da tarare.

Nota non correlata: `organicita.test.ts` ("la generazione resta senza
violazioni…", giugno 2026, budget 2000 ms) fallisce sporadicamente sotto carico
per lo stesso motivo — assertisce `r.ok` su una ricerca a tempo. In isolamento
6/6 run puliti. È flakiness PREESISTENTE, indipendente da questa versione.

---

## Novità 0.3.29 — carico weekend di chi ha turni weekend manuali

Problema segnalato e riprodotto (harness/wkman.ts): a un medico con 6 turni
weekend inseriti a mano la generazione aggiungeva quasi sempre altri slot
weekend (10/10 run), portandolo oltre la sua quota equa di carico in 3-5 run
su 10. Cause: i suoi weekend non sono riservabili come liberi (wkTargetMed
ridotto dai manuali) e il criterio di risparmio dei weekend liberi (costoWk,
v0.3.25) mette primo proprio chi ha la coppia sab-dom "già spesa".

Interventi, tutti verificati A/B con METRO DI GIUDIZIO UNICO (i tabelloni di
entrambe le versioni rivalutati dallo stesso valutatore, harness/eval.ts):

1. **Fix capacità fantasma M/P** (stessa classe del fix Notte v0.3.27): il
   "compagno" manuale che rende ammissibile uno slot festivo per l'MDC può
   saturare lui stesso il fabbisogno massimo (festivi 1/1): quello slot non
   aggiunge capacità a nessuno. wkCapacita/puoPortareWk ora lo riconoscono:
   niente più quote mai realizzabili che falsavano la forchetta d'equità.
2. **Protezione di chi ha carico weekend manuale**: negli ordinamenti dei
   cluster critici e del riempimento d'emergenza, un candidato con pavimento
   manuale (wkPavimento>0) che con lo slot supererebbe la propria quota alta
   scivola in fondo alla fila (mai un filtro: resta candidato se è l'unico).
   La condizione sul pavimento è essenziale: applicata a tutti bruciava
   coppie libere nei mesi senza manuali (misurato e scartato).
3. **Equalizzatore con scambio compensato**: se il ricevente è bloccato dal
   tetto dell'obiettivo, cede al donatore un suo slot feriale e prende lo
   slot weekend — i carichi restano invariati e il carico weekend migra.
4. wkQuota memoizzata nel ctx (invalidata dall'unico scrittore) e
   wkPavimento memoizzato: costo degli ordinamenti nuovi trascurabile.

Esito (18 scenari × 6 run, metro unico): violazioni 0=0, buchi identici,
wkDef −0.03, wkScarto −0.13 medio (punte: −1.5 obiettivi bassi, −0.83
notte-libero-notte), wkLibMin +0.02, nessun peggioramento ≥0.3 su alcuno
scenario. Scenario segnalato: 0/10 run sopra quota (prima 3-5/10). Percorsi
scartati perché misurati peggiori: quota "senior" al costoWk globale, quota
come spareggio senza condizione sul pavimento.

---

## Novità 0.3.28

### 1. Budget di tempo REALE (deadline dura del motore)

`maxMs` era rispettato solo FRA i restart/le iterazioni: un singolo run a
budget pieno (BT=60, TRIES=20, 200k nodi) su un mese molto vincolato durava
minuti. Misurato sull'harness multi-scenario: `generaConUltimaChance` >4 min
su organico ridotto, `riparaBuchi` da solo 37 s con obiettivi bassi, e la
ricerca sforava il budget di 3-5×. Ora `ENG.DEADLINE` (epoch ms, 0=off) viene
impostata dagli entry-point a tempo (`cercaMigliorTentativo`,
`generaConUltimaChance`, i passi di `rifinituraFinale`) dentro try/finally, e
i loop costosi la controllano periodicamente abortendo in best-effort: stessi
risultati quando il tempo basta, tabellone migliore-fin-lì quando non basta.
Sui tre scenari patologici: da >4-10 min a 5-13 s totali, zero regressioni
sulla suite e sull'harness.

### 2. Organicità dei turni (lavIso / quickPM + compattaTurni)

Problema misurato: anche nei mesi facili il tabellone conteneva ~12-16 giorni
di lavoro ISOLATI (libero-lavoro-libero) e ~10-15 liberi "bucati" fra due
giorni lavorati. Tre interventi, tutti SOFT (mai un buco o una violazione in
cambio):

- `misuraTabellone` conta `lavIso` (giorni lavorati isolati, Notti escluse) e
  `quickPM` (rientri rapidi P→M) e li aggiunge al punteggio soft con pesi
  bassi (10 e 4, sotto sforo=40 e wkScarto=60).
- ADOZIONE GERARCHICA: a punteggio duro pari decide prima `wkScarto` (equità
  del carico weekend), poi il soft — l'organicità non può mai comprare un
  punto di iniquità weekend (senza questo strato: +0.12 wkScarto medio
  misurato).
- `compattaTurni` (rifinitura): hill-climb transazionale che sposta singoli
  slot M/P automatici dei feriali dai frammenti verso i blocchi (stessa
  disciplina di riequilibraCaricoWeekend, mdcOk incluso). Toccando solo
  feriali non-festivi, carico weekend e weekend liberi restano invariati.

Verificato su 18 scenari × 5-24 run con validatori INDIPENDENTI dal ctx
(harness/sim.ts): 0 violazioni, buchi/wkDef/notti invariati, giorni isolati
−8 in media (12.6→4.2 su dicembre, 14.3→3.0 su febbraio), liberi bucati
−3.8, transizioni lavoro/riposo −1.7 per medico. Nuova suite:
`__tests__/organicita.test.ts`.

---

Pianificazione turni per la U.O.C. Medicina Interna. Da questa versione il
progetto è un'app Vite + React + TypeScript modulare (prima: singolo TSX da
2300 righe).

## Avvio

```bash
npm install
npm run dev        # sviluppo su http://localhost:5173
npm run build      # build di produzione (tsc + vite)
npm test           # suite Vitest del motore (ambiente node, nessun browser)
```

## Struttura

```
src/
  engine/            MOTORE — puro: zero React, zero DOM, zero localStorage
    types.ts         tipi del dominio (Medico, Turno, TurniMese, Regole, ...)
    date.ts          festivi dinamici (Pasqua Gauss/Meeus), dowOf/dimOf, mkKey
    turni.ts         isMatt/isPom/isNot/vt, SPEC, esclusioni (X, Xm/Xp/Xn), cloneT/pulisciT
    regole.ts        REGOLE_DEFAULT, mergeRegole, setRegole/getRegole
    state.ts         ENG (sale, budget, PREV, rotazione amb.), mkRng/shuf
    ctx.ts           makeCtx: guardie, Regola N, contatori, undo-log
    fasi.ts          Critici, Ambulatorio, Weekend, Notti, Diurni, validazione
    genera.ts        orchestratore, ultima chance, multi-tentativo, obiettivi
    index.ts         API pubblica (import unico anche per un futuro Worker)
    __tests__/       suite Vitest (invarianti su mesi sintetici)
  storage.ts         UNICO punto che tocca localStorage (stato, regole, rotazione)
  export/excel.ts    export .xlsx (xlsx-js-style ora è una dipendenza, non CDN)
  components/        Badge, CellModal, DocModal, CovDots, costanti colore
  App.tsx            shell UI (calendario, medici, regole)
```

## Cosa è cambiato rispetto a 0.2.9

### 1. Motore isolato (iniezione delle dipendenze)

Il motore non legge più nulla da solo: la UI gli inietta tutto prima di ogni
generazione.

- **Regole**: `setRegole(loadRegole())` al bootstrap e a ogni modifica dal
  pannello. `makeCtx` le legge a ogni creazione di contesto, come prima.
- **Continuità mese precedente**: `setPrevContext(turniAll, anno, mese)`
  (invariato nella sostanza, ora in `engine/state.ts`).
- **Rotazione ambulatorio**: `faseAmbulatorio` non legge/scrive più
  localStorage ad ogni assegnazione. La UI passa l'indice di partenza con
  `setAmbRotStart()`; a generazione conclusa ricalcola l'indice successivo
  **dal solo tabellone accettato** con `calcAmbRotNext()` e lo persiste.
  Effetto collaterale voluto: i tentativi scartati dal multi-tentativo non
  fanno più avanzare la rotazione (prima avanzava decine di volte per ogni
  click di ①, iniquamente).

L'isolamento è verificato in modo formale: il typecheck del motore usa solo
`lib: ["ES2020"]` — qualunque riferimento a DOM/localStorage non compilerebbe.

### 2. Suite di test (Vitest, `npm test`)

- `base.test.ts` — Pasqua/festivi per anni noti, mergeRegole, vt, cloneT.
- `ctx.test.ts` — contatori incrementali vs ricalcolo brute-force dopo 500
  mutazioni casuali; mark/rollback e snapshot/restore (inclusa la validità dei
  mark dopo un restore); Regola N stretta/rilassata, continuità di bordo,
  guardie di `add()`.
- `genera.test.ts` — invarianti su mesi sintetici con validatori
  **indipendenti** (non riusano il codice del ctx): giugno pieno → `ok:true` e
  tutti gli invarianti; marzo con 2 settimane di ferie sfalsate → copertura
  piena; **agosto difficile** (5 medici via, quindicine sovrapposte) → vincoli
  duri sempre rispettati e `ok` coerente con la validazione stretta
  (regressione del fix 4); continuità N a cavallo di mese; completaObiettivi;
  calcAmbRotNext.
- `storage.test.ts` — migrazione MP/AP.

### 3. Performance del motore

Due cambi strutturali in `makeCtx`, semantica invariata:

- **Contatori incrementali**: `cnt(id)`, `cntN(id)` e ora anche `cf(g,f)` sono
  O(1), aggiornati dall'unico scrittore `st()` (e dal rollback). Prima
  `cnt` era O(31·turni) dentro ogni sort `byL` e `cf` O(medici·turni) in tutti
  i loop di riempimento.
- **Snapshot a undo-log**: `mark()`/`rollback(mark)` disfano solo le celle
  toccate (i ripristini "all'indietro" dei loop di retry, cioè quasi tutti).
  `snapshot()`/`restore(snap)` restano per i pattern non-LIFO (i `bestSnap`
  ripristinati "in avanti"): `snapshot()` è una `cloneT` strutturale veloce e
  `restore` applica un **diff via `st()`**, quindi resta registrato nel log,
  i mark precedenti restano validi e i contatori restano coerenti.
  Invariante su cui tutto poggia: gli array `t` delle celle sono immutabili
  (`st` sostituisce sempre l'intero array; mai mutazioni in place).

Misure nel container di sviluppo (stessi budget "stadio 1", stessa sequenza di
semi, 3 s a scenario): `generaCoperturaMinima` **×2–3 più veloce** (giugno
facile ~10→~20 run/s; agosto difficile ~36→~100 run/s) → il multi-tentativo
esplora 2–3 volte più configurazioni nello stesso tempo. Il profilo post-fix
mostra che il tempo va ormai in `canR`/`canN`/`mdcOk` (la ricerca vera):
rollback+restore <2%.

### 4. Fix: semantica "ok" coerente nell'ultima chance

In `generaConUltimaChance`, i problemi residui del ramo **rilassato** (passo B)
erano calcolati con `problemiResidui(..., relaxN=true)`: un tabellone che viola
la Regola N stretta (notte→libero→notte) poteva risultare `ok:true` e vincere
`scegliMigliore` contro un `rNorm` con un solo avviso di equità. Ora **entrambi
i rami sono giudicati con la validazione stretta** (`relaxN=false`); il
conteggio dei buchi di copertura, usato per decidere se adottare il ramo
rilassato, non cambia (non dipende da relaxN). Il rilassamento resta solo uno
strumento di *generazione* (`generaCoperturaMinima`, `riempimentoEmergenza`,
`recuperaWeekend`). Un tabellone rilassato adottato porta quindi con sé la voce
"Violazione Regola N", `ok:false` e l'avviso onesto in UI.

## Note di migrazione

- I dati in localStorage (chiavi `medicina_v26`, `medicina_regole_v1`,
  `medicina_amb_rotation`) sono riusati così come sono: nessuna migrazione.
- L'export Excel importa `xlsx-js-style` dal bundle (niente più CDN a runtime:
  funziona offline).
- Il motore è pronto per il Web Worker: basta importare da `src/engine` in un
  file worker e passare messaggi con `{anno, mese, ndim, medici, ex, regole,
  prev, ambRotStart}` → `setRegole/setPrevContext/setAmbRotStart` +
  `generaMigliorTentativo`.
- Verifica svolta senza rete: typecheck completo di engine/storage/export con
  tsc e test eseguiti in node. La parte JSX (App/componenti) è una trasposizione
  meccanica del TSX 0.2.9: alla prima `npm install` conviene un `npm run build`
  per il typecheck completo con `@types/react`.
