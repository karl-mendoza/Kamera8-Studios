export default {
  updated: 'Zuletzt aktualisiert am {date}',
  sections: [
    {
      id: 'introduction',
      title: 'Einleitung',
      blocks: [
        '{studio} ist ein Foto- und Filmstudio. Diese Erklärung beschreibt, wie wir über diese Website personenbezogene Daten erheben, verwenden, speichern und schützen, vor allem das, was Sie uns über die Kontaktseite senden.',
        'Wir möchten nur erheben, was wir brauchen, um Ihnen zu antworten und die Website zu betreiben. Die Website enthält keine Werbe- oder Marketing-Tracker, und wir verkaufen die Angaben nicht, die Sie uns senden.',
      ],
    },
    {
      id: 'collection',
      title: 'Welche Daten wir erheben',
      blocks: [
        'Wenn Sie eine Anfrage senden, erhalten wir Ihre Eingaben im Kontaktformular:',
        [
          'Ihren Namen und Ihre E-Mail-Adresse',
          'die Leistung, für die Sie sich interessieren',
          'Datum und Art Ihrer Veranstaltung, wenn Sie diese angeben möchten',
          'Ihre Nachricht mit den Projektdetails, die Sie darin nennen',
        ],
        'Das Formular fragt nicht nach Telefonnummer, Firmenname oder Zahlungsdaten. Bitte nehmen Sie keine sensiblen Angaben in Ihre Nachricht auf.',
        'Bei Ihrem Besuch werden einige technische Daten verarbeitet:',
        [
          'Ihre IP-Adresse, der Browsertyp und die angeforderten Seiten, die jeder Browser übermittelt. Unser Hosting-Anbieter kann sie in seinen Serverprotokollen speichern.',
          'Ihre IP-Adresse, die kurz im Arbeitsspeicher des Servers bleibt, um wiederholte Formularsendungen und anderen Missbrauch zu begrenzen. Die Website speichert sie nicht in einer Datenbank.',
          'Eine Zufallszahl, die bei jedem Öffnen der Website entsteht und nur dazu dient, die Zahl der Besucher online anzuzeigen. Sie wird nicht auf Ihrem Gerät gespeichert und nicht mit Ihrem Namen oder Ihrer Anfrage verknüpft.',
        ],
      ],
    },
    {
      id: 'use',
      title: 'Wie wir Daten verwenden',
      blocks: [
        'Wir verwenden diese Daten, um:',
        [
          'Ihre Anfrage zu beantworten und mit Ihnen über Ihr Projekt zu sprechen',
          'Angebote und Kostenvoranschläge zu erstellen',
          'die gewünschten Leistungen zu erbringen',
          'unsere geschäftliche Kommunikation mit Ihnen zu führen',
          'die Website zu betreiben, Missbrauch zu begrenzen und die Zahl der Besucher online anzuzeigen',
        ],
        'Wir nutzen Angaben aus Anfragen nicht für Werbenachrichten. Sollte sich das ändern, bitten wir Sie vorher um eine gesonderte Einwilligung.',
      ],
    },
    {
      id: 'cookies',
      title: 'Cookies und ähnliche Technologien',
      blocks: [
        'Die Website selbst setzt keine Cookies. Sie speichert einige Einstellungen im Speicher Ihres Browsers, der ähnlich funktioniert. Optionale Technologien bleiben ausgeschaltet, bis Sie sie zulassen.',
        { storage: true },
        'Wenn Sie eine Auswahl widerrufen, wird die Technologie beendet, und die Website löscht, was sie dafür in Ihrem Browser gespeichert hat. Cookies, die andere Dienste auf ihren eigenen Domains setzen, können wir nicht löschen. Diese können Sie in den Einstellungen Ihres Browsers entfernen.',
        { preferences: true },
      ],
    },
    {
      id: 'sharing',
      title: 'Weitergabe von Daten',
      blocks: [
        'Wir geben Daten nur weiter, soweit es für den Betrieb der Website und die Antwort an Sie nötig ist. Verarbeiten können sie:',
        [
          'unser Hosting-Anbieter, der die Seiten ausliefert und technische Daten sowie Formularsendungen verarbeitet',
          'unser Anbieter für den E-Mail- oder Nachrichtenversand, der Ihre Anfrage von der Website an uns übermittelt',
          { when: 'youtube', text: 'YouTube (Google), das unseren Hintergrundfilm abspielt, wenn Sie externe Medien erlauben. Das Standbild des Films kommt bei jedem Besuch der Startseite vom Bildserver von Google.' },
          { when: 'mapillary', text: 'Mapillary (Meta), das die Street-View-Fotos liefert, wenn Sie externe Medien erlauben und Street View öffnen' },
          'OpenStreetMap, das Kartenbilder liefert, wenn die Karte in diesem Stil gezeigt wird',
          { when: 'sample', text: 'Unsplash und Mixkit, die Beispielbilder und -filme liefern' },
          'Instagram und Facebook (Meta), die unsere eigenen Beiträge liefern, wenn sie hier gezeigt werden',
        ],
        'Wenn Ihr Browser Inhalte von einem dieser Dienste lädt, erhält dieser Ihre IP-Adresse und Angaben zu Ihrem Browser und verarbeitet sie nach seinen eigenen Richtlinien.',
        'Einige dieser Anbieter können Daten außerhalb Kanadas speichern oder verarbeiten, auch in den Vereinigten Staaten, wo das dortige Recht gilt. Bei Fragen dazu können Sie sich an uns wenden. Wir können Daten auch offenlegen, wenn das Gesetz es verlangt.',
      ],
    },
    {
      id: 'security',
      title: 'Speicherung und Sicherheit',
      blocks: [
        'Diese Schutzmaßnahmen sind auf der Website eingerichtet:',
        [
          'Die Website führt keine Datenbank mit Anfragen. Sie werden an uns übermittelt und danach aus dem Speicher der Website entfernt.',
          'Der Server prüft jede Formularsendung und begrenzt automatisierte und wiederholte Sendungen.',
          'Geheime Schlüssel für Instagram, Facebook und den Nachrichtenversand bleiben auf dem Server und sind nicht Teil der öffentlichen Website.',
          'Der Eintrag Ihrer Datenschutzauswahl enthält weder Namen noch Kontaktdaten und bleibt in Ihrem Browser.',
        ],
        'Keine Website und kein E-Mail-System ist vollkommen sicher. Absolute Sicherheit können wir daher nicht garantieren.',
      ],
    },
    {
      id: 'retention',
      title: 'Aufbewahrung',
      blocks: [
        'Wir bewahren Daten nur so lange auf, wie ihr Zweck es erfordert:',
        [
          'Anfragen, die nicht zu einer Buchung führen: bis zu 12 Monate nach unserem letzten Kontakt.',
          'Buchungen und Projektkommunikation: so lange, wie es für die Leistung und unsere gesetzlichen, steuerlichen und buchhalterischen Pflichten nötig ist.',
          'IP-Adressen zur Begrenzung von Formularsendungen: etwa 10 Minuten oder bis zur nächsten Sendung danach.',
          'Die Zufallszahl für die Live-Besucherzahl: etwa eine Minute, nachdem Sie die Website verlassen haben.',
          'In Ihrem Browser gespeicherte Einstellungen: wie in der Tabelle oben angegeben.',
        ],
      ],
    },
    {
      id: 'rights',
      title: 'Ihre Datenschutzrechte',
      blocks: [
        'Im Rahmen des anwendbaren Rechts, zu dem der Personal Information Protection Act (PIPA) von Alberta und der kanadische Personal Information Protection and Electronic Documents Act (PIPEDA) gehören können, können Sie uns bitten:',
        [
          'Ihnen mitzuteilen, welche personenbezogenen Daten wir über Sie haben und wie sie verwendet wurden, und Ihnen Zugang dazu zu geben',
          'falsche oder unvollständige Angaben zu berichtigen',
          'Ihre Daten nicht weiter zu verwenden, soweit dies auf Ihrer Einwilligung beruht, oder nicht mehr benötigte Daten zu löschen',
        ],
        'Möglicherweise müssen wir Ihre Identität bestätigen, bevor wir eine Anfrage bearbeiten. Wir antworten innerhalb der gesetzlichen Frist.',
        'Wenn Sie mit unserer Antwort nicht zufrieden sind, können Sie sich an das Office of the Information and Privacy Commissioner of Alberta oder das Office of the Privacy Commissioner of Canada wenden.',
      ],
    },
    {
      id: 'contact',
      title: 'Kontakt zum Datenschutz',
      blocks: [{ contact: true }],
    },
    {
      id: 'changes',
      title: 'Änderungen dieser Erklärung',
      blocks: ['Wir aktualisieren diese Seite, wenn sich unsere Praxis ändert. Ändern sich die optionalen Technologien oder ihre Zwecke wesentlich, fragt die Website Sie erneut nach Ihrer Auswahl.'],
    },
  ],
  contact: {
    email: 'Bei Fragen zum Datenschutz oder Anliegen zu Ihren Daten schreiben Sie an *{email}*.',
    form: 'Bei Fragen zum Datenschutz oder Anliegen zu Ihren Daten nutzen Sie unser *Kontaktformular* und geben Sie in Ihrer Nachricht an, dass es um Datenschutz geht.',
  },
  storage: {
    columns: ['Was gespeichert wird', 'Wozu', 'Wie lange'],
    rows: {
      consent: 'Ihre Datenschutzauswahl, deren Zeitpunkt, die Version der Erklärung und Ihre letzten Änderungen',
      language: 'Die gewählte Sprache',
      theme: 'Das gewählte helle oder dunkle Farbschema',
      entry: 'Dass Sie das Passwort der Website eingegeben haben',
      sound: 'Ob der Ton der Szene eingeschaltet ist, und seine Lautstärke',
      scroll: 'Ihre Position auf jeder Seite, damit Sie beim Zurückgehen dorthin gelangen',
      functional: 'Ihre Einstellungen für Szene, Ansicht, Wetter, Karte und Stimme',
      media: 'Cookies und Speicher von YouTube oder Mapillary, wenn Sie sie erlauben',
    },
    kept: {
      browser: 'Bis Sie den Speicher Ihres Browsers löschen',
      tab: 'Bis Sie den Tab schließen',
      consent: 'Bis Sie die Einwilligung widerrufen oder den Speicher Ihres Browsers löschen',
      service: 'Vom jeweiligen Dienst festgelegt',
    },
  },
}
