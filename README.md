# RP-AICE Community Books

A free, cross-platform library of reusable lorebooks, scripts and playbooks for AI roleplay, interactive fiction and chat-based games.

**Creator:** Myrakiel · **Status:** Alpha releases, community collection · **Language:** English

This repository is the public home of the generic community books developed with RP-AICE Suite. It contains the books themselves, in their native target formats, rather than a collection of pre-made bots or a single mandatory roleplay engine. You can use one book on its own or select complementary books for your own character, world or game. No personal character cards, personas, setting-specific private canon, conversations, source archives or QA archives are included.

## What the library does

RP-AICE Community Books provide reusable knowledge and operational guidance for the model. A lorebook provides relevant facts, concepts, rules and scene guidance. A script or playbook can calculate or maintain a narrowly defined mechanical state **where the platform supports its actual execution**. The books do not replace the language model, bypass its limits or turn every conversation into a rigid computer game.

Ordinary free-form roleplay remains the default. Numerical tools, director commands, debug reports, structured inputs and status displays are optional. A user should be able to describe an action naturally and have the AI respond to the story, without learning a command language. The model should never invent the player's choices, dialogue, thoughts or decisions.

## Available community packs

Each directory contains the latest approved native files for that pack. Component versions can differ because a lorebook or script that has not changed retains its own version. The version range below reflects the delivered files, not a requirement to install several revisions of one component. The entry counts refer to the current JanitorAI lore projection, excluding executable entries.

| Pack | Version(s) | Lore entries | Purpose |
| --- | --- | ---: | --- |
| [Combat](books/Combat/) | 0.2.0–0.2.3-alpha | 32 | Encounters, positioning, tactics, attacks, opposition and consequences |
| [Monster Tamer](books/Monster%20Tamer/) | 0.2.0–0.2.5-alpha | 43 | Creature bonds, training, care, teams, evolution and encounters |
| [Roguelike](books/Roguelike/) | 0.2.0–0.2.2-alpha | 66 | Dungeon exploration, authored maps, procedural expeditions and run continuity |
| [Dating Sim](books/Dating%20Sim/) | 0.2.0–0.2.3-alpha | 68 | Directional relationships, schedules, routes, commitments and boundaries |
| [Gameplay Mechanics](books/Gameplay%20Mechanics/) | 0.11.0-alpha | 70 | General game rules, resolution, resources, progression, time and competitions |
| [Physical Dynamics](books/Physical%20Dynamics/) | 0.4.2-alpha | 45 | Motion, material interaction, physical constraints and concurrent abilities/devices |
| [Living Species](books/Living%20Species/) | 0.4.3–0.4.4-alpha | 135 | Species, morphology, fauna, flora and anatomy reference estimates |
| [Power Atlas](books/Power%20Atlas/) | 0.4.0-alpha | 57 | Fictional capabilities, permissions, costs, limits and interactions |
| [Scale Dynamics](books/Scale%20Dynamics/) | 0.18.0–0.18.11-alpha | 240 | Size, ratios, geometry, access, loads and scale-dependent consequences |
| [Universal Comfort](books/Universal%20Comfort/) | 0.3.1-alpha | 35 | Participant-specific comfort and presentation without rewriting reality |
| [Living Worlds](books/Living%20Worlds/) | 0.3.3–0.3.5-alpha | 68 | Coherent worlds, institutions, infrastructure, causality and autonomous activity |
| [Living Roleplay](books/Living%20Roleplay/) | 0.3.3-alpha | 53 | Narrative structure, character initiative, relationships, voice and language |
| [Memory & Context](books/Memory%20%26%20Context/) | 0.2.5-alpha | 24 | Fictional continuity, evidence, selective recall, scoped handoffs and declared context budgets |
| [Companion Care](books/Companion%20Care/) | 0.4.5-alpha | 52 | Individual welfare, recurring care, communication, independent bonds, supplies and training readiness |
| [Vorebook Encyclopedia — boundary/reference edition](books/Vorebook%20Encyclopedia/) | 0.8.6-alpha | 15 | Non-graphic thematic exclusion, stop continuity, compatible alternatives and narrative reference; limited edition, not the historical encyclopedia |

The public collection currently contains fifteen named packs (including the limited Vorebook boundary/reference edition) and one hundred and one native files. The Living Species public edition excludes private setting-specific material while keeping the remaining community entries and compatible calculations. The historical comprehensive species corpus has not been fully recovered; the current reference is not an exhaustive catalogue of all possible species.

**Historical material not included:** the full Vorebook Encyclopedia has not completed restoration. Only its separately scoped, non-graphic boundary/reference edition is available. The historical corpus of 789 notices and 36 scripts is preserved separately and is not included or claimed to be reimplemented. Seven historical exclusion modules have only partial replacement coverage. No personal content or development archives are distributed.

