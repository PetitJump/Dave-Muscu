// Fausses données de la maquette. Rien n'est enregistré.

export type Chain = 'basic-fit' | 'fitness-park'
export type Effort = 'facile' | 'moyen' | 'dur'

export const chainLabel: Record<Chain, string> = {
  'basic-fit': 'Basic-Fit',
  'fitness-park': 'Fitness Park',
}

export interface Photo {
  src: string
  credit: string
  licence: string
  page: string
  /** Photo sur fond clair uni, affichée sur une tuile claire. */
  studio?: boolean
}

export interface Machine {
  id: string
  name: string
  muscle: string
  equipment: string
  chains: Chain[]
  /** Photo Matrix, la marque vue chez Basic-Fit. */
  photo?: Photo
  /** Photo Technogym, la marque vue chez Fitness Park. */
  photoFP?: Photo
}

const both: Chain[] = ['basic-fit', 'fitness-park']

// Photos de fabricant : affichées depuis leur site d'origine, jamais copiées dans le dépôt.
const matrix = (hash: string, slug: string): Photo => ({
  src: `https://assets.jhtbrand.co/files/product/${hash}/`,
  credit: 'Matrix Fitness',
  licence: 'Photo du fabricant, affichée depuis son site',
  page: `https://world.matrixfitness.com/eng/strength/${slug}`,
})

export const PHOTOS: Record<string, Photo> = {
  'chest-press': matrix('9c3d2c39f368bc9d009fc78b6834596cec5f5c45', 'single-station/vs-s13-converging-chest-press'),
  'pec-deck': matrix('7227904bc0af457a3a52e59f029fdd22415cfdc3', 'single-station/vs-s22-pectoral-fly-rear-delt'),
  'ecarte-poulie': matrix('eb06bd1e482d62762e478d8c059aa91ea71a95ad', 'multi-station/vs-vft-functional-trainer-30'),
  'tirage-vertical': matrix('51c6c911d9995cec6715b93ed636a59d18bbe1f8', 'single-station/vs-s33-diverging-lat-pulldown'),
  'tirage-horizontal': matrix('dd70f5498fe9dce3aca0250190a4b65782ab8a2f', 'single-station/vs-s331-lat-pulldown-seated-row'),
  'rowing-machine': matrix('d5a89e258dd4eb72f2a9c71a14a20da698411572', 'single-station/vs-s34-diverging-seated-row'),
  'tractions-assistees': matrix('2d3dfb6fb46aff91554a6d178fcaa6c12d1e85ce', 'single-station/vs-s601-chin-dip-assist'),
  'dips-assistes': matrix('2d3dfb6fb46aff91554a6d178fcaa6c12d1e85ce', 'single-station/vs-s601-chin-dip-assist'),
  'presse-epaules': matrix('ebd16aba92ab340c8965158d5ea752deec16374a', 'single-station/vs-s23-converging-shoulder-press'),
  'curl-machine': matrix('02213cf0942a7fbcfb412d44bf53751fc564e5b2', 'single-station/vs-s40-biceps-curl'),
  pushdown: matrix('6c4d101a0b481cb253b8b43623fb5aa28b882708', 'single-station/md-ap-adjustable-pulley'),
  'presse-cuisses': matrix('777da503c313d848a5124f7239957cb946ec9e50', 'single-station/vs-s70-leg-press-calf-press'),
  'leg-extension': matrix('a7d104d4af2333930e37cac45cf8a86815c36020', 'single-station/vs-s71-leg-extension'),
  'leg-curl-assis': matrix('46baecb63609de53c3203c3c5dd15aa86979dda8', 'single-station/vs-s72-seated-leg-curl'),
  abducteurs: matrix('91803f0677a006f01c2a6ca3f0f24feae60d5b89', 'single-station/vs-s74-hip-abductor-adductor'),
  'crunch-machine': matrix('fa63a08094daa680026bd741a2f4958797da27f4', 'single-station/vs-s53-abdominal'),
  'banc-lombaires': matrix('539c1d1799a46cfeab54eb2580ec07c566669e2b', 'single-station/vs-s52-back-extension'),
}

