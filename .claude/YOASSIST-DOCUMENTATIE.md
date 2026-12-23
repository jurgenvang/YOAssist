# YOAssist — hoe het werkt

Versie 1.17.2

Dit document legt uit wat YOAssist doet, waar het draait en wat er nodig is om
het draaiende te houden. Bedoeld voor wie de app beheert, en voor wie hem ooit
overneemt.

---

## 1. Waarvoor het dient

Bij thuiswedstrijden van de jeugd moet een basketbalclub zelf voor
scheidsrechters zorgen. Youth Officials zijn jonge leden die die wedstrijden
fluiten. Wie kan wanneer, wie is al ergens anders bezig, en wie heeft er al
genoeg gedaan dit seizoen — dat werd bijgehouden in berichten en lijstjes.

YOAssist doet drie dingen:

1. **De kalender ophalen** bij Basketbal Vlaanderen, automatisch, vier keer per
   dag.
2. **Beschikbaarheden verzamelen** bij de Youth Officials.
3. **Aanduidingen maken** door een beheerder, met controle op botsingen, en
   iedereen daarover verwittigen.

Daarnaast houdt het de vergoedingen bij en sluit het per maand af.

---

## 2. Wie ziet wat

Er zijn drie rollen. Ze staan in de `users`-tabel en worden door een beheerder
toegekend.

| Rol | Ziet |
|---|---|
| **YO** | Alleen U10- en U12-wedstrijden |
| **YO+** | Alle wedstrijden die in de aanduidingslijst staan |
| **Beheerder** | Alles, plus het cluboverzicht, het logboek en het beheerpaneel |

Een beheerder is meestal ook YO+. Hij kan met **Kijken als official** tijdelijk
zien wat een gewone YO ziet, om te controleren of het klopt.

**Wat waar staat.** Officials hebben één scherm: Aanduidingen. Beheerders hebben
daarnaast tabbladen voor Cluboverzicht en Logboek, die ze per stuk kunnen
uitzetten. Alles wat over jou persoonlijk gaat — je vergoeding, je voorkeuren,
de rondleiding — zit achter je naam rechtsboven, samen met Beheer voor wie dat
mag.

---

## 3. Hoe een wedstrijd in de lijst komt

Niet elke wedstrijd heeft eigen officials nodig. Er zijn drie manieren waarop
een wedstrijd in de beschikbaarhedenlijst terechtkomt:

**Automatisch.** U10 en U12 (categorieën G10, G12, M12). Daar duidt de bond
nooit scheidsrechters aan, dus die zijn altijd voor de club.

**De woensdagregel.** Elke woensdag, normaal rond half twee, stuurt Basketbal
Vlaanderen een lijst met de wedstrijden van het komende weekend waar de bond
geen of maar één official kon aanduiden. De app ontvangt die mail zelf (zie
hoofdstuk 12) en verwerkt ze om 14 uur. Eigen thuiswedstrijden vanaf U14 uit
die lijst komen erbij; de YO+'ers krijgen daar bericht van.

De lijst heeft voorrang op wat de API van de bond toont. Staat een wedstrijd er
niet in, dan voorziet de bond twee officials — ook als er nog geen namen
zichtbaar zijn. Stond zo'n wedstrijd automatisch in de lijst, dan gaat ze
eruit, tenzij er al iemand van de club op staat: dan blijft ze staan en krijgt
de beheerder een melding. Wat een beheerder zelf in of uit de lijst zette,
blijft zoals hij het zette.

De beheerders krijgen bij elke verwerking een overzicht, met de afwijkingen
tussen de lijst en de API, en eigen ploegen uit de lijst die niet aan een
wedstrijd te koppelen waren (bijvoorbeeld door een verschoven uur) — ook van
de clubs die je volgt in Regio (hoofdstuk 9e). Bij Beheer
→ Dagelijks staat onder *Woensdaglijst van de bond* wat er de laatste weken
binnenkwam.

Zijn alle wedstrijden gedekt, dan stuurt de bond geen Excel maar enkel de
zin dat alle wedstrijden van officials voorzien zijn. De app leest dat als een
lege lijst: er komt niets bij, en wat automatisch in de lijst stond zonder
iemand erop, gaat eruit.

