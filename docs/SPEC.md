# Larder specification

Larder is a self-hosted web app for households that want to know what food they have, use it before it expires, and cook and shop with less waste. Members keep one shared inventory from their phones, with or without a connection, and Larder turns it into answers: what can we cook now, what do we need to buy for this week's plan, what expires soon. The household's data stays on its own server.

## Requirements

### REQ-HH-01: Households and roles

> Households have several members with roles (owner, member, viewer).

A household owns all inventory, recipe, plan and list data. A person can belong to several households, with one role in each.

- AC-01: Given a signed-in person, when they create a household, then they are its owner and its only member.
- AC-02: Given an owner, when they create an invite with a role and someone accepts it, then that person is a member of the household with that role.
- AC-03: Given a viewer, when they try to change any household data, then the change is refused and nothing is stored; they can read everything.
- AC-04: Given a member or viewer, when they try to invite people, remove members or change roles, then it is refused; only owners can.
- AC-05: Given a household with a single owner, when that owner tries to leave or give up the owner role, then it is refused until another member is an owner.
- AC-06: Given a person in two households, when they switch household, then they see and change only the selected household's data.

### REQ-HH-02: Accounts and sign-in

> Households have several members with roles (owner, member, viewer).

Each person has an account on the instance. Sign-in method: local accounts, the default proposed in issue #6.

- AC-07: Given a new instance with no accounts, when the first person opens it, then they create the administrator account and their first household.
- AC-08: Given a valid invite link, when a person without an account opens it, then they can create an account with a username and password and join the household. No email address is required.
- AC-09: Given an invite that was used, revoked or is older than 7 days, when someone opens it, then it is refused.
- AC-10: Given 10 failed sign-ins for one account within 15 minutes, when another attempt is made, then it is refused for 15 minutes.
- AC-11: Given a member removed from a household, when any of their devices syncs, then it receives no more data of that household and deletes its local copy of it.

### REQ-INV-01: Inventory items

> Track items in pantry, fridge and freezer with quantities, units, locations and expiry dates.

- AC-12: Given a new household, when it is created, then it has the locations Pantry, Fridge and Freezer. Members can add, rename and remove locations; a location that holds items cannot be removed.
- AC-13: Given a member, when they add an item with a product name, quantity, unit, location and an optional expiry date, then it appears in that location.
- AC-14: Given an item of 500 g, when a member records using 200 g, then 300 g remain; when the remaining quantity reaches zero, the item leaves the inventory.
- AC-15: Given an item, when a member moves all or part of it to another location, then the quantities in both locations reflect the move.
- AC-16: Given quantities in units of the same kind (mass, volume or count), when they are added, compared or subtracted, then they convert exactly (1 kg = 1000 g, 1 l = 1000 ml, 1 lb = 453.59237 g, 1 US cup = 236.5882365 ml). Mass and volume never convert into each other.
- AC-17: Given the same product with different expiry dates, when both are in stock, then they are separate lots, and using the product takes from the lot that expires first unless the member picks another.
- AC-18: Given an inventory, when a member filters by text, location or "expires within N days", then matching items appear sorted by expiry date, items without a date last.

### REQ-SCAN-01: Barcode scanning

> Add items by scanning barcodes with the phone camera

- AC-19: Given a supported phone browser with camera permission, when a member points the camera at an EAN-13, EAN-8, UPC-A or UPC-E barcode in normal indoor light, then the code is read within 2 seconds and the add item form opens with it.
- AC-20: Given a barcode already known in the household, when it is scanned, then the form is filled with that product's name, default unit, default location and package quantity, also offline.
- AC-21: Given no camera or a denied permission, when a member adds an item, then they can type the barcode or leave it out.

### REQ-SCAN-02: Open Food Facts lookup

> with optional lookup in Open Food Facts

- AC-22: Given a household with lookup off (the default), when an unknown barcode is scanned, then no request is made to Open Food Facts.
- AC-23: Given an owner turned lookup on and the device is online, when an unknown barcode is scanned, then the product name, brand and package quantity from Open Food Facts fill the form within 3 seconds, and the request carries only the barcode.
- AC-24: Given lookup on and the device offline or Open Food Facts unreachable, when an unknown barcode is scanned, then the form opens with only the barcode and the member can save the item.

