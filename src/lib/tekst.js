/**
 * Kleine taalhulpjes voor teksten die naar mensen gaan.
 *
 * Een telling met een vast meervoud ('1 wedstrijden') of met haakjes
 * ('1 wedstrijd(en)') leest als een formulier. Bij één wedstrijd — op een
 * rustig weekend het gewone geval — moet er gewoon 'wedstrijd' staan.
 */

/** aantal(1, 'wedstrijd', 'wedstrijden') -> '1 wedstrijd'; bij 0 en >1 het meervoud. */
export function aantal(n, enkel, meer) {
  return `${n} ${Number(n) === 1 ? enkel : meer}`;
}
