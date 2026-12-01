package sn.autoecole.service;

import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.autoecole.dto.EleveRequest;
import sn.autoecole.entity.Eleve;
import sn.autoecole.entity.Moniteur;
import sn.autoecole.entity.Paiement;
import sn.autoecole.entity.User;
import sn.autoecole.enums.TypeFormation;
import sn.autoecole.enums.CategoriePermis;
import sn.autoecole.enums.RoleUser;
import sn.autoecole.enums.StatutEleve;
import sn.autoecole.enums.StatutPaiement;
import sn.autoecole.enums.TypePaiement;
import sn.autoecole.enums.MoyenPaiement;
import sn.autoecole.util.Telephones;
import sn.autoecole.exception.BusinessException;
import sn.autoecole.exception.ResourceNotFoundException;
import sn.autoecole.repository.EleveRepository;
import sn.autoecole.repository.LeconRepository;
import sn.autoecole.repository.MoniteurRepository;
import sn.autoecole.repository.PaiementRepository;
import sn.autoecole.repository.UserRepository;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Transactional
public class EleveService {

    private final EleveRepository    eleveRepository;
    private final BureauService      bureauService;
    private final MoniteurRepository moniteurRepository;
    private final UserRepository     userRepository;
    private final PaiementRepository paiementRepository;
    private final LeconRepository    leconRepository;
    private final PasswordEncoder    passwordEncoder;
    private final DocumentEleveService documentService;

    public List<Eleve> listerTous() {
        return eleveRepository.findByArchiveFalse();
    }

    public List<Eleve> listerArchives() {
        return eleveRepository.findByArchiveTrueOrderByDateArchivageDescIdDesc();
    }

    public Eleve trouverParId(Long id) {
        return eleveRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Élève", id));
    }

    public List<Eleve> rechercher(String terme) {
        return eleveRepository.rechercherActifs(terme);
    }

    public List<Eleve> listerParStatut(StatutEleve statut) {
        return eleveRepository.findByStatutAndArchiveFalse(statut);
    }

    public List<Eleve> listerParCategorie(CategoriePermis categorie) {
        return eleveRepository.findByCategoriePermisAndArchiveFalse(categorie);
    }

    public List<Eleve> listerParSite(String site) {
        return eleveRepository.findBySiteAndArchiveFalse(site);
    }

    private static String formule(String f) {
        return f == null || f.isBlank() ? null : f.trim();
    }

    /** Un numéro identifie un seul élève : c'est son identifiant de connexion. */
    private String verifierTelephone(String telephone, Long idActuel) {
        String tel = Telephones.normaliser(telephone);
        if (tel == null) return null;
        (idActuel == null ? eleveRepository.findFirstByTelephone(tel) : eleveRepository.findFirstByTelephoneAndIdNot(tel, idActuel))
                .ifPresent(e -> { throw new BusinessException("Ce numéro de téléphone est déjà celui de l'élève "
                        + e.getPrenom() + " " + e.getNom()); });
        return tel;
    }

    public Eleve creer(EleveRequest request) {
        String telephone = verifierTelephone(request.getTelephone(), null);
        if (request.getMontantTotal() != null && request.getMontantAvance() != null
                && request.getMontantAvance().compareTo(request.getMontantTotal()) > 0) {
            throw new BusinessException("L'acompte ne peut pas dépasser le montant total");
        }
        if (request.getNumeroCni() != null && !request.getNumeroCni().isBlank()) {
            eleveRepository.findByNumeroCni(request.getNumeroCni()).ifPresent(e -> {
                throw new BusinessException("Un élève avec ce numéro CNI existe déjà: " + request.getNumeroCni());
            });
        }
        Eleve eleve = Eleve.builder()
                .nom(request.getNom())
                .prenom(request.getPrenom())
                .dateNaissance(request.getDateNaissance())
                .telephone(telephone)
                .adresse(request.getAdresse())
                .site(bureauService.pourEleve(request.getSite(), null))
                .lieuInscription(bureauService.lieu(request.getLieuInscription() != null ? request.getLieuInscription() : request.getSite()))
                .numeroCni(request.getNumeroCni())
                .photoUrl(request.getPhotoUrl())
                .montantTotal(request.getMontantTotal())
                .formule(formule(request.getFormule()))
                .categoriePermis(request.getCategoriePermis())
                .dateInscription(request.getDateInscription() != null ? request.getDateInscription() : LocalDate.now())
                .statut(request.getStatut() != null ? request.getStatut() : StatutEleve.EN_COURS)
                .docCertResidence(request.isDocCertResidence())
                .docCniLegalisee(request.isDocCniLegalisee())
                .docGroupeSanguin(request.isDocGroupeSanguin())
                .docVisiteMedicale(request.isDocVisiteMedicale())
                .docPhotos(request.isDocPhotos())
                .docTimbre(request.isDocTimbre())
                .docEnrolement(request.isDocEnrolement())
                .docDelivrance(request.isDocDelivrance())
                .build();
        eleve.setMoniteur(resolveMoniteur(request.getMoniteurId()));
        appliquerFormation(eleve, request);
        Eleve saved = eleveRepository.save(eleve);
        creerCompteParDefaut(saved);
        if (request.getMontantAvance() != null && request.getMontantAvance().compareTo(BigDecimal.ZERO) > 0) {
            paiementRepository.save(Paiement.builder()
                    .date(saved.getDateInscription())
                    .montant(request.getMontantAvance())
                    .eleve(saved)
                    .typePaiement(TypePaiement.TRANCHE_1)
                    .statut(StatutPaiement.PAYE)
                    .moyenPaiement(request.getMoyenAcompte() != null ? request.getMoyenAcompte() : MoyenPaiement.ESPECES)
                    .description("Acompte versé à l'inscription")
                    .build());
        }
        return saved;
    }

