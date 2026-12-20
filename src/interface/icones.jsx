const TRACES = {
  cartes: 'M4 7h16v12H4zM4 7l11-3v3M15 13h5',
  boutique: 'M4 10v10h16V10M3 6l1-2h16l1 2v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM10 20v-5h4v5',
  scanner: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 12h10',
  cadeau: 'M4 12v8h16v-8M3 8h18v4H3zM12 8v12M12 8C8 8 7 3 10 3c2 0 2 5 2 5s0-5 2-5c3 0 2 5-2 5',
  profil: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 20c0-4 3-6 7-6s7 2 7 6',
  gens: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-4 2.500-6 6-6s6 2 6 6M16 4.5a3.500 3.500 0 0 1 0 6.500M18 14c2 .8 3 3 3 6',
  graphique: 'M5 20v-6M12 20V4M19 20V9',
  recu: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  reglages: 'M4 8h10M18 8h2M4 16h2M10 16h10M16 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  caisse: 'M4 20v-7h16v7zM7 13V8h10v5M10 8V4h7M8 16.500h8',
  bouclier: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4',
  telephone: 'M7 3h10v18H7zM11 18h2',
  repere: 'M12 21s7-6.500 7-11.500a7 7 0 0 0-14 0C5 14.500 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
  cloche: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  activite: 'M3 12h4l3-8 4 16 3-8h4',
  horloge: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  horsligne: 'M3 3l18 18M7 9a5 5 0 0 0 0 10h11M10 6a6 6 0 0 1 8 5 4 4 0 0 1 2.500 6',
  synchro: 'M4 10a8 8 0 0 1 14-4l2 2M20 4v4h-4M20 14a8 8 0 0 1-14 4l-2-2M4 20v-4h4',
  coche: 'M5 13l4 4L19 7',
  alerte: 'M12 4l9 16H3zM12 10v4M12 17v.1',
  cadenas: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
  droite: 'M9 5l7 7-7 7',
  gauche: 'M15 5l-7 7 7 7',
  sortir: 'M14 4H5v16h9M10 12h11M17 8l4 4-4 4',
  telecharger: 'M12 4v11M7 11l5 5 5-5M4 20h16',
  effacer: 'M9 6h12v12H9l-6-6zM12 10l5 4M17 10l-5 4',
  cle: 'M12 15.5a4.5 4.5 0 1 1-9 0a4.5 4.5 0 0 1 9 0M10.7 12.3L20 3M16 7l3 3',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2',
}

export const Icone = ({ nom, taille = 24 }) => (
  <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={TRACES[nom]} />
  </svg>
)

const FEUILLE = 'M2 22C2 10 9 2 22 2C22 14 14 22 2 22Z'
/** Un tampon est une boucle du nœud du logo. */
export const Tampon = ({ plein }) => (
  <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
    <path d={FEUILLE} fill={plein ? 'var(--orange)' : 'none'} stroke={plein ? 'none' : 'currentColor'} strokeWidth="1.5" />
  </svg>
)

export const Ruban = () => (
  <svg className="ruban" viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">
    <path d="M22 0H37V100H22ZM37 50C37 29 52 16 82 16C82 37 66 50 37 50ZM37 50C66 50 82 63 82 84C52 84 37 71 37 50Z" />
  </svg>
)
