# CTA elevated ('L') track, steel structure and railcars: modelable facts

Scope: Chicago CTA only, focused on the Blue Line O'Hare branch (Milwaukee elevated: California, Western, Damen). Research date 2026-12-15. Network note: in this sandbox, `chicago-l.org` without `www.` does not resolve, but `www.chicago-l.org` works. The Wikimedia Commons category pages returned 404 through the fetch tool.

Confidence key: **[sourced]** = in a cited source; **[inferred]** = engineering judgement or general North American practice, not confirmed for CTA. Treat every [inferred] dimension as a modelling default, not a fact.

## Track: rail, gauge, ties, fastenings, guard rails, third rail and cover boards

### Takeaway
Public sources confirm the layout but not the numbers. Track is standard gauge on timber cross ties laid straight on the steel stringers (open deck). Guard rails sit just inside the running rails. A top-contact steel third rail sits outside one running rail, on insulator chairs about every 8 ft (CTA) or 10 ft (fan site), fixed to the tie ends, with a protective board over it. I found no CTA source for the rail section, tie size or spacing, or the exact offset and height of the third rail.

### Cited Findings
- The third rail is exposed on all revenue and non-revenue tracks, "typically installed on insulator chairs spaced eight feet apart just outside one of the running rails." — [RTAMS: CTA Third Rail Isolation Demonstration Project](https://rtams.org/projects/capital/50223)
- The third rail sits on the ends of the ties outside the running rails, on ceramic insulators or insulated brackets "typically at intervals of about 10 feet". It is usually high-conductivity steel, at 600 V DC, positive. The return runs through a running rail, and the running rails are joined by wire bonds. — [chicago-l.org: Power](https://www.chicago-l.org/operations/power/index.html). The 8 ft (CTA) and 10 ft (fan site) spacings disagree slightly; use 8 ft as the CTA's own figure.
- The third rail breaks at crossovers, switches and grade crossings, with **ramps at the end of each section** that guide the shoes on. — [chicago-l.org: Power](https://www.chicago-l.org/operations/power/index.html)
- A historical (1916 *Electric Railway Journal*) description of the protective board over an over-running third rail: "plank about 6 in. wide" on brackets bolted to the ties. — [chicago-l.org: Power](https://www.chicago-l.org/operations/power/index.html)
- "The third rail sits on ceramic insulators that are mounted on non-conducting dowels" set into the wooden cross ties. — [chicago-l.org FAQ](https://www.chicago-l.org/FAQ.html)
- Guard rails (the "rusty rails" between the running rails) leave "a gap of several inches for the wheel flanges". On straight track a derailed truck "can only move six to eight inches before the inner side of the wheel flanges contact the guard rails". — [chicago-l.org FAQ](https://www.chicago-l.org/FAQ.html)
- Your New Blue phase one replaced "wooden rail ties, tie plates and other track materials on the Milwaukee elevated track structure between the Damen and Logan Square stops". So the current track on our stations' stretch is timber ties with steel tie plates. — [CTA Your New Blue](https://www.transitchicago.com/yournewblue) (via search summary; see also [YNB improvements](https://www.transitchicago.com/ynb-improvements/))
- In North American open-deck practice, ties bear directly on the steel superstructure and are usually held by **hook bolts** that hook under the girder flange. — [MxV Rail: Fastener spacing for timber ties on open deck steel bridges](https://www.mxvrail.com/?p=1284)
- Commercial third-rail cover boards are fibreglass or composite and sit on brackets above the contact rail. — [Creative Composites Group coverboards](https://www.creativecompositesgroup.com/products/mass-transit/coverboards); [L.B. Foster coverboards and brackets](https://lbfoster.com/rail/rail-products/transit-products/third-rail-accessories/coverboards-and-brackets). Neither source confirms CTA's current material.

### Inferences
- **[inferred] Gauge** is 4 ft 8½ in (1435 mm) standard gauge. The FAQ says freight tracks were "the same gauge as the 'L' tracks", which implies standard gauge. Model running rails at 1435 mm between the gauge faces.
- **[inferred] Rail:** model a roughly 100 lb/yd flat-bottom rail: about 6 in (152 mm) tall, 5½ in (140 mm) base, 2¾ in (70 mm) head. Use the same section for the guard rails, set about 6 to 8 in (150 to 200 mm) inside each running rail, consistent with the FAQ's "six to eight inches". Guard rails show as a dull rust brown and running-rail heads as polished steel.
- **[inferred] Ties:** timber bridge ties about 8 × 10 in (200 × 250 mm) in section and roughly 9 to 10 ft long. They must be long enough to carry the third-rail insulators on one end. Space them close, about 12 to 14 in centre to centre, leaving gaps of 4 to 6 in so you can see the street through them on open decks. That see-through look is the visual signature of the L. Hook bolts every few ties hook under the stringer top flange. Steel tie plates sit under each rail.
- **[inferred] Third rail:** the contact face is about 6 in above the running-rail head plane, and its centreline is about 2 ft 4 in (710 mm) outside the gauge line of the nearest running rail. These are NYC-style figures, not confirmed for CTA. It sits on short ceramic or fibreglass insulators (about 4 in high, brown or white) on a pedestal every 8 ft. Above it runs a timber or fibreglass cover board about 6 to 10 in wide on angle brackets, raised a few inches over the rail head. Older boards are weathered grey timber; newer ones are yellow or beige fibreglass. Add sloped ramp ends wherever the third rail breaks (crossovers, platform ends at street crossings).
- **[inferred] Power cables:** jumper cables cross under or between the rails at third-rail gaps. Heavy feeder cables run in brackets or troughs along the outside of the structure.

### Gaps
- No CTA track standard (rail section, tie size, tie spacing, hook-bolt pattern, third-rail offset, third-rail height, cover-board material) was found online. Useful offline references are CTA engineering drawings, Bruce Moffat's CERA Bulletin 131, and Middleton's *Metropolitan Railways*.
- I did not confirm whether the cover boards on the Milwaukee elevated are timber or fibreglass. Check photos.
- Emergency walkways and grating: I found no source describing CTA walkways or catwalks on the Milwaukee elevated.
- Track drainage on open deck: not researched (open decks drain straight through).

## Structure: viaduct, bents, girders, deck types, paint colours

### Takeaway
The Metropolitan West Side elevated (1895, which includes the Logan Square branch through Damen, Western and California) is a portal-frame viaduct: pairs of steel columns joined by transverse cross girders, with longitudinal girders (stringers) carrying the ties. On the Met, columns are usually solid I-shapes, cross girders are solid built-up plate girders or occasionally open cross-braced lattice headers, and the structure is riveted. Damen's steel was repainted in 2014 in "CTA's standard butterscotch/tan" over a grey or silver primer. Use warm tan for structure paint on our Blue Line stations.

### Cited Findings
- The L uses a "portal frame" structure: "pairs of iron columns connected by transverse girders, as well as girders running parallel to the roadway". The single-column "one-legged plan" was an earlier New York precedent. — [chicago-l.org: Steel structure part 1](https://www.chicago-l.org/infrastructure/structure/steel_structure1.html)
- Met West Side structure, which includes the Logan Square / Milwaukee branch: "The columns are again solid I-shapes". Cross girders are solid built-up beams at Ogden. Lawndale has an "open cross-braced cross-girder header, which was unique to the Met". The Met's many **skewed street crossings**, including on the Milwaukee Avenue alignment, caused "some unusual loadings". Boulevard crossings carry decorative "frills". — [chicago-l.org: Steel structure part 1](https://www.chicago-l.org/infrastructure/structure/steel_structure1.html)
- Stringer types varied by company: early Lake Street stringers were open lattice, Loop stringers open-web, and Northwestern stringers solid steel. Stringers should sit on the cross girders; hanging them from the girders was "a fatal flaw" on the Jackson Park branch. Footings sit under the sidewalk and are sometimes stepped like a "wedding cake". — [chicago-l.org: Steel structure part 1](https://www.chicago-l.org/infrastructure/structure/steel_structure1.html)
- Damen 2014 (Your New Blue): "Steel was primed gray/silver, then repainted in the CTA's standard butterscotch/tan". The project also repainted the elevated structure and added new lighting. In 2003 the platform metalwork (canopies, railings, stairs) was painted white. — [chicago-l.org: Damen (O'Hare)](https://www.chicago-l.org/stations/damen-ohare.html)
- The Damen, Western and California Your New Blue work, finished January 2015, included repainting the elevated structure. — [CTA Your New Blue improvements](https://www.transitchicago.com/ynb-improvements/) (via search summary)
- Butterscotch steel is documented on the L as early as 1966. A forum post recalls the paint going "silver, and now tan, with dark brown downtown", but this is anecdotal. — [chicago-l.org structure history, via search](https://www.chicago-l.org/infrastructure/structure/steel_structure1.html); [chitransit.org forum "L structure"](https://chitransit.org/topic/3223-l-structure) (unverified)
- CTA runs lead-paint abatement and repainting programmes on elevated steel, for example on the Red and Purple lines in 2025. — [CTA notice: lead paint abatement, Newport–Cornelia](https://www.transitchicago.com/lead-paint-abatement-and-repainting-at-ctas-elevated-steel-structure-between-w-newport-avenue-and-just-north-of-w-cornelia-avenue/); [CTA lead paint removal fact sheet](https://www.transitchicago.com/assets/1/14/Lead_Paint_Removal_final.pdf?25132)
- Historic track centres at intersections were 10'-2" for 1907 cars 48'-3" long and 9'-0" wide, giving at least 6 in clearance between passing cars. — [chicago-l.org: Steel structure part 2](https://www.chicago-l.org/infrastructure/structure/steel_structure2.html)

### Inferences
- **[inferred] Track centres** are about 12 to 13 ft, because 9'-4" cars need more than the 1907 figure of 10'-2". Confirm from aerial or Street View measurements; at Damen the side platforms sit outside the two tracks.
- **[inferred] Bent spacing / span length:** typical L spans are roughly 40 to 50 ft between bents, with longer spans at skewed street crossings. Damen sits over the skewed Damen/North/Milwaukee six-way intersection, so expect long, skewed spans and a bent pattern that does not line up with the street grid.
- **[inferred] Members to model:**
  - Columns: I-section about 14 to 18 in deep, with riveted cover plates and a flared base plate on a concrete pedestal at sidewalk or curb.
  - Cross girders: riveted plate girders about 3 to 4 ft deep with stiffener angles, and knee braces (gussets) at the column heads.
  - Stringers: one pair of plate or lattice girders under each track, about 3 to 4 ft deep, spaced near the rail gauge so the ties span them.
  - Detailing: rivet rows along the flange angles. A normal map or rivet-dot decal is cheap and reads well.
- **[inferred] Paint palette:**
  - Structure: warm tan or butterscotch, around sRGB #C8A46A to #B8925A, with grime, rust streaks at rivet lines and darker undersides.
  - Station metalwork: white (2003) or the 2014 scheme. Check photos, because the 2014 note may cover platform steel as well.
  - Ties: dark creosote brown-black. Steel tie plates and hook bolts: rust.
- Concrete-deck sections (ballasted or direct fixation on concrete) appear on newer CTA work such as the Forest Park and Red-Purple rebuilds, not on the 1895 Milwaukee elevated. I did not confirm any concrete deck near Damen.

### Gaps
- I found no published span lengths, bent spacing, girder depths or column sizes for the Milwaukee elevated. Suggested measurement sources:
  - Google Street View and aerial imagery at Damen/North/Milwaukee
  - HAER drawings ([LOC il1025–il1029 search hits](https://www.loc.gov/item/il1026), not reviewed)
  - [Illinois HAER CK-2021-1 PDF](https://dnrhistoric.illinois.gov/content/dam/soi/en/web/dnrhistoric/preserve/recordation/il-haer-ck-2021-1.pdf) (not reviewed)
- I did not confirm whether the structure is all riveted or has had bolted repairs (modern CTA repairs normally use high-strength bolts, so a mix is likely).
- The exact paint colour code is unpublished.

## Signals and wayside equipment

### Takeaway
The whole L now runs under cab-signal ATC: speed commands are sent through the rails, and the Forest Park branch and Dearborn Subway were the last converted, in 2007–09. Wayside colour-light signals with left-side trip stops survive mainly at interlockings, such as the crossovers near Damen Tower. Plain running track has few or no lineside signals.

### Cited Findings
- ATC sends speed commands through the rails and shows them in the cab. Overspeed gives visual and audio alerts, and failing to slow brings a penalty stop. The State Street subway converted in 2001, and the Dearborn subway and Forest Park branch in 2007–09. The whole L is now under ATC. — [chicago-l.org: Signals overview](https://www.chicago-l.org/infrastructure/signals/overview.html)
- Interlockings and some other signals have automatic track trips. A typical ABS installation is a three-aspect colour-light signal (green, amber, red) with a **left-side-mounted track trip** that strikes a trip valve or lever on the car. — [chicago-l.org: Signals overview](https://www.chicago-l.org/infrastructure/signals/overview.html); [chicago-l.org: Track trips](https://www.chicago-l.org/infrastructure/signals/tracktrips1.html)
- Historic spacing boards were "four foot high poles topped with a white diamond-shaped target with a black center", placed on the left of the track. — [chicago-l.org: Signals overview](https://www.chicago-l.org/infrastructure/signals/overview.html)
- Damen Tower, a control tower and interlocking, stands just north of the Damen platforms. — [chicago-l.org: Damen (O'Hare)](https://www.chicago-l.org/stations/damen-ohare.html); [chicago-l.org: Damen Tower](https://www.chicago-l.org/operations/towers/damen.html) (not fetched)

### Inferences
- **[inferred] Signal head modelling:** a black, vertical three-lens colour-light head with hoods, on a short mast or bracket on the left (non-third-rail side) of the track near switches. Add a small trip-stop arm beside the running rail, plus grey relay or bungalow cabinets on the structure near the tower. Add small speed signs: white or yellow plates with black numerals.
- Damen Tower is a strong landmark to model: a small enclosed cabin on the structure north of the station.

### Gaps
- I found no photographic description of current CTA wayside signal heads (backplate shape, lens count at interlockings) or speed-sign design. Check subwaynut.com or Commons photos.
- I did not fetch the Damen Tower page, so its appearance and current status are unconfirmed.

## Platform edge and station details (Damen as next station)

### Takeaway
Damen has two side platforms (1895 Met). Each has a short central canopy: an iron frame, arched lattice supports, bracketed rafters and a hipped roof. The 1895 red pressed-brick Queen Anne/Romanesque station house sits at street level, with a semicircular terracotta bay. The railings are a 2014 reinterpretation of the 1895 diamond-motif ironwork, and tactile edging was added in 2014.

### Cited Findings
- The two side platforms were extended in 1931 for 8-car trains. Short central canopies have an iron frame, "arched latticed supports, bracketed rafters, and hipped roofs", with roof and gutters replaced in 2014. The North Avenue auxiliary exit has its own 1951 canopy. — [chicago-l.org: Damen (O'Hare)](https://www.chicago-l.org/stations/damen-ohare.html)
- Railings:
  - Original 1895 railings: cast-iron square plates with a diamond motif, twisted straps and arched bands.
  - 1931 extensions: simpler angle iron.
  - 1998: some sections replaced with square steel tube.
  - 2014: a contemporary take on the original design, with tactile edging added.
  - Three refurbished 1895 light posts, "about seven feet high, total", stand at the north platform ends.
  - [chicago-l.org: Damen (O'Hare)](https://www.chicago-l.org/stations/damen-ohare.html)
- Station house and plaza:
  - Red pressed brick, built 1895, with stone sills and a terracotta portico bay; the bay was rebuilt around 1995 in lighter brick.
  - 2014 interior: granite floor, cement plaster walls and ceiling, reproduction wainscoting.
  - New concrete plaza and bike racks.
  - Public artwork *Soundtrack* on the north side of the structure.
  - The Coyote (Northwest Tower) Building is in the background.
  - [chicago-l.org: Damen (O'Hare)](https://www.chicago-l.org/stations/damen-ohare.html)

### Inferences
- **[inferred] Platform edge:** a yellow detectable-warning (truncated-dome) strip about 24 in wide at the edge, the US ADA standard. CTA platforms also usually have a timber or composite rubbing board along the edge facing the car.

### Gaps
- I did not confirm rubbing-board material or the exact tactile strip colour at Damen from a source. Check photos.

## Railcars: 2600-series and 7000-series (Blue Line, 2026)

### Takeaway
Both car types share one envelope: 48 ft long, 9 ft 4 in wide at the windows (8 ft 8 in at the floor), 12 ft over the roof, with stainless bodies and fibreglass end bonnets. The 2600s (Budd, 1981–87) are bare fluted stainless with grey end caps and four doors per car (two each side). The 7000s (CRRC, from 2022 production) have bright blue end caps with black window masks and white or red light-border head and tail lamps. As of 2025–26 the Blue Line runs a mix of both types, and every 7000 is assigned to the Blue Line.

### Cited Findings
- 7000-series specifications:
  - Length 48'-0"; width 8'-8" at the floor, 9'-4" at the windows (9'-2" at seat height in another section); 12'-0" over the roof; 56,600 lb.
  - Truck centres 33'-8", wheelbase 6'-6", 28 in wheels.
  - 37 seats: front aisle-facing, middle mixed, rear forward-facing pairs; 2 wheelchair spaces.
  - Exterior: unpainted stainless with fluting below the window line, bright blue end caps, black window masks, and head and tail lights with a light border that glows white on the lead car and red on the rear.
  - [chicago-l.org: 7000-series](https://www.chicago-l.org/trains/roster/7000.html); [CTA 7000s page](https://www.transitchicago.com/7000s/)
- 7000-series service: all 7000s, prototypes and production, are assigned to the Blue Line, at Desplaines and Rosemont yards. Prototypes arrived in 2020, production deliveries began in June 2022, and 48 cars were in service by October 2023. Wikipedia lists 276 built, tagged "citation needed", with a 400-car base order. Doors are listed as "2 × 2 per car", meaning two doors per side. — [chicago-l.org: 7000-series](https://www.chicago-l.org/trains/roster/7000.html); [Wikipedia: 7000-series (CTA)](https://en.wikipedia.org/wiki/7000-series_(CTA))
- Interior details: all-glass windbreaks beside the doors, two double-sided GPS map displays in mid-car, next-stop displays at the car ends, and extra overhead straps with swing-down rings. — [CTA 7000s page](https://www.transitchicago.com/7000s/)
- 2600-series specifications:
  - Length 48'-0"; width 8'-8" at the floor, 9'-4" at the windows; 12'-0" over the roof; 54,140 lb.
  - Sliding doors with up to 50 in clear opening; 4 doors per car (Wikipedia).
  - Seats after rehab: 45 in the A car, 46 in the B car, red and black cloth.
  - Budd built them in 1981–87 (about 600 cars); Alstom rehabbed them in 1998–2002, adding a full-width cab.
  - [chicago-l.org: 2600-series](https://www.chicago-l.org/trains/roster/2600.html); [Wikipedia: 2600-series (CTA)](https://en.wikipedia.org/wiki/2600-series_(CTA))
- 2600-series livery: originally stainless with a charcoal window band and a red, white and blue belt rail. After the rehab, plain natural stainless with **grey end caps**, car numbers, and a CTA logo (later the red, white and blue "dot" logo) under the motor-cab windows at the #1 end. — [chicago-l.org: 2600-series](https://www.chicago-l.org/trains/roster/2600.html)
- 2600 assignment for 2025–26: most of the Blue Line fleet and all of the Orange Line, with 7000s and future 9000s replacing them. — [Wikipedia: 2600-series (CTA)](https://en.wikipedia.org/wiki/2600-series_(CTA)). This conflicts with the "most of the Blue Line" wording as 7000s keep arriving; the mix is shifting toward 7000s.

### Inferences
- In-game Blue Line trains could mix 2600 pairs (grey caps) and 7000s (blue caps). For our 2026 setting, a 7000 lead car best signals "current Blue Line". The blue cap also suits the game's blue-sky aesthetic.
- Door layout **[inferred]:** two double-leaf doors per side, at roughly the quarter points of the car.
- 8-car trains are about 384 ft long, which matches the 1931 extension to 8-car platforms.

### Gaps
- There is no official 2026 count of 7000 vs 2600 cars on the Blue Line.
- I found no exact door positions or door height (about 6 ft 4 in?) in the sources.

### Image and video references (to check; licences not verified unless stated)
- [File:CTA Damen sign.jpg](https://commons.wikimedia.org/wiki/File:CTA_Damen_sign.jpg): Daniel Schwen, 2008, 4368×2912. Check the licence on the file page (Schwen usually uses CC BY-SA).
- [subwaynut.com: Damen Blue Line photo set](https://subwaynut.com/chicago/blue_line/damen/index.php): full station photos. Copyrighted; use for reference only.
- [chicago-l.org Damen page](https://www.chicago-l.org/stations/damen-ohare.html): historic and 2014 renovation photos (reference only).
- [chicago-l.org 7000-series](https://www.chicago-l.org/trains/roster/7000.html) and [2600-series](https://www.chicago-l.org/trains/roster/2600.html) roster pages: car photos (reference only).
- [Chicago History Museum: "Painters work on 'El' platform" (Sun-Times)](https://images.chicagohistory.org/asset/353889): historic paint reference.
- I could not search the Commons category pages (they returned 404 through the tool). Searching Commons for "Damen station (CTA Blue Line)" and "Milwaukee Avenue elevated" remains a to-do. I found no YouTube timestamps.