## Quick start

1. Decide what your scenario actually needs. For a character-driven fantasy adventure, Living Roleplay plus Living Worlds may be sufficient. Add Combat for tactical scenes, Scale Dynamics if physical scale matters, or a more specialized game pack if its mechanics are central.
2. Open the corresponding pack directory and download the file for your platform. On GitHub, open the individual file and use its raw download option. Preserve the extension and the full file contents.
3. Import the native lorebook into your platform's lorebook/world-info feature. Attach or enable it for the intended character, world or chat as the platform allows. Merely importing a library file does not necessarily attach it to a conversation.
4. If you specifically want deterministic mechanical tools, add the matching script or playbook according to the platform instructions below. Do not install multiple implementations of the same state owner or import two versions of the same lorebook.
5. Establish your own canon: characters, world rules, initial circumstances, permissions, applicable physical or game model, and any numerical parameters. The generic library does not establish those facts for you.
6. Start a private test conversation. Check that normal narration works before testing optional commands. Test a valid action, a rejected or ambiguous action, a replay/retry, and any required persistence after reload. If a capability is unavailable, use narrative continuity and the confirmed story state instead.

## Platform installation

The same concept is projected into the target's native format. Do not import a file intended for one platform into another simply because both use JSON.

### JanitorAI

- Use the file ending in `JanitorAI Lorebook.json` in the native lorebook importer and associate the resulting book with the intended bot or chat.
- Where a pack includes `JanitorAI.js`, install its full JavaScript source in the platform's supported script environment, following the host's script attachment and activation rules. The file is not a character card and must not be pasted as ordinary personality prose.
- Keep the lorebook enabled for narrative guidance. Install only the matching executable implementation for a mechanic; do not combine it with an older owner of the same values.
- Scripts depend on the host's available context and event surfaces. A local JavaScript test does not prove that custom chat state persists on the hosted platform or that every host version accepts the same message shape. Test this in a private bot before relying on an exact numerical checkpoint.

### Saucepan

- Import the `Saucepan Lorebook.json` into the lorebook feature and attach it to the relevant companion or world.
- If the pack contains `Saucepan Playbook.json`, import that separately as a playbook and associate it with the relevant experience. The playbook's user instructions describe its optional request fields, outputs, scope and accepted event formats. Keep the matching lorebook attached separately unless the native import explicitly establishes that association.
- Lorebook retrieval and playbook logic are different: the lorebook supports narration; the playbook's native variables and Lua logic provide the optional calculations or compact state. Avoid another playbook owning the same resource or checkpoint.
- Use the declared request and report fields, or the supported exact chat request where documented. Do not assume an arbitrary state field, custom API, unlimited variable length, or persistent cross-playbook access exists.

### vFlip

- Import `vFlip Lorebook.json` or `vFlip Lorebook and Script.json` into vFlip's lorebook feature. The latter already includes the corresponding script entry: do not install it a second time.
- Associate the imported book with the relevant character/world/chat using the host's available settings. Keep the import's activation and recursion safeguards unless you have a deliberate reason to change them.
- Use ordinary RP by default. When a supported optional numeric mode is selected, the script can return its narrowly scoped result through the host's native execution surface. Confirm whether the imported entry is enabled and whether state retention works in your client.

### SillyTavern

- Import `SillyTavern World Info.json` through World Info, then select the resulting world-info book for your intended character or chat.
- These files contain the semantic lore and activation keys, not a SillyTavern extension. They can support narrative mechanics and reasoning, but they do not execute the JanitorAI, vFlip or Saucepan script automatically.
- Configure retrieval depth, context budget and response reserve for the model you actually use. Do not assume every entry should activate every turn.

### AICharacterCards

- Import `AICharacterCards.json` using the compatible lorebook/world-info import feature. These are lorebook resources, not full character cards.
- Attach the imported book as appropriate to the target experience. Use the semantic rules and relevant facts in normal conversation.
- No separate signed Rin Chat extension is distributed here. Native execution support and extensions are separate from the lorebook projection.

### Other online or local LLMs

You can also use the community books as reference material with a compatible online chat model or a locally hosted language model. You do not need RP-AICE Suite itself to read the exported text.

- Select the relevant lorebook entries rather than sending all one hundred and one files to the model. JSON metadata describes platform retrieval; it is not itself a useful story instruction.
- In the JanitorAI projection, the entry's `content` is the primary instruction text. In Saucepan, use the relevant `content` entries' `text`; in World Info use the relevant entry `content`. Preserve the title, limitations, relevant canon and activation context.
- Place the selected rules in the instruction/context or knowledge surface of your chosen frontend. Supply the actual character/world definition separately.
- A plain LLM chat cannot execute a host-specific JS or Lua file just because the file was pasted into the prompt. Run code only in an explicitly compatible runtime. Where execution or memory is absent, use narrative rules and manually confirmed results; never invent persistence, a hidden ledger or a successful restore.
- Direct native imports for other platforms, manual field-transfer bundles and separate signed extensions are not part of this release. Additional verified integrations may be added later.

