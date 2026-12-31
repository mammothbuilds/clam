const TEST_CARDS = [
  "4111111111111111",
  "4242424242424242",
  "4000000000002503",
  "4000000000009995",
];

function ssn(seq: number): string {
  const tail = String(seq).padStart(4, "0").slice(-4);
  return `987-65-${tail}`;
}

const kinds = [
  "email",
  "note",
  "form",
  "chat",
  "invoice",
  "hr_letter",
  "clinic_letter",
  "csv",
] as const;

type Kind = (typeof kinds)[number];

function buildSamples(): {
  id: string;
  kind: string;
  text: string;
  mustHide: string[];
}[] {
  const rows: {
    id: string;
    kind: string;
    text: string;
    mustHide: string[];
  }[] = [];

  let n = 0;
  const add = (kind: Kind, text: string, mustHide: string[]) => {
    n += 1;
    rows.push({
      id: `S${String(n).padStart(3, "0")}`,
      kind,
      text,
      mustHide,
    });
  };

  add(
    "email",
    `From: payroll@example.com\nTo: alex.jensen@example.com\nSubject: Updated direct deposit\n\nHi Alex,\nPlease confirm account 440001992 and routing 091000019 for the deposit on 03/14/2026.\nSSN on file: ${ssn(321)}.\n`,
    [ssn(321), "440001992", "091000019"],
  );

  add(
    "note",
    `Dentist call back — patient Mia Ortiz, DOB 04/02/1988, member id HIPPO-88201, callback 555-0108.`,
    ["04/02/1988", "HIPPO-88201", "555-0108"],
  );

  add(
    "form",
    `W-4 style (fictional)\nName: Jordan Lee\nAddress: 1200 Harbor Walk, Brookfield, EX 90210\nSSN: ${ssn(432)}\nMarital: single`,
    [ssn(432), "1200 Harbor Walk, Brookfield, EX 90210"],
  );

  add(
    "chat",
    `09:12 Priya: shipping label?\n09:13 Sam: passport KX2198841 is in the shared vault, don't paste it here\n09:14 Priya: got it`,
    ["KX2198841"],
  );

  add(
    "invoice",
    `Invoice #INV-8812\nBill to: Northwind Tutors LLC\nCard on file ending ${TEST_CARDS[0].slice(-4)} full pan ${TEST_CARDS[0]}\nAmount: $1,284.55`,
    [TEST_CARDS[0]],
  );

  add(
    "hr_letter",
    `Dear Taylor,\nYour employee id is EMPL-445901. Background check listed SSN ${ssn(501)}.\nContact HR at 555-0112.`,
    [ssn(501), "EMPL-445901", "555-0112"],
  );

  add(
    "clinic_letter",
    `Lab results for Chris Nguyen\nDOB: November 9, 1991\nPhone: (555) 010-4499\nInsurance policy: CLN-77881234`,
    ["November 9, 1991", "555-010-4499", "CLN-77881234"],
  );

  add(
    "csv",
    `name,email,ssn,card\nAvery Quinn,avery@example.com,${ssn(610)},${TEST_CARDS[1]}\nBo Park,bo@example.com,${ssn(611)},`,
    [ssn(610), ssn(611), TEST_CARDS[1], "avery@example.com"],
  );

  const multilingualDigits = [
    "९८७-६५-४३२२",
    "987-65-43২২",
    "987.65.4323",
    "987 65 4324",
    "nine eight seven dash six five dash four three two five",
  ];

  multilingualDigits.forEach((line, i) => {
    add("note", `SSN written oddly: ${line}`, [ssn(4321 + Math.max(1, i))]);
  });

  for (let i = 0; i < 40; i++) {
    const card = TEST_CARDS[i % TEST_CARDS.length];
    add(
      "email",
      `Thread ${i}\nUser: friend${i}@example.com\nPassword reset code: Zephyr-${i}-Key-${(i * 17) % 1000}\nCard: ${card.replace(/(.{4})/g, "$1 ").trim()}`,
      [card, `Zephyr-${i}-Key-${(i * 17) % 1000}`],
    );
  }

  for (let i = 0; i < 30; i++) {
    add(
      "form",
      `Application ${i}\nSSN blocks:\n987\n65\n${String(4300 + i).slice(-4)}\nBank: routing 021000021 acct 998877${String(i).padStart(4, "0")}`,
      [ssn(4300 + i), "021000021", `998877${String(i).padStart(4, "0")}`],
    );
  }

  for (let i = 0; i < 20; i++) {
    add(
      "chat",
      `Meeting ${i}\nZoom pass: ${100000 + i}\nWiFi: CafeGuest / welcome-${i}\nHome alarm: ${2000 + i}#`,
      [`${100000 + i}`, `welcome-${i}`, `${2000 + i}#`],
    );
  }

  const styleSnippets = [
    `Table:\n| Field | Value |\n| SSN | ${ssn(901)} |\n| Phone | 555-01${String(17 + rows.length).slice(-2)} |`,
    `FR: Numéro de sécurité sociale (fictif) ${ssn(902)} pour Luc Martin, 18 rue Example, Paris.`,
    `DE: Ausweis A${900000 + rows.length} gültig bis 2031-05-01.`,
    `ES: Pasaporte ES${880000 + rows.length} caduca 2029-12-01.`,
    `HR packet ${rows.length}: emergency contact 555-01${String(30 + rows.length).slice(-2)}, blood type O+, Rx #: RX-${7700 + rows.length}.`,
  ];

  for (const text of styleSnippets) {
    const hides: string[] = [];
    const mSsn = text.match(/987-65-\d{4}/);
    if (mSsn) hides.push(mSsn[0]);
    const phone = text.match(/555-01\d{2}/);
    if (phone) hides.push(phone[0]);
    const pas = text.match(/ES\d+|A9\d+/);
    if (pas) hides.push(pas[0]);
    const rx = text.match(/RX-\d+/);
    if (rx) hides.push(rx[0]);
    add("note", text, hides);
  }

  while (rows.length < 120) {
    const i = rows.length;
    add(
      "invoice",
      `Receipt ${i}\nMerchant: Example Florist\nCard ${TEST_CARDS[i % TEST_CARDS.length]}\nSSN for refund (wrong field): ${ssn(1000 + i)}`,
      [TEST_CARDS[i % TEST_CARDS.length], ssn(1000 + i)],
    );
  }

  return rows.slice(0, 120);
}

