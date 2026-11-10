import type { Chain, CustomExercise, Equipment, Muscle } from './types'

// Catalogue d'exercices. Aucune liste officielle n'existe pour les deux chaînes :
// ce sont les machines et mouvements qu'on trouve normalement chez Basic-Fit et Fitness Park.

export interface Photo {
  src: string
  credit: string
  page: string
  /** Photo sur fond clair uni, affichée sur une tuile claire. */
  studio?: boolean
}

export interface Exercise {
  id: string
  name: string
  muscle: Muscle
  equipment: Equipment
  chains: Chain[]
  /** Photo Matrix, la marque vue chez Basic-Fit. */
  photo?: Photo
  /** Photo Technogym, la marque vue chez Fitness Park. */
  photoFP?: Photo
  custom?: boolean
}

const both: Chain[] = ['basic-fit', 'fitness-park']
const fp: Chain[] = ['fitness-park']

// Photos de fabricant : affichées depuis leur site d'origine, jamais copiées dans le dépôt.
const matrix = (hash: string, slug: string): Photo => ({
  src: `https://assets.jhtbrand.co/files/product/${hash}/`,
  credit: 'Matrix Fitness',
  page: `https://world.matrixfitness.com/eng/strength/${slug}`,
})

const technogym = (path: string, slug: string): Photo => ({
  src: `https://webapi-prod.technogym.com/dw/image/v2/BFLQ_PRD/on/demandware.static/-/Sites-tg-catalog-master/default/${path}?sw=480&sh=480&q=75`,
  credit: 'Technogym',
  page: `https://www.technogym.com/en-INT/product/${slug}.html`,
  studio: true,
})

const MATRIX: Record<string, Photo> = {
  'chest-press': matrix('9c3d2c39f368bc9d009fc78b6834596cec5f5c45', 'single-station/vs-s13-converging-chest-press'),
  'chest-press-incline': matrix('31858f5d57ce1be1748b23cfcfacc7676dd9fb3e', 'single-station/vs-s131-multi-press'),
  'pec-deck': matrix('7227904bc0af457a3a52e59f029fdd22415cfdc3', 'single-station/vs-s22-pectoral-fly-rear-delt'),
  'oiseau-machine': matrix('7227904bc0af457a3a52e59f029fdd22415cfdc3', 'single-station/vs-s22-pectoral-fly-rear-delt'),
  'ecarte-poulie': matrix('eb06bd1e482d62762e478d8c059aa91ea71a95ad', 'multi-station/vs-vft-functional-trainer-30'),
  'tirage-vertical': matrix('51c6c911d9995cec6715b93ed636a59d18bbe1f8', 'single-station/vs-s33-diverging-lat-pulldown'),
  'tirage-horizontal': matrix('dd70f5498fe9dce3aca0250190a4b65782ab8a2f', 'single-station/vs-s331-lat-pulldown-seated-row'),
  'rowing-machine': matrix('d5a89e258dd4eb72f2a9c71a14a20da698411572', 'single-station/vs-s34-diverging-seated-row'),
  'tractions-assistees': matrix('2d3dfb6fb46aff91554a6d178fcaa6c12d1e85ce', 'single-station/vs-s601-chin-dip-assist'),
  'dips-assistes': matrix('2d3dfb6fb46aff91554a6d178fcaa6c12d1e85ce', 'single-station/vs-s601-chin-dip-assist'),
  'presse-epaules': matrix('ebd16aba92ab340c8965158d5ea752deec16374a', 'single-station/vs-s23-converging-shoulder-press'),
  'curl-machine': matrix('02213cf0942a7fbcfb412d44bf53751fc564e5b2', 'single-station/vs-s40-biceps-curl'),
  'extension-triceps-machine': matrix('2ccecf93692f804441117c308535b535d3059eb0', 'single-station/vs-s42-triceps-press'),
  pushdown: matrix('6c4d101a0b481cb253b8b43623fb5aa28b882708', 'single-station/md-ap-adjustable-pulley'),
  'curl-poulie': matrix('6c4d101a0b481cb253b8b43623fb5aa28b882708', 'single-station/md-ap-adjustable-pulley'),
  'face-pull': matrix('6c4d101a0b481cb253b8b43623fb5aa28b882708', 'single-station/md-ap-adjustable-pulley'),
  'crunch-poulie': matrix('6c4d101a0b481cb253b8b43623fb5aa28b882708', 'single-station/md-ap-adjustable-pulley'),
  'presse-cuisses': matrix('777da503c313d848a5124f7239957cb946ec9e50', 'single-station/vs-s70-leg-press-calf-press'),
  'presse-45': matrix('efac2637ef0c53d5a465639a58c4736582be0fa8', 'single-station/md-s70-leg-press'),
  'leg-extension': matrix('a7d104d4af2333930e37cac45cf8a86815c36020', 'single-station/vs-s71-leg-extension'),
  'leg-curl-assis': matrix('46baecb63609de53c3203c3c5dd15aa86979dda8', 'single-station/vs-s72-seated-leg-curl'),
  abducteurs: matrix('91803f0677a006f01c2a6ca3f0f24feae60d5b89', 'single-station/vs-s74-hip-abductor-adductor'),
  'crunch-machine': matrix('fa63a08094daa680026bd741a2f4958797da27f4', 'single-station/vs-s53-abdominal'),
  'banc-lombaires': matrix('539c1d1799a46cfeab54eb2580ec07c566669e2b', 'single-station/vs-s52-back-extension'),
}

