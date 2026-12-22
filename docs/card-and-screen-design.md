# SupplyChainFactories: card and screen design

Dec 21, 2026 · @Ram

## Overall look

The game should look like a light card game laid out on a table: cards on a paper-coloured table, each card drawn with one black outline and a simple line drawing. Everything a player can pick, buy, hold or sign is a card.

**Light theme (default)**

| Part | Colour |
| --- | --- |
| Table (page background) | Warm paper #EFEBE2 |
| Card face and panels | Cream #FFFDF7 |
| Ink (outlines, text, drawings) | Near-black #151515 |

**Dark theme.** Table #161513, cards #201F1C, ink #F3F0E8. Everything else stays the same; black and cream just swap. Players choose the theme in the lobby with a Light / Dark toggle.

**Type**

- Space Grotesk for card names, big numbers, cash, points and headings.
- Inter for rule text, labels and buttons.
- Card rule text is 13 px; other text is 15–16 px. No text smaller than 13 px.

**Colour.** Only materials get colour, and only as the small mark in a material card’s corner and in the legend. Everything else is black on cream.

**Panels and buttons.** Panels (the lobby boxes, the vendor buy bar, the new contract form) use the card style: a cream face, a 1.5 px outline, rounded corners and the same flat offset shadow. Buttons are pill-shaped and outlined. The main action (Finalize, Buy, Post contract, Start game) is a solid black pill with cream text.

## The card

Every card in the game is the same 150 × 270 px portrait card with the same five parts. Only the corner mark, the drawing and the words change from deck to deck.

**Frame.** A cream face, a 1.5 px ink outline and rounded corners of about 8 px. A flat 3 px shadow is offset down and to the right, in solid ink, with no blur, so the card looks printed and laid on the table. There are no gradients and no soft shadows.

**The five parts, top to bottom**

1. **Top line.** The deck and type in small text on the left (“Machine · Basic”, “Order · Big”). The corner mark sits on the right.
2. **Art box.** An outlined, rounded box about 80 px tall holding one line drawing, centred.
3. **Name.** Bold, in Space Grotesk.
4. **Rule text.** One to three short lines saying what the card does, for example “1 iron ore + 1 coal → 1 steel”.
5. **Footer.** A thin rule, then a small label on the left (Pass 1, Attach, Everyone, In stock) and the key number on the right in bold (a price, points, rounds or a count).

**Corner marks.** The shape of the mark tells you the deck at a glance.

| Deck | Mark |
| --- | --- |
| Orders | Circle |
| Machines | Square |
| Upgrades | Triangle |
| Events | Diamond |
| Contracts | Hexagon |
| Deeds | Page with a folded corner |
| Materials | Coloured circle (raw), square (product) or diamond (advanced) |

A hollow mark means a normal card. A filled mark means something special: a big order, a mine, a factory-wide upgrade, the event happening now, or a signed contract.

**Art.** One simple line drawing per card, unique to that card, in a 2 px ink stroke with round ends. No fills, no shading, no colour. Examples: a small house for Furnace, a pickaxe for a mine, a bridge for Drawbridge, a lightning bolt for Power cut, a dollar coin for a loan.

**States**

| State | Look |
| --- | --- |
| Resting | Cream face, ink outline, 3 px offset shadow |
| Hover | Lifts 4 px and flips: solid ink face with cream text and drawing. The shadow grows to 3 × 7 px. 180 ms ease |
| Picked | Same as hover, and it stays that way, so a player can see everything they have chosen |
| Can’t afford | Dashed outline, no shadow, text faded. It doesn’t lift on hover |
| Empty slot | A dashed card outline with a small grey label (“Empty slot”) |

**Controls go under the card, never on it.** Run settings, quantity pickers and Accept, Offer or Attach buttons sit in a row just below the card. The card face itself never changes size or layout.

## Each deck’s card

All decks use the card above. This table shows what goes in each part, with one real card from each deck as an example.

| Deck | Top line | Rule text | Footer left | Footer right | Example |
| --- | --- | --- | --- | --- | --- |
| Orders (64) | Order · Starter, Small, Big or Private | The goods needed | Pay | Points | Drawbridge: 4 steel + 2 bronze + 1 cable, $320, 4 pts, filled circle |
| Machines (40) | Machine · Basic, Upgrader, Single ore, Bulk, 2-in-1, Big or Mine | Inputs → outputs | Pass 1 or Pass 2 (run order) | Row price, or slot use | Furnace: 1 iron ore + 1 coal → 1 steel, Pass 1, $40 |
| Mines (in the machine deck) | Machine · Mine | +2 of an ore a day | Mine | Price, or No slot | Copper ore mine: +2 copper ore a day, filled square |
| Upgrades (24) | Upgrade · Machine or Factory | What it changes | Attach or Factory | Row price, or copies in the deck | Overdrive: a machine can run three times a day, Attach, $40 |
| Events (12) | Event · Now, Next or Later (or Round 8) | The effect | Who it hits | How many rounds | Power cut: every machine runs at most once a day, 3 rounds |
| Materials (10) | Raw, Product or Advanced | Tomorrow’s change, or the vendor price | In stock, or Each | Count (×5) or price ($15) | Iron ore: Tomorrow +3, In stock ×5, grey circle |
| Contracts | Contract · Supply, Swap, Loan or IOU | The terms in one or two lines | Market, Due or Days left | Length, due day or total | Supply: Selling 3 coal a day, $33 a day, fee $10, 4 days |
| Deeds (5) | Deed · 0 of 5 | Buy 1 point, using your card for the night | Next | Price of the next deed | Deed: $120 |

