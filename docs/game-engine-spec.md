# SupplyChainFactories: game engine spec

Dec 21, 2026 · Ram

This is the complete rules specification for building the game engine. It covers every rule, number and card. The user interface is specified separately.

## 1. Overview and scope

SupplyChainFactories is an online strategy game for 3–4 players. Each player runs a secret factory: they buy one-of-a-kind machines, make anonymous deals with rivals and race to fill orders. A game lasts 15 rounds, about 30–40 minutes. The player with the most points at the end wins.

- **Turns are simultaneous.** Every round is a night, when all players plan in secret, followed by a day, when everything runs automatically.
- **The server is the authority.** Clients send intents; the server validates them, resolves everything and sends each player only what they’re allowed to see (section 10).
- **Randomness:** deck shuffles, event targets and coin-flip tiebreaks use a seeded random generator, so games can be replayed from the seed and the list of player actions.
- **Not included:** workers, sabotage and computer-controlled players are not part of this version.

**Terms used in this spec**

| Term | Meaning |
| --- | --- |
| Round n | Night n followed by day n, for n = 1 to 15 |
| Order | A card that scores points and pays cash when filled. Public orders are shared; each player has one private order |
| Contract | A deal between two players. Contracts never score points |
| Card pick | The one machine card, upgrade card or deed a player can buy each night |
| Stock | All materials a player owns. There is no storage limit |
| Slot | A place for a machine. Each player has 8 |

## 2. Materials and game state

There are 10 materials in three tiers.

| Tier | Materials | Value |
| --- | --- | --- |
| Raw (from mines) | iron ore, coal, bauxite, copper ore | $10 |
| Product | steel, aluminum, bronze, motor parts | $40 |
| Advanced | cable, alloy | $80 |

“Value” sets order pay, vendor buy prices and the balance of cards. Materials are whole units.

**State per player**

- Company, starting crate, cash (whole dollars, may go negative; see 8.7), points
- Stock: count of each of the 10 materials
- Mines: units per day of each raw material
- Machines: up to 6 slots (Expansion adds 2); each machine has a card id, a run setting (Off, Once, Twice, or Three times with Overdrive) and at most one attached upgrade
- Unattached machine upgrades, factory upgrades
- Private order, deeds bought (0–5)
- Contracts: open posts, offers sent, signed contracts
- Tonight’s choices: order pick, card pick, finalized flag

**Shared state**

- Round number (1–15) and phase (night or reveal or day)
- Public order slots: 2 small and 1 big, each with the round it appeared
- Order piles: small and big, each shuffled
- Machine row (5 cards) and machine deck; upgrade row (3 cards) and upgrade deck
- Event deck, current event (with its chosen target and days left) and the next two events
- Discard piles for orders, machine cards and upgrade cards

## 3. Setup

**3.1 Rooms.** A host creates a room and gets a room code. Others join with the code. The host can start with 3 or 4 players.

**3.2 Companies.** Shuffle the four companies and deal one to each player.

| Company | Mines (3 a day each) | Starting machine | Starter private order |
| --- | --- | --- | --- |
| Steelworks | iron ore, coal | Furnace | Order 1, Steel beams |
| Aluminum works | bauxite, coal | Smelter | Order 2, Window frames |
| Bronze works | bauxite, copper ore | Foundry | Order 3, Bearing set |
| Motor works | copper ore, iron ore | Motor shop | Order 4, Pump motors |

**3.3 Each player starts with:** $100, 0 points, two mines making 3 units a day each, their starting machine in slot 1 set to Once, 2 units of their company’s product, and their starter private order. Starting machines are separate from the machine deck.

**3.4 Decks.**

1. **Orders:** remove orders 1–4. Starters for companies not in play go into the small pile. Small pile = orders 5–32 plus any unused starters; big pile = orders 33–64. Shuffle both. Deal 2 small and 1 big into the public slots.
2. **Machine deck:** shuffle all 40 cards and deal 5 face up into the machine row.
3. **Upgrade deck:** shuffle all 24 cards and deal 3 face up into the upgrade row.
4. **Events:** shuffle the 12 events. Reveal the first two as “coming next”. The first starts on round 3.