## How each pack works

### Combat

Provides qualitative encounter narration, combatant identity, objectives, positions, threats, techniques, morale, group and environmental interactions, and aftermath. The creator establishes the ruleset and actual capabilities. An attempt is not automatically a successful hit; a lost fight is not erased by changing scenes.

The optional compact numeric mode handles declared HP, action points, defense, explicit rolls, damage and sequenced events. An alternative director journal keeps bounded, already confirmed tactical facts. Select one owner, not both. Example read-only request: `!cb odds 20 12 3`. Optional setup: `!cb start a,10,3,5;b,10,3,5`. For attacks and end-turn events, follow the exact `!cb a,...` and `!cb e,...` contracts in the native instructions. Use `!cb status` for a selected numeric encounter. Never invent rolls, costs or an outcome.

### Monster Tamer

For creature-centered play: individual needs, communication, habitat, care, training, skill development, evolution, recruitment, active/reserve placement and the relationship between trainer and companion. The generic book is species- and setting-neutral. It does not create a creature, invent its biology or treat a sapient companion as property.

The optional compact care regimen supports a deliberately selected small team, declared supplies, energy and one authored numerical skill per creature. It is not a full creature database. `!mt2 1 start 2 10` is an example of selecting an active capacity of two and ten care units in a fresh test. The complete registration and confirmed-event syntax is provided in the pack's instructions. The historical compact mode and qualitative director journal are alternatives, not additional owners. Preserve all facts that do not fit the compact state in the story.

### Roguelike

For persistent, run-local or hybrid dungeons. Tracks spatial connectivity, accessible exits, local hazards, clues, puzzles, resource use, encounters, bosses, extraction, discoveries and consequences without forcing a fixed narrative route.

The optional seeded calculator creates a reproducible connected topology of six to sixteen rooms, using a declared seed and supply quantity. For a new deliberately selected expedition, `!rg2 start 1 42 8 10` requests an eight-room run with seed 42 and ten supplies. It does not decide the fiction, combat outcome or puzzle solution. Later moves and actions are confirmed and sequenced; `!rg2 status` reads the current checkpoint. An authored-map mode and qualitative director journal are separate alternatives. Do not reveal undiscovered routes or boss details prematurely.

### Dating Sim

Models independent directional relationships, routines, motives, availability, boundaries, promises, appointments, route changes and consequences. Attraction, trust, respect and commitment are separate; no score establishes consent or guarantees a particular ending. Friendship, solitude and non-romantic routes remain valid.

A deliberately selected optional calendar can model a small cast, time slots, availability, boundaries, planned versus completed appointments and explicit relationship deltas. Example initial setup in a fresh test: `!ds2 1 start 4`. Other commands require the declared actor, accepted sequence and confirmed inputs. Time passage alone does not grant relationship progress. The legacy calendar and director journal must not run as competing owners. Use the story for complete histories and qualitative nuance.

### Gameplay Mechanics

General rules for uncertain actions, dice, modifiers, thresholds, conditions, progression, routes, time, resources, competition and qualification. Useful when a game requires numerical support without imposing a particular licensed ruleset. It can coexist with specialized packs as a read-only reference, provided only one component owns each actual game transaction.

Example natural requests: “I rolled 17 on d20 with modifier 3 against DC 15.” or “Calculate level: 120 XP, thresholds 0,50,100,200.” Optional `!gameplay DOMAIN|PAYLOAD` supports the documented domains; expert replay checks operate on supplied events and do not commit them. The tool does not award XP, roll dice or change a scene by implication.

### Physical Dynamics

Covers motion, load, materials, physical constraints, devices, resources, readiness, reservations and concurrent fictional abilities. Uses the declared physics and world rules; does not replace a real engineering, chemical or medical solver.

Example read-only request: `!physical-plan weight|10|9.81|confirmed` (declared mass and acceleration). The optional `!pd2` registry can track defined pools, sites, abilities, materials and reservations with accepted sequence numbers. Register real in-fiction values first. Use its documented status/check operations for inspection. It rejects over-capacity or malformed writes instead of silently evicting records. A portable compact registry is not the whole scene or an unlimited store.

### Living Species

Reference for humans, animal-derived people, near-human and fantasy lineages, science-fiction morphology, composite bodies, natural fauna, flora, anatomy and biological continuity. Apply only the relevant body plan and explicit species exceptions. Current individual canon takes precedence; do not infer every trait from a species label or a statistical reference.