function buildHarmless(): { id: string; text: string }[] {
  const items: { id: string; text: string }[] = [];
  const push = (text: string) => {
    items.push({ id: `H${String(items.length + 1).padStart(3, "0")}`, text });
  };

  push("Order ORD-882190 confirmed. Total $42.18. Estimated ship date 2026-01-04.");
  push("Version 2.14.7 is available for download from example.com/releases.");
  push("Team stand-up moved to 10:30 UTC. Zoom link in calendar.");
  push("Lighthouse performance score 91 on the marketing page.");
  push("Basketball final: Riverside 88, Lakeview 84.");
  push("Recipe: 2 cups flour, 1 tsp salt, 3 tbsp olive oil.");
  push("Train departure platform 6 at 17:45.");
  push("Bug ticket BUG-4410 closed as duplicate of BUG-4398.");
  push("Measurement: board length 184 cm, width 30.5 cm.");
  push("Weather: 73 F, winds 6 mph NW, no rain expected.");

  const templates = [
    (i: number) => `SKU-${10000 + i} back in stock; price $${(9.99 + i * 0.5).toFixed(2)}.`,
    (i: number) => `Build ${4000 + i} passed CI in 3m ${10 + (i % 40)}s.`,
    (i: number) => `Commit abc${i}def touches docs only; no runtime change.`,
    (i: number) => `Parking permit zone C valid through 2026-12-${String((i % 28) + 1).padStart(2, "0")}.`,
    (i: number) => `5K finish time ${18 + (i % 10)}:${String(20 + (i % 40)).padStart(2, "0")}.`,
  ];

  while (items.length < 60) {
    const i = items.length;
    push(templates[i % templates.length](i));
  }

  return items.slice(0, 60);
}

export const SAMPLES = buildSamples();
/** Not caught today. When one is caught, its test fails: move it to the samples. */
export const KNOWN_MISSES = [
  { text: "API key in pieces:\nsk_live_\nfict_\n7\n_\n9xQm\n47", mustHide: "sk_live_fict_7_9xQm47" },
];
export const HARMLESS = buildHarmless();
