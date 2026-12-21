export type UnverifiedLead = {
  id: string;
  title: string;
  category: string;
  region: string;
  reason: string;
  sourceUrl: string;
  checkedAt: string;
  status: "unbestätigt";
};

export const unverifiedLeads: UnverifiedLead[] = [
  {
    id: "card-gellhorn-mailbox-south",
    title: "Sammelkarte: Gellhorn Ave Mailbox (Süd)",
    category: "Sammelkarte",
    region: "Port Gellhorn",
    reason: "GTA6 GPS kennzeichnet diesen Community-Hinweis ausdrücklich als „Needs confirmation“: Eine zweite Ingame-Bestätigung steht noch aus. Deshalb nicht in den bestätigten Fundort-Katalog übernommen.",
    sourceUrl: "https://gta6gps.com/contributors",
    checkedAt: "2026-12-21",
    status: "unbestätigt"
  },
  {
    id: "vehicle-pegassi-96-infernus-report",
    title: "Pegassi '96 Infernus – Spawn-Meldung",
    category: "Fahrzeug",
    region: "Vice City",
    reason: "GTA6 GPS führt die Meldung als „Needs confirmation“. Es fehlt eine zweite Ingame-Bestätigung; keine bestätigte Position in LEONIDA übernehmen.",
    sourceUrl: "https://gta6gps.com/contributors",
    checkedAt: "2026-12-21",
    status: "unbestätigt"
  }
];
