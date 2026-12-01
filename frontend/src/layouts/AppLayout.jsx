import { useState, useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { ROLE_BASE, estAdmin } from '../utils'
import { useToastManager, ToastContainer } from '../components/Toast'
import { api } from '../api'
import { sonNouveauMessage } from '../son'
import { toast } from '../components/Toast'
import Dashboard from '../components/Dashboard'
import Eleves from '../components/Eleves'
import Moniteurs from '../components/Moniteurs'
import Vehicules from '../components/Vehicules'
import CoursConduite from '../components/CoursConduite'
import Examens from '../components/Examens'
import Paiements from '../components/Paiements'
import Cours from '../components/Cours'
import SeancesMoniteur from '../components/SeancesMoniteur'
import SeancesEleve from '../components/SeancesEleve'
import ElevePortail from '../components/ElevePortail'
import MonProfil from '../components/MonProfil'
import MesPaiements from '../components/MesPaiements'
import TravauxDiriges from '../components/TravauxDiriges'
import Parametres from '../components/Parametres'
import Journal from '../components/Journal'
import Mediatheque from '../components/Mediatheque'
import Annonces from '../components/Annonces'
import Messages from '../components/Messages'
import MessengerBulle from '../components/MessengerBulle'
import HoteConfirmation from '../components/Confirmation'
import { useEcole } from '../ecole'
import { compterSeancesAFaire } from '../seancesAFaire'
import Classes from '../components/Classes'
import Carburant from '../components/Carburant'

const ALL_SECTIONS = [
  { key: 'mon-espace',       label: 'Mon Espace',       icon: 'house-fill',            color: '#60a5fa', roles: ['ELEVE'] },
  { key: 'dashboard',        label: 'Tableau de bord',  icon: 'speedometer2',          color: '#818cf8', roles: ['SUPER_ADMIN', 'ADMIN', 'MONITEUR', 'SECRETAIRE'] },
  { key: 'eleves',           label: 'Élèves',           icon: 'people-fill',           color: '#38bdf8', roles: ['SUPER_ADMIN', 'ADMIN', 'MONITEUR', 'SECRETAIRE'] },
  // Perfectionnement (conduite seule) : liste à part, hors de « Élèves » (permis)
  { key: 'perfectionnement', label: 'Perfectionnement', icon: 'speedometer',           color: '#fcd34d', roles: ['SUPER_ADMIN', 'ADMIN', 'MONITEUR', 'SECRETAIRE'] },
  { key: 'classes',          label: 'Classes',          icon: 'collection-fill',       color: '#c4b5fd', roles: ['SUPER_ADMIN', 'ADMIN', 'MONITEUR', 'SECRETAIRE'] },
  { key: 'moniteurs',        label: 'Moniteurs',        icon: 'person-badge-fill',     color: '#a78bfa', roles: ['SUPER_ADMIN', 'ADMIN'] },
  { key: 'vehicules',        label: 'Véhicules',        icon: 'car-front-fill',        color: '#2dd4bf', roles: ['SUPER_ADMIN', 'ADMIN', 'MONITEUR', 'SECRETAIRE'] },
  { key: 'cours',            label: 'Cours Code',       icon: 'sign-turn-right-fill',  color: '#fbbf24', roles: ['SUPER_ADMIN', 'ADMIN', 'MONITEUR', 'ELEVE', 'SECRETAIRE'] },
  { key: 'lecons',           label: 'Cours Conduite',   icon: 'calendar2-check',       color: '#f472b6', roles: ['SUPER_ADMIN', 'ADMIN', 'MONITEUR', 'ELEVE', 'SECRETAIRE'] },
  // Carburant : dotations et pleins des moniteurs de conduite (masqué aux moniteurs de code seul)
  { key: 'carburant',        label: 'Carburant',        icon: 'fuel-pump-fill',        color: '#fb923c', roles: ['SUPER_ADMIN', 'ADMIN', 'SECRETAIRE', 'MONITEUR'] },
  { key: 'seances-moniteur', label: 'Séances de cours',  icon: 'camera-video-fill',     color: '#c084fc', roles: ['MONITEUR', 'SUPER_ADMIN', 'ADMIN', 'SECRETAIRE'] },
  { key: 'seances-eleve',    label: 'Mes Séances',      icon: 'play-circle-fill',      color: '#06b6d4', roles: ['ELEVE'] },
  { key: 'examens',          label: 'Examens',          icon: 'clipboard2-check-fill', color: '#fb923c', roles: ['SUPER_ADMIN', 'ADMIN', 'ELEVE', 'SECRETAIRE'] },
  { key: 'paiements',        label: 'Paiements',        icon: 'cash-stack',            color: '#4ade80', roles: ['SUPER_ADMIN', 'ADMIN', 'SECRETAIRE'] },
  { key: 'mes-paiements',   label: 'Mes Paiements',    icon: 'cash-stack',            color: '#4ade80', roles: ['ELEVE'] },
  { key: 'td-admin',        label: 'Travaux Dirigés',  icon: 'pencil-square',         color: '#f97316', roles: ['SUPER_ADMIN', 'ADMIN', 'SECRETAIRE'] },
  { key: 'td-moniteur',     label: 'Travaux Dirigés',  icon: 'pencil-square',         color: '#f97316', roles: ['MONITEUR'] },
  { key: 'td-eleve',        label: 'Travaux Dirigés',  icon: 'pencil-square',         color: '#f97316', roles: ['ELEVE'] },
  { key: 'mediatheque',      label: 'Médiathèque',      icon: 'collection-play-fill',  color: '#34d399', roles: ['SUPER_ADMIN', 'ADMIN', 'MONITEUR'] },
  // Messages groupés de l'auto-école, sous la médiathèque (les messages privés sont dans la fiche élève)
  { key: 'annonces',         label: 'Annonces',         icon: 'megaphone-fill',        color: '#facc15', roles: ['SUPER_ADMIN', 'ADMIN', 'MONITEUR', 'SECRETAIRE', 'ELEVE'] },
  // Messages privés : hors du menu du personnel (onglet Messages de chaque fiche élève, non lus
  // signalés sur « Élèves » et dans la liste) ; pour l'élève, placé sous « Mon Espace » (sectionsMenu)
  { key: 'messages',         label: 'Messages',         icon: 'chat-dots-fill',        color: '#38bdf8', roles: ['SUPER_ADMIN', 'ADMIN', 'MONITEUR', 'SECRETAIRE', 'ELEVE'], horsMenu: true },
  { key: 'mon-profil',       label: 'Mon Profil',       icon: 'person-circle',         color: '#f87171', roles: ['SUPER_ADMIN', 'ADMIN', 'MONITEUR', 'SECRETAIRE'] },
  { key: 'journal',          label: 'Journal',          icon: 'journal-text',          color: '#fda4af', roles: ['SUPER_ADMIN', 'ADMIN'] },
  { key: 'parametres',       label: 'Paramètres',       icon: 'gear-fill',             color: '#94a3b8', roles: ['SUPER_ADMIN', 'ADMIN'] },
]

const COMPONENTS = {
  'mon-espace': ElevePortail,
  dashboard: Dashboard, eleves: Eleves, moniteurs: Moniteurs,
  vehicules: Vehicules, carburant: Carburant, lecons: CoursConduite, cours: Cours,
  examens: Examens, paiements: Paiements, 'mes-paiements': MesPaiements,
  'seances-moniteur': SeancesMoniteur,
  'seances-eleve': SeancesEleve,
  'mon-profil': MonProfil,
  'parametres': Parametres,
  journal: Journal,
  mediatheque: Mediatheque,
  annonces: Annonces,
  messages: Messages,
}

/* Pages dont la vue ouverte (fiche, thème, série, conversation) a son propre bouton de retour :
   celui de la mise en page est alors masqué pour ne pas en afficher deux. */
const AVEC_RETOUR_PROPRE = ['moniteurs', 'cours', 'lecons', 'td-admin', 'messages']

const MOBILE_QUERY = '(max-width: 768px)'

/* Suit le passage bureau ⇄ mobile pour que le bouton hamburger
   replie la sidebar (bureau) ou ouvre le tiroir (mobile). */
function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches)
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY)
    const handler = e => setIsMobile(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])
  return isMobile
}