**3.5 Starting crate.** After seeing the public orders and the first two events, each player chooses one crate in secret, including which machine or raw material it gives. Choices are revealed together once everyone has chosen, and two players may choose the same crate.

| Crate | Contents |
| --- | --- |
| Extra goods | 1 each of the three products their company doesn’t make |
| Extra machine | One basic machine of another company (player’s choice), placed in slot 2, plus $80 |
| Extra mine | +1 unit a day of a raw material their company doesn’t mine (player’s choice) |

Then night 1 begins.

## 4. Round structure and resolution order

Each round n has three phases: night, reveal and day.

### 4.1 Night n: all players act at once, in secret

Until they finalize, a player may do any of these, in any order:

- **Vendor (takes effect at once):** buy raw materials or sell anything (section 10.1).
- **Contracts:** post, make offers, accept an offer on a post from the previous night, cancel, propose or answer rate changes (section 8).
- **Factory:** set each machine to Off, Once or Twice (Three times with Overdrive), throw away a machine, attach an unattached upgrade, set Retool frame recipes. Settings persist until changed.
- **Order pick:** choose one order to fill: a public order or their private order. They must hold all the goods it needs when they finalize. Those goods are reserved: they can’t be sold to the vendor or used for contract payments that night.
- **Card pick:** choose one machine row card, one upgrade row card or one deed. They must have enough cash for its price when they finalize. The cash is reserved, so vendor purchases and contract payments that night can’t use it.
- **Finalize:** locks their choices. They can undo it until the last player finalizes.

The night ends when every connected player has finalized. If a player disconnects, the game waits. The host can remove them (section 10.4).

### 4.2 Reveal

Steps run in this exact order. **Every tiebreak in the reveal uses points as they were at the start of the reveal:** fewer points wins, then a seeded coin flip.

1. **Contracts:** accepted offers become signed contracts (section 8.3). Loans and IOUs pay their up-front part now.
2. **Orders:** resolve public slots left to right. If one player picked an order, they fill it. If several did, the tiebreak picks the winner and the others keep their goods. Private orders always succeed. Filling removes the goods and adds the cash and points (section 7).
3. **Card picks:** resolve machine row positions oldest to newest, then upgrade row positions, then deeds. Ties are settled the same way; a loser keeps their cash. Bought machines and upgrades go into a “delivery” area and arrive at the start of night n+1.
4. **Refill orders** (section 7.4), then **refill both card rows** (section 6.1).
5. **Game end check:** if n = 15, the game ends now (section 10.3). Day 15 doesn’t run.
6. **Show the reveal to players:** each pick is announced one at a time, orders first, then cards, naming the player. When two players picked the same thing, both names are shown, then the winner.

### 4.3 Day n: runs automatically

1. **Mines** add their daily output to stock (section 5.1).
2. **Machines run** (section 5.2).
3. **Contracts ship and pay** (section 8.5).
4. **Contract days left** go down by 1. Contracts at 0 days end.
5. **Events:** if the current event’s last round was n, the next event starts with night n+1 (section 9).
6. **Delivered cards** from this reveal are added to factories, ready for night n+1.

Then night n+1 begins. Players see a report of what their mines, machines and contracts did.

## 5. Production

### 5.1 Mines

Each day, a player’s stock of each raw material goes up by their mine output for it. Output comes from starting mines (3 each), the Extra mine crate (+1), mine cards (+2 each) and Deep shafts (+1 to one starting mine). Mine strike and Rich vein change it (section 9).

### 5.2 Machines

Each machine has a recipe: inputs → outputs. One **run** takes the inputs from stock and adds the outputs. A machine runs as many times as its setting allows, stopping early if inputs run out.

| Setting | Runs that day |
| --- | --- |
| Off | 0 |
| Once (default for every new machine) | 1 |
| Twice | 2 |
| Three times | 3, only with Overdrive |

Power cut caps every machine at 1 run. Cheap power adds 1 run to every machine that isn’t Off.

### 5.3 Run order (automatic)

Players never arrange machines. Each day, the engine runs them in two passes:

