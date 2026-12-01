import { Fragment, useEffect, useRef, useState } from 'react'
import { api, uploadFile } from '../api'
import { toast } from './Toast'
import { confirmer } from './confirmer'
import { EnteteListe, AvatarRond, BoutonRond, Pastille, ListeVide, ListeChargement, BarreFiltres, Recherche, Filtre, BoutonAjout } from './ListeModerne'
import '../landing.css'
import { correspond, inscritCetteSemaine } from '../utils'
import { ChoixProgramme, ResultatsQuiz } from './SeanceCode'
import { libellePartie } from '../contenu/programme'
import { afficherTelephone } from '../telephones'
import BoutonsClasses from './BoutonsClasses'
import ChoixPuces from './ChoixPuces'
import { FenetreModerne, Etape } from './FenetreModerne'
import AjoutMediatheque from './AjoutMediatheque'

const THEMES = [
  { value: 'FEUX_SIGNALISATION',    label: '🚦 Feux de signalisation' },
  { value: 'PANNEAUX_SIGNALISATION', label: '🪧 Panneaux de signalisation' },
  { value: 'SIGNALISATION_SOL',      label: '⚠️ Signalisation au sol' },
  { value: 'REGLES_PRIORITE',        label: '🛣️ Règles de priorité' },
  { value: 'CONDUITE_NUIT',          label: '🌙 Conduite de nuit' },
  { value: 'CONDUITE_AUTOROUTE',     label: '🏎️ Conduite sur autoroute' },
  { value: 'STATIONNEMENT',          label: '🅿️ Stationnement' },
  { value: 'SECURITE_ROUTIERE',      label: '🦺 Sécurité routière' },
  { value: 'AUTRE',                  label: '📋 Autre' },
]
const THEME_MAP = Object.fromEntries(THEMES.map(t => [t.value, t.label]))

const defaultForm = () => ({ titre: '', dateHeure: '', theme: '', statut: 'BROUILLON', eleveIds: [], blocs: [], programme: [] })

/* Bloc vidéo ou audio : choix dans la médiathèque (vidéos et audios français / wolof déposés par
   l'équipe) avec une puce à cocher ou décocher, ou envoi d'un fichier depuis l'appareil. */
const LANGUES_MEDIA = { FRANCAIS: { libelle: 'Français', couleur: '#1d4ed8', fond: '#dbeafe' }, WOLOF: { libelle: 'Wolof', couleur: '#047857', fond: '#d1fae5' } }
function ChoixMedia({ type, medias, url, onChoisir, onFichier, uploading, accept, fichierCls }) {
  const liste = medias.filter(m => m.type === type)
  const [mode, setMode] = useState(liste.length ? 'mediatheque' : 'fichier')
  const [langue, setLangue] = useState('')
  const visibles = liste.filter(m => !langue || m.langue === langue)
  const pil = actif => ({ borderRadius: 999, minHeight: 34, border: `1.5px solid ${actif ? '#1e3a5f' : '#e2e8f0'}`, background: actif ? '#1e3a5f' : '#fff', color: actif ? '#fff' : '#475569' })
  const choisi = liste.find(m => m.url === url)
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setMode('mediatheque')} className="text-xs font-bold px-3 cursor-pointer" style={pil(mode === 'mediatheque')}>
          <i className="bi bi-collection-play me-1" />Médiathèque ({liste.length})
        </button>
        <button type="button" onClick={() => setMode('fichier')} className="text-xs font-bold px-3 cursor-pointer" style={pil(mode === 'fichier')}>
          <i className="bi bi-upload me-1" />Envoyer un fichier
        </button>
      </div>
      {mode === 'fichier' ? (
        <input type="file" accept={accept} className={fichierCls} onChange={e => e.target.files[0] && onFichier(e.target.files[0])} />
      ) : liste.length === 0 ? (
        <div className="text-sm text-slate-500 rounded-xl px-3 py-2.5" style={{ background: '#f8fafc', border: '1px dashed #cbd5e1' }}>
          Aucun{type === 'VIDEO' ? 'e vidéo' : ' audio'} dans la médiathèque : ajoutez-en depuis la rubrique « Médiathèque », ou envoyez un fichier.
        </div>
      ) : (
        <div className="rounded-xl overflow-hidden" style={{ border: '1.5px solid #e2e8f0' }}>
          <div className="flex gap-1.5 px-3 py-2" style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
            {[['', 'Toutes'], ['FRANCAIS', 'Français'], ['WOLOF', 'Wolof']].map(([v, l]) => (
              <button key={v} type="button" onClick={() => setLangue(v)} className="text-xs font-bold px-3 cursor-pointer" style={{ ...pil(langue === v), minHeight: 28 }}>{l}</button>
            ))}
          </div>
          <div style={{ maxHeight: 220, overflowY: 'auto' }}>
            {visibles.length === 0 && <div className="px-3 py-3 text-sm text-slate-400">Aucun média dans cette langue</div>}
            {visibles.map(m => {
              const l = LANGUES_MEDIA[m.langue] || LANGUES_MEDIA.FRANCAIS, actif = m.url === url
              // Puce : toucher la ligne coche le média ; retoucher le média coché le décoche
              return (
                <div key={m.id} role="checkbox" aria-checked={actif} tabIndex={0} onClick={() => onChoisir(actif ? null : m)}
                  onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onChoisir(actif ? null : m) } }}
                  className="flex items-center gap-3 px-3 py-2 cursor-pointer" style={{ borderBottom: '1px solid #f1f5f9', background: actif ? '#fffbeb' : '#fff' }}>
                  <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ border: `2px solid ${actif ? '#d4a017' : '#cbd5e1'}`, background: actif ? 'linear-gradient(135deg,#d4a017,#f0bb2a)' : '#fff' }}>
                    {actif && <i className="bi bi-check-lg" style={{ color: '#1e3a5f', fontSize: '.75rem' }} />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold truncate" style={{ color: '#1e3a5f' }}>{m.titre}</div>
                    <div className="text-xs text-slate-400 truncate">
                      <span className="font-bold px-1.5 rounded-full me-1" style={{ background: l.fond, color: l.couleur }}>{l.libelle}</span>
                      {m.theme && <span className="font-bold me-1" style={{ color: '#b45309' }}>{m.theme} ·</span>}
                      {m.auteurNom}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
      {uploading && (
        <div className="flex items-center gap-2 text-slate-400 text-sm">
          <div className="w-4 h-4 border-2 border-slate-200 border-t-[#1e3a5f] rounded-full animate-spin" />
          Envoi en cours…
        </div>
      )}
      {choisi && !uploading && (
        <div className="text-xs font-bold" style={{ color: '#047857' }}><i className="bi bi-collection-play me-1" />Médiathèque · {choisi.titre} ({(LANGUES_MEDIA[choisi.langue] || {}).libelle})</div>
      )}
    </div>
  )
}