export default function AppLayout() {
  const ecole = useEcole()
  const { user, logout } = useAuth()
  const { toasts } = useToastManager()
  const navigate = useNavigate()
  const params = useParams()
  const isMobile = useIsMobile()

  const [collapsed, setCollapsed]   = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  /* Cours de code : ouverts à l'admin et aux moniteurs à qui il a donné l'accès (fiche moniteur),
     fermés aux élèves. Le serveur le contrôle aussi ; ici on masque seulement le menu.
     null = réponse pas encore reçue : on garde la page accessible (lien direct d'un moniteur autorisé)
     mais on n'affiche l'entrée du menu qu'une fois l'accès confirmé. */
  const [accesCours, setAccesCours] = useState(estAdmin(user?.role) ? true : null)
  // Secrétariat : mêmes écrans que l'admin (vue de toutes les séances, Retour…), sans les droits sensibles
  const gestion = estAdmin(user?.role) || user?.role === 'SECRETAIRE'
  // Élève : « Cours Conduite » en perfectionnement, ou au permis une fois admis au code (null : pas encore su)
  // Moniteur : « Carburant » seulement s'il fait de la conduite (null : pas encore su)
  const [accesCarburant, setAccesCarburant] = useState(user?.role === 'MONITEUR' ? null : true)
  useEffect(() => {
    if (user?.role !== 'MONITEUR') return
    api('GET', '/carburant/acces').then(r => setAccesCarburant(!!r?.acces)).catch(() => setAccesCarburant(false))
  }, [user])
  const [accesConduite, setAccesConduite] = useState(user?.role === 'ELEVE' ? null : true)
  useEffect(() => {
    if (!user || estAdmin(user.role)) return
    api('GET', '/cours/acces').then(r => { setAccesCours(!!r?.acces); if (user.role === 'ELEVE') setAccesConduite(!!r?.conduite) })
      .catch(() => { setAccesCours(false); if (user.role === 'ELEVE') setAccesConduite(false) })
  }, [user])

  /* Élève en perfectionnement (conduite seule) : ni examens ni travaux dirigés, qui concernent le
     code. Ses séances ne lui montrent que les parties de conduite (le serveur filtre). */
  const [perfectionnement, setPerfectionnement] = useState(false)
  useEffect(() => {
    if (user?.role !== 'ELEVE') return
    api('GET', '/eleve/profil').then(p => setPerfectionnement(p?.typeFormation === 'PERFECTIONNEMENT')).catch(() => {})
  }, [user])
  const CODE_SEUL = ['examens', 'td-eleve']

  const sections = ALL_SECTIONS.filter(s => s.roles.includes(user?.role) && !(s.key === 'cours' && accesCours === false)
    && !(s.key === 'lecons' && accesConduite === false) && !(s.key === 'carburant' && accesCarburant === false)
    && !(perfectionnement && CODE_SEUL.includes(s.key)))
  const sectionsMenuBase = sections.filter(s => (s.key !== 'cours' || accesCours === true) && (s.key !== 'lecons' || accesConduite === true) && (s.key !== 'carburant' || accesCarburant === true) && !s.horsMenu)
  const defaultSection = sections[0]?.key || 'dashboard'
  const base = ROLE_BASE[user?.role] || '/dashboard'

  /* La section et le détail ouvert vivent dans l'URL : /dashboard/admin/eleves/42 → section
     « eleves », élève 42 ; /moniteurs/3 → fiche moniteur ; /cours/signalisation → thème.
     Chaque ouverture empile ainsi une étape d'historique, et Retour (bouton, navigateur,
     Android) revient à la liste au lieu de quitter la page. */
  const [rawSection, rawDetail] = (params['*'] || '').split('/')
  const section = sections.some(s => s.key === rawSection) ? rawSection : defaultSection

  // Annonces et messages non lus (pastilles du menu), relus à chaque changement de rubrique et
  // toutes les 30 secondes (un message peut arriver pendant qu'on est sur une autre page)
  const [nonLues, setNonLues] = useState(0)
  const [messagesNonLus, setMessagesNonLus] = useState(0)
  const [messagesElevesNonLus, setMessagesElevesNonLus] = useState(0)   // personnel : seulement ceux des élèves (pastille « Élèves »)
  const [seancesAFaire, setSeancesAFaire] = useState(0)   // élève : séances dont le quiz reste à valider
  // Dernier nombre de messages non lus connu : null tant que rien n'est chargé (pas de son à la connexion)
  const dernierNonLus = useRef(null)
  useEffect(() => {
    if (!user) return
    const relire = () => {
      api('GET', '/annonces/non-lues').then(r => setNonLues(r?.nombre || 0)).catch(() => {})
      if (user.role === 'ELEVE') compterSeancesAFaire().then(setSeancesAFaire).catch(() => {})
      api('GET', '/conversations/non-lus').then(r => {
        const n = r?.nombre || 0
        // Connecté (élève ou personnel) : un nouveau message arrive → petit carillon
        if (dernierNonLus.current !== null && n > dernierNonLus.current) sonNouveauMessage()
        dernierNonLus.current = n
        setMessagesNonLus(n)
        setMessagesElevesNonLus(r?.eleves ?? n)
        window.dispatchEvent(new CustomEvent('messages-non-lus', { detail: n }))
      }).catch(() => {})
    }
    relire()
    const t = setInterval(relire, 30000)
    // Messages lus ailleurs (onglet Messages d'une fiche élève) : la pastille suit aussitôt
    window.addEventListener('messages-lus', relire)
    return () => { clearInterval(t); window.removeEventListener('messages-lus', relire) }
  }, [user, section])
  const pastilles = { annonces: nonLues, eleves: messagesElevesNonLus, messages: messagesNonLus, 'seances-eleve': seancesAFaire }
  // Téléphone : le menu est replié ; un point sur ☰ signale qu'une rubrique a du nouveau
  const aDuNouveau = sections.some(s => pastilles[s.key] > 0 && section !== s.key)
  // Élève : « Messages » toujours dans le menu, entre « Mon Espace » et « Cours Code » (pastille des non lus)
  const entreeMessages = user?.role === 'ELEVE' ? sections.find(s => s.key === 'messages') : null
  const sectionsMenu = entreeMessages
    ? sectionsMenuBase.flatMap(s => s.key === 'mon-espace' ? [s, entreeMessages] : [s])
    : sectionsMenuBase
  const detail = rawDetail ? decodeURIComponent(rawDetail) : null
  const navigateToEleve = section === 'eleves' || section === 'perfectionnement' ? detail : null

  /* URL absente ou section inconnue → on réécrit l'URL sans polluer l'historique. */
  useEffect(() => {
    if (rawSection !== section) navigate(`${base}/${section}`, { replace: true })
  }, [rawSection, section, base, navigate])


  /* Le bouton Retour ne doit s'afficher que s'il reste une étape INTERNE où
     revenir. react-router numérote les entrées d'historique dans
     window.history.state.idx : on mémorise l'index d'entrée dans le tableau de
     bord, et on compare. Sans ça, `navigate(-1)` finit par sortir de l'app
     (retour sur /login ou sur la page vitrine).
     useParams() provoque déjà un rendu à chaque navigation : l'index relu ici
     est donc toujours à jour. */
  const historyIdx = window.history.state?.idx ?? 0
  const [entryIdx] = useState(() => window.history.state?.idx ?? 0)

  useEffect(() => {
    const handler = (e) => {
      if (e.key !== 'Escape') return
      const modal = document.querySelector('.modal.show .btn-close')
      if (modal) modal.click()
      else setDrawerOpen(false)
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])

  /* Le tiroir n'existe qu'en mobile : on dérive l'état plutôt que de le
     réinitialiser au retour sur grand écran. */
  const showDrawer = isMobile && drawerOpen

  /* Tiroir ouvert : on bloque le défilement de la page derrière. */
  useEffect(() => {
    document.body.style.overflow = showDrawer ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [showDrawer])

  /* Admin et secrétariat : 10 caractères au moins. Connecté avec un mot de passe plus court,
     la fenêtre s'ouvre d'office et ne se ferme qu'une fois le mot de passe changé. */
  const mdpMin = gestion ? 10 : 6
  const [mdpObligatoire, setMdpObligatoire] = useState(() => { try { return localStorage.getItem('changerMdp') === '1' } catch { return false } })
  const [showMdp, setShowMdp]     = useState(mdpObligatoire)
  const [mdpForm, setMdpForm]     = useState({ ancien: '', nouveau: '', confirm: '' })
  // Champs affichés en clair (bouton œil), un par champ ; tout est masqué à chaque ouverture
  const [mdpVisible, setMdpVisible] = useState({})
  const [mdpSaving, setMdpSaving] = useState(false)

  const saveMdp = async () => {
    if (!mdpForm.ancien || !mdpForm.nouveau) { toast('Remplissez tous les champs', 'warning'); return }
    if (mdpForm.nouveau !== mdpForm.confirm)  { toast('Les mots de passe ne correspondent pas', 'warning'); return }
    if (mdpForm.nouveau.length < mdpMin)      { toast(`Minimum ${mdpMin} caractères`, 'warning'); return }
    setMdpSaving(true)
    try {
      await api('PUT', '/compte/changer-mot-de-passe', { ancienMotDePasse: mdpForm.ancien, nouveauMotDePasse: mdpForm.nouveau })
      toast('Mot de passe modifié avec succès')
      try { localStorage.removeItem('changerMdp') } catch { /* rien à retirer */ }
      setMdpObligatoire(false)
      setShowMdp(false)
      setMdpForm({ ancien: '', nouveau: '', confirm: '' })
    } catch (e) { toast(e.message || 'Erreur', 'danger') }
    finally { setMdpSaving(false) }
  }

  /* Chaque navigation empile une entrée d'historique : le bouton Retour
     du navigateur — et celui d'Android en PWA — fonctionne nativement. */
  // onglet : onglet de la fiche à ouvrir (ex. « paiements » juste après une inscription).
  const handleEleveClick = (eleveId, onglet, perf = false) => {
    setDrawerOpen(false)
    // Depuis l'onglet Perfectionnement (ou une classe de perfectionnement), la fiche s'ouvre dans ce même onglet
    navigate(`${base}/${perf || section === 'perfectionnement' ? 'perfectionnement' : 'eleves'}/${eleveId}`, onglet ? { state: { onglet } } : undefined)
  }
  const ouvrirDetail = (id, options) => { setDrawerOpen(false); navigate(`${base}/${section}/${encodeURIComponent(id)}`, options) }
  /* Un profil élève ou moniteur ouvert depuis la liste ne change pas l'URL : recliquer sur
     la section naviguait vers l'URL déjà affichée et laissait le profil ouvert. Ce compteur,
     dans la clé du composant, le remonte pour revenir à la liste. */
  const [retourListe, setRetourListe] = useState(0)
  const handleSectionChange = (key) => {
    setDrawerOpen(false)
    if (key === section) setRetourListe(n => n + 1)
    navigate(`${base}/${key}`)
  }
  const handleBack = () => navigate(-1)

  const canGoBack = historyIdx > entryIdx
  /* Retour des pages qui ont le leur : seulement s'il reste une étape interne. Sinon (rafraîchissement,
     appli ouverte directement sur la page) navigate(-1) sortait vers /login ou fermait l'appli. */
  const retour = canGoBack ? handleBack : undefined
  // Fermer un détail : revenir d'une étape, ou, arrivé directement sur l'URL, rejoindre la liste.
  const fermerDetail = () => canGoBack ? navigate(-1) : navigate(`${base}/${section}`, { replace: true })
  const activeSection = sections.find(s => s.key === section)
  const ActiveComponent = COMPONENTS[section]

  return (
    <>
      {/* Voile tactile : un tap hors du tiroir le referme */}
      {showDrawer && (
        <button
          className="sidebar-overlay"
          aria-label="Fermer le menu"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      {/* ── Sidebar (tiroir sous 768px) ── */}
      <div
        id="sidebar"
        className={`${collapsed ? 'collapsed' : ''}${showDrawer ? ' mobile-open' : ''}`}
        /* `inert` (et non aria-hidden) : le tiroir fermé sort aussi de l'ordre
           de tabulation, sinon on peut tabuler dans un menu hors écran. */
        inert={isMobile && !showDrawer}
      >

        {/* Logo */}
        <button className="sidebar-brand w-100" onClick={() => handleSectionChange(sectionsMenu[0]?.key)}>
          <i className="bi bi-car-front-fill" style={{ fontSize: '1.2rem', color: '#f0bb2a', flexShrink: 0 }} />
          <div className="brand-text">
            <div>{ecole.nom}</div>
          </div>
        </button>

        {/* Navigation */}
        <ul className="sidebar-menu list-unstyled">
          {sectionsMenu.map(s => (
            <li key={s.key}>
              <button
                className={`nav-link${section === s.key ? ' active' : ''}`}
                onClick={() => handleSectionChange(s.key)}
                title={collapsed ? s.label : undefined}
              >
                <i className={`bi bi-${s.icon}`} style={section !== s.key ? { color: s.color } : {}}></i>
                <span className="nav-text">{s.label}</span>
                {pastilles[s.key] > 0 && section !== s.key && (
                  <span className="ms-auto" title={s.key === 'seances-eleve' ? `${pastilles[s.key]} séance(s) à faire` : `${pastilles[s.key]} non lu(s)`}
                    style={{ background: '#f0bb2a', color: '#1e3a5f', borderRadius: 999, fontSize: '.7rem', fontWeight: 800, padding: '.05rem .45rem', lineHeight: 1.4 }}>{pastilles[s.key]}</span>
                )}
              </button>
            </li>
          ))}
        </ul>

        {/* Footer utilisateur */}
        <div className="sidebar-footer">
          <button
            onClick={() => { setMdpVisible({}); setShowMdp(true) }}
            title="Changer le mot de passe"
            style={{
              display: 'flex', alignItems: 'center', gap: '.6rem',
              width: '100%', padding: '.6rem .9rem',
              background: 'linear-gradient(135deg, rgba(212,160,23,.18), rgba(212,160,23,.08))',
              border: '1px solid rgba(212,160,23,.35)',
              borderRadius: '.6rem', color: '#f0bb2a',
              fontSize: '.82rem', fontWeight: 600,
              cursor: 'pointer', transition: 'all .15s',
              whiteSpace: 'nowrap',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(212,160,23,.25)'}
            onMouseLeave={e => e.currentTarget.style.background = 'linear-gradient(135deg, rgba(212,160,23,.18), rgba(212,160,23,.08))'}
          >
            <i className="bi bi-key-fill" style={{ fontSize: '1rem', flexShrink: 0 }}></i>
            <span className="nav-text">Changer le mot de passe</span>
          </button>
        </div>
      </div>

      {/* ── Contenu principal ── */}
      <div id="content">

        {/* Top bar */}
        <nav className="top-bar">
          <button
            className="toggle-btn"
            style={{ position: 'relative' }}
            aria-label={isMobile ? (aDuNouveau ? 'Ouvrir le menu (du nouveau)' : 'Ouvrir le menu') : 'Replier le menu'}
            aria-expanded={isMobile ? showDrawer : !collapsed}
            onClick={() => isMobile ? setDrawerOpen(o => !o) : setCollapsed(c => !c)}
          >
            <i className="bi bi-list"></i>
            {isMobile && aDuNouveau && (
              <span aria-hidden="true" style={{ position: 'absolute', top: 6, right: 6, width: 9, height: 9, borderRadius: 999, background: '#f0bb2a', boxShadow: '0 0 0 2px #fff' }} />
            )}
          </button>

          <div>
            <div className="page-title">{activeSection?.label || ''}</div>
            <div className="page-breadcrumb">{ecole.nom}</div>
          </div>

          <div className="ms-auto">
            <button
              onClick={logout}
              className="d-flex align-items-center gap-2"
              style={{
                background: '#fef2f2',
                color: '#dc2626',
                border: '1px solid #fecaca',
                borderRadius: '2rem',
                fontSize: '.8rem',
                fontWeight: 600,
                padding: '.45rem 1.1rem',
                cursor: 'pointer',
                transition: 'all .15s',
                letterSpacing: '.01em',
              }}
              onMouseEnter={e => e.currentTarget.style.background = '#fee2e2'}
              onMouseLeave={e => e.currentTarget.style.background = '#fef2f2'}
            >
              Déconnexion
            </button>
          </div>
        </nav>

        <main className="main-content">
          <HoteConfirmation />
          {/* Admin : Retour sur toutes les pages (sauf celles qui ont le leur : séances, fiche moniteur,
              thème des cours de code avec « Retour aux thèmes »). Moniteur : sur « Mes élèves » et sur la
              fiche d'un élève (les Véhicules ont le leur). Fiche ouverte : Retour même sans historique
              (rafraîchissement, lien direct), fermerDetail rejoint alors la liste. */}
          {((gestion && (canGoBack || detail) && section !== 'seances-moniteur' && section !== 'dashboard' && !(detail && AVEC_RETOUR_PROPRE.includes(section)))
            || (user?.role === 'MONITEUR' && (section === 'eleves' || section === 'perfectionnement') && (detail || canGoBack))) && (
            <div style={{ marginBottom: '1rem' }}>
              <button onClick={detail ? fermerDetail : handleBack} className="btn-retour">
                <span className="btn-retour-icone"><i className="bi bi-arrow-left" /></span>
                Retour
              </button>
            </div>
          )}
          {section === 'mon-espace'
            ? <ElevePortail key="mon-espace" onGoSection={handleSectionChange} accesCours={accesCours === true} />
            : section === 'seances-moniteur' && gestion
            ? <SeancesMoniteur key="seances-admin" isAdmin={true} lectureSeule={user?.role === 'SECRETAIRE'} onBack={retour} seanceId={detail} onOuvrir={ouvrirDetail} onFermer={fermerDetail} />
            : section === 'seances-moniteur'
            ? <SeancesMoniteur key="seances-moniteur" onBack={retour} seanceId={detail} onOuvrir={ouvrirDetail} onFermer={fermerDetail} />
            : section === 'seances-eleve'
            ? <SeancesEleve key="seances-eleve" onBack={retour} seanceId={detail} onOuvrir={ouvrirDetail} onFermer={fermerDetail} />
            : section === 'examens'
            ? <Examens key="examens" onEleveClick={handleEleveClick} onBack={user?.role === 'ELEVE' ? retour : undefined} />
            : section === 'paiements'
            ? <Paiements key="paiements" onEleveClick={handleEleveClick} />
            : section === 'lecons'
            ? <ActiveComponent key={section} onBack={!gestion ? retour : undefined}
                chapitre={detail} onOuvrirChapitre={ouvrirDetail}
                /* Comme les cours de code : « Thèmes » va à la liste, pas à la page précédente */
                onFermerChapitre={() => navigate(`${base}/${section}`)} />
            : section === 'cours'
            ? <ActiveComponent key={section} onBack={!gestion ? retour : undefined}
                themeKey={detail} onOuvrirTheme={ouvrirDetail}
                /* Deux niveaux (thème puis chapitre) : « Thèmes » va à la liste, pas à la page précédente */
                onFermerTheme={() => navigate(`${base}/${section}`)} />
            : section === 'vehicules'
            ? <ActiveComponent key={section} onBack={user?.role === 'MONITEUR' ? retour : undefined} />
            : section === 'mon-profil'
            ? <ActiveComponent key={section} onBack={user?.role === 'MONITEUR' ? retour : undefined} />
            : section === 'mes-paiements'
            ? <ActiveComponent key={section} onBack={retour} />
            : section === 'annonces'
            ? <Annonces key={section} onLues={() => setNonLues(0)} />
            : section === 'messages'
            ? <Messages key={section} conversationId={detail} onOuvrir={ouvrirDetail} onFermer={fermerDetail} onLus={() => api('GET', '/conversations/non-lus').then(r => setMessagesNonLus(r?.nombre || 0)).catch(() => {})} />
            : section === 'mediatheque'
            ? <Mediatheque key={section} />
            : section === 'td-admin'
            ? <TravauxDiriges key="td-admin" vue={detail} onOuvrirVue={ouvrirDetail} onFermerVue={fermerDetail} />
            : section === 'td-moniteur'
            ? <TravauxDiriges key="td-moniteur" vue={detail} onOuvrirVue={ouvrirDetail} onFermerVue={fermerDetail} />
            : section === 'td-eleve'
            ? <TravauxDiriges key="td-eleve" eleve vue={detail} onOuvrirVue={ouvrirDetail} onFermerVue={fermerDetail} />
            : section === 'eleves' || section === 'perfectionnement'
            ? <Eleves key={`${section}-${navigateToEleve ?? 'list'}-${retourListe}`} initialEleveId={navigateToEleve} onOuvrirEleve={handleEleveClick}
                formationFixe={section === 'perfectionnement' ? 'PERFECTIONNEMENT' : 'PERMIS'}
                onQuitterFiche={() => navigate(`${base}/${section}`, { replace: true })} />
            : section === 'classes'
            ? <Classes key="classes" onEleveClick={handleEleveClick} />
            : section === 'moniteurs'
            ? <Moniteurs key={`moniteurs-${detail ?? 'list'}-${retourListe}`} moniteurId={detail} onOuvrir={ouvrirDetail} onFermer={fermerDetail} />
            : <ActiveComponent key={section} />}
        </main>
      </div>

      <ToastContainer toasts={toasts} />

      {/* Bulle de discussions (type Messenger), sur toutes les pages */}
      {!mdpObligatoire && <MessengerBulle user={user} nonLus={messagesNonLus} />}

      {/* Modal changement de mot de passe */}
      {showMdp && (
        <div className="modal show d-block" style={{ background: 'rgba(15,34,64,.6)', backdropFilter: 'blur(4px)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '1rem' }}>
              <div className="modal-header border-0 pb-0 pt-4 px-4">
                <div className="d-flex align-items-center gap-2">
                  <div className="d-flex align-items-center justify-content-center rounded-lg"
                    style={{ width: 36, height: 36, background: 'rgba(212,160,23,.12)', color: '#d4a017', borderRadius: '.5rem' }}>
                    <i className="bi bi-key-fill"></i>
                  </div>
                  <h5 className="modal-title mb-0 fw-bold" style={{ color: '#1e293b' }}>Changer le mot de passe</h5>
                </div>
                {!mdpObligatoire && <button className="btn-close" onClick={() => setShowMdp(false)}></button>}
              </div>
              <div className="modal-body px-4 py-3 d-flex flex-column gap-3">
                {mdpObligatoire && (
                  <div className="rounded-3 px-3 py-2" style={{ background: '#fffbeb', border: '1.5px solid #fde68a', color: '#92400e', fontSize: '.85rem' }}>
                    <i className="bi bi-shield-lock-fill me-1" />
                    Pour la sécurité de l'auto-école, choisissez un mot de passe d'au moins <strong>{mdpMin} caractères</strong> avant de continuer.
                  </div>
                )}
                {[
                  { key: 'ancien',  label: 'Ancien mot de passe',           ph: '••••••••' },
                  { key: 'nouveau', label: 'Nouveau mot de passe',          ph: `Minimum ${mdpMin} caractères` },
                  { key: 'confirm', label: 'Confirmer le nouveau mot de passe', ph: '••••••••' },
                ].map(f => (
                  <div key={f.key}>
                    <label className="form-label fw-semibold" style={{ fontSize: '.82rem', color: '#475569' }}>{f.label}</label>
                    <div className="position-relative">
                      <input
                        type={mdpVisible[f.key] ? 'text' : 'password'}
                        className="form-control"
                        style={{ borderRadius: '.6rem', borderColor: '#e2e8f0', fontSize: '.875rem', paddingRight: '2.75rem' }}
                        placeholder={f.ph}
                        autoComplete={f.key === 'ancien' ? 'current-password' : 'new-password'}
                        value={mdpForm[f.key]}
                        onChange={e => setMdpForm(fm => ({ ...fm, [f.key]: e.target.value }))}
                      />
                      <button type="button"
                        onClick={() => setMdpVisible(v => ({ ...v, [f.key]: !v[f.key] }))}
                        title={mdpVisible[f.key] ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                        aria-label={mdpVisible[f.key] ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                        className="position-absolute top-50 translate-middle-y border-0 bg-transparent p-0 d-flex align-items-center justify-content-center"
                        style={{ right: '.4rem', width: 32, height: 32, color: mdpVisible[f.key] ? '#1e3a5f' : '#94a3b8', cursor: 'pointer' }}>
                        <i className={`bi bi-${mdpVisible[f.key] ? 'eye-slash-fill' : 'eye-fill'}`} style={{ fontSize: '1rem' }} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="modal-footer border-0 px-4 pb-4 pt-2 gap-2">
                {!mdpObligatoire && <button className="btn btn-light fw-semibold" style={{ borderRadius: '.6rem' }} onClick={() => setShowMdp(false)}>
                  Annuler
                </button>}
                <button
                  className="btn fw-bold text-white"
                  style={{ background: 'linear-gradient(135deg,#1e3a5f,#2a4f7c)', borderRadius: '.6rem', border: 'none' }}
                  onClick={saveMdp}
                  disabled={mdpSaving}
                >
                  {mdpSaving
                    ? <><span className="spinner-border spinner-border-sm me-1"></span>Enregistrement…</>
                    : <><i className="bi bi-check-lg me-1"></i>Enregistrer</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
