// Clinical content database and specialty colour key (pure data, no dependencies).

export const COLORS = {
  cardiac: 0xdc2626,
  overlap: 0xf59e0b,
  vascular: 0x0284c7,
  venous: 0x4f46e5
};

// =========================================================================
// 2. GROUNDED CLINICAL DATABASE (100% Tool-Verified 2022–2026 Sources)
// =========================================================================
export const ANATOMY_DATA = {
  heart_chambers: {
    id: 'heart_chambers',
    name: 'Heart Chambers & Myocardium',
    specialty: 'cardiac',
    badge: 'Cardiac Surgery Only',
    ishimaru: null,
    camera: 'heart',
    summary: 'Right and left atria, atrial appendages, right and left ventricles, interatrial/interventricular septa, and ventricular myocardium.',
    owner: 'Exclusive Cardiac Surgery domain (ABTS / ACGME Thoracic Surgery / Singapore MOH SAB Cardiothoracic Surgery).',
    procedures: [
      'Heart transplantation & heart-lung transplantation',
      'LVAD / BiVAD durable mechanical circulatory support implantation',
      'Septal myectomy for hypertrophic obstructive cardiomyopathy (HOCM)',
      'Congenital ASD / VSD closure & complex repairs (e.g., Tetralogy of Fallot)',
      'Post-MI ventricular septal rupture & free-wall rupture repair',
      'Cardiac tumor resection (e.g., left atrial myxoma)'
    ],
    overlapRule: null,
    sources: [
      { label: 'ABMS American Board of Thoracic Surgery', url: 'https://abms.org/member-board/american-board-of-thoracic-surgery/' },
      { label: 'ACGME 2025 Thoracic Surgery Requirements', url: 'https://www.acgme.org/globalassets/pfassets/programrequirements/2025-reformatted-requirements/461_thoracicsurgeryintegrated_2025_reformatted.pdf' },
      { label: 'NHCS Cardiothoracic Surgery', url: 'https://www.nhcs.com.sg/our-specialties/cardiothoracic-surgery' }
    ]
  },
  heart_valves: {
    id: 'heart_valves',
    name: 'Heart Valves (Aortic, Mitral, Tricuspid, Pulmonary)',
    specialty: 'cardiac',
    badge: 'Cardiac Surgery (Heart Team for TAVR)',
    ishimaru: null,
    camera: 'heart',
    summary: 'All four intracardiac valves governing unidirectional blood flow through the heart chambers.',
    owner: 'Exclusive surgical domain of Cardiac Surgeons; transcatheter valve therapy (TAVR/TAVI) is shared with Interventional Cardiology via the Heart Team.',
    procedures: [
      'Surgical Aortic Valve Replacement (SAVR) & valve repair',
      'Mitral valve repair & replacement (sternotomy or minimally invasive/robotic)',
      'Tricuspid & pulmonary valve repair/replacement',
      'SAVR after TAVR (prosthetic explantation & redo surgery)',
      'Heart Team TAVR / TAVI (71% of cardiac surgeons actively involved in 2025 SFCTCV survey)'
    ],
    overlapRule: null,
    sources: [
      { label: '2025 ESC/EACTS Valvular Heart Disease Guidelines', url: 'https://pubmed.ncbi.nlm.nih.gov/40878295/' },
      { label: 'STS Adult Cardiac Surgery (2026)', url: 'https://www.sts.org/practice-area/adult-cardiac' }
    ]
  },
  coronaries: {
    id: 'coronaries',
    name: 'Epicardial Coronary Arteries',
    specialty: 'cardiac',
    badge: 'Cardiac Surgery Only',
    ishimaru: null,
    camera: 'coronary',
    summary: 'Left main, left anterior descending (LAD), left circumflex (LCx), and right coronary artery (RCA) supplying the myocardium.',
    owner: 'Surgical revascularization is exclusively Cardiac Surgery (percutaneous stenting/PCI is Interventional Cardiology). Vascular surgery explicitly excludes vessels intrinsic to the heart.',
    procedures: [
      'Coronary Artery Bypass Grafting (CABG — on-pump, off-pump, minimally invasive/robotic)',
      'Internal mammary artery (IMA), radial artery, and endoscopic saphenous vein conduit harvesting',
      'Anomalous coronary artery unroofing / reimplantation'
    ],
    overlapRule: null,
    sources: [
      { label: 'ACGME 2026 Vascular Surgery (Excludes Heart)', url: 'https://www.acgme.org/globalassets/pfassets/programrequirements/2026-prs/451_vascularsurgeryintegratedindependent_2026.pdf' },
      { label: 'MOH/SAB Cardiothoracic Surgery STR (2026)', url: 'https://isomer-user-content.by.gov.sg/91/f13720d2-b82d-4408-80bf-2139ebe400d1/Cardiothoracic%20Surgery%20%E2%80%93%20Specialty%20Training%20Requirement%20(6%20Jul%202026).pdf' }
    ]
  },
  pericardium: {
    id: 'pericardium',
    name: 'Pericardium & Atrial Conduction Substrate',
    specialty: 'cardiac',
    badge: 'Cardiac Surgery Only',
    ishimaru: null,
    camera: 'heart',
    summary: 'Fibrous/serous pericardial sac enclosing the heart and arrhythmogenic atrial myocardium targeted in surgical ablation.',
    owner: 'Exclusive Cardiac / Cardiothoracic Surgery domain.',
    procedures: [
      'Cox-Maze procedure (standalone or concomitant surgical AFib ablation)',
      'Left atrial appendage (LAA) obliteration or clipping',
      'Pericardiectomy (constrictive pericarditis) & pericardial window creation'
    ],
    overlapRule: null,
    sources: [
      { label: 'STS 2026 POAF Clinical Practice Guidelines', url: 'https://static1.squarespace.com/static/5b520c2b372b96a48d4b6ce0/t/6a0309a666df1b3bc31d830f/1778583974865/STS+2026+Clinical+Practice+Guidelines+for+the+Prevention+and+Treatment+of+New-Onset+Postoperative+Atrial+Fibrillation+after+Cardiac+Surgery.pdf' },
      { label: 'ABMS ABTS', url: 'https://abms.org/member-board/american-board-of-thoracic-surgery/' }
    ]
  },
  pulmonary_trunk: {
    id: 'pulmonary_trunk',
    name: 'Proximal Pulmonary Trunk & Arteries',
    specialty: 'cardiac',
    badge: 'Cardiac Surgery Only',
    ishimaru: null,
    camera: 'heart',
    summary: 'Main pulmonary artery emerging from the right ventricle, proximal left/right pulmonary arteries, and ductus arteriosus.',
    owner: 'Exclusive Cardiac Surgery domain (requires median sternotomy and frequently cardiopulmonary bypass).',
    procedures: [
      'Surgical pulmonary embolectomy & pulmonary thromboendarterectomy (CTEPH)',
      'Patent ductus arteriosus (PDA) ligation',
      'Truncus arteriosus & right ventricular outflow tract (RVOT) reconstruction'
    ],
    overlapRule: null,
    sources: [
      { label: 'ACGME 2025 Thoracic Surgery', url: 'https://www.acgme.org/globalassets/pfassets/programrequirements/2025-reformatted-requirements/461_thoracicsurgeryintegrated_2025_reformatted.pdf' }
    ]
  },
  aorta_z0ab: {
    id: 'aorta_z0ab',
    name: 'Aortic Root & Ascending Aorta (Zone 0A–0B)',
    specialty: 'cardiac',
    badge: 'Cardiac Surgery Only',
    ishimaru: 'Ishimaru Zone 0A–0B',
    camera: 'heart',
    summary: 'From the aortic annulus through the sinuses of Valsalva (0A) to the distal right pulmonary artery (0B).',
    owner: 'Exclusively Cardiac Surgery due to coronary ostia, aortic valve proximity, and mandatory cardiopulmonary bypass.',
    procedures: [
      'Bentall procedure (composite valve-graft aortic root replacement)',
      'David procedure (valve-sparing aortic root reimplantation)',
      'Ascending aortic & hemiarch replacement',
      'Emergency open repair of Acute Type A Aortic Dissection (TAAD)'
    ],
    overlapRule: null,
    sources: [
      { label: '2022 ACC/AHA Aortic Disease Guideline', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9860464/' },
      { label: '2024 EACTS/STS Aortic Organ Guidelines', url: 'https://academic.oup.com/ejcts/article/65/2/ezad426/7614462' }
    ]
  },
  aorta_z0c: {
    id: 'aorta_z0c',
    name: 'Distal Ascending / Innominate Takeoff (Zone 0C)',
    specialty: 'overlap',
    badge: 'Overlap Zone — Proximal Arch Border',
    ishimaru: 'Ishimaru Zone 0C',
    camera: 'arch',
    summary: 'Distal right pulmonary artery to the distal edge of the innominate (brachiocephalic) artery origin — where pure Cardiac territory transitions into the Joint Aortic Overlap.',
    owner: 'Cardiac Surgery for all open repairs; Joint Aortic Team (Cardiac + Vascular ± IR) for total endovascular arch or ascending TEVAR.',
    procedures: [
      'Open hemiarch / total arch replacement (Cardiac)',
      'Total endovascular arch repair (e.g., Terumo RelayBranch, Gore TBE)',
      'Ascending TEVAR (aT-EVAR) in prohibitive-risk patients (ESVS 2025 consensus)'
    ],
    overlapRule: {
      open: 'Cardiac Surgery (median sternotomy, CPB, hypothermic circulatory arrest).',
      endo: 'Joint Aortic Team (Cardiac + Vascular ± IR) in a hybrid OR; bilateral carotid cutdowns performed by Vascular or Cardiac.',
      joint: 'Mandatory Multidisciplinary Aortic Team decision (Class I, 2024 EACTS/STS & 2022 ACC/AHA).'
    },
    sources: [
      { label: 'The Aortic Team Model (2024)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11219130/' },
      { label: 'ESVS 2025 Consensus on Ascending TEVAR', url: 'https://www.researchgate.net/publication/391951580_European_Society_for_Vascular_Surgery_ESVS_2025_Clinical_Practice_Consensus_Statement_on_Ascending_Thoracic_Endovascular_Aortic_Repair_aT-EVAR' }
    ]
  },
  aorta_z1_2: {
    id: 'aorta_z1_2',
    name: 'Aortic Arch (Ishimaru Zones 1 & 2)',
    specialty: 'overlap',
    badge: 'High-Intensity Overlap Zone',
    ishimaru: 'Ishimaru Zones 1–2',
    camera: 'arch',
    summary: 'Zone 1 spans distal innominate to distal left common carotid (LCCA); Zone 2 spans distal LCCA to distal left subclavian artery (LSA).',
    owner: 'Divided cleanly by Open vs. Hybrid/Endovascular approach — the signature collaboration zone of modern Aortic Centers.',
    procedures: [
      'Total Arch Replacement & Frozen Elephant Trunk (FET) — Class IIa EACTS/STS',
      'Hybrid Arch Debranching (Type I–III) + Zone 0–2 TEVAR',
      'Single-branched TEVAR (Gore TBE) & LCCA–LSA bypass/transposition'
    ],
    overlapRule: {
      open: 'Cardiac Surgery performs Total Arch Replacement & Frozen Elephant Trunk (FET) with selective antegrade cerebral perfusion.',
      endo: 'Vascular Surgery (majority in US data) or Cardiac/Joint Team performs Zone 2 TEVAR, branched endografts, and cervical LCCA–LSA bypass.',
      joint: 'Staged FET (Cardiac) creates a stable proximal landing zone for downstream TEVAR / F-BEVAR (Vascular).'
    },
    sources: [
      { label: '2024 EACTS/STS Aortic Organ Guidelines', url: 'https://secce.es/en/eacts-sts-2024-guidelines-for-the-aortic-organ-innovations-and-key-points/' },
      { label: 'Multi-center TBE-TEVAR Experience (2025)', url: 'https://www.ovid.com/00005397-202504000-00007' }
    ]
  },
  aorta_z3_4: {
    id: 'aorta_z3_4',
    name: 'Descending Thoracic Aorta (Zones 3 & 4)',
    specialty: 'overlap',
    badge: 'True Overlap — Vascular Endo / Cardiac Open',
    ishimaru: 'Ishimaru Zones 3–4',
    camera: 'arch',
    summary: 'Zone 3 is the first 2 cm distal to the LSA (aortic isthmus / T4); Zone 4 extends to the mid-descending thoracic aorta (T6).',
    owner: 'TEVAR is first-line for degenerative DTA aneurysms (≥5.5 cm), complicated Type B dissection, and Grade III–IV blunt trauma; Vascular performs ~67.2% of TEVARs vs. 19.7% Cardiac in US multi-hospital data.',
    procedures: [
      'TEVAR (first-line for DTA aneurysm, complicated TBAD, Grade III–IV BTAI)',
      'PETTICOAT / STABILISE distal bare-metal membrane stabilization (Class IIa)',
      'Open DTA repair with Left Heart Bypass or DHCA (mandatory in Marfan/Loeys-Dietz/vEDS)'
    ],
    overlapRule: {
      open: 'Cardiac Surgery or Tandem Cardiac + Vascular (left thoracotomy with left heart bypass or DHCA; Class I for connective tissue disease).',
      endo: 'Vascular Surgery leads (~67.2% of TEVARs in 82-hospital Illinois study), with Cardiac Surgery (~19.7%) also credentialed.',
      joint: 'Complicated TBAD unsuitable for TEVAR escalates to Cardiac Surgery for Frozen Elephant Trunk (FET).'
    },
    sources: [
      { label: 'Illinois 82-Hospital Endovascular Outcomes (2022)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8885887/' },
      { label: 'ESVS 2026 DTA & TAAA Guidelines', url: 'https://pubmed.ncbi.nlm.nih.gov/41448425/' },
      { label: 'SVS 2026 Blunt Thoracic Aortic Injury Update', url: 'https://vascular.org/news-advocacy/articles-press-releases/society-vascular-surgery-releases-clinical-practice-guideline' }
    ]
  },
  aorta_z5_8: {
    id: 'aorta_z5_8',
    name: 'Thoracoabdominal Aorta (Zones 5–8)',
    specialty: 'overlap',
    badge: 'True Overlap — Tandem Open / Vascular F-BEVAR',
    ishimaru: 'Ishimaru Zones 5–8',
    camera: 'taaa',
    summary: 'Spans mid-DTA (T6) across the diaphragm through the celiac (Z5–6), SMA (Z7), and renal arteries (Z8) — Crawford Extents I–V TAAA.',
    owner: 'Open Extent I–III repairs are performed in tandem (Cardiac + Vascular) at multidisciplinary centers; F/BEVAR is predominantly Vascular (~69.7%).',
    procedures: [
      'Fenestrated / Branched EVAR (F/BEVAR) — equivalent to open in suitable anatomy (EACTS/STS Class IIa)',
      'Open TAAA repair (Crawford Extents I–III) with left heart bypass / DHCA & visceral reimplantation',
      'Open juxtarenal / Extent IV TAAA repair (retroperitoneal clamp-and-sew)'
    ],
    overlapRule: {
      open: 'Tandem Cardiac (left heart bypass / DHCA) + Vascular (retroperitoneal exposure, visceral/renal reimplantation) for Extents I–III; Vascular alone for Extent IV.',
      endo: 'Vascular Surgery performs ~69.7% of F/BEVARs vs. 14.5% Cardiac (Illinois data).',
      joint: 'ACC/AHA recommends referral to high-volume centers (≥30–40 aortic procedures/year).'
    },
    sources: [
      { label: 'The Aortic Team Model (2024)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11219130/' },
      { label: 'Illinois Endovascular Study (2022)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8885887/' },
      { label: 'Long-term f/bEVAR Outcomes (2026)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13344400/' }
    ]
  },
  supra_aortic: {
    id: 'supra_aortic',
    name: 'Supra-Aortic Trunks & Axillary Access',
    specialty: 'overlap',
    badge: 'Overlap — Intrathoracic Trunks & Impella/TAVR Access',
    ishimaru: 'Arch Branches',
    camera: 'carotid',
    summary: 'Innominate artery, proximal left common carotid, proximal left subclavian, and axillary artery conduits used for cardiac support.',
    owner: 'Shared territory: intrathoracic proximal trauma requires sternotomy (Cardiac), while cervical debranching & endovascular stenting are Vascular; axillary Impella 5.0/5.5 cutdowns are performed by either.',
    procedures: [
      'Surgical axillary artery cutdown + 8–10 mm Dacron graft for Impella 5.0 / 5.5',
      'Alternative-access subclavian/axillary or brachiocephalic TAVR (~20% of TAVR candidates)',
      'Hybrid arch cervical debranching (carotid–subclavian / carotid–carotid bypass)',
      'Blunt or penetrating innominate / proximal subclavian trauma repair'
    ],
    overlapRule: {
      open: 'Cardiac Surgery for median sternotomy control of innominate/proximal arch trunks; Cardiac or Vascular for axillary Impella/TAVR conduit.',
      endo: 'Vascular Surgery for covered stenting of subclavian trauma and cervical debranching prior to Zone 1–2 TEVAR.',
      joint: 'Coordinated Heart-Vascular exposure when sternotomy and cervical/axillary incisions are both required.'
    },
    sources: [
      { label: 'Axillary Impella 5.5 Surgical Access (2023)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10543652/' },
      { label: 'ESVS 2025 Vascular Trauma Guidelines', url: 'https://pubmed.ncbi.nlm.nih.gov/39809666/' }
    ]
  },
  cavo_atrial_ivc: {
    id: 'cavo_atrial_ivc',
    name: 'Supradiaphragmatic / Cavo-Atrial IVC',
    specialty: 'overlap',
    badge: 'Overlap — Level III–IV Tumor Thrombus',
    ishimaru: 'Venous Overlap',
    camera: 'taaa',
    summary: 'Retrohepatic and supradiaphragmatic inferior vena cava entering the right atrium — classic oncovascular overlap in Mayo Level III–IV Renal Cell Carcinoma.',
    owner: 'Multidisciplinary Oncovascular Team: Urology + Hepatobiliary + Vascular Surgery + Cardiac Surgery.',
    procedures: [
      'Radical nephrectomy + IVC cavotomy & thrombectomy (Mayo Level III–IV RCC)',
      'IVC reconstruction (bovine pericardial patch or ePTFE interposition graft if >50% narrowing)',
      'Cardiopulmonary bypass (CPB) ± DHCA & right atriotomy for Level IV intra-atrial thrombus',
      'Emerging percutaneous AngioVac downstaging (2025) to avoid sternotomy/CPB in select cases'
    ],
    overlapRule: {
      open: 'Vascular Surgery controls & reconstructs the IVC; Cardiac Surgery provides sternotomy, CPB ± DHCA, and right atriotomy for Level IV thrombi.',
      endo: 'Percutaneous TEE-guided AngioVac debulking (2025) can convert Level III–IV to infradiaphragmatic Level I–II, avoiding Cardiac CPB.',
      joint: 'High-volume centers often manage Level III without CPB (liver piggyback mobilization) with Cardiac on standby for intraoperative PE.'
    },
    sources: [
      { label: 'Open Surgical Management of RCC IVC Thrombus (2026)', url: 'https://www.mdpi.com/2072-6694/18/7/1080' },
      { label: 'AUA News: AngioVac Downstaging Without Cardiac Surgery (June 2025)', url: 'https://auanews.net/issues/articles/2025/june-2025/a-new-method-for-treating-level-iii-and-iv-renal-cell-carcinoma-tumor-thrombus-without-cardiac-surgery' }
    ]
  },
  femoral_access: {
    id: 'femoral_access',
    name: 'Iliofemoral Large-Bore Access Zone (CFA/SFA)',
    specialty: 'overlap',
    badge: 'Overlap — TAVR, VA-ECMO & MCS Access/Bailout',
    ishimaru: 'CFA + proximal SFA (distal to Zone 11)',
    camera: 'limbs',
    summary: 'Common femoral and proximal superficial femoral arteries serving as the primary conduit for structural heart devices, VA-ECMO, Impella CP, and peripheral CPB.',
    owner: 'Percutaneous access is shared (Cardiac / IC / Intensivists); open cutdowns, distal perfusion conduits, and limb-ischemia bailout are led by Vascular Surgery (or Cardiac in postcardiotomy units).',
    procedures: [
      'Peripheral VA-ECMO cannulation, open SFA distal perfusion cannula (DPC), & end-to-side T-grafts',
      'Open femoral decannulation with thromboendarterectomy & patch angioplasty',
      'Transfemoral TAVR & Impella CP vascular complication bailout (dissection, rupture, closure failure)',
      '4-compartment calf / 3-compartment thigh fasciotomy for ECMO limb ischemia'
    ],
    overlapRule: {
      open: 'Vascular Surgery handles open SFA cutdown for failed percutaneous DPC, open decannulation/patch repair, embolectomy, and fasciotomy.',
      endo: 'Cardiac/IC perform percutaneous access & closure (ProGlide fails in ~10%); VA-ECMO carries 10–30% vascular complications & 12.6% ALI.',
      joint: 'TAVR femoral bailout (2025 SFCTCV survey): 33% call Vascular, 34% call Cardiac, 33% have Cardiac already scrubbed.'
    },
    sources: [
      { label: 'VA-ECMO Vascular Complications Review (2024)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11396245/' },
      { label: 'SFCTCV Nationwide TAVR Survey (2025)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11938354/' },
      { label: 'Vascular Complications in TAVR — Heart Team & Vascular Involvement (2021)', url: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8584339/' },
      { label: 'ELSO Ultrasound Guidance for VA-ECMO — DPC in proximal SFA', url: 'https://elso.org/Portals/0/Files/elso_Ultrasoundguidance_vaecmo_guidelines_May2015.pdf' }
    ]
  },
  carotid_arteries: {
    id: 'carotid_arteries',
    name: 'Extracranial Carotid & Vertebral Arteries',
    specialty: 'vascular',
    badge: 'Vascular Primary (Overlap in Concomitant CABG)',
    ishimaru: null,
    camera: 'carotid',
    summary: 'Common, internal, and external carotid arteries, carotid body, and extracranial vertebral arteries supplying the brain.',
    owner: 'Primary Vascular Surgery territory. Becomes a coordinated overlap in patients needing both carotid revascularization and CABG, or transcarotid TAVR.',
    procedures: [
      'Carotid Endarterectomy (CEA) for stroke prevention',
      'Transcarotid Artery Revascularization (TCAR) with dynamic flow reversal',
      'Transfemoral carotid stenting (TF-CAS) & carotid body tumor resection',
      'Synchronous CEA (Vascular) + CABG (Cardiac) for 50–99% symptomatic or >70% bilateral stenosis'
    ],
    overlapRule: {
      open: 'In concomitant disease: Vascular performs CEA first, followed immediately by Cardiac performing CABG under the same anesthetic.',
      endo: 'Staged TCAR/CAS (Vascular) before CABG requires balancing DAPT bleeding (5.9% chest reopening) vs. DAPT interruption stroke/death (13.4%).',
      joint: 'Transcarotid TAVR surgical cutdowns are divided between Vascular and Cardiac per institutional Heart Team.'
    },
    sources: [
      { label: 'SVS Clinical Practice Guidelines', url: 'https://vascular.org/vascular-specialists/practice-and-quality/clinical-guidelines/clinical-guidelines-and-reporting' },
      { label: 'Carotid Interventions in CABG Patients (2024)', url: 'https://www.mdpi.com/2077-0383/13/11/3019' },
      { label: 'Transcarotid TAVR Review (2024)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11485771/' }
    ]
  },
  upper_limb: {
    id: 'upper_limb',
    name: 'Upper Extremity Arteries, TOS & Dialysis Access',
    specialty: 'vascular',
    badge: 'Vascular Surgery Only',
    ishimaru: null,
    camera: 'carotid',
    summary: 'Distal subclavian, axillary, brachial, radial, and ulnar arteries, thoracic outlet neurovascular bundle, and hemodialysis AV conduits.',
    owner: 'Exclusive Vascular Surgery domain under ACGME 2026 Vascular Surgery requirements.',
    procedures: [
      'Arteriovenous fistula (AVF) & AV graft (AVG) creation and salvage for hemodialysis',
      'First rib resection & scalenectomy for neurogenic/venous/arterial Thoracic Outlet Syndrome (TOS)',
      'Upper extremity bypass, thromboembolectomy, and trauma repair'
    ],
    overlapRule: null,
    sources: [
      { label: 'ACGME 2026 Vascular Surgery Program Requirements', url: 'https://www.acgme.org/globalassets/pfassets/programrequirements/2026-prs/451_vascularsurgeryintegratedindependent_2026.pdf' }
    ]
  },
  visceral_renal: {
    id: 'visceral_renal',
    name: 'Visceral & Renal Arteries',
    specialty: 'vascular',
    badge: 'Vascular Surgery Primary',
    ishimaru: 'Zones 6–8 Branches',
    camera: 'taaa',
    summary: 'Celiac trunk, superior mesenteric artery (SMA), inferior mesenteric artery (IMA), and bilateral renal arteries.',
    owner: 'Primary Vascular Surgery domain (shared only during open Extent I–III TAAA visceral patch reconstruction).',
    procedures: [
      'Celiac, SMA, and renal angioplasty & stenting',
      'Open mesenteric bypass & Retrograde Open Mesenteric Stenting (ROMS)',
      'Visceral artery aneurysm repair & median arcuate ligament release'
    ],
    overlapRule: null,
    sources: [
      { label: 'ESVS 2025 Mesenteric & Renal Guidelines (102 Recs)', url: 'https://pubmed.ncbi.nlm.nih.gov/40513642/' }
    ]
  },
  aorta_z9: {
    id: 'aorta_z9',
    name: 'Infrarenal Abdominal Aorta (Ishimaru Zone 9)',
    specialty: 'vascular',
    badge: 'Vascular Surgery Primary',
    ishimaru: 'Ishimaru Zone 9',
    camera: 'taaa',
    summary: 'Abdominal aorta from below the most distal renal artery down to the aortic bifurcation (L4 level).',
    owner: 'Open AAA repair is almost exclusively Vascular Surgery; standard EVAR is predominantly Vascular (~59% vs. 20% Cardiac, 18% IC, 3% IR in Illinois data).',
    procedures: [
      'Endovascular Aneurysm Repair (EVAR) for infrarenal AAA',
      'Open transperitoneal or retroperitoneal AAA repair',
      'Aortobifemoral bypass for aortoiliac occlusive disease (Leriche syndrome)',
      'Aortic graft infection explantation & reconstruction (ESVS 2026 VGEI)'
    ],
    overlapRule: null,
    sources: [
      { label: 'Illinois Endovascular Study (2022)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8885887/' },
      { label: 'ESVS 2026 Vascular Graft Infection Guidelines', url: 'https://esvs.org/esvs-vgei-guidelines/' }
    ]
  },
  iliac_z10_11: {
    id: 'iliac_z10_11',
    name: 'Iliac Arteries (Ishimaru Zones 10 & 11)',
    specialty: 'vascular',
    badge: 'Vascular Surgery Only',
    ishimaru: 'Ishimaru Zones 10–11',
    camera: 'limbs',
    summary: 'Common iliac (Zone 10), internal iliac, and external iliac (Zone 11) arteries supplying the pelvis and lower extremities.',
    owner: 'Vascular Surgery domain for aneurysms, occlusive disease, and surgical iliac conduits.',
    procedures: [
      'Iliac branch endoprosthesis (IBE) & EVAR iliac limb extensions',
      'Iliofemoral angioplasty, stenting, and surgical endoconduits',
      'Anterior spine surgical vascular exposure (retroperitoneal mobilization)'
    ],
    overlapRule: null,
    sources: [
      { label: 'Multi-Class Aortic Segmentation / Zones (2025)', url: 'https://arxiv.org/html/2502.05330v1' },
      { label: 'ACGME 2026 Vascular Surgery', url: 'https://www.acgme.org/globalassets/pfassets/programrequirements/2026-prs/451_vascularsurgeryintegratedindependent_2026.pdf' }
    ]
  },
  lower_limb: {
    id: 'lower_limb',
    name: 'Lower Extremity Arteries (Fem-Pop-Tibial)',
    specialty: 'vascular',
    badge: 'Vascular Surgery Only',
    ishimaru: null,
    camera: 'limbs',
    summary: 'Superficial femoral, profunda femoris, popliteal, anterior tibial, posterior tibial, and pedal arteries.',
    owner: 'Exclusive Vascular Surgery domain for peripheral arterial disease (PAD) and chronic limb-threatening ischemia (CLTI).',
    procedures: [
      'Femoral–popliteal & femoral–tibial surgical bypass (autologous vein or prosthetic)',
      'Peripheral angioplasty, drug-coated balloons, stenting, atherectomy & intravascular lithotripsy (IVL)',
      'Femoral endarterectomy & acute limb ischemia thromboembolectomy',
      'Diabetic foot limb salvage & major/minor amputations'
    ],
    overlapRule: null,
    sources: [
      { label: 'SVS Clinical Practice Guidelines (PAD/CLTI 2025)', url: 'https://vascular.org/vascular-specialists/practice-and-quality/clinical-guidelines/clinical-guidelines-and-reporting' }
    ]
  },
  venous_system: {
    id: 'venous_system',
    name: 'Infradiaphragmatic IVC & Deep/Superficial Veins',
    specialty: 'venous',
    badge: 'Vascular Surgery Only',
    ishimaru: null,
    camera: 'limbs',
    summary: 'Infradiaphragmatic IVC, iliac veins (May-Thurner compression site), femoral/popliteal deep veins, and great/small saphenous superficial veins.',
    owner: 'Vascular Surgery domain (excluding supradiaphragmatic cavo-atrial tumor thrombus overlap).',
    procedures: [
      'Iliocaval venous stenting for May-Thurner syndrome & post-thrombotic obstruction',
      'Catheter-directed thrombolysis & mechanical thrombectomy for iliofemoral DVT',
      'IVC filter placement & retrieval',
      'Endovenous thermal/non-thermal ablation & phlebectomy for varicose veins'
    ],
    overlapRule: null,
    sources: [
      { label: 'SVS Varicose Veins & Venous Guidelines', url: 'https://vascular.org/vascular-specialists/practice-and-quality/clinical-guidelines/clinical-guidelines-and-reporting' },
      { label: 'ACGME 2026 Vascular Surgery', url: 'https://www.acgme.org/globalassets/pfassets/programrequirements/2026-prs/451_vascularsurgeryintegratedindependent_2026.pdf' }
    ]
  }
};

export const OVERLAP_SCENARIOS = [
  {
    id: 'sc_taad',
    title: 'Acute Type A Aortic Dissection (TAAD)',
    targetId: 'aorta_z0ab',
    camera: 'heart',
    pathology: 'type_a',
    zone: 'Zone 0A–0C (+ Arch)',
    open: 'Cardiac Surgery (mandatory emergency ascending/hemiarch replacement; Frozen Elephant Trunk if tear in arch/proximal DTA).',
    endo: 'Not primary (open repair is standard of care).',
    joint: 'Vascular Surgery consulted for persistent distal malperfusion (branch stenting/fenestration) and long-term TAAA surveillance.',
    source: { label: '2024 EACTS/STS Aortic Organ Guidelines', url: 'https://secce.es/en/eacts-sts-2024-guidelines-for-the-aortic-organ-innovations-and-key-points/' }
  },
  {
    id: 'sc_tbad',
    title: 'Acute Type B & Non-A Non-B Dissection',
    targetId: 'aorta_z3_4',
    camera: 'arch',
    pathology: 'type_b',
    zone: 'Zones 2–4',
    open: 'Cardiac Surgery performs Frozen Elephant Trunk (FET) if anatomy is unsuitable for TEVAR, entry tear is in arch (E2), or connective tissue disease is present.',
    endo: 'Vascular Surgery / Joint Aortic Team performs emergency TEVAR (± PETTICOAT/STABILISE bare-metal stenting, Class IIa) for complicated TBAD.',
    joint: 'Guideline divergence on uncomplicated TBAD: 2024 ESC suggests subacute TEVAR (15–90d, Class IIa); 2026 ESVS maintains medical therapy as standard.',
    source: { label: 'ESVS 2026 DTA/TAAA Guidelines', url: 'https://pubmed.ncbi.nlm.nih.gov/41448425/' }
  },
  {
    id: 'sc_arch',
    title: 'Aortic Arch Aneurysm (Open vs. Hybrid vs. Endoarch)',
    targetId: 'aorta_z1_2',
    camera: 'arch',
    pathology: 'type_b',
    zone: 'Zones 0C–2',
    open: 'Cardiac Surgery performs Total Arch Replacement & Frozen Elephant Trunk (FET) under CPB + selective antegrade cerebral perfusion.',
    endo: 'Joint Aortic Team (Cardiac + Vascular ± IR) deploys branched endoarch (Gore TBE, RelayBranch) or Type I–III Hybrid Debranching + TEVAR.',
    joint: 'Vascular handles cervical debranching (carotid–subclavian/carotid–carotid bypass) and staged downstream TEVAR after Cardiac FET.',
    source: { label: 'The Aortic Team Model (2024)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11219130/' }
  },
  {
    id: 'sc_taaa',
    title: 'Descending Thoracic (DTA) & Thoracoabdominal (TAAA)',
    targetId: 'aorta_z5_8',
    camera: 'taaa',
    pathology: 'taaa_bevar',
    zone: 'Zones 3–8 (Crawford I–V)',
    open: 'Tandem Cardiac (left heart bypass / DHCA) + Vascular (retroperitoneal exposure, visceral/renal reimplantation) for Extents I–III; Vascular for Extent IV.',
    endo: 'Vascular Surgery performs 67.2% of TEVARs & 69.7% of F-BEVARs vs. 19.7% & 14.5% Cardiac (Illinois 82-hospital data).',
    joint: 'Open repair remains Class I for connective tissue disease (Marfan, Loeys-Dietz, vEDS); F/BEVAR is equivalent in suitable anatomy (EACTS/STS Class IIa).',
    source: { label: 'Illinois Endovascular Outcomes (2022)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8885887/' }
  },
  {
    id: 'sc_ecmo',
    title: 'VA-ECMO & Impella Peripheral Access / Bailout',
    targetId: 'femoral_access',
    camera: 'limbs',
    pathology: 'ecmo_access',
    zone: 'CFA / SFA / Axillary',
    open: 'Vascular Surgery performs open SFA cutdown for distal perfusion cannula (DPC), femoral T-grafts, open decannulation/patch angioplasty, and 4-compartment fasciotomy.',
    endo: 'Cardiac / IC / Intensivists place percutaneous VA-ECMO & Impella CP; Cardiac or Vascular performs surgical axillary cutdown (8–10 mm Dacron graft) for Impella 5.0/5.5.',
    joint: 'VA-ECMO carries 10–30% vascular complications & 12.6% acute limb ischemia; prophylactic DPC cuts ALI by ~16% (OR 0.31).',
    source: { label: 'VA-ECMO Vascular Complications Review (2024)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11396245/' }
  },
  {
    id: 'sc_tavr',
    title: 'TAVR / TAVI Large-Bore & Alternative Access',
    targetId: 'femoral_access',
    camera: 'limbs',
    pathology: 'ecmo_access',
    zone: 'Iliofemoral / Carotid / Subclavian',
    open: 'Alternative-access (~20% of candidates): Transcarotid & axillary cutdowns divided between Vascular and Cardiac; transapical/brachiocephalic = Cardiac.',
    endo: 'Transfemoral TAVR performed percutaneously by Interventional Cardiology & Cardiac Surgery (71% active Cardiac involvement in 2025 SFCTCV survey).',
    joint: 'Femoral vascular bailout split evenly across centers: 33% call Vascular, 34% call Cardiac, 33% have Cardiac already scrubbed.',
    source: { label: 'SFCTCV Nationwide TAVR Survey (2025)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11938354/' }
  },
  {
    id: 'sc_carotid_cabg',
    title: 'Concomitant Carotid Stenosis + Coronary Disease',
    targetId: 'carotid_arteries',
    camera: 'carotid',
    pathology: 'none',
    zone: 'Extracranial Carotid + Coronaries',
    open: 'Synchronous CEA (Vascular) immediately followed by CABG (Cardiac) under one anesthetic for 50–99% symptomatic or >70% bilateral stenosis.',
    endo: 'Staged TCAR or TF-CAS (Vascular) prior to CABG; requires careful DAPT bridging (stopping DAPT = 13.4% death/stroke; operating on DAPT = 5.9% chest reopening).',
    joint: 'Joint Vascular + Cardiac timing decision per 2023 ESVS / 2022 SVS guidelines.',
    source: { label: 'Carotid Interventions in CABG (2024)', url: 'https://www.mdpi.com/2077-0383/13/11/3019' }
  },
  {
    id: 'sc_ivc',
    title: 'Level III–IV RCC Cavo-Atrial IVC Tumor Thrombus',
    targetId: 'cavo_atrial_ivc',
    camera: 'taaa',
    pathology: 'none',
    zone: 'Retrohepatic / Cavo-Atrial IVC',
    open: 'Urology (nephrectomy) + Hepatobiliary (liver mobilization) + Vascular (IVC cavotomy & patch/ePTFE graft) + Cardiac (sternotomy, CPB ± DHCA, right atriotomy for Level IV).',
    endo: 'Emerging 2025 percutaneous TEE-guided AngioVac aspiration can downstage Level III–IV thrombus below hepatic veins, avoiding CPB/Cardiac Surgery.',
    joint: 'High-volume centers often manage Level III without CPB with Cardiac on standby for intraoperative pulmonary embolism (1.5–3.4% incidence).',
    source: { label: 'RCC IVC Thrombus Management (2026)', url: 'https://www.mdpi.com/2072-6694/18/7/1080' }
  }
];

export const TRIAGE_CASES = [
  {
    id: 'tc1',
    vignette: '64M with sudden tearing chest pain. CTA shows an Acute Type A Aortic Dissection originating 2 cm above the aortic valve (Zone 0A–0B).',
    answer: 'cardiac',
    camera: 'heart',
    targetId: 'aorta_z0ab',
    pathology: 'type_a',
    verdict: 'Cardiac Surgery (Immediate Emergency)',
    rationale: 'Acute Type A dissection is an absolute Cardiac Surgery emergency requiring median sternotomy, CPB, and ascending/hemiarch replacement (Bentall/David if root involved). Vascular is only consulted if distal malperfusion persists.'
  },
  {
    id: 'tc2',
    vignette: '71M with a 6.4 cm degenerative Crawford Extent II Thoracoabdominal Aortic Aneurysm (Zones 5–8) with suitable anatomy for fenestrated/branched endografting.',
    answer: 'joint',
    camera: 'taaa',
    targetId: 'aorta_z5_8',
    pathology: 'taaa_bevar',
    verdict: 'Joint Aortic Team (Vascular leads F-BEVAR; Tandem Open if CTD)',
    rationale: 'Zones 5–8 sit squarely in the Overlap Zone. In US 82-hospital data, Vascular performs 69.7% of F-BEVARs (equivalent to open under 2024 EACTS/STS Class IIa). If Marfan/Loeys-Dietz were present, tandem Cardiac + Vascular open repair is Class I.'
  },
  {
    id: 'tc3',
    vignette: '58F in cardiogenic shock on right femoral VA-ECMO develops a pale, cold, pulseless right foot after percutaneous distal perfusion cannula attempts fail.',
    answer: 'vascular',
    camera: 'limbs',
    targetId: 'femoral_access',
    pathology: 'ecmo_access',
    verdict: 'Vascular Surgery (Open SFA DPC Cutdown & Limb Salvage)',
    rationale: 'Peripheral VA-ECMO carries a 12.6% acute limb ischemia rate. Vascular Surgery performs open SFA cutdown for a distal perfusion cannula (cutting ALI by ~16%, OR 0.31), femoral T-grafts, and fasciotomy if compartment syndrome develops.'
  },
  {
    id: 'tc4',
    vignette: '74M with an asymptomatic 5.9 cm infrarenal abdominal aortic aneurysm (Zone 9) with a 2.2 cm healthy infrarenal neck and normal iliacs.',
    answer: 'vascular',
    camera: 'taaa',
    targetId: 'aorta_z9',
    pathology: 'aaa',
    verdict: 'Vascular Surgery (Standard EVAR or Open AAA)',
    rationale: 'Zone 9 (infrarenal abdominal aorta) is primary Vascular Surgery territory — open AAA repair is almost exclusively Vascular, and standard EVAR is predominantly Vascular (~59% in US multi-hospital data).'
  },
  {
    id: 'tc5',
    vignette: '67M scheduled for 3-vessel CABG is found to have an 85% symptomatic left internal carotid artery stenosis (recent right-hand TIA).',
    answer: 'joint',
    camera: 'carotid',
    targetId: 'carotid_arteries',
    pathology: 'none',
    verdict: 'Joint Vascular + Cardiac (Synchronous CEA + CABG or Staged TCAR)',
    rationale: '2023 ESVS and 2022 SVS guidelines recommend synchronous CEA (Vascular) immediately followed by CABG (Cardiac), or staged TCAR/CAS + CABG with careful DAPT bridging.'
  }
];

export const TOUR_STOPS = [
  { title: '1/6 · Full Cardiovascular Territory Map', caption: 'Crimson = Cardiac Only · Amber-Gold = Shared Overlap · Cyan/Indigo = Vascular Surgery', cam: 'full', filter: 'all', path: 'none', target: 'aorta_z1_2' },
  { title: '2/6 · Pure Cardiac Surgery Territory', caption: 'Heart chambers, valves, coronaries, pericardium, pulmonary trunk & aortic root/ascending (Zone 0A–0B)', cam: 'heart', filter: 'cardiac', path: 'type_a', target: 'aorta_z0ab' },
  { title: '3/6 · The Aortic Arch Handoff (Zones 0C–4)', caption: 'Cardiac performs Open Total Arch / FET; Vascular & Joint Teams lead TEVAR & Hybrid Arch repair', cam: 'arch', filter: 'overlap', path: 'type_b', target: 'aorta_z1_2' },
  { title: '4/6 · Thoracoabdominal Overlap (Zones 5–8)', caption: 'Tandem Cardiac + Vascular open Extent I–III repair vs. Vascular-led Fenestrated/Branched EVAR (69.7%)', cam: 'taaa', filter: 'overlap', path: 'taaa_bevar', target: 'aorta_z5_8' },
  { title: '5/6 · Iliofemoral Access & Bailout Overlap', caption: 'Shared large-bore TAVR/VA-ECMO/Impella access; Vascular leads open DPC cutdown, patch repair & limb salvage', cam: 'limbs', filter: 'overlap', path: 'ecmo_access', target: 'femoral_access' },
  { title: '6/6 · Pure Vascular Surgery Territory', caption: 'Extracranial carotids, upper/lower limbs, visceral/renal, infrarenal AAA (Zone 9 EVAR), veins & dialysis AVF', cam: 'full', filter: 'vascular', path: 'aaa', target: 'aorta_z9' }
];

export const PROCEDURE_DIRECTORY = {
  cardiac: [
    { cat: 'Coronary Revascularization', items: 'CABG (on-pump, off-pump, robotic/minimally invasive), IMA/radial/vein harvesting' },
    { cat: 'Valvular Heart Disease', items: 'SAVR, mitral/tricuspid/pulmonary repair & replacement, SAVR after TAVR explant, Heart Team TAVR' },
    { cat: 'Ascending Aorta & Root', items: 'Bentall composite root, David valve-sparing root, ascending/hemiarch/FET, Acute Type A dissection' },
    { cat: 'Arrhythmia Surgery', items: 'Cox-Maze surgical AFib ablation (standalone or concomitant), LAA obliteration/clipping' },
    { cat: 'Heart Failure & MCS', items: 'Heart & heart-lung transplantation, LVAD/BiVAD implantation, ECMO, IABP' },
    { cat: 'Congenital & Structural', items: 'ASD/VSD closure, PDA ligation, Tetralogy of Fallot, septal myectomy (HOCM), post-MI VSR repair' },
    { cat: 'Pericardial & Tumors', items: 'Pericardiectomy, pericardial window, cardiac tumor resection (atrial myxoma)' }
  ],
  vascular: [
    { cat: 'Cerebrovascular', items: 'Carotid endarterectomy (CEA), TCAR flow-reversal stenting, TF-CAS, carotid body tumor resection' },
    { cat: 'Aortic & Iliac Repair', items: 'EVAR, FEVAR/BEVAR, TEVAR (DTA, complicated TBAD, BTAI), open AAA/TAAA, aortic graft infection' },
    { cat: 'PAD & Limb Salvage', items: 'Aortofemoral/fem-pop/fem-tibial bypass, angioplasty, stenting, atherectomy, IVL, CLTI amputations' },
    { cat: 'Mesenteric & Renal', items: 'Open mesenteric bypass, ROMS, celiac/SMA/renal stenting, visceral aneurysm repair, MALS release' },
    { cat: 'Dialysis Access', items: 'Arteriovenous fistula (AVF), AV graft (AVG), bioengineered conduits, fistula salvage/thrombectomy' },
    { cat: 'Venous Disease', items: 'Endovenous ablation, phlebectomy, iliocaval stenting (May-Thurner), DVT thrombectomy, IVC filters' },
    { cat: 'TOS, Trauma & Exposure', items: 'First rib resection & scalenectomy (TOS), vascular trauma repair, anterior spine vascular exposure' }
  ]
};
