export function ServicesPage() {
  return (
    <div className="services-layout">
      <section className="services-hero">
        <div>
          <p className="section-kicker">Studio web & e‑commerce</p>
          <h1 className="services-title">Nos services</h1>
          <p className="services-subtitle">
            Nous accompagnons les entreprises dans la création et l’évolution de leurs projets web :
            de la première idée au déploiement, avec un suivi continu.
          </p>
          <div className="services-badges">
            <span className="pill-badge">Sites vitrines modernes</span>
            <span className="pill-badge">Boutiques en ligne</span>
            <span className="pill-badge">Développement sur mesure</span>
          </div>
        </div>
        <div className="services-highlight">
          <p className="services-highlight-title">Prêt à lancer votre projet ?</p>
          <p className="services-highlight-body">
            Parlez‑nous de votre activité, nous vous aidons à choisir la solution la plus adaptée
            à vos objectifs business.
          </p>
          <ul className="services-highlight-list">
            <li>Conseil sur l’architecture technique</li>
            <li>Accompagnement UX/UI et identité visuelle</li>
            <li>Intégration à vos outils métiers (CRM, ERP, etc.)</li>
          </ul>
        </div>
      </section>

      <section className="services-grid">
        <article className="service-card">
          <div className="service-icon">🌐</div>
          <h2 className="service-title">Sites vitrines & corporate</h2>
          <p className="service-body">
            Création de sites vitrines modernes, responsives et optimisés pour le référencement
            afin de présenter clairement votre activité, vos services et vos valeurs.
          </p>
          <ul className="service-list">
            <li>Design responsive pour mobile & desktop</li>
            <li>Optimisation SEO de base</li>
            <li>Pages « À propos », services, blog, contact</li>
          </ul>
        </article>

        <article className="service-card">
          <div className="service-icon">🛒</div>
          <h2 className="service-title">E‑commerce & réservation</h2>
          <p className="service-body">
            Boutiques en ligne performantes avec gestion de catalogue, tunnel de commande fluide
            et intégration de paiement sécurisée.
          </p>
          <ul className="service-list">
            <li>Catalogue produits, variantes et stock</li>
            <li>Panier optimisé et tunnel de paiement</li>
            <li>Notifications e‑mail et facturation</li>
          </ul>
        </article>

        <article className="service-card">
          <div className="service-icon">⚙️</div>
          <h2 className="service-title">Développement sur mesure</h2>
          <p className="service-body">
            Applications web spécifiques, tableaux de bord, automatisation de tâches et intégration
            avancée avec vos systèmes existants.
          </p>
          <ul className="service-list">
            <li>Applications métiers sur mesure</li>
            <li>Tableaux de bord & reporting</li>
            <li>APIs et intégration à vos outils internes</li>
          </ul>
        </article>
      </section>
    </div>
  );
}