1. **Pass 1:** machines whose inputs are all raw materials, in slot order.
2. **Pass 2:** machines that use at least one product, in slot order.

Within a pass, each machine does all its runs before the next machine starts.

### 5.4 Protected goods

Before machines run, the engine works out what each player must ship that day for contracts (section 8.5). Those amounts are protected: a machine may only use stock above them. Machines can still add to protected materials, so a shipment can come from that day’s output.

### 5.5 Machine upgrades during production

- **Lean design:** on the first run each day, the chosen input needs 1 fewer.
- **Retool frame:** the machine uses the basic recipe chosen that night.
- **Premium finish:** no effect on production (section 7.3).

### 5.6 Slots

Each player has 6 slots (8 with Expansion). Mine cards take no slot. At night a player can throw away any machine at no cost or refund; its attached upgrade is lost. A player who receives a machine with no free slot can’t finalize until they throw a machine away, which may be the new one.

## 6. Card rows and deeds

Each night a player may make **one card pick**: one machine row card, one upgrade row card or one deed. Builders’ week allows two picks (section 9).

| Row | Cards face up | Prices, oldest to newest |
| --- | --- | --- |
| Machine row | 5 | $40, $60, $80, $100, $120 |
| Upgrade row | 3 | $40, $60, $80 |

Purchasing office takes $20 off machine and upgrade cards, to a minimum of $20.

### 6.1 Refilling a row (reveal step 4)

1. Remove cards bought this reveal.
2. If nobody bought from this row this reveal, discard the oldest card.
3. Slide the remaining cards toward the oldest end, keeping their order.
4. Fill empty positions at the newest end from that row’s deck.
5. If the deck is empty, shuffle that row’s discard pile to form a new deck. If both are empty, leave the position empty.

The two rows refill separately: buying from one row doesn’t stop the other from discarding.

### 6.2 Machine cards

A machine card arrives at the start of the next night and goes in the first free slot, set to Once. A mine card adds its output to the player’s mines and takes no slot. All 40 cards are listed in section 12.2.

### 6.3 Upgrade cards

- **Machine upgrades** arrive unattached. At any later night, the player attaches one to a machine with no upgrade. Once attached, it can’t be moved. Throwing the machine away destroys the upgrade. Lean design’s input is chosen when it’s attached.
- **Factory upgrades** take effect from the night they arrive and last all game. Deep shafts’ mine is chosen when it arrives. A player can’t pick a factory upgrade they already own.

All 24 cards are listed in section 12.3.

### 6.4 Deeds

A deed is 1 point bought with cash, using the night’s card pick. Each player’s prices rise with their own purchases only:

| Player’s deed | 1st | 2nd | 3rd | 4th | 5th |
| --- | --- | --- | --- | --- | --- |
| Price | $120 | $160 | $200 | $240 | $280 |

The limit is 5 deeds per player. Deeds can’t be sold back. The point is added at reveal step 3 and is public at once. Deeds are never contested. During Builders’ week, a player may buy two deeds in one night, at their next two prices.

## 7. Orders

### 7.1 Order cards

Each order asks for exact amounts of 1–3 kinds of product or advanced goods. Its points are (products + 2 × advanced goods) ÷ 2. It pays $80 per point. All 64 cards are listed in section 12.1.

- **Small pile:** 2–3 points. **Big pile:** 4–6 points.
- **Public slots:** 3 at all times, slots A and B from the small pile and slot C from the big pile.
- **Private order:** each player has 1, drawn from the small pile.

### 7.2 Filling (reveal step 2)

A player may fill at most 1 order per night (Builders’ week doesn’t change this). Their goods leave their stock.

|  | Public order | Private order |
| --- | --- | --- |
| Points | Card points (+1 during Rush orders) | Card points − 1 |
| Cash | $80 per card point | $80 per card point |
| Contested? | Yes: tiebreak in 4.2 | No |

### 7.3 Cash bonuses

- **Product boom:** +$20 for each unit of the boom product in the order.
- **Premium finish:** +$10 for each unit in the order of a product or advanced good that one of the player’s Premium finish machines makes. Several Premium finish machines making the same good don’t stack.

### 7.4 Refilling orders (reveal step 4)

