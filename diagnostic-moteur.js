/* FALALA · moteur du diagnostic gratuit.
   Ce fichier contient seulement les règles. Il ne touche jamais à la page.
   Entrée  : les réponses (un objet simple, voir QUESTIONS).
   Sortie  : cinq dimensions séparées, ce qui marche déjà, trois priorités au plus,
             un démarrage ou aucun, un suivi ou aucun, un seul prochain geste.
   Il n'y a volontairement aucune note globale.
   Aucun prix n'est écrit ici : [[DEM-700]] ou [[SUI-99]] sont remplacés par le nom
   et le prix de la gamme (falala-gamme.js) au moment de l'affichage.
   Pour vérifier une modification : node preuves/diagnostic/scenarios.mjs */
(function (racine) {
  'use strict';
  var VERSION = '2026-12-28.1';

  /* ============ 1. LES MOTS ============ */

  // Les états possibles d'une dimension. Des mots, jamais des chiffres.
  var ETATS = {
    solide: 'Ça tient',
    a_renforcer: 'À renforcer',
    prioritaire: 'À traiter d’abord',
    sans_objet: 'Sans objet',
    a_verifier: 'À vérifier'
  };

  var DIMENSIONS = [
    { id: 'trouve', nom: 'Être trouvé' },
    { id: 'coherence', nom: 'Cohérence visuelle' },
    { id: 'preuves', nom: 'Preuves du savoir-faire' },
    { id: 'contact', nom: 'Simplicité de contact' },
    { id: 'regularite', nom: 'Régularité utile' }
  ];

  // Les formules de suivi, de la plus légère à la plus complète (identifiants de la gamme).
  var ORDRE_SUIVIS = ['SUI-99', 'SUI-149', 'SUI-249'];

  // Les métiers qui reçoivent du public dans un lieu.
  var LIEUX = ['commerce', 'restaurant', 'tourisme'];

  // Ce qu'un inconnu doit pouvoir faire le lendemain, selon le métier.
  var ACTION = {
    commerce: 'connaître vos horaires et venir',
    restaurant: 'réserver ou venir',
    artisan: 'vous appeler ou demander un devis',
    rdv: 'prendre rendez-vous',
    tourisme: 'réserver ou préparer sa visite',
    autre: 'vous joindre'
  };

  // Le support que l'on croise dans la rue, selon le métier.
  var SUPPORT = {
    commerce: 'enseigne', restaurant: 'enseigne', artisan: 'véhicule',
    rdv: 'carte de visite', tourisme: 'panneau d’accueil', autre: 'enseigne'
  };

  // Un exemple de temps fort, selon le métier (sert d'aide sous la question).
  var EXEMPLE_TEMPS_FORT = {
    commerce: 'Un arrivage, les fêtes, une nouveauté.',
    restaurant: 'Une réouverture, une nouvelle carte, une soirée.',
    artisan: 'Le début de votre saison, une disponibilité.',
    rdv: 'De nouveaux créneaux, une absence, une nouveauté.',
    tourisme: 'L’ouverture de la saison, un événement.',
    autre: 'Une ouverture, une nouveauté, une date à ne pas rater.'
  };

  /* ============ 2. LES QUESTIONS ============
     Une question par écran. « si » dit quand la poser. « options » peut dépendre du métier.
     Les codes (à gauche) sont ceux que les règles lisent : ne les renommez pas sans corriger les règles. */

  function profilDe(r) { return ACTION[r.profil] ? r.profil : 'autre'; }
  function cree(r) { return r.objectif === 'lancer' && r.lancement === 'creation'; }
  function demandeDirecte(r) { return ['campagne', 'carte', 'dossier', 'outil'].indexOf(r.objectif) > -1; }
  function horsGrille(r) { return orientationDe(r) !== 'local'; }
  var NSP = { code: 'nsp', texte: 'Je ne sais pas' };

  var QUESTIONS = [
    { id: 'objectif', titre: function () { return 'Qu’est-ce qui vous aiderait le plus en ce moment ?'; },
      options: function () { return [
        { code: 'trouve', texte: 'Qu’on me trouve plus facilement' },
        { code: 'image', texte: 'Une image plus cohérente' },
        { code: 'lancer', texte: 'Lancer ou reprendre une activité' },
        { code: 'temps_forts', texte: 'Annoncer mes temps forts à temps' },
        { code: 'deleguer', texte: 'Ne plus m’en occuper moi-même' },
        { code: 'campagne', texte: 'Une affiche ou un visuel de campagne' },
        { code: 'carte', texte: 'Une carte ou un menu' },
        { code: 'dossier', texte: 'Un gros dossier à mettre en page' },
        { code: 'outil', texte: 'Un outil ou un site' },
        { code: 'autre', texte: 'Autre chose, ou je ne sais pas encore' }]; } },

    { id: 'outil', si: function (r) { return r.objectif === 'outil'; },
      titre: function () { return 'Quel outil cherchez-vous ?'; },
      options: function () { return [
        { code: 'site', texte: 'Un site internet simple' },
        { code: 'autre', texte: 'Autre chose' }]; } },

    { id: 'profil', si: function (r) { return !demandeDirecte(r); },
      titre: function () { return 'Vous êtes plutôt…'; },
      options: function () { return [
        { code: 'commerce', texte: 'Un commerce avec une vitrine', aide: 'Boulangerie, primeur, boutique' },
        { code: 'restaurant', texte: 'Un restaurant, un bar, un café' },
        { code: 'artisan', texte: 'Un artisan qui se déplace', aide: 'Ramoneur, plombier, paysagiste' },
        { code: 'rdv', texte: 'Un professionnel sur rendez-vous', aide: 'Soin, conseil, cours' },
        { code: 'tourisme', texte: 'Un lieu touristique ou un hébergement' },
        { code: 'collectivite', texte: 'Une commune, une association, un festival' },
        { code: 'entreprise_com', texte: 'Une entreprise avec son service communication' },
        { code: 'autre', texte: 'Autre' }]; } },

    { id: 'dejaClient', si: function (r) { return !demandeDirecte(r) && r.profil !== 'collectivite' && r.profil !== 'entreprise_com'; },
      titre: function () { return 'Travaillez-vous déjà avec FALALA ?'; },
      options: function () { return [{ code: 'non', texte: 'Non, pas encore' }, { code: 'oui', texte: 'Oui, je suis déjà client' }]; } },

    { id: 'lancement', si: function (r) { return !horsGrille(r) && r.objectif === 'lancer'; },
      titre: function () { return 'Où en êtes-vous ?'; },
      options: function () { return [
        { code: 'creation', texte: 'Je crée, tout est à faire' },
        { code: 'reprise_change', texte: 'Je reprends, et je change le nom ou l’image' },
        { code: 'reprise_garde', texte: 'Je reprends, et je garde le nom et l’image' }]; } },

    { id: 'saison', si: function (r) { return !horsGrille(r) && LIEUX.indexOf(r.profil) > -1; },
      titre: function () { return 'Êtes-vous ouvert toute l’année ?'; },
      options: function () { return [{ code: 'annee', texte: 'Oui, toute l’année' }, { code: 'saison', texte: 'Non, je ferme une partie de l’année' }]; } },

    { id: 'actionFacile', si: function (r) { return !horsGrille(r) && !cree(r); },
      titre: function () { return 'Si quelqu’un vous découvre ce soir, que doit-il pouvoir faire demain ?'; },
      aide: function (r) { return 'Pour vous, sans doute : ' + ACTION[profilDe(r)] + '. Aujourd’hui, il y arrive ?'; },
      options: function () { return [
        { code: 'oui', texte: 'Oui, en un geste' },
        { code: 'partie', texte: 'Il doit chercher un peu' },
        { code: 'non', texte: 'Non, c’est compliqué' }, NSP]; } },

    { id: 'canaux', type: 'plusieurs', si: function (r) { return !horsGrille(r) && !cree(r); },
      titre: function () { return 'Où vos clients vous trouvent-ils vraiment ?'; },
      aide: function () { return 'Plusieurs réponses possibles.'; },
      options: function (r) { var o = [{ code: 'bouche', texte: 'Par recommandation' }];
        if (r.profil !== 'artisan' && r.profil !== 'rdv') o.push({ code: 'passage', texte: 'En passant devant' });
        return o.concat([
          { code: 'google', texte: 'Sur Google ou sur une carte' },
          { code: 'reseaux', texte: 'Sur Instagram ou Facebook' },
          { code: 'site', texte: 'Sur mon site' },
          { code: 'plateforme', texte: 'Sur un annuaire ou une plateforme' }, NSP]); } },

    { id: 'infos', si: function (r) { return !horsGrille(r) && !cree(r); },
      titre: function (r) {
        var quoi = r.profil === 'artisan' ? 'Votre nom, votre zone d’intervention et votre téléphone'
          : r.profil === 'rdv' ? 'Votre nom, votre adresse et la façon de prendre rendez-vous'
          : r.saison === 'saison' ? 'Votre nom, vos dates d’ouverture et la façon de vous joindre'
          : 'Votre nom, vos horaires et la façon de vous joindre';
        return quoi + ' sont-ils clairs là où on vous cherche ?'; },
      options: function () { return [
        { code: 'oui', texte: 'Oui, partout' },
        { code: 'partie', texte: 'À certains endroits seulement' },
        { code: 'non', texte: 'Non, ou ce n’est plus à jour' }, NSP]; } },

    { id: 'reco', si: function (r) { return !horsGrille(r) && !cree(r); },
      titre: function (r) { return 'Reconnaît-on votre entreprise en passant de votre ' + SUPPORT[profilDe(r)] + ' à votre téléphone ?'; },
      options: function () { return [
        { code: 'oui', texte: 'Oui, tout de suite' },
        { code: 'partie', texte: 'À peu près' },
        { code: 'non', texte: 'Non, ça ne se ressemble pas' },
        { code: 'sans_objet', texte: 'Sans objet : je n’ai pas ces supports' }, NSP]; } },

    { id: 'logo', si: function (r) { return !horsGrille(r) && !cree(r); },
      titre: function () { return 'Et votre logo ?'; },
      options: function () { return [
        { code: 'bien', texte: 'Je l’aime, il fonctionne' },
        { code: 'garder_imparfait', texte: 'J’y tiens, mais il est flou ou je n’ai pas les bons fichiers' },
        { code: 'changer', texte: 'Il ne me ressemble plus' },
        { code: 'aucun', texte: 'Je n’ai pas de logo' }, NSP]; } },

    { id: 'photos', si: function (r) { return !horsGrille(r); },
      titre: function () { return 'Avez-vous des photos récentes que vous avez le droit d’utiliser ?'; },
      options: function () { return [
        { code: 'rangees', texte: 'Oui, et je m’en sers' },
        { code: 'vrac', texte: 'Oui, elles dorment dans mon téléphone' },
        { code: 'peu', texte: 'Très peu' },
        { code: 'non', texte: 'Non' }, NSP]; } },

    { id: 'avis', si: function (r) { return !horsGrille(r) && !cree(r); },
      titre: function () { return 'Vos clients disent-ils du bien de vous à un endroit où on peut le lire ?'; },
      options: function () { return [
        { code: 'oui', texte: 'Oui, des avis récents' },
        { code: 'quelques', texte: 'Quelques-uns, plutôt anciens' },
        { code: 'non', texte: 'Non, ça reste de bouche à oreille' },
        { code: 'sans_objet', texte: 'Sans objet dans mon métier' }, NSP]; } },

    { id: 'tempsForts', si: function (r) { return !horsGrille(r) && !cree(r); },
      titre: function () { return 'Quel moment important avez-vous annoncé trop tard cette année ?'; },
      aide: function (r) { return EXEMPLE_TEMPS_FORT[profilDe(r)]; },
      options: function () { return [
        { code: 'aucun', texte: 'Aucun, j’annonce à temps' },
        { code: 'un', texte: 'Un ou deux' },
        { code: 'souvent', texte: 'Plusieurs, ou je n’ai rien annoncé' },
        { code: 'sans_objet', texte: 'Sans objet : je n’ai rien de particulier à annoncer' }, NSP]; } },

    { id: 'carnet', si: function (r) { return !horsGrille(r) && !cree(r); },
      titre: function () { return 'Avez-vous besoin de nouveaux clients en ce moment ?'; },
      options: function () { return [
        { code: 'oui', texte: 'Oui' },
        { code: 'periodes', texte: 'À certaines périodes' },
        { code: 'plein', texte: 'Non, mon carnet est plein' }]; } },

    { id: 'delegation', si: function (r) { return !horsGrille(r); },
      titre: function () { return 'Qu’aimeriez-vous ne plus avoir à faire ?'; },
      options: function () { return [
        { code: 'rien', texte: 'Rien : je garde tout, ça me va' },
        { code: 'idees', texte: 'Chercher quoi raconter' },
        { code: 'publier', texte: 'Écrire et publier' },
        { code: 'tout', texte: 'Tout ce qui touche à ma communication' }, NSP]; } },

    { id: 'temps', si: function (r) { return !horsGrille(r); },
      titre: function () { return 'Combien de temps pouvez-vous y consacrer ?'; },
      options: function () { return [
        { code: 'aucun', texte: 'Aucun' },
        { code: 'peu', texte: 'Quelques minutes par semaine' },
        { code: 'heure', texte: 'Environ une heure par semaine' },
        { code: 'plus', texte: 'Davantage' }, NSP]; } },

    { id: 'budget', si: function (r) { return !horsGrille(r); },
      titre: function () { return 'Si vous souhaitez un suivi, quel budget mensuel serait confortable ?'; },
      aide: function () { return 'Un suivi n’est jamais obligatoire.'; },
      // [[prix:…]] est remplacé par le prix de la gamme à l'affichage.
      options: function () { return [
        { code: 'aucun', texte: 'Aucun' },
        { code: 'moins', texte: 'Moins de [[prix:SUI-99]]' },
        { code: 'SUI-99', texte: 'Autour de [[prix:SUI-99]]' },
        { code: 'SUI-149', texte: 'Autour de [[prix:SUI-149]]' },
        { code: 'SUI-249', texte: 'Autour de [[prix:SUI-249]]' },
        { code: 'plus', texte: 'Davantage' }, NSP]; } },

    { id: 'nom', type: 'texte', facultatif: true,
      titre: function () { return 'Le nom de votre entreprise ?'; },
      aide: function () { return 'Facultatif. Il sert seulement à mettre le bilan à votre nom.'; },
      options: function () { return []; } }
  ];

  // Les questions à poser, dans l'ordre, pour des réponses données.
  function parcours(r) {
    r = r || {};
    return QUESTIONS.filter(function (q) { return !q.si || q.si(r); });
  }

  /* ============ 3. L'ORIENTATION ============
     Certaines demandes ne passent jamais par la grille. L'ordre compte : le premier cas vrai gagne. */
  function orientationDe(r) {
    if (r.dejaClient === 'oui') return 'deja_client';
    if (r.objectif === 'campagne' || r.profil === 'collectivite') return 'campagne';
    if (r.profil === 'entreprise_com') return 'direction_com';
    if (r.objectif === 'carte' || r.objectif === 'dossier') return r.objectif;
    if (r.objectif === 'outil') return 'outil';
    return 'local';
  }

  var HORS_GRILLE = {
    carte: {
      titre: 'Vous voulez une carte ou un menu',
      raison: 'Une carte se chiffre à part, sur devis. Le bilan local ne s’applique pas.',
      marche: 'Votre demande est claire.',
      priorite: { titre: 'Rassembler vos plats et vos prix', geste: 'Notez vos plats, vos prix, le format souhaité et photographiez votre carte actuelle.' },
      geste: { type: 'devis', cible: 'demande.html?b=carte-ou-menu', texte: 'Demandez un devis pour votre carte.', bouton: 'Demander un devis' }
    },
    dossier: {
      titre: 'Vous avez un dossier à mettre en page',
      raison: 'Un dossier se chiffre à part, sur devis. Le bilan local ne s’applique pas.',
      marche: 'La matière est là. Il reste à la rendre lisible.',
      priorite: { titre: 'Rassembler vos textes et vos photos', geste: 'Mettez tout dans un même dossier, même en vrac, et notez la date de remise.' },
      geste: { type: 'devis', cible: 'demande.html?b=dossier', texte: 'Demandez un devis pour votre dossier.', bouton: 'Demander un devis' }
    },
    campagne: {
      titre: 'Votre demande relève d’une campagne',
      raison: 'Une affiche, un festival ou la communication d’une commune se chiffrent sur devis, à partir d’un brief. Le bilan local ne s’applique pas.',
      marche: 'Vous savez ce que vous voulez obtenir. C’est le plus dur.',
      priorite: { titre: 'Rassembler votre brief', geste: 'Notez sur une page vos objectifs, vos publics, les supports voulus, les dates et votre budget éventuel.' },
      geste: { type: 'brief', cible: 'brief-campagne.html', texte: 'Déposez votre brief de campagne.', bouton: 'Déposer mon brief' }
    },
    direction_com: {
      titre: 'Vous avez déjà vos équipes de communication',
      raison: 'Vos équipes ont leur cahier des charges. Fanny travaille avec elles sur devis. Le bilan local ne s’applique pas.',
      marche: 'Vous avez déjà une organisation en place.',
      priorite: { titre: 'Préparer votre cahier des charges', geste: 'Réunissez le cahier des charges, la charte existante, le calendrier et les contraintes de production.' },
      geste: { type: 'brief', cible: 'brief-campagne.html', texte: 'Envoyez votre cahier des charges.', bouton: 'Envoyer mon cahier des charges' }
    },
    outil_site: {
      titre: 'Vous cherchez un site',
      raison: 'Pour un site, pas besoin de ce bilan. Je vous réponds avec un devis.',
      marche: 'Votre demande est claire.',
      priorite: { titre: 'Lister ce que le site doit dire', geste: 'Notez les cinq informations qu’un client doit trouver sur votre site, par ordre d’importance.' },
      geste: { type: 'site', cible: 'demande.html?b=site-internet', texte: 'Demandez un devis pour votre site.', bouton: 'Demander un devis' }
    },
    outil_autre: {
      titre: 'Vous cherchez un outil',
      raison: 'Le seul outil proposé en ligne aujourd’hui est le site d’une page. Pour autre chose, décrivez votre besoin en deux lignes : la réponse sera franche, y compris si ce n’est pas possible.',
      marche: 'Vous savez qu’il vous manque un outil.',
      priorite: { titre: 'Décrire votre besoin', geste: 'Écrivez en deux phrases ce que l’outil doit faire, et pour qui.' },
      geste: { type: 'ecrire', cible: '#devis', texte: 'Décrivez l’outil qu’il vous faut.', bouton: 'Décrire mon besoin' }
    },
    deja_client: {
      titre: 'Vous êtes déjà client',
      raison: 'Vous gardez votre contrat et vos conditions. Vous n’avez rien à racheter. Ce bilan automatique ne remplace pas ce qui est déjà convenu avec Fanny.',
      marche: 'Votre préparation est déjà faite. Elle ne se repaie pas.',
      priorite: { titre: 'Noter ce que vous aimeriez faire évoluer', geste: 'Écrivez en quelques lignes ce que vous voudriez changer, puis envoyez-le à Fanny.' },
      geste: { type: 'contacter', cible: 'espace.html', texte: 'Écrivez à Fanny ou passez par votre espace de suivi.', bouton: 'Ouvrir mon suivi' }
    }
  };

  /* ============ 4. LES CINQ DIMENSIONS ============
     Chaque fonction lit quelques réponses et rend un état (en mots) et sa raison.
     Rappel : ne pas être sur Instagram n'est jamais un défaut en soi. */

  function inconnu(v) { return v === undefined || v === null || v === '' || v === 'nsp'; }
  function a(liste, v) { return liste.indexOf(v) > -1; }
  function etat(e, raison) { return { etat: e, raison: raison }; }

  function etreTrouve(r) {
    if (cree(r)) return etat('sans_objet', 'Votre activité n’est pas encore ouverte. Ce point se prépare avec le lancement.');
    if (inconnu(r.infos)) return etat('a_verifier', 'Vous ne savez pas ce que voit quelqu’un qui vous cherche. Ça se vérifie en deux minutes sur un téléphone.');
    if (r.infos === 'non') return etat('prioritaire', 'Vos informations manquent ou ne sont plus à jour là où on vous cherche.');
    if (r.infos === 'partie') return etat('a_renforcer', 'Vos informations sont justes à certains endroits, pas partout. Un client peut tomber sur la mauvaise version.');
    var canaux = r.canaux || [];
    if (a(canaux, 'bouche')) return etat('solide', 'On vous recommande, et vos informations sont claires là où on vous cherche.');
    return etat('solide', 'Vos informations sont claires là où on vous cherche.');
  }

  function simpliciteContact(r) {
    var action = ACTION[profilDe(r)];
    if (cree(r)) return etat('sans_objet', 'Rien à juger avant l’ouverture. Le premier contact se prépare avec le lancement.');
    if (inconnu(r.actionFacile)) return etat('a_verifier', 'Vous ne savez pas si c’est simple. Ça se teste depuis un téléphone, comme le ferait un inconnu.');
    if (r.actionFacile === 'oui') return etat('solide', 'Quelqu’un qui vous découvre peut ' + action + ' sans chercher.');
    if (r.actionFacile === 'partie') return etat('a_renforcer', 'Pour ' + action + ', il faut chercher un peu. Certains s’arrêtent là.');
    return etat('prioritaire', 'Aujourd’hui, ' + action + ' demande trop d’efforts à quelqu’un qui ne vous connaît pas.');
  }

  function coherenceVisuelle(r) {
    if (cree(r)) return etat('prioritaire', 'Tout est à créer. C’est le bon moment pour le faire bien.');
    if (r.objectif === 'lancer' && r.lancement === 'reprise_change') return etat('prioritaire', 'Vous changez le nom ou l’image. L’identité est à redessiner.');
    if (r.logo === 'changer') return etat('prioritaire', 'Vous dites que votre logo ne vous ressemble plus.');
    if (r.logo === 'aucun') {
      if (veutUneIdentite(r)) return etat('prioritaire', 'Vous n’avez pas de logo et vous voulez une image.');
      return etat('a_renforcer', 'Vous n’avez pas de logo. Ce n’est pas grave tant qu’on reconnaît votre nom. C’est à vous de dire si vous en voulez un.');
    }
    if (r.reco === 'non') return etat('prioritaire', 'Vos supports ne se ressemblent pas. On peut croire à plusieurs entreprises.');
    if (r.logo === 'garder_imparfait') return etat('a_renforcer', 'Vous tenez à votre logo. Il lui manque des fichiers propres. Ça se nettoie, ça ne se refait pas.');
    if (r.reco === 'partie') return etat('a_renforcer', 'On vous reconnaît à peu près d’un support à l’autre.');
    if (inconnu(r.reco) || inconnu(r.logo)) return etat('a_verifier', 'Posez côte à côte ce qu’un client voit de vous. Vos réponses ne suffisent pas pour juger.');
    if (r.reco === 'sans_objet') return etat('solide', 'Vous avez un logo qui vous plaît. Il n’y a pas encore d’autres supports à comparer.');
    return etat('solide', 'On vous reconnaît d’un support à l’autre, et vous aimez votre logo.');
  }

  function preuves(r) {
    var photosLa = a(['rangees', 'vrac'], r.photos), photosManquent = a(['peu', 'non'], r.photos);
    if (cree(r)) return photosLa
      ? etat('a_renforcer', 'Vous avez déjà des photos. Les autres preuves viendront avec vos premiers clients.')
      : etat('sans_objet', 'Pas encore de réalisations à montrer. Ça viendra avec l’ouverture.');
    if (inconnu(r.photos) && inconnu(r.avis)) return etat('a_verifier', 'Vous ne savez pas ce que vous pouvez montrer. Regardez vos photos et ce qu’on dit de vous en ligne.');
    var avisBons = a(['oui', 'sans_objet'], r.avis);
    if (r.photos === 'rangees' && (avisBons || r.avis === 'quelques')) return etat('solide', r.avis === 'oui'
      ? 'Vous montrez votre travail, et vos clients en parlent à un endroit où ça se lit.'
      : 'Vous avez des photos récentes et vous vous en servez.');
    var phrases = [];
    if (r.photos === 'vrac') phrases.push('Vous avez des photos, mais elles dorment dans votre téléphone.');
    if (photosManquent) phrases.push('Vous avez peu de photos à montrer.');
    if (r.avis === 'quelques') phrases.push('Vos avis datent un peu.');
    if (r.avis === 'non') phrases.push('Ce que vos clients disent de vous ne se lit nulle part.');
    if (r.avis === 'oui') phrases.push('Vos clients, eux, parlent bien de vous.');
    if (!phrases.length) phrases.push('Une partie de vos preuves reste à vérifier.');
    // Carnet plein : rien d'urgent, les clients font déjà la preuve.
    if (r.carnet === 'plein') return etat('a_renforcer', phrases.join(' ') + ' Rien d’urgent : votre carnet est plein.');
    if (photosManquent && r.avis === 'non') return etat('prioritaire', phrases.join(' '));
    return etat('a_renforcer', phrases.join(' '));
  }

  // « Régularité utile » : annoncer à temps ce qui compte. Pas publier souvent.
  function regulariteUtile(r) {
    if (cree(r)) return etat('sans_objet', 'Rien à rattraper : vous démarrez. Le calendrier se prépare avec le lancement.');
    if (r.carnet === 'plein') return etat('sans_objet', 'Votre carnet est plein. Publier plus souvent ne vous apporterait rien aujourd’hui.');
    var reouverture = r.saison === 'saison' ? ' Votre réouverture en fait partie.' : '';
    if (inconnu(r.tempsForts)) return etat('a_verifier', 'À regarder : quels sont les moments de l’année que vos clients ne doivent pas rater ?');
    if (r.tempsForts === 'sans_objet') return etat('sans_objet', 'Vous n’avez rien de particulier à annoncer. Inutile de publier pour publier.');
    if (r.tempsForts === 'aucun') return etat('solide', 'Vous annoncez vos moments importants à temps.');
    if (r.tempsForts === 'un') return etat('a_renforcer', 'Un ou deux moments importants sont partis trop tard cette année.' + reouverture);
    return etat('prioritaire', 'Plusieurs moments importants sont partis trop tard, ou pas du tout.' + reouverture);
  }

  var CALCUL_DIMENSION = { trouve: etreTrouve, coherence: coherenceVisuelle, preuves: preuves, contact: simpliciteContact, regularite: regulariteUtile };

  /* ============ 5. LE DÉMARRAGE ============
     Règles de prudence :
     - le démarrage le plus complet seulement si la personne dit elle-même qu'il faut une identité ;
     - jamais à cause d'un logo flou, jamais à cause d'une fiche Google ;
     - carnet plein et aucune demande : rien à acheter. */

  function veutUneIdentite(r) {
    if (r.objectif === 'lancer' && a(['creation', 'reprise_change'], r.lancement)) return true;
    if (r.logo === 'changer') return true;
    if (r.logo === 'aucun' && a(['image', 'lancer'], r.objectif)) return true;
    return false;
  }

  function supportsARapprocher(r) {
    if (!a(['bien', 'garder_imparfait'], r.logo)) return false;
    if (r.reco === 'non') return true;
    if (r.reco === 'partie' && r.logo === 'garder_imparfait') return true;
    if (r.reco === 'partie' && r.objectif === 'image') return true;
    return false;
  }

  function carnetPleinSansDemande(r) {
    return r.carnet === 'plein' && !a(['image', 'lancer', 'deleguer', 'temps_forts'], r.objectif);
  }

  function besoinDunPlan(r, suiviId) {
    if (suiviId) return true;                                     // un suivi demande une préparation
    if (a(['temps_forts', 'deleguer'], r.objectif)) return true;
    if (r.tempsForts === 'souvent') return true;
    if (r.photos === 'vrac' && r.tempsForts === 'un') return true;
    return false;
  }

  function choisirDemarrage(r, suiviId) {
    if (veutUneIdentite(r)) {
      var pourquoi = cree(r) ? 'Vous créez votre activité : il n’y a pas encore d’identité.'
        : r.lancement === 'reprise_change' && r.objectif === 'lancer' ? 'Vous reprenez une affaire et vous changez le nom ou l’image.'
        : r.logo === 'changer' ? 'Vous dites que votre logo ne vous ressemble plus.'
        : 'Vous n’avez pas de logo et vous voulez une image.';
      return { id: 'DEM-1900', raison: pourquoi,
        pasPlus: 'C’est le démarrage le plus complet. Ce que contient [[DEM-700]] est déjà dedans : vous ne le payez pas en plus. Site, impression et enseigne restent à part, seulement si vous en voulez.',
        aVerifier: r.logo === 'changer' ? 'Si, en regardant votre logo, un nettoyage suffit, ce sera [[DEM-700]] et pas davantage.' : '' };
    }
    if (r.logo === 'aucun') return { id: null,
      raison: 'Sans logo ni couleurs, vos réponses ne suffisent pas pour choisir. Soit on part de votre nom bien écrit, soit vous voulez une vraie identité.',
      pasPlus: 'Ne pas avoir de logo ne suffit pas à justifier [[DEM-1900]].', aVerifier: 'Ce dont vous avez vraiment besoin.' };
    if (inconnu(r.logo) && inconnu(r.reco)) return { id: null,
      raison: 'Il manque trop de réponses sur votre image pour recommander un démarrage.',
      pasPlus: 'Recommander quoi que ce soit ici serait un pari.', aVerifier: 'Votre logo et vos supports.' };
    if (carnetPleinSansDemande(r)) return { id: null,
      raison: 'Votre carnet est plein et vous ne demandez rien de plus. Rien à acheter aujourd’hui.',
      pasPlus: 'Un démarrage ne vous apporterait pas de clients dont vous n’avez pas besoin.', aVerifier: '' };
    if (supportsARapprocher(r)) return { id: 'DEM-700',
      raison: r.reco === 'non' ? 'Vous tenez à votre logo, mais vos supports ne se ressemblent pas.'
        : r.logo === 'garder_imparfait' ? 'Vous tenez à votre logo. Il lui manque des fichiers propres, et vos supports se ressemblent seulement à peu près.'
        : 'Vous voulez une image plus cohérente, et vos supports se ressemblent seulement à peu près.',
      pasPlus: '[[DEM-1900]] irait trop loin : on ne refait pas un logo auquel vous tenez.', aVerifier: '' };
    // Image qui tient, pas de suivi : le guide suffit. Avec un suivi, il faut un dossier prêt.
    if (besoinDunPlan(r, suiviId) && !suiviId) return { id: 'GUIDE-1',
      raison: 'Votre image tient la route. Il vous manque surtout une routine. Le guide vous dit quoi faire, et dans quel ordre.',
      pasPlus: '[[DEM-700]] et [[DEM-1900]] iraient trop loin : votre logo et vos supports vous vont.', aVerifier: '' };
    if (besoinDunPlan(r, suiviId)) return { id: 'DEM-700',
      raison: 'Votre image tient la route. Pour me confier la suite, il faut un dossier prêt : calendrier, photos choisies et modèles à vos couleurs.',
      pasPlus: '[[DEM-1900]] irait trop loin : on ne refait pas une image qui vous va.',
      aVerifier: 'Si vous avez déjà des modèles et des photos rangées, vous ne payez que ce qui manque, ou seulement le suivi.' + (r.reco === 'partie' ? ' Si l’écart entre vos supports se révèle plus grand que prévu, on en reparle avant de commencer.' : '') };
    if (r.logo === 'garder_imparfait') return { id: null,
      raison: 'Vos supports se ressemblent. Seuls les fichiers de votre logo sont à récupérer ou à nettoyer.',
      pasPlus: 'Un logo flou ne justifie pas un démarrage complet, encore moins un nouveau logo.', aVerifier: 'Un nettoyage seul peut se chiffrer à part, sur demande.' };
    return { id: null,
      raison: 'Ce qui vous manque se règle sans démarrage. Les priorités ci-dessus suffisent.',
      pasPlus: 'Acheter un démarrage maintenant ne réglerait pas votre premier souci.', aVerifier: '' };
  }

  /* ============ 6. LE SUIVI ============
     Règles de prudence :
     - « aucun » budget ou budget sous la première formule : jamais de suivi payant ;
     - on ne propose jamais plus que le besoin, même si le budget le permet ;
     - on ne dépasse jamais le budget indiqué. */

  function veutConfier(r) { return r.objectif === 'deleguer' || a(['publier', 'tout'], r.delegation); }
  function manqueDeTemps(r) { return a(['aucun', 'peu'], r.temps); }

  function suiviSouhaitable(r) {
    if (r.delegation === 'rien' && r.objectif !== 'deleguer') return false;   // la personne garde la main
    if (veutConfier(r)) return true;
    return manqueDeTemps(r);                                                 // cherche des idées, ou ne sait pas
  }

  function niveauDeBesoin(r) {
    if (r.carnet === 'plein') return 'SUI-99';
    var aDesTempsForts = a(['aucun', 'un', 'souvent'], r.tempsForts) || r.objectif === 'temps_forts' || r.saison === 'saison';
    if (!(a(LIEUX, r.profil) && aDesTempsForts)) return 'SUI-99';
    if (r.delegation === 'tout' && (r.tempsForts === 'souvent' || r.saison === 'saison')) return 'SUI-249';
    return 'SUI-149';
  }

  var RAISON_SUIVI = {
    'SUI-99': 'Une publication par semaine environ suffit à votre activité.',
    'SUI-149': 'Vous avez des temps forts à annoncer. Cette formule les prépare à l’avance.',
    'SUI-249': 'Vous voulez tout confier, et votre année a des moments à ne pas rater. Cette formule prépare, ajoute selon l’actualité et suit vos avis.'
  };

  function choisirSuivi(r, gamme) {
    var rien = function (raison) { return { id: null, raison: raison, pasPlus: '', budget: r.budget || 'nsp', contribution: [], aVerifier: '' }; };
    if (r.budget === 'aucun') return rien('Vous n’avez prévu aucun budget mensuel. Aucun suivi payant ne vous est proposé.');
    if (r.budget === 'moins') return rien('Votre budget est sous la première formule. Aucun suivi payant ne vous est proposé.');
    if (r.logo === 'aucun' && !veutUneIdentite(r)) return rien('Un suivi a besoin d’une image de départ. Ce sera pour après.');
    if (r.carnet === 'plein' && !veutConfier(r)) return rien('Votre carnet est plein. Un suivi ne vous apporterait rien aujourd’hui.');
    if (r.delegation === 'rien' && r.objectif !== 'deleguer') return rien('Vous voulez garder la main. Aucun suivi n’est nécessaire.');
    if (!suiviSouhaitable(r)) return rien(inconnu(r.temps) && inconnu(r.delegation)
      ? 'Rien dans vos réponses ne demande un suivi.'
      : 'Vous avez du temps pour publier vous-même. Un calendrier vous donne les sujets : le suivi n’est pas nécessaire.');

    var besoin = niveauDeBesoin(r), id = besoin, pasPlus = '', aVerifier = '';
    var plafond = ORDRE_SUIVIS.indexOf(r.budget);            // -1 si « davantage » ou « je ne sais pas »
    if (plafond > -1 && plafond < ORDRE_SUIVIS.indexOf(besoin)) {
      id = r.budget;
      pasPlus = 'Votre besoin irait vers [[' + besoin + ']]. Vous avez indiqué un budget plus bas : c’est lui qui décide.';
    } else if (plafond > ORDRE_SUIVIS.indexOf(besoin) || r.budget === 'plus') {
      pasPlus = besoin === 'SUI-249' ? 'Les besoins au-delà de cette formule se chiffrent sur devis, seulement si vous le demandez.'
        : 'Votre budget permettrait davantage. Votre activité n’en a pas besoin.';
    } else if (besoin !== 'SUI-249') {
      pasPlus = 'La formule au-dessus n’ajouterait rien d’utile pour vous aujourd’hui.';
    }
    if (inconnu(r.budget)) aVerifier = 'Votre budget mensuel : vous n’avez pas indiqué de montant.';
    if (r.saison === 'saison') aVerifier = (aVerifier ? aVerifier + ' ' : '') + 'Un suivi limité à vos mois d’ouverture et à la période qui précède la réouverture.';
    var raison = id === besoin ? RAISON_SUIVI[id] : 'Avec le budget que vous avez indiqué : ' + RAISON_SUIVI[id].charAt(0).toLowerCase() + RAISON_SUIVI[id].slice(1);
    if (r.carnet === 'plein') raison = 'Vous ne cherchez pas de clients, vous voulez ne plus vous en occuper. La formule la plus légère suffit.';
    var contribution = gamme && gamme.commun && gamme.commun.vousDonnezSuivi ? gamme.commun.vousDonnezSuivi.slice()
      : ['Vos nouvelles et vos photos', 'La confirmation des dates, des prix et des disponibilités', 'Une seule validation pour le mois'];
    return { id: id, raison: raison, pasPlus: pasPlus, budget: r.budget || 'nsp', contribution: contribution, aVerifier: aVerifier };
  }

  /* ============ 7. LES PRIORITÉS ============
     Trois au plus. La première est toujours faisable seul, aujourd'hui. */

  // L'objectif choisi fait remonter les dimensions qui le concernent.
  var DIMENSIONS_DE_L_OBJECTIF = {
    trouve: ['trouve', 'contact'], image: ['coherence'], lancer: ['coherence'],
    temps_forts: ['regularite'], deleguer: ['regularite']
  };
  // À égalité, on traite d'abord ce qui fait perdre un client tout de suite.
  var ORDRE_A_EGALITE = ['contact', 'trouve', 'coherence', 'preuves', 'regularite'];

  function fichePriorite(dim, r) {
    var p = profilDe(r), support = SUPPORT[p];
    if (dim === 'trouve') return { titre: 'Mettre vos informations à jour là où on vous cherche',
      consequence: 'Quelqu’un qui tombe sur un mauvais horaire ou un vieux numéro peut aller voir ailleurs sans vous le dire.',
      geste: 'Tapez le nom de votre entreprise sur votre téléphone. Notez ce qui est faux ou absent, puis corrigez votre fiche Google : elle est gratuite et vous pouvez la modifier vous-même.'
        + (r.profil === 'artisan' ? ' Indiquez les communes où vous vous déplacez.' : '') + (r.saison === 'saison' ? ' Indiquez vos dates d’ouverture.' : '') };
    if (dim === 'contact') return { titre: 'Rendre le premier contact simple',
      consequence: 'Chaque étape en plus décourage une partie des gens. Vous ne les voyez jamais, donc vous ne le savez pas.',
      geste: 'Demandez à un proche d’essayer de ' + ACTION[p] + ' depuis son téléphone, sans l’aider. Regardez où il bloque.' };
    if (dim === 'coherence') {
      if (veutUneIdentite(r)) return { titre: 'Poser votre identité',
        consequence: 'Sans image claire, chaque nouveau support repart de zéro.',
        geste: 'Rassemblez cinq images que vous aimez et trois mots qui décrivent votre entreprise. C’est une bonne base pour un premier échange.' };
      if (r.logo === 'aucun') return { titre: 'Décider si vous voulez un logo',
        consequence: 'Sans repère visuel, on vous reconnaît seulement à votre nom. Pour certains métiers, ça suffit.',
        geste: 'Écrivez votre nom toujours de la même façon, partout : mêmes mots, mêmes majuscules.' };
      if (r.logo === 'garder_imparfait' && r.reco !== 'non' && r.reco !== 'partie') return { titre: 'Récupérer les bons fichiers de votre logo',
        consequence: 'Un logo flou passe sur un téléphone. Pas sur une enseigne ni sur une impression.',
        geste: 'Demandez le fichier d’origine à la personne qui a créé votre logo. Rangez-le à un endroit sûr.' };
      return { titre: 'Faire se ressembler vos supports',
        consequence: 'Un client qui ne fait pas le lien entre votre ' + support + ' et votre page peut croire à deux entreprises.',
        geste: 'Posez côte à côte une photo de votre ' + support + ', votre carte et votre page. Entourez ce qui diffère : couleurs, logo, façon d’écrire le nom.' };
    }
    if (dim === 'preuves') {
      var geste = r.photos === 'vrac' ? 'Choisissez dix photos dans votre téléphone et mettez-les dans un album à part. Vérifiez que vous avez le droit de les montrer.'
        : a(['peu', 'non'], r.photos) || inconnu(r.photos) ? (p === 'artisan' ? 'Photographiez votre prochain chantier, avant et après, du même endroit.'
          : p === 'restaurant' ? 'Photographiez la salle et deux plats à la lumière du jour. Si vos plats ne donnent pas faim en photo, je peux créer une photo de shooting à partir de la vôtre (en option, sur devis).'
          : p === 'commerce' ? 'Photographiez votre vitrine et trois produits à la lumière du jour.'
          : 'Prenez trois photos de votre travail cette semaine, à la lumière du jour.')
        : 'Demandez un avis à trois clients contents cette semaine. De vive voix, tout simplement.';
      return { titre: 'Montrer votre travail',
        consequence: 'Quelqu’un qui hésite cherche une preuve. S’il n’en trouve pas, il choisit sur le prix ou sur la distance.', geste: geste };
    }
    if (dim === 'regularite') return { titre: 'Annoncer vos temps forts à temps',
      consequence: 'Un temps fort annoncé la veille ne laisse pas aux gens le temps de s’organiser.',
      geste: 'Notez sur une feuille vos dates importantes des douze prochains mois.' + (r.saison === 'saison' ? ' Commencez par votre réouverture.' : '') };
    if (dim === 'regarder') return { titre: 'Vous regarder avec les yeux d’un client',
      constat: 'Plusieurs réponses manquent. Ce bilan reste incomplet.',
      consequence: 'Sans ces réponses, toute recommandation serait un pari.',
      geste: 'Tapez le nom de votre entreprise sur un téléphone. Regardez ce qui s’affiche, puis refaites ce bilan.' };
    return { titre: 'Garder ce qui marche', constat: 'Rien ne presse dans vos réponses.',
      consequence: 'Le seul risque : une information qui change sans être corrigée partout.',
      geste: 'Relisez votre fiche Google à chaque changement d’horaires ou de saison.' };
  }

  function choisirPriorites(r, dimensions) {
    var bonus = DIMENSIONS_DE_L_OBJECTIF[r.objectif] || [];
    var candidats = dimensions.filter(function (d) { return d.etat === 'prioritaire' || d.etat === 'a_renforcer'; })
      .map(function (d) { return { d: d, poids: (d.etat === 'prioritaire' ? 2 : 1) + (a(bonus, d.id) ? 1 : 0) }; });
    candidats.sort(function (x, y) { return y.poids - x.poids || ORDRE_A_EGALITE.indexOf(x.d.id) - ORDRE_A_EGALITE.indexOf(y.d.id); });
    var liste = candidats.map(function (c) { var f = fichePriorite(c.d.id, r); f.dimension = c.d.id; f.constat = c.d.raison; return f; });
    var aVerifier = dimensions.filter(function (d) { return d.etat === 'a_verifier'; }).length;
    var regarder = fichePriorite('regarder', r); regarder.dimension = 'regarder';
    if (aVerifier >= 3) liste.unshift(regarder);
    else if (aVerifier && liste.length < 3) liste.push(regarder);
    if (!liste.length) { var garder = fichePriorite('garder', r); garder.dimension = 'garder'; liste.push(garder); }
    liste = liste.slice(0, 3);
    liste.forEach(function (p, i) { p.seulAujourdhui = i === 0; });
    return liste;
  }

  /* ============ 8. CE QUI MARCHE DÉJÀ ============ */
  function ceQuiMarche(r, dimensions) {
    var m = [], canaux = r.canaux || [];
    if (a(canaux, 'bouche')) m.push('On vous recommande. C’est la meilleure publicité qui soit.');
    if (r.carnet === 'plein') m.push('Votre carnet est plein.');
    if (r.logo === 'bien') m.push('Vous avez un logo que vous aimez.');
    if (r.logo === 'garder_imparfait') m.push('Vous tenez à votre logo : c’est une base à garder.');
    if (r.photos === 'rangees') m.push('Vous avez des photos récentes et vous vous en servez.');
    if (r.photos === 'vrac') m.push('Vous avez déjà des photos. Il reste à les sortir du téléphone.');
    if (r.avis === 'oui') m.push('Vos clients disent du bien de vous, et ça se lit.');
    var phrases = { trouve: 'Vos informations sont claires là où on vous cherche.', contact: 'On peut vous joindre sans chercher.',
      regularite: 'Vous annoncez vos temps forts à temps.', coherence: 'On vous reconnaît d’un support à l’autre.' };
    dimensions.forEach(function (d) { if (d.etat === 'solide' && phrases[d.id]) m.push(phrases[d.id]); });
    if (!m.length) m.push('Vous avez pris le temps de regarder votre entreprise comme un client. C’est par là que tout commence.');
    return m.slice(0, 4);
  }

  /* ============ 9. LE PROCHAIN GESTE ============
     Un seul. Jamais un rendez-vous forcé. */
  function choisirGeste(r, demarrage, suivi, priorites, dimensions) {
    var seul = { type: 'seul', cible: '#priorites', texte: priorites[0].geste, bouton: '' };
    if (r.logo === 'aucun' && !veutUneIdentite(r) && suiviSouhaitable(r) && !a(['aucun', 'moins'], r.budget))
      return { type: 'regard', cible: '#regard', texte: 'Demandez un regard de Fanny : vos réponses ne suffisent pas pour choisir à votre place.', bouton: 'Demander un regard de Fanny' };
    if (dimensions.filter(function (d) { return d.etat === 'a_verifier'; }).length >= 3) return seul;
    if (!demarrage.id && !suivi.id) return seul;
    if (!demarrage.id) return { type: 'regard', cible: '#regard', texte: 'Demandez un regard de Fanny : il faut voir vos supports pour choisir la bonne préparation.', bouton: 'Demander un regard de Fanny' };
    if (a(['aucun', 'moins'], r.budget)) return seul;
    var offre = demarrage.id || suivi.id;
    return { type: 'offre', cible: offre, texte: 'Lisez ce que comprend [[nom:' + offre + ']], tranquillement. Rien à décider aujourd’hui.', bouton: 'Lire le détail' };
  }

  // L'exemple « avant / après » montré dans le bilan : toujours fictif, choisi selon la première priorité.
  var EXEMPLE_AVANT_APRES = { trouve: 'fiche', contact: 'fiche', coherence: 'supports', preuves: 'photos', regularite: 'calendrier', regarder: 'fiche', garder: 'fiche' };

  /* ============ 10. LE BILAN ============ */
  function bilan(reponses, gamme) {
    var r = reponses || {}, orientation = orientationDe(r);
    var sortie = { version: VERSION, automatique: true, nom: (r.nom || '').trim(), orientation: orientation,
      // En partie A, rien n'est vérifié : tout vient des réponses.
      sources: { indique: 'Tout ce bilan.', verifie: 'Rien pour l’instant.', aVerifier: [] } };

    if (orientation !== 'local') {
      var h = HORS_GRILLE[orientation === 'outil' ? (r.outil === 'site' ? 'outil_site' : 'outil_autre') : orientation];
      sortie.titre = h.titre;
      sortie.dimensions = DIMENSIONS.map(function (d) { return { id: d.id, nom: d.nom, etat: orientation === 'deja_client' ? 'a_verifier' : 'sans_objet',
        raison: orientation === 'deja_client' ? 'À regarder avec Fanny, dans le cadre de votre contrat.' : 'Le bilan local ne s’applique pas à votre demande.', source: 'indique' }; });
      sortie.marcheDeja = [h.marche];
      sortie.priorites = [{ dimension: 'orientation', titre: h.priorite.titre, constat: h.raison, consequence: '', geste: h.priorite.geste, seulAujourdhui: true }];
      sortie.demarrage = { id: null, raison: h.raison, pasPlus: orientation === 'deja_client' ? 'Une préparation déjà payée ne se repaie pas.' : 'Les formules de la grille ne sont pas faites pour votre demande.', aVerifier: '' };
      sortie.suivi = { id: null, raison: orientation === 'deja_client' ? 'Votre suivi actuel continue aux conditions convenues.' : 'Aucun suivi de la grille ne correspond à votre demande.', pasPlus: '', budget: 'sans_objet', contribution: [], aVerifier: '' };
      sortie.prochainGeste = { type: h.geste.type, cible: h.geste.cible, texte: h.geste.texte, bouton: h.geste.bouton };
      sortie.avantApres = null;
      return sortie;
    }

    sortie.titre = 'Votre premier bilan';
    sortie.dimensions = DIMENSIONS.map(function (d) { var e = CALCUL_DIMENSION[d.id](r); return { id: d.id, nom: d.nom, etat: e.etat, raison: e.raison, source: e.etat === 'a_verifier' ? 'a_verifier' : 'indique' }; });
    sortie.marcheDeja = ceQuiMarche(r, sortie.dimensions);
    sortie.priorites = choisirPriorites(r, sortie.dimensions);
    sortie.suivi = choisirSuivi(r, gamme);
    sortie.demarrage = choisirDemarrage(r, sortie.suivi.id);
    // Sans démarrage possible à ce stade, un suivi attend : on ne vend pas l'un sans savoir pour l'autre.
    if (sortie.suivi.id && !sortie.demarrage.id) sortie.suivi.aVerifier = (sortie.suivi.aVerifier ? sortie.suivi.aVerifier + ' ' : '') + 'La préparation nécessaire avant de commencer.';
    sortie.prochainGeste = choisirGeste(r, sortie.demarrage, sortie.suivi, sortie.priorites, sortie.dimensions);
    sortie.avantApres = EXEMPLE_AVANT_APRES[sortie.priorites[0].dimension] || 'fiche';
    sortie.sources.aVerifier = sortie.dimensions.filter(function (d) { return d.etat === 'a_verifier'; }).map(function (d) { return d.nom; })
      .concat([sortie.demarrage.aVerifier, sortie.suivi.aVerifier].filter(Boolean));
    return sortie;
  }

  /* ============ 11. MISE À PLAT (email et suivi interne) ============
     Ces fonctions ne décident rien. Elles rangent le bilan dans des champs simples. */

  // Remplace [[DEM-700]] par « La Mise en valeur (700 €) », [[nom:…]] par le nom, [[prix:…]] par le prix.
  function enClair(texte, gamme) {
    return String(texte || '').replace(/\[\[(nom:|prix:)?([A-Z]+-\d+)\]\]/g, function (tout, mode, id) {
      var o = gamme && gamme.par ? gamme.par(id) : null;
      if (!o) return id;
      var prix = gamme.euros(o.prix) + (o.periode === 'par mois' ? ' par mois' : '');
      return mode === 'nom:' ? '«\u00a0' + o.nom + '\u00a0»' : mode === 'prix:' ? prix : '«\u00a0' + o.nom + '\u00a0» (' + prix + ')';
    });
  }

  function libelle(idQuestion, code, r, gamme) {
    var q = QUESTIONS.filter(function (x) { return x.id === idQuestion; })[0];
    if (!q) return code;
    var o = q.options(r || {}).filter(function (x) { return x.code === code; })[0];
    return o ? enClair(o.texte, gamme) : (code === undefined || code === '' ? 'non renseigné' : String(code));
  }

  // Ce que le formulaire transmettrait (noms de champs du formulaire, pas ceux de l'outil interne).
  function resume(b, r, gamme) {
    r = r || {};
    var s = { version_moteur: b.version, date_bilan: new Date().toISOString().slice(0, 10), nom_entreprise: b.nom || '',
      objectif: libelle('objectif', r.objectif, r, gamme), profil: libelle('profil', r.profil, r, gamme), orientation: b.orientation,
      demarrage_conseille: b.demarrage.id || 'aucun', suivi_conseille: b.suivi.id || 'aucun',
      budget_mensuel_indique: b.suivi.budget === 'sans_objet' ? 'sans objet' : libelle('budget', r.budget, r, gamme),
      temps_disponible: libelle('temps', r.temps, r, gamme),
      priorites: b.priorites.map(function (p) { return p.titre; }).join(' · '),
      prochain_geste: enClair(b.prochainGeste.texte, gamme),
      resume_bilan: b.dimensions.map(function (d) { return d.nom + ' : ' + ETATS[d.etat] + '. ' + d.raison; }).join('\n'),
      reponses: JSON.stringify(r) };
    b.dimensions.forEach(function (d) { s['dim_' + d.id] = ETATS[d.etat]; });
    return s;
  }

  // Les champs {{…}} du modèle d'email (site/emails/bilan.html).
  function champsEmail(b, r, gamme) {
    var dem = b.demarrage.id && gamme ? gamme.par(b.demarrage.id) : null, sui = b.suivi.id && gamme ? gamme.par(b.suivi.id) : null;
    var c = { titre: b.nom ? 'Premier bilan pour ' + b.nom : b.titre, date: new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
      marche_deja: b.marcheDeja.join(' '), a_verifier: b.sources.aVerifier.length ? enClair(b.sources.aVerifier.join(' · '), gamme) : 'Rien de plus pour l’instant.',
      demarrage_nom: dem ? dem.nom : 'Aucun démarrage à acheter', demarrage_prix: dem ? gamme.euros(dem.prix) + ', une fois' : '',
      demarrage_raison: enClair(b.demarrage.raison, gamme), demarrage_pas_plus: enClair(b.demarrage.pasPlus, gamme),
      suivi_nom: sui ? sui.nom : 'Aucun suivi conseillé', suivi_prix: sui ? gamme.euros(sui.prix) + ' par mois' : '',
      suivi_raison: enClair(b.suivi.raison + (b.suivi.pasPlus ? ' ' + b.suivi.pasPlus : ''), gamme),
      suivi_contribution: b.suivi.contribution.length ? 'Ce que vous apportez : ' + b.suivi.contribution.join(' · ') + '.' : '',
      prochain_geste: enClair(b.prochainGeste.texte, gamme), lien_bilan: 'https://falala.fr/diagnostic.html' };
    b.dimensions.forEach(function (d) { c[d.id + '_etat'] = ETATS[d.etat]; c[d.id + '_raison'] = d.raison; });
    [0, 1, 2].forEach(function (i) { var p = b.priorites[i], n = i + 1;
      c['priorite_' + n + '_titre'] = p ? p.titre : ''; c['priorite_' + n + '_geste'] = p ? p.geste : '';
      c['priorite_' + n + '_seul'] = p && p.seulAujourdhui ? 'À faire seul, aujourd’hui' : ''; });
    return c;
  }

  var API = { VERSION: VERSION, ETATS: ETATS, DIMENSIONS: DIMENSIONS, QUESTIONS: QUESTIONS, ORDRE_SUIVIS: ORDRE_SUIVIS,
    parcours: parcours, orientation: orientationDe, bilan: bilan, enClair: enClair, libelle: libelle, resume: resume, champsEmail: champsEmail };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else racine.FALALA_DIAGNOSTIC = API;
})(typeof window !== 'undefined' ? window : this);
