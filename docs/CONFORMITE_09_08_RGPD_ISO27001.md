# Conformité — Loi 09-08 (Maroc), RGPD, ISO/IEC 27001

Ce document décrit **l’alignement technique et documentaire** du projet avec :

- la **loi 09-08** relative à la protection des personnes physiques à l’égard du traitement des données à caractère personnel (Maroc) ;
- le **RGPD** (Règlement UE 2016/679) lorsque le responsable du traitement est établi dans l’UE ou que le traitement cible des personnes dans l’UE ;
- les **bonnes pratiques** inspirées de la norme **ISO/IEC 27001** (système de management de la sécurité de l’information — SMSI).

> **Avertissement** : la conformité juridique complète dépend du contexte (pays de l’éditeur, clients, sous-traitants, transferts internationaux). **Faites valider** les politiques et contrats par un **conseil juridique** et, le cas échéant, un **DPD/DPO**.

---

## 1. Principes mis en œuvre dans l’application

| Principe | Mesure dans le projet |
|----------|------------------------|
| Licéité / base légale | Consentements explicites (inscription, commande, contact) ; traçabilité `privacy_consent_at` (compte). |
| Information | Pages **Politique de confidentialité** (`/privacy`) et **Mentions légales** (`/legal`). |
| Droits des personnes | Export JSON (accès / portabilité) ; suppression de compte avec anonymisation des commandes (effacement). |
| Minimisation | Champs de formulaire limités ; pas de stockage des numéros de carte (Stripe). |
| sécurité | HTTPS, en-têtes (Helmet), CORS, limitation de débit, hachage des mots de passe, JWT à durée limitée, MFA TOTP optionnelle, journalisation d’erreurs côté serveur. |
| Sous-traitance | Documentation des prestataires (hébergement, base de données, SMTP, Clerk, Stripe) dans la politique. |

---

## 2. Registre des traitements (synthèse type art. 30 RGPD / Loi 09-08)

Un registre détaillé est fourni dans **`REGISTRE_TRAITEMENTS.md`**.

---

## 3. ISO/IEC 27001 — contrôles techniques (aperçu)

La certification ISO 27001 est **organisationnelle** et **non** automatique via le code. Le fichier **`ISO27001_MESURES_TECHNIQUES.md`** liste les mesures **techniques** du dépôt alignées sur les thèmes de l’Annexe A (accès, cryptographie, opérations, communications, etc.).

---

## 4. Déploiement

1. Exécuter les migrations (y compris `privacy_consent_at`, `mfa_enabled`, `mfa_secret`, `mfa_temp_secret` sur `users`).
2. Compléter les **mentions légales** (raison sociale, siège, hébergeur, contact).
3. Configurer `CORS_ORIGIN`, `JWT_SECRET`, HTTPS, sauvegardes et procédures d’incident en production.
4. Signer les **DPA** avec les sous-traitants (Stripe, Clerk, hébergeur, etc.).

---

## 5. Références

- CNDP (Maroc) — [cndp.ma](https://www.cndp.ma/)  
- CNIL / RGPD — [cnil.fr](https://www.cnil.fr/)  
- ISO/IEC 27001 — [iso.org](https://www.iso.org/standard/27001)
