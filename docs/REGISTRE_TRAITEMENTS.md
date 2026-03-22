# Registre des activités de traitement (synthèse)

Document type **article 30 RGPD** / **loi 09-08** — à compléter par le responsable du traitement.

| ID | Traitement | Finalité | Base légale | Catégories de données | Destinataires / sous-traitants | Durée | Mesures de sécurité |
|----|--------------|----------|-------------|------------------------|--------------------------------|-------|---------------------|
| T1 | Compte utilisateur | Création de session, profil | Exécution du contrat / consentement | Identité, email, mot de passe (hash), OAuth id | Hébergeur, BDD, Clerk (si OAuth) | Durée de vie du compte | Hachage, HTTPS, JWT, sessions |
| T2 | Commande & paiement | Vente, livraison, facturation | Contrat / obligation légale | Nom, adresse, email, lignes de commande, montants | Stripe (paiement), SMTP (email) | Durée légale comptable puis anonymisation | Stripe PCI, pas de PAN en base |
| T3 | Formulaire contact | Réponse aux demandes | Consentement | Nom, email, message | Hébergeur, BDD, SMTP | Durée limitée (ex. 24–36 mois) | Validation, anti-abus |
| T4 | Journalisation / sécurité | Intégrité, détection d’incidents | Intérêt légitime / obligation | IP, logs techniques | Hébergeur | Durée courte (ex. 30–90 j) | Accès restreint, rotation |

**Transferts hors pays** : décrire les fournisseurs (UE, US, etc.) et les garanties (SCC, adéquation).

**Délégué à la protection des données (DPD)** : [à compléter ou N/A].

**Dernière mise à jour** : 2026-03-16.