const list: Machine[] = [
  { id: 'chest-press', name: 'Chest press', muscle: 'Pectoraux', equipment: 'Machine', chains: both },
  { id: 'pec-deck', name: 'Pec deck', muscle: 'Pectoraux', equipment: 'Machine', chains: both },
  { id: 'ecarte-poulie', name: 'Écarté à la poulie', muscle: 'Pectoraux', equipment: 'Poulie', chains: both },
  { id: 'developpe-incline-halteres', name: 'Développé incliné haltères', muscle: 'Pectoraux', equipment: 'Haltères', chains: both },
  { id: 'tirage-vertical', name: 'Tirage vertical', muscle: 'Dos', equipment: 'Poulie', chains: both },
  { id: 'tirage-horizontal', name: 'Tirage horizontal', muscle: 'Dos', equipment: 'Poulie', chains: both },
  { id: 'rowing-machine', name: 'Rowing assis', muscle: 'Dos', equipment: 'Machine', chains: both },
  { id: 'tractions-assistees', name: 'Tractions assistées', muscle: 'Dos', equipment: 'Machine', chains: both },
  { id: 'presse-epaules', name: 'Presse épaules', muscle: 'Épaules', equipment: 'Machine', chains: both },
  { id: 'elevations-laterales', name: 'Élévations latérales', muscle: 'Épaules', equipment: 'Machine', chains: both },
  { id: 'curl-machine', name: 'Curl biceps', muscle: 'Biceps', equipment: 'Machine', chains: both },
  { id: 'pushdown', name: 'Extension triceps poulie', muscle: 'Triceps', equipment: 'Poulie', chains: both },
  { id: 'dips-assistes', name: 'Dips assistés', muscle: 'Triceps', equipment: 'Machine', chains: both },
  { id: 'presse-cuisses', name: 'Presse à cuisses', muscle: 'Quadriceps', equipment: 'Machine', chains: both },
  { id: 'leg-extension', name: 'Leg extension', muscle: 'Quadriceps', equipment: 'Machine', chains: both },
  { id: 'hack-squat', name: 'Hack squat', muscle: 'Quadriceps', equipment: 'Disques', chains: both },
  { id: 'leg-curl-assis', name: 'Leg curl assis', muscle: 'Ischios', equipment: 'Machine', chains: both },
  { id: 'leg-curl-allonge', name: 'Leg curl allongé', muscle: 'Ischios', equipment: 'Machine', chains: both },
  { id: 'hip-thrust', name: 'Hip thrust Technogym', muscle: 'Fessiers', equipment: 'Machine', chains: ['fitness-park'] },
  { id: 'abducteurs', name: 'Abducteurs, adducteurs', muscle: 'Fessiers', equipment: 'Machine', chains: both },
  { id: 'squat-sbd', name: 'Squat, zone SBD', muscle: 'Quadriceps', equipment: 'Barre', chains: ['fitness-park'] },
  { id: 'souleve-sbd', name: 'Soulevé de terre, zone SBD', muscle: 'Lombaires', equipment: 'Barre', chains: ['fitness-park'] },
  { id: 'squat-barre', name: 'Squat à la barre', muscle: 'Quadriceps', equipment: 'Barre', chains: ['basic-fit'] },
  { id: 'mollets-debout', name: 'Mollets debout', muscle: 'Mollets', equipment: 'Machine', chains: both },
  { id: 'crunch-machine', name: 'Crunch à la machine', muscle: 'Abdos', equipment: 'Machine', chains: both },
  { id: 'banc-lombaires', name: 'Extension lombaires', muscle: 'Lombaires', equipment: 'Poids du corps', chains: both },
]

