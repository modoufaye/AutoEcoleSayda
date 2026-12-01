import { useClasses } from '../classes'

/* Un bouton par classe : un clic coche tous ses élèves (parmi ceux proposés dans cet écran).
   proposes : ids des élèves que l'écran peut cocher (ex. admis au code pour une conduite) ;
   formation : '' (toutes), PERMIS ou PERFECTIONNEMENT — seulement les classes de cette formation ;
   onCocher(ids) : ids à ajouter aux cochés. Rien ne s'affiche s'il n'y a aucune classe. */
export default function BoutonsClasses({ proposes, onCocher, petit = false, formation = '' }) {
  const toutes = useClasses()
  const ok = proposes ? new Set(proposes.map(Number)) : null
  // Classe de perfectionnement sans élève proposé ici (code, séries, examens) : pas de bouton inutile
  const classes = toutes.filter(c => c.nombre > 0
    && (!formation || (c.typeFormation || 'PERMIS') === formation)
    && (c.typeFormation !== 'PERFECTIONNEMENT' || !ok || c.eleveIds.some(id => ok.has(id))))
  if (!classes.length) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 me-1"><i className="bi bi-collection me-1" />Classes</span>
      {classes.map(c => {
        const ids = ok ? c.eleveIds.filter(id => ok.has(id)) : c.eleveIds
        return (
          <button key={c.id} type="button" disabled={!ids.length} onClick={() => onCocher(ids)}
            title={ids.length ? `Cocher les ${ids.length} élève(s) de « ${c.nom} »` : 'Aucun élève de cette classe ici'}
            className={`filtre filtre-bouton ${petit ? '' : ''}`}
            style={{ minHeight: 30, fontSize: '.78rem', opacity: ids.length ? 1 : .45, background: '#f5f3ff', borderColor: '#c4b5fd', color: '#6d28d9' }}>
            <i className="bi bi-plus-circle" />{c.nom} · {ids.length}
          </button>
        )
      })}
    </div>
  )
}