    /**
     * Identifiants à communiquer dans le message de bienvenue : crée le compte de l'élève
     * s'il n'existe pas, sinon remplace son mot de passe. Renvoie le mot de passe en clair
     * (seul moment où il est connu — il n'est stocké que haché).
     */
    public Map<String, Object> genererIdentifiants(Long id) {
        Eleve eleve = trouverParId(id);
        if (eleve.isArchive()) {
            throw new BusinessException("Élève archivé : réactivez-le avant de lui envoyer ses identifiants");
        }
        if (eleve.getTelephone() == null) {
            throw new BusinessException("Renseignez le téléphone de l'élève : il sert d'identifiant de connexion");
        }
        String motDePasse = motDePasseAleatoire();
        Optional<User> existant = userRepository.findByEmailIgnoreCase(eleve.getTelephone());
        User user = existant.orElseGet(() -> User.builder()
                .nom(eleve.getPrenom() + " " + eleve.getNom())
                .email(eleve.getTelephone())
                .role(RoleUser.ELEVE)
                .build());
        if (user.getRole() != RoleUser.ELEVE) {
            throw new BusinessException("Cet identifiant appartient à un compte " + user.getRole() + ", pas à un élève");
        }
        user.setMotDePasse(passwordEncoder.encode(motDePasse));
        user.debloquer();   // nouveaux identifiants : le compte bloqué repart à zéro
        userRepository.save(user);
        return Map.of("identifiant", user.getEmail(), "motDePasse", motDePasse, "compteCree", existant.isEmpty());
    }

    /* 8 caractères sans ambiguïté de lecture (pas de 0/O, 1/l/I) : il sera recopié depuis WhatsApp. */
    private static final String ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private static String motDePasseAleatoire() {
        StringBuilder sb = new StringBuilder(8);
        for (int i = 0; i < 8; i++) sb.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        return sb.toString();
    }

    /** Le message de bienvenue (identifiants) vient de partir sur WhatsApp : la fiche le retient. */
    public Eleve noterBienvenueEnvoyee(Long id, String par) {
        Eleve eleve = trouverParId(id);
        eleve.setBienvenueEnvoyeeLe(LocalDateTime.now());
        eleve.setBienvenueEnvoyeePar(par);
        return eleveRepository.save(eleve);
    }

    void creerCompteParDefaut(Eleve eleve) {
        if (eleve.getTelephone() == null) return;
        if (userRepository.existsByEmailIgnoreCase(eleve.getTelephone())) return;
        // Mot de passe aléatoire que personne ne connaît : l'élève reçoit ses vrais
        // identifiants via le message de bienvenue (genererIdentifiants).
        String motDePasse = motDePasseAleatoire();
        userRepository.save(User.builder()
                .nom(eleve.getPrenom() + " " + eleve.getNom())
                .email(eleve.getTelephone())
                .motDePasse(passwordEncoder.encode(motDePasse))
                .role(RoleUser.ELEVE)
                .build());
    }

