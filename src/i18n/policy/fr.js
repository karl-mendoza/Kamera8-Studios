export default {
  updated: 'Dernière mise à jour : {date}',
  sections: [
    {
      id: 'introduction',
      title: 'Introduction',
      blocks: [
        '{studio} est un studio de photographie et de film. Cette politique explique comment nous recueillons, utilisons, conservons et protégeons les renseignements personnels au moyen de ce site, principalement ce que vous nous envoyez depuis la page Contact.',
        'Nous cherchons à ne recueillir que ce qui est nécessaire pour vous répondre et faire fonctionner le site. Le site ne contient aucun traceur publicitaire ou marketing, et nous ne vendons pas les informations que vous nous envoyez.',
      ],
    },
    {
      id: 'collection',
      title: 'Informations que nous recueillons',
      blocks: [
        'Lorsque vous envoyez une demande, nous recevons ce que vous saisissez dans le formulaire de contact :',
        [
          'votre nom et votre adresse e-mail',
          'le service qui vous intéresse',
          'la date et le type de votre événement, si vous choisissez de les indiquer',
          'votre message, avec les détails du projet que vous y donnez',
        ],
        'Le formulaire ne demande ni numéro de téléphone, ni nom d’entreprise, ni informations de paiement. Merci de ne pas inclure de renseignements sensibles dans votre message.',
        'Certaines informations techniques sont traitées lors de votre visite :',
        [
          'Votre adresse IP, le type de navigateur et les pages demandées, que tout navigateur transmet. Notre hébergeur peut les enregistrer dans les journaux de ses serveurs.',
          'Votre adresse IP, gardée brièvement dans la mémoire temporaire du serveur pour limiter les envois répétés du formulaire et d’autres abus. Le site ne l’enregistre pas dans une base de données.',
          'Un nombre aléatoire créé à chaque ouverture du site, utilisé uniquement pour afficher combien de visiteurs sont en ligne. Il n’est ni enregistré sur votre appareil, ni associé à votre nom ou à votre demande.',
        ],
      ],
    },
    {
      id: 'use',
      title: 'Utilisation des informations',
      blocks: [
        'Nous utilisons ces informations pour :',
        [
          'répondre à votre demande et échanger avec vous au sujet de votre projet',
          'préparer des propositions et des devis',
          'fournir les services que vous demandez',
          'gérer nos communications professionnelles avec vous',
          'assurer le fonctionnement du site, limiter les abus et afficher le nombre de visiteurs en ligne',
        ],
        'Nous n’utilisons pas les demandes reçues pour envoyer des messages promotionnels. Si cela devait changer, nous vous demanderions d’abord un consentement distinct.',
      ],
    },
    {
      id: 'cookies',
      title: 'Cookies et technologies similaires',
      blocks: [
        'Le site lui-même ne dépose aucun cookie. Il garde quelques choix dans le stockage de votre navigateur, qui fonctionne de façon semblable. Les technologies facultatives restent désactivées tant que vous ne les autorisez pas.',
        { storage: true },
        'Si vous retirez un choix, la technologie s’arrête et le site supprime ce qu’il avait enregistré pour elle dans votre navigateur. Nous ne pouvons pas supprimer les cookies que d’autres services déposent sur leurs propres domaines. Vous pouvez les effacer dans les réglages de votre navigateur.',
        { preferences: true },
      ],
    },
    {
      id: 'sharing',
      title: 'Partage des informations',
      blocks: [
        'Nous ne partageons des informations que dans la mesure nécessaire pour faire fonctionner le site et vous répondre. Elles peuvent être traitées par :',
        [
          'notre hébergeur, qui fournit les pages et traite les informations techniques et les envois du formulaire',
          'notre prestataire d’envoi d’e-mails ou de messages, qui nous transmet votre demande depuis le site',
          { when: 'youtube', text: 'YouTube (Google), qui lit notre film d’arrière-plan si vous autorisez les médias externes. L’image fixe du film provient du serveur d’images de Google à chaque visite de la page d’accueil.' },
          { when: 'mapillary', text: 'Mapillary (Meta), qui fournit les photos de Street View si vous autorisez les médias externes et ouvrez Street View' },
          'OpenStreetMap, qui fournit les images de la carte lorsqu’elle est affichée dans ce style',
          { when: 'sample', text: 'Unsplash et Mixkit, qui fournissent des images et des films d’exemple' },
          'Instagram et Facebook (Meta), qui fournissent nos propres publications lorsqu’elles sont affichées ici',
        ],
        'Lorsque votre navigateur charge du contenu depuis l’un de ces services, celui-ci reçoit votre adresse IP et des informations sur votre navigateur, et les traite selon ses propres politiques.',
        'Certains de ces prestataires peuvent conserver ou traiter des informations hors du Canada, notamment aux États-Unis, où s’appliquent les lois locales. Vous pouvez nous contacter pour toute question à ce sujet. Nous pouvons aussi communiquer des informations lorsque la loi l’exige.',
      ],
    },
    {
      id: 'security',
      title: 'Stockage et sécurité des données',
      blocks: [
        'Le site applique les mesures suivantes :',
        [
          'Le site ne garde aucune base de données des demandes. Elles nous sont transmises, puis effacées de la mémoire du site.',
          'Le serveur vérifie chaque envoi du formulaire et limite les envois automatisés ou répétés.',
          'Les clés secrètes d’Instagram, de Facebook et de l’envoi des messages restent sur le serveur et ne font pas partie du site public.',
          'L’enregistrement de vos choix de confidentialité ne contient ni nom ni coordonnées et reste dans votre navigateur.',
        ],
        'Aucun site ni système de messagerie n’est totalement sûr. Nous ne pouvons donc pas garantir une sécurité absolue.',
      ],
    },
    {
      id: 'retention',
      title: 'Durée de conservation',
      blocks: [
        'Nous ne conservons les informations que le temps nécessaire à leur finalité :',
        [
          'Demandes sans réservation : jusqu’à 12 mois après notre dernier échange.',
          'Réservations et communications de projet : le temps nécessaire pour fournir le service et respecter nos obligations légales, fiscales et comptables.',
          'Adresses IP utilisées pour limiter les envois du formulaire : environ 10 minutes, ou jusqu’à l’envoi suivant.',
          'Nombre aléatoire du compteur de visiteurs en direct : environ une minute après votre départ.',
          'Choix gardés dans votre navigateur : comme indiqué dans le tableau ci-dessus.',
        ],
      ],
    },
    {
      id: 'rights',
      title: 'Vos droits',
      blocks: [
        'Sous réserve de la loi applicable, qui peut comprendre la Personal Information Protection Act (PIPA) de l’Alberta et la Loi sur la protection des renseignements personnels et les documents électroniques (LPRPDE) du Canada, vous pouvez nous demander :',
        [
          'de vous indiquer quels renseignements personnels nous détenons sur vous et comment ils ont été utilisés, et de vous y donner accès',
          'de corriger des informations inexactes ou incomplètes',
          'de cesser d’utiliser vos informations lorsque cela dépend de votre consentement, ou de supprimer celles dont nous n’avons plus besoin',
        ],
        'Nous pouvons devoir vérifier votre identité avant de traiter une demande. Nous répondrons dans le délai prévu par la loi.',
        'Si notre réponse ne vous satisfait pas, vous pouvez vous adresser à l’Office of the Information and Privacy Commissioner of Alberta ou au Commissariat à la protection de la vie privée du Canada.',
      ],
    },
    {
      id: 'contact',
      title: 'Nous contacter au sujet de la confidentialité',
      blocks: [{ contact: true }],
    },
    {
      id: 'changes',
      title: 'Modifications de cette politique',
      blocks: ['Nous mettrons cette page à jour lorsque nos pratiques changeront. Si les technologies facultatives ou leurs finalités changent de façon importante, le site vous demandera de nouveau vos choix.'],
    },
  ],
  contact: {
    email: 'Pour toute question sur la confidentialité ou demande concernant vos informations, écrivez à *{email}*.',
    form: 'Pour toute question sur la confidentialité ou demande concernant vos informations, utilisez notre *formulaire de contact* et précisez dans votre message qu’il s’agit de confidentialité.',
  },
  storage: {
    columns: ['Ce qui est gardé', 'Pourquoi', 'Durée'],
    rows: {
      consent: 'Vos choix de confidentialité, leur date, la version de la politique et vos dernières modifications',
      language: 'La langue choisie',
      theme: 'Le thème clair ou sombre choisi',
      entry: 'Le fait que vous avez saisi le mot de passe du site',
      sound: 'L’activation du son de la scène et son volume',
      scroll: 'Votre position sur chaque page, pour y revenir lors d’un retour en arrière',
      functional: 'Vos réglages de scène, de vue, de météo, de carte et de voix',
      media: 'Cookies et stockage de YouTube ou de Mapillary, si vous les autorisez',
    },
    kept: {
      browser: 'Jusqu’à ce que vous effaciez le stockage du navigateur',
      tab: 'Jusqu’à la fermeture de l’onglet',
      consent: 'Jusqu’au retrait du consentement ou à l’effacement du stockage du navigateur',
      service: 'Fixée par ce service',
    },
  },
}
