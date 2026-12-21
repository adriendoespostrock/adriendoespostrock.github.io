# Compagnon

Carnet familial privé : https://adriendoespostrock.github.io/suivi-chien/

## Installation actuelle
- Projet Supabase dédié "Compagnon" ; URL et clé publique uniquement dans config.js.
- Tables dog_med_members, dog_med_doses (RLS), dog_med_invites (aucun accès côté client), fonction privée de vérification des membres, journal de rappels privé.
- `schema.sql` décrit le schéma initial déjà appliqué. Ne pas le réexécuter sur la base de production.
- `backend/compagnon-activate/index.ts` est le code de l'Edge Function déployée dans Supabase : activation avec jeton personnel à usage unique, puis création du compte Auth et du membre autorisé. Les jetons ne figurent jamais dans GitHub.
- Les deux utilisateurs reçoivent chacun un lien d'activation privé et choisissent leur mot de passe. Ils se connectent depuis la page principale. La page n'a pas de lien dans le menu et indique noindex ; sa sécurité repose sur Auth + RLS, pas sur son adresse discrète.

## Rappels
Le rappel quotidien est actuellement géré par une tâche ChatGPT de l'administrateur, connectée à Supabase et Gmail. Elle vérifie les échéances chaque matin (heure de Paris), adresse au plus un e-mail par personne par jour si nécessaire et journalise les envois confirmés. Elle ne modifie pas les prises.

Les fichiers `reminders.sql` et `rappels.gs` constituent une alternative indépendante avec Google Apps Script, **non installée**. Ne pas activer les deux mécanismes à la fois, sinon des rappels en double pourraient être envoyés.

## Exploitation
- Consignez les dernières prises connues pour initialiser les échéances (Drontal : 3 mois, Simparica : 1 mois, mois calendaires avec ajustement en fin de mois).
- L'application est accessible sur téléphone et peut être ajoutée à l'écran d'accueil. Internet est nécessaire. Le carnet actualise les données toutes les 30 secondes quand il est visible.
- Si une date a été mal saisie, retirer son entrée puis consigner la bonne date.
- Les rappels reflètent uniquement les données consignées dans le carnet, pas une preuve de l'administration réelle ; vérifiez ensemble en cas de doute.
- Si le projet Supabase gratuit est suspendu ou si l'automatisation/les connecteurs échouent, les e-mails peuvent ne pas être envoyés. Conserver une solution de suivi complémentaire.
- Ne jamais publier les mots de passe, les adresses privées, les jetons d'invitation ou les clés secrètes/service_role dans le dépôt public.

## Tests
Activation d'un compte de test, connexion Auth, accès au carnet, ajout/lecture/retrait d'une prise, refus de lecture anonyme, refus de réutilisation d'un lien d'invitation : validés sur le projet ; données de test retirées.