1. Each filled public slot gets a new card from its pile.
2. If no public order was filled this reveal, the public order that has been face up longest is discarded and replaced from its pile. If two tie, discard the leftmost.
3. A player who filled their private order draws a new one from the small pile. With Private client, they draw 2, choose 1 during the next night and discard the other. If they finalize without choosing, they keep the first card drawn.
4. During Big projects, every new public card comes from the big pile, in any slot.
5. If a pile is empty, shuffle its discards into a new pile.

New cards are face up from the start of the next night.

## 8. Contracts

Contracts are anonymous deals between two players. Every material can be traded, raw or finished.

### 8.1 Types

| Type | Terms | When things move |
| --- | --- | --- |
| Supply | Seller sends q of one material a day; buyer pays $p a day; length 1–5 days; fee $0–$20 per day left | Every day of the contract |
| Swap | Each side sends a set amount of one material a day; length 1–5 days; fee $0–$20 per day left | Every day of the contract |
| Loan | Lender pays $c at signing; borrower repays $r after d days (1–5); late fee $0–$20 per day late | Signing, then the due day |
| IOU | One side gives cash or goods at signing; the other delivers named goods after d days (1–5); late fee $0–$20 per day late | Signing, then the due day |

The poster chooses the type and which side they’re on.

### 8.2 Posting and offers (night n)

- A player may have up to 3 open posts and 5 open offers. All amounts are whole numbers: 1–10 units a day, and $0–$500 for any cash amount.
- A post is shown to every other player during night n, without the poster’s name.
- Each other player can: **decline** (hides it for them), **offer as is**, or **offer with changes** to any number field. Type and sides can’t change.
- Offers are private: only the poster sees them. Nobody sees others’ offers or how many there are.
- An offer can be withdrawn during night n. After night n ends, it’s binding until the post expires.

### 8.3 Accepting (night n+1)

- The poster sees every offer and may accept one. The contract is signed at reveal step 1 of round n+1.
- At signing: if the offerer already has the maximum number of signed contracts, the offer is void and nothing happens. A poster at the maximum can’t accept.
- Loan and IOU up-front payments move at signing. If the payer can’t cover them from cash and goods not reserved for that night’s picks, the contract is void with no fee.
- The post and all its other offers expire at the end of that reveal.
- **Broker:** the poster sees offers during night n and can accept them that same night; signing happens at reveal n.
- **Limit:** 3 signed contracts per player, counting both sides (4 with Trade office). A loan or IOU counts until it’s settled.

### 8.4 Timing

A supply or swap signed at reveal m makes its first delivery on day m. “Days left” counts deliveries still to come, including the next one. A loan or IOU signed at reveal m with d days is due on day m + d − 1.

### 8.5 Shipping (day step 3)

Contracts are processed in the order they were signed.

- **Supply:** if the seller holds the goods and the buyer holds the cash, both move. If the seller is short, the seller pays the buyer fee × days left and the contract ends. If the buyer is short of cash, the buyer pays the seller fee × days left and the contract ends. If both are short, no money moves and the contract ends.
- **Swap:** the same, with each side’s goods in place of cash.
- **Loan or IOU due:** if the debtor can pay, the debt is settled. If not, they stay in debt, pay the late fee that day and try again every following day.

### 8.6 Cancelling and rate changes (at night)

- **Cancel:** either side of a supply or swap can cancel by paying the other side fee × days left. The contract ends before the next day. Trade office halves the fee, rounded up. During Open contracts, cancelling is free. Loans and IOUs can’t be cancelled.
- **Rate change:** either side of a supply or swap can propose a new price, length or fee. The other side sees it the next night. If they accept, it applies from that night’s day. The old terms stay until then.

### 8.7 Negative cash and debts

Fees are always paid, even if cash goes below $0. While a player’s cash is negative, they can’t buy from the vendor, pick cards or deeds, or make offers or posts that need cash. All income reduces the debt first. At game end, unpaid loans and IOUs are paid at full value in cash, which can leave a player below $0.

## 9. Events