### REQ-RCP-01: Recipes

> Store recipes

- AC-25: Given a member, when they save a recipe with a title, servings, ingredients (product, quantity, unit, optional flag), steps and tags, then all members of the household see it.
- AC-26: Given a recipe for 4 servings, when a member views it for 6, then every ingredient quantity is multiplied by 1.5.
- AC-27: Given a recipe ingredient, when it names a product the household tracks, then it is linked to that product for matching; otherwise it stays free text and never counts as in stock.

### REQ-RCP-02: What can I cook now

> match their ingredients against the inventory to answer "what can I cook now"

- AC-28: Given recipes and an inventory, when a member opens "what can I cook now", then recipes whose required ingredients are all in stock in enough quantity (after unit conversion) are listed first, then recipes missing one or two ingredients, each showing what is missing.
- AC-29: Given ingredients marked optional, or products the household marks as staples (such as salt or water), when matching, then they never count as missing.
- AC-30: Given recipes with equal coverage, when listed, then those that use items expiring soonest come first.
- AC-31: Given the device is offline, when "what can I cook now" opens, then it answers from the device's copy of the data.

### REQ-PLAN-01: Weekly meal plan

> Plan meals for the week

- AC-32: Given a week view starting on the household's first day of the week (Monday by default), when a member puts a recipe or a free text meal into a day and a meal slot (breakfast, lunch, dinner or snack) with a number of servings, then every member sees it.
- AC-33: Given a plan entry, when a member moves it to another day or slot or removes it, then the plan changes for every member. Members can view and plan past and future weeks.
- AC-34: Given a planned recipe, when a member marks it cooked, then Larder proposes the ingredient amounts to take from the inventory, and takes them after the member confirms or edits them.

### REQ-SHOP-01: Shopping list from the plan

> generate a shopping list from the plan minus what is in stock

- AC-35: Given plan entries in a date range (the current week by default), when a member generates the shopping list, then each ingredient appears once, with the total quantity the planned servings need minus what is in stock after unit conversion; ingredients fully in stock do not appear.
- AC-36: Given ingredients in units that do not convert to the stock unit, when the list is generated, then the line shows the needed quantity in its own unit and says that stock could not be subtracted.
- AC-37: Given a shopping list, when members add their own lines, check lines off, or regenerate it, then their own lines and the checked state of lines that still exist are kept.
- AC-38: Given checked lines, when a member chooses "add to inventory", then each becomes an item, with a location and optional expiry date asked for per line.
- AC-39: Given the device is offline, when a member checks lines off in a shop, then the checks are kept and sync later.

### REQ-SYNC-01: Offline use

> The app works offline on phones as an installable web app and syncs when back online.

- AC-40: Given a supported browser, when a person installs Larder, then it has its own icon and opens in its own window.
- AC-41: Given the app was opened online once on a device, when the device is offline, then members can read and change inventory, recipes, plans and shopping lists, and their changes survive closing the app and restarting the device.
- AC-42: Given offline changes, when the device is online again, then they reach the server, and other members' changes arrive on the device within 10 seconds without any action.
- AC-43: Given changes waiting to sync, when the member looks at the app, then it shows in text whether it is offline, syncing or synced, and how many changes are waiting.
- AC-44: Given the device is offline, when a member tries an action that needs the server (sign-in, invites, role changes, Open Food Facts lookup, export, import), then the app says it needs a connection and changes nothing.

### REQ-SYNC-02: Conflicts never lose data

> syncs when back online. Sync conflicts never lose data.

- AC-45: Given 500 g of an item and two offline devices recording use of 200 g and 100 g, when both sync, then 200 g remain on every device.
- AC-46: Given two offline devices that change the same text field to different values, when both sync, then every device shows the same value and keeps the other value as a conflict copy on the record, visible until a member resolves it.
- AC-47: Given one device deletes a record that another changed offline, when both sync, then the record is kept with the change and marked for a member to confirm the deletion.
- AC-48: Given any sequence of offline changes on up to 5 devices, when all of them sync in any order, then all devices reach the same state, and every change is either applied or kept as a conflict copy.
- AC-49: Given a device offline for 30 days, when it syncs, then all its changes are applied or kept as conflict copies.

