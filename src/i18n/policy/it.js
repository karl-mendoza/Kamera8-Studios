export default {
  updated: 'Ultimo aggiornamento: {date}',
  sections: [
    {
      id: 'introduction',
      title: 'Introduzione',
      blocks: [
        '{studio} è uno studio di fotografia e film. Questa informativa spiega come raccogliamo, usiamo, conserviamo e proteggiamo le informazioni personali tramite questo sito, soprattutto ciò che ci invii dalla pagina Contatti.',
        'Cerchiamo di raccogliere solo ciò che serve per risponderti e far funzionare il sito. Il sito non contiene tracciatori pubblicitari o di marketing e non vendiamo le informazioni che ci invii.',
      ],
    },
    {
      id: 'collection',
      title: 'Informazioni che raccogliamo',
      blocks: [
        'Quando invii una richiesta, riceviamo ciò che inserisci nel modulo di contatto:',
        [
          'il tuo nome e indirizzo email',
          'il servizio che ti interessa',
          'la data e il tipo di evento, se scegli di indicarli',
          'il tuo messaggio, con i dettagli del progetto che vi inserisci',
        ],
        'Il modulo non chiede numero di telefono, nome dell’azienda o dati di pagamento. Ti preghiamo di non inserire informazioni sensibili nel messaggio.',
        'Quando visiti il sito vengono trattate alcune informazioni tecniche:',
        [
          'Il tuo indirizzo IP, il tipo di browser e le pagine richieste, che ogni browser invia. Il nostro fornitore di hosting può registrarli nei log dei suoi server.',
          'Il tuo indirizzo IP, tenuto per poco tempo nella memoria temporanea del server per limitare gli invii ripetuti del modulo e altri abusi. Il sito non lo salva in un database.',
          'Un numero casuale creato ogni volta che apri il sito, usato solo per mostrare quanti visitatori sono online. Non viene salvato sul tuo dispositivo né collegato al tuo nome o alla tua richiesta.',
        ],
      ],
    },
    {
      id: 'use',
      title: 'Come usiamo le informazioni',
      blocks: [
        'Usiamo queste informazioni per:',
        [
          'rispondere alla tua richiesta e parlare con te del tuo progetto',
          'preparare proposte e preventivi',
          'fornire i servizi che ci chiedi',
          'gestire le nostre comunicazioni di lavoro con te',
          'far funzionare il sito, limitare gli abusi e mostrare quanti visitatori sono online',
        ],
        'Non usiamo i dati delle richieste per inviare messaggi promozionali. Se dovesse cambiare, ti chiederemo prima un consenso separato.',
      ],
    },
    {
      id: 'cookies',
      title: 'Cookie e tecnologie simili',
      blocks: [
        'Il sito in sé non imposta cookie. Conserva alcune scelte nella memoria del tuo browser, che funziona in modo simile. Le tecnologie facoltative restano disattivate finché non le consenti.',
        { storage: true },
        'Se revochi una scelta, la tecnologia si ferma e il sito elimina ciò che aveva salvato per essa nel tuo browser. Non possiamo eliminare i cookie che altri servizi impostano sui propri domini. Puoi rimuoverli nelle impostazioni del browser.',
        { preferences: true },
      ],
    },
    {
      id: 'sharing',
      title: 'Condivisione delle informazioni',
      blocks: [
        'Condividiamo le informazioni solo per quanto serve a far funzionare il sito e a risponderti. Possono essere trattate da:',
        [
          'il nostro fornitore di hosting, che fornisce le pagine ed elabora le informazioni tecniche e gli invii del modulo',
          'il nostro fornitore di invio di email o messaggi, che ci fa arrivare la tua richiesta dal sito',
          { when: 'youtube', text: 'YouTube (Google), che riproduce il nostro filmato di sfondo se consenti i contenuti esterni. L’immagine fissa del filmato proviene dal server di immagini di Google a ogni visita della pagina iniziale.' },
          { when: 'mapillary', text: 'Mapillary (Meta), che fornisce le foto di Street View se consenti i contenuti esterni e apri Street View' },
          'OpenStreetMap, che fornisce le immagini della mappa quando è mostrata in quello stile',
          { when: 'sample', text: 'Unsplash e Mixkit, che forniscono foto e filmati di esempio' },
          'Instagram e Facebook (Meta), che forniscono i nostri post quando sono mostrati qui',
        ],
        'Quando il tuo browser carica contenuti da uno di questi servizi, il servizio riceve il tuo indirizzo IP e i dati del browser e li tratta secondo le proprie informative.',
        'Alcuni di questi fornitori possono conservare o trattare informazioni fuori dal Canada, anche negli Stati Uniti, dove valgono le leggi locali. Puoi contattarci per domande in proposito. Possiamo anche comunicare informazioni quando la legge lo richiede.',
      ],
    },
    {
      id: 'security',
      title: 'Conservazione e sicurezza dei dati',
      blocks: [
        'Sul sito sono attive queste misure di protezione:',
        [
          'Il sito non tiene alcun database delle richieste. Ci vengono trasmesse e poi rimosse dalla memoria del sito.',
          'Il server controlla ogni invio del modulo e limita quelli automatici e ripetuti.',
          'Le chiavi segrete di Instagram, Facebook e dell’invio dei messaggi restano sul server e non fanno parte del sito pubblico.',
          'La registrazione delle tue scelte sulla privacy non contiene nome né recapiti e resta nel tuo browser.',
        ],
        'Nessun sito o sistema di posta è completamente sicuro, quindi non possiamo garantire una sicurezza assoluta.',
      ],
    },
    {
      id: 'retention',
      title: 'Tempi di conservazione',
      blocks: [
        'Conserviamo le informazioni solo per il tempo richiesto dal loro scopo:',
        [
          'Richieste che non portano a una prenotazione: fino a 12 mesi dal nostro ultimo contatto.',
          'Prenotazioni e comunicazioni di progetto: il tempo necessario per fornire il servizio e rispettare i nostri obblighi legali, fiscali e contabili.',
          'Indirizzi IP usati per limitare gli invii del modulo: circa 10 minuti, o fino all’invio successivo.',
          'Il numero casuale per il conteggio dei visitatori in tempo reale: circa un minuto dopo che lasci il sito.',
          'Scelte conservate nel tuo browser: come indicato nella tabella sopra.',
        ],
      ],
    },
    {
      id: 'rights',
      title: 'I tuoi diritti sulla privacy',
      blocks: [
        'Nei limiti della legge applicabile, che può comprendere il Personal Information Protection Act (PIPA) dell’Alberta e il Personal Information Protection and Electronic Documents Act (PIPEDA) del Canada, puoi chiederci di:',
        [
          'dirti quali informazioni personali abbiamo su di te e come sono state usate, e dartene accesso',
          'correggere informazioni errate o incomplete',
          'smettere di usare le tue informazioni quando ciò dipende dal tuo consenso, o eliminare quelle che non ci servono più',
        ],
        'Potremmo dover verificare la tua identità prima di dare seguito a una richiesta. Risponderemo entro i termini previsti dalla legge.',
        'Se la nostra risposta non ti soddisfa, puoi rivolgerti all’Office of the Information and Privacy Commissioner of Alberta o all’Office of the Privacy Commissioner of Canada.',
      ],
    },
    {
      id: 'contact',
      title: 'Contattaci sulla privacy',
      blocks: [{ contact: true }],
    },
    {
      id: 'changes',
      title: 'Modifiche a questa informativa',
      blocks: ['Aggiorneremo questa pagina quando le nostre pratiche cambieranno. Se le tecnologie facoltative o i loro scopi cambieranno in modo importante, il sito ti chiederà di nuovo le tue scelte.'],
    },
  ],
  contact: {
    email: 'Per domande sulla privacy o richieste sulle tue informazioni, scrivi a *{email}*.',
    form: 'Per domande sulla privacy o richieste sulle tue informazioni, usa il nostro *modulo di contatto* e specifica nel messaggio che riguarda la privacy.',
  },
  storage: {
    columns: ['Che cosa si conserva', 'Perché', 'Per quanto tempo'],
    rows: {
      consent: 'Le tue scelte sulla privacy, quando le hai fatte, la versione dell’informativa e le ultime modifiche',
      language: 'La lingua che hai scelto',
      theme: 'Il tema chiaro o scuro che hai scelto',
      entry: 'Che hai inserito la password del sito',
      sound: 'Se l’audio della scena è attivo e il suo volume',
      scroll: 'La tua posizione in ogni pagina, per ritrovarla quando torni indietro',
      functional: 'Le tue impostazioni di scena, vista, meteo, mappa e voce',
      media: 'Cookie e dati di YouTube o Mapillary, se li consenti',
    },
    kept: {
      browser: 'Finché non cancelli la memoria del browser',
      tab: 'Finché non chiudi la scheda',
      consent: 'Finché non revochi il consenso o cancelli la memoria del browser',
      service: 'Stabilito da quel servizio',
    },
  },
}