const technogym = (path: string, slug: string): Photo => ({
  src: `https://webapi-prod.technogym.com/dw/image/v2/BFLQ_PRD/on/demandware.static/-/Sites-tg-catalog-master/default/${path}?sw=480&sh=480&q=75`,
  credit: 'Technogym',
  licence: 'Photo du fabricant, affichée depuis son site',
  page: `https://www.technogym.com/en-INT/product/${slug}.html`,
  studio: true,
})

export const PHOTOS_FP: Record<string, Photo> = {
  'chest-press': technogym('dw84ec5f02/product/MNFC/selection-700-chest-press-plp.jpg', 'selection-700-chest-press_MNFC'),
  'pec-deck': technogym('dwc655accd/product/MNNC/selection-700-dual-pectoral-reverse-fly-plp.jpg', 'selection-700-dual-pectoral-reverse-fly_MNNC'),
  'tirage-vertical': technogym('dwb4714ddd/product/MNLC/selection-700-lat-machine-plp.jpg', 'selection-700-lat-machine_MNLC'),
  'tirage-horizontal': technogym('dwbaa397ee/product/MNHC/selection-700-low-row-plp.jpg', 'selection-700-low-row_MNHC'),
  'rowing-machine': technogym('dwe39ff035/product/MN1P/selection-900-upper-back.jpg', 'selection-900-upper-back_MN1P'),
  'presse-epaules': technogym('dwc6559a24/product/MNEP/selection-900-shoulder-press-plp.jpg', 'selection-900-shoulder-press_MNEP'),
  pushdown: technogym('dw3b1c6d75/product/MNSP/selection-900-arm-extension-plp.jpg', 'selection-900-arm-extension_MNSP'),
  'presse-cuisses': technogym('dwc5a95b3a/product/MNAC/selection-700-leg-press-plp.jpg', 'selection-700-leg-press_MNAC'),
  'leg-extension': technogym('dw9c82ec7b/product/MNJC/selection-700-leg-extension-plp-1.jpg', 'selection-700-leg-extension_MNJC'),
  'leg-curl-assis': technogym('dw15ca6a60/product/MNIC/selection-700-leg-curl-plp-1.jpg', 'selection-700-leg-curl_MNIC'),
  'hip-thrust': technogym('dw659c36cf/product/MNP2/selection-900-hip-thrust-MN2-plp.jpg', 'selection-900-hip-thrust_MN2P'),
  abducteurs: technogym('dwe4d8d22c/product/MNOC/selection-700-dual-abductor-adductor-plp.jpg', 'selection-700-dual-abductor-adductor_MNOC'),
  'mollets-debout': technogym('dw8ba75ae4/product/MN5P/selection-900-standing-calf-MN5-plp.jpg', 'selection-900-standing-calf_MN5P'),
  'crunch-machine': technogym('dw4d6c5e36/product/MNBP/selecrtion-900-abdominal-crunch-plp.jpg', 'selection-900-abdominal-crunch_MNBP'),
  'banc-lombaires': technogym('dw3c63c04f/product/MNCP/selection-900-lower-back-plp.jpg', 'selection-900-lower-back_MNCP'),
}

export const machines: Machine[] = list.map((m) => ({ ...m, photo: PHOTOS[m.id], photoFP: PHOTOS_FP[m.id] }))

/** Photo à montrer selon la salle : celle de la marque de la chaîne, sinon l'autre. */
export const photoFor = (machine: Machine, chain: Chain): Photo | undefined =>
  chain === 'fitness-park' ? (machine.photoFP ?? machine.photo) : (machine.photo ?? machine.photoFP)

export const machineById = (id: string): Machine => {
  const found = machines.find((m) => m.id === id)
  if (!found) throw new Error(`Machine inconnue : ${id}`)
  return found
}

export const muscles = ['Tous', 'Pectoraux', 'Dos', 'Épaules', 'Biceps', 'Triceps', 'Quadriceps', 'Ischios', 'Fessiers', 'Mollets', 'Abdos', 'Lombaires']

export const me = { pseudo: 'Léo', chain: 'basic-fit' as Chain, code: 'K7XP-M2QR-94' }