Is de lijst er om 14 uur niet, dan krijgen de beheerders een waarschuwing.
Komt ze vóór 20 uur, dan wordt ze meteen verwerkt. Om 20 uur valt de app
terug op de API, zoals vroeger. Komt de lijst daarna nog, dan zet ze alsnog
recht.

**Handmatig.** Een beheerder kan een wedstrijd toevoegen of net weglaten. Haalt
hij er een uit, dan onthoudt de app dat en haalt de woensdagregel ze niet
opnieuw binnen.

Staat er vanaf U14 geen scheidsrechter bij Basketbal Vlaanderen terwijl de
beheerder weet dat er wél twee komen, dan kan hij dat aanvinken. Dat wijst
niemand aan; het onderdrukt alleen de rode melding. Zodra de bond zelf twee refs
invult, verdwijnt die vlag vanzelf.

**Forfait.** Geeft een ploeg forfait, dan zet Basketbal Vlaanderen dat in de
uitslag — vaak al weken op voorhand, als een ploeg zich terugtrekt. De app
herkent dat bij elke synchronisatie. Zo'n wedstrijd gaat niet door: de
woensdagregel slaat ze over, officials zien 'gaat niet door' en hoeven niets in
te vullen, en er kan niemand meer op aangeduid worden.

Stond er al iemand van de club op, dan hangt het af van de instelling *Forfait*
bij Beheer → Configuratie:
- *Automatisch vrijgeven* (standaard): de aanduiding vervalt en de official
  krijgt bericht dat de wedstrijd niet doorgaat — maar enkel als het forfait
  vóór de wedstrijddag bekend is.
- *Enkel de beheerders verwittigen*: de aanduiding blijft staan, de beheerder
  beslist.

Een forfait dat pas op de dag zelf of achteraf verschijnt, wordt nooit
automatisch vrijgegeven: de official kan al naar de wedstrijd gekomen zijn. In
het overzicht vóór het afsluiten van de vergoedingen staat zo'n wedstrijd
gemarkeerd als *forfait*; de beheerder haalt ze weg als er niet gefloten werd.
De beheerders krijgen in elk geval een melding.

---

## 4. Aanduiden

Per wedstrijd zijn er twee plaatsen, REF1 en REF2, min wat de bond al heeft
gedaan. Een beheerder kiest uit wie zich beschikbaar zette.

**Botsingen** worden gemeten van aanvang tot aanvang: twee uur in dezelfde zaal,
tweeënhalf uur bij een andere. Wie te krap zit, wordt gemeld — de beheerder kan
alsnog doorgaan als hij weet dat het lukt.

**Automatisch aanvullen** stelt een verdeling voor: eerst de wedstrijden waar
weinig kandidaten voor zijn, en zo eerlijk mogelijk verdeeld over het seizoen.
Het toont eerst wat het zou doen; pas na bevestiging gebeurt het.

Een official die is aangeduid, kan zijn beschikbaarheid niet meer wijzigen. Lukt
het toch niet, dan meldt hij een probleem — dat gaat naar alle beheerders.

**Achteraf rechtzetten.** Onderaan het cluboverzicht staat de knop *Toon
voorbije wedstrijden*. Dan komen de wedstrijden vanaf de eerste dag van de
vorige maand erbij, in een aparte groep *Voorbij* onderaan. Daar kan een
beheerder nog iemand aanduiden of vrijgeven — bijvoorbeeld als iemand anders
in de plaats floot. De official krijgt daar geen bericht van, want de wedstrijd
is al gespeeld; het logboek houdt het wel bij. De cijfers bovenaan veranderen
niet door die knop: ze gaan altijd over wat nog komt. Is de maand al
afgesloten, dan komt de wijziging als correctie in de volgende maand.
Officials zien voorbije wedstrijden niet.

---

## 5. Wat er automatisch gebeurt

Eén taak per uur, die zelf beslist wat er op dat Brusselse uur moet gebeuren.

