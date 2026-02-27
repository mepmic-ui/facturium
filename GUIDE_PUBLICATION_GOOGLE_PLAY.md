# FACTURIUM - Guide de Publication Google Play Store

## Prérequis

### 1. Compte Google Play Developer
- **URL**: [play.google.com/console](https://play.google.com/console/signup)
- **Coût**: 25$ (paiement unique)
- **Délai**: Validation du compte sous 48h

### 2. Compte Expo (gratuit)
- **URL**: [expo.dev/signup](https://expo.dev/signup)
- Créez un compte et notez votre identifiant

### 3. Outils à installer sur votre PC
```bash
# Node.js (v18+)
# https://nodejs.org/

# EAS CLI (Expo Application Services)
npm install -g eas-cli

# Git
# https://git-scm.com/
```

---

## Étape 1 : Récupérer le code

### Option A : Depuis Emergent (recommandé)
1. Cliquez sur l'icône **"Save"** dans Emergent pour sauvegarder sur GitHub
2. Clonez le repo sur votre machine :
```bash
git clone https://github.com/VOTRE_USERNAME/facturium-app.git
cd facturium-app/frontend
```

### Option B : Téléchargement direct
1. Téléchargez le code depuis Emergent
2. Extrayez et ouvrez un terminal dans le dossier `frontend/`

---

## Étape 2 : Configuration Expo

```bash
# Se connecter à Expo
eas login

# Configurer le projet (première fois)
eas init

# Vérifier la configuration
eas config
```

> **Important**: Quand EAS vous demande un `projectId`, acceptez la suggestion automatique.

---

## Étape 3 : Build de production (AAB)

### Build pour Google Play (fichier .aab)
```bash
# Build de production Android (app bundle)
eas build --platform android --profile production
```

Ce processus prend **10-20 minutes**. EAS Build compile l'application dans le cloud.

### Build APK pour test (optionnel)
```bash
# APK pour tester sur un appareil
eas build --platform android --profile preview
```

À la fin du build, vous recevrez un lien pour télécharger le fichier `.aab` (ou `.apk`).

---

## Étape 4 : Créer la fiche Google Play

### 4.1 Créer l'application
1. Rendez-vous sur [Google Play Console](https://play.google.com/console)
2. Cliquez **"Créer une application"**
3. Remplissez :
   - **Nom**: `FACTURIUM`
   - **Langue par défaut**: `Français`
   - **Application ou jeu**: `Application`
   - **Gratuit ou payant**: `Gratuit` (ou Payant)

### 4.2 Informations sur le Store

#### Description courte (80 caractères max)
```
Facturation française : devis, factures PDF Factur-X, export FEC.
```

#### Description longue (4000 caractères max)
```
FACTURIUM est votre solution complète de facturation française.

FONCTIONNALITÉS PRINCIPALES :
• Gestion des clients (B2B et B2C)
• Catalogue d'articles et services
• Création de devis professionnels
• Génération de factures conformes
• PDF Factur-X (norme européenne)
• Suivi des paiements
• Export comptable FEC et CSV
• e-Reporting PPF (simulation)
• Tableau de bord avec statistiques

CONFORME À LA LÉGISLATION FRANÇAISE :
• Format Factur-X
• Export FEC (Fichier des Écritures Comptables)
• Numérotation séquentielle des factures
• Mentions légales obligatoires

SIMPLE ET PROFESSIONNEL :
• Interface intuitive en français
• Workflow devis → facture en un clic
• Calcul automatique TVA
• Suivi temps réel de votre activité
```

#### Images requises
Les assets sont déjà générés dans `frontend/assets/images/` :
- **Icône**: `icon.png` (1024x1024) ✅
- **Feature Graphic**: `feature-graphic.png` (1024x500) ✅
- **Captures d'écran**: Prenez 4-8 screenshots de l'application (minimum 2)
  - Recommandé : 1080x1920 pixels (portrait)
  - Dashboard, liste clients, détail facture, export, etc.

### 4.3 Catégorie et coordonnées
- **Catégorie**: `Professionnel` → `Finance`
- **Tags**: facturation, devis, facture, comptabilité, FEC
- **Email de contact**: votre email professionnel
- **Politique de confidentialité**: URL de votre politique de confidentialité

---

## Étape 5 : Upload et Publication

### 5.1 Upload automatique avec EAS Submit
```bash
# Soumettre automatiquement à Google Play
eas submit --platform android --profile production
```

> **Note**: Vous aurez besoin d'une **clé de compte de service Google** pour l'upload automatique.

### 5.2 Upload manuel (plus simple)
1. Dans Google Play Console → **Production** → **Créer une version**
2. Cliquez **"Uploader"** et sélectionnez le fichier `.aab` téléchargé à l'étape 3
3. Ajoutez les **notes de version** :
```
Version 2.0.0 - Lancement initial
• Gestion complète des devis et factures
• PDF Factur-X
• Export FEC et CSV
• Tableau de bord
```
4. Cliquez **"Vérifier la version"** puis **"Publier"**

---

## Étape 6 : Configuration de la clé de signature (optionnel)

### Google Play App Signing (recommandé)
Google Play gère la signature de votre application automatiquement avec EAS Build.
Aucune action supplémentaire n'est nécessaire si vous utilisez EAS Build.

### Keystore personnalisé (avancé)
```bash
# Générer un keystore (facultatif, EAS le fait automatiquement)
keytool -genkey -v -keystore facturium.keystore -alias facturium -keyalg RSA -keysize 2048 -validity 10000
```

---

## Checklist avant publication

- [ ] Compte Google Play Developer créé et vérifié
- [ ] Compte Expo créé
- [ ] EAS CLI installé et connecté
- [ ] Build .aab généré avec succès
- [ ] Fiche Store remplie (descriptions, screenshots)
- [ ] Feature graphic uploadée (1024x500)
- [ ] Icône de l'app uploadée (1024x1024)
- [ ] Catégorie et tags configurés
- [ ] Politique de confidentialité fournie
- [ ] Classification du contenu remplie
- [ ] Pays de distribution sélectionnés
- [ ] Prix configuré (gratuit/payant)

---

## FAQ

### Combien de temps pour être publié ?
- **Première soumission** : 3 à 7 jours de révision par Google
- **Mises à jour suivantes** : généralement 1-3 jours

### Combien ça coûte ?
- **Google Play Developer** : 25$ une fois
- **EAS Build** : gratuit (30 builds/mois) ou plans payants
- **Hébergement backend** : à prévoir séparément

### Comment mettre à jour l'application ?
```bash
# 1. Modifier le code
# 2. Incrémenter la version dans app.json
# 3. Rebuild
eas build --platform android --profile production
# 4. Resoumettre
eas submit --platform android
```

### Comment ajouter des captures d'écran ?
Prenez des screenshots depuis l'émulateur Android ou depuis l'aperçu web :
- Dimension recommandée : 1080x1920 (portrait)
- Minimum 2 captures, maximum 8
- Montrez les écrans principaux de l'application

---

## Structure des fichiers de configuration

```
frontend/
├── app.json           # Configuration Expo (métadonnées, permissions)
├── eas.json           # Configuration EAS Build & Submit
├── locales/
│   └── fr.json        # Traductions iOS en français
└── assets/
    └── images/
        ├── icon.png              # Icône app (1024x1024)
        ├── adaptive-icon.png     # Android adaptive icon (1024x1024)
        ├── splash-image.png      # Écran de chargement (1284x2778)
        ├── splash-icon.png       # Icône splash (288x288)
        ├── favicon.png           # Favicon web (48x48)
        └── feature-graphic.png   # Bannière Google Play (1024x500)
```

---

## Support

Pour toute question sur le processus de publication :
- [Documentation EAS Build](https://docs.expo.dev/build/introduction/)
- [Documentation EAS Submit](https://docs.expo.dev/submit/introduction/)
- [Google Play Console Help](https://support.google.com/googleplay/android-developer)