**Material colours.** Each material keeps one colour, shown only in its corner mark.

| Material | Tier | Mark |
| --- | --- | --- |
| Iron ore | Raw | Grey circle |
| Coal | Raw | Black circle |
| Bauxite | Raw | Rust circle |
| Copper ore | Raw | Orange circle |
| Steel | Product | Blue square |
| Aluminum | Product | Light grey square |
| Bronze | Product | Olive-gold square |
| Motor parts | Product | Green square |
| Cable | Advanced | Red diamond |
| Alloy | Advanced | Purple diamond |

## Shared header and Lobby

**Game header (on the Factory, Public and Contracts tabs)**

- Logo and the player’s factory name
- Tabs: Factory, Public, Contracts
- Night (“6 of 15”)
- Cash
- Points
- Finalize button with how many players are ready (“2 of 4 ready”)

**Lobby**

- Game name and logo
- Light / Dark theme toggle
- Tagline: “Build a factory. Out-trade your friends.”
- “3–4 players, one computer each, about 35 minutes”
- Your name field
- Host a new game button
- Room code field and Join button
- The room’s code, with a Copy code button
- Players in the room, each marked Host or Ready
- Empty seats: “Waiting for a player”
- Status line (“3 of 4 players. Ana can start now or wait for one more.”)
- Start game button (host only)

## Factory tab

- **Machines:** a machine card for each machine you own, showing any upgrade attached to it
- **Run setting for each machine:** Off, Once or Twice (Off, 1, 2 or 3 with Overdrive)
- **Empty slots:** dashed card outlines, with a count of slots used (“3 of 6 slots”)
- **Stock:** one material card for each of the 10 materials, showing how many you have and tomorrow’s change
- **Private order:** your private order card, shown as picked when you choose to fill it tonight
- **Unattached upgrades:** each upgrade card you own that isn’t on a machine yet, with an Attach to a machine button
- **Mines:** what each of your mines makes a day

## Public tab

- **Rivals:** each player’s name, factory, number of machines, cash and points
- **Events:** the current event card and the next two, with when each starts and how many rounds it lasts
- **Public orders:** three order cards; click one to pick it
- **Machine row:** five machine cards priced $40, $60, $80, $100 and $120; one card pick a night
- **Upgrade row:** three upgrade cards priced $40, $60 and $80; shares the same one pick
- **Deeds:** a deed card showing how many you own (“0 of 5”) and the next price
- **Vendor:** a card for each of the four raw materials, showing how many you have and the price ($15 each)
  - A quantity choice of 1, 2, 3 or 4 for each card
  - A summary of what you’ve chosen, the total, and how many you can still buy tonight (4 a night)
  - A Buy button with the total (“Buy for $30”)
  - No + or − buttons

## Contracts tab

- **Offers on your post:** your own post card, plus an offer card for each offer that arrived overnight (price a day, days, fee and total), each with an Accept button
- **Public market:** a card for each post tonight (Supply, Swap, IOU or Loan) with its terms and no names
  - Buttons for each: Offer as is, Offer with changes, Decline
  - Once you’ve sent an offer: “Offer sent” and a Withdraw button
- **Signed contracts:** a card for each signed contract, showing the partner, what you send or owe, and the days left or due day
  - Count of contracts used (“2 of 3”)
  - Status for each (“Ready to ship”, “2 days to go”)
  - New rate button on supply contracts
  - Free contract slots as dashed card outlines
- **New contract card:** a blank contract card to fill in
  - Type: Supply, Swap, Loan or IOU
  - I’m buying or I’m selling
  - Material, units a day, price a day, days, and fee per day left
  - Post contract button
  - Note: it appears in everyone’s market tonight without your name, offers arrive tomorrow night, and how many posts are open (“1 of 3”)

## Reveal screen

- The night number and how many results are left to show
- **The won card:** the card itself, its name, and what happened (“Public order · Ana and Sam both picked it”)
- **Who picked it:** each player who picked the card, their points, and who got it (“Ana · 8 points · gets it”, “Sam · 9 points · keeps the goods”)
- The tie rule: “Ties go to the player with fewer points”
- **Other results:** orders filled and who filled them, and the cards coming into the machine and upgrade rows next
- Skip to the day button
