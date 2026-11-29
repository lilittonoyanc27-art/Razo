// Spanish A1–A2 question bank with Armenian translations (220+ questions).
import { getState } from '../core/store';

export type Topic =
  | 'presente'
  | 'perfecto'
  | 'indefinido'
  | 'imperfecto'
  | 'futuro'
  | 'gerundio'
  | 'ir_a'
  | 'tener_que'
  | 'hay_que'
  | 'ser_estar'
  | 'por_para'
  | 'muy_mucho'
  | 'bien_bueno'
  | 'gustar'
  | 'movimiento'
  | 'pronombres'
  | 'sinonimos'
  | 'antonimos'
  | 'numeros'
  | 'cotidianas'
  | 'vocabulario'
  | 'escucha';

export const TOPICS: Record<Topic, { es: string; hy: string }> = {
  presente: { es: 'Presente de indicativo', hy: 'Ներկա ժամանակ' },
  perfecto: { es: 'Pretérito perfecto', hy: 'Վաղակատար անցյալ' },
  indefinido: { es: 'Pretérito indefinido', hy: 'Անցյալ կատարյալ' },
  imperfecto: { es: 'Pretérito imperfecto', hy: 'Անցյալ անկատար' },
  futuro: { es: 'Futuro simple', hy: 'Ապառնի ժամանակ' },
  gerundio: { es: 'Estar + gerundio', hy: 'Estar + գերունդիում' },
  ir_a: { es: 'Ir + a + infinitivo', hy: 'Ir + a + անորոշ դերբայ' },
  tener_que: { es: 'Tener que + infinitivo', hy: 'Tener que + անորոշ դերբայ' },
  hay_que: { es: 'Hay que + infinitivo', hy: 'Hay que + անորոշ դերբայ' },
  ser_estar: { es: 'Ser y estar', hy: 'Ser և estar' },
  por_para: { es: 'Por y para', hy: 'Por և para' },
  muy_mucho: { es: 'Muy y mucho', hy: 'Muy և mucho' },
  bien_bueno: { es: 'Bien y bueno', hy: 'Bien և bueno' },
  gustar: { es: 'Gustar', hy: 'Gustar բայը' },
  movimiento: { es: 'Verbos de movimiento', hy: 'Շարժման բայեր' },
  pronombres: { es: 'Pronombres personales', hy: 'Անձնական դերանուններ' },
  sinonimos: { es: 'Sinónimos', hy: 'Հոմանիշներ' },
  antonimos: { es: 'Antónimos', hy: 'Հականիշներ' },
  numeros: { es: 'Números', hy: 'Թվեր' },
  cotidianas: { es: 'Preguntas cotidianas', hy: 'Առօրյա հարցեր' },
  vocabulario: { es: 'Vocabulario', hy: 'Բառապաշար' },
  escucha: { es: 'Comprensión auditiva', hy: 'Լսողական ըմբռնում' },
};

export interface Question {
  id: string;
  topic: Topic;
  level: 1 | 2 | 3; // 1 = A1, 2 = A1/A2, 3 = A2
  q: string;
  qHy: string;
  options: string[];
  optionsHy: string[];
  answer: number;
  expl: string;
  explHy: string;
  hint: string;
  hintHy: string;
  audio?: string; // for listening questions: text that is spoken instead of shown
}

// ---------------- Generated verb-tense questions ----------------
interface Verb {
  inf: string;
  pres: string;
  pret: string;
  fut: string;
  imp: string;
  perf: string;
  ger: string;
  comp: string;
  hy: { inf: string; pres: string; pret: string; fut: string; imp: string; perf: string; comp: string };
}

const V = (
  inf: string,
  pres: string,
  pret: string,
  fut: string,
  imp: string,
  perf: string,
  ger: string,
  comp: string,
  hy: [string, string, string, string, string, string, string],
): Verb => ({ inf, pres, pret, fut, imp, perf, ger, comp, hy: { inf: hy[0], pres: hy[1], pret: hy[2], fut: hy[3], imp: hy[4], perf: hy[5], comp: hy[6] } });

const VERBS: Verb[] = [
  V('ir', 'voy', 'fui', 'iré', 'iba', 'he ido', 'yendo', 'al parque', ['գնալ', 'գնում եմ', 'գնացի', 'կգնամ', 'գնում էի', 'գնացել եմ', 'այգի']),
  V('jugar', 'juego', 'jugué', 'jugaré', 'jugaba', 'he jugado', 'jugando', 'al fútbol', ['խաղալ', 'խաղում եմ', 'խաղացի', 'կխաղամ', 'խաղում էի', 'խաղացել եմ', 'ֆուտբոլ']),
  V('comer', 'como', 'comí', 'comeré', 'comía', 'he comido', 'comiendo', 'una pizza', ['ուտել', 'ուտում եմ', 'կերա', 'կուտեմ', 'ուտում էի', 'կերել եմ', 'պիցցա']),
  V('ver', 'veo', 'vi', 'veré', 'veía', 'he visto', 'viendo', 'una película', ['դիտել', 'դիտում եմ', 'դիտեցի', 'կդիտեմ', 'դիտում էի', 'դիտել եմ', 'ֆիլմ']),
  V('hacer', 'hago', 'hice', 'haré', 'hacía', 'he hecho', 'haciendo', 'los deberes', ['անել', 'անում եմ', 'արեցի', 'կանեմ', 'անում էի', 'արել եմ', 'տնային աշխատանքը']),
  V('estudiar', 'estudio', 'estudié', 'estudiaré', 'estudiaba', 'he estudiado', 'estudiando', 'español', ['սովորել', 'սովորում եմ', 'սովորեցի', 'կսովորեմ', 'սովորում էի', 'սովորել եմ', 'իսպաներեն']),
  V('ganar', 'gano', 'gané', 'ganaré', 'ganaba', 'he ganado', 'ganando', 'la carrera', ['հաղթել', 'հաղթում եմ', 'հաղթեցի', 'կհաղթեմ', 'հաղթում էի', 'հաղթել եմ', 'մրցավազքում']),
  V('correr', 'corro', 'corrí', 'correré', 'corría', 'he corrido', 'corriendo', 'en el parque', ['վազել', 'վազում եմ', 'վազեցի', 'կվազեմ', 'վազում էի', 'վազել եմ', 'այգում']),
  V('beber', 'bebo', 'bebí', 'beberé', 'bebía', 'he bebido', 'bebiendo', 'agua', ['խմել', 'խմում եմ', 'խմեցի', 'կխմեմ', 'խմում էի', 'խմել եմ', 'ջուր']),
  V('escribir', 'escribo', 'escribí', 'escribiré', 'escribía', 'he escrito', 'escribiendo', 'un mensaje', ['գրել', 'գրում եմ', 'գրեցի', 'կգրեմ', 'գրում էի', 'գրել եմ', 'հաղորդագրություն']),
  V('leer', 'leo', 'leí', 'leeré', 'leía', 'he leído', 'leyendo', 'un libro', ['կարդալ', 'կարդում եմ', 'կարդացի', 'կկարդամ', 'կարդում էի', 'կարդացել եմ', 'գիրք']),
  V('comprar', 'compro', 'compré', 'compraré', 'compraba', 'he comprado', 'comprando', 'pan', ['առնել', 'առնում եմ', 'առա', 'կառնեմ', 'առնում էի', 'առել եմ', 'հաց']),
  V('nadar', 'nado', 'nadé', 'nadaré', 'nadaba', 'he nadado', 'nadando', 'en el mar', ['լողալ', 'լողում եմ', 'լողացի', 'կլողամ', 'լողում էի', 'լողացել եմ', 'ծովում']),
  V('escuchar', 'escucho', 'escuché', 'escucharé', 'escuchaba', 'he escuchado', 'escuchando', 'música', ['լսել', 'լսում եմ', 'լսեցի', 'կլսեմ', 'լսում էի', 'լսել եմ', 'երաժշտություն']),
  V('salir', 'salgo', 'salí', 'saldré', 'salía', 'he salido', 'saliendo', 'con mis amigos', ['դուրս գալ', 'դուրս եմ գալիս', 'դուրս եկա', 'դուրս կգամ', 'դուրս էի գալիս', 'դուրս եմ եկել', 'ընկերներիս հետ']),
  V('hablar', 'hablo', 'hablé', 'hablaré', 'hablaba', 'he hablado', 'hablando', 'con mi abuela', ['խոսել', 'խոսում եմ', 'խոսեցի', 'կխոսեմ', 'խոսում էի', 'խոսել եմ', 'տատիկիս հետ']),
  V('viajar', 'viajo', 'viajé', 'viajaré', 'viajaba', 'he viajado', 'viajando', 'a Madrid', ['ճամփորդել', 'ճամփորդում եմ', 'ճամփորդեցի', 'կճամփորդեմ', 'ճամփորդում էի', 'ճամփորդել եմ', 'Մադրիդ']),
  V('preparar', 'preparo', 'preparé', 'prepararé', 'preparaba', 'he preparado', 'preparando', 'la cena', ['պատրաստել', 'պատրաստում եմ', 'պատրաստեցի', 'կպատրաստեմ', 'պատրաստում էի', 'պատրաստել եմ', 'ընթրիքը']),
  V('entrenar', 'entreno', 'entrené', 'entrenaré', 'entrenaba', 'he entrenado', 'entrenando', 'en el estadio', ['մարզվել', 'մարզվում եմ', 'մարզվեցի', 'կմարզվեմ', 'մարզվում էի', 'մարզվել եմ', 'մարզադաշտում']),
  V('desayunar', 'desayuno', 'desayuné', 'desayunaré', 'desayunaba', 'he desayunado', 'desayunando', 'tostadas', ['նախաճաշել', 'նախաճաշում եմ', 'նախաճաշեցի', 'կնախաճաշեմ', 'նախաճաշում էի', 'նախաճաշել եմ', 'տոստեր']),
  V('dormir', 'duermo', 'dormí', 'dormiré', 'dormía', 'he dormido', 'durmiendo', 'ocho horas', ['քնել', 'քնում եմ', 'քնեցի', 'կքնեմ', 'քնում էի', 'քնել եմ', 'ութ ժամ']),
  V('montar', 'monto', 'monté', 'montaré', 'montaba', 'he montado', 'montando', 'en bici', ['հեծանիվ քշել', 'հեծանիվ եմ քշում', 'հեծանիվ քշեցի', 'հեծանիվ կքշեմ', 'հեծանիվ էի քշում', 'հեծանիվ եմ քշել', '']),
];