const TECHNOGYM: Record<string, Photo> = {
  'chest-press': technogym('dw84ec5f02/product/MNFC/selection-700-chest-press-plp.jpg', 'selection-700-chest-press_MNFC'),
  'pec-deck': technogym('dwc655accd/product/MNNC/selection-700-dual-pectoral-reverse-fly-plp.jpg', 'selection-700-dual-pectoral-reverse-fly_MNNC'),
  'oiseau-machine': technogym('dw1937b843/product/MNXP/selection-900-reverse-fly-plp.jpg', 'selection-900-reverse-fly_MNXP'),
  'tirage-vertical': technogym('dwb4714ddd/product/MNLC/selection-700-lat-machine-plp.jpg', 'selection-700-lat-machine_MNLC'),
  'tirage-horizontal': technogym('dwbaa397ee/product/MNHC/selection-700-low-row-plp.jpg', 'selection-700-low-row_MNHC'),
  'rowing-machine': technogym('dwe39ff035/product/MN1P/selection-900-upper-back.jpg', 'selection-900-upper-back_MN1P'),
  'presse-epaules': technogym('dwc6559a24/product/MNEP/selection-900-shoulder-press-plp.jpg', 'selection-900-shoulder-press_MNEP'),
  'extension-triceps-machine': technogym('dw3b1c6d75/product/MNSP/selection-900-arm-extension-plp.jpg', 'selection-900-arm-extension_MNSP'),
  'presse-cuisses': technogym('dwc5a95b3a/product/MNAC/selection-700-leg-press-plp.jpg', 'selection-700-leg-press_MNAC'),
  'leg-extension': technogym('dw9c82ec7b/product/MNJC/selection-700-leg-extension-plp-1.jpg', 'selection-700-leg-extension_MNJC'),
  'leg-curl-assis': technogym('dw15ca6a60/product/MNIC/selection-700-leg-curl-plp-1.jpg', 'selection-700-leg-curl_MNIC'),
  'hip-thrust': technogym('dw659c36cf/product/MNP2/selection-900-hip-thrust-MN2-plp.jpg', 'selection-900-hip-thrust_MN2P'),
  abducteurs: technogym('dwe4d8d22c/product/MNOC/selection-700-dual-abductor-adductor-plp.jpg', 'selection-700-dual-abductor-adductor_MNOC'),
  'mollets-debout': technogym('dw8ba75ae4/product/MN5P/selection-900-standing-calf-MN5-plp.jpg', 'selection-900-standing-calf_MN5P'),
  'crunch-machine': technogym('dw4d6c5e36/product/MNBP/selecrtion-900-abdominal-crunch-plp.jpg', 'selection-900-abdominal-crunch_MNBP'),
  'banc-lombaires': technogym('dw3c63c04f/product/MNCP/selection-900-lower-back-plp.jpg', 'selection-900-lower-back_MNCP'),
}

type Base = Pick<Exercise, 'id' | 'name' | 'muscle' | 'equipment' | 'chains'>

