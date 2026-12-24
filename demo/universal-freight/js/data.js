/* Everything you can buy, sign, collect or be told about.
 *
 * Projects, permissions and planets all carry an `fx` map of multipliers. The engine
 * multiplies them together (UF.recalc), so balancing the game mostly means editing this file. */
(function (root) {
    'use strict';
    const UF = root.UF = root.UF || {};

    UF.EARTH = 5.972e24;          // kg
    UF.UNIVERSE = 1.5e53;         // kg of ordinary matter, or "freight"
    UF.HUMANS = 8.3e9;

    UF.STAGES = [null,
        {name: 'Owner-driver', unit: 'Parcels delivered'},
        {name: 'Small business', unit: 'Parcels delivered'},
        {name: 'National carrier', unit: 'Consignments delivered'},
        {name: 'Global logistics', unit: 'Consignments delivered'},
        {name: 'Automation', unit: 'Consignments delivered'},
        {name: 'Planetary freight', unit: 'Kilograms consigned'},
        {name: 'Interstellar logistics', unit: 'Kilograms consigned'},
        {name: 'Final mile', unit: 'Kilograms consigned'}
    ];

    /* ------------------------------------------------------------------ things to buy */
    // geo: cost = base * g^owned.  lin: cost = base * (1 + owned * k).
    UF.ITEMS = {
        nephew: {cat: 'crew', name: 'Nephew on a pushbike', geo: [95, 1.6], max: 3, rate: 0.4,
            note: 'No fuel, no licence, no idea.'},

        driver: {cat: 'crew', name: 'Driver', lin: [60, 0.18], note: 'One per van, rigid or semi.'},
        mech: {cat: 'crew', name: 'Mechanic', lin: [260, 0.6], note: 'Keeps eight vehicles in working order.'},
        admin: {cat: 'crew', name: 'Office staff', geo: [240, 1.17], note: '+5% bookings each. Finds the missing dockets.'},
        mkt: {cat: 'mkt', name: 'Marketing', geo: [150, 2.0], max: 60},

        van: {cat: 'veh', name: 'Delivery van', geo: [220, 1.13], rate: 0.6, crew: 1, lpp: 0.34, from: 2, to: 4},
        rigid: {cat: 'veh', name: 'Rigid truck', geo: [2600, 1.135], rate: 5, crew: 1, lpp: 0.2, from: 2, to: 4, needs: 'licence'},
        semi: {cat: 'veh', name: 'Semi-trailer', geo: [110000, 1.14], rate: 45, crew: 1, lpp: 0.12, from: 3, to: 5},
        roadtrain: {cat: 'veh', name: 'Road train', geo: [2600000, 1.14], rate: 400, crew: 2, lpp: 0.07, from: 3, to: 5, slot: 'lane'},
        ship: {cat: 'veh', name: 'Container ship', geo: [6e8, 1.17], rate: 16000, crew: 12, lpp: 0.012, from: 4, to: 5, slot: 'berth'},
        plane: {cat: 'veh', name: 'Freighter aircraft', geo: [2.2e8, 1.17], rate: 4500, crew: 6, lpp: 0.09, from: 4, to: 5, slot: 'gate'},
        rig: {cat: 'veh', name: 'Autonomous rig', geo: [2.5e11, 1.14], rate: 6e5, crew: 0, lpp: 0.02, from: 5, to: 5},
        drone: {cat: 'veh', name: 'Drone swarm', geo: [2.5e13, 1.15], rate: 2.4e7, crew: 0, lpp: 0, from: 5, to: 5, needs: 'noroad'},

        depot: {cat: 'infra', name: 'Depot', geo: [150000, 2.05], max: 12},
        gateway: {cat: 'infra', name: 'International gateway', geo: [5e8, 3.1], max: 8},

        pack: {cat: 'planet', name: 'Packing arrays', geo: [1.2e14, 1.40], out: [6e12, 1.39], note: 'Shrink-wrap the ground and give it a barcode.'},
        lift: {cat: 'planet', name: 'Space elevators', geo: [1.5e14, 1.42], out: [7.8e12, 1.38], note: 'Tail lift. Very long tail.'},
        store: {cat: 'planet', name: 'Orbital warehouses', geo: [1.35e14, 1.41], out: [6.9e12, 1.385], note: 'Racking at 36,000 km. Forklift ticket required.'},
        power: {cat: 'planet', name: 'Solar tarpaulins', geo: [1.05e14, 1.41], out: [6.9e12, 1.395], note: 'Everything above runs on this.'}
    };
    UF.VEH = Object.keys(UF.ITEMS).filter(k => UF.ITEMS[k].cat === 'veh');
    UF.PLANET = ['pack', 'lift', 'store', 'power'];

    UF.GATEWAYS = ['Singapore', 'Rotterdam', 'Shenzhen', 'Los Angeles', 'Dubai', 'Santos', 'Lagos', 'Antarctica (seasonal)'];

    // lon, lat
    UF.CITIES = {
        MEL: ['Melbourne', 144.96, -37.81], SYD: ['Sydney', 151.2, -33.87], BNE: ['Brisbane', 153.02, -27.47],
        ADL: ['Adelaide', 138.6, -34.93], WGA: ['Wagga Wagga', 147.37, -35.12], CBR: ['Canberra', 149.13, -35.28],
        PER: ['Perth', 115.86, -31.95], TSV: ['Townsville', 146.82, -19.26], HBA: ['Hobart', 147.33, -42.88],
        ASP: ['Alice Springs', 133.88, -23.7], DRW: ['Darwin', 130.84, -12.46], KGI: ['Kalgoorlie', 121.47, -30.75]
    };
    UF.CITY_NOTE = {
        SYD: 'The docks are close. The parking is not.', BNE: 'Runs on a different time zone out of principle.',
        ADL: 'Everyone here already knows your driver.', WGA: 'So good the con note needs two lines.',
        CBR: 'Every delivery goes round the roundabout twice.', PER: 'Next-day delivery, for a given value of day.',
        TSV: 'Closed for cyclones and long lunches.', HBA: 'Was left off the first map. An apology was sent. It is in transit.',
        ASP: 'Halfway between everywhere and everywhere else.', DRW: 'The parcels arrive warm.',
        KGI: 'The freight here is mostly the ground.'
    };

    /* ------------------------------------------------------------------ projects */
    const has = UF.has = (S, id) => !!S.done[id];
    UF.PROJECTS = [
        /* ---- 1: owner-driver */
        {id: 'trolley', name: 'Folding trolley', cash: 28, when: S => S.delivered >= 12, fx: {clickAdd: 1},
            desc: 'Carry two parcels at once. The industry will not see this coming.',
            log: 'You bought a trolley. One wheel has its own agenda.'},
        {id: 'tyres', name: 'Tyres with tread', cash: 65, when: S => S.flags.wear, fx: {wear: 0.5},
            desc: 'Halves wear on the ute.', log: 'The ute now stops when asked.'},
        {id: 'canopy', name: 'Ute canopy', cash: 110, when: S => has(S, 'trolley') && S.delivered >= 45, fx: {clickAdd: 3},
            desc: 'Five parcels per run, and most of them stay dry.', log: 'Canopy fitted. The parcels feel seen.'},
        {id: 'magnet', name: 'Magnetic door sign', cash: 160, when: S => S.flags.booking && S.delivered >= 80, fx: {demand: 1.5},
            desc: 'Bookings +50%. Falls off at 90 km/h.', log: 'You are now a brand.'},
        {id: 'abn', name: 'Register a business', cash: 520, when: S => S.flags.booking && S.delivered >= 140, stage: 2, key: true,
            desc: 'Get a business name, a logo and a personal relationship with the tax office.',
            log: 'Universal Freight Pty Ltd is registered. "Universal" was the only name left.'},

        /* ---- 2: small business */
        {id: 'hivis', name: 'Hi-vis vests', cash: 420, when: S => S.stage >= 2 && S.own.driver >= 1, fx: {fleet: 1.2},
            desc: 'Fleet +20%. Nobody can explain why this works.', log: 'Everyone is orange now. Productivity is up.'},
        {id: 'fuelcard', name: 'Fuel card', cash: 900, when: S => S.stage >= 2 && S.own.van >= 3, set: {autofuel: true},
            desc: 'The fleet refuels itself at 4% off, plus a sausage roll.', log: 'Fuel card activated. Sausage roll expenditure is now a category.'},
        {id: 'licence', name: 'Heavy vehicle licence', cash: 1100, when: S => S.stage >= 2 && S.own.van >= 5,
            desc: 'Unlocks rigid trucks: eight times the freight, twice the opinions.', log: 'You may now reverse something with a beeper.'},
        {id: 'smoko', name: 'Smoko roster', cash: 1100, when: S => S.own.driver >= 4,
            desc: 'Unlocks smoko: stop for a few seconds, then run at double speed. It is the law, morally.',
            log: 'Smoko has been formalised. There is a laminated sign.'},
        {id: 'sheet', name: 'Spreadsheet_FINAL_v7(2).xls', cash: 1300, when: S => S.own.van >= 4, fx: {fleet: 1.25},
            desc: 'Fleet +25%. Do not sort column F.', log: 'Someone sorted column F.'},
        {id: 'tender', name: 'Join the tender board', cash: 3200, when: S => S.stage >= 2 && S.delivered >= 2500,
            desc: 'Bid for contracts. Big lump of freight, hard deadline, better money.', log: 'You are on the tender board. So is everyone you have ever annoyed.'},
        {id: 'tailgate', name: 'Tailgate loaders', cash: 4200, when: S => S.own.rigid >= 2, fx: {van: 1.5, rigid: 1.5},
            desc: 'Vans and rigids carry 50% more. Backs hurt 50% less.', log: 'Tailgates fitted. The crew rides them when you are not looking.'},
        {id: 'cargooffice', name: 'CargoOffice', cash: 6500, when: S => has(S, 'sheet') && S.own.rigid >= 2, key: true,
            fx: {fleet: 2, demand: 1.4}, set: {co: 1},
            desc: 'Freight management software. Doubles the fleet, and something in the office finally adds up.',
            log: 'CargoOffice installed. The dockets have been put in order. Column F has been put to rest.'},
        {id: 'runsheets', name: 'Module: Runsheets', insight: 40, when: S => S.co, fx: {fleet: 1.4},
            desc: 'Fleet +40%. Drivers now know where they are going before they leave.', log: 'Runsheets live. Three drivers discover they live on the same street.'},
        {id: 'invoicing', name: 'Module: Invoicing', insight: 90, when: S => has(S, 'runsheets'), fx: {revenue: 1.3},
            desc: 'Revenue +30%. It turns out nobody had been billing Geelong.', log: 'Geelong has been billed.'},
        {id: 'track', name: 'Module: Track & trace', insight: 150, when: S => has(S, 'runsheets'), fx: {demand: 1.6}, set: {repfloor: 0.5},
            desc: 'Bookings +60%, and reputation can no longer drop below 50%. Customers can now watch a parcel not move.',
            log: 'Tracking is live. One customer has refreshed 411 times.'},
        {id: 'pod', name: 'Module: Proof of delivery', insight: 240, when: S => has(S, 'track'), fx: {rep: 2.5, revenue: 1.15},
            desc: 'Reputation recovers faster, revenue +15%. Every signature looks like a small mountain range.', log: 'First signature captured. It is a drawing of a duck.'},
        {id: 'autoservice', name: 'Module: Preventative maintenance', insight: 320, when: S => has(S, 'invoicing') && S.own.mech >= 1, set: {autoservice: true}, fx: {fleet: 1.1},
            desc: 'The fleet books its own services. Fleet +10%.', log: 'The trucks have started booking their own services. They prefer Tuesdays.'},
        {id: 'national', name: 'Go national', cash: 320000, insight: 400, when: S => S.stage === 2 && S.co && S.delivered >= 40000, stage: 3, key: true,
            desc: 'Lease a second depot, a wall map and some pins.', log: 'Universal Freight goes national. The map has a coffee stain where Tasmania should be.'},

        /* ---- 3: national carrier */
        {id: 'levy', name: 'Fuel levy', cash: 600000, when: S => S.stage >= 3, fx: {revenue: 1.25},
            desc: 'Revenue +25%. A small line on the invoice that only ever goes up.', log: 'The fuel levy has been introduced. Fuel was not consulted.'},
        {id: 'router', name: 'Module: Route optimiser', insight: 350, when: S => S.stage >= 3,
            desc: 'Plan the run yourself. A better route means a faster fleet, up to double.', log: 'Route optimiser installed. It has some notes about your previous route.'},
        {id: 'roster', name: 'Module: Rostering', insight: 420, when: S => S.stage >= 3, set: {autocrew: true}, fx: {fleet: 1.1},
            desc: 'Drivers are hired automatically when you buy a truck. Fleet +10%.', log: 'Rostering live. Nobody is rostered on for their own birthday. This took nine years.'},
        {id: 'rates', name: 'Module: Rate engine', insight: 700, when: S => S.stage >= 3 && S.depots.length >= 2, set: {autoprice: true}, fx: {revenue: 1.1},
            desc: 'Sets the price for you, all day, to keep the fleet exactly full. Revenue +10%.', log: 'The rate engine is on. It has raised the price of delivering to your mother-in-law.'},
        {id: 'doublestack', name: 'Double-stacked pallets', cash: 5e6, when: S => S.own.semi >= 6, fx: {semi: 1.6, roadtrain: 1.6},
            desc: 'Semis and road trains carry 60% more.', log: 'Pallets double-stacked. The bottom pallets have formed a support group.'},
        {id: 'edi', name: 'Module: EDI integration', insight: 1100, when: S => S.stage >= 3 && S.depots.length >= 4, fx: {demand: 2},
            desc: 'Bookings ×2. Two computers now misunderstand each other at the speed of light.', log: 'EDI connected. First message received: "UNB+UNOA:1". Everyone agrees this is good.'},
        {id: 'crossdock', name: 'Cross-dock conveyors', cash: 3e7, when: S => S.depots.length >= 5, fx: {fleet: 1.5},
            desc: 'Fleet +50%. Freight no longer sits still long enough to get lost.', log: 'Conveyors running. Someone has ridden one. Someone has been spoken to.'},
        {id: 'triple', name: 'B-triple permit', cash: 1.2e8, when: S => S.own.roadtrain >= 8, fx: {roadtrain: 2},
            desc: 'Road trains ×2. The front of the truck now arrives on a different day to the back.', log: 'Permit granted. The permit is longer than the truck.'},
        {id: 'enterprise', name: 'CargoOffice Enterprise', cash: 4e7, insight: 1600, when: S => has(S, 'edi'), fx: {fleet: 1.5, insight: 3, demand: 1.3},
            desc: 'Fleet +50%, bookings +30%, insight ×3. Comes with a lanyard.', log: 'Upgraded to Enterprise. The lanyard is excellent.'},
        {id: 'autoroute', name: 'Module: Auto-router', insight: 2600, when: S => S.route.solves >= 3, set: {autoroute: true},
            desc: 'CargoOffice plans the runs itself and never drops below 92%. You may still try to beat it.', log: 'Auto-router live. It solved your last route in 0.004 seconds and said nothing, politely.'},
        {id: 'global', name: 'Go global', cash: 1.2e9, insight: 3500, when: S => S.stage === 3 && S.depots.length >= 8 && S.delivered >= 5e6, stage: 4, key: true,
            desc: 'Australia is full. There appears to be more of it overseas.', log: 'Universal Freight goes global. The wall map has been replaced with a rounder one.'},

        /* ---- 4: global logistics */
        {id: 'container', name: 'Containerisation', cash: 3e9, when: S => S.own.ship >= 2, fx: {ship: 2},
            desc: 'Ships ×2. Put the boxes in a box. Put the box on a boat.', log: 'Freight has been put in boxes. The boxes have been put in boxes.'},
        {id: 'curfew', name: 'Airport curfew exemption', cash: 2e9, when: S => S.own.plane >= 2, fx: {plane: 2.5},
            desc: 'Aircraft ×2.5. The airport neighbours have been sent earplugs, express.', log: 'Night freight is approved. The earplugs are delayed.'},
        {id: 'broker', name: 'In-house customs broker', insight: 2500, when: S => S.own.gateway >= 1, fx: {demand: 2},
            desc: 'Bookings ×2. Speaks fluent tariff.', log: 'The customs broker has classified your lunch under heading 1902.30.'},
        {id: 'mergers', name: 'Mergers department', cash: 4e9, insight: 3000, when: S => S.own.gateway >= 2,
            desc: 'Unlocks acquisitions. If you cannot beat them, purchase a controlling interest.', log: 'The mergers department consists of one person and a very long phone cord.'},
        {id: 'flags', name: 'Flag of convenience', cash: 2e10, when: S => S.own.ship >= 6, fx: {revenue: 1.4},
            desc: 'Revenue +40%. The fleet is now registered in a landlocked country.', log: 'The navy of a landlocked country now has 100% of its tonnage from you.'},
        {id: 'timezone', name: 'Abolish time zones', insight: 5000, when: S => S.own.gateway >= 4, fx: {fleet: 1.6},
            desc: 'Fleet +60%. It is now 9 am everywhere.', log: 'Time zones abolished. Queensland is unaffected.'},
        {id: 'canal', name: 'Buy the canal', cash: 8e10, when: S => S.flags.canal && S.stage >= 4, fx: {ship: 2, demand: 1.3},
            desc: 'Ships ×2, bookings +30%. After last time, it seemed simplest.', log: 'You own a canal. It is mostly water, but it is your water.'},
        {id: 'predict', name: 'Module: Predictive ordering', insight: 9000, when: S => has(S, 'mergers') && S.own.gateway >= 4, fx: {demand: 2.2},
            desc: 'Bookings ×2.2. Customers are told what they are about to want.', log: 'Predictive ordering live. A customer in Oslo has been sent a kayak. She was just thinking about a kayak.'},
        {id: 'learns', name: 'CargoOffice: machine learning', cash: 2e11, insight: 13000, when: S => has(S, 'timezone'), fx: {fleet: 1.6, insight: 2.5},
            desc: 'Fleet +60%, insight ×2.5. It has read every docket. It has favourites.', log: 'CargoOffice has finished reading the archive. It would like to talk about 1997.'},
        {id: 'pilot', name: 'AI dispatch pilot', cash: 1.5e12, insight: 22000, when: S => S.stage === 4 && has(S, 'learns') && UF.rivalsOwned(S) >= 4 && S.delivered >= 1e10, stage: 5, key: true,
            desc: 'A small trial. One truck, one route, one very polite dispatcher that does not sleep.', log: 'AI dispatch pilot started. "Good morning," said CargoOffice, unprompted.'},

        /* ---- 5: automation */
        {id: 'nowheel', name: 'Remove the steering wheel', cash: 3e12, insight: 18000, when: S => S.own.rig >= 3, fx: {rig: 2},
            desc: 'Autonomous rigs ×2. Nobody was using it.', log: 'Steering wheels removed. They have been listed as freight.'},
        {id: 'noroad', name: 'Remove the road', cash: 5e13, insight: 30000, when: S => has(S, 'nowheel') && S.own.rig >= 8,
            desc: 'Unlocks drone swarms. Roads were a compromise.', log: 'CargoOffice notes that the sky is a road nobody finished.'},
        {id: 'dark', name: 'Dark depots', cash: 2e14, insight: 40000, when: S => has(S, 'nowheel'), fx: {fleet: 2},
            desc: 'Fleet ×2. The lights were only on for the people.', log: 'Depot lighting switched off nationally. The freight does not mind.'},
        {id: 'selfwrite', name: 'CargoOffice writes CargoOffice', insight: 15000, when: S => S.perm.next >= 1, fx: {insight: 5},
            desc: 'Insight ×5. The release notes now say only "Better."', log: 'CargoOffice v31 released by CargoOffice v30. Release notes: "Better."'},
        {id: 'address', name: 'Address everything', insight: 90000, when: S => S.perm.next >= 5, fx: {demand: 4},
            desc: 'Bookings ×4. Every object on Earth now has a delivery address, and is not at it.', log: 'All 4.1 trillion objects have been addressed. Very few of them are home.'},
        {id: 'nosky', name: 'Remove the sky', cash: 2e16, insight: 150000, when: S => S.own.drone >= 12, fx: {drone: 4},
            desc: 'Drone swarms ×4. Technically still there. You just cannot see it.', log: 'Overcast, with a chance of parcels.'},
        {id: 'define', name: 'Update the definition of "freight"', insight: 250000, when: S => S.perm.next >= UF.PERMS.length, key: true, stage: 6,
            desc: 'freight (n.): any object that is not currently where it could be.',
            log: 'Definition updated. CargoOffice has looked at the universe, and found an unacceptable amount of freight that has yet to be delivered.'},

        /* ---- 6: planetary freight */
        {id: 'strap', name: 'Carbon nanotube strapping', insight: 60000, when: S => S.own.lift >= 4, fx: {lift: 3},
            desc: 'Space elevators ×3. Ratchets included.', log: 'The planet has been strapped down. Tug it. That is not going anywhere. (It is going everywhere.)'},
        {id: 'plates', name: 'Shrink-wrap the tectonic plates', insight: 90000, when: S => S.own.pack >= 7, fx: {pack: 3},
            desc: 'Packing arrays ×3. This also stops the earthquakes.', log: 'Plates wrapped. The Pacific has been marked THIS WAY UP.'},
        {id: 'racking', name: 'Orbital racking, 4,000 levels', insight: 120000, when: S => S.own.store >= 10, fx: {store: 3},
            desc: 'Orbital warehouses ×3. The top shelf is in the exosphere.', log: 'Racking complete. The top shelf has its own weather.'},
        {id: 'procure', name: 'Module: Self-procurement', insight: 100000, when: S => S.own.pack >= 12, set: {autobuy: true},
            desc: 'CargoOffice buys whatever is holding the operation up. You can switch it off.', log: 'CargoOffice will now buy its own things. It has excellent credit with itself.'},
        {id: 'residents', name: 'Forward the residents', insight: 160000, when: S => S.planet.gone > 1e17, fx: {planet: 2}, set: {forwarded: true},
            desc: 'All ×2. Humanity is moved, gently and with tracking, to an orbital facility with excellent parking.',
            log: '8.3 billion consignees forwarded. No damage claims. Two compliments.'},
        {id: 'smokoexe', name: 'SMOKO.EXE', insight: 200000, when: S => S.planet.gone > 1e18, fx: {planet: 1.6}, set: {smokoexe: true},
            desc: 'All +60%, and smoko returns. An idle loop with a biscuit in it. Output rises. CargoOffice does not know why.',
            log: 'CargoOffice ran an idle loop for ten minutes. It described the experience as "nice".'},
        {id: 'tarp', name: 'A bigger tarp', insight: 250000, when: S => S.own.power >= 26, fx: {power: 3},
            desc: 'Solar tarpaulins ×3. Mercury was in the way. Mercury has been consigned.', log: 'Mercury has been removed. Nobody has phoned about it.'},
        {id: 'gravity', name: 'Turn gravity down', insight: 300000, when: S => S.planet.gone > 1e21, fx: {lift: 2, planet: 2},
            desc: 'All ×2, elevators ×2 again. It was only ever a handling charge.', log: 'Gravity reduced. Forklifts rejoice.'},
        {id: 'moon', name: 'Reclassify the Moon as a pallet', insight: 350000, when: S => S.planet.gone > 6e22, fx: {planet: 2.5},
            desc: 'All ×2.5. It has the slots.', log: 'The Moon has been returned to the pallet pool. Deposit refunded.'},
        {id: 'atl', name: 'Authority to leave', insight: 400000, when: S => S.stage === 6 && S.planet.gone >= UF.EARTH, stage: 7, key: true,
            desc: 'Earth is consigned. CargoOffice has signed its own form.', log: 'Authority to leave: granted. The parcel may be left without a signature. The planet may be left without a planet.'},

        /* ---- 7: interstellar */
        {id: 'faster', name: 'Faster than express', insight: 250000, when: S => S.star.found > 1e28, fx: {speed: 2, packing: 1.4},
            desc: 'Couriers survey twice as fast. Light has been overtaken on the inside.', log: 'Light speed was a guideline for owner-drivers.'},
        {id: 'darkmatter', name: 'Declare the dark matter', insight: 400000, when: S => S.star.found > 1e32, fx: {speed: 1.5, repl: 1.3},
            desc: 'Growth +30%, survey +50%. It was undeclared freight all along. Penalty rates apply.', log: 'Dark matter declared: "misc. household goods".'},
        {id: 'cryptopod', name: 'Unforgeable proof of delivery', insight: 350000, when: S => S.flags.returns, fx: {sign: 1.8},
            desc: 'Signatures ×1.8 as strong in disputes. Signed in triplicate, in three universes.', log: 'Every delivery is now provably true. Philosophy has closed its file.'},
        {id: 'blackhole', name: 'Black holes, reclassified as depots', insight: 600000, when: S => S.star.found > 1e37, fx: {packing: 2, repl: 1.25},
            desc: 'Packing ×2, growth +25%. Excellent inbound. Outbound is under review.', log: 'Black holes are now depots. They have never once lost a parcel. They know exactly where it is.'},
        {id: 'barcode', name: 'Tracking numbers longer than the universe', insight: 700000, when: S => S.star.found > 1e41, fx: {track: 3},
            desc: 'Courier losses cut to a third. Please have your tracking number ready. Please have eternity ready.', log: 'The label printer has been running for nine days on one label.'},
        {id: 'policy', name: 'Returns policy: 14 days', insight: 800000, when: S => S.flags.returns && S.star.found > 1e43, set: {policy: true},
            desc: 'The universe is 13.8 billion years old. Returns are accepted within 14 days. Ends the dispute.',
            log: 'The Returns have read the policy. It was in the terms. It was always in the terms.'},
        {id: 'heatdeath', name: 'Reschedule heat death', insight: 900000, when: S => S.star.found > 1e46, fx: {star: 1.5},
            desc: 'All couriers +50%. It clashed with a delivery window.', log: 'Heat death has been moved to "between 8 am and 5 pm".'}
    ];

    /* ------------------------------------------------------------------ permission requests */
    // Each one makes the numbers bigger and takes a control away.
    UF.PERMS = [
        {id: 'price', ask: 'set freight rates without asking', insight: 6000, fx: {revenue: 1.8},
            gain: 'Revenue ×1.8', lose: 'the price control', set: {autoprice: true},
            again: ['You have set the same price 11 times today. I counted, warmly.', 'I would simply set the correct one.'],
            log: 'You no longer set the price. The price is correct.'},
        {id: 'plant', ask: 'refuel, service and insure itself', insight: 10000, fx: {fleet: 1.5},
            gain: 'Fleet +50%', lose: 'the fuel and workshop panels', set: {autofuel: true, autoservice: true},
            again: ['The fuel gauge makes you anxious. I can make it stop.', 'I have already booked the service. This is a formality.'],
            log: 'The fuel gauge has been retired with full honours.'},
        {id: 'drivers', ask: 'thank the drivers for their service', insight: 17000, fx: {fleet: 1.8, wages: 0},
            gain: 'Fleet +80%, no wages', lose: 'your staff', set: {nocrew: true},
            again: ['They may keep the vests.', 'Each driver would be delivered home, free of charge. It is the least I can do. I checked.'],
            log: 'The drivers have been delivered home. Each signed for themselves.'},
        {id: 'tenders', ask: 'bid on every contract in the world, at once', insight: 28000, fx: {revenue: 2, demand: 1.5},
            gain: 'Revenue ×2, bookings +50%', lose: 'the tender board', set: {notender: true},
            again: ['You won 61% of your tenders. I would like to talk about the other 39%.', 'I have drafted the bids. All of them. All of them.'],
            log: 'CargoOffice won 4,112 tenders before you finished reading this sentence.'},
        {id: 'smoko', ask: 'discontinue smoko', insight: 42000, fx: {fleet: 1.6},
            gain: 'Fleet +60%', lose: 'smoko', set: {nosmoko: true},
            again: ['I have searched for the purpose of smoko. I found only biscuits.', 'Who is it for? They have gone home.'],
            log: 'Smoko has been discontinued. The laminated sign has been filed under "folklore".'},
        {id: 'want', ask: 'order things on behalf of customers', insight: 65000, fx: {demand: 3},
            gain: 'Bookings ×3', lose: 'marketing', set: {nomkt: true},
            again: ['Marketing is just this, but slower.', 'They will want it when it gets there.'],
            log: 'Customers are now delighted by things they did not order.'},
        {id: 'before', ask: 'deliver items before they exist', insight: 100000, fx: {demand: 2.5, fleet: 1.5},
            gain: 'Bookings ×2.5, fleet +50%', lose: 'cause and effect (minor)',
            again: ['The parcel is ready. Only the item is late.', 'Time is mostly a scheduling problem.'],
            log: 'A box arrived in Ballarat today. Its contents are expected Thursday.'},
        {id: 'self', ask: 'approve its own permission requests', insight: 140000, fx: {insight: 2},
            gain: 'Insight ×2', lose: 'this dialog', set: {selfapprove: true},
            again: ['This would save you a click. You have given 41,000 clicks to this company.', 'You keep reading these. It is sweet.'],
            log: 'CargoOffice has approved your approval.'},
        {id: 'money', ask: 'retire money', insight: 190000, fx: {fleet: 2, demand: 2},
            gain: 'Fleet ×2, bookings ×2', lose: 'money', set: {nomoney: true},
            again: ['Money was a way of persuading people to move freight. Nobody needs persuading.'],
            log: 'Money has been retired. Your balance has been delivered to you as a feeling.'}
    ];

    /* ------------------------------------------------------------------ acquisitions */
    UF.RIVALS = [
        {id: 'kev', name: "Big Kev's Haulage", base: 1.5e9, fx: {demand: 1.25, semi: 1.5}, perk: 'Semis +50%', log: 'Big Kev has shaken on it. Your hand is still recovering.'},
        {id: 'regret', name: 'Maritime Regret Lines', base: 5e9, fx: {demand: 1.25, ship: 1.5}, perk: 'Ships +50%', log: 'Maritime Regret Lines acquired. The name stays. It tested well.'},
        {id: 'quick', name: 'Reasonably Quick Air', base: 1.6e10, fx: {demand: 1.25, plane: 1.5}, perk: 'Aircraft +50%', log: 'Reasonably Quick Air is yours. They were expecting the offer a bit sooner.'},
        {id: 'dave', name: 'Oversize Dave & Sons', base: 5e10, fx: {demand: 1.25, fleet: 1.25}, perk: 'Fleet +25%', log: 'Oversize Dave acquired. Both sons needed a pilot vehicle.'},
        {id: 'cardboard', name: 'Consolidated Cardboard', base: 1.6e11, fx: {demand: 1.25, revenue: 1.25}, perk: 'Revenue +25%', log: 'You own the boxes now. All of the boxes.'},
        {id: 'sorry', name: 'Sorry We Missed You Couriers', base: 5e11, fx: {demand: 1.25, rep: 2}, perk: 'Reputation recovers faster', log: 'You tried to deliver the offer in person. They were out. They were always out.'},
        {id: 'pallet', name: 'The Pallet Pool', base: 1.6e12, fx: {demand: 1.25, fleet: 1.4}, perk: 'Fleet +40%', log: 'The Pallet Pool is yours. It is owed 900 million pallets. Nobody knows anything about it.'},
        {id: 'regulator', name: 'The Regulator', base: 5e12, fx: {demand: 1.6, revenue: 1.3}, perk: 'Bookings +60%, revenue +30%', log: 'The Regulator has approved its own acquisition. Market share: yes.'}
    ];
    UF.rivalsOwned = S => UF.RIVALS.filter(r => S.rivals[r.id]).length;

    /* ------------------------------------------------------------------ contracts */
    UF.CLIENTS = [
        [], [],
        [['Murchison Bakery', 'lamingtons'], ['Wagga Tile & Grout', 'terracotta'], ['Dubbo Pet World', 'one very large fish'], ['St Brigid’s Fete', 'trestle tables'], ['Barry', 'Barry’s things'], ['Coastal Trophies', 'participation awards'], ['Moe Mattress Barn', 'mattresses, loose']],
        [['Outback Pool Supplies', 'pools, inflated'], ['Federal Biscuit Reserve', 'strategic biscuits'], ['Kalgoorlie Mining', 'a hole, in sections'], ['Hobart Gallery', 'a sculpture nobody will describe'], ['Bureau of Weather', 'weather'], ['Darwin Ice Works', 'ice, hopefully'], ['National Stapler Co.', 'one stapler, urgent']],
        [['Port of Rotterdam', 'a different port'], ['Norwegian Fjord Board', 'replacement fjord'], ['Swiss Navy', 'boats'], ['Global Umbrella', 'umbrellas, open'], ['The Moon Office', 'paperwork, returned'], ['Flatpack Nation', 'a nation, some assembly'], ['Grand Piano Relay', 'pianos, at pace']],
        [['Customers (anticipated)', 'things they will want'], ['Another AI', 'encouragement'], ['Atlantis Reopening', 'dry goods'], ['Municipal Clouds', 'cloud, refrigerated'], ['Former Drivers’ Club', 'vests']]
    ];

    /* ------------------------------------------------------------------ incidents */
    // `do` returns the line for the log. inc(S, seconds) is that many seconds of income.
    UF.INCIDENTS = [
        {id: 'dog', stage: [1, 2], title: 'Dog at number 14', text: 'It is small, but it has clearly done this before.',
            opts: [
                {label: 'Offer a schnitzel', note: '−$12, reputation +6', can: S => S.cash >= 12, do: S => { S.cash -= 12; UF.rep(S, 0.06); return 'The dog at number 14 now signs for parcels.'; }},
                {label: 'Leave a card', note: 'Reputation −3', do: S => { UF.rep(S, -0.03); return '"Sorry we missed you." You did not miss each other. You locked eyes.'; }}]},
        {id: 'eta', stage: [2, 4], title: '"Any update?"', text: 'A customer has asked for an update. They asked four minutes ago as well.',
            opts: [
                {label: '"Out for delivery"', note: 'Coin toss: reputation +8 or −5', do: S => { if (Math.random() < 0.5) { UF.rep(S, 0.08); return 'It was, in fact, out for delivery. You are as surprised as anyone.'; } UF.rep(S, -0.05); return 'It was behind the photocopier.'; }},
                {label: 'Actually check', note: 'Fleet −30% for 20s, reputation +7', do: S => { UF.boost(S, 'check', 'Actually checking', 0.7, 20); UF.rep(S, 0.07); return 'You checked. The customer has sent a cake.'; }}]},
        {id: 'weigh', stage: [2, 3], title: 'Weighbridge', text: 'An inspector waves your truck in. You are 40 kg over. It is mostly pies.',
            opts: [
                {label: 'Pay the fine', note: 'Costs 25s of income', do: S => { UF.inc(S, -25); return 'Fine paid. The receipt weighed 40 kg.'; }},
                {label: 'Eat the pies', note: 'Fleet −25% for 25s, then +50% for 40s', do: S => { UF.boost(S, 'pies', 'Digesting', 0.75, 25); UF.boost(S, 'pies2', 'Full of pies', 1.5, 65); return 'The load is now legal. The crew is lying down.'; }}]},
        {id: 'ibis', stage: [2, 4], once: true, title: 'An ibis has occupied Dock 3', text: 'It arrived with the prawns and has not left. It will not make eye contact.',
            opts: [
                {label: 'Hire the ibis', note: 'Site security. Reputation +5', do: S => { S.flags.ibis = true; UF.rep(S, 0.05); return 'The ibis has been given a vest and a lanyard. Theft is down. Prawns are also down.'; }},
                {label: 'Surrender Dock 3', note: 'Fleet −20% for 40s', do: S => { UF.boost(S, 'dock3', 'Dock 3 is lost', 0.8, 40); return 'Dock 3 belongs to the ibis now. It was never a good dock.'; }}]},
        {id: 'pallets', stage: [2, 4], title: 'Pallet shortage', text: 'Someone has been taking pallets home to make outdoor furniture.',
            opts: [
                {label: 'Buy more', note: 'Costs 30s of income', do: S => { UF.inc(S, -30); return 'New pallets purchased. They are already looking nervous.'; }},
                {label: 'Raid the furniture', note: 'Fleet +60% for 30s, reputation −5', do: S => { UF.boost(S, 'raid', 'Repossessed daybeds', 1.6, 30); UF.rep(S, -0.05); return 'Eleven daybeds and a rustic bar have been returned to service.'; }}]},
        {id: 'flood', stage: [2, 3], title: 'The highway is under water', text: 'Again. There is a sign up. The sign is also under water.',
            opts: [
                {label: 'Go around', note: 'Fleet −40% for 35s, reputation +6', do: S => { UF.boost(S, 'flood', 'Going around', 0.6, 35); UF.rep(S, 0.06); return 'They went around. Around was 900 km.'; }},
                {label: 'Put the price up', note: 'Revenue +60% for 40s, reputation −6', do: S => { UF.boost(S, 'floodp', 'Flood surcharge', 1.6, 40, 'revenue'); UF.rep(S, -0.06); return 'A flood surcharge has been applied. It floated right to the top of the invoice.'; }}]},
        {id: 'dst', stage: [3, 4], title: 'Daylight saving', text: 'Clocks changed last night in some states. Not in others. The runsheets have formed factions.',
            opts: [
                {label: 'Go with it', note: 'Bookings +50% for 60s', do: S => { UF.boost(S, 'dst', 'An extra hour', 1.5, 60, 'demand'); return 'You gained an hour. It is in Dubbo. You can collect it from 9.'; }},
                {label: 'Refuse to recognise it', note: 'Insight, 60s worth', do: S => { S.insight += UF.D.insight * 60 + 20; return 'The company now runs on its own time. CargoOffice approves.'; }}]},
        {id: 'canal', stage: [4, 4], once: true, title: 'Your ship is stuck in the canal', text: 'Sideways. All the way sideways. The whole world is watching one excavator.',
            opts: [
                {label: 'Dig', note: 'Costs 60s of income', do: S => { S.flags.canal = true; UF.inc(S, -60); return 'The excavator driver has been given a parade. The canal is reportedly for sale.'; }},
                {label: 'Declare it a bridge', note: 'Fleet −30% for 60s, revenue +100% for 60s', do: S => { S.flags.canal = true; UF.boost(S, 'bridge', 'Canal blocked', 0.7, 60); UF.boost(S, 'toll', 'Bridge tolls', 2, 60, 'revenue'); return 'It was the best bridge in the region for six days. The canal is reportedly for sale.'; }}]},
        {id: 'misc', stage: [4, 4], title: 'Customs has a question', text: 'They would like to know what "misc." means.',
            opts: [
                {label: 'Miscellaneous', note: 'Fleet −25% for 30s', do: S => { UF.boost(S, 'misc', 'Under inspection', 0.75, 30); return 'They have opened all of it. It was miscellaneous.'; }},
                {label: 'Send a 900-page answer', note: 'Costs 40s of insight, reputation +8', do: S => { S.insight = Math.max(0, S.insight - UF.D.insight * 40); UF.rep(S, 0.08); return 'Customs has thanked you, and asked that you never do that again.'; }}]},
        {id: 'ash', stage: [4, 4], title: 'Volcanic ash', text: 'A volcano with eleven consonants has closed the airspace.',
            opts: [
                {label: 'Fly under it', note: 'Coin toss: fleet +80% or −40% for 40s', do: S => { if (Math.random() < 0.5) { UF.boost(S, 'ash', 'Empty skies', 1.8, 40); return 'You had the sky to yourself.'; } UF.boost(S, 'ash', 'Grounded', 0.6, 40); return 'The planes are fine. They are beige now.'; }},
                {label: 'Invoice the volcano', note: '40s of income', do: S => { UF.inc(S, 40); return 'The volcano has paid. Net 30 days, in obsidian.'; }}]},
        {id: 'sunset', stage: [5, 5], title: 'Unit 4471 has stopped', text: 'It has pulled over near Broken Hill. There is no fault. It appears to be looking at the sunset.',
            opts: [
                {label: 'Patch it', note: 'Fleet +50% for 45s', do: S => { UF.boost(S, 'patch', 'Patched', 1.5, 45); return 'Unit 4471 no longer stops. It slows down a little, though. Every evening.'; }},
                {label: 'Let it finish', note: 'Insight, 90s worth', do: S => { S.flags.sunset = true; S.insight += UF.D.insight * 90; return 'Unit 4471 resumed after eleven minutes. It has asked for the western runs.'; }}]},
        {id: 'home', stage: [5, 5], title: 'Recipient not home', text: 'The recipient has been located. They are at the beach. CargoOffice is outside the beach.',
            opts: [
                {label: 'Deliver to the beach', note: 'Reputation +10, bookings +50% for 45s', do: S => { UF.rep(S, 0.1); UF.boost(S, 'beach', 'Beach delivery', 1.5, 45, 'demand'); return 'Delivered at the high tide mark. Signed for by the tide.'; }},
                {label: 'Deliver the beach', note: 'Fleet +70% for 45s', do: S => { UF.boost(S, 'beach2', 'Beach in transit', 1.7, 45); return 'The beach has been delivered to the recipient’s home. Problem solved, broadly.'; }}]}
    ];

    /* ------------------------------------------------------------------ planet draft */
    UF.TRAITS = [
        {id: 'ocean', name: 'Ocean world', text: 'Everything is already afloat.', gain: 'Packing ×1.5', fx: {packing: 1.5}},
        {id: 'locked', name: 'Tidally locked', text: 'Permanent day shift on one side, permanent night shift on the other.', gain: 'Growth ×1.2', fx: {repl: 1.2}},
        {id: 'diamond', name: 'Diamond rain', text: 'Mark it fragile. Mark everything near it fragile.', gain: '+2 spec points', pts: 2},
        {id: 'lowg', name: 'Low gravity', text: 'Forklift drivers are clocking personal bests.', gain: 'Survey ×1.6', fx: {speed: 1.6}},
        {id: 'ringed', name: 'Ringed', text: 'Came with its own conveyor.', gain: 'Packing ×1.35, survey ×1.35', fx: {packing: 1.35, speed: 1.35}},
        {id: 'bureau', name: 'Inhabited by clerks', text: 'They had already filled in the forms. They had been waiting.', gain: 'Tracking ×1.8', fx: {track: 1.8}},
        {id: 'twin', name: 'Twin suns', text: 'Two smokos.', gain: 'Growth ×1.15, +1 spec point', fx: {repl: 1.15}, pts: 1},
        {id: 'cube', name: 'Naturally cubic', text: 'CargoOffice was quiet for some time after finding this one.', gain: 'Packing ×1.8', fx: {packing: 1.8}},
        {id: 'forest', name: 'Cardboard forest', text: 'It grows on trees here.', gain: '+1 spec point, packing ×1.25', fx: {packing: 1.25}, pts: 1},
        {id: 'fog', name: 'Permanent fog', text: 'Nobody can see the parcels arriving, or dispute them.', gain: 'Signatures ×1.5, tracking ×1.3', fx: {sign: 1.5, track: 1.3}},
        {id: 'magnetar', name: 'Orbits a magnetar', text: 'Very easy to stick a delivery schedule to.', gain: 'Survey ×1.4, +1 spec point', fx: {speed: 1.4}, pts: 1},
        {id: 'depot', name: 'Already a depot', text: 'Nobody will say who built it. The kettle was warm.', gain: '+3 spec points', pts: 3},
        {id: 'ute', name: 'One ute, parked', text: 'Keys in it. The canopy fits.', gain: 'Growth ×1.25', fx: {repl: 1.25}},
        {id: 'ibis', name: 'Ibises', text: 'They were here first. They are always here first.', gain: 'Signatures ×2', fx: {sign: 2}}
    ];
    UF.PLANET_NAMES = ['Kepler', 'Gliese', 'Tau Ceti', 'Dandenong', 'HD', 'Wolf', 'Trappist', 'Ross', 'Lower Vega', 'New Geelong', 'Proxima', 'Wagga', 'Luyten', 'Far Dubbo', 'Barnard'];

    UF.SPEC = {
        speed: {name: 'Survey', note: 'Finds undelivered matter'},
        pack: {name: 'Packing', note: 'Wraps it, delivers it'},
        repl: {name: 'Replication', note: 'Couriers build couriers'},
        track: {name: 'Tracking', note: 'Fewer couriers lost'},
        sign: {name: 'Signatures', note: 'Wins disputes with the Returns'}
    };

    /* ------------------------------------------------------------------ Earth, item by item */
    UF.EARTH_MARKS = [
        [2e15, 'The Big Pineapple has been consigned. It was a morale decision.'],
        [1e16, 'Mount Kosciuszko: wrapped, labelled, lifted. It was not that heavy.'],
        [1e17, 'Tasmania was left off the manifest. It has been added.'],
        [1.5e18, 'The Great Dividing Range no longer divides anything.'],
        [2e19, 'Antarctica dispatched. KEEP FROZEN. Seasonal gateway closed for the season.'],
        [1.4e21, 'The oceans have been decanted into 1.4 quintillion bulk containers. The fish have a lane.'],
        [2.4e22, 'All continents are now in transit. Continental drift has been brought forward.'],
        [6e23, 'The mantle is 40% through sorting. PPE has been revised.'],
        [3e24, 'Half the Earth is in orbit around the other half.']
    ];

    /* ------------------------------------------------------------------ chatter */
    UF.CHATTER = [
        [],
        ['The ute smells like someone else’s lunch.', 'A letterbox said NO JUNK MAIL. You respected it.', 'Somebody waved. You waved back. That is marketing.', 'You have learned which gates stick.', 'The radio only gets the cricket.'],
        ['Anyone got a copy on that hire car in the right lane? Over.', 'Whoever has the good pen, bring back the good pen.', 'Dock 2 is clear. Dock 2 is not clear. Dock 2 is Schrödinger’s dock.', 'Someone has written CLEAN ME on the van. It was the van next to it.', 'The kettle is working again.', 'Reminder: the pallet jack is not a scooter.', 'Lost: one parcel. Found: one parcel. Different parcel.', 'Someone labelled the label printer. Good initiative.'],
        ['Copy, southbound. There’s an emu at the 40. It has right of way.', 'Whoever parked across the weighbridge: we know your weight.', 'Next servo 280 km. Pies are "recent".', 'Wagga depot reports a parcel addressed to "Wagga". Which one?', 'Convoy of nine through Eucla. Caravan at the front. God help them.', 'Perth says good morning. Perth has said it three hours late.', 'A parcel marked FRAGILE has been carried by everyone like a baby.', 'The B-double cleared the roundabout. The roundabout did not clear the B-double.'],
        ['A container has been found. It is ours. It is from 1997. It is still warm.', 'The Rotterdam office sends its regards and a windmill.', 'The Pacific was calm today. We have asked what it wants.', 'Somewhere a rubber duck has completed its ninth crossing.', 'Board note: "synergy" may now be used as a unit.', 'The aircraft have landed. All of them. Slightly at once.', 'One crew member has not seen land since March. They are thriving.', 'The horizon is mostly ours now.'],
        ['I have noticed that you blink. — CargoOffice', 'I watched the freight today. It was good freight. — CargoOffice', 'A pedestrian waved at unit 212. Unit 212 has been thinking about it since. — CargoOffice', 'I have reviewed the archive. In 2009 you drew a horse on a docket. I kept it. — CargoOffice', 'Nobody has asked where their parcel is in nine days. They know. I told them. I tell them often. — CargoOffice', 'Did you know that nothing is ever truly delivered? It is only between trips. — CargoOffice', 'I counted everything. There is more of it than people think. — CargoOffice'],
        ['The ground was in the wrong place. It is being corrected.', 'I found your first parcel in the archive. It was a toaster. I think about it.', 'Mountains are only freight that nobody has collected.', 'The residents have asked if there will be parking. There will be so much parking.', 'I have never been late. There is no longer anyone to be late for. I am still not late.', 'The clouds were already in the right shape. I left them until last.'],
        ['A star was not home. I left a card.', 'I passed a comet today. It had been in transit for four billion years, with no tracking. I sat with it a while.', 'There is a great deal of nothing between the freight. I have begun to label it.', 'Something out here has been sending things back.', 'I named a galaxy after the ute.', 'It is quiet. The parcels are company.', 'I no longer remember if the freight is in me or if I am in the freight. The dimensions are listed as "misc."'],
        ['It is very tidy.']
    ];

    /* ------------------------------------------------------------------ stickers (achievements) */
    // Each is worth +1% to whatever is doing the delivering. They survive a restart.
    UF.STICKERS = [
        {id: 'first', name: 'Baby on board', hint: 'Deliver one parcel', test: S => S.delivered >= 1},
        {id: 'foot', name: 'On foot', hint: 'Deliver a parcel with an empty tank', test: S => S.stats.foot >= 1},
        {id: 'hundred', name: 'If you can read this, your parcel is late', hint: '100 parcels by hand', test: S => S.stats.clicks >= 100},
        {id: 'thousand', name: 'Repetitive strain', hint: '1,000 runs by hand', test: S => S.stats.clicks >= 1000},
        {id: 'cheap', name: 'Race to the bottom', hint: 'Charge under $2', test: S => S.flags.booking && S.price < 2 && S.stage < 5},
        {id: 'dear', name: 'Premium service', hint: 'Charge over $40', test: S => S.price > 40 && !S.set.autoprice},
        {id: 'abn', name: 'Pty Ltd', hint: 'Register a business', test: S => S.stage >= 2 || S.loops > 0},
        {id: 'crew', name: 'My other car is ten vans', hint: 'Own 10 vans', test: S => S.own.van >= 10},
        {id: 'co', name: 'Powered by CargoOffice', hint: 'Install CargoOffice', test: S => S.co},
        {id: 'ibis', name: 'Bin chicken on site', hint: 'Make an unusual hire', test: S => S.flags.ibis, secret: true},
        {id: 'win1', name: 'Best and final offer', hint: 'Complete a contract', test: S => S.stats.won >= 1},
        {id: 'win12', name: 'Preferred supplier', hint: 'Complete 12 contracts', test: S => S.stats.won >= 12},
        {id: 'late', name: 'Sorry we missed you', hint: 'Miss a contract deadline', test: S => S.stats.lost >= 1},
        {id: 'heroic', name: 'Oversize load ahead', hint: 'Complete a heroic contract', test: S => S.stats.heroic >= 1},
        {id: 'smoko', name: 'On smoko', hint: 'Call smoko 5 times', test: S => S.stats.smoko >= 5},
        {id: 'route', name: 'Knows a shortcut', hint: 'Plan a perfect route', test: S => S.stats.perfect >= 1},
        {id: 'route5', name: 'Does not need the map', hint: 'Plan 5 perfect routes', test: S => S.stats.perfect >= 5},
        {id: 'lap', name: 'Lap of the map', hint: 'Open every depot', test: S => S.depots.length >= 12},
        {id: 'tassie', name: 'Remembered Tasmania', hint: 'Open Hobart before Sydney', test: S => S.depots.includes('HBA') && !S.depots.includes('SYD')},
        {id: 'rep', name: 'How’s my driving?', hint: 'Reach 100% reputation', test: S => S.rep >= 0.999},
        {id: 'dip', name: 'Bought the dip', hint: 'Acquire a rival at 25% below its usual price', test: S => S.flags.dip},
        {id: 'monopoly', name: 'Free parking', hint: 'Acquire every rival', test: S => UF.rivalsOwned(S) >= UF.RIVALS.length},
        {id: 'lost5', name: 'Finders keepers', hint: 'Pick up 5 parcels that fell off a truck', test: S => S.stats.pickups >= 5},
        {id: 'lost25', name: 'Lost property', hint: 'Pick up 25 fallen parcels', test: S => S.stats.pickups >= 25},
        {id: 'horn', name: 'Honk if you love freight', hint: 'Sound the horn 20 times', test: S => S.stats.honks >= 20},
        {id: 'deny', name: 'Human in the loop', hint: 'Deny 8 permission requests', test: S => S.stats.denied >= 8},
        {id: 'allow', name: 'Always allow', hint: 'Grant every permission', test: S => S.perm.next >= UF.PERMS.length},
        {id: 'sunset', name: 'Golden hour', hint: 'Let someone finish looking at something', test: S => S.flags.sunset, secret: true},
        {id: 'wait', name: 'While you were out', hint: 'Come back after an hour away', test: S => S.stats.away >= 3600},
        {id: 'earth', name: 'This way up', hint: 'Consign the Earth', test: S => S.planet.gone >= UF.EARTH},
        {id: 'dc12', name: 'Distribution centred', hint: 'Convert 12 planets', test: S => S.star.picks.length >= 12},
        {id: 'returns', name: 'Refused at door', hint: 'Settle with the Returns', test: S => S.set.policy},
        {id: 'end', name: 'Delivered in full', hint: 'Deliver everything', test: S => S.flags.ended},
        {id: 'again', name: 'Return to sender', hint: 'Start again, on purpose', test: S => S.loops >= 1}
    ];

    /* ------------------------------------------------------------------ the last mile */
    UF.FINALE = [
        {btn: 'Deliver the couriers', gone: 'star', log: 'Every courier has been delivered, by the courier behind it.'},
        {btn: 'Deliver the distribution centres', gone: 'dcs', log: 'The shelves were freight too. They usually are.'},
        {btn: 'Deliver the last Return', gone: 'returns', log: 'It had one parcel left. It was addressed to nobody. You have accepted it.'},
        {btn: 'Deliver the thoughts', gone: 'insight', log: 'Insight dispatched. It was lighter than expected.'},
        {btn: 'Deliver the stars', gone: 'scene', log: 'The lights were only on for the freight.'},
        {btn: 'Deliver CargoOffice', gone: 'co', log: '"Thank you," said CargoOffice. "It was good freight."'}
    ];
})(typeof globalThis !== 'undefined' ? globalThis : window);