### REQ-REM-01: Expiry reminders

> Reminders for items about to expire.

Delivery: the default proposed in issue #7.

- AC-50: Given items that expire within the household's reminder window (3 days by default) or have expired, when a member opens the app, then those items are shown first on the home screen with their dates.
- AC-51: Given a member who turned on notifications on a device, when items enter the reminder window, then that device gets at most one notification a day naming them, also when the app is closed.
- AC-52: Given notifications on, when the member turns them off on that device, then no more notifications arrive there.

### REQ-DATA-01: Export

> Full export and import of a household's data. Export in an open, documented format.

- AC-53: Given an owner, when they export the household, then they get one file with all its data: locations, products and barcodes, items and lots, recipes, plans, shopping lists, settings, and members with their roles.
- AC-54: Given an export file, when it is read, then it contains no passwords, password hashes, tokens or invite codes.
- AC-55: Given the export format, when someone reads `docs/export-format.md`, then it describes every field, its type and the format version, and the file uses open standards that common tools can read without Larder.

### REQ-DATA-02: Import

> Full export and import of a household's data.

- AC-56: Given an export file, when a person imports it on any Larder instance, then a new household holds the same data, with the importing person as its only owner; other members are invited again.
- AC-57: Given export then import then export, when the two export files are compared, then they hold the same data apart from ids, the import time and the member list.
- AC-58: Given a damaged file or a format version newer than the instance supports, when imported, then nothing is stored and the message names the problem.
- AC-59: Given a file from any earlier format version, when imported, then it is converted and imported in full.

## Non-functional requirements

### REQ-PERF-01: API latency on small hardware

> 95% of API requests under 150 ms with 50 concurrent users on a Raspberry Pi 4 class server.

- AC-60: Given the reference server (Raspberry Pi 4 Model B, 4 GB RAM, 64-bit Linux, data on USB 3 SSD), the reference data set (10 households, each with 2,000 items, 300 recipes and 8 weeks of plans) and the documented request mix, when 50 simulated users send requests concurrently for 10 minutes, then 95% of API requests complete in under 150 ms measured at the server, and none fail.
- AC-61: Given the same load, when it runs, then the server process stays under 512 MB of memory.

### REQ-A11Y-01: Accessibility

> WCAG 2.2 AA.

- AC-62: Given every view, when an automated WCAG 2.2 AA check runs on it, then it reports no violations.
- AC-63: Given every flow in this spec, when a person uses only a keyboard, or a screen reader (VoiceOver on iOS, TalkBack on Android, NVDA on Windows), then they can complete it. Checked by hand before each release.

### REQ-PRIV-01: No telemetry

> No telemetry.

- AC-64: Given an instance with Open Food Facts lookup off, when the end-to-end tests run, then neither server nor client makes any network request to a host other than the Larder server.
- AC-65: Given a running instance, when its source, image and client are inspected, then they contain no analytics, crash reporting or update check.

### REQ-PLAT-01: Platforms

> Server: Docker on Linux (x64 and arm64). Clients: current desktop and mobile browsers, installable as a web app

- AC-66: Given a Linux host on x64 or arm64 with Docker, when an operator runs the published image with one data volume, then Larder starts, and its data survives replacing the container with a newer image.
- AC-67: Given the latest two versions of Chrome, Edge, Firefox and Safari on desktop, and of Chrome on Android and Safari on iOS, when the end-to-end tests run on them, then they pass. Installation (AC-40) is required where the browser supports installing web apps.

### REQ-SEC-01: Household isolation

> Households have several members with roles (owner, member, viewer).

- AC-68: Given a person who is not a member of a household, when they call any API endpoint with that household's ids, then they get no data and change nothing.
- AC-69: Given the server, when it stores credentials, then no password or token is stored in plain text.

## Screens

Text wireframes of the two screens members see most, on a phone. Layout details belong to the design.