| Tijdstip | Wat |
|---|---|
| 0, 6, 12, 18 uur | Kalender ophalen bij Basketbal Vlaanderen |
| Woensdag 14 uur | Woensdagregel volgens de lijst van de bond, of een waarschuwing als die er niet is |
| Woensdag 20 uur | Nog altijd geen lijst: woensdagregel met de API |
| 19 uur | Herinnering aan wie morgen fluit |
| 20 uur | Nakijken of een toegevoegde wedstrijd intussen toch refs kreeg |
| 7 uur | Herinnering aan wie vandaag fluit |
| 4 uur | Opruimen: berichten ouder dan 120 dagen, afgehandelde logregels ouder dan een jaar, syncrondes ouder dan 60 dagen |
| Maandag 8 uur | Overzicht naar beheerders van wat nog niet is aangeduid |
| Woensdag en donderdag 20 uur | Ploegverantwoordelijken en coaches verwittigen bij te weinig scheidsrechters (hoofdstuk 9b) |

Herinneringen gaan alleen naar wie ze wil; dat staat per persoon in Mijn
voorkeuren.

**Verdwenen wedstrijden** worden gemarkeerd, nooit verwijderd — er hangen
beschikbaarheden aan. Verdwijnen er in één keer meer dan drie, dan gebeurt er
niets: dat wijst eerder op een storing bij de bond dan op drie afgelastingen.

---

## 6. Vergoedingen

Elke categorie heeft een tarief: €15 voor U10/U12, €20 tot en met U21, €25 voor
de senioren. Die staan in de databank en zijn aanpasbaar.

**Een maand afsluiten** kan vanaf de eerste dag van de volgende maand. Dat legt
de bedragen vast in een momentopname. Elke official krijgt zijn eigen overzicht
per mail; een instelbare lijst adressen krijgt de verzamelstaat — de
penningmeester hoeft daarvoor geen beheerder te zijn.

**Wat er nadien nog verandert**, raakt het bedrag van toen niet meer. Wordt een
aanduiding achteraf vrijgegeven, dan komt dat als correctieregel in de volgende
maand: *Correctie 2026-09: −1 × U12*. Zo klopt het totaal over het seizoen,
zonder dat een betaald bedrag met terugwerkende kracht verandert.

Afsluiten wordt geweigerd zolang er aanduidingen staan op een categorie zonder
tarief. Op nul zetten zou stil verkeerd zijn.

**Welke wedstrijden het zijn.** Bij elke official staan onder het bedrag de
wedstrijden zelf: datum, ploegen en categorie. Bij het nakijken vóór het
afsluiten zie je wat er nu zou meetellen; bij een afgesloten maand wat er toen
is meegeteld, ook als er sindsdien iets veranderde. Een official ziet dezelfde lijst bij Mijn vergoeding, en krijgt ze ook in de
mail bij het afsluiten, onder de bedragen.

**Een wedstrijd weghalen** kan bij het nakijken van een maand die nog open
staat: het knopje *weg* naast de wedstrijd. Dat geeft de aanduiding vrij —
precies hetzelfde als vrijgeven in het cluboverzicht, met een regel in het
logboek — en rekent het overzicht opnieuw uit. Omdat de wedstrijd al voorbij
is, krijgt de official daar geen bericht over. Bij een afgesloten maand kan
dat niet meer: die ligt vast. Rechtzetten gaat dan via *Toon voorbije
wedstrijden* in het cluboverzicht (hoofdstuk 4), en komt als correctie in de
volgende maand.

---

## 7. Waar het draait

| Onderdeel | Waar |
|---|---|
| De app en de API | Cloudflare Workers |
| De databank | Cloudflare D1 (SQLite) |
| Aanmelden | Cloudflare Access (Zero Trust) |
| Mail | Resend |
| Broncode | GitHub — `github.com/jurgenvang/YOAssist` |
| Adres | `https://yoassist.org` |

Het oude adres `https://yoassist.jurgenvang.workers.dev` blijft ook werken.

**Eén Worker doet alles**: de webpagina, de API en de geplande taken zitten in
hetzelfde project. Er is geen aparte server, geen buildstap en geen framework.
De volledige frontend is één bestand, `public/index.html`.

