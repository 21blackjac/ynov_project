/**
 * Textes d’information (non juridiques — validation par un conseil requis pour la production).
 * Loi 09-08 (Maroc), RGPD (UE), alignement ISO/IEC 27001 (mesures de sécurité de l’information).
 */

export type LocaleKey = 'en' | 'fr';

export interface LegalSection {
  id: string;
  title: string;
  body: string[];
}

const privacyEn: LegalSection[] = [
  {
    id: 'scope',
    title: 'Purpose and scope',
    body: [
      'This notice describes how we collect, use, store and protect personal data when you use our website, account, orders, payments and contact form.',
      'Processing is designed to comply with Morocco’s Law 09-08 on personal data protection, the GDPR where applicable, and good practices aligned with ISO/IEC 27001 (information security management).',
    ],
  },
  {
    id: 'controller',
    title: 'Data controller',
    body: [
      'The data controller is the entity operating this site (update the company name, address and contact in deployment documentation / legal notice page).',
      'For questions, contact the address published on the Contact page or the Data Protection contact if one is designated.',
    ],
  },
  {
    id: 'data',
    title: 'Categories of data',
    body: [
      'Identity and account: name, email, password hash, optional OAuth provider identifier (e.g. Clerk), session tokens with expiry.',
      'Orders: delivery details, order lines, amounts, payment status (card data is processed by our payment provider — Stripe — not stored on our servers).',
      'Contact form: name, email, message content.',
      'Technical: IP address, logs and security events as needed for fraud prevention and service stability.',
    ],
  },
  {
    id: 'purposes',
    title: 'Purposes and legal bases',
    body: [
      'Account and authentication: performance of a contract and legitimate interest in securing access.',
      'Order and payment: performance of a contract; legal obligation for invoicing and accounting where applicable.',
      'Contact requests: consent or legitimate interest in responding to requests.',
      'Security: legitimate interest and legal obligation in protecting systems and data.',
      'Marketing: only if you have explicitly opted in (no default marketing).',
    ],
  },
  {
    id: 'retention',
    title: 'Retention',
    body: [
      'Account data: for the life of the account, then deleted or anonymized in line with your rights.',
      'Order data: kept for the period required by commercial and tax law, then anonymized or deleted where possible.',
      'Contact messages: limited duration (e.g. 24–36 months) unless a longer retention is justified.',
      'Logs: short retention (e.g. 30–90 days) unless required for security investigations.',
    ],
  },
  {
    id: 'rights',
    title: 'Your rights',
    body: [
      'You may request access, rectification, erasure, restriction, portability and objection where applicable (Law 09-08 / GDPR).',
      'Use the “Download my data” export in your profile (JSON copy) and “Delete account” for erasure of non-admin accounts.',
      'You may lodge a complaint with a supervisory authority (e.g. CNDP in Morocco, or your EU GDPR authority if applicable).',
    ],
  },
  {
    id: 'processors',
    title: 'Sub-processors',
    body: [
      'Hosting and infrastructure, database, email (SMTP), optional identity provider (Clerk), payment provider (Stripe).',
      'Each provider processes data under its terms and, where required, a Data Processing Agreement (DPA).',
    ],
  },
  {
    id: 'transfers',
    title: 'International transfers',
    body: [
      'Some providers may process data outside your country (e.g. EU, US). We rely on appropriate safeguards (e.g. Standard Contractual Clauses, adequacy decisions) where applicable.',
    ],
  },
  {
    id: 'security',
    title: 'Security measures (ISO 27001 alignment)',
    body: [
      'HTTPS, security headers, rate limiting, password hashing, least-privilege admin access, JWT session expiry, minimal data collection, separation of duties.',
      'Organizational procedures (access reviews, incident response, backups) should be documented by the operator in production.',
    ],
  },
  {
    id: 'cookies',
    title: 'Cookies',
    body: [
      'We use essential cookies and similar technologies required for the site to function (session, security, cart, language).',
      'Optional analytics or marketing cookies are only used after explicit consent.',
    ],
  },
];