type Form = 'pres' | 'pret' | 'fut' | 'imp' | 'perf' | 'inf' | 'prog';

const formEs = (v: Verb, f: Form) => (f === 'inf' ? v.inf : f === 'prog' ? `estoy ${v.ger}` : v[f]);
const formHy = (v: Verb, f: Form) => (f === 'inf' ? v.hy.inf : f === 'prog' ? `${v.hy.pres} (հիմա)` : v.hy[f]);

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

interface Ctx {
  topic: Topic;
  level: 1 | 2 | 3;
  target: Form;
  distract: Form[];
  es: (v: Verb) => string;
  hy: (v: Verb) => string;
  expl: string;
  explHy: string;
  hint: string;
  hintHy: string;
}

const CONTEXTS: Ctx[] = [
  {
    topic: 'presente',
    level: 1,
    target: 'pres',
    distract: ['pret', 'fut', 'inf', 'imp'],
    es: (v) => `Normalmente yo ___ ${v.comp}.`,
    hy: (v) => `Սովորաբար ես ${v.hy.comp} ___։`,
    expl: '«Normalmente» habla de hábitos: usamos el presente de indicativo.',
    explHy: '«Normalmente» (սովորաբար) բառը ցույց է տալիս սովորություն․ օգտագործում ենք ներկա ժամանակը։',
    hint: 'Hábito → presente: yo juego, yo como, yo voy.',
    hintHy: 'Սովորություն → ներկա ժամանակ՝ yo juego, yo como, yo voy։',
  },
  {
    topic: 'indefinido',
    level: 2,
    target: 'pret',
    distract: ['pres', 'fut', 'inf', 'prog'],
    es: (v) => `Ayer yo ___ ${v.comp}.`,
    hy: (v) => `Երեկ ես ${v.hy.comp} ___։`,
    expl: '«Ayer» es un momento terminado del pasado: usamos el pretérito indefinido.',
    explHy: '«Ayer» (երեկ)՝ ավարտված անցյալ պահ է․ օգտագործում ենք pretérito indefinido։',
    hint: 'Ayer, la semana pasada, en 2020 → pretérito indefinido (fui, jugué, comí).',
    hintHy: 'Երեկ, անցյալ շաբաթ, 2020-ին → pretérito indefinido (fui, jugué, comí)։',
  },
  {
    topic: 'futuro',
    level: 2,
    target: 'fut',
    distract: ['pres', 'pret', 'imp', 'inf'],
    es: (v) => `Mañana yo ___ ${v.comp}.`,
    hy: (v) => `Վաղը ես ${v.hy.comp} ___։`,
    expl: '«Mañana» habla del futuro: usamos el futuro simple (infinitivo + é).',
    explHy: '«Mañana» (վաղը) խոսում է ապագայի մասին․ օգտագործում ենք futuro simple (infinitivo + é)։',
    hint: 'Futuro simple: infinitivo + -é, -ás, -á… (jugaré, comeré, iré).',
    hintHy: 'Futuro simple՝ infinitivo + -é, -ás, -á… (jugaré, comeré, iré)։',
  },
  {
    topic: 'imperfecto',
    level: 3,
    target: 'imp',
    distract: ['pres', 'fut', 'inf', 'prog'],
    es: (v) => `Cuando era pequeño, yo siempre ___ ${v.comp}.`,
    hy: (v) => `Երբ փոքր էի, ես միշտ ${v.hy.comp} ___։`,
    expl: '«Cuando era pequeño» + «siempre» = costumbre en el pasado: pretérito imperfecto.',
    explHy: '«Երբ փոքր էի» + «միշտ»՝ անցյալի սովորություն է․ օգտագործում ենք pretérito imperfecto։',
    hint: 'Costumbres del pasado → imperfecto: -aba (jugaba), -ía (comía).',
    hintHy: 'Անցյալի սովորություններ → imperfecto՝ -aba (jugaba), -ía (comía)։',
  },
  {
    topic: 'perfecto',
    level: 3,
    target: 'perf',
    distract: ['pres', 'fut', 'inf', 'imp'],
    es: (v) => `Hoy yo ya ___ ${v.comp}.`,
    hy: (v) => `Այսօր ես արդեն ${v.hy.comp} ___։`,
    expl: 'En España, con «hoy» y «ya» usamos el pretérito perfecto: he + participio.',
    explHy: 'Իսպանիայում «hoy» (այսօր) և «ya» (արդեն) բառերի հետ օգտագործում ենք pretérito perfecto՝ he + participio։',
    hint: 'Pretérito perfecto = haber (he, has, ha…) + participio (-ado, -ido).',
    hintHy: 'Pretérito perfecto = haber (he, has, ha…) + participio (-ado, -ido)։',
  },
  {
    topic: 'gerundio',
    level: 1,
    target: 'prog',
    distract: ['pret', 'fut', 'inf', 'perf'],
    es: (v) => `Ahora mismo yo ___ ${v.comp}.`,
    hy: (v) => `Հենց հիմա ես ${v.hy.comp} ___։`,
    expl: '«Ahora mismo» = una acción en progreso: estar + gerundio (-ando, -iendo).',
    explHy: '«Ahora mismo» (հենց հիմա)՝ գործողությունը ընթացքի մեջ է․ estar + gerundio (-ando, -iendo)։',
    hint: 'Estar + gerundio: estoy jugando, estoy comiendo.',
    hintHy: 'Estar + gerundio՝ estoy jugando (խաղում եմ հիմա), estoy comiendo։',
  },
];

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function shuffleSeeded<T>(arr: T[], r: () => number) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function generateVerbQuestions(): Question[] {
  const out: Question[] = [];
  VERBS.forEach((v, vi) => {
    CONTEXTS.forEach((c, ci) => {
      if (c.target === 'prog' && v.inf === 'ir') return;
      const r = rng(vi * 31 + ci * 7 + 3);
      const forms = shuffleSeeded([c.target, ...shuffleSeeded(c.distract, r).slice(0, 3)], r);
      const comp = v.hy.comp;
      out.push({
        id: `v-${v.inf}-${c.topic}`,
        topic: c.topic,
        level: c.level,
        q: c.es(v),
        qHy: c.hy(v).replace('  ', ' '),
        options: forms.map((f) => cap(formEs(v, f))),
        optionsHy: forms.map((f) => formHy(v, f)),
        answer: forms.indexOf(c.target),
        expl: `${c.expl} → ${formEs(v, c.target)}.`,
        explHy: `${c.explHy} → ${formEs(v, c.target)} (${formHy(v, c.target)})։`.replace(comp + comp, comp),
        hint: c.hint,
        hintHy: c.hintHy,
      });
    });
    // ir + a + infinitivo
    const r = rng(vi * 13 + 99);
    const opts = shuffleSeeded(
      [
        { es: `voy a ${v.inf}`, hy: `պատրաստվում եմ ${v.hy.inf}`, ok: true },
        { es: `voy ${v.inf}`, hy: 'սխալ կառուցվածք', ok: false },
        { es: `voy a ${v.pret}`, hy: 'սխալ կառուցվածք', ok: false },
        { es: `voy de ${v.inf}`, hy: 'սխալ կառուցվածք', ok: false },
      ],
      r,
    );
    out.push({
      id: `v-${v.inf}-ir_a`,
      topic: 'ir_a',
      level: 1,
      q: `Esta tarde yo ___ ${v.comp}.`,
      qHy: `Այս երեկո ես պատրաստվում եմ ${v.hy.comp} ${v.hy.inf}։`.replace('  ', ' '),
      options: opts.map((o) => cap(o.es)),
      optionsHy: opts.map((o) => o.hy),
      answer: opts.findIndex((o) => o.ok),
      expl: `Para planes usamos ir + a + infinitivo: voy a ${v.inf}.`,
      explHy: `Ծրագրերի համար օգտագործում ենք ir + a + infinitivo՝ voy a ${v.inf}։`,
      hint: 'Ir (voy, vas, va…) + a + infinitivo.',
      hintHy: 'Ir (voy, vas, va…) + a + անորոշ դերբայ։',
    });
  });
  return out;
}

