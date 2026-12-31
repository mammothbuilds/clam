// Hand-written texts that look like real mailbox and folder content.
// Each mustHide value must appear in its text exactly as written.
export const FRESH_SAMPLES: { id: string; kind: string; text: string; mustHide: string[] }[] = [
  {
    id: "fp-001",
    kind: "long-mail",
    text: `Subject: Re: Claim for the water damage in my kitchen

Hello Ms. Okafor,

Thanks for calling me back yesterday. As promised, here are the details you asked for so you can open the file.

The pipe burst on the night of the 9th. The house is at 2209 Cedar Hollow Lane, and I have lived there since 2016.
My homeowner policy number is HP-4471-0928-33.
For identity checks you wanted my social security number, which is 987-65-4312, and my date of birth, 03/14/1987.

The plumber's invoice is attached. He wants to be paid by bank transfer, so please send the money to account 00448812907 at the Lakeview Credit Union.

You can reach me on 415-555-0123 any weekday after five. If I miss you, write to marta.lindqvist@example.com.

One more thing. The neighbor has a camera facing my driveway and offered to share the video, so I will forward it once I get it.

Thank you for being so patient with me. This has been a stressful week.

Best regards,
Marta Lindqvist`,
    mustHide: [
      "2209 Cedar Hollow Lane",
      "HP-4471-0928-33",
      "987-65-4312",
      "03/14/1987",
      "00448812907",
      "415-555-0123",
      "marta.lindqvist@example.com",
    ],
  },
  {
    id: "fp-002",
    kind: "short-chat",
    text: "ok so the wifi pass at the cabin is Pinecone!Lake44 , dont post it anywhere",
    mustHide: ["Pinecone!Lake44"],
  },
  {
    id: "fp-003",
    kind: "csv-export",
    text: `customer_id,full_name,ssn,phone,email
C-1001,Dale Whitmore,987-65-4301,212-555-0110,dale.w@example.com
C-1002,Priya Raman,987-65-4302,212-555-0111,priya.r@example.com
C-1003,Tomas Herrera,987-65-4303,212-555-0112,t.herrera@example.org
C-1004,Wen Zhao,987-65-4304,212-555-0113,wen.zhao@example.com`,
    mustHide: [
      "987-65-4301",
      "212-555-0110",
      "dale.w@example.com",
      "987-65-4302",
      "212-555-0111",
      "priya.r@example.com",
      "987-65-4303",
      "212-555-0112",
      "t.herrera@example.org",
      "987-65-4304",
      "212-555-0113",
      "wen.zhao@example.com",
    ],
  },
  {
    id: "fp-004",
    kind: "html-source",
    text: `<form action="/checkout" method="post">
  <input type="hidden" name="session" value="a81f">
  <input type="text" name="cardholder" value="Ines Barros">
  <input type="text" name="card_number" value="4111 1111 1111 1111">
  <input type="text" name="exp" value="08/29">
  <input type="text" name="ship_to" value="77 Harbor View Road, Unit 5">
  <input type="email" name="email" value="ines.barros@example.com">
</form>`,
    mustHide: ["4111 1111 1111 1111", "77 Harbor View Road", "ines.barros@example.com"],
  },
  {
    id: "fp-005",
    kind: "config-file",
    text: `[database]
host = db.internal.example.com
port = 5432
user = reports
password = Tr0ub4dor&3x
name = ledger

[mailer]
smtp_user = alerts@example.com
smtp_pass = quiet-river-9821`,
    mustHide: ["Tr0ub4dor&3x", "alerts@example.com", "quiet-river-9821"],
  },
  {
    id: "fp-006",
    kind: "voice-note",
    text: "yeah hi it's me again uh the gate code for the warehouse is four four one seven pound, no wait, it's 4417# and call me on 303-555-0147 if it doesnt work",
    mustHide: ["4417#", "303-555-0147"],
  },
  {
    id: "fp-007",
    kind: "ocr-scan",
    text: `PATIENT REGISTRATI0N FORM
Name: Gl0ria Ashworth
D.O.B.: 11/O2/1969
SSN: 987-65-43l8
Address: 5O8 Willow Creek Blvd
Insurance ID: BCX-882-1l4-907
Phone: 6O2-555-O164`,
    mustHide: ["11/O2/1969", "987-65-43l8", "5O8 Willow Creek Blvd", "BCX-882-1l4-907", "6O2-555-O164"],
  },
  {
    id: "fp-008",
    kind: "careless-typing",
    text: "hey can u send the money to acct 7730019284 routing 021000089?? my ssn is 987-65-4320 if the bank asks, thx",
    mustHide: ["7730019284", "021000089", "987-65-4320"],
  },
  {
    id: "fp-009",
    kind: "short-chat",
    text: "Mom: your dad's birthday is 06/22/1958 so use that for the form. and his phone is 720-555-0102",
    mustHide: ["06/22/1958", "720-555-0102"],
  },
  {
    id: "fp-010",
    kind: "form",
    text: `EMPLOYEE DIRECT DEPOSIT AUTHORIZATION
Employee: Raymond Tilley
Employee no.: E-20418
Bank: Northfield Savings
Routing number: 011401533
Account number: 4400718826
Account type: Checking
Social security no.: 987-65-4331
Signature: R. Tilley   Date: March 3`,
    mustHide: ["E-20418", "011401533", "4400718826", "987-65-4331"],
  },
  {
    id: "fp-011",
    kind: "config-file",
    text: `# deploy.env - do not commit
APP_ENV=production
STRIPE_KEY=xk_live_9fT2mQ7vLw4Zc81BnHd30aRe
SENTRY_DSN=https://3b1c9d@o4410.example.com/17
ADMIN_PASSWORD=Hunter2-Orchid-77
REGION=us-west-2`,
    mustHide: ["xk_live_9fT2mQ7vLw4Zc81BnHd30aRe", "Hunter2-Orchid-77"],
  },
  {
    id: "fp-012",
    kind: "long-mail",
    text: `From: Helen Pruitt <helen.pruitt@example.com>
To: Accounts Team
Subject: new vendor setup - please do today

Hi all,

We are adding a new landscaping vendor and I need them set up before the end of the week. Here is what they gave me:

Business: Greenline Grounds
Contact: Arturo Vega, 512-555-0138
Remit to: 1180 Quarry Street, Suite 12
Bank routing: 111000614
Bank account: 62810047739
Tax id on the W-9: 987-65-4344

Please do not call the number on the old invoice, it is out of date. Use the one above.

Once it's in the system I will approve the first payment of $2,400.

Thanks,
Helen`,
    mustHide: [
      "helen.pruitt@example.com",
      "512-555-0138",
      "1180 Quarry Street",
      "111000614",
      "62810047739",
      "987-65-4344",
    ],
  },
  {
    id: "fp-013",
    kind: "short-chat",
    text: "lol i put my card 5555 5555 5555 4444 on the site and it worked, cvv 123",
    mustHide: ["5555 5555 5555 4444"],
  },
  {
    id: "fp-014",
    kind: "voice-note",
    text: "reminder to self, the locker combination is 12 - 34 - 08, the alarm panel code is 5 5 2 9 and the storage unit is at 900 Depot Row",
    mustHide: ["12 - 34 - 08", "5 5 2 9", "900 Depot Row"],
  },
  {
    id: "fp-015",
    kind: "html-source",
    text: `<div class="profile">
  <h2>Account details</h2>
  <p>Member since 2019</p>
  <p>Date of birth: <span id="dob">1992-07-30</span></p>
  <p>Phone: <a href="tel:+13125550175">312-555-0175</a></p>
  <p>Mail: <a href="mailto:nadia.k@example.org">nadia.k@example.org</a></p>
</div>`,
    mustHide: ["1992-07-30", "+13125550175", "312-555-0175", "nadia.k@example.org"],
  },
  {
    id: "fp-016",
    kind: "careless-typing",
    text: "my login for the portal: user jmaddox  pw: summer2024!!  (pls dont forget it again)",
    mustHide: ["summer2024!!"],
  },
  {
    id: "fp-017",
    kind: "csv-export",
    text: `date,description,amount,account
2025-01-03,Payroll deposit,2840.15,IBAN DE89 3704 0044 0532 0130 00
2025-01-05,Rent,-1200.00,IBAN DE89 3704 0044 0532 0130 00
2025-01-09,Gym,-39.90,IBAN DE89 3704 0044 0532 0130 00`,
    mustHide: ["DE89 3704 0044 0532 0130 00"],
  },
  {
    id: "fp-018",
    kind: "ocr-scan",
    text: `Pol1cy Schedule
Policyholder: Frederick Oyelaran
Policy N0.: AU-77O3-5518-2
Vehicle: 2017 Sedan
Garaging address: 31 Elm Terrace, Apt 4B
Contact: 215-555-O189`,
    mustHide: ["AU-77O3-5518-2", "31 Elm Terrace", "215-555-O189"],
  },
  {
    id: "fp-019",
    kind: "short-chat",
    text: "Can you text Jo the door code? It's 2846* and the spare key is under the blue pot.",
    mustHide: ["2846*"],
  },
  {
    id: "fp-020",
    kind: "form",
    text: `NEW TENANT APPLICATION
Applicant: Suzanne Albright
Current address: 64 Birchwood Court
Date of birth: 09/05/1990
SSN: 987-65-4355
Driver license no.: D4417-88202-55631
Employer phone: 619-555-0121
Email: s.albright@example.com`,
    mustHide: [
      "64 Birchwood Court",
      "09/05/1990",
      "987-65-4355",
      "D4417-88202-55631",
      "619-555-0121",
      "s.albright@example.com",
    ],
  },
  {
    id: "fp-021",
    kind: "config-file",
    text: `{
  "service": "photo-sync",
  "endpoint": "https://api.example.com/v2",
  "api_key": "pk_demo_7Gh2Lq9XvB4nT0sRkW3e",
  "retries": 3,
  "owner": "gavin.tse@example.com"
}`,
    mustHide: ["pk_demo_7Gh2Lq9XvB4nT0sRkW3e", "gavin.tse@example.com"],
  },
  {
    id: "fp-022",
    kind: "careless-typing",
    text: "pls call me asap 646 555 0133 or 646-555-0134 the first one is my cell the 2nd is home",
    mustHide: ["646 555 0133", "646-555-0134"],
  },
  {
    id: "fp-023",
    kind: "long-mail",
    text: `Hi Dr. Brandt's office,

I would like to move my appointment from Tuesday to Thursday if you have anything open. I am also sending the info you asked for in the last mail, since my new insurance card finally arrived.

Member ID: MX-90417733
Group: 55128
Subscriber: me (Leonard Sykes)
Date of birth: 12/01/1975

Last time the front desk could not find me in the system because they had my old address. The right one is 4120 Prairie Wind Drive. Please fix it.

If you need to call, use 816-555-0156. Please do not leave details on the voicemail, my wife also listens to it.

Thank you,
Leonard`,
    mustHide: ["MX-90417733", "12/01/1975", "4120 Prairie Wind Drive", "816-555-0156"],
  },
  {
    id: "fp-024",
    kind: "short-chat",
    text: "paypal is locked again. the new one is Mango$Tree2210 can you log in and pay the invoice",
    mustHide: ["Mango$Tree2210"],
  },
  {
    id: "fp-025",
    kind: "html-source",
    text: `<script>
  window.__CONFIG__ = {
    mapsKey: "AIzaDemoKeyJ3k8Wm2Qz7LpXv0RtYb5NcHe1",
    userEmail: "owen.bates@example.com",
    theme: "dark"
  };
</script>`,
    mustHide: ["AIzaDemoKeyJ3k8Wm2Qz7LpXv0RtYb5NcHe1", "owen.bates@example.com"],
  },
  {
    id: "fp-026",
    kind: "voice-note",
    text: "okay so my social is nine eight seven dash six five dash four three six two, uh, that's 987-65-4362 for the paperwork, and born in march of eighty four, the 9th, 03/09/1984",
    mustHide: ["987-65-4362", "03/09/1984"],
  },
  {
    id: "fp-027",
    kind: "csv-export",
    text: `sku,order,ship_name,ship_street,ship_phone
TS-22,90017,Carla Dunmore,15 Lantern Alley,505-555-0141
HX-09,90018,Peter Lund,802 Orchard Lane,505-555-0142
TS-22,90019,Amira Said,3 Fenwick Row,505-555-0143`,
    mustHide: [
      "15 Lantern Alley",
      "505-555-0141",
      "802 Orchard Lane",
      "505-555-0142",
      "3 Fenwick Row",
      "505-555-0143",
    ],
  },
  {
    id: "fp-028",
    kind: "careless-typing",
    text: "visa for the hotel is 4242 4242 4242 4242 exp 11/28 thanks!!",
    mustHide: ["4242 4242 4242 4242"],
  },
  {
    id: "fp-029",
    kind: "form",
    text: `PASSPORT RENEWAL - HELPER SHEET
Full name: Lucia Montefiore
Birth date: 04/17/1983
Birth place: Dayton
Passport no.: 4410829315
Mailing address: 26 Tamarack Street
Daytime phone: 937-555-0166`,
    mustHide: ["04/17/1983", "4410829315", "26 Tamarack Street", "937-555-0166"],
  },
  {
    id: "fp-030",
    kind: "config-file",
    text: `version: "3"
services:
  db:
    image: postgres:16
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: bluefin-kettle-3301
  cache:
    image: redis:7
    command: redis-server --requirepass 7Jm2Xk9QaLp0`,
    mustHide: ["bluefin-kettle-3301", "7Jm2Xk9QaLp0"],
  },
  {
    id: "fp-031",
    kind: "ocr-scan",
    text: `Bank Statement - Pag e 1
Account h0lder: Walter Kessing
Acc0unt number: 3 0 8 8 1 7 4 4 2 0
Routing: O21OOO021
Mailing address: 1 7 Quince Avenue
Opening balance 1,204.55`,
    mustHide: ["3 0 8 8 1 7 4 4 2 0", "O21OOO021", "1 7 Quince Avenue"],
  },
  {
    id: "fp-032",
    kind: "short-chat",
    text: "send it to rafael.nunes@example.com not the old gmail",
    mustHide: ["rafael.nunes@example.com"],
  },
  {
    id: "fp-033",
    kind: "long-mail",
    text: `Subject: Moving checklist and the codes you'll need

Hey Dana,

Thanks again for taking the dog while we move. Here is everything in one place so you don't have to text me during the day.

The apartment: 18 Mulberry Walk, floor 3. Buzzer 3C.
Front door code: 9021#
Garage remote is on the hook, the garage keypad code is 4408.
The wifi network is Hollis-5G and the password is cobalt-ferret-27.

Vet: Bayside Animal Clinic, phone 415-555-0188. Pet insurance policy PI-300582-11 if they ask.
Food is in the pantry, one scoop in the morning and one at night.

If anything goes wrong call my cell, 415-555-0189, or Sam's, 415-555-0190.

See you Sunday!
Nico`,
    mustHide: [
      "18 Mulberry Walk",
      "9021#",
      "4408",
      "cobalt-ferret-27",
      "415-555-0188",
      "PI-300582-11",
      "415-555-0189",
      "415-555-0190",
    ],
  },
  {
    id: "fp-034",
    kind: "voice-note",
    text: "so for the tax guy, my number's 987-65-4373 and my wife's is 987-65-4374, and send the refund to checking account 5521907743",
    mustHide: ["987-65-4373", "987-65-4374", "5521907743"],
  },
  {
    id: "fp-035",
    kind: "html-source",
    text: `<tr class="row">
  <td>Invoice 2291</td>
  <td>Bill to: Ottoline Fry, 73 Gable End Road</td>
  <td data-card="5105 1051 0510 5100">Card on file ending 5100</td>
</tr>`,
    mustHide: ["73 Gable End Road", "5105 1051 0510 5100"],
  },
  {
    id: "fp-036",
    kind: "careless-typing",
    text: "heres the vpn thing user: bkline  pass: Zebra-Mint-884 dont tell it2",
    mustHide: ["Zebra-Mint-884"],
  },
  {
    id: "fp-037",
    kind: "short-chat",
    text: "Her birthday is Oct 3rd 1996 (10/03/1996) so the code for the safe might be that lol",
    mustHide: ["10/03/1996"],
  },
  {
    id: "fp-038",
    kind: "form",
    text: `VEHICLE REGISTRATION CHANGE
Owner: Hamid Rostami
Plate: 7KRT412
VIN: 1HGCM82633A004352
Address: 555 Ridgeline Parkway
Insurance policy: ST-58120-9944
Date of birth: 02/28/1979
Contact email: hamid.r@example.org`,
    mustHide: [
      "1HGCM82633A004352",
      "555 Ridgeline Parkway",
      "ST-58120-9944",
      "02/28/1979",
      "hamid.r@example.org",
    ],
  },
  {
    id: "fp-039",
    kind: "config-file",
    text: `machine example-mail
  login zoe.carver@example.com
  password cardinal-sable-6140
machine example-git
  login zcarver
  password Wq8-LmK2-xPz5`,
    mustHide: ["zoe.carver@example.com", "cardinal-sable-6140", "Wq8-LmK2-xPz5"],
  },
  {
    id: "fp-040",
    kind: "csv-export",
    text: `patient,dob,member_id,copay
A. Moreau,1964-05-12,MX-70055120,25.00
B. Strand,1988-10-09,MX-70055121,25.00
C. Idowu,2001-01-27,MX-70055122,40.00`,
    mustHide: [
      "1964-05-12",
      "MX-70055120",
      "1988-10-09",
      "MX-70055121",
      "2001-01-27",
      "MX-70055122",
    ],
  },
  {
    id: "fp-041",
    kind: "careless-typing",
    text: "address is 9 harbour st apt 2 , 98101 . phone 206-555-0128 .",
    mustHide: ["9 harbour st apt 2", "206-555-0128"],
  },
  {
    id: "fp-042",
    kind: "ocr-scan",
    text: `CREDlT CARD AUTH0RIZATION
Card: 3782 8224 6310 005
Exp: O3/27
Billing street: 2l0 Sycamore Hill
Authorized by: M. Dalgleish`,
    mustHide: ["3782 8224 6310 005", "2l0 Sycamore Hill"],
  },
  {
    id: "fp-043",
    kind: "long-mail",
    text: `Subject: Fwd: your new login

---------- Forwarded message ----------
From: IT Helpdesk <helpdesk@example.org>
Date: Mon, Jun 9
To: Ellis Granger <ellis.granger@example.org>

Hello Ellis,

Your account has been created. Please use the temporary details below and change the password at first sign-in.

Username: egranger
Temporary password: Welcome-Falcon-5527
Badge number: 004471
Door code for the server room (do not share): 3351#

If you are locked out, call 702-555-0152.

Regards,
IT Helpdesk`,
    mustHide: [
      "helpdesk@example.org",
      "ellis.granger@example.org",
      "Welcome-Falcon-5527",
      "004471",
      "3351#",
      "702-555-0152",
    ],
  },
  {
    id: "fp-044",
    kind: "short-chat",
    text: "Venmo me, i'm at pat.rhodes@example.com",
    mustHide: ["pat.rhodes@example.com"],
  },
  {
    id: "fp-045",
    kind: "voice-note",
    text: "write this down, api token is t k underscore nine four Q seven, ah forget it it's tk_94Q7mZ2LcW8vRx1B, I'll message it",
    mustHide: ["tk_94Q7mZ2LcW8vRx1B"],
  },
  {
    id: "fp-046",
    kind: "form",
    text: `SCHOOL ENROLLMENT
Student: Imogen Pascoe
Student ID: 22-0418-77
Date of birth: 08/14/2014
Guardian phone: 971-555-0137
Guardian email: j.pascoe@example.com
Home address: 12 Juniper Close
Emergency pickup code: BLUEBIRD`,
    mustHide: [
      "22-0418-77",
      "08/14/2014",
      "971-555-0137",
      "j.pascoe@example.com",
      "12 Juniper Close",
      "BLUEBIRD",
    ],
  },
  {
    id: "fp-047",
    kind: "config-file",
    text: `export AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
export AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
export AWS_DEFAULT_REGION=us-east-1`,
    mustHide: ["AKIAIOSFODNN7EXAMPLE", "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"],
  },
  {
    id: "fp-048",
    kind: "careless-typing",
    text: "ssn 987-65-4388 dob 7/4/1991 pls dont forget",
    mustHide: ["987-65-4388", "7/4/1991"],
  },
  {
    id: "fp-049",
    kind: "html-source",
    text: `<meta name="author" content="Bram Visser">
<div id="contact">
  <span class="addr">640 Falcon Ridge Trail</span>
  <span class="tel">404-555-0194</span>
  <input type="password" value="MossyStone#19">
</div>`,
    mustHide: ["640 Falcon Ridge Trail", "404-555-0194", "MossyStone#19"],
  },
  {
    id: "fp-050",
    kind: "short-chat",
    text: "The lockbox on the front rail is 0719. House is 143 Larkspur Way.",
    mustHide: ["0719", "143 Larkspur Way"],
  },
  {
    id: "fp-051",
    kind: "long-mail",
    text: `Subject: Mortgage paperwork - what you asked for

Dear Mr. Castellanos,

Following our meeting I have collected everything for the file.

Borrower 1: Yvonne Abernathy, born 05/19/1981, SSN 987-65-4391
Borrower 2: Leo Abernathy, born 09/02/1979, SSN 987-65-4392
Property: 3318 Heron Pointe Circle
Current landlord: Redwood Rentals, phone 925-555-0117

Employer letters are attached. For the down payment we will move funds from our savings, account number 90014477821, routing 322271627.

I also put the earnest money deposit on the card ending 1111; the full number is 4111 1111 1111 1111 if your system needs it.

Please let me know if anything is missing. We would like to close before the 30th.

Kind regards,
Yvonne Abernathy
yvonne.abernathy@example.com`,
    mustHide: [
      "05/19/1981",
      "987-65-4391",
      "09/02/1979",
      "987-65-4392",
      "3318 Heron Pointe Circle",
      "925-555-0117",
      "90014477821",
      "322271627",
      "4111 1111 1111 1111",
      "yvonne.abernathy@example.com",
    ],
  },
  {
    id: "fp-052",
    kind: "short-chat",
    text: "netflix pw changed to Orange-Kite-0042 FYI",
    mustHide: ["Orange-Kite-0042"],
  },
  {
    id: "fp-053",
    kind: "csv-export",
    text: `employee,badge,hire_date,home_phone,home_address
Ng Thuy,B-5501,2019-03-11,617-555-0171,24 Calloway Road
Sorensen Ian,B-5502,2021-08-02,617-555-0172,9 Ash Grove Lane
Mbeki Zola,B-5503,2022-01-17,617-555-0173,310 Tidewater Drive`,
    mustHide: [
      "617-555-0171",
      "24 Calloway Road",
      "617-555-0172",
      "9 Ash Grove Lane",
      "617-555-0173",
      "310 Tidewater Drive",
    ],
  },
  {
    id: "fp-054",
    kind: "voice-note",
    text: "hi this is a message for the pharmacy, prescription number is RX 4471920, the name is Cordell Pike, date of birth January sixth nineteen fifty five, so 01/06/1955, and call back at 623-555-0149",
    mustHide: ["RX 4471920", "01/06/1955", "623-555-0149"],
  },
  {
    id: "fp-055",
    kind: "html-source",
    text: `<li class="saved-card">
  <img src="/img/visa.svg" alt="Visa">
  <span data-pan="4000 0566 5566 5556">Visa **** 5556</span>
  <span class="owner">Greta Holloway</span>
</li>`,
    mustHide: ["4000 0566 5566 5556"],
  },
  {
    id: "fp-056",
    kind: "careless-typing",
    text: "heres my insurane polcy #: PH-0098-3321-7 and the claim # is 2024-CL-88120. my cell 801-555-0165",
    mustHide: ["PH-0098-3321-7", "801-555-0165"],
  },
  {
    id: "fp-057",
    kind: "config-file",
    text: `[user]
  name = Kelvin Marsh
  email = kelvin.marsh@example.com
[credential]
  helper = store
[url "https://kmarsh:ghx_demo_4Tz8Qp1LmW6vXc3NrB9a@git.example.com/"]
  insteadOf = https://git.example.com/`,
    mustHide: ["kelvin.marsh@example.com", "ghx_demo_4Tz8Qp1LmW6vXc3NrB9a"],
  },
  {
    id: "fp-058",
    kind: "ocr-scan",
    text: `Dr1ver L1cense
DLN: S4l8-0092-7731
DOB 1O/16/1987
Addr: 8O1 Cottonwood Pass
Exp 1O/16/2030`,
    mustHide: ["S4l8-0092-7731", "1O/16/1987", "8O1 Cottonwood Pass"],
  },
  {
    id: "fp-059",
    kind: "short-chat",
    text: "Alarm code is 6-1-8-3 and the dog sitter's name is Mika. Don't tell the neighbors.",
    mustHide: ["6-1-8-3"],
  },
  {
    id: "fp-060",
    kind: "form",
    text: `CREDIT LIMIT INCREASE REQUEST
Applicant: Bertrand Okoye
Account number: 5100 7743 2208 9915
Annual income: $82,000
SSN: 987-65-4310
Mother's maiden name: Adeyemi
Phone: 214-555-0185
Email: bertrand.okoye@example.org`,
    mustHide: ["5100 7743 2208 9915", "987-65-4310", "214-555-0185", "bertrand.okoye@example.org"],
  },
  {
    id: "fp-061",
    kind: "long-mail",
    text: `Hi team,

Quick handover while I'm out for two weeks.

1. The weekly report runs from the reporting box. Login is rpt_admin and the password is Cascade-Ridge-5513. Please do not change it, the scheduler has it saved.
2. The vendor portal uses my email, tessa.lund@example.com, with the password Lantern&Moss82.
3. If the print server hangs, reboot it. The admin pin on the little panel is 7714.
4. Courier account number is 220-884-1190; they will ask for it on the phone.
5. For anything urgent my cell is 360-555-0113.

I'll be on a beach with bad signal, so please only use the cell for real emergencies.

Thanks!
Tessa`,
    mustHide: [
      "Cascade-Ridge-5513",
      "tessa.lund@example.com",
      "Lantern&Moss82",
      "7714",
      "220-884-1190",
      "360-555-0113",
    ],
  },
  {
    id: "fp-062",
    kind: "voice-note",
    text: "yeah the bank asked for the routing and account so routing is zero two six zero zero nine five nine three that's 026009593 and account is 1 2 9 4 4 0 7 8 8 3",
    mustHide: ["026009593", "1 2 9 4 4 0 7 8 8 3"],
  },
  {
    id: "fp-063",
    kind: "careless-typing",
    text: "can u check if 987-65-4399 is the right ssn for jenny, i keep typing it wrong",
    mustHide: ["987-65-4399"],
  },
  {
    id: "fp-064",
    kind: "csv-export",
    text: `key_name,key_value,owner
build-bot,bk_demo_Rm3Zq8Lw1VxT7cNp4Ha9,ci@example.com
metrics,mk_demo_Yd5Ws2Qk6BnL0xPj8Ve3,ops@example.com
backup,ak_demo_Fh9Tz4Mc7RvQ1wLb2Ns6,ops@example.com`,
    mustHide: [
      "bk_demo_Rm3Zq8Lw1VxT7cNp4Ha9",
      "ci@example.com",
      "mk_demo_Yd5Ws2Qk6BnL0xPj8Ve3",
      "ops@example.com",
      "ak_demo_Fh9Tz4Mc7RvQ1wLb2Ns6",
    ],
  },
  {
    id: "fp-065",
    kind: "html-source",
    text: `<body data-user="u_88213">
<!-- debug: remove before release -->
<!-- test login: qa.tester@example.com / Passw0rd-QA-31 -->
<h1>Welcome back</h1>
</body>`,
    mustHide: ["qa.tester@example.com", "Passw0rd-QA-31"],
  },
  {
    id: "fp-066",
    kind: "short-chat",
    text: "Landlord says rent goes to acct 118820447 routing 071000013 and put the unit number 4D in the memo",
    mustHide: ["118820447", "071000013"],
  },
  {
    id: "fp-067",
    kind: "form",
    text: `JURY QUESTIONNAIRE
Name: Philippa Wren
Juror no.: 0042-8817
Date of birth: 12/30/1968
Home address: 71 Saltmarsh Avenue
Day phone: 757-555-0158
Last four of SSN: 4307
Full SSN (optional): 987-65-4307`,
    mustHide: ["0042-8817", "12/30/1968", "71 Saltmarsh Avenue", "757-555-0158", "987-65-4307"],
  },
  {
    id: "fp-068",
    kind: "config-file",
    text: `<connectionStrings>
  <add name="Main"
       connectionString="Server=sql1.example.com;Database=Orders;User Id=svc_orders;Password=Gr3enTea!Cup9;" />
</connectionStrings>`,
    mustHide: ["Gr3enTea!Cup9"],
  },
  {
    id: "fp-069",
    kind: "ocr-scan",
    text: `PAY STUB
Employee: Rosalind Achterberg
SSN: XXX-XX-4312 (full: 987-65-43l2)
Dep0sit to acct 6 6 1 0 4 4 8 8 0 2
Period: Aug 1 - Aug 15`,
    mustHide: ["987-65-43l2", "6 6 1 0 4 4 8 8 0 2"],
  },
  {
    id: "fp-070",
    kind: "careless-typing",
    text: "meeting at 3. the door to the lab is code 1357 and badge is #99120. dont forget ur laptop",
    mustHide: ["1357", "#99120"],
  },
  {
    id: "fp-071",
    kind: "voice-note",
    text: "um this is the notes for the delivery guy, leave the box at 5 Cinder Path, behind the green bin, the gate code is 8802 star and my number is 919-555-0126",
    mustHide: ["5 Cinder Path", "919-555-0126"],
  },
  {
    id: "fp-072",
    kind: "short-chat",
    text: "my uber acct email is carlos.ibarra@example.com, phone 305-555-0183",
    mustHide: ["carlos.ibarra@example.com", "305-555-0183"],
  },
  {
    id: "fp-073",
    kind: "long-mail",
    text: `From: Lorraine Beaumont
To: My sister
Subject: mom's stuff

Hi Jules,

I went through mom's folder today and wrote down the things we will need for the estate lawyer.

Mom's full name: Margaret Beaumont
Her birth date: 02/11/1940
Her social security number: 987-65-4351
Medicare number: 1EG4-TE5-MK72
Bank: First Prairie, checking 7740018832
Safe deposit box number 118 at the Main Street branch, key is in the blue tin.
House: 960 Old Mill Road
The alarm code there is 2468.

I also found the password to her email in the little notebook: daisy&bluebell1940. Her email is margaret.beaumont@example.com.

Call me tonight if you can, 859-555-0105.

Love,
Lori`,
    mustHide: [
      "02/11/1940",
      "987-65-4351",
      "1EG4-TE5-MK72",
      "7740018832",
      "960 Old Mill Road",
      "2468",
      "daisy&bluebell1940",
      "margaret.beaumont@example.com",
      "859-555-0105",
    ],
  },
  {
    id: "fp-074",
    kind: "csv-export",
    text: `txn,card,amount,merchant
1,4111 1111 1111 1111,19.99,Bookshop
2,5555 5555 5555 4444,84.20,Grocer
3,6011 1111 1111 1117,5.00,Parking`,
    mustHide: ["4111 1111 1111 1111", "5555 5555 5555 4444", "6011 1111 1111 1117"],
  },
  {
    id: "fp-075",
    kind: "html-source",
    text: `<div class="shipping">
  <p>Ship to:</p>
  <p>Anselm Whitcombe<br>
  482 Thistle Down Road<br>
  Portland, OR 97201</p>
  <p>Tel 503-555-0132</p>
</div>`,
    mustHide: ["482 Thistle Down Road", "503-555-0132"],
  },
  {
    id: "fp-076",
    kind: "careless-typing",
    text: "wifi: CafeBlue guest pass: espresso2gether  router admin pw: admin-Ocelot-51",
    mustHide: ["espresso2gether", "admin-Ocelot-51"],
  },
  {
    id: "fp-077",
    kind: "form",
    text: `GYM MEMBERSHIP
Member: Desmond Achebe
Member no.: GM-2209481
Birthday: 06/25/1993
Billing card: 4012 8888 8888 1881
Phone: 480-555-0172
Email: d.achebe@example.com`,
    mustHide: ["GM-2209481", "06/25/1993", "4012 8888 8888 1881", "480-555-0172", "d.achebe@example.com"],
  },
  {
    id: "fp-078",
    kind: "short-chat",
    text: "pin for the phone is 4096. dont laugh",
    mustHide: ["4096"],
  },
  {
    id: "fp-079",
    kind: "voice-note",
    text: "voice memo, tuesday. remember to tell Ana the patient's policy is BS-77120-45 and the id is 8 8 1 4 2 0 7 and she was born on the 8th of April 1972 which is 04/08/1972",
    mustHide: ["BS-77120-45", "8 8 1 4 2 0 7", "04/08/1972"],
  },
  {
    id: "fp-080",
    kind: "config-file",
    text: `smtp:
  host: smtp.example.com
  port: 587
  username: notify@example.org
  password: "Sparrow#Hill2290"
  from: "Shop <notify@example.org>"`,
    mustHide: ["notify@example.org", "Sparrow#Hill2290"],
  },
  {
    id: "fp-081",
    kind: "ocr-scan",
    text: `W-9 Request for Taxpayer
Name: Cornelius Vanterpool
Address: 35 Westm0re Gardens
SSN: 987-65-4Z46
Signature: C. Vanterpool`,
    mustHide: ["35 Westm0re Gardens", "987-65-4Z46"],
  },
  {
    id: "fp-082",
    kind: "careless-typing",
    text: "my numbr is 718.555.0150 and im at 28 wexford st,brooklyn",
    mustHide: ["718.555.0150", "28 wexford st"],
  },
  {
    id: "fp-083",
    kind: "long-mail",
    text: `Subject: Travel details for the conference

Hi Priscilla,

Here are the items the travel desk asked for. I know it's a lot, sorry.

Name as on passport: Hugo Delacroix-Ames
Passport number: 531077284
Passport expires: 2031
Date of birth: 01/20/1986
Frequent flyer: SK 4402 118 773
Hotel confirmation: HK-90412-77
Corporate card (use this one): 4242 4242 4242 4242, expires 05/28

My emergency contact is my brother, Anton, at 702-555-0162.

Also, I'll be at the office on Monday, so you can drop the printed itinerary on my desk at 1400 Foundry Plaza, suite 900.

Hugo`,
    mustHide: [
      "531077284",
      "01/20/1986",
      "SK 4402 118 773",
      "HK-90412-77",
      "4242 4242 4242 4242",
      "702-555-0162",
      "1400 Foundry Plaza",
    ],
  },
  {
    id: "fp-084",
    kind: "short-chat",
    text: "Use this temp password for the new hire: Start-Fresh-7766 and tell her to change it",
    mustHide: ["Start-Fresh-7766"],
  },
  {
    id: "fp-085",
    kind: "csv-export",
    text: `student,parent_email,parent_phone,pickup_pin
Aiko T.,t.family@example.com,408-555-0114,5521
Ben R.,rivera.home@example.org,408-555-0115,8830
Cleo W.,wanjiru.c@example.com,408-555-0116,1096`,
    mustHide: [
      "t.family@example.com",
      "408-555-0114",
      "5521",
      "rivera.home@example.org",
      "408-555-0115",
      "8830",
      "wanjiru.c@example.com",
      "408-555-0116",
      "1096",
    ],
  },
  {
    id: "fp-086",
    kind: "html-source",
    text: `<input id="ssn" name="ssn" type="text" value="987-65-4377" autocomplete="off">
<input id="dob" name="dob" type="date" value="1983-11-23">
<button type="submit">Save</button>`,
    mustHide: ["987-65-4377", "1983-11-23"],
  },
  {
    id: "fp-087",
    kind: "voice-note",
    text: "hey it's Mei, I'm locked out again. the portal id is MW-30981 and the one time code they sent is 5 5 0 1 9 2 so I'll read it again 550192",
    mustHide: ["MW-30981", "550192"],
  },
  {
    id: "fp-088",
    kind: "form",
    text: `VISITOR LOG
Name: Ferdinand Clay
Company: Northbeam Supply
Visiting: Dock office
Vehicle plate: 4TXK908
Phone: 972-555-0198
Temporary pass: V-77310
Gate PIN given: 6620`,
    mustHide: ["4TXK908", "972-555-0198", "V-77310", "6620"],
  },
  {
    id: "fp-089",
    kind: "config-file",
    text: `# ~/.config/app/credentials.toml
[default]
client_id = "cli_4482910"
client_secret = "sec_Vq2Lm9XzT7wRc4NbK1Hd"
refresh_token = "rt_Ba8Wp3Qj6ZnY0vLs5Tx2"`,
    mustHide: ["sec_Vq2Lm9XzT7wRc4NbK1Hd", "rt_Ba8Wp3Qj6ZnY0vLs5Tx2"],
  },
  {
    id: "fp-090",
    kind: "careless-typing",
    text: "she was born 12-05-1990, ssn 987 65 4338 , lives at 14 Poplar Row",
    mustHide: ["12-05-1990", "987 65 4338", "14 Poplar Row"],
  },
  {
    id: "fp-091",
    kind: "short-chat",
    text: "Ping me at oliver.hsu@example.com or 650-555-0176 later",
    mustHide: ["oliver.hsu@example.com", "650-555-0176"],
  },
  {
    id: "fp-092",
    kind: "ocr-scan",
    text: `MEMBER CARD
Aetna Dental
Mernber ID: W2O4418730
Group no: 0O5512
Subscriber: Beatrix Yarrow
DOB: 07/l2/1990`,
    mustHide: ["W2O4418730", "0O5512", "07/l2/1990"],
  },
  {
    id: "fp-093",
    kind: "long-mail",
    text: `Hello,

I am writing because I cannot get into my online banking and the app keeps saying my account is frozen.

My customer number is 40-118-9027. My debit card ends in 0004, the whole number is 3530 1113 3330 0000 if that helps. I have an account at your Eastgate office, number 9920018847.

I tried the reset link three times. The security question asks for my first pet, and the answer is Biscuit, but it says wrong.

I'm now using my daughter's phone, so please call my landline instead, 508-555-0134. Anyone can pick up; ask for Mr. Dunmore.

I will also come in on Friday with my ID if needed. My address is 12 Kestrel Hollow, in case the letter went to the wrong place.

Thank you for your help,
Alistair Dunmore`,
    mustHide: [
      "40-118-9027",
      "3530 1113 3330 0000",
      "9920018847",
      "508-555-0134",
      "12 Kestrel Hollow",
    ],
  },
  {
    id: "fp-094",
    kind: "voice-note",
    text: "note to the new nanny, spare key is in the lockbox, the box code is 3 1 4 1, wifi is SmithFam and password is penguin-waddle-12, my husband's cell is 212-555-0159",
    mustHide: ["3 1 4 1", "penguin-waddle-12", "212-555-0159"],
  },
  {
    id: "fp-095",
    kind: "csv-export",
    text: `Account,Type,Number,Balance
Everyday,Checking,5530017724,3150.20
Rainy day,Savings,5530017725,12040.00
Joint,Checking,5530017726,980.45`,
    mustHide: ["5530017724", "5530017725", "5530017726"],
  },
  {
    id: "fp-096",
    kind: "careless-typing",
    text: "hi its hannah. i forgot my pin , i think its 2580?? or 0852. my acct# 4410882057",
    mustHide: ["2580", "0852", "4410882057"],
  },
  {
    id: "fp-097",
    kind: "html-source",
    text: `<script type="application/json" id="boot">
{"user":{"id":8841,"email":"lena.park@example.com","token":"tok_8Fq2LmZ9Xv4TcRw1Ba7N"},"plan":"basic"}
</script>`,
    mustHide: ["lena.park@example.com", "tok_8Fq2LmZ9Xv4TcRw1Ba7N"],
  },
  {
    id: "fp-098",
    kind: "form",
    text: `PET ADOPTION APPLICATION
Adopter: Winifred Ostrander
Birth date: 03/27/1962
Home: 27 Primrose Hill Road
Mobile: 541-555-0147
Vet reference: Alder Creek Vet, client no. AC-77019
Landlord permission on file: yes`,
    mustHide: ["03/27/1962", "27 Primrose Hill Road", "541-555-0147", "AC-77019"],
  },
  {
    id: "fp-099",
    kind: "short-chat",
    text: "airbnb door: lockbox 5150, then wifi is LoftGuest / pw: sunrise-4-all",
    mustHide: ["5150", "sunrise-4-all"],
  },
  {
    id: "fp-100",
    kind: "config-file",
    text: `[wireguard]
PrivateKey = qK3Lz8Wm2XvT7cRb1NhYp9Ad4Qs6Fj0EoUg5Ti=
Address = 10.8.0.4/32
DNS = 10.8.0.1
[peer]
Endpoint = vpn.example.com:51820`,
    mustHide: ["qK3Lz8Wm2XvT7cRb1NhYp9Ad4Qs6Fj0EoUg5Ti="],
  },
  {
    id: "fp-101",
    kind: "long-mail",
    text: `Subject: Re: Re: Offer letter and onboarding forms

Hi Tobias,

Thanks, I'm thrilled to accept. I filled in the forms last night and I'm pasting the important parts below because the PDF editor kept crashing.

Legal name: Tobias Wrenfield
Date of birth: 10/08/1994
SSN: 987-65-4325
Home address: 201 Linden Park Drive, Apt 12
Mobile: 303-555-0109
Personal email: tobias.wrenfield@example.com

Direct deposit:
  Bank: Summit Federal
  Routing: 102001017
  Account: 8847210033

Emergency contact: my mother, Ilse Wrenfield, 303-555-0110.

I start on the 15th. Is there anything else I should bring? I assume two forms of ID. I have my passport (number 612094417) and a driver license, number W221-4408-9921.

Looking forward to it!
Tobias`,
    mustHide: [
      "10/08/1994",
      "987-65-4325",
      "201 Linden Park Drive",
      "303-555-0109",
      "tobias.wrenfield@example.com",
      "102001017",
      "8847210033",
      "303-555-0110",
      "612094417",
      "W221-4408-9921",
    ],
  },
  {
    id: "fp-102",
    kind: "short-chat",
    text: "can you reset it to Walnut-Desk-3350 and ill change later",
    mustHide: ["Walnut-Desk-3350"],
  },
  {
    id: "fp-103",
    kind: "json-log",
    text: `{"ts":"2025-02-11T09:14:02Z","level":"info","msg":"login ok","user":"hana.sato@example.com","ip":"10.2.3.4"}
{"ts":"2025-02-11T09:14:09Z","level":"warn","msg":"card declined","pan":"4000 0000 0000 0002","user":"hana.sato@example.com"}
{"ts":"2025-02-11T09:15:20Z","level":"info","msg":"callback requested","phone":"253-555-0121"}`,
    mustHide: ["hana.sato@example.com", "4000 0000 0000 0002", "253-555-0121"],
  },
  {
    id: "fp-104",
    kind: "curl-command",
    text: `curl -X POST https://api.example.com/v1/charges \\
  -H "Authorization: Bearer bt_demo_Zk7Lm2Xv9QwT4cRb1NhY" \\
  -d "amount=2500" \\
  -d "receipt_email=ruth.eddings@example.com" \\
  -d "source=tok_visa"`,
    mustHide: ["bt_demo_Zk7Lm2Xv9QwT4cRb1NhY", "ruth.eddings@example.com"],
  },
  {
    id: "fp-105",
    kind: "voice-note",
    text: "okay the storage place, unit B 114, the keypad code at the gate is one nine seven two, 1972, and the account is under Pruitt, phone 404-555-0155",
    mustHide: ["1972", "404-555-0155"],
  },
  {
    id: "fp-106",
    kind: "markdown-notes",
    text: `# Moving notes

- [ ] change address with the bank (new: 77 Cormorant Way)
- [ ] transfer prescriptions
- Router login: admin / Tangerine-Owl-61
- Landlord: 951-555-0140
- Old lease number LS-2019-00418`,
    mustHide: ["77 Cormorant Way", "Tangerine-Owl-61", "951-555-0140", "LS-2019-00418"],
  },
  {
    id: "fp-107",
    kind: "careless-typing",
    text: "rite it down: Card 4242424242424242 , 09/27, name on card Zed Calloway. ship 2 my work: 601 Lathrop Blvd",
    mustHide: ["4242424242424242", "601 Lathrop Blvd"],
  },
  {
    id: "fp-108",
    kind: "ocr-scan",
    text: `Hosp1tal Dlscharge Summary
Patient: Josephina Marchetti
MRN: 00-77-419-2
DOB: 05/O9/1951
Adm1tted from: 18 Orchard Street
Nex t of kin phone: 718-555-O118`,
    mustHide: ["00-77-419-2", "05/O9/1951", "18 Orchard Street", "718-555-O118"],
  },
  {
    id: "fp-109",
    kind: "form",
    text: `RENTAL CAR RESERVATION
Driver: Isidore Nakamura
License no.: N-5512-8870-3
Date of birth: 02/02/1985
Card to hold: 3714 496353 98431
Phone: 602-555-0191
Email: isidore.n@example.org`,
    mustHide: ["N-5512-8870-3", "02/02/1985", "3714 496353 98431", "602-555-0191", "isidore.n@example.org"],
  },
  {
    id: "fp-110",
    kind: "short-chat",
    text: "Netflix: marnie.k@example.com / Blue$Heron900",
    mustHide: ["marnie.k@example.com", "Blue$Heron900"],
  },
  {
    id: "fp-111",
    kind: "sql-dump",
    text: `INSERT INTO patients (id, name, dob, ssn, phone) VALUES
(101, 'Alma Reyes', '1957-03-21', '987-65-4341', '210-555-0123'),
(102, 'Jonah Pfeiffer', '1972-12-02', '987-65-4342', '210-555-0124');`,
    mustHide: [
      "1957-03-21",
      "987-65-4341",
      "210-555-0123",
      "1972-12-02",
      "987-65-4342",
      "210-555-0124",
    ],
  },
  {
    id: "fp-112",
    kind: "email-headers",
    text: `Return-Path: <orders@example.com>
Delivered-To: francesca.dell@example.org
Received: from mail.example.com (mail.example.com [192.0.2.55])
Subject: Your order has shipped
X-Customer-Phone: 737-555-0107
X-Ship-To: 56 Marigold Terrace`,
    mustHide: ["orders@example.com", "francesca.dell@example.org", "737-555-0107", "56 Marigold Terrace"],
  },
  {
    id: "fp-113",
    kind: "voice-note",
    text: "this is Kwame leaving a message for the benefits office. my claim number is BN-2231-0098 and my social is 987-65-4357. you can call 313-555-0168. thanks",
    mustHide: ["BN-2231-0098", "987-65-4357", "313-555-0168"],
  },
  {
    id: "fp-114",
    kind: "config-file",
    text: `ssh_hosts:
  - name: build-box
    host: 203.0.113.18
    user: deploy
    password: Rust-Anvil-4821
  - name: staging
    host: 203.0.113.19
    user: deploy
    key_passphrase: lighthouse keeper 1977`,
    mustHide: ["Rust-Anvil-4821", "lighthouse keeper 1977"],
  },
  {
    id: "fp-115",
    kind: "long-mail",
    text: `Hi everyone,

The details for Saturday's get-together are below. I'm sorry for the long mail, I just don't want to answer ten separate texts.

Where: our place, 8 Quill Street. Park on the left side only, the right side belongs to the neighbors.
When: from four.
Door: ring twice. If nobody answers, the side gate code is 1530 and the back door is open.

Please bring food to share. Somebody asked about drinks, we have plenty.

If you need to reach me on the day, my number is 312-555-0156. Ana's is 312-555-0157, she'll be at the door.

Wi-Fi is "QuillHouse", password "pancakes-at-noon".

Cheers,
Ravi`,
    mustHide: ["8 Quill Street", "1530", "312-555-0156", "312-555-0157", "pancakes-at-noon"],
  },
  {
    id: "fp-116",
    kind: "html-source",
    text: `<section id="billing">
  <label>Name on card</label> <input value="Vesna Kovac">
  <label>Number</label> <input value="6011000990139424">
  <label>Billing zip</label> <input value="60614">
  <label>Address</label> <input value="2307 Wicker Park Avenue">
</section>`,
    mustHide: ["6011000990139424", "2307 Wicker Park Avenue"],
  },
  {
    id: "fp-117",
    kind: "careless-typing",
    text: "tell hr my birthdate is 1/9/1988 not 1/19, and ssn 987-65-4335",
    mustHide: ["1/9/1988", "987-65-4335"],
  },
  {
    id: "fp-118",
    kind: "short-chat",
    text: "she texted: 'its 7-0-4-4 for the garage'",
    mustHide: ["7-0-4-4"],
  },
  {
    id: "fp-119",
    kind: "form",
    text: `BENEFICIARY CHANGE
Policy holder: Eunice Marlowe
Life policy no.: LF-0071-448-2209
Date of birth: 08/09/1955
New beneficiary: Daniel Marlowe
Beneficiary SSN: 987-65-4366
Beneficiary phone: 678-555-0144`,
    mustHide: ["LF-0071-448-2209", "08/09/1955", "987-65-4366", "678-555-0144"],
  },
  {
    id: "fp-120",
    kind: "csv-export",
    text: `id;naam;iban;telefoon
1;J. de Vries;NL91 ABNA 0417 1643 00;020-555-0136
2;K. Bakker;GB82 WEST 1234 5698 7654 32;020-555-0137`,
    mustHide: ["NL91 ABNA 0417 1643 00", "020-555-0136", "GB82 WEST 1234 5698 7654 32", "020-555-0137"],
  },
  {
    id: "fp-121",
    kind: "ocr-scan",
    text: `REFERRAL LETTER
Re: Mr. Absalom Trench
Date of birth 1l/04/1948
NHS no 943 476 5919
Addr: 6 Quarry Bank, Apt 9
Tel 5O6-555-0199`,
    mustHide: ["1l/04/1948", "943 476 5919", "6 Quarry Bank", "5O6-555-0199"],
  },
  {
    id: "fp-122",
    kind: "voice-note",
    text: "hey it's dad, for the thermostat app, email is gerald.holt@example.com, and password is, uh, Furnace-Winter-26, capital F, two six at the end",
    mustHide: ["gerald.holt@example.com", "Furnace-Winter-26"],
  },
  {
    id: "fp-123",
    kind: "config-file",
    text: `[profile work]
sso_start_url = https://example.awsapps.com/start
sso_account_id = 123456789012
aws_access_key_id = AKIAI44QH8DHBEXAMPLE
aws_secret_access_key = je7MtGbClwBF/2Zp9Utk/h3yCo8nvbEXAMPLEKEY`,
    mustHide: ["AKIAI44QH8DHBEXAMPLE", "je7MtGbClwBF/2Zp9Utk/h3yCo8nvbEXAMPLEKEY"],
  },
  {
    id: "fp-124",
    kind: "short-chat",
    text: "Sent $50 to your cashapp. My handle phone is 559-555-0120 if it bounces.",
    mustHide: ["559-555-0120"],
  },
  {
    id: "fp-125",
    kind: "long-mail",
    text: `To whom it may concern,

I am writing to dispute a charge on my statement. Details are below so you can find it quickly.

Cardholder: Maximilian Eckert
Card number: 5200 8282 8282 8210
Statement date: the 3rd of last month
Charge: $212.40 from a store called QuickMart Online, which I never visited

I did not give my card to anyone. The last time I used it online was at a local pharmacy.

For verification, my date of birth is 06/13/1973 and the last four of my social are 4329 (the full one is 987-65-4329 if you really need it).

My mailing address is 440 Beacon Hill Road, and the billing phone number on file is 267-555-0164.

Please send the written decision to my email, max.eckert@example.com.

Sincerely,
Maximilian Eckert`,
    mustHide: [
      "5200 8282 8282 8210",
      "06/13/1973",
      "987-65-4329",
      "440 Beacon Hill Road",
      "267-555-0164",
      "max.eckert@example.com",
    ],
  },
  {
    id: "fp-126",
    kind: "html-source",
    text: `<a href="https://app.example.com/reset?token=rst_Nw4Lz8Qm1XvT6cRb2Hd9&email=ivy.chen@example.com">Reset your password</a>`,
    mustHide: ["rst_Nw4Lz8Qm1XvT6cRb2Hd9", "ivy.chen@example.com"],
  },
  {
    id: "fp-127",
    kind: "careless-typing",
    text: "sorry typo, correct acct is 0047 1182 9930 not the one before. routing same 061000104",
    mustHide: ["0047 1182 9930", "061000104"],
  },
  {
    id: "fp-128",
    kind: "form",
    text: `UTILITY SERVICE START
Customer: Rosalie Underhill
Service address: 1092 Hemlock Court
Account no.: 0044-7719-3
Date of birth: 11/18/1977
Last 4 SSN / full: 4352 / 987-65-4352
Contact: 828-555-0175`,
    mustHide: ["1092 Hemlock Court", "0044-7719-3", "11/18/1977", "987-65-4352", "828-555-0175"],
  },
  {
    id: "fp-129",
    kind: "short-chat",
    text: "ok the code to the bike lock is 0 4 2 8",
    mustHide: ["0 4 2 8"],
  },
  {
    id: "fp-130",
    kind: "voice-note",
    text: "transcript: hello this is Priya from the clinic calling for Mr Anders, your chart number is 7 7 2 0 4 1 and your next visit is the 12th, please call us on 971-555-0153, thank you",
    mustHide: ["7 7 2 0 4 1", "971-555-0153"],
  },
  {
    id: "fp-131",
    kind: "csv-export",
    text: `lock_name,code,installed_by
Front,4482,Glen
Back,9051,Glen
Shed,1127,Owen`,
    mustHide: ["4482", "9051", "1127"],
  },
  {
    id: "fp-132",
    kind: "markdown-notes",
    text: `## Passwords (old, to be rotated)
| site | user | pass |
|------|------|------|
| bank | tmoreno | Cobble-Fern-7743 |
| email | tmoreno@example.com | Cobble-Fern-7744 |
| tax | tmoreno | Cobble-Fern-7745 |`,
    mustHide: ["Cobble-Fern-7743", "tmoreno@example.com", "Cobble-Fern-7744", "Cobble-Fern-7745"],
  },
  {
    id: "fp-133",
    kind: "careless-typing",
    text: "heres my dl AB-3320-1145 and exp is fine. phone 435-555-0187",
    mustHide: ["AB-3320-1145", "435-555-0187"],
  },
  {
    id: "fp-134",
    kind: "ocr-scan",
    text: `INVO1CE
Bill to: Cassandra Whitlock
Pay by transfer: IBAN GB29 NWBK 6016 1331 9268 19
Ref: Customer 66-1l-02
Cust. e-mail: cwhitlock@example.org`,
    mustHide: ["GB29 NWBK 6016 1331 9268 19", "cwhitlock@example.org"],
  },
  {
    id: "fp-135",
    kind: "long-mail",
    text: `Subject: tax stuff for the accountant

Hello Geoffrey,

Everything you asked for is below, in the order of your checklist.

1. Me: Philomena Strand, born 07/11/1969, SSN 987-65-4313
2. Spouse: Anders Strand, born 04/23/1967, SSN 987-65-4314
3. Dependents: Liv, SSN 987-65-4315, born 2009
4. Address: 18 Sandpiper Bend
5. Bank for the refund: routing 124003116, account 7001884420
6. Last year's IRS identity PIN: 553120
7. Health plan: policy 30-77-4412-9

I also found two 1099s in the drawer that I will scan tomorrow.

You can reach me on 360-555-0166 or at p.strand@example.com.

Thanks so much,
Phil`,
    mustHide: [
      "07/11/1969",
      "987-65-4313",
      "04/23/1967",
      "987-65-4314",
      "987-65-4315",
      "18 Sandpiper Bend",
      "124003116",
      "7001884420",
      "553120",
      "30-77-4412-9",
      "360-555-0166",
      "p.strand@example.com",
    ],
  },
  {
    id: "fp-136",
    kind: "short-chat",
    text: "forgot, whats the locker pin again?  its 3915 i think",
    mustHide: ["3915"],
  },
  {
    id: "fp-137",
    kind: "html-source",
    text: `<div class="receipt">
  <h3>Thanks, Lionel!</h3>
  <p>Paid with Mastercard ending 4444 (2223 0031 2200 3222)</p>
  <p>Delivery to 9 Foxglove Row</p>
  <p>Questions? 614-555-0131</p>
</div>`,
    mustHide: ["2223 0031 2200 3222", "9 Foxglove Row", "614-555-0131"],
  },
  {
    id: "fp-138",
    kind: "voice-note",
    text: "alright for the notes: login, daniel dot ruiz at example dot com is daniel.ruiz@example.com, password sunflower, capital S, nineteen ninety nine exclamation, Sunflower1999!",
    mustHide: ["daniel.ruiz@example.com", "Sunflower1999!"],
  },
  {
    id: "fp-139",
    kind: "config-file",
    text: `OPENAI_COMPAT_KEY=sk-demo-Lm8Zq2XvT7wRc4NbK1HdJ9Ya5Fp3
DATABASE_URL=postgres://app:Basalt-Pine-2208@db.example.com:5432/shop
PORT=8080`,
    mustHide: ["sk-demo-Lm8Zq2XvT7wRc4NbK1HdJ9Ya5Fp3", "Basalt-Pine-2208"],
  },
  {
    id: "fp-140",
    kind: "form",
    text: `CLASS REUNION RSVP
Name: Barnaby Quist
Maiden/former name: n/a
Email: barnaby.q@example.com
Phone: 616-555-0182
Current address: 330 Windward Pass
Dietary notes: vegetarian
Birthday: 09/21/1976`,
    mustHide: ["barnaby.q@example.com", "616-555-0182", "330 Windward Pass", "09/21/1976"],
  },
  {
    id: "fp-141",
    kind: "careless-typing",
    text: "pls note new ssn on file 987-65-4380 and the old one was 987-65-4381, dont mix up",
    mustHide: ["987-65-4380", "987-65-4381"],
  },
  {
    id: "fp-142",
    kind: "short-chat",
    text: "My email changed: sienna.vo@example.org. Old one is dead.",
    mustHide: ["sienna.vo@example.org"],
  },
  {
    id: "fp-143",
    kind: "ocr-scan",
    text: `MORTGAGE STATEMENT
Borr0wer: Octavia Pemberton
Loan number: 0O77-4419-8821
Property: 7O Heather Glen
Payoff acct: ACH 4 4 O 1 8 8 3 0 2 1`,
    mustHide: ["0O77-4419-8821", "7O Heather Glen", "4 4 O 1 8 8 3 0 2 1"],
  },
  {
    id: "fp-144",
    kind: "email-headers",
    text: `From: "Gus Pellegrino" <gus.p@example.com>
To: office@example.org
Subject: invoice question
X-Originating-IP: [198.51.100.23]
Reply-To: gus.p+billing@example.com
Phone-in-signature: 718-555-0180`,
    mustHide: ["gus.p@example.com", "office@example.org", "gus.p+billing@example.com", "718-555-0180"],
  },
  {
    id: "fp-145",
    kind: "long-mail",
    text: `Hi Aunt Cora,

I'm sitting at the airport so I'll be quick, but I wanted to write down the house stuff before I forget.

The sitter comes Tuesday and Friday. She needs:
- the alarm code, 7391
- the Wi-Fi password, "greenfinch-hill-24"
- the key to the shed (the lock opens with 0517)

Medication list is on the fridge. The vet's number is 207-555-0133 and the vet account is under my name with client ID VC-5530.

My flight is at 6, I land at 11 their time. I'll text when I land. In an emergency, my husband's cell is 207-555-0134.

The house address for the cab, if she needs it: 23 Wharf Lane.

Love you!
Fiona`,
    mustHide: [
      "7391",
      "greenfinch-hill-24",
      "0517",
      "207-555-0133",
      "VC-5530",
      "207-555-0134",
      "23 Wharf Lane",
    ],
  },
  {
    id: "fp-146",
    kind: "voice-note",
    text: "reminder: the safe combo is left 22, right 8, left 41. And the house number is 1810 Stonegate Ridge.",
    mustHide: ["left 22, right 8, left 41", "1810 Stonegate Ridge"],
  },
  {
    id: "fp-147",
    kind: "csv-export",
    text: `tenant,unit,ssn,deposit_acct
Pruett,2A,987-65-4333,3300184472
Nwosu,2B,987-65-4334,3300184473
Larkin,3A,987-65-4336,3300184474`,
    mustHide: [
      "987-65-4333",
      "3300184472",
      "987-65-4334",
      "3300184473",
      "987-65-4336",
      "3300184474",
    ],
  },
  {
    id: "fp-148",
    kind: "html-source",
    text: `<noscript>
  <img src="https://track.example.com/p.gif?uid=u7731&em=cy.rowe@example.com&ph=3175550148">
</noscript>`,
    mustHide: ["cy.rowe@example.com"],
  },
  {
    id: "fp-149",
    kind: "careless-typing",
    text: "newpass is  Mountain--Pass--808  (two dashes each) ok?",
    mustHide: ["Mountain--Pass--808"],
  },
  {
    id: "fp-150",
    kind: "form",
    text: `ACH PAYMENT AUTHORIZATION
Customer: Thaddeus Boyle
Bank name: Riverbend Trust
ABA: 053000196
Checking: 90017738204
Authorizing phone: 919-555-0111
Signature on file: yes`,
    mustHide: ["053000196", "90017738204", "919-555-0111"],
  },
  {
    id: "fp-151",
    kind: "long-mail",
    text: `Subject: Insurance renewal - corrections needed

Dear Ms. Vandermeer,

Thank you for the renewal packet. I checked it against my records and found a few errors. Please correct them before I sign.

- My date of birth is printed as 05/14/1966. It should be 05/04/1966.
- The garaging address is shown as 118 Sable Court. We moved; it is now 640 Coral Reef Way.
- The driver license listed for my son is wrong. His is K3350-77412-90018.
- My policy number in the footer is HO-2230-6671, but your letter calls it HO-2230-6617. Which one is right?

For the premium I would like to pay from the new account: routing 267084131, account 8820017345.

If you need to talk it through, call my cell, 727-555-0123, in the evening.

With thanks,
Raymond Okonkwo-Hale`,
    mustHide: [
      "05/04/1966",
      "640 Coral Reef Way",
      "K3350-77412-90018",
      "HO-2230-6671",
      "HO-2230-6617",
      "267084131",
      "8820017345",
      "727-555-0123",
    ],
  },
  {
    id: "fp-152",
    kind: "short-chat",
    text: "Need the pass for the guest wifi? it's Marigold-Gate-19. Don't give it to the neighbors.",
    mustHide: ["Marigold-Gate-19"],
  },
  {
    id: "fp-153",
    kind: "json-log",
    text: `{"event":"signup","email":"theo.lindgren@example.com","dob":"1999-04-02","phone":"+1 415 555 0171","address":"88 Bayberry Lane"}
{"event":"verify","code":"482913","email":"theo.lindgren@example.com"}`,
    mustHide: ["theo.lindgren@example.com", "1999-04-02", "88 Bayberry Lane", "482913"],
  },
  {
    id: "fp-154",
    kind: "ocr-scan",
    text: `Ernployee Informati0n
Last: Delacroix  First: Marguerite
S.S.N. 987 65 43 l7
Born 03 / 30 / 1982
Home 22 Lavender Street
Cell (4l5) 555-0l52`,
    mustHide: ["987 65 43 l7", "03 / 30 / 1982", "22 Lavender Street", "(4l5) 555-0l52"],
  },
  {
    id: "fp-155",
    kind: "voice-note",
    text: "yo, it's Marcus, Wi-Fi at the studio, network Basement7, password is capital B, a, s, e, then 2 0 2 5 bang, Base2025!, also door buzzer 14 code 3 7 7 0",
    mustHide: ["Base2025!", "3 7 7 0"],
  },
  {
    id: "fp-156",
    kind: "html-source",
    text: `<table class="members">
  <tr><td>Olga Ferreira</td><td>olga.f@example.com</td><td>815-555-0138</td></tr>
  <tr><td>Piers Langley</td><td>piers.l@example.org</td><td>815-555-0139</td></tr>
</table>`,
    mustHide: ["olga.f@example.com", "815-555-0138", "piers.l@example.org", "815-555-0139"],
  },
  {
    id: "fp-157",
    kind: "careless-typing",
    text: "hey this is the 2nd card 4012888888881881 use it if the first fails, cvv i'll text. also ship to 12 Dunmore Ave",
    mustHide: ["4012888888881881", "12 Dunmore Ave"],
  },
  {
    id: "fp-158",
    kind: "config-file",
    text: `apiVersion: v1
kind: Secret
metadata:
  name: shop-secrets
stringData:
  DB_PASSWORD: Copper-Lantern-5091
  JWT_SECRET: jw_demo_Xc9Lm2Qz7VwT4bRn1HaYp6
  ADMIN_EMAIL: root@example.com`,
    mustHide: ["Copper-Lantern-5091", "jw_demo_Xc9Lm2Qz7VwT4bRn1HaYp6", "root@example.com"],
  },
  {
    id: "fp-159",
    kind: "form",
    text: `ORGAN DONOR REGISTRATION
Full name: Imelda Strickland
DOB: 04/12/1958
Driver license: T-4412-8800-1
Address: 9 Coventry Place
Phone: 702-555-0104
Next of kin: Bruno Strickland, 702-555-0105`,
    mustHide: ["04/12/1958", "T-4412-8800-1", "9 Coventry Place", "702-555-0104", "702-555-0105"],
  },
  {
    id: "fp-160",
    kind: "short-chat",
    text: "Door code is 2 7 1 8 2 8, same as e. Please come after 5.",
    mustHide: ["2 7 1 8 2 8"],
  },
  {
    id: "fp-161",
    kind: "long-mail",
    text: `Hi Neil,

Here is the info for the new office manager so you can set her up on everything.

Name: Gwendolyn Aldous
Start date: next Monday
Desk phone: 646-555-0114
Personal mobile (for the on-call list): 646-555-0115
Home: 41 Raven Street, apt 5
Employee ID: 90-4417

Accounts to create:
- Email: gwendolyn.aldous@example.com
- VPN: temp password Plum-Harbor-4410
- Printer: PIN 2210
- Supplier portal: use the shared login, shared@example.org, password Teal-Anchor-83

Parking permit is P-20871.

Don't forget the badge photo. She'll be in by 8:30.

Thanks!
Yolanda`,
    mustHide: [
      "646-555-0114",
      "646-555-0115",
      "41 Raven Street",
      "90-4417",
      "gwendolyn.aldous@example.com",
      "Plum-Harbor-4410",
      "2210",
      "shared@example.org",
      "Teal-Anchor-83",
      "P-20871",
    ],
  },
  {
    id: "fp-162",
    kind: "csv-export",
    text: `donor,gift,card,exp,email
Alder,50,4111111111111111,12/27,alder@example.com
Birch,100,5500000000000004,03/28,birch@example.org
Cedar,25,340000000000009,07/26,cedar@example.com`,
    mustHide: [
      "4111111111111111",
      "alder@example.com",
      "5500000000000004",
      "birch@example.org",
      "340000000000009",
      "cedar@example.com",
    ],
  },
  {
    id: "fp-163",
    kind: "voice-note",
    text: "it's Veronica, calling about order number, hold on, ZX-77120-A, and I'd like it sent to 5 Kingfisher Court rather than the billing one, phone 603-555-0129",
    mustHide: ["5 Kingfisher Court", "603-555-0129"],
  },
  {
    id: "fp-164",
    kind: "careless-typing",
    text: "login ok? user=aperez pass=letmein-2k25-ok  email=a.perez@example.org",
    mustHide: ["letmein-2k25-ok", "a.perez@example.org"],
  },
  {
    id: "fp-165",
    kind: "html-source",
    text: `<form id="loginForm">
  <input name="username" value="sgarrity">
  <input name="password" type="password" value="Quartz!Bridge71">
  <input name="remember" type="checkbox" checked>
</form>`,
    mustHide: ["Quartz!Bridge71"],
  },
  {
    id: "fp-166",
    kind: "markdown-notes",
    text: `**Insurance cards**
- Auto: AU-44-120-8873 (policy), phone 800-555-0143
- Renters: RN-9981-203
- Health: member 7TQ4-F78-RT23, group 0044112

Safe in the hall closet - code 36-12-48`,
    mustHide: ["AU-44-120-8873", "800-555-0143", "RN-9981-203", "7TQ4-F78-RT23", "36-12-48"],
  },
  {
    id: "fp-167",
    kind: "ocr-scan",
    text: `Patient Intake
Narne: Lazarus Fenn
D0B: O8/O1/1945
SSN: 987-65-4358
Ins. Id: UH-7731-O88
Phone: 213-555-Ol92`,
    mustHide: ["O8/O1/1945", "987-65-4358", "UH-7731-O88", "213-555-Ol92"],
  },
  {
    id: "fp-168",
    kind: "short-chat",
    text: "she moved. now 5502 Vineyard Terrace, text 805-555-0145",
    mustHide: ["5502 Vineyard Terrace", "805-555-0145"],
  },
  {
    id: "fp-169",
    kind: "form",
    text: `ONLINE BANKING ENROLLMENT
Name: Adelaide Frost
Account no.: 4470918823
Debit card: 4263 9826 4026 9299
Debit PIN chosen: 8341
Mobile: 330-555-0116
Security word: tangerine`,
    mustHide: ["4470918823", "4263 9826 4026 9299", "8341", "330-555-0116"],
  },
  {
    id: "fp-170",
    kind: "config-file",
    text: `[mqtt]
broker = mqtt.example.com
username = sensor-hub
password = Frostbite_Alpaca_6612
client_cert = /etc/hub/cert.pem

[owner]
contact = fiona.reid@example.org`,
    mustHide: ["Frostbite_Alpaca_6612", "fiona.reid@example.org"],
  },
  {
    id: "fp-171",
    kind: "voice-note",
    text: "kids pickup note. if I'm late the school wants the password, it's rainbow. The emergency card number is EC-229014 and Grandma's phone is 541-555-0170",
    mustHide: ["EC-229014", "541-555-0170"],
  },
  {
    id: "fp-172",
    kind: "email-headers",
    text: `To: payroll@example.com
From: Sunil Mehra <sunil.mehra@example.org>
Subject: update my details
X-Mailer: MobileMail 4.2

New bank: acct 6600128493 routing 121000358
New address: 319 Bluebell Lane`,
    mustHide: ["payroll@example.com", "sunil.mehra@example.org", "6600128493", "121000358", "319 Bluebell Lane"],
  },
  {
    id: "fp-173",
    kind: "careless-typing",
    text: "insurance id is 'ZK 331 902 118'. and ph. 954-555-0138. sory abt typing on phone",
    mustHide: ["ZK 331 902 118", "954-555-0138"],
  },
  {
    id: "fp-174",
    kind: "long-mail",
    text: `Subject: Info for your records - Grandpa

Dear Naomi,

You asked me to put things in writing, so here it is. Please keep this somewhere safe and do not forward it.

My full name is Abraham Leventhal. I was born on 08/17/1938. My social security number is 987-65-4326, my Medicare number is 2AB7-KJ9-TT41.

My checking account at Harborview Bank is 7782014456. The routing number is 044000037. The savings account number is 7782014457.

My house is at 1 Old Orchard Road. The alarm code is 1938. The spare key is with the Hendersons, 2 doors down, phone 973-555-0183.

My attorney is Mr. Birkin. His office number is 973-555-0184.

I log in to my email, abe.leventhal@example.com, with the password Redwood-Anchor-1938-OK.

I love you very much.
Grandpa`,
    mustHide: [
      "08/17/1938",
      "987-65-4326",
      "2AB7-KJ9-TT41",
      "7782014456",
      "044000037",
      "7782014457",
      "1 Old Orchard Road",
      "1938",
      "973-555-0183",
      "973-555-0184",
      "abe.leventhal@example.com",
      "Redwood-Anchor-1938-OK",
    ],
  },
  {
    id: "fp-175",
    kind: "csv-export",
    text: `user,temp_password,must_change
rhale,Ember-Oak-2210,yes
kwong,Ember-Oak-2211,yes
spetrov,Ember-Oak-2212,yes`,
    mustHide: ["Ember-Oak-2210", "Ember-Oak-2211", "Ember-Oak-2212"],
  },
  {
    id: "fp-176",
    kind: "short-chat",
    text: "its under the name Benton, confirmation 4482-QX-1190, passport # 7714420981",
    mustHide: ["7714420981"],
  },
  {
    id: "fp-177",
    kind: "html-source",
    text: `<span class="field" data-field="dob">02/29/1980</span>
<span class="field" data-field="ssn">987-65-4372</span>
<span class="field" data-field="license">M-5517-2204-8</span>`,
    mustHide: ["02/29/1980", "987-65-4372", "M-5517-2204-8"],
  },
  {
    id: "fp-178",
    kind: "voice-note",
    text: "hello this is Alberto Fisk, I'm calling to confirm the wire. Beneficiary account 8 8 1 0 0 3 7 4 4 1, bank code zero seven one zero zero zero zero one three, callback 773-555-0125",
    mustHide: ["8 8 1 0 0 3 7 4 4 1", "773-555-0125"],
  },
  {
    id: "fp-179",
    kind: "form",
    text: `NEW PATIENT - VETERINARY
Owner: Odalys Brennan
Address: 705 Hickory Bend
Phone: 936-555-0177
Email: odalys.b@example.org
Pet: Mochi (cat)
Pet microchip: 985112004417733
Owner DOB: 05/05/1981`,
    mustHide: ["705 Hickory Bend", "936-555-0177", "odalys.b@example.org", "985112004417733", "05/05/1981"],
  },
  {
    id: "fp-180",
    kind: "careless-typing",
    text: "heres the wire info ok? bank Citywide acct no. 66 1 0 2 7 7 4 1 8 / routing 0 2 1 2 0 0 0 2 5",
    mustHide: ["66 1 0 2 7 7 4 1 8", "0 2 1 2 0 0 0 2 5"],
  },
  {
    id: "fp-181",
    kind: "config-file",
    text: `[client]
user=backup
password='Slate-Meadow#2217'
host=db2.example.com

[mysqldump]
quick`,
    mustHide: ["Slate-Meadow#2217"],
  },
  {
    id: "fp-182",
    kind: "ocr-scan",
    text: `BIRTH CERT1FICATE (copy)
Chi1d: Ottilie Marsh
Date of birth: Ju1y 4, 2O19
Cert. no.: 1O7-19-88421
Parents res1dence: 52 Cobblestone Drive`,
    mustHide: ["1O7-19-88421", "52 Cobblestone Drive"],
  },
  {
    id: "fp-183",
    kind: "short-chat",
    text: "can u forward to my work mail ellie.park@example.com i can't get into the other",
    mustHide: ["ellie.park@example.com"],
  },
  {
    id: "fp-184",
    kind: "long-mail",
    text: `From: Brigitte Novak <brigitte.novak@example.org>
To: Facilities
Subject: Contractor access - Thursday

Hello,

The HVAC contractors arrive Thursday at 7. Please give them access to the following:

- Main entrance, keypad code 6402 (changes Friday)
- Roof hatch key, in the lockbox, combination 0315
- Mechanical room, badge 77-1204 (temporary)

Their lead is Pavel, phone 612-555-0161. The company's work order is WO-2025-04417.

They will need Wi-Fi to download manuals: network "Vendors", password "ductwork-guest-22".

If anyone has questions about the schedule, they can call me at 612-555-0162. The site address for the paperwork is 2000 Industrial Way, Building C.

Thank you,
Brigitte`,
    mustHide: [
      "brigitte.novak@example.org",
      "6402",
      "0315",
      "77-1204",
      "612-555-0161",
      "WO-2025-04417",
      "ductwork-guest-22",
      "612-555-0162",
      "2000 Industrial Way",
    ],
  },
  {
    id: "fp-185",
    kind: "voice-note",
    text: "so the thing I need you to remember is the dentist is Dr. Okonkwo, patient number 5 5 9 0 1, my birthday is February twelfth nineteen seventy four, 02/12/1974, and they have my old number so give them 678-555-0172",
    mustHide: ["5 5 9 0 1", "02/12/1974", "678-555-0172"],
  },
  {
    id: "fp-186",
    kind: "json-log",
    text: `{"action":"password_change","user":"kmoreau","new_password":"Pewter-Vine-3374","at":"2025-03-02T18:40:11Z"}
{"action":"mfa_backup","user":"kmoreau","codes":["83194027","55208841","90317762"]}`,
    mustHide: ["Pewter-Vine-3374", "83194027", "55208841", "90317762"],
  },
  {
    id: "fp-187",
    kind: "careless-typing",
    text: "birhtday 5-30-1985 , dl # F5503-22190-77814 , cell 3O3-555-0122 (letter O)",
    mustHide: ["5-30-1985", "F5503-22190-77814", "3O3-555-0122"],
  },
  {
    id: "fp-188",
    kind: "markdown-notes",
    text: `### Garage / shed
Code to the side gate: 4 7 0 1
Code to the shed padlock: 2260
Neighbor with spare key: Marlow, 14 Beech Street`,
    mustHide: ["4 7 0 1", "2260", "14 Beech Street"],
  },
  {
    id: "fp-189",
    kind: "form",
    text: `STUDENT LOAN SERVICING - UPDATE
Borrower: Chidi Eze
Loan account: SL-0044-7718-02
SSN: 987-65-4395
Date of birth: 10/10/1996
Email: chidi.eze@example.com
Mobile: 346-555-0153
Mailing: 8 Granary Square, Flat 2`,
    mustHide: [
      "SL-0044-7718-02",
      "987-65-4395",
      "10/10/1996",
      "chidi.eze@example.com",
      "346-555-0153",
      "8 Granary Square",
    ],
  },
  {
    id: "fp-190",
    kind: "short-chat",
    text: "sign in w/ code 718 404 then enter pin 9027",
    mustHide: ["9027"],
  },
  {
    id: "fp-191",
    kind: "html-source",
    text: `<pre id="debug">
HTTP/1.1 200 OK
Set-Cookie: sid=sess_Jm4Xz9Lq2VwT7cRb8Nh1; Path=/
X-Api-Key: ak_demo_Qd6Wp3Lm9ZvX2tRc5Bn8
</pre>`,
    mustHide: ["sess_Jm4Xz9Lq2VwT7cRb8Nh1", "ak_demo_Qd6Wp3Lm9ZvX2tRc5Bn8"],
  },
  {
    id: "fp-192",
    kind: "voice-note",
    text: "it's about the loan, my number on the file is LN 2208 4471, and my social ends in 4 3 9 8 but you'll want the whole thing, 987-65-4398, and I was born 11/11/1971, call 2 1 2 5 5 5 0 1 8 6",
    mustHide: ["LN 2208 4471", "987-65-4398", "11/11/1971"],
  },
  {
    id: "fp-193",
    kind: "csv-export",
    text: `ticket,requester,callback,address
T-9001,L. Sandoval,505-555-0151,66 Mesquite Trail
T-9002,R. Ibekwe,505-555-0152,1204 Prickly Pear Road
T-9003,H. Strom,505-555-0153,7 Yucca Flat`,
    mustHide: [
      "505-555-0151",
      "66 Mesquite Trail",
      "505-555-0152",
      "1204 Prickly Pear Road",
      "505-555-0153",
      "7 Yucca Flat",
    ],
  },
  {
    id: "fp-194",
    kind: "ocr-scan",
    text: `Check #1O42
Pay to: Jasper Dane          $ 350.OO
Account no. 5 5 8 O 1 2 7 7 4
Routing 1O1OOO695
Memo: rent`,
    mustHide: ["5 5 8 O 1 2 7 7 4", "1O1OOO695"],
  },
  {
    id: "fp-195",
    kind: "careless-typing",
    text: "adding card: 6011-0009-9013-9424 exp 04/28 billing 6 Hawthorn Gardens",
    mustHide: ["6011-0009-9013-9424", "6 Hawthorn Gardens"],
  },
  {
    id: "fp-196",
    kind: "config-file",
    text: `[Service]
Environment="WEBHOOK_SECRET=whsec_demo_Lp7Xz2Qm9VwT4cRb1NhYa6"
Environment="ADMIN_TOKEN=Jade-Falcon-4417"
ExecStart=/usr/local/bin/hook-listener`,
    mustHide: ["whsec_demo_Lp7Xz2Qm9VwT4cRb1NhYa6", "Jade-Falcon-4417"],
  },
  {
    id: "fp-197",
    kind: "long-mail",
    text: `Hi Dr. Whitfield,

I hope you are well. I'm following up on the lab results from last week and also want to confirm my details have been updated, since I switched plans.

Name: Esperanza Villanueva
Date of birth: 03/03/1964
New plan member ID: WK-8821-4403-7
Group number: 44-3318
Pharmacy: Corner Rx, rewards number 4402 8817 0023
Phone: 559-555-0140
Home address: 913 Almond Grove Road

Could you also confirm which pharmacy has my refill? I don't want to go to the wrong one again.

One more thing: the patient portal locked me out, and the helpdesk said they would send a code to my email, esperanza.v@example.org, but it has not come.

Gracias,
Esperanza`,
    mustHide: [
      "03/03/1964",
      "WK-8821-4403-7",
      "44-3318",
      "4402 8817 0023",
      "559-555-0140",
      "913 Almond Grove Road",
      "esperanza.v@example.org",
    ],
  },
  {
    id: "fp-198",
    kind: "short-chat",
    text: "Landline 570-555-0166. If no answer try 570-555-0167.",
    mustHide: ["570-555-0166", "570-555-0167"],
  },
  {
    id: "fp-199",
    kind: "form",
    text: `NOTARY LOG ENTRY
Signer: Prudence Haverford
ID presented: State ID no. 0771-3342-90
ID DOB: 06/06/1960
Signer address: 3 Brambling Close
Document: power of attorney
Signer SSN (on doc): 987-65-4384`,
    mustHide: ["0771-3342-90", "06/06/1960", "3 Brambling Close", "987-65-4384"],
  },
  {
    id: "fp-200",
    kind: "voice-note",
    text: "last one, the code for the pool gate is 9 1 6 2, the alarm is armed with 4 4 0 8, and the owner is Mr Lindqvist, 4 Seabird Way, phone 727-555-0198",
    mustHide: ["9 1 6 2", "4 4 0 8", "4 Seabird Way", "727-555-0198"],
  },
];
