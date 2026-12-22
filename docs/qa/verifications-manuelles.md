# Vérifications manuelles (S9)

Ce que les tests automatiques et Maestro ne couvrent pas. À faire sur un vrai
téléphone Android d'entrée de gamme **et** sur iOS, avec un build de développement
ou de prévisualisation. Cocher, dater, noter l'appareil.

## 1. Laissées ouvertes par la PR #14

### 1.1 Toucher un rappel quotidien

Préparation : compte de test connecté, notifications autorisées.

1. Réglages → Rappels : activer, heure = maintenant + 2 min.
2. **App fermée** (balayée du multitâche) : attendre le rappel, le toucher.
   - [ ] L'app s'ouvre sur l'**Accueil**.
3. **App en arrière-plan** (bouton accueil du téléphone) : reprogrammer + 2 min, toucher.
   - [ ] L'app revient sur l'**Accueil**, même si un autre écran était ouvert.
4. **App ouverte** sur un autre écran (Profil) : reprogrammer + 2 min, toucher la bannière.
   - [ ] L'app passe sur l'**Accueil**.
5. Relancer l'app normalement juste après.
   - [ ] Elle ne rouvre **pas** l'Accueil une 2ᵉ fois (la réponse a bien été effacée).
6. [ ] PostHog : un événement `reminder_opened` avec `route = /home` par toucher.

### 1.2 Toucher « ta série est en danger »

Préparation : série ≥ 1 jour, aucune leçon faite aujourd'hui, avant 20 h
(heure fixe du rappel de série, `STREAK_REMINDER_TIME`).

1. Ouvrir l'app une fois (le plan de rappels est recalculé), puis la fermer.
2. À 20 h, toucher le rappel de série.
   - [ ] L'app s'ouvre sur l'écran **Série**.
   - [ ] `reminder_opened` avec `route = /streak`.
3. [ ] Déconnecté, toucher un ancien rappel n'ouvre aucun écran protégé.

### 1.3 Démarrage sur un réseau mort

But : l'écran de démarrage ne reste pas bloqué quand le jeton doit être
rafraîchi et que le réseau ne répond pas (délai de 4 s, `STARTUP_SESSION_TIMEOUT_MS`).

Préparation : se connecter, puis laisser le jeton expirer (≥ 1 h sans ouvrir l'app).

1. Réseau qui **ne répond pas** (différent du mode avion) :
   - iOS : Network Link Conditioner, profil « 100% Loss ».
   - Android : Wi-Fi d'un partage de connexion dont le téléphone source n'a plus de data,
     ou émulateur avec `adb emu network delay` très élevé.
2. Lancer l'app à froid.
   - [ ] L'app s'ouvre en **≤ 5 s**, toujours connectée (Accueil, pas Bienvenue).
   - [ ] Les leçons téléchargées s'ouvrent.
3. Rétablir le réseau sans relancer.
   - [ ] La synchro repart toute seule (pastille « Tout est synchronisé »).
   - [ ] Pas de déconnexion intempestive.
4. Contre-test **mode avion** franc : même résultat (déjà couvert par `offline-lesson.yaml`
   pour la leçon, pas pour le démarrage à froid).

### 1.4 Pastille « En haoussa »

Bloquée tant qu'aucun module n'est écrit **seulement** en haoussa.

- [ ] Avec un module publié uniquement en `ha`, app en français : la pastille
  « 🗣️ En haoussa » apparaît sur la carte du module, et la leçon s'ouvre en haoussa
  avec le message de repli correct.

## 2. Certificat (complète `certificate.yaml`)

- [ ] Finir le dernier cours d'un module sur mobile : le certificat apparaît dans
  Profil → Certificats (une seule fois, même en rejouant ou hors ligne puis en ligne).
- [ ] Le lien `verify.karatou.academy/verify/<UID>` s'ouvre et affiche le certificat,
  sans `user_id` (correctif B4).
- [ ] Le PDF : lisible, QR qui ouvre le bon lien, nom et module corrects en FR / EN / HA.
- [ ] Partage WhatsApp réel : message + lien.
- [ ] Le même certificat est visible sur la web app.

## 3. Accessibilité (voir `audit-accessibilite.md`)

- [ ] TalkBack (Android) et VoiceOver (iOS) : onboarding, une leçon complète, certificats.
- [ ] Taille de police système au maximum : aucun texte coupé sur un écran 360 × 640.
- [ ] « Réduire les animations » activé : feedback de leçon et nœuds de parcours sans mouvement.

## 4. Notifications Android et mode Kids (audit du 2026-12-22)

- [ ] **Android 13 ou plus, installation neuve** : à la fin de la 1ʳᵉ leçon (ou dans
  Réglages → Rappels), la question système « Autoriser les notifications » s'affiche.
- [ ] **Icône** : un rappel reçu montre le « K » blanc dans la barre d'état, pas un carré
  (demande un nouveau build natif, pas une mise à jour OTA).
- [ ] **Mode Kids, série en cours, rien de fait aujourd'hui** : aucun rappel à 20 h ; le
  rappel quotidien sonne à l'heure choisie.
- [ ] **Contrôle parent** : 3 mauvaises réponses → pause de 30 s affichée ; fermer et
  rouvrir l'app ne l'efface pas ; à la fin, une bonne réponse passe.
- [ ] **Lien `karatou://settings/delete-account` en mode Kids** : la question s'affiche d'abord.
- [ ] **PostHog, mode Kids** : aucun événement après le redémarrage de l'app.