// ---------------- Hand-written questions ----------------
type Raw = [Topic, 1 | 2 | 3, string, string, string[], string[], number, string, string, string?, string?];

const RAW: Raw[] = [
  // ser / estar
  ['ser_estar', 1, 'Mi hermano ___ muy alto.', 'Եղբայրս շատ բարձրահասակ է։', ['es', 'está', 'son', 'estoy'], ['է (ser)', 'է (estar)', 'են', 'եմ'], 0, 'Ser para características permanentes: es alto.', 'Ser՝ մշտական հատկանիշների համար՝ es alto (բարձրահասակ է)։', 'Característica permanente → ser.', 'Մշտական հատկանիշ → ser։'],
  ['ser_estar', 1, 'Hoy ___ muy cansado.', 'Այսօր ես շատ հոգնած եմ։', ['soy', 'estoy', 'es', 'eres'], ['եմ (ser)', 'եմ (estar)', 'է', 'ես'], 1, 'Estar para estados temporales: estoy cansado.', 'Estar՝ ժամանակավոր վիճակների համար՝ estoy cansado (հոգնած եմ)։', 'Estado temporal → estar.', 'Ժամանակավոր վիճակ → estar։'],
  ['ser_estar', 1, 'Madrid ___ en España.', 'Մադրիդը Իսպանիայում է։', ['es', 'está', 'hay', 'son'], ['է (ser)', 'է (estar)', 'կա', 'են'], 1, 'Para la ubicación usamos estar: Madrid está en España.', 'Տեղը նշելու համար օգտագործում ենք estar՝ Madrid está en España։', 'Ubicación → estar.', 'Գտնվելու վայր → estar։'],
  ['ser_estar', 1, 'Yo ___ de Armenia.', 'Ես Հայաստանից եմ։', ['estoy', 'soy', 'es', 'está'], ['եմ (estar)', 'եմ (ser)', 'է', 'է (estar)'], 1, 'El origen se expresa con ser: soy de Armenia.', 'Ծագումը արտահայտվում է ser-ով՝ soy de Armenia։', 'Origen → ser.', 'Ծագում → ser։'],
  ['ser_estar', 2, 'La sopa ___ fría. ¡Caliéntala!', 'Ապուրը սառն է։ Տաքացրու՛։', ['es', 'está', 'eres', 'son'], ['է (ser)', 'է (estar)', 'ես', 'են'], 1, 'Estado del momento → estar: la sopa está fría.', 'Պահի վիճակ → estar՝ la sopa está fría։', 'Ahora está así, no siempre.', 'Հիմա է այդպես, ոչ միշտ։'],
  ['ser_estar', 2, 'El partido ___ a las ocho.', 'Խաղը ժամը ութին է։', ['está', 'es', 'hay', 'estoy'], ['է (estar)', 'է (ser)', 'կա', 'եմ'], 1, 'Para la hora de un evento usamos ser: el partido es a las ocho.', 'Միջոցառման ժամի համար օգտագործում ենք ser՝ el partido es a las ocho։', 'Evento + hora → ser.', 'Միջոցառում + ժամ → ser։'],
  ['ser_estar', 2, 'Mis amigos ___ en la playa ahora.', 'Ընկերներս հիմա լողափին են։', ['son', 'están', 'es', 'somos'], ['են (ser)', 'են (estar)', 'է', 'ենք'], 1, 'Ubicación → estar: están en la playa.', 'Գտնվելու վայր → estar՝ están en la playa։'],
  ['ser_estar', 1, 'Raz ___ futbolista.', 'Ռազը ֆուտբոլիստ է։', ['es', 'está', 'estás', 'soy'], ['է (ser)', 'է (estar)', 'ես', 'եմ'], 0, 'Profesión o identidad → ser: Raz es futbolista.', 'Մասնագիտություն կամ ինքնություն → ser՝ Raz es futbolista։'],
  // por / para
  ['por_para', 2, 'Este regalo es ___ ti.', 'Այս նվերը քեզ համար է։', ['por', 'para', 'de', 'en'], ['միջոցով', 'համար', '-ից', 'մեջ'], 1, 'Destinatario → para: es para ti.', 'Հասցեատեր → para՝ es para ti (քեզ համար)։', 'Para = objetivo o destinatario.', 'Para = նպատակ կամ հասցեատեր։'],
  ['por_para', 2, 'Camino ___ el parque todas las mañanas.', 'Ամեն առավոտ քայլում եմ այգով։', ['para', 'por', 'a', 'con'], ['համար', 'միջով', 'դեպի', 'հետ'], 1, 'Movimiento a través de un lugar → por: camino por el parque.', 'Ինչ-որ տեղով անցնելը → por՝ camino por el parque։', 'Por = a través de.', 'Por = միջով։'],
  ['por_para', 2, 'Estudio español ___ viajar a España.', 'Իսպաներեն եմ սովորում Իսպանիա ճամփորդելու համար։', ['por', 'para', 'de', 'sin'], ['պատճառով', 'համար', '-ից', 'առանց'], 1, 'Finalidad → para + infinitivo.', 'Նպատակ → para + անորոշ դերբայ։'],
  ['por_para', 2, 'Gracias ___ tu ayuda.', 'Շնորհակալություն օգնությանդ համար։', ['para', 'por', 'a', 'en'], ['համար (նպատակ)', 'համար (պատճառ)', 'դեպի', 'մեջ'], 1, 'Con «gracias» siempre usamos por.', '«Gracias» բառի հետ միշտ օգտագործում ենք por։'],
  ['por_para', 3, 'Voy al estadio ___ la tarde.', 'Երեկոյան գնում եմ մարզադաշտ։', ['para', 'por', 'en', 'a'], ['համար', 'ժամանակ', 'մեջ', 'դեպի'], 1, 'Partes del día → por: por la mañana, por la tarde.', 'Օրվա մասեր → por՝ por la mañana, por la tarde։'],
  ['por_para', 3, 'El tren sale ___ Barcelona.', 'Գնացքը մեկնում է դեպի Բարսելոնա։', ['por', 'para', 'de', 'con'], ['միջով', 'դեպի', '-ից', 'հետ'], 1, 'Destino → para: sale para Barcelona.', 'Ուղղություն → para՝ sale para Barcelona։'],
  // muy / mucho
  ['muy_mucho', 1, 'Este coche es ___ rápido.', 'Այս մեքենան շատ արագ է։', ['mucho', 'muy', 'muchos', 'mucha'], ['շատ (քանակ)', 'շատ (ածականի հետ)', 'շատերը', 'շատ (իգ.)'], 1, 'Muy + adjetivo: muy rápido.', 'Muy + ածական՝ muy rápido (շատ արագ)։', 'Antes de un adjetivo → muy.', 'Ածականից առաջ → muy։'],
  ['muy_mucho', 1, 'Me gusta ___ el fútbol.', 'Ինձ շատ է դուր գալիս ֆուտբոլը։', ['muy', 'mucho', 'muchos', 'muy mucho'], ['շատ (ածականի հետ)', 'շատ', 'շատերը', 'սխալ'], 1, 'Después de un verbo usamos mucho: me gusta mucho.', 'Բայից հետո օգտագործում ենք mucho՝ me gusta mucho։', 'Verbo + mucho.', 'Բայ + mucho։'],
  ['muy_mucho', 2, 'Hay ___ gente en el estadio.', 'Մարզադաշտում շատ մարդ կա։', ['muy', 'mucha', 'mucho', 'muchos'], ['շատ (ածականի հետ)', 'շատ (իգ.)', 'շատ (ար.)', 'շատերը'], 1, '«Gente» es femenino singular: mucha gente.', '«Gente»-ն իգական եզակի է՝ mucha gente։'],
  ['muy_mucho', 2, 'Tengo ___ amigos en el equipo.', 'Թիմում շատ ընկերներ ունեմ։', ['muy', 'mucho', 'muchos', 'muchas'], ['շատ (ածականի հետ)', 'շատ', 'շատ (ար. հոգն.)', 'շատ (իգ. հոգն.)'], 2, 'Mucho concuerda con el sustantivo: muchos amigos.', 'Mucho-ն համաձայնվում է գոյականի հետ՝ muchos amigos։'],
  ['muy_mucho', 1, 'Hoy hace ___ calor.', 'Այսօր շատ շոգ է։', ['muy', 'mucho', 'mucha', 'muchos'], ['շատ (ածականի հետ)', 'շատ', 'շատ (իգ.)', 'շատերը'], 1, '«Calor» es un sustantivo masculino: mucho calor.', '«Calor»-ը արական գոյական է՝ mucho calor։'],
  // bien / bueno
  ['bien_bueno', 1, 'Raz juega ___ al fútbol.', 'Ռազը լավ է խաղում ֆուտբոլ։', ['bueno', 'bien', 'buena', 'buenos'], ['լավ (ածական)', 'լավ (մակբայ)', 'լավ (իգ.)', 'լավերը'], 1, 'Bien es adverbio, va con verbos: juega bien.', 'Bien-ը մակբայ է, գնում է բայերի հետ՝ juega bien։', 'Verbo → bien. Sustantivo → bueno.', 'Բայ → bien։ Գոյական → bueno։'],
  ['bien_bueno', 1, 'Es un ___ jugador.', 'Նա լավ խաղացող է։', ['bien', 'buen', 'buena', 'bienes'], ['լավ (մակբայ)', 'լավ (ածական)', 'լավ (իգ.)', 'ունեցվածք'], 1, 'Antes de un sustantivo masculino: buen (buen jugador).', 'Արական գոյականից առաջ՝ buen (buen jugador)։'],
  ['bien_bueno', 2, 'La pizza está muy ___.', 'Պիցցան շատ համեղ է։', ['bien', 'buena', 'bueno', 'buen'], ['լավ (մակբայ)', 'լավ/համեղ (իգ.)', 'լավ (ար.)', 'լավ'], 1, '«Pizza» es femenino: está buena (rica).', '«Pizza»-ն իգական է՝ está buena (համեղ է)։'],
  ['bien_bueno', 1, '—¿Cómo estás? —Estoy ___, gracias.', '—Ինչպե՞ս ես։ —Լավ եմ, շնորհակալություն։', ['bueno', 'bien', 'buena', 'buen'], ['լավ (ածական)', 'լավ (մակբայ)', 'լավ (իգ.)', 'լավ'], 1, 'Estar + bien: estoy bien.', 'Estar + bien՝ estoy bien (լավ եմ)։'],
  // gustar
  ['gustar', 1, 'A mí me ___ los coches.', 'Ինձ դուր են գալիս մեքենաները։', ['gusta', 'gustan', 'gusto', 'gustas'], ['դուր է գալիս', 'դուր են գալիս', 'ճաշակ', 'դուր ես գալիս'], 1, 'Con plural (los coches) usamos gustan.', 'Հոգնակիի հետ (los coches) օգտագործում ենք gustan։', 'Una cosa → gusta. Muchas cosas → gustan.', 'Մեկ բան → gusta։ Շատ բաներ → gustan։'],
  ['gustar', 1, 'A Raz le ___ jugar al fútbol.', 'Ռազին դուր է գալիս ֆուտբոլ խաղալ։', ['gustan', 'gusta', 'gusto', 'gustamos'], ['դուր են գալիս', 'դուր է գալիս', 'ճաշակ', 'դուր ենք գալիս'], 1, 'Gustar + infinitivo → gusta (singular).', 'Gustar + անորոշ դերբայ → gusta (եզակի)։'],
  ['gustar', 2, '¿A ti te ___ el chocolate?', 'Քեզ դուր է գալի՞ս շոկոլադը։', ['gustan', 'gusta', 'gustas', 'gustó'], ['դուր են գալիս', 'դուր է գալիս', 'դուր ես գալիս', 'դուր եկավ'], 1, 'El chocolate (singular) → te gusta.', 'Շոկոլադը (եզակի) → te gusta։'],
  ['gustar', 2, 'A nosotros ___ gusta viajar.', 'Մեզ դուր է գալիս ճամփորդել։', ['nos', 'os', 'les', 'me'], ['մեզ', 'ձեզ', 'նրանց', 'ինձ'], 0, 'A nosotros → nos gusta.', 'A nosotros (մեզ) → nos gusta։'],
  ['gustar', 2, 'A mis padres ___ gusta la música clásica.', 'Ծնողներիս դուր է գալիս դասական երաժշտությունը։', ['le', 'les', 'nos', 'te'], ['նրան', 'նրանց', 'մեզ', 'քեզ'], 1, 'A ellos / a mis padres → les gusta.', 'Նրանց / ծնողներիս → les gusta։'],
  // tener que / hay que
  ['tener_que', 2, 'Mañana ___ estudiar para el examen.', 'Վաղը պետք է սովորեմ քննության համար։', ['tengo que', 'tengo', 'hay', 'soy que'], ['պետք է (ես)', 'ունեմ', 'կա', 'սխալ'], 0, 'Obligación personal → tener que + infinitivo.', 'Անձնական պարտավորություն → tener que + անորոշ դերբայ։', 'Obligación: tengo que, tienes que…', 'Պարտավորություն՝ tengo que, tienes que…'],
  ['tener_que', 2, 'Raz, ___ entrenar más.', 'Ռազ, դու պետք է ավելի շատ մարզվես։', ['tienes que', 'tienes', 'hay', 'eres que'], ['պետք է (դու)', 'ունես', 'կա', 'սխալ'], 0, 'Tú → tienes que + infinitivo.', 'Դու → tienes que + անորոշ դերբայ։'],
  ['tener_que', 2, 'Nosotros ___ llegar a las nueve.', 'Մենք պետք է հասնենք ժամը իննին։', ['tenemos que', 'tenemos', 'hay que', 'tienen que'], ['պետք է (մենք)', 'ունենք', 'պետք է (ընդհ.)', 'պետք է (նրանք)'], 0, 'Nosotros → tenemos que.', 'Մենք → tenemos que։'],
  ['hay_que', 2, 'En la biblioteca ___ hablar bajo.', 'Գրադարանում պետք է ցածր խոսել։', ['hay que', 'tengo', 'hay', 'es que'], ['պետք է (ընդհանուր)', 'ունեմ', 'կա', 'բանն այն է'], 0, 'Obligación general (para todos) → hay que + infinitivo.', 'Ընդհանուր պարտավորություն (բոլորի համար) → hay que + անորոշ դերբայ։', 'Para todos → hay que.', 'Բոլորի համար → hay que։'],
  ['hay_que', 2, 'Para conducir ___ tener carné.', 'Մեքենա վարելու համար պետք է իրավունք ունենալ։', ['tiene', 'hay que', 'está', 'hay'], ['ունի', 'պետք է', 'է', 'կա'], 1, 'Regla general → hay que.', 'Ընդհանուր կանոն → hay que։'],
  ['hay_que', 1, 'En el partido ___ respetar al árbitro.', 'Խաղում պետք է հարգել մրցավարին։', ['hay que', 'hay', 'tienes', 'es'], ['պետք է', 'կա', 'ունես', 'է'], 0, 'Norma para todos → hay que + infinitivo.', 'Բոլորի համար կանոն → hay que + անորոշ դերբայ։'],
  // movimiento
  ['movimiento', 1, 'Yo ___ al colegio en autobús.', 'Ես դպրոց եմ գնում ավտոբուսով։', ['voy', 'vengo', 'salgo', 'subo'], ['գնում եմ', 'գալիս եմ', 'դուրս եմ գալիս', 'բարձրանում եմ'], 0, 'Ir a un lugar: voy al colegio.', 'Ինչ-որ տեղ գնալ՝ voy al colegio։'],
  ['movimiento', 2, 'El avión ___ a las diez.', 'Ինքնաթիռը թռչում է ժամը տասին։', ['sale', 'entra', 'baja', 'pone'], ['մեկնում է', 'մտնում է', 'իջնում է', 'դնում է'], 0, 'Salir = irse de un lugar: el avión sale.', 'Salir = մեկնել, դուրս գալ՝ el avión sale։'],
  ['movimiento', 1, '___ las escaleras hasta el tercer piso.', 'Աստիճաններով բարձրանում եմ մինչև երրորդ հարկ։', ['Bajo', 'Subo', 'Salgo', 'Llego'], ['Իջնում եմ', 'Բարձրանում եմ', 'Դուրս եմ գալիս', 'Հասնում եմ'], 1, 'Subir = ir hacia arriba.', 'Subir = վեր բարձրանալ։'],
  ['movimiento', 2, '¿A qué hora ___ a casa ayer?', 'Երեկ ժամը քանիսի՞ն տուն եկար։', ['llegaste', 'llegas', 'llegarás', 'llegar'], ['հասար', 'հասնում ես', 'կհասնես', 'հասնել'], 0, '«Ayer» → pretérito indefinido: llegaste.', '«Ayer» → pretérito indefinido՝ llegaste։'],
  ['movimiento', 2, 'Gira a la ___ en el semáforo.', 'Լուսացույցի մոտ թեքվիր աջ։', ['derecha', 'derecho', 'recto', 'arriba'], ['աջ', 'իրավունք', 'ուղիղ', 'վերև'], 0, 'Girar a la derecha / a la izquierda.', 'Թեքվել աջ / ձախ՝ a la derecha / a la izquierda։'],
  ['movimiento', 1, 'Sigue todo ___ hasta la plaza.', 'Շարունակիր ուղիղ մինչև հրապարակ։', ['recto', 'derecha', 'abajo', 'detrás'], ['ուղիղ', 'աջ', 'ներքև', 'հետևում'], 0, 'Todo recto = sin girar.', 'Todo recto = առանց թեքվելու, ուղիղ։'],
  // pronombres
  ['pronombres', 1, '___ somos amigos.', 'Մենք ընկերներ ենք։', ['Nosotros', 'Ellos', 'Yo', 'Tú'], ['Մենք', 'Նրանք', 'Ես', 'Դու'], 0, 'Somos → nosotros.', 'Somos → nosotros (մենք)։'],
  ['pronombres', 1, '¿___ eres el número siete?', 'Դո՞ւ ես յոթ համարը։', ['Yo', 'Tú', 'Él', 'Usted'], ['Ես', 'Դու', 'Նա', 'Դուք (քաղ.)'], 1, 'Eres → tú.', 'Eres → tú (դու)։'],
  ['pronombres', 2, 'Veo a Pablo. ___ veo en el parque.', 'Տեսնում եմ Պաբլոյին։ Նրան տեսնում եմ այգում։', ['La', 'Lo', 'Le', 'Los'], ['նրան (իգ.)', 'նրան (ար.)', 'նրան (անուղղ.)', 'նրանց'], 1, 'Objeto directo masculino singular → lo.', 'Արական եզակի ուղիղ խնդիր → lo։'],
  ['pronombres', 2, 'Tengo la pelota. ___ tengo en la mochila.', 'Գնդակն ինձ մոտ է։ Այն պայուսակումս է։', ['Lo', 'La', 'Las', 'Le'], ['այն (ար.)', 'այն (իգ.)', 'դրանք', 'նրան'], 1, '«La pelota» es femenino → la.', '«La pelota»-ն իգական է → la։'],
  ['pronombres', 1, '___ se llama Diego.', 'Նրա անունը Դիեգո է։', ['Él', 'Ella', 'Nosotros', 'Vosotros'], ['Նա (ար.)', 'Նա (իգ.)', 'Մենք', 'Դուք'], 0, 'Diego es un chico → él.', 'Դիեգոն տղա է → él։'],
  ['pronombres', 2, 'Este balón es para ___ (yo).', 'Այս գնդակը ինձ համար է։', ['mí', 'yo', 'me', 'mío'], ['ինձ', 'ես', 'ինձ (անշեշտ)', 'իմը'], 0, 'Después de una preposición (para, de, sin…) usamos mí: para mí. ¡Ojo! con + mí = conmigo.', 'Նախդիրից հետո (para, de, sin…) օգտագործում ենք mí՝ para mí։ Ուշադրություն՝ con + mí = conmigo։'],
  // sinónimos
  ['sinonimos', 1, '¿Cuál es un sinónimo de «rápido»?', '«Rápido» (արագ) բառի հոմանիշը ո՞րն է։', ['veloz', 'lento', 'grande', 'feo'], ['արագընթաց', 'դանդաղ', 'մեծ', 'տգեղ'], 0, 'Rápido = veloz.', 'Rápido = veloz (արագ)։', 'Busca la palabra con el mismo significado.', 'Գտիր նույն իմաստն ունեցող բառը։'],
  ['sinonimos', 1, '¿Cuál es un sinónimo de «bonito»?', '«Bonito» (գեղեցիկ) բառի հոմանիշը ո՞րն է։', ['feo', 'guapo', 'triste', 'pequeño'], ['տգեղ', 'գեղեցիկ/սիրուն', 'տխուր', 'փոքր'], 1, 'Bonito ≈ guapo / precioso.', 'Bonito ≈ guapo / precioso (սիրուն)։'],
  ['sinonimos', 2, '¿Cuál es un sinónimo de «coche»?', '«Coche» (մեքենա) բառի հոմանիշը ո՞րն է։', ['moto', 'automóvil', 'barco', 'tren'], ['մոտոցիկլ', 'ավտոմեքենա', 'նավ', 'գնացք'], 1, 'Coche = automóvil.', 'Coche = automóvil (ավտոմեքենա)։'],
  ['sinonimos', 2, '¿Cuál es un sinónimo de «empezar»?', '«Empezar» (սկսել) բառի հոմանիշը ո՞րն է։', ['terminar', 'comenzar', 'parar', 'perder'], ['ավարտել', 'սկսել', 'կանգնել', 'պարտվել'], 1, 'Empezar = comenzar.', 'Empezar = comenzar (սկսել)։'],
  ['sinonimos', 2, '¿Cuál es un sinónimo de «contento»?', '«Contento» (գոհ) բառի հոմանիշը ո՞րն է։', ['feliz', 'enfadado', 'cansado', 'aburrido'], ['երջանիկ', 'բարկացած', 'հոգնած', 'ձանձրացած'], 0, 'Contento ≈ feliz.', 'Contento ≈ feliz (երջանիկ)։'],
  ['sinonimos', 3, '¿Cuál es un sinónimo de «hablar»?', '«Hablar» (խոսել) բառի հոմանիշը ո՞րն է։', ['callar', 'charlar', 'correr', 'mirar'], ['լռել', 'զրուցել', 'վազել', 'նայել'], 1, 'Hablar ≈ charlar (conversar).', 'Hablar ≈ charlar (զրուցել)։'],
  ['sinonimos', 2, '¿Cuál es un sinónimo de «estadio»?', '«Estadio» բառի հոմանիշը ո՞րն է։', ['campo', 'cocina', 'playa', 'aula'], ['դաշտ', 'խոհանոց', 'լողափ', 'դասարան'], 0, 'En fútbol, estadio ≈ campo.', 'Ֆուտբոլում estadio ≈ campo (դաշտ)։'],
  ['sinonimos', 3, '¿Cuál es un sinónimo de «ganar» en una competición?', 'Մրցույթում «ganar» (հաղթել) բառի հոմանիշը ո՞րն է։', ['vencer', 'perder', 'empatar', 'abandonar'], ['հաղթել', 'պարտվել', 'ոչ-ոքի խաղալ', 'լքել'], 0, 'Ganar ≈ vencer.', 'Ganar ≈ vencer (հաղթել)։'],
  // antónimos
  ['antonimos', 1, '¿Cuál es el contrario de «rápido»?', '«Rápido» (արագ) բառի հականիշը ո՞րն է։', ['grande', 'fuerte', 'lento', 'fácil'], ['մեծ', 'ուժեղ', 'դանդաղ', 'հեշտ'], 2, 'Rápido ↔ lento.', 'Rápido (արագ) ↔ lento (դանդաղ)։', 'Busca la palabra con significado opuesto.', 'Գտիր հակառակ իմաստով բառը։'],
  ['antonimos', 1, '¿Cuál es el contrario de «ganar»?', '«Ganar» (հաղթել) բառի հականիշը ո՞րն է։', ['perder', 'jugar', 'correr', 'marcar'], ['պարտվել', 'խաղալ', 'վազել', 'գոլ խփել'], 0, 'Ganar ↔ perder.', 'Ganar (հաղթել) ↔ perder (պարտվել)։'],
  ['antonimos', 1, '¿Cuál es el contrario de «grande»?', '«Grande» (մեծ) բառի հականիշը ո՞րն է։', ['alto', 'pequeño', 'largo', 'gordo'], ['բարձր', 'փոքր', 'երկար', 'գեր'], 1, 'Grande ↔ pequeño.', 'Grande (մեծ) ↔ pequeño (փոքր)։'],
  ['antonimos', 1, '¿Cuál es el contrario de «abrir»?', '«Abrir» (բացել) բառի հականիշը ո՞րն է։', ['cerrar', 'entrar', 'subir', 'dar'], ['փակել', 'մտնել', 'բարձրանալ', 'տալ'], 0, 'Abrir ↔ cerrar.', 'Abrir (բացել) ↔ cerrar (փակել)։'],
  ['antonimos', 2, '¿Cuál es el contrario de «subir»?', '«Subir» (բարձրանալ) բառի հականիշը ո՞րն է։', ['salir', 'bajar', 'llegar', 'volver'], ['դուրս գալ', 'իջնել', 'հասնել', 'վերադառնալ'], 1, 'Subir ↔ bajar.', 'Subir (բարձրանալ) ↔ bajar (իջնել)։'],
  ['antonimos', 1, '¿Cuál es el contrario de «día»?', '«Día» (ցերեկ) բառի հականիշը ո՞րն է։', ['tarde', 'noche', 'mañana', 'sol'], ['կեսօրից հետո', 'գիշեր', 'առավոտ', 'արև'], 1, 'Día ↔ noche.', 'Día (ցերեկ) ↔ noche (գիշեր)։'],
  ['antonimos', 2, '¿Cuál es el contrario de «caro»?', '«Caro» (թանկ) բառի հականիշը ո՞րն է։', ['barato', 'bonito', 'nuevo', 'rico'], ['էժան', 'գեղեցիկ', 'նոր', 'հարուստ/համեղ'], 0, 'Caro ↔ barato.', 'Caro (թանկ) ↔ barato (էժան)։'],
  ['antonimos', 2, '¿Cuál es el contrario de «siempre»?', '«Siempre» (միշտ) բառի հականիշը ո՞րն է։', ['nunca', 'a veces', 'hoy', 'mucho'], ['երբեք', 'երբեմն', 'այսօր', 'շատ'], 0, 'Siempre ↔ nunca.', 'Siempre (միշտ) ↔ nunca (երբեք)։'],
  ['antonimos', 2, '¿Cuál es el contrario de «empezar»?', '«Empezar» (սկսել) բառի հականիշը ո՞րն է։', ['comenzar', 'terminar', 'seguir', 'iniciar'], ['սկսել', 'ավարտել', 'շարունակել', 'նախաձեռնել'], 1, 'Empezar ↔ terminar.', 'Empezar (սկսել) ↔ terminar (ավարտել)։'],
  ['antonimos', 3, '¿Cuál es el contrario de «delante»?', '«Delante» (առջևում) բառի հականիշը ո՞րն է։', ['encima', 'detrás', 'cerca', 'dentro'], ['վրան', 'հետևում', 'մոտ', 'ներսում'], 1, 'Delante ↔ detrás.', 'Delante (առջևում) ↔ detrás (հետևում)։'],
  ['antonimos', 2, '¿Cuál es el contrario de «fácil»?', '«Fácil» (հեշտ) բառի հականիշը ո՞րն է։', ['difícil', 'rápido', 'simple', 'bueno'], ['դժվար', 'արագ', 'պարզ', 'լավ'], 0, 'Fácil ↔ difícil.', 'Fácil (հեշտ) ↔ difícil (դժվար)։'],
  // números
  ['numeros', 1, '¿Cuánto es siete más ocho?', 'Քանի՞ է յոթ գումարած ութ։', ['catorce', 'quince', 'dieciséis', 'trece'], ['տասնչորս', 'տասնհինգ', 'տասնվեց', 'տասներեք'], 1, '7 + 8 = 15 = quince.', '7 + 8 = 15 = quince (տասնհինգ)։'],
  ['numeros', 1, '¿Qué número es «veinte»?', 'Ո՞ր թիվն է «veinte»-ը։', ['12', '20', '2', '200'], ['12', '20', '2', '200'], 1, 'Veinte = 20.', 'Veinte = 20 (քսան)։'],
  ['numeros', 2, '¿Cómo se dice 100 en español?', 'Ինչպե՞ս է 100-ը իսպաներեն։', ['mil', 'cien', 'diez', 'cincuenta'], ['հազար', 'հարյուր', 'տաս', 'հիսուն'], 1, '100 = cien.', '100 = cien (հարյուր)։'],
  ['numeros', 2, '¿Cuánto es treinta menos diez?', 'Քանի՞ է երեսուն հանած տաս։', ['veinte', 'cuarenta', 'diez', 'trece'], ['քսան', 'քառասուն', 'տաս', 'տասներեք'], 0, '30 − 10 = 20 = veinte.', '30 − 10 = 20 = veinte։'],
  ['numeros', 2, '¿Qué número lleva Raz en la camiseta?', 'Ո՞ր համարն է Ռազի մարզաշապիկին։', ['seis', 'siete', 'once', 'diez'], ['վեց', 'յոթ', 'տասնմեկ', 'տաս'], 1, 'Raz es el número siete (7).', 'Ռազը յոթ (7) համարն է։'],
  ['numeros', 3, '¿Cómo se dice 1.000.000?', 'Ինչպե՞ս է 1.000.000-ը։', ['mil', 'un millón', 'cien mil', 'diez mil'], ['հազար', 'մեկ միլիոն', 'հարյուր հազար', 'տաս հազար'], 1, '1.000.000 = un millón.', '1.000.000 = un millón (մեկ միլիոն)։'],
  ['numeros', 2, '¿Cuántos jugadores tiene un equipo de fútbol en el campo?', 'Քանի՞ խաղացող ունի ֆուտբոլային թիմը դաշտում։', ['nueve', 'diez', 'once', 'doce'], ['ինը', 'տաս', 'տասնմեկ', 'տասներկու'], 2, 'Un equipo tiene once jugadores.', 'Թիմն ունի տասնմեկ խաղացող։'],
  ['numeros', 1, '¿Cuántos días tiene una semana?', 'Քանի՞ օր ունի շաբաթը։', ['cinco', 'seis', 'siete', 'ocho'], ['հինգ', 'վեց', 'յոթ', 'ութ'], 2, 'Una semana tiene siete días.', 'Շաբաթն ունի յոթ օր։'],
  ['numeros', 3, '¿Qué número es «quinientos»?', 'Ո՞ր թիվն է «quinientos»-ը։', ['50', '500', '5.000', '15'], ['50', '500', '5000', '15'], 1, 'Quinientos = 500 (¡no «cincocientos»!).', 'Quinientos = 500 (ոչ թե «cincocientos»)։'],
  // cotidianas
  ['cotidianas', 1, '¿Qué haces normalmente por la mañana?', 'Ի՞նչ ես սովորաբար անում առավոտյան։', ['Desayuno.', 'Desayuné.', 'Desayunaré.', 'Desayunado.'], ['Նախաճաշում եմ։', 'Նախաճաշեցի։', 'Կնախաճաշեմ։', 'Նախաճաշած։'], 0, 'Pregunta en presente → respuesta en presente: desayuno.', 'Հարցը ներկա ժամանակով է → պատասխանը նույնպես՝ desayuno։'],
  ['cotidianas', 1, '¿Cómo te llamas?', 'Ի՞նչ է քո անունը։', ['Me llamo Raz.', 'Tengo catorce años.', 'Soy de Armenia.', 'Estoy bien.'], ['Իմ անունը Ռազ է։', 'Տասնչորս տարեկան եմ։', 'Հայաստանից եմ։', 'Լավ եմ։'], 0, '«¿Cómo te llamas?» pregunta por el nombre.', '«¿Cómo te llamas?» հարցնում է անունը։'],
  ['cotidianas', 1, '¿Cuántos años tienes?', 'Քանի՞ տարեկան ես։', ['Soy catorce.', 'Tengo catorce años.', 'Estoy catorce.', 'Hay catorce años.'], ['սխալ', 'Տասնչորս տարեկան եմ։', 'սխալ', 'սխալ'], 1, 'La edad en español se dice con tener: tengo catorce años.', 'Տարիքը իսպաներենում ասվում է tener-ով՝ tengo catorce años։'],
  ['cotidianas', 1, '¿Qué hora es?', 'Ժամը քանի՞սն է։', ['Son las cinco.', 'Es cinco.', 'Están las cinco.', 'Hay cinco.'], ['Ժամը հինգն է։', 'սխալ', 'սխալ', 'Հինգ կա։'], 0, 'Para la hora: son las + número (es la una).', 'Ժամի համար՝ son las + թիվ (es la una)։'],
  ['cotidianas', 2, '¿Adónde fuiste ayer?', 'Երեկ ու՞ր գնացիր։', ['Voy al parque.', 'Fui al parque.', 'Iré al parque.', 'Estoy en el parque.'], ['Գնում եմ այգի։', 'Գնացի այգի։', 'Կգնամ այգի։', 'Այգում եմ։'], 1, 'Pregunta en indefinido (fuiste) → respuesta: fui.', 'Հարցը indefinido-ով է (fuiste) → պատասխան՝ fui։'],
  ['cotidianas', 2, '¿Qué vas a hacer el fin de semana?', 'Ի՞նչ ես անելու հանգստյան օրերին։', ['Voy a jugar un partido.', 'Jugué un partido.', 'Jugaba un partido.', 'He jugado un partido.'], ['Խաղ եմ խաղալու։', 'Խաղ խաղացի։', 'Խաղ էի խաղում։', 'Խաղ եմ խաղացել։'], 0, 'Pregunta con ir a → respuesta con ir a + infinitivo.', 'Հարցը ir a-ով է → պատասխանը ir a + infinitivo։'],
  ['cotidianas', 1, '¿De dónde eres?', 'Որտեղի՞ց ես։', ['Soy de Ereván.', 'Estoy en casa.', 'Voy a Ereván.', 'Tengo Ereván.'], ['Երևանից եմ։', 'Տանն եմ։', 'Գնում եմ Երևան։', 'սխալ'], 0, '«¿De dónde eres?» pregunta por el origen → soy de…', '«¿De dónde eres?» հարցնում է ծագումը → soy de…'],
  ['cotidianas', 2, '¿Qué tiempo hace hoy?', 'Այսօր ինչպիսի՞ եղանակ է։', ['Hace sol.', 'Es sol.', 'Está sol.', 'Tiene sol.'], ['Արևոտ է։', 'սխալ', 'սխալ', 'սխալ'], 0, 'El tiempo atmosférico: hace sol, hace frío, hace calor.', 'Եղանակը՝ hace sol, hace frío, hace calor։'],
  ['cotidianas', 2, '¿Qué te pasa?', 'Ի՞նչ է պատահել քեզ։', ['Me duele la cabeza.', 'Me llamo Raz.', 'Son las tres.', 'Voy a casa.'], ['Գլուխս ցավում է։', 'Անունս Ռազ է։', 'Ժամը երեքն է։', 'Տուն եմ գնում։'], 0, '«¿Qué te pasa?» pregunta por un problema.', '«¿Qué te pasa?» հարցնում է խնդրի մասին։'],
  ['cotidianas', 2, '¿Cuánto cuesta este balón?', 'Որքա՞ն արժե այս գնդակը։', ['Cuesta veinte euros.', 'Es rojo.', 'Está aquí.', 'Me gusta.'], ['Արժե քսան եվրո։', 'Կարմիր է։', 'Այստեղ է։', 'Ինձ դուր է գալիս։'], 0, '«¿Cuánto cuesta?» pregunta por el precio.', '«¿Cuánto cuesta?» հարցնում է գինը։'],
  ['cotidianas', 3, '¿Has estado alguna vez en España?', 'Երբևէ եղե՞լ ես Իսպանիայում։', ['Sí, he estado dos veces.', 'Sí, estoy dos veces.', 'Sí, estaré dos veces.', 'Sí, estar dos veces.'], ['Այո, երկու անգամ եղել եմ։', 'սխալ', 'սխալ', 'սխալ'], 0, 'Experiencias → pretérito perfecto: he estado.', 'Փորձառություն → pretérito perfecto՝ he estado։'],
  ['cotidianas', 3, '¿Qué hacías cuando eras pequeño?', 'Ի՞նչ էիր անում, երբ փոքր էիր։', ['Jugaba mucho al fútbol.', 'Jugaré mucho al fútbol.', 'Juego mucho al fútbol.', 'Jugar mucho al fútbol.'], ['Շատ ֆուտբոլ էի խաղում։', 'Շատ ֆուտբոլ կխաղամ։', 'Շատ ֆուտբոլ եմ խաղում։', 'Շատ ֆուտբոլ խաղալ։'], 0, 'Costumbres del pasado → imperfecto: jugaba.', 'Անցյալի սովորություններ → imperfecto՝ jugaba։'],
  ['cotidianas', 2, 'Mañana nosotros ___ un partido importante.', 'Վաղը մենք կարևոր խաղ կունենանք։', ['tuvimos', 'tendremos', 'teníamos', 'tener'], ['ունեցանք', 'կունենանք', 'ունեինք', 'ունենալ'], 1, '«Mañana» → futuro: tendremos.', '«Mañana» → ապառնի՝ tendremos։'],
  ['cotidianas', 2, 'Ayer nosotros ___ al cine.', 'Երեկ մենք կինո գնացինք։', ['vamos', 'fuimos', 'iremos', 'ir'], ['գնում ենք', 'գնացինք', 'կգնանք', 'գնալ'], 1, '«Ayer» → indefinido: fuimos.', '«Ayer» → indefinido՝ fuimos։'],
  // vocabulario (fútbol, coches, viajes, comida, escuela, compras)
  ['vocabulario', 1, '¿Cómo se llama el jugador que para los goles?', 'Ինչպե՞ս է կոչվում այն խաղացողը, ով կանգնեցնում է գոլերը։', ['el delantero', 'el portero', 'el árbitro', 'el entrenador'], ['հարձակվողը', 'դարպասապահը', 'մրցավարը', 'մարզիչը'], 1, 'El portero para los goles.', 'Դարպասապահը (portero) կանգնեցնում է գոլերը։'],
  ['vocabulario', 1, '¿Dónde juegan al fútbol?', 'Որտե՞ղ են ֆուտբոլ խաղում։', ['en la cocina', 'en el campo', 'en el mar', 'en el avión'], ['խոհանոցում', 'դաշտում', 'ծովում', 'ինքնաթիռում'], 1, 'Se juega en el campo (estadio).', 'Խաղում են դաշտում (campo)։'],
  ['vocabulario', 2, '¿Qué usas para frenar el coche?', 'Ի՞նչ ես օգտագործում մեքենան արգելակելու համար։', ['el volante', 'el freno', 'la rueda', 'el motor'], ['ղեկը', 'արգելակը', 'անիվը', 'շարժիչը'], 1, 'El freno sirve para frenar.', 'Արգելակը (freno) ծառայում է կանգնեցնելու համար։'],
  ['vocabulario', 1, '¿Qué usas para girar el coche?', 'Ի՞նչ ես օգտագործում մեքենան թեքելու համար։', ['el volante', 'el maletero', 'el asiento', 'la gasolina'], ['ղեկը', 'բեռնախցիկը', 'նստատեղը', 'բենզինը'], 0, 'Con el volante giras.', 'Ղեկով (volante) ես թեքվում ես։'],
  ['vocabulario', 2, 'En el aeropuerto necesitas el ___.', 'Օդանավակայանում քեզ պետք է ...', ['pasaporte', 'balón', 'cuchillo', 'pijama'], ['անձնագիր', 'գնդակ', 'դանակ', 'գիշերազգեստ'], 0, 'Para viajar en avión necesitas el pasaporte.', 'Ինքնաթիռով ճամփորդելու համար պետք է անձնագիր։'],
  ['vocabulario', 1, '¿Dónde compras fruta y leche?', 'Որտե՞ղ ես գնում միրգ և կաթ։', ['en el supermercado', 'en el estadio', 'en el aeropuerto', 'en el gimnasio'], ['սուպերմարկետում', 'մարզադաշտում', 'օդանավակայանում', 'մարզասրահում'], 0, 'La comida se compra en el supermercado.', 'Սնունդը գնում են սուպերմարկետում։'],
  ['vocabulario', 1, '¿Qué comes con cuchara?', 'Ի՞նչ ես ուտում գդալով։', ['la sopa', 'el pan', 'la manzana', 'la pizza'], ['ապուրը', 'հացը', 'խնձորը', 'պիցցան'], 0, 'La sopa se come con cuchara.', 'Ապուրն ուտում են գդալով (cuchara)։'],
  ['vocabulario', 2, 'En clase escribo en el ___.', 'Դասարանում գրում եմ ...', ['cuaderno', 'volante', 'portero', 'plato'], ['տետրում', 'ղեկին', 'դարպասապահին', 'ափսեում'], 0, 'Escribimos en el cuaderno.', 'Գրում ենք տետրում (cuaderno)։'],
  ['vocabulario', 2, '¿Qué necesitas en la playa?', 'Ի՞նչ է պետք քեզ լողափում։', ['el bañador', 'el abrigo', 'la bufanda', 'los guantes'], ['լողազգեստ', 'վերարկու', 'շարֆ', 'ձեռնոցներ'], 0, 'En la playa usamos el bañador.', 'Լողափում հագնում ենք լողազգեստ (bañador)։'],
  ['vocabulario', 1, '¿De qué color es una naranja?', 'Ի՞նչ գույնի է նարինջը։', ['azul', 'naranja', 'verde', 'negro'], ['կապույտ', 'նարնջագույն', 'կանաչ', 'սև'], 1, 'Una naranja es naranja, ¡como la camiseta de Raz!', 'Նարինջը նարնջագույն է, ինչպես Ռազի մարզաշապիկը։'],
  ['vocabulario', 2, 'Cuando hay mucho tráfico, hay un ___.', 'Երբ շատ երթևեկություն կա, կա ...', ['atasco', 'gol', 'billete', 'regalo'], ['խցանում', 'գոլ', 'տոմս', 'նվեր'], 0, 'Atasco = muchos coches parados.', 'Atasco = խցանում՝ շատ կանգնած մեքենաներ։'],
  ['vocabulario', 2, 'Para entrar al tren necesitas un ___.', 'Գնացք մտնելու համար պետք է ...', ['billete', 'balón', 'volante', 'casco'], ['տոմս', 'գնդակ', 'ղեկ', 'սաղավարտ'], 0, 'Billete = ticket para viajar.', 'Billete = ճամփորդության տոմս։'],
  ['vocabulario', 3, 'El árbitro saca una tarjeta ___ y el jugador sale del campo.', 'Մրցավարը կարմիր քարտ է ցույց տալիս, և խաղացողը դուրս է գալիս դաշտից։', ['roja', 'amarilla', 'verde', 'azul'], ['կարմիր', 'դեղին', 'կանաչ', 'կապույտ'], 0, 'Con tarjeta roja el jugador tiene que salir.', 'Կարմիր քարտով խաղացողը պետք է դուրս գա։'],
  ['vocabulario', 2, 'Para la moto, siempre llevas ___.', 'Մոտոցիկլի համար միշտ կրում ես ...', ['casco', 'gorra', 'bufanda', 'corbata'], ['սաղավարտ', 'գլխարկ', 'շարֆ', 'փողկապ'], 0, 'El casco protege la cabeza.', 'Սաղավարտը (casco) պաշտպանում է գլուխը։'],
  ['vocabulario', 3, 'El coche no tiene gasolina. Vamos a la ___.', 'Մեքենան բենզին չունի։ Գնանք լցակայան։', ['gasolinera', 'panadería', 'farmacia', 'biblioteca'], ['լցակայան', 'հացատուն', 'դեղատուն', 'գրադարան'], 0, 'En la gasolinera compramos gasolina.', 'Լցակայանում (gasolinera) բենզին ենք գնում։'],
];

