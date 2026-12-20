# Kado web

Site de Kado, installable sur téléphone, tablette et ordinateur. Il sert les clients, la caisse, les commerçants et l'équipe Kado.

React 19, Vite, application installable (PWA). Les autres projets : [kado-backend](https://github.com/kryshandy/kado-backend) et [kado-mobile](https://github.com/kryshandy/kado-mobile).

## Installer

Il faut Node 22 ou plus récent, et [kado-backend](https://github.com/kryshandy/kado-backend) lancé sur le port 8000.

```powershell
npm install
```

```powershell
npm run dev
```

Ouvrez `http://localhost:5173`. Les appels vers `/api` sont envoyés au serveur local : il n'y a aucune adresse à régler.

Le mode sans réseau et l'installation marchent seulement sur la version construite :

```powershell
npm run build
```

```powershell
npm run preview
```

Ouvrez ensuite `http://localhost:4173`.

## Les espaces

| Adresse | Pour qui |
|---|---|
| `/` | Présentation |
| `/connexion` | Numéro de téléphone, puis code |
| `/equipe` | Connexion de l'équipe Kado : adresse e-mail, puis code |
| `/q` | Ouverture d'un QR scanné. Le code est après `#`, donc jamais envoyé au serveur web |
| `/app` | Client : cartes, code, scanner, cadeaux, rappels, partage, profil |
| `/caisse` | Tout employé d'un commerce |
| `/commerce` | Chef de caisse, gérant, propriétaire |
| `/admin` | Équipe Kado |
| `/inscrire` | Ouvrir un commerce |
| `/developpeurs` | Documentation de l'API des logiciels de caisse |

Cacher une page ne protège rien : c'est toujours le serveur qui vérifie les droits.

## Où se trouve quoi

| Fichier | Contenu |
|---|---|
| `src/coeur/api.js` | Appels au serveur, renouvellement de session, copie locale des lectures |
| `src/coeur/base.js` | Stockage de l'appareil (IndexedDB) |
| `src/coeur/signature.js` | Chiffrement et signature des QR |
| `src/coeur/horsligne.js` | Ventes et tickets gardés sans réseau |
| `src/coeur/regles.js` | Aperçu immédiat d'une règle |
| `src/coeur/fichier.js` | Lecture du fichier de ventes |
| `src/coeur/position.js` | Distance, boutique la plus proche, lecture d'un lien de carte |
| `src/coeur/notifications.js` | Abonnement de ce navigateur aux rappels |
| `src/coeur/activite.js` | Activité gardée puis envoyée, avec l'accord du client |
| `public/notifications.js` | Reçoit les rappels, site fermé compris |
| `src/interface` | Éléments communs et icônes |
| `src/pages` | Les écrans |
| `public/api-partenaire.yaml` | Description OpenAPI de l'API partenaire |
| `contrats` | Copie de ce que promet le serveur. Ne pas modifier ici |

## Règles à ne jamais casser

1. **Aucun secret du serveur dans ce projet.** Tout ce qui est ici est lisible par n'importe qui.
2. **Ne jamais afficher un point que le serveur n'a pas confirmé.** Sans réseau, on dit « ticket gardé ».
3. **Garder la vente avant de la signer.** Sinon fermer la page pourrait donner deux ventes au même numéro.
4. **La session longue reste dans le cookie**, illisible par le code de la page.
5. **Pas de script venu d'ailleurs.** La politique de sécurité du site les bloque.
6. **La position du client reste dans le navigateur.** Elle ne va dans aucune requête.
7. **Une mise à jour se propose, elle ne s'impose pas** : une caisse ne doit pas se recharger en pleine vente.

## Tester

```powershell
npm test
```

```powershell
npm run lint
```

Les tests affichent chaque écran avec de vraies réponses du serveur, enregistrées dans `contrats/reponses.json`.

## Rester synchronisé avec le serveur

Le dossier `contrats` est copié depuis le backend par `python manage.py contrats`. Si un test de contrat échoue, le serveur a changé : adaptez l'écran, pas le contrat. Marche complète : [contrats/README.md](contrats/README.md).

Le site refait le calcul des règles pour l'aperçu. Toute modification de `loyalty/rules.py` doit donc être reportée dans `src/coeur/regles.js`. Les exemples de `contrats/regles.json` vérifient que les deux donnent le même résultat.

## Mettre en ligne

`npm run build` crée le dossier `dist`. nginx le sert, et envoie `/api` au serveur Django sur la même adresse HTTPS. Le modèle est dans `nginx.conf.exemple`. Mettez toujours le serveur en ligne avant le site.

## Commits

Une phrase qui commence par un verbe au présent : « Ajoute… », « Corrige… », « Documente… ». Un sujet par commit.
