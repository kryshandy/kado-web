# Kado web

Site React installable. `src/coeur` : serveur, chiffrement, sans réseau. `src/interface` : éléments communs. `src/pages` : écrans.

La documentation de l’API est la page `/developpeurs`, sa description OpenAPI est `public/api-partenaire.yaml`.

Installation : [docs/mise-en-service.md](../docs/mise-en-service.md)

## Rester synchronisé

Les échanges entre les trois projets sont décrits dans [contrats/README.md](contrats/README.md). Les tests échouent dès qu’une route, un code ou une réponse ne correspond plus.