// Listening questions: the sentence is spoken, the player picks what they heard / understood.
const LISTEN: [string, string, string[], string[], number][] = [
  ['El partido empieza a las siete.', 'Խաղը սկսվում է ժամը յոթին։', ['A las siete', 'A las seis', 'A las once', 'A las doce'], ['Ժամը յոթին', 'Ժամը վեցին', 'Ժամը տասնմեկին', 'Ժամը տասներկուսին'], 0],
  ['Mi coche es rojo y muy rápido.', 'Իմ մեքենան կարմիր է և շատ արագ։', ['Azul', 'Rojo', 'Verde', 'Blanco'], ['Կապույտ', 'Կարմիր', 'Կանաչ', 'Սպիտակ'], 1],
  ['Ayer fui a la playa con mi hermano.', 'Երեկ եղբորս հետ լողափ գնացի։', ['Al estadio', 'A la playa', 'Al colegio', 'Al cine'], ['Մարզադաշտ', 'Լողափ', 'Դպրոց', 'Կինո'], 1],
  ['Mañana voy a viajar en avión.', 'Վաղը ինքնաթիռով եմ ճամփորդելու։', ['En tren', 'En coche', 'En avión', 'En barco'], ['Գնացքով', 'Մեքենայով', 'Ինքնաթիռով', 'Նավով'], 2],
  ['Tengo quince años.', 'Տասնհինգ տարեկան եմ։', ['13', '14', '15', '16'], ['13', '14', '15', '16'], 2],
  ['Me gusta mucho la pizza.', 'Ինձ շատ է դուր գալիս պիցցան։', ['La sopa', 'La pizza', 'La fruta', 'El pescado'], ['Ապուրը', 'Պիցցան', 'Միրգը', 'Ձուկը'], 1],
  ['El supermercado está a la derecha.', 'Սուպերմարկետը աջ կողմում է։', ['A la izquierda', 'A la derecha', 'Detrás', 'Arriba'], ['Ձախ կողմում', 'Աջ կողմում', 'Հետևում', 'Վերևում'], 1],
  ['Hoy hace mucho frío.', 'Այսօր շատ ցուրտ է։', ['Hace calor', 'Hace frío', 'Llueve', 'Hace sol'], ['Շոգ է', 'Ցուրտ է', 'Անձրև է գալիս', 'Արևոտ է'], 1],
  ['El número siete marca un gol.', 'Յոթ համարը գոլ է խփում։', ['El número siete', 'El número diez', 'El portero', 'El árbitro'], ['Յոթ համարը', 'Տաս համարը', 'Դարպասապահը', 'Մրցավարը'], 0],
  ['Necesito comprar pan y leche.', 'Պետք է հաց և կաթ գնեմ։', ['Pan y leche', 'Agua y fruta', 'Carne y arroz', 'Queso y huevos'], ['Հաց և կաթ', 'Ջուր և միրգ', 'Միս և բրինձ', 'Պանիր և ձու'], 0],
  ['Estoy jugando con mis amigos.', 'Ընկերներիս հետ եմ խաղում։', ['Con mi madre', 'Con mis amigos', 'Solo', 'Con el profesor'], ['Մայրիկիս հետ', 'Ընկերներիս հետ', 'Մենակ', 'Ուսուցչի հետ'], 1],
  ['La carrera termina en la playa.', 'Մրցավազքն ավարտվում է լողափին։', ['En la montaña', 'En la ciudad', 'En la playa', 'En el desierto'], ['Լեռներում', 'Քաղաքում', 'Լողափին', 'Անապատում'], 2],
];

