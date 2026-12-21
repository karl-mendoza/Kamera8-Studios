export default {
  updated: 'Huling na-update noong {date}',
  sections: [
    {
      id: 'introduction',
      title: 'Panimula',
      blocks: [
        'Ang {studio} ay isang studio ng photography at pelikula. Ipinapaliwanag ng patakarang ito kung paano namin kinokolekta, ginagamit, iniimbak at pinoprotektahan ang personal na impormasyon sa website na ito, pangunahin ang ipinapadala ninyo sa amin mula sa pahinang Kontak.',
        'Layunin naming kolektahin lamang ang kailangan namin para sagutin kayo at patakbuhin ang website. Walang advertising o marketing tracker ang website, at hindi namin ibinebenta ang impormasyong ipinapadala ninyo sa amin.',
      ],
    },
    {
      id: 'collection',
      title: 'Impormasyong kinokolekta namin',
      blocks: [
        'Kapag nagpadala kayo ng mensahe, natatanggap namin ang inilagay ninyo sa contact form:',
        [
          'ang inyong pangalan at email address',
          'ang serbisyong interesado kayo',
          'ang petsa at uri ng inyong event, kung pipiliin ninyong ibigay ang mga ito',
          'ang inyong mensahe, kasama ang anumang detalye ng proyekto na isinulat ninyo rito',
        ],
        'Hindi humihingi ang form ng numero ng telepono, pangalan ng kompanya o detalye ng pagbabayad. Huwag po ninyong isama ang sensitibong impormasyon sa inyong mensahe.',
        'May ilang teknikal na impormasyong pinoproseso kapag bumibisita kayo:',
        [
          'Ang inyong IP address, uri ng browser at mga pahinang hiniling, na ipinapadala ng bawat browser. Maaaring itala ang mga ito ng aming hosting provider sa mga log ng server nito.',
          'Ang inyong IP address, na sandaling hawak sa pansamantalang memorya ng server para limitahan ang paulit-ulit na pagpapadala ng form at iba pang maling paggamit. Hindi ito sine-save ng website sa database.',
          'Isang random na numero na ginagawa tuwing binubuksan ninyo ang website, na ginagamit lamang para ipakita kung ilang bisita ang online. Hindi ito iniimbak sa inyong device at hindi iniuugnay sa inyong pangalan o mensahe.',
        ],
      ],
    },
    {
      id: 'use',
      title: 'Paano namin ginagamit ang impormasyon',
      blocks: [
        'Ginagamit namin ang impormasyong ito para:',
        [
          'sagutin ang inyong mensahe at makipag-usap sa inyo tungkol sa inyong proyekto',
          'maghanda ng mga panukala at quotation',
          'ibigay ang mga serbisyong hinihiling ninyo',
          'pangasiwaan ang aming komunikasyon sa negosyo sa inyo',
          'panatilihing gumagana ang website, limitahan ang maling paggamit at ipakita kung ilang bisita ang online',
        ],
        'Hindi namin ginagamit ang mga detalye ng inyong mensahe para magpadala ng mga pampromosyong mensahe. Kung magbago man ito, hihingi muna kami ng hiwalay ninyong pahintulot.',
      ],
    },
    {
      id: 'cookies',
      title: 'Cookies at katulad na teknolohiya',
      blocks: [
        'Walang inilalagay na cookies ang website mismo. Nagtatabi ito ng ilang pagpipilian sa sariling storage ng inyong browser, na gumagana sa katulad na paraan. Mananatiling naka-off ang mga opsiyonal na teknolohiya hanggang payagan ninyo ang mga ito.',
        { storage: true },
        'Kung babawiin ninyo ang isang pagpipilian, hihinto ang teknolohiya at buburahin ng website ang na-save nito para rito sa inyong browser. Hindi namin mabubura ang cookies na inilagay ng ibang serbisyo sa sarili nilang mga domain. Maaari ninyong alisin ang mga iyon sa mga setting ng inyong browser.',
        { preferences: true },
      ],
    },
    {
      id: 'sharing',
      title: 'Pagbabahagi ng impormasyon',
      blocks: [
        'Ibinabahagi lamang namin ang impormasyon kung kailangan para patakbuhin ang website at sagutin kayo. Maaari itong pangasiwaan ng:',
        [
          'aming hosting provider ng website, na naghahatid ng mga pahina at nagpoproseso ng teknikal na impormasyon at mga ipinadalang form',
          'aming provider ng email o paghahatid ng mensahe, na naghahatid ng inyong mensahe mula sa website patungo sa amin',
          { when: 'youtube', text: 'YouTube (Google), na nagpapatugtog ng aming background film kung papayagan ninyo ang external media. Ang larawan ng pelikula ay nagmumula sa image server ng Google sa bawat pagbisita sa home page.' },
          { when: 'mapillary', text: 'Mapillary (Meta), na nagbibigay ng mga larawan sa Street View kung papayagan ninyo ang external media at bubuksan ang Street View' },
          'OpenStreetMap, na nagbibigay ng mga larawan ng mapa kapag ipinapakita ang mapa sa ganoong estilo',
          { when: 'sample', text: 'Unsplash at Mixkit, na nagbibigay ng mga halimbawang larawan at pelikula' },
          'Instagram at Facebook (Meta), na nagbibigay ng sarili naming mga post kapag ipinapakita ang mga ito rito',
        ],
        'Kapag nag-load ang inyong browser ng nilalaman mula sa isa sa mga serbisyong ito, natatanggap ng serbisyong iyon ang inyong IP address at mga detalye ng browser, at pinangangasiwaan ang mga ito ayon sa sarili nitong mga patakaran.',
        'Maaaring mag-imbak o magproseso ng impormasyon ang ilan sa mga provider na ito sa labas ng Canada, kabilang ang Estados Unidos, kung saan umiiral ang mga batas ng lugar na iyon. Maaari kayong makipag-ugnayan sa amin kung may tanong kayo tungkol dito. Maaari rin naming ibunyag ang impormasyon kapag hinihingi ng batas.',
      ],
    },
    {
      id: 'security',
      title: 'Pag-iimbak at seguridad ng datos',
      blocks: [
        'Ipinatutupad sa website ang mga pananggalang na ito:',
        [
          'Walang database ng mga mensahe ang website. Ipinapasa ang mga ito sa amin at pagkatapos ay inaalis sa memorya ng website.',
          'Sinusuri ng server ang bawat ipinadalang form, at nililimitahan ang mga awtomatiko at paulit-ulit.',
          'Nananatili sa server ang mga lihim na susi para sa Instagram, Facebook at paghahatid ng mensahe at hindi bahagi ng pampublikong website.',
          'Walang pangalan o detalye ng kontak ang talaan ng inyong mga pagpili sa privacy, at nananatili ito sa inyong browser.',
        ],
        'Walang website o sistema ng email na ganap na ligtas, kaya hindi namin magagarantiyahan ang lubos na seguridad.',
      ],
    },
    {
      id: 'retention',
      title: 'Gaano katagal itinatago ang datos',
      blocks: [
        'Itinatago lamang namin ang impormasyon hangga’t kailangan para sa layunin nito:',
        [
          'Mga mensaheng hindi nauwi sa booking: hanggang 12 buwan pagkatapos ng huli nating ugnayan.',
          'Mga booking at komunikasyon tungkol sa proyekto: hangga’t kailangan para maibigay ang serbisyo at matugunan ang aming mga obligasyon sa batas, buwis at accounting.',
          'Mga IP address na ginagamit para limitahan ang pagpapadala ng form: mga 10 minuto, o hanggang sa susunod na pagpapadala pagkatapos noon.',
          'Ang random na numero para sa bilang ng mga live na bisita: mga isang minuto pagkaalis ninyo.',
          'Mga pagpiling nakatabi sa inyong browser: ayon sa ipinapakita sa talahanayan sa itaas.',
        ],
      ],
    },
    {
      id: 'rights',
      title: 'Ang inyong mga karapatan sa privacy',
      blocks: [
        'Alinsunod sa batas na umiiral, na maaaring kabilang ang Personal Information Protection Act (PIPA) ng Alberta at ang Personal Information Protection and Electronic Documents Act (PIPEDA) ng Canada, maaari ninyong hilingin sa amin na:',
        [
          'sabihin sa inyo kung anong personal na impormasyon ang hawak namin tungkol sa inyo at kung paano ito ginamit, at bigyan kayo ng access dito',
          'itama ang impormasyong mali o hindi kumpleto',
          'itigil ang paggamit ng inyong impormasyon kung nakabatay iyon sa inyong pahintulot, o burahin ang hindi na namin kailangan',
        ],
        'Maaaring kailanganin naming kumpirmahin kung sino kayo bago kami kumilos sa isang kahilingan. Sasagot kami sa loob ng panahong itinakda ng batas.',
        'Kung hindi kayo nasiyahan sa aming sagot, maaari kayong makipag-ugnayan sa Office of the Information and Privacy Commissioner of Alberta o sa Office of the Privacy Commissioner of Canada.',
      ],
    },
    {
      id: 'contact',
      title: 'Makipag-ugnayan tungkol sa privacy',
      blocks: [{ contact: true }],
    },
    {
      id: 'changes',
      title: 'Mga pagbabago sa patakarang ito',
      blocks: ['Ia-update namin ang pahinang ito kapag nagbago ang aming mga gawi. Kung magbago sa mahalagang paraan ang mga opsiyonal na teknolohiya o ang mga layunin nito, muling itatanong ng website ang inyong mga pagpili.'],
    },
  ],
  contact: {
    email: 'Para sa mga tanong tungkol sa privacy, o para humiling tungkol sa inyong impormasyon, sumulat sa *{email}*.',
    form: 'Para sa mga tanong tungkol sa privacy, o para humiling tungkol sa inyong impormasyon, gamitin ang aming *contact form* at sabihin sa inyong mensahe na tungkol ito sa privacy.',
  },
  storage: {
    columns: ['Ano ang itinatabi', 'Bakit', 'Gaano katagal'],
    rows: {
      consent: 'Ang inyong mga pagpili sa privacy, kung kailan ninyo ginawa ang mga ito, ang bersiyon ng patakaran at ang mga huli ninyong pagbabago',
      language: 'Ang wikang pinili ninyo',
      theme: 'Ang light o dark na temang pinili ninyo',
      entry: 'Na nailagay na ninyo ang password ng website',
      sound: 'Kung naka-on ang tunog ng eksena, at ang lakas nito',
      scroll: 'Kung nasaan kayo sa bawat pahina, para doon kayo makabalik',
      functional: 'Ang inyong mga setting ng eksena, anggulo ng kamera, panahon, mapa at boses',
      media: 'Cookies at storage na inilalagay ng YouTube o Mapillary, kung papayagan ninyo ang mga ito',
    },
    kept: {
      browser: 'Hanggang burahin ninyo ang storage ng inyong browser',
      tab: 'Hanggang isara ninyo ang tab',
      consent: 'Hanggang bawiin ninyo ang pahintulot o burahin ang storage ng inyong browser',
      service: 'Itinatakda ng serbisyong iyon',
    },
  },
}