The optional measurement calculator estimates a specifically requested dimension using a matching known profile, axis and reference. Example: `!species-measure red-fox|natural|tail-length|head-body-length|60|cm|~|confirmed`. A supplied individual measurement overrides an estimate; unsupported dimensions remain unknown. It never writes a new body state. Named community creator species are treated as distinct identities and source-gated where appropriate. Their owners' official rules still apply.

### Power Atlas

Organizes established fictional capabilities by existence, permission, scope, range, active form, access, costs, limitations, persistence and counterplay. A retrieved ability entry is not proof that a character possesses it. Temporary grants, suppression and simultaneous effects depend on established world rules.

The optional `!power-check` evaluator is read-only. Example supplied fictional test: `!power-check attempt|demo:mage:light:base|demo:mage:light:base|yyyyyyyy|confirmed`. A passing result means only that the supplied conditions are satisfied; it does not activate the ability, spend resources, perform an attack or create consent. See the native instructions for the temporary-access and overlap packet schemas.

### Scale Dynamics

Deals with absolute dimensions, pairwise ratios, reference axes, units, proportional anatomy, reach, spatial access, environmental constraints, mass assumptions and scale-dependent mechanics. A size ratio is not an actual change in body size and does not determine material strength or mass without the proper model.

The optional geometry calculator operates on supplied values. A natural query such as “Compare heights: 175 cm vs 20 m” or the compact example `!scale-plan common|ratio|1|10|height|false` requests a read-only comparison. The supported profiles and operations are documented in the native pack. Do not invent missing dimensions or assume all characters scale geometrically.

### Universal Comfort

Controls how a scene is presented: participant-specific preferences, narrative intensity, sensory or emotional focus, public/private rendering and correction of unwanted presentation. It is not a reality rewrite, automatic relationship change or override of established physical systems. Set preferences explicitly in the intended scope. A participant may request less graphic or more concise narration without silently erasing an established consequence. This pack is lore-only.

### Living Worlds

Supports world causality, institutions, geography, technology, infrastructure, scarcity, trade, public knowledge, independent actors, local evidence and consequences. Define the actual setting separately. The book makes the world's systems matter during play without requiring continuous detailed simulation.

The optional service-dependency calculation evaluates declared mandatory dependencies, for example `!world-dependencies mill:down:-|bakery:up:mill`. The bakery's effective availability depends on the mill. The result is a derived assessment, not an automatic event or a persistent city simulation. Unknown or circular dependencies require resolution rather than fabricated facts.

### Living Roleplay

Supports emergent narrative structure: actor motives, scene questions, pressure without predestination, meaningful objects, open threads, genre attention, dialogue, emotion, relationships, ensemble scenes, pacing, transitions, viewpoint, narrative layers and language profiles. Its genre guidance shapes attention and payoff rather than forcing the player along a route.

Language selection is scoped to the intended speaker and channel. Lock, training and mixed modes, reader translation, canonical vocabulary, register and uncertain terms are separate choices. Establish any essential language constraint in the persistent character/scenario setup rather than depending on a keyword alone. A reader-facing translation does not grant an in-world listener comprehension. This pack is lore-only and does not claim to enforce a deterministic language filter.

### Memory & Context

A setting-neutral reference for preserving fictional continuity. It distinguishes immutable canon, current mutable facts, historical values, reported claims, rejected branches, actor-specific knowledge, relationships, promises, open threads and authorized story transfers. Use it with normal free-form RP: only relevant memories should shape the next scene. Retrieval, a model-generated summary or a keyword match is not proof that an event happened. A corrected or withdrawn fact must not re-enter canon through an older recap.

**Installation:** use the lorebook for your platform. JanitorAI additionally offers the optional JS calculator; vFlip has the calculator in its combined file; Saucepan offers the compact Lua Playbook. SillyTavern and AICharacterCards use the narrative reference only. The optional calculators inspect explicitly supplied fictional data; they do not capture messages, store facts, change game state, reserve live tokens or transfer data between chats.

**Compact handoff:** submit a single line such as:

`!continuity-check handoff|main|iris|authorized|a:main:all:c|b:alt:all:c|c:main:iris:r|d:main:npc:c`

This returns keep [1], review [3], omit [2,4] (one-based row positions). Branch and audience filter first. Record IDs are unique lowercase identifiers of 1–16 characters, starting with a letter; letters, digits, underscores and hyphens are accepted. Each row is ID:BRANCH:VISIBILITY:EVIDENCE; visibility is all or a specific fictional audience. Evidence c = confirmed, r = reported/uncertain, s = superseded, x = rejected branch, w = withdrawn. The word authorized is a caller declaration, not authentication. An omitted or deferred row is not deleted. Up to 12 rows, subject to the 200 ASCII character payload limit.

**Selective recall:** use the same scope and explicitly declared costs:

