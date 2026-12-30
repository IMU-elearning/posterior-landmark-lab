// ALL TEACHING TEXT LIVES HERE. Edit wording, questions and references without touching the app code.
// `mesh` values are the names of parts inside assets/models/skeleton.glb and muscles.glb.

export const REFS = {
  maddaluno: { short: 'Maddaluno et al., 2021', full: 'Maddaluno MLM, Ferreira APA, Tavares ACLC, Meziat-Filho N, Ferreira AS. Craniocervical posture assessed with photogrammetry and the accuracy of palpation methods for locating the seventh cervical spinous process. J Manipulative Physiol Ther. 2021;44(3):196-204.', url: 'https://doi.org/10.1016/j.jmpt.2020.07.012' },
  scapula: { short: 'Cooperstein et al., 2015', full: 'Cooperstein R, Haneline M, Young M. The location of the inferior angle of the scapula in relation to the spine in the upright position: a systematic review of the literature and meta-analysis. Chiropr Man Therap. 2015;23:7.', url: 'https://doi.org/10.1186/s12998-014-0050-7' },
  kibler: { short: 'Kibler et al., 2013', full: 'Kibler WB, Ludewig PM, McClure PW, et al. Clinical implications of scapular dyskinesis in shoulder injury: the 2013 consensus statement from the Scapular Summit. Br J Sports Med. 2013;47(14):877-885.', url: 'https://doi.org/10.1136/bjsports-2013-092425' },
  chakraverty: { short: 'Chakraverty et al., 2007', full: 'Chakraverty R, Pynsent P, Isaacs K. Which spinal levels are identified by palpation of the iliac crests and the posterior superior iliac spines? J Anat. 2007;210(2):232-236.', url: 'https://doi.org/10.1111/j.1469-7580.2006.00686.x' },
  psis: { short: 'Cooperstein & Hickey, 2016', full: 'Cooperstein R, Hickey M. The reliability of palpating the posterior superior iliac spine: a systematic review. J Can Chiropr Assoc. 2016;60(1):36-46.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4807681/' },
  vleeming: { short: 'Vleeming et al., 2012', full: 'Vleeming A, Schuenke MD, Masi AT, et al. The sacroiliac joint: an overview of its anatomy, function and potential clinical implications. J Anat. 2012;221(6):537-567.', url: 'https://doi.org/10.1111/j.1469-7580.2012.01564.x' },
  nice: { short: 'NICE NG59', full: 'National Institute for Health and Care Excellence. Low back pain and sciatica in over 16s: assessment and management. NICE guideline NG59.', url: 'https://www.nice.org.uk/guidance/ng59' },
  bp3d: { short: 'BodyParts3D', full: 'BodyParts3D, © The Database Center for Life Science, licensed under CC Attribution 4.0 International. Mitsuhashi N, et al. Nucleic Acids Res. 2009;37:D782-D785.', url: 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html' },
};

export const OUTCOME = 'Identify four key anatomical landmarks on the posterior human body and explain the anatomical structures and basic clinical relevance associated with each region.';

export const LANDMARKS = [
  {
    id: 'c7', n: 1, name: 'C7 spinous process', alias: 'Vertebra prominens', region: 'Neck to upper back',
    where: 'In the midline at the base of the neck. It is usually the most prominent bump there, although in some people the bump below it, T1, stands out more.',
    kind: 'Bony landmark',
    structures: [
      { label: 'C7 vertebra', mesh: ['C7'], note: 'The lowest neck vertebra. Its long spinous process is the part you feel.' },
      { label: 'T1 vertebra', mesh: ['T1'], note: 'The first thoracic vertebra, and the first to carry ribs. It is easily mistaken for C7.' },
      { label: 'C7–T1 disc', mesh: ['disc_C7'], note: 'Links the mobile neck to the stiffer upper back.' },
      { label: 'Trapezius', mesh: ['trapezius'], note: 'Broad surface muscle attached along the midline here. It moves and steadies the shoulder blade.' },
      { label: 'Splenius muscles', mesh: ['splenius'], note: 'Deep to trapezius. They extend and rotate the head and neck.' },
    ],
    why: 'The flexible neck meets the stiffer, rib-bearing upper back here. The landmark gives you a starting point for counting vertebrae and for describing where symptoms are felt.',
    certainty: 'Finding C7 by touch is harder than it looks. In one study checked against radiographs, the flexion–extension method located it correctly in 38% of people, and a modified thorax–rib method in 67%.',
    refs: ['maddaluno'],
    demo: {
      title: 'Feel for the bump that stays', verb: 'Pinch and drag up or down to nod the head', vr: 'Touch or pinch the neck, then move your hand up or down',
      mouse: 'Drag up or down on the neck to nod the head', slider: 'Neck position',
      intro: 'Two fingertips rest on C6 and C7. As the neck extends, C6 tends to slip forward and become harder to feel, while C7 stays put. Examiners use this contrast as one clue to the level.',
      goals: ['Bend the neck forward', 'Tip the neck back'],
      done: 'You compared how C6 and C7 move. A single clue is not proof, so examiners combine several methods.',
    },
    check: {
      q: 'You have a fingertip on each of two neighbouring bumps. As the neck extends, the upper one becomes harder to feel and the lower one stays. What is the most reasonable conclusion?',
      a: ['The lower bump is probably C7, but check it with a second method', 'The lower bump is definitely C7', 'The upper bump is out of alignment', 'The disc between them is damaged'],
      right: 'C6 tends to glide forward in extension while C7 stays palpable. The test supports C7 but is often wrong, so a second method is sensible.',
      wrong: 'This movement is normal and tells you about level, not damage. It makes C7 likely, never certain.',
    },
    learned: 'You can find C7 at the base of the neck, name what surrounds it, and explain why touch alone cannot confirm the level.',
    hint: 'Look in the midline, where the neck meets the shoulders.',
  },
  {
    id: 'scap', n: 2, name: 'Inferior angle of the scapula', alias: 'Lower tip of the shoulder blade', region: 'Mid-back',
    where: 'The lowest point of the shoulder blade, about a hand’s width from the midline, with the arm resting by the side. There is one on each side.',
    kind: 'Bony landmark',
    structures: [
      { label: 'Scapula', mesh: ['scapula_R'], note: 'A flat bone that glides over the ribcage. Its lower tip is the inferior angle.' },
      { label: 'T7 and T8 vertebrae', mesh: ['T7', 'T8'], note: 'The spinal levels most often linked with this landmark.' },
      { label: 'Serratus anterior', mesh: ['serratus_anterior'], note: 'Pulls the inferior angle forward around the ribs, rotating the scapula upward.' },
      { label: 'Trapezius', mesh: ['trapezius'], note: 'Works with serratus anterior to rotate the scapula upward.' },
      { label: 'Rhomboids', mesh: ['rhomboids'], note: 'Run from the spine to the inner border of the scapula and draw it back.' },
      { label: 'Teres major and minor', mesh: ['teres'], note: 'Teres major starts at the back of the inferior angle.' },
    ],
    why: 'The scapula is the moving base of the shoulder. Watching its lower tip shows how the shoulder blade contributes when the arm is raised.',
    certainty: 'Many textbooks place this point level with T7. Pooled imaging studies found it averaged T8 in upright people, with a range from T4 to T11. In this 3D body it lies level with the tip of T7.',
    refs: ['scapula', 'kibler'],
    demo: {
      title: 'Raise the arm, watch the tip', verb: 'Raise your open hand to lift the arm', vr: 'Raise your open hand above your eyes to lift the arm',
      mouse: 'Drag upward to lift the arm', slider: 'Arm height',
      intro: 'As the arm goes up, the scapula rotates and its lower tip swings outward around the ribs. Over the full movement, the shoulder joint contributes roughly twice as much as the scapula.',
      goals: ['Lift the arm above the shoulder', 'Bring the arm back down'],
      done: 'You saw the inferior angle swing outward and return. That is why the arm should rest by the side when this point is used to estimate a spinal level.',
    },
    check: {
      q: 'As a person raises an arm overhead, what normally happens to the inferior angle?',
      a: ['It swings outward around the ribs as the scapula rotates upward', 'It stays fixed level with T7', 'It moves towards the spine', 'It drops towards the pelvis'],
      right: 'Trapezius and serratus anterior rotate the scapula upward, so its lower tip swings outward.',
      wrong: 'The scapula is not fixed to the spine. As the arm rises it rotates upward, carrying its lower tip outward.',
    },
    learned: 'You can find the inferior angle, name the muscles that move it, and explain why it only estimates a spinal level.',
    hint: 'Follow the inner edge of either shoulder blade down to its lowest tip.',
  },
  {
    id: 'l4', n: 3, name: 'L4 spinous process', alias: 'On the line between the iliac crests', region: 'Low back',
    where: 'In the midline of the low back. A line joining the tops of the two hip bones, called the intercristal or Tuffier’s line, crosses the spine near L4 or the L4–L5 space.',
    kind: 'Bony landmark, found from a line',
    structures: [
      { label: 'L4 vertebra', mesh: ['L4'], note: 'A large, weight-bearing lumbar vertebra.' },
      { label: 'Iliac crests', mesh: ['hip_R', 'hip_L'], note: 'The upper rims of the hip bones. Their highest points set the line.' },
      { label: 'L4–L5 disc', mesh: ['disc_L4'], note: 'The disc below L4, close to where the line crosses.' },
      { label: 'L5 vertebra', mesh: ['L5'], note: 'The last lumbar vertebra, resting on the sacrum.' },
      { label: 'Erector spinae', mesh: ['erector_spinae'], note: 'Long muscles on each side of the spine that straighten and control the trunk.' },
    ],
    why: 'The lower lumbar spine carries the weight of the upper body and passes it to the pelvis. The crest line is a common way to begin counting lumbar levels.',
    certainty: 'On imaging, the line met L4 or L4–L5 in 87% of 75 patients. Drawn by touch, it met L3 or L3–L4 in 77%, because skin and soft tissue push the fingers higher.',
    refs: ['chakraverty', 'nice'],
    demo: {
      title: 'Trace the crest line', verb: 'Pinch on a blue dot and trace the line to the spine', vr: 'Put a fingertip on a blue dot and trace the line to the spine',
      mouse: 'Drag from each blue dot along the line to the spine', buttons: ['Trace left side', 'Trace right side'],
      intro: 'Each blue dot sits on the top of an iliac crest. Trace inward from both sides. Where the lines meet the spine gives an estimate of the level.',
      goals: ['Trace from the left crest', 'Trace from the right crest'],
      done: 'The lines met at L4 in this body. The dashed line shows where fingers often place it: about one level higher.',
    },
    check: {
      q: 'You find the crest line by touch and mark where it crosses the spine. What should you record?',
      a: ['An estimated level, which may be higher than L4', 'L4, confirmed', 'L5, because touch always reads too low', 'The painful level'],
      right: 'Touch tends to place the line above the level seen on imaging, so the mark is an estimate.',
      wrong: 'Compared with imaging, the line found by touch was usually higher and never lower. It says nothing about the source of pain.',
    },
    learned: 'You can find the L4 region from the iliac crests and explain why the level found by touch is an estimate.',
    hint: 'Find the tops of the hip bones, then move to the midline.',
  },
  {
    id: 'psis', n: 4, name: 'Posterior superior iliac spine', alias: 'PSIS', region: 'Pelvis',
    where: 'The bony point at the back end of each iliac crest, a few centimetres from the midline. In many people a skin dimple lies over it.',
    kind: 'Bony landmark',
    structures: [
      { label: 'Hip bone', mesh: ['hip_R'], note: 'Its upper part, the ilium, ends at the back in the PSIS.' },
      { label: 'Sacrum', mesh: ['sacrum'], note: 'Fused vertebrae wedged between the hip bones. The PSIS is commonly described as level with S2.' },
      { label: 'Gluteus maximus', mesh: ['gluteus_maximus'], note: 'A powerful hip extensor that attaches near the PSIS.' },
      { label: 'Piriformis', mesh: ['piriformis'], note: 'Runs from the front of the sacrum to the femur.' },
      { label: 'Erector spinae', mesh: ['erector_spinae'], note: 'Anchors to the back of the pelvis and sacrum.' },
    ],
    why: 'The sacroiliac joint lies deep to this point. It passes load between the spine and the legs, and strong ligaments and muscles keep its movement small.',
    certainty: 'On imaging, the line joining both points met the S2 spinous process in 51% of 60 patients and S1 in 44%. Examiners often disagree on whether the two sides are level: average agreement was low (kappa 0.27).',
    refs: ['chakraverty', 'psis', 'vleeming'],
    demo: {
      title: 'Hold both points, then load the pelvis', verb: 'Hold your pointer on each blue dot, then show an open palm', vr: 'Hold a fingertip on each blue dot, both hands at once if you like, then show an open palm',
      mouse: 'Press and hold each blue dot, then press Show load', buttons: ['Hold left point', 'Hold right point', 'Show load'],
      intro: 'Hold each PSIS to join them across the sacrum. Then watch a simplified picture of body weight passing from the spine, through the sacroiliac joints, to the legs.',
      goals: ['Hold the left PSIS', 'Hold the right PSIS', 'Show the load path'],
      done: 'You joined both points and followed the load path through the sacroiliac joints. The arrows show direction only, not measured forces.',
    },
    check: {
      q: 'Two students disagree about whether a patient’s PSISs are level. What does the research suggest?',
      a: ['Agreement between examiners is low, so the finding is weak on its own', 'One student must have found a pelvic problem', 'The higher side is always the painful side', 'The pelvis needs to be corrected'],
      right: 'Reviewed studies show low agreement between examiners, so this finding should not stand alone.',
      wrong: 'Disagreement is common even among experienced examiners. Uneven points by touch do not establish a problem or a treatment.',
    },
    learned: 'You can find each PSIS, relate it to the sacrum and sacroiliac joint, and explain why comparing sides by touch is unreliable.',
    hint: 'Look just above the waistband, a little to either side of the midline.',
  },
];

export const ORIENTATION = [
  { title: 'You are looking at the back', body: 'This is an adult male body in a standing position, seen from behind. His left is on your left. Drag the body to turn it.', view: 'home', layer: 'skin' },
  { title: 'Three layers, one body', body: 'Skin, muscle and bone sit in the same place. Try each layer. The model leaves out some tissues, including latissimus dorsi, ligaments and fascia.', view: 'home', layer: 'muscle', layers: true },
  { title: 'The spine has regions', body: 'Seven cervical vertebrae in the neck, twelve thoracic in the upper and mid-back, five lumbar in the low back, then the sacrum. Each landmark today belongs to a different region.', view: 'spine', layer: 'bone', regions: true },
  { title: 'Four terms to keep apart', body: '', view: 'home', layer: 'skin', terms: [
    ['Landmark', 'A point you can find on the body, such as the tip of a bone.'],
    ['Structure', 'The tissue itself: bone, joint, muscle or ligament.'],
    ['Region', 'An area used to describe where an assessment or treatment is applied.'],
    ['Technique', 'What a trained clinician does. This lab does not teach treatment techniques.'],
  ] },
];

// Practice: formative, unlimited tries. type 'locate' = touch the body, 'pick' = choose a marker.
export const PRACTICE = [
  { type: 'locate', lm: 'psis' }, { type: 'locate', lm: 'c7' }, { type: 'locate', lm: 'l4' }, { type: 'locate', lm: 'scap' },
  { type: 'pick', lm: 'scap', q: 'Select the landmark that swings outward when the arm is raised.', why: 'The scapula glides on the ribcage. The other three landmarks do not move with the arm in this way.' },
  { type: 'pick', lm: 'psis', q: 'Select the landmark that lies over the sacroiliac joint region.', why: 'The sacroiliac joint lies deep to the PSIS, between the ilium and the sacrum.' },
  { type: 'pick', lm: 'c7', q: 'Select the landmark where the mobile neck meets the rib-bearing spine.', why: 'C7 is the last neck vertebra. T1, just below, carries the first ribs.' },
  { type: 'pick', lm: 'l4', q: 'Select the landmark you estimate from a line between two other bony points.', why: 'The highest points of the iliac crests set the line that crosses near L4.' },
];

// Final assessment. The first answer is always the correct one; the app shuffles the order.
export const FINAL = [
  { type: 'locate', lm: 'l4', bloom: 'Remember' }, { type: 'locate', lm: 'scap', bloom: 'Remember' }, { type: 'locate', lm: 'c7', bloom: 'Remember' }, { type: 'locate', lm: 'psis', bloom: 'Remember' },
  { type: 'mcq', lm: 'c7', bloom: 'Understand', q: 'Which statement best describes C7?', a: ['The lowest cervical vertebra, with a long spinous process', 'The first vertebra to carry ribs', 'The vertebra that supports the skull', 'The vertebra level with the iliac crests'], why: 'C7 is the last of the seven cervical vertebrae. T1 carries the first ribs.' },
  { type: 'mcq', lm: 'scap', bloom: 'Understand', q: 'Which muscles work together to rotate the scapula upward?', a: ['Trapezius and serratus anterior', 'Rhomboids and piriformis', 'Erector spinae and gluteus maximus', 'Splenius capitis and psoas major'], why: 'Trapezius and serratus anterior pull on different parts of the scapula to rotate it upward.' },
  { type: 'mcq', lm: 'l4', bloom: 'Apply', q: 'You want to estimate the L4 level on a standing person. Which procedure fits?', a: ['Find the tops of both iliac crests and follow the line to the midline', 'Raise the arm and mark the lower tip of the scapula', 'Extend the neck and feel which bump stays', 'Press each PSIS and compare tenderness'], why: 'The intercristal line links the iliac crests and crosses the spine near L4 or L4–L5.' },
  { type: 'mcq', lm: 'psis', bloom: 'Understand', q: 'Which joint lies deep to the PSIS region, and what is its main role?', a: ['The sacroiliac joint, which passes load between spine and legs', 'The hip joint, which rotates the thigh', 'The L4–L5 facet joint, which bends the trunk', 'The costovertebral joint, which moves the ribs'], why: 'The sacroiliac joint connects sacrum and ilium and transfers load, with only small movement.' },
  { type: 'mcq', lm: 'c7', bloom: 'Apply', q: 'Which procedure compares two neighbouring bumps to help find C7?', a: ['Feel both while the neck moves from flexion to extension', 'Trace a line between the iliac crests', 'Lift the arm to shoulder height', 'Join the two PSIS points'], why: 'C6 tends to become harder to feel in extension while C7 stays palpable.' },
  { type: 'mcq', lm: 'scap', bloom: 'Analyse', q: 'A classmate counts vertebrae from the inferior angle and says “this must be T7”. What is the best response?', a: ['It averages nearer T8 on imaging and varies widely, so confirm it another way', 'That is right, because the scapula is fixed to T7', 'It is always T4, so recount', 'Landmarks can never help estimate a level'], why: 'Pooled imaging put the angle nearest T8 on average, ranging from T4 to T11.' },
  { type: 'mcq', lm: 'l4', bloom: 'Analyse', q: 'What do the L4 and scapular landmarks have in common when used to name a spinal level?', a: ['Both estimate a level from bone outside the spine, and both can be wrong', 'Both identify the source of a person’s pain', 'Both confirm the level without imaging', 'Both move outward when the arm is raised'], why: 'The iliac crests and the scapula both sit away from the spine. Linking them to a level depends on the individual.' },
  { type: 'mcq', lm: 'psis', bloom: 'Analyse', q: 'Which conclusion goes beyond what a PSIS finding by touch can support?', a: ['“The right side feels higher, so the pelvis needs treatment”', '“I located a bony point on each side”', '“Another examiner may find something different”', '“This finding needs other information alongside it”'], why: 'Agreement between examiners is low, and unevenness by touch does not establish a problem or a need for treatment.' },
];
export const PASS = 9;

export const EXPLAIN = {
  q: 'Choose one landmark. In two or three sentences, explain which structures lie there, why it matters, and how certain you can be when finding it by touch.',
  model: [
    'Names the bone and at least one nearby muscle or joint',
    'Links the region to movement or load, without claiming a diagnosis',
    'States that finding the level by touch is an estimate that needs confirming',
  ],
};

export const SAFETY = 'This is an anatomy and clinical reasoning simulation. It is not a diagnostic or treatment tool, and it does not teach spinal manipulation. Do not try techniques on yourself or others without qualified supervision.';