**Kosten.** Alles draait binnen de gratis niveaus van Cloudflare en Resend, bij
een club van deze grootte ruim. D1 en Workers hebben royale dagelijkse limieten;
Resend staat een paar duizend mails per maand toe.

---

## 8. Aanmelden: twee lagen

Dit is het stuk dat het vaakst verwarring geeft, dus expliciet:

**Laag 1 — Cloudflare Access** bepaalt wie de app überhaupt mag openen. Wie op
`yoassist.org` komt, krijgt eerst een aanmeldscherm en vult zijn e-mailadres in;
Access stuurt een PIN. Dat adres moet in de Access-policy staan.

**Laag 2 — de `users`-tabel** bepaalt wat iemand mag zodra hij binnen is. Wie in
Access staat maar niet in `users`, krijgt een foutmelding.

**Die twee lijsten moeten handmatig gelijk blijven.** Voeg je een official toe in
YOAssist, dan moet zijn adres ook in Zero Trust bij de Access-policy. Het
beheerscherm levert daarom een kopieerklare lijst met alle actieve adressen.

Vergeet je laag 1, dan raakt de official niet binnen. Vergeet je laag 2, dan
komt hij binnen en krijgt hij een foutmelding.

---

## 8b. Namens een kind invullen

Een ouder kan de beschikbaarheid van zijn kinderen opgeven. Het kind heeft een
eigen account met eigen beschikbaarheden, aanduidingen en vergoedingsoverzicht;
de ouder krijgt enkel het recht om er namens hem in te vullen.

Een beheerder legt die koppeling in het gebruikersbeheer — een ouder kan ze niet
zelf aanvragen, anders zou iemand een willekeurig kind aan zichzelf kunnen
hangen. Meerdere ouders per kind kan; gescheiden ouders die allebei invullen
past dus.

De ouder ziet bovenaan een keuzelijst: zichzelf, of een van zijn kinderen.
Krijgt het kind later een eigen e-mailadres, dan blijft alles staan — enkel de
aanmelding verandert.

### Welk e-mailadres voor een kind zonder eigen mailbox

`email` is de sleutel van elke gebruiker in YOAssist; twee accounts met
hetzelfde adres kan niet. Heeft een kind geen eigen mailbox, dan zijn er twee
manieren om toch een uniek adres te krijgen:

- **Een plusadres**, als de mailprovider van de ouder dat ondersteunt (Gmail,
  Outlook.com, en de meeste moderne providers wel): `papa+jan@gmail.com` en
  `papa+pieter@gmail.com`. Mail naar zo'n adres komt gewoon bij de ouder terecht.
- **Een fictief adres op het eigen domein**, bijvoorbeeld `jan@yoassist.org`.
  Hoeft geen echte mailbox te zijn; het moet enkel uniek zijn in de
  gebruikerslijst.

Beide werken enkel zolang het kind niet zelf inlogt — de ouder doet alles via de
keuzelijst in de kopbalk. Zulke adressen horen dus **niet** in de Access-policy
in Zero Trust; daar staat enkel het echte adres van de ouder, want alleen hij
meldt zich aan.

Gaat er ooit toch een bericht naar zo'n fictief adres (een aanduiding, een
herinnering), dan komt die mail nergens aan — er is immers geen mailbox. Dat
breekt niets; het bericht staat wel in Mijn berichten wanneer de ouder als het
kind is aangemeld, ongeacht of de mail effectief aankwam.

### Stap voor stap koppelen

1. Zorg dat het kind als gewone gebruiker in de lijst staat (Beheer →
   Gebruikers → Gebruiker toevoegen), met een adres zoals hierboven.
2. Zorg dat de ouder er ook in staat — ook als hij zelf niet fluit, want de
   koppeling gaat tussen twee bestaande accounts.
3. Zoek het kind in de lijst en klik op het knopje **ouder** ernaast.
4. Vul het e-mailadres van de ouder in en bevestig.
5. Herhaal voor een tweede kind indien nodig; hetzelfde ouderadres kan bij
   meerdere kinderen ingevuld worden.

