/**
 * Test van de herlaadbeveiliging bij een verlopen aanmelding.
 *
 * De functie wordt uit public/index.html gehaald en daar uitgevoerd, niet
 * overgeschreven in deze test. Een kopie zou stilletjes uit de pas lopen met
 * wat er werkelijk wordt uitgeleverd, en dan test je niets.
 */
import { readFileSync } from 'node:fs';

let f = 0;
const check = (n, e, v) => {
  const ok = JSON.stringify(e) === JSON.stringify(v);
  if (!ok) { f++; console.log(`  FOUT ${n}: ${JSON.stringify(e)} != ${JSON.stringify(v)}`); }
  else console.log(`  ok   ${n}`);
};

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

/** Bestaat er in de HTML een element dat aan deze selector voldoet? */
function bestaatSelector(selector) {
  if (selector.startsWith('#')) {
    return new RegExp(`id="${selector.slice(1)}"`).test(html);
  }
  if (selector.startsWith('.')) {
    // Klassen kunnen ook in een template-literal staan, vandaar de losse match.
    return new RegExp(`class="[^"]*\\b${selector.slice(1)}\\b`).test(html);
  }
  if (selector.startsWith('[')) {
    // Een attribuutselector zoals [data-menu="clubgeld"]: eerst letterlijk
    // opzoeken. Sommige attributen worden pas op het scherm gebouwd via een
    // sjabloonvariabele (bv. data-voorkeur="${sleutel}"); dan is het genoeg
    // dat zowel de attribuutnaam als de sleutel ergens in de bron voorkomen.
    const zonderHaakjes = selector.slice(1, -1);
    if (html.includes(zonderHaakjes)) return true;

    const match = zonderHaakjes.match(/^([\w-]+)="([^"]+)"$/);
    if (match) {
      const [, naam, waarde] = match;
      return html.includes(`${naam}="\${`) && html.includes(`'${waarde}'`);
    }
    return false;
  }
  return new RegExp(`<${selector}[\\s>]`).test(html);
}

/**
 * Haalt een functie met haakjes-telling uit de bron.
 *
 * De parameterlijst wordt eerst overgeslagen: een standaardwaarde zoals
 * `opties = {}` bevat accolades die anders als functielichaam meegeteld worden.
 */
function haalFunctie(naam) {
  const start = html.indexOf(`function ${naam}(`);
  if (start === -1) throw new Error(`${naam} niet gevonden in index.html`);

  // Eerst de haakjes van de parameterlijst uitlezen.
  let i = html.indexOf('(', start);
  let ronde = 0;
  for (; i < html.length; i++) {
    if (html[i] === '(') ronde++;
    else if (html[i] === ')') {
      ronde--;
      if (ronde === 0) { i++; break; }
    }
  }

  let diepte = 0;
  for (let j = html.indexOf('{', i); j < html.length; j++) {
    if (html[j] === '{') diepte++;
    else if (html[j] === '}') {
      diepte--;
      if (diepte === 0) return html.slice(start, j + 1);
    }
  }
  throw new Error(`${naam} niet volledig gevonden`);
}

/** Bouwt de functie met een nagebootste sessionStorage. */
function maakGuard({ werkt = true } = {}) {
  const opslag = new Map();
  const sessionStorage = werkt
    ? {
        getItem: (k) => (opslag.has(k) ? opslag.get(k) : null),
        setItem: (k, v) => opslag.set(k, String(v)),
      }
    : {
        getItem: () => { throw new Error('geblokkeerd'); },
        setItem: () => { throw new Error('geblokkeerd'); },
      };

  const bron = `
    const HERLAAD_SLEUTEL = 'yoassist-herlaad';
    const HERLAAD_VENSTER_MS = 20000;
    ${haalFunctie('magHerladenVoorAanmelding')}
    return magHerladenVoorAanmelding;`;

  // eslint-disable-next-line no-new-func
  return { guard: new Function('sessionStorage', 'Date', bron)(sessionStorage, Date), opslag };
}

console.log('\n1. Eén herlaadbeurt, daarna de rem erop');
{
  const { guard } = maakGuard();
  check('eerste keer mag', guard(), true);
  check('meteen daarna niet meer', guard(), false);
  check('en ook de derde keer niet', guard(), false);
}

console.log('\n2. Na het tijdvenster mag het opnieuw');
{
  const { guard, opslag } = maakGuard();
  guard();
  // Doen alsof de vorige herlaadbeurt lang geleden was.
  opslag.set('yoassist-herlaad', String(Date.now() - 25000));
  check('na 25 seconden mag het weer', guard(), true);
}

console.log('\n3. Net binnen het venster blijft geblokkeerd');
{
  const { guard, opslag } = maakGuard();
  guard();
  opslag.set('yoassist-herlaad', String(Date.now() - 19000));
  check('na 19 seconden nog niet', guard(), false);
}

console.log('\n4. Zonder werkende sessionStorage nooit herladen');
{
  const { guard } = maakGuard({ werkt: false });
  // Geen opslag betekent geen rem; dan is niet herladen veiliger dan een
  // pagina die blijft tollen.
  check('geen automatische herlaadbeurt', guard(), false);
  check('ook niet bij een tweede poging', guard(), false);
}

console.log('\n5. De 401-afhandeling zit echt in api()');
{
  const bronApi = haalFunctie('api');
  check('controleert op status 401', /res\.status === 401/.test(bronApi), true);
  check('gebruikt de beveiliging', /magHerladenVoorAanmelding\(\)/.test(bronApi), true);
  check('herlaadt de pagina', /location\.reload\(\)/.test(bronApi), true);
  check('laat de aanroeper niets afhandelen', /new Promise\(\(\) => \{\}\)/.test(bronApi), true);

  const bronBestand = haalFunctie('haalBestand');
  check('downloads volgen dezelfde weg', /res\.status === 401/.test(bronBestand), true);
}

console.log('\n6. Elk "Laden…"-vak wordt ook echt gevuld');
{
  // Deze test bestaat omdat het al twee keer is misgegaan: een sectie krijgt
  // een placeholder, maar de functie die hem vervangt wordt nergens
  // aangeroepen. Het scherm blijft dan eeuwig 'Laden…' tonen zonder fout.
  const placeholders = [...html.matchAll(/id="([\w-]+)"[^>]*>\s*<span class="spinner">/g)]
    .map((m) => m[1]);

  check('er zijn placeholders om te controleren', placeholders.length > 0, true);

  for (const id of placeholders) {
    // Ergens moet iets de inhoud van dat element vervangen.
    const wordtGevuld = new RegExp(`\\$\\('${id}'\\)`).test(html);
    if (!wordtGevuld) {
      f++;
      console.log(`  FOUT ${id}: placeholder wordt nergens vervangen`);
    }
  }
  console.log(`  ok   ${placeholders.length} placeholder(s) worden gevuld`);
}

console.log('\n7. De laadfuncties van het beheerpaneel worden aangeroepen');
{
  const bind = haalFunctie('bindPaneel');

  // Elke functie die een paneelsectie vult, moet in bindPaneel aangeroepen
  // worden. Ontbreekt er één, dan blijft die sectie leeg.
  for (const naam of ['laadGebruikers', 'laadMailConfig', 'laadVrijgeven', 'laadOntvangers', 'laadNieuws', 'laadBackup', 'laadReset']) {
    check(`${naam} wordt aangeroepen`, new RegExp(`${naam}\\(\\)`).test(bind), true);
  }
}

