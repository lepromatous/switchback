// The AI apps that can open a website and fill out a form for someone. Facts checked December 25, 2026 against each company's own pages.
// Links go to the real apps only: look-alikes with similar names charge people money.
export const HELPERS = {
  muse: {
    n: 'Muse',
    free: true,
    cost: ['Free', 'Gratis'],
    by: 'Meta',
    links: {
      iphone: 'https://apps.apple.com/us/app/muse-from-meta/id6760173601',
      android: 'https://play.google.com/store/apps/details?id=com.facebook.aura',
      pc: 'https://muse.ai/',
    },
    one: [
      'From Meta, the company behind Facebook. You don’t need Facebook. A good first choice.',
      'De Meta, la empresa de Facebook. No necesita Facebook. Buena primera opción.',
    ],
    facts: [
      ['Free, with a weekly limit.', 'Gratis, con un límite por semana.'],
      [
        'Works on an iPhone, an Android phone or any computer, including one at the library.',
        'Funciona en iPhone, Android o cualquier computadora, incluso en la biblioteca.',
      ],
      [
        'You sign up with an email address or a phone number. You must be 18 or older.',
        'Se registra con un correo o un teléfono. Debe tener 18 años o más.',
      ],
    ],
    app: [
      'Use this button. It opens the real app, called “Muse from Meta”. Other apps use a similar name and some charge money.',
      'Use este botón. Abre la aplicación verdadera, “Muse from Meta”. Hay otras con nombre parecido y algunas cobran.',
    ],
    start: [
      'Type your email or phone number, then the code Muse sends you. If it offers to connect your email or calendar, you can skip that.',
      'Escriba su correo o teléfono y luego el código que le mande Muse. Si le ofrece conectar su correo o calendario, puede omitirlo.',
    ],
    file: [
      'Press the plus sign beside the message box, choose Add Files, and pick {x}.',
      'Presione el signo más junto al cuadro de mensaje, elija Add Files (agregar archivos) y escoja {x}.',
    ],
    priv: [
      'To stop Meta from training its AI on them, open Settings in Muse, then Data controls, and turn off “Help improve our AI models”.',
      'Para que Meta no entrene su inteligencia artificial con ellos, abra Settings en Muse, luego Data controls, y apague “Help improve our AI models”.',
    ],
  },
  gemini: {
    n: 'Gemini',
    free: true,
    cost: ['Free', 'Gratis'],
    by: 'Google',
    links: {
      iphone: 'https://apps.apple.com/us/app/google-gemini/id6477489729',
      android: 'https://play.google.com/store/apps/details?id=com.google.android.apps.bard',
      pc: 'https://gemini.google.com/',
    },
    one: [
      'From Google. Its new Agent began December 14 and may not be on your account yet.',
      'De Google. Su nuevo Agent empezó el 14 de diciembre y quizá aún no esté en su cuenta.',
    ],
    facts: [
      ['Free, with limits.', 'Gratis, con límites.'],
      [
        'You need your own Google account, not one from work or school. You must be 18 or older.',
        'Necesita su propia cuenta de Google, no una del trabajo o la escuela. Debe tener 18 años o más.',
      ],
      [
        'If you don’t see a tab called Agent, use Muse for now.',
        'Si no ve una pestaña llamada Agent, use Muse por ahora.',
      ],
    ],
    app: [
      'Use this button. It opens the real app, called “Google Gemini”.',
      'Use este botón. Abre la aplicación verdadera, “Google Gemini”.',
    ],
    start: [
      'Sign in with your Google account. Open the menu and choose Agent. It asks you to turn on a few settings before it can work.',
      'Entre con su cuenta de Google. Abra el menú y elija Agent. Le pide activar algunos ajustes antes de trabajar.',
    ],
    file: [
      'Press the plus sign beside the message box, choose Upload files, and pick {x}.',
      'Presione el signo más junto al cuadro de mensaje, elija Upload files (subir archivos) y escoja {x}.',
    ],
    priv: [
      'You can see and delete what Google keeps under Activity in Gemini’s settings.',
      'Puede ver y borrar lo que Google guarda en Activity, en los ajustes de Gemini.',
    ],
  },
  dot: {
    n: 'ChatGPT dot',
    free: false,
    cost: ['$20 a month', '$20 al mes'],
    by: 'OpenAI',
    links: {
      iphone: 'https://apps.apple.com/us/app/chatgpt/id6448311069',
      android: 'https://play.google.com/store/apps/details?id=com.openai.chatgpt',
      pc: 'https://chatgpt.com/dots',
    },
    one: [
      'Only if you already pay for ChatGPT Plus. The free ChatGPT can’t do this.',
      'Solo si ya paga ChatGPT Plus. El ChatGPT gratis no puede hacer esto.',
    ],
    facts: [
      [
        'It comes with ChatGPT Plus, which costs $20 a month. Don’t buy it just for this: Muse is free.',
        'Viene con ChatGPT Plus, que cuesta $20 al mes. No lo compre solo para esto: Muse es gratis.',
      ],
      [
        'Works in the ChatGPT app, or on a computer. It doesn’t work in a phone’s web browser.',
        'Funciona en la aplicación ChatGPT o en una computadora. No funciona en el navegador del teléfono.',
      ],
      ['You must be 18 or older.', 'Debe tener 18 años o más.'],
    ],
    app: [
      'Use this button. It opens the real app, called “ChatGPT”, from OpenAI.',
      'Use este botón. Abre la aplicación verdadera, “ChatGPT”, de OpenAI.',
    ],
    start: [
      'Sign in to the account that has ChatGPT Plus, then open the Dot tab. The first time, it asks you to name your dot.',
      'Entre a la cuenta que tiene ChatGPT Plus y abra la pestaña Dot. La primera vez le pide ponerle nombre.',
    ],
    file: [
      'Press the plus sign beside the message box and pick {x}.',
      'Presione el signo más junto al cuadro de mensaje y escoja {x}.',
    ],
    priv: [
      'ChatGPT’s settings have a page called Data controls where you can turn off training on your chats.',
      'En los ajustes de ChatGPT hay una página llamada Data controls donde puede apagar el entrenamiento con sus chats.',
    ],
  },
  duet: {
    n: 'Claude Duet',
    free: false,
    cost: ['$20 a month', '$20 al mes'],
    by: 'Anthropic',
    links: {
      iphone: 'https://claude.com/download',
      android: 'https://claude.com/download',
      pc: 'https://claude.ai/duet',
    },
    one: [
      'Only if you already pay for Claude. The free Claude doesn’t include it.',
      'Solo si ya paga Claude. El Claude gratis no lo incluye.',
    ],
    facts: [
      [
        'It comes with Claude Pro, which costs $20 a month. Don’t buy it just for this: Muse is free.',
        'Viene con Claude Pro, que cuesta $20 al mes. No lo compre solo para esto: Muse es gratis.',
      ],
      [
        'Works on an iPhone, an Android phone or a computer. It’s a separate app from Claude.',
        'Funciona en iPhone, Android o computadora. Es una aplicación aparte de Claude.',
      ],
      ['You must be 18 or older.', 'Debe tener 18 años o más.'],
    ],
    app: [
      'Use this button. On the page that opens, choose Claude Duet for your phone.',
      'Use este botón. En la página que se abre, elija Claude Duet para su teléfono.',
    ],
    start: [
      'Sign in to the account that has your paid Claude plan. It offers to connect your email and calendar. You can skip that here.',
      'Entre a la cuenta que tiene su plan de Claude. Le ofrece conectar su correo y calendario. Aquí puede omitirlo.',
    ],
    file: [
      'Press the plus sign beside the message box and pick {x}.',
      'Presione el signo más junto al cuadro de mensaje y escoja {x}.',
    ],
    priv: [
      'Claude’s settings have a Privacy page where you can choose whether your chats are used for training.',
      'En los ajustes de Claude hay una página de Privacy donde elige si sus chats se usan para entrenamiento.',
    ],
  },
};
export const helper = k => HELPERS[k] ?? HELPERS.muse;