    public Eleve modifier(Long id, EleveRequest request) {
        Eleve eleve = trouverParId(id);
        String telephone = verifierTelephone(request.getTelephone(), id);
        renommerCompte(eleve.getTelephone(), telephone);
        if (request.getNumeroCni() != null && !request.getNumeroCni().equals(eleve.getNumeroCni())) {
            eleveRepository.findByNumeroCni(request.getNumeroCni()).ifPresent(e -> {
                throw new BusinessException("Ce numéro CNI est déjà utilisé");
            });
        }
        eleve.setNom(request.getNom());
        eleve.setPrenom(request.getPrenom());
        eleve.setDateNaissance(request.getDateNaissance());
        // Corrigeable après coup (élève inscrit avant sa saisie) ; absente, on garde l'actuelle.
        if (request.getDateInscription() != null) eleve.setDateInscription(request.getDateInscription());
        eleve.setTelephone(telephone);
        eleve.setAdresse(request.getAdresse());
        eleve.setSite(bureauService.pourEleve(request.getSite(), eleve.getSite()));
        if (request.getLieuInscription() != null) eleve.setLieuInscription(bureauService.lieu(request.getLieuInscription()));
        eleve.setNumeroCni(request.getNumeroCni());
        eleve.setPhotoUrl(request.getPhotoUrl());
        eleve.setMontantTotal(request.getMontantTotal());
        eleve.setFormule(formule(request.getFormule()));
        eleve.setCategoriePermis(request.getCategoriePermis());
        if (request.getStatut() != null) {
            eleve.setStatut(request.getStatut());
            archiverSiTermine(eleve);
        }
        eleve.setDocCertResidence(request.isDocCertResidence());
        eleve.setDocCniLegalisee(request.isDocCniLegalisee());
        eleve.setDocGroupeSanguin(request.isDocGroupeSanguin());
        eleve.setDocVisiteMedicale(request.isDocVisiteMedicale());
        eleve.setDocPhotos(request.isDocPhotos());
        eleve.setDocTimbre(request.isDocTimbre());
        eleve.setDocEnrolement(request.isDocEnrolement());
        eleve.setDocDelivrance(request.isDocDelivrance());
        eleve.setMoniteur(resolveMoniteur(request.getMoniteurId()));
        appliquerFormation(eleve, request);
        Eleve saved = eleveRepository.save(eleve);
        creerCompteParDefaut(saved);   // numéro ajouté après coup (élève importé sans téléphone)
        return saved;
    }

    /**
     * Permis : catégorie obligatoire, pas de boîte. Perfectionnement (conduite seule) : boîte
     * obligatoire, catégorie B, aucune pièce du dossier du permis. Type absent : celui de la
     * fiche (modification) ou permis (inscription).
     */
    private void appliquerFormation(Eleve eleve, EleveRequest request) {
        TypeFormation type = request.getTypeFormation() != null ? request.getTypeFormation()
                : eleve.getTypeFormation() != null ? eleve.getTypeFormation() : TypeFormation.PERMIS;
        // Changement de formation : sa classe (permis ou perfectionnement) ne lui correspond plus
        if (eleve.estPerfectionnement() != (type == TypeFormation.PERFECTIONNEMENT)) eleve.setClasseId(null);
        eleve.setTypeFormation(type);
        if (type == TypeFormation.PERFECTIONNEMENT) {
            if (request.getBoiteVitesse() == null)
                throw new BusinessException("Choisissez la boîte de vitesses (manuelle ou automatique)");
            eleve.setBoiteVitesse(request.getBoiteVitesse());
            // Séances de conduite prévues (demandées par le formulaire d'inscription ; l'import Excel
            // ne les connaît pas) : absentes = inchangées
            if (request.getSeancesConduitePrevues() != null) eleve.setSeancesConduitePrevues(request.getSeancesConduitePrevues());
            eleve.setCategoriePermis(CategoriePermis.B);
            eleve.setDocCertResidence(false); eleve.setDocCniLegalisee(false); eleve.setDocGroupeSanguin(false);
            eleve.setDocVisiteMedicale(false); eleve.setDocPhotos(false); eleve.setDocTimbre(false);
            eleve.setDocEnrolement(false); eleve.setDocDelivrance(false);
        } else {
            if (request.getCategoriePermis() == null)
                throw new BusinessException("La catégorie de permis est obligatoire");
            eleve.setBoiteVitesse(null);
            eleve.setSeancesConduitePrevues(null);
        }
    }

    /** Même moniteur pour plusieurs élèves (null : on le leur retire). Renvoie le nombre d'élèves modifiés. */
    public int attribuerMoniteur(List<Long> eleveIds, Long moniteurId) {
        Moniteur m = resolveMoniteur(moniteurId);
        if (m != null && !m.isActif()) throw new BusinessException("Ce moniteur n'est pas actif");
        List<Eleve> eleves = eleveRepository.findAllById(eleveIds);
        eleves.forEach(e -> e.setMoniteur(m));
        eleveRepository.saveAll(eleves);
        return eleves.size();
    }

    private Moniteur resolveMoniteur(Long moniteurId) {
        if (moniteurId == null) return null;
        return moniteurRepository.findById(moniteurId)
                .orElseThrow(() -> new BusinessException("Moniteur introuvable : " + moniteurId));
    }

    /** Archive : l'élève disparaît des listes et ne peut plus se connecter ; rien n'est supprimé. */
    public Eleve archiver(Long id) {
        Eleve eleve = trouverParId(id);
        eleve.setArchive(true);
        eleve.setDateArchivage(LocalDate.now());
        activerCompte(eleve, false);
        return eleveRepository.save(eleve);
    }

