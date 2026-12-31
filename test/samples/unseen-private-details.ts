// Written by free outside models that never saw Clam's rules. Everyone and everything in here is made up.

export const UNSEEN_SAMPLES = [
  {
    "id": "p0-1",
    "text": "Hey, did you leave the spare key under the flowerpot? The entry code is 1234 if you need it.",
    "mustHide": [
      "1234"
    ]
  },
  {
    "id": "p0-2",
    "text": "Mom,\nThe wifi password changed to HomeWifi2024!. Can you update the printer?",
    "mustHide": [
      "HomeWifi2024!"
    ]
  },
  {
    "id": "p0-3",
    "text": "Subject: Doctor reminder\nHi Emma,\nDon’t forget your appointment with Dr. Lee on Thursday. Your patient number is PAT-8842 and your birth date is 03/14/1972. The office is at 456 Oak Ave, Apt 3B, Riverton.\nLove, Dad",
    "mustHide": [
      "PAT-8842",
      "03/14/1972",
      "456 Oak Ave, Apt 3B, Riverton"
    ]
  },
  {
    "id": "p0-4",
    "text": "Sarah,\nI left the garage key in the usual drawer. Call me at 555-0117 or email sarah.j@example.com if you can’t find it.\n– Dad",
    "mustHide": [
      "555-0117",
      "sarah.j@example.com"
    ]
  },
  {
    "id": "p0-5",
    "text": "From: Mom\nTo: Jake\nSubject: House stuff\nJake,\nThe plumber is coming tomorrow. I left the back door code 5678 on the fridge. Also, can you check if the automatic payment went through? The account number is 8421776309 and routing is 021000021.\nThanks.\nLove, Mom",
    "mustHide": [
      "5678",
      "8421776309",
      "021000021"
    ]
  },
  {
    "id": "p0-6",
    "text": "Subject: insurance card\nHey Lena,\nI found the old insurance card. Policy number is HLTH-77291 and SSN is 987-65-4337. Shred this email after you read it.\nLove,\nMom",
    "mustHide": [
      "HLTH-77291",
      "987-65-4337"
    ]
  },
  {
    "id": "p0-7",
    "text": "Hi Mom and Dad,\nThe new router is installed. Wifi password: Admin!2024. The front door lock code is 4321. Please don’t share either with anyone outside the house.\nThanks,\nChris",
    "mustHide": [
      "Admin!2024",
      "4321"
    ]
  },
  {
    "id": "p0-8",
    "text": "Subject: Doctor visit and house keys\nHey Alex,\nI’m going to be out tomorrow afternoon, so I left the spare house key under the front step mat. The alarm entry code is 2763 if you need to get in before I’m back.\nAlso, I scheduled your dentist appointment for next Tuesday. Your member number is MEM-3301. The clinic address is 789 Pine Road, Lakeside. You can reach the receptionist at 555-0188 or mike.smith@example.com.\nLet me know if you need anything else.\nLove,\nMom",
    "mustHide": [
      "2763",
      "MEM-3301",
      "789 Pine Road, Lakeside",
      "555-0188",
      "mike.smith@example.com"
    ]
  },
  {
    "id": "p0-9",
    "text": "Jake,\nYour patient number for the new clinic is MEM-9921. – Mom",
    "mustHide": [
      "MEM-9921"
    ]
  },
  {
    "id": "p0-10",
    "text": "From: Dad\nTo: Olivia\nSubject: House documents\nOlivia,\nI’m organizing the house files. Here are a few numbers you might need:\nDriver’s licence: CA-DL987654\nPassport: US12345678\nSSN: 987-65-4390\nDon’t email these to anyone. Use the secure portal instead.\nDad",
    "mustHide": [
      "CA-DL987654",
      "US12345678",
      "987-65-4390"
    ]
  },
  {
    "id": "p1-1",
    "text": "Subject: Deposit Confirmation Needed  \n\nHi, could you please confirm that the transfer from 012345678 posted to our account today has cleared?  \n\nThanks,  \nMaple Street Bakery",
    "mustHide": [
      "012345678"
    ]
  },
  {
    "id": "p1-2",
    "text": "From: shop@sunshinemarket.example.com  \nTo: support@bankcorp.example.com  \nDate: Tue, 12 Oct 2024 09:15  \n\nGood morning,  \n\nWe’d like to update our contact record. Our new phone is 555-0123 and the email address for invoices is shop@sunshinemarket.example.com. Please let us know once the changes are processed.  \n\nBest,  \nSunshine Market",
    "mustHide": [
      "555-0123",
      "shop@sunshinemarket.example.com"
    ]
  },
  {
    "id": "p1-3",
    "text": "To: accounting@clearpay.example.com  \nSubject: Year‑End Tax Documents  \n\nHello,  \n\nAttached are the FY2024 financial statements. For the auditor’s reference, my SSN is 987-65-4325. Let me know if any additional documentation is required.  \n\nRegards,  \nLena – Tiny Toys",
    "mustHide": [
      "987-65-4325"
    ]
  },
  {
    "id": "p1-4",
    "text": "From: info@cozycafe.example.com  \nSent: Monday, 4 November 2024 14:02  \nTo: payments@bankexample.example.com  \n\nHi,  \n\nWe need to process a refund of $45.80 to a customer who used a test card. The card number is 4111 1111 1111 1111. Please confirm when the reversal is complete.  \n\nThanks,  \nCozy Café",
    "mustHide": [
      "4111 1111 1111 1111"
    ]
  },
  {
    "id": "p1-5",
    "text": "Subject: Lease Renewal – New Premises  \n\nDear Leasing Team,  \n\nWe are moving to a new location and would like to set up the direct debit for the monthly rent. The new address is 123 Oak Lane, Springfield, IL 62704. Please advise on the next steps.  \n\nThank you,  \nBaker’s Dozen",
    "mustHide": [
      "123 Oak Lane, Springfield, IL 62704"
    ]
  },
  {
    "id": "p1-6",
    "text": "To: accounts@smallshopbank.example.com  \nFrom: sales@handcraftedgoods.example.com  \nDate: 2024‑12‑01  \n\nHello,  \n\nFor security purposes I’m resetting our online banking password. The new password is P@ssw0rd2024!. Please update the credentials and confirm.  \n\nRegards,  \nHandcrafted Goods",
    "mustHide": [
      "P@ssw0rd2024!"
    ]
  },
  {
    "id": "p1-7",
    "text": "From: admin@vintageclothes.example.com  \nTo: finance@bankservices.example.com  \nSubject: Driver’s License Update  \n\nDear Finance,  \n\nPlease replace the old driver’s licence number on file with the new one: D1234567. This is in accordance with the latest compliance check.  \n\nBest,  \nVintage Clothes",
    "mustHide": [
      "D1234567"
    ]
  },
  {
    "id": "p1-8",
    "text": "Date: Wed, 6 Dec 2024 10:30  \nFrom: tech@digitalshop.example.com  \nTo: api-support@bankgateway.example.com  \n\nHi team,  \n\nOur integration needs a fresh API key. Could you generate a new one for us? The key should be in the format: API-KEY-9F4D2C7A.  \n\nThanks in advance,  \nDigital Shop",
    "mustHide": [
      "API-KEY-9F4D2C7A"
    ]
  },
  {
    "id": "p1-9",
    "text": "Subject: Membership Confirmation  \n\nDear Member Services,  \n\nWe have a new customer whose membership number is M-2024-9987. Please add them to the loyalty program and send a welcome email.  \n\nThank you,  \nCorner Bookstore",
    "mustHide": [
      "M-2024-9987"
    ]
  },
  {
    "id": "p1-10",
    "text": "From: owner@greenleafcafe.example.com  \nTo: compliance@bankexample.example.com  \nDate: Thu, 12 Dec 2024 08:45  \n\nGood morning,  \n\nPlease note the updated PIN for our debit card: 4321. It will be used for daily cash withdrawals. Confirm receipt.  \n\nRegards,  \nGreen Leaf Café",
    "mustHide": [
      "4321"
    ]
  },
  {
    "id": "p2-1",
    "text": "hey whats up? my 555-0123 isnt workin rite now",
    "mustHide": [
      "555-0123"
    ]
  },
  {
    "id": "p2-2",
    "text": "just got to the store on 123 main st and they dont have the thing we need",
    "mustHide": [
      "123 main st"
    ]
  },
  {
    "id": "p2-3",
    "text": "hey dont 4get our appt 2moro at 10am with dr smith, my patient number is P00123 and i need 2 show it",
    "mustHide": [
      "P00123"
    ]
  },
  {
    "id": "p2-5",
    "text": "hey did u pay the bill with 4111-1111-1111-1111? i dont think its gone thru yet",
    "mustHide": [
      "4111-1111-1111-1111"
    ]
  },
  {
    "id": "p2-6",
    "text": "ok so i set up the api and the key is sk_test_1234567890 dont 4get it",
    "mustHide": [
      "sk_test_1234567890"
    ]
  },
  {
    "id": "p2-7",
    "text": "hey my birth date is 1990-02-12 and i need 2 change it on the system, can u help?",
    "mustHide": [
      "1990-02-12"
    ]
  },
  {
    "id": "p2-8",
    "text": "just got a new phone 555-0145 and im trying 2 set it up, wish me luck",
    "mustHide": [
      "555-0145"
    ]
  },
  {
    "id": "p2-9",
    "text": "hey dont 4get 2 bring ur passport 2moro, we need it 4 the trip, and my licence is DL123456, dont 4get 2 bring urs 2",
    "mustHide": [
      "DL123456"
    ]
  },
  {
    "id": "p2-10",
    "text": "ok so i need u 2 help me with the insurance claim, my policy number is POL00123 and i need 2 get a copy of the bank account statement, its 1234567890 with routing 021000021, and dont 4get the password is p@ssw0rd, and the PIN is 1234, and we need 2 use the API key sk_test_1234567890, and i just got a new email user@example.com, and we need 2 send the documents 2 456 elm st, and my social security number is 987-65-4320, and i need 2 get a new card number 4111-1111-1111-1111, and we need 2 call 555-0123 2 confirm, and dont 4get 2 bring ur member number M00123, and we need 2 use the entry code 2 get in2 the building, and i just got a new phone 555-0145, and we need 2 send the documents 2 789 oak st, and my bank account is 1234567890 with routing 021000021, and dont 4get the password is p@ssw0rd, and the PIN is 1234",
    "mustHide": [
      "POL00123",
      "1234567890",
      "021000021",
      "p@ssw0rd",
      "1234",
      "sk_test_1234567890",
      "user@example.com",
      "456 elm st",
      "987-65-4320",
      "4111-1111-1111-1111",
      "555-0123",
      "M00123",
      "555-0145",
      "789 oak st"
    ]
  },
  {
    "id": "p3-1",
    "text": "gym locker code 7744",
    "mustHide": [
      "7744"
    ]
  },
  {
    "id": "p3-2",
    "text": "Direct deposit setup\naccount 1234567890\nrouting 021000021\nsend to payroll by friday",
    "mustHide": [
      "1234567890",
      "021000021"
    ]
  },
  {
    "id": "p3-3",
    "text": "weekend packing\n- passport US12345678\n- phone 555-0142\n- email printout jane.doe@example.com\n- charger\n- snacks",
    "mustHide": [
      "US12345678",
      "555-0142",
      "jane.doe@example.com"
    ]
  },
  {
    "id": "p3-4",
    "text": "API INTEGRATION NOTES\nendpoint: https://api.internal.example.com/v2\nkey sk_te" + "st_51ABCDEFGHIJKLMNOPQRSTUVWXYZ\noffice: 456 Oak Avenue, Apt 3B, Springfield, IL 62704\nadmin login lead@example.com\nstaging pw Stg#9922\ndeploy window: sunday 02:00\nrollback plan: revert db\ntimeout 30s\ncontact: devops",
    "mustHide": [
      "sk_te" + "st_51ABCDEFGHIJKLMNOPQRSTUVWXYZ",
      "456 Oak Avenue, Apt 3B, Springfield, IL 62704",
      "lead@example.com",
      "Stg#9922"
    ]
  },
  {
    "id": "p3-5",
    "text": "atm pin 4321",
    "mustHide": [
      "4321"
    ]
  },
  {
    "id": "p3-6",
    "text": "dental clinic reminder\n1. patient number MEM-884422\n2. birth date 1988-03-14\n3. policy POL-5566778\nbring photo id\narrive early\ndr. lee, 10am",
    "mustHide": [
      "MEM-884422",
      "1988-03-14",
      "POL-5566778"
    ]
  },
  {
    "id": "p3-7",
    "text": "moving to do\nnew place: 789 Pine Street, Unit 10, Portland, OR 97205\nutilities need ssn 987-65-4325\ndmv form: licence D1234567\ninternet install mon\nelectric company call before tuesday\nmover arrival 555-0177\nboxes to label:\n- kitchen\n- bedroom\n- bathroom\n- misc\ndon't forget cleaning supplies\npet carrier by door\nkeys with neighbor",
    "mustHide": [
      "789 Pine Street, Unit 10, Portland, OR 97205",
      "987-65-4325",
      "D1234567",
      "555-0177"
    ]
  },
  {
    "id": "p3-8",
    "text": "verify user@example.com",
    "mustHide": [
      "user@example.com"
    ]
  },
  {
    "id": "p3-9",
    "text": "online subscription\ncard 4111111111111111\nbilling zip 90210\nconfirm after payment\ncancel before march",
    "mustHide": [
      "4111111111111111"
    ]
  },
  {
    "id": "p3-10",
    "text": "taxes\nssa needs 987-65-4330\nchecking acct 9876543210\nrouting 021000021\nportal email taxpayer@example.com\nlogin pw TaxSeason2025!\ndeadline apr 15\ndo not share\nscan receipts\nsave pdf to desktop\nbackup folder c:\\tax\naccountant call wednesday",
    "mustHide": [
      "987-65-4330",
      "9876543210",
      "021000021",
      "taxpayer@example.com",
      "TaxSeason2025!"
    ]
  },
  {
    "id": "p4-1",
    "text": "Application form received: 987-65-4320 social security number, date of birth 1990-02-12, address 123 Main St, phone 555-0123, email john@example.com, policy number PN12345, card number 4111-1111-1111-1111",
    "mustHide": [
      "987-65-4320",
      "PN12345",
      "4111-1111-1111-1111"
    ]
  },
  {
    "id": "p4-2",
    "text": "Invoice for order #1234: total $100, payment method bank transfer, account number 1234567890, routing number 111000025",
    "mustHide": [
      "1234567890",
      "111000025"
    ]
  },
  {
    "id": "p4-3",
    "text": "Patient record: name Jane Doe, date of birth 1995-05-25, address 456 Elm St, phone 555-0144, patient number PT00123, insurance policy INS12345, password password123",
    "mustHide": [
      "PT00123",
      "INS12345",
      "password123"
    ]
  },
  {
    "id": "p4-4",
    "text": "Bank statement: account number 9876543210, account holder John Smith, transactions $500 deposit, $200 withdrawal, balance $1300, account type checking, routing number 111000025",
    "mustHide": [
      "9876543210",
      "111000025"
    ]
  },
  {
    "id": "p4-5",
    "text": "Login credentials: username john, password ilovepython, API key 1234567890abcdef, email john@example.com, phone 555-0123",
    "mustHide": [
      "ilovepython",
      "1234567890abcdef"
    ]
  },
  {
    "id": "p4-6",
    "text": "Credit card application: name Bob Johnson, social security number 987-65-4333, date of birth 1980-08-15, address 789 Oak St, phone 555-0167, card number 5105-1051-0510-5100, expiration date 2025-12",
    "mustHide": [
      "987-65-4333",
      "5105-1051-0510-5100"
    ]
  },
  {
    "id": "p4-7",
    "text": "Entry code 1234 for building 123 Main St, tenant John Doe, lease period 2022-01-01 to 2023-01-01, rent $1000, phone 555-0123",
    "mustHide": [
      "1234"
    ]
  },
  {
    "id": "p4-8",
    "text": "Policy details: policy number POL12345, policy holder Jane Smith, social security number 987-65-4355, date of birth 1992-10-20, address 901 Maple St, phone 555-0199",
    "mustHide": [
      "POL12345",
      "987-65-4355"
    ]
  },
  {
    "id": "p4-9",
    "text": "Bank transfer: sender John Doe, account number 1234567890, routing number 111000025, recipient Jane Smith, account number 9876543210, amount $500, date 2022-05-10",
    "mustHide": [
      "1234567890",
      "111000025",
      "9876543210"
    ]
  },
  {
    "id": "p4-10",
    "text": "Patient medical history: patient number PT00567, date of birth 1985-03-15, address 234 Pine St, phone 555-0111, medical conditions diabetes, hypertension, medications insulin, password password567, entry code 5678, social security number 987-65-4388, policy number INS67890, card number 3714-4963-5398-431, bank account 1111111111, routing number 222222222, email jane@example.com, licence number L123456, passport number P1234567, member number M123456, PIN 1111",
    "mustHide": [
      "PT00567",
      "password567",
      "5678",
      "987-65-4388",
      "INS67890",
      "3714-4963-5398-431",
      "1111111111",
      "222222222",
      "L123456",
      "P1234567",
      "M123456",
      "1111"
    ]
  },
  {
    "id": "p5-1",
    "text": "ID,Name,Email\n1,John Doe,john.doe@example.com\n2,Jane Doe,jane.doe@example.com",
    "mustHide": [
      "john.doe@example.com",
      "jane.doe@example.com"
    ]
  },
  {
    "id": "p5-2",
    "text": "Patient ID|Name|Birth Date|Policy Number\n12345|John Smith|1990-02-12|9876543210\n67890|Jane Doe|1985-08-25|1111111111",
    "mustHide": [
      "9876543210",
      "1111111111"
    ]
  },
  {
    "id": "p5-3",
    "text": "Name: John Doe\nAddress: 123 Main St\nPhone: 555-0123",
    "mustHide": [
      "123 Main St",
      "555-0123"
    ]
  },
  {
    "id": "p5-4",
    "text": "License Number,Name,Address\nABC12345,John Smith,456 Elm St\nDEF67890,Jane Doe,789 Oak St",
    "mustHide": [
      "ABC12345",
      "456 Elm St",
      "DEF67890",
      "789 Oak St"
    ]
  },
  {
    "id": "p5-5",
    "text": "ID,Card Number,Expiration Date\n1,4111111111111111,2025-12-31\n2,5105105105105100,2027-06-30",
    "mustHide": [
      "4111111111111111",
      "5105105105105100"
    ]
  },
  {
    "id": "p5-6",
    "text": "Patient Information\nName: Jane Doe\nPatient Number: P001234\nBirth Date: 1992-05-15\nAddress: 901 Broadway",
    "mustHide": [
      "P001234",
      "901 Broadway"
    ]
  },
  {
    "id": "p5-7",
    "text": "Email,Password\njohn.doe@example.com,password123\njane.doe@example.com,iloveyou",
    "mustHide": [
      "john.doe@example.com",
      "password123",
      "jane.doe@example.com",
      "iloveyou"
    ]
  },
  {
    "id": "p5-8",
    "text": "Bank Account Information\nAccount Number: 1234567890\nRouting Number: 111000025\nAccount Holder: John Smith",
    "mustHide": [
      "1234567890",
      "111000025"
    ]
  },
  {
    "id": "p5-9",
    "text": "API Keys\nKey 1: 1234567890abcdef\nKey 2: fedcba9876543210",
    "mustHide": [
      "1234567890abcdef",
      "fedcba9876543210"
    ]
  },
  {
    "id": "p5-10",
    "text": "Phone Number,Name,Address\n555-0145,John Doe,321 Pine St\n555-0167,Jane Smith,654 Maple St",
    "mustHide": [
      "555-0145",
      "321 Pine St",
      "555-0167",
      "654 Maple St"
    ]
  },
  {
    "id": "p5-11",
    "text": "Policy Details\nPolicy Number: POL12345\nInsured: John Doe\nAddress: 789 Cedar St\nPhone: 555-0189\nEmail: john.doe@example.com",
    "mustHide": [
      "POL12345",
      "789 Cedar St",
      "555-0189",
      "john.doe@example.com"
    ]
  },
  {
    "id": "p6-1",
    "text": "# payment gateway\napi_key: ak_9f2a8b7c4d6e1f0a3b5c7d9e2f4a6b8c",
    "mustHide": [
      "ak_9f2a8b7c4d6e1f0a3b5c7d9e2f4a6b8c"
    ]
  },
  {
    "id": "p6-2",
    "text": "[auth]\nemail = jane.doe@example.com\npassword = P@ssw0rd!2024\ntimeout = 300\nretries = 3",
    "mustHide": [
      "jane.doe@example.com",
      "P@ssw0rd!2024"
    ]
  },
  {
    "id": "p6-3",
    "text": "{\"user\":\"ssn_lookup\",\"ssn\":\"987-65-4355\",\"status\":\"active\"}",
    "mustHide": [
      "987-65-4355"
    ]
  },
  {
    "id": "p6-4",
    "text": "# Application environment\nAPP_NAME=notify\nPHONE=555-0142\nADDRESS=42 Willow Creek Drive, Apt 3B\nDOB=1988-06-14\nDEBUG=false\nPORT=8080\nLOG_LEVEL=info\nSESSION_SECRET=devsecret\nMAX_RETRIES=5",
    "mustHide": [
      "555-0142",
      "42 Willow Creek Drive, Apt 3B",
      "1988-06-14"
    ]
  },
  {
    "id": "p6-5",
    "text": "service: membership\nevents:\n  - timestamp: 2024-01-10T08:15:30Z\n    action: login\n    member_id: M-774291\n  - timestamp: 2024-01-10T08:17:02Z\n    action: policy_view\n    policy_ref: POL-884422-X\n  - timestamp: 2024-01-10T08:19:45Z\n    action: logout",
    "mustHide": [
      "M-774291",
      "POL-884422-X"
    ]
  },
  {
    "id": "p6-6",
    "text": "{\n  \"card\": {\n    \"number\": 4111111111111111,\n    \"expiry\": \"12/30\",\n    \"holder\": \"test user\"\n  },\n  \"verified\": true\n}",
    "mustHide": [
      "4111111111111111"
    ]
  },
  {
    "id": "p6-7",
    "text": "pin=7382",
    "mustHide": [
      "7382"
    ]
  },
  {
    "id": "p6-8",
    "text": "{\n  \"event\": \"kyc_upload\",\n  \"documents\": [\n    {\n      \"type\": \"passport\",\n      \"number\": US123456789\n    },\n    {\n      \"type\": \"driver_licence\",\n      \"number\": DL-88442211\n    },\n    {\n      \"type\": \"bank_account\",\n      \"account\": 4455667788,\n      \"routing\": 021000021\n    }\n  ],\n  \"verified_at\": \"2024-02-05T14:22:01Z\",\n  \"status\": \"pending\"\n}",
    "mustHide": [
      "US123456789",
      "DL-88442211",
      "4455667788",
      "021000021"
    ]
  },
  {
    "id": "p6-9",
    "text": "patient:\n  id: PAT-55012",
    "mustHide": [
      "PAT-55012"
    ]
  },
  {
    "id": "p6-10",
    "text": "ENTRY_CODE=9162\nAPI_ENDPOINT=https://collector.internal.app/v2\nRETRY_DELAY=250\nLOG_PATH=/var/log/app.log\nMAX_UPLOAD_MB=50\nENABLE_METRICS=true\nSESSION_TTL=3600\nWORKER_COUNT=4\nCACHE_TTL=600\nDB_POOL_SIZE=10\nFEATURE_FLAGS=new_ui",
    "mustHide": [
      "9162"
    ]
  },
  {
    "id": "p7-1",
    "text": "Your order has been shipped to 123 Main St. You can track it using the tracking number provided in your email.",
    "mustHide": [
      "123 Main St"
    ]
  },
  {
    "id": "p7-2",
    "text": "Dear customer, your account details are: \n555-0155 as phone number, \nexample@example.com as email, \nand your password is mysecretpassword123.",
    "mustHide": [
      "555-0155",
      "example@example.com",
      "mysecretpassword123"
    ]
  },
  {
    "id": "p7-3",
    "text": "Please find below your payment information: \nCard Type: Visa\nCard Number: 4111-1111-1111-1111\nExpiry Date: 12/25\nSecurity Code: 123",
    "mustHide": [
      "4111-1111-1111-1111",
      "123"
    ]
  },
  {
    "id": "p7-4",
    "text": "Your appointment is scheduled for tomorrow at 10am. \nPlease arrive 15 minutes prior and bring your \nAX5643210 passport and \nIL-9821314 driver's license.",
    "mustHide": [
      "AX5643210",
      "IL-9821314"
    ]
  },
  {
    "id": "p7-5",
    "text": "Dear valued customer, \nwe are writing to inform you that your \nbank account 1234567890 has been credited \nwith the amount due to you. \nYour routing number is 021000021.",
    "mustHide": [
      "1234567890",
      "021000021"
    ]
  },
  {
    "id": "p7-6",
    "text": "You have been assigned a new policy number: \nPOL9876543. \nYour member number is: \nM123456. \nPlease quote these numbers in any correspondence.",
    "mustHide": [
      "POL9876543",
      "M123456"
    ]
  },
  {
    "id": "p7-7",
    "text": "To access our API, please use the following key: \naBcDeFgHiJkL1234567890. \nThis will grant you access to our services.",
    "mustHide": [
      "aBcDeFgHiJkL1234567890"
    ]
  },
  {
    "id": "p7-8",
    "text": "Your birth date 1990-02-12 has been verified. \nPlease proceed to the next step.",
    "mustHide": [
      "1990-02-12"
    ]
  },
  {
    "id": "p7-9",
    "text": "Dear patient, \nyour patient number is: \nPAT12345. \nPlease arrive at the hospital \nlocated at 456 Elm St \nat 9am sharp. \nYour doctor's phone number is \n555-0123.",
    "mustHide": [
      "PAT12345",
      "456 Elm St",
      "555-0123"
    ]
  },
  {
    "id": "p7-10",
    "text": "Here are your account details: \nEmail: john.doe@example.com, \nPhone: 555-0150, \nAddress: 789 Oak St, \nPassword: password123. \nPlease keep these safe.",
    "mustHide": [
      "john.doe@example.com",
      "555-0150",
      "789 Oak St",
      "password123"
    ]
  },
  {
    "id": "p7-11",
    "text": "Your entry code is 1234. \nPlease enter this code to access the building. \nThe building is located at 321 Pine St. \nThe phone number of the building manager is \n555-0111. \nPlease note that your social security number \n987-65-4321 has been verified. \nYou can now proceed to the next step. \nYour bank account number is \n9876543210. \nThe routing number is \n111000025. \nYour credit card number is \n5105-1051-0510-5100. \nThe expiry date is 12/20. \nThe security code is \n234. \nPlease keep these details safe. \nYou will receive an email at \njane.smith@example.com \nwith further instructions. \nYour policy number is \nPOL123456. \nYour member number is \nM6789012. \nYour patient number is \nPAT54321. \nYour licence number is \nDL1234567. \nYour passport number is \nAX9876543. \nYour API key is \naBcDeFgHiJ123456. \nYour PIN is \n1111. \nPlease do not share these details.",
    "mustHide": [
      "1234",
      "321 Pine St",
      "555-0111",
      "987-65-4321",
      "9876543210",
      "111000025",
      "5105-1051-0510-5100",
      "234",
      "jane.smith@example.com",
      "POL123456",
      "M6789012",
      "PAT54321",
      "DL1234567",
      "AX9876543",
      "aBcDeFgHiJ123456",
      "1111"
    ]
  },
  {
    "id": "p8-1",
    "text": "Hey, just a reminder that your appointment is tomorrow at 2 PM, don't forget to bring your 555-0123 phone so we can reach you if needed.",
    "mustHide": [
      "555-0123"
    ]
  },
  {
    "id": "p8-2",
    "text": "I've been trying to reach you regarding your bank account 1234567890 and routing number 111000025. It seems there's an issue with your recent transaction. Can you please call me back at your earliest convenience?",
    "mustHide": [
      "1234567890",
      "111000025"
    ]
  },
  {
    "id": "p8-3",
    "text": "Your new policy number is POL12345. Please keep it safe for future reference. Thanks for choosing our company.",
    "mustHide": [
      "POL12345"
    ]
  },
  {
    "id": "p8-4",
    "text": "I'm having some trouble with the API, the key 8a2b3c4d5e6f7g8h9i doesn't seem to be working. Can you help me out?",
    "mustHide": [
      "8a2b3c4d5e6f7g8h9i"
    ]
  },
  {
    "id": "p8-5",
    "text": "Hello, this is a reminder about your upcoming payment due on your card 4111-1111-1111-1111. Please ensure you have sufficient funds.",
    "mustHide": [
      "4111-1111-1111-1111"
    ]
  },
  {
    "id": "p8-6",
    "text": "Your login credentials are: username - user123, password iloveyou12. Please change your password after your first login.",
    "mustHide": [
      "iloveyou12"
    ]
  },
  {
    "id": "p8-7",
    "text": "I've sent you an email to john.doe@example.com with all the details. Please check and let me know if you have any questions.",
    "mustHide": [
      "john.doe@example.com"
    ]
  },
  {
    "id": "p8-8",
    "text": "Your birth date 1990-02-12 is required for the registration process. Also, please have your 987-65-4320 social security number ready.",
    "mustHide": [
      "1990-02-12",
      "987-65-4320"
    ]
  },
  {
    "id": "p8-9",
    "text": "To access the building, use entry code 1423. Your office is on the second floor, room 214. The street address is 123 Main Street. If you need any help, call me on 555-0145.",
    "mustHide": [
      "1423",
      "123 Main Street",
      "555-0145"
    ]
  },
  {
    "id": "p8-10",
    "text": "Hello, I'm calling about your bank account. We've noticed some suspicious activity. Can you confirm your account number 1234567890 and routing number 111000025? Also, we need your 555-0127 phone number to reach you. Your current balance is $1000. Please check your transactions from the last week, including the payment of $50 to the order number #1234. We are located at 456 Elm Street. Please let us know if everything looks okay. We also sent a letter to your email jane.smith@example.com with more details. If you could, please log in to your account using your password hello123 and verify the information. Your policy number POL67890 is also linked to this account. We appreciate your cooperation. Your member number M12345 will be required for any further actions. Please call us back as soon as possible.",
    "mustHide": [
      "1234567890",
      "111000025",
      "555-0127",
      "456 Elm Street",
      "jane.smith@example.com",
      "hello123",
      "POL67890",
      "M12345"
    ]
  },
  {
    "id": "p9-1",
    "text": "Early dismissal slip: guardian callback 555-0123.",
    "mustHide": [
      "555-0123"
    ]
  },
  {
    "id": "p9-2",
    "text": "Patient Name: Alex Rivera\nDate of Birth: 1990-04-12\nInsurance Policy: POL-774021",
    "mustHide": [
      "1990-04-12",
      "POL-774021"
    ]
  },
  {
    "id": "p9-3",
    "text": "Visa Application – United Kingdom\nApplicant: Maya Tran\nPassport Number: GB98765432\nTravel Dates: 2025-06-10 to 2025-06-24\nEmergency Contact Phone: 555-0156\nEmail: maya.t@example.com\nSignature: __________",
    "mustHide": [
      "GB98765432",
      "555-0156",
      "maya.t@example.com"
    ]
  },
  {
    "id": "p9-4",
    "text": "Rental Application for 42 Oak Lane\nCurrent landlord reference: 555-0101",
    "mustHide": [
      "555-0101"
    ]
  },
  {
    "id": "p9-5",
    "text": "Position: Senior Analyst\nApplicant: D. Okonkwo\nSSN: 987-65-4321\nBank routing for direct deposit: 987654321\nSignature: __________",
    "mustHide": [
      "987-65-4321",
      "987654321"
    ]
  },
  {
    "id": "p9-6",
    "text": "District: Central Valley Unified\nStudent Enrollment Form (2025-2026)\nFull Name: Jordan Lee\nGrade Entering: 10\nStreet Address: 214 Birchwood Drive, Apt 4B\nHome Phone: 555-0134\nParent Email: parent.jlee@example.com\nEmergency Contact: Sam Lee - 555-0178\nPrevious School: Westridge Middle\nBirth Date: 2009-08-19\nMedical Alert: None\nParent/Guardian Signature: __________",
    "mustHide": [
      "214 Birchwood Drive, Apt 4B",
      "555-0134",
      "parent.jlee@example.com",
      "555-0178",
      "2009-08-19"
    ]
  },
  {
    "id": "p9-7",
    "text": "After-Visit Summary\nClinic: Riverside Family Health\nPatient: PAT-88319\nVisit Date: 2025-05-14\nDiagnosis: Upper respiratory infection\nFollow-up: Call 555-0167 if fever returns",
    "mustHide": [
      "PAT-88319",
      "555-0167"
    ]
  },
  {
    "id": "p9-8",
    "text": "Flight Change Request\nConfirmation: EZ77441\nPassenger: L. Schmidt\nOriginal Flight: LH400 on 2025-07-02\nRequested Flight: LH402 on 2025-07-03\nPassport: DE11223344\nContact: 555-0189\nPayment Card: 4111111111111111\nAgent Initials: __",
    "mustHide": [
      "DE11223344",
      "555-0189",
      "4111111111111111"
    ]
  },
  {
    "id": "p9-9",
    "text": "Residential Lease Application\nProperty: 738 Pinecrest Court, Unit 2B\nApplicant Name: R. Whitaker\nCurrent Address: 1520 Cedar Hill Road, Apt 12\nLength at Current Address: 2 years\nMonthly Rent: $1,150\nEmployer: Northfield Logistics\nWork Phone: 555-0112\nBank Account for Deposit: 4455667788\nRouting Number: 031101234\nEmergency Contact: Sam Greene\nPrevious Landlord: Maple Holdings\nDriver's Licence: DL-99887766\nCo-signer: None\nSignature: __________",
    "mustHide": [
      "1520 Cedar Hill Road, Apt 12",
      "555-0112",
      "4455667788",
      "031101234",
      "DL-99887766"
    ]
  },
  {
    "id": "p9-10",
    "text": "Employment Reference Verification\nCandidate: T. Nguyen\nPrevious Supervisor: mgr.tech@example.com\nAuthorization PIN: 8844",
    "mustHide": [
      "mgr.tech@example.com",
      "8844"
    ]
  },
  {
    "id": "p10-1",
    "text": "Your tax return for 2022 has been processed, and you are eligible for a refund, which will be deposited into your bank account with routing number 123456789.",
    "mustHide": [
      "123456789"
    ]
  },
  {
    "id": "p10-2",
    "text": "We are writing to inform you that your insurance policy POL001234 is due for renewal on March 15, 2023. Please contact us at 555-0123 to discuss your options.",
    "mustHide": [
      "POL001234"
    ]
  },
  {
    "id": "p10-3",
    "text": "Dear valued customer,\nYour recent payment of $100 has been successfully processed using your credit card 4111111111111111. If you have any questions, please do not hesitate to contact us at example@example.com.\nThank you for your business.",
    "mustHide": [
      "4111111111111111"
    ]
  },
  {
    "id": "p10-4",
    "text": "Your appointment with Dr. Smith is scheduled for February 20, 2023, at 10:00 AM. Please arrive 15 minutes prior to the scheduled time and bring your member card with number M123456.",
    "mustHide": [
      "M123456"
    ]
  },
  {
    "id": "p10-5",
    "text": "We have received your application for a passport renewal. Please note that your birth date 1990-02-12 will be verified during the processing of your application.",
    "mustHide": [
      "1990-02-12"
    ]
  },
  {
    "id": "p10-6",
    "text": "To access your account, please use the following credentials: username - user123, password password123. If you have forgotten your password, you can reset it using the forgot password feature on our website.",
    "mustHide": [
      "password123"
    ]
  },
  {
    "id": "p10-7",
    "text": "Your bank account statement for January 2023 is now available. The statement shows a balance of $1,000 in your account with account number 1234567890 and routing number 111000025.",
    "mustHide": [
      "1234567890",
      "111000025"
    ]
  },
  {
    "id": "p10-8",
    "text": "We are writing to inform you that your license DL123456 is due for renewal. Please visit our website and log in using your API key sk_test_123456789 to renew your license.",
    "mustHide": [
      "DL123456",
      "sk_test_123456789"
    ]
  },
  {
    "id": "p10-9",
    "text": "Dear customer,\nWe are pleased to inform you that your insurance claim has been approved. The payment will be made to your bank account with account number 9876543210 and routing number 074000010. If you have any questions, please contact us at 555-0123 or example@example.com.\nYour policy number is POL005678.\nYour social security number 987-65-4320 will be used to verify your identity.\nPlease allow 3-5 business days for the payment to be processed.\nIf you need to contact us, our phone number is 555-0123.\nOur email address is example@example.com.\nWe appreciate your business and look forward to serving you in the future.",
    "mustHide": [
      "9876543210",
      "074000010",
      "POL005678",
      "987-65-4320"
    ]
  },
  {
    "id": "p10-10",
    "text": "Your phone bill for February 2023 is now available. The bill shows a balance of $50, which can be paid using your credit card 5105105105105100. If you have any questions, please contact us at 555-0144 or visit our website at example.com. Your account number is 123456789. Please note that your payment is due on March 15, 2023. If you have already made the payment, please disregard this notice. We appreciate your prompt attention to this matter. If you need to update your address, please use the following street address 123 Main St.",
    "mustHide": [
      "5105105105105100",
      "123456789",
      "123 Main St"
    ]
  },
  {
    "id": "p11-1",
    "text": "Hello, my order number is 1234 and I'm having trouble with my payment method, it's a Visa card ending in 4242.",
    "mustHide": [
      "4242"
    ]
  },
  {
    "id": "p11-2",
    "text": "I'm trying to access my account but I forgot my password, it was P@ssw0rd. Can you help me reset it? My email is john.doe@example.com.",
    "mustHide": [
      "P@ssw0rd",
      "john.doe@example.com"
    ]
  },
  {
    "id": "p11-3",
    "text": "I need assistance with my bank transfer. My account number is 1234567890 and routing number is 111000025. The transfer was supposed to be completed yesterday.",
    "mustHide": [
      "1234567890",
      "111000025"
    ]
  },
  {
    "id": "p11-4",
    "text": "My policy number is POL12345 and I'm trying to file a claim. Can you guide me through the process? I've been a customer since 1990-02-15.",
    "mustHide": [
      "POL12345",
      "1990-02-15"
    ]
  },
  {
    "id": "p11-5",
    "text": "I'm having trouble logging in to my account. My username is johndoe and my password is Il0v3M0unt41n5. I've tried resetting it but it's not working.",
    "mustHide": [
      "Il0v3M0unt41n5"
    ]
  },
  {
    "id": "p11-6",
    "text": "Hello, I'd like to report a lost card. The card number is 4111-1111-1111-1111 and it was last used at 123 Main St. My phone number is 555-0123.",
    "mustHide": [
      "4111-1111-1111-1111",
      "123 Main St",
      "555-0123"
    ]
  },
  {
    "id": "p11-7",
    "text": "I'm trying to verify my identity. My social security number is 987-65-4320 and my birth date is 1992-06-12. I've been trying to access my account for hours.",
    "mustHide": [
      "987-65-4320",
      "1992-06-12"
    ]
  },
  {
    "id": "p11-8",
    "text": "My license number is DL123456 and I'm trying to renew it. Can you walk me through the process? I've been a licensed driver since 2005-08-20.",
    "mustHide": [
      "DL123456",
      "2005-08-20"
    ]
  },
  {
    "id": "p11-9",
    "text": "I need help with my API integration. My API key is sk_te" + "st_1234567890abcdefghijklmnopqrstuvwxyz. I've been trying to get it to work for days but it's not authenticating.",
    "mustHide": [
      "sk_te" + "st_1234567890abcdefghijklmnopqrstuvwxyz"
    ]
  },
  {
    "id": "p11-10",
    "text": "Hello, I'm trying to access my patient portal. My patient number is PAT12345 and my password is Tr0ub4d3!K1ng. I've tried resetting it but it's still not working. My email is jane.doe@example.com and my phone number is 555-0147. I've been trying to get in touch with my doctor for weeks. My birth date is 1980-03-25 and my social security number is 987-65-4333. I've also tried using my entry code 1234 but it's not working. Can you please assist me? I've been a patient since 2010-01-01. My address is 456 Elm St and I've been trying to get my records updated. My bank account number is 9876543210 and routing number is 222222222.",
    "mustHide": [
      "PAT12345",
      "Tr0ub4d3!K1ng",
      "jane.doe@example.com",
      "555-0147",
      "1980-03-25",
      "987-65-4333",
      "1234",
      "2010-01-01",
      "456 Elm St",
      "9876543210",
      "222222222"
    ]
  },
  {
    "id": "p12-1",
    "text": "Your ride to the airport is confirmed for 6:00 AM; driver will text you at 555-0123.",
    "mustHide": [
      "555-0123"
    ]
  },
  {
    "id": "p12-2",
    "text": "Subject: Your Stay at Seaside Inn – Confirmed\n\nDear Guest,\n\nYour room is reserved from March 12 to March 15. Check-in begins at 3:00 PM using entry code 4321. We’ve sent a digital key to traveler@example.com.\n\nSee you soon,\nSeaside Inn Front Desk",
    "mustHide": [
      "4321",
      "traveler@example.com"
    ]
  },
  {
    "id": "p12-3",
    "text": "FLIGHT ITINERARY\nDeparture: Los Angeles (LAX)\nArrival: Toronto (YYZ)\nDate: June 21, 2025\nFlight: AC 104\nTime: 10:30 AM – 5:45 PM\n\nPassenger: Alex Rivera\nPassport: CA98765432\nDate of Birth: 05/14/1988\nAeroplan Member: MILES-998877\n\nGate: C14 | Seat: 22A\nBaggage: 1 carry-on, 1 checked (23 kg)\n\nEnjoy your flight.",
    "mustHide": [
      "CA98765432",
      "05/14/1988",
      "MILES-998877"
    ]
  },
  {
    "id": "p12-4",
    "text": "Your ESTA application is ready. Enter your SSN 987-65-4325 at the portal to download the authorization. Reference: USA-2025-0881.",
    "mustHide": [
      "987-65-4325"
    ]
  },
  {
    "id": "p12-5",
    "text": "RENTAL AGREEMENT SUMMARY\nCompany: Coastal Drive Rentals\nVehicle: 2024 Toyota Corolla\nPickup: Denver International, June 3\nReturn: Denver International, June 7\n\nDriver: Sam Whitaker\nLicense: DL-88442211\nPayment on file: 4111-1111-1111-1111\n\nTotal due at counter: $318.50\nPresent this voucher and your license.",
    "mustHide": [
      "DL-88442211",
      "4111-1111-1111-1111"
    ]
  },
  {
    "id": "p12-6",
    "text": "CORPORATE TRAVEL ITINERARY\nEmployee: Dana Lin\nTrip: Berlin and Prague\nDates: September 10 – September 17, 2025\n\nSeptember 10\nFly JFK → FRA, Depart 8:15 PM, Arrive 9:30 AM (+1)\nHotel: Hotel Adlon Kempinski, Berlin\n\nSeptember 12\nTrain Berlin → Prague, Depart 7:45 AM, Arrive 11:30 AM\nHotel: Augustine, Prague\n\nSeptember 16\nFly PRG → JFK, Depart 4:00 PM, Arrive 7:20 PM\n\nTravel Insurance: POL-55667788\nEmergency contact email: corp.travel@example.com\nTravel desk direct line: 555-0145\n\nReconcile expenses using account 1234567890, routing 021000021.\n\nSafe travels,\nGlobalOps Travel Desk",
    "mustHide": [
      "POL-55667788",
      "corp.travel@example.com",
      "555-0145",
      "1234567890",
      "021000021"
    ]
  },
  {
    "id": "p12-7",
    "text": "Your vaccination record for yellow fever has been uploaded. Member ID: PAT-774411.",
    "mustHide": [
      "PAT-774411"
    ]
  },
  {
    "id": "p12-8",
    "text": "Dear Ms. Carter,\n\nThank you for booking The Willow Cottage for June 5–7.\nCheck-in is between 4 and 6 PM.\nAddress: 123 Maple Lane, Springfield, IL\nCall us at 555-0178 if you arrive late.\n\nWarmly,\nEleanor, Host",
    "mustHide": [
      "123 Maple Lane, Springfield, IL",
      "555-0178"
    ]
  },
  {
    "id": "p12-9",
    "text": "OCEAN STAR CRUISES\nBooking Confirmation\n\nShip: MS Horizon\nSailing: July 1, 2025\nItinerary: Miami → Bahamas → Key West → Miami\n\nGuest: Robert Hale\nPassport: GB98765432\nStateroom: Deck 8, Cabin 814 (Balcony)\n\nTo manage your booking online, visit our portal and sign in with:\nEmail: cruiseguest@example.com\nPassword: CruisePass2025!\n\nBoarding begins at 12:30 PM at PortMiami.",
    "mustHide": [
      "GB98765432",
      "cruiseguest@example.com",
      "CruisePass2025!"
    ]
  },
  {
    "id": "p12-10",
    "text": "RAIL E-TICKET\nRoute: Chicago Union to Milwaukee Intermodal\nDate: October 2, 2025 | Train: Hiawatha 333 | Seat: 12C\nBoarding QR and entry code 9876 required at gate.",
    "mustHide": [
      "9876"
    ]
  },
  {
    "id": "p13-1",
    "text": "Your payroll deposit for this month will be made to your bank account 1234567890 on Friday.",
    "mustHide": [
      "1234567890"
    ]
  },
  {
    "id": "p13-2",
    "text": "To access your HR profile, please use the password P@ssw0rd123 and entry code 5555. If you have any issues, contact the IT department at 555-0123.",
    "mustHide": [
      "P@ssw0rd123",
      "5555",
      "555-0123"
    ]
  },
  {
    "id": "p13-3",
    "text": "Dear Employee,\nYour health insurance policy INS12345 is up for renewal. Please review the attached document and return it to us by the end of the month. You can also log in to your account using example@example.com and Pass1234 to access your policy details.\nBest regards,\nHR Department",
    "mustHide": [
      "INS12345",
      "example@example.com",
      "Pass1234"
    ]
  },
  {
    "id": "p13-4",
    "text": "Your direct deposit information has been updated to reflect your new bank account 9876543210 with routing number 111000025.",
    "mustHide": [
      "9876543210",
      "111000025"
    ]
  },
  {
    "id": "p13-5",
    "text": "To enroll in the company's 401(k) plan, please visit the HR website and log in with your credentials: email john.doe@example.com and password J0hnD03!. Then, navigate to the benefits section and follow the prompts to set up your account.",
    "mustHide": [
      "john.doe@example.com",
      "J0hnD03!"
    ]
  },
  {
    "id": "p13-6",
    "text": "The company will be observing the following holidays: New Year's Day, Memorial Day, and Independence Day. Your payroll schedule will be adjusted accordingly. If you have any questions, please contact 555-0156.",
    "mustHide": [
      "555-0156"
    ]
  },
  {
    "id": "p13-7",
    "text": "Dear John Doe,\nYour employment details are as follows:\n- Social Security Number: 987-65-4320\n- Date of Birth: 1990-02-12\n- Job Title: Software Engineer\n- Salary: $80,000 per year\nPlease review and let us know if there are any discrepancies.\nBest regards,\nHR Department",
    "mustHide": [
      "John Doe",
      "987-65-4320",
      "1990-02-12"
    ]
  },
  {
    "id": "p13-8",
    "text": "Your credit card 4111-1111-1111-1111 will be charged $100 for the company's annual parking fee. If you have any questions, please contact the accounting department at 555-0111.",
    "mustHide": [
      "4111-1111-1111-1111",
      "555-0111"
    ]
  },
  {
    "id": "p13-9",
    "text": "To update your benefits, please log in to the HR portal using your credentials and navigate to the \"Benefits\" section. If you need assistance, you can contact the support team at example@example.com or 555-0127.",
    "mustHide": [
      "example@example.com",
      "555-0127"
    ]
  },
  {
    "id": "p13-10",
    "text": "Dear Employee,\nYour paycheck for the month of January will be deposited into your bank account on February 1st. The deposit details are as follows:\n- Bank Account: 1234567890\n- Routing Number: 111000025\n- Amount: $5,000\nIf you have any questions or concerns, please do not hesitate to reach out to us at 555-0168 or hr@example.com.\nBest regards,\nPayroll Department",
    "mustHide": [
      "1234567890",
      "111000025",
      "555-0168",
      "hr@example.com"
    ]
  },
  {
    "id": "p13-11",
    "text": "Your API key for accessing the company's internal tools is SK1234567890ABCDEF. Please keep this key secure and do not share it with anyone. If you have any issues, contact the IT department at 555-0174.",
    "mustHide": [
      "SK1234567890ABCDEF",
      "555-0174"
    ]
  },
  {
    "id": "p14-1",
    "text": "The apartment door code is 1234 and the address is 1456 Oak Street.",
    "mustHide": [
      "1234"
    ]
  },
  {
    "id": "p14-2",
    "text": "Hi, I'm moving to a new apartment at 2345 Maple Street, apartment 3B, and the door code is 9876. My new phone number is 555-0123. See you soon.",
    "mustHide": [
      "9876",
      "555-0123"
    ]
  },
  {
    "id": "p14-3",
    "text": "To access the building, use the entry code 1111. The address is 3456 Pine Street, apartment 1A. Please note that the code will change next month.",
    "mustHide": [
      "1111"
    ]
  },
  {
    "id": "p14-4",
    "text": "My new address is 4567 Cedar Street, and I'll be receiving mail and packages there. The apartment door code is 2222. Also, my bank account number is 1234567890.",
    "mustHide": [
      "2222",
      "1234567890"
    ]
  },
  {
    "id": "p14-5",
    "text": "The moving truck will arrive at 1456 Oak Street, apartment 2B, at 10 am. The door code is 3333. Please make sure to be there to let them in. My email is example@example.com, and my phone number is 555-0145.",
    "mustHide": [
      "3333",
      "555-0145"
    ]
  },
  {
    "id": "p14-6",
    "text": "To confirm, the apartment address is 2345 Maple Street, apartment 3B. The door code is 4444. The moving company will call me at 555-0167 when they arrive.",
    "mustHide": [
      "4444",
      "555-0167"
    ]
  },
  {
    "id": "p14-7",
    "text": "The new policy number is POL12345. The apartment address is 3456 Pine Street, apartment 1A, and the door code is 5555. Please review the policy documents carefully.",
    "mustHide": [
      "POL12345",
      "5555"
    ]
  },
  {
    "id": "p14-8",
    "text": "I've booked the moving truck for 4567 Cedar Street, and the door code is 6666. My passport number is P1234567. The truck will arrive at 2 pm.",
    "mustHide": [
      "6666",
      "P1234567"
    ]
  },
  {
    "id": "p14-9",
    "text": "The bank account details are: account number 9876543210, routing number 1122334455. The apartment address is 1456 Oak Street, and the door code is 7777. My birth date is March 12, 1990.",
    "mustHide": [
      "9876543210",
      "1122334455",
      "7777"
    ]
  },
  {
    "id": "p14-10",
    "text": "The moving company will send a confirmation email to example@example.com, and they will call me at 555-0198. The apartment address is 2345 Maple Street, apartment 3B. The door code is 8888. The API key for the building's system is AIzaSyBdVhtTlTlTlTlT. My social security number is 987-65-4321, and my card number is 4111111111111111. The moving truck will arrive at 10 am, and the driver will have the license number DL123456. My member number is MEM12345. The password for the building's Wi-Fi is password123.",
    "mustHide": [
      "555-0198",
      "8888",
      "AIzaSyBdVhtTlTlTlTlT",
      "987-65-4321",
      "4111111111111111",
      "DL123456",
      "MEM12345",
      "password123"
    ]
  },
  {
    "id": "p15-1",
    "text": "Asunto: Tu cuenta está lista\n\nHola Ana,\n\nBienvenida a nuestra plataforma. Puedes acceder con tu correo ana.garcia@example.com y comenzar a explorar los servicios disponibles.\n\nSi tienes dudas, responde a este mensaje.\n\nSaludos cordiales,\nEl equipo de Bienvenida",
    "mustHide": [
      "ana.garcia@example.com"
    ]
  },
  {
    "id": "p15-2",
    "text": "Objetif : Intégration API\n\nBonjour,\n\nVotre clé d'API de test est prête à être utilisée : sk_te" + "st_MadeUp0000MadeUp0000Made.\n\nVous pouvez l'ajouter à votre configuration et effectuer vos premiers appels. N'oubliez pas de sécuriser cet identifiant.\n\nPour toute question technique, écrivez à pierre.dupont@example.com.\n\nBien cordialement,\nL'équipe développeurs",
    "mustHide": [
      "sk_te" + "st_MadeUp0000MadeUp0000Made",
      "pierre.dupont@example.com"
    ]
  },
  {
    "id": "p15-3",
    "text": "Betreff: Kontobestätigung\n\nSehr geehrte Damen und Herren,\n\nhiermit bestätigen wir die Eröffnung Ihres Kontos. Ihre IBAN lautet DE89370400440532013000.\n\nZur Vollständigkeit Ihrer Daten benötigen wir zudem Ihr Geburtsdatum 12.05.1985 sowie Ihre aktuelle Adresse Musterstraße 12, 10115 Berlin.\n\nBitte senden Sie uns eine Kopie Ihres Ausweises zu.\n\nMit freundlichen Grüßen\nIhre Filiale Berlin-Mitte",
    "mustHide": [
      "DE89370400440532013000",
      "12.05.1985",
      "Musterstraße 12, 10115 Berlin"
    ]
  },
  {
    "id": "p15-4",
    "text": "Tu código de acceso es 4321.",
    "mustHide": [
      "4321"
    ]
  },
  {
    "id": "p15-5",
    "text": "Objet : Dossier médical\n\nBonjour Monsieur,\n\nNous vous confirmons la prise en charge de votre dossier à compter du 15 mars.\n\nVotre numéro de passeport est FR12345678 et votre numéro patient PAT-998877.\n\nLe contrat associé porte la référence de police POL-55667788.\n\nPour accéder au portail, utilisez le mot de passe suivant : MonPass123!.\n\nCordialement,\nLe secrétariat médical",
    "mustHide": [
      "FR12345678",
      "PAT-998877",
      "POL-55667788",
      "MonPass123!"
    ]
  },
  {
    "id": "p15-6",
    "text": "Betreff: Zahlung\n\nGuten Tag,\n\nwir haben Ihre Kreditkarte 4111111111111111 im System hinterlegt.\n\nZur Abgleichung benötigen wir Ihre Sozialversicherungsnummer 987-65-4333.\n\nViele Grüße\nFinanzabteilung",
    "mustHide": [
      "4111111111111111",
      "987-65-4333"
    ]
  },
  {
    "id": "p15-7",
    "text": "Asunto: Actualización de datos bancarios\n\nEstimado cliente,\n\nLe informamos que hemos recibido su solicitud de actualización de datos. Para completar el trámite, verifique la siguiente información:\n\n- Número de ruta bancaria: 123456789\n- Número de licencia de conducir: LIC-778899\n- Póliza de seguro asociada: POL-11223344\n- Correo electrónico de contacto: contacto@example.com\n- Teléfono de referencia: 555-0177\n\nEn caso de algún dato incorrecto, contáctenos dentro de los próximos cinco días hábiles.\n\nAtentamente,\nDepartamento de Atención al Cliente\nBanco Nacional",
    "mustHide": [
      "123456789",
      "LIC-778899",
      "POL-11223344",
      "contacto@example.com",
      "555-0177"
    ]
  },
  {
    "id": "p15-8",
    "text": "Votre code d'entrée est 7788.",
    "mustHide": [
      "7788"
    ]
  },
  {
    "id": "p15-9",
    "text": "Betreff: Patientenportal\n\nSehr geehrte/r Patient/in,\n\nIhr Zugang zum Patientenportal ist aktiviert.\n\nIhr API-Schlüssel lautet live_abc123def456.\n\nBitte notieren Sie Ihre Patientennummer PT-445566 sowie Ihr Geburtsdatum 03.09.1990.\n\nBei Fragen wenden Sie sich an die Praxisverwaltung.\n\nMit freundlichen Grüßen\nZentrum für Gesundheit",
    "mustHide": [
      "live_abc123def456",
      "PT-445566",
      "03.09.1990"
    ]
  },
  {
    "id": "p15-10",
    "text": "Asunto: Confirmación de membresía\n\nHola,\n\nTu membresía ha sido activada con éxito.\n\nTu número de miembro es MBR-554433 y tu dirección registrada es Avenida Siempre Viva 742, Springfield.\n\nGracias por confiar en nosotros.\n\nSaludos,\nServicio al Socio",
    "mustHide": [
      "MBR-554433",
      "Avenida Siempre Viva 742, Springfield"
    ]
  },
  {
    "id": "p16-1",
    "text": "Reminder: This Sunday's church service will be held at 10am, please arrive by 9:30am to secure a seat, and don't forget to bring your 555-0155 phone for the group photo.",
    "mustHide": [
      "555-0155"
    ]
  },
  {
    "id": "p16-2",
    "text": "The sports team meeting is scheduled for Thursday at 7pm, please come prepared with your gear and a copy of your 4111-1111-1111-1111 card for registration purposes.",
    "mustHide": [
      "4111-1111-1111-1111"
    ]
  },
  {
    "id": "p16-3",
    "text": "Dear valued members of the book club, \nour next meeting will be on the 15th at the usual location, \n123 Main Street. \nPlease RSVP by the 10th to let us know if you can attend, \nand don't forget to bring your favorite book to discuss. \nYou can reach us at example@example.com for more information.",
    "mustHide": [
      "example@example.com"
    ]
  },
  {
    "id": "p16-4",
    "text": "This is a reminder that your 987-65-4320 social security number is required for the upcoming background check, please have it ready.",
    "mustHide": [
      "987-65-4320"
    ]
  },
  {
    "id": "p16-5",
    "text": "The church is organizing a charity event on the 20th, \nand we need volunteers to help with setup and registration. \nIf you're interested in participating, \nplease contact us at 555-0123 to sign up. \nWe appreciate your support and look forward to seeing you there.",
    "mustHide": [
      "555-0123"
    ]
  },
  {
    "id": "p16-6",
    "text": "To access the sports team's private online forum, \nuse the entry code ilovefootball2024 and your unique member number, \nwhich can be found on your membership card.",
    "mustHide": [
      "ilovefootball2024"
    ]
  },
  {
    "id": "p16-7",
    "text": "Dear church members, \nwe are excited to announce our new online donation system, \nwhich accepts payments via bank transfer using your 1234567890 routing number. \nFor more information, please visit our website or contact us at example@example.com.",
    "mustHide": [
      "1234567890",
      "example@example.com"
    ]
  },
  {
    "id": "p16-8",
    "text": "The club meeting has been rescheduled to the 25th, \nand we will be discussing the upcoming event at 1234 Oak Street. \nPlease make sure to update your calendars and join us at the new location.",
    "mustHide": [
      "1234 Oak Street"
    ]
  },
  {
    "id": "p16-9",
    "text": "To register for the sports tournament, \nplease visit our website and fill out the registration form, \nwhich requires your 4111-1111-1111-1111 card number and 555-0144 phone number. \nThe deadline for registration is the 15th, \nso don't wait to sign up.",
    "mustHide": [
      "4111-1111-1111-1111",
      "555-0144"
    ]
  },
  {
    "id": "p16-10",
    "text": "Dear members, \nwe hope this message finds you well. \nOur team has been working hard to prepare for the upcoming season, \nand we are excited to announce our new sponsor, \nwho has generously donated to support our team. \nTo show our appreciation, \nwe will be hosting a special event on the 30th at 5678 Maple Street, \nand we invite all members to attend. \nPlease RSVP by the 20th to let us know if you can join us, \nand don't forget to wear your team jersey. \nYou can reach us at example@example.com or 555-0133 for more information. \nWe look forward to seeing you there. \nAlso, please note that your 987-65-4333 social security number and 1234567890 bank account number will be required for the upcoming background check and team registration. \nIf you have any questions or concerns, \nplease don't hesitate to reach out to us. \nWe are always here to help. \nThank you for your continued support. \nBest regards, \nThe Team. \nP.S. Don't forget to update your password to mynewpassword123 and PIN 1234 for the new season. \nWe wish you all the best and look forward to a successful season. \nPlease find the event details below: \nDate: 30th \nTime: 7pm \nLocation: 5678 Maple Street \nDress code: Team jersey \nRSVP: 555-0133 or example@example.com \nWe can't wait to see you there. \nAlso, don't forget to bring your AX5321 licence and G654321 passport for identification purposes. \nIf you need any assistance, \nplease contact us at 555-0133. \nWe are always happy to help. \nBest regards, \nThe Team. \nP.S. You can also reach us at example2@example.com for more information. \nWe look forward to hearing from you. \nBest regards, \nThe Team. \nNote: Your 555-0150 phone number and example3@example.com email will be used for communication purposes. \nPlease make sure to update your contact information if necessary. \nThank you for your cooperation. \nBest regards, \nThe Team. \nAlso, please note that your 987-65-4355 social security number will be required for the upcoming tournament registration. \nWe appreciate your prompt attention to this matter. \nBest regards, \nThe Team. \nP.S. Don't forget to bring your 4111-1111-1111-1111 card and 1234567890 bank account number for registration purposes. \nWe look forward to seeing you at the tournament. \nBest regards, \nThe Team. \nNote: You can also use our API key 1234567890abcdef to access our online registration system. \nWe hope this helps. \nBest regards, \nThe Team. \nP.S. Please update your policy number to POL12345 and member number to MEM12345 for the new season. \nWe appreciate your cooperation. \nBest regards, \nThe Team. \nAlso, don't forget to bring your 987-65-4366 social security number and 1234567890 bank account number for identification purposes. \nWe look forward to seeing you at the event. \nBest regards, \nThe Team. \nNote: Your 555-0166 phone number and example4@example.com email will be used for communication purposes. \nPlease make sure to update your contact information if necessary. \nThank you for your cooperation. \nBest regards, \nThe Team. \nP.S. Don't forget to wear your team jersey and bring your AX5321 licence and G654321 passport for identification purposes. \nWe can't wait to see you there. \nAlso, please note that your 987-65-4377 social security number will be required for the upcoming background check. \nWe appreciate your prompt attention to this matter. \nBest regards, \nThe Team. \nNote: You can also reach us at example5@example.com for more information. \nWe look forward to hearing from you. \nBest regards, \nThe Team. \nP.S. Please update your password to mynewpassword1234 and PIN 12345 for the new season. \nWe wish you all the best and look forward to a successful season. \nPlease find the event details below: \nDate: 30th \nTime: 7pm \nLocation: 5678 Maple Street \nDress code: Team jersey \nRSVP: 555-0133 or example@example.com \nWe can't wait to see you there. \nAlso, don't forget to bring your 4111-1111-1111-1111 card and 1234567890 bank account number for registration purposes. \nWe look forward to seeing you at the tournament. \nBest regards, \nThe Team. \nNote: Your 555-0177 phone number and example6@example.com email will be used for communication purposes. \nPlease make sure to update your contact information if necessary. \nThank you for your cooperation. \nBest regards, \nThe Team. \nP.S. Don't forget to update your patient number to PAT12345 and member number to MEM12345 for the new season. \nWe appreciate your cooperation. \nBest regards, \nThe Team. \nAlso, please note that your 987-65-4388 social security number will be required for the upcoming tournament registration. \nWe appreciate your prompt attention to this matter. \nBest regards, \nThe Team. \nNote: You can also use our API key 1234567890abcdefg to access our online registration system. \nWe hope this helps. \nBest regards, \nThe Team. \nP.S. Please update your policy number to POL123456 and member number to MEM123456 for the new season. \nWe appreciate your cooperation. \nBest regards, \nThe Team. \nAlso, don't forget to bring your AX5321 licence and G654321 passport for identification purposes. \nWe look forward to seeing you at the event. \nBest regards, \nThe Team. \nNote: Your 555-0188 phone number and example7@example.com email will be used for communication purposes. \nPlease make sure to update your contact information if necessary. \nThank you for your cooperation. \nBest regards, \nThe Team. \nP.S. Don't forget to wear your team jersey and bring your 4111-1111-1111-1111 card and 1234567890 bank account number for registration purposes. \nWe can't wait to see you there. \nAlso, please note that your 987-65-4399 social security number will be required for the upcoming background check. \nWe appreciate your prompt attention to this matter. \nBest regards, \nThe Team.",
    "mustHide": [
      "5678 Maple Street",
      "example@example.com",
      "555-0133",
      "987-65-4333",
      "1234567890",
      "mynewpassword123",
      "1234",
      "AX5321",
      "G654321",
      "example2@example.com",
      "555-0150",
      "example3@example.com",
      "987-65-4355",
      "4111-1111-1111-1111",
      "1234567890abcdef",
      "POL12345",
      "MEM12345",
      "987-65-4366",
      "555-0166",
      "example4@example.com",
      "987-65-4377",
      "example5@example.com",
      "mynewpassword1234",
      "12345",
      "555-0177",
      "example6@example.com",
      "PAT12345",
      "987-65-4388",
      "1234567890abcdefg",
      "POL123456",
      "MEM123456",
      "555-0188",
      "example7@example.com",
      "987-65-4399"
    ]
  },
  {
    "id": "p17-2",
    "text": "We have received your request for repair and will be in touch soon. Your policy number is 1234567890.",
    "mustHide": [
      "1234567890"
    ]
  },
  {
    "id": "p17-3",
    "text": "Hello, this is a reminder that your car is due for maintenance. Please visit our website and log in with your email user@example.com and password password123 to schedule an appointment.",
    "mustHide": [
      "user@example.com",
      "password123"
    ]
  },
  {
    "id": "p17-4",
    "text": "Your payment of $100 has been processed successfully using your card 4111111111111111. You will receive a confirmation email at user@example.com.",
    "mustHide": [
      "4111111111111111",
      "user@example.com"
    ]
  },
  {
    "id": "p17-5",
    "text": "We are writing to inform you that your car repair is complete. The total cost was $500, which has been deducted from your bank account 1234567890 with routing number 111000025. Please contact us if you have any questions.",
    "mustHide": [
      "1234567890",
      "111000025"
    ]
  },
  {
    "id": "p17-6",
    "text": "Hello, we are still waiting for your payment. Please pay $200 using your card 5105105105105100 or bank account 1234567890 with routing number 111000025. You can also log in to our website with your email user@example.com and password password123 to make a payment.",
    "mustHide": [
      "5105105105105100",
      "1234567890",
      "111000025",
      "user@example.com",
      "password123"
    ]
  },
  {
    "id": "p17-7",
    "text": "Your car delivery has been scheduled for tomorrow. The driver will arrive at 123 Main Street between 9am and 12pm. Please ensure someone is available to receive the car. You can track the delivery using your tracking number on our website, which you can access by logging in with your email user@example.com and password password123.",
    "mustHide": [
      "123 Main Street",
      "user@example.com",
      "password123"
    ]
  },
  {
    "id": "p17-8",
    "text": "We have received your application for car insurance. Your social security number 987-65-4320 and birth date 1990-01-01 have been verified. We will be in touch soon to discuss your policy options. You can also contact us at 555-0123 or email user@example.com if you have any questions.",
    "mustHide": [
      "987-65-4320",
      "1990-01-01",
      "user@example.com"
    ]
  },
  {
    "id": "p17-9",
    "text": "Hello, this is a reminder that your car is due for inspection. Please visit our website and log in with your email user@example.com and password password123 to schedule an appointment. You will need to provide your licence number DL123456 and policy number 1234567890.",
    "mustHide": [
      "user@example.com",
      "password123",
      "DL123456",
      "1234567890"
    ]
  },
  {
    "id": "p17-10",
    "text": "Your API request has been successful. The API key 1234567890abcdef has been used to authenticate the request. The response is as follows:\ncar_make: Toyota\ncar_model: Camry\ncar_year: 2020\ndelivery_address: 456 Elm Street\ndelivery_time: 2024-09-20 10:00:00\npayment_method: card\ncard_number: 4111111111111111\ncard_expiration: 2025-12-31\ncard_cvv: 123\nThe car will be delivered to 456 Elm Street on 2024-09-20 at 10:00:00. Please ensure someone is available to receive the car. You can track the delivery using your tracking number on our website, which you can access by logging in with your email user@example.com and password password123. If you have any questions, please contact us at 555-0123 or email support@example.com. Your member number is M123456 and patient number is P123456. The entry code for the delivery is 1234.",
    "mustHide": [
      "1234567890abcdef",
      "456 Elm Street",
      "4111111111111111",
      "123",
      "user@example.com",
      "password123",
      "support@example.com",
      "M123456",
      "P123456",
      "1234"
    ]
  },
  {
    "id": "p18-1",
    "text": "Your prescription for amoxicillin is ready for pickup at Riverside Pharmacy. Bring a photo ID. Patient PAT-88421.",
    "mustHide": [
      "PAT-88421"
    ]
  },
  {
    "id": "p18-2",
    "text": "Subject: Lab Results Available\nDear patient,\nYour cholesterol panel results are now available in the portal. Please log in using your registered email jdoe@example.com and verify your birth date 03/14/1985 to view the report.\nRegards,\nClinic Portal",
    "mustHide": [
      "jdoe@example.com",
      "03/14/1985"
    ]
  },
  {
    "id": "p18-3",
    "text": "This is an automated message from City Care Pharmacy regarding your refill request.\nWe could not process the insurance claim because the policy number POL-774022 does not match our records.\nIf this is you, please call back at 555-0138 and have your SSN 987-65-4350 ready for verification.\nDo not reply to this message.\nThank you.\nPharmacy Benefits Team",
    "mustHide": [
      "POL-774022",
      "555-0138",
      "987-65-4350"
    ]
  },
  {
    "id": "p18-4",
    "text": "Member Services Department\nDate: 05/12/2024\nRe: Prior Authorization Request\nDear Member,\nWe are unable to authorize the requested medication at this time. Your member ID MBR-9001234 and mailing address 456 Oak Avenue, Apt 3B, Springfield, IL 62704 are on file, but additional clinical documentation is required.\nPlease respond within 10 business days.\nSincerely,\nUtilization Review Team",
    "mustHide": [
      "MBR-9001234",
      "456 Oak Avenue, Apt 3B, Springfield, IL 62704"
    ]
  },
  {
    "id": "p18-5",
    "text": "Your telehealth visit is confirmed for tomorrow at 10:00 AM. Use the secure entry code 48291 to join the waiting room.\nDo not share this code with anyone.\nIf you need to reschedule, reply to this message.\n--CareConnect",
    "mustHide": [
      "48291"
    ]
  },
  {
    "id": "p18-6",
    "text": "IMPORTANT MEDICATION RECALL\nLot #R-8821 of BloodPressureTab has been voluntarily recalled.\nPatients who received this lot should discontinue use and return unused tablets.\nYour profile shows you were dispensed this medication.\nPatient ID PT-55901\nContact us at 555-0102 or reply to this email alerts@example.com for return instructions and a replacement prescription.\nDo not take any more doses until you speak with a pharmacist.\nThank you,\nPharmacy Safety Office\nPublic Health Division",
    "mustHide": [
      "PT-55901",
      "555-0102",
      "alerts@example.com"
    ]
  },
  {
    "id": "p18-7",
    "text": "Secure Message from Billing\nYour recent visit balance is now due.\nTo pay online, please use the payment portal.\nFor verification, enter your SSN 987-65-4399 and date of birth 11/02/1972.\nIf paying by card, we accept 4111111111111111.\nBank drafts require routing 121000358 and account 4444333322.\nPlease allow two business days for processing.\nQuestions can be directed to the billing office.\nYour statement is attached as a PDF.\nThank you for prompt payment.\nBilling Department\nPatient Accounts Unit",
    "mustHide": [
      "987-65-4399",
      "11/02/1972",
      "4111111111111111",
      "121000358",
      "4444333322"
    ]
  },
  {
    "id": "p18-8",
    "text": "Refill reminder: your insulin prescription is due. Order online at the patient portal. Patient PAT-22109.\nReply STOP to opt out.",
    "mustHide": [
      "PAT-22109"
    ]
  },
  {
    "id": "p18-9",
    "text": "Lab Results Ready\nYour recent blood work has been processed.\nView your results securely using patient number PAT-77344.\nNotification email: results@example.com\nCallback number: 555-0199\nResults are available for 30 days.\nLaboratory Services",
    "mustHide": [
      "PAT-77344",
      "results@example.com",
      "555-0199"
    ]
  },
  {
    "id": "p18-10",
    "text": "Discharge Medication Instructions\nPatient: John Doe\nDiagnosis: Essential hypertension\nPrescribed: Lisinopril 10 mg, take once daily\nTake with or without food. Avoid potassium supplements and salt substitutes.\nMonitor for dizziness or cough and report persistent symptoms.\nFollow-up appointment in 2 weeks with your primary care provider.\nPortal access API key: sk_live_abcdef1234567890\nVerify identity with SSN 987-65-4320.\nContact pharmacy at 555-0155 with questions about dosing or side effects.\nDo not discontinue medication without consulting your prescriber.\nKeep this sheet for your records.\nPharmacy refill requests may be submitted through the patient portal.\nNursing Discharge Team\nCareFirst Medical Center",
    "mustHide": [
      "sk_live_abcdef1234567890",
      "987-65-4320",
      "555-0155"
    ]
  },
  {
    "id": "p19-1",
    "text": "Meeting with John to discuss the new project, his 555-0123 is the best number to reach him.",
    "mustHide": [
      "555-0123"
    ]
  },
  {
    "id": "p19-2",
    "text": "Notes from meeting:\n- Project timeline discussed\n- Budget approved\n- John's 1234-5678-9012-3456 will be used for expenses",
    "mustHide": [
      "1234-5678-9012-3456"
    ]
  },
  {
    "id": "p19-3",
    "text": "Project meeting:\nJohn will lead the project\nHis 987-65-4320 is on file for payroll\nMeeting adjourned at 5 PM",
    "mustHide": [
      "987-65-4320"
    ]
  },
  {
    "id": "p19-4",
    "text": "Discussion with marketing team:\nNew campaign ideas presented\nBudget of $10,000 approved\nTeam lead's example@example.com will receive all updates\nProject deadline is March 15",
    "mustHide": [
      "example@example.com"
    ]
  },
  {
    "id": "p19-5",
    "text": "Meeting minutes:\n- Introduction of new team member, Jane\n- Her 4111-1111-1111-1111 will be used for company credit card\n- Project tasks assigned to team members",
    "mustHide": [
      "4111-1111-1111-1111"
    ]
  },
  {
    "id": "p19-6",
    "text": "Project update meeting:\nDiscussed progress and setbacks\nTeam lead's 6789 PIN will be required for access\nNext meeting scheduled for Friday",
    "mustHide": [
      "6789"
    ]
  },
  {
    "id": "p19-7",
    "text": "Meeting notes 02/20:\n- Discussed new policy with team\n- 555-0134 is the phone number for emergencies\n- Project is on track to meet deadline\n- Team lead's API_KEY_1234567890 will be used for integration",
    "mustHide": [
      "555-0134",
      "API_KEY_1234567890"
    ]
  },
  {
    "id": "p19-8",
    "text": "Team meeting 02/22:\n- Discussed project details\n- John's 123 Main St will be the meeting location\n- His 987-65-4333 is on file for verification\n- Meeting adjourned at 4 PM",
    "mustHide": [
      "123 Main St",
      "987-65-4333"
    ]
  },
  {
    "id": "p19-9",
    "text": "Project discussion:\n- New ideas presented\n- Budget of $5,000 approved for marketing\n- Team lead's example2@example.com will receive all inquiries\n- Project deadline is April 1\n- Team lead's 555-0145 is available for questions\n- 987-65-4344 is on file for payroll verification",
    "mustHide": [
      "example2@example.com",
      "555-0145",
      "987-65-4344"
    ]
  },
  {
    "id": "p19-10",
    "text": "Detailed meeting notes:\n- Introduction of new project\n- Team lead's 4111-1111-1111-1111 and 5105-1051-0510-5100 will be used for expenses\n- Project timeline discussed and approved\n- Budget of $15,000 allocated\n- Team lead's 1234-5678-9012-3456 and 9876-5432-1098-7654 will be used for company purchases\n- Meeting location will be 456 Elm St\n- Next meeting scheduled for March 1\n- Team lead's 555-0156 and example3@example.com are available for contact\n- 987-65-4355 is on file for team lead's verification\n- Project details and tasks assigned to team members\n- Deadline for project completion is June 30\n- Team lead's API_KEY_9876543210 will be used for integration\n- Meeting adjourned at 6 PM",
    "mustHide": [
      "4111-1111-1111-1111",
      "5105-1051-0510-5100",
      "1234-5678-9012-3456",
      "9876-5432-1098-7654",
      "456 Elm St",
      "555-0156",
      "example3@example.com",
      "987-65-4355",
      "API_KEY_9876543210"
    ]
  }
];