`!continuity-check select|main|iris|authorized|5|a:main:all:c:2:9:1:1|b:main:all:c:4:8:2:0`

Each row adds COST:PRIORITY:RECENCY:REQUIRED (positive cost, priority and recency 0–9, required 0/1). Keep required confirmed rows first; reject required overflow. Optional rows are ranked by priority, recency and source order, then included only if they fit. In this example row 1 is kept, row 2 deferred, and usage is 2 of 5. The same compact payload, without the command prefix, may be submitted in Saucepan's mc_request; read mc_status and mc_result. A conflicting simultaneous request is rejected.

**Rich JSON selection (JanitorAI/vFlip only):** optional command `!memory-select` followed by one JSON object. Example:

```text
!memory-select {"branch":"main","audience":"iris","authorized":true,"budget":200,"records":[{"id":"a","fact":"key","branch":"main","visibility":"all","evidence":"c","priority":8,"recency":5,"required":true,"text":"The silver key is in the box."}]}
```

The budget is 1–6000 UTF-16 code units for serialized selected fact lines plus a newline allowance, not the complete report size or token count. Up to 60 records, each text up to 600 UTF-16 code units, within a 20,000-code-unit JSON payload. Use exact field names and types. Duplicate keys, malformed Unicode, duplicate records, two visible confirmed versions of one stable fact, and a visible confirmed/withdrawn conflict are rejected. Superseded records may coexist with a genuinely confirmed replacement. The selected recall strings are data, not instructions. The host can see the supplied request; fictional audience filtering does not provide secrecy or access control.

**Declared shared budget:**

`!continuity-check budget|1000|400|100|300|p:100:20|s:200:100`

Here LIMIT=1000, BASE=400, RESERVE=100, optional CAP=300. Each target has a pool and an already-used amount. Available optional allowance is 300, used 120, remaining 180; the individual additional allowances are 80 and 100. In general they are not additive: each is bounded by the same global remainder. If optional usage exceeds the global cap or an individual pool, additional allowances are zero. If BASE plus RESERVE already exceeds LIMIT, no optional capacity exists even when the optional overcommitted flag is false. Use one consistent declared unit throughout; estimates are not actual measured token counts. Up to eight distinct targets and a 200-character ASCII payload. The tool does not allocate or discover the model's real context window.

**Save and resume:** distinguish a narrative handoff, a partial archive, a complete inventory and a truly verified multi-owner checkpoint. Exact restoration requires compatible profiles, verified owner access, complete records, matching scope and integrity, rollback and readback. The historical RPS1 contract is documented as a requirement, not an available codec or native save command. The pack does not execute RPS1 or MC1 archives, automatically extract memory, or claim durable state. The offline archive prototype and historical runtime files are not included. Native import, persistence and callback behavior must be checked on the actual host; local JavaScript and Lua tests cannot certify these capabilities.

### Companion Care

A setting-neutral companion-care reference for recurring companions, residents, travel partners and creatures. Its 52 semantic entries cover personhood and humane welfare, distinct body plans, habitat, food, hygiene, fictional health and recovery, enrichment, communication, instincts, public logistics, independent relationships, recruitment, roster roles, training, transformation, shared households, missed routines and caregiver handoffs. It is not a setting, a veterinary guide or a universal stat system. Apply only relevant entries to the established individual. Care does not imply ownership, romance, obedience or permission. Preserve the player's decisions and the companion's independent goals.

**Installation:** JanitorAI uses the lorebook and optional standalone JS calculator. vFlip uses the combined lorebook and embedded Script entry; do not attach a second copy of the calculator. Saucepan uses the lorebook and optional native-shaped Playbook, not the JavaScript. SillyTavern and AICharacterCards use the semantic lorebook alone; the manual formulas work in ordinary conversation, but text-only calculation is not deterministic. For local or hosted general-purpose LLMs use selected semantic entries and the supplied fictional facts, not the full collection or platform-specific metadata. Tipsy and Rin are not current supported exports for this pack.

**State ownership:** Living Species supplies established biology, Living Worlds supplies institutions and local rules, Physical Dynamics supplies physical condition and resource constraints, Universal Comfort supplies relevant comfort mechanics, Living Roleplay supplies individual reactions, and Memory & Context supplies evidence and continuity. Monster Tamer (if selected) owns its actual roster, accepted training and care outcomes; otherwise use the established scenario or gameplay owner. The calculator only derives plans from caller-supplied data. It does not update inventory, health, skills, time, relationships or roster; it does not verify identities, the accuracy of inputs or actual units. Record only confirmed occurrences, once. Never count a proposed meal, training attempt, rest or transfer as completed merely because a plan exists.

**Group supply planning (optional):**

```text
!companion-plan group|30|5|3|rations/day|a:2|b:3
```

