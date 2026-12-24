# Dans la Lucarne — Application Wear OS (Google Pixel Watch 3)

Télécommande de bord de terrain autonome pour **Dans la Lucarne** :
- **Aucune 2e APK téléphone requise** : communique directement avec `server/Code.gs` (via Bluetooth du Pixel 7, Wi-Fi ou 4G).
- **Compo de départ** faite sur le Pixel 7 ; la montre prend le relais dès le coup d'envoi.
- **3 écrans** (glisser gauche / droite) :
  1. **Score & Chrono** : score géant, `+ BUT NOUS` (Buteur → Passeur / Sans passe / CSC, couronne rotative), `+ BUT EUX`, `🎙️ Vocal`.
  2. **Rotations rapides** : `🧤 Changer GB` (1 tap), `🔄 Remplacement` (Entrant → Sortant), `🎙️ « Changement… »`.
  3. **Contrôles du match** : `Coup d'envoi`, `Pause / Reprendre`, `Mi-temps / 2e MT`, `Annuler dernier but`, `Fin du match`, `Synchroniser` + compteur hors-ligne.
- **Synchro fluide (~2–8 s)** avec la PWA : toute modification tactique faite sur le Pixel 7 (ex. Paul `ATT → MIL`) apparaît automatiquement sur la montre.
- **Sécurité** : aucun `CODE_ACCES` n'est jamais compilé dans l'APK ni stocké sur GitHub. Tu le saisis une seule fois sur la montre (ou via `adb`).

## 1. Télécharger l'APK compilée dans le cloud
1. Ouvre l'onglet **Actions** du dépôt GitHub (`https://github.com/vigienson/dans-la-lucarne/actions`).
2. Clique sur la dernière exécution **Build Wear OS APK (Pixel Watch 3)**.
3. Télécharge l'artefact **`dans-la-lucarne-pixel-watch-3-apk`** et dézippe `app-debug.apk`.

## 2. Activer le débogage Wi-Fi sur ta Pixel Watch 3
1. Sur la montre : **Paramètres › Système › À propos › Versions**.
2. Tape **7 fois** sur **Numéro de build** pour activer les *Options pour les développeurs*.
3. Reviens dans **Paramètres › Options pour les développeurs** :
   - Active **Débogage ADB**.
   - Active **Débogage sans fil** (la montre et le Mac doivent être sur le même Wi-Fi).
4. Note l'**adresse IP:port** et le **code d'association** affichés dans *Associer un nouvel appareil*.

## 3. Installer l'APK en 1 minute depuis le Mac
Installe uniquement `adb` (`platform-tools`, ~15 Mo) puis lance :

```bash
adb pair <IP_MONTRE>:<PORT_ASSOC> <CODE_6_CHIFFRES>
adb connect <IP_MONTRE>:<PORT_CONNEXION>
adb install -r app-debug.apk
```

*(Optionnel : pour éviter de taper ton code admin sur la montre, tu peux le transmettre une seule fois au lancement :)*

```bash
adb shell am start -n fr.danslalucarne.wear/.MainActivity --es code "TON_CODE_ADMIN"
```

Pense ensuite à **désactiver le débogage sans fil** sur la montre pour préserver la batterie.