function BlocEditor({ bloc, index, total, onUpdate, onRemove, onMove, onUpload, medias = [] }) {
  const BLOC_STYLE = {
    TEXTE:  { bg: '#eff6ff', color: '#2563eb', icon: 'pencil-fill',       label: 'Texte' },
    IMAGE:  { bg: '#f0fdf4', color: '#16a34a', icon: 'image-fill',        label: 'Image' },
    VIDEO:  { bg: '#fef2f2', color: '#dc2626', icon: 'camera-video-fill', label: 'Vidéo' },
    AUDIO:  { bg: '#fdf4ff', color: '#9333ea', icon: 'music-note-beamed', label: 'Audio' },
  }
  const style = BLOC_STYLE[bloc.typeBloc] || BLOC_STYLE.TEXTE
  return (
    <div className="bg-white rounded-xl overflow-hidden mb-3" style={{ border: '1.5px solid #e2e8f0', boxShadow: '0 1px 4px rgba(0,0,0,.04)' }}>
      <div className="flex items-center gap-2 px-4 py-2.5" style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
        <div className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: style.bg }}>
          <i className={`bi bi-${style.icon}`} style={{ color: style.color, fontSize: '.72rem' }} />
        </div>
        <span className="text-xs font-bold text-slate-500">{style.label}</span>
        <div className="ml-auto flex gap-1">
          <button className="w-7 h-7 rounded-lg flex items-center justify-center border-0 cursor-pointer transition-all"
            style={{ background: index === 0 ? '#f1f5f9' : '#e2e8f0', color: index === 0 ? '#cbd5e1' : '#475569' }}
            disabled={index === 0} onClick={() => onMove(index, -1)} title="Monter">
            <i className="bi bi-arrow-up" style={{ fontSize: '.7rem' }} />
          </button>
          <button className="w-7 h-7 rounded-lg flex items-center justify-center border-0 cursor-pointer transition-all"
            style={{ background: index === total - 1 ? '#f1f5f9' : '#e2e8f0', color: index === total - 1 ? '#cbd5e1' : '#475569' }}
            disabled={index === total - 1} onClick={() => onMove(index, 1)} title="Descendre">
            <i className="bi bi-arrow-down" style={{ fontSize: '.7rem' }} />
          </button>
          <button className="w-7 h-7 rounded-lg flex items-center justify-center border-0 cursor-pointer transition-all"
            style={{ background: '#fee2e2', color: '#dc2626' }}
            onClick={() => onRemove(index)} title="Supprimer">
            <i className="bi bi-x-lg" style={{ fontSize: '.7rem' }} />
          </button>
        </div>
      </div>

      <div className="p-4">
        {bloc.typeBloc === 'TEXTE' && (
          <textarea
            rows={4}
            className="w-full px-3 py-2.5 text-sm text-slate-700 rounded-xl outline-none resize-none"
            style={{ background: '#f8fafc', border: '1.5px solid #e2e8f0', fontFamily: 'inherit', lineHeight: 1.8 }}
            value={bloc.contenu || ''}
            onChange={e => onUpdate(index, 'contenu', e.target.value)}
            placeholder="Rédigez votre explication, consigne ou résumé…"
          />
        )}

        {bloc.typeBloc === 'IMAGE' && (
          <div>
            <input type="file" accept="image/*"
              className="w-full text-sm text-slate-500 mb-3 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700"
              onChange={e => e.target.files[0] && onUpload(index, e.target.files[0], 'image')} />
            {bloc._uploading && (
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <div className="w-4 h-4 border-2 border-slate-200 border-t-[#1e3a5f] rounded-full animate-spin" />
                Envoi en cours…
              </div>
            )}
            {bloc.mediaUrl && !bloc._uploading && (
              <img src={bloc.mediaUrl} alt="" className="rounded-xl"
                style={{ maxHeight: 200, objectFit: 'contain', boxShadow: '0 2px 8px rgba(0,0,0,.08)' }} />
            )}
          </div>
        )}

        {bloc.typeBloc === 'VIDEO' && (
          <div>
            <ChoixMedia type="VIDEO" medias={medias} url={bloc.mediaUrl} uploading={bloc._uploading}
              onChoisir={m => { onUpdate(index, 'mediaUrl', m ? m.url : ''); onUpdate(index, 'contenu', m ? m.titre : '') }} onFichier={f => onUpload(index, f, 'video')}
              accept="video/mp4,video/webm,video/ogg,video/quicktime,.mov"
              fichierCls="w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-red-50 file:text-red-700" />
            {bloc.mediaUrl && !bloc._uploading && (
              <video key={bloc.mediaUrl} controls className="w-full rounded-xl mt-3" style={{ maxHeight: 220 }}>
                <source src={bloc.mediaUrl} />
                Votre navigateur ne supporte pas la lecture vidéo.
              </video>
            )}
          </div>
        )}

        {bloc.typeBloc === 'AUDIO' && (
          <div>
            <ChoixMedia type="AUDIO" medias={medias} url={bloc.mediaUrl} uploading={bloc._uploading}
              onChoisir={m => { onUpdate(index, 'mediaUrl', m ? m.url : ''); onUpdate(index, 'contenu', m ? m.titre : '') }} onFichier={f => onUpload(index, f, 'audio')}
              accept="audio/*,.m4a,.mp3,.wav,.ogg,.opus,.aac,.flac"
              fichierCls="w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-purple-50 file:text-purple-700" />
            {bloc.mediaUrl && !bloc._uploading && (
              <audio key={bloc.mediaUrl} controls className="w-full rounded-xl mt-3" style={{ accentColor: '#9333ea' }}>
                <source src={bloc.mediaUrl} />
                Votre navigateur ne supporte pas la lecture audio.
              </audio>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/* lectureSeule : secrétariat, qui consulte les séances sans les créer, modifier ni supprimer. */
/* Type d'une séance d'après ses cours : code, conduite (chapitres « conduite-… »), les deux, ou
   aucun cours : seulement des contenus pédagogiques (texte, audio, vidéo). */
const genreSeance = s => {
  const parties = s.programme || []
  if (!parties.length) return 'contenu'
  const conduite = parties.some(p => p.chapitre.startsWith('conduite-'))
  const code = parties.some(p => !p.chapitre.startsWith('conduite-'))
  return conduite && code ? 'mixte' : conduite ? 'conduite' : 'code'
}
const SECTIONS_SEANCES = [
  { key: 'code', titre: 'Cours de code', sousTitre: 'Séances du code de la route', icone: 'signpost-2-fill' },
  { key: 'conduite', titre: 'Cours de conduite', sousTitre: 'Séances de conduite · élèves admis au code', icone: 'car-front-fill' },
  { key: 'mixte', titre: 'Code et conduite', sousTitre: 'Séances qui mêlent les deux', icone: 'signpost-split-fill' },
  { key: 'contenu', titre: 'Contenus pédagogiques', sousTitre: 'Texte, audio, vidéo · sans cours de code ni de conduite', icone: 'collection-play-fill' },
]

/* Ajouter un ou plusieurs élèves à plusieurs séances d'un coup (ex. thème 1 validé : 2.1, 2.2, 2.3 et la
   révision du thème 2). N'en retire jamais personne. Un moniteur ne voit que ses séances et celles de
   l'administration ; une séance de conduite seule n'accepte que les admis au code et le perfectionnement. */
/* Bouton « Tout cocher » / « Tout décocher » (pastille) */
function BoutonTout({ tous, onClick, libelle }) {
  return (
    <button type="button" onClick={onClick} className="px-3 py-1.5 text-xs font-bold border-0 cursor-pointer"
      style={{ borderRadius: 999, background: '#eef2f7', color: '#1e3a5f' }}>
      <i className={`bi bi-${tous ? 'x-lg' : 'check2-all'} me-1`} />{libelle ? libelle(tous) : tous ? 'Tout décocher' : 'Tout cocher'}
    </button>
  )
}
const ordreTitre = (a, b) => (a.titre || '').localeCompare(b.titre || '', 'fr', { numeric: true })
function AjoutPlusieursSeances({ etat, setEtat, eleves, seances, isAdmin, onFait }) {
  const [envoi, setEnvoi] = useState(false)
  const choisis = eleves.filter(e => etat.eleveIds.includes(String(e.id)))
  // Quiz des élèves choisis : « Réussie », « Quiz fait », « Pas encore faite » sur chaque séance
  const [quiz, setQuiz] = useState([])
  const cleChoix = [...etat.eleveIds].sort().join(',')
  useEffect(() => {
    if (!cleChoix) { setQuiz([]); return }
    api('GET', `/moniteur/seances/quiz-eleves?ids=${cleChoix}`).then(l => setQuiz(l || [])).catch(() => setQuiz([]))
  }, [cleChoix])
  const etatQuiz = (s, dedans) => {
    if (!choisis.length || !(s.programme || []).length) return null
    const r = quiz.filter(q => q.seanceId === s.id)
    if (choisis.length === 1) {
      const q = r[0]
      return q?.reussi ? { t: `Réussie ${q.score}/${q.total}`, c: '#15803d' } : q ? { t: `Quiz fait ${q.score}/${q.total}, pas encore réussi`, c: '#b45309' } : dedans ? { t: 'Pas encore faite', c: '#64748b' } : null
    }
    const n = r.filter(q => q.reussi).length
    return { t: `Réussie par ${n}/${choisis.length}`, c: n === choisis.length ? '#15803d' : '#64748b' }
  }
  const items = eleves.map(e => ({ id: e.id, titre: e.nom, mots: [e.nom, e.telephone],
    sous: [e.telephone && afficherTelephone(e.telephone), e.perfectionnement ? 'Perfectionnement' : e.admisCode ? 'Admis au code' : null].filter(Boolean).join(' · ') }))
  const conduiteSeule = s => genreSeance(s) === 'conduite'
  const proposees = seances.filter(s => isAdmin || !s.parAdministration || s.statut === 'PUBLIE')
  const basculer = id => setEtat(x => ({ ...x, seanceIds: x.seanceIds.includes(id) ? x.seanceIds.filter(i => i !== id) : [...x.seanceIds, id] }))
  // Séances cochables : celles où les élèves choisis ne sont pas déjà tous
  const cochables = liste => liste.filter(s => !(choisis.length > 0 && choisis.every(e => s.eleves.some(x => x.id === e.id)))).map(s => s.id)
  // Tout cocher / tout décocher un groupe de séances (ou toutes)
  const basculerTout = ids => setEtat(x => {
    const tous = ids.length > 0 && ids.every(id => x.seanceIds.includes(id))
    return { ...x, seanceIds: tous ? x.seanceIds.filter(id => !ids.includes(id)) : [...new Set([...x.seanceIds, ...ids])] }
  })
  const toutesCochables = cochables(proposees)
  // Cocher d'un coup les élèves concernés : le code pour le permis (pas le perfectionnement), la
  // conduite pour les admis au code et le perfectionnement (seuls acceptés en séance de conduite)
  const groupes = [
    { cle: 'code', nom: 'Code', icone: 'signpost-2', ids: eleves.filter(e => !e.perfectionnement).map(e => String(e.id)),
      aide: 'Élèves du permis (cours de code)' },
    { cle: 'conduite', nom: 'Conduite', icone: 'car-front', ids: eleves.filter(e => e.admisCode || e.perfectionnement).map(e => String(e.id)),
      aide: 'Admis au code et perfectionnement (séances de conduite)' },
  ]
  const tousCoches = ids => ids.length > 0 && ids.every(id => etat.eleveIds.includes(id))
  const basculerGroupe = ids => setEtat(x => ({ ...x, eleveIds: tousCoches(ids) ? x.eleveIds.filter(id => !ids.includes(id)) : [...new Set([...x.eleveIds, ...ids])] }))
  const valider = async () => {
    if (!etat.eleveIds.length) return toast('Choisissez au moins un élève', 'warning')
    if (!etat.seanceIds.length) return toast('Cochez au moins une séance', 'warning')
    setEnvoi(true)
    try {
      const r = await api('POST', '/moniteur/seances/ajouter-eleves', { eleveIds: etat.eleveIds.map(Number), seanceIds: etat.seanceIds })
      toast(r.ajouts > 0 ? `${r.ajouts} ajout(s) dans ${r.seances} séance(s)` : 'Rien à ajouter : déjà présents, non admis au code (séance de conduite) ou en perfectionnement (séance de code)', r.ajouts > 0 ? 'success' : 'warning')
      if (r.ajouts > 0) onFait()
    } catch (e) { toast(e.message, 'danger') }
    finally { setEnvoi(false) }
  }
  return (
    <FenetreModerne surTitre="Séances de cours" titre="Ajouter à plusieurs séances" icone="person-plus-fill"
      details={[['people', `${etat.eleveIds.length} élève(s)`], ['camera-video', `${etat.seanceIds.length} séance(s)`]]}
      onClose={() => setEtat(null)} onSave={valider} libelleSave={envoi ? 'Ajout…' : 'Ajouter aux séances cochées'}
      piedGauche="Les élèves sont seulement ajoutés : personne n'est retiré des séances.">
      <Etape n={1} icon="person" titre="Élève(s)">
        {/* Un clic sur une classe coche tous ses élèves (parmi ceux proposés ici) */}
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {groupes.filter(g => g.ids.length > 0).map(g => (
            <button key={g.cle} type="button" onClick={() => basculerGroupe(g.ids)} title={g.aide}
              className="px-3 py-1.5 text-xs font-bold border-0 cursor-pointer"
              style={{ borderRadius: 999, background: tousCoches(g.ids) ? '#1e3a5f' : '#eef2f7', color: tousCoches(g.ids) ? '#fff' : '#1e3a5f' }}>
              <i className={`bi bi-${tousCoches(g.ids) ? 'x-lg' : g.icone} me-1`} />{tousCoches(g.ids) ? `Décocher ${g.nom.toLowerCase()}` : `${g.nom} (${g.ids.length})`}
            </button>
          ))}
          {etat.eleveIds.length > 0 && (
            <button type="button" onClick={() => setEtat(x => ({ ...x, eleveIds: [] }))} className="px-3 py-1.5 text-xs font-bold border-0 cursor-pointer"
              style={{ borderRadius: 999, background: '#fef2f2', color: '#b91c1c' }}>
              <i className="bi bi-x-lg me-1" />Tout décocher
            </button>
          )}
          <BoutonsClasses proposes={eleves.filter(e => !e.perfectionnement).map(e => e.id)}
            onCocher={ids => setEtat(x => ({ ...x, eleveIds: [...new Set([...x.eleveIds, ...ids.map(String)])] }))} />
        </div>
        <ChoixPuces items={items} valeur={etat.eleveIds} onChoisir={ids => setEtat(x => ({ ...x, eleveIds: ids }))}
          multiple cochesEnTete placeholder="Nom, prénom ou téléphone…" hauteur={220} />
      </Etape>
      <Etape n={2} icon="camera-video" titre="Séances">
        {toutesCochables.length > 0 && (
          <div className="mb-2">
            <BoutonTout tous={toutesCochables.every(id => etat.seanceIds.includes(id))} onClick={() => basculerTout(toutesCochables)}
              libelle={n => (n ? 'Tout décocher' : `Tout cocher (${toutesCochables.length})`)} />
          </div>
        )}
        {SECTIONS_SEANCES.map(sec => {
          const liste = proposees.filter(s => genreSeance(s) === sec.key).sort(ordreTitre)
          if (!liste.length) return null
          const ici = cochables(liste)
          return (
            <div key={sec.key} className="mb-3">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-xs font-extrabold text-slate-500"><i className={`bi bi-${sec.icone} me-1`} />{sec.titre}</span>
                {ici.length > 0 && (
                  <button type="button" onClick={() => basculerTout(ici)} className="text-xs font-bold border-0 bg-transparent p-0 cursor-pointer" style={{ color: '#1d4ed8' }}>
                    {ici.every(id => etat.seanceIds.includes(id)) ? 'Tout décocher' : 'Tout cocher'}
                  </button>
                )}
              </div>
              <div className="rounded-xl overflow-hidden" style={{ border: '1.5px solid #e2e8f0' }}>
                {liste.map(s => {
                  const recus = choisis.filter(e => s.eleves.some(x => x.id === e.id)).length   // élèves choisis déjà dans la séance
                  const dedans = choisis.length > 0 && recus === choisis.length
                  // Ignorés à l'ajout : non admis au code (conduite seule), perfectionnement (code seul)
                  const refuses = conduiteSeule(s) ? choisis.filter(e => !e.admisCode && !e.perfectionnement) : []
                  const perfIgnores = genreSeance(s) === 'code' ? choisis.filter(e => e.perfectionnement) : []
                  const coche = etat.seanceIds.includes(s.id)
                  return (
                    <label key={s.id} className="px-3 py-2 m-0" style={{ display: 'flex', alignItems: 'center', gap: '.75rem', width: '100%', cursor: dedans ? 'default' : 'pointer', borderTop: '1px solid #f1f5f9', background: coche ? '#f0fdf4' : dedans ? '#f8fafc' : '#fff' }}>
                      <input type="checkbox" className="form-check-input m-0" style={{ flexShrink: 0, float: 'none' }} disabled={dedans} checked={coche && !dedans} onChange={() => basculer(s.id)} />
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span className="block text-sm font-bold truncate" style={{ color: dedans ? '#94a3b8' : '#334155' }}>{s.titre}</span>
                        <span className="block text-xs text-slate-500">
                          {s.eleves.length} élève(s) · {s.statut === 'PUBLIE' ? 'Publiée' : 'Brouillon'}
                          {dedans && <b style={{ color: '#475569' }}> · déjà dedans{choisis.length > 1 ? ` (${recus}/${choisis.length})` : ''}</b>}
                          {!dedans && choisis.length > 1 && <b style={{ color: recus ? '#0f766e' : '#64748b' }}> · déjà envoyée à {recus}/{choisis.length}</b>}
                          {etatQuiz(s, dedans) && <b style={{ color: etatQuiz(s, dedans).c }}> · {etatQuiz(s, dedans).t}</b>}
                          {refuses.length > 0 && <b style={{ color: '#b45309' }}> · {refuses.length === choisis.length ? 'non admis au code' : `${refuses.length} non admis au code, ignoré(s)`}</b>}
                          {perfIgnores.length > 0 && <b style={{ color: '#b45309' }}> · {perfIgnores.length === choisis.length ? 'perfectionnement : pas de cours de code' : `${perfIgnores.length} en perfectionnement, ignoré(s)`}</b>}
                        </span>
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>
          )
        })}
      </Etape>
    </FenetreModerne>
  )
}

export default function SeancesMoniteur({ isAdmin = false, lectureSeule = false, onBack, seanceId, onOuvrir, onFermer }) {
  const [seances, setSeances]         = useState([])
  const [recherche, setRecherche]     = useState('')
  const [statutFiltre, setStatutFiltre] = useState('')
  const [rechercheEleve, setRechercheEleve] = useState('')
  const [eleves, setEleves]           = useState([])
  const [loading, setLoading]         = useState(true)
  const [view, setView]               = useState('list')
  const [editId, setEditId]           = useState(null)
  const [form, setForm]               = useState(defaultForm())
  const [saving, setSaving]           = useState(false)
  const [err, setErr]                 = useState('')
  const [selectedSeance, setSelectedSeance] = useState(null)
  const [medias, setMedias] = useState([])   // médiathèque, pour les blocs vidéo et audio
  const [ajoutMedias, setAjoutMedias] = useState(false)   // fenêtre « Ajouter depuis la médiathèque » (plusieurs d'un coup)
  // Élèves déjà dans la séance ouverte : restent proposés (et cochés) même admis au code
  const [dejaDansSeance, setDejaDansSeance] = useState([])
  const [nouveauxSeuls, setNouveauxSeuls] = useState(false)   // seulement les inscrits des 7 derniers jours
  const [ordreFige, setOrdreFige] = useState({ cle: '', ids: [], nbTete: 0 })   // ordre de la liste des élèves (voir cleVue)
  const [coursChoisi, setCoursChoisi] = useState('code')   // « Cours de code » ou « Cours de conduite » (Cours à publier)
  const [formationVue, setFormationVue] = useState('')   // '' : tous ; PERMIS ; PERFECTIONNEMENT (conduite seule)
  const [ajoutMulti, setAjoutMulti] = useState(null)   // { eleveIds: [string], seanceIds: [id] } : un élève dans plusieurs séances d'un coup

  const openCreate = () => {
    setEditId(null)
    setDejaDansSeance([])
    // Nouvelle séance (cours de code par défaut) : tous les élèves du permis cochés, admis au code
    // compris ; pas le perfectionnement (conduite seule)
    setForm({ ...defaultForm(), eleveIds: eleves.filter(e => !e.perfectionnement).map(e => e.id) })
    setCoursChoisi('code')
    setErr('')
    setView('editor')
    onOuvrir?.('nouvelle')
  }

  const openEdit = (s, dejaDansUrl = false) => {
    setCoursChoisi('code')   // le choix de Cours à publier repart sur « Cours de code »
    setEditId(s.id)
    setDejaDansSeance(s.eleves.map(e => e.id))
    setForm({
      titre:     s.titre     || '',
      dateHeure: s.dateHeure ? s.dateHeure.substring(0, 16) : '',
      theme:     s.theme     || '',
      statut:    s.statut    || 'BROUILLON',
      eleveIds:  s.eleves.map(e => e.id),
      blocs:     s.blocs.map(b => ({ ...b, _uploading: false })),
      programme: s.programme || [],
    })
    setErr('')
    setView('editor')
    if (!dejaDansUrl) onOuvrir?.(s.id)
  }

  const load = (premier = false) => {
    setLoading(true)
    const seancesUrl = isAdmin ? '/moniteur/seances?all=true' : '/moniteur/seances'
    Promise.all([
      api('GET', seancesUrl),
      api('GET', '/moniteur/seances/eleves'),
    ]).then(([s, e]) => {
      setSeances(s); setEleves(e)
      // Page rechargée sur …/seances-moniteur/12 : on rouvre cette séance plutôt que la liste
      const ouverte = premier && seanceId && s.find(x => String(x.id) === String(seanceId))
      if (ouverte) openEdit(ouverte, true)
    })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load(true) }, [])
  // Médiathèque (personnel qui édite) : relue à chaque ouverture de l'éditeur, pour voir les derniers ajouts
  useEffect(() => { if (view === 'editor' && !lectureSeule) api('GET', '/medias').then(setMedias).catch(() => setMedias([])) }, [view, seanceId, lectureSeule])

  // Éditeur dans l'URL (…/seances-moniteur/12 ou /nouvelle) : Retour du navigateur ou
  // d'Android revient à la liste ; « nouvelle » ou une séance inconnue montre la liste.
  const fermerEditeur = () => onFermer ? onFermer() : setView('list')
  const enEditeur = view === 'editor' && (!onOuvrir || !!seanceId)

  const setField = (k, v) => setForm(f => ({ ...f, [k]: v }))
  // Programme de code : le titre de la séance est le nom de sa première partie (+ le nombre des autres)
  const setProgramme = programme => { setErr(''); setForm(f => ({ ...f, programme,
    titre: !programme.length ? f.titre
      : libellePartie(programme[0]) + (programme.length > 1 ? ` (+${programme.length - 1} partie${programme.length > 2 ? 's' : ''})` : '') })) }

  const toggleEleve = (id) => {
    if (lectureSeule) return
    setForm(f => ({
      ...f,
      eleveIds: f.eleveIds.includes(id)
        ? f.eleveIds.filter(x => x !== id)
        : [...f.eleveIds, id],
    }))
  }

  const addBloc = (type) => {
    setForm(f => ({
      ...f,
      blocs: [...f.blocs, { typeBloc: type, contenu: '', mediaUrl: '', ordre: f.blocs.length, _uploading: false }],
    }))
  }

  // Plusieurs médias de la médiathèque : un bloc Vidéo ou Audio chacun, à la fin, titre du média en légende
  const ajouterMedias = liste => {
    setForm(f => ({
      ...f,
      blocs: [...f.blocs, ...liste.map((m, k) => ({ typeBloc: m.type, contenu: m.titre, mediaUrl: m.url, ordre: f.blocs.length + k, _uploading: false }))],
    }))
    setAjoutMedias(false)
    toast(liste.length > 1 ? `${liste.length} médias ajoutés à la séance` : 'Média ajouté à la séance')
  }

  const updateBloc = (i, key, val) => {
    setForm(f => {
      const blocs = [...f.blocs]
      blocs[i] = { ...blocs[i], [key]: val }
      return { ...f, blocs }
    })
  }

  const removeBloc = (i) => setForm(f => ({ ...f, blocs: f.blocs.filter((_, idx) => idx !== i) }))

  const moveBloc = (i, dir) => {
    setForm(f => {
      const blocs = [...f.blocs]
      const j = i + dir
      if (j < 0 || j >= blocs.length) return f
      ;[blocs[i], blocs[j]] = [blocs[j], blocs[i]]
      return { ...f, blocs }
    })
  }

  const handleUpload = async (i, file, type) => {
    updateBloc(i, '_uploading', true)
    try {
      const res = await uploadFile(`/moniteur/upload/${type}`, file)
      updateBloc(i, 'mediaUrl', res.url)
    } catch (e) {
      setErr('Erreur upload : ' + e.message)
    } finally {
      updateBloc(i, '_uploading', false)
    }
  }

  const handleSave = async (statut) => {
    if (!form.programme.length && !form.blocs.length) {
      if (!editId) { setErr('Ajoutez au moins une partie de cours ou un contenu'); return }
      // Séance existante entièrement vidée (cours et contenus retirés) : on la supprime
      if (!(await confirmer({ titre: 'Supprimer cette séance ?', ton: 'danger', icone: 'trash3-fill', libelle: 'Supprimer la séance',
        message: "Vous avez retiré tous ses cours et contenus : elle sera supprimée et ses élèves ne la verront plus. Les résultats de son quiz seront aussi effacés." }))) return
      setSaving(true); setErr('')
      try { await api('DELETE', `/moniteur/seances/${editId}`); toast('Séance supprimée'); load(); fermerEditeur() }
      catch (e) { setErr(e.message) }
      finally { setSaving(false) }
      return
    }
    const titre = form.titre.trim() || 'Séance de cours'
    setSaving(true); setErr('')
    try {
      // Cours de code : les élèves en perfectionnement cochés auparavant en sont retirés
      const eleveIds = seanceConduite ? form.eleveIds : form.eleveIds.filter(id => !eleves.some(e => e.id === id && e.perfectionnement))
      const payload = { ...form, eleveIds, titre, statut, blocs: form.blocs.map((b, i) => ({ ...b, ordre: i })) }
      if (editId) await api('PUT',  `/moniteur/seances/${editId}`, payload)
      else        await api('POST', '/moniteur/seances', payload)
      load()
      fermerEditeur()
    } catch (e) { setErr(e.message) }
    finally { setSaving(false) }
  }

  const handleDelete = async (id) => {
    if (!(await confirmer({ titre: 'Supprimer cette séance ?', ton: 'danger', libelle: 'Supprimer', message: 'Cette action est définitive.' }))) return
    await api('DELETE', `/moniteur/seances/${id}`)
    load()
  }


  if (loading) return (
    <div className="bg-white rounded-2xl" style={{ boxShadow: '0 2px 12px rgba(15,34,64,.07)' }}><ListeChargement /></div>
  )

  /* ── ÉDITEUR ── */
  /* Séance publiée par l'administration, ouverte par un moniteur : il n'y coche que ses élèves
     (nouvel inscrit, élève oublié) ; le contenu reste celui de l'administration. */
  const partagee = !isAdmin && !!editId && !!seances.find(x => x.id === editId)?.parAdministration
  const contenuFige = lectureSeule || partagee
  const handleMesEleves = async () => {
    setSaving(true); setErr('')
    try {
      await api('PATCH', `/moniteur/seances/${editId}/eleves`, { eleveIds: form.eleveIds })
      toast('Vos élèves sont enregistrés dans la séance'); load(); fermerEditeur()
    } catch (e) { setErr(e.message) }
    finally { setSaving(false) }
  }
  /* Élèves assignables : un élève admis au code n'est plus proposé pour une séance, sauf s'il y
     était déjà (il reste coché quand on ajoute de nouveaux élèves) ; puis filtre de recherche. */
  /* Élèves admis au code : plus proposés pour une séance de code, mais bien pour la conduite (séance
     qui contient un cours de conduite, ou « Cours de conduite » choisi dans Cours à publier). */
  /* Règle de l'auto-école : les cours de code sont pour tous les élèves (admis au code compris) ;
     les cours de conduite seulement pour les élèves admis au code, et ceux en perfectionnement (déjà
     titulaires du permis). Séance de conduite : elle contient un cours de conduite, ou « Cours de
     conduite » est choisi dans Cours à publier. Un élève déjà dans la séance reste affiché. */
  const seanceConduite = coursChoisi === 'conduite' || form.programme.some(p => p.chapitre.startsWith('conduite-'))
  const peutConduite = e => e.admisCode || e.perfectionnement
  // Cours de code : le perfectionnement (conduite seule) n'est pas proposé, même s'il y était déjà
  const elevesAssignables = seanceConduite ? eleves.filter(e => peutConduite(e) || dejaDansSeance.includes(e.id)) : eleves.filter(e => !e.perfectionnement)
  const nonProposes = eleves.length - elevesAssignables.length
  // Passage à la conduite : les élèves cochés qui n'y ont pas droit sont décochés
  const choisirCours = k => {
    setCoursChoisi(k)
    if (k === 'conduite') {
      setOrdreFige(o => ({ ...o, cle: '' }))
      setForm(f => ({ ...f, eleveIds: f.eleveIds.filter(id => dejaDansSeance.includes(id) || eleves.some(e => e.id === id && peutConduite(e))) }))
    }
  }
  const deLaFormation = (e, f) => !f || (f === 'PERFECTIONNEMENT') === !!e.perfectionnement
  // Formation choisie : les raccourcis (classes, nouveaux) ne portent que sur elle
  const elevesFormation = elevesAssignables.filter(e => deLaFormation(e, formationVue))
  const nbNouveaux = elevesFormation.filter(e => inscritCetteSemaine(e.dateInscription)).length
  // Cochés de l'autre formation : masqués par le filtre mais toujours dans la séance
  const cochesMasques = formationVue ? elevesAssignables.filter(e => !deLaFormation(e, formationVue) && form.eleveIds.includes(e.id)).length : 0
  const nbPerf = elevesAssignables.filter(e => e.perfectionnement).length
  const elevesVisibles = elevesAssignables.filter(e => correspond([e.nom, e.telephone], rechercheEleve)
    && (!nouveauxSeuls || inscritCetteSemaine(e.dateInscription)) && deLaFormation(e, formationVue))
  // Élèves cochés toujours en tête de liste, puis les autres (ordre d'origine conservé dans chaque groupe)
  /* Ordre de la liste figé pendant qu'on coche : les cochés sont en tête à l'ouverture (ou après un
     changement de filtre, de recherche ou de séance), puis un élève coché ou décoché reste à sa place.
     Sinon il remontait en tête à chaque clic et il fallait redescendre chercher le suivant. */
  const cleVue = `${editId ?? 'nouvelle'}|${elevesVisibles.map(e => e.id).join(',')}`
  if (ordreFige.cle !== cleVue) {
    const coches = elevesVisibles.filter(e => form.eleveIds.includes(e.id)).map(e => e.id)
    setOrdreFige({ cle: cleVue, ids: [...coches, ...elevesVisibles.filter(e => !form.eleveIds.includes(e.id)).map(e => e.id)], nbTete: coches.length })
  }
  const parId = Object.fromEntries(elevesVisibles.map(e => [e.id, e]))
  const elevesTries = ordreFige.cle === cleVue ? ordreFige.ids.map(id => parId[id]).filter(Boolean) : elevesVisibles
  const nbTete = ordreFige.cle === cleVue ? ordreFige.nbTete : 0
  // Cocher ou décocher d'un coup : les groupes « déjà cochés / autres » sont recalculés
  const regrouper = () => setOrdreFige(o => ({ ...o, cle: '' }))
  const toutCocher = coche => { regrouper(); setForm(f => {
    const ids = new Set(f.eleveIds)
    elevesVisibles.forEach(e => coche ? ids.add(e.id) : ids.delete(e.id))
    return { ...f, eleveIds: [...ids] }
  }) }
  const carte = { boxShadow: '0 2px 12px rgba(15,34,64,.07)', border: '1px solid #eef2f7' }
  const BLOCS = [
    { type: 'TEXTE', label: 'Texte', icon: 'pencil-fill',       color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
    { type: 'IMAGE', label: 'Image', icon: 'image-fill',        color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
    { type: 'VIDEO', label: 'Vidéo', icon: 'camera-video-fill', color: '#dc2626', bg: '#fef2f2', border: '#fecaca' },
    { type: 'AUDIO', label: 'Audio', icon: 'music-note-beamed', color: '#9333ea', bg: '#fdf4ff', border: '#e9d5ff' },
  ]

  /* ── ÉDITEUR : même style que les fenêtres modernes (en-tête bleu nuit souligné d'or, cartes à bandeau) ── */
  if (enEditeur) return (
    <div data-saisie style={{ fontFamily: 'Inter, system-ui, sans-serif' }} className="space-y-5">

      <div style={{ marginBottom: '1rem' }}>
        <button onClick={fermerEditeur} className="btn-retour">
          <span className="btn-retour-icone"><i className="bi bi-arrow-left" /></span>
          Séances
        </button>
      </div>

      {/* En-tête : titre de la séance et actions Brouillon / Publier */}
      <div className="rounded-2xl overflow-hidden"
        style={{ background: 'linear-gradient(135deg,#0f2240 0%,#1e3a5f 60%,#2a4f7c 100%)', borderBottom: '3px solid #d4a017', boxShadow: '0 8px 28px rgba(15,34,64,.22)' }}>
        <div className="px-5 sm:px-6 py-5 flex flex-wrap items-center gap-4">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg,#d4a017,#f0bb2a)', color: '#1e3a5f' }}>
            <i className="bi bi-camera-video-fill" style={{ fontSize: '1.25rem' }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-bold uppercase tracking-widest" style={{ color: '#f0bb2a' }}>
              {lectureSeule ? 'Consultation de la séance' : partagee ? 'Séance de l’administration · ajoutez vos élèves' : editId ? 'Modifier la séance' : 'Nouvelle séance'}
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-white leading-tight truncate">
              {form.titre.trim() || 'Séance sans titre'}
            </div>
            <div className="text-xs mt-0.5" style={{ color: '#bfdbfe' }}>
              {form.eleveIds.length} élève{form.eleveIds.length > 1 ? 's' : ''} · {form.programme.length} partie{form.programme.length > 1 ? 's' : ''} de cours · {form.blocs.length} bloc{form.blocs.length > 1 ? 's' : ''} de contenu
            </div>
          </div>
          {partagee && (
            <button className="flex items-center justify-center gap-2 text-sm font-extrabold px-5 border-0 cursor-pointer w-full sm:w-auto"
              style={{ minHeight: 42, borderRadius: 999, background: 'linear-gradient(135deg,#d4a017,#f0bb2a)', color: '#1e3a5f', boxShadow: '0 4px 14px rgba(212,160,23,.35)' }}
              disabled={saving} onClick={handleMesEleves}>
              {saving ? <div className="w-4 h-4 border-2 border-[#1e3a5f]/30 border-t-[#1e3a5f] rounded-full animate-spin" /> : <i className="bi bi-person-check-fill" />}
              Enregistrer mes élèves
            </button>
          )}
          {!contenuFige && <div className="grid grid-cols-2 sm:flex gap-2 w-full sm:w-auto">
            <button
              className="flex items-center justify-center gap-2 text-sm font-bold px-5 border-0 cursor-pointer transition-all hover:-translate-y-0.5"
              style={{ minHeight: 42, borderRadius: 999, background: 'rgba(255,255,255,.14)', color: '#fff', border: '1.5px solid rgba(255,255,255,.25)' }}
              disabled={saving}
              onClick={() => handleSave('BROUILLON')}
            >
              {saving ? <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> : <i className="bi bi-save" />}
              Brouillon
            </button>
            <button
              className="flex items-center justify-center gap-2 text-sm font-extrabold px-5 border-0 cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-lg"
              style={{ minHeight: 42, borderRadius: 999, background: 'linear-gradient(135deg,#d4a017,#f0bb2a)', color: '#1e3a5f', boxShadow: '0 4px 14px rgba(212,160,23,.35)' }}
              disabled={saving}
              onClick={() => handleSave('PUBLIE')}
            >
              <i className="bi bi-send-fill" />
              Publier
            </button>
          </div>}
        </div>
      </div>

      {err && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium"
          style={{ background: '#fee2e2', color: '#b91c1c' }}>
          <i className="bi bi-exclamation-circle-fill" />
          {err}
        </div>
      )}

      {/* grid-cols-1 : sur téléphone la colonne garde la largeur de l'écran ; sans elle, le texte le
          plus long d'un menu déroulant (chapitres) élargissait toute la colonne au-delà du bord droit */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="space-y-5 min-w-0">
          {/* Élèves assignés */}
          <div className="bg-white rounded-2xl overflow-hidden" style={carte}>
            <EnteteListe icone="people-fill" titre={partagee ? 'Mes élèves' : 'Élèves'} sousTitre={partagee ? 'Cochez ceux qui doivent voir cette séance' : 'Qui verra la séance'}
              nombre={`${partagee ? elevesAssignables.filter(e => form.eleveIds.includes(e.id)).length : form.eleveIds.length}/${elevesAssignables.length}`} />
            {eleves.length > 0 && (
              <div className="px-4 pt-4 pb-2 space-y-2" style={{ borderBottom: '1px solid #eef2f7' }}>
                <div className="flex"><Recherche value={rechercheEleve} onChange={setRechercheEleve} placeholder="Nom ou téléphone…" /></div>
                {!lectureSeule && <div className="flex gap-2">
                  <button type="button" onClick={() => toutCocher(true)} className="filtre filtre-bouton" style={{ minHeight: 34, fontSize: '.8rem' }}>
                    <i className="bi bi-check2-all" />Tous
                  </button>
                  <button type="button" onClick={() => toutCocher(false)} className="filtre filtre-bouton" style={{ minHeight: 34, fontSize: '.8rem' }}>
                    <i className="bi bi-x-lg" />Aucun
                  </button>
                </div>}
                {/* Permis et perfectionnement (conduite seule) séparés : « Tous » et « Aucun » n'agissent que sur le groupe affiché */}
                {nbPerf > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {[['', 'Toutes formations', 'people', elevesAssignables.length], ['PERMIS', 'Permis', 'signpost-2', elevesAssignables.length - nbPerf],
                      ['PERFECTIONNEMENT', 'Perfectionnement', 'car-front-fill', nbPerf]].map(([v, l, ic, n]) => (
                      <button key={v || 'tous'} type="button" onClick={() => setFormationVue(v)} aria-pressed={formationVue === v}
                        className="filtre filtre-bouton" style={{ minHeight: 34, fontSize: '.8rem',
                          ...(formationVue === v ? (v === 'PERFECTIONNEMENT' ? { background: '#f5f3ff', borderColor: '#7c3aed', color: '#6d28d9' } : { background: '#eff6ff', borderColor: '#1e3a5f', color: '#1e3a5f' }) : {}) }}>
                        <i className={`bi bi-${formationVue === v ? 'check-circle-fill' : ic}`} />{l} · {n}
                      </button>
                    ))}
                  </div>
                )}
                {/* Classes : un clic coche tous les élèves proposés de la classe */}
                {!lectureSeule && (
                  <BoutonsClasses proposes={elevesFormation.map(e => e.id)} formation={formationVue}
                    onCocher={ids => { regrouper(); setForm(f => ({ ...f, eleveIds: [...new Set([...f.eleveIds, ...ids])] })) }} />
                )}
                {/* Séance pour un seul groupe : ne garder cochés que ses élèves */}
                {cochesMasques > 0 && !lectureSeule && (
                  <div className="text-xs font-semibold px-3 py-2 rounded-lg" style={{ background: '#fef3c7', color: '#b45309' }}>
                    <i className="bi bi-exclamation-triangle-fill me-1" />{cochesMasques} élève{cochesMasques > 1 ? 's' : ''} {formationVue === 'PERFECTIONNEMENT' ? 'du permis' : 'en perfectionnement'} {cochesMasques > 1 ? 'restent cochés' : 'reste coché'} dans cette séance
                  </div>
                )}
                {formationVue && !lectureSeule && (
                  <button type="button" className="filtre filtre-bouton" style={{ minHeight: 34, fontSize: '.8rem' }}
                    onClick={() => { regrouper(); setForm(f => ({ ...f, eleveIds: [
                      ...f.eleveIds.filter(id => elevesAssignables.some(e => e.id === id && deLaFormation(e, formationVue))),
                    ] })) }}>
                    <i className="bi bi-funnel-fill" />Ne garder cochés que {formationVue === 'PERFECTIONNEMENT' ? 'le perfectionnement' : 'le permis'}
                  </button>
                )}
                {/* Inscrits des 7 derniers jours : « Tous » ne coche alors que ceux-là */}
                {nbNouveaux > 0 && (
                  <button type="button" onClick={() => setNouveauxSeuls(x => !x)} className="filtre filtre-bouton"
                    style={{ minHeight: 34, fontSize: '.8rem', ...(nouveauxSeuls ? { background: '#fef3c7', borderColor: '#d4a017', color: '#b45309' } : {}) }}>
                    <i className={`bi bi-${nouveauxSeuls ? 'check-circle-fill' : 'calendar-week'}`} />Nouveaux cette semaine · {nbNouveaux}
                  </button>
                )}
                {/* Nouvelle séance (tout le monde est coché par défaut) : séance réservée aux nouveaux */}
                {nouveauxSeuls && !editId && !lectureSeule && (
                  <button type="button" className="filtre filtre-bouton" style={{ minHeight: 34, fontSize: '.8rem' }}
                    onClick={() => { regrouper(); setForm(f => ({ ...f, eleveIds: elevesFormation.filter(e => inscritCetteSemaine(e.dateInscription)).map(e => e.id) })) }}>
                    <i className="bi bi-funnel-fill" />Ne cocher que les nouveaux
                  </button>
                )}
              </div>
            )}
            {seanceConduite && (
              <div className="px-4 py-2 text-xs font-semibold" style={{ background: '#f0fdf4', color: '#15803d', borderBottom: '1px solid #eef2f7' }}>
                <i className="bi bi-car-front-fill me-1" />Cours de conduite : seuls les élèves admis au code (et en perfectionnement) sont proposés
                {nonProposes > 0 && <span className="font-normal text-slate-500"> · {nonProposes} sans code réussi non proposé{nonProposes > 1 ? 's' : ''}</span>}
              </div>
            )}
            {/* Téléphone : liste haute (2/3 de l'écran) pour cocher sans faire défiler sans cesse ; ordinateur : 340 px */}
            <div className="liste-eleves-seance" style={{ overflowY: 'auto', overscrollBehavior: 'contain' }}>
              {elevesAssignables.length === 0 ? (
                <ListeVide texte="Aucun élève enregistré" icone="people" />
              ) : elevesVisibles.length === 0 ? (
                <ListeVide texte="Aucun élève trouvé" icone="search" />
              ) : (
                elevesTries.map((e, i) => {
                  const checked = form.eleveIds.includes(e.id)
                  const mots = (e.nom || '').split(' '), nom = mots.pop(), prenom = mots.join(' ')   // « Prénom Nom »
                  // Intertitre au début de chaque groupe : « Cochés · N », puis « Non cochés · N »
                  // Deux groupes fixes : déjà cochés à l'ouverture, puis les autres (cochés ou non depuis)
                  const enTete = i < nbTete
                  const intertitre = i === 0 && nbTete > 0 ? `Déjà cochés · ${nbTete}`
                    : i === nbTete ? `${nbTete > 0 ? 'Autres élèves' : 'Élèves'} · ${elevesTries.length - nbTete}` : null
                  return (
                    <Fragment key={e.id}>
                    {intertitre && (
                      <div className="px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-wider"
                        style={{ background: enTete ? '#fef3c7' : '#f1f5f9', color: enTete ? '#b45309' : '#64748b', position: 'sticky', top: 0, zIndex: 1 }}>
                        <i className={`bi bi-${enTete ? 'check-circle-fill' : 'people'} me-1`} />{intertitre}
                      </div>
                    )}
                    <div
                      className="flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors hover:bg-slate-50"
                      style={{ background: checked ? '#fffbeb' : '#fff', borderBottom: '1px solid #f1f5f9' }}
                      onClick={() => toggleEleve(e.id)}
                    >
                      <AvatarRond prenom={prenom} nom={nom} taille={34} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-bold truncate" style={{ color: '#1e3a5f' }}>{e.nom}</div>
                        {(e.telephone || e.email) && <div className="text-xs text-slate-500 truncate"><span className="font-semibold">{e.telephone ? afficherTelephone(e.telephone) : e.email}</span>{e.perfectionnement && <span className="font-bold" style={{ color: '#7c3aed' }}> · Perfectionnement (conduite seule)</span>}{e.admisCode && <span className="font-bold" style={{ color: '#15803d' }}> · Admis au code</span>}</div>}
                        {inscritCetteSemaine(e.dateInscription) && (
                          <span className="inline-block mt-0.5 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full" style={{ background: '#fef3c7', color: '#b45309' }}>
                            NOUVEAU · inscrit le {e.dateInscription.slice(8, 10)}/{e.dateInscription.slice(5, 7)}
                          </span>
                        )}
                      </div>
                      <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 transition-all"
                        style={{ border: `2px solid ${checked ? '#d4a017' : '#cbd5e1'}`, background: checked ? 'linear-gradient(135deg,#d4a017,#f0bb2a)' : '#fff' }}>
                        {checked && <i className="bi bi-check-lg" style={{ color: '#1e3a5f', fontSize: '.75rem' }} />}
                      </div>
                    </div>
                    </Fragment>
                  )
                })
              )}
            </div>
          </div>
        </div>

        {/* Cours de code publiés, résultats du quiz, puis contenu libre */}
        <div className="lg:col-span-2 space-y-5 min-w-0">
          {/* Secrétariat : tout reste lisible (vidéos et audios compris), rien n'est modifiable */}
          <fieldset disabled={contenuFige} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
            <ChoixProgramme programme={form.programme} onChange={setProgramme} onCours={choisirCours}
              dateHeure={form.dateHeure} onDateHeure={v => setField('dateHeure', v)} />
          </fieldset>
          {editId && (seances.find(x => x.id === editId)?.programme || []).length > 0 && <ResultatsQuiz key={`${editId}-${partagee}`} seanceId={editId} mesEleves={partagee} />}
          <fieldset disabled={contenuFige} className="bg-white rounded-2xl overflow-hidden" style={{ ...carte, padding: 0, margin: 0, minWidth: 0 }}>
            <EnteteListe icone="layout-text-window-reverse" titre="Contenu pédagogique" sousTitre="Texte, image, vidéo, audio" nombre={form.blocs.length} />

            <div className="p-5">
              {form.blocs.length === 0 && (
                <ListeVide texte="Ajoutez des blocs de contenu avec les boutons ci-dessous" icone="plus-square" />
              )}

              {form.blocs.map((bloc, i) => (
                <BlocEditor key={i} bloc={bloc} index={i} total={form.blocs.length}
                  onUpdate={updateBloc} onRemove={removeBloc}
                  onMove={moveBloc} onUpload={handleUpload} medias={medias} />
              ))}

              {!contenuFige && <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 mt-2 pt-4 border-t border-slate-100">
                {BLOCS.map(b => (
                  <button key={b.type} type="button" onClick={() => addBloc(b.type)}
                    className="flex items-center justify-center gap-1.5 text-sm font-bold px-4 cursor-pointer transition-all hover:-translate-y-0.5 whitespace-nowrap"
                    style={{ minHeight: 40, borderRadius: 999, background: b.bg, color: b.color, border: `1.5px solid ${b.border}` }}>
                    <i className={`bi bi-${b.icon}`} />+ {b.label}
                  </button>
                ))}
                {/* Plusieurs vidéos et audios d'un coup, choisis par thème et par langue */}
                <button type="button" onClick={() => setAjoutMedias(true)}
                  className="col-span-2 flex items-center justify-center gap-1.5 text-sm font-bold px-4 cursor-pointer transition-all hover:-translate-y-0.5 whitespace-nowrap"
                  style={{ minHeight: 40, borderRadius: 999, background: '#fffbeb', color: '#a16207', border: '1.5px solid #fde68a' }}>
                  <i className="bi bi-collection-play-fill" />+ Plusieurs depuis la médiathèque
                </button>
              </div>}
              {ajoutMedias && <AjoutMediatheque medias={medias} dejaDansSeance={form.blocs.map(b => b.mediaUrl).filter(Boolean)}
                onAjouter={ajouterMedias} onFermer={() => setAjoutMedias(false)} />}
            </div>
          </fieldset>
        </div>
      </div>
    </div>
  )

  /* ── LISTE ── */
  const q = recherche.trim()
  const visibles = seances.filter(s =>
    (!statutFiltre || s.statut === statutFiltre)
    && correspond([s.titre, THEME_MAP[s.theme] || s.theme], q))


  /* Une ligne de séance (titre, date, élèves, cours, statut et actions). */
  const ligneSeance = s => {
              const isPub = s.statut === 'PUBLIE'
              return (
                <div key={s.id} onClick={() => openEdit(s)} title="Ouvrir la séance"
                  className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 px-5 py-4 transition-colors hover:bg-slate-50 cursor-pointer"
                  style={{ borderBottom: '1.5px solid #dbe2ec' }}>
                  <div className="flex items-center gap-4 flex-1 min-w-0">

                  <div className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ background: 'linear-gradient(135deg,#1e3a5f,#2a4f7c)', color: '#f0bb2a' }}>
                    <i className="bi bi-camera-video-fill" style={{ fontSize: '1rem' }} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-sm truncate" style={{ color: '#1e3a5f' }}>{s.titre}</div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1" style={{ fontSize: '.75rem', color: '#64748b' }}>
                      {s.theme && <span>{THEME_MAP[s.theme] || s.theme}</span>}
                      {s.dateHeure && (
                        <span className="flex items-center gap-1">
                          <i className="bi bi-calendar3" />
                          {new Date(s.dateHeure).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <i className="bi bi-people" />
                        {s.eleves.length} élève{s.eleves.length > 1 ? 's' : ''}
                      </span>
                      {(s.programme || []).length > 0 && (
                        <span className="flex items-center gap-1 font-bold" style={{ color: '#a16207' }}>
                          <i className="bi bi-signpost-split" />
                          {s.programme.length} partie{s.programme.length > 1 ? 's' : ''} de cours · quiz
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <i className="bi bi-layers" />
                        {s.blocs.length} bloc{s.blocs.length > 1 ? 's' : ''}
                      </span>
                    </div>
                  </div>
                  </div>

                  {/* Statut et actions : sous le titre sur téléphone, à droite sur ordinateur */}
                  <div className="flex items-center justify-between sm:justify-end gap-2 flex-shrink-0">
                    {!isAdmin && s.parAdministration
                      ? <Pastille couleur="#7c3aed" fond="#ede9fe">Par l’administration</Pastille>
                      : <Pastille couleur={isPub ? '#15803d' : '#a16207'} fond={isPub ? '#dcfce7' : '#fef9c3'}>{isPub ? 'Publié' : 'Brouillon'}</Pastille>}
                    <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                      {lectureSeule
                        ? <BoutonRond title="Consulter" icon="eye-fill" couleur="#2563eb" fond="#eff6ff" onClick={() => openEdit(s)} />
                        : !isAdmin && s.parAdministration
                        ? <BoutonRond title="Ajouter mes élèves" icon="person-plus-fill" couleur="#7c3aed" fond="#f5f3ff" onClick={() => openEdit(s)} />
                        : <>
                          <BoutonRond title="Modifier" icon="pencil-fill" couleur="#2563eb" fond="#eff6ff" onClick={() => openEdit(s)} />
                          <BoutonRond title="Supprimer" icon="trash-fill" couleur="#b91c1c" fond="#fee2e2" onClick={() => handleDelete(s.id)} />
                        </>}
                    </div>
                  </div>
                </div>
              )
  }

  return (
    <div style={{ fontFamily: 'Inter, system-ui, sans-serif' }} className="space-y-5">

      {/* En-tête : comme « Mes élèves », Retour puis directement la recherche avec le bouton d'ajout */}
      {onBack && (
        <div style={{ marginBottom: '1rem' }}>
          <button onClick={onBack} className="btn-retour">
            <span className="btn-retour-icone"><i className="bi bi-arrow-left" /></span>
            Retour
          </button>
        </div>
      )}
      <BarreFiltres>
        <Recherche value={recherche} onChange={setRecherche} placeholder="Titre ou thème de la séance…" />
        <Filtre icone="flag" value={statutFiltre} onChange={setStatutFiltre}>
          <option value="">Tous les statuts</option>
          <option value="PUBLIE">Publié</option>
          <option value="BROUILLON">Brouillon</option>
        </Filtre>
        {!lectureSeule && (
          <button type="button" className="filtre filtre-bouton" onClick={() => setAjoutMulti({ eleveIds: [], seanceIds: [] })}
            title="Ajouter un ou plusieurs élèves à plusieurs séances en une fois">
            <i className="bi bi-person-plus" />Ajouter à plusieurs séances
          </button>
        )}
        {!lectureSeule && <BoutonAjout onClick={openCreate}>Séance</BoutonAjout>}
      </BarreFiltres>
      {ajoutMulti && <AjoutPlusieursSeances etat={ajoutMulti} setEtat={setAjoutMulti} eleves={eleves} seances={seances} isAdmin={isAdmin}
        onFait={() => { setAjoutMulti(null); load() }} />}

      {/* Séances rangées par type : cours de code, cours de conduite (et les deux mélangés) */}
      {visibles.length === 0 ? (
        <div className="bg-white rounded-2xl overflow-hidden" style={{ boxShadow: '0 2px 12px rgba(15,34,64,.07)', border: '1px solid #eef2f7' }}>
          <EnteteListe icone="camera-video-fill" titre="Séances de cours" sousTitre="Contenu partagé avec vos élèves" nombre={0} />
          <ListeVide texte={q || statutFiltre ? 'Aucune séance trouvée' : 'Aucune séance créée · cliquez sur « + Séance » pour commencer'} icone="camera-video" />
        </div>
      ) : SECTIONS_SEANCES.map(sec => {
        const liste = visibles.filter(s => genreSeance(s) === sec.key)
        if (!liste.length) return null
        return (
          <div key={sec.key} className="bg-white rounded-2xl overflow-hidden" style={{ boxShadow: '0 2px 12px rgba(15,34,64,.07)', border: '1px solid #eef2f7' }}>
            <EnteteListe icone={sec.icone} titre={sec.titre} sousTitre={sec.sousTitre} nombre={liste.length} />
            <div>{liste.map(ligneSeance)}</div>
          </div>
        )
      })}
    </div>
  )
}