    /** L'élève revient : il retrouve son statut, son historique et son compte (même mot de passe). */
    public Eleve reactiver(Long id) {
        Eleve eleve = trouverParId(id);
        eleve.setArchive(false);
        eleve.setDateArchivage(null);
        activerCompte(eleve, true);
        return eleveRepository.save(eleve);
    }

    private void activerCompte(Eleve eleve, boolean actif) {
        if (eleve.getTelephone() == null) return;
        userRepository.findByEmailIgnoreCase(eleve.getTelephone())
                .filter(u -> u.getRole() == RoleUser.ELEVE)
                .ifPresent(u -> { u.setActif(actif); userRepository.save(u); });
    }

    /** Le téléphone de l'élève change : son compte suit (même mot de passe). */
    private void renommerCompte(String ancien, String nouveau) {
        if (ancien == null || ancien.equals(nouveau)) return;
        userRepository.findByEmailIgnoreCase(ancien)
                .filter(u -> u.getRole() == RoleUser.ELEVE)
                .ifPresent(u -> {
                    if (nouveau == null) { userRepository.delete(u); return; }
                    if (userRepository.existsByEmailIgnoreCase(nouveau)) {
                        throw new BusinessException("Un compte utilise déjà le numéro " + nouveau);
                    }
                    u.setEmail(nouveau);
                    userRepository.save(u);
                });
    }

    /**
     * Suppression définitive : réservée aux fiches sans historique (créées par erreur).
     * Un élève qui a payé, pris des leçons ou passé un examen s'archive : supprimer ses
     * paiements fausserait la caisse.
     */
    public void supprimer(Long id) {
        Eleve eleve = trouverParId(id);
        if (eleve.estPerfectionnement() && eleve.getStatut() == StatutEleve.ABANDONNE) {
            // Perfectionnement abandonné : supprimé avec ses paiements (l'acompte sort de la caisse)
            // et ses leçons, choix de l'auto-école. Pas d'examen ni de travaux dirigés en perfectionnement.
            paiementRepository.deleteAll(paiementRepository.findByEleveId(id));
            leconRepository.deleteAll(leconRepository.findByEleveId(id));
        } else if (!paiementRepository.findByEleveId(id).isEmpty()) {
            throw new BusinessException("Cet élève a des paiements : archivez-le plutôt que de le supprimer");
        }
        // Supprime aussi le compte de connexion, sinon l'élève supprimé peut encore se connecter.
        // Garde-fou sur le rôle : un identifiant d'élève ne doit jamais emporter un compte admin/moniteur.
        if (eleve.getTelephone() != null) {
            userRepository.findByEmailIgnoreCase(eleve.getTelephone())
                    .filter(u -> u.getRole() == RoleUser.ELEVE)
                    .ifPresent(userRepository::delete);
        }
        documentService.supprimerTous(id);
        eleveRepository.delete(eleve);
        try {
            // Flush ici pour transformer une contrainte violée (leçons, examens, séances…) en message clair.
            eleveRepository.flush();
        } catch (DataIntegrityViolationException e) {
            throw new BusinessException("Cet élève a un historique (leçons, examens, séances…) : archivez-le plutôt que de le supprimer");
        }
    }

    public Eleve documentsRemis(Long id, Map<String, Boolean> docs) {
        Eleve eleve = trouverParId(id);
        docs.forEach((cle, remis) -> {
            boolean v = Boolean.TRUE.equals(remis);
            switch (cle) {
                case "docCertResidence"  -> eleve.setDocCertResidence(v);
                case "docCniLegalisee"   -> eleve.setDocCniLegalisee(v);
                case "docGroupeSanguin"  -> eleve.setDocGroupeSanguin(v);
                case "docVisiteMedicale" -> eleve.setDocVisiteMedicale(v);
                case "docPhotos"         -> eleve.setDocPhotos(v);
                case "docTimbre"         -> eleve.setDocTimbre(v);
                case "docEnrolement"     -> eleve.setDocEnrolement(v);
                case "docDelivrance"     -> eleve.setDocDelivrance(v);
                default -> throw new BusinessException("Document inconnu : " + cle);
            }
        });
        return eleveRepository.save(eleve);
    }

    public Eleve changerStatut(Long id, StatutEleve statut) {
        Eleve eleve = trouverParId(id);
        eleve.setStatut(statut);
        archiverSiTermine(eleve);
        return eleveRepository.save(eleve);
    }

    /** Perfectionnement terminé (« Diplômé ») : archivé d'office, comme avec le bouton Archiver. */
    private void archiverSiTermine(Eleve eleve) {
        if (eleve.estPerfectionnement() && eleve.getStatut() == StatutEleve.DIPLOME && !eleve.isArchive()) {
            eleve.setArchive(true);
            eleve.setDateArchivage(LocalDate.now());
            activerCompte(eleve, false);
        }
    }
}
