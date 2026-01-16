# Configuration du Frontend

## 1. Créer le fichier `.env`

À la racine du dossier `chatbot`, créez un fichier `.env` avec le contenu suivant :

```
VITE_API_URL=http://localhost:8080
```

**Important :** 
- Le fichier doit s'appeler exactement `.env` (avec le point au début)
- Il doit être à la racine du dossier `chatbot`
- Après avoir créé le fichier, **redémarrez le serveur de développement** (arrêtez avec Ctrl+C et relancez `npm run dev`)

## 2. Vérifier que le backend est démarré

Assurez-vous que votre backend Spring Boot est bien démarré et accessible sur `http://localhost:8080`.

## 3. Authentification

**Important :** L'application ne garde plus la session entre les rechargements de page pour des raisons de sécurité. Vous devrez vous connecter à chaque fois que vous ouvrez l'application.

Si vous voulez nettoyer le localStorage manuellement :

1. Ouvrez la console du navigateur (F12)
2. Allez dans l'onglet "Application" (ou "Stockage" selon le navigateur)
3. Trouvez "Local Storage" → votre URL
4. Supprimez la clé `currentUserId` si elle existe
5. Rechargez la page

## 4. Tester

1. Démarrez le backend Spring Boot
2. Démarrez le frontend avec `npm run dev`
3. Ouvrez `http://localhost:5173` (ou le port affiché)
4. Créez un utilisateur via le formulaire de connexion
5. Vous devriez être redirigé vers la page de chat
