# Alignement ISO/IEC 27001 — mesures techniques du dépôt

La norme **ISO/IEC 27001** impose un **SMSI** (politiques, organisation, audits). Ce fichier ne remplace pas une certification ; il liste **ce que le code et la config couvrent** par rapport aux thèmes usuels de l’Annexe A.

## A.5 — Politiques pour la sécurité de l’information

- Documentation : `docs/CONFORMITE_09_08_RGPD_ISO27001.md`, politique de confidentialité côté front.

## A.8 — Gestion des actifs

- Données personnelles identifiées (utilisateurs, commandes, contacts).

## A.9 — Contrôle d’accès

- Routes admin protégées (`requireAdmin`, JWT).
- `is_admin` côté serveur.
- Expiration JWT (`JWT_EXPIRES_IN`).
- MFA optionnelle TOTP (2e facteur) pour login utilisateur/admin.

## A.10 — Cryptographie

- Mots de passe : hachage (bcrypt).
- OTP temporel (TOTP, HMAC-SHA1) pour MFA.
- HTTPS en production (TLS — Nginx / Certbot dans le dépôt).
- Chiffrement optionnel en base (voir `docs/ENCRYPTION.md` si activé).

## A.12 — Sécurité des opérations

- Rate limiting (`express-rate-limit`) sur API et auth.
- Helmet (en-têtes HTTP).
- `express.json` limité.
- Health check `/health`.

## A.13 — Sécurité des communications

- CORS configuré.
- Pas de `x-powered-by`.

## A.16 — Gestion des incidents

- À définir en production (procédure, contact, conservation des logs).

## A.17 — Continuité

- Sauvegardes BDD : responsabilité de l’exploitant (non automatisées dans ce dépôt).

## A.18 — Conformité

- Politique de confidentialité, consentements, export / suppression RGPD.

---

**Prochaines étapes** pour un SMSI : inventaire complet des actifs, analyse des risques, revue des accès, DPIA si traitement à risque élevé, contrats avec sous-traitants.