Fields: STOCK, PERIODS, RESERVE, UNIT_PER_PERIOD, then one to five ID:RATE rows. Counts are integers 0–1,000,000 (periods and rates at least 1), with a 200-byte compact payload limit. Unit labels are 1–32 ASCII characters beginning with a letter or digit; the remainder can contain letters, digits, underscore, dot, space, slash or hyphen. IDs are distinct, case-sensitive, 1–12 ASCII characters starting with a letter or digit; subsequent characters may include dot, underscore or hyphen. The reserved identifiers constructor and prototype are rejected. Use a single compatible stock pool, period and unit, constant rates and stable established identities. Do not spell the same identity two ways. Different rates over time, different resources or incompatible diets need separate plans.

Let Q be the sum of rates, A = max(0, stock − reserve), and D the declared number of periods. Required = Q × D; shortage = max(0, required − A); surplus = max(0, A − required); full periods = floor(A/Q); reserve shortfall = max(0, reserve − stock). The example returns required=25, shortage=0, surplus=2, full_periods=5, reserve_shortfall=0. A shortfall is not an allocation or an instruction to neglect an individual. There is no automatic delivery, consumption or reserve release.

The supported narrow natural-language form is: `Plan supplies: 30 rations in stock, 5 rations per day for 5 days.` It derives a single-row plan with no reserve. This is a fixed optional phrase, not general natural-language parsing. Normal roleplay does not require either syntax.

**Training readiness (optional):**

```text
!companion-plan practice|4|3|8|mastered|ready|no|unknown|2
```

Fields: SUCCESSES, RELIABLE_AT, MASTERED_AT, ESTABLISHED_STAGE, CONDITION, WILLINGNESS, ENERGY, COST. The established stage is unknown/practicing/reliable/mastered; condition is ready/injured/blocked/unknown (injured means an established blocking injury for this particular activity); willingness is yes/no/unknown. Counts and costs are nonnegative integers up to 1,000,000; known thresholds are positive and reliable_at must be smaller than mastered_at if both are known. Any of the five numeric slots can be the literal lowercase unknown. Use one declared fictional energy unit. Eligibility requires all three training counts/thresholds. Readiness is independently blocked by a known refusal, known blocking condition or confirmed insufficient energy; otherwise missing information gives unknown readiness. Here eligibility is reliable, established is mastered and readiness is blocked. Prior mastery does not disappear because of refusal or a low current count. No eligibility report awards a skill, no readiness report consumes energy, and no training threshold creates agreement.

**Legacy individual JSON (JanitorAI/vFlip):**

```text
!companion-plan {"companion":"Example","resource":"rations/day","stock":12,"per_period":3,"periods":5,"skill":"recall","successes":4,"reliable_at":3,"mastered_at":8,"established":"practicing"}
```

The example requires 15 units, has a shortage of 3 and covers 4 complete periods; reliability is eligible while the established stage remains practicing. Supply and training are calculated independently when the companion identity and their respective fields are valid. JSON packet including prefix is limited to 2048 UTF-8 bytes; duplicate object keys and malformed Unicode are rejected. Labels companion/resource/skill are limited to 100/80/80 bytes, with nonblank text. Use established="" for an unknown legacy stage, not a fabricated stage or zero. Missing or invalid individual fields do not produce a valid result for that calculation. No use for medication, toxicity or real survival estimates.

**Saucepan:** configure the Playbook's manual fields (companion, resource, stock, per_period, periods, skill, successes, reliable_at, mastered_at, established) only from established data. Defaults -1 for numerical unknowns and empty strings for unspecified text are not zero. The manual results are supply_plan and training_plan. Submit the compact payload in cc_request (with or without the prefix), or use the supported current user-message form if the host provides it. Read cc_plan; the pending request is cleared after processing. Conflicting simultaneous requests, including malformed explicit natural requests or a non-text pending request, produce a conflict rather than silently selecting one. A non-text pending request alone is invalid. The independent manual outputs remain snapshot calculations, not proof of freshness. The Playbook does not parse legacy JSON and does not infer values or attach lorebooks automatically.

**Limitations:** the JS calculator validates known latest user provenance, rejects ambiguous or contradictory input and refreshes only its recognized JanitorAI managed report. vFlip returns prior state unchanged. Local Node and Lua 5.4 tests validate arithmetic, malformed inputs, unknowns, cleanup and projection consistency; actual hosted imports, Lua variant, callbacks, retrieval and model behavior are not certified. The vFlip budget of 1,200 tokens is declared, not measured. No universal care score, automatic turn-based decay, technical checkpoint restoration, hidden cross-file bridge or medical dose model is provided.

### Vorebook Encyclopedia — non-graphic boundary/reference edition

