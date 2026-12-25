# Maraîcher Pro — première base

Application web mobile installable (PWA), pensée pour Android et iPhone.

## Ce qui fonctionne déjà
- Gestion locale des parcelles, cultures et interventions techniques.
- Catégories d'interventions : faux semis, désherbage, taille, effeuillage, palissage, irrigation, etc.
- Liste des travaux à venir et statut terminé / à faire.
- Notes et questions à conserver pour le futur conseiller.
- Export des données au format JSON.
- Mise en cache pour une consultation hors connexion après le premier chargement.

## Données et confidentialité
Les données sont stockées dans le navigateur du téléphone (`localStorage`). Elles ne sont pas envoyées à un serveur. Exportez régulièrement vos données avec le bouton ⇩. Effacer les données du navigateur peut les supprimer.

## Installation sur téléphone
Une PWA doit être publiée sur un hébergement HTTPS pour être installée facilement.
- Android : ouvrir l'adresse dans Chrome puis choisir « Installer l'application » ou « Ajouter à l'écran d'accueil ».
- iPhone : ouvrir l'adresse dans Safari, bouton Partager, puis « Sur l'écran d'accueil ».

## À savoir
Le conseiller IA n'est pas encore connecté à un modèle d'intelligence artificielle. L'espace est préparé pour cette prochaine étape. Les données agronomiques et règles de conseil seront ajoutées après collecte des informations de l'exploitation.
