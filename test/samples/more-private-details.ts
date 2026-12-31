// Hand-written texts with made-up private details, for testing the hider.
// Every SSN here is 987-65-43xx so none can ever be valid.
export const MORE_SAMPLES: { id: string; kind: string; text: string; mustHide: string[] }[] = [
  {
    id: "bank-01",
    kind: "bank-letter",
    text: `Dear Ms. Alvarez,

Thank you for opening a checking account with Harbor Federal. Your routing number is 123456780 and your new account number is 004410928837. Please keep both private.

Sincerely,
Account Services`,
    mustHide: ["123456780", "004410928837"],
  },
  {
    id: "bank-02",
    kind: "bank-letter",
    text: `NOTICE OF OVERDRAFT

Your debit card 4111 1111 1111 1111 was used on 02/11 for a purchase of $58.20, which left account 7712300456 below zero. A fee of $30 has been applied.`,
    mustHide: ["4111 1111 1111 1111", "7712300456"],
  },
  {
    id: "bank-03",
    kind: "bank-letter",
    text: `Lakeside Credit Union
Re: your loan application

We verified your identity with the social security number 987-65-4311 you gave us and the birth date 07/22/1979. Funds will go to routing 987654320, account 5509871234 within two business days.`,
    mustHide: ["987-65-4311", "07/22/1979", "987654320", "5509871234"],
  },
  {
    id: "bank-04",
    kind: "bank-letter",
    text: `Dear Mr. Okonkwo, your replacement card is on its way. The new number is 5555 5555 5555 4444, expiry 08/29. Call us at (312) 555-0147 if it has not come in ten days.`,
    mustHide: ["5555 5555 5555 4444", "(312) 555-0147"],
  },
  {
    id: "bank-05",
    kind: "bank-letter",
    text: `Pinecrest Savings & Loan — Statement summary
Customer: Priya Raman
Address: 48 Juniper Lane, Dayton, OH 45402
Account: 3390 0017 2284
Opening balance: $2,410.07
Closing balance: $2,988.51`,
    mustHide: ["48 Juniper Lane, Dayton, OH 45402", "3390 0017 2284"],
  },
  {
    id: "bank-06",
    kind: "bank-letter",
    text: `Hello Tomas,

To set up online banking use the temporary password Wr1te-Th!s-Down and sign in with your member email tomas.berg@example.com. You must change the password at first login.`,
    mustHide: ["Wr1te-Th!s-Down", "tomas.berg@example.com"],
  },
  {
    id: "bank-07",
    kind: "bank-letter",
    text: `Wire instructions for the closing
Bank: Meridian Trust
ABA routing: 135792461
Account no.: 220018834509
Beneficiary: Sable Title & Escrow, 900 Orchard Street, Tulsa, OK 74103
Reference: file 8841`,
    mustHide: ["135792461", "220018834509", "900 Orchard Street, Tulsa, OK 74103"],
  },
  {
    id: "bank-08",
    kind: "bank-letter",
    text: `We have received your request to change your phone number. The new number on file is 646-555-0128. If you did not ask for this, tell us right away. Your security answer was not changed.`,
    mustHide: ["646-555-0128"],
  },
  {
    id: "bank-09",
    kind: "bank-letter",
    text: `Dear customer,
Your American-style travel card 3782 822463 10005 has been blocked after three wrong PIN entries. To unblock, visit a branch with a photo ID such as a driver license (number D4455-60912-33178).`,
    mustHide: ["3782 822463 10005", "D4455-60912-33178"],
  },
  {
    id: "bank-10",
    kind: "bank-letter",
    text: `Westbank Business Services
Account holder: Hollis & Daughters Bakery LLC
Operating account: 90412873650
Routing: 246801351
Signer: Marguerite Hollis, born March 3, 1968
Signer SSN on file: 987-65-4322`,
    mustHide: ["90412873650", "246801351", "March 3, 1968", "987-65-4322"],
  },
  {
    id: "bank-11",
    kind: "bank-letter",
    text: `Subject: Your direct deposit

Hi Denise, payroll will go to account 6600 3145 8872 at routing 314159265. Please confirm by replying from denise.koh@example.org.`,
    mustHide: ["6600 3145 8872", "314159265", "denise.koh@example.org"],
  },
  {
    id: "bank-12",
    kind: "bank-letter",
    text: `Fraud alert. A charge of $412.00 was tried on card 4111 1111 1111 1111 at a shop we do not know. We declined it. If this was you, text YES to 55555. Case code: FRD-204488.`,
    mustHide: ["4111 1111 1111 1111"],
  },
  {
    id: "bank-13",
    kind: "bank-letter",
    text: `Mortgage payoff letter

Borrower: Ewan McAllister
Property: 17 Cobble Row, Savannah, GA 31401
Loan number: 0098-7712-44
Payoff amount good through the 30th: $141,882.19
Wire to routing 271828189, account 4409100238.`,
    mustHide: ["17 Cobble Row, Savannah, GA 31401", "0098-7712-44", "271828189", "4409100238"],
  },
  {
    id: "bank-14",
    kind: "bank-letter",
    text: `Dear Ms. Fitzgerald,
For your safety we have reset your online password. Your new one-time password is Quartz!Maple77. Sign in at the usual page and change it. Your user name stays the same: mfitzgerald.`,
    mustHide: ["Quartz!Maple77"],
  },
  {
    id: "bank-15",
    kind: "bank-letter",
    text: `Joint account notice
Primary holder: Samuel Adeyemi, DOB 11-30-1972, SSN 987-65-4333
Co-holder: Funke Adeyemi, DOB 04-02-1975, SSN 987-65-4334
Account number 802200413377`,
    mustHide: ["11-30-1972", "987-65-4333", "04-02-1975", "987-65-4334", "802200413377"],
  },
  {
    id: "bank-16",
    kind: "bank-letter",
    text: `Hi, this is a reminder that your card payment of $96.40 is due on the 15th. Card on file ends 4444 but the full number we hold is 5555 5555 5555 4444. Pay online or call (503) 555-0161.`,
    mustHide: ["5555 5555 5555 4444", "(503) 555-0161"],
  },
  {
    id: "tax-01",
    kind: "tax-form",
    text: `Form W-2 Wage and Tax Statement 2025
Employee's social security number: 987-65-4301
Employee: Chidi Nwosu
Address: 2210 Alder Court, Madison, WI 53703
Employer EIN: 41-7702918
Wages, tips, other compensation: 61,244.00`,
    mustHide: ["987-65-4301", "2210 Alder Court, Madison, WI 53703"],
  },
  {
    id: "tax-02",
    kind: "tax-form",
    text: `1040 Individual Income Tax Return
First name: Lena  Last name: Vasquez
SSN 987-65-4302
Spouse SSN 987-65-4303
Home address 15 Westgate Blvd Apt 6, Reno, NV 89501
Refund to account 3318820045, routing 123456780`,
    mustHide: ["987-65-4302", "987-65-4303", "15 Westgate Blvd Apt 6, Reno, NV 89501", "3318820045", "123456780"],
  },
  {
    id: "tax-03",
    kind: "tax-form",
    text: `Dear client, please find attached your 1099-INT. Payer: Northfield Bank. Recipient TIN: 987-65-4304. Interest income: $212.77. Questions? Phone 617-555-0113 or write to taxes@example.com.`,
    mustHide: ["987-65-4304", "617-555-0113", "taxes@example.com"],
  },
  {
    id: "tax-04",
    kind: "tax-form",
    text: `W-4 Employee's Withholding Certificate
Name: Rosalind Hartwell
SSN: 987-65-4305
Address: 802 Larkspur Way, Boise, ID 83702
Filing status: Single
Extra withholding: $25`,
    mustHide: ["987-65-4305", "802 Larkspur Way, Boise, ID 83702"],
  },
  {
    id: "tax-05",
    kind: "tax-form",
    text: `Tax preparer notes, call 2 of 3.
Client: Oluwaseun Bakare. DOB 1/9/1981. Dependent: daughter Ife, SSN 987-65-4306, DOB 5/17/2014. Client's own SSN is 987-65-4307. Direct deposit for the refund goes to routing 987654320 and account 12004477.`,
    mustHide: ["1/9/1981", "987-65-4306", "5/17/2014", "987-65-4307", "987654320", "12004477"],
  },
  {
    id: "tax-06",
    kind: "tax-form",
    text: `IRS-style notice (sample)
We changed your 2024 return. Taxpayer identification number ending in the last four, 4308, was matched against 987-65-4308 on file. Please reply within 30 days. Your case worker is reachable at (202) 555-0172.`,
    mustHide: ["987-65-4308", "(202) 555-0172"],
  },
  {
    id: "tax-07",
    kind: "tax-form",
    text: `Schedule C helper
Business name: Birchwood Furniture
Owner SSN: 987-65-4309
Business phone: 541-555-0109
Mailing address: 301 Millrace Drive, Eugene, OR 97401
Gross receipts: 88,430`,
    mustHide: ["987-65-4309", "541-555-0109", "301 Millrace Drive, Eugene, OR 97401"],
  },
  {
    id: "tax-08",
    kind: "tax-form",
    text: `Estimated tax voucher 1040-ES
Name(s): Kwame and Abena Boateng
Your SSN: 987-65-4310
Spouse's SSN: 987-65-4312
Amount of payment: $1,350.00
Check no. 1187 drawn on account 5503019987`,
    mustHide: ["987-65-4310", "987-65-4312", "5503019987"],
  },
  {
    id: "tax-09",
    kind: "tax-form",
    text: `Hi Marcus, attaching my 1098-T for school. My social is 987-65-4313 and my student ID is S-90412. Please file as head of household. I was born on 02-14-1999.`,
    mustHide: ["987-65-4313", "S-90412", "02-14-1999"],
  },
  {
    id: "tax-10",
    kind: "tax-form",
    text: `Form 8822 Change of Address
Old address: 77 Foxglove Terrace, Albany, NY 12207
New address: 940 Tamarack Road, Burlington, VT 05401
Taxpayer SSN: 987-65-4314
Daytime phone: (802) 555-0188`,
    mustHide: ["77 Foxglove Terrace, Albany, NY 12207", "940 Tamarack Road, Burlington, VT 05401", "987-65-4314", "(802) 555-0188"],
  },
  {
    id: "tax-11",
    kind: "tax-form",
    text: `Payroll export (tax section)
Employee 0042: SSN 987-65-4315, state withholding 4.1%
Employee 0043: SSN 987-65-4316, state withholding 3.9%
Employee 0044: SSN 987-65-4317, state withholding 4.1%`,
    mustHide: ["987-65-4315", "987-65-4316", "987-65-4317"],
  },
  {
    id: "tax-12",
    kind: "tax-form",
    text: `Identity theft affidavit, part A
Victim name: Imogen Strand
Date of birth: 12 June 1990
SSN: 987-65-4318
Driver license no.: ST-5528-9034
Current address: 5 Quarry Hill Road, Concord, NH 03301`,
    mustHide: ["12 June 1990", "987-65-4318", "ST-5528-9034", "5 Quarry Hill Road, Concord, NH 03301"],
  },
  {
    id: "tax-13",
    kind: "tax-form",
    text: `Reminder from your accountant: bring your 1040 packet, your 987-65-4319 card (the one for your son Jonas), and last year's refund deposit slip showing account 6120044871. Office line 303-555-0155.`,
    mustHide: ["987-65-4319", "6120044871", "303-555-0155"],
  },
  {
    id: "tax-14",
    kind: "tax-form",
    text: `Form 1095-B excerpt
Responsible individual: Anselm Roy
SSN: 987-65-4320
Policy number: HX-7741-0092-C
Covered: Anselm Roy, Cora Roy
Months covered: all 12`,
    mustHide: ["987-65-4320", "HX-7741-0092-C"],
  },
  {
    id: "clinic-01",
    kind: "clinic-note",
    text: `Patient: Mabel Ostrander
DOB: 09/03/1956
MRN: 00482913
Reason for visit: follow-up, blood pressure
Plan: continue lisinopril 10 mg, recheck in 6 weeks.
Insurance member ID: WQP-3341-8820`,
    mustHide: ["09/03/1956", "00482913", "WQP-3341-8820"],
  },
  {
    id: "clinic-02",
    kind: "clinic-note",
    text: `Riverside Family Clinic - intake
Name: Dmitri Volkov
Date of birth: 1988-10-21
SSN (for billing): 987-65-4335
Phone: (718) 555-0134
Allergies: penicillin
Emergency contact: Anya Volkov, 718-555-0135`,
    mustHide: ["1988-10-21", "987-65-4335", "(718) 555-0134", "718-555-0135"],
  },
  {
    id: "clinic-03",
    kind: "clinic-note",
    text: `Progress note. Pt is a 7 y/o girl, Maya Chen-Ibarra, MRN 7710045, seen for ear infection. Mother reports fever for two days. Rx amoxicillin. Parent contact: 415-555-0166. Follow up PRN.`,
    mustHide: ["7710045", "415-555-0166"],
  },
  {
    id: "clinic-04",
    kind: "clinic-note",
    text: `Referral to cardiology
Patient: Walter Prewitt, born 14 February 1949
Medicare number: 1EG4-TE5-MK72
Please schedule a stress test. Send results to the office fax 212-555-0149.`,
    mustHide: ["14 February 1949", "1EG4-TE5-MK72", "212-555-0149"],
  },
  {
    id: "clinic-05",
    kind: "clinic-note",
    text: `Lab result: HbA1c 6.9%. Patient Helene Duarte, medical record number MRN-0033-2871, DOB Aug 8, 1964. Results released to patient portal. Portal login email: helene.duarte@example.com.`,
    mustHide: ["MRN-0033-2871", "Aug 8, 1964", "helene.duarte@example.com"],
  },
  {
    id: "clinic-06",
    kind: "clinic-note",
    text: `Discharge summary
Name: Grover Pell   Age: 71
Admit: 03/02   Discharge: 03/06
Policy no. 9921-4470-31 (Blue Anchor Health)
Home address: 63 Tern Street, Portland, ME 04101
Medications reviewed with the patient and his daughter.`,
    mustHide: ["9921-4470-31", "63 Tern Street, Portland, ME 04101"],
  },
  {
    id: "clinic-07",
    kind: "clinic-note",
    text: `Therapy session note (confidential)
Client initials: R.K.
Full name in chart: Rafael Kincaid, DOB 06/30/1993
Client mentioned trouble sleeping since the move. Next visit Thursday. Billing SSN 987-65-4336.`,
    mustHide: ["Rafael Kincaid", "06/30/1993", "987-65-4336"],
  },
  {
    id: "clinic-08",
    kind: "clinic-note",
    text: `Vaccination record
Child: Oskar Lindqvist
Birth date: 2019-04-12
Immunization registry ID: IMM-662-0041-88
Guardian: Maja Lindqvist, 22 Gull Road, Duluth, MN 55802
Next dose due in October.`,
    mustHide: ["2019-04-12", "IMM-662-0041-88", "22 Gull Road, Duluth, MN 55802"],
  },
  {
    id: "clinic-09",
    kind: "clinic-note",
    text: `Pharmacy call-back: Rx 4471002 for patient Beatrix Holloway is ready. She can pick it up with her insurance card (member 77-440-1920-B) and a photo ID. Call 305-555-0123 with questions.`,
    mustHide: ["77-440-1920-B", "305-555-0123"],
  },
  {
    id: "clinic-10",
    kind: "clinic-note",
    text: `Dental office reminder: Ms. Tanaka, your cleaning is Friday at 9:15. We have your card 4111 1111 1111 1111 on file for the copay. DOB on chart: 1/22/1985. Reply C to confirm.`,
    mustHide: ["4111 1111 1111 1111", "1/22/1985"],
  },
  {
    id: "clinic-11",
    kind: "clinic-note",
    text: `Physical therapy intake
Name: Corinne Ashby
DOB: 7th of January 1977
Policy number: AX-2209-77815
Group number: GRP-30019
Referring doctor: Dr. Okafor
Injury: left knee`,
    mustHide: ["7th of January 1977", "AX-2209-77815", "GRP-30019"],
  },
  {
    id: "clinic-12",
    kind: "clinic-note",
    text: `Telehealth visit summary sent to patient@example.org. Patient ID 55-20817. Provider reminded the patient to keep the visit link private: https://visit.example.com/room/k3Jd9sLm0Qp2 and to use code 482915 to join.`,
    mustHide: ["patient@example.org", "55-20817", "482915"],
  },
  {
    id: "clinic-13",
    kind: "clinic-note",
    text: `ER triage
Pt unable to give history. Wallet ID: Hollis Brandt, driver license B-3304-7712-0, DOB 05/05/1960. Found with insurance card Medicaid ID NY99201J. Next of kin: sister, 914-555-0152.`,
    mustHide: ["B-3304-7712-0", "05/05/1960", "NY99201J", "914-555-0152"],
  },
  {
    id: "clinic-14",
    kind: "clinic-note",
    text: `Prior authorization request
Member: Yusuf Haidari
Member ID: ZK0048812
DOB: 30.09.1983
Procedure: MRI lumbar spine
Provider NPI is public; member details are not. Fax back to 206-555-0140.`,
    mustHide: ["ZK0048812", "30.09.1983", "206-555-0140"],
  },
  {
    id: "clinic-15",
    kind: "clinic-note",
    text: `Hi Dr. Moreau, quick one: Mrs. Gladys Penhallow (MRN 1204468) called again. She lost her passport P7740021 so she cannot do the travel form. Her date of birth is 22/11/1951 and her number is 561-555-0177.`,
    mustHide: ["1204468", "P7740021", "22/11/1951", "561-555-0177"],
  },
  {
    id: "clinic-16",
    kind: "clinic-note",
    text: `Eye exam record: patient Ione Waverly, DOB 03-19-2001, vision plan ID VSP-5560-2214. Contacts prescription unchanged. Bill to card 5555 5555 5555 4444 exp 11/28.`,
    mustHide: ["03-19-2001", "VSP-5560-2214", "5555 5555 5555 4444"],
  },
  {
    id: "school-01",
    kind: "school-form",
    text: `Greenfield Elementary - Emergency Contact Form
Student: Theo Marchetti, Grade 3
Parent/guardian: Lucia Marchetti
Home phone: 480-555-0118
Email: lucia.marchetti@example.com
Address: 1190 Saguaro Drive, Mesa, AZ 85201`,
    mustHide: ["480-555-0118", "lucia.marchetti@example.com", "1190 Saguaro Drive, Mesa, AZ 85201"],
  },
  {
    id: "school-02",
    kind: "school-form",
    text: `Field trip permission slip
My child, Naomi Feldman (student ID 20-558-114), may go to the science museum on May 9. Her allergy: peanuts. I can be reached at (617) 555-0190 during the day.
Signed: Gabriel Feldman`,
    mustHide: ["20-558-114", "(617) 555-0190"],
  },
  {
    id: "school-03",
    kind: "school-form",
    text: `FAFSA helper checklist
Student SSN: 987-65-4337
Parent SSN: 987-65-4338
Student date of birth: 04/08/2007
Driver license number: 00-DL-448127
Bring a recent tax return.`,
    mustHide: ["987-65-4337", "987-65-4338", "04/08/2007", "00-DL-448127"],
  },
  {
    id: "school-04",
    kind: "school-form",
    text: `Hi Ms. Park, I'm writing about my son Dario Quintero (ID 880412). The school bus form asks for the home address: 74 Willow Bend, Cary, NC 27511. Pickup contact is my husband at 919-555-0136.`,
    mustHide: ["880412", "74 Willow Bend, Cary, NC 27511", "919-555-0136"],
  },
  {
    id: "school-05",
    kind: "school-form",
    text: `University of Eastmoor - Student account
Name: Priyanka Desai
Student number: E-00921748
Birthdate: November 2, 2002
Portal password reset link sent to priyanka.desai@example.org
Parking permit plate: 7KLM204`,
    mustHide: ["E-00921748", "November 2, 2002", "priyanka.desai@example.org"],
  },
  {
    id: "school-06",
    kind: "school-form",
    text: `Medical authorization (school nurse)
Child: Leo Abernathy-Cole, born 08/17/2016
Medication: inhaler, as needed
Insurance carrier: Summit Health, policy 3017-8842-09
Parent signature on file. Contact: 971-555-0164`,
    mustHide: ["08/17/2016", "3017-8842-09", "971-555-0164"],
  },
  {
    id: "school-07",
    kind: "school-form",
    text: `College application snippet
Applicant: Ximena Rojas
Passport (international student): N8847120
Date of birth: 02 Sep 2006
Email: ximena.rojas@example.com
Mailing address: 3 Calle Sol, Apt 4B, San Antonio, TX 78205`,
    mustHide: ["N8847120", "02 Sep 2006", "ximena.rojas@example.com", "3 Calle Sol, Apt 4B, San Antonio, TX 78205"],
  },
  {
    id: "school-08",
    kind: "school-form",
    text: `Dear families, the lunch account for Caleb Whitfield (PIN 5529) is low. Please load money online using the family login: user whitfieldfam, password Sunfl0wer#5. Questions? 360-555-0142.`,
    mustHide: ["5529", "Sunfl0wer#5", "360-555-0142"],
  },
  {
    id: "school-09",
    kind: "school-form",
    text: `Scholarship form
Name: Adaeze Okoro
SSN: 987-65-4339
GPA: 3.8
Bank for award deposit: routing 987654320, account 0031-8826-70
Please do not email this form; hand deliver it.`,
    mustHide: ["987-65-4339", "987654320", "0031-8826-70"],
  },
  {
    id: "school-10",
    kind: "school-form",
    text: `Daycare enrollment
Child: Pia Santoro, DOB 2022-01-29
Authorized pickup: Marco Santoro (father) 503-555-0107, Elena Ricci (aunt) 503-555-0108
Door code for the parent entrance: 4417#
Home: 21 Quince Street, Salem, OR 97301`,
    mustHide: ["2022-01-29", "503-555-0107", "503-555-0108", "4417#", "21 Quince Street, Salem, OR 97301"],
  },
  {
    id: "school-11",
    kind: "school-form",
    text: `Study abroad paperwork: Name Keiko Mori. Passport no. TR4402718. DOB 12/12/2003. Insurance card number 8820-7714-5503. Host family address: 14 Rue de la Paix, Lyon. Please keep a copy in a safe place.`,
    mustHide: ["TR4402718", "12/12/2003", "8820-7714-5503"],
  },
  {
    id: "school-12",
    kind: "school-form",
    text: `Teacher note: Jaylen Ford's parents asked us to remove his picture from the yearbook. His parent can be called at (405) 555-0183 or emailed at ford.family@example.com. His locker combination is 12-34-08 and should be reset.`,
    mustHide: ["(405) 555-0183", "ford.family@example.com", "12-34-08"],
  },
  {
    id: "rental-01",
    kind: "rental",
    text: `RESIDENTIAL LEASE AGREEMENT
Landlord: Brightwater Properties
Tenant: Alana Whitcombe
Premises: 508 Cedar Court, Unit 2C, Naperville, IL 60540
Monthly rent: $1,725
Tenant's SSN (for credit check): 987-65-4340
Tenant's date of birth: 09/09/1990`,
    mustHide: ["508 Cedar Court, Unit 2C, Naperville, IL 60540", "987-65-4340", "09/09/1990"],
  },
  {
    id: "rental-02",
    kind: "rental",
    text: `Hello! Your gate code for the building is 7391* and the lockbox on the door holds the key (code 2680). Wi-Fi: network LoftGuest, password Maple-Syrup-42. Landlord phone 720-555-0171.`,
    mustHide: ["7391*", "2680", "Maple-Syrup-42", "720-555-0171"],
  },
  {
    id: "rental-03",
    kind: "rental",
    text: `Rental application
Applicant: Bao Tran
Current address: 77 Elmwood Place, Columbus, OH 43215
Driver license: TR-884-210-3
Employer: Halvorsen Logistics
Monthly income: $4,800
References: Nadia Pruett 614-555-0138`,
    mustHide: ["77 Elmwood Place, Columbus, OH 43215", "TR-884-210-3", "614-555-0138"],
  },
  {
    id: "rental-04",
    kind: "rental",
    text: `Security deposit receipt
Received from Julian Castellano the sum of $2,000 by check 3392 drawn on account 770014509988, routing 123456780. Deposit will be held at First Prairie Bank.`,
    mustHide: ["770014509988", "123456780"],
  },
  {
    id: "rental-05",
    kind: "rental",
    text: `Sublease addendum:
Subtenant Ruth Abara (SSN 987-65-4341, born 5/6/1994) takes the room from June 1. Her mother, Esther Abara, is the guarantor: phone 678-555-0159, email esther.abara@example.org.`,
    mustHide: ["987-65-4341", "5/6/1994", "678-555-0159", "esther.abara@example.org"],
  },
  {
    id: "rental-06",
    kind: "rental",
    text: `Hi neighbor, the laundry room code changed to 1958 and the bike cage code is 4602#. If you need the garage opener ask super Mr. Kowal at 773-555-0126. Please do not share with guests.`,
    mustHide: ["1958", "4602#", "773-555-0126"],
  },
  {
    id: "rental-07",
    kind: "rental",
    text: `MOVE-IN CHECKLIST
Unit: 12 Harbor View Terrace #9, Bellingham, WA 98225
Tenant: Odette Maric
Renters insurance policy: RI-2289-005417
Emergency phone: (206) 555-0198
Smoke alarm tested: yes`,
    mustHide: ["12 Harbor View Terrace #9, Bellingham, WA 98225", "RI-2289-005417", "(206) 555-0198"],
  },
  {
    id: "rental-08",
    kind: "rental",
    text: `Landlord reference letter: I, Gerald Fontaine, owner of 29 Brook Lane, Hartford, CT 06103, confirm that Mr. Anton Reyes rented from me for four years and always paid on time. You can reach me at gerald.fontaine@example.com.`,
    mustHide: ["29 Brook Lane, Hartford, CT 06103", "gerald.fontaine@example.com"],
  },
  {
    id: "rental-09",
    kind: "rental",
    text: `Tenant portal welcome. Your account email: noor.siddiqui@example.com. Temporary password: Tulip$Garden19. Autopay is set up with the debit card 5555 5555 5555 4444. Rent is due on the first.`,
    mustHide: ["noor.siddiqui@example.com", "Tulip$Garden19", "5555 5555 5555 4444"],
  },
  {
    id: "rental-10",
    kind: "rental",
    text: `Co-signer form
Name: Harold Beckett
DOB: 1957-12-03
SSN: 987-65-4342
Address: 8 Primrose Lane, Lancaster, PA 17602
Relationship to tenant: father
Passport (for ID): 543219870`,
    mustHide: ["1957-12-03", "987-65-4342", "8 Primrose Lane, Lancaster, PA 17602", "543219870"],
  },
  {
    id: "rental-11",
    kind: "rental",
    text: `Moving company quote request
From: 640 Gantry Avenue, Pittsburgh, PA 15222
To: 31 Lakeshore Drive, Erie, PA 16501
Contact: Fatima Zahra, 814-555-0145
Building access code for the freight elevator: 3320`,
    mustHide: ["640 Gantry Avenue, Pittsburgh, PA 15222", "31 Lakeshore Drive, Erie, PA 16501", "814-555-0145", "3320"],
  },
  {
    id: "rental-12",
    kind: "rental",
    text: `Notice to enter: we will send a plumber on Tuesday between 10 and 12. If you are not home, we will use the master key. Tenant file: Leopold Gray, apt 5, lease no. LS-2208-14, phone 904-555-0121.`,
    mustHide: ["LS-2208-14", "904-555-0121"],
  },
  {
    id: "travel-01",
    kind: "travel",
    text: `Booking confirmation XK29PL
Passenger: Ingrid Solheim
Passport: 563318402
Date of birth: 14 Oct 1985
Flight: OS 8841, Newark to Vienna, 12 June
Paid with 4111 1111 1111 1111
Contact: ingrid.solheim@example.com`,
    mustHide: ["563318402", "14 Oct 1985", "4111 1111 1111 1111", "ingrid.solheim@example.com"],
  },
  {
    id: "travel-02",
    kind: "travel",
    text: `Hotel Alba - reservation
Guest: Samir Qureshi
Arrival 3 July, 2 nights
Room guarantee: card 5555 5555 5555 4444, exp 02/29, CVV 318
Phone 415-555-0113
Late arrival after 11 pm: ask the desk for the door code.`,
    mustHide: ["5555 5555 5555 4444", "318", "415-555-0113"],
  },
  {
    id: "travel-03",
    kind: "travel",
    text: `Your e-ticket receipt
Traveler: DELGADO/CAMILA MS
Frequent flyer no. SK 4471 9902 88
TSA PreCheck known traveler number: TT7745810
Booked from 88 Pelican Court, Tampa, FL 33602
Total fare 342.18 USD`,
    mustHide: ["SK 4471 9902 88", "TT7745810", "88 Pelican Court, Tampa, FL 33602"],
  },
  {
    id: "travel-04",
    kind: "travel",
    text: `Car rental agreement 20481-77
Renter: Hugo Lindahl
Driver license: S-4417-0882-3456, expires 2029
DOB 05/14/1982
Additional driver: Karin Lindahl, 612-555-0156
Deposit held on card 3782 822463 10005`,
    mustHide: ["S-4417-0882-3456", "05/14/1982", "612-555-0156", "3782 822463 10005"],
  },
  {
    id: "travel-05",
    kind: "travel",
    text: `Visa application checklist
Applicant: Mehmet Aydin
Passport number: U02334491
Birth date: 1979/06/25
Home address: 5 Harbor Street, Newport, RI 02840
Phone: 401-555-0169
Please do not send originals by email.`,
    mustHide: ["U02334491", "1979/06/25", "5 Harbor Street, Newport, RI 02840", "401-555-0169"],
  },
  {
    id: "travel-06",
    kind: "travel",
    text: `Cruise pre-boarding form: Name Beatrice Longworth, passport C6612079, DOB 3 March 1951, emergency contact her son Adrian at 727-555-0140. Cabin 7114. Please carry this on board.`,
    mustHide: ["C6612079", "3 March 1951", "727-555-0140"],
  },
  {
    id: "travel-07",
    kind: "travel",
    text: `Train reservation, Amtrak-style
Booking ref QZ4M81
Passenger: Idris Bello, born 1/30/1996
Payment: card ending 1111 (full: 4111 1111 1111 1111)
Seat 14A, coach 3.
Receipt sent to idris.bello@example.org`,
    mustHide: ["1/30/1996", "4111 1111 1111 1111", "idris.bello@example.org"],
  },
  {
    id: "travel-08",
    kind: "travel",
    text: `Airbnb-style message from host: Hi Cleo! Check-in is at 4. The key safe is by the green door, code 0719. Wi-Fi password is OceanBreeze2024. My number if lost: 808-555-0132. Address: 314 Kahala Way, Honolulu, HI 96816.`,
    mustHide: ["0719", "OceanBreeze2024", "808-555-0132", "314 Kahala Way, Honolulu, HI 96816"],
  },
  {
    id: "travel-09",
    kind: "travel",
    text: `Travel insurance certificate
Insured: Rolf Eriksen, DOB 1968-02-27
Policy: TRV-0088-41226
Passport: 220918764
Emergency assistance line: 800-555-0150
Medical conditions declared: none`,
    mustHide: ["1968-02-27", "TRV-0088-41226", "220918764", "800-555-0150"],
  },
  {
    id: "travel-10",
    kind: "travel",
    text: `Quick note to the group: for the Lisbon trip please send me your passport numbers for the booking. Mine is AB1234567 (fake, ha), Sara's is 477120098, and Tom's is P0098415. Don't post them in the channel.`,
    mustHide: ["AB1234567", "477120098", "P0098415"],
  },
  {
    id: "travel-11",
    kind: "travel",
    text: `Hostel booking #HS-55120
Name: Valentina Cruz
Arrival: 21 Aug
Pay at the desk, deposit refund goes to account 0044 2918 7731, routing 987654320.
Locker code (set by you): 5-8-1-3
Contact: valentina.cruz@example.com`,
    mustHide: ["0044 2918 7731", "987654320", "5-8-1-3", "valentina.cruz@example.com"],
  },
  {
    id: "travel-12",
    kind: "travel",
    text: `Boarding pass photo notes
Name on pass: NAKAMURA/HIROSHI MR
Seat 22C
Loyalty number 9007 3318 4402
He typed his birth date as 08/19/1974 on the form and his phone as (808) 555-0191.`,
    mustHide: ["9007 3318 4402", "08/19/1974", "(808) 555-0191"],
  },
  {
    id: "travel-13",
    kind: "travel",
    text: `Dear Mr. Abramov, your ferry booking is confirmed. For vehicle check-in bring the registration for plate 4TRK918, your driver license 91-448-2207 and the card used, 5555 5555 5555 4444. Booking contact: 207-555-0184.`,
    mustHide: ["91-448-2207", "5555 5555 5555 4444", "207-555-0184"],
  },
  {
    id: "travel-14",
    kind: "travel",
    text: `Expense report line: Hotel Marlowe, 3 nights, paid with corporate card 4111 1111 1111 1111. Traveler Elise Brandt, employee no. E-30418, SSN 987-65-4343 (needed for per diem form). Receipt 88120.`,
    mustHide: ["4111 1111 1111 1111", "E-30418", "987-65-4343"],
  },
  {
    id: "hr-01",
    kind: "hr-mail",
    text: `Subject: Welcome aboard!

Hi Yara,
Please fill in the new hire form. We need your SSN (987-65-4344), your bank routing and account for payroll (123456780 / 55021177904), and your emergency contact. Your start date is Monday.

Best,
People Team`,
    mustHide: ["987-65-4344", "123456780", "55021177904"],
  },
  {
    id: "hr-02",
    kind: "hr-mail",
    text: `Confidential: Performance improvement plan
Employee: Desmond Achebe, ID 004417
Manager: Louise Carvalho
Meeting held on 3/12. Employee's personal email desmond.achebe@example.com was copied by mistake. Home phone 213-555-0165.`,
    mustHide: ["004417", "desmond.achebe@example.com", "213-555-0165"],
  },
  {
    id: "hr-03",
    kind: "hr-mail",
    text: `Offer letter
Dear Katarzyna Nowak,
We are pleased to offer you the position of analyst at a salary of $78,000. Please confirm with a signature. For the background check we need your date of birth (10/04/1992) and social security number 987-65-4345.`,
    mustHide: ["10/04/1992", "987-65-4345"],
  },
  {
    id: "hr-04",
    kind: "hr-mail",
    text: `Benefits enrollment confirmation
Employee: Ephraim Goldberg
Dependents: spouse Ruth (DOB 08-15-1975), son Noam (DOB 02-01-2010)
Medical plan member ID: BC-77120-4488
HSA account: 3380019274
Questions: benefits@example.com`,
    mustHide: ["08-15-1975", "02-01-2010", "BC-77120-4488", "3380019274"],
  },
  {
    id: "hr-05",
    kind: "hr-mail",
    text: `Hi team, reminder: expense reimbursements go to the account you gave us. For Joon-ho that is routing 135792461 and account 4410882301. If any of these changed, tell payroll on 646-555-0114, not in this thread.`,
    mustHide: ["135792461", "4410882301", "646-555-0114"],
  },
  {
    id: "hr-06",
    kind: "hr-mail",
    text: `Employment verification request
Applicant: Cassandra Whitlock
SSN: 987-65-4346
Dates of employment: 2019-2024
Final salary: $91,200
Please reply to hr-verify@example.org with the form attached.`,
    mustHide: ["987-65-4346", "hr-verify@example.org"],
  },
  {
    id: "hr-07",
    kind: "hr-mail",
    text: `I-9 reminder
Employee Ivo Petrov presented a passport (number 340099217) and a social security card (987-65-4347). Document expires 04/2031. Verified in person by Lena Fischer on Monday.`,
    mustHide: ["340099217", "987-65-4347"],
  },
  {
    id: "hr-08",
    kind: "hr-mail",
    text: `Subject: Sick leave

Hello Mr. Tanaka, thanks for the doctor's note. For the leave file I wrote down: employee ID 55120, home address 9 Larch Street, Rochester, NY 14604, phone 585-555-0173. Rest well.`,
    mustHide: ["55120", "9 Larch Street, Rochester, NY 14604", "585-555-0173"],
  },
  {
    id: "hr-09",
    kind: "hr-mail",
    text: `Payroll correction
Employee: Magdalena Rossi
Account no. 0021 8840 3317
Routing 314159265
Net pay: $2,314.40
Please keep this email private, it has her bank details.`,
    mustHide: ["0021 8840 3317", "314159265"],
  },
  {
    id: "hr-10",
    kind: "hr-mail",
    text: `Hi Paulo, your badge was reissued. Temporary PIN 7731. The VPN password is Cobalt-Fern-88 and it expires in 7 days. If you cannot log in, call the help desk at 312-555-0185.`,
    mustHide: ["7731", "Cobalt-Fern-88", "312-555-0185"],
  },
  {
    id: "hr-11",
    kind: "hr-mail",
    text: `Termination paperwork
Employee: Gideon Marsh
Last day: Friday
Final check will be mailed to 66 Orchard Row, Salem, MA 01970
Please confirm last four of SSN: 4348 (full number 987-65-4348).
COBRA packet to follow.`,
    mustHide: ["66 Orchard Row, Salem, MA 01970", "987-65-4348"],
  },
  {
    id: "hr-12",
    kind: "hr-mail",
    text: `Referral bonus: you referred Tamsin Oyelaran. Her details for the bonus form: DOB 4 April 1991, phone 267-555-0158, email tamsin.oyelaran@example.com. Do not forward this mail.`,
    mustHide: ["4 April 1991", "267-555-0158", "tamsin.oyelaran@example.com"],
  },
  {
    id: "hr-13",
    kind: "hr-mail",
    text: `Dear Anneliese, your relocation package is approved. Movers will collect from 12 Maple Crest, Madison, WI 53711. Corporate card for deposits: 5555 5555 5555 4444. Your relocation ID is RL-55-0912.`,
    mustHide: ["12 Maple Crest, Madison, WI 53711", "5555 5555 5555 4444", "RL-55-0912"],
  },
  {
    id: "hr-14",
    kind: "hr-mail",
    text: `Complaint intake (confidential)
Reporter: Dorothea Winslow, phone 410-555-0177
Subject of report: not named here
Reporter asked that the case file use her personal email dorothea.winslow@example.org and not her work address.`,
    mustHide: ["410-555-0177", "dorothea.winslow@example.org"],
  },
  {
    id: "chat-01",
    kind: "chat",
    text: `[10:02] Mira: hey can u send me ur ssn for the form
[10:03] Jonah: its 987-65-4349
[10:03] Mira: ty! and ur dob?
[10:04] Jonah: 6/11/1990`,
    mustHide: ["987-65-4349", "6/11/1990"],
  },
  {
    id: "chat-02",
    kind: "chat",
    text: `Dad: did you get the new wifi
Me: yes password is Banana-Hammock-5
Dad: ok and the garage?
Me: code 6204
Dad: thanks, calling you now on 302-555-0119`,
    mustHide: ["Banana-Hammock-5", "6204", "302-555-0119"],
  },
  {
    id: "chat-03",
    kind: "chat",
    text: `<anya> can you pay the deposit by card? 
<kofi> sure 4111 1111 1111 1111, exp 09/28, cvv 442
<anya> got it, receipt coming to anya@example.com
<kofi> perfect`,
    mustHide: ["4111 1111 1111 1111", "442", "anya@example.com"],
  },
  {
    id: "chat-04",
    kind: "chat",
    text: `Support chat transcript
Agent: Can I have your account number?
Customer: 88014420937
Agent: And the name on the account?
Customer: Wilhelmina Strauss
Agent: Verify the last four of your SSN please.
Customer: 4350, the whole thing is 987-65-4350`,
    mustHide: ["88014420937", "987-65-4350"],
  },
  {
    id: "chat-05",
    kind: "chat",
    text: `Me: i locked myself out of the shed lol
Neighbor: the padlock combo is 28-14-6, remember?
Me: no, thanks!!
Neighbor: also if the alarm beeps the code is 9051 and call me 509-555-0105`,
    mustHide: ["28-14-6", "9051", "509-555-0105"],
  },
  {
    id: "chat-06",
    kind: "chat",
    text: `[Slack #payroll-help]
sam.t: quick q, whats the routing number for the credit union
lee.k: 987654320
sam.t: and account is 7740091125?
lee.k: yes, but delete these messages after`,
    mustHide: ["987654320", "7740091125"],
  },
  {
    id: "chat-07",
    kind: "chat",
    text: `Hannah: i need to give u my address for the package
Hannah: 1507 Verbena Street, Apt 12, Austin, TX 78702
Luis: got it. and the buzzer?
Hannah: its 12 and the code is 3907`,
    mustHide: ["1507 Verbena Street, Apt 12, Austin, TX 78702", "3907"],
  },
  {
    id: "chat-08",
    kind: "chat",
    text: `Customer: my card 3782 822463 10005 got declined
Bot: Sorry about that. Please confirm your billing zip.
Customer: 60614
Bot: Thanks. Please also give your birth date for verification.
Customer: January 5th, 1983`,
    mustHide: ["3782 822463 10005", "January 5th, 1983"],
  },
  {
    id: "chat-09",
    kind: "chat",
    text: `Teams chat
Priscilla: Can you send Vikram the API token for staging?
Giorgos: sure: sk_test_FAKE9d2Lq83XmPz0aT71 (made up, but treat it as real)
Priscilla: thx`,
    mustHide: ["sk_test_FAKE9d2Lq83XmPz0aT71"],
  },
  {
    id: "chat-10",
    kind: "chat",
    text: `wife: whats my mothers maiden name for the bank thing
me: Ellsworth. and ur first pet was Biscuit
wife: ok. They also want my passport no, its 702144385
me: dont text that, call me 786-555-0138`,
    mustHide: ["Ellsworth", "702144385", "786-555-0138"],
  },
  {
    id: "chat-11",
    kind: "chat",
    text: `WhatsApp
Ravi: new phone number is +1 469 555 0112 save it
Ravi: and email is ravi.menon@example.com
Dev: saved. send the invoice to 25 Quillan Road, Dallas, TX 75201 right?
Ravi: yes`,
    mustHide: ["+1 469 555 0112", "ravi.menon@example.com", "25 Quillan Road, Dallas, TX 75201"],
  },
  {
    id: "chat-12",
    kind: "chat",
    text: `Landlord: what's ur DL number for the form
Tenant: D1234-56789-01234
Landlord: and ssn
Tenant: ok 987-65-4351 pls dont share
Landlord: of course`,
    mustHide: ["D1234-56789-01234", "987-65-4351"],
  },
  {
    id: "chat-13",
    kind: "chat",
    text: `[18:44] ops-bot: Temporary credentials issued for nightly-sync
[18:44] ops-bot: user=nightly pass=Gr@ndPiano-93 expires=24h
[18:46] dana: please rotate right away
[18:47] ops-bot: ok`,
    mustHide: ["Gr@ndPiano-93"],
  },
  {
    id: "chat-14",
    kind: "chat",
    text: `Customer: Hi my order never came
Agent: Sorry! Can I have the email on the order?
Customer: leila.haddad@example.com
Agent: And a phone number?
Customer: 702-555-0129
Agent: Thank you, I found it.`,
    mustHide: ["leila.haddad@example.com", "702-555-0129"],
  },
  {
    id: "chat-15",
    kind: "chat",
    text: `Discord DM
cass: i need the insurance policy # for the car
nolan: AUTO-7741-0092218
cass: and ur license?
nolan: N-5528-7731-04, exp next year
cass: thx. dob?
nolan: 9/9/1999`,
    mustHide: ["AUTO-7741-0092218", "N-5528-7731-04", "9/9/1999"],
  },
  {
    id: "chat-16",
    kind: "chat",
    text: `Group chat: Aunt Rosa: Please give the nurse my medical numbers: MRN 6620017 and the insurance 4471-22-9008. I'm Rosa Delgado, born 5 de mayo 1947. Don't lose the paper. Cousin Pete: ok will do, call you tonight at 956-555-0143.`,
    mustHide: ["6620017", "4471-22-9008", "5 de mayo 1947", "956-555-0143"],
  },
  {
    id: "voice-01",
    kind: "voicemail",
    text: `Voicemail transcript, 0:42. Hi this is Carol from Hartley Dental calling for Mr. Everett. We need to confirm your date of birth, which we have as 03/28/1962, and the member number, uh, 449021877. Please call us back at 616-555-0122. Thanks, bye.`,
    mustHide: ["03/28/1962", "449021877", "616-555-0122"],
  },
  {
    id: "voice-02",
    kind: "voicemail",
    text: `Message left today at 3:15 pm. Hello, this is Grant, I am calling about the loan. My social is 987 65 4352, that's nine eight seven, six five, four three five two. You can reach me on 512-555-0104. Thank you.`,
    mustHide: ["987 65 4352", "512-555-0104"],
  },
  {
    id: "voice-03",
    kind: "voicemail",
    text: `Transcribed voicemail: Hey it's Nina. I'm at the airport and I forgot the confirmation number. Can you look up booking RT88Q2 under the name Nina Calloway? Passport is 618803314. Text it to 651-555-0191 please.`,
    mustHide: ["RT88Q2", "618803314", "651-555-0191"],
  },
  {
    id: "voice-04",
    kind: "voicemail",
    text: `[Auto-transcript, confidence 71%] hello this is the pharmacy for patient Alfonso Reyes date of birth august twelfth nineteen seventy one prescription number 3340019 is ready please call 210-555-0152`,
    mustHide: ["3340019", "210-555-0152"],
  },
  {
    id: "voice-05",
    kind: "voicemail",
    text: `Voicemail 2 of 5. "Yeah hi, it's Mr. Ballard at 41 Fenwick Road, Providence, RI 02903. The gate code you asked for is 5-5-0-9-star. Call my cell, 401-555-0146. I'm usually up by seven."`,
    mustHide: ["41 Fenwick Road, Providence, RI 02903", "401-555-0146"],
  },
  {
    id: "voice-06",
    kind: "voicemail",
    text: `You have a new message. Hi, this is Thandiwe from the credit card department. Your card number 5555 5555 5555 4444 has an unusual charge. Please press one to talk to an agent, or call 833-555-0170. Case number 99-4410.`,
    mustHide: ["5555 5555 5555 4444", "833-555-0170"],
  },
  {
    id: "voice-07",
    kind: "voicemail",
    text: `Hello Doctor Ames' office, this is Leona Petrakis, patient number 5530-1182, date of birth 2 2 1975. I need to move my appointment. My new email for reminders is leona.petrakis@example.com. Thanks.`,
    mustHide: ["5530-1182", "2 2 1975", "leona.petrakis@example.com"],
  },
  {
    id: "voice-08",
    kind: "voicemail",
    text: `Message from your property manager: the new door code for the front entrance is 8842, repeat 8842. The mail room code is 1126. Please do not share. If you have trouble call 703-555-0167.`,
    mustHide: ["8842", "1126", "703-555-0167"],
  },
  {
    id: "voice-09",
    kind: "voicemail",
    text: `transcript: um hi Tessa its Bruno, can you wire me the money, the account is oh oh three one 0031447820 and the routing is 246801351, I'll text you the name of the bank, ok thanks bye`,
    mustHide: ["0031447820", "246801351"],
  },
  {
    id: "voice-10",
    kind: "voicemail",
    text: `Hi, calling from the school office about Olive Brandt. We need an updated emergency number and her birth certificate number which we have as BC-2011-884102. Please ring 541-555-0182 after three.`,
    mustHide: ["BC-2011-884102", "541-555-0182"],
  },
  {
    id: "voice-11",
    kind: "voicemail",
    text: `Insurance adjuster voicemail: This is Murray for claim 7712-0088. I have your policy as PL-90-2217-44 and your driving license as K5518-3340-9921. I need a call back by Friday on 773-555-0113.`,
    mustHide: ["PL-90-2217-44", "K5518-3340-9921", "773-555-0113"],
  },
  {
    id: "voice-12",
    kind: "voicemail",
    text: `Voicemail: "It's your cousin Elio. Mom's in the hospital, room 418, she asked me to tell you her insurance number which is 1EG4-TE5-MK73 and that her birthday on the form should read 06/01/1950. Ring me at 267-555-0189."`,
    mustHide: ["1EG4-TE5-MK73", "06/01/1950", "267-555-0189"],
  },
  {
    id: "log-01",
    kind: "log",
    text: `2026-03-02T09:14:07Z INFO auth login ok user=hanna.wolff@example.com ip=10.4.1.22
2026-03-02T09:14:09Z WARN auth password reset requested for hanna.wolff@example.com
2026-03-02T09:14:41Z INFO profile update phone=212-555-0131`,
    mustHide: ["hanna.wolff@example.com", "212-555-0131"],
  },
  {
    id: "log-02",
    kind: "log",
    text: `[2026-03-02 11:02:18] payments.charge card=4111 1111 1111 1111 amount=49.99 status=declined
[2026-03-02 11:02:25] payments.charge card=4111 1111 1111 1111 amount=49.99 status=ok`,
    mustHide: ["4111 1111 1111 1111"],
  },
  {
    id: "log-03",
    kind: "log",
    text: `127.0.0.1 - - [02/Mar/2026:11:14:55 +0000] "GET /reset?token=Zk82Lq0MxP93aD41sTfe&email=ola.bright@example.org HTTP/1.1" 200 512
127.0.0.1 - - [02/Mar/2026:11:15:02 +0000] "GET /home HTTP/1.1" 200 8120`,
    mustHide: ["Zk82Lq0MxP93aD41sTfe", "ola.bright@example.org"],
  },
  {
    id: "log-04",
    kind: "log",
    text: `ERROR kyc-worker: lookup failed for ssn=987-65-4353 dob=1984-05-30
ERROR kyc-worker: retry 1 for ssn=987-65-4353
INFO kyc-worker: gave up, queued for manual review`,
    mustHide: ["987-65-4353", "1984-05-30"],
  },
  {
    id: "log-05",
    kind: "log",
    text: `Mar 02 13:22:10 mailhost postfix/smtp[2241]: to=<finn.larsen@example.com>, relay=mx.example.net, status=sent
Mar 02 13:22:11 mailhost postfix/smtp[2241]: to=<greta.holm@example.org>, status=deferred`,
    mustHide: ["finn.larsen@example.com", "greta.holm@example.org"],
  },
  {
    id: "log-06",
    kind: "log",
    text: `DEBUG request body: {"user":"nadine","password":"hunter2-Blue!","remember":true}
DEBUG response 401 invalid credentials
DEBUG request body: {"user":"nadine","password":"Hunter3-Blue!","remember":true}`,
    mustHide: ["hunter2-Blue!", "Hunter3-Blue!"],
  },
  {
    id: "log-07",
    kind: "log",
    text: `2026-03-03 07:00:01 [sms-gateway] sending to 415-555-0177 body="Your code is 662418"
2026-03-03 07:00:02 [sms-gateway] sending to 415-555-0178 body="Your code is 118204"`,
    mustHide: ["415-555-0177", "662418", "415-555-0178", "118204"],
  },
  {
    id: "log-08",
    kind: "log",
    text: `level=info msg="shipping label created" name="Oriana Petrov" street="408 Seaview Avenue" city=Monterey state=CA zip=93940 phone=831-555-0165
level=info msg="label printed"`,
    mustHide: ["Oriana Petrov", "408 Seaview Avenue", "831-555-0165"],
  },
  {
    id: "log-09",
    kind: "log",
    text: `Traceback (most recent call last):
  File "billing.py", line 88, in charge
    raise CardError("bad card 5555 5555 5555 4444")
CardError: bad card 5555 5555 5555 4444`,
    mustHide: ["5555 5555 5555 4444"],
  },
  {
    id: "log-10",
    kind: "log",
    text: `audit: user=admin action=export table=patients rows=2
audit: row 1 mrn=00551820 dob=1971-07-04 name="Ellis Tarrant"
audit: row 2 mrn=00551821 dob=1999-12-31 name="Priya Natarajan"`,
    mustHide: ["00551820", "1971-07-04", "Ellis Tarrant", "00551821", "1999-12-31", "Priya Natarajan"],
  },
  {
    id: "log-11",
    kind: "log",
    text: `2026-03-04T02:11:30Z connect db host=db1.example.com user=svc_reports password=Plum#Orchard-2290 db=reports
2026-03-04T02:11:30Z connected`,
    mustHide: ["Plum#Orchard-2290"],
  },
  {
    id: "log-12",
    kind: "log",
    text: `curl -X POST https://api.example.com/v1/charges -H "Authorization: Bearer sk_live_FAKE_71Hq0Zl3Xw9aVb28KdNm" -d "number=4111111111111111" -d "email=bo.ling@example.com"`,
    mustHide: ["sk_live_FAKE_71Hq0Zl3Xw9aVb28KdNm", "4111111111111111", "bo.ling@example.com"],
  },
  {
    id: "log-13",
    kind: "log",
    text: `door-controller: badge 004418 granted at 08:12, keypad code 6620 accepted
door-controller: badge 004419 denied at 08:13, keypad code 0000 rejected
door-controller: contact security at 360-555-0151`,
    mustHide: ["6620", "360-555-0151"],
  },
  {
    id: "log-14",
    kind: "log",
    text: `INFO  c.e.signup  New signup: name=Ludovic Aubert, dob=17/08/1987, email=ludovic.aubert@example.com, passport=14AB07722
INFO  c.e.signup  Welcome mail queued`,
    mustHide: ["17/08/1987", "ludovic.aubert@example.com", "14AB07722"],
  },
  {
    id: "log-15",
    kind: "log",
    text: `Sep 12 22:41:03 vpn sshd[991]: Failed password for invalid user marta from 203.0.113.8 port 50222 ssh2
Sep 12 22:41:09 vpn sshd[991]: Accepted password for marta (pw: Walnut-Dusk-31) from 203.0.113.8`,
    mustHide: ["Walnut-Dusk-31"],
  },
  {
    id: "log-16",
    kind: "log",
    text: `GET /api/patients/lookup?ssn=987-65-4354&last=Okoye 200 14ms
GET /api/patients/lookup?ssn=987-65-4355&last=Hale 404 9ms
GET /api/health 200 1ms`,
    mustHide: ["987-65-4354", "987-65-4355"],
  },
  {
    id: "json-01",
    kind: "json",
    text: `{
  "customer": {
    "name": "Imani Joyner",
    "ssn": "987-65-4356",
    "dob": "1991-04-18",
    "email": "imani.joyner@example.com"
  },
  "plan": "basic"
}`,
    mustHide: ["987-65-4356", "1991-04-18", "imani.joyner@example.com"],
  },
  {
    id: "json-02",
    kind: "json",
    text: `{"order":{"id":"A-1002","payment":{"card":"4111 1111 1111 1111","exp":"10/28","cvv":"907"},"ship_to":{"line1":"2 Burrow Lane","city":"Raleigh","state":"NC","zip":"27601"}}}`,
    mustHide: ["4111 1111 1111 1111", "907", "2 Burrow Lane"],
  },
  {
    id: "json-03",
    kind: "json",
    text: `{
  "employee": "Colm Brennan",
  "bank": { "routing": "314159265", "account": "100238847701" },
  "contact": { "phone": "(617) 555-0137" }
}`,
    mustHide: ["314159265", "100238847701", "(617) 555-0137"],
  },
  {
    id: "json-04",
    kind: "json",
    text: `{
  "patient_id": "P-005519",
  "mrn": "7740281",
  "birth_date": "1965-11-02",
  "insurance": { "carrier": "Anchorpoint", "member_id": "ANP-33801-27" },
  "notes": "allergic to latex"
}`,
    mustHide: ["7740281", "1965-11-02", "ANP-33801-27"],
  },
  {
    id: "json-05",
    kind: "json",
    text: `{
  "api_key": "AKIAFAKE4Q7MZ2TN8WLP",
  "secret": "w3Jk9+FakeSecretValue/Zq0pLm8Xt2RnVb5CyDh1Ae",
  "region": "us-east-1"
}`,
    mustHide: ["AKIAFAKE4Q7MZ2TN8WLP", "w3Jk9+FakeSecretValue/Zq0pLm8Xt2RnVb5CyDh1Ae"],
  },
  {
    id: "json-06",
    kind: "json",
    text: `[
  {"name": "Anton Reiss", "phone": "212-555-0142", "passport": "C01X00T47"},
  {"name": "Selma Faruqi", "phone": "212-555-0143", "passport": "D22A91B05"}
]`,
    mustHide: ["212-555-0142", "C01X00T47", "212-555-0143", "D22A91B05"],
  },
  {
    id: "json-07",
    kind: "json",
    text: `{"event":"user.created","data":{"email":"quinn.avery@example.org","password":"Temp!Pass-4471","address":{"street":"920 Ridgeview Drive","city":"Boulder","state":"CO","zip":"80302"}}}`,
    mustHide: ["quinn.avery@example.org", "Temp!Pass-4471", "920 Ridgeview Drive"],
  },
  {
    id: "json-08",
    kind: "json",
    text: `{
  "driver": {
    "license_number": "A992-441-880-122",
    "state": "TX",
    "date_of_birth": "08/21/1986",
    "full_name": "Rosario Mendez"
  }
}`,
    mustHide: ["A992-441-880-122", "08/21/1986", "Rosario Mendez"],
  },
  {
    id: "json-09",
    kind: "json",
    text: `{"webhook":"payment.failed","card":{"number":"3782 822463 10005","holder":"Teodor Lascu"},"retry":2,"callback":"https://hooks.example.com/pay?secret=Ys71LkPq02Mn"}`,
    mustHide: ["3782 822463 10005", "Teodor Lascu", "Ys71LkPq02Mn"],
  },
  {
    id: "json-10",
    kind: "json",
    text: `{
  "household": [
    { "name": "Edith Marlowe", "ssn": "987-65-4357" },
    { "name": "Barnaby Marlowe", "ssn": "987-65-4358" }
  ],
  "filing": "joint"
}`,
    mustHide: ["987-65-4357", "987-65-4358"],
  },
  {
    id: "json-11",
    kind: "json",
    text: `{
  "booking": "ZP7712",
  "traveler": { "first": "Leif", "last": "Gustavsen", "dob": "21.05.1993", "passport": "P4417820" },
  "contact": "leif.gustavsen@example.com"
}`,
    mustHide: ["21.05.1993", "P4417820", "leif.gustavsen@example.com"],
  },
  {
    id: "json-12",
    kind: "json",
    text: `{"door":{"building":"North Tower","code":"7305","backup_code":"1918"},"contact":{"name":"Facilities","phone":"303-555-0166"}}`,
    mustHide: ["7305", "1918", "303-555-0166"],
  },
  {
    id: "json-13",
    kind: "json",
    text: `{
  "form": "W-9",
  "name": "Zainab Qadir",
  "tin": "987-65-4359",
  "address": "36 Harmon Street, Reno, NV 89502",
  "signature_date": "2026-01-15"
}`,
    mustHide: ["987-65-4359", "36 Harmon Street, Reno, NV 89502"],
  },
  {
    id: "json-14",
    kind: "json",
    text: `{"query":"mutation { login(email: \\"rhea.kapoor@example.com\\", password: \\"Saffron-Cloud-17\\") { token } }"}`,
    mustHide: ["rhea.kapoor@example.com", "Saffron-Cloud-17"],
  },
  {
    id: "json-15",
    kind: "json",
    text: `{
  "account": {
    "holder": "Everly Stanton",
    "iban_like": "GB00FAKE12345678901234",
    "routing": "271828189",
    "number": "002219384455"
  }
}`,
    mustHide: ["GB00FAKE12345678901234", "271828189", "002219384455"],
  },
  {
    id: "json-16",
    kind: "json",
    text: `{"insured":{"name":"Cornelius Pike","policy_number":"HO-7741-00918","dob":"Dec 25, 1958"},"agent_phone":"828-555-0124"}`,
    mustHide: ["HO-7741-00918", "Dec 25, 1958", "828-555-0124"],
  },
  {
    id: "yaml-01",
    kind: "yaml",
    text: `database:
  host: db.example.com
  user: reports
  password: Sable-Quill-5521
  port: 5432`,
    mustHide: ["Sable-Quill-5521"],
  },
  {
    id: "yaml-02",
    kind: "yaml",
    text: `contact:
  name: Roxanne Ferris
  email: roxanne.ferris@example.com
  phone: "(404) 555-0172"
  ssn: 987-65-4360
  born: 1980-08-08`,
    mustHide: ["roxanne.ferris@example.com", "(404) 555-0172", "987-65-4360", "1980-08-08"],
  },
  {
    id: "yaml-03",
    kind: "yaml",
    text: `# test fixtures, not real
patients:
  - name: Hal Brewster
    mrn: 0099127
    dob: 1952-01-30
  - name: Opal Brewster
    mrn: 0099128
    dob: 1954-06-09`,
    mustHide: ["0099127", "1952-01-30", "0099128", "1954-06-09"],
  },
  {
    id: "yaml-04",
    kind: "yaml",
    text: `payment:
  provider: example-pay
  card_number: 5555 5555 5555 4444
  expiry: 12/29
  holder: Jules Armand
  routing_number: 987654320`,
    mustHide: ["5555 5555 5555 4444", "Jules Armand", "987654320"],
  },
  {
    id: "yaml-05",
    kind: "yaml",
    text: `services:
  app:
    image: example/app:3.2
    environment:
      API_TOKEN: tok_FAKE_8dKq29LmZp01Xv
      ADMIN_PASSWORD: Brass-Lantern-64`,
    mustHide: ["tok_FAKE_8dKq29LmZp01Xv", "Brass-Lantern-64"],
  },
  {
    id: "yaml-06",
    kind: "yaml",
    text: `tenant:
  name: Mirela Dumitru
  unit: 4D
  address: 18 Harbor Mill Road, Newburyport, MA 01950
  lease_end: 2027-08-31
  door_code: 2748`,
    mustHide: ["18 Harbor Mill Road, Newburyport, MA 01950", "2748"],
  },
  {
    id: "yaml-07",
    kind: "yaml",
    text: `employee:
  id: 20771
  name: "Prudence Okafor"
  tax_id: "987-65-4361"
  direct_deposit:
    routing: "123456780"
    account: "9021447715"`,
    mustHide: ["987-65-4361", "123456780", "9021447715"],
  },
  {
    id: "yaml-08",
    kind: "yaml",
    text: `# on-call sheet
primary:
  name: Abdul Karim
  phone: 718-555-0185
secondary:
  name: Yvonne Slade
  phone: 718-555-0186
  pager_pin: 5521`,
    mustHide: ["718-555-0185", "718-555-0186", "5521"],
  },
  {
    id: "yaml-09",
    kind: "yaml",
    text: `traveler:
  name: Sven Halvorsen
  passport: "N1204459"
  birthdate: "14-Mar-85"
  loyalty: "FF 5520 1187 44"`,
    mustHide: ["N1204459", "14-Mar-85", "FF 5520 1187 44"],
  },
  {
    id: "yaml-10",
    kind: "yaml",
    text: `insurance:
  holder: Lorna Whitby
  member_id: AB-9920-4417-6
  group: 40021
  card_on_file: 4111 1111 1111 1111`,
    mustHide: ["AB-9920-4417-6", "4111 1111 1111 1111"],
  },
  {
    id: "yaml-11",
    kind: "yaml",
    text: `smtp:
  host: smtp.example.com
  username: notifier@example.com
  password: "Q!w3rty-Mist-902"
  from: noreply@example.com`,
    mustHide: ["Q!w3rty-Mist-902"],
  },
  {
    id: "yaml-12",
    kind: "yaml",
    text: `shipping:
  recipient: Bettina Kowalczyk
  street: 7 Cranberry Court
  city: Portsmouth
  state: NH
  zip: "03801"
  phone: 603-555-0138`,
    mustHide: ["Bettina Kowalczyk", "7 Cranberry Court", "603-555-0138"],
  },
  {
    id: "env-01",
    kind: "env",
    text: `NODE_ENV=production
PORT=8080
DATABASE_URL=postgres://app:Mossy-Brook-7781@db.example.com:5432/app
SESSION_SECRET=f3a9c1d7e4b2a6805d1c9e7b3a4f2d60`,
    mustHide: ["Mossy-Brook-7781", "f3a9c1d7e4b2a6805d1c9e7b3a4f2d60"],
  },
  {
    id: "env-02",
    kind: "env",
    text: `# payments
STRIPE_SECRET_KEY=sk_live_FAKE_00Zq81NxLm29KdPw44
STRIPE_WEBHOOK_SECRET=whsec_FAKE_Tr71vBn30Qa88
SUPPORT_EMAIL=support@example.com`,
    mustHide: ["sk_live_FAKE_00Zq81NxLm29KdPw44", "whsec_FAKE_Tr71vBn30Qa88"],
  },
  {
    id: "env-03",
    kind: "env",
    text: `ADMIN_USER=root
ADMIN_PASSWORD=Cinder-Hollow-306
ADMIN_PHONE=206-555-0123
ADMIN_EMAIL=ops.lead@example.org`,
    mustHide: ["Cinder-Hollow-306", "206-555-0123", "ops.lead@example.org"],
  },
  {
    id: "env-04",
    kind: "env",
    text: `AWS_ACCESS_KEY_ID=AKIAFAKE9W2LQ7XTN4MD
AWS_SECRET_ACCESS_KEY=Hk4/FakeSecret+Ye81QwZm0LpNx7VbCt2DdRa93
AWS_REGION=eu-west-1`,
    mustHide: ["AKIAFAKE9W2LQ7XTN4MD", "Hk4/FakeSecret+Ye81QwZm0LpNx7VbCt2DdRa93"],
  },
  {
    id: "env-05",
    kind: "env",
    text: `TEST_CARD=4111 1111 1111 1111
TEST_CARD_2=5555 5555 5555 4444
TEST_CARD_AMEX=3782 822463 10005
TEST_CVV=123`,
    mustHide: ["4111 1111 1111 1111", "5555 5555 5555 4444", "3782 822463 10005"],
  },
  {
    id: "env-06",
    kind: "env",
    text: `GITHUB_TOKEN=ghp_FAKE0000Ab12Cd34Ef56Gh78Ij90Kl12Mn
SLACK_WEBHOOK=https://hooks.example.com/services/T000/B000/FAKEzk29Lq81
DEBUG=false`,
    mustHide: ["ghp_FAKE0000Ab12Cd34Ef56Gh78Ij90Kl12Mn", "FAKEzk29Lq81"],
  },
  {
    id: "env-07",
    kind: "env",
    text: `SMTP_HOST=smtp.example.com
SMTP_USER=billing@example.com
SMTP_PASS=Tangerine!Sky-2041
FROM_NAME="Billing Team"`,
    mustHide: ["Tangerine!Sky-2041"],
  },
  {
    id: "env-08",
    kind: "env",
    text: `PAYROLL_SSN_SAMPLE=987-65-4362
PAYROLL_ROUTING=135792461
PAYROLL_ACCOUNT=330187450092
PAYROLL_CONTACT=(312) 555-0171`,
    mustHide: ["987-65-4362", "135792461", "330187450092", "(312) 555-0171"],
  },
  {
    id: "env-09",
    kind: "env",
    text: `export REDIS_URL=redis://:Walrus-Fjord-12@cache.example.com:6379/0
export JWT_SECRET=eyFAKEjwtSecretValue0192837465zxcvbnm
export OFFICE_DOOR_CODE=3156`,
    mustHide: ["Walrus-Fjord-12", "eyFAKEjwtSecretValue0192837465zxcvbnm", "3156"],
  },
  {
    id: "env-10",
    kind: "env",
    text: `OPENAI_API_KEY=sk-fake-Q8wLm2Xz71AbCdEfGh3Jk9Np0Rs4
MODEL=gpt-test
TIMEOUT=30
OWNER_BIRTHDAY=1976-09-14`,
    mustHide: ["sk-fake-Q8wLm2Xz71AbCdEfGh3Jk9Np0Rs4", "1976-09-14"],
  },
  {
    id: "env-11",
    kind: "env",
    text: `# local overrides - do not commit
MYSQL_ROOT_PASSWORD=Pewter-Gate-8812
MYSQL_USER=wp
MYSQL_PASSWORD=Pewter-Door-9921
WP_ADMIN_EMAIL=site.admin@example.com`,
    mustHide: ["Pewter-Gate-8812", "Pewter-Door-9921", "site.admin@example.com"],
  },
  {
    id: "env-12",
    kind: "env",
    text: `HOME_WIFI_SSID=PinewoodGuest
HOME_WIFI_PASSWORD=ladybug-cherry-4410
GARAGE_CODE=7712
ALARM_PIN=2093`,
    mustHide: ["ladybug-cherry-4410", "7712", "2093"],
  },
  {
    id: "csv-01",
    kind: "csv",
    text: `name,ssn,dob
Alma Rivera,987-65-4363,1990-03-03
Boyd Tennant,987-65-4364,1985-12-24
Cleo Ramsay,987-65-4365,1977-07-07`,
    mustHide: ["987-65-4363", "987-65-4364", "987-65-4365", "1990-03-03"],
  },
  {
    id: "csv-02",
    kind: "csv",
    text: `order_id,email,card
1001,wade.sutton@example.com,4111 1111 1111 1111
1002,june.okada@example.org,5555 5555 5555 4444
1003,lucas.pfeiffer@example.com,3782 822463 10005`,
    mustHide: ["wade.sutton@example.com", "4111 1111 1111 1111", "june.okada@example.org", "5555 5555 5555 4444", "lucas.pfeiffer@example.com", "3782 822463 10005"],
  },
  {
    id: "csv-03",
    kind: "csv",
    text: `employee,routing,account
Ines Carvalho,123456780,10447720
Joaquin Peralta,123456780,10447731
Mina Kapoor,987654320,880021456`,
    mustHide: ["10447720", "10447731", "987654320", "880021456"],
  },
  {
    id: "csv-04",
    kind: "csv",
    text: `patient,mrn,phone
"Garrett, Lowell",0048110,901-555-0112
"Hyde, Marnie",0048111,901-555-0113`,
    mustHide: ["0048110", "901-555-0112", "0048111", "901-555-0113"],
  },
  {
    id: "csv-05",
    kind: "csv",
    text: `tenant,unit,door_code
Pham,1A,4012
Okeke,1B,5543
Salvatore,2A,6677`,
    mustHide: ["4012", "5543", "6677"],
  },
  {
    id: "csv-06",
    kind: "csv",
    text: `first,last,street,city,zip
Dolores,Whitaker,14 Oleander Way,Tucson,85701
Ferdinand,Moss,203 Prickly Pear Lane,Tucson,85705`,
    mustHide: ["14 Oleander Way", "203 Prickly Pear Lane"],
  },
  {
    id: "csv-07",
    kind: "csv",
    text: `service;username;password
router;admin;Kestrel-Ridge-71
nas;backup;Kestrel-Valley-72
printer;guest;Kestrel-Peak-73`,
    mustHide: ["Kestrel-Ridge-71", "Kestrel-Valley-72", "Kestrel-Peak-73"],
  },
  {
    id: "csv-08",
    kind: "csv",
    text: `passenger,passport,birth
Cora Ellison,A55120043,02/15/1969
Dane Whitlock,A55120044,11/03/1971
Evie Lund,A55120045,06/21/2012`,
    mustHide: ["A55120043", "02/15/1969", "A55120044", "11/03/1971", "A55120045", "06/21/2012"],
  },
  {
    id: "csv-09",
    kind: "csv",
    text: `contact,phone,email
Front desk,(503) 555-0101,desk@example.com
Dr. Larkin,(503) 555-0102,larkin@example.com
Billing,(503) 555-0103,billing@example.org`,
    mustHide: ["(503) 555-0101", "desk@example.com", "(503) 555-0102", "larkin@example.com", "(503) 555-0103", "billing@example.org"],
  },
  {
    id: "csv-10",
    kind: "csv",
    text: `policy,holder,dob
PX-110-5521,Arlo Banning,1960-02-02
PX-110-5522,Wren Banning,1962-04-04`,
    mustHide: ["PX-110-5521", "1960-02-02", "PX-110-5522", "1962-04-04"],
  },
  {
    id: "csv-11",
    kind: "csv",
    text: `license_no,name,issued
H4412-77031-5520,Maxine Doyle,2021
H4412-77032-5521,Rufus Doyle,2020`,
    mustHide: ["H4412-77031-5520", "H4412-77032-5521"],
  },
  {
    id: "csv-12",
    kind: "csv",
    text: `api_client,key
mobile-ios,ak_FAKE_61zQ8mLw02NxPd
mobile-android,ak_FAKE_73yTk4RbV91Hs
web,ak_FAKE_05cNe7GfX28Ja`,
    mustHide: ["ak_FAKE_61zQ8mLw02NxPd", "ak_FAKE_73yTk4RbV91Hs", "ak_FAKE_05cNe7GfX28Ja"],
  },
  {
    id: "table-01",
    kind: "md-table",
    text: `| Name | SSN | Phone |
|------|-----|-------|
| Gwen Archer | 987-65-4366 | 404-555-0130 |
| Cyrus Lamb | 987-65-4367 | 404-555-0131 |`,
    mustHide: ["987-65-4366", "404-555-0130", "987-65-4367", "404-555-0131"],
  },
  {
    id: "table-02",
    kind: "md-table",
    text: `| Card | Holder | Expires |
|------|--------|---------|
| 4111 1111 1111 1111 | Neil Garrity | 05/28 |
| 5555 5555 5555 4444 | Odile Bastien | 09/27 |`,
    mustHide: ["4111 1111 1111 1111", "Neil Garrity", "5555 5555 5555 4444", "Odile Bastien"],
  },
  {
    id: "table-03",
    kind: "md-table",
    text: `## Access sheet

| Door | Code |
|------|------|
| Lobby | 3184 |
| Server room | 9026 |
| Roof | 4471 |`,
    mustHide: ["3184", "9026", "4471"],
  },
  {
    id: "table-04",
    kind: "md-table",
    text: `| Patient | DOB | MRN |
|---|---|---|
| Hilda Cross | 04/04/1944 | 3380051 |
| Ivor Cross | 10/10/1946 | 3380052 |`,
    mustHide: ["04/04/1944", "3380051", "10/10/1946", "3380052"],
  },
  {
    id: "table-05",
    kind: "md-table",
    text: `| Service | Login | Password |
|---|---|---|
| Wiki | editor@example.com | Teal-Parrot-5512 |
| CI | ci-bot@example.com | Teal-Falcon-5513 |`,
    mustHide: ["editor@example.com", "Teal-Parrot-5512", "ci-bot@example.com", "Teal-Falcon-5513"],
  },
  {
    id: "table-06",
    kind: "md-table",
    text: `| Payee | Routing | Account |
|-------|---------|---------|
| Harbor Roofing | 271828189 | 330019448 |
| Quill Printing | 314159265 | 770021881 |`,
    mustHide: ["271828189", "330019448", "314159265", "770021881"],
  },
  {
    id: "table-07",
    kind: "md-table",
    text: `| Resident | Address |
|----------|---------|
| T. Brandt | 55 Lantern Street, Madison, WI 53703 |
| S. Brandt | 55 Lantern Street, Madison, WI 53703 |`,
    mustHide: ["55 Lantern Street, Madison, WI 53703"],
  },
  {
    id: "table-08",
    kind: "md-table",
    text: `| Traveler | Passport | Born |
|---|---|---|
| E. Navarro | 300218845 | 12 Jan 1988 |
| F. Navarro | 300218846 | 3 Jul 2015 |`,
    mustHide: ["300218845", "12 Jan 1988", "300218846", "3 Jul 2015"],
  },
  {
    id: "table-09",
    kind: "md-table",
    text: `| Token | Owner |
|-------|-------|
| tok_FAKE_Lq02Xz91PmNv | build server |
| tok_FAKE_Wb73Cd18RtKy | deploy bot |`,
    mustHide: ["tok_FAKE_Lq02Xz91PmNv", "tok_FAKE_Wb73Cd18RtKy"],
  },
  {
    id: "table-10",
    kind: "md-table",
    text: `Weekly on-call contacts

| Day | Person | Mobile | Email |
|-----|--------|--------|-------|
| Mon | Ana | 646-555-0140 | ana.w@example.com |
| Tue | Beto | 646-555-0141 | beto.m@example.org |`,
    mustHide: ["646-555-0140", "ana.w@example.com", "646-555-0141", "beto.m@example.org"],
  },
  {
    id: "html-01",
    kind: "html",
    text: `<html><body>
<h2>Account details</h2>
<p>Name: <b>Winona Ridley-Hart</b></p>
<p>SSN: <span class="ssn">987-65-4368</span></p>
<p>Email: <a href="mailto:winona.rh@example.com">winona.rh@example.com</a></p>
</body></html>`,
    mustHide: ["987-65-4368", "winona.rh@example.com"],
  },
  {
    id: "html-02",
    kind: "html",
    text: `<form action="/pay" method="post">
  <input type="hidden" name="card" value="4111 1111 1111 1111">
  <input type="hidden" name="cvv" value="731">
  <input type="text" name="name" value="Basil Everhart">
</form>`,
    mustHide: ["4111 1111 1111 1111", "731", "Basil Everhart"],
  },
  {
    id: "html-03",
    kind: "html",
    text: `<table>
<tr><td>Patient</td><td>Lucille Marchand</td></tr>
<tr><td>DOB</td><td>1973-09-19</td></tr>
<tr><td>Insurance</td><td>KP-5520-1187-3</td></tr>
</table>`,
    mustHide: ["Lucille Marchand", "1973-09-19", "KP-5520-1187-3"],
  },
  {
    id: "html-04",
    kind: "html",
    text: `<div class="contact">
  <p>Call us: <a href="tel:+13035550118">303-555-0118</a></p>
  <p>Write: <a href="mailto:hello@example.org">hello@example.org</a></p>
  <p>Visit: 120 Sloane Street, Denver, CO 80202</p>
</div>`,
    mustHide: ["303-555-0118", "hello@example.org", "120 Sloane Street, Denver, CO 80202"],
  },
  {
    id: "html-05",
    kind: "html",
    text: `<!-- remember to remove: test login -->
<input id="user" value="demo.user@example.com">
<input id="pw" type="password" value="Demo-Pass-5520!">`,
    mustHide: ["demo.user@example.com", "Demo-Pass-5520!"],
  },
  {
    id: "html-06",
    kind: "html",
    text: `<div style="font-family:Arial">
<p>Hello Rhonda,</p>
<p>Your order shipped to <br>Rhonda Tillman<br>402 Juniper Hill<br>Asheville, NC 28801</p>
<p>Questions? Call <b>828-555-0133</b>.</p>
</div>`,
    mustHide: ["Rhonda Tillman", "402 Juniper Hill", "828-555-0133"],
  },
  {
    id: "html-07",
    kind: "html",
    text: `<script>
  window.config = { apiKey: "AIzaFAKE-9Lq2Xm71KdPw03NzVb55", user: "tester@example.com" };
</script>`,
    mustHide: ["AIzaFAKE-9Lq2Xm71KdPw03NzVb55", "tester@example.com"],
  },
  {
    id: "html-08",
    kind: "html",
    text: `<p>Dear parent,</p>
<p>Your child Mateo Villanueva, born <time>2017-02-11</time>, has been enrolled. Student number: <code>M-2290418</code>. Reach the office at <a href="tel:5035550126">(503) 555-0126</a>.</p>`,
    mustHide: ["Mateo Villanueva", "2017-02-11", "M-2290418", "(503) 555-0126"],
  },
  {
    id: "html-09",
    kind: "html",
    text: `<ul>
  <li>Passport: <em>L8820149</em></li>
  <li>Driver license: <em>F1203-88140-5517</em></li>
  <li>Date of birth: <em>September 30, 1982</em></li>
</ul>`,
    mustHide: ["L8820149", "F1203-88140-5517", "September 30, 1982"],
  },
  {
    id: "html-10",
    kind: "html",
    text: `<div id="receipt">
  <h3>Thank you for your payment</h3>
  <p>Paid by 5555 5555 5555 4444 to Lakeshore Gym</p>
  <p>Receipt sent to <span>carmen.ortiz@example.com</span></p>
</div>`,
    mustHide: ["5555 5555 5555 4444", "carmen.ortiz@example.com"],
  },
  {
    id: "html-11",
    kind: "html",
    text: `<section>
<h1>Gate access</h1>
<p>The code for the west gate is <strong>6039#</strong>. For help phone <a href="tel:2065550135">206-555-0135</a>.</p>
</section>`,
    mustHide: ["6039#", "206-555-0135"],
  },
  {
    id: "html-12",
    kind: "html",
    text: `<p>Bank wire: pay to account <b>7710 0238 4419</b>, routing <b>246801351</b>, reference <i>INV-2291</i>. Contact <a href="mailto:ar@example.org">ar@example.org</a> if details look wrong.</p>`,
    mustHide: ["7710 0238 4419", "246801351", "ar@example.org"],
  },
  {
    id: "sig-01",
    kind: "signature",
    text: `Thanks for your help!

Warm regards,
Gabriela Santos
Senior Accountant | Larkfield & Co.
Direct: 415-555-0115 | Mobile: 415-555-0116
gabriela.santos@example.com`,
    mustHide: ["415-555-0115", "415-555-0116", "gabriela.santos@example.com"],
  },
  {
    id: "sig-02",
    kind: "signature",
    text: `Best,
Peter Lindgren
Pinecone Realty
1180 Bayshore Blvd, Suite 400, San Francisco, CA 94124
T (415) 555-0119
peter@example.org`,
    mustHide: ["1180 Bayshore Blvd, Suite 400, San Francisco, CA 94124", "(415) 555-0119", "peter@example.org"],
  },
  {
    id: "sig-03",
    kind: "signature",
    text: `--
Dr. Amara Nwachukwu, MD
Eastgate Pediatrics
Office: 404-555-0128   Fax: 404-555-0129
Sent from my phone. My personal number is 404-555-0127.`,
    mustHide: ["404-555-0128", "404-555-0129", "404-555-0127"],
  },
  {
    id: "sig-04",
    kind: "signature",
    text: `Cheers,
Tobias
P.S. my new address for the contract is 9 Linden Close, Burlington, VT 05401, and my SSN for the form is 987-65-4369.`,
    mustHide: ["9 Linden Close, Burlington, VT 05401", "987-65-4369"],
  },
  {
    id: "sig-05",
    kind: "signature",
    text: `Kind regards,

Hélène Dupuis
Responsable des comptes
Tel. +1 212 555 0138
helene.dupuis@example.com
This email may contain private information.`,
    mustHide: ["+1 212 555 0138", "helene.dupuis@example.com"],
  },
  {
    id: "sig-06",
    kind: "signature",
    text: `Regards,
Nolan Whitaker
Whitaker Law Group
201 Court Street, Suite 12, Albany, NY 12207
Direct 518-555-0142 · nolan@example.com
Bar no. 4410928`,
    mustHide: ["201 Court Street, Suite 12, Albany, NY 12207", "518-555-0142", "nolan@example.com", "4410928"],
  },
  {
    id: "sig-07",
    kind: "signature",
    text: `Thanks,
Farah
Mobile: +1 (917) 555-0146
Home: 66 Greenway Terrace, Montclair, NJ 07042
If urgent, call my assistant, Gil, at 917-555-0147.`,
    mustHide: ["+1 (917) 555-0146", "66 Greenway Terrace, Montclair, NJ 07042", "917-555-0147"],
  },
  {
    id: "sig-08",
    kind: "signature",
    text: `Sent via Example Mail
Julian Cho | julian.cho@example.com | (323) 555-0152
Employee ID 90417 · Badge PIN 5531`,
    mustHide: ["julian.cho@example.com", "(323) 555-0152", "90417", "5531"],
  },
  {
    id: "sig-09",
    kind: "signature",
    text: `Yours sincerely,
Isabel Moncrieff
Treasurer, Eastside Garden Club
34 Rose Walk, Providence, RI 02906
isabel.m@example.org
Club bank account (for dues): 5501 7728 3340`,
    mustHide: ["34 Rose Walk, Providence, RI 02906", "isabel.m@example.org", "5501 7728 3340"],
  },
  {
    id: "sig-10",
    kind: "signature",
    text: `All the best,
Marek
-----
Marek Zielinski
Cell 312.555.0144
marek.z@example.com
DOB for the visa form: 1 Dec 1980`,
    mustHide: ["312.555.0144", "marek.z@example.com", "1 Dec 1980"],
  },
  {
    id: "sig-11",
    kind: "signature",
    text: `Thank you,
Ruth Abernathy, LCSW
Therapist, license LCSW-0098-4410
Office: 651-555-0132
ruth@example.com
Please do not send health details by plain email.`,
    mustHide: ["LCSW-0098-4410", "651-555-0132", "ruth@example.com"],
  },
  {
    id: "sig-12",
    kind: "signature",
    text: `Cordially,
Lionel Baptiste
Vice President, Harbor Trust
Tel 504-555-0171 | Alt 504-555-0172
lionel.baptiste@example.org
Wire pin: 7720`,
    mustHide: ["504-555-0171", "504-555-0172", "lionel.baptiste@example.org", "7720"],
  },
  {
    id: "fwd-01",
    kind: "forwarded",
    text: `FYI see below

---------- Forwarded message ----------
From: Carla Mendes <carla.mendes@example.com>
Date: Tue, Mar 3
Subject: my details

> Hi, my SSN is 987-65-4370 and my birth date is 04/16/1983.
> Please keep it safe.`,
    mustHide: ["carla.mendes@example.com", "987-65-4370", "04/16/1983"],
  },
  {
    id: "fwd-02",
    kind: "forwarded",
    text: `Can you handle this?

> On Mon, Hector Vance wrote:
> > The card on file is 4111 1111 1111 1111 exp 03/30.
> > Billing address: 17 Hollow Creek Road, Nashville, TN 37203.
> Thanks, will do.`,
    mustHide: ["4111 1111 1111 1111", "17 Hollow Creek Road, Nashville, TN 37203"],
  },
  {
    id: "fwd-03",
    kind: "forwarded",
    text: `> -----Original Message-----
> From: Payroll
> To: Ola Fashola
>
> Your deposit account is now 0044 5521 8830 with routing 123456780.
> Reply to payroll@example.com if wrong.`,
    mustHide: ["0044 5521 8830", "123456780", "payroll@example.com"],
  },
  {
    id: "fwd-04",
    kind: "forwarded",
    text: `forwarding this to you, I can't make sense of it
>
> Dear tenant,
> The new door code is 4825. Please stop using the old one.
> Property office: 215-555-0134
>
> -- Alder Court Management`,
    mustHide: ["4825", "215-555-0134"],
  },
  {
    id: "fwd-05",
    kind: "forwarded",
    text: `Begin forwarded message:

> From: bank-alerts@example.org
> Subject: New password
>
> Your password has been changed to Lemon-Drizzle-4410.
> If this was not you call 855-555-0166.`,
    mustHide: ["bank-alerts@example.org", "Lemon-Drizzle-4410", "855-555-0166"],
  },
  {
    id: "fwd-06",
    kind: "forwarded",
    text: `>> I attached my passport scan, number 441209873.
>> My date of birth is 10/12/1990.
>
> Thanks Ravi, I'll add it to the visa file.
> Please also send your phone number.

It's 408-555-0121.`,
    mustHide: ["441209873", "10/12/1990", "408-555-0121"],
  },
  {
    id: "fwd-07",
    kind: "forwarded",
    text: `Hi Dad, forwarding the doctor's mail:

> Patient: Reginald Plum
> MRN: 4410882
> DOB: 05.07.1948
> Please bring your insurance card (ID PL-4410-7721) to the visit.`,
    mustHide: ["4410882", "05.07.1948", "PL-4410-7721"],
  },
  {
    id: "fwd-08",
    kind: "forwarded",
    text: `> > > original mail from Jonas
> > > "My tax number is 987-65-4371. Can you check it for me?"
> > Sure, I looked and it is right.
> OK good, thanks both.`,
    mustHide: ["987-65-4371"],
  },
  {
    id: "fwd-09",
    kind: "forwarded",
    text: `FW: Shipping info

> Ship to: Eleanor Pruitt
>        88 Quail Hollow
>        Charleston, SC 29401
> Phone: 843-555-0159
> Email: eleanor.pruitt@example.com`,
    mustHide: ["88 Quail Hollow", "843-555-0159", "eleanor.pruitt@example.com"],
  },
  {
    id: "fwd-10",
    kind: "forwarded",
    text: `Sending you what the broker sent.

> Account for the wire: 3304 8827 1105
> Bank routing: 987654320
> Do not call, email only: wires@example.org`,
    mustHide: ["3304 8827 1105", "987654320", "wires@example.org"],
  },
  {
    id: "fwd-11",
    kind: "forwarded",
    text: `> Original: from Ben to Wanda
> "Your API key for the sandbox is ak_FAKE_92LmQw07XnPz51. It works for 30 days."
>
> Wanda replied: "got it, rotating now"`,
    mustHide: ["ak_FAKE_92LmQw07XnPz51"],
  },
  {
    id: "fwd-12",
    kind: "forwarded",
    text: `---- Forwarded ----
> Hi Kim, my American Express is 3782 822463 10005 and the 4-digit code on the front is 7741.
> Billing zip 02134.
> Phone for the bank to call: 617-555-0182`,
    mustHide: ["3782 822463 10005", "7741", "617-555-0182"],
  },
  {
    id: "ocr-01",
    kind: "ocr",
    text: `S S N :   9 8 7 - 6 5 - 4 3 7 2
N a m e :  M A R T H A   L E W I S
D O B :  0 2 / 1 4 / 1 9 6 7`,
    mustHide: ["9 8 7 - 6 5 - 4 3 7 2", "0 2 / 1 4 / 1 9 6 7"],
  },
  {
    id: "ocr-02",
    kind: "ocr",
    text: `Account  No .  :  0 0 4 4  1 2 9 8  7 7 3 1
Rout ing  :  1 2 3 4 5 6 7 8 0
Sign ature :  ~~~~~~`,
    mustHide: ["0 0 4 4  1 2 9 8  7 7 3 1", "1 2 3 4 5 6 7 8 0"],
  },
  {
    id: "ocr-03",
    kind: "ocr",
    text: `P a s s p o r t   N o   5 5 8 2 0 1 7 4 4
Date  of  birth    1 9  A p r  1 9 7 6
Nationality   USA`,
    mustHide: ["5 5 8 2 0 1 7 4 4", "1 9  A p r  1 9 7 6"],
  },
  {
    id: "ocr-04",
    kind: "ocr",
    text: `Card number : 4 1 1 1   1 1 1 1   1 1 1 1   1 1 1 1
Expiry : 0 8 / 2 9
Name : A. KOWALSKI`,
    mustHide: ["4 1 1 1   1 1 1 1   1 1 1 1   1 1 1 1"],
  },
  {
    id: "ocr-05",
    kind: "ocr",
    text: `SOC1AL SECUR1TY  987 - 65 - 4373
EMPL0YEE  J0SEPH  OKAF0R
HIRE DATE  O3/O1/2O21`,
    mustHide: ["987 - 65 - 4373"],
  },
  {
    id: "ocr-06",
    kind: "ocr",
    text: `P h o n e :   ( 6 1 7 )   5 5 5 - 0 1 6 9
E - m a i l :   n o r a . b @ e x a m p l e . c o m`,
    mustHide: ["( 6 1 7 )   5 5 5 - 0 1 6 9", "n o r a . b @ e x a m p l e . c o m"],
  },
  {
    id: "ocr-07",
    kind: "ocr",
    text: `HOME   ADDRESS
72  Pembroke   Street
Apt   3 F
Worcester ,  MA   01609`,
    mustHide: ["72  Pembroke   Street", "Worcester ,  MA   01609"],
  },
  {
    id: "ocr-08",
    kind: "ocr",
    text: `DRIVER   LICENSE
DL  N0  :  R 4 4 1 2 - 8 8 0 7 3 - 5 5 2 1
DOB : 11 - 2 2 - 1 9 9 4
EXP : 1 1 - 2 2 - 2 0 3 0`,
    mustHide: ["R 4 4 1 2 - 8 8 0 7 3 - 5 5 2 1", "11 - 2 2 - 1 9 9 4"],
  },
  {
    id: "ocr-09",
    kind: "ocr",
    text: `Policy   Number :  P O L - 9 9 2 1 - 0 0 4 4 7
Member  :  GWEN   TALBOT
Group   :  4 4 1 0 2`,
    mustHide: ["P O L - 9 9 2 1 - 0 0 4 4 7"],
  },
  {
    id: "ocr-10",
    kind: "ocr",
    text: `PASSWORD :  M a r b l e - O w l - 7 7 2 0
( wr i t t e n   on  a  s t i cky  n o t e )`,
    mustHide: ["M a r b l e - O w l - 7 7 2 0"],
  },
  {
    id: "ocr-11",
    kind: "ocr",
    text: `Scanned receipt
 VISA  ****  ****  ****  1111
 Full:  4111111111111111
 Total   $  48 . 20
 Thank  you`,
    mustHide: ["4111111111111111"],
  },
  {
    id: "ocr-12",
    kind: "ocr",
    text: `ROUTING  (ABA)   2 4 6 8 0 1 3 5 1
ACCOUNT          8 8 0 0 2 1 4 5 6
CHECK  NO   1 0 4 4`,
    mustHide: ["2 4 6 8 0 1 3 5 1", "8 8 0 0 2 1 4 5 6"],
  },
  {
    id: "ocr-13",
    kind: "ocr",
    text: `Pat ient :  H  ILDA  GR ANT
MR N  0 0 3 3 1 2 0 5
DO B   0 6 . 1 1 . 1 9 5 5
Ins  ID  ZX 4 4 1 0 7`,
    mustHide: ["0 0 3 3 1 2 0 5", "0 6 . 1 1 . 1 9 5 5", "ZX 4 4 1 0 7"],
  },
  {
    id: "ocr-14",
    kind: "ocr",
    text: `Door   code   :   3 8 1 6   #
Alarm   pin    :   0 5 2 9
Wi - Fi  :   S unny - Day - 4 1 0`,
    mustHide: ["3 8 1 6   #", "0 5 2 9", "S unny - Day - 4 1 0"],
  },
  {
    id: "typo-01",
    kind: "typo",
    text: `Form fields
Name: Odalys Brenner
SSM: 987-65-4374
Birht date: 03/09/1992`,
    mustHide: ["987-65-4374", "03/09/1992"],
  },
  {
    id: "typo-02",
    kind: "typo",
    text: `ok so the pasword for the portal is Velvet-Anchor-3306 and the username is ewald.k, dont tell anyone`,
    mustHide: ["Velvet-Anchor-3306"],
  },
  {
    id: "typo-03",
    kind: "typo",
    text: `Soc. Secuirty No. 987-65-4375
Emial: tamsin.vogel@example.com
Phne: 719-555-0153`,
    mustHide: ["987-65-4375", "tamsin.vogel@example.com", "719-555-0153"],
  },
  {
    id: "typo-04",
    kind: "typo",
    text: `my passwrod is Drizzle-Pine-9014 and my pin is 6642, please reset both`,
    mustHide: ["Drizzle-Pine-9014", "6642"],
  },
  {
    id: "typo-05",
    kind: "typo",
    text: `Pasport # 338120945, issued Jan 2022, holder Ansel Reddick. Dirver licence: V2210-55871-0094.`,
    mustHide: ["338120945", "V2210-55871-0094"],
  },
  {
    id: "typo-06",
    kind: "typo",
    text: `Bank detials:
Acount numbr 0019 8847 2260
Rouitng no. 987654320
Banck: Cedarline Credit Union`,
    mustHide: ["0019 8847 2260", "987654320"],
  },
  {
    id: "typo-07",
    kind: "typo",
    text: `Credti card: 4111 1111 1111 1111  Expirey 06/30  Securty code 819`,
    mustHide: ["4111 1111 1111 1111", "819"],
  },
  {
    id: "typo-08",
    kind: "typo",
    text: `Socail secruity: 987-65-4376. Adress: 41 Fernbrook Avenue, Akron, OH 44302. Telphone: 330-555-0147`,
    mustHide: ["987-65-4376", "41 Fernbrook Avenue, Akron, OH 44302", "330-555-0147"],
  },
  {
    id: "typo-09",
    kind: "typo",
    text: `SNN 987-65-4377 (sorry, I meant SSN, typed it wrong in the subject). Dob 1/3/1989.`,
    mustHide: ["987-65-4377", "1/3/1989"],
  },
  {
    id: "typo-10",
    kind: "typo",
    text: `Insurence polcy numbr: GH-3381-902274
Medcal record no: 0072216
Patint: Wilbur Fenn`,
    mustHide: ["GH-3381-902274", "0072216"],
  },
  {
    id: "typo-11",
    kind: "typo",
    text: `Door cdoe for the side gate is 5-0-7-2 and the garge keypad is 8814. Dont post it online`,
    mustHide: ["5-0-7-2", "8814"],
  },
  {
    id: "typo-12",
    kind: "typo",
    text: `hey, my ssn is 987-65-4378 typed from memory, the card is 5555 5555 5555 4444. pls dont forwrd`,
    mustHide: ["987-65-4378", "5555 5555 5555 4444"],
  },
  {
    id: "typo-13",
    kind: "typo",
    text: `Employe info: Rudy Castellan, Birth-date 19 Nov 1986, Mobil 212-555-0116, Mail: rudy.castellan@example.com`,
    mustHide: ["19 Nov 1986", "212-555-0116", "rudy.castellan@example.com"],
  },
  {
    id: "typo-14",
    kind: "typo",
    text: `Login creds
Usrname: marisol.v
Pasword: Rainbarrel#2207
Securty question answer: Tillamook`,
    mustHide: ["Rainbarrel#2207", "Tillamook"],
  },
  {
    id: "typo-15",
    kind: "typo",
    text: `Pin-code: 4408   Alarm-code: 1337   Safe combination: 22-07-41
(Written down in a hurry, pls keep private)`,
    mustHide: ["4408", "1337", "22-07-41"],
  },
  {
    id: "typo-16",
    kind: "typo",
    text: `TAX-ID number: 987-65-4379 (I think the label shoud say SSN). Filling status single. Bnak routing: 314159265, acct 4410029981`,
    mustHide: ["987-65-4379", "314159265", "4410029981"],
  },
  {
    id: "typo-17",
    kind: "typo",
    text: `Pasword reset: your new pasword is Orchid-Lamp-5517. Use it with the emial linda.ho@example.org.`,
    mustHide: ["Orchid-Lamp-5517", "linda.ho@example.org"],
  },
  {
    id: "typo-18",
    kind: "typo",
    text: `Driver's licnese: 3318-0042-77. DOB: 17th Of Februray 1990. Heigth 5'9". Pasport (backup): 120044871.`,
    mustHide: ["3318-0042-77", "17th Of Februray 1990", "120044871"],
  },
  {
    id: "es-01",
    kind: "foreign-es",
    text: `Estimada señora Ortega:

Le informamos que su cuenta corriente número 0049 1500 05 2410123456 ha sido abierta. Para verificar su identidad necesitamos su número de seguro social 987-65-4380 y su fecha de nacimiento, 12 de octubre de 1978.

Atentamente,
Banco del Sol`,
    mustHide: ["0049 1500 05 2410123456", "987-65-4380", "12 de octubre de 1978"],
  },
  {
    id: "es-02",
    kind: "foreign-es",
    text: `Hola Marcos, la contraseña del wifi es Naranja-Luna-5521 y el código de la puerta del edificio es 4817. Si te pierdes, llámame al +1 305 555 0142. Un abrazo.`,
    mustHide: ["Naranja-Luna-5521", "4817", "+1 305 555 0142"],
  },
  {
    id: "es-03",
    kind: "foreign-es",
    text: `Ficha del paciente
Nombre: Rosario Villaseñor
Fecha de nacimiento: 03/11/1961
Número de historia clínica: HC-0044718
Póliza de seguro: SEG-5520-7712
Teléfono: 786-555-0133`,
    mustHide: ["03/11/1961", "HC-0044718", "SEG-5520-7712", "786-555-0133"],
  },
  {
    id: "es-04",
    kind: "foreign-es",
    text: `Contrato de alquiler. Arrendador: Joaquín Cifuentes. Inquilina: Paloma Santana, pasaporte número PA4410293, con domicilio en Calle de los Olivos 22, 2º B, 28014 Madrid. Correo: paloma.santana@example.com.`,
    mustHide: ["PA4410293", "Calle de los Olivos 22, 2º B, 28014 Madrid", "paloma.santana@example.com"],
  },
  {
    id: "es-05",
    kind: "foreign-es",
    text: `Su pago con la tarjeta 4111 1111 1111 1111 fue rechazado. Si usted no hizo esta compra, comuníquese con nosotros al 305-555-0188 o escriba a fraudes@example.org.`,
    mustHide: ["4111 1111 1111 1111", "305-555-0188", "fraudes@example.org"],
  },
  {
    id: "es-06",
    kind: "foreign-es",
    text: `Mensaje de voz transcrito: "Buenas tardes, le llamo de la escuela. Necesitamos el número de licencia de conducir de la madre, que es D-88-4221-0045, y un teléfono de emergencia, el 915-555-0124. Gracias."`,
    mustHide: ["D-88-4221-0045", "915-555-0124"],
  },
  {
    id: "es-07",
    kind: "foreign-es",
    text: `Notas de RR. HH.: el empleado Ignacio Barrera cambió su cuenta de nómina. Nueva cuenta 330187452201, ruta 135792461. Por favor no reenviar este correo. Su clave temporal: Cedro-Azul-8830.`,
    mustHide: ["330187452201", "135792461", "Cedro-Azul-8830"],
  },
  {
    id: "es-08",
    kind: "foreign-es",
    text: `Reserva de hotel confirmada a nombre de Elena Quiroga. Pasaporte 221904418, nacimiento 7 de febrero de 1990. Pago con 5555 5555 5555 4444. Dirección de facturación: Avenida del Mar 301, Cádiz 11001.`,
    mustHide: ["221904418", "7 de febrero de 1990", "5555 5555 5555 4444", "Avenida del Mar 301, Cádiz 11001"],
  },
  {
    id: "es-09",
    kind: "foreign-es",
    text: `{"nombre":"Tomás Aguirre","fecha_nacimiento":"1985-09-23","correo":"tomas.aguirre@example.org","clave_api":"clave_FAKE_73QmLz02XvPn"}`,
    mustHide: ["1985-09-23", "tomas.aguirre@example.org", "clave_FAKE_73QmLz02XvPn"],
  },
  {
    id: "es-10",
    kind: "foreign-es",
    text: `Formulario de impuestos (ejemplo)
Contribuyente: Gabriela Ibarra
Número de seguro social: 987-65-4381
Cónyuge: 987-65-4382
Dirección: 18 Calle Luna, San Juan, PR 00901
Teléfono: 787-555-0150`,
    mustHide: ["987-65-4381", "987-65-4382", "18 Calle Luna, San Juan, PR 00901", "787-555-0150"],
  },
  {
    id: "fr-01",
    kind: "foreign-fr",
    text: `Madame Lefèvre,

Nous vous confirmons l'ouverture de votre compte. Votre numéro de compte est 00020 4410 77312 et votre date de naissance enregistrée est le 5 mars 1975. Pour toute question, écrivez à service@example.com.

Cordialement,
Banque Rivage`,
    mustHide: ["00020 4410 77312", "5 mars 1975", "service@example.com"],
  },
  {
    id: "fr-02",
    kind: "foreign-fr",
    text: `Salut Julien, le mot de passe du wifi est Citron-Brume-6620. Le code de l'immeuble est 2951 et celui de la boîte aux lettres 0418. Appelle-moi au +1 514 555 0136 si besoin.`,
    mustHide: ["Citron-Brume-6620", "2951", "0418", "+1 514 555 0136"],
  },
  {
    id: "fr-03",
    kind: "foreign-fr",
    text: `Dossier médical
Patiente : Clémence Aubry, née le 22/06/1983
Numéro de dossier : DM-77120-445
Assurance : contrat MUT-3380-5512
Téléphone : 514-555-0171`,
    mustHide: ["22/06/1983", "DM-77120-445", "MUT-3380-5512", "514-555-0171"],
  },
  {
    id: "fr-04",
    kind: "foreign-fr",
    text: `Contrat de location : le locataire, M. Étienne Marchal, passeport 14XA52091, demeurant au 7 rue des Tilleuls, 69002 Lyon, déclare avoir reçu les clés. Son courriel : etienne.marchal@example.org.`,
    mustHide: ["14XA52091", "7 rue des Tilleuls, 69002 Lyon", "etienne.marchal@example.org"],
  },
  {
    id: "fr-05",
    kind: "foreign-fr",
    text: `Alerte : un paiement de 120,00 € a été tenté avec la carte 5555 5555 5555 4444. Si ce n'était pas vous, appelez le 438-555-0119 tout de suite.`,
    mustHide: ["5555 5555 5555 4444", "438-555-0119"],
  },
  {
    id: "fr-06",
    kind: "foreign-fr",
    text: `Message vocal : « Bonjour, c'est la mairie. Nous avons besoin de votre permis de conduire numéro P-5530-8817-2 et de votre date de naissance, le 30 janvier 1969. Rappelez au 418-555-0143. »`,
    mustHide: ["P-5530-8817-2", "30 janvier 1969", "418-555-0143"],
  },
  {
    id: "fr-07",
    kind: "foreign-fr",
    text: `Virement : IBAN fictif FR76 3000 FAKE 0012 3456 7890 189, titulaire Margaux Delorme, banque en ligne. Numéro de compte : 8800214567, code de routage : 271828189.`,
    mustHide: ["FR76 3000 FAKE 0012 3456 7890 189", "8800214567", "271828189"],
  },
  {
    id: "fr-08",
    kind: "foreign-fr",
    text: `Réservation train : Passager Basile Fournier, né le 1er août 1992, passeport 09AB44127. Carte utilisée : 4111 1111 1111 1111. Billet envoyé à basile.fournier@example.com.`,
    mustHide: ["1er août 1992", "09AB44127", "4111 1111 1111 1111", "basile.fournier@example.com"],
  },
  {
    id: "fr-09",
    kind: "foreign-fr",
    text: `Notes RH : l'employée Solène Perrot nous a donné son numéro de sécurité sociale américain, 987-65-4383, pour la paie. Adresse : 3 allée des Pins, Montréal, QC H2X 1Y4. Ne pas diffuser.`,
    mustHide: ["987-65-4383", "3 allée des Pins, Montréal, QC H2X 1Y4"],
  },
  {
    id: "fr-10",
    kind: "foreign-fr",
    text: `# config
mot_de_passe: Pivoine-Rouge-4091
jeton_api: jt_FAKE_58LqMz70XvPw19
contact: ophelie.garnier@example.com`,
    mustHide: ["Pivoine-Rouge-4091", "jt_FAKE_58LqMz70XvPw19", "ophelie.garnier@example.com"],
  },
  {
    id: "de-01",
    kind: "foreign-de",
    text: `Sehr geehrter Herr Brandt,

Ihr Girokonto wurde eröffnet. Kontonummer: 0112 4488 0071, Bankleitzahl (Routing): 314159265. Bitte bestätigen Sie Ihr Geburtsdatum, den 14. März 1981, und Ihre US-Sozialversicherungsnummer 987-65-4384.

Mit freundlichen Grüßen
Ihre Bank`,
    mustHide: ["0112 4488 0071", "314159265", "14. März 1981", "987-65-4384"],
  },
  {
    id: "de-02",
    kind: "foreign-de",
    text: `Hallo Lena, das WLAN-Passwort ist Birnbaum-Nebel-7731 und der Türcode ist 6204. Wenn du nicht reinkommst, ruf mich an: +1 646 555 0127. Bis später!`,
    mustHide: ["Birnbaum-Nebel-7731", "6204", "+1 646 555 0127"],
  },
  {
    id: "de-03",
    kind: "foreign-de",
    text: `Patientenakte
Name: Konrad Wegener
Geboren: 09.12.1957
Patientennummer: PN-0088214
Versicherungsnummer: KV-4410-3382
Telefon: 312-555-0160`,
    mustHide: ["09.12.1957", "PN-0088214", "KV-4410-3382", "312-555-0160"],
  },
  {
    id: "de-04",
    kind: "foreign-de",
    text: `Mietvertrag: Mieterin Sabine Hartmann, Reisepass C4417A02L, wohnhaft Lindenstraße 14, 80331 München. E-Mail: sabine.hartmann@example.com. Die Kaution wird auf das Konto 7701 2203 4455 überwiesen.`,
    mustHide: ["C4417A02L", "Lindenstraße 14, 80331 München", "sabine.hartmann@example.com", "7701 2203 4455"],
  },
  {
    id: "de-05",
    kind: "foreign-de",
    text: `Zahlung abgelehnt: Ihre Karte 5555 5555 5555 4444 konnte nicht belastet werden. Bei Fragen rufen Sie 415-555-0183 an oder schreiben Sie an kasse@example.org.`,
    mustHide: ["5555 5555 5555 4444", "415-555-0183", "kasse@example.org"],
  },
  {
    id: "de-06",
    kind: "foreign-de",
    text: `Anrufbeantworter: "Guten Tag, hier die Schule von Mia. Wir brauchen die Führerscheinnummer des Vaters, laut Akte F-3381-0042-7, und eine Notfallnummer, 202-555-0158. Danke."`,
    mustHide: ["F-3381-0042-7", "202-555-0158"],
  },
  {
    id: "de-07",
    kind: "foreign-de",
    text: `Personalnotiz: Mitarbeiter Dieter Vogt hat seine Bankdaten geändert. Neues Konto 440091882207, Routing 123456780. Vorläufiges Passwort für das Portal: Kastanie-Wolke-2240.`,
    mustHide: ["440091882207", "123456780", "Kastanie-Wolke-2240"],
  },
  {
    id: "de-08",
    kind: "foreign-de",
    text: `Flugbuchung: Passagier Henrike Dahl, geboren 3. Juli 1996, Reisepass L22091744, bezahlt mit 4111 1111 1111 1111. Bestätigung an henrike.dahl@example.com.`,
    mustHide: ["3. Juli 1996", "L22091744", "4111 1111 1111 1111", "henrike.dahl@example.com"],
  },
  {
    id: "de-09",
    kind: "foreign-de",
    text: `{"kunde":"Wolfram Heinz","geburtsdatum":"1972-11-30","schluessel":"key_FAKE_82LmQz17XvPn05","adresse":"Gartenweg 9, 50667 Köln"}`,
    mustHide: ["1972-11-30", "key_FAKE_82LmQz17XvPn05", "Gartenweg 9, 50667 Köln"],
  },
  {
    id: "de-10",
    kind: "foreign-de",
    text: `Steuerformular (Beispiel)
Steuerpflichtiger: Erika Lenz
US-Sozialversicherungsnummer: 987-65-4385
Anschrift: 77 Birkenallee, Denver, CO 80203
Telefon: 303-555-0114`,
    mustHide: ["987-65-4385", "77 Birkenallee, Denver, CO 80203", "303-555-0114"],
  },
  {
    id: "pt-01",
    kind: "foreign-pt",
    text: `Prezada Sra. Moura,

Sua conta foi aberta. Número da conta: 00077 4410 2281-5. Para confirmar sua identidade, informe seu número de seguro social 987-65-4386 e sua data de nascimento, 18 de agosto de 1984.

Atenciosamente,
Banco Litoral`,
    mustHide: ["00077 4410 2281-5", "987-65-4386", "18 de agosto de 1984"],
  },
  {
    id: "pt-02",
    kind: "foreign-pt",
    text: `Oi Rafa, a senha do wifi é Goiaba-Chuva-8812 e o código do portão é 3374. Se precisar, me liga no +1 786 555 0139. Beijo!`,
    mustHide: ["Goiaba-Chuva-8812", "3374", "+1 786 555 0139"],
  },
  {
    id: "pt-03",
    kind: "foreign-pt",
    text: `Prontuário
Paciente: Isadora Campos
Nascimento: 25/04/1990
Número do prontuário: PR-0099215
Plano de saúde: apólice PS-5520-3381
Telefone: 857-555-0148`,
    mustHide: ["25/04/1990", "PR-0099215", "PS-5520-3381", "857-555-0148"],
  },
  {
    id: "pt-04",
    kind: "foreign-pt",
    text: `Contrato de aluguel: locatário Vinícius Teixeira, passaporte FN7710428, residente na Rua das Acácias 58, apto 31, São Paulo, SP 01310-100. E-mail: vinicius.teixeira@example.com.`,
    mustHide: ["FN7710428", "Rua das Acácias 58, apto 31, São Paulo, SP 01310-100", "vinicius.teixeira@example.com"],
  },
  {
    id: "pt-05",
    kind: "foreign-pt",
    text: `Aviso de segurança: houve uma tentativa de compra com o cartão 3782 822463 10005. Se não foi você, ligue para 305-555-0168 ou escreva para seguranca@example.org.`,
    mustHide: ["3782 822463 10005", "305-555-0168", "seguranca@example.org"],
  },
  {
    id: "pt-06",
    kind: "foreign-pt",
    text: `Recado de voz transcrito: "Olá, aqui é da escola do Pedro. Precisamos do número da carteira de motorista da mãe, que consta como M-4410-2287-9, e de um telefone de emergência, o 617-555-0129. Obrigada."`,
    mustHide: ["M-4410-2287-9", "617-555-0129"],
  },
  {
    id: "pt-07",
    kind: "foreign-pt",
    text: `Aviso do RH: a funcionária Larissa Bezerra mudou os dados de pagamento. Nova conta 551200441873, roteamento 987654320. Senha provisória do sistema: Manga-Brisa-9021. Não encaminhar.`,
    mustHide: ["551200441873", "987654320", "Manga-Brisa-9021"],
  },
  {
    id: "pt-08",
    kind: "foreign-pt",
    text: `Reserva de voo: passageiro Gustavo Siqueira, nascido em 9 de novembro de 1987, passaporte YB3310442, cartão 5555 5555 5555 4444. Confirmação para gustavo.siqueira@example.org.`,
    mustHide: ["9 de novembro de 1987", "YB3310442", "5555 5555 5555 4444", "gustavo.siqueira@example.org"],
  },
  {
    id: "pt-09",
    kind: "foreign-pt",
    text: `[config]
senha = "Abacaxi-Lago-3306"
chave_api = "chv_FAKE_61QmLz08XvPw33"
contato = "debora.lacerda@example.com"`,
    mustHide: ["Abacaxi-Lago-3306", "chv_FAKE_61QmLz08XvPw33", "debora.lacerda@example.com"],
  },
  {
    id: "pt-10",
    kind: "foreign-pt",
    text: `Formulário de imposto (exemplo)
Contribuinte: Mariana Furtado
Número de seguro social: 987-65-4387
Endereço: 44 Rua Verde, Newark, NJ 07105
Telefone: 973-555-0157
Data de nascimento: 02/12/1979`,
    mustHide: ["987-65-4387", "44 Rua Verde, Newark, NJ 07105", "973-555-0157", "02/12/1979"],
  },
];