export const templates = [
  { id: 'push', name: 'Push', count: 6, last: 'Il y a 2 jours', muscles: 'Pectoraux, épaules, triceps' },
  { id: 'pull', name: 'Pull', count: 6, last: 'Hier', muscles: 'Dos, biceps' },
  { id: 'jambes', name: 'Jambes', count: 5, last: 'Il y a 4 jours', muscles: 'Quadriceps, ischios, mollets' },
  { id: 'haut', name: 'Haut du corps', count: 7, last: 'Il y a 9 jours', muscles: 'Pectoraux, dos, bras' },
]

export interface SetDone {
  weight: number
  reps: number
  effort: Effort | null
  note?: string
}

export interface WorkoutExercise {
  id: string
  step: number
  best: number
  lastDate: string
  last: SetDone[]
  advice?: { text: string; weight: number; reps: number }
}

export const workout = {
  name: 'Push',
  exercises: [
    {
      id: 'chest-press',
      step: 2.5,
      best: 62.5,
      lastDate: 'il y a 4 jours',
      last: [
        { weight: 60, reps: 10, effort: 'moyen' },
        { weight: 60, reps: 10, effort: 'moyen' },
        { weight: 60, reps: 10, effort: 'moyen' },
      ],
      advice: { text: 'Toutes tes séries tenues, effort moyen', weight: 62.5, reps: 10 },
    },
    {
      id: 'pec-deck',
      step: 5,
      best: 50,
      lastDate: 'il y a 4 jours',
      last: [
        { weight: 45, reps: 12, effort: 'facile' },
        { weight: 45, reps: 12, effort: 'moyen' },
        { weight: 45, reps: 11, effort: 'dur' },
      ],
      advice: { text: 'Dernière série plus dure', weight: 45, reps: 13 },
    },
    {
      id: 'developpe-incline-halteres',
      step: 2,
      best: 26,
      lastDate: 'il y a 4 jours',
      last: [
        { weight: 24, reps: 10, effort: 'moyen' },
        { weight: 24, reps: 9, effort: 'dur' },
        { weight: 24, reps: 8, effort: 'dur' },
      ],
      advice: { text: 'Répétitions en baisse', weight: 24, reps: 11 },
    },
    {
      id: 'presse-epaules',
      step: 5,
      best: 40,
      lastDate: 'il y a 9 jours',
      last: [
        { weight: 35, reps: 10, effort: 'moyen' },
        { weight: 35, reps: 10, effort: 'moyen' },
      ],
      advice: { text: 'Toutes tes séries tenues, effort moyen', weight: 40, reps: 10 },
    },
    {
      id: 'elevations-laterales',
      step: 5,
      best: 30,
      lastDate: 'il y a 9 jours',
      last: [
        { weight: 25, reps: 14, effort: 'facile' },
        { weight: 25, reps: 14, effort: 'moyen' },
      ],
      advice: { text: 'Toutes tes séries tenues, effort facile', weight: 30, reps: 14 },
    },
    {
      id: 'pushdown',
      step: 2.5,
      best: 32.5,
      lastDate: 'il y a 4 jours',
      last: [
        { weight: 30, reps: 12, effort: 'moyen' },
        { weight: 30, reps: 11, effort: 'dur' },
      ],
      advice: { text: 'Répétitions en baisse', weight: 30, reps: 13 },
    },
  ] as WorkoutExercise[],
}

export const initialDone: Record<string, SetDone[]> = {
  'chest-press': [
    { weight: 62.5, reps: 10, effort: 'moyen' },
    { weight: 62.5, reps: 9, effort: 'dur', note: 'Siège cran 4' },
  ],
}

export interface Point {
  label: string
  value: number
}

const weekLabels = ['24 août', '31 août', '7 sept.', '14 sept.', '21 sept.', '28 sept.', '5 oct.', '12 oct.', '19 oct.', '26 oct.', '2 nov.', '9 nov.']

const series = (values: number[]): Point[] => values.map((value, i) => ({ label: weekLabels[i], value }))