- **One event at a time, from round 3.** Rounds 1 and 2 have none, and the first event starts after day 2.
- **Length:** an event lasting k rounds that starts in round s is active for nights and days s to s + k − 1. The next event starts in the following round.
- **Visible ahead:** players always see the current event (with rounds left) and the next two events, with their start rounds.
- **Targets:** if an event names a material or product, the engine picks it at random when the event first appears among the next two, so players know it in advance.
- **Deck:** 12 events are shuffled at setup. A game uses about 4. If the deck runs out, reshuffle every event that isn’t current or coming next.

Every event, its length and its exact effect are listed in section 12.4.

## 10. Vendor, visibility and end of game

### 10.1 Vendor

The vendor trades instantly during the night.

|  | Raw | Product | Cable or alloy |
| --- | --- | --- | --- |
| Vendor sells at | $15 | Not sold | Not sold |
| Vendor buys at | $5 | $20 | $40 |

- **Buying limit:** 4 raw units per player per night (6 at $12 each with Vendor account).
- **Selling:** no limit. Sales office lets a player sell 1 raw material or product a night at full value ($10 or $40).
- **Events:** Vendor closed stops selling (buying still works). Vendor sale sets raw to $10. Surplus sale buys everything at full value.

### 10.2 Visibility

| Everyone sees | Only the owner sees |
| --- | --- |
| Each player’s name, company and starting crate | Stock and exact mine output |
| Points and deeds | Which machines and upgrades they own, and their settings |
| Cash at the start of the night | Private order |
| Number of machines and number of upgrades | Posts they made, offers they sent or received, signed contracts |
| The last order each player filled | Tonight’s picks, until the reveal |
| Who has finalized |  |
| Public orders, both card rows, events, vendor prices |  |
| All posts, without names |  |

The two sides of a contract see its terms but never each other’s names.

### 10.3 End of game

The game ends at step 5 of the round 15 reveal. Unpaid loans and IOUs are settled in cash (8.7). The most points wins. If tied, the most cash wins. If still tied, the players share the win.

### 10.4 Leaving

Any player can leave at any time. They’re out of the game for good, with the same effects as being removed (below), and the night no longer waits for them. If the host leaves the lobby before the game starts, the room closes.

If a player disconnects, the night waits for them. The host can remove a player: their contracts end with no fees, their public picks are cancelled, their posts and offers are withdrawn, and they’re shown as out of the game. The game continues with the others, even if only 2 remain.

## 11. Constants

Keep these in one config file so they can be tuned after playtests.

| Constant | Value |
| --- | --- |
| Players | 3–4 |
| Rounds | 15 |
| First event round | 3 |
| Starting cash | $100 |
| Starting mine output | 3 a day, for each of 2 raw materials |
| Starting product | 2 units |
| Machine slots | 6 (+2 with Expansion) |
| Material values | raw $10, product $40, advanced $80 |
| Order pay | $80 per card point |
| Private order points | card points − 1 |
| Public order slots | 2 small, 1 big |
| Machine row prices | $40, $60, $80, $100, $120 |
| Upgrade row prices | $40, $60, $80 |
| Deed prices | $120, $160, $200, $240, $280 (max 5) |
| Card picks per night | 1 (2 during Builders’ week) |
| Orders filled per night | 1 |
| Vendor raw price | $15 (Vendor account $12; Vendor sale $10) |
| Vendor raw limit | 4 a night (Vendor account 6) |
| Vendor buys at | half value (Surplus sale: full value) |
| Signed contract limit | 3 (Trade office 4) |
| Open posts / open offers | 3 / 5 |
| Contract length / due days | 1–5 |
| Contract fee | $0–$20 per day left or per day late |
| Crate: extra machine cash | $80 |
| Crate: extra mine | +1 a day |
| Mine card | +2 a day |
| Purchasing office discount | $20, minimum price $20 |
| Product boom bonus | +$20 per unit |
| Premium finish bonus | +$10 per unit |

## 12. Card lists

### 12.1 Order deck (64 cards)

Numbers are units needed. Pays is $80 per point; private orders score 1 point less.

