export function PrivacyPolicyPage({ agencyName }: { agencyName: string }) {
  return (
    <div className="max-w-3xl bg-white border border-slate-200 rounded-lg p-6 md:p-8 space-y-5 text-sm text-slate-700 leading-relaxed">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Politique de confidentialité & Conformité Loi 09-08
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Modèle de conformité CNDP (Maroc) — Responsable de traitement : {agencyName}
        </p>
      </div>

      <section className="space-y-1.5">
        <h2 className="text-base font-semibold text-slate-900">1. Finalité et nature des données collectées</h2>
        <p>
          Cette plateforme traite exclusivement des informations professionnelles publiques d’entreprises et de personnes morales situées au Maroc (raison sociale, adresse professionnelle, téléphone professionnel public, site web public, présence Google Business Profile), à des fins d’audit digital, de conseil SEO local et de prospection B2B ciblée.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-semibold text-slate-900">2. Traçabilité des sources</h2>
        <p>
          Chaque fiche entreprise enregistrée conserve obligatoirement son URL source publique (<code>public_source_url</code>) ainsi que la date de collecte (<code>collection_date</code>). Aucune coordonnée privée ni donnée sensible n’est collectée ni extrapolée.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-semibold text-slate-900">3. Droit d’opposition et liste de suppression (Loi 09-08)</h2>
        <p>
          Conformément à la Loi n° 09-08 relative à la protection des personnes physiques à l’égard du traitement des données à caractère personnel (CNDP), toute entreprise ou interlocuteur peut s’opposer à tout moment à la réception de communications. Toute demande ou clic sur « Ne plus contacter » inscrit immédiatement l’entité dans le registre de suppression (<code>suppression_list</code>) et l’exclut de toute future recherche ou exportation.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-semibold text-slate-900">4. Intégration Google Maps Platform</h2>
        <p>
          Les fonctionnalités cartographiques et de recherche d’établissements utilisent les APIs officielles Google Maps Platform (Maps JavaScript API & Places API). Leur utilisation est soumise aux{' '}
          <a
            href="https://maps.google.com/help/terms_maps/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-700 hover:underline"
          >
            Conditions d’utilisation supplémentaires de Google Maps
          </a>{' '}
          et aux{' '}
          <a
            href="https://policies.google.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-700 hover:underline"
          >
            Règles de confidentialité de Google
          </a>
          .
        </p>
      </section>
    </div>
  );
}
