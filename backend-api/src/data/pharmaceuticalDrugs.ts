// Pharmaceutical Drug Database for Easy Data Entry
export interface PharmaceuticalDrug {
  productId: string;
  productName: string;
  activeIngredient: string;
  dosageForm: string;
  strength: string;
  manufacturerId: string;
  manufacturerName: string;
  manufacturingLicense: string;
  shelfLifeMonths: number; // Shelf life in months
  storageConditions: string;
  category: string;
}

export const PHARMACEUTICAL_DRUGS: PharmaceuticalDrug[] = [
  {
    productId: 'PARA-500',
    productName: 'Paracetamol 500mg Tablets',
    activeIngredient: 'Paracetamol',
    dosageForm: 'TABLET',
    strength: '500mg',
    manufacturerId: 'MFG-001',
    manufacturerName: 'PharmaCorp India Ltd.',
    manufacturingLicense: 'LIC-12345',
    shelfLifeMonths: 36,
    storageConditions: 'Store below 30°C',
    category: 'Analgesic',
  },
  {
    productId: 'IBU-400',
    productName: 'Ibuprofen 400mg Tablets',
    activeIngredient: 'Ibuprofen',
    dosageForm: 'TABLET',
    strength: '400mg',
    manufacturerId: 'MFG-001',
    manufacturerName: 'PharmaCorp India Ltd.',
    manufacturingLicense: 'LIC-12345',
    shelfLifeMonths: 36,
    storageConditions: 'Store below 30°C',
    category: 'NSAID',
  },
  {
    productId: 'AMOX-250',
    productName: 'Amoxicillin 250mg Capsules',
    activeIngredient: 'Amoxicillin',
    dosageForm: 'CAPSULE',
    strength: '250mg',
    manufacturerId: 'MFG-002',
    manufacturerName: 'MediPharm Industries',
    manufacturingLicense: 'LIC-23456',
    shelfLifeMonths: 24,
    storageConditions: 'Store in refrigerator (2-8°C)',
    category: 'Antibiotic',
  },
  {
    productId: 'CETIR-10',
    productName: 'Cetirizine 10mg Tablets',
    activeIngredient: 'Cetirizine Hydrochloride',
    dosageForm: 'TABLET',
    strength: '10mg',
    manufacturerId: 'MFG-003',
    manufacturerName: 'AllergyMed Pharmaceuticals',
    manufacturingLicense: 'LIC-34567',
    shelfLifeMonths: 36,
    storageConditions: 'Store below 30°C',
    category: 'Antihistamine',
  },
  {
    productId: 'OMEP-20',
    productName: 'Omeprazole 20mg Capsules',
    activeIngredient: 'Omeprazole',
    dosageForm: 'CAPSULE',
    strength: '20mg',
    manufacturerId: 'MFG-001',
    manufacturerName: 'PharmaCorp India Ltd.',
    manufacturingLicense: 'LIC-12345',
    shelfLifeMonths: 36,
    storageConditions: 'Store below 30°C',
    category: 'Proton Pump Inhibitor',
  },
  {
    productId: 'ATOR-10',
    productName: 'Atorvastatin 10mg Tablets',
    activeIngredient: 'Atorvastatin Calcium',
    dosageForm: 'TABLET',
    strength: '10mg',
    manufacturerId: 'MFG-004',
    manufacturerName: 'CardioPharm Ltd.',
    manufacturingLicense: 'LIC-45678',
    shelfLifeMonths: 36,
    storageConditions: 'Store below 30°C',
    category: 'Statin',
  },
  {
    productId: 'METFOR-500',
    productName: 'Metformin 500mg Tablets',
    activeIngredient: 'Metformin Hydrochloride',
    dosageForm: 'TABLET',
    strength: '500mg',
    manufacturerId: 'MFG-005',
    manufacturerName: 'DiabetoPharm Inc.',
    manufacturingLicense: 'LIC-56789',
    shelfLifeMonths: 36,
    storageConditions: 'Store below 30°C',
    category: 'Antidiabetic',
  },
  {
    productId: 'AMLOD-5',
    productName: 'Amlodipine 5mg Tablets',
    activeIngredient: 'Amlodipine Besylate',
    dosageForm: 'TABLET',
    strength: '5mg',
    manufacturerId: 'MFG-004',
    manufacturerName: 'CardioPharm Ltd.',
    manufacturingLicense: 'LIC-45678',
    shelfLifeMonths: 36,
    storageConditions: 'Store below 30°C',
    category: 'Calcium Channel Blocker',
  },
  {
    productId: 'LEVO-500',
    productName: 'Levofloxacin 500mg Tablets',
    activeIngredient: 'Levofloxacin',
    dosageForm: 'TABLET',
    strength: '500mg',
    manufacturerId: 'MFG-002',
    manufacturerName: 'MediPharm Industries',
    manufacturingLicense: 'LIC-23456',
    shelfLifeMonths: 24,
    storageConditions: 'Store below 30°C',
    category: 'Antibiotic',
  },
  {
    productId: 'PANTO-40',
    productName: 'Pantoprazole 40mg Tablets',
    activeIngredient: 'Pantoprazole Sodium',
    dosageForm: 'TABLET',
    strength: '40mg',
    manufacturerId: 'MFG-001',
    manufacturerName: 'PharmaCorp India Ltd.',
    manufacturingLicense: 'LIC-12345',
    shelfLifeMonths: 36,
    storageConditions: 'Store below 30°C',
    category: 'Proton Pump Inhibitor',
  },
  {
    productId: 'AZITH-500',
    productName: 'Azithromycin 500mg Tablets',
    activeIngredient: 'Azithromycin',
    dosageForm: 'TABLET',
    strength: '500mg',
    manufacturerId: 'MFG-002',
    manufacturerName: 'MediPharm Industries',
    manufacturingLicense: 'LIC-23456',
    shelfLifeMonths: 24,
    storageConditions: 'Store below 30°C',
    category: 'Antibiotic',
  },
  {
    productId: 'LOSAR-50',
    productName: 'Losartan 50mg Tablets',
    activeIngredient: 'Losartan Potassium',
    dosageForm: 'TABLET',
    strength: '50mg',
    manufacturerId: 'MFG-004',
    manufacturerName: 'CardioPharm Ltd.',
    manufacturingLicense: 'LIC-45678',
    shelfLifeMonths: 36,
    storageConditions: 'Store below 30°C',
    category: 'ARB',
  },
  {
    productId: 'SALB-100',
    productName: 'Salbutamol 100mcg Inhaler',
    activeIngredient: 'Salbutamol Sulphate',
    dosageForm: 'INHALER',
    strength: '100mcg',
    manufacturerId: 'MFG-006',
    manufacturerName: 'RespiraPharm Ltd.',
    manufacturingLicense: 'LIC-67890',
    shelfLifeMonths: 24,
    storageConditions: 'Store below 30°C',
    category: 'Bronchodilator',
  },
  {
    productId: 'CIPRO-500',
    productName: 'Ciprofloxacin 500mg Tablets',
    activeIngredient: 'Ciprofloxacin',
    dosageForm: 'TABLET',
    strength: '500mg',
    manufacturerId: 'MFG-002',
    manufacturerName: 'MediPharm Industries',
    manufacturingLicense: 'LIC-23456',
    shelfLifeMonths: 24,
    storageConditions: 'Store below 30°C',
    category: 'Antibiotic',
  },
  {
    productId: 'DOLO-650',
    productName: 'Dolo 650mg Tablets',
    activeIngredient: 'Paracetamol',
    dosageForm: 'TABLET',
    strength: '650mg',
    manufacturerId: 'MFG-001',
    manufacturerName: 'PharmaCorp India Ltd.',
    manufacturingLicense: 'LIC-12345',
    shelfLifeMonths: 36,
    storageConditions: 'Store below 30°C',
    category: 'Analgesic',
  },
];

export function getDrugByProductId(productId: string): PharmaceuticalDrug | undefined {
  return PHARMACEUTICAL_DRUGS.find(drug => drug.productId === productId);
}

export function getDrugsByCategory(category: string): PharmaceuticalDrug[] {
  return PHARMACEUTICAL_DRUGS.filter(drug => drug.category === category);
}

export function getAllCategories(): string[] {
  return [...new Set(PHARMACEUTICAL_DRUGS.map(drug => drug.category))];
}