console.log('\n8. De rondleiding wijst naar bestaande elementen');
{
  // Dit is de reden dat de stappen in een apart bestand staan: zo kan een test
  // controleren dat elk doel ook echt in de interface bestaat. Verhuist er ooit
  // een knop, dan valt deze test om in plaats van dat er stil een pijl naar het
  // luchtledige wijst.
  const bron = readFileSync(new URL('../public/rondleiding.js', import.meta.url), 'utf8');
  const window = {};
  // eslint-disable-next-line no-new-func
  new Function('window', bron)(window);
  const reeksen = window.YOASSIST_RONDLEIDING;

  check('twee reeksen', Object.keys(reeksen).sort(), ['beheerder', 'official']);
  check('official heeft stappen', reeksen.official.length > 0, true);
  check('beheerder heeft stappen', reeksen.beheerder.length > 0, true);

  for (const [naam, stappen] of Object.entries(reeksen)) {
    for (const stap of stappen) {
      check(`${naam}: doel ${stap.doel} bestaat`, bestaatSelector(stap.doel), true);
      check(`${naam}: ${stap.doel} heeft een titel`, Boolean(stap.titel), true);
      check(`${naam}: ${stap.doel} heeft tekst`, stap.tekst.length > 20, true);
    }
  }

  // De officialreeks moet uitleggen dat beschikbaar zetten geen aanduiding is;
  // dat is de meest waarschijnlijke misvatting bij een nieuwe gebruiker.
  const officialTekst = reeksen.official.map((s) => s.titel + ' ' + s.tekst).join(' ');
  check('legt uit dat beschikbaar geen aanduiding is',
    /geen aanduiding|niet dat je moet komen/.test(officialTekst), true);
  check('vraagt ook om nee te antwoorden', /ook als het nee is/.test(officialTekst), true);
  check('vermeldt een probleem melden', /meld dat dan/.test(officialTekst), true);
}