Onder de naam van de ouder verschijnt voortaan 'vult in voor …'; onder elk kind
'ingevuld door …'. Om te ontkoppelen: hetzelfde knopje opnieuw aanklikken — de
app toont dan de bestaande koppeling en vraagt om bevestiging om ze weg te
halen.

## 9. Meldingen op de telefoon

Naast mail kan de app meldingen sturen naar het toestel. Elke gebruiker zet dat
zelf aan bij Mijn voorkeuren.

**Op een iPhone werkt dat alleen als de app op het beginscherm staat.** Openen in
Safari, tikken op het deelicoon, "Zet op beginscherm", en de app daarna via dat
icoon openen. Dat is een beperking van Apple, niet van YOAssist. Officials die
nog geen meldingen hebben, krijgen die uitleg onderaan elke mail.

Mail blijft daarom het betrouwbare kanaal en staat standaard aan.

**Wie krijgt meldingen?** Bij Beheer → Gebruikers staat onder elke naam of
die persoon meldingen krijgt, en op welke toestellen — met de dag waarop er
het laatst een aankwam. Een toestel waar de laatste melding niet aankwam,
staat er in het rood bij als *werkt niet meer*: die persoon krijgt in de
praktijk enkel mail, en is het waard om even aan te spreken. Onder de lijst
staat hoeveel actieve gebruikers meldingen krijgen.

---

## 9b. Ploegverantwoordelijken en coaches