function build(): Question[] {
  const hand: Question[] = RAW.map((r, i) => ({
    id: `h-${i}`,
    topic: r[0],
    level: r[1],
    q: r[2],
    qHy: r[3],
    options: r[4],
    optionsHy: r[5],
    answer: r[6],
    expl: r[7],
    explHy: r[8],
    hint: r[9] || `Tema: ${TOPICS[r[0]].es}. Lee la frase con atención.`,
    hintHy: r[10] || `Թեմա՝ ${TOPICS[r[0]].hy}։ Ուշադիր կարդա նախադասությունը։`,
  }));
  const listen: Question[] = LISTEN.map((l, i) => ({
    id: `l-${i}`,
    topic: 'escucha',
    level: 2,
    q: 'Escucha y responde: ¿qué has oído?',
    qHy: 'Լսիր և պատասխանիր․ ի՞նչ լսեցիր։',
    audio: l[0],
    options: l[2],
    optionsHy: l[3],
    answer: l[4],
    expl: `La frase era: «${l[0]}»`,
    explHy: `Նախադասությունն էր՝ «${l[0]}» — ${l[1]}`,
    hint: 'Pulsa «Escuchar» para oír la frase otra vez.',
    hintHy: 'Սեղմիր «Escuchar»՝ նախադասությունը նորից լսելու համար։',
  }));
  return [...generateVerbQuestions(), ...hand, ...listen];
}

