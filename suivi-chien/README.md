# Compagnon — Carnet de soins privé

Page : https://adriendoespostrock.github.io/suivi-chien/

Aucun lien dans la navigation du site. La page est déclarée noindex et les données sont protégées par Supabase Auth et des politiques RLS. Le code GitHub est public : ne jamais y mettre les mots de passe, les adresses privées, les jetons de rappels ni les clés secrètes.

## 1. Créer le projet Supabase

- Dans https://supabase.com/dashboard, créer un nouveau projet **Free**, par exemple `compagnon` (région européenne). Conserver le mot de passe de la base dans un gestionnaire de mots de passe.
- Petite application : le forfait gratuit permet 2 projets actifs et a des limites d'inactivité et de stockage.
- Dans SQL Editor, exécuter intégralement `schema.sql`.
- Dans Authentication > Users, créer les deux utilisateurs directement depuis le tableau de bord (Add user > Create user, confirmer l'e-mail). Choisir un mot de passe fort différent pour chacun et le communiquer de manière privée. Ne pas utiliser le bouton d'inscription publique.
- Dans Authentication > Providers / Sign-in, désactiver les inscriptions de nouveaux utilisateurs ; les comptes créés par l'administrateur restent utilisables.
- À la fin de `schema.sql`, les deux requêtes d'exemple montrent comment ajouter les utilisateurs autorisés à `dog_med_members` : remplacer les adresses et les prénoms par les vôtres, puis exécuter ces requêtes séparément. N'ajouter que les deux utilisateurs souhaités. Vérifier :

  ```sql
  select m.display_name,u.email from public.dog_med_members m join auth.users u on u.id=m.user_id;
  ```
- Dans Project Settings / API ou Connect, copier l'URL du projet et la clé **Publishable** (`sb_publishable_...`, ou la clé anon legacy). Elles sont publiques et doivent être renseignées dans `config.js` dans le même dossier que la page. Ne jamais utiliser la clé secret/service_role.
- Vérifier que les deux comptes peuvent se connecter, que les entrées sont partagées et qu'un compte non autorisé ne voit pas le carnet.

## 2. Rappels par e-mail avec Google Apps Script

Les rappels sont envoyés depuis le compte Google qui installe le script (pas besoin d'abonnement à un fournisseur d'e-mails). Le script vérifie les dates dans Supabase, sans disposer d'une clé d'administration et sans droit de modifier l'historique.

1. Dans SQL Editor Supabase, exécuter `reminders.sql`. Copier le jeton `reminder_token` affiché dans le résultat et conserver ce jeton en privé. La dernière requête du fichier peut être rejouée pour renouveler le jeton, mais invalidera l'ancien.
2. Sur https://script.google.com/ créer un nouveau projet privé nommé **Compagnon – Rappels**.
3. Copier tout le fichier `rappels.gs` dans Code.gs et enregistrer.
4. Dans Paramètres du projet > Propriétés du script, ajouter :
   - `SUPABASE_URL` : URL du projet
   - `SUPABASE_PUBLIC_KEY` : clé publishable/anon
   - `REMINDER_TOKEN` : jeton de l'étape 1 (secret)
   - `RECIPIENTS` : vos deux adresses e-mail séparées par une virgule.
5. Dans l'éditeur, choisir `testerConnexion` et cliquer Exécuter. Autoriser les accès nécessaires à votre propre script. Vérifier le journal.
6. Choisir `testerEmail` et exécuter pour vérifier que vous recevez tous les deux le test. Contrôler les spams.
7. Choisir `installerRappel` et exécuter une seule fois. Le script crée un déclencheur quotidien entre 9 h et 10 h, heure de Paris. Les rappels non nécessaires ne sont pas envoyés. Jusqu'à un e-mail par personne par jour, contenant toutes les échéances dues. Une date de prise inconnue est explicitement signalée. Une fois la prise consignée, le rappel cesse à la prochaine vérification.

Les dates sont calculées en mois calendaires avec ajustement au dernier jour du mois, selon les fréquences fournies (Drontal 3 mois, Simparica 1 mois). Il s'agit d'une consignation, pas d'une recommandation de traitement ou de dosage.

## Exploitation

- Enregistrer les dernières prises connues dans l'application pour initialiser les échéances.
- Depuis le téléphone, ouvrir le lien et utiliser « Ajouter à l'écran d'accueil » si souhaité.
- Le carnet actualise les données toutes les 30 secondes quand il est ouvert, et lors du retour au premier plan. Une connexion Internet est requise.
- Pour corriger une date, retirer l'entrée erronée puis ajouter la bonne date. L'historique est partagé.
- Au moindre doute sur une prise, se concerter ; un rappel ne prouve pas qu'un médicament n'a pas été donné.
- Si Supabase suspend son projet gratuit ou si le déclencheur Google échoue, les e-mails peuvent ne pas être envoyés. Les erreurs sont visibles dans l'historique des exécutions du projet Apps Script ; ne pas dépendre exclusivement des rappels.