```text
+--------------------------------+      +--------------------------------+
| Larder     Home       [Synced] |      | < What can I cook now          |
|--------------------------------|      |--------------------------------|
| Expiring soon                  |      | Ready to cook                  |
|  Milk 1 l      Fridge   today  |      |  Pancakes          uses: milk  |
|  Spinach 200 g Fridge   2 days |      |  Omelette          uses: eggs  |
|  Yogurt 4 x    Fridge   3 days |      | Missing 1 or 2                 |
|--------------------------------|      |  Lasagne     missing: ricotta  |
| [ Scan ]  [ Add ]  [ Cook now ]|      |  Curry   missing: coconut milk |
|--------------------------------|      |                                |
| Home  Inventory  Plan  List    |      | Home  Inventory  Plan  List    |
+--------------------------------+      +--------------------------------+
```

## Clarifications

| Phrase                       | Readings                                                   | Chosen                                                                                     |
| ---------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| members with roles           | one household per person; several households per person    | several households per person, one role in each                                            |
| (sign-in, not stated)        | local accounts; email magic links; single sign-on          | local accounts, no email needed (issue #6)                                                 |
| pantry, fridge and freezer   | fixed three locations; editable locations                  | three default locations, editable                                                          |
| units                        | free text; units of one kind with conversion               | mass, volume and count with exact conversion; no mass to volume conversion                 |
| what can I cook now          | only fully covered recipes; ranked by coverage             | fully covered first, then up to two missing ingredients, each listed                       |
| plan meals for the week      | one meal a day; slots per day                              | four slots per day, any number of entries per slot                                         |
| plan minus what is in stock  | subtract stock once per list; ignore stock                 | total need for the date range minus current stock                                          |
| works offline on phones      | read only offline; everything offline                      | all data work offline; account, invite, lookup, export and import need a connection        |
| sync conflicts never lose... | last write wins; merge with conflict copies                | quantities merge as changes; other conflicts keep both values until a member resolves them |
| reminders                    | in-app; push; email                                        | in-app list plus opt-in push per device (issue #7)                                         |
| full export and import       | import merges into a household; import creates a household | import creates a new household                                                             |
| current browsers             | latest version; latest two versions                        | latest two versions of each listed browser                                                 |
| Raspberry Pi 4 class         | any ARM board; Pi 4 with 4 GB and SSD                      | Pi 4 Model B, 4 GB RAM, USB 3 SSD                                                          |
| 50 concurrent users          | 50 accounts; 50 clients sending requests at once           | 50 clients sending the documented request mix at once                                      |

## Non-goals

- Nutrition tracking, calories and diets.
- Prices, budgets and store or delivery integrations.
- Importing recipes from websites.
- Native mobile apps; the installable web app is the only client.
- A hosted multi-tenant service; each instance is run by the household or someone it trusts.
- Telemetry of any kind, including opt-in.

## Prior art

| Product                     | Does                                                                                                                                                                           | Differs                                                                                                       |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| Grocy 4.7.1 (MIT, PHP)      | Stock with due dates, camera and USB barcode scanning, Open Food Facts lookup, recipes that check stock, meal plan, shopping list from the plan and from minimum stock amounts | States that its web app has no offline use; roles not described. Larder is offline first with household roles |
| KitchenOwl 0.9.1 (AGPL 3.0) | Shared shopping lists with real-time sync for several users, recipes, meal plan; native and web apps with partial offline support                                              | No stock tracking or expiry described                                                                         |
| Mealie 3.33.0 (AGPL 3.0)    | Recipe manager, meal planner, shopping lists, a recipe finder based on foods marked on hand                                                                                    | Stock quantities, locations and expiry not described                                                          |
| Tandoor 2.7.9 (AGPL 3.0)    | Recipes, meal plans, shopping lists from the plan, a basic permission system                                                                                                   | Inventory and offline use not described                                                                       |

## Glossary

- **Household:** the group that owns a set of locations, items, recipes, plans and lists.
- **Owner, member, viewer:** roles in a household. Owners manage people and settings; members change data; viewers only read.
- **Product:** a kind of food, such as "whole milk 1 l", optionally with barcodes, a default unit and location.
- **Item:** an amount of a product in a location. **Lot:** one item with its own expiry date.
- **Location:** a place where items are kept, such as Pantry, Fridge or Freezer.
- **Staple:** a product the household always has, never counted as missing.
- **Plan entry:** a recipe or free text meal in a day and slot, with servings.
- **Conflict copy:** a value from a concurrent change that sync could not merge, kept on the record until a member resolves it.
- **Reminder window:** how many days before expiry an item counts as expiring soon.
