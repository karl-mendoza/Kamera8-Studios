export default {
  updated: 'Última actualización: {date}',
  sections: [
    {
      id: 'introduction',
      title: 'Introducción',
      blocks: [
        '{studio} es un estudio de fotografía y cine. Esta política explica cómo recopilamos, utilizamos, conservamos y protegemos la información personal a través de este sitio web, principalmente lo que nos envías desde la página de contacto.',
        'Procuramos recopilar solo lo necesario para responderte y mantener el sitio en funcionamiento. El sitio no tiene rastreadores publicitarios ni de marketing, y no vendemos la información que nos envías.',
      ],
    },
    {
      id: 'collection',
      title: 'Información que recopilamos',
      blocks: [
        'Cuando envías una consulta, recibimos lo que escribes en el formulario de contacto:',
        [
          'tu nombre y tu correo electrónico',
          'el servicio que te interesa',
          'la fecha y el tipo de tu evento, si decides indicarlos',
          'tu mensaje, con los detalles del proyecto que incluyas en él',
        ],
        'El formulario no pide número de teléfono, nombre de empresa ni datos de pago. Por favor, no incluyas información sensible en tu mensaje.',
        'Cuando visitas el sitio se trata cierta información técnica:',
        [
          'Tu dirección IP, el tipo de navegador y las páginas solicitadas, que todos los navegadores envían. Nuestro proveedor de alojamiento puede guardarlos en los registros de sus servidores.',
          'Tu dirección IP, que se mantiene brevemente en la memoria temporal del servidor para limitar los envíos repetidos del formulario y otros abusos. El sitio no la guarda en una base de datos.',
          'Un número aleatorio creado cada vez que abres el sitio, utilizado solo para mostrar cuántos visitantes hay en línea. No se guarda en tu dispositivo ni se vincula a tu nombre o consulta.',
        ],
      ],
    },
    {
      id: 'use',
      title: 'Cómo utilizamos la información',
      blocks: [
        'Utilizamos esta información para:',
        [
          'responder a tu consulta y hablar contigo sobre tu proyecto',
          'preparar propuestas y presupuestos',
          'prestar los servicios que nos pidas',
          'gestionar nuestras comunicaciones comerciales contigo',
          'mantener el sitio en funcionamiento, limitar abusos y mostrar cuántos visitantes hay en línea',
        ],
        'No utilizamos los datos de las consultas para enviar mensajes promocionales. Si eso cambiara, antes te pediríamos un consentimiento aparte.',
      ],
    },
    {
      id: 'cookies',
      title: 'Cookies y tecnologías similares',
      blocks: [
        'El sitio web en sí no instala cookies. Guarda algunas elecciones en el almacenamiento de tu navegador, que funciona de forma parecida. Las tecnologías opcionales permanecen desactivadas hasta que las permitas.',
        { storage: true },
        'Si retiras una elección, la tecnología se detiene y el sitio elimina lo que había guardado para ella en tu navegador. No podemos eliminar las cookies que otros servicios instalan en sus propios dominios. Puedes borrarlas en los ajustes de tu navegador.',
        { preferences: true },
      ],
    },
    {
      id: 'sharing',
      title: 'Con quién compartimos información',
      blocks: [
        'Compartimos información solo en la medida necesaria para mantener el sitio y responderte. Pueden tratarla:',
        [
          'nuestro proveedor de alojamiento web, que sirve las páginas y procesa la información técnica y los envíos del formulario',
          'nuestro proveedor de envío de correo o mensajes, que nos hace llegar tu consulta desde el sitio',
          { when: 'youtube', text: 'YouTube (Google), que reproduce nuestra película de fondo si permites el contenido externo. La imagen fija de la película procede del servidor de imágenes de Google en cada visita a la página de inicio.' },
          { when: 'mapillary', text: 'Mapillary (Meta), que proporciona las fotos de Street View si permites el contenido externo y abres Street View' },
          'OpenStreetMap, que proporciona las imágenes del mapa cuando se muestra en ese estilo',
          { when: 'sample', text: 'Unsplash y Mixkit, que proporcionan fotos y películas de muestra' },
          'Instagram y Facebook (Meta), que proporcionan nuestras propias publicaciones cuando se muestran aquí',
        ],
        'Cuando tu navegador carga contenido de uno de estos servicios, ese servicio recibe tu dirección IP y datos de tu navegador, y los trata según sus propias políticas.',
        'Algunos de estos proveedores pueden conservar o tratar información fuera de Canadá, incluidos los Estados Unidos, donde se aplican las leyes de ese lugar. Puedes contactarnos si tienes preguntas al respecto. También podemos comunicar información cuando la ley lo exija.',
      ],
    },
    {
      id: 'security',
      title: 'Almacenamiento y seguridad de los datos',
      blocks: [
        'El sitio web aplica estas medidas:',
        [
          'El sitio no mantiene ninguna base de datos de consultas. Se nos transmiten y después se eliminan de la memoria del sitio.',
          'El servidor comprueba cada envío del formulario y limita los automatizados y repetidos.',
          'Las claves secretas de Instagram, Facebook y del envío de mensajes permanecen en el servidor y no forman parte del sitio público.',
          'El registro de tus elecciones de privacidad no contiene nombre ni datos de contacto y permanece en tu navegador.',
        ],
        'Ningún sitio web ni sistema de correo es completamente seguro, por lo que no podemos garantizar una seguridad absoluta.',
      ],
    },
    {
      id: 'retention',
      title: 'Conservación de los datos',
      blocks: [
        'Conservamos la información solo el tiempo que su finalidad requiere:',
        [
          'Consultas que no terminan en una reserva: hasta 12 meses después de nuestro último contacto.',
          'Reservas y comunicaciones de proyectos: el tiempo necesario para prestar el servicio y cumplir nuestras obligaciones legales, fiscales y contables.',
          'Direcciones IP utilizadas para limitar los envíos del formulario: unos 10 minutos, o hasta el siguiente envío posterior.',
          'El número aleatorio del recuento de visitantes en directo: alrededor de un minuto después de que te vayas.',
          'Elecciones guardadas en tu navegador: según se indica en la tabla anterior.',
        ],
      ],
    },
    {
      id: 'rights',
      title: 'Tus derechos de privacidad',
      blocks: [
        'Con sujeción a la ley aplicable, que puede incluir la Personal Information Protection Act (PIPA) de Alberta y la Personal Information Protection and Electronic Documents Act (PIPEDA) de Canadá, puedes pedirnos que:',
        [
          'te digamos qué información personal tenemos sobre ti y cómo se ha utilizado, y te demos acceso a ella',
          'corrijamos información errónea o incompleta',
          'dejemos de usar tu información cuando eso dependa de tu consentimiento, o eliminemos la que ya no necesitemos',
        ],
        'Es posible que debamos confirmar tu identidad antes de atender una solicitud. Responderemos dentro del plazo que fije la ley.',
        'Si nuestra respuesta no te satisface, puedes dirigirte a la Office of the Information and Privacy Commissioner of Alberta o a la Office of the Privacy Commissioner of Canada.',
      ],
    },
    {
      id: 'contact',
      title: 'Contacto sobre privacidad',
      blocks: [{ contact: true }],
    },
    {
      id: 'changes',
      title: 'Cambios en esta política',
      blocks: ['Actualizaremos esta página cuando cambien nuestras prácticas. Si las tecnologías opcionales o sus finalidades cambian de forma importante, el sitio volverá a pedirte tus elecciones.'],
    },
  ],
  contact: {
    email: 'Si tienes preguntas sobre privacidad o quieres hacer una solicitud sobre tu información, escribe a *{email}*.',
    form: 'Si tienes preguntas sobre privacidad o quieres hacer una solicitud sobre tu información, utiliza nuestro *formulario de contacto* e indica en tu mensaje que se trata de privacidad.',
  },
  storage: {
    columns: ['Qué se guarda', 'Para qué', 'Cuánto tiempo'],
    rows: {
      consent: 'Tus elecciones de privacidad, cuándo las hiciste, la versión de la política y tus últimos cambios',
      language: 'El idioma que elegiste',
      theme: 'El tema claro u oscuro que elegiste',
      entry: 'Que has introducido la contraseña del sitio',
      sound: 'Si el sonido de la escena está activado y su volumen',
      scroll: 'Tu posición en cada página, para volver a ella al retroceder',
      functional: 'Tus ajustes de escena, vista, clima, mapa y voz',
      media: 'Cookies y almacenamiento de YouTube o Mapillary, si los permites',
    },
    kept: {
      browser: 'Hasta que borres el almacenamiento del navegador',
      tab: 'Hasta que cierres la pestaña',
      consent: 'Hasta que retires el consentimiento o borres el almacenamiento del navegador',
      service: 'Lo fija ese servicio',
    },
  },
}