console.log('\n9. De rondleiding is oproepbaar en onthoudt zichzelf');
{
  const start = haalFunctie('startRondleiding');
  check('slaat over als er niets aan te wijzen valt', /toast\(/.test(start), true);

  const stop = haalFunctie('stopRondleiding');
  check('onthoudt dat ze gezien is', /localStorage\.setItem/.test(stop), true);

  const misschien = haalFunctie('misschienRondleiding');
  check('start enkel bij de eerste keer', /localStorage\.getItem/.test(misschien), true);
  check('niet bij een lege lijst', /staat\.matches\.length === 0/.test(misschien), true);

  const stappenFn = haalFunctie('rondStappen');
  check('beheerder krijgt beide reeksen', /'beide'/.test(stappenFn), true);
  check('en slaat onzichtbare elementen over', /offsetParent/.test(stappenFn), true);

  check('er is een knop om ze opnieuw te tonen', /id="rond-start"/.test(html), true);
  check('en die roept de rondleiding aan', /\$\('rond-start'\)\.onclick/.test(html), true);
}

console.log('\n10. Samenvouwbare secties');
{
  // Elke kop met data-vouw moet gekoppeld worden, anders is ze een dode knop.
  const koppen = [...html.matchAll(/data-vouw="([\w-]+)"/g)].map((m) => m[1]);
  const uniek = [...new Set(koppen)];
  check('er zijn vouwbare secties', uniek.length > 5, true);
  check('geen dubbele sleutels', koppen.length, uniek.length);

  // Secties met een aparte inhoudscontainer moeten die ook echt hebben.
  const metInhoud = [...html.matchAll(/data-vouw-inhoud="([^"]+)"/g)].map((m) => m[1]);
  for (const sleutel of metInhoud) {
    // De sleutel kan een template-uitdrukking zijn; die slaan we over.
    if (sleutel.includes('$')) continue;
    check(`inhoud ${sleutel} heeft een kop`,
      html.includes(`data-vouw="${sleutel}"`), true);
  }

  const koppel = haalFunctie('koppelVouwknoppen');
  check('werkt op beide vormen', /closest\('\.blok'\)/.test(koppel), true);
  check('onthoudt de stand', /isDicht\(/.test(koppel), true);
  check('bedienbaar met het toetsenbord', /onkeydown/.test(koppel), true);
  check('met de juiste rol voor schermlezers', /aria-expanded/.test(koppel), true);

  // Wordt hij ook aangeroepen op elk scherm dat opnieuw tekent?
  for (const fn of ['toonMatches', 'toonOverzicht', 'toonPaneel']) {
    check(`${fn} koppelt de vouwknoppen`,
      /koppelVouwknoppen\(/.test(haalFunctie(fn)), true);
  }
}

console.log('\n11. Het naammenu');
{
  check('de naam is de menuknop', /id="balk-info"[^>]*aria-haspopup="menu"/.test(html), true);
  check('geen losse icoonknoppen meer',
    /id="voorkeur-knop"|id="menu-knop"/.test(html), false);

  const items = [...html.matchAll(/data-menu="([\w-]+)"/g)].map((m) => m[1]);
  check('elf menu-items', [...new Set(items)].sort(),
    ['alsyo', 'beheer-config', 'beheer-dagelijks', 'berichten', 'clubgeld',
     'documenten', 'handleiding', 'over', 'rondleiding', 'vergoeding', 'voorkeuren']);

  // Beheer hoort bovenaan, als eigen groepje: dat is wat een beheerder het
  // vaakst nodig heeft, en gescheiden van de persoonlijke dingen eronder.
  check('Dagelijks beheer staat eerst', items[0], 'beheer-dagelijks');
  check('daarna Configuratie', items[1], 'beheer-config');
  check('dan Vergoedingen Club', items[2], 'clubgeld');
  check('dan Kijken als official, nog steeds bij Beheer', items[3], 'alsyo');
  check('pas daarna het persoonlijke deel, met Mijn vergoeding', items[4], 'vergoeding');
  check('dan Mijn voorkeuren', items[5], 'voorkeuren');
  check('hoofdletter in Vergoedingen Club', /Vergoedingen Club</.test(html), true);

  // Het label en de scheidingslijn horen bij dezelfde groep als de
  // beheerknoppen: zonder Beheer erboven heeft een lege koptekst geen nut.
  check('label "Beheer" boven het bovenste deel',
    /<div class="naammenu-label" data-menu-groep="beheer" hidden>Beheer<\/div>/.test(html), true);
  check('scheidingslijn na Kijken als official, vóór Mijn vergoeding',
    html.indexOf('data-menu="alsyo"') < html.indexOf('class="naammenu-scheiding"')
      && html.indexOf('class="naammenu-scheiding"') < html.indexOf('data-menu="vergoeding"'), true);
  check('label en scheiding volgen dezelfde admin-check als de beheerknoppen',
    /data-menu-groep="beheer"\]'\)\.forEach\(\(el\) => \{\s*el\.hidden = !ik\.isAdmin/.test(html), true);

  // De kijkstand mag nooit iets toevoegen, enkel wegnemen.
  const kijk = haalFunctie('pasTabbalkToe');
  check('kijkstand verbergt de beheerderstabbladen', /kijktAlsYo\(\)/.test(kijk), true);
  check('er is een balk die het toont', /id="kijkbalk"/.test(html), true);
  check('en een knop om terug te gaan', /id="kijk-terug"/.test(html), true);
  check('beide beheer-items staan standaard verborgen',
    /data-menu="beheer-dagelijks" hidden/.test(html)
      && /data-menu="beheer-config" hidden/.test(html), true);

  const zet = haalFunctie('zetNaammenu');
  check('meldt de stand aan schermlezers', /aria-expanded/.test(zet), true);
  check('elders klikken sluit het menu',
    /document\.addEventListener\('click', \(\) => zetNaammenu\(false\)\)/.test(html), true);
}

console.log('\n12. Icoon en manifest');
{
  // Zonder apple-touch-icon maakt Safari bij 'Zet op beginscherm' zelf een
  // schermafbeelding. Dat is precies wat we wilden vermijden.
  check('apple-touch-icon aanwezig', /rel="apple-touch-icon"/.test(html), true);
  check('manifest gekoppeld', /rel="manifest"/.test(html), true);
  check('favicon aanwezig', /rel="icon"/.test(html), true);
  check('titel op het beginscherm', /apple-mobile-web-app-title/.test(html), true);

  const manifest = JSON.parse(
    readFileSync(new URL('../public/manifest.json', import.meta.url), 'utf8'));
  check('naam', manifest.name, 'YOAssist');
  check('opent als app', manifest.display, 'standalone');

  const maten = manifest.icons.map((i) => i.sizes).sort();
  check('192 en 512 aanwezig', maten.includes('192x192') && maten.includes('512x512'), true);
  check('maskable variant voor Android',
    manifest.icons.some((i) => i.purpose === 'maskable'), true);

  // Elk bestand waarnaar het manifest verwijst, moet er ook zijn.
  for (const icoon of manifest.icons) {
    const pad = new URL('../public' + icoon.src, import.meta.url);
    let bestaat = true;
    try { readFileSync(pad); } catch { bestaat = false; }
    check(`${icoon.src} bestaat`, bestaat, true);
  }
}

console.log('\n13. Rondleiding komt door het menu en de meldingen');
{
  const bron = readFileSync(new URL('../public/rondleiding.js', import.meta.url), 'utf8');
  const window = {};
  // eslint-disable-next-line no-new-func
  new Function('window', bron)(window);
  const reeksen = window.YOASSIST_RONDLEIDING;

  const official = reeksen.official;
  check('een stap opent het naammenu', official.some((s) => s.opent === 'menu'), true);
  check('een stap opent de voorkeuren', official.some((s) => s.opent === 'voorkeuren'), true);
  check('meldingen worden aangewezen',
    official.some((s) => s.doel.includes('data-voorkeur="push"')), true);
  check('met de iPhone-uitleg erbij',
    official.some((s) => /beginscherm/.test(s.tekst)), true);
  check('herinneringen ook',
    official.some((s) => s.doel.includes('herinnerAvond')), true);

  const beheer = reeksen.beheerder;
  check('beheer wordt aangewezen', beheer.some((s) => s.doel.includes('data-menu="beheer-dagelijks"')), true);
  check('vergoedingen ook', beheer.some((s) => s.doel.includes('clubgeld')), true);
  check('kijken als official ook', beheer.some((s) => s.doel.includes('alsyo')), true);

  // De motor moet die stappen ook echt kunnen openen.
  const stap = haalFunctie('toonRondStap');
  check('opent het menu', /stap\.opent === 'menu'/.test(stap), true);
  check('opent de voorkeuren', /stap\.opent === 'voorkeuren'/.test(stap), true);

  const stappenFn = haalFunctie('rondStappen');
  check('zulke stappen worden niet weggefilterd', /if \(stap\.opent\) return/.test(stappenFn), true);

  const stopFn = haalFunctie('stopRondleiding');
  check('en alles gaat weer dicht bij het stoppen',
    /zetNaammenu\(false\)/.test(stopFn) && /sluitVoorkeuren\(\)/.test(stopFn), true);
}

console.log('\n14. Licentie in de app');
{
  check('kennisgeving met copyright', /Copyright © 2026/.test(html), true);
  check('EUPL-1.2 vermeld', /EUPL-1\.2/.test(html), true);
  check('wat de licentie wel en niet dekt', /class="dekt"/.test(html), true);
  check('geen garantie, geen aansprakelijkheid',
    /Geen garantie, geen aansprakelijkheid/.test(html), true);
  check('copyleft uitgelegd', /Copyleft/.test(html), true);
  check('link naar de volledige tekst', /joinup\.ec\.europa\.eu/.test(html), true);
  check('link naar de broncode', /github\.com\/jurgenvang\/YOAssist/.test(html), true);
}

console.log('\n15. Het aanduidingenscherm');
{
  // De rand vertelt in één blik waar je staat. Aangeduid wint van beschikbaar,
  // want dat is de eindtoestand.
  check('rood bij niet beschikbaar',
    /\.wed\[data-status="nee"\] \{ border-left-color: var\(--rood\)/.test(html), true);
  check('geel bij beschikbaar',
    /\.wed\[data-status="ja"\]\s+\{ border-left-color: var\(--amber\)/.test(html), true);
  check('groen bij aangeduid',
    /\.wed\[data-toegewezen="1"\] \{ border-left-color: var\(--groen\)/.test(html), true);

  check('locatie is een kaartlink', /google\.com\/maps\/search/.test(html), true);
  check('met de locatie erin', /encodeURIComponent\(m\.locatie/.test(html), true);

  check('geen Refs-label meer', /<span class="ov-label">Refs<\/span>/.test(html), false);
  check('plaatsen staan onder elkaar',
    /\.wed-refs \{[^}]*flex-direction: column/.test(html), true);

  check('aanwezig op het terrein', /Aanwezig op het terrein om/.test(html), true);
  check('niet meer ter plaatse', /ter plaatse/.test(html), false);

  check('aangeduid op groen', /\.aangeduid-merk \{[^}]*background: var\(--groen\)/.test(html), true);
  check('wedstrijdblad bij de aanduiding', /class="mini" href="\$\{tekst\(m\.wedstrijdblad\)/.test(html), true);
  check('naast probleem melden', /vergrendeld-knoppen/.test(html), true);
  // Niet twee keer tonen: staat het bij de aanduiding, dan hoort het niet ook
  // nog in de metaregel.
  check('niet dubbel getoond', /m\.wedstrijdblad && !m\.toegewezen/.test(html), true);
}

console.log('\n16. Berichten, mededeling en documenten');
{
  const items = [...html.matchAll(/data-menu="([\w-]+)"/g)].map((m) => m[1]);
  check('Mijn berichten in het menu', items.includes('berichten'), true);
  check('Documenten in het menu', items.includes('documenten'), true);

  check('banner boven het scherm', /id="mededeling"/.test(html), true);
  check('met een wegklikknop', /id="mededeling-weg"/.test(html), true);

  // De documentenlijst staat in de code en niet in de databank: hij verandert
  // zelden en hoeft niet door een beheerder onderhouden te worden.
  check('documentenbibliotheek erin', /basketbal\.vlaanderen\/documentenbibliotheek/.test(html), true);
  check('spelregels U10', /id=397231/.test(html), true);
  check('spelregels U12', /id=397232/.test(html), true);
  check('spelregels U14', /id=397233/.test(html), true);
  check('FIBA-wijzigingen', /fiba-official-rules-2026-rule-changes/.test(html), true);
}

console.log('\n17. Een kaart springt niet terwijl je antwoordt');
{
  const fn = haalFunctie('toonMatches');
  check('de indeling wordt vastgelegd', /staat\.sectieVast/.test(fn), true);
  check('en niet herberekend per antwoord', /sectieVan\(m\)/.test(fn), true);
  check('de teller telt wel meteen mee', /const nogOpen = staat\.matches\.filter/.test(fn), true);
  check('bij een nieuw bezoek vervalt de indeling',
    /staat\.sectieVast = null/.test(html), true);
  check('met een bevestiging bij het antwoorden',
    /toast\('Bewaard'\)/.test(haalFunctie('werkTellerBij')), true);
}

console.log('\n18. Namens een kind invullen');
{
  check('er is een balk die toont voor wie', /id="namensbalk"/.test(html), true);
  check('met een keuzelijst', /id="namens-keuze"/.test(html), true);

  const balk = haalFunctie('pasNamensbalkToe');
  check('verborgen zonder kinderen', /kinderen\.length === 0/.test(balk), true);
  check('met jezelf als eerste keuze', /\(jezelf\)/.test(balk), true);

  // De keuze moet meegaan naar de server, anders vult de ouder op zijn eigen rij in.
  check('de lijst wordt namens de gekozen persoon opgehaald',
    /metNamens\(`\/api\/matches/.test(html), true);
  check('en de beschikbaarheid ook', /namens: namensWie\(\)/.test(html), true);

  check('koppelen zit in het beheerscherm', /data-ouder="1"/.test(html), true);
}

console.log('\n19. Een melding opent rechtstreeks Mijn berichten');
{
  const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');

  check('altijd naar berichten, niet naar de wedstrijd',
    /const doel = '\/\?open=berichten'/.test(sw), true);
  check('bij een al open tabblad: een boodschap sturen', /postMessage/.test(sw), true);
  check('en dat gebeurt vóór focus, niet erna',
    sw.indexOf('postMessage') < sw.indexOf("return venster.focus()"), true);

  check('de app leest de parameter uit de URL',
    /URLSearchParams\(location\.search\)\.get\('open'\)/.test(html), true);
  check('en luistert naar de service worker als ze al open is',
    /serviceWorker\.addEventListener\('message'/.test(html), true);
  check('de URL wordt opgekuist na het openen', /history\.replaceState/.test(html), true);
}

console.log('\n20. V22: één schakelaar die het echte abonnement van dit toestel meet');
{
  check('toonVoorkeuren is async', /async function toonVoorkeuren/.test(html), true);
  check('meet het echte abonnement', /ditToestelHeeftAbonnement/.test(html), true);
  check('geen losse knop meer', /id="push-aan"/.test(html), false);

  const koppeling = haalFunctie('bindPaneel') || html;
  check('aan zet echt aan', /zetPushAan\(v\.vapidPubliek\)/.test(html), true);
  check('uit zet echt af', /zetPushUit\(\)/.test(html), true);

  const uitFn = haalFunctie('zetPushUit');
  check('haalt het echte abonnement op', /getSubscription\(\)/.test(uitFn), true);
  check('verwijdert het bij de server', /abonneer\?endpoint=/.test(uitFn), true);
  check('en zegt het browserabonnement op', /abonnement\.unsubscribe\(\)/.test(uitFn), true);

  check('de toestellenlijst blijft bestaan', /Ook actief op:/.test(html), true);
}

console.log('\n21. Geen letterlijke template-syntax in de statische HTML');
{
  // Buiten een <script>-blok wordt ${...} nooit uitgevoerd; het staat er dan
  // gewoon als tekst. Dit ving eerder het envelopicoontje, dat per ongeluk in
  // zo'n vorm terechtkwam en op het scherm verscheen als rare tekens.
  const zonderScript = html.replace(/<script>[\s\S]*?<\/script>/g, '');
  check('geen ${ in de statische opmaak', zonderScript.includes('${'), false);
}

console.log('\n22. Ongelezen berichten: badge op de naam-knop, geen los icoontje');
{
  // Eerst een los icoontje in de kopbalk (v1.8.1), maar dat brak af bij een
  // lange naam of clubnaam: drie elementen (merk, envelop, naam-info) passen
  // dan niet meer op één regel. Nu een klein badge bovenop de bestaande
  // naam-knop, zoals een notificatiebolletje op een app-icoon — geen nieuw
  // element, dus geen extra breedte nodig.
  check('geen los envelop-knop-element meer', /id="envelop-knop"/.test(html), false);
  check('position: fixed bovenaan is weg', /position: fixed; top: \.6rem/.test(html), false);

  const balkRij = html.slice(html.indexOf('class="balk-rij"'), html.indexOf('</header>'));
  check('het badge staat in de kopbalk', /id="envelop-badge"/.test(balkRij), true);

  // Het badge moet ná de innerHTML-toewijzing van balk-info blijven bestaan:
  // die overschrijft de inhoud van de knop bij elke laadMe(). Vandaar dat het
  // badge een broer van de knop is, niet erbinnen.
  const wrapper = balkRij.slice(balkRij.indexOf('balk-info-wrap'), balkRij.indexOf('naammenu'));
  check('het badge zit buiten <button class="balk-info">, niet erbinnen',
    /<\/button>\s*<span class="envelop-badge"/.test(wrapper), true);

  const versverFn = haalFunctie('verversEnvelop');
  check('verversEnvelop richt zich op het badge', /envelop-badge/.test(versverFn), true);
}

console.log('\n23. Beheer gesplitst in dagelijks beheer en configuratie (V28)');
{
  check('twee menu-items in plaats van één', /data-menu="beheer-dagelijks"/.test(html), true);
  check('en configuratie ernaast', /data-menu="beheer-config"/.test(html), true);
  check('het oude enkelvoudige menu-item is weg',
    /data-menu="beheer"[^-]/.test(html.replace(/beheer-\w+/g, '')), false);

  // Elke sectie in het paneel moet een groep hebben, anders verschijnt ze
  // in geen van beide en is ze onbereikbaar.
  const paneelStart = html.indexOf("function toonPaneel()");
  const paneelEind = html.indexOf('bindPaneel();', paneelStart);
  const paneelHtml = html.slice(paneelStart, paneelEind);
  const secties = [...paneelHtml.matchAll(/<section class="blok[^"]*"/g)];
  const gemarkeerd = [...paneelHtml.matchAll(/<section class="blok[^"]*" data-groep="(dagelijks|configuratie)"/g)];
  check('elke sectie in het paneel heeft een groep', secties.length, gemarkeerd.length);
  check('en er zijn secties van allebei de soorten',
    gemarkeerd.some((m) => m[1] === 'dagelijks') && gemarkeerd.some((m) => m[1] === 'configuratie'),
    true);

  // De filterlogica zelf: verbergen wat niet bij de gekozen modus hoort.
  const toonFn = haalFunctie('toonPaneel');
  check('filtert op staat.paneelModus', /staat\.paneelModus/.test(toonFn), true);
  check('verbergt secties van de andere groep',
    /sectie\.dataset\.groep !== modus/.test(toonFn), true);
  check('past de paneeltitel aan', /paneel-titel/.test(toonFn), true);

  check('openPaneel neemt de modus als parameter',
    /function openPaneel\(modus/.test(html), true);
}

console.log('\n24. De aandachtspagina (V31)');
{
  check('tabblad Aandacht bestaat', /id="tab-aandacht"/.test(html), true);
  check('standaard verborgen, samen met het logboek',
    /verborgen_tabs TEXT NOT NULL DEFAULT 'log,aandacht'/.test(
      readFileSync(new URL('../schema.sql', import.meta.url), 'utf8')), true);
  check('instelbaar bij Mijn voorkeuren, Tabbladen', /\['aandacht', 'Regio'\]/.test(html), true);

  const wissel = haalFunctie('wisselWeergave');
  check('wisselWeergave kent de aandachtweergave', /welke === 'aandacht'/.test(wissel), true);
  check('laadt via laadAandacht', /laadAandacht\(\)/.test(wissel), true);

  check('configuratieblok om clubs te beheren', /id="volgclub-guid"/.test(html), true);
  check('met een handmatige synchronisatieknop', /id="volgclub-sync"/.test(html), true);
  check('dat blok hoort bij Configuratie',
    /data-groep="configuratie">\s*<h3 data-vouw="beheer-aandacht">/.test(html), true);

  // Elk tabblad moet een eigen klik-koppeling hebben; anders ziet iemand het
  // wel verschijnen maar gebeurt er niets bij een tik erop.
  check('het tabblad heeft een klik-koppeling',
    /\$\('tab-aandacht'\)\.addEventListener\('click', \(\) => wisselWeergave\('aandacht'\)\)/.test(html), true);
}

console.log('\n25. Elk tabblad in de balk is ook echt klikbaar');
{
  const tabbladen = ['tab-mijn', 'tab-club', 'tab-log', 'tab-aandacht'];
  for (const id of tabbladen) {
    check(`${id} heeft een addEventListener('click', ...)`,
      new RegExp(`\\$\\('${id}'\\)\\.addEventListener\\('click'`).test(html), true);
  }
}

console.log('\n26. De naam bij één scheidsrechter (Regio)');
{
  const toonFn = haalFunctie('toonAandacht');
  check('toont de naam als die er is', /w\.naam/.test(toonFn), true);
  check('enkel bij één ref, niet bij nul', /aantalRefs === 0[\s\S]*?w\.naam/.test(toonFn), true);
}

console.log('\n27. Knop om de wedstrijdenlijst van Regio leeg te maken');
{
  check('de knop staat er, naast \'Nu synchroniseren\'', /id="volgclub-wis"/.test(html), true);
  const start = html.indexOf("$('volgclub-wis').onclick");
  const stuk = html.slice(start, start + 600);
  check('vraagt eerst bevestiging', /confirm\(/.test(stuk), true);
  check('roept de juiste route aan', /aandacht\/wedstrijden/.test(stuk), true);
  check('gebruikt DELETE', /method: 'DELETE'/.test(stuk), true);
}

console.log('\n28. Het bolletje is klikbaar en gaat rechtstreeks naar Mijn berichten');
{
  // Vervolg op sectie 22: het badge lag eerst bewust boven op de naam-knop
  // met pointer-events: none, zodat de klik doorviel naar het menu. Dat bleek
  // niet aan te voelen als een bolletje hoort te werken.
  check('geen pointer-events: none meer op het badge',
    /\.envelop-badge\s*\{[^}]*pointer-events:\s*none/.test(html), false);

  check('het badge heeft een eigen click-listener',
    /\$\('envelop-badge'\)\.addEventListener\('click'/.test(html), true);

  const start = html.indexOf("$('envelop-badge').addEventListener('click'");
  const stuk = html.slice(start, start + 250);
  check('stopt de doorval naar het naammenu', /stopPropagation/.test(stuk), true);
  check('opent Mijn berichten rechtstreeks', /openBerichten\(\)/.test(stuk), true);
}

console.log('\n29. De teller ververst ook terwijl het tabblad al open staat');
{
  // Voorheen werd de teller enkel bij het laden van de pagina opgehaald —
  // niets veranderde op het scherm als er een bericht binnenkwam terwijl je
  // op de aanduidingenpagina stond.
  const startFn = haalFunctie('startEnvelopPolling');
  check('startEnvelopPolling herhaalt verversEnvelop', /setInterval\(verversEnvelop/.test(startFn), true);

  check('gepauzeerd zodra het tabblad niet zichtbaar is',
    /visibilitychange[\s\S]{0,300}stopEnvelopPolling/.test(html), true);
  check('en ververst meteen bij terugkeer',
    /visibilitychange[\s\S]{0,300}verversEnvelop\(\)/.test(html), true);

  const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  check('een binnenkomende push waarschuwt open tabbladen ook zonder klik',
    /self\.addEventListener\('push'[\s\S]*?venster\.postMessage\(\{ type: 'nieuw-bericht' \}\)/.test(sw), true);
  check('de pagina luistert naar dat bericht en ververst dan de teller',
    /type === 'nieuw-bericht'\)\s*verversEnvelop\(\)/.test(html), true);
}

console.log('\n30. Topbalk: club onder YOAssist, rol(len) onder de eigen naam');
{
  check('een aparte regel voor de gesynchroniseerde club, onder het merk',
    /id="merk-club"/.test(html), true);

  const laadFn = haalFunctie('laadHoofd');
  check('de clubnaam gaat naar die regel, niet meer onder de eigen naam',
    /\$\('merk-club'\)\.textContent = ik\.clubNaam/.test(laadFn), true);
  check('rechts staat voortaan de rol, geen versienummer meer',
    /rollenTekst/.test(laadFn), true);
  check('geen dubbel versienummer meer rechts onder de naam',
    /Beheerder &middot; v\$\{tekst\(ik\.versie\)\}/.test(laadFn), false);

  check('een admin ziet Beheerder samen met zijn profiel',
    /Beheerder &middot; \$\{tekst\(ik\.profiel\)\}/.test(laadFn), true);
}


console.log('\n31. Herinnering om zelf een gsm-nummer in te vullen');
{
  const refsFn = haalFunctie('refsRegel');
  check('gebruikt het gsmOntbreekt-veld van de server',
    /official\?\.gsmOntbreekt/.test(refsFn), true);
  check('toont een knop met data-gsm-herinnering',
    /data-gsm-herinnering/.test(refsFn), true);

  const start = html.indexOf("$('hoofd').addEventListener('click'");
  const stuk = html.slice(start, start + 300);
  check('een klik erop opent Mijn voorkeuren',
    /gsm-herinnering[\s\S]*?openVoorkeuren\(\)/.test(stuk), true);
}


console.log('\nV36. Vergoedingen tonen de wedstrijden, weghalen enkel waar het mag');
{
  const bron = ['tekst', 'ontleedDatum', 'factWedstrijdenHtml', 'factOfficialHtml']
    .map(haalFunctie).join('\n');
  const DAGEN = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
  const { factOfficialHtml } = new Function('DAGEN', `${bron}; return { factOfficialHtml };`)(DAGEN);

  const o = {
    email: 'ann@club.be', naam: 'Ann Aerts', totaal: '€ 15,00',
    regels: [{ soort: 'wedstrijd', aantal: 1, catCode: 'G12', catLabel: 'U12', bedrag: '€ 15,00' }],
    wedstrijden: [
      { matchGuid: 'A1', datum: '2026-09-12', wedstrijd: 'Bears G12 A - Gent', catCode: 'G12', catLabel: 'U12', soort: 'wedstrijd', aantal: 1 },
      { matchGuid: 'K1', datum: '2026-08-30', wedstrijd: 'Bears J16 - Aalst', catCode: 'J16', catLabel: 'U16', soort: 'correctie', aantal: -1 },
    ],
  };

  const voorbeeld = factOfficialHtml(o, { weghalen: true });
  check('datum kort en met weekdag', voorbeeld.includes('za 12/09'), true);
  check('de wedstrijd zelf', voorbeeld.includes('Bears G12 A - Gent'), true);
  check('weg-knop bij werk van de maand', voorbeeld.includes('data-fact-weg="A1"'), true);
  check('geen weg-knop bij een correctie', voorbeeld.includes('data-fact-weg="K1"'), false);
  check('correctie met teken', voorbeeld.includes('correctie -1'), true);
  check('official terug te vinden voor de knop', voorbeeld.includes('data-fact-official="ann@club.be"'), true);

  const afgesloten = factOfficialHtml(o);
  check('afgesloten maand: wel detail', afgesloten.includes('Bears G12 A - Gent'), true);
  check('afgesloten maand: niets weg te halen', afgesloten.includes('data-fact-weg'), false);
}

console.log('\nV35. Voorbije wedstrijden in het cluboverzicht');
{
  const bron = ['tekst', 'ontleedDatum', 'overzichtPad', 'voorbijKnopHtml', 'overzichtKaart']
    .map(haalFunctie).join('\n');
  const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli',
    'augustus', 'september', 'oktober', 'november', 'december'];
  const staat = { toonVoorbij: false };
  const f35 = new Function('staat', 'MAANDEN',
    `${bron}; return { overzichtPad, voorbijKnopHtml, overzichtKaart };`)(staat, MAANDEN);

  check('standaard zonder voorbije', f35.overzichtPad(), '/api/admin/overzicht');
  check('uit: knop om te tonen', /Toon voorbije wedstrijden/.test(f35.voorbijKnopHtml({ van: '2026-10-06' })), true);

  staat.toonVoorbij = true;
  check('aan: met voorbije', f35.overzichtPad(), '/api/admin/overzicht?voorbij=1');
  const aan = f35.voorbijKnopHtml({ van: '2026-09-01' });
  check('aan: knop om te verbergen', /Verberg voorbije wedstrijden/.test(aan), true);
  check('aan: vanaf wanneer', aan.includes('vanaf 1 september'), true);
  check('aan: zegt dat er geen bericht gaat', /geen bericht/.test(aan), true);

  const kaart = (voorbij) => f35.overzichtKaart({
    guid: 'X', uur: '14:00', thuis: 'G12 A', uit: 'Gast', catCode: 'G12', catLabel: 'U12',
    catGroep: 'U10U12', vblRefs: [], vblAantal: 0, vblNamenGewist: false, nodig: 2,
    toegewezen: [], beschikbaar: [], nietBeschikbaar: [], inScope: true, scopeReden: 'auto',
    probleem: false, inVenster: !voorbij, voorbij,
  });
  check('voorbije kaart gemarkeerd', /class="ov voorbij/.test(kaart(true)), true);
  check('komende kaart niet', /voorbij/.test(kaart(false).split('>')[0]), false);
  check('ook achteraf iemand toe te wijzen', kaart(true).includes('data-handmatig'), true);
}

console.log('\nV35. Voorbije wedstrijden krijgen een eigen groep');
{
  const bron = ['tekst', 'ontleedDatum', 'voorbijKnopHtml', 'overzichtKaart', 'toonOverzicht']
    .map(haalFunctie).join('\n');
  const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli',
    'augustus', 'september', 'oktober', 'november', 'december'];
  const DAGEN = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
  const hoofd = { innerHTML: '' };
  const $ = (id) => (id === 'hoofd' ? hoofd : { onclick: null });
  const document = { querySelectorAll: () => [] };
  const staat = { toonVoorbij: true, filter: null, toonAlles: false };
  const toonOverzicht = new Function('staat', 'MAANDEN', 'DAGEN', '$', 'document',
    'koppelVouwknoppen', 'zorgVoorZichtbareSectie', 'toonAutoVoorstel', 'wisselVoorbij',
    `${bron}; return toonOverzicht;`)(staat, MAANDEN, DAGEN, $, document, () => {}, () => {}, () => {}, () => {});

  const w = (guid, datum, extra = {}) => ({
    guid, datum, uur: '14:00', thuis: guid, uit: 'Gast', catCode: 'G12', catLabel: 'U12',
    catGroep: 'U10U12', vblRefs: [], vblAantal: 0, vblNamenGewist: false, nodig: 2,
    toegewezen: [], beschikbaar: [], nietBeschikbaar: [], inScope: true, scopeReden: 'auto',
    probleem: false, inVenster: true, voorbij: false, ...extra,
  });
  toonOverzicht({
    aantal: 3, inVenster: 1, inScope: 1, onvolledig: 1, zonderBeschikbaren: 1,
    van: '2026-09-01', venster: { label: '10–11 en 17–18 okt' },
    wedstrijden: [
      w('GISTEREN', '2026-10-05', { voorbij: true, inVenster: false }),
      w('ZATERDAG', '2026-10-10', { probleem: true }),
      w('LATER', '2026-11-20', { inVenster: false }),
    ],
  });
  const html = hoofd.innerHTML;
  const groep = (naam) => html.indexOf(`<h2>${naam}</h2>`);
  check('groep Voorbij bestaat', groep('Voorbij') > -1, true);
  check('Voorbij staat onder de andere groepen', groep('Voorbij') > groep('Aandacht nodig'), true);
  check('voorbije wedstrijd in de groep Voorbij', html.indexOf('GISTEREN') > groep('Voorbij'), true);
  check('niet bij Aandacht nodig',
    html.slice(groep('Aandacht nodig'), groep('Voorbij')).includes('GISTEREN'), false);
  check('niet meegeteld bij wat later komt', html.includes('wat later komt (1)'), true);

  staat.toonVoorbij = false;
  toonOverzicht({
    aantal: 1, inVenster: 1, inScope: 1, onvolledig: 0, zonderBeschikbaren: 0,
    van: '2026-10-06', venster: { label: '' },
    wedstrijden: [w('ZATERDAG', '2026-10-10')],
  });
  check('uit: geen groep Voorbij', hoofd.innerHTML.includes('<h2>Voorbij</h2>'), false);
  check('uit: wel de schakelaar', hoofd.innerHTML.includes('id="voorbij-knop"'), true);
}

console.log('\nV37. Mijn vergoeding toont de wedstrijden, zonder iets weg te halen');
{
  const bron = ['tekst', 'ontleedDatum', 'maandLabel', 'factWedstrijdenHtml', 'toonVergoeding']
    .map(haalFunctie).join('\n');
  const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli',
    'augustus', 'september', 'oktober', 'november', 'december'];
  const DAGEN = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
  const inhoud = { innerHTML: '' };
  const toonVergoeding = new Function('MAANDEN', 'DAGEN', '$', `${bron}; return toonVergoeding;`)(
    MAANDEN, DAGEN, () => inhoud);

  toonVergoeding({
    seizoenTotaal: '€ 15,00', aantalAfgesloten: 1,
    maanden: [{
      maand: '2026-09', afgesloten: true, totaal: '€ 15,00',
      regels: [{ soort: 'wedstrijd', aantal: 1, catCode: 'G12', catLabel: 'U12', bedrag: '€ 15,00' }],
      wedstrijden: [{ matchGuid: 'A1', datum: '2026-09-12', wedstrijd: 'Bears G12 A - Gent',
        catCode: 'G12', catLabel: 'U12', soort: 'wedstrijd', aantal: 1 }],
    }],
  });
  check('de wedstrijd staat erbij', inhoud.innerHTML.includes('Bears G12 A - Gent'), true);
  check('met datum', inhoud.innerHTML.includes('za 12/09'), true);
  check('een official kan niets weghalen', inhoud.innerHTML.includes('data-fact-weg'), false);
}

console.log('\nV38. Lange berichten zijn open te klappen');
{
  const bron = ['tekst', 'berichtIsLang', 'berichtTekstHtml'].map(haalFunctie).join('\n');
  const { berichtIsLang, berichtTekstHtml } =
    new Function(`${bron}; return { berichtIsLang, berichtTekstHtml };`)();

  check('lang: meer dan de samenvatting', berichtIsLang({ tekst: 'Regel 2', volledig: 'Hallo\nRegel 2\nRegel 3' }), true);
  check('oud bericht zonder volledige tekst', berichtIsLang({ tekst: 'Eén regel', volledig: null }), false);
  check('volledig gelijk aan samenvatting', berichtIsLang({ tekst: 'Kort', volledig: 'Kort\n' }), false);

  const html = berichtTekstHtml('Zie https://bears.be/nieuws.\n<script>x</script>');
  check('link klikbaar', html.includes('<a href="https://bears.be/nieuws"'), true);
  check('punt hoort niet bij de link', html.includes('nieuws.</a>'), false);
  check('html wordt niet uitgevoerd', html.includes('<script>'), false);
  check('ontsnapt weergegeven', html.includes('&lt;script&gt;'), true);
  check('geen javascript-link', berichtTekstHtml('javascript:alert(1)').includes('<a'), false);

  // De lijst zelf: de knop en de verborgen tekst staan erbij, enkel bij lange.
  const teken = haalFunctie('tekenBerichten');
  check('lees meer in de lijst', teken.includes('data-meer') && teken.includes('bericht-volledig'), true);
  check('enkel als het bericht lang is', teken.includes('berichtIsLang(b)'), true);
  check('aanklikken klapt open', /volledig\.hidden = !open/.test(teken), true);
}

console.log('\nV40. Forfait in de schermen');
{
  const bron = ['tekst', 'ontleedDatum', 'sectieVoor', 'forfaitTekst', 'kaart', 'overzichtKaart', 'factWedstrijdenHtml']
    .map(haalFunctie).join('\n');
  const DAGEN = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
  const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli',
    'augustus', 'september', 'oktober', 'november', 'december'];
  const fx = new Function('DAGEN', 'MAANDEN', 'staat', 'refsRegel',
    `${bron}; return { sectieVoor, forfaitTekst, kaart, overzichtKaart, factWedstrijdenHtml };`)(
    DAGEN, MAANDEN, { ik: { clubNaam: 'Leuven' } }, () => '');

  check('forfait zonder aanduiding: geen actie meer', fx.sectieVoor({ forfait: 'uit', beschikbaarheid: null }), 'beantwoord');
  check('gewone open wedstrijd blijft open', fx.sectieVoor({ forfait: null, beschikbaarheid: null }), 'open');
  check('aangeduid wint altijd', fx.sectieVoor({ forfait: 'uit', toegewezen: true }), 'aangeduid');
  check('teksten', ['thuis', 'uit', 'beide'].map(fx.forfaitTekst),
    ['forfait thuisploeg', 'forfait bezoekers', 'dubbel forfait']);

  const m = { guid: 'X', datum: '2026-10-10', uur: '09:00', thuis: 'Bears J16 D', uit: 'Vilvoorde',
    catCode: 'J16', catLabel: 'U16', locatie: 'Wilsele', beschikbaarheid: null, forfait: 'uit' };
  const k = fx.kaart(m);
  check('official: label op de kaart', k.includes('forfait bezoekers'), true);
  check('official: gaat niet door', k.includes('Gaat niet door'), true);
  check('official: geen keuzeknoppen', k.includes('data-keuze'), false);
  const kToe = fx.kaart({ ...m, toegewezen: true });
  check('official aangeduid: probleem melden blijft', kToe.includes('data-probleem'), true);
  check('gewone kaart: wel keuzeknoppen', fx.kaart({ ...m, forfait: null }).includes('data-keuze'), true);

  const w = { guid: 'X', uur: '09:00', thuis: 'Bears J16 D', uit: 'Vilvoorde', catCode: 'J16', catLabel: 'U16',
    catGroep: 'U16', vblRefs: [], vblAantal: 0, vblNamenGewist: false, nodig: 0, forfait: 'uit',
    toegewezen: [{ email: 'bert@club.be', naam: 'Bert Bosmans' }], beschikbaar: [], nietBeschikbaar: [],
    inScope: true, scopeReden: 'woensdag', probleem: false, inVenster: true, voorbij: false };
  const ov = fx.overzichtKaart(w);
  check('overzicht: label', ov.includes('forfait bezoekers'), true);
  check('overzicht: aangeduide official zichtbaar met vrijgeefknop', ov.includes('data-vrij="bert@club.be"'), true);
  check('overzicht: niet "voorziet er twee"', ov.includes('voorziet er twee'), false);
  check('overzicht: niemand meer toe te wijzen', ov.includes('data-handmatig'), false);
  check('overzicht: zonder aanduiding "gaat niet door"',
    fx.overzichtKaart({ ...w, toegewezen: [] }).includes('gaat niet door'), true);

  const verg = fx.factWedstrijdenHtml([{ matchGuid: 'X', datum: '2026-09-20', wedstrijd: 'Bears - Vilvoorde',
    catCode: 'G12', catLabel: 'U12', soort: 'wedstrijd', aantal: 1, forfait: 'uit' }], true);
  check('vergoeding: forfait gemarkeerd', verg.includes('forfait-label'), true);
  check('vergoeding: wel weg te halen', verg.includes('data-fact-weg="X"'), true);
}

console.log('\nV26. Wie krijgt meldingen, bij Gebruikers');
{
  const bron = ['tekst', 'brusselseTijd', 'meldingenRegel'].map(haalFunctie).join('\n');
  const { meldingenRegel } = new Function(`${bron}; return { meldingenRegel };`)();

  check('uit: enkel mail', meldingenRegel({ status: 'uit', toestellen: [] }).includes('enkel mail'), true);
  check('oud antwoord zonder veld: enkel mail', meldingenRegel(undefined).includes('enkel mail'), true);

  const aan = meldingenRegel({ status: 'aan', toestellen: [
    { toestel: 'iPhone', laatstOk: '2026-10-08 19:00:00', werkt: true },
    { toestel: null, laatstOk: null, werkt: true },
    { toestel: 'Chrome Windows', laatstOk: '2026-09-01 08:00:00', werkt: false },
  ] });
  check('aan: groen', aan.includes('meld-aan'), true);
  check('per toestel met datum', aan.includes('iPhone (laatst 8/10)'), true);
  check('nog nooit iets ontvangen', aan.includes('onbekend toestel (nog niets ontvangen)'), true);
  check('kapot toestel apart benoemd', aan.includes('Chrome Windows (werkt niet meer)'), true);

  const stuk = meldingenRegel({ status: 'werkt-niet', toestellen: [
    { toestel: '<b>x</b>', laatstOk: '2026-09-01 08:00:00', werkt: false }] });
  check('werkt niet: rood', stuk.includes('meld-stuk'), true);
  check('toestelnaam ontsnapt', stuk.includes('<b>'), false);

  const laad = haalFunctie('laadGebruikers');
  check('regel staat in de gebruikersrij', laad.includes('meldingenRegel(g.meldingen)'), true);
  check('teller bovenaan', laad.includes('data.aantalMeldingenAan'), true);
}

console.log('\nV42. Regio zegt waar de cijfers vandaan komen');
{
  const { regioBron } = new Function(`${haalFunctie('regioBron')}; return { regioBron };`)();
  check('alles uit de lijst', regioBron([{ bron: 'lijst' }, { bron: 'lijst' }]).includes('volgens de lijst van de bond'), true);
  check('nog geen lijst', regioBron([{ bron: 'api' }]).includes('volgens de API'), true);
  check('gemengd: voorzichtig, API', regioBron([{ bron: 'lijst' }, { bron: 'api' }]).includes('volgens de API'), true);
  check('label per dag in Regio', haalFunctie('toonAandacht').includes('regioBron('), true);
}

console.log('\nV34. Ploegverantwoordelijken en coaches bij Configuratie');
{
  const { ploegcontactenHtml } = new Function(
    `${['tekst', 'ploegcontactenHtml'].map(haalFunctie).join('\n')}; return { ploegcontactenHtml };`)();
  const html = ploegcontactenHtml({ teams: [
    { naam: 'Bears J16 A', personen: [{ voornaam: 'Jan', achternaam: 'Peeters', email: 'jan@x.be' }] },
    { naam: 'Bears <J18>', personen: [] },
  ] });
  check('telt de ploegen zonder iemand', html.includes('1 nog zonder iemand'), true);
  check('lege ploeg valt op', html.includes('nog niemand'), true);
  check('wie erop staat', html.includes('Jan Peeters') && html.includes('jan@x.be'), true);
  check('ploegnaam ontsnapt', html.includes('<J18>'), false);
  check('geen ploegen', ploegcontactenHtml({ teams: [] }).includes('Nog geen gevolgde ploegen'), true);

  const droog = haalFunctie('toonPloegcontactImport');
  check('droogloop: pas doorvoeren na bevestigen', droog.includes('uitvoeren: true') && droog.includes('pc-bevestig-'), true);
  check('sectie en knoppen in het beheer', html !== '' && /data-pc-sjabloon=/.test(readFileSync(new URL('../public/index.html', import.meta.url), 'utf8')), true);
  check('wordt geladen bij het beheer', /bindPloegcontacten\(\);/.test(readFileSync(new URL('../public/index.html', import.meta.url), 'utf8')), true);
}

console.log('\nV39. De woensdaglijst in de schermen');
{
  const bron = ['tekst', 'forfaitTekst', 'overzichtKaart'].map(haalFunctie).join('\n');
  const { overzichtKaart } = new Function(`${bron}; return { overzichtKaart };`)();
  const w = { guid: 'X', uur: '15:00', thuis: 'Bears DSE A', uit: 'Zemst', catCode: 'DSE', catLabel: 'SEN',
    catGroep: 'SEN', vblRefs: ['Félix Van Laethem'], vblAantal: 1, vblNamenGewist: false, nodig: 0,
    bondOfficials: 2, toegewezen: [], beschikbaar: [], nietBeschikbaar: [], inScope: false,
    scopeReden: null, probleem: false, inVenster: true, voorbij: false, forfait: null };
  check('bond voorziet meer: gezegd', overzichtKaart(w).includes('volgens de lijst van de bond: twee voorzien'), true);
  check('zonder lijst: niets', overzichtKaart({ ...w, bondOfficials: null }).includes('lijst van de bond'), false);
  check('bond niet meer dan API: niets', overzichtKaart({ ...w, bondOfficials: 1 }).includes('lijst van de bond'), false);

  const laad = haalFunctie('laadWoensdaglijst');
  const doel = { innerHTML: '' };
  const api = async () => ({ lijsten: [
    { id: 2, ontvangen: '2026-10-07 11:35:00', van: '2026-10-10', tot: '2026-10-11', status: 'verwerkt',
      aantalRijen: 191, aantalEigen: 3, nietGekoppeld: 1 },
    { id: 1, ontvangen: '2026-09-30 11:35:00', onderwerp: 'Wedstrijden zonder officials', status: 'fout',
      fout: 'Kolom ontbreekt' },
  ] });
  const LIJST_STATUS = { ontvangen: 'ontvangen, wacht op 14 uur', verwerkt: 'verwerkt', dubbel: 'tweede exemplaar, genegeerd', fout: 'niet verwerkt' };
  // haalFunctie knipt vanaf 'function': het 'async' ervoor moet er weer bij.
  await new Function('$', 'api', 'tekst', 'LIJST_STATUS', `${haalFunctie('brusselseTijd')}; async ${laad}; return laadWoensdaglijst();`)(
    () => doel, api, new Function(`${haalFunctie('tekst')}; return tekst;`)(), LIJST_STATUS);
  check('status bij Beheer: weekend en status', doel.innerHTML.includes('2026-10-10 tot 2026-10-11') && doel.innerHTML.includes('verwerkt'), true);
  check('aantallen', doel.innerHTML.includes('3 eigen van 191'), true);
  check('niet te koppelen', doel.innerHTML.includes('1 niet te koppelen'), true);
  check('fout met reden', doel.innerHTML.includes('Kolom ontbreekt'), true);
}

console.log('\nTijdstippen uit de databank in Brusselse tijd');
{
  // D1 schrijft UTC zonder 'Z'. Mijn berichten toonde 13:00 voor een melding
  // van 14:00 omdat het uur er gewoon uitgeknipt werd.
  const { brusselseTijd } = new Function(`${haalFunctie('brusselseTijd')}; return { brusselseTijd };`)();
  check('winteruur: UTC 13:00 is 14:00', brusselseTijd('2026-11-11 13:00:00').uur, '14:00');
  check('zomeruur: UTC 12:00 is 14:00', brusselseTijd('2026-07-01 12:00:00').uur, '14:00');
  check('na middernacht: volgende dag', brusselseTijd('2026-11-11 23:30:00'),
    { dag: '2026-11-12', uur: '00:30', kort: '2026-11-12 00:30' });
  check('ISO met Z kan ook', brusselseTijd('2026-11-11T13:00:00.000Z').kort, '2026-11-11 14:00');
  check('leeg geeft leeg', brusselseTijd(null).kort, '');
  check('onleesbaar blijft staan', brusselseTijd('nooit').kort, 'nooit');

  // Geen enkele plek mag nog zelf het uur uit een UTC-stempel knippen.
  for (const veld of ['verstuurd', 'vastgesteld', 'ontvangen']) {
    check(`${veld} niet meer rechtstreeks geknipt`,
      new RegExp(`${veld}\\)?\\.slice\\((0|11), (10|16)\\)`).test(html), false);
  }

  const bron = ['tekst', 'brusselseTijd', 'meldingenRegel'].map(haalFunctie).join('\n');
  const { meldingenRegel } = new Function(`${bron}; return { meldingenRegel };`)();
  check('laatste melding na middernacht telt op de Brusselse dag',
    meldingenRegel({ status: 'aan', toestellen: [
      { toestel: 'iPhone', laatstOk: '2026-10-08 22:30:00', werkt: true }] }).includes('iPhone (laatst 9/10)'), true);

  const { aantal } = new Function(`${haalFunctie('aantal')}; return { aantal };`)();
  check('één wedstrijd', aantal(1, 'wedstrijd', 'wedstrijden'), '1 wedstrijd');
  check('nul wedstrijden', aantal(0, 'wedstrijd', 'wedstrijden'), '0 wedstrijden');
  check('twee wedstrijden', aantal(2, 'wedstrijd', 'wedstrijden'), '2 wedstrijden');
}

console.log(f === 0 ? '\n=== ALLE FRONTENDTESTS GESLAAGD ===' : `\n=== ${f} GEFAALD ===`);
process.exit(f ? 1 : 0);