| # | Order | Pile | Steel | Aluminum | Bronze | Motor parts | Cable | Alloy | Points | Pays |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Steel beams | Starter | 4 | | | | | | 2 | $160 |
| 2 | Window frames | Starter | | 4 | | | | | 2 | $160 |
| 3 | Bearing set | Starter | | | 4 | | | | 2 | $160 |
| 4 | Pump motors | Starter | | | | 4 | | | 2 | $160 |
| 5 | Fence sensors | Small | 2 | | | | 1 | | 2 | $160 |
| 6 | Drone shells | Small | | 2 | | | | 1 | 2 | $160 |
| 7 | Valve kit | Small | | | 2 | | | 1 | 2 | $160 |
| 8 | Power tools | Small | | | | 2 | 1 | | 2 | $160 |
| 9 | Drill bits | Small | 2 | | | | | 1 | 2 | $160 |
| 10 | Light poles | Small | | 2 | | | 1 | | 2 | $160 |
| 11 | Switchboard | Small | | | 2 | | 1 | | 2 | $160 |
| 12 | Racing engine | Small | | | | 2 | | 1 | 2 | $160 |
| 13 | Truck frame | Small | 4 | 2 | | | | | 3 | $240 |
| 14 | Trailer body | Small | 2 | 4 | | | | | 3 | $240 |
| 15 | Boat propeller | Small | | | 4 | 2 | | | 3 | $240 |
| 16 | Water pump | Small | | | 2 | 4 | | | 3 | $240 |
| 17 | Armor plate | Small | 2 | | | | | 2 | 3 | $240 |
| 18 | Solar mounts | Small | | 2 | | | 2 | | 3 | $240 |
| 19 | Ship wiring | Small | | | 2 | | 2 | | 3 | $240 |
| 20 | Turbine rotor | Small | | | | 2 | | 2 | 3 | $240 |
| 21 | Gate hardware | Small | 4 | | 2 | | | | 3 | $240 |
| 22 | Bell tower | Small | 2 | | 4 | | | | 3 | $240 |
| 23 | Ventilation fans | Small | | 4 | | 2 | | | 3 | $240 |
| 24 | Electric scooters | Small | | 2 | | 4 | | | 3 | $240 |
| 25 | Radio mast | Small | 2 | | | | 1 | 1 | 3 | $240 |
| 26 | Weather balloon rig | Small | | 2 | | | 1 | 1 | 3 | $240 |
| 27 | Diving gear | Small | | | 2 | | 1 | 1 | 3 | $240 |
| 28 | Robot arm | Small | | | | 2 | 1 | 1 | 3 | $240 |
| 29 | Museum dome | Small | 2 | 2 | 2 | | | | 3 | $240 |
| 30 | Conveyor belt | Small | 2 | 2 | | 2 | | | 3 | $240 |
| 31 | Harbor winch | Small | 2 | | 2 | 2 | | | 3 | $240 |
| 32 | Seaplane floats | Small | | 2 | 2 | 2 | | | 3 | $240 |
| 33 | Freight lift | Big | 4 | | 2 | 2 | | | 4 | $320 |
| 34 | Concert hall roof | Big | 2 | 2 | 4 | | | | 4 | $320 |
| 35 | Delivery vans | Big | 2 | 2 | | 4 | | | 4 | $320 |
| 36 | Patrol boat | Big | | 4 | 2 | 2 | | | 4 | $320 |
| 37 | Drawbridge | Big | 4 | | 2 | | 1 | | 4 | $320 |
| 38 | Deep-sea anchor | Big | 2 | | 4 | | | 1 | 4 | $320 |
| 39 | Glider fleet | Big | | 4 | | 2 | | 1 | 4 | $320 |
| 40 | Tram cars | Big | | 2 | | 4 | 1 | | 4 | $320 |
| 41 | Lighthouse | Big | 3 | 2 | 3 | | | | 4 | $320 |
| 42 | Mining drill | Big | 3 | | 3 | 2 | | | 4 | $320 |
| 43 | Farm tractors | Big | 2 | 3 | | 3 | | | 4 | $320 |
| 44 | Ferry engines | Big | | 3 | 2 | 3 | | | 4 | $320 |
| 45 | Cable car | Big | 2 | | | | 2 | 1 | 4 | $320 |
| 46 | Satellite frame | Big | | 2 | | | 1 | 2 | 4 | $320 |
| 47 | Research submarine | Big | | | 2 | | 1 | 2 | 4 | $320 |
| 48 | Wind turbine | Big | | | | 2 | 2 | 1 | 4 | $320 |
| 49 | Construction crane | Big | 6 | 2 | | 2 | | | 5 | $400 |
| 50 | Airport hangar | Big | 2 | 6 | 2 | | | | 5 | $400 |
| 51 | Assembly robots | Big | 2 | | 2 | 6 | | | 5 | $400 |
| 52 | Desalination plant | Big | | 2 | 6 | 2 | | | 5 | $400 |
| 53 | Bank vault | Big | 6 | | | | | 2 | 5 | $400 |
| 54 | Transmission towers | Big | | 6 | | | 2 | | 5 | $400 |
| 55 | Tidal generator | Big | | | 6 | | 2 | | 5 | $400 |
| 56 | Jet engines | Big | | | | 6 | | 2 | 5 | $400 |
| 57 | Sports stadium | Big | 5 | 4 | 3 | | | | 6 | $480 |
| 58 | Bullet train | Big | 4 | 5 | | 3 | | | 6 | $480 |
| 59 | Icebreaker ship | Big | 3 | | 5 | 4 | | | 6 | $480 |
| 60 | Hydro dam turbines | Big | | 3 | 4 | 5 | | | 6 | $480 |
| 61 | Oil platform | Big | 5 | | 3 | | | 2 | 6 | $480 |
| 62 | Suspension bridge | Big | 3 | | 5 | | 2 | | 6 | $480 |
| 63 | Space telescope | Big | | 5 | | 3 | 2 | | 6 | $480 |
| 64 | Rocket launch pad | Big | | 3 | | 5 | | 2 | 6 | $480 |

