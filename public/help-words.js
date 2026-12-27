// The wording of the Help page, in English and Spanish. Lists are written as [title, words] pairs, or as plain lines.
export const HELP_WORDS = {
  hp_T: ['Help getting the job', 'Ayuda para conseguir el trabajo'],
  hp_lead: ['Tap what you need. Everything here is free.', 'Toque lo que necesita. Todo aquí es gratis.'],

  hp_resT: ['Make or fix a resume', 'Hacer o arreglar un currículum'],
  hp_res: [
    'Build one on your phone by tapping, typing or talking, or upload yours and clean it up. You get a Word file and a PDF that hiring software can read.',
    'Hágalo en su teléfono tocando, escribiendo o hablando, o suba el suyo para arreglarlo. Recibe un archivo de Word y un PDF que los programas de contratación pueden leer.',
  ],
  hp_resGo: ['Open my resume', 'Abrir mi currículum'],

  hp_formT: ['Fill out an online application', 'Llenar una solicitud en línea'],
  hp_form: [
    [
      [
        'Have these ready',
        'Your resume file on your phone, the dates of your last few jobs, and the phone numbers of two or three people who’ve worked with you. Ask them first.',
      ],
      ['Apply on the employer’s own site', 'Every job here links to it. Use an email you check every day.'],
      [
        'Check what it filled in for you',
        'Many sites copy your resume into boxes and get titles, dates or employers wrong. Fix each one before you go on.',
      ],
      [
        'Be exact on yes-or-no questions',
        'Questions about licenses, shifts, age 18 and permission to work are often sorted by software. A wrong tap can end the application. Always answer truthfully.',
      ],
      [
        'Use the posting’s own words',
        'If it says “guest service” and you’ve done that, write “guest service”, not just “helped people”.',
      ],
      [
        'If it asks what pay you want',
        'Use the range in the posting. If there isn’t one, write “negotiable” when it lets you.',
      ],
      [
        'Save proof',
        'Take a screenshot of the page that says it was received. Then mark the job “I applied” on your list, so we can remind you to follow up.',
      ],
    ],
    [
      [
        'Tenga esto a la mano',
        'Su currículum guardado en el teléfono, las fechas de sus últimos trabajos y los teléfonos de dos o tres personas que han trabajado con usted. Pídales permiso antes.',
      ],
      [
        'Postúlese en el sitio del empleador',
        'Cada trabajo aquí lleva a ese sitio. Use un correo que revise todos los días.',
      ],
      [
        'Revise lo que se llenó solo',
        'Muchos sitios copian su currículum en las casillas y se equivocan en puestos, fechas o empresas. Corrija cada una antes de seguir.',
      ],
      [
        'Sea exacto en las preguntas de sí o no',
        'Las preguntas sobre licencias, turnos, ser mayor de 18 y permiso para trabajar a menudo las clasifica un programa. Un toque equivocado puede terminar la solicitud. Conteste siempre con la verdad.',
      ],
      [
        'Use las palabras del anuncio',
        'Si dice “guest service” y usted lo ha hecho, escriba “guest service”, no solo “helped people”.',
      ],
      [
        'Si pregunta cuánto quiere ganar',
        'Use el rango del anuncio. Si no hay, escriba “negotiable” si se lo permite.',
      ],
      [
        'Guarde una prueba',
        'Tome una captura de la página que dice que la recibieron. Luego marque el trabajo como “Ya apliqué” en su lista para recordarle dar seguimiento.',
      ],
    ],
  ],

  hp_aiT: ['Have an AI app fill out applications for you', 'Que una aplicación de IA llene las solicitudes por usted'],
  hp_ai: [
    'This is optional. Some AI apps can open an employer’s website and fill in the form while you watch from your phone. You choose the jobs, check the answers, and say yes before anything is sent.',
    'Es opcional. Algunas aplicaciones de IA pueden abrir el sitio del empleador y llenar el formulario mientras usted mira en su teléfono. Usted elige los trabajos, revisa las respuestas y da el sí antes de que se envíe algo.',
  ],
  hp_aiSteps: [
    [
      ['Pick jobs', 'Tap “Add to list” on the ones you want.'],
      ['Add your resume', 'Build one here or upload yours.'],
      ['Answer the usual questions once', 'Start date, pay, permission to work. They’re saved on this device.'],
      ['Choose an app', 'We link to the real ones. Muse is free and a good first choice.'],
      [
        'Copy our instructions and paste them in the app',
        'They hold your jobs, your answers and strict rules. Attach your resume when it asks.',
      ],
      [
        'Check, then say yes',
        'It shows you each application first. You make accounts, type passwords and sign things yourself.',
      ],
      ['Paste its report back here', 'Your list updates with what was sent and what still needs you.'],
    ],
    [
      ['Elija trabajos', 'Toque “A mi lista” en los que quiera.'],
      ['Agregue su currículum', 'Hágalo aquí o suba el suyo.'],
      [
        'Conteste una vez las preguntas de siempre',
        'Fecha para empezar, pago, permiso para trabajar. Se guardan en este dispositivo.',
      ],
      ['Elija una aplicación', 'Le damos el enlace a las verdaderas. Muse es gratis y buena para empezar.'],
      [
        'Copie nuestras instrucciones y péguelas en la aplicación',
        'Llevan sus trabajos, sus respuestas y reglas estrictas. Adjunte su currículum cuando se lo pida.',
      ],
      [
        'Revise y dé el sí',
        'Le muestra cada solicitud antes de enviarla. Usted crea las cuentas, escribe las contraseñas y firma.',
      ],
      ['Pegue aquí su reporte', 'Su lista se actualiza con lo que se envió y lo que falta.'],
    ],
  ],
  hp_aiGo: ['Set it up', 'Prepararlo'],
  hp_aiFirst: ['First, pick some jobs', 'Primero, elija trabajos'],
  hp_aiHave: ['On your list: {n}. Resume: {r}.', 'En su lista: {n}. Currículum: {r}.'],
  hp_yes: ['ready', 'listo'],
  hp_no: ['not yet', 'todavía no'],
  hp_aiApps: ['Apps that can do this', 'Aplicaciones que pueden hacerlo'],
  hp_aiRulesT: ['What our instructions tell it', 'Lo que le dicen nuestras instrucciones'],
  hp_aiRules: [
    [
      'Use only what’s true in your resume and answers. Never make anything up.',
      'Stop and ask you if a question isn’t covered.',
      'Never enter your Social Security number, birth date, bank details or ID.',
      'Leave race, gender, disability and veteran questions as “I don’t wish to answer”.',
      'Never pay for anything, and skip sites that don’t allow software to apply.',
    ],
    [
      'Usar solo lo que es cierto en su currículum y sus respuestas. Nunca inventar.',
      'Detenerse y preguntarle si algo no está contestado.',
      'Nunca escribir su Seguro Social, fecha de nacimiento, datos del banco ni identificación.',
      'Dejar las preguntas de raza, género, discapacidad y servicio militar en “I don’t wish to answer”.',
      'Nunca pagar nada, y saltarse los sitios que no permiten programas.',
    ],
  ],

  hp_intT: ['Practice for an interview', 'Practicar para una entrevista'],
  hp_int: [
    'Say your answers out loud. One minute each is about right.',
    'Diga sus respuestas en voz alta. Un minuto para cada una está bien.',
  ],
  hp_q: ['Question {n} of {a}', 'Pregunta {n} de {a}'],
  hp_mine: ['Your answer', 'Su respuesta'],
  hp_mineTip: ['We don’t save your answers. They stay in your browser only.', 'No guardamos sus respuestas. Se quedan solo en su navegador.'],
  hp_nextQ: ['Next question', 'Siguiente pregunta'],
  hp_qs: [
    [
      [
        'Tell me about yourself.',
        'They want your work, not your life story. Say what you do now, one thing you’re good at, and why you want this job.',
      ],
      [
        'Why do you want to work here?',
        'Name one true thing about the place: the work, the hours, the people it serves, or how close it is.',
      ],
      [
        'Tell me about a time something went wrong at work.',
        'Say what happened, what you did, and how it ended. Pick one that ended well or taught you something.',
      ],
      [
        'How do you handle a difficult customer or coworker?',
        'Give a real example. Show that you listened, stayed calm, and fixed what you could.',
      ],
      [
        'What are you good at?',
        'Pick one thing the posting asks for, then give proof: “I trained four new people last year.”',
      ],
      [
        'What’s something you’re working on?',
        'Name a real, small one and what you’re doing about it. Skip “I work too hard.”',
      ],
      [
        'Why did you leave your last job?',
        'Keep it short and kind: “I’m ready for more hours” or “The company cut staff.” Never complain about a boss.',
      ],
      [
        'Do you have any questions for us?',
        'Always ask two. Good ones: “What does a good first month look like?” and “When will you decide?”',
      ],
    ],
    [
      [
        'Hábleme de usted. (Tell me about yourself.)',
        'Quieren saber de su trabajo, no de toda su vida. Diga qué hace ahora, algo que hace bien y por qué quiere este puesto.',
      ],
      [
        '¿Por qué quiere trabajar aquí? (Why do you want to work here?)',
        'Diga algo cierto del lugar: el trabajo, el horario, a quién ayuda o que le queda cerca.',
      ],
      [
        'Cuénteme de una vez que algo salió mal. (Tell me about a time something went wrong at work.)',
        'Diga qué pasó, qué hizo y cómo terminó. Elija una que acabó bien o que le enseñó algo.',
      ],
      [
        '¿Cómo trata a un cliente o compañero difícil? (How do you handle a difficult customer or coworker?)',
        'Dé un ejemplo real. Muestre que escuchó, mantuvo la calma y arregló lo que pudo.',
      ],
      [
        '¿En qué es bueno? (What are you good at?)',
        'Elija algo que pide el anuncio y dé una prueba: “El año pasado capacité a cuatro personas.”',
      ],
      [
        '¿Qué está mejorando? (What’s something you’re working on?)',
        'Diga algo real y pequeño, y qué está haciendo. Evite “trabajo demasiado”.',
      ],
      [
        '¿Por qué dejó su último trabajo? (Why did you leave your last job?)',
        'Breve y amable: “Busco más horas” o “La empresa redujo personal”. Nunca hable mal de un jefe.',
      ],
      [
        '¿Tiene preguntas para nosotros? (Do you have any questions for us?)',
        'Haga siempre dos. Buenas: “¿Cómo es un buen primer mes?” y “¿Cuándo van a decidir?”',
      ],
    ],
  ],
  hp_dayT: ['On the day', 'El día de la entrevista'],
  hp_day: [
    [
      'Look up the route the night before. Arrive ten minutes early.',
      'Bring two copies of your resume, your ID, any licenses, and a pen.',
      'Wear something clean, one step nicer than what people wear on that job.',
      'For a phone or video interview, charge your phone, find a quiet spot with good signal, and keep your resume in front of you.',
      'Write down the name of each person you talk with.',
    ],
    [
      'Busque la ruta la noche anterior. Llegue diez minutos antes.',
      'Lleve dos copias de su currículum, su identificación, sus licencias y una pluma.',
      'Use ropa limpia, un poco más formal que la que se usa en ese trabajo.',
      'Si es por teléfono o video, cargue el teléfono, busque un lugar tranquilo con buena señal y tenga su currículum enfrente.',
      'Anote el nombre de cada persona con quien hable.',
    ],
  ],
  hp_coach: ['Practice with an AI chat app', 'Practicar con una aplicación de chat con IA'],

  hp_folT: ['Follow up', 'Dar seguimiento'],
  hp_thanksT: ['Within a day of an interview', 'Al día siguiente de una entrevista'],
  hp_checkT: [
    'A week after applying, if you’ve heard nothing',
    'Una semana después de postularse, si no le han contestado',
  ],
  hp_noT: ['If they say no', 'Si le dicen que no'],
  hp_fol: [
    'One short note is enough. For a job on your list, its page has these filled in with the job’s name.',
    'Basta con una nota corta. Para un trabajo de su lista, su página ya las tiene con el nombre del puesto.',
  ],

  hp_payT: ['Talk about pay', 'Hablar del pago'],
  hp_pay: [
    [
      [
        'Before',
        'Look at pay for the same job in a few postings here. Sort a search by “Highest pay” to see the range.',
      ],
      [
        'If they ask early',
        '“The posting says $20 to $24. With my experience, I’m looking for the upper part of that.”',
      ],
      ['When they offer', 'Thank them, then ask: “Is there any room to go to $23?” Asking once, politely, is normal.'],
      [
        'Look past the hourly rate',
        'Ask about hours, overtime, health insurance, paid time off, the schedule and when raises happen.',
      ],
      ['Get it in writing', 'Ask for the pay, start date and schedule by email or text before you quit another job.'],
    ],
    [
      [
        'Antes',
        'Vea cuánto pagan por el mismo trabajo en varios anuncios de aquí. Ordene la búsqueda por “Mejor pago” para ver el rango.',
      ],
      [
        'Si preguntan pronto',
        '“El anuncio dice de $20 a $24. Con mi experiencia, busco la parte alta.” (The posting says $20 to $24. With my experience, I’m looking for the upper part of that.)',
      ],
      [
        'Cuando le ofrezcan',
        'Dé las gracias y pregunte: “¿Hay posibilidad de llegar a $23?” Preguntar una vez, con cortesía, es normal.',
      ],
      [
        'Vea más allá del pago por hora',
        'Pregunte por horas, tiempo extra, seguro médico, días pagados, horario y cuándo hay aumentos.',
      ],
      [
        'Pídalo por escrito',
        'Pida el pago, la fecha de inicio y el horario por correo o mensaje antes de dejar otro trabajo.',
      ],
    ],
  ],

  hp_hardT: ['Tough spots', 'Situaciones difíciles'],
  hp_hard: [
    [
      [
        'I’ve never had a job',
        'Count what you’ve done: watching kids, church or school events, sports, helping a relative’s business. The resume builder has “Student or intern”, “Volunteer” and “Family caregiver”. Use the filter “No experience”.',
      ],
      [
        'I have a gap',
        'One calm sentence is enough: “I took two years to care for my mother, and I’m ready to be back.” List it as a job in the builder if you like.',
      ],
      [
        'I was fired',
        'Don’t hide it if they ask, and don’t explain for long: “It wasn’t the right fit. I learned to ask questions sooner, and my next job went well.”',
      ],
      [
        'I have a record',
        'Read exactly what the question asks before you answer, and tell the truth. Have two sentences ready: what happened in plain words, and what’s different now. A workforce center can tell you which employers hire people with records.',
      ],
      [
        'I’m worried about my age',
        'List the last 10 to 15 years of work, leave off graduation years, and put current software and licenses near the top.',
      ],
      [
        'My school or license is from another country',
        'List it with the city and country. Ask a workforce center how to have it evaluated, and which licenses carry over.',
      ],
      [
        'My English isn’t perfect',
        'Say what you can do: “I speak and read basic English and I’m learning.” It’s fine to ask them to repeat a question, or to ask before the interview if someone there speaks your language.',
      ],
      [
        'I need help because of a disability',
        'You can ask for a change to the application or interview, such as more time, a phone call instead of a form, or an interpreter. You only need to say what would help.',
      ],
    ],
    [
      [
        'Nunca he tenido trabajo',
        'Cuente lo que ha hecho: cuidar niños, eventos de la iglesia o la escuela, deportes, ayudar en el negocio de un familiar. El currículum tiene “Estudiante”, “Voluntario” y “Cuidado de la familia”. Use el filtro “Sin experiencia”.',
      ],
      [
        'Tengo un tiempo sin trabajar',
        'Basta una frase tranquila: “Dediqué dos años a cuidar a mi mamá y estoy listo para volver.” Si quiere, póngalo como un trabajo en su currículum.',
      ],
      [
        'Me despidieron',
        'No lo esconda si preguntan ni lo explique mucho: “No era el lugar para mí. Aprendí a preguntar antes, y en mi siguiente trabajo me fue bien.”',
      ],
      [
        'Tengo antecedentes',
        'Lea exactamente lo que pregunta antes de contestar y diga la verdad. Tenga listas dos frases: qué pasó, con palabras sencillas, y qué ha cambiado. Un centro de empleo puede decirle quién contrata a personas con antecedentes.',
      ],
      [
        'Me preocupa mi edad',
        'Ponga los últimos 10 a 15 años de trabajo, quite los años de graduación y ponga arriba los programas y licencias que tiene al día.',
      ],
      [
        'Mis estudios o licencia son de otro país',
        'Póngalos con la ciudad y el país. Pregunte en un centro de empleo cómo evaluarlos y qué licencias sirven aquí.',
      ],
      [
        'Mi inglés no es perfecto',
        'Diga lo que sí puede: “I speak and read basic English and I’m learning.” Puede pedir que repitan una pregunta, o preguntar antes si alguien ahí habla español.',
      ],
      [
        'Necesito ayuda por una discapacidad',
        'Puede pedir un cambio en la solicitud o la entrevista: más tiempo, una llamada en vez de un formulario o un intérprete. Solo tiene que decir qué le ayudaría.',
      ],
    ],
  ],

  hp_lawT: ['What employers can’t ask', 'Lo que no pueden preguntarle'],
  hp_lawSrc: ['Read the rules or report a problem', 'Leer las reglas o reportar un problema'],
};
