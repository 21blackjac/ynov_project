exports.seed = async function (knex) {
  await knex('order_items').del();
  await knex('orders').del();
  await knex('products').del();

  await knex('products').insert([
    {
      name: 'Pack Site Vitrine',
      description:
        "Création d'un site vitrine professionnel de 1 à 5 pages, responsive, optimisé SEO de base et facile à mettre à jour. Idéal pour présenter votre activité.",
      price: 599,
      image_url: 'https://images.unsplash.com/photo-1467232004584-a241de8bcf5d?w=400',
      stock: 9999
    },
    {
      name: 'Pack E-commerce',
      description:
        'Boutique en ligne complète avec gestion des produits, panier, commandes et intégration de paiement. Solution clé en main pour vendre sur le web.',
      price: 1499,
      image_url: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=400',
      stock: 9999
    },
    {
      name: 'Pack Application Sur Mesure',
      description:
        "Accompagnement et développement d'une application web sur mesure, adaptée à vos besoins métiers spécifiques. De la conception à la mise en production.",
      price: 2499,
      image_url: 'https://images.unsplash.com/photo-1523475472560-d2df97ec485c?w=400',
      stock: 9999
    },
    {
      name: 'Pack Landing Page',
      description:
        "Page d'atterrissage optimisée pour vos campagnes (lead generation, lancement produit). Design percutant et formulaire de capture intégré.",
      price: 399,
      image_url: 'https://images.unsplash.com/photo-1521790945508-bf2a36314e85?w=400',
      stock: 9999
    },
    {
      name: 'Pack Refonte Site',
      description:
        'Modernisation de votre site existant : nouveau design, responsive, performances et SEO améliorés. Migration des contenus incluse.',
      price: 899,
      image_url: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=400',
      stock: 9999
    },
    {
      name: 'Pack Blog / CMS',
      description:
        "Site avec blog ou système de gestion de contenu (CMS). Publication d'articles, catégories, médias. Idéal pour votre présence éditoriale.",
      price: 749,
      image_url: 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?w=400',
      stock: 9999
    },
    {
      name: 'Pack Portfolio Créatif',
      description:
        'Site portfolio élégant pour artistes, photographes ou créatifs. Galeries, animations et mise en valeur de vos réalisations.',
      price: 549,
      image_url: 'https://images.unsplash.com/photo-1558655146-9f40138edfeb?w=400',
      stock: 9999
    },
    {
      name: 'Pack Site + Maintenance 1 an',
      description:
        'Site vitrine ou landing page + maintenance technique et mises à jour pendant 12 mois. Support prioritaire et sauvegardes inclus.',
      price: 999,
      image_url: 'https://images.unsplash.com/photo-1551434678-e076c223a692?w=400',
      stock: 9999
    },
    {
      name: 'Pack Formation WordPress',
      description:
        'Formation personnalisée à la gestion de votre site WordPress : contenu, médias, plugins et bonnes pratiques. Session en visio ou sur site.',
      price: 299,
      image_url: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400',
      stock: 9999
    },
    {
      name: 'Pack Audit & SEO',
      description:
        "Audit technique et SEO de votre site : performances, accessibilité, mots-clés. Rapport détaillé et plan d'action pour améliorer votre visibilité.",
      price: 449,
      image_url: 'https://images.unsplash.com/photo-1432888498266-38ffec3eaf0a?w=400',
      stock: 9999
    },
    {
      name: 'Pack Intégration API',
      description:
        "Connexion de votre site ou application à des services tiers (paiement, CRM, stock). Développement et documentation d'API sur mesure.",
      price: 699,
      image_url: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=400',
      stock: 9999
    },
    {
      name: 'Pack PWA & App mobile web',
      description:
        "Progressive Web App installable sur mobile et desktop. Expérience app-like, mode hors-ligne et notifications push. Une base, tous les écrans.",
      price: 1199,
      image_url: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?w=400',
      stock: 9999
    }
  ]);
};
