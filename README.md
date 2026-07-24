# Firewatch Landes & Gironde

Première version d'un tableau de bord citoyen pour visualiser les détections satellitaires de feux dans les Landes et en Gironde.

## Fonctions

- carte OpenStreetMap centrée sur les deux départements ;
- chargement des détections NASA FIRMS VIIRS ou MODIS ;
- distinction par ancienneté des points ;
- total des détections et de la puissance radiative (FRP) ;
- regroupement indicatif des points en zones de grille ;
- distance de la détection la plus proche de Navarrosse ;
- vent et rafales via Open-Meteo ;
- affichage adapté aux mobiles.

## Utilisation

1. Demander gratuitement une clé `MAP_KEY` sur le site NASA FIRMS.
2. Ouvrir l'application.
3. Coller la clé dans le champ prévu.
4. Choisir un satellite et une période, puis charger les détections.

La clé est conservée uniquement dans le stockage local du navigateur.

## Avertissement

Les détections satellitaires ne constituent pas un périmètre opérationnel et peuvent être retardées, masquées par les nuages ou correspondre à d'autres sources de chaleur. Cette application ne remplace jamais les informations des préfectures, des SDIS, des mairies ou des services d'urgence.

## Déploiement

Le workflow GitHub Actions publie automatiquement le site statique sur GitHub Pages à chaque modification de la branche `main`. Dans les paramètres du dépôt, sélectionner **Settings → Pages → Source: GitHub Actions** si nécessaire.