Zijn er voor een thuiswedstrijd van het komende weekend te weinig
scheidsrechters, dan krijgen de ploegverantwoordelijken (PV's) en coaches van
die ploeg bericht:

- **Woensdag 20 uur**: er zijn nog niet genoeg scheidsrechters, de club zoekt
  een oplossing. Ze hoeven niets te doen.
- **Donderdag 20 uur**, enkel als het dan nog niet gelukt is: de vraag of
  iemand van de ploeg kan inspringen — een ouder, of een speler met een
  scheidsrechterscursus — en bij wie ze zich melden.

Wie woensdag een bericht kreeg en donderdag niet meer, weet zo dat het
geregeld is.

'Te weinig' betekent: de scheidsrechters van de bond en de officials die de
club aanduidde, samen minder dan twee — precies wat *nog nodig* in het
cluboverzicht toont. Een forfait, een categorie waar nooit iemand voor komt
(G08), en een wedstrijd waarvan een beheerder bevestigde dat er twee
scheidsrechters zijn, slaan over.

PV's en coaches zijn geen gebruikers van YOAssist: ze loggen niet in en
krijgen enkel deze mails. Wie PV is van de ene ploeg en coach van een andere,
krijgt één mail met beide wedstrijden.

**Bijhouden** gebeurt bij Beheer → Configuratie, met twee aparte lijsten.
*Lijst downloaden* geeft een bestand met elke gevolgde ploeg en wie er al op
staat; een ploeg zonder iemand staat er met een lege regel in. Vul het aan in
Excel en lees het in met *Bestand inlezen*. Voor elke ploeg in het bestand
geldt het bestand: wie er niet meer bij staat, gaat eruit. Een ploeg die niet
in het bestand staat, blijft zoals ze is — je kan dus ook enkel de regels
inlezen van de ploegen die veranderen. Je ziet altijd eerst wat er zou
veranderen. Heeft een ploeg een fout in een regel (een ongeldig adres
bijvoorbeeld), dan blijft die hele ploeg ongemoeid: anders zou een tikfout
iemand stilzwijgend van de lijst halen.

## 9c. Berichten en nieuws

Bij je naam staat **Mijn berichten**: wat de app naar jou stuurde, als korte
samenvatting. Enkel wat effectief aankwam; oudere regels verdwijnen vanzelf.
Staat er onder een bericht *lees meer*, dan tik je het aan om de volledige
tekst te zien, zoals hij verstuurd werd — met de links erin klikbaar. Dat
geldt voor berichten vanaf versie 1.12.2; van oudere berichten is enkel de
samenvatting bewaard.
Is er iets ongelezen, dan verschijnt er een klein bolletje op de naam-knop —
daarop tikken gaat rechtstreeks naar Mijn berichten. Die teller houdt zichzelf
ook bij terwijl je op een ander scherm staat: hij ververst om de paar minuten,
en meteen als er een pushmelding binnenkomt op een toestel waar je die aan
hebt staan.

Een beheerder kan **belangrijk nieuws** plaatsen: één mededeling tegelijk,
bovenaan bij iedereen, met een einddatum. Ze kan met mail en melding meegaan of
enkel in de app blijven staan. Iedereen kan ze zelf wegklikken; na de einddatum
verdwijnt ze sowieso.

## 9d. Van buitenaf lezen

Twee manieren om aan de gegevens te komen zonder in de app te zitten. Allebei
alleen lezen; er is geen enkel pad waarlangs iets van buitenaf gewijzigd kan
worden.

**Een API voor een andere toepassing.** `GET /api/extern/aanduidingen` geeft de
komende wedstrijden met wie erop staat. Beveiligd met een sleutel in de
`Authorization`-header, vergeleken met de secret `EXTERN_API_SLEUTEL` bij de
Worker. Bedoeld voor een server die de gegevens ophaalt, bijvoorbeeld voor een
widget op de clubwebsite.

**Een persoonlijke agenda.** Elke official kan bij Mijn voorkeuren een eigen
agendalink kopiëren en die in Google Agenda, Apple Kalender of Outlook
abonneren. Daar zit de beveiliging in de link zelf — een lange, willekeurige
sleutel — want een agenda-app kan geen header meesturen. Raakt die link bij
iemand anders terecht, dan is er een knop om een nieuwe te maken; de oude stopt
dan te werken.

De agenda toont enkel wedstrijden die je effectief fluit, geen
beschikbaarheden. Wordt een aanduiding vrijgegeven of verschuift een wedstrijd,
dan is dat bij de volgende ophaling verwerkt. Let op: agenda-apps verversen zo'n
abonnement doorgaans pas na enkele uren tot een dag, nooit onmiddellijk.

**Namen.** Standaard tonen beide alleen initialen. Volledige namen is een
instelling die een beheerder aanzet bij Beheer.

## 9e. Regio

Een uitzetbaar tabblad — standaard uit, zoals het logboek — dat wedstrijden
toont bij clubs die je volgt zonder er zelf iets voor te beheren: waar
Basketbal Vlaanderen nul of één scheidsrechter heeft toegewezen, komende twee
weekends, vanaf U14 — U10, U12 en G08 nooit, want daar duidt de bond
nooit iemand aan. Bij precies één scheidsrechter staat zijn naam erbij.

Ook hier heeft de woensdaglijst van de bond (hoofdstuk 3) voorrang: staat een
wedstrijd van een gevolgde club er niet in, dan voorziet de bond twee
officials en verdwijnt ze uit Regio, ook als er nog geen namen zichtbaar
zijn. Omdat die lijst maar over het komende weekend gaat, staat bij elke dag
waar de cijfers vandaan komen: *volgens de lijst van de bond*, of *volgens de
API — de lijst van de bond volgt woensdag*. Wat bij die tweede staat, kan
woensdag nog verdwijnen.

Clubs beheer je bij Configuratie: een GUID invullen, de app haalt de naam zelf
op. Een aparte, lichte synchronisatie ververst dit elke ochtend om 5 uur; een
knop laat het ook handmatig gebeuren. Diezelfde plek heeft een knop om de
wedstrijdenlijst leeg te maken zonder de gevolgde clubs te verliezen — handig
als er ooit iets grondig moet worden opgeruimd.

## 9f. De uitslag

Zodra Basketbal Vlaanderen een uitslag doorgeeft, verschijnt ze naast de
ploegennamen. Puur ter info; ze telt nergens in mee en wordt automatisch
opgehaald bij de gewone synchronisatie.

## 10. Onderhoud

**Bij het begin van een seizoen**: het seizoen ophogen in het beheerpaneel, teams
opnieuw laden, en aanvinken welke ploegen gevolgd worden. Nieuwe ploegen met een
onbekende categorie staan bewust uit.

**Elke maand**: de vorige maand afsluiten bij Vergoedingen Club.

**Af en toe**: een backup nemen. Dat is één JSON-bestand met alle 22 tabellen
erin. Er is
geen knop om hem terug te zetten — dat gebeurt handmatig via de D1-console, met
het bestand ernaast. In dat bestand staat in welke volgorde de tabellen ingelezen
moeten worden.

**Bij een nieuwe versie**: de bestanden naar GitHub, en Cloudflare deployt
vanzelf. Wijzigt de databank mee, dan staat erbij wat er moet gebeuren —
meestal een `ALTER TABLE`, soms een `DROP` gevolgd door een blok uit
`schema-console.sql`.

---

## 11. Als er iets misgaat

**"no such column: …"** — de databank loopt achter op de code. Er is een
schemawijziging niet uitgevoerd. Kijk in de release-uitleg welke.

**De woensdaglijst komt niet binnen** — kijk bij Beheer → Dagelijks onder
*Woensdaglijst van de bond*. Staat er niets, dan bereikt de mail de app niet:
controleer Email Routing in Cloudflare (hoofdstuk 12) en of het adres nog op de
nieuwsbrief staat. Staat er 'niet verwerkt', dan staat de reden erbij —
meestal heeft de bond de vorm van de mail of de Excel gewijzigd.

**Een official raakt niet binnen** — zijn adres staat niet in de Access-policy in
Zero Trust. Zie hoofdstuk 8.

**Een official komt binnen maar krijgt een foutmelding** — hij staat wel in
Access maar niet in `users`, of hij is daar op inactief gezet.

**Er komt geen mail** — controleer het afzenderadres in het beheerpaneel en of
het domein nog geverifieerd is bij Resend.

**Synchroniseren geeft niets terug** — de API van Basketbal Vlaanderen is
ongedocumenteerd en kan zonder waarschuwing veranderen. Het logboek en het
scherm Synchronisatie tonen wat de laatste run deed.

**Het logboek** is de eerste plek om te kijken bij een vraag als "waarom staat
deze wedstrijd er zo bij". Elke wijziging, aanduiding en beheeractie staat er,
met wie het deed en wanneer, in Belgische tijd. Afgehandelde regels blijven een jaar staan; een wijziging die
nog niemand bekeek, blijft tot ze afgehandeld is. Wie verder terug wil, kijkt
in een backup.

---

## 12. Als iemand het overneemt

Wat er nodig is om verder te kunnen:

- Toegang tot het **Cloudflare-account** (Workers, D1, Zero Trust)
- Toegang tot de **GitHub-repo**: `github.com/jurgenvang/YOAssist`
- **Email Routing** op het domein in Cloudflare, met een adres (bv.
  `vbl@yoassist.org`) dat naar de YOAssist-Worker gaat, en dat ingeschreven is
  op de nieuwsbrief van Basketbal Vlaanderen of waar een mailbox naar
  doorstuurt. Zonder valt de woensdagregel elke week om 20 uur terug op de API.
  Vraagt Gmail of Mailchimp een bevestiging voor dat adres, dan stuurt de app
  die mail door naar de beheerders: het adres zelf is geen mailbox.
- Toegang tot het **Resend-account**, of een eigen account met hetzelfde
  geverifieerde domein
- De secrets bij de Worker: `CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD`,
  `RESEND_API_KEY`, `VAPID_PUBLIEK`, `VAPID_PRIVE`, `VAPID_CONTACT`, en
  `EXTERN_API_SLEUTEL` als de externe API gebruikt wordt
- Beheerder zijn in YOAssist zelf

De code staat onder de **EUPL v1.2**: vrij te gebruiken, aan te passen en door te
geven onder dezelfde voorwaarden. Zie `LICENSE`.

Voor wie eraan verder wil bouwen zijn er 1904 tests die zonder netwerk draaien
met `cd test && npm test`. Ze zijn er niet voor de vorm: verschillende ervan
kwamen er nadat iets stil was misgegaan, en houden dat nu tegen.