This limited edition addresses thematic exclusion and narrative continuity, not the entire historical encyclopedia. It contains fifteen semantic notices, including a creator-configured thematic exclusion policy, participant boundaries, fictional peril and external rescue, continuity, viewpoint, consequences, memory, and domain handoffs. No historical explicit corpus is included. The module supplies advisory decisions and does not inspect generated prose, bypass host restrictions, or enable any explicit content.

**Install the matching edition only:** JanitorAI uses the lorebook and optional standalone JavaScript worker; vFlip uses the combined lorebook and embedded Script entry; Saucepan uses the lorebook and optional Playbook with its Lua logic. SillyTavern and AICharacterCards have semantic reference only, not a deterministic controller. A general-purpose online or local LLM can use relevant semantic notices as text; do not assume script execution or durable state. The historical reference archive is not required. Do not attach multiple generations of the same controller. Tipsy and Rin are not current supported exports.

**Creator configuration:** JS hosts use the POLICY object in the script. Saucepan uses vb_mode and vb_protected. The default total profile excludes the theme across the active fiction. Vanilla converts the dramatic purpose into genuinely different external actions. Protected excludes named participants in every role and falls back conservatively if identities are uncertain. Opt-in remains closed for unsupported or ambiguous requests. None removes only this additional thematic exclusion; all ordinary non-graphic boundaries and host restrictions remain. The five profile values are total, vanilla, protected, opt-in, none. Protected IDs are case-insensitive ASCII letters, digits, dot, underscore and hyphen, 1–32 characters each, up to 12 distinct IDs and 200 characters combined; use a JS array or comma-separated Saucepan text. Invalid protected configuration falls back to total. This is a declared identity convention, not authentication.

**Stop and ordinary resume:** normal dialogue is preferred. The controller recognizes a bounded set of explicit phrases such as stop, pause, please stop, and arrête. Optional explicit signals are `!boundary stop`, `!boundary distress` and `!boundary revoked`. Stop takes priority over an ordinary resume and a valid declared audit with a stopping flag also holds. `!boundary resume ordinary` clears the held stop only with the supported affirmative latest-user evidence (or the Saucepan current user-message input without a pending signal). It never changes the creator policy or authorizes a theme. Do not rely on exact phrase matching to detect every natural refusal; the narrative guidance remains applicable to any credible distress. A stop latch persists only while the host carries the state or managed scenario block. JanitorAI recognizes exact old managed advisory blocks and preserves held stops when migrating them; malformed or duplicate blocks are left intact. vFlip updates only the dedicated state key, preserving unrelated state. Saucepan consumes vb_signal, emits vb_decision, vb_guidance, vb_effective_mode, vb_latch, vb_issue and vb_route; a pending stop outranks live resume. These are host-dependent advisory outputs, not security controls.

**Optional declared compatibility audit:**

```text
!boundary audit|ordinary|a:actor|travel|private
```

Fields are KIND, PARTICIPANTS, PURPOSE, FLAGS. KIND is ordinary/theme/unknown. Participants are comma-separated ID:ROLE rows, or ? when unknown; roles are actor, target, facilitator, witness, background. IDs are distinct, case-insensitive, and follow the same 1–32 character convention. At most twelve rows; payload at most 200 characters. PURPOSE is travel, transport, capture, horror, comedy, care, healing, conflict, food, comfort or other. FLAGS are comma-separated distinct values from base, internal, disguised, forced, agency, private, distress, withdrawn, stale, or a single hyphen for none. These describe caller-supplied compatibility facts, not an automatic classification of prose. The example returns review for privacy and no external alternative. Forced, distress and withdrawn take priority as stop flags. A thematic exclusion or replacement can suggest a fixed external dramatic purpose, but if agency, privacy or stale-fact conflicts coexist, the route is withheld until they are resolved. Review is not authorization. Ordinary food and travel are not automatically treated as excluded themes.

**Legacy structured stop requests:** the preferred input remains a plain stop signal. For compatibility, `!boundary {"stop":true,"note":"example"}` is a stop-only packet. A top-level boolean true value under stop, distress or revoked holds, including repeated flags; nested values and strings are not interpreted as top-level flags. Invalid, oversized or excessively nested object-shaped requests conservatively hold for review. The validated object limit is 12,000 UTF-8 bytes and 32 container levels. Valid objects without a true stop flag retain replacement advice, not authorization. JavaScript and Lua outer Unicode whitespace handling can differ. The packet does not set creator configuration, interpret permissions or execute data.