### 12.2 Machine deck (40 cards)

Starting machines are not in this deck. They use the same recipes as cards 1–4.

| # | Machine | One run | Type | Pass |
| --- | --- | --- | --- | --- |
| 1 | Furnace | 1 iron ore + 1 coal → 1 steel | Basic | 1 |
| 2 | Smelter | 1 bauxite + 1 coal → 1 aluminum | Basic | 1 |
| 3 | Foundry | 1 bauxite + 1 copper ore → 1 bronze | Basic | 1 |
| 4 | Motor shop | 1 iron ore + 1 copper ore → 1 motor part | Basic | 1 |
| 5 | Coal furnace | 3 coal → 1 steel | Single ore | 1 |
| 6 | Iron furnace | 3 iron ore → 1 steel | Single ore | 1 |
| 7 | Coal smelter | 3 coal → 1 aluminum | Single ore | 1 |
| 8 | Bauxite smelter | 3 bauxite → 1 aluminum | Single ore | 1 |
| 9 | Copper foundry | 3 copper ore → 1 bronze | Single ore | 1 |
| 10 | Bauxite foundry | 3 bauxite → 1 bronze | Single ore | 1 |
| 11 | Copper motor press | 3 copper ore → 1 motor part | Single ore | 1 |
| 12 | Iron motor press | 3 iron ore → 1 motor part | Single ore | 1 |
| 13 | Big furnace | 2 iron ore + 2 coal → 2 steel | Big | 1 |
| 14 | Big smelter | 2 bauxite + 2 coal → 2 aluminum | Big | 1 |
| 15 | Big foundry | 2 bauxite + 2 copper ore → 2 bronze | Big | 1 |
| 16 | Big motor shop | 2 iron ore + 2 copper ore → 2 motor parts | Big | 1 |
| 17 | Wire drawer | 1 steel + 2 copper ore → 1 cable | Upgrade | 2 |
| 18 | Motor winder | 1 motor part + 2 coal → 1 cable | Upgrade | 2 |
| 19 | Foil roller | 1 aluminum + 2 copper ore → 1 alloy | Upgrade | 2 |
| 20 | Bronze alloyer | 1 bronze + 2 coal → 1 alloy | Upgrade | 2 |
| 21 | Steel cable mill | 3 steel → 2 cable | Bulk | 2 |
| 22 | Motor cable mill | 3 motor parts → 2 cable | Bulk | 2 |
| 23 | Aluminum alloy mill | 3 aluminum → 2 alloy | Bulk | 2 |
| 24 | Bronze alloy mill | 3 bronze → 2 alloy | Bulk | 2 |
| 25 | Steel and motor works | 2 iron ore + 1 coal + 1 copper ore → 1 steel + 1 motor part | Two in one | 1 |
| 26 | Twin furnace | 1 iron ore + 1 bauxite + 2 coal → 1 steel + 1 aluminum | Two in one | 1 |
| 27 | Twin foundry | 1 iron ore + 1 bauxite + 2 copper ore → 1 motor part + 1 bronze | Two in one | 1 |
| 28 | Twin smelter | 2 bauxite + 1 coal + 1 copper ore → 1 aluminum + 1 bronze | Two in one | 1 |
| 29 | Cable line | 2 iron ore + 1 coal + 1 copper ore → 1 cable | From scratch | 1 |
| 30 | Copper cable line | 1 iron ore + 1 coal + 2 copper ore → 1 cable | From scratch | 1 |
| 31 | Alloy line | 2 bauxite + 1 coal + 1 copper ore → 1 alloy | From scratch | 1 |
| 32 | Copper alloy line | 1 bauxite + 1 coal + 2 copper ore → 1 alloy | From scratch | 1 |
| 33–34 | Iron ore mine | +2 iron ore a day, no slot | Mine | — |
| 35–36 | Coal mine | +2 coal a day, no slot | Mine | — |
| 37–38 | Bauxite mine | +2 bauxite a day, no slot | Mine | — |
| 39–40 | Copper ore mine | +2 copper ore a day, no slot | Mine | — |

