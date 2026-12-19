/**
 * What the couple and the officiant say in the Weddings scene, in each
 * language the voices can speak (weddingSpeech.js), for when the visitor
 * chooses one over the original voices, which say nothing in any language.
 *
 * The score (weddingSound.js) marks each line with the part it plays
 * (`part`): what the two of them say to each other as they come down the
 * aisle (`together`: she says the first, he answers) and what he calls out
 * (`proud`); what they say quietly at golden hour (`quiet`: either may begin,
 * so these say nothing of who is who); and the ceremony, in order. Where a part
 * has several lines, the score says which (`n`, and `side` for which of a
 * pair). Each is about as long as the line the score gives time for.
 */

export const WORDS = {
  en: {
    together: [
      ['We’re married!', 'We really did it.'],
      ['I can’t believe it!', 'Best day of my life.'],
      ['Look at everyone!', 'They’re all here for us.'],
      ['My mom is crying!', 'So is mine, look!'],
      ['Husband and wife!', 'Forever and always.'],
    ],
    proud: ['We did it!', 'She said yes!', 'Let’s celebrate!', 'Best day ever!', 'We’re married!'],
    quiet: [
      ['Look at that light.', 'It’s beautiful.'],
      ['I love you so much.', 'I love you more.'],
      ['Let’s stay here forever.', 'Just the two of us.'],
      ['Listen to the crickets.', 'It’s so peaceful here.'],
      ['Remember this moment.', 'I always will.'],
    ],
    welcome: 'Friends, we are gathered here today.',
    vow: 'I promise to love you, every single day.',
    ask: 'Do you take him as your husband?',
    answer: 'I do.',
    promise: 'With all my heart.',
    pronounce: 'You may now kiss the bride!',
  },
  fr: {
    together: [
      ['On est mariés !', 'On l’a vraiment fait.'],
      ['Je n’y crois pas !', 'Le plus beau jour de ma vie.'],
      ['Regarde tout le monde !', 'Ils sont tous là pour nous.'],
      ['Ma mère pleure !', 'La mienne aussi, regarde !'],
      ['Mari et femme !', 'Pour toujours.'],
    ],
    proud: ['On l’a fait !', 'Elle a dit oui !', 'Allez, on fête ça !', 'Le plus beau jour !', 'On est mariés !'],
    quiet: [
      ['Regarde cette lumière.', 'C’est magnifique.'],
      ['Je t’aime tellement.', 'Je t’aime encore plus.'],
      ['Restons ici pour toujours.', 'Rien que nous deux.'],
      ['Écoute les grillons.', 'C’est si paisible ici.'],
      ['Souviens-toi de ce moment.', 'Toujours.'],
    ],
    welcome: 'Chers amis, nous sommes réunis aujourd’hui.',
    vow: 'Je promets de t’aimer, chaque jour de ma vie.',
    ask: 'Le prenez-vous pour époux ?',
    answer: 'Oui.',
    promise: 'De tout mon cœur.',
    pronounce: 'Vous pouvez embrasser la mariée !',
  },
  es: {
    together: [
      ['¡Estamos casados!', 'Lo logramos de verdad.'],
      ['¡No lo puedo creer!', 'El mejor día de mi vida.'],
      ['¡Mira a todos!', 'Todos vinieron por nosotros.'],
      ['¡Mi mamá está llorando!', '¡La mía también, mira!'],
      ['¡Marido y mujer!', 'Para siempre.'],
    ],
    proud: ['¡Lo logramos!', '¡Dijo que sí!', '¡A celebrar!', '¡El mejor día!', '¡Ya estamos casados!'],
    quiet: [
      ['Mira esa luz.', 'Es hermosa.'],
      ['Te quiero tanto.', 'Yo te quiero más.'],
      ['Quedémonos aquí para siempre.', 'Solo nosotros dos.'],
      ['Escucha los grillos.', 'Qué paz hay aquí.'],
      ['Recuerda este momento.', 'Siempre lo haré.'],
    ],
    welcome: 'Queridos amigos, estamos aquí reunidos hoy.',
    vow: 'Prometo amarte, cada día de mi vida.',
    ask: '¿Lo aceptas como tu esposo?',
    answer: 'Sí, acepto.',
    promise: 'Con todo mi corazón.',
    pronounce: '¡Puedes besar a la novia!',
  },
  fil: {
    together: [
      ['Kasal na tayo!', 'Nagawa talaga natin.'],
      ['Hindi ako makapaniwala!', 'Pinakamasayang araw ng buhay ko.'],
      ['Tingnan mo silang lahat!', 'Nandito sila para sa atin.'],
      ['Umiiyak si Mama!', 'Pati si Mama ko, tingnan mo!'],
      ['Mag-asawa na tayo!', 'Habambuhay.'],
    ],
    proud: ['Nagawa natin!', 'Oo ang sagot niya!', 'Magdiwang tayo!', 'Pinakamasayang araw!', 'Kasal na kami!'],
    quiet: [
      ['Tingnan mo ang liwanag.', 'Ang ganda.'],
      ['Mahal na mahal kita.', 'Mas mahal kita.'],
      ['Dito na lang tayo habambuhay.', 'Tayong dalawa lang.'],
      ['Pakinggan mo ang mga kuliglig.', 'Ang payapa dito.'],
      ['Tandaan mo ang sandaling ito.', 'Lagi kong tatandaan.'],
    ],
    welcome: 'Mga kaibigan, nagtipon tayo ngayong araw.',
    vow: 'Pangako kong mamahalin ka, araw-araw ng buhay ko.',
    ask: 'Tinatanggap mo ba siya bilang iyong asawa?',
    answer: 'Opo.',
    promise: 'Nang buong puso.',
    pronounce: 'Maaari mo nang halikan ang nobya!',
  },
  de: {
    together: [
      ['Wir sind verheiratet!', 'Wir haben es wirklich getan.'],
      ['Ich kann es nicht glauben!', 'Der schönste Tag meines Lebens.'],
      ['Schau dir alle an!', 'Sie sind alle für uns hier.'],
      ['Meine Mama weint!', 'Meine auch, schau!'],
      ['Mann und Frau!', 'Für immer.'],
    ],
    proud: ['Wir haben’s geschafft!', 'Sie hat Ja gesagt!', 'Lasst uns feiern!', 'Der schönste Tag!', 'Frisch verheiratet!'],
    quiet: [
      ['Schau dir das Licht an.', 'Wunderschön.'],
      ['Ich liebe dich so sehr.', 'Ich liebe dich mehr.'],
      ['Lass uns für immer hierbleiben.', 'Nur wir zwei.'],
      ['Hör mal, die Grillen.', 'Es ist so friedlich hier.'],
      ['Merk dir diesen Moment.', 'Für immer.'],
    ],
    welcome: 'Liebe Freunde, wir sind heute hier versammelt.',
    vow: 'Ich verspreche, dich zu lieben, jeden Tag meines Lebens.',
    ask: 'Nimmst du ihn zu deinem Ehemann?',
    answer: 'Ja, ich will.',
    promise: 'Von ganzem Herzen.',
    pronounce: 'Sie dürfen die Braut jetzt küssen!',
  },
  it: {
    together: [
      ['Siamo sposati!', 'Ce l’abbiamo fatta davvero.'],
      ['Non ci posso credere!', 'Il giorno più bello della mia vita.'],
      ['Guarda tutti quanti!', 'Sono tutti qui per noi.'],
      ['Mia mamma sta piangendo!', 'Anche la mia, guarda!'],
      ['Marito e moglie!', 'Per sempre.'],
    ],
    proud: ['Ce l’abbiamo fatta!', 'Ha detto sì!', 'Festeggiamo!', 'Il giorno più bello!', 'Sposati, finalmente!'],
    quiet: [
      ['Guarda che luce.', 'È bellissima.'],
      ['Ti amo così tanto.', 'Io ti amo di più.'],
      ['Restiamo qui per sempre.', 'Solo noi due.'],
      ['Ascolta i grilli.', 'C’è tanta pace qui.'],
      ['Ricorda questo momento.', 'Per sempre.'],
    ],
    welcome: 'Cari amici, siamo qui riuniti oggi.',
    vow: 'Prometto di amarti, ogni giorno della mia vita.',
    ask: 'Vuoi prendere lui come tuo sposo?',
    answer: 'Sì, lo voglio.',
    promise: 'Con tutto il cuore.',
    pronounce: 'Puoi baciare la sposa!',
  },
  pt: {
    together: [
      ['Estamos casados!', 'Conseguimos mesmo.'],
      ['Não acredito!', 'O melhor dia da minha vida.'],
      ['Olha só todo mundo!', 'Estão todos aqui por nós.'],
      ['Minha mãe está chorando!', 'A minha também, olha!'],
      ['Marido e mulher!', 'Para sempre.'],
    ],
    proud: ['Conseguimos!', 'Ela disse sim!', 'Vamos comemorar!', 'O melhor dia!', 'Casados, finalmente!'],
    quiet: [
      ['Olha essa luz.', 'É linda.'],
      ['Eu te amo tanto.', 'Eu te amo mais.'],
      ['Vamos ficar aqui para sempre.', 'Só nós dois.'],
      ['Escuta os grilos.', 'Que paz aqui.'],
      ['Lembre deste momento.', 'Para sempre.'],
    ],
    welcome: 'Queridos amigos, estamos aqui reunidos hoje.',
    vow: 'Prometo te amar, todos os dias da minha vida.',
    ask: 'Você o aceita como seu marido?',
    answer: 'Sim, aceito.',
    promise: 'De todo o coração.',
    pronounce: 'Pode beijar a noiva!',
  },
  ja: {
    together: [
      ['結婚しちゃった！', '本当にやったね。'],
      ['信じられない！', '人生で最高の日だよ。'],
      ['みんなを見て！', 'みんな僕たちのために来てくれた。'],
      ['お母さんが泣いてる！', 'うちの母もだよ、ほら！'],
      ['夫婦になったね！', 'ずっと一緒だよ。'],
    ],
    proud: ['やったぞ！', '結婚したぞ！', 'お祝いしよう！', '最高の日だ！', 'みんな、ありがとう！'],
    quiet: [
      ['見て、あの光。', 'きれいだね。'],
      ['大好きだよ。', '私も大好き。'],
      ['ずっとここにいたいね。', '二人だけでね。'],
      ['虫の声が聞こえるね。', '静かだね。'],
      ['この瞬間を忘れないで。', '絶対に忘れない。'],
    ],
    welcome: '皆さま、本日はようこそお集まりくださいました。',
    vow: '毎日あなたを愛し続けることを誓います。',
    ask: 'あなたは彼を夫とすることを誓いますか？',
    answer: '誓います。',
    promise: '心から。',
    pronounce: 'では、誓いのキスを。',
  },
}

/** The parts of the ceremony, in order: none of them is ever let go for being late, or the vows would not make sense. */
export const CEREMONY = ['welcome', 'vow', 'ask', 'answer', 'promise', 'pronounce']

/** What a line of the score says in a language (`code`), or null if it has no words there (a laugh, a cheer). */
export function wordsOf(code, line) {
  const book = WORDS[code]
  const part = line?.part && book ? book[line.part] : null
  if (!part) return null
  if (typeof part === 'string') return part
  const entry = part[(line.n ?? 0) % part.length]
  return Array.isArray(entry) ? entry[line.side ?? 0] : entry
}
