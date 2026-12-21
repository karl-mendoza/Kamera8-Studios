/**
 * The privacy policy, in English: the original the other languages follow, block for block. A string is a
 * paragraph and an array is a list. `when` limits an item to sites that use that service. Say only what the site
 * really does, and change POLICY_VERSION in src/consent/consent.js when something here changes in a way that matters.
 */
export default {
  updated: 'Last updated {date}',
  sections: [
    {
      id: 'introduction',
      title: 'Introduction',
      blocks: [
        '{studio} is a photography and film studio. This policy explains how we collect, use, store and protect personal information through this website, mainly what you send us from the Contact page.',
        'We aim to collect only what we need to answer you and to run the website. The website has no advertising or marketing trackers, and we do not sell the information you send us.',
      ],
    },
    {
      id: 'collection',
      title: 'Information we collect',
      blocks: [
        'When you send an inquiry, we receive what you enter in the contact form:',
        [
          'your name and email address',
          'the service you are interested in',
          'the date and type of your event, if you choose to give them',
          'your message, with any project details you write in it',
        ],
        'The form does not ask for a phone number, a company name or payment details. Please leave sensitive information out of your message.',
        'Some technical information is processed when you visit:',
        [
          'Your IP address, browser type and the pages requested, which every browser sends. Our hosting provider may record these in its server logs.',
          'Your IP address, held briefly in the server’s temporary memory to limit repeated form submissions and other misuse. The website does not save it to a database.',
          'A random number made each time you open the website, used only to show how many visitors are online. It is not stored on your device or linked to your name or inquiry.',
        ],
      ],
    },
    {
      id: 'use',
      title: 'How we use information',
      blocks: [
        'We use this information to:',
        [
          'answer your inquiry and talk with you about your project',
          'prepare proposals and quotations',
          'provide the services you ask for',
          'manage our business communications with you',
          'keep the website working, limit misuse and show how many visitors are online',
        ],
        'We do not use inquiry details to send promotional messages. If that ever changes, we will ask for your separate consent first.',
      ],
    },
    {
      id: 'cookies',
      title: 'Cookies and similar technologies',
      blocks: [
        'The website itself sets no cookies. It keeps a few choices in your browser’s own storage, which works in a similar way. Optional technologies stay off until you allow them.',
        { storage: true },
        'If you withdraw a choice, the technology stops and the website deletes what it had saved for it in your browser. We cannot delete cookies that other services set on their own domains. You can remove those in your browser’s settings.',
        { preferences: true },
      ],
    },
    {
      id: 'sharing',
      title: 'Information sharing',
      blocks: [
        'We share information only as needed to run the website and to answer you. It may be handled by:',
        [
          'our website hosting provider, which delivers the pages and processes technical information and form submissions',
          'our email or message delivery provider, which carries your inquiry from the website to us',
          { when: 'youtube', text: 'YouTube (Google), which plays our background film if you allow external media. The film’s still picture comes from Google’s image server on every visit to the home page.' },
          { when: 'mapillary', text: 'Mapillary (Meta), which provides the Street View photos if you allow external media and open Street View' },
          'OpenStreetMap, which provides map images when the map is shown in that style',
          { when: 'sample', text: 'Unsplash and Mixkit, which provide sample pictures and films' },
          'Instagram and Facebook (Meta), which provide our own posts when they are shown here',
        ],
        'When your browser loads content from one of these services, that service receives your IP address and browser details, and handles them under its own policies.',
        'Some of these providers may store or process information outside Canada, including in the United States, where the laws of that place apply. You can contact us with questions about this. We may also disclose information when the law requires it.',
      ],
    },
    {
      id: 'security',
      title: 'Data storage and security',
      blocks: [
        'These safeguards are in place on the website:',
        [
          'The website keeps no database of inquiries. They are passed on to us and then removed from the website’s memory.',
          'The server checks every form submission, and limits automated and repeated ones.',
          'Secret keys for Instagram, Facebook and message delivery stay on the server and are not part of the public website.',
          'The record of your privacy choices holds no name or contact details, and stays in your browser.',
        ],
        'No website or email system is completely secure, so we cannot guarantee absolute security.',
      ],
    },
    {
      id: 'retention',
      title: 'Data retention',
      blocks: [
        'We keep information only as long as its purpose requires:',
        [
          'Inquiries that do not lead to a booking: up to 12 months after our last contact.',
          'Bookings and project communications: as long as needed to provide the service and to meet our legal, tax and accounting obligations.',
          'IP addresses used to limit form submissions: about 10 minutes, or until the next submission after that.',
          'The random number for the live visitor count: about one minute after you leave.',
          'Choices kept in your browser: as shown in the table above.',
        ],
      ],
    },
    {
      id: 'rights',
      title: 'Your privacy rights',
      blocks: [
        'Subject to the law that applies, which may include Alberta’s Personal Information Protection Act (PIPA) and Canada’s Personal Information Protection and Electronic Documents Act (PIPEDA), you may ask us to:',
        [
          'tell you what personal information we hold about you and how it has been used, and give you access to it',
          'correct information that is wrong or incomplete',
          'stop using your information where that depends on your consent, or delete what we no longer need',
        ],
        'We may need to confirm who you are before we act on a request. We will answer within the time the law sets.',
        'If our answer does not satisfy you, you can contact the Office of the Information and Privacy Commissioner of Alberta or the Office of the Privacy Commissioner of Canada.',
      ],
    },
    {
      id: 'contact',
      title: 'Contact us about privacy',
      blocks: [{ contact: true }],
    },
    {
      id: 'changes',
      title: 'Changes to this policy',
      blocks: ['We will update this page when our practices change. If the optional technologies or their purposes change in an important way, the website will ask for your choices again.'],
    },
  ],
  contact: {
    email: 'For questions about privacy, or to make a request about your information, write to *{email}*.',
    form: 'For questions about privacy, or to make a request about your information, use our *contact form* and say in your message that it is about privacy.',
  },
  storage: {
    columns: ['What is kept', 'Why', 'How long'],
    rows: {
      consent: 'Your privacy choices, when you made them, the policy version and your last few changes',
      language: 'The language you chose',
      theme: 'The light or dark theme you chose',
      entry: 'That you have entered the website’s password',
      sound: 'Whether the scene’s sound is on, and its volume',
      scroll: 'Where you were on each page, so going back returns you there',
      functional: 'Your scene, camera view, weather, map and voice settings',
      media: 'Cookies and storage set by YouTube or Mapillary, if you allow them',
    },
    kept: {
      browser: 'Until you clear your browser’s storage',
      tab: 'Until you close the tab',
      consent: 'Until you withdraw consent or clear your browser’s storage',
      service: 'Set by that service',
    },
  },
}