const privacyFr: LegalSection[] = [
  {
    id: 'scope',
    title: 'Objet et champ d’application',
    body: [
      'La présente politique décrit comment nous collectons, utilisons, stockons et protégeons les données personnelles lorsque vous utilisez le site, votre compte, les commandes, le paiement et le formulaire de contact.',
      'Le traitement est conçu pour respecter la loi 09-08 relative à la protection des personnes physiques à l’égard du traitement des données à caractère personnel (Maroc), le RGPD lorsqu’il s’applique, et les bonnes pratiques alignées sur la norme ISO/IEC 27001 (sécurité de l’information).',
    ],
  },
  {
    id: 'controller',
    title: 'Responsable du traitement',
    body: [
      'Le responsable du traitement est l’entité exploitant ce site (à compléter : raison sociale, adresse, contact — voir mentions légales).',
      'Pour toute question : coordonnées du formulaire Contact ou, le cas échéant, délégué à la protection des données (DPD/DPO).',
    ],
  },
  {
    id: 'data',
    title: 'Catégories de données',
    body: [
      'Compte : nom, e-mail, empreinte du mot de passe, identifiant fournisseur OAuth éventuel (ex. Clerk), jetons de session à durée limitée.',
      'Commandes : coordonnées de livraison, lignes de commande, montants, statut de paiement (les données de carte sont traitées par Stripe, pas stockées sur nos serveurs).',
      'Contact : nom, e-mail, contenu du message.',
      'Technique : adresse IP, journaux et événements de sécurité pour la lutte contre la fraude et la stabilité du service.',
    ],
  },
  {
    id: 'purposes',
    title: 'Finalités et bases légales',
    body: [
      'Compte et authentification : exécution du contrat et intérêt légitime (sécurité des accès).',
      'Commande et paiement : exécution du contrat ; obligation légale (facturation, comptabilité) le cas échéant.',
      'Demandes de contact : consentement ou intérêt légitime pour répondre.',
      'Sécurité : intérêt légitime et obligation légale (protection des systèmes).',
      'Prospection : uniquement en cas d’opt-in explicite (pas de marketing par défaut).',
    ],
  },
  {
    id: 'retention',
    title: 'Durée de conservation',
    body: [
      'Données de compte : durée de vie du compte et, ensuite, suppression ou anonymisation conformément à vos droits.',
      'Données de commande : durée imposée par la loi commerciale et fiscale, puis anonymisation lorsque possible.',
      'Messages de contact : durée limitée (ex. 24–36 mois) sauf justification d’une conservation plus longue.',
      'Journaux : conservation courte (ex. 30–90 jours) sauf enquête de sécurité.',
    ],
  },
  {
    id: 'rights',
    title: 'Vos droits',
    body: [
      'Accès, rectification, effacement, limitation, portabilité, opposition dans les conditions prévues par la loi 09-08 et le RGPD.',
      'Le profil « Télécharger mes données » (export JSON) et « Supprimer le compte » permettent l’effacement pour les comptes non administrateurs.',
      'Réclamation auprès de l’autorité nationale (ex. CNDP au Maroc) ou de l’autorité de protection des données compétente (UE).',
    ],
  },
  {
    id: 'processors',
    title: 'Sous-traitants',
    body: [
      'Hébergement, base de données, envoi d’e-mails (SMTP), fournisseur d’identité optionnel (Clerk), prestataire de paiement (Stripe).',
      'Chaque sous-traitant traite les données selon ses conditions et, le cas échéant, un contrat de sous-traitance (DPA).',
    ],
  },
  {
    id: 'transfers',
    title: 'Transferts hors pays',
    body: [
      'Certains prestataires peuvent traiter des données hors de votre pays (ex. UE, États-Unis). Nous nous appuyons sur des garanties appropriées (clauses types, décisions d’adéquation, etc.).',
    ],
  },
  {
    id: 'security',
    title: 'Mesures de sécurité (alignement ISO 27001)',
    body: [
      'HTTPS, en-têtes de sécurité, limitation de débit, hachage des mots de passe, accès admin restreint, expiration des sessions JWT, minimisation des données.',
      'En production, l’exploitant doit documenter la gestion des accès, la réponse aux incidents et les sauvegardes.',
    ],
  },
  {
    id: 'cookies',
    title: 'Cookies',
    body: [
      'Cookies et technologies essentiels au fonctionnement du site (session, sécurité, panier, langue).',
      'Cookies analytiques ou marketing uniquement après consentement explicite.',
    ],
  },
];

export const privacySections: Record<LocaleKey, LegalSection[]> = {
  en: privacyEn,
  fr: privacyFr,
};

const legalEn: LegalSection[] = [
  {
    id: 'publisher',
    title: 'Publisher',
    body: [
      'Company name: Ytech space',
      'Legal form: SAS',
      'Registered office: Casablanca, Morocco',
      'Contact email: yechsolution@gmail.com',
      'Publication director: Mustapha Chaiq',
    ],
  },
  {
    id: 'hosting',
    title: 'Hosting',
    body: [
      'The website is hosted by Oracle Cloud Infrastructure, based in Casablanca, Morocco.',
      'For hosting support, contact yechsolution@gmail.com. Security and availability measures are implemented to protect the service and personal data in accordance with applicable regulations.',
    ],
  },
  {
    id: 'ip',
    title: 'Intellectual property',
    body: [
      'Content, trademarks and media on this site are protected. Reproduction without authorization is prohibited.',
    ],
  },
];

const legalFr: LegalSection[] = [
  {
    id: 'publisher',
    title: 'Éditeur du site',
    body: [
      'Raison sociale : Ytech space',
      'Forme juridique : SAS',
      'Siège social : Casablanca, Maroc',
      'Contact : yechsolution@gmail.com',
      'Directeur de publication : Mustapha Chaiq',
    ],
  },
  {
    id: 'hosting',
    title: 'Hébergement',
    body: [
      'Le site est hébergé par Oracle Cloud Infrastructure, basé à Casablanca, Maroc.',
      'Pour toute assistance liée à l’hébergement, contactez yechsolution@gmail.com. Des mesures de sécurité et de disponibilité sont mises en place afin de protéger le service et les données personnelles conformément à la réglementation applicable.',
    ],
  },
  {
    id: 'ip',
    title: 'Propriété intellectuelle',
    body: [
      'Les contenus, marques et médias sont protégés. Toute reproduction non autorisée est interdite.',
    ],
  },
];

export const legalNoticeSections: Record<LocaleKey, LegalSection[]> = {
  en: legalEn,
  fr: legalFr,
};