export const chargeMax: Record<string, Point[]> = {
  'chest-press': series([50, 50, 52.5, 52.5, 55, 55, 57.5, 57.5, 60, 60, 60, 62.5]),
  'tirage-vertical': series([45, 45, 47.5, 50, 50, 52.5, 52.5, 55, 55, 57.5, 60, 60]),
  'presse-cuisses': series([120, 130, 130, 140, 140, 150, 150, 155, 160, 160, 165, 170]),
  'curl-machine': series([20, 20, 22.5, 22.5, 22.5, 25, 25, 25, 27.5, 27.5, 30, 30]),
}

export const chargeExercises = Object.keys(chargeMax)

export const volumeWeeks = series([11.2, 12.4, 10.1, 13.8, 14.6, 12.9, 15.2, 16.1, 14.8, 17.3, 16.5, 18.4])

export const sessionsWeeks = [3, 4, 2, 3, 4, 4, 3, 5, 3, 4, 4, 2]

export const volumeMuscles = [
  { label: 'Quadriceps', value: 5.6 },
  { label: 'Dos', value: 4.1 },
  { label: 'Pectoraux', value: 3.4 },
  { label: 'Épaules', value: 2.2 },
  { label: 'Ischios', value: 1.7 },
  { label: 'Bras', value: 1.4 },
]

export const bodyWeight = series([72.4, 72.6, 72.5, 72.9, 73.1, 73, 73.3, 73.5, 73.6, 73.9, 74, 74.2])

/** Assiduité : 26 semaines, du lundi au dimanche, 0 = pas de séance, 1 à 3 = volume croissant. */
export const attendance: number[][] = Array.from({ length: 26 }, (_, w) =>
  Array.from({ length: 7 }, (_, d) => {
    if (w === 25 && d > 0) return -1
    const n = (((w * 7 + d) * 9301 + 49297) % 233280) / 233280
    if (d === 6 || n < 0.5) return 0
    return n < 0.66 ? 1 : n < 0.84 ? 2 : 3
  }),
)

export interface Friend {
  id: string
  pseudo: string
  chain: Chain
  me?: boolean
}

export const friends: Friend[] = [
  { id: 'ines', pseudo: 'Inès', chain: 'fitness-park' },
  { id: 'leo', pseudo: 'Léo', chain: 'basic-fit', me: true },
  { id: 'sam', pseudo: 'Sam', chain: 'basic-fit' },
  { id: 'noah', pseudo: 'Noah', chain: 'fitness-park' },
  { id: 'mael', pseudo: 'Maël', chain: 'basic-fit' },
  { id: 'jade', pseudo: 'Jade', chain: 'fitness-park' },
]

export const friendById = (id: string): Friend => friends.find((f) => f.id === id) ?? friends[0]

export interface Row {
  id: string
  value: number
}

export const boardSessions: Row[] = [
  { id: 'ines', value: 11 },
  { id: 'leo', value: 9 },
  { id: 'sam', value: 8 },
  { id: 'noah', value: 7 },
  { id: 'mael', value: 5 },
  { id: 'jade', value: 4 },
]

export const boardProgress: Row[] = [
  { id: 'noah', value: 6.8 },
  { id: 'leo', value: 5.2 },
  { id: 'ines', value: 4.1 },
  { id: 'jade', value: 3.3 },
  { id: 'sam', value: 1.9 },
  { id: 'mael', value: 0.7 },
]

export const boardLoads: Record<string, Row[]> = {
  'chest-press': [
    { id: 'sam', value: 90 },
    { id: 'noah', value: 80 },
    { id: 'leo', value: 62.5 },
    { id: 'mael', value: 60 },
    { id: 'ines', value: 45 },
    { id: 'jade', value: 35 },
  ],
  'tirage-vertical': [
    { id: 'sam', value: 85 },
    { id: 'noah', value: 75 },
    { id: 'leo', value: 60 },
    { id: 'ines', value: 50 },
    { id: 'mael', value: 50 },
    { id: 'jade', value: 40 },
  ],
  'presse-cuisses': [
    { id: 'sam', value: 220 },
    { id: 'leo', value: 170 },
    { id: 'noah', value: 160 },
    { id: 'ines', value: 150 },
    { id: 'jade', value: 120 },
    { id: 'mael', value: 110 },
  ],
}