const BASE: Base[] = [
  { id: 'chest-press', name: 'Chest press', muscle: 'Pectoraux', equipment: 'Machine', chains: both },
  { id: 'chest-press-incline', name: 'Chest press incliné', muscle: 'Pectoraux', equipment: 'Machine', chains: both },
  { id: 'pec-deck', name: 'Pec deck', muscle: 'Pectoraux', equipment: 'Machine', chains: both },
  { id: 'ecarte-poulie', name: 'Écarté à la poulie', muscle: 'Pectoraux', equipment: 'Poulie', chains: both },
  { id: 'developpe-couche', name: 'Développé couché', muscle: 'Pectoraux', equipment: 'Barre', chains: both },
  { id: 'developpe-incline-barre', name: 'Développé incliné barre', muscle: 'Pectoraux', equipment: 'Barre', chains: both },
  { id: 'developpe-couche-halteres', name: 'Développé couché haltères', muscle: 'Pectoraux', equipment: 'Haltères', chains: both },
  { id: 'developpe-incline-halteres', name: 'Développé incliné haltères', muscle: 'Pectoraux', equipment: 'Haltères', chains: both },
  { id: 'developpe-couche-smith', name: 'Développé couché à la Smith', muscle: 'Pectoraux', equipment: 'Smith', chains: both },
  { id: 'dips', name: 'Dips', muscle: 'Pectoraux', equipment: 'Poids du corps', chains: both },

  { id: 'tirage-vertical', name: 'Tirage vertical', muscle: 'Dos', equipment: 'Poulie', chains: both },
  { id: 'tirage-horizontal', name: 'Tirage horizontal', muscle: 'Dos', equipment: 'Poulie', chains: both },
  { id: 'rowing-machine', name: 'Rowing assis', muscle: 'Dos', equipment: 'Machine', chains: both },
  { id: 'rowing-disques', name: 'Rowing à disques', muscle: 'Dos', equipment: 'Disques', chains: both },
  { id: 'rowing-barre', name: 'Rowing barre', muscle: 'Dos', equipment: 'Barre', chains: both },
  { id: 'rowing-haltere', name: 'Rowing haltère', muscle: 'Dos', equipment: 'Haltères', chains: both },
  { id: 'tractions', name: 'Tractions', muscle: 'Dos', equipment: 'Poids du corps', chains: both },
  { id: 'tractions-assistees', name: 'Tractions assistées', muscle: 'Dos', equipment: 'Machine', chains: both },

  { id: 'presse-epaules', name: 'Presse épaules', muscle: 'Épaules', equipment: 'Machine', chains: both },
  { id: 'developpe-militaire', name: 'Développé militaire', muscle: 'Épaules', equipment: 'Barre', chains: both },
  { id: 'developpe-epaules-halteres', name: 'Développé épaules haltères', muscle: 'Épaules', equipment: 'Haltères', chains: both },
  { id: 'elevations-laterales', name: 'Élévations latérales machine', muscle: 'Épaules', equipment: 'Machine', chains: both },
  { id: 'elevations-laterales-halteres', name: 'Élévations latérales haltères', muscle: 'Épaules', equipment: 'Haltères', chains: both },
  { id: 'oiseau-machine', name: 'Oiseau à la machine', muscle: 'Épaules', equipment: 'Machine', chains: both },
  { id: 'face-pull', name: 'Face pull', muscle: 'Épaules', equipment: 'Poulie', chains: both },

  { id: 'curl-machine', name: 'Curl biceps machine', muscle: 'Biceps', equipment: 'Machine', chains: both },
  { id: 'curl-poulie', name: 'Curl à la poulie', muscle: 'Biceps', equipment: 'Poulie', chains: both },
  { id: 'curl-barre', name: 'Curl barre', muscle: 'Biceps', equipment: 'Barre', chains: both },
  { id: 'curl-halteres', name: 'Curl haltères', muscle: 'Biceps', equipment: 'Haltères', chains: both },

  { id: 'extension-triceps-machine', name: 'Extension triceps machine', muscle: 'Triceps', equipment: 'Machine', chains: both },
  { id: 'pushdown', name: 'Extension triceps poulie', muscle: 'Triceps', equipment: 'Poulie', chains: both },
  { id: 'barre-au-front', name: 'Barre au front', muscle: 'Triceps', equipment: 'Barre', chains: both },
  { id: 'dips-assistes', name: 'Dips assistés', muscle: 'Triceps', equipment: 'Machine', chains: both },

  { id: 'presse-cuisses', name: 'Presse à cuisses', muscle: 'Quadriceps', equipment: 'Machine', chains: both },
  { id: 'presse-45', name: 'Presse à 45 degrés', muscle: 'Quadriceps', equipment: 'Disques', chains: both },
  { id: 'hack-squat', name: 'Hack squat', muscle: 'Quadriceps', equipment: 'Disques', chains: both },
  { id: 'leg-extension', name: 'Leg extension', muscle: 'Quadriceps', equipment: 'Machine', chains: both },
  { id: 'squat-barre', name: 'Squat à la barre', muscle: 'Quadriceps', equipment: 'Barre', chains: both },
  { id: 'squat-smith', name: 'Squat à la Smith', muscle: 'Quadriceps', equipment: 'Smith', chains: both },
  { id: 'fentes-halteres', name: 'Fentes haltères', muscle: 'Quadriceps', equipment: 'Haltères', chains: both },
  { id: 'squat-sbd', name: 'Squat, zone SBD', muscle: 'Quadriceps', equipment: 'Barre', chains: fp },

  { id: 'leg-curl-assis', name: 'Leg curl assis', muscle: 'Ischios', equipment: 'Machine', chains: both },
  { id: 'leg-curl-allonge', name: 'Leg curl allongé', muscle: 'Ischios', equipment: 'Machine', chains: both },
  { id: 'souleve-roumain', name: 'Soulevé de terre roumain', muscle: 'Ischios', equipment: 'Barre', chains: both },

  { id: 'hip-thrust', name: 'Hip thrust machine', muscle: 'Fessiers', equipment: 'Machine', chains: fp },
  { id: 'hip-thrust-barre', name: 'Hip thrust barre', muscle: 'Fessiers', equipment: 'Barre', chains: both },
  { id: 'abducteurs', name: 'Abducteurs, adducteurs', muscle: 'Fessiers', equipment: 'Machine', chains: both },

  { id: 'mollets-debout', name: 'Mollets debout', muscle: 'Mollets', equipment: 'Machine', chains: both },
  { id: 'mollets-assis', name: 'Mollets assis', muscle: 'Mollets', equipment: 'Disques', chains: both },

  { id: 'crunch-machine', name: 'Crunch à la machine', muscle: 'Abdos', equipment: 'Machine', chains: both },
  { id: 'crunch-poulie', name: 'Crunch à la poulie', muscle: 'Abdos', equipment: 'Poulie', chains: both },
  { id: 'releve-jambes', name: 'Relevé de jambes', muscle: 'Abdos', equipment: 'Poids du corps', chains: both },

  { id: 'banc-lombaires', name: 'Extension lombaires', muscle: 'Lombaires', equipment: 'Machine', chains: both },
  { id: 'souleve-de-terre', name: 'Soulevé de terre', muscle: 'Lombaires', equipment: 'Barre', chains: both },
  { id: 'souleve-sbd', name: 'Soulevé de terre, zone SBD', muscle: 'Lombaires', equipment: 'Barre', chains: fp },
]