### 12.3 Upgrade deck (24 cards)

| Upgrade | Copies | Kind | Effect |
| --- | --- | --- | --- |
| Overdrive | 5 | Machine | The machine can be set to Three times |
| Lean design | 4 | Machine | Chosen at attach time: one input with quantity 2 or more. The first run each day needs 1 fewer of it |
| Premium finish | 3 | Machine | +$10 per unit, in orders, of the goods this machine makes (7.3) |
| Retool frame | 3 | Machine | Basic machines only, including starting machines. Each night, choose which of the 4 basic recipes it uses |
| Expansion | 2 | Factory | +2 machine slots |
| Deep shafts | 1 | Factory | Choose one starting mine: +1 a day |
| Trade office | 1 | Factory | +1 signed contract; cancel fees are halved, rounded up |
| Broker | 1 | Factory | Offers on your posts arrive the same night (8.3) |
| Vendor account | 1 | Factory | Vendor sells you up to 6 raw a night at $12 |
| Sales office | 1 | Factory | Once a night, sell 1 raw material or product to the vendor at full value |
| Purchasing office | 1 | Factory | Machine and upgrade cards cost $20 less, minimum $20 |
| Private client | 1 | Factory | Draw 2 private orders, keep 1 (7.4) |

A machine holds at most one upgrade. A player can’t own two of the same factory upgrade.

### 12.4 Event deck (12 cards)

| Event | Rounds | Target | Effect while active |
| --- | --- | --- | --- |
| Mine strike | 3 | A raw material | Every player’s daily output of it is halved, rounded up |
| Rich vein | 3 | A raw material | Every player with output of it gets +2 a day |
| Vendor closed | 3 | — | The vendor doesn’t sell. It still buys |
| Vendor sale | 4 | — | The vendor sells raw materials at $10 (Vendor account also $10) |
| Power cut | 3 | — | Every machine runs at most once a day |
| Cheap power | 4 | — | Every machine not set to Off runs one extra time |
| Product boom | 5 | A product | Orders pay +$20 per unit of it |
| Rush orders | 3 | — | Public orders score +1 point |
| Big projects | 5 | — | Every new public order comes from the big pile |
| Open contracts | 3 | — | Supply and swap contracts can be cancelled for free |
| Builders’ week | 4 | — | Players may make 2 card picks a night, not the same card twice |
| Surplus sale | 4 | — | The vendor buys everything at full value |