export const loadExercises = Object.keys(boardLoads)

export const records: Record<string, { machine: string; weight: number; reps: number; date: string }[]> = {
  ines: [
    { machine: 'presse-cuisses', weight: 150, reps: 10, date: '2 nov.' },
    { machine: 'tirage-vertical', weight: 50, reps: 8, date: '28 oct.' },
    { machine: 'chest-press', weight: 45, reps: 8, date: '21 oct.' },
  ],
  leo: [
    { machine: 'presse-cuisses', weight: 170, reps: 8, date: '6 nov.' },
    { machine: 'chest-press', weight: 62.5, reps: 10, date: "Aujourd'hui" },
    { machine: 'tirage-vertical', weight: 60, reps: 8, date: '8 nov.' },
    { machine: 'curl-machine', weight: 30, reps: 10, date: '3 nov.' },
  ],
  sam: [
    { machine: 'presse-cuisses', weight: 220, reps: 6, date: '5 nov.' },
    { machine: 'chest-press', weight: 90, reps: 6, date: '4 nov.' },
    { machine: 'tirage-vertical', weight: 85, reps: 8, date: '1er nov.' },
  ],
  noah: [
    { machine: 'presse-cuisses', weight: 160, reps: 10, date: '30 oct.' },
    { machine: 'chest-press', weight: 80, reps: 8, date: '7 nov.' },
    { machine: 'tirage-vertical', weight: 75, reps: 10, date: '3 nov.' },
  ],
  mael: [
    { machine: 'chest-press', weight: 60, reps: 10, date: '26 oct.' },
    { machine: 'tirage-vertical', weight: 50, reps: 12, date: '19 oct.' },
    { machine: 'presse-cuisses', weight: 110, reps: 12, date: '2 nov.' },
  ],
  jade: [
    { machine: 'presse-cuisses', weight: 120, reps: 12, date: '6 nov.' },
    { machine: 'tirage-vertical', weight: 40, reps: 10, date: '29 oct.' },
    { machine: 'chest-press', weight: 35, reps: 12, date: '22 oct.' },
  ],
}

/** Séances que chaque pote a créées, visibles sur son profil et copiables. */
export const friendTemplates: Record<string, { name: string; exerciseIds: string[] }[]> = {
  ines: [
    { name: 'Fessiers', exerciseIds: ['hip-thrust', 'abducteurs', 'presse-cuisses', 'leg-curl-assis', 'mollets-debout'] },
    { name: 'Haut du corps', exerciseIds: ['tirage-vertical', 'chest-press', 'presse-epaules', 'rowing-machine', 'pushdown'] },
  ],
  sam: [
    { name: 'Pecs lourds', exerciseIds: ['developpe-couche', 'chest-press', 'pec-deck', 'dips', 'extension-triceps-machine'] },
    { name: 'Dos épais', exerciseIds: ['tractions', 'rowing-barre', 'tirage-horizontal', 'face-pull', 'curl-barre'] },
  ],
  noah: [{ name: 'Full body', exerciseIds: ['squat-barre', 'developpe-couche', 'tirage-vertical', 'presse-epaules', 'crunch-machine'] }],
  mael: [{ name: 'Bras', exerciseIds: ['curl-machine', 'curl-halteres', 'pushdown', 'barre-au-front'] }],
  jade: [{ name: 'Jambes', exerciseIds: ['presse-45', 'leg-extension', 'leg-curl-allonge', 'abducteurs'] }],
  leo: [],
}

export const groups = [
  { id: 'potes', name: 'Les potes', code: 'D4VE-7KQ2', members: 6 },
  { id: 'fac', name: 'Promo', code: 'M9TX-3HPL', members: 14 },
]