export const CATALOG: Exercise[] = BASE.map((e) => ({ ...e, photo: MATRIX[e.id], photoFP: TECHNOGYM[e.id] }))

export const fromCustom = (c: CustomExercise): Exercise => ({
  id: c.id,
  name: c.name,
  muscle: c.muscle,
  equipment: c.equipment,
  chains: both,
  custom: true,
})

/** Photo à montrer selon la salle : celle de la marque de la chaîne, sinon l'autre. */
export const photoFor = (exercise: Exercise, chain: Chain): Photo | undefined =>
  chain === 'fitness-park' ? (exercise.photoFP ?? exercise.photo) : (exercise.photo ?? exercise.photoFP)

/** Pas des boutons + et - selon le matériel. */
export function stepFor(equipment: Equipment): number {
  switch (equipment) {
    case 'Machine':
      return 5
    case 'Haltères':
      return 2
    default:
      return 2.5
  }
}

/** Haltères notés par main : le volume compte les deux mains. */
export const volumeFactor = (equipment: Equipment) => (equipment === 'Haltères' ? 2 : 1)

/** Exercice inconnu (supprimé, ou venu d'une autre version) : on garde un affichage propre. */
export const unknownExercise = (id: string): Exercise => ({
  id,
  name: 'Exercice supprimé',
  muscle: 'Pectoraux',
  equipment: 'Machine',
  chains: both,
  custom: true,
})
