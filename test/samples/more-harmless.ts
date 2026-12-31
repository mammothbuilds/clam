// Ordinary texts full of numbers that are not private. The hider must leave them alone.
export const MORE_HARMLESS: { id: string; text: string }[] = [
  { id: "ok-001", text: "The blue kettle is $34.95 this week, down from $49.00. Free delivery over $75." },
  { id: "ok-002", text: "Order #882914 shipped on Tuesday. Expected delivery: 3 to 5 business days. Tracking number 1Z999AA10123456784." },
  { id: "ok-003", text: "Invoice 2026-0412 total: $1,284.50 including 8.25% sales tax. Due in 30 days." },
  { id: "ok-004", text: "Your coupon SPRING15 takes 15% off orders above $60. It expires on April 30." },
  { id: "ok-005", text: "Item 40218: ceramic planter, 12 inch, $22.99. Item 40219: ceramic planter, 16 inch, $31.99." },
  { id: "ok-006", text: "Order confirmation 55-20917. 2 x notebook A5 ($4.50 each), 1 x gel pens pack ($7.20). Subtotal $16.20." },
  { id: "ok-007", text: "Return window: 45 days. Refunds take 5 to 7 days to show up. Return label code RT-77310." },
  { id: "ok-008", text: "Gift card balance is $25.00. Use promo code WELCOME10 to get 10% off your next order." },
  { id: "ok-009", text: "The monthly plan costs 9.99 euros. The yearly plan costs 99 euros, which saves about 17 percent." },
  { id: "ok-010", text: "Shipment SH-0048812 left the warehouse at 14:20. It weighs 3.4 kg and has 2 boxes." },
  { id: "ok-011", text: "Total due: 1,250.00 USD. Payment terms: net 45. Purchase order number PO-90412." },
  { id: "ok-012", text: "Black Friday deal: laptop stand, was $59, now $39. Use code BF2026 for another 5% off." },
  { id: "ok-013", text: "Order 7731 is out for delivery. The driver will arrive between 1 pm and 3 pm. Parcel ID PKG-228841." },
  { id: "ok-014", text: "Pizza night: large pepperoni $14.50, medium veggie $11.25, garlic bread $5.00. Total $30.75 before tip." },
  { id: "ok-015", text: "Receipt: coffee 3.75, bagel 2.95, juice 3.20. Subtotal 9.90, tax 0.82, total 10.72." },
  { id: "ok-016", text: "Flash sale ends at midnight. Use FLASH30 for 30% off sneakers. Style number SN-4471-B." },
  { id: "ok-017", text: "Your subscription renews on the 5th at $12.00 a month. Plan ID: pro-monthly-2026." },
  { id: "ok-018", text: "Freight quote 2291: 8 pallets, 4,200 lb, Chicago to Dallas, $1,940. Valid for 7 days." },
  { id: "ok-019", text: "Shop closing sale: everything 40 to 70 percent off. Last day is Saturday the 14th." },
  { id: "ok-020", text: "Cart total: 3 items, $87.40. Estimated shipping: $6.95. Estimated tax: $7.21. Order total: $101.56." },
  { id: "ok-021", text: "Booking reference for the museum tickets is MUS-2291. Adult tickets are $18 each, children under 12 are free." },
  { id: "ok-022", text: "The bakery sells 12 croissants for $27.00 and 6 for $14.50. Pre-orders need 24 hours notice." },
  { id: "ok-023", text: "Parts order 330-118: 4 brake pads at $22.40 each and 1 rotor at $64.95. Shipping included." },
  { id: "ok-024", text: "Price list v3: standard $120, plus $180, premium $260. All prices exclude VAT of 20 percent." },
  { id: "ok-025", text: "Your reservation number is 90817. Table for 4 at 7:30 pm. A 15 percent service charge applies to parties of 6 or more." },
  { id: "ok-026", text: "Quote 8841-A: roof repair, 22 square meters, $3,410 labor and $1,190 materials." },
  { id: "ok-027", text: "Order 100245 contains 6 items. Warehouse picked them in 11 minutes. Packed by station 4." },
  { id: "ok-028", text: "Student discount code CAMPUS20 gives 20% off. Valid with any .edu address through December." },
  { id: "ok-029", text: "The ticket costs 4.60 euros for a single ride or 12.40 euros for a day pass. Children under 6 ride free." },
  { id: "ok-030", text: "Parcel locker 14, compartment 22. Collect within 72 hours. Pick-up code is shown in the app." },
  { id: "ok-031", text: "Release notes: version 2.14.3 fixes a crash on startup and bumps the logging library to 1.9.0." },
  { id: "ok-032", text: "Upgrade from 18.04 to 22.04 takes about 40 minutes. Free disk space needed: 8.5 GB." },
  { id: "ok-033", text: "node v24.1.0, npm 11.2.0, typescript 5.9.2. All three are installed on the build machine." },
  { id: "ok-034", text: "Python 3.12.4 released on June 6. It ships pip 24.0 and about 340 bug fixes." },
  { id: "ok-035", text: "Changelog 1.0.0-rc.2: renamed config flag --fast to --quick, removed deprecated flag --legacy." },
  { id: "ok-036", text: "Docker image example/web:4.8.2-alpine is 54 MB. The previous tag 4.8.1-alpine was 57 MB." },
  { id: "ok-037", text: "Firmware 7.0.12 for the router adds support for 160 MHz channels. Build 20260215." },
  { id: "ok-038", text: "The API returns HTTP 429 after 100 requests per minute. Retry after 60 seconds." },
  { id: "ok-039", text: "Kernel 6.8.0-45-generic, boot time 11.2 seconds, 14 services started, 0 failed." },
  { id: "ok-040", text: "Pull request 1824 merged: 3 files changed, 41 insertions, 9 deletions. Tests: 212 passed, 0 failed." },
  { id: "ok-041", text: "Build #5521 finished in 4 min 12 s. Coverage 87.4 percent. Artifact size 12.1 MB." },
  { id: "ok-042", text: "Ticket PROJ-2291: login page loads slowly (3.4 s). Target is under 1.5 s. Assigned to the web team." },
  { id: "ok-043", text: "Library semver rules: 1.2.3 to 1.2.4 is a patch, 1.2.3 to 1.3.0 is a minor, 1.2.3 to 2.0.0 is a major change." },
  { id: "ok-044", text: "Server uptime: 99.97 percent over the last 90 days. Longest outage: 11 minutes on January 9." },
  { id: "ok-045", text: "Our test server listens on port 8443. The health check is at /healthz and answers in about 5 ms." },
  { id: "ok-046", text: `function add(a, b) {
  return a + b;
}
console.log(add(2, 40)); // 42` },
  { id: "ok-047", text: `def fib(n):
    a, b = 0, 1
    for _ in range(n):
        a, b = b, a + b
    return a

print(fib(10))  # 55` },
  { id: "ok-048", text: `SELECT product_id, SUM(quantity) AS total
FROM order_lines
WHERE order_date >= '2026-01-01'
GROUP BY product_id
ORDER BY total DESC
LIMIT 10;` },
  { id: "ok-049", text: `for i in 1..5; do
  echo "line $i"
done` },
  { id: "ok-050", text: `const prices = [4.5, 7.2, 12.99];
const total = prices.reduce((s, p) => s + p, 0);
console.log(total.toFixed(2)); // 24.69` },
  { id: "ok-051", text: `<ul class="menu">
  <li><a href="/shop">Shop</a></li>
  <li><a href="/about">About</a></li>
  <li><a href="/help">Help</a></li>
</ul>` },
  { id: "ok-052", text: `{
  "name": "demo-app",
  "version": "0.3.7",
  "scripts": { "test": "vitest run", "build": "tsc" }
}` },
  { id: "ok-053", text: `retries: 3
timeout_seconds: 30
log_level: info
features:
  - search
  - export` },
  { id: "ok-054", text: `id,item,qty,price
1,pencil,12,0.40
2,eraser,4,0.75
3,ruler,2,1.90` },
  { id: "ok-055", text: `| Item | Qty | Price |
|------|-----|-------|
| Pencil | 12 | 0.40 |
| Ruler | 2 | 1.90 |` },
  { id: "ok-056", text: `2026-03-14T08:00:01Z INFO scheduler job=cleanup duration_ms=412 rows=1280
2026-03-14T08:00:02Z INFO scheduler job=report duration_ms=2290 rows=44` },
  { id: "ok-057", text: `LOG_LEVEL=info
PORT=3000
CACHE_TTL=600
FEATURE_NEW_UI=true` },
  { id: "ok-058", text: `<p>Our store is open Monday to Friday, 9:00 to 17:30. Saturdays 10:00 to 14:00. Closed on holidays.</p>` },
  { id: "ok-059", text: `// retry up to 5 times, waiting 200 ms, 400 ms, 800 ms and so on
let delay = 200;
for (let i = 0; i < 5; i++) { delay *= 2; }` },
  { id: "ok-060", text: `Rectangle area: width 12 times height 7 equals 84 square units. Perimeter: 2 * (12 + 7) = 38.` },
  { id: "ok-061", text: "Final score: Rovers 3, United 2. Goals at 12', 34', 51', 77' and 88'. Attendance 41,208." },
  { id: "ok-062", text: "The home team won 104-98. Top scorer had 31 points, 9 rebounds and 6 assists." },
  { id: "ok-063", text: "Set 1: 6-4, Set 2: 3-6, Set 3: 7-6 (7-3). The match lasted 3 hours 12 minutes." },
  { id: "ok-064", text: "League table after week 20: Lions 44 points, Hawks 41, Bears 39, Wolves 33." },
  { id: "ok-065", text: "She ran the 10K in 48:32, which is a pace of 4:51 per kilometer. Last year she ran 51:07." },
  { id: "ok-066", text: "Draft pick 14 of round 2. The player is 6 ft 4 in and weighs 215 lb." },
  { id: "ok-067", text: "The quiz had 40 questions. Average score was 31.5. The highest score was 39." },
  { id: "ok-068", text: "Chess puzzle 1184: white to move and mate in 3. Rating 1650." },
  { id: "ok-069", text: "Marathon results: winner 2:04:11, tenth place 2:09:45, median finisher 4:21:03, 1,820 finishers." },
  { id: "ok-070", text: "Poll: 54% in favor, 41% against, 5% undecided. Margin of error plus or minus 3.1 points, sample of 1,012." },
  { id: "ok-071", text: "Unemployment fell from 4.2% to 3.9% in the quarter. About 138,000 jobs were added." },
  { id: "ok-072", text: "Median home price rose 3.4 percent to $412,500. Inventory is up 11 percent from last year." },
  { id: "ok-073", text: "Population of the town grew from 12,480 in 2010 to 14,102 in 2020, an increase of 13 percent." },
  { id: "ok-074", text: "Rainfall in March totalled 82 mm over 14 days. The wettest day had 21 mm." },
  { id: "ok-075", text: "The train leaves platform 4 at 08:12 and arrives at 09:47. Change at the central station at 08:55." },
  { id: "ok-076", text: "Bus 22 runs every 12 minutes between 06:00 and 22:00. The last bus is at 23:35." },
  { id: "ok-077", text: "Train 513 is delayed by 18 minutes. New departure 17:41 from platform 9." },
  { id: "ok-078", text: "Flight LH 441 departs at 10:25 from gate B22 and boards at 09:45. Flight time 7 h 55 min." },
  { id: "ok-079", text: "Timetable: 06:15, 06:45, 07:15, 07:45, then every 10 minutes until 09:15." },
  { id: "ok-080", text: "Tram line 7 stops at Market Square at 12:04, 12:16, 12:28 and 12:40." },
  { id: "ok-081", text: "The ferry crossing takes 55 minutes. Departures at 8:00, 10:30, 13:00 and 17:15. Car fare 38 euros." },
  { id: "ok-082", text: "Route 66 bypass: 14.2 miles, estimated 21 minutes without traffic, 35 minutes at rush hour." },
  { id: "ok-083", text: "Platform 2 is closed for repairs until 5 April. Trains on line S3 use platform 5 instead." },
  { id: "ok-084", text: "Overnight sleeper departs at 22:40 and arrives the next day at 07:05. Berth 12, carriage 3." },
  { id: "ok-085", text: "Distance Paris to Lyon is about 465 km by road. By high speed train it takes 2 hours." },
  { id: "ok-086", text: "Pancakes: 200 g flour, 2 eggs, 300 ml milk, 1 tbsp sugar, a pinch of salt. Makes 8. Fry 2 minutes per side." },
  { id: "ok-087", text: "Bake the bread at 230 C for 35 minutes. Let it cool for 1 hour before slicing." },
  { id: "ok-088", text: "Tomato soup: 800 g tomatoes, 1 onion, 2 cloves of garlic, 500 ml stock. Simmer for 25 minutes." },
  { id: "ok-089", text: "Rice: 1 cup rice to 2 cups water. Boil, then cover and cook on low for 15 minutes." },
  { id: "ok-090", text: "Chocolate chip cookies: 250 g butter, 300 g sugar, 2 eggs, 400 g flour, 200 g chips. 180 C for 11 minutes. Makes 36." },
  { id: "ok-091", text: "Marinade for 4 chicken thighs: 3 tbsp soy sauce, 1 tbsp honey, 1 tsp ginger. 2 hours in the fridge." },
  { id: "ok-092", text: "Oatmeal ratio is 1 part oats to 2 parts milk. Cook for 5 minutes, stir often. Serves 2." },
  { id: "ok-093", text: "Lasagne: 12 sheets, 500 g mince, 700 ml tomato sauce, 400 ml bechamel. Bake 45 minutes at 190 C." },
  { id: "ok-094", text: "Cold brew: 100 g coarse coffee to 1 liter water. Steep 14 hours. Dilute 1 to 1 with water or milk." },
  { id: "ok-095", text: "Pickles: 500 ml vinegar, 500 ml water, 2 tbsp salt, 1 tbsp sugar. Jar for 3 days before eating." },
  { id: "ok-096", text: "Smoothie: 1 banana, 150 g berries, 200 ml oat milk, 1 tsp honey. Blend for 30 seconds. About 220 calories." },
  { id: "ok-097", text: "Grandma's pie needs 6 apples, 120 g sugar and a 28 cm tin. Oven at 175 C for 50 minutes." },
  { id: "ok-098", text: "Scale the recipe by 1.5: 300 g flour becomes 450 g and 2 eggs become 3. Bake 5 minutes longer." },
  { id: "ok-099", text: "Roast potatoes: 1 kg, 3 tbsp oil, 220 C, 45 minutes, turn once at 25 minutes." },
  { id: "ok-100", text: "Hot sauce: 10 chilies, 4 garlic cloves, 150 ml vinegar, 1 tsp salt. Keeps 3 weeks in the fridge." },
  { id: "ok-101", text: "The library has the book listed as ISBN 978-0-306-40615-7, 2nd edition, 412 pages, hardcover." },
  { id: "ok-102", text: "Please order ISBN 0-306-40615-2 for the course. The paperback is $38.50 and the e-book is $19.99." },
  { id: "ok-103", text: "Catalog entry: ISBN 978-3-16-148410-0, published 2019, shelf mark QA76 .M33, 3 copies available." },
  { id: "ok-104", text: "Reading list: ISBN 978-0-596-52068-7, ISBN 978-1-4028-9462-6, and ISBN 978-0-13-110362-7." },
  { id: "ok-105", text: "ISSN 1234-5679 identifies the journal. Volume 12, issue 3, pages 221 to 245." },
  { id: "ok-106", text: "Barcode 4006381333931 is for a pack of 10 pencils, weight 85 g." },
  { id: "ok-107", text: "Spare part: hex bolt M8 x 40, part number HB-M8-40-ZN, pack of 100, $9.80." },
  { id: "ok-108", text: "Replacement filter model RF-2210, fits dishwasher series 5 and 6. Part no. 00-1184-A. Stock: 42." },
  { id: "ok-109", text: "The bike needs 2 inner tubes, size 700 x 25C, part TUBE-700-25, and a chain, part CH-11S-116." },
  { id: "ok-110", text: "Printer cartridge cart-410XL yields 1,200 pages. Compatible with models P-3300 and P-3310." },
  { id: "ok-111", text: "Resistor 4.7 kOhm, 1/4 W, 5%, part number R-4K7-025. Reel of 5,000 costs $18.00." },
  { id: "ok-112", text: "Engine oil 5W-30, 5 liter can, article 77120. Change every 10,000 km or once a year." },
  { id: "ok-113", text: "Assembly step 4: attach panel B (part 21) to frame A (part 7) with 6 screws, size 4 x 30." },
  { id: "ok-114", text: "Light bulb LED E27, 9 W, 806 lumens, 2700 K, lifetime 15,000 hours. Model LB-9W-27." },
  { id: "ok-115", text: "Model number XR-5500 weighs 4.2 kg. Serial prefix SN-2026 indicates the production year." },
  { id: "ok-116", text: "Machine screw M3 x 12 stainless, article 10442. Box of 200 for $6.40." },
  { id: "ok-117", text: "Drill bit set DB-19: 19 pieces from 1 mm to 10 mm. Case is 28 cm wide." },
  { id: "ok-118", text: "Ink 664 black and tricolor are on sale. Buy two, save 15%." },
  { id: "ok-119", text: "The meeting is in room 214 on the second floor. Lab 3B is next door. The lecture hall is room 1008." },
  { id: "ok-120", text: "Exam location: Building C, room 305, seat rows 1 to 12. Starts at 9:00, ends at 11:30." },
  { id: "ok-121", text: "Conference room Maple seats 14 and is on level 3. Room Birch seats 6." },
  { id: "ok-122", text: "Hotel guests on floors 5 to 9 can use the lounge. Room 1208 has a sea view and costs $219 per night." },
  { id: "ok-123", text: "Clinic hours: room 12 is open Monday and Wednesday, room 14 on Tuesday and Thursday." },
  { id: "ok-124", text: "Gym schedule: spin class in studio 2 at 6:30, yoga in studio 1 at 7:15, boxing in studio 3 at 18:00." },
  { id: "ok-125", text: "Seminar 4 is held in room B-117. Remember to bring 25 printed copies of your handout." },
  { id: "ok-126", text: "Please send the slides to the committee. We meet in conference room 6 at 15:30 on the 9th." },
  { id: "ok-127", text: "Use code SUMMER25 at checkout for 25% off. Offer ends June 30." },
  { id: "ok-128", text: "Discount code FREESHIP2026 removes the shipping fee on orders over $40." },
  { id: "ok-129", text: "Promo: BOGO50 gives half off the second item. One use per order." },
  { id: "ok-130", text: "Refer a friend and both get 10 off with code FRIEND10. Valid for new customers only." },
  { id: "ok-131", text: "Voucher code NEWYEAR5 is worth 5 euros off a basket of 30 euros or more." },
  { id: "ok-132", text: "Coupon TEA3 gets 3 samples free with any tin of loose leaf tea." },
  { id: "ok-133", text: "Early bird tickets: use EARLY2026 to save $40. Regular price $199." },
  { id: "ok-134", text: "Seasonal markdowns: tag colors red 70%, yellow 50%, green 30%. Final sale items cannot be returned." },
  { id: "ok-135", text: "Mix and match: 3 for 2 on all paperbacks. Cheapest item is free." },
  { id: "ok-136", text: "Loyalty points: earn 1 point per dollar. 500 points equal a $5 reward. You now have 1,340 points." },
  { id: "ok-137", text: "The recipe card number is 17 of 52. It is the one with the lemon tart, 8 servings." },
  { id: "ok-138", text: "Concert doors open at 19:00, show starts at 20:00. Section 112, row F, seats 9 and 10." },
  { id: "ok-139", text: "Hex color #FF8800 is a bright orange. #003366 is a dark blue. rgb(0, 51, 102) is the same dark blue." },
  { id: "ok-140", text: "The device has IP 192.168.1.20 and the gateway is 192.168.1.1. Subnet mask 255.255.255.0." },
  { id: "ok-141", text: "Commit a3f9c1d fixes the typo in the readme. The one before it, 7be21c0, added the new chart." },
  { id: "ok-142", text: "The coordinates of the lighthouse are 40.7128 north, 74.0060 west. Elevation 28 meters." },
  { id: "ok-143", text: "Lottery draw: 04, 11, 23, 36, 42 and bonus 7. Jackpot rolled over to $12.4 million." },
  { id: "ok-144", text: "Unit conversion: 1 mile is 1.609 km. 1 inch is 25.4 mm. 1 pound is 0.4536 kg. 0 C is 32 F." },
  { id: "ok-145", text: "Temperature on Tuesday: low 6 C, high 15 C. Wind 20 km/h from the west. Chance of rain 30 percent." },
  { id: "ok-146", text: "The recipe makes 24 muffins. Each has about 190 calories, 8 g fat, 26 g carbs and 3 g protein." },
  { id: "ok-147", text: "Photo size 4032 x 3024 pixels, 3.1 MB, taken at f/1.8, ISO 100, 1/250 s." },
  { id: "ok-148", text: "The film runs 142 minutes and was released in 1994. It has a rating of 8.9 out of 10 from 2.7 million votes." },
  { id: "ok-149", text: "Song track list: 1. Morning Light (3:42), 2. Harbor Lamps (4:15), 3. Paper Boats (2:58)." },
  { id: "ok-150", text: "The 2026 budget is $4.2 million: $1.8 million staff, $1.1 million equipment, $1.3 million other." },
  { id: "ok-151", text: "Quarterly revenue was 18.6 million, up 7.2 percent. Operating margin 12.4 percent." },
  { id: "ok-152", text: "Interest rate is 4.75 percent a year. Monthly payment on a 20 year loan of 200,000 is about 1,288." },
  { id: "ok-153", text: "The stock closed at 142.38, up 1.2 percent. Volume was 3.4 million shares." },
  { id: "ok-154", text: "Exchange rate today: 1 euro is 1.08 dollars. 100 dollars buy 92.6 euros." },
  { id: "ok-155", text: "Mortgage calculator: price 350,000, down payment 20 percent, term 30 years, rate 6.1 percent." },
  { id: "ok-156", text: "Inflation was 2.9 percent in January and 3.1 percent in February. Core inflation held at 3.4." },
  { id: "ok-157", text: "Warehouse count: 1,204 units of SKU 55-A, 87 units of SKU 55-B, 0 units of SKU 55-C." },
  { id: "ok-158", text: "Total trips this month: 18,442. Peak day was the 12th with 1,019 trips. Average length 4.8 km." },
  { id: "ok-159", text: "A survey of 2,400 households found 63 percent recycle weekly, 22 percent monthly, 15 percent never." },
  { id: "ok-160", text: "Median commute is 27 minutes. Ten percent of workers travel more than an hour each way." },
  { id: "ok-161", text: "Clinical trial summary: 480 participants, 6 sites, 12 weeks. Dropout rate 7.5 percent." },
  { id: "ok-162", text: "Class average on the midterm was 72.4 with a standard deviation of 11.8. Median 74." },
  { id: "ok-163", text: "The table shows 5 columns and 120 rows. Column widths are 80, 120, 60, 60 and 200 pixels." },
  { id: "ok-164", text: "Speed limit is 55 mph on the highway and 25 mph in town. The fine for speeding starts at $90." },
  { id: "ok-165", text: "The pool is 25 meters long, 8 lanes. Water is kept at 27 C. Open lanes: 1, 2, 5 and 6." },
  { id: "ok-166", text: "Moon facts: distance 384,400 km, diameter 3,474 km, orbit period 27.3 days." },
  { id: "ok-167", text: "The tower is 324 meters high, has 1,665 steps and was finished in 1889." },
  { id: "ok-168", text: "Prime numbers below 30: 2, 3, 5, 7, 11, 13, 17, 19, 23, 29. Sum is 129." },
  { id: "ok-169", text: "Bake sale totals: cookies 142, brownies 98, cakes 17. Money raised was $614.50." },
  { id: "ok-170", text: "Car service: oil change 45.00, tire rotation 20.00, air filter 18.75. Mileage at service 62,310." },
  { id: "ok-171", text: "Quarter-mile track record: 11.8 seconds at 118 mph. The old record was 12.1 seconds." },
  { id: "ok-172", text: "Knitting pattern: cast on 84 stitches, work 12 rows of rib, then 60 rows in stocking stitch." },
  { id: "ok-173", text: "Workout plan: 4 sets of 8 squats at 60 kg, 3 sets of 10 presses at 35 kg, rest 90 seconds between sets." },
  { id: "ok-174", text: "Garden notes: plant tomatoes 60 cm apart, beans 10 cm apart, and lettuce 25 cm apart. Water 3 times a week." },
  { id: "ok-175", text: "Observation log: 21:14 saw Jupiter at 38 degrees altitude, 21:40 saw Saturn at 22 degrees." },
  { id: "ok-176", text: "The lecture slides are numbered 1 to 64. Slide 37 has the formula E = mc^2. Slide 52 shows the data table." },
  { id: "ok-177", text: "Paint needs: 2.5 liters for the walls (about 30 square meters) and 0.75 liters for the trim." },
  { id: "ok-178", text: "Page 217 of the manual explains how to reset the thermostat. Hold the button for 10 seconds." },
  { id: "ok-179", text: "Fuel economy 6.4 liters per 100 km. Tank holds 52 liters, so range is about 810 km." },
  { id: "ok-180", text: "Photo contest: 1st place gets $500, 2nd gets $250, 3rd gets $100. 312 entries received." },
  { id: "ok-181", text: `{"status":"ok","items":[{"sku":"A100","qty":3,"price":4.5},{"sku":"B200","qty":1,"price":12}],"total":25.5}` },
  { id: "ok-182", text: `{
  "city": "Lyon",
  "population": 522250,
  "area_km2": 47.9,
  "founded": -43
}` },
  { id: "ok-183", text: `version: "3.9"
services:
  web:
    image: example/web:1.4.2
    ports:
      - "8080:80"` },
  { id: "ok-184", text: `name,score,rank
Lions,44,1
Hawks,41,2
Bears,39,3` },
  { id: "ok-185", text: `| Version | Date | Notes |
|---------|------|-------|
| 1.0.0 | 2025-01-10 | first release |
| 1.1.0 | 2025-03-02 | adds export |` },
  { id: "ok-186", text: `<table>
<tr><th>Train</th><th>Departs</th><th>Platform</th></tr>
<tr><td>IC 215</td><td>08:12</td><td>4</td></tr>
<tr><td>RE 7</td><td>08:30</td><td>2</td></tr>
</table>` },
  { id: "ok-187", text: `127.0.0.1 - - [14/Mar/2026:10:02:11 +0000] "GET /index.html HTTP/1.1" 200 5120
127.0.0.1 - - [14/Mar/2026:10:02:12 +0000] "GET /logo.png HTTP/1.1" 304 0` },
  { id: "ok-188", text: `CACHE_SIZE=256
WORKERS=4
BATCH_LIMIT=500
REGION=eu-west-1` },
  { id: "ok-189", text: `[2026-03-14 09:00:00] job nightly-backup started
[2026-03-14 09:12:41] job nightly-backup finished, 18.3 GB written` },
  { id: "ok-190", text: `int main(void) {
    int sum = 0;
    for (int i = 1; i <= 100; i++) sum += i;
    return sum == 5050 ? 0 : 1;
}` },
  { id: "ok-191", text: `.card { width: 320px; padding: 16px; border-radius: 8px; color: #333333; }` },
  { id: "ok-192", text: `Thanks for the quick reply! The delivery is set for Thursday between 10 and 12, order 449120. Total was $58.30. See you then.` },
  { id: "ok-193", text: `Hi team, the planning meeting moved to 14:00 on the 18th. Agenda: roadmap (20 min), budget (15 min), hiring (10 min). Room 4A.` },
  { id: "ok-194", text: `Reminder: the 7:45 shuttle to the airport leaves from door 3. The ride takes about 25 minutes, so we arrive around 8:10.` },
  { id: "ok-195", text: `Dear members, the club fee for 2026 is 60 euros, or 35 euros for students. Pay by the 31st of January to keep your seat.` },
  { id: "ok-196", text: `> Can you confirm the quote?
> It was number 7712, for 18 chairs at $42 each.
Yes, confirmed. Total $756.` },
  { id: "ok-197", text: `Best wishes,
The Garden Shop
Open daily 9 to 6
Order line: ask for the sales desk` },
  { id: "ok-198", text: `Chat log:
[10:02] Sam: did the build pass
[10:03] Ana: yes, 212 tests, 0 failures
[10:03] Sam: great, tag it 2.3.0` },
  { id: "ok-199", text: `Voicemail transcript: hi it's the garage, your car is ready, the bill is 284 dollars, we close at 6 today, thanks, bye.` },
  { id: "ok-200", text: `OCR scan of a menu: S O U P   4 . 5 0   S A L A D   6 . 2 5   B U R G E R   1 1 . 9 0   F R I E S   3 . 5 0` },
  { id: "ok-201", text: `Task list: 1) buy 2 liters of milk, 2) pick up the 3 pm parcel, 3) call about booking 8841, 4) return 5 library books by the 20th.` },
  { id: "ok-202", text: "Le train de 8h12 arrive à 9h47. Le billet coûte 23,50 euros. Réservation obligatoire, place 62, voiture 5." },
  { id: "ok-203", text: "La receta lleva 300 g de harina, 3 huevos y 250 ml de leche. Hornear 40 minutos a 180 grados. Para 8 personas." },
  { id: "ok-204", text: "Der Zug fährt um 7:05 von Gleis 3 ab. Die Fahrt kostet 19,90 Euro, Sitzplatz 44, Wagen 7." },
  { id: "ok-205", text: "O pedido número 55012 custa 89,90 reais e chega em 5 dias úteis. Cupom de desconto: PRIMEIRA10." },
  { id: "ok-206", text: "Il biglietto costa 12,50 euro. Il treno parte alle 14:20 dal binario 6 e arriva alle 16:05." },
  { id: "ok-207", text: "Offer valid for 14 days from the date of issue. Reference QT-2026-0087. Please quote it in all emails." },
  { id: "ok-208", text: "Shelf 3, bin 14: 60 units of cable ties, 200 mm. Reorder level 25. Last counted on the 2nd." },
  { id: "ok-209", text: "Tickets for the 3 pm show are sold out. There are 40 seats left for the 6 pm show at $15 each." },
  { id: "ok-210", text: "A standard A4 sheet is 210 by 297 mm. The ream of 500 sheets weighs about 2.5 kg at 80 gsm." },
  { id: "ok-211", text: "The ebook has 36 chapters, 118,000 words, and a reading time of about 7 hours 50 minutes." },
  { id: "ok-212", text: "Stage 3 climb: 4.2 km at 7.8 percent, summit at 1,980 m. Riders took 12 minutes at the front." },
  { id: "ok-213", text: "Water bill for March: 14.2 cubic meters at 3.10 per unit plus a 12.00 fixed charge. Total 56.02." },
  { id: "ok-214", text: "UUID for the test fixture is 550e8400-e29b-41d4-a716-446655440000. It is not tied to any person." },
  { id: "ok-215", text: "Dimensions of the desk: 140 cm wide, 70 cm deep, 74 cm high. Weight 28 kg. Assembly takes about 45 minutes." },
];