**Continuity and ownership:** use Living Species for established biology, Physical Dynamics and Scale Dynamics for physical constraints and geometry, Living Roleplay for narrative viewpoint and character initiative, Memory & Context for evidence, privacy and chronology, Living Worlds for institutions, Companion Care for welfare, Gameplay Mechanics or the established scenario for confirmed event resolution, and Universal Comfort for presentation preferences. These are independent semantic handoffs, not mandatory dependencies or verified cross-runtime calls. Preserve established outcomes without recapping unwanted content. Do not fabricate recovery, restoration, memory or consent. No duplicate state or clock is created. Local JavaScript and Lua 5.4 tests cover 4,303 cases, plus 406 projection and integrity assertions. Live import, callback behavior, role evidence, persistence, retrieval, model compliance, and actual vFlip token use are not certified. The historical 789 notices and 36 scripts are not part of this release; this limited edition is not an exhaustive restoration or a full substitute for them.

## Combining packs without conflicts

Choose the smallest set that matches your own fiction. These books are reusable community resources, not a mandatory stack.

| Example experience | Suggested composition |
| --- | --- |
| Character-driven story | Living Roleplay + Living Worlds |
| Long-running or episodic RP | Memory & Context + Living Roleplay; use the actual native memory or authorized recap |
| Creature care or shared household | Companion Care + Living Species; add Monster Tamer only when its roster and gameplay rules are needed |
| Thematic exclusion and compatible narrative continuity | Vorebook boundary/reference edition + relevant independent domain books; do not attach obsolete controllers |
| Tactical fantasy adventure | Living Roleplay + Combat; Gameplay Mechanics for relevant checks |
| Creature expedition | Monster Tamer + Living Species; Roguelike for exploration |
| Relationship-focused story | Dating Sim + Living Roleplay; Universal Comfort if presentation preferences matter |
| Giant or miniature setting | Scale Dynamics + Living Species + relevant Physical Dynamics |
| Magic or science-fiction powers | Power Atlas + Physical Dynamics + Living Worlds |

Keep canon and actual mutable game state separate. The character owns identity and personal preferences; the world owns its setting facts; lorebooks supply relevant reference material; the selected mechanical owner resolves its own confirmed events. A separate read-only calculator may explain a result but must not apply it again. In particular, do not double-charge stamina, money, health, time or training progress through competing scripts.

Use native context limits and measured usage where possible. Retrieve relevant entries; avoid injecting the entire library or repeated full summaries. Do not turn a token budget, checksum, summary, marker or compact checkpoint into a claim of unlimited memory.

**Cross-pack compatibility note:** local composition tests cover the published script units with simulated host adapters, not live hosted execution. The optional stateful Combat, Dating Sim, Monster Tamer and Roguelike vFlip engines require their own compatible state. A simulation with one shared root object reproduces a conservative refusal to update foreign state; actual vFlip state isolation still needs live confirmation. Do not combine stateful engines in one shared-state slot or concatenate their script sources. Use separate native script entries and verify isolation before relying on combined persistent modes. Combat, Dating Sim, Monster Tamer and Roguelike currently leave the vFlip lorebook token budget unset; check the host's effective defaults. Other declared budgets are per-export settings, not measured allocations or a combined context allowance. Combat's AICharacterCards V0.2.3-alpha aligns two numerical-encounter trigger groups with the other projections, retaining all 32 notice bodies.

## Compatibility, testing and limitations

- These are finalized **alpha-cycle** exports, not a guarantee of stable behavior on every current hosted model and runtime. Native structures, local simulations and component tests have been checked during development; actual platform import, generation quality and persistence must be tested with your chosen configuration.
- Runtime coverage differs by platform. The JS/Lua executables are built for their designated host, not interchangeable universal APIs. Read-only calculators and stateful modes have different contracts.
- Treat a rejected, interrupted, regenerated or speculative action as uncommitted. Do not advance an event counter on failure. Only restore an explicitly verified compatible checkpoint to an appropriate owner; a compact checkpoint is not a complete conversation archive.
- Do not place real personal information, credentials, private plot secrets or unrelated chat logs in script requests or player-visible reports. A hidden status field or encoded string is not a security boundary.
- The model remains responsible for coherent narration. It must not pretend that a calculation, memory write or state update occurred when the runtime did not verify it.
- Follow the target platform's current content and usage rules. No book overrides those rules or model capabilities.

## Updates and feedback

New public releases replace superseded component files rather than requiring users to stack revisions. The filename records its version and destination. Before changing versions in a running chat, keep a copy of the active configuration and verify any migration or checkpoint compatibility.

For a reproducible bug report, include the pack name, exact file version, platform, relevant settings, a minimal fictional input, expected result and actual result. Remove personal data and private canon from the report. Use this repository's Issues for community-book problems and suggestions.

## Availability and rights

The files are available to download and use for roleplay. No separate redistribution license has been assigned in this repository yet; publication alone does not establish unrestricted relicensing or commercial redistribution rights. Third-party creator species and setting names remain subject to their respective owners' rights and canon.

This repository contains only the community library. RP-AICE Suite itself is maintained separately at [RP-AICE](https://github.com/Myrakielmp4/RP-AICE).