export const QUESTIONS: Question[] = build();

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Shuffle answer options of a question (keeps translations aligned). */
export function shuffleOptions(q: Question): Question {
  const idx = shuffle(q.options.map((_, i) => i));
  return { ...q, options: idx.map((i) => q.options[i]), optionsHy: idx.map((i) => q.optionsHy[i]), answer: idx.indexOf(q.answer) };
}

const recent: string[] = [];

/** Pool respecting teacher settings (topics, level, custom questions). */
export function pool(opts: { topics?: Topic[]; maxLevel?: number; noListening?: boolean } = {}) {
  const t = getState().teacher;
  const topics = opts.topics?.length ? opts.topics : (t.topics as Topic[]);
  const maxLevel = opts.maxLevel ?? (t.level === 'A1' ? 1 : 3);
  let p = [...QUESTIONS, ...t.custom].filter((q) => q.level <= maxLevel);
  if (topics.length) p = p.filter((q) => topics.includes(q.topic));
  if (opts.noListening) p = p.filter((q) => !q.audio);
  if (p.length < 4) p = [...QUESTIONS];
  return p;
}

/** Random question, avoiding recently used ones. */
export function randomQuestion(opts: Parameters<typeof pool>[0] & { level?: number } = {}): Question {
  let p = pool(opts);
  if (opts.level) {
    const lv = p.filter((q) => q.level === opts.level);
    if (lv.length >= 3) p = lv;
  }
  const fresh = p.filter((q) => !recent.includes(q.id));
  const list = fresh.length ? fresh : p;
  const q = list[Math.floor(Math.random() * list.length)];
  recent.push(q.id);
  if (recent.length > 60) recent.shift();
  return shuffleOptions(q);
}

/** n questions with gradually increasing difficulty (for the quiz show). */
export function ladderQuestions(n: number, opts: Parameters<typeof pool>[0] = {}): Question[] {
  const p = shuffle(pool(opts));
  const out: Question[] = [];
  for (let i = 0; i < n; i++) {
    const want = i < n / 3 ? 1 : i < (2 * n) / 3 ? 2 : 3;
    const cand = p.find((q) => q.level === want && !out.includes(q)) || p.find((q) => !out.includes(q));
    if (cand) out.push(cand);
  }
  return out.map(shuffleOptions);
}
