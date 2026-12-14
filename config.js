/* Dans la Lucarne : réglages de l'application.
   1. apiUrl : l'adresse de l'application Web du script Google (elle se termine par /exec).
   2. firebase & vapidKey (V5.0) : identifiants PUBLICS Firebase Web Push pour les notifications.
      Laisser vide tant que Firebase n'est pas configuré : l'application marche normalement sans notifications.
   V2+ : AUCUN code administrateur ni clé privée ici (ce fichier est public sur GitHub). */
window.PFT_CONFIG = {
  apiUrl: "https://script.google.com/macros/s/AKfycbwyCQ0F-vurw246cuPaXrNvzP4nIXbaTgiDy6NseaSz5LS8NDbeCrGcYpbAxJ0-fjrPbQ/exec",
  firebase: {
    apiKey: "AIzaSyCzAHbsla287rTjG_uC602VFCH6vUB2_9E",
    authDomain: "dans-la-lucarne.firebaseapp.com",
    projectId: "dans-la-lucarne",
    storageBucket: "dans-la-lucarne.firebasestorage.app",
    messagingSenderId: "398003694161",
    appId: "1:398003694161:web:a67e2f51cab09eff0f6670"
  },
  vapidKey: "BC0OSNprKfOrhqTWba8ue-MYN3xNdwpd1tkpWKKU9c6nn6L2ZCnUqB0cNrTaymbVGBnObMzd9aJD_IaFh1MvxwM"
};
